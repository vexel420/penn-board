// Going between the boards, shared by every board, Home (home.html) and the
// map of the boards (map.html).
//
// Owner, Dec 14 ("Mockups to decide"): Home, a card per saved board, built
// with changes: "I want the bottom selector to be removed and replaced with
// the card design". So no dock: on a phone the D-arrow by the board's name goes
// Home, and the ▾ after the name opens the full list ("Change board", with
// search and stars), which Home opens from "+ Add a board". On a computer
// ("Build as shown"): the boards in a rail on the left, each starred board
// with its next departure or alert, every board in three groups that fold
// open in place, and Find a board (⌘K). The ▾ menu is gone.
//
// A classic script after hub.js and feeds.js and before board/core.js. It
// shares the pages' global scope, so its names are its own (sw…, SW_…, and
// the events below, which board/notices.js keeps up to date on a board).

// ---------- Games and events ----------
// Every event in docs/events.json (daily) and the relay's, and the days of
// trains to event-only stations (MetLife Stadium, from NJ Transit's weekly
// timetable): the stadiums and arenas in the lists (swOn). On a board,
// board/notices.js loads them (loadEvents) and keeps its own share too.
let allEvents = [];
let eventTrains = {};
const EVENT_MIN = { hockey: 160, basketball: 150, baseball: 190, football: 200, soccer: 120, sports: 180, show: 180 };
function swLoadEvents() {
  const get = (u) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  return Promise.all([get('events.json'), window.PENN_RELAY ? get(window.PENN_RELAY + '/events') : null]).then(([a, b]) => {
    allEvents = [...((a && a.events) || []), ...((b && b.events) || [])];
    eventTrains = (a && a.trains) || {};
    return allEvents;
  });
}

// ---------- The boards ----------
const SWITCH_GROUPS = (window.HUB_GROUPS || [{ label: 'Stations', hubs: Object.values(window.HUBS || {}) }])
  .map((g) => ({ ...g, hubs: g.hubs.filter((h) => h.page && h.tab), also: (g.also || []).filter((h) => h.page && h.tab) })).filter((g) => g.hubs.length);
// A group's boards plus the ones listed there under a venue's name (the
// Venues group: Penn as Madison Square Garden, Atlantic Terminal as Barclays
// Center). Side by side shows each board once, in its own group.
const swAll = (g) => [...g.also.map((h) => ({ h, alias: h.venueAlias })), ...g.hubs.map((h) => ({ h }))];
// Boards for any station (station.html?s=<stop id>, owner Dec 15: "non hub
// boards can exist"): listed with their borough's boards on their own page,
// and everywhere once starred (Home, the rail, Change board, the map). Only
// their own page has the MTA's list of every station, so a starred one keeps
// its settings on this device (myStations).
const swStationsRead = () => { try { const x = JSON.parse(localStorage.getItem('myStations') || '{}'); return x && typeof x === 'object' ? x : {}; } catch { return {}; } };
const SW_HERE_STATION = window.HUB && window.HUB.kind === 'station' ? window.HUB : null;
// (A board made from a route, r-<stop>-<where to>, keeps its changes: its page
// is made again from them, as hub.js reads it.)
const swStationPage = (h) => {
  const r = h.route, via = r && Array.isArray(r.via) ? r.via.filter((v) => v && /^[A-Z0-9]{2,5}$/.test(v.stop) && /^[NS]?$/.test(v.dir || '') && Array.isArray(v.lines) && v.lines.every((l) => /^[A-Z0-9]{1,2}$/.test(l)))
    .flatMap((v) => (v.dir ? [v.dir] : ['N', 'S']).map((d) => `${v.stop}.${d}.${v.lines.join('_')}`)) : [];
  return `station.html?s=${encodeURIComponent(h.stop)}${r ? `&to=${r.to}${via.length ? `&via=${via.join(',')}` : ''}` : ''}`;
};
const SW_STATIONS = [...(SW_HERE_STATION ? [SW_HERE_STATION] : []), ...Object.values(swStationsRead())
  .filter((h) => h && h.kind === 'station' && h.tab && Array.isArray(h.stations) && (!SW_HERE_STATION || h.id !== SW_HERE_STATION.id)
    && /^[A-Z0-9]{2,5}$/.test(h.stop || '') && (h.id === `s-${h.stop}` || (h.route && /^c\d{1,5}$/.test(h.route.to || '') && h.id === `r-${h.stop}-${h.route.to}`)))
  .map((h) => ({ ...h, page: swStationPage(h), eventVenues: /^$/ }))];
function swStationKeep(h, on) {
  const all = swStationsRead();
  if (on) all[h.id] = JSON.parse(JSON.stringify({ ...h, stationTables: undefined, eventVenues: undefined }));
  else delete all[h.id];
  try { localStorage.setItem('myStations', JSON.stringify(all)); } catch {}
}
const SWITCH_HUBS = [...SWITCH_GROUPS.flatMap((g) => g.hubs), ...SW_STATIONS];
// This board: none on Home and the map (they set window.SW_PAGE).
const SW_HERE = window.SW_PAGE ? null : (window.HUB && window.HUB.id) || null;
// (Not inside the side-by-side page's frames.)
const CAN_SWITCH = SWITCH_HUBS.length > 1 && window.self === window.top;
const SW_MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
const SW_CMD = SW_MAC ? '⌘' : 'Ctrl ';
const swEsc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hubTile = (h) => `<i style="background:${h.tab.bg};color:${h.tab.ink}${h.tab.stripe ? `;box-shadow:inset 0 -4px 0 ${h.tab.stripe}` : ''}">${swEsc(h.tab.code)}</i>`;
// The ▾ after the board's name (board/core.js renderMastFlip): "Change
// board" on a phone; on a computer, Find a board when the rail is folded.
const HUB_DD = CAN_SWITCH && SW_HERE ? '<button type="button" class="hub-dd" aria-haspopup="dialog" title="Change board" aria-label="Change board">▾</button>' : '';
const swGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } };
const swSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
// (What the Dec 7 beta of four switchers kept on the phone: the one picked, and "Recent".)
try { localStorage.removeItem('switcher'); localStorage.removeItem('recentBoards'); } catch {}
// (A board merged into another, hub.js HUB_MOVED: its star is the other's.)
const swMoved = (id) => (window.HUB_MOVED && window.HUB_MOVED[id]) || id;
const swRead = (k) => { try { return [...new Set(JSON.parse(swGet(k, '[]')).map(swMoved))].filter((id) => SWITCH_HUBS.some((h) => h.id === id)); } catch { return []; } };
// Your boards (starred): Home's cards and the top of the rail, in your order.
// Penn, Grand Central and Times Sq to start with. Up to six: the dock held
// four; Home and the rail have room for six, each read live.
const SW_MAX = 6;
const swFavs = () => (swGet('myBoards', null) == null ? ['nyp', 'gct', 'tsq'].filter((id) => SWITCH_HUBS.some((h) => h.id === id)) : swRead('myBoards'));
const swSetFavs = (ids) => { swSet('myBoards', JSON.stringify(ids.slice(0, SW_MAX))); window.dispatchEvent(new Event('sw-boards')); };
// Star or unstar a board; false when six are starred already.
function swStar(id) {
  const f = swFavs(), h = swHub(id), station = h && h.kind === 'station';
  if (f.includes(id)) { swSetFavs(f.filter((x) => x !== id)); if (station) swStationKeep(h, false); return true; }
  if (f.length >= SW_MAX) return false;
  if (station) swStationKeep(h, true);
  swSetFavs([...f, id]);
  return true;
}
// (A starred station's own page keeps its settings up to date.)
if (SW_HERE_STATION && swFavs().includes(SW_HERE_STATION.id)) swStationKeep(SW_HERE_STATION, true);
// Your routes (owner, Dec 16: "add the new custom boards based on navigation
// to the desktop home page"): each board made from a route (Where to's "Make
// this a board") is remembered on this device when opened, the eight latest,
// so Home can list them and add one with a tap.
const SW_ROUTES_MAX = 8;
const swRoutesRead = () => {
  try {
    const x = JSON.parse(localStorage.getItem('myRoutes') || '{}');
    return Object.values(x && typeof x === 'object' ? x : {})
      .filter((r) => r && r.h && r.h.kind === 'station' && r.h.tab && Array.isArray(r.h.stations) && r.h.route && /^[A-Z0-9]{2,5}$/.test(r.h.stop || '')
        && /^c\d{1,5}$/.test(r.h.route.to || '') && r.h.id === `r-${r.h.stop}-${r.h.route.to}`)
      .sort((a, b) => (b.at || 0) - (a.at || 0)).map((r) => ({ ...r.h, page: swStationPage(r.h), eventVenues: /^$/ }));
  } catch { return []; }
};
function swRouteKeep(h, on) {
  let all = {};
  try { const x = JSON.parse(localStorage.getItem('myRoutes') || '{}'); if (x && typeof x === 'object') all = x; } catch {}
  if (on) all[h.id] = { at: Date.now(), h: JSON.parse(JSON.stringify({ ...h, page: undefined, stationTables: undefined, eventVenues: undefined })) };
  else delete all[h.id];
  const keep = Object.entries(all).sort((a, b) => (b[1].at || 0) - (a[1].at || 0)).slice(0, SW_ROUTES_MAX);
  try { localStorage.setItem('myRoutes', JSON.stringify(Object.fromEntries(keep))); } catch {}
}
if (SW_HERE_STATION && SW_HERE_STATION.route) swRouteKeep(SW_HERE_STATION, true);
// Star a remembered route board from Home (not one of this page's boards yet).
function swStarRoute(id) {
  if (!swHub(id)) { const h = swRoutesRead().find((x) => x.id === id); if (!h) return false; SWITCH_HUBS.push(h); }
  return swFavs().includes(id) || swStar(id);
}
// Move a starred board to place i (0 = first).
function swMove(id, i) {
  const f = swFavs().filter((x) => x !== id);
  f.splice(Math.max(0, Math.min(i, f.length)), 0, id);
  swSetFavs(f);
}
// (Starred in another tab: the same here.)
addEventListener('storage', (e) => { if (e.key === 'myBoards') window.dispatchEvent(new Event('sw-boards')); });
const swHub = (id) => SWITCH_HUBS.find((h) => h.id === swMoved(id));
const swName = (h) => (h.venue && !h.venueAlias ? h.title : h.name);

// ---------- The full list: search, and the stadiums with something on ----------
// The rail and bus terminals, then the subway by borough, then the stadiums.
// (A board for any station says its borough: 7 Av's kicker names the Queens Blvd line.)
const swBoro = (h) => (h.kind === 'rail' ? 'Rail and bus terminals' : h.kind === 'venue' ? 'Stadiums and arenas'
  : `Subway · ${h.kind === 'station' && /^(Manhattan|Brooklyn|Queens|Bronx|Staten Island)$/.test(h.boro || '') ? h.boro : (/Brooklyn|Queens|Bronx|Staten Island/.exec(String(h.kicker || '')) || ['Manhattan'])[0]}`);
const SW_SECTIONS = (() => {
  const m = new Map();
  for (const h of SWITCH_HUBS) { const k = swBoro(h); if (!m.has(k)) m.set(k, []); m.get(k).push(h); }
  const rank = (k) => (k.startsWith('Rail') ? 0 : k.includes('Manhattan') ? 1 : k.startsWith('Stadiums') ? 3 : 2);
  return [...m.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
})();
// (With the subway station's own name: "34 St" finds Penn, at 34 St–Penn Station.)
const swWords = (h) => `${h.name} ${h.tab.label} ${h.tab.code} ${h.short || ''} ${h.kicker || ''} ${h.tab.serves || ''} ${h.venueAlias || ''} ${(h.venue && h.venue.name) || ''} ${h.subwayName || ''} ${h.title || ''}`;
function swMatch(h, q) {
  q = q.trim().toLowerCase();
  if (!q) return true;
  // A line ("L", "7", "PATH"): the boards serving it; otherwise any part of the name.
  const tokens = String(h.tab.serves || '').toLowerCase().split(/[\s,]+/);
  if (q.length <= 4 && tokens.includes(q)) return true;
  return q.length > 1 && swWords(h).toLowerCase().includes(q);
}
// Best first, for Find a board: its code, the start of its name, the start of
// a word, a line it serves, then any part of its words.
function swRank(h, q) {
  q = q.trim().toLowerCase();
  if (!q) return 0;
  const name = swName(h).toLowerCase(), words = swWords(h).toLowerCase();
  if (h.tab.code.toLowerCase() === q) return 0;
  if (name.startsWith(q) || String(h.short || '').toLowerCase().startsWith(q) || h.tab.label.toLowerCase().startsWith(q)) return 1;
  if (new RegExp(`(^|[\\s–\\-/·(])${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(words)) return 2;
  if (String(h.tab.serves || '').toLowerCase().split(/[\s,]+/).includes(q)) return 3;
  return swMatch(h, q) ? 4 : -1;
}
// Stadiums and arenas with something on (owner, Dec 13: "Can't we enable
// MetLife with our weekly schedule checks?"). A game or event today
// (docs/events.json, daily) puts the venue first in the list, with its time.
// MetLife Stadium, where NJ Transit runs trains only for events, is listed
// only from the day before a game or event trains (the weekly NJ Transit
// timetable, concerts included) until an hour after; search finds it any day,
// and a starred MetLife stays.
const swNyDay = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t * 1000)).replace(/-/g, '');
const swNyMins = (t) => { const p = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', hour: 'numeric', minute: 'numeric' }).formatToParts(new Date(t * 1000)); const g = (k) => +(p.find((x) => x.type === k) || {}).value || 0; return g('hour') * 60 + g('minute'); };
const swAtMins = (m) => `${(Math.floor(m / 60) % 24) % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''} ${(m % 1440) < 720 ? 'AM' : 'PM'}`;
// "7 PM", "7:30 PM" (New York time).
const swAt = (t) => swAtMins(swNyMins(t));
function swOn(h, alias, nowS = Date.now() / 1000) {
  const re = alias ? new RegExp(alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : h.venue && h.venue.here;
  if (!re) return null;
  const today = swNyDay(nowS), tomorrow = swNyDay(nowS + 86400), mins = EVENT_MIN;
  const evs = allEvents.filter((e) => re.test(e.venue || ''))
    .map((e) => { const s = Date.parse(e.start) / 1000; return { title: e.title, s, end: s + (mins[e.kind] || 180) * 60 }; })
    .filter((e) => nowS <= e.end + 3600).sort((a, b) => a.s - b.s);
  const ev = evs.find((e) => swNyDay(e.s) === today || e.s <= nowS);
  if (ev) return { today: true, s: ev.s, when: nowS > ev.end ? 'Just ended' : ev.s <= nowS ? 'On now' : `Today ${swAt(ev.s)}`, title: ev.title };
  const nm = swNyMins(nowS);
  const days = (eventTrains || {})[h.venue && h.venue.name] || [];
  const tr = days.find(([d, , last]) => d === today && nm <= last + 60);
  if (tr) return { today: true, s: nowS + (tr[1] - nm) * 60, when: nm < tr[1] ? `Event trains from ${swAtMins(tr[1])}` : 'Event trains today' };
  // (Tomorrow's: only for MetLife, the reason it's listed tonight.)
  if (!(h.venue && h.venue.eventOnly)) return null;
  const soon = evs.find((e) => swNyDay(e.s) === tomorrow);
  if (soon) return { soon: true, when: `Tomorrow ${swAt(soon.s)}`, title: soon.title };
  if (days.some(([d]) => d === tomorrow)) return { soon: true, when: 'Event trains tomorrow' };
  return null;
}
// Listed only around its events: MetLife (eventOnly), unless starred or this board.
const swQuiet = (h, on) => !!(h.venue && h.venue.eventOnly && !on && h.id !== SW_HERE && !swFavs().includes(h.id));
// The stadiums and arenas, today's games and events first, by start time.
function swVenues() {
  const g = SWITCH_GROUPS.find((x) => x.kind === 'venue');
  if (!g) return [];
  const vs = swAll(g).map((v) => ({ ...v, on: swOn(v.h, v.alias) }));
  return vs.sort((a, b) => (a.on && a.on.today ? a.on.s : Infinity) - (b.on && b.on.today ? b.on.s : Infinity));
}
// The line above a board's name: its kickerEvent on a day with something on at
// its venue (Newark Penn: "New Jersey · Prudential Center", Dec 22), else its own.
const swKicker = (h) => (h.kickerEvent && h.venue && (swOn(h) || {}).today ? h.kickerEvent : h.kicker || '');
const swStarBtn = (h) => { const on = swFavs().includes(h.id); return `<button type="button" class="sw-star${on ? ' is' : ''}" data-star="${h.id}" aria-pressed="${on}" aria-label="${on ? 'Remove' : 'Add'} ${swEsc(h.tab.label)} ${on ? 'from' : 'to'} your boards">${on ? '★' : '☆'}</button>`; };
const swTile = (h, stars, alias, on, quiet) => `<a href="${h.page}" class="sw-t${h.id === SW_HERE ? ' on' : ''}${alias ? ' sw-alias' : ''}${on && on.today ? ' sw-today' : ''}" data-hub="${h.id}"${quiet ? ' data-quiet hidden' : ''}${h.id === SW_HERE ? ' aria-current="page"' : ''}${alias || on ? ` title="${swEsc(alias ? `${alias}: the ${h.tab.label} board` : h.tab.label)}${on ? swEsc(`. ${on.when}${on.title ? `: ${on.title}` : ''}`) : ''}"` : ''}>${hubTile(h)}<span>${swEsc(alias || h.tab.label)}${alias ? `<small>${swEsc(h.tab.label)} board</small>` : ''}${on ? `<small class="sw-when">${swEsc(on.when)}</small>${on.title ? `<small class="sw-ev">${swEsc(on.title)}</small>` : ''}` : ''}</span>${stars ? swStarBtn(h) : ''}</a>`;
// The app's mark, the D-arrow (owner Dec 14: "transition to the new logo"),
// and the About and data sources page, at the foot of "Change board" and of
// the computer's rail.
const APP_MARK = '<svg class="app-mark" viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="92" fill="#0f1b2d"/><path fill="#ffb627" fill-rule="evenodd" d="M128 104H262A152 152 0 0 1 262 408H128ZM178 226H282V178L364 256L282 334V286H178Z"/></svg>';
const appAbout = (cls) => `<a class="${cls}" href="about.html">${APP_MARK}<span><b>Departures NYC</b><small>About and data sources</small></span></a>`;
const swWordmark = () => '<span class="sw-wm">departures<span>nyc</span></span>';

// ---------- "Change board" (phones), "Add a board" (Home) ----------
// Your boards, then every board, each with its star.
function swSheetHtml(title) {
  const f = swFavs();
  const top = `<div class="sw-sec" data-top><h3>★ Your boards · ${f.length} of ${SW_MAX}</h3><div class="sw-grid">${f.length ? f.map((id) => swTile(swHub(id), true)).join('') : ''}<p class="sw-note">${f.length ? 'They’re the cards on Home. ' : ''}${title === 'Add a board' ? 'Tap a board to add it' : 'Tap ☆ on a board to add it to Home'} (up to ${SW_MAX === 6 ? 'six' : SW_MAX}).</p></div><p class="sw-full" role="status" hidden></p></div>`;
  return `<div class="sw-sheet-h"><b id="sw-sheet-t">${swEsc(title)}</b><button type="button" class="sw-done" data-sw-close>Done</button></div>
    <input type="search" class="sw-search" placeholder="Search a station or a line (L, 7, PATH…)" aria-label="Search boards" autocomplete="off">
    ${title === 'Change board' ? `<a class="sw-maplink" href="map.html${SW_HERE ? `?from=${SW_HERE}` : ''}">${SW_MAP_ICON}<span>Map of the boards</span></a>` : ''}
    <div class="sw-list">${top}${SW_SECTIONS.map(([k, hs]) => {
      if (!k.startsWith('Stadiums')) return `<div class="sw-sec"><h3>${swEsc(k)} · ${hs.length}</h3><div class="sw-grid">${hs.map((h) => swTile(h, true)).join('')}</div></div>`;
      // The venues: today's games and events first, by start time.
      const vs = [...SWITCH_GROUPS.flatMap((g) => g.also).map((h) => ({ h, alias: h.venueAlias })), ...hs.map((h) => ({ h, star: true }))]
        .map((v) => { const on = swOn(v.h, v.alias); return { ...v, on, quiet: !v.alias && swQuiet(v.h, on) }; });
      vs.sort((a, b) => (a.on && a.on.today ? a.on.s : Infinity) - (b.on && b.on.today ? b.on.s : Infinity));
      const quiet = vs.filter((v) => v.quiet);
      return `<div class="sw-sec"><h3>${swEsc(k)} · ${vs.length - quiet.length}</h3><div class="sw-grid">${vs.map((v) => swTile(v.h, !!v.star, v.alias, v.on, v.quiet)).join('')}${quiet.length ? `<p class="sw-note" data-quiet-note>${swEsc(quiet.map((v) => v.h.venue.name).join(' and '))} shows here on event days. Search to open it any day.</p>` : ''}</div></div>`;
    }).join('')}
    <p class="sw-none" hidden>No board matches.</p>${appAbout('sw-about')}</div>`;
}
let swSheetTitle = 'Change board';
let swSheetFrom = null;
function swOpenSheet(title) {
  if (typeof title === 'string') swSheetTitle = title;
  let sh = document.getElementById('sw-sheet');
  if (!sh) {
    sh = document.createElement('div');
    sh.id = 'sw-sheet'; sh.dataset.sw = ''; sh.className = 'sw-sheet-wrap'; sh.hidden = true;
    sh.innerHTML = '<div class="sw-dim" data-sw-close></div><div class="sw-sheet" role="dialog" aria-modal="true" aria-labelledby="sw-sheet-t"></div>';
    document.body.appendChild(sh);
  }
  const wasOpen = !sh.hidden;
  sh.querySelector('.sw-sheet').innerHTML = swSheetHtml(swSheetTitle);
  sh.hidden = false;
  document.documentElement.classList.add('sw-open');
  // (Focus into the sheet, and back where it was on Done.)
  if (!wasOpen) { swSheetFrom = document.activeElement; sh.querySelector('.sw-done').focus({ preventScroll: true }); }
}
function swCloseSheet() {
  const sh = document.getElementById('sw-sheet');
  if (!sh || sh.hidden) return;
  sh.hidden = true;
  document.documentElement.classList.remove('sw-open');
  if (swSheetFrom && swSheetFrom.isConnected && swSheetFrom.focus) swSheetFrom.focus({ preventScroll: true });
  swSheetFrom = null;
}
function swSheetSearch(q) {
  const sh = document.getElementById('sw-sheet');
  if (!sh) return;
  let any = false;
  sh.querySelectorAll('.sw-sec').forEach((sec) => {
    if (sec.hasAttribute('data-top')) { sec.hidden = !!q.trim(); return; }
    let n = 0;
    // (MetLife between events: hidden from the list, found by search.)
    sec.querySelectorAll('.sw-t').forEach((t) => { const ok = swMatch(swHub(t.dataset.hub), q) && (!!q.trim() || !t.hasAttribute('data-quiet')); t.hidden = !ok; if (ok) n++; });
    sec.querySelectorAll('[data-quiet-note]').forEach((x) => { x.hidden = !!q.trim(); });
    sec.hidden = !n; if (n) any = true;
  });
  sh.querySelector('.sw-none').hidden = any;
}

// ---------- Find a board (⌘K) ----------
// A code, a street or a line: ↵ opens the board, ⌥↵ opens it beside this
// one (side by side), ☆ stars it; "Show … on the map" finds it on the map.
let swPalSel = 0;
let swPalFrom = null;
function swPalResults(q) {
  q = q.trim();
  if (!q) return swFavs().map(swHub).filter(Boolean);
  // (Level pegging: the rail and bus terminals first, then the subway, then the venues.)
  const kind = (h) => ({ rail: 0, subway: 1, venue: 2 }[h.kind] ?? 1);
  return SWITCH_HUBS.map((h) => ({ h, r: swRank(h, q) })).filter((x) => x.r >= 0)
    .sort((a, b) => a.r - b.r || kind(a.h) - kind(b.h) || swName(a.h).localeCompare(swName(b.h))).slice(0, 8).map((x) => x.h);
}
const swSub = (h) => `${h.tab.serves || ''}${h.subwayName && h.subwayName !== h.name && h.subwayName !== swName(h) ? ` · ${h.subwayName}` : ''}`;
function swPalRender() {
  const wrap = document.getElementById('sw-pal');
  if (!wrap) return;
  const q = wrap.querySelector('.sw-pal-q').value;
  const res = swPalResults(q);
  const here = SW_HERE && swHub(SW_HERE);
  const rows = res.map((h, i) => `<li class="sw-pr${i === swPalSel ? ' on' : ''}" data-i="${i}" data-hub="${h.id}">
      <a class="sw-pr-go" href="${h.page}"${h.id === SW_HERE ? ' aria-current="page"' : ''}>${hubTile(h)}<span><b>${swEsc(swName(h))}</b><small>${swEsc(swSub(h))}</small></span><kbd class="sw-pr-k" aria-hidden="true">↵ Open</kbd></a>
      ${here && h.id !== SW_HERE ? `<a class="sw-pr-beside" href="split.html?from=${here.id}&amp;with=${h.id}"><kbd aria-hidden="true">${SW_MAC ? '⌥↵' : 'Alt ↵'}</kbd> Beside ${swEsc(here.short || here.tab.label)}</a>` : ''}
      ${swStarBtn(h)}</li>`).join('');
  const also = q.trim() ? `<li class="sw-pr sw-pr-map${res.length === swPalSel ? ' on' : ''}" data-i="${res.length}"><a class="sw-pr-go" href="map.html?q=${encodeURIComponent(q.trim())}"><i class="sw-pr-ic" aria-hidden="true">${SW_MAP_ICON}</i><span><b>Show “${swEsc(q.trim())}” on the map</b><small>Boards near it</small></span></a></li>`
    : `<li class="sw-pr sw-pr-map${res.length === swPalSel ? ' on' : ''}" data-i="${res.length}"><a class="sw-pr-go" href="map.html"><i class="sw-pr-ic" aria-hidden="true">${SW_MAP_ICON}</i><span><b>Map of the boards</b><small>Every board, and the ones near you</small></span></a></li>`;
  wrap.querySelector('.sw-pal-list').innerHTML = `${res.length ? `<li class="sw-pal-h" aria-hidden="true">${q.trim() ? 'Boards' : 'Your boards'}</li>${rows}` : `<li class="sw-pal-none">${q.trim() ? 'No board matches.' : 'Star a board (☆) to see it here.'}</li>`}<li class="sw-pal-h" aria-hidden="true">Also</li>${also}`;
  const cur = wrap.querySelector('.sw-pr.on b');
  wrap.querySelector('.sw-pal-live').textContent = res.length ? `${res.length} board${res.length === 1 ? '' : 's'}. ${cur ? cur.textContent : ''}` : 'No board matches.';
}
function swPalOpen() {
  let wrap = document.getElementById('sw-pal');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'sw-pal'; wrap.className = 'sw-pal-wrap'; wrap.hidden = true;
    wrap.innerHTML = `<div class="sw-pal-dim" data-pal-close></div><div class="sw-pal" role="dialog" aria-modal="true" aria-label="Find a board">
      <div class="sw-pal-in"><span aria-hidden="true">⌕</span><input class="sw-pal-q" type="search" autocomplete="off" spellcheck="false" placeholder="A station, a street or a line" aria-label="Find a board" aria-describedby="sw-pal-ft"><button type="button" class="sw-pal-esc" data-pal-close aria-label="Close">esc</button></div>
      <ul class="sw-pal-list"></ul><p class="sw-pal-live" aria-live="polite"></p>
      <div class="sw-pal-ft" id="sw-pal-ft"><span><b>↑↓</b> choose</span><span><b>↵</b> open</span>${SW_HERE ? `<span><b>${SW_MAC ? '⌥↵' : 'Alt ↵'}</b> open side by side</span>` : ''}<span><b>${SW_CMD}1–${SW_MAX}</b> your boards</span></div></div>`;
    document.body.appendChild(wrap);
  }
  if (wrap.hidden) swPalFrom = document.activeElement;
  swPalSel = 0;
  wrap.querySelector('.sw-pal-q').value = '';
  wrap.hidden = false;
  document.documentElement.classList.add('sw-open');
  swPalRender();
  wrap.querySelector('.sw-pal-q').focus();
}
function swPalClose() {
  const wrap = document.getElementById('sw-pal');
  if (!wrap || wrap.hidden) return;
  wrap.hidden = true;
  if (!document.querySelector('#sw-sheet:not([hidden])')) document.documentElement.classList.remove('sw-open');
  if (swPalFrom && swPalFrom.isConnected && swPalFrom.focus) swPalFrom.focus({ preventScroll: true });
  swPalFrom = null;
}
const SW_MAP_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" d="M3 6.5l6-2.5 6 2.5 6-2.5v13.5l-6 2.5-6-2.5-6 2.5z M9 4v13.5 M15 6.5V20"/></svg>';
const SW_SPLIT_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 4v16" stroke="currentColor" stroke-width="2"/></svg>';

// ---------- The rail (computers) ----------
// Your boards with their next departure or alert (docs/summary.js, from each
// board's own feeds), this board when it isn't one of them, every board in
// three groups that fold open in place, the map, side by side and About.
const SW_RAIL_MQ = matchMedia('(min-width: 961px)');
let swRailEdit = false;
// Room for the whole rail beside a board's columns: a train list needs about
// 760 px of its own (style.css, "A narrow train column"), or its rows stack
// like on a phone. Narrower computers (1280 and 1366 px laptops) get the rail
// folded to its tiles; opened there, it lies over the board, which keeps its
// columns, until a board is picked, Escape, or a click or Tab back on the board.
const SW_RAIL_ROOM = matchMedia('(min-width: 1432px)');
let swRailOver = false;
const swRailOff = () => (SW_RAIL_ROOM.matches ? swGet('railOff', '') === '1' : !swRailOver);
// A board's line: its next departure, then its alerts in amber.
const swLineHtml = (ln) => (ln.main || ln.alerts ? `${swEsc(ln.main)}${ln.main && ln.alerts ? ' · ' : ''}${ln.alerts ? `<span class="al">${swEsc(ln.alerts)}</span>` : ''}` : '\u00a0');
function swRailRow(h, opts = {}) {
  const sub = opts.sub != null ? swEsc(opts.sub) : swLineHtml((window.BoardSummary && BoardSummary.line(h.id)) || {});
  return `<a class="sw-rb${h.id === SW_HERE ? ' on' : ''}" href="${h.page}" data-hub="${h.id}"${h.id === SW_HERE ? ' aria-current="page"' : ''}${opts.title ? ` title="${swEsc(opts.title)}"` : ''}>${hubTile(h)}<span><b>${swEsc(opts.alias || swName(h))}</b><small class="sw-rb-sub${opts.ev ? ' ev' : ''}" data-sub="${opts.sub == null ? h.id : ''}">${sub}</small></span></a>`;
}
function swRailHtml() {
  const f = swFavs(), here = SW_HERE && swHub(SW_HERE);
  const mine = f.map((id, i) => {
    const h = swHub(id);
    return `<li data-hub="${id}">${swRailRow(h)}${swRailEdit ? `<span class="sw-rb-ed"><button type="button" data-rail-move="-1" aria-label="Move ${swEsc(h.tab.label)} up"${i ? '' : ' disabled'}>↑</button><button type="button" data-rail-move="1" aria-label="Move ${swEsc(h.tab.label)} down"${i < f.length - 1 ? '' : ' disabled'}>↓</button><button type="button" data-star="${id}" class="sw-rb-x" aria-label="Remove ${swEsc(h.tab.label)} from your boards">×</button></span>` : ''}</li>`;
  }).join('');
  const thisOne = here && !f.includes(here.id) ? `<div class="sw-rail-here"><h2 class="sw-rail-h"><span>This board</span>${swStarBtn(here)}</h2><ul class="sw-rail-mine"><li data-hub="${here.id}">${swRailRow(here)}</li></ul></div>` : '';
  const venues = swVenues();
  const evToday = venues.filter((v) => v.on && v.on.today);
  const firstEv = evToday[0];
  // "Today: Rangers at Madison Square Garden, 7 PM"; "MetLife Stadium: event trains from 11:26 AM".
  const evLine = firstEv ? (() => {
    const where = firstEv.alias || (firstEv.h.venue && firstEv.h.venue.name) || firstEv.h.tab.label, w = firstEv.on.when;
    if (!firstEv.on.title) return `${where}: ${w.charAt(0).toLowerCase()}${w.slice(1)}`;
    const what = `${firstEv.on.title.replace(/^(New York|Brooklyn|New Jersey) /, '').replace(/ (vs\.?|v\.) .*$/i, '')} at ${where}`;
    return w.startsWith('Today ') ? `Today: ${what}, ${w.slice(6)}` : `${w}: ${what}`;
  })() : '';
  const groups = SWITCH_GROUPS.map((g) => {
    const list = g.kind === 'venue' ? venues : swAll(g);
    const rows = list.map((v) => {
      const on = g.kind === 'venue' ? v.on : null;
      return `<li>${swRailRow(v.h, { alias: v.alias, sub: on && on.today ? `${on.when}${on.title ? ` · ${on.title}` : ''}` : v.alias ? `${v.h.tab.label} board` : (v.h.tab.serves || ''), ev: !!(on && on.today), title: v.alias ? `${v.alias}: the ${v.h.tab.label} board` : '' })}</li>`;
    }).join('');
    const open = swGet(`railGroup:${g.kind || g.label}`, '') === '1';
    return { ev: g.kind === 'venue' && !!firstEv, html: `<details class="sw-rail-grp" data-grp="${swEsc(g.kind || g.label)}"${open ? ' open' : ''}><summary><span class="sw-grp-t">${swEsc(g.label)} <em>${list.length}</em></span>${g.kind === 'venue' && evLine ? `<small class="sw-grp-ev">${swEsc(evLine)}${evToday.length > 1 ? ` · +${evToday.length - 1} more` : ''}</small>` : ''}</summary><ul class="sw-rail-list">${rows}</ul></details>` };
  });
  // (The stadiums on top when something's on today.)
  groups.sort((a, b) => (b.ev ? 1 : 0) - (a.ev ? 1 : 0));
  const n = swGet('splitCount', '2');
  return `<div class="sw-rail-top"><a class="sw-rail-home" href="home.html" title="Home: your boards" aria-label="Departures NYC: Home, your boards">${APP_MARK}${swWordmark()}</a><button type="button" class="sw-rail-fold" data-rail-fold aria-label="Fold the boards away" title="Fold away">«</button></div>
    <p class="sw-rail-msg" role="status"></p>
    <button type="button" class="sw-rail-find" data-pal-open><span aria-hidden="true">⌕</span> Find a board <kbd>${SW_CMD}K</kbd></button>
    <div class="sw-rail-scroll">
      ${thisOne}
      <h2 class="sw-rail-h"><span>Your boards</span>${f.length ? `<button type="button" class="sw-rail-edit" data-rail-edit aria-pressed="${swRailEdit}">${swRailEdit ? 'Done' : 'Edit'}</button>` : ''}</h2>
      ${f.length ? `<ul class="sw-rail-mine${swRailEdit ? ' editing' : ''}">${mine}</ul>` : '<p class="sw-rail-note">Star a board (☆) in Find a board, or below, to keep it here and on Home.</p>'}
      <h2 class="sw-rail-h"><span>All boards</span></h2>
      ${groups.map((g) => g.html).join('')}
    </div>
    <div class="sw-rail-foot">
      <a class="sw-rail-btn" href="map.html${SW_HERE ? `?from=${SW_HERE}` : ''}">${SW_MAP_ICON}Map of the boards</a>
      <div class="sw-rail-btn sw-rail-split"><a href="split.html?from=${SW_HERE || ''}">${SW_SPLIT_ICON}Side by side</a><span role="group" aria-label="How many boards">${[2, 3, 4].map((k) => `<a href="split.html?from=${SW_HERE || ''}&amp;n=${k}" class="${String(k) === n ? 'on' : ''}" aria-label="${k} boards side by side">${k}</a>`).join('')}</span></div>
      ${appAbout('sw-rail-about')}
    </div>`;
}
// The rail folded away: the D-arrow, your boards' tiles and Find.
function swRailSlimHtml() {
  const f = swFavs();
  const ids = SW_HERE && !f.includes(SW_HERE) ? [SW_HERE, ...f] : f;
  return `<a class="sw-rail-home" href="home.html" title="Home: your boards" aria-label="Home: your boards">${APP_MARK}</a>
    <button type="button" class="sw-rail-fold" data-rail-fold aria-label="Show the boards" title="Show the boards">»</button>
    <button type="button" class="sw-rail-find" data-pal-open aria-label="Find a board" title="Find a board (${SW_CMD}K)">⌕</button>
    <ul class="sw-rail-tiles">${ids.map((id) => { const h = swHub(id); return `<li><a href="${h.page}" class="${id === SW_HERE ? 'on' : ''}"${id === SW_HERE ? ' aria-current="page"' : ''} title="${swEsc(swName(h))}" aria-label="${swEsc(swName(h))}">${hubTile(h)}</a></li>`; }).join('')}</ul>`;
}
let swRailEl = null;
function swRailBuild() {
  if (!swRailEl) {
    swRailEl = document.createElement('nav');
    swRailEl.className = 'sw-rail';
    swRailEl.id = 'sw-rail';
    swRailEl.setAttribute('aria-label', 'Boards');
    // (After the board in reading order: tabbing reaches the board first; the rail is the Boards landmark.)
    document.body.append(swRailEl);
    document.body.classList.add('sw-has-rail');
    swRailEl.addEventListener('toggle', (e) => {
      const d = e.target.closest && e.target.closest('details[data-grp]');
      if (d) swSet(`railGroup:${d.dataset.grp}`, d.open ? '1' : '');
    }, true);
  }
  const off = swRailOff();
  document.body.classList.toggle('sw-rail-off', off);
  document.body.classList.toggle('sw-rail-over', !off && !SW_RAIL_ROOM.matches);
  const scroll = swRailEl.querySelector('.sw-rail-scroll'), y = scroll ? scroll.scrollTop : 0;
  swRailEl.innerHTML = off ? swRailSlimHtml() : swRailHtml();
  const s2 = swRailEl.querySelector('.sw-rail-scroll'); if (s2) s2.scrollTop = y;
}
// The rail lying over the board (no room beside it), folded back.
function swRailShut(focus) {
  if (!swRailOver) return;
  swRailOver = false;
  swRailBuild(); swRailLoad();
  if (focus) { const b = swRailEl.querySelector('[data-rail-fold]'); if (b) b.focus(); }
}
// Only the sub-lines (each board's next departure), as their data comes in.
function swRailLines(id) {
  if (!swRailEl || !window.BoardSummary) return;
  swRailEl.querySelectorAll(`[data-sub="${id}"]`).forEach((s) => { s.innerHTML = swLineHtml(BoardSummary.line(id)); });
}
// Your boards' summaries while the rail shows: every minute, and not while the
// page is out of sight. (This board's own come from its refresh: refresh.js.)
let swRailTimer = 0;
function swRailLoad() {
  clearTimeout(swRailTimer);
  if (!swRailEl || !SW_RAIL_MQ.matches || swRailOff() || document.hidden || !window.BoardSummary) return;
  for (const id of swFavs()) if (id !== SW_HERE) BoardSummary.load(id, 50);
  swRailTimer = setTimeout(swRailLoad, 60000);
}

// ---------- Setting it up ----------
if (CAN_SWITCH) {
  // On a board: the D-arrow by its name goes Home (phones; on a computer the rail has it).
  if (SW_HERE) {
    const mast = document.querySelector('.mast-in');
    if (mast && !mast.querySelector('.mast-home')) {
      mast.insertAdjacentHTML('afterbegin', `<a class="mast-home" href="home.html" title="Home: your boards" aria-label="Home: your boards">${APP_MARK}</a>`);
      document.body.classList.add('sw-home-btn');
    }
    swRailBuild();
    if (window.BoardSummary) BoardSummary.on((id) => swRailLines(id));
    swRailLoad();
    SW_RAIL_MQ.addEventListener('change', () => { swRailLoad(); if (SW_RAIL_MQ.matches) swCloseSheet(); });
    SW_RAIL_ROOM.addEventListener('change', () => { swRailOver = false; swRailBuild(); swRailLoad(); });
    // (Tab back onto the board folds the rail lying over it.)
    document.addEventListener('focusin', (e) => { if (swRailOver && swRailEl && !swRailEl.contains(e.target) && !e.target.closest('#sw-pal')) swRailShut(false); });
    document.addEventListener('visibilitychange', swRailLoad);
    // (The events come in after the rail is drawn: the stadiums row.)
    let evSeen = -1;
    setInterval(() => { if (allEvents.length !== evSeen) { evSeen = allEvents.length; if (!swRailOff() && !document.activeElement?.closest('#sw-rail')) swRailBuild(); } }, 3000);
  }
  window.addEventListener('sw-boards', () => {
    if (swRailEl) { swRailBuild(); swRailLoad(); }
    const sh = document.getElementById('sw-sheet');
    if (sh && !sh.hidden) {
      const list = sh.querySelector('.sw-list'), y = list ? list.scrollTop : 0;
      const q = sh.querySelector('.sw-search') ? sh.querySelector('.sw-search').value : '';
      const focusStar = document.activeElement && document.activeElement.dataset ? document.activeElement.dataset.star : null;
      swOpenSheet();
      const s2 = sh.querySelector('.sw-search'); if (s2 && q) { s2.value = q; swSheetSearch(q); }
      const l2 = sh.querySelector('.sw-list'); if (l2) l2.scrollTop = y;
      if (focusStar) { const b = sh.querySelector(`.sw-sec:not([data-top]) [data-star="${focusStar}"]`); if (b) b.focus({ preventScroll: true }); }
    }
    if (document.getElementById('sw-pal') && !document.getElementById('sw-pal').hidden) swPalRender();
  });
  document.addEventListener('click', (e) => {
    // (The rail lying over the board: a click on the board folds it, and goes on to what it was on.)
    if (swRailOver && swRailEl && !swRailEl.contains(e.target) && !e.target.closest('#sw-pal')) swRailShut(false);
    const st = e.target.closest('[data-star]');
    if (st) {
      e.preventDefault(); e.stopPropagation();
      const id = st.dataset.star;
      if (!swStar(id)) {
        // Six already: say so, where the star was tapped.
        const msg = `You have ${SW_MAX === 6 ? 'six' : SW_MAX} boards. Remove one (★) to add ${swHub(id).tab.label}.`;
        const full = st.closest('#sw-sheet') ? document.querySelector('#sw-sheet .sw-full') : null;
        if (full) { full.textContent = msg; full.hidden = false; full.closest('.sw-sec').hidden = false; full.scrollIntoView({ block: 'nearest' }); }
        else if (st.closest('#sw-pal')) document.querySelector('.sw-pal-live').textContent = msg;
        else if (st.closest('#sw-rail')) { const m = document.querySelector('#sw-rail .sw-rail-msg'); if (m) m.textContent = msg; }
      }
      return;
    }
    // On Home, "Add a board": a board tapped is added (and the list closes).
    const tile = swSheetTitle === 'Add a board' && e.target.closest('#sw-sheet .sw-t[data-hub]');
    if (tile) {
      e.preventDefault();
      const id = tile.dataset.hub;
      if (swFavs().includes(id) || swStar(id)) { swCloseSheet(); window.dispatchEvent(new CustomEvent('sw-added', { detail: id })); }
      else { const full = document.querySelector('#sw-sheet .sw-full'); full.textContent = `You have ${SW_MAX === 6 ? 'six' : SW_MAX} boards. Remove one (★) to add ${swHub(id).tab.label}.`; full.hidden = false; full.closest('.sw-sec').hidden = false; full.scrollIntoView({ block: 'nearest' }); }
      return;
    }
    if (e.target.closest('.hub-dd')) {
      e.preventDefault(); e.stopPropagation();
      if (SW_RAIL_MQ.matches) swPalOpen(); else swOpenSheet('Change board');
      return;
    }
    if (e.target.closest('[data-sw-open]')) { swOpenSheet(e.target.closest('[data-sw-open]').dataset.swOpen || 'Change board'); return; }
    if (e.target.closest('[data-sw-close]')) { swCloseSheet(); return; }
    if (e.target.closest('[data-pal-open]')) { swPalOpen(); return; }
    if (e.target.closest('[data-pal-close]')) { swPalClose(); return; }
    if (e.target.closest('[data-rail-fold]')) {
      // (Where there's room, the choice is kept; where there isn't, the rail opens over the board for now.)
      const room = SW_RAIL_ROOM.matches;
      if (room) swSet('railOff', swRailOff() ? '' : '1'); else swRailOver = !swRailOver;
      swRailBuild(); swRailLoad();
      const b = swRailEl.querySelector('[data-rail-fold]'); if (b) b.focus();
      if (room) window.dispatchEvent(new Event('resize'));
      return;
    }
    if (e.target.closest('[data-rail-edit]')) { swRailEdit = !swRailEdit; swRailBuild(); const b = swRailEl.querySelector('[data-rail-edit]'); if (b) b.focus(); return; }
    const mv = e.target.closest('[data-rail-move]');
    if (mv) {
      const id = mv.closest('li').dataset.hub, i = swFavs().indexOf(id) + +mv.dataset.railMove;
      swMove(id, i);
      const b = swRailEl.querySelector(`li[data-hub="${id}"] [data-rail-move="${mv.dataset.railMove}"]:not([disabled])`) || swRailEl.querySelector(`li[data-hub="${id}"] [data-rail-move]:not([disabled])`);
      if (b) b.focus();
      return;
    }
    // Side by side, for this many boards: remembered for next time.
    const sp = e.target.closest('.sw-rail-split [href*="&n="]');
    if (sp) swSet('splitCount', (/[?&]n=(\d)/.exec(sp.getAttribute('href')) || [])[1] || '2');
  });
  document.addEventListener('input', (e) => {
    if (e.target.classList && e.target.classList.contains('sw-search')) swSheetSearch(e.target.value);
    if (e.target.classList && e.target.classList.contains('sw-pal-q')) { swPalSel = 0; swPalRender(); }
  });
  document.addEventListener('keydown', (e) => {
    const pal = document.getElementById('sw-pal'), palOpen = pal && !pal.hidden;
    const mod = SW_MAC ? e.metaKey : e.ctrlKey;
    if (mod && !e.altKey && !e.shiftKey && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); if (palOpen) swPalClose(); else { swCloseSheet(); swPalOpen(); } return; }
    // ⌘1 to ⌘6: your boards, in order (when the rail or Find a board shows them).
    if (mod && !e.altKey && !e.shiftKey && /^[1-9]$/.test(e.key) && (palOpen || (swRailEl && SW_RAIL_MQ.matches))) {
      const h = swHub(swFavs()[+e.key - 1]);
      if (h) { e.preventDefault(); if (h.id !== SW_HERE) location.href = h.page; }
      return;
    }
    if (e.key === 'Escape' && swRailOver && !palOpen) { e.preventDefault(); swRailShut(true); return; }
    if (palOpen) {
      const items = [...pal.querySelectorAll('.sw-pr')];
      if (e.key === 'Escape') { e.preventDefault(); swPalClose(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        if (!items.length) return;
        swPalSel = (swPalSel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
        swPalRender();
        const on = pal.querySelector('.sw-pr.on'); if (on) on.scrollIntoView({ block: 'nearest' });
        return;
      }
      if (e.key === 'Enter' && e.target.classList.contains('sw-pal-q')) {
        const on = pal.querySelector('.sw-pr.on');
        if (!on) return;
        e.preventDefault();
        const a = (e.altKey && on.querySelector('.sw-pr-beside')) || on.querySelector('.sw-pr-go');
        if (a) location.href = a.href;
        return;
      }
      // (Tab stays inside the dialog.)
      if (e.key === 'Tab') {
        const f = [...pal.querySelectorAll('input, a[href], button:not([disabled])')].filter((x) => x.offsetParent);
        if (f.length && e.shiftKey && document.activeElement === f[0]) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (f.length && !e.shiftKey && document.activeElement === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
      }
      return;
    }
    if (e.key === 'Escape') swCloseSheet();
  });
  // (A row under the pointer is the one ↵ opens.)
  document.addEventListener('mousemove', (e) => {
    const r = e.target.closest && e.target.closest('#sw-pal .sw-pr[data-i]');
    if (r && +r.dataset.i !== swPalSel) { swPalSel = +r.dataset.i; document.querySelectorAll('#sw-pal .sw-pr').forEach((x) => x.classList.toggle('on', x === r)); }
  });
}
