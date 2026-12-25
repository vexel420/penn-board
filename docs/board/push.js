// Notifications (owner, Dec 8: "Can we implant notifications somehow?", push
// even when the board is closed). Standard Web Push through the relay
// (worker/worker.js, /push/*), which checks every minute and sends:
//   - a watched train: track posted or changed, 5+ min late, cancelled, a
//     final call 2 min before it leaves, and an optional leave-by reminder;
//   - new MTA notices for the subway lines the rider follows (planned work
//     only if asked);
//   - crowds 2 hours before an event at a venue the rider follows.
// The 🔔 on a departure watches that train; "Notify me" (beside To the
// airport) holds everything else. Choices are kept on this phone
// (localStorage) and sent to the relay with the phone's push address.
// iPhone and iPad: only once the board is added to the Home Screen (iOS 16.4+).
const PUSH_KEY = 'pb-push';
const PUSH_OK = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && !!window.PENN_RELAY;
const PUSH_IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const PUSH_STANDALONE = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
// (A board for any station is its page and its station, station.html?s=D35;
// one made from a route, its whole address, station.html?s=…&to=…&via=…: the
// relay keeps it whole since Dec 24, worker.js pushPage.)
const PUSH_PAGE = HUB.kind === 'station' && HUB.page ? HUB.page : (location.pathname.split('/').pop() || 'index.html');
const PUSH_LINES = ['1', '2', '3', '4', '5', '6', '7', 'A', 'C', 'E', 'B', 'D', 'F', 'M', 'G', 'J', 'Z', 'L', 'N', 'Q', 'R', 'W', 'GS', 'FS', 'H', 'SI'];
// (The same choices as "I'm … away", core.js AWAY_CHOICES; a new watch starts from that setting.)
const PUSH_LEAVE = typeof AWAY_CHOICES !== 'undefined' ? AWAY_CHOICES : [0, 5, 10, 15, 20, 30];
// The three shuttles share the S bullet: named instead.
const PUSH_SHUTTLES = { GS: '42 St shuttle', FS: 'Franklin Av shuttle', H: 'Rockaway Park shuttle' };
let pushPrefs = (() => {
  try { const p = JSON.parse(localStorage.getItem(PUSH_KEY) || 'null'); if (p) return p; } catch {}
  return { on: false, endpoint: '', lines: [], planned: false, venues: [], watches: [] };
})();
let pushMsg = '';
function pushStore() { try { localStorage.setItem(PUSH_KEY, JSON.stringify(pushPrefs)); } catch {} }
// The venues with events listed (hub.js): each venue board, plus Penn (Madison
// Square Garden) and Atlantic Terminal (Barclays Center).
function pushVenues() {
  const out = [];
  for (const h of Object.values(window.HUBS || {})) {
    if (h.venueAlias) out.push([h.venueAlias, h.page]);
    if (h.venue && !h.venue.src && !h.venueAlias) out.push([h.venue.name, h.page]);
  }
  return out;
}
// A departure that can be watched: LIRR and Metro-North (TrainTime, by train
// number) and NJ Transit (with the Amtrak trains it lists at Penn).
function pushWatchable(r) {
  if (!r || r.bus || r.tone === 'departed' || r.tone === 'stop' || !r.train) return null;
  const rr = r.carrier === 'lirr' || r.carrier === 'mnr' ? r.carrier : /^njt-/.test(String(r.id)) ? 'njt' : null;
  if (!rr || (r.leaves ?? r.time) < Date.now() / 1000 + 60) return null;
  // (NJ Transit: the station the train is listed at; Secaucus has one a level, SE and TS.)
  const st = rr === 'lirr' ? HUB.lirrCode || 'NYK' : rr === 'mnr' ? HUB.mnrCode || '0NY' : r.at || HUB.njtStation || 'NY';
  const train = rr === 'njt' ? String(r.id).replace(/^njt-/, '') : String(r.train);
  const who = r.carrier === 'amtrak' ? 'Amtrak' : rr === 'lirr' ? 'LIRR' : rr === 'mnr' ? 'Metro-North' : 'NJ Transit';
  return { k: `${rr}-${st}-${train}`, rr, st, train, dep: Math.round(r.sched || r.time), place: String(r.place || '').slice(0, 50), who, page: PUSH_PAGE, hub: HUB.short || HUB.name };
}
const pushWatched = (k) => (pushPrefs.watches || []).find((w) => w.k === k);
// The bell on a departure row (core.js rowHtml).
function watchBtnHtml(r) {
  if (!PUSH_OK && !PUSH_IOS) return '';
  if (typeof view !== 'undefined' && view !== 'departures') return '';
  const w = pushWatchable(r);
  if (!w) return '';
  const on = !!pushWatched(w.k) && pushPrefs.on;
  return `<button type="button" class="watch-b${on ? ' on' : ''}" data-watch="${esc(String(r.id))}" aria-pressed="${on}" aria-label="${on ? 'Watching this train' : 'Notify me about this train'}" title="${on ? 'Watching' : 'Notify me about this train'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22a2.4 2.4 0 0 0 2.4-2.4H9.6A2.4 2.4 0 0 0 12 22zm7-6V11a7 7 0 0 0-5.5-6.8V3.5a1.5 1.5 0 0 0-3 0v.7A7 7 0 0 0 5 11v5l-2 2v1h18v-1z" fill="currentColor"/></svg></button>`;
}
const b64uBytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
// Turn notifications on (asks the browser's permission: call from a tap).
async function pushEnable() {
  if (!PUSH_OK) throw new Error(PUSH_IOS && !PUSH_STANDALONE ? 'ios' : 'unsupported');
  const asked = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (asked !== 'granted') throw new Error('denied');
  const reg = await navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready);
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    const k = await fetch(`${window.PENN_RELAY}/push/key`).then((x) => (x.ok ? x.json() : Promise.reject(new Error('relay'))));
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64uBytes(k.key) }).catch(() => { throw new Error('service'); });
  }
  pushPrefs.on = true;
  await pushSave(sub);
  return sub;
}
async function pushSave(sub) {
  if (!PUSH_OK) return;
  if (!sub) sub = await navigator.serviceWorker.ready.then((reg) => reg.pushManager.getSubscription()).catch(() => null);
  const nowS = Date.now() / 1000;
  pushPrefs.watches = (pushPrefs.watches || []).filter((w) => w.dep > nowS - 3 * 3600);
  pushStore();
  if (!sub || !pushPrefs.on) return;
  const j = sub.toJSON();
  const res = await fetch(`${window.PENN_RELAY}/push/save`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ sub: { endpoint: j.endpoint, keys: j.keys }, page: PUSH_PAGE, lines: pushPrefs.lines, planned: pushPrefs.planned, venues: pushPrefs.venues, watches: pushPrefs.watches }),
  });
  if (!res.ok) throw new Error(`relay ${res.status}`);
  pushPrefs.endpoint = j.endpoint;
  pushStore();
}
let pushTimer = 0;
function pushSaveSoon() {
  pushStore();
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => pushSave().catch(() => { pushMsg = 'Couldn’t reach the board’s relay; your choices are saved on this phone and will be sent next time.'; pushRedraw(); }), 700);
}
async function pushDisable() {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await fetch(`${window.PENN_RELAY}/push/delete`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {});
    await sub.unsubscribe().catch(() => {});
  }
  pushPrefs.on = false; pushPrefs.endpoint = '';
  pushStore();
}
function pushErrText(e) {
  const m = String((e && e.message) || e);
  if (m === 'ios') return 'On iPhone and iPad, notifications work once the board is on your Home Screen: tap Share, then Add to Home Screen, and open it from there.';
  if (m === 'denied') return 'Notifications are blocked for this site. Allow them in your browser’s site settings, then try again.';
  if (m === 'unsupported') return 'This browser can’t receive notifications from websites.';
  if (m === 'service') return 'This browser couldn’t sign up with its notification service. Some browsers (and private windows) don’t offer one; Chrome, Safari, Edge and Firefox do.';
  return 'Couldn’t turn on notifications right now (the relay didn’t answer). Try again in a minute.';
}
function pushRedraw() {
  if (typeof changeOpen === 'undefined' || !changeOpen || !$('change').open) return;
  if (changeOpen.id === 'notify') renderNotify();
  if (changeOpen.id === 'watch') renderWatch(changeOpen.w);
}
const pushTime = (s) => (typeof clock === 'function' ? (({ hm, ap }) => `${hm} ${String(ap).toLowerCase()}`)(clock(s)) : new Date(s * 1000).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }));
const pushTitle = (w) => `${pushTime(w.dep)} ${w.who} to ${w.place}`;
const pushNote = () => (pushMsg ? `<p class="nt-msg" role="status">${esc(pushMsg)}</p>` : '');

// One train: watch it, with a leave-by reminder.
function openWatch(w) {
  changeOpen = { id: 'watch', w };
  pushMsg = '';
  renderWatch(w);
  openSheet();
}
function renderWatch(w) {
  const away = typeof awayMin === 'number' ? awayMin : 0;
  const on = pushWatched(w.k), leave = on ? on.leave || 0 : (away || pushPrefs.leaveDefault || 0);
  const left = Math.round((w.dep - Date.now() / 1000) / 60);
  $('chg-kind').textContent = `Watch a train · ${HUB.short || HUB.name}`;
  $('chg-h').textContent = pushTitle(w);
  $('chg-map').hidden = true;
  $('chg-top').innerHTML = `<p class="cm-sum">You’ll get a notification when its track is posted or changes, if it runs 5 or more minutes late or is cancelled, and a final call about 2 minutes before it leaves, even with the board closed.</p>`;
  $('chg-below').innerHTML = `<h3 class="cm-h">Remind me to leave</h3>
    <div class="nt-chips" role="group" aria-label="Remind me to leave">${[...new Set([...PUSH_LEAVE, ...(away && away <= 90 ? [away] : [])])].sort((a, b) => a - b).map((m) => `<button type="button" data-leave="${m}" aria-pressed="${m === leave}"${m && m >= left ? ' disabled' : ''}>${m ? `${m} min before` : 'No reminder'}</button>`).join('')}</div>
    <p class="cm-live">The reminder follows the train: if it runs late, it comes later.</p>
    <div class="nt-act">${on && pushPrefs.on ? '<button type="button" class="nt-main nt-off" data-unwatch>Stop watching</button>' : '<button type="button" class="nt-main" data-dowatch>Watch this train</button>'}</div>
    ${pushNote()}
    <p class="cm-live"><button type="button" class="cm-back" data-notify>All notifications</button></p>`;
}
// Everything else: on/off, watched trains, lines, venues.
function openNotify() {
  changeOpen = { id: 'notify' };
  pushMsg = '';
  renderNotify();
  openSheet();
}
function renderNotify() {
  const hubLines = [...new Set((HUB.stations || []).flatMap((s) => s.lines || []))].filter((l) => PUSH_LINES.includes(l));
  const lines = new Set(pushPrefs.lines || []), venues = new Set((pushPrefs.venues || []).map((v) => v[0]));
  const nowS = Date.now() / 1000;
  const watches = (pushPrefs.watches || []).filter((w) => w.dep > nowS - 1800);
  const bullet = (l) => (typeof bulletHtml === 'function' ? bulletHtml(l) : esc(l));
  $('chg-kind').textContent = 'Notifications';
  $('chg-h').textContent = 'Notify me';
  $('chg-map').hidden = true;
  const state = pushPrefs.on && PUSH_OK && Notification.permission === 'granted';
  $('chg-top').innerHTML = state
    ? `<p class="cm-sum nt-state"><b>On</b> for this phone. Alerts come even when the board is closed. <button type="button" class="cm-back" data-pushtest>Send a test</button> <button type="button" class="cm-back" data-pushoff>Turn off</button></p>`
    : `<p class="cm-sum">Get alerts on this phone, even when the board is closed: your train’s track and delays, changes on your subway lines, and crowds before big events.</p>
       <div class="nt-act"><button type="button" class="nt-main" data-pushon>Turn on notifications</button></div>${PUSH_IOS && !PUSH_STANDALONE ? `<p class="cm-live">${esc(pushErrText(new Error('ios')))}</p>` : ''}`;
  $('chg-below').innerHTML = `${pushNote()}
    <h3 class="cm-h">Trains you’re watching</h3>
    ${watches.length ? `<ul class="nt-list">${watches.map((w) => `<li><span><b>${esc(pushTitle(w))}</b><small>${esc(w.hub || '')}${w.leave ? ` · reminder ${w.leave} min before` : ''}</small></span><button type="button" class="cm-back" data-unwatch="${esc(w.k)}">Remove</button></li>`).join('')}</ul>`
      : '<p class="cm-live nt-none">None. Tap the 🔔 on a departure to watch it.</p>'}
    <h3 class="cm-h">Subway lines</h3>
    <p class="cm-live nt-sub">New delays, suspensions and reroutes on these lines, as the MTA posts them.${hubLines.length ? ` <button type="button" class="cm-back" data-hublines>${hubLines.every((l) => lines.has(l)) ? 'Remove' : 'Add'} this station’s lines</button>` : ''}</p>
    <div class="nt-lines" role="group" aria-label="Subway lines">${PUSH_LINES.filter((l) => !PUSH_SHUTTLES[l]).map((l) => `<button type="button" data-line="${l}" aria-pressed="${lines.has(l)}" aria-label="${l === 'SI' ? 'Staten Island Railway' : `${l} train`}">${bullet(l)}</button>`).join('')}</div>
    <div class="nt-chips nt-shuttles" role="group" aria-label="Shuttles">${Object.entries(PUSH_SHUTTLES).map(([l, name]) => `<button type="button" data-line="${l}" aria-pressed="${lines.has(l)}">${esc(name)}</button>`).join('')}</div>
    <label class="nt-check"><input type="checkbox" data-planned${pushPrefs.planned ? ' checked' : ''}> Planned work too (nights and weekends)</label>
    <h3 class="cm-h">Event crowds</h3>
    <p class="cm-live nt-sub">Two hours before a game or show, with when the crowds come and go.</p>
    <div class="nt-chips" role="group" aria-label="Venues">${pushVenues().map(([v]) => `<button type="button" data-venue="${esc(v)}" aria-pressed="${venues.has(v)}">${esc(v)}</button>`).join('')}</div>
    <p class="cm-live nt-fine">What’s sent to the board’s relay: this phone’s push address (from its browser) and the choices above, nothing else. Turning notifications off deletes them.</p>`;
}
async function pushTry(fn) {
  try { await fn(); pushMsg = ''; } catch (e) { pushMsg = pushErrText(e); }
  pushRedraw();
  if (typeof renderRail === 'function') renderRail();
}
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-watch],[data-notify],[data-pushon],[data-pushoff],[data-pushtest],[data-dowatch],[data-unwatch],[data-leave],[data-line],[data-venue],[data-hublines],#notify-btn');
  if (!t) return;
  e.preventDefault(); e.stopPropagation();
  if (t.id === 'notify-btn' || t.hasAttribute('data-notify')) { openNotify(); return; }
  if (t.hasAttribute('data-watch')) {
    const r = (typeof board !== 'undefined' && board && board.departures || []).find((x) => String(x.id) === t.dataset.watch);
    const w = r && pushWatchable(r);
    if (w) openWatch(w);
    return;
  }
  if (t.hasAttribute('data-pushon')) { pushTry(() => pushEnable()); return; }
  if (t.hasAttribute('data-pushoff')) { pushTry(() => pushDisable()); return; }
  if (t.hasAttribute('data-pushtest')) {
    pushTry(async () => {
      const sub = await navigator.serviceWorker.ready.then((reg) => reg.pushManager.getSubscription());
      if (!sub) throw new Error('relay');
      const res = await fetch(`${window.PENN_RELAY}/push/test`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ endpoint: sub.endpoint }) });
      if (res.status === 404) await pushSave(sub); // the relay forgot this phone: sign it up again
      else if (!res.ok) throw new Error('relay');
    });
    return;
  }
  if (t.hasAttribute('data-leave')) {
    const w = changeOpen && changeOpen.w;
    const m = +t.dataset.leave;
    pushPrefs.leaveDefault = m;
    const x = w && pushWatched(w.k);
    if (x) { x.leave = m; pushSaveSoon(); }
    else pushStore();
    pushRedraw();
    return;
  }
  if (t.hasAttribute('data-dowatch')) {
    const w = changeOpen && changeOpen.w;
    if (!w) return;
    pushTry(async () => {
      const left = (w.dep - Date.now() / 1000) / 60, leave = (typeof awayMin === 'number' && awayMin) || pushPrefs.leaveDefault || 0;
      pushPrefs.watches = [...(pushPrefs.watches || []).filter((x) => x.k !== w.k), { ...w, leave: leave < left ? leave : 0 }].slice(-8);
      if (pushPrefs.on && Notification.permission === 'granted') await pushSave();
      else await pushEnable();
    });
    return;
  }
  if (t.hasAttribute('data-unwatch')) {
    const k = t.dataset.unwatch || (changeOpen && changeOpen.w && changeOpen.w.k);
    pushPrefs.watches = (pushPrefs.watches || []).filter((x) => x.k !== k);
    pushSaveSoon(); pushRedraw();
    if (typeof renderRail === 'function') renderRail();
    return;
  }
  if (t.hasAttribute('data-line') || t.hasAttribute('data-hublines')) {
    const s = new Set(pushPrefs.lines || []);
    if (t.hasAttribute('data-line')) { const l = t.dataset.line; if (s.has(l)) s.delete(l); else s.add(l); }
    else {
      const hub = [...new Set((HUB.stations || []).flatMap((x) => x.lines || []))].filter((l) => PUSH_LINES.includes(l));
      const all = hub.every((l) => s.has(l));
      for (const l of hub) if (all) s.delete(l); else s.add(l);
    }
    pushPrefs.lines = PUSH_LINES.filter((l) => s.has(l));
    pushSaveSoon(); pushRedraw();
    return;
  }
  if (t.hasAttribute('data-venue')) {
    const v = t.dataset.venue, has = (pushPrefs.venues || []).some((x) => x[0] === v);
    pushPrefs.venues = has ? pushPrefs.venues.filter((x) => x[0] !== v) : [...(pushPrefs.venues || []), pushVenues().find((x) => x[0] === v)].filter(Boolean);
    pushSaveSoon(); pushRedraw();
  }
}, true);
document.addEventListener('change', (e) => {
  if (!e.target.matches('[data-planned]')) return;
  pushPrefs.planned = e.target.checked;
  pushSaveSoon();
});
// "Notify me" beside "To the airport" on every board.
(function () {
  const bar = document.querySelector('.trip-bar');
  if (!bar || document.getElementById('notify-btn') || (!PUSH_OK && !PUSH_IOS)) return;
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'notify-btn';
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22a2.4 2.4 0 0 0 2.4-2.4H9.6A2.4 2.4 0 0 0 12 22zm7-6V11a7 7 0 0 0-5.5-6.8V3.5a1.5 1.5 0 0 0-3 0v.7A7 7 0 0 0 5 11v5l-2 2v1h18v-1z" fill="currentColor"/></svg>Notify me';
  const air = document.getElementById('to-airport');
  if (air) air.after(b); else bar.prepend(b);
})();
// The phone's push address can change (the browser renews it): send the new
// one, with the old watches pruned, when the board opens.
if (PUSH_OK && pushPrefs.on) {
  navigator.serviceWorker.ready.then((reg) => reg.pushManager.getSubscription()).then((sub) => {
    if (!sub || Notification.permission !== 'granted') { pushPrefs.on = false; pushStore(); return; }
    const nowS = Date.now() / 1000, stale = (pushPrefs.watches || []).some((w) => w.dep <= nowS - 3 * 3600);
    if (sub.endpoint !== pushPrefs.endpoint || stale) pushSave(sub).catch(() => {});
  }).catch(() => {});
}
