// Penn Station board relay: a Cloudflare Worker (free plan) that fetches live
// data the page can't use directly and passes it on with permission attached.
//
//   GET /path           PATH's live departures (Port Authority's RidePATH feed),
//                       which doesn't let other websites read it
//   GET /alerts/subway  MTA subway service notices for lines at Penn (1 2 3 A C E,
//                       or the Penn stations), in effect now or within the hour
//   GET /alerts/lirr    LIRR service notices in effect now or within the hour
//   GET /alerts/mnr     Metro-North service notices (Grand Central page)
//   GET /alerts/subway-gct  subway notices for the lines at Grand Central (4 5 6 7 S)
//   GET /alerts/subway-lines?lines=A,C,E&stops=A27  subway notices for any hub's lines and stations
//   GET /path-alerts    PATH's alerts from the last 8 hours (Port Authority)
//   GET /njt-bus-alerts NJ Transit's bus alerts (GTFS-realtime, decoded): routes, stops, text. Cached 60 s.
//   GET /alert-log?src=path&month=2026-12  the alerts the relay has kept (src=njt: NJ Transit rail; njtbus: its buses; amtrak)
//                       (owner, Dec 29: a key to the places alerts name, as the
//                       MTA's open data has for the subway; PATH keeps none past a day)
//   GET /njt            NJ Transit's departures from Penn (station NY), with
//                       tracks and status, plus its station messages. Uses the
//                       owner's NJ Transit RailData login, kept as the Worker
//                       secrets NJT_USERNAME and NJT_PASSWORD (never sent to
//                       the page). Cached 30 s.
//   GET /njt?station=SE NJ Transit's departures from another station (its
//                       two-letter code: SE Secaucus, NP Newark Penn, HB
//                       Hoboken...), with its station messages; no arrivals.
//                       Cached 60 s per station (messages 5 min), to keep
//                       within NJ Transit's 40,000 data calls a day.
//   GET /njt-day        NJ Transit's whole-day schedule from Penn, kept in KV
//                       and asked for at most every 8 h (NJ Transit allows 5
//                       of these calls a day); Penn only
//   GET /delay-history?hub=nyp|gct|pabt  how late each train or bus usually
//                       leaves, from the last 4 weeks (recorded every 10 min
//                       by the scheduled run below; cached 1 h)
//   GET /nycferry       NYC Ferry's live trip updates (GTFS-realtime, as sent;
//                       its site has no permission header). Cached 20 s.
//   GET /nycferry-alerts  NYC Ferry's service alerts (GTFS-realtime). Cached 60 s.
//                       Terms: ferry.nyc/developer-tools (checked Dec 7: a
//                       non-exclusive, revocable right to use the feeds).
//   GET /njt-rail-gtfs, /njt-bus-gtfs  NJ Transit's rail and bus timetables
//                       (GTFS zips) for the data builds; locked to this
//                       repository's workflows (a GitHub-signed token).
//
// The MTA's subway notice file is about 1 MB; filtered here it is a few tens of KB, so
// the board can refresh notices as often as trains. Every response is cached
// for 15-20 seconds, so however many people have the board open, each source is
// asked at most a few times a minute. See worker/README.md for setup.

const PATH_FEED = 'https://www.panynj.gov/bin/portauthority/ridepath.json';
// PATH's alerts (the Port Authority's site; no CORS header, so relayed too).
const PATH_ALERTS = 'https://www.panynj.gov/bin/portauthority/alerts?agency=PATH&hours=8';
const MTA_ALERTS = {
  subway: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fsubway-alerts.json',
  lirr: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Flirr-alerts.json',
  mnr: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fmnr-alerts.json',
};
// Grand Central (owner, Nov 25): its subway lines and stations (4/5/6 631, 7 723, S 901).
const GCT_LINES = new Set(['4', '5', '6', '6X', '7', '7X', 'GS', 'S']);
const GCT_STOP = /^(631|723|901)[NS]?$/;
const PENN_LINES = new Set(['1', '2', '3', 'A', 'C', 'E']);
const PENN_STOP = /^(128|A28)[NS]?$/;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, POST, OPTIONS', 'access-control-allow-headers': 'content-type' };

const json = (body, seconds) => new Response(body, {
  headers: { ...CORS, 'content-type': 'application/json', 'cache-control': `public, max-age=${seconds}` },
});
const fail = (status, text) => new Response(text, { status, headers: CORS });

async function upstream(url, seconds) {
  const res = await fetch(url, {
    headers: { 'user-agent': 'Mozilla/5.0 (Penn Station board relay)', accept: 'application/json' },
    cf: { cacheTtl: seconds, cacheEverything: true },
  });
  if (!res.ok) throw new Error(`Upstream answered ${res.status}`);
  return res;
}

// Keep plain-English text only (drop the HTML copies) to shrink the response.
const plain = (t) => (t && t.translation ? { translation: t.translation.filter((x) => x.language === 'en') } : t);

// NJ Transit's bus data API (GTFSG2): one sign-in a day, its token kept in KV with
// the server that issued it (shared by /njt-bus-gtfs and the bus alerts).
const busForm = async (url, fields) => { const b = new FormData(); for (const [k, v] of Object.entries(fields)) b.append(k, v); return fetch(url, { method: 'POST', body: b }); };
async function gtfsBusToken(env, fresh) {
  const kv = env.NJT_KV;
  let k = !fresh && kv && await kv.get('gtfs-token-bus', 'json');
  if (k && k.token) return k;
  if (kv && await kv.get('gtfs-bus-signin-blocked')) throw new Error('NJ Transit bus sign-ins paused for an hour');
  for (const base of ['https://pcsdata.njtransit.com/api/GTFSG2/', 'https://testpcsdata.njtransit.com/api/GTFSG2/']) {
    let j = null;
    try { j = await (await busForm(base + 'authenticateUser', { username: String(env.NJT_USERNAME).trim(), password: String(env.NJT_PASSWORD).trim() })).json(); } catch {}
    if (j && String(j.Authenticated).toLowerCase() === 'true' && j.UserToken) { k = { token: j.UserToken, base }; break; }
  }
  if (!k) {
    if (kv) await kv.put('gtfs-bus-signin-blocked', '1', { expirationTtl: 3600 });
    throw new Error('NJ Transit bus sign-in not accepted');
  }
  if (kv) await kv.put('gtfs-token-bus', JSON.stringify(k), { expirationTtl: 20 * 3600 });
  return k;
}
// A GTFS-realtime feed's alerts, read from its protobuf (only the fields used):
// [{id, start, end, routes, stops, cause, effect, head, desc, url}].
function gtfsAlerts(buf) {
  const b = new Uint8Array(buf);
  const varint = (p) => { let x = 0, m = 1, c; do { c = b[p.i++]; x += (c & 127) * m; m *= 128; } while (c & 128); return x; };
  const fields = (start, end) => {
    const out = [], p = { i: start };
    while (p.i < end) {
      const tag = varint(p), f = Math.floor(tag / 8), w = tag & 7;
      if (w === 0) out.push([f, varint(p)]);
      else if (w === 2) { const n = varint(p); out.push([f, [p.i, p.i + n]]); p.i += n; }
      else if (w === 1) p.i += 8; else if (w === 5) p.i += 4; else break;
    }
    return out;
  };
  const str = ([a, z]) => new TextDecoder().decode(b.subarray(a, z));
  const text = (r) => { const t = fields(...r).filter(([f]) => f === 1).map(([, x]) => fields(...x)); const en = t.find((x) => x.some(([f, v]) => f === 2 && /^en/i.test(str(v)))) || t[0]; const s = en && en.find(([f]) => f === 1); return s ? str(s[1]) : ''; };
  const alerts = [];
  for (const [f, r] of fields(0, b.length)) {
    if (f !== 2) continue;
    const e = fields(...r), id = e.find(([g]) => g === 1), al = e.find(([g]) => g === 5);
    if (!al) continue;
    const a = { id: id ? str(id[1]) : '', start: 0, end: 0, routes: [], stops: [], cause: 0, effect: 0, head: '', desc: '', url: '' };
    for (const [g, v] of fields(...al[1])) {
      if (g === 1) for (const [h, t] of fields(...v)) { if (h === 1 && (!a.start || t < a.start)) a.start = t; if (h === 2 && t > a.end) a.end = t; }
      else if (g === 5) for (const [h, t] of fields(...v)) { if (h === 2) a.routes.push(str(t)); if (h === 5) a.stops.push(str(t)); }
      else if (g === 6) a.cause = v; else if (g === 7) a.effect = v;
      else if (g === 8) a.url = text(v); else if (g === 10) a.head = text(v); else if (g === 11) a.desc = text(v);
    }
    a.routes = [...new Set(a.routes)]; a.stops = [...new Set(a.stops)];
    alerts.push(a);
  }
  return alerts;
}
// NJ Transit's bus alerts (GTFSG2 getAlerts, GTFS-realtime): the routes and stops
// each names, as NJ Transit lists them. Cached 60 s.
async function njtBusAlerts(env) {
  const key = new Request('https://penn-board-relay.internal/njt-bus-alerts');
  try { const h = await caches.default.match(key); if (h) return await h.json(); } catch {}
  let k = await gtfsBusToken(env, false), r = await busForm(k.base + 'getAlerts', { token: k.token });
  const bad = (x) => !x.ok || /json|html|text/i.test(x.headers.get('content-type') || '');
  if (bad(r)) {
    // (Sign in again only when the token is what's refused: sign-ins are few a day.)
    const why = await r.text().catch(() => '');
    if (!/token|auth/i.test(why)) throw new Error(`NJ Transit bus alerts answered ${r.status}: ${why.slice(0, 120)}`);
    k = await gtfsBusToken(env, true);
    r = await busForm(k.base + 'getAlerts', { token: k.token });
    if (bad(r)) throw new Error(`NJ Transit bus alerts answered ${r.status}`);
  }
  const out = gtfsAlerts(await r.arrayBuffer());
  await caches.default.put(key, new Response(JSON.stringify(out), { headers: { 'cache-control': 'max-age=60' } }));
  return out;
}

// The alert log (owner, Dec 29: "let's try to work out how we can do the same for
// path and NJT"). Every 10 minutes the relay keeps the alerts it hasn't seen,
// a month to a KV key (alog:<src>:<YYYY-MM>, by id): when, the subject, the text,
// the state. Not who sent it. One write a run at most, and only when there's
// something new. scripts/build-alert-key.py reads them back through /alert-log.
const ALOG_SRCS = ['path', 'njt', 'njtbus', 'amtrak'];
async function logAlerts(env) {
  await Promise.all([logPath(env).catch(() => {}), logNjt(env).catch(() => {}), logNjtBus(env).catch(() => {}), logAmtrak(env).catch(() => {})]);
}
// Amtrak (owner, Dec 29: "What about Amtrak?"): no public alert feed; its notices
// come a train at a time in the community Amtraker feed (what the board shows).
// Amtrak's trains only (not VIA Rail's in the same feed), each text once a month
// with the trains that carried it.
async function logAmtrak(env) {
  const r = await fetch('https://api-v3.amtraker.com/v3/trains', { headers: { 'user-agent': 'penn-board-relay' } });
  if (!r.ok) return;
  const all = await r.json(), key = `alog:amtrak:${nyDate(Date.now()).slice(0, 7)}`;
  const cur = (await env.NJT_KV.get(key, 'json')) || {};
  let changed = false;
  for (const trains of Object.values(all || {})) for (const tr of trains || []) {
    if (/^v/.test(String(tr.trainID || '')) || (tr.provider && tr.provider !== 'Amtrak')) continue;
    const texts = [...(tr.alerts || []).map((a) => a && a.message), String(tr.statusMsg || '').length > 25 ? tr.statusMsg : null];
    for (const raw of texts) {
      const text = String(raw || '').replace(/\s+/g, ' ').trim();
      if (!text) continue;
      const id = text.slice(0, 200), train = `${tr.trainNum} ${tr.routeName}`;
      const e = cur[id] || (cur[id] = { t: Date.now(), text: text.slice(0, 2000), trains: [] });
      if (!e.trains.includes(train) && e.trains.length < 40) { e.trains.push(train); changed = true; }
    }
  }
  if (changed) await env.NJT_KV.put(key, JSON.stringify(cur));
}
// NJ Transit's bus alerts, as /njt-bus-alerts reads them: by id, once.
async function logNjtBus(env) {
  if (!env.NJT_USERNAME || !env.NJT_PASSWORD) return;
  const got = await njtBusAlerts(env);
  if (!got.length) return;
  const key = `alog:njtbus:${nyDate(Date.now()).slice(0, 7)}`;
  const cur = (await env.NJT_KV.get(key, 'json')) || {};
  let added = 0;
  for (const a of got) {
    const id = a.id || `${a.head}`.slice(0, 80);
    if (!id || cur[id]) continue;
    cur[id] = { t: Date.now(), start: a.start, end: a.end, routes: a.routes.slice(0, 60), stops: a.stops.slice(0, 200), head: a.head.slice(0, 500), desc: a.desc.slice(0, 3000), url: a.url.slice(0, 300), effect: a.effect, cause: a.cause };
    added++;
  }
  if (added) await env.NJT_KV.put(key, JSON.stringify(cur));
}
// NJ Transit's rail advisories (getStationMSG): every station's when NJ Transit
// answers for none named, else the busiest stations'. Text, kind, when, link.
const NJT_LOG_STATIONS = ['NY', 'SE', 'NP', 'HB', 'TR', 'ND', 'LB', 'MP'];
async function logNjt(env) {
  if (!env.NJT_USERNAME || !env.NJT_PASSWORD) return;
  const now = Date.now(), key = `alog:njt:${nyDate(now).slice(0, 7)}`;
  let msgs = await njtCall(env, 'getStationMSG', { station: '', line: '' }).catch(() => null);
  if (!Array.isArray(msgs)) msgs = (await Promise.all(NJT_LOG_STATIONS.map((station) => njtCall(env, 'getStationMSG', { station, line: '' }).catch(() => [])))).flat();
  msgs = (msgs || []).filter((m) => m && m.MSG_TEXT);
  if (!msgs.length) return;
  const cur = (await env.NJT_KV.get(key, 'json')) || {};
  // (The same message from several stations, some copies without an id: once, by its text.)
  const have = new Set(Object.values(cur).map((x) => x.text));
  let added = 0;
  for (const m of msgs) {
    const text = String(m.MSG_TEXT).replace(/\s+/g, ' ').trim().slice(0, 2000);
    const id = String(m.MSG_ID || '') || text.slice(0, 80);
    if (cur[id] || have.has(text)) continue;
    have.add(text);
    cur[id] = { t: now, text, type: String(m.MSG_TYPE || '').slice(0, 40), pub: String(m.MSG_PUBDATE || '').slice(0, 40), url: String(m.MSG_URL || '').slice(0, 300), lines: String(m.MSG_LINES || m.MSG_LINE || '').slice(0, 200) };
    added++;
  }
  if (added) await env.NJT_KV.put(key, JSON.stringify(cur));
}
async function logPath(env) {
  const now = Date.now(), month = nyDate(now).slice(0, 7);
  const key = `alog:path:${month}`;
  let got;
  try { got = await (await upstream(PATH_ALERTS, 60)).json(); } catch { return; }
  if (!Array.isArray(got) || !got.length) return;
  const cur = (await env.NJT_KV.get(key, 'json')) || {};
  let added = 0;
  for (const x of got) {
    const id = String(x.messageid || x.ebmid || '');
    if (!id || cur[id]) continue;
    const t = +((/\d+/.exec(x.sentdate2 || '') || [])[0] || now);
    cur[id] = { t, subj: String(x.Subject || '').slice(0, 300), text: String(x.SentMessage || '').replace(/\s+/g, ' ').trim().slice(0, 2000), tpl: String(x.TemplateName || '').slice(0, 100), state: String(x.state || '').slice(0, 20) };
    added++;
  }
  if (added) await env.NJT_KV.put(key, JSON.stringify(cur));
}
async function alertLog(env, src, month) {
  if (!ALOG_SRCS.includes(src) || !/^\d{4}-\d{2}$/.test(month)) return fail(400, 'src=path|njt|njtbus|amtrak&month=YYYY-MM');
  return json(JSON.stringify((await env.NJT_KV.get(`alog:${src}:${month}`, 'json')) || {}), 600);
}

// /alerts/subway-lines?lines=A,C,E&stops=A27,127 (owner, Nov 26: any hub):
// subway notices about these lines or stations.
async function alerts(feed, aheadHours = 1, want = null) {
  const data = await (await upstream(MTA_ALERTS[feed === 'subway-gct' || feed === 'subway-lines' ? 'subway' : feed], 20)).json();
  const soon = Date.now() / 1000 + aheadHours * 3600;
  const now = Date.now() / 1000;
  const entity = (data.entity || []).filter((e) => {
    const a = e.alert || {};
    const meta = a['transit_realtime.mercury_alert'] || {};
    const early = +meta.display_before_active || 0;
    const periods = a.active_period || [];
    const live = !periods.length || periods.some((p) => (+p.start || 0) - early <= soon && now <= (+p.end || Infinity));
    if (!live) return false;
    if (feed === 'subway-gct') return (a.informed_entity || []).some((x) => GCT_LINES.has(x.route_id) || GCT_STOP.test(x.stop_id || ''));
    if (feed === 'subway-lines') return (a.informed_entity || []).some((x) => want.lines.has(String(x.route_id || '').replace(/X$/, '')) || want.stops.has(String(x.stop_id || '').replace(/[NS]$/, '')));
    if (feed !== 'subway') return true;
    return (a.informed_entity || []).some((x) => PENN_LINES.has(x.route_id) || PENN_STOP.test(x.stop_id || ''));
  // The full text is kept: for the subway it holds the MTA's alternatives
  // (transfer stations, shuttle buses), which the board maps; for the LIRR it
  // is used to leave out notices about Grand Central only.
  }).map((e) => ({ ...e, alert: { ...e.alert, header_text: plain(e.alert.header_text),
    description_text: plain(e.alert.description_text) } }));
  return JSON.stringify({ entity });
}

// ---------- NJ Transit RailData ----------
// NJ Transit's servers, tried in order: raildata.njt.gov (the address in the
// developer portal's current docs), the older production address, then test.
const NJT_HOSTS = ['https://raildata.njt.gov/api/TrainData/', 'https://raildata.njtransit.com/api/TrainData/', 'https://testraildata.njtransit.com/api/TrainData/'];
let NJT_API = NJT_HOSTS[0];
const TOKEN_BASE = 'https://penn-board-relay.internal/njt-token';
let njtToken = '', njtTokenFor = '';

async function njtPost(endpoint, fields, host = NJT_API) {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) body.append(k, v);
  const res = await fetch(host + endpoint, { method: 'POST', body, headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`NJ Transit answered ${res.status} to ${endpoint}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}
// NJ Transit limits how many tokens a login may get per day, so the token is
// kept (in memory, and in this location's cache for other instances).
// NJ Transit allows only 10 sign-ins a day per login, and Cloudflare runs
// this relay in many places at once. The token is therefore kept in Workers KV
// (NJT_KV), which every location shares, so the whole relay normally signs in
// once a day. If NJ Transit says the day's sign-ins are used up, the relay
// stops trying until midnight in New York.
const KV_TOKEN = 'token', KV_BLOCKED = 'signin-blocked';
// /njt-day: the day schedule kept in KV, how long it counts as fresh, and the
// hold after NJ Transit refuses (until midnight in New York, or an hour).
const NJT_DAY_KV = 'njt-day:NY', NJT_DAY_HOLD = 'njt-day:hold', NJT_DAY_FRESH_MS = 8 * 3600 * 1000;
const secondsToNyMidnight = () => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date()).map((x) => [x.type, +x.value]));
  return Math.max(60, 86400 - (p.hour * 3600 + p.minute * 60 + p.second) + 120);
};
async function getToken(env, fresh) {
  const setup = env.NJT_PROD_USERNAME ? 'prod' : 'test';
  if (njtTokenFor !== setup) { njtToken = ''; njtTokenFor = setup; }
  const kv = env.NJT_KV;
  if (!fresh && njtToken) return njtToken;
  if (!fresh && kv) {
    const k = await kv.get(`${KV_TOKEN}-${setup}`, 'json');
    if (k && k.token && k.host) { njtToken = k.token; NJT_API = k.host; return njtToken; }
  }
  if (!fresh) {
    // A token this location kept before KV was added: share it.
    const hit = await caches.default.match(`${TOKEN_BASE}-${setup}`);
    if (hit) {
      const k = await hit.json().catch(() => ({}));
      if (k.token && k.host) {
        njtToken = k.token; NJT_API = k.host;
        if (kv) await kv.put(`${KV_TOKEN}-${setup}`, JSON.stringify(k), { expirationTtl: 82800 });
        return njtToken;
      }
    }
  }
  if (kv && await kv.get(KV_BLOCKED)) throw new Error('NJ Transit sign-ins are used up for today; trying again after midnight');
  // Each login is tried on each server, production addresses first.
  const creds = [env.NJT_PROD_USERNAME && [env.NJT_PROD_USERNAME, env.NJT_PROD_PASSWORD], [env.NJT_USERNAME, env.NJT_PASSWORD]].filter(Boolean);
  const logins = NJT_HOSTS.flatMap((h) => creds.map(([u, p]) => [h, u, p]));
  let r = null; const tried = [];
  for (const [host, user, pass] of logins) {
    const login = { username: String(user).trim(), password: String(pass).trim() };
    try { r = await njtPost('getToken', login, host); } catch (e) {
      tried.push(`${new URL(host).host}: ${e.message}`); r = null;
      if (/daily usage|limit/i.test(e.message)) { if (kv) await kv.put(KV_BLOCKED, '1', { expirationTtl: secondsToNyMidnight() }); break; }
      continue;
    }
    if (r && r.UserToken) { NJT_API = host; break; }
    tried.push(`${new URL(host).host}: ${(r && r.errorMessage) || 'no token'}`);
  }
  if (!r || !r.UserToken) throw new Error(`NJ Transit did not accept the login (${tried.join('; ')})`);
  njtToken = r.UserToken;
  const keep = JSON.stringify({ token: njtToken, host: NJT_API });
  if (kv) await kv.put(`${KV_TOKEN}-${setup}`, keep, { expirationTtl: 82800 });
  await caches.default.put(`${TOKEN_BASE}-${setup}`, new Response(keep, { headers: { 'cache-control': 'max-age=82800' } }));
  return njtToken;
}
async function njtCall(env, endpoint, fields) {
  // A token NJ Transit no longer accepts comes back as "Invalid token": sign
  // in again, once. (Other errors don't use up a sign-in.)
  try {
    const r = await njtPost(endpoint, { token: await getToken(env, false), ...fields });
    if (!(r && !Array.isArray(r) && /token/i.test(r.errorMessage || ''))) return r;
  } catch (e) {
    if (!/invalid token|token/i.test(e.message) || /did not accept|used up/i.test(e.message)) throw e;
  }
  if (env.NJT_KV) await env.NJT_KV.delete(`${KV_TOKEN}-${env.NJT_PROD_USERNAME ? 'prod' : 'test'}`);
  return njtPost(endpoint, { token: await getToken(env, true), ...fields });
}
// ?station= on /njt and /njt-day: an NJ Transit station code (two letters or
// digits), NY when not given; null when it isn't one.
function njtStationParam(request) {
  const s = (new URL(request.url).searchParams.get('station') || 'NY').trim().toUpperCase();
  return /^[A-Z0-9]{2}$/.test(s) ? s : null;
}
async function newarkBoards(env) {
  const key = new Request('https://penn-board-relay.internal/njt-newark-boards');
  try { const h = await caches.default.match(key); if (h) return await h.json(); } catch {}
  const boards = await Promise.all(['NP', 'ND'].map((station) => njtCall(env, 'getTrainSchedule', { station }).catch(() => null)));
  const items = boards.flatMap((b) => (b && b.ITEMS) || []);
  await caches.default.put(key, new Response(JSON.stringify(items), { headers: { 'cache-control': 'max-age=120' } }));
  return items;
}
// Another station's board (owner, Dec 4: Secaucus, Newark Penn, Hoboken):
// its departures and messages as sent. Arrivals are New York's only.
async function njtStation(env, station) {
  if (!env.NJT_USERNAME || !env.NJT_PASSWORD) throw new Error('NJ Transit login not set');
  const msgKey = new Request(`https://penn-board-relay.internal/njt-msg/${station}`);
  const messages = async () => {
    try { const h = await caches.default.match(msgKey); if (h) return await h.json(); } catch {}
    const m = await njtCall(env, 'getStationMSG', { station, line: '' }).catch(() => null);
    const list = Array.isArray(m) ? m : [];
    if (m) await caches.default.put(msgKey, new Response(JSON.stringify(list), { headers: { 'cache-control': 'max-age=300' } }));
    return list;
  };
  const [sched, msgs] = await Promise.all([njtCall(env, 'getTrainSchedule', { station }), messages()]);
  if (!sched || !sched.ITEMS) throw new Error((sched && sched.errorMessage) || 'NJ Transit sent no departures');
  return JSON.stringify({ STATION: station, ITEMS: sched.ITEMS, MESSAGES: msgs, ARRIVALS: [] });
}
async function njt(env) {
  if (!env.NJT_USERNAME || !env.NJT_PASSWORD) throw new Error('NJ Transit login not set');
  // Arrivals: trains to New York, from the boards of the stations they pass
  // on the way: Secaucus (most), and for those that skip it, Newark Penn
  // (Northeast Corridor, Coast Line, Raritan Valley) and Newark Broad St
  // (Morris & Essex, Montclair-Boonton). Each lists the train's stops with
  // its New York Penn time. The Newark boards are read every 2 minutes.
  const [sched, msgs, sec, nwk] = await Promise.all([
    njtCall(env, 'getTrainSchedule', { station: 'NY' }),
    njtCall(env, 'getStationMSG', { station: 'NY', line: '' }).catch(() => []),
    njtCall(env, 'getTrainSchedule', { station: 'SE' }).catch(() => null),
    newarkBoards(env),
  ]);
  if (!sched || !sched.ITEMS) throw new Error((sched && sched.errorMessage) || 'NJ Transit sent no departures');
  const goesToNy = (it) => /new york/i.test(it.DESTINATION || '') && (it.STOPS || []).some((x) => /new york penn/i.test(x.STATIONNAME || ''));
  const toNy = [];
  const have = new Set();
  // Secaucus first (closest to New York, so the freshest times), then Newark.
  for (const it of [...((sec && sec.ITEMS) || []), ...nwk]) {
    if (!goesToNy(it) || have.has(it.TRAIN_ID)) continue;
    have.add(it.TRAIN_ID); toNy.push(it);
  }
  // A train leaves Secaucus's list once it departs there, about 12 minutes
  // before New York: remember the ones seen (in this location's cache) until
  // 10 minutes after their New York time.
  const seenKey = new Request('https://penn-board-relay.internal/njt-arrivals-seen');
  let seen = [];
  try { const h = await caches.default.match(seenKey); if (h) seen = await h.json(); } catch {}
  const nyAt = (it) => { const x = (it.STOPS || []).find((y) => /new york penn/i.test(y.STATIONNAME || '')); return x ? Date.parse(String(x.TIME_UTC_FORMAT || '').replace(/^(\d+)-(\w+)-(\d+) /, '$2 $1 $3 ') + ' UTC') : NaN; };
  const ids = new Set(toNy.map((it) => it.TRAIN_ID));
  // Past Secaucus and Newark, a train is followed on its own (NJ Transit's
  // live stop list for that train, read at most every 45 s), so a train held
  // on the way in keeps updating and stays listed until NJ Transit marks it
  // at New York; then for 10 more minutes. (Given up 3 hours past its time.)
  const nyStop = (it) => (it.STOPS || []).find((y) => /new york penn/i.test(y.STATIONNAME || ''));
  const arrivedAt = (it) => { const x = nyStop(it); return x && /^yes$/i.test(String(x.DEPARTED || '')) ? nyAt(it) : 0; };
  const kept = [];
  for (const old of seen) {
    if (ids.has(old.TRAIN_ID)) continue;
    let it = old;
    const done = arrivedAt(it);
    if (done ? done < Date.now() - 10 * 60000 : nyAt(it) < Date.now() - 3 * 3600000) continue;
    if (!done) {
      const k = new Request(`https://penn-board-relay.internal/njt-stops/${encodeURIComponent(old.TRAIN_ID)}`);
      let fresh = null;
      try { const h = await caches.default.match(k); if (h) fresh = await h.json(); } catch {}
      if (!fresh) {
        fresh = await njtCall(env, 'getTrainStopList', { train: old.TRAIN_ID }).catch(() => null);
        if (fresh) await caches.default.put(k, new Response(JSON.stringify(fresh), { headers: { 'cache-control': 'max-age=45' } }));
      }
      const stops = fresh && (fresh.STOPS || (Array.isArray(fresh) && fresh[0] && fresh[0].STOPS));
      if (Array.isArray(stops) && stops.some((y) => /new york penn/i.test(y.STATIONNAME || ''))) it = { ...old, STOPS: stops };
    }
    kept.push({ ...it, PAST_SECAUCUS: true });
  }
  const arrivals = [...toNy, ...kept];
  if (sec && sec.ITEMS) await caches.default.put(seenKey, new Response(JSON.stringify(arrivals.map(({ PAST_SECAUCUS, ...it }) => it)), { headers: { 'cache-control': 'max-age=3600' } }));
  return JSON.stringify({ ITEMS: sched.ITEMS, MESSAGES: Array.isArray(msgs) ? msgs : [], ARRIVALS: arrivals });
}

// ---------- NJ Transit buses (BUSDATA web API, BUSDV2; owner's developer login) ----------
// Per NJ Transit's BUSDATA V1 document: POST form fields; authenticateUser gives a
// token (~24 h), kept in KV like the rail one so the relay signs in about once a day.
const BUS_HOSTS = ['https://pcsdata.njtransit.com/api/BUSDV2/', 'https://testpcsdata.njtransit.com/api/BUSDV2/'];
async function busPost(host, endpoint, fields) {
  const body = new FormData();
  for (const [k, v] of Object.entries(fields)) body.append(k, v);
  const res = await fetch(host + endpoint, { method: 'POST', body, headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`NJ Transit bus answered ${res.status} to ${endpoint}`);
  return res.json();
}
async function busToken(env, fresh) {
  const kv = env.NJT_KV;
  if (!fresh && kv) { const k = await kv.get('bus-token', 'json'); if (k && k.token) return k; }
  if (kv && await kv.get('bus-signin-blocked')) throw new Error('NJ Transit bus sign-ins paused for today');
  const tried = [];
  for (const host of BUS_HOSTS) {
    try {
      const r = await busPost(host, 'authenticateUser', { username: String(env.NJT_USERNAME).trim(), password: String(env.NJT_PASSWORD).trim() });
      if (r && String(r.Authenticated).toLowerCase() === 'true' && r.UserToken) {
        const k = { token: r.UserToken, host };
        if (kv) await kv.put('bus-token', JSON.stringify(k), { expirationTtl: 20 * 3600 });
        return k;
      }
      tried.push(`${new URL(host).host}: not accepted`);
    } catch (e) { tried.push(`${new URL(host).host}: ${e.message}`); }
  }
  if (kv) await kv.put('bus-signin-blocked', '1', { expirationTtl: 3600 });
  throw new Error(`NJ Transit bus login not accepted (${tried.join('; ')})`);
}
async function busCall(env, endpoint, fields) {
  let k = await busToken(env, false);
  let r = await busPost(k.host, endpoint, { token: k.token, ...fields });
  if (r && !Array.isArray(r) && /token/i.test(r.errorMessage || '')) {
    if (env.NJT_KV) await env.NJT_KV.delete('bus-token');
    k = await busToken(env, true);
    r = await busPost(k.host, endpoint, { token: k.token, ...fields });
  }
  return r;
}


// ---------- GitHub Actions caller check (OIDC) ----------
// A workflow in the owner's repository can ask GitHub for a short-lived signed
// ID token (audience "penn-board-relay"). It's checked here against GitHub's
// published keys: signature, issuer, audience, expiry and repository.
const GH_ISS = 'https://token.actions.githubusercontent.com';
const GH_REPO = 'vexel420/penn-board';
const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
async function githubActionsCaller(request) {
  try {
    const m = /^Bearer\s+(.+)$/i.exec(request.headers.get('authorization') || '');
    if (!m) return false;
    const [h, p, sig] = m[1].split('.');
    const head = JSON.parse(new TextDecoder().decode(b64u(h)));
    const claims = JSON.parse(new TextDecoder().decode(b64u(p)));
    const now = Date.now() / 1000;
    if (head.alg !== 'RS256' || claims.iss !== GH_ISS || claims.aud !== 'penn-board-relay' || claims.repository !== GH_REPO || !(claims.exp > now) || claims.nbf > now + 60) return false;
    const jwks = await (await fetch(`${GH_ISS}/.well-known/jwks`, { cf: { cacheTtl: 3600 } })).json();
    const jwk = (jwks.keys || []).find((k) => k.kid === head.kid);
    if (!jwk) return false;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64u(sig), new TextEncoder().encode(`${h}.${p}`));
  } catch { return false; }
}

// ---------- How late trains really leave (owner, Dec 1: "usually N min late") ----------
// Every 10 minutes (the Worker's cron trigger) the departures that just left,
// or are about to, are noted with how late they were, in one KV record per New
// York day ("hist:YYYY-MM-DD": { key: minutes late }), so the free plan's daily
// KV writes are plenty (144 a day). A key is hub|carrier|train|day type|time:
//   LIRR and Metro-North: TrainTime's own record of when the train left the hub
//     (stops[].act_depart_time against sched_time): exact.
//   NJ Transit and Amtrak at Penn: NJ Transit's board (SEC_LATE) just before
//     the train's time; the latest reading wins.
//   NJ Transit buses at Port Authority: the bus's expected time against its
//     scheduled one, just before it leaves.
// Records keep 35 days. /delay-history summarises the last 28.
const HIST_DAYS = 28;
const nyParts = (ms) => { const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(ms)).forEach((x) => { p[x.type] = x.value; }); return p; };
const nyDate = (ms) => { const p = nyParts(ms); return `${p.year}-${p.month}-${p.day}`; };
const dayType = (ms) => { const w = nyParts(ms).weekday; return w === 'Sat' ? 'sa' : w === 'Sun' ? 'su' : 'wk'; };
const hhmm = (ms) => { const p = nyParts(ms); return `${p.hour}${p.minute}`; };
const histKey = (hub, carrier, train, schedMs) => `${hub}|${carrier}|${String(train).replace(/^0+(?=\d)/, '')}|${dayType(schedMs)}|${hhmm(schedMs)}`;
const NJT_MONTHS = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
// "30-Nov-2026 12:01:00 PM" (New York time) -> epoch ms.
function njtWhen(s) {
  const m = /^(\d+)-(\w+)-(\d+) (\d+):(\d+):\d+ (AM|PM)$/.exec(String(s || '').trim());
  if (!m) return null;
  const guess = Date.UTC(+m[3], NJT_MONTHS[m[2]], +m[1], (+m[4] % 12) + (m[6] === 'PM' ? 12 : 0), +m[5]);
  // New York is 4 or 5 hours behind UTC: pick the one that reads back right.
  for (const off of [5, 4]) { const t = guess + off * 3600e3; if (hhmm(t) === `${String((+m[4] % 12) + (m[6] === 'PM' ? 12 : 0)).padStart(2, '0')}${m[5]}`) return t; }
  return guess + 5 * 3600e3;
}
async function recordDelays(env) {
  if (!env.NJT_KV) return;
  const now = Date.now();
  const seen = {}; // key -> minutes late
  const tt = (rr) => fetch(`https://backend-unified.mylirr.org/locations?geometry=NONE&railroad=${rr}`, { headers: { 'accept-version': '3.0' } }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  const [lirr, mnr] = await Promise.all([tt('LIRR'), tt('MNR')]);
  for (const [list, carrier, hubs] of [[lirr, 'lirr', { NYK: 'nyp', GCT: 'gct' }], [mnr, 'mnr', { '0NY': 'gct' }]]) {
    for (const t of Array.isArray(list) ? list : []) {
      const stops = (t.details && t.details.stops) || [];
      const first = stops[0];
      // Departures from the hub: trains that start there and have left.
      if (!first || !hubs[first.code] || !first.act_depart_time || !first.sched_time) continue;
      if (now / 1000 - first.act_depart_time > 3 * 3600) continue;
      seen[histKey(hubs[first.code], carrier, t.train_num, first.sched_time * 1000)] = Math.round((first.act_depart_time - first.sched_time) / 60);
    }
  }
  try {
    const r = await njtCall(env, 'getTrainSchedule', { station: 'NY' });
    for (const x of (r && r.ITEMS) || []) {
      const sched = njtWhen(x.SCHED_DEP_DATE);
      if (!sched || sched > now + 5 * 60e3 || /cancel/i.test(x.STATUS || '')) continue;
      const amtrak = /^A\d/.test(x.TRAIN_ID || '');
      seen[histKey('nyp', amtrak ? 'amtrak' : 'njt', String(x.TRAIN_ID).replace(/^A(?=\d)/, ''), sched)] = Math.max(0, Math.round((+x.SEC_LATE || 0) / 60));
    }
  } catch {}
  try {
    const r = await busCall(env, 'getBusDV', { stop: 'PABT', direction: '', route: '', IP: '' });
    for (const x of (r && r.DVTrip) || []) {
      const m = /^(\d+)\/(\d+)\/(\d+) (\d+):(\d+):\d+ (AM|PM)$/.exec(x.sched_dep_time || '');
      if (!m || !x.vehicle_id || x.vehicle_id === 'EMPTY') continue;
      const sched = njtWhen(`${m[2]}-${Object.keys(NJT_MONTHS)[+m[1] - 1]}-${m[3]} ${m[4]}:${m[5]}:00 ${m[6]}`);
      const inMin = /in (\d+) min/i.exec(x.departurestatus || '');
      if (!sched || !inMin || +inMin[1] > 5) continue;
      seen[histKey('pabt', 'njtbus', x.public_route, sched)] = Math.max(0, Math.round((now + +inMin[1] * 60e3 - sched) / 60e3));
    }
  } catch {}
  if (!Object.keys(seen).length) return;
  // Filed under today's New York date (the key carries the train's own time and day type).
  const key = `hist:${nyDate(now)}`;
  const cur = (await env.NJT_KV.get(key, 'json')) || {};
  await env.NJT_KV.put(key, JSON.stringify({ ...cur, ...seen }), { expirationTtl: 35 * 86400 });
}
async function delayHistory(env, hub) {
  const out = {};
  const days = [];
  for (let i = 1; i <= HIST_DAYS; i++) days.push(nyDate(Date.now() - i * 86400e3));
  days.unshift(nyDate(Date.now()));
  const recs = await Promise.all(days.map((d) => env.NJT_KV.get(`hist:${d}`, 'json').catch(() => null)));
  const all = {};
  for (const rec of recs) for (const [k, v] of Object.entries(rec || {})) {
    if (!k.startsWith(`${hub}|`)) continue;
    const id = k.slice(hub.length + 1);
    (all[id] = all[id] || []).push(v);
  }
  for (const [id, v] of Object.entries(all)) {
    v.sort((a, b) => a - b);
    out[id] = { n: v.length, med: v[Math.floor(v.length / 2)], p80: v[Math.min(v.length - 1, Math.floor(v.length * 0.8))], late5: v.filter((x) => x >= 5).length };
  }
  return { hub, days: HIST_DAYS, trains: out };
}

// Venues for Ticketmaster's Discovery API (looked up by name and city).
// [the venue as the boards name it, Ticketmaster's state]. (Dec 8: every
// venue board; Ticketmaster's city names vary, Bronx / Queens / Flushing, so
// the venue is matched by name and state.)
const TM_VENUES = [['Madison Square Garden', 'NY'], ['UBS Arena', 'NY'], ['Barclays Center', 'NY'], ['Yankee Stadium', 'NY'], ['Citi Field', 'NY'],
  ['Forest Hills Stadium', 'NY'], ['MetLife Stadium', 'NJ'], ['Prudential Center', 'NJ'], ['Sports Illustrated Stadium', 'NJ']];

// /events, and the push alerts' event crowds (owner, Dec 8).
// Big events that crowd the stations (owner, Nov 25): games and shows
// at Madison Square Garden (right above Penn) and UBS Arena (LIRR to
// Elmont-UBS Arena), from Ticketmaster once its key is set. Hockey is
// in docs/events.json (the NHL's schedule, rebuilt daily). Cached 3 hours.
async function relayEvents(env) {
  const cache = caches.default, key = new Request('https://relay.local/events-v5', { method: 'GET' });
  const hit = await cache.match(key);
  if (hit) return hit;
  const out = [], errors = [];
  const now = Date.now();
  // Knicks games and concerts: the NBA blocks automated access to its
  // files, so these come from Ticketmaster's official Discovery API once
  // the TICKETMASTER_KEY secret is set. Owner-listed events: docs/events-extra.json.
  if (env.TICKETMASTER_KEY) {
    const tm = (path) => fetch(`https://app.ticketmaster.com/discovery/v2/${path}&apikey=${env.TICKETMASTER_KEY}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))));
    const iso = (t) => new Date(t).toISOString().slice(0, 19) + 'Z';
    for (const [name, state] of TM_VENUES) {
      try {
        const v = await tm(`venues.json?keyword=${encodeURIComponent(name)}&stateCode=${state}&size=20`);
        const venue = ((v._embedded && v._embedded.venues) || []).find((x) => x.name === name);
        if (!venue) { errors.push(`Ticketmaster: no venue ${name}`); continue; }
        const d = await tm(`events.json?venueId=${venue.id}&size=50&sort=date,asc&startDateTime=${iso(now - 6 * 3600e3)}&endDateTime=${iso(now + 8 * 86400e3)}`);
        for (const e of (d._embedded && d._embedded.events) || []) {
          const start = e.dates && e.dates.start && e.dates.start.dateTime;
          if (!start || /cancel|postpon/i.test((e.dates.status && e.dates.status.code) || '')) continue;
          if (/parking|suite|premium|hospitality|tour package/i.test(e.name)) continue;
          const cls = JSON.stringify(e.classifications || []);
          if (/hockey/i.test(cls)) continue; // hockey comes from the NHL
          out.push({ id: `tm-${e.id}`, kind: /basketball/i.test(cls) ? 'basketball' : /sports/i.test(cls) ? 'sports' : 'show', venue: name, start, title: e.name, source: 'Ticketmaster' });
        }
      } catch (err) { errors.push(`Ticketmaster ${name}`); }
    }
  }
  out.sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
  const res = json(JSON.stringify({ events: out, errors, at: new Date().toISOString() }), errors.length ? 600 : 3 * 3600);
  await cache.put(key, res.clone());
  return res;
}

// ---------- Push notifications (owner, Dec 8) ----------
// Standard Web Push (RFC 8030/8291/8292), so it works with the phone's own
// notification service even when the board is closed. Nothing about the
// rider is kept but what the page sends: its push address (a random URL from
// the browser's push service), the lines and venues it follows, and the
// trains it watches. The signing key is the Worker secret VAPID_JWK (a P-256
// private key as JSON); its public half is served at /push/key.
//
//   GET  /push/key      the public key the page subscribes with
//   POST /push/save     {sub, lines, planned, venues, watches} for one phone
//   POST /push/delete   {endpoint} forget that phone
//   POST /push/test     {endpoint} send it a test notification now
//
// Kept in NJT_KV: push:index (the phones' ids), push:s:<id> (one phone's
// choices, written only by the page) and push:state (what the scheduled run
// has seen and sent, written only by it), so the two never overwrite each
// other. Workers KV allows 1,000 writes a day on the free plan: the
// scheduled run writes push:state only when something changed.
// Every minute ("* * * * *"): watched trains (track posted or changed,
// running late, cancelled, final call 2 min before, leave-by). Every 5 min:
// new subway notices for followed lines, and crowds 2 hours before an event
// at a followed venue.
const PUSH_SUB = 'https://vexel420.github.io/penn-board/';
const PUSH_HOST = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9-]+\.notify\.windows\.com)$/;
const PUSH_MAX = 300; // phones
const te = new TextEncoder();
const enc64u = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(String(s).replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(s).length + 3) % 4)), (c) => c.charCodeAt(0));
const cat = (...parts) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out; };
let vapidSign = null, vapidFor = '';
function vapidPublic(env) {
  const j = JSON.parse(env.VAPID_JWK);
  return enc64u(cat(new Uint8Array([4]), unb64u(j.x), unb64u(j.y)));
}
async function vapidHeader(env, endpoint) {
  if (vapidFor !== env.VAPID_JWK) {
    const { kty, crv, d, x, y } = JSON.parse(env.VAPID_JWK);
    vapidSign = await crypto.subtle.importKey('jwk', { kty, crv, d, x, y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    vapidFor = env.VAPID_JWK;
  }
  const part = (o) => enc64u(te.encode(JSON.stringify(o)));
  const unsigned = `${part({ typ: 'JWT', alg: 'ES256' })}.${part({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: PUSH_SUB })}`;
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, vapidSign, te.encode(unsigned));
  return `vapid t=${unsigned}.${enc64u(sig)}, k=${vapidPublic(env)}`;
}
// RFC 8291 (aes128gcm): the message is readable only by that browser.
async function pushBody(keys, text) {
  const uaPub = unb64u(keys.p256dh), auth = unb64u(keys.auth);
  const mine = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', mine.publicKey));
  const theirs = await crypto.subtle.importKey('raw', uaPub, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = await crypto.subtle.deriveBits({ name: 'ECDH', public: theirs }, mine.privateKey, 256);
  const hkdf = async (salt, ikm, info, bits) => crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info },
    await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']), bits);
  const ikm = await hkdf(auth, shared, cat(te.encode('WebPush: info\0'), uaPub, asPub), 256);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await crypto.subtle.importKey('raw', await hkdf(salt, ikm, te.encode('Content-Encoding: aes128gcm\0'), 128), 'AES-GCM', false, ['encrypt']);
  const iv = await hkdf(salt, ikm, te.encode('Content-Encoding: nonce\0'), 96);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, cek, cat(te.encode(text), new Uint8Array([2]))));
  const head = new Uint8Array(21);
  head.set(salt); new DataView(head.buffer).setUint32(16, 4096); head[20] = 65;
  return cat(head, asPub, sealed);
}
// -> the push service's status: 201 sent; 404 or 410, the phone has unsubscribed.
async function sendPush(env, sub, msg, ttl = 1800) {
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: { authorization: await vapidHeader(env, sub.endpoint), 'content-encoding': 'aes128gcm', 'content-type': 'application/octet-stream', ttl: String(ttl), urgency: 'high' },
    body: await pushBody(sub.keys, JSON.stringify(msg)),
  });
  return res.status;
}
async function pushId(endpoint) {
  return enc64u(await crypto.subtle.digest('SHA-256', te.encode(endpoint))).slice(0, 22);
}
function pushSubOk(sub) {
  try {
    const u = new URL(sub.endpoint);
    return u.protocol === 'https:' && PUSH_HOST.test(u.hostname) && sub.endpoint.length < 1000
      && unb64u(sub.keys.p256dh).length === 65 && unb64u(sub.keys.auth).length === 16;
  } catch { return false; }
}
const clean = (s, n = 60) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').slice(0, n);
// The board a notification opens: one of the site's pages, with its query (a
// board for any station, station.html?s=D35, or one made from a route,
// station.html?s=…&to=…&via=…, Dec 22: 30 characters cut those off), else ''.
const pushPage = (x) => { const s = clean(x, 300); return /^[a-z0-9-]{1,30}\.html(\?[A-Za-z0-9=&%._,~-]{1,260})?$/.test(s) ? s : ''; };
async function pushRequest(request, env, pathname) {
  if (!env.NJT_KV || !env.VAPID_JWK) return fail(503, 'Notifications aren’t set up on the relay');
  if (pathname === '/push/key') return new Response(JSON.stringify({ key: vapidPublic(env) }), { headers: { ...CORS, 'content-type': 'application/json' } });
  if (request.method !== 'POST') return fail(405, 'Method not allowed');
  const text = await request.text();
  if (text.length > 20000) return fail(413, 'Too much');
  let b; try { b = JSON.parse(text); } catch { return fail(400, 'Not JSON'); }
  const endpoint = String((b.sub && b.sub.endpoint) || b.endpoint || '');
  const id = await pushId(endpoint);
  const ok = (o) => new Response(JSON.stringify({ ok: true, ...o }), { headers: { ...CORS, 'content-type': 'application/json' } });
  const index = (await env.NJT_KV.get('push:index', 'json')) || [];
  if (pathname === '/push/delete') {
    if (index.includes(id)) await env.NJT_KV.put('push:index', JSON.stringify(index.filter((x) => x !== id)));
    await env.NJT_KV.delete(`push:s:${id}`);
    return ok({});
  }
  if (pathname === '/push/test') {
    const rec = await env.NJT_KV.get(`push:s:${id}`, 'json');
    if (!rec) return fail(404, 'This phone isn’t signed up');
    const st = await sendPush(env, rec.sub, { title: 'Notifications are on', body: 'This is how alerts from the board will look.', tag: 'test', url: rec.page || './' }, 300);
    return st < 300 ? ok({ status: st }) : fail(502, `The push service answered ${st}`);
  }
  if (pathname !== '/push/save') return fail(404, 'Not found');
  if (!pushSubOk(b.sub)) return fail(400, 'Not a push address this relay accepts');
  if (!index.includes(id) && index.length >= PUSH_MAX) return fail(507, 'Too many phones signed up');
  const nowS = Date.now() / 1000;
  const rec = {
    sub: { endpoint, keys: { p256dh: clean(b.sub.keys.p256dh, 100), auth: clean(b.sub.keys.auth, 40) } },
    page: pushPage(b.page) || './',
    lines: [...new Set((b.lines || []).map((x) => clean(x, 3).toUpperCase()).filter((x) => /^[A-Z0-9]{1,2}$/.test(x)))].slice(0, 30),
    planned: !!b.planned,
    venues: (b.venues || []).slice(0, 12).map((v) => [clean(v[0], 40), clean(v[1], 30)]).filter((v) => v[0]),
    watches: (b.watches || []).filter((w) => w && /^(lirr|mnr|njt)$/.test(w.rr) && +w.dep > nowS - 3 * 3600).slice(0, 8).map((w) => ({
      k: clean(w.k, 40), rr: w.rr, st: clean(w.st, 4), train: clean(w.train, 10), dep: Math.round(+w.dep), place: clean(w.place, 50),
      who: clean(w.who, 20), leave: Math.max(0, Math.min(90, Math.round(+w.leave || 0))), page: pushPage(w.page), hub: clean(w.hub, 40),
    })),
    at: Math.round(nowS),
  };
  await env.NJT_KV.put(`push:s:${id}`, JSON.stringify(rec));
  if (!index.includes(id)) await env.NJT_KV.put('push:index', JSON.stringify([...index, id]));
  return ok({ id });
}

const nyClock = (s) => new Date(s * 1000).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' }).replace(' AM', ' am').replace(' PM', ' pm');
// One watched train, as its railroad reports it now (null: not listed).
async function watchedNow(env, rr, st, cache) {
  const key = `${rr}|${st}`;
  if (!(key in cache)) {
    cache[key] = (async () => {
      if (rr === 'njt') {
        const s = await njtCall(env, 'getTrainSchedule', { station: st });
        return ((s && s.ITEMS) || []).map((it) => {
          const sched = njtWhen(it.SCHED_DEP_DATE) / 1000, late = Math.max(0, +it.SEC_LATE || 0);
          return { train: String(it.TRAIN_ID || ''), sched, leaves: sched + late, late: Math.round(late / 60), track: String(it.TRACK || '').trim(), cx: /cancel/i.test(it.STATUS || ''), gone: false };
        });
      }
      const r = await fetch(`https://backend-unified.mylirr.org/arrivals/${st}`, { headers: { 'accept-version': '3.0', 'user-agent': 'Mozilla/5.0 (Penn Station board relay)' } });
      if (!r.ok) throw new Error(`TrainTime ${r.status}`);
      return ((await r.json()).arrivals || []).map((a) => {
        const otp = a.status && typeof a.status.otp === 'number' ? a.status.otp : 0, late = otp < 0 ? -otp : 0;
        return { train: String(a.train_num || ''), sched: a.time, leaves: a.time + late, late: Math.round(late / 60), track: a.track || '', cx: !!(a.status && a.status.canceled), gone: a.stop_status === 'DEPARTED' };
      });
    })().catch(() => null);
  }
  return cache[key];
}
async function pushTick(env, when) {
  if (!env.NJT_KV || !env.VAPID_JWK) return;
  const ids = (await env.NJT_KV.get('push:index', 'json')) || [];
  if (!ids.length) return;
  const recs = (await Promise.all(ids.map((id) => env.NJT_KV.get(`push:s:${id}`, 'json')))).map((r, i) => r && { ...r, id: ids[i] }).filter(Boolean);
  const state = (await env.NJT_KV.get('push:state', 'json')) || { w: {}, seen: {}, ev: {} };
  const before = JSON.stringify(state);
  const nowS = Date.now() / 1000;
  const out = []; // [rec, message]
  // Watched trains.
  const feeds = {}, live = {};
  for (const r of recs) for (const w of r.watches || []) {
    const sk = `${r.id}|${w.k}`;
    const p = state.w[sk] || {};
    if (p.done || nowS > w.dep + 3 * 3600) { live[sk] = 1; if (!p.done) state.w[sk] = { ...p, done: 1 }; continue; }
    const list = await watchedNow(env, w.rr, w.st, feeds);
    const t = list && list.find((x) => x.train === w.train && Math.abs(x.sched - w.dep) < 3 * 3600);
    live[sk] = 1;
    const s = { ...p };
    // Everything new about this train this minute goes in one notification,
    // which replaces its last one on the phone (same tag). Kept 5 min by the
    // push service: a late "final call" is worse than none.
    const said = [], msg = (body) => said.push(body);
    const leaves = t ? t.leaves : w.dep;
    if (t) {
      if (t.cx && !p.cx) msg(`Cancelled at ${w.hub || 'this station'}.`);
      if (!t.cx && t.track && p.seen && t.track !== p.track) msg(p.track ? `Track changed to ${t.track} (was ${p.track}).` : `Track ${t.track}.${t.late >= 2 ? ` Running ${t.late} min late.` : ''}`);
      if (!t.cx && p.seen && t.late >= 5 && (!p.late || Math.abs(t.late - p.late) >= 5)) msg(`Running ${t.late} min late, now about ${nyClock(t.leaves)}${t.track && t.track === p.track ? `, track ${t.track}` : ''}.`);
      if (!t.cx && p.seen && p.late >= 5 && t.late <= 1) msg('Back on time.');
      Object.assign(s, { seen: 1, track: t.track, late: t.late, cx: t.cx });
      if (t.gone) s.done = 1;
    } else if (p.seen && nowS > leaves) s.done = 1; // left the list after leaving
    if (!s.cx && !s.done && w.leave && !p.leave && nowS >= leaves - w.leave * 60 && nowS < leaves) {
      s.leave = 1; msg(`Time to go: leaves in ${Math.max(1, Math.round((leaves - nowS) / 60))} min${s.track ? ` from track ${s.track}` : ''}.`);
    }
    if (!s.cx && !s.done && t && !p.final && leaves - nowS <= 150 && leaves - nowS > -30) {
      s.final = 1; msg(`Final call: leaves in about ${Math.max(1, Math.round((leaves - nowS) / 60))} min${t.track && !said.length ? ` from track ${t.track}` : ''}.`);
    }
    if (said.length) out.push([r, { title: `${nyClock(w.dep)} ${w.who} to ${w.place}`.trim(), body: said.join(' '), tag: w.k, url: w.page || r.page }, 300]);
    state.w[sk] = s;
  }
  for (const k of Object.keys(state.w)) if (!live[k]) delete state.w[k];
  const every5 = new Date(when).getUTCMinutes() % 5 === 0;
  // Subway notices for followed lines (the MTA's text, as sent).
  const lines = new Set(recs.flatMap((r) => r.lines || []));
  if (every5 && lines.size) {
    try {
      const { entity } = JSON.parse(await alerts('subway-lines', 0.1, { lines, stops: new Set() }));
      const first = !state.seenInit;
      for (const e of entity) {
        const id = String(e.id);
        const fresh = !state.seen[id];
        state.seen[id] = Math.round(nowS);
        if (!fresh || first) continue;
        const a = e.alert || {}, meta = a['transit_realtime.mercury_alert'] || {};
        const type = String(meta.alert_type || 'Service change');
        const routes = [...new Set((a.informed_entity || []).map((x) => String(x.route_id || '').replace(/X$/, '')).filter((x) => lines.has(x)))];
        const head = (((a.header_text || {}).translation || [])[0] || {}).text || '';
        if (!head || !routes.length) continue;
        for (const r of recs) {
          if (!routes.some((x) => (r.lines || []).includes(x)) || (/^planned/i.test(type) && !r.planned)) continue;
          out.push([r, { title: `${routes.filter((x) => r.lines.includes(x)).join(' ')} · ${type}`, body: head.replace(/\[([A-Z0-9]+)\]/g, '$1').slice(0, 240), tag: `mta-${id}`.slice(0, 60), url: r.page }]);
        }
      }
      state.seenInit = 1;
      for (const [id, t] of Object.entries(state.seen)) if (nowS - t > 3 * 86400) delete state.seen[id];
    } catch {}
  }
  // Event crowds, 2 hours before the start.
  const venues = new Set(recs.flatMap((r) => (r.venues || []).map((v) => v[0])));
  if (every5 && venues.size) {
    try {
      const [a, b] = await Promise.all([
        fetch(`${PUSH_SUB}events.json`, { cf: { cacheTtl: 1800, cacheEverything: true } }).then((x) => (x.ok ? x.json() : { events: [] })).catch(() => ({ events: [] })),
        relayEvents(env).then((x) => x.json()).catch(() => ({ events: [] })),
      ]);
      const MIN = { hockey: 160, basketball: 150, baseball: 190, football: 200, soccer: 120, sports: 180, show: 180 };
      for (const e of [...(a.events || []), ...(b.events || [])]) {
        const start = Date.parse(e.start) / 1000;
        if (!venues.has(e.venue) || !(start - nowS <= 2 * 3600 && start - nowS > 3600) || state.ev[e.id]) continue;
        state.ev[e.id] = Math.round(nowS);
        const end = start + (MIN[e.kind] || 180) * 60;
        for (const r of recs) {
          const v = (r.venues || []).find((x) => x[0] === e.venue);
          if (!v) continue;
          out.push([r, { title: `${e.title} · ${nyClock(start)}`, body: `${e.venue}: expect crowds on the way in from about ${nyClock(start - 3600)}, and again when it lets out (around ${nyClock(end)}).`, tag: `ev-${e.id}`.slice(0, 60), url: v[1] || r.page }]);
        }
      }
      for (const [id, t] of Object.entries(state.ev)) if (nowS - t > 2 * 86400) delete state.ev[id];
    } catch {}
  }
  // Send (at most 40 a minute: the free plan allows 50 outside requests per run).
  const gone = new Set();
  for (const [r, m, ttl] of out.slice(0, 40)) {
    if (gone.has(r.id)) continue;
    const st = await sendPush(env, r.sub, m, ttl || 1800).catch(() => 0);
    if (st === 404 || st === 410) gone.add(r.id);
  }
  if (gone.size) {
    await env.NJT_KV.put('push:index', JSON.stringify(ids.filter((x) => !gone.has(x))));
    for (const id of gone) await env.NJT_KV.delete(`push:s:${id}`);
  }
  if (JSON.stringify(state) !== before) await env.NJT_KV.put('push:state', JSON.stringify(state));
}

export default {
  async fetch(request, env, ctx) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/push/')) return pushRequest(request, env, pathname).catch((e) => fail(500, String(e.message || e)));
    if (request.method !== 'GET') return fail(405, 'Method not allowed');
    try {
      if (pathname === '/nycferry' || pathname === '/nycferry-alerts') {
        const alerts = pathname === '/nycferry-alerts', secs = alerts ? 60 : 20;
        const r = await fetch(`https://nycferry.connexionz.net/rtt/public/utility/gtfsrealtime.aspx/${alerts ? 'alert' : 'tripupdate'}`, { cf: { cacheTtl: secs, cacheEverything: true } });
        if (!r.ok) return fail(502, `NYC Ferry answered ${r.status}`);
        return new Response(r.body, { headers: { ...CORS, 'content-type': 'application/x-protobuf', 'cache-control': `public, max-age=${secs}` } });
      }
      if (pathname === '/path') return json(await (await upstream(PATH_FEED, 15)).text(), 15);
      if (pathname === '/path-alerts') return json(await (await upstream(PATH_ALERTS, 20)).text(), 20);
      if (pathname === '/njt-bus-alerts') return json(JSON.stringify(await njtBusAlerts(env)), 60);
      if (pathname === '/alert-log') return alertLog(env, new URL(request.url).searchParams.get('src') || '', new URL(request.url).searchParams.get('month') || '');
      if (pathname === '/njt-server') {
        // Which NJ Transit server the relay is using (no data, no secrets).
        await getToken(env, false).catch(() => {});
        return json(JSON.stringify({ server: new URL(NJT_API).host }), 0);
      }
      if (pathname === '/njt-rail-gtfs') {
        // NJ Transit's rail timetable (GTFS zip) for the weekly rebuild only.
        // Locked: the caller must show a GitHub Actions ID token signed by GitHub
        // for the vexel420/penn-board repository (no shared secret to leak), or
        // the Worker secret REBUILD_KEY. The owner's login stays here.
        const given = request.headers.get('x-rebuild-key') || '';
        const keyOk = env.REBUILD_KEY && given.length === env.REBUILD_KEY.length && given === env.REBUILD_KEY;
        if (!keyOk && !(await githubActionsCaller(request))) return fail(403, 'Forbidden');
        const kv = env.NJT_KV;
        const base = 'https://raildata.njtransit.com/api/GTFSRT/';
        const post = async (url, fields) => { const b = new FormData(); for (const [k, v] of Object.entries(fields)) b.append(k, v); return fetch(url, { method: 'POST', body: b }); };
        let tok = kv && await kv.get('gtfs-token-rail');
        for (let attempt = 0; attempt < 2; attempt++) {
          if (!tok) {
            const r = await post(base + 'getToken', { username: String(env.NJT_USERNAME).trim(), password: String(env.NJT_PASSWORD).trim() });
            let j = null; try { j = await r.json(); } catch {}
            if (!j || !j.UserToken) return fail(502, 'NJ Transit timetable sign-in not accepted');
            tok = j.UserToken;
            if (kv) await kv.put('gtfs-token-rail', tok, { expirationTtl: 20 * 3600 });
          }
          const r = await post(base + 'getGTFS', { token: tok });
          const type = r.headers.get('content-type') || '';
          if (r.ok && !/json/i.test(type)) return new Response(r.body, { headers: { 'content-type': 'application/zip' } });
          tok = null;  // token refused: sign in again once
          if (kv) await kv.delete('gtfs-token-rail');
        }
        return fail(502, 'NJ Transit timetable not available');
      }
      if (pathname === '/njt-bus-gtfs') {
        // NJ Transit's bus timetable (GTFS zip, GTFSG2), which also carries the
        // Hudson-Bergen and Newark light rail (routes HBLR, NLR), for the daily
        // light rail build only (owner, Dec 12; .github/workflows/light-rail.yml).
        // Locked like /njt-rail-gtfs. Same owner's login; its token (one sign-in
        // a day) is kept in KV with the server that issued it.
        const given = request.headers.get('x-rebuild-key') || '';
        const keyOk = env.REBUILD_KEY && given.length === env.REBUILD_KEY.length && given === env.REBUILD_KEY;
        if (!keyOk && !(await githubActionsCaller(request))) return fail(403, 'Forbidden');
        let k;
        try { k = await gtfsBusToken(env, false); } catch (e) { return fail(/paused/.test(e.message) ? 503 : 502, e.message); }
        for (let attempt = 0; attempt < 2; attempt++) {
          if (attempt) { try { k = await gtfsBusToken(env, true); } catch (e) { return fail(502, e.message); } }
          const r = await busForm(k.base + 'getGTFS', { token: k.token });
          const type = r.headers.get('content-type') || '';
          if (r.ok && !/json|html/i.test(type)) return new Response(r.body, { headers: { 'content-type': 'application/zip' } });
        }
        return fail(502, 'NJ Transit bus timetable not available');
      }
      if (pathname === '/mta-bus-stop') {
        // Next MTA buses at one stop (MTA Bus Time, SIRI stop monitoring; owner's key
        // MTA_BUSTIME_KEY stays here). ?stop= is the Bus Time stop code. Cached 30 s.
        // Up to 30 buses (Dec 7): a stop shared by local and express routes kept
        // only the next 12, which could all be locals.
        const stop = new URL(request.url).searchParams.get('stop') || '';
        if (!/^\d{6}$/.test(stop)) return fail(400, 'stop must be a 6-digit Bus Time stop code');
        if (!env.MTA_BUSTIME_KEY) return fail(503, 'MTA Bus Time key not set');
        const cache = caches.default, key = new Request(`https://cache.local/mta-bus-stop/${stop}`);
        const hit = await cache.match(key);
        if (hit) return hit;
        const u = `https://bustime.mta.info/api/siri/stop-monitoring.json?version=2&key=${encodeURIComponent(String(env.MTA_BUSTIME_KEY).trim())}&MonitoringRef=${stop}&MaximumStopVisits=30`;
        const r = await fetch(u, { headers: { accept: 'application/json' } });
        if (!r.ok) return fail(502, `MTA Bus Time answered ${r.status}`);
        const d = await r.json();
        const visits = (((d.Siri || {}).ServiceDelivery || {}).StopMonitoringDelivery || [])[0]?.MonitoredStopVisit || [];
        const arr = (x) => (Array.isArray(x) ? x[0] : x) || '';
        const buses = visits.map((v) => {
          const j = v.MonitoredVehicleJourney || {}, c = j.MonitoredCall || {};
          return { line: arr(j.PublishedLineName), dest: arr(j.DestinationName), dir: j.DirectionRef,
            at: c.ExpectedArrivalTime || c.ExpectedDepartureTime || c.AimedArrivalTime || null,
            aimed: c.AimedArrivalTime || c.AimedDepartureTime || null,
            away: (c.Extensions && c.Extensions.Distances && c.Extensions.Distances.PresentableDistance) || arr(c.ArrivalProximityText) || '',
            // How full the bus is, where MTA Bus Time says (owner, Nov 30): SIRI's
            // Occupancy level and the passenger counts in the call's Extensions.
            occ: arr(j.Occupancy) || null,
            cap: (c.Extensions && c.Extensions.Capacities) || (j.Extensions && j.Extensions.Capacities) || null };
        });
        const res = json(JSON.stringify({ stop, buses }), 30);
        ctx.waitUntil(cache.put(key, res.clone()));
        return res;
      }
      if (pathname === '/njt-bus-pabt') {
        // Live NJ Transit bus departures from Port Authority Bus Terminal (next hour), cached 30 s.
        const cache = caches.default, key = new Request(request.url, { method: 'GET' });
        const hit = await cache.match(key);
        if (hit) return hit;
        const d = await busCall(env, 'getBusDV', { stop: 'PABT', direction: '', route: '', IP: '' });
        const res = json(JSON.stringify(d), 30);
        ctx.waitUntil(cache.put(key, res.clone()));
        return res;
      }
      if (pathname === '/events') return await relayEvents(env);
      if (pathname === '/njt-bus-stop') {
        // Live NJ Transit bus departures at one stop (a stop number, digits
        // only), cached 30 s. For the 62 at Newark Penn in the airport helper.
        const stop = new URL(request.url).searchParams.get('stop') || '';
        if (!/^\d{3,6}$/.test(stop)) return fail(400, 'stop number needed');
        const cache = caches.default, key = new Request(`https://relay.local/njt-bus-stop?stop=${stop}`, { method: 'GET' });
        const hit = await cache.match(key);
        if (hit) return hit;
        const d = await busCall(env, 'getBusDV', { stop, direction: '', route: '', IP: '' });
        const res = json(JSON.stringify(d), 30);
        ctx.waitUntil(cache.put(key, res.clone()));
        return res;
      }
      if (pathname === '/njt-day') {
        // The day's whole schedule from Penn (NJ Transit trains only), for
        // the last trains before the overnight break. NJ Transit allows 5 of
        // these calls a day per login. A 1-hour cache in each Cloudflare
        // location used them up by early morning, and this answered 502
        // (Dec 15). So the schedule is kept in Workers KV, which every
        // location shares, and asked for again after 8 hours (3 a day at
        // most). When NJ Transit says no, the last copy is served, and it
        // isn't asked again until midnight in New York (after a failure of
        // another kind, an hour). Penn only: no other board reads it.
        const station = njtStationParam(request);
        if (station !== 'NY') return fail(400, 'the day schedule is for NY (Penn) only');
        const cache = caches.default;
        const key = new Request('https://penn-board-relay.internal/njt-day-NY', { method: 'GET' });
        const hit = await cache.match(key);
        if (hit) return hit;
        const kv = env.NJT_KV;
        let kept = null;
        try { kept = kv ? await kv.get(NJT_DAY_KV, 'json') : null; } catch {}
        let items = (kept && kept.items) || null, at = (kept && kept.at) || 0;
        if (!items || Date.now() - at > NJT_DAY_FRESH_MS) {
          let held = false;
          try { held = !!(kv && (await kv.get(NJT_DAY_HOLD))); } catch {}
          if (!held) {
            try {
              const r = await njtCall(env, 'getStationSchedule', { station, NJTOnly: 'true' });
              const got = (Array.isArray(r) ? r.flatMap((x) => x.ITEMS || []) : (r && r.ITEMS) || [])
                .map((x) => ({ t: x.SCHED_DEP_DATE, id: x.TRAIN_ID, line: x.LINE, dest: x.DESTINATION }));
              if (!got.length) throw new Error((r && r.errorMessage) || 'an empty schedule');
              items = got; at = Date.now();
              if (kv) ctx.waitUntil(kv.put(NJT_DAY_KV, JSON.stringify({ at, items })).catch(() => {}));
            } catch (e) {
              const usedUp = /usage limit/i.test(e.message);
              if (kv) ctx.waitUntil(kv.put(NJT_DAY_HOLD, usedUp ? 'used up' : 'failed', { expirationTtl: usedUp ? secondsToNyMidnight() : 3600 }).catch(() => {}));
              if (!items) return fail(502, `NJ Transit's day schedule: ${String(e.message).slice(0, 200)}`);
            }
          }
          if (!items) return fail(503, "NJ Transit's day schedule isn't available right now");
        }
        const res = json(JSON.stringify({ ITEMS: items, at }), 1800);
        ctx.waitUntil(cache.put(key, res.clone()));
        return res;
      }
      if (pathname === '/delay-history') {
        const hub = new URL(request.url).searchParams.get('hub') || '';
        if (!/^(nyp|gct|pabt)$/.test(hub)) return fail(400, 'hub must be nyp, gct or pabt');
        if (!env.NJT_KV) return fail(503, 'no storage');
        const cache = caches.default, key = new Request(`https://cache.local/delay-history/${hub}`);
        const hit = await cache.match(key);
        if (hit) return hit;
        const res = json(JSON.stringify(await delayHistory(env, hub)), 3600);
        ctx.waitUntil(cache.put(key, res.clone()));
        return res;
      }
      if (pathname === '/njt') {
        // ?station=SE for another station's board; New York (NY) by default,
        // exactly as before. Each station is cached on its own.
        const station = njtStationParam(request);
        if (!station) return fail(400, 'station must be a two-letter NJ Transit code, like SE');
        const cache = caches.default;
        const key = new Request(station === 'NY' ? request.url : `https://penn-board-relay.internal/njt-board/${station}`, { method: 'GET' });
        const hit = await cache.match(key);
        if (hit) return hit;
        // The last good copy is kept 6 h, and sent (marked STALE with its
        // time) if NJ Transit can't be reached, rather than an error.
        const lastKey = new Request(`https://penn-board-relay.internal/njt-last${station === 'NY' ? '' : `-${station}`}`);
        try {
          const body = station === 'NY' ? await njt(env) : await njtStation(env, station);
          const res = json(body, station === 'NY' ? 30 : 60);
          ctx.waitUntil(cache.put(key, res.clone()));
          ctx.waitUntil(cache.put(lastKey, new Response(JSON.stringify({ at: Date.now(), body }), { headers: { 'cache-control': 'max-age=21600' } })));
          return res;
        } catch (e) {
          const last = await cache.match(lastKey);
          if (!last) throw e;
          const { at, body } = await last.json();
          const d = JSON.parse(body);
          d.STALE = { since: Math.round(at / 1000), reason: String(e.message || e).slice(0, 200) };
          return json(JSON.stringify(d), 15);
        }
      }
      const m = pathname.match(/^\/alerts\/(subway|lirr|mnr|subway-gct|subway-lines)$/);
      if (m) {
        // Filter once per 20 s per Cloudflare location, not once per visitor.
        const cache = caches.default;
        const key = new Request(request.url, { method: 'GET' });
        const hit = await cache.match(key);
        if (hit) return hit;
        // ?ahead=168: notices starting within a week (the board's map preview).
        const ahead = Math.min(168, Math.max(1, +new URL(request.url).searchParams.get('ahead') || 1));
        const q = new URL(request.url).searchParams;
        const list = (k) => new Set(String(q.get(k) || '').split(',').map((x) => x.trim()).filter((x) => /^[A-Z0-9]{1,4}$/.test(x)).slice(0, 40));
        if (m[1] === 'subway-lines' && !list('lines').size && !list('stops').size) return fail(400, 'lines or stops needed');
        const res = json(await alerts(m[1], ahead, { lines: list('lines'), stops: list('stops') }), 20);
        ctx.waitUntil(cache.put(key, res.clone()));
        return res;
      }
      return fail(404, 'Not found');
    } catch (e) {
      return fail(502, String(e.message || e));
    }
  },
  // Every 10 minutes (cron trigger "*/10 * * * *"): note how late departures
  // left, and keep the alerts (logAlerts). Every minute ("* * * * *"): push
  // notifications (above).
  async scheduled(event, env, ctx) {
    if (event.cron === '*/10 * * * *') { ctx.waitUntil(recordDelays(env)); ctx.waitUntil(logAlerts(env)); }
    else ctx.waitUntil(pushTick(env, event.scheduledTime));
  },
};
