// Penn Station board, installed as an app (owner, Nov 24, 2026).
// The page and its files: network first, so the app is always the latest
// version, with the last copy kept for when there's no connection.
// Live data (the relay, the MTA, Amtrak...) is never cached here: the board
// keeps its own last good copy and says when data is old (refresh.js, the
// saved times for no signal).
// Opens at once on a weak signal (the plan's item 15, Dec 14): if the network
// hasn't answered within WAIT_MS and there's a saved copy, the saved copy is
// used, and the network's answer, when it comes, is kept for next time.
const CACHE = 'penn-board-v2';
const WAIT_MS = 2500;
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()).then(() => tidy(true)));
});
// The boards' type (Google Fonts) is kept too, so a board looks itself with no
// signal: the font files never change at the same address, so the saved copy
// comes first; their stylesheet is treated like the site's own files.
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com$/;
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || (url.origin !== self.location.origin && !FONTS.test(url.origin))) return;
  if (url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE).then(async (c) => (await c.match(req)) || fetch(req).then((res) => {
      if (res.ok) e.waitUntil(c.put(req, res.clone()).catch(() => {}));
      return res;
    })));
    return;
  }
  let stored = null;
  const net = fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); stored = caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  });
  // (The copy is saved, and old versions cleared, even after a saved copy was used.)
  e.waitUntil(net.then(() => stored, () => null).then(() => (req.mode === 'navigate' ? tidy() : null)).catch(() => {}));
  const saved = async () => {
    const c = await caches.open(CACHE);
    return (await c.match(req, { ignoreSearch: req.mode === 'navigate' }))
      // Penn's board is index.html, and was the site's own address too (an app
      // installed from it before Dec 15 saved it there): either copy.
      || (req.mode === 'navigate' && /\/index\.html$/.test(url.pathname) ? c.match(new URL('./', url).href, { ignoreSearch: true }) : undefined)
      // A file of another version (an older page's ?v=): the one kept.
      || (url.searchParams.has('v') ? c.match(req, { ignoreSearch: true }) : undefined);
  };
  e.respondWith((async () => {
    const slow = new Promise((r) => setTimeout(r, WAIT_MS)).then(saved).then((hit) => hit || net);
    slow.catch(() => {}); // (no copy and no network: answered below)
    try { return await Promise.race([net, slow]); } catch {}
    const hit = await saved();
    if (hit) return hit;
    // The installed app opens Home (owner, Dec 15). With no signal and Home not
    // saved on this phone yet: the board the app was installed from, if saved.
    const from = req.mode === 'navigate' && /\/home\.html$/.test(url.pathname) && /^[a-z0-9-]+$/.exec(url.searchParams.get('from') || '');
    if (from) {
      const to = new URL(`${from[0]}.html`, url);
      const c = await caches.open(CACHE);
      if ((await c.match(to.href, { ignoreSearch: true })) || (from[0] === 'index' && (await c.match(new URL('./', url).href, { ignoreSearch: true })))) return Response.redirect(to.href, 302);
    }
    return net;
  })());
});
// Each new version of the site is a new ?v= on its files: keep only the files
// a saved page asks for, and the newest of each, so the copies don't pile up.
let tidied = 0;
async function tidy(now = false) {
  if (!now && Date.now() - tidied < 10 * 60 * 1000) return;
  tidied = Date.now();
  const c = await caches.open(CACHE);
  const keys = await c.keys();
  const keep = new Set(), newest = new Map();
  for (const k of keys) {
    const u = new URL(k.url);
    const v = u.searchParams.get('v');
    if (v) { if (!newest.has(u.pathname) || newest.get(u.pathname) < v) newest.set(u.pathname, v); continue; }
    if (!/(\.html|\/)$/.test(u.pathname)) continue;
    const res = await c.match(k);
    const text = res ? await res.text() : '';
    for (const m of text.matchAll(/(?:src|href)="([^"?#]+\?v=[^"#]+)"/g)) keep.add(new URL(m[1].replace(/&amp;/g, '&'), u).href);
  }
  await Promise.all(keys.filter((k) => {
    const u = new URL(k.url), v = u.searchParams.get('v');
    return v && v !== newest.get(u.pathname) && !keep.has(u.href);
  }).map((k) => c.delete(k)));
}

// Notifications (owner, Dec 8; docs/board/push.js and the relay's /push/*):
// the relay sends {title, body, tag, url}; a later message about the same
// train (same tag) replaces the last one and alerts again.
// The picture is the board's own tile (owner, Dec 12; scripts/build-board-icons.py),
// by the page the message is about: "csq.html" (or "csq") is Court Sq's; Penn's
// (icons/nyp) for Penn and anything else. The badge (Android's status bar) is the app's
// mark, the D-arrow, for every board (owner Dec 14: "transition to the new logo").
function boardIcons(url) {
  const m = /([a-z0-9-]+?)(?:\.html)?(?:[?#].*)?$/.exec(String(url || ''));
  // (A board for any station, station.html?s=…, has the app's own picture.)
  const dir = !m || m[1] === 'index' ? 'icons/nyp' : m[1] === 'station' ? 'icons' : `icons/${m[1]}`;
  return { icon: `${dir}/icon-192.png`, badge: 'icons/badge-96.png' };
}
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data ? e.data.json() : {}; } catch { d = { body: e.data ? e.data.text() : '' }; }
  e.waitUntil(self.registration.showNotification(d.title || 'Departures NYC', {
    body: d.body || '', tag: d.tag || undefined, renotify: !!d.tag,
    ...boardIcons(d.url), data: { url: d.url || './' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    // (The same board: the same page, and for a board for any station the same
    // station, and for one made from a route the same place it goes.)
    const key = (u) => { const x = new URL(u, self.registration.scope); return x.origin + x.pathname + (/\/station\.html$/.test(x.pathname) ? `?s=${x.searchParams.get('s') || ''}&to=${x.searchParams.get('to') || ''}` : ''); };
    const open = cs.find((c) => key(c.url) === key(url));
    return open ? open.focus() : self.clients.openWindow(url);
  }));
});
