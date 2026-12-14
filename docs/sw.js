// Penn Station board, installed as an app (owner, Nov 24, 2026).
// The page and its files: network first, so the app is always the latest
// version, with the last copy kept for when there's no connection.
// Live data (the relay, the MTA, Amtrak...) is never cached here: the board
// keeps its own last good copy and says when data is old.
const CACHE = 'penn-board-v2';
self.addEventListener('install', (e) => { self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) cache.put(req, res.clone());
      return res;
    } catch (err) {
      const hit = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
      if (hit) return hit;
      throw err;
    }
  })());
});

// Notifications (owner, Dec 8; docs/board/push.js and the relay's /push/*):
// the relay sends {title, body, tag, url}; a later message about the same
// train (same tag) replaces the last one and alerts again.
// The picture is the board's own tile (owner, Dec 12; scripts/build-board-icons.py),
// by the page the message is about: "csq.html" (or "csq") is Court Sq's; Penn's
// (icons/nyp) for Penn and anything else. The badge (Android's status bar) is the app's
// mark, the D-arrow, for every board (owner Dec 14: "transition to the new logo").
function boardIcons(url) {
  const m = /([a-z0-9-]+?)(?:\.html)?(?:[?#].*)?$/.exec(String(url || ''));
  const dir = m && m[1] !== 'index' ? `icons/${m[1]}` : 'icons/nyp';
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
    const open = cs.find((c) => c.url.split(/[?#]/)[0] === url.split(/[?#]/)[0]);
    return open ? open.focus() : self.clients.openWindow(url);
  }));
});
