// Notifications (owner, Dec 8): the relay's Web Push code, checked against an
// independent decoder (Node's own crypto, not the WebCrypto calls the relay
// uses), its per-minute train checks with made-up feeds, and the page side.
const fs = require('fs');
const os = require('os');
const path = require('path');
const nodeCrypto = require('crypto');
const { pathToFileURL } = require('url');

// RFC 8291 decryption (aes128gcm), written separately from the relay's code.
function decrypt(body, ecdh, auth) {
  const salt = body.subarray(0, 16), rs = body.readUInt32BE(16), idlen = body[20];
  const asPub = body.subarray(21, 21 + idlen), sealed = body.subarray(21 + idlen);
  if (rs !== 4096 || sealed.length > rs) throw new Error('record size');
  const shared = ecdh.computeSecret(asPub);
  const hmac = (key, data) => nodeCrypto.createHmac('sha256', key).update(data).digest();
  const prkKey = hmac(auth, shared);
  const ikm = hmac(prkKey, Buffer.concat([Buffer.from('WebPush: info\0'), ecdh.getPublicKey(), asPub, Buffer.from([1])]));
  const prk = hmac(salt, ikm);
  const cek = hmac(prk, Buffer.from('Content-Encoding: aes128gcm\0\x01')).subarray(0, 16);
  const nonce = hmac(prk, Buffer.from('Content-Encoding: nonce\0\x01')).subarray(0, 12);
  const d = nodeCrypto.createDecipheriv('aes-128-gcm', cek, nonce);
  d.setAuthTag(sealed.subarray(sealed.length - 16));
  const plain = Buffer.concat([d.update(sealed.subarray(0, sealed.length - 16)), d.final()]);
  if (plain[plain.length - 1] !== 2) throw new Error('padding');
  return JSON.parse(plain.subarray(0, -1).toString());
}

async function relayHarness(extra) {
  const kv = new Map();
  const KV = { get: async (k, t) => (kv.has(k) ? (t === 'json' ? JSON.parse(kv.get(k)) : kv.get(k)) : null), put: async (k, v) => { kv.set(k, v); }, delete: async (k) => { kv.delete(k); } };
  const sent = [];
  const feed = { arrivals: [] };
  const realFetch = globalThis.fetch, realCaches = globalThis.caches;
  globalThis.caches = { default: { match: async () => null, put: async () => {} } };
  globalThis.fetch = async (url, init = {}) => {
    url = String(url);
    const x = extra && (await extra(url, init));
    if (x) return x;
    if (url.startsWith('https://fcm.googleapis.com/')) { sent.push({ url, init }); return new Response('', { status: 201 }); }
    if (url.includes('mylirr.org/arrivals/')) return new Response(JSON.stringify({ arrivals: feed.arrivals }));
    if (url.includes('subway-alerts') || url.endsWith('events.json')) return new Response(JSON.stringify({ entity: [], events: [] }));
    throw new Error(`unexpected fetch ${url}`);
  };
  const tmp = path.join(os.tmpdir(), `relay-${process.pid}-${Date.now()}.mjs`);
  fs.writeFileSync(tmp, fs.readFileSync(path.join(__dirname, '..', 'worker', 'worker.js')));
  const { default: worker } = await import(pathToFileURL(tmp).href);
  fs.unlinkSync(tmp);
  const vk = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', vk.privateKey);
  const env = { NJT_KV: KV, VAPID_JWK: JSON.stringify({ kty: jwk.kty, crv: jwk.crv, d: jwk.d, x: jwk.x, y: jwk.y }) };
  const restore = () => { globalThis.fetch = realFetch; globalThis.caches = realCaches; };
  return { worker, env, kv, sent, feed, vk, restore };
}

module.exports = [
  {
    name: 'Relay: Web Push messages decrypt, VAPID signature verifies, train checks fire once',
    async run(h, t) {
      const R = await relayHarness();
      try {
        const ua = nodeCrypto.createECDH('prime256v1'); ua.generateKeys();
        const auth = nodeCrypto.randomBytes(16);
        const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/test-phone', keys: { p256dh: ua.getPublicKey().toString('base64url'), auth: auth.toString('base64url') } };
        const call = (p, body) => R.worker.fetch(new Request(`https://relay.test${p}`, body ? { method: 'POST', body: JSON.stringify(body) } : {}), R.env, { waitUntil() {} });
        const open = async (s) => decrypt(Buffer.from(await new Response(s.init.body).arrayBuffer()), ua, auth);
        const key = (await (await call('/push/key')).json()).key;
        t.check(Buffer.from(key, 'base64url').length === 65, 'public key is an uncompressed P-256 point');
        const bad = await call('/push/save', { sub: { endpoint: 'https://example.com/x', keys: sub.keys } });
        t.check(bad.status === 400, `refuses an address that isn't a push service (${bad.status})`);
        const dep = Math.floor(Date.now() / 1000) + 30 * 60;
        const save = await call('/push/save', { sub, page: 'jam.html', lines: ['E'], watches: [{ k: 'lirr-JAM-1756', rr: 'lirr', st: 'JAM', train: '1756', dep, place: 'Babylon', who: 'LIRR', leave: 10, page: 'jam.html', hub: 'Jamaica' }] });
        t.check(save.ok, `saves a phone (${save.status})`);
        await call('/push/test', { endpoint: sub.endpoint });
        const m0 = await open(R.sent[0]);
        t.check(m0.title === 'Notifications are on', `test message decrypts (${m0.title})`);
        const [hd, pl, sig] = /vapid t=([^,]+)/.exec(R.sent[0].init.headers.authorization)[1].split('.');
        const okSig = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, R.vk.publicKey, Buffer.from(sig, 'base64url'), new TextEncoder().encode(`${hd}.${pl}`));
        const claims = JSON.parse(Buffer.from(pl, 'base64url'));
        t.check(okSig && claims.aud === 'https://fcm.googleapis.com', `VAPID token verifies, audience ${claims.aud}`);
        const tick = async () => {
          R.sent.length = 0;
          let job; R.worker.scheduled({ cron: '* * * * *', scheduledTime: Date.UTC(2026, 11, 8, 12, 1) }, R.env, { waitUntil: (p) => { job = p; } });
          await job;
          return Promise.all(R.sent.map(open));
        };
        const row = (o) => ({ time: dep, train_num: '1756', track: '', status: { otp: 0, canceled: false }, stop_status: 'EN_ROUTE', ...o });
        R.feed.arrivals = [row({})];
        t.check((await tick()).length === 0, 'first look: nothing sent');
        R.feed.arrivals = [row({ track: '5' })];
        const a = await tick();
        t.check(a.length === 1 && /Track 5/.test(a[0].body) && /LIRR to Babylon/.test(a[0].title), `track posted: "${a[0] && a[0].body}"`);
        t.check((await tick()).length === 0, 'no change: nothing sent');
        R.feed.arrivals = [row({ track: '7', status: { otp: -480, canceled: false } })];
        const b = await tick();
        t.check(b.length === 1 && /Track changed to 7 \(was 5\)/.test(b[0].body) && /8 min late/.test(b[0].body), `track change and delay in one message: "${b[0] && b[0].body}"`);
        R.feed.arrivals = [row({ track: '7', status: { otp: 0, canceled: true } })];
        const c = await tick();
        t.check(c.length === 1 && /Cancelled/.test(c[0].body), `cancelled: "${c[0] && c[0].body}"`);
        // A board made from a route (Dec 22): its whole address kept, so the
        // notification opens it; anything not one of the site's pages, the home page.
        const routePage = 'station.html?s=D35&to=c612&via=D17.N.B_D_F_M,A27.N.A_C_E,127.S.1_2_3';
        await call('/push/save', { sub, page: routePage, lines: ['E'], watches: [] });
        R.sent.length = 0;
        await call('/push/test', { endpoint: sub.endpoint });
        const mr = R.sent[0] && await open(R.sent[0]);
        t.check(mr && mr.url === routePage, `a route board's whole address kept for its notifications (${mr && mr.url})`);
        await call('/push/save', { sub, page: 'javascript:alert(1)', lines: ['E'], watches: [] });
        R.sent.length = 0;
        await call('/push/test', { endpoint: sub.endpoint });
        const mx = R.sent[0] && await open(R.sent[0]);
        t.check(mx && mx.url === './', `not one of the site's pages: the home page instead (${mx && mx.url})`);
        await call('/push/delete', { endpoint: sub.endpoint });
        t.check(JSON.parse(R.kv.get('push:index')).length === 0 && ![...R.kv.keys()].some((k) => k.startsWith('push:s:')), 'turning off deletes the phone');
      } finally { R.restore(); }
    },
  },
  {
    name: "Relay: NJ Transit's day schedule is kept in KV, asked for at most every 8 hours, and its last copy served when NJ Transit says no",
    async run(h, t) {
      let mode = 'ok', calls = 0;
      const R = await relayHarness(async (url) => {
        if (!url.endsWith('/getStationSchedule')) return null;
        calls++;
        if (mode === 'limit') return new Response(JSON.stringify({ errorMessage: 'Daily usage limit:5. Your current daily usage: 6' }), { status: 500 });
        return new Response(JSON.stringify({ STATION_2CHAR: 'NY', ITEMS: [{ SCHED_DEP_DATE: '15-Dec-2026 11:55:00 PM', TRAIN_ID: '3999', LINE: 'Northeast Corridor', DESTINATION: 'Trenton' }] }));
      });
      try {
        R.kv.set('token-test', JSON.stringify({ token: 'T', host: 'https://njt.test/api/' }));
        const jobs = [];
        const get = async (q = '') => {
          const r = await R.worker.fetch(new Request(`https://relay.test/njt-day${q}`), R.env, { waitUntil: (p) => jobs.push(p) });
          await Promise.all(jobs.splice(0));
          return r;
        };
        let r = await get();
        let d = await r.json();
        t.check(r.status === 200 && d.ITEMS.length === 1 && d.ITEMS[0].id === '3999' && calls === 1, `first ask: NJ Transit asked once, the schedule passed on (${r.status}, ${calls} call)`);
        t.check(((JSON.parse(R.kv.get('njt-day:NY') || '{}').items) || []).length === 1, 'kept in KV, which every Cloudflare location shares');
        r = await get();
        t.check(r.status === 200 && calls === 1, `asked again within 8 hours: served from KV, NJ Transit not asked (${calls} call)`);
        // 9 hours on, NJ Transit says the day's 5 calls are used up.
        const k = JSON.parse(R.kv.get('njt-day:NY'));
        k.at -= 9 * 3600 * 1000;
        R.kv.set('njt-day:NY', JSON.stringify(k));
        mode = 'limit';
        r = await get();
        d = await r.json();
        t.check(r.status === 200 && d.ITEMS[0].id === '3999' && calls === 2, `NJ Transit says no: the last copy is served (${r.status}, ${calls} calls)`);
        t.check(R.kv.get('njt-day:hold') === 'used up', 'and NJ Transit is not asked again until midnight in New York');
        r = await get();
        t.check(r.status === 200 && calls === 2, `while held, NJ Transit isn't asked (${calls} calls)`);
        R.kv.delete('njt-day:NY');
        r = await get();
        t.check(r.status === 503 && calls === 2, `nothing kept and held: an error the page shrugs off, not a crash (${r.status})`);
        r = await get('?station=SE');
        t.check(r.status === 400 && calls === 2, `another station is refused, so it can't use up Penn's calls (${r.status})`);
      } finally { R.restore(); }
    },
  },
  {
    name: 'Notify me: the button, the sheet and the bell on departures',
    async run(h, t) {
      const p = await h.open('gct.html', { settle: 6000 });
      t.check(await p.evaluate(() => !!document.getElementById('notify-btn')), 'Notify me beside To the airport');
      await p.evaluate(() => document.getElementById('notify-btn').click());
      await p.waitForTimeout(400);
      const sheet = await p.evaluate(() => ({ h: document.getElementById('chg-h').textContent, on: !!document.querySelector('[data-pushon]'), lines: document.querySelectorAll('[data-line]').length, venues: document.querySelectorAll('[data-venue]').length }));
      t.check(sheet.h === 'Notify me' && sheet.on && sheet.lines >= 26 && sheet.venues >= 9, `sheet: ${JSON.stringify(sheet)}`);
      await p.evaluate(() => { document.querySelector('[data-line="7"]').click(); document.querySelector('[data-venue="Madison Square Garden"]').click(); });
      const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('pb-push')));
      t.check(saved.lines.includes('7') && saved.venues.some((v) => v[0] === 'Madison Square Garden' && v[1] === 'index.html'), 'choices kept on the phone');
      await p.evaluate(() => document.getElementById('chg-close').click());
      const bells = await p.evaluate(() => document.querySelectorAll('#rows .watch-b').length);
      t.check(bells > 0, `bells on Metro-North departures (${bells})`);
      if (bells) {
        await p.evaluate(() => document.querySelector('#rows .watch-b').click());
        await p.waitForTimeout(300);
        const w = await p.evaluate(() => ({ h: document.getElementById('chg-h').textContent, btn: !!document.querySelector('[data-dowatch]'), leave: document.querySelectorAll('[data-leave]').length }));
        // (Grand Central lists the LIRR too: at 5:40 AM its first train can be one.)
        t.check(/(Metro-North|LIRR) to /.test(w.h) && w.btn && w.leave === 6, `watch sheet: ${JSON.stringify(w)}`);
      }
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
];
