// Part of the board engine (was docs/app.js; split Dec 1, owner: "make changes safer").
// Shared basics: helpers, the clock, departure rows, arrivals, crowding.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// The site's version (the ?v= on these scripts), for loading the data files
// that go with it (subway-data.json, lirr-data.json) fresh after an update.
const BOARD_V = ((document.currentScript && document.currentScript.src) || '').split('v=')[1] || '';
const REFRESH_MS = 20000;
const CARRIERS = { lirr: 'LIRR', njt: 'NJ Transit', amtrak: 'Amtrak', path: 'PATH', mnr: 'Metro-North', njtbus: 'NJ Transit', bus: 'Bus' };
// This board's hub (docs/hub.js): Penn Station unless the page set another.
const IS_PENN = HUB.id === 'nyp';
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Write a part of the page only when its content changed (owner, Nov 30: the
// page jumping on iPhone and iPad). Replacing identical content still makes
// Safari re-lay out the page; skipping it keeps the page perfectly still.
// (Skipped only if nothing else has replaced the part's content since.)
const htmlShown = new WeakMap();
function setHTML(el, html) {
  if (!el) return false;
  const was = htmlShown.get(el);
  if (was && was.html === html && was.first === el.firstChild && was.n === el.childNodes.length) return false;
  el.innerHTML = html;
  htmlShown.set(el, { html, first: el.firstChild, n: el.childNodes.length });
  return true;
}

let board = null;
let lastGood = 0;
let failed = false;
// The times on screen are the copy saved then (refresh.js, restoreLastBoard), not yet live ones.
let restoredAt = 0;
const hasTimes = (b) => !!b && ['departures', 'arrivals', 'subway', 'path'].some((k) => (b[k] || []).length);
let view = 'departures';
let carrier = 'all';
const seenTracks = new Map(); // row id -> track last shown, to animate a newly posted track
const openRows = new Set();
// Each board keeps its own filter, and only one of its own chips (owner, Nov 26:
// a Port Authority bus filter, shared with Penn, made Penn's rail list show
// Port Authority's "NJ Transit buses" and nothing else).
try {
  localStorage.removeItem('carrier');
  carrier = localStorage.getItem(`carrier:${(window.HUB && HUB.id) || 'nyp'}`) || 'all';
  if (carrier !== 'all' && !document.querySelector(`.chips button[data-carrier="${carrier}"]`)) carrier = 'all';
} catch {}

const nyTime = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' });
const nySecs = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', second: '2-digit' });
function clock(epoch) {
  const [hm, ap] = nyTime.format(new Date(epoch * 1000)).split(' ');
  return { hm, ap };
}
function countdown(epoch) {
  const m = Math.round((epoch - Date.now() / 1000) / 60);
  if (m < 0) return 'gone';
  if (m < 1) return 'now';
  if (m < 60) return `in ${m} min`;
  return `in ${Math.floor(m / 60)} h ${m % 60} min`;
}

// (The flip board engine is in flip.js, shared with the Grand Central board.)
// Masthead and clock.
// Switching boards. Phones get a dock at the bottom of the screen (below); on
// a computer the dock is hidden by CSS and a ▾ next to the station name opens
// a menu of the boards instead (owner, Nov 26: "B for desktop"). Neither
// inside the side-by-side page's frames.
// The masthead: the station's name, or on a venue board the venue's (Dec 8: "Yankee Stadium", not "161 St–Yankee Stadium").
const MAST_NAME = HUB.venue ? HUB.title : HUB.name;
const SWITCH_GROUPS = (window.HUB_GROUPS || [{ label: 'Stations', hubs: Object.values(window.HUBS || {}) }])
  .map((g) => ({ ...g, hubs: g.hubs.filter((h) => h.page && h.tab), also: (g.also || []).filter((h) => h.page && h.tab) })).filter((g) => g.hubs.length);
// A group's boards plus the ones listed there under a venue's name (the
// Venues group: Penn as Madison Square Garden, Atlantic Terminal as Barclays
// Center). Side by side shows each board once, in its own group.
const swAll = (g) => [...g.also.map((h) => ({ h, alias: h.venueAlias })), ...g.hubs.map((h) => ({ h }))];
const SWITCH_HUBS = SWITCH_GROUPS.flatMap((g) => g.hubs);
const CAN_SWITCH = SWITCH_HUBS.length > 1 && window.self === window.top;
const hubTile = (h) => `<i style="background:${h.tab.bg};color:${h.tab.ink}${h.tab.stripe ? `;box-shadow:inset 0 -4px 0 ${h.tab.stripe}` : ''}">${esc(h.tab.code)}</i>`;
const HUB_DD = CAN_SWITCH ? '<button type="button" class="hub-dd" aria-haspopup="true" aria-expanded="false" aria-controls="hub-menu" title="Change station" aria-label="Change station">▾</button>' : '';
// Phones: the dock, your boards plus this one, and "All boards": the full
// list, with search and stars (option C of the Dec 7 beta of four switchers;
// owner, Dec 13: "I want option c"; Classic, A, B and the chooser under each
// board are gone). Computers keep the ▾ menu.
const swGet = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch { return d; } };
const swSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
// (What the beta kept on the phone: the switcher picked, and A and B's "Recent".)
try { localStorage.removeItem('switcher'); localStorage.removeItem('recentBoards'); } catch {}
const swRead = (k) => { try { return JSON.parse(swGet(k, '[]')).filter((id) => SWITCH_HUBS.some((h) => h.id === id)); } catch { return []; } };
// Starred boards (the dock): Penn, Grand Central and Times Sq to start with,
// changed with the stars in the full list. The dock adds this board when it
// isn't one of them.
const swFavs = () => (swGet('myBoards', null) == null ? ['nyp', 'gct', 'tsq'].filter((id) => SWITCH_HUBS.some((h) => h.id === id)) : swRead('myBoards'));
const swDock = () => {
  const d = swFavs().slice(0, 4);
  return d.includes(HUB.id) ? d : [...d.slice(0, 3), HUB.id];
};
const swHub = (id) => SWITCH_HUBS.find((h) => h.id === id);
// The full list: the rail and bus terminals, then the subway by borough.
const swBoro = (h) => (h.kind === 'rail' ? 'Rail and bus terminals' : h.kind === 'venue' ? 'Stadiums and arenas' : `Subway · ${(/Brooklyn|Queens|Bronx|Staten Island/.exec(String(h.kicker || '')) || ['Manhattan'])[0]}`);
const SW_SECTIONS = (() => {
  const m = new Map();
  for (const h of SWITCH_HUBS) { const k = swBoro(h); if (!m.has(k)) m.set(k, []); m.get(k).push(h); }
  const rank = (k) => (k.startsWith('Rail') ? 0 : k.includes('Manhattan') ? 1 : k.startsWith('Stadiums') ? 3 : 2);
  return [...m.entries()].sort((a, b) => rank(a[0]) - rank(b[0]) || a[0].localeCompare(b[0]));
})();
const swWords = (h) => `${h.name} ${h.tab.label} ${h.tab.code} ${h.short || ''} ${h.kicker || ''} ${h.tab.serves || ''} ${h.venueAlias || ''} ${(h.venue && h.venue.name) || ''}`;
function swMatch(h, q) {
  q = q.trim().toLowerCase();
  if (!q) return true;
  // A line ("L", "7", "PATH"): the boards serving it; otherwise any part of the name.
  const tokens = String(h.tab.serves || '').toLowerCase().split(/[\s,]+/);
  if (q.length <= 4 && tokens.includes(q)) return true;
  return q.length > 1 && swWords(h).toLowerCase().includes(q);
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
const swAt = (t) => { const c = clock(t); return `${c.hm} ${c.ap}`.replace(':00 ', ' '); };
const swAtMins = (m) => `${(Math.floor(m / 60) % 24) % 12 || 12}${m % 60 ? `:${String(m % 60).padStart(2, '0')}` : ''} ${(m % 1440) < 720 ? 'AM' : 'PM'}`;
function swOn(h, alias, nowS = Date.now() / 1000) {
  const re = alias ? new RegExp(alias.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : h.venue && h.venue.here;
  if (!re) return null;
  const today = swNyDay(nowS), tomorrow = swNyDay(nowS + 86400), mins = (typeof EVENT_MIN !== 'undefined' && EVENT_MIN) || {};
  const evs = (typeof allEvents !== 'undefined' ? allEvents : []).filter((e) => re.test(e.venue || ''))
    .map((e) => { const s = Date.parse(e.start) / 1000; return { title: e.title, s, end: s + (mins[e.kind] || 180) * 60 }; })
    .filter((e) => nowS <= e.end + 3600).sort((a, b) => a.s - b.s);
  const ev = evs.find((e) => swNyDay(e.s) === today || e.s <= nowS);
  if (ev) return { today: true, s: ev.s, when: nowS > ev.end ? 'Just ended' : ev.s <= nowS ? 'On now' : `Today ${swAt(ev.s)}`, title: ev.title };
  const nm = swNyMins(nowS);
  const days = ((typeof eventTrains !== 'undefined' && eventTrains) || {})[h.venue && h.venue.name] || [];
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
const swQuiet = (h, on) => !!(h.venue && h.venue.eventOnly && !on && h.id !== HUB.id && !swFavs().includes(h.id));
const swTile = (h, stars, alias, on, quiet) => `<a href="${h.page}" class="sw-t${h.id === HUB.id ? ' on' : ''}${alias ? ' sw-alias' : ''}${on && on.today ? ' sw-today' : ''}" data-hub="${h.id}"${quiet ? ' data-quiet hidden' : ''}${h.id === HUB.id ? ' aria-current="page"' : ''}${alias || on ? ` title="${esc(alias ? `${alias}: the ${h.tab.label} board` : h.tab.label)}${on ? esc(`. ${on.when}${on.title ? `: ${on.title}` : ''}`) : ''}"` : ''}>${hubTile(h)}<span>${esc(alias || h.tab.label)}${alias ? `<small>${esc(h.tab.label)} board</small>` : ''}${on ? `<small class="sw-when">${esc(on.when)}</small>${on.title ? `<small class="sw-ev">${esc(on.title)}</small>` : ''}` : ''}</span>${stars ? `<button type="button" class="sw-star${swFavs().includes(h.id) ? ' is' : ''}" data-star="${h.id}" aria-pressed="${swFavs().includes(h.id)}" aria-label="${swFavs().includes(h.id) ? 'Remove' : 'Add'} ${esc(h.tab.label)} ${swFavs().includes(h.id) ? 'from' : 'to'} your boards">${swFavs().includes(h.id) ? '★' : '☆'}</button>` : ''}</a>`;
// The app's mark, the D-arrow (owner Dec 14: "transition to the new logo"),
// and the About and data sources page, at the foot of the "Change board"
// sheet and of the computer's board menu.
const APP_MARK = '<svg class="app-mark" viewBox="0 0 512 512" aria-hidden="true"><rect width="512" height="512" rx="92" fill="#0f1b2d"/><path fill="#ffb627" fill-rule="evenodd" d="M128 104H262A152 152 0 0 1 262 408H128ZM178 226H282V178L364 256L282 334V286H178Z"/></svg>';
const appAbout = (cls, role) => `<a class="${cls}" href="about.html"${role ? ` role="${role}"` : ''}>${APP_MARK}<span><b>Departures NYC</b><small>About and data sources</small></span></a>`;
// The full list ("All boards"): your boards, then every board, each with its star.
function swSheetHtml() {
  const top = `<div class="sw-sec" data-top><h3>★ Your boards</h3><div class="sw-grid">${swFavs().length ? swFavs().map((id) => swTile(swHub(id), true)).join('') : '<p class="sw-note">Tap ☆ on a board to put it in your dock (up to four).</p>'}</div></div>`;
  return `<div class="sw-sheet-h"><b id="sw-sheet-t">Change board</b><button type="button" class="sw-done" data-sw-close>Done</button></div>
    <input type="search" class="sw-search" placeholder="Search a station or a line (L, 7, PATH…)" aria-label="Search boards" autocomplete="off">
    <div class="sw-list">${top}${SW_SECTIONS.map(([k, hs]) => {
      if (!k.startsWith('Stadiums')) return `<div class="sw-sec"><h3>${esc(k)} · ${hs.length}</h3><div class="sw-grid">${hs.map((h) => swTile(h, true)).join('')}</div></div>`;
      // The venues: today's games and events first, by start time.
      const vs = [...SWITCH_GROUPS.flatMap((g) => g.also).map((h) => ({ h, alias: h.venueAlias })), ...hs.map((h) => ({ h, star: true }))]
        .map((v) => { const on = swOn(v.h, v.alias); return { ...v, on, quiet: !v.alias && swQuiet(v.h, on) }; });
      vs.sort((a, b) => (a.on && a.on.today ? a.on.s : Infinity) - (b.on && b.on.today ? b.on.s : Infinity));
      const quiet = vs.filter((v) => v.quiet);
      return `<div class="sw-sec"><h3>${esc(k)} · ${vs.length - quiet.length}</h3><div class="sw-grid">${vs.map((v) => swTile(v.h, !!v.star, v.alias, v.on, v.quiet)).join('')}${quiet.length ? `<p class="sw-note" data-quiet-note>${esc(quiet.map((v) => v.h.venue.name).join(' and '))} shows here on event days. Search to open it any day.</p>` : ''}</div></div>`;
    }).join('')}
    <p class="sw-none" hidden>No board matches.</p>${appAbout('sw-about')}</div>`;
}
function swOpenSheet() {
  let sh = document.getElementById('sw-sheet');
  if (!sh) {
    sh = document.createElement('div');
    sh.id = 'sw-sheet'; sh.dataset.sw = ''; sh.className = 'sw-sheet-wrap'; sh.hidden = true;
    sh.innerHTML = '<div class="sw-dim" data-sw-close></div><div class="sw-sheet" role="dialog" aria-modal="true" aria-labelledby="sw-sheet-t"></div>';
    document.body.appendChild(sh);
  }
  sh.querySelector('.sw-sheet').innerHTML = swSheetHtml();
  sh.hidden = false;
  document.documentElement.classList.add('sw-open');
}
function swCloseSheet() {
  const sh = document.getElementById('sw-sheet');
  if (!sh || sh.hidden) return;
  sh.hidden = true;
  document.documentElement.classList.remove('sw-open');
}
// The dock.
function buildSwitcher() {
  document.querySelectorAll('[data-sw]').forEach((x) => { if (x.id !== 'sw-sheet') x.remove(); });
  swCloseSheet();
  document.body.classList.add('has-dock');
  const nav = document.createElement('nav');
  nav.dataset.sw = '';
  nav.setAttribute('aria-label', 'Stations');
  nav.className = 'sw-dock';
  nav.innerHTML = swDock().map((id) => swTile(swHub(id), false)).join('') + '<button type="button" class="sw-t sw-all" data-sw-open aria-haspopup="dialog"><i>▦</i><span>All boards</span></button>';
  document.body.appendChild(nav);
}
if (CAN_SWITCH) {
  buildSwitcher();
  document.addEventListener('click', (e) => {
    const st = e.target.closest('[data-star]');
    if (st) {
      e.preventDefault(); e.stopPropagation();
      const id = st.dataset.star, f = swFavs();
      const next = f.includes(id) ? f.filter((x) => x !== id) : [...f, id].slice(-4);
      swSet('myBoards', JSON.stringify(next));
      const sh = document.getElementById('sw-sheet'), list = sh && sh.querySelector('.sw-list'), y = list ? list.scrollTop : 0;
      const q = sh && sh.querySelector('.sw-search') ? sh.querySelector('.sw-search').value : '';
      buildSwitcher(); swOpenSheet();
      const s2 = document.querySelector('#sw-sheet .sw-search'); if (s2 && q) { s2.value = q; s2.dispatchEvent(new Event('input')); }
      const l2 = document.querySelector('#sw-sheet .sw-list'); if (l2) l2.scrollTop = y;
      return;
    }
    if (e.target.closest('[data-sw-open]')) { swOpenSheet(); return; }
    if (e.target.closest('[data-sw-close]')) swCloseSheet();
  });
  document.addEventListener('input', (e) => {
    if (!e.target.classList || !e.target.classList.contains('sw-search')) return;
    const q = e.target.value, sh = document.getElementById('sw-sheet');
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
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') swCloseSheet(); });
  matchMedia('(min-width: 961px)').addEventListener('change', (e) => { if (e.matches) swCloseSheet(); });
  const menu = document.createElement('div');
  menu.className = 'hub-menu';
  menu.id = 'hub-menu';
  menu.hidden = true;
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', 'Stations');
  const menuItem = ({ h, alias, on }) => `<a role="menuitem" href="${h.page}"${h.id === HUB.id ? ' class="on" aria-current="page"' : ''}>${hubTile(h)}<span><b>${esc(alias || h.name)}</b><small>${esc(alias ? `${h.name} board` : h.tab.serves || '')}</small>${on && on.today ? `<small class="sw-when">${esc(on.when)}${on.title ? ` · ${esc(on.title)}` : ''}</small>` : ''}</span>${h.id === HUB.id ? '<em aria-hidden="true">✓</em>' : ''}</a>`;
  // The stadiums and arenas as on the phone: today's games and events first,
  // with their time. (MetLife stays listed here every day: no search box.)
  const menuGroup = (g) => {
    if (g.kind !== 'venue') return swAll(g);
    const vs = swAll(g).map((v) => ({ ...v, on: swOn(v.h, v.alias) }));
    return vs.sort((a, b) => (a.on && a.on.today ? a.on.s : Infinity) - (b.on && b.on.today ? b.on.s : Infinity));
  };
  const fillMenu = () => { menu.innerHTML = SWITCH_GROUPS.map((g) => `<div class="hub-menu-head">${esc(g.label)}</div>` + menuGroup(g).map(menuItem).join('')).join('') + appAbout('hub-about', 'menuitem'); };
  fillMenu();
  document.body.appendChild(menu);
  const btn = () => document.querySelector('.hub-dd');
  const close = (focus) => { if (menu.hidden) return; menu.hidden = true; btn()?.setAttribute('aria-expanded', 'false'); if (focus) btn()?.focus(); };
  const open = () => {
    const b = btn(); if (!b) return;
    const r = b.getBoundingClientRect();
    fillMenu();
    menu.hidden = false;
    menu.style.top = `${Math.round(r.bottom + window.scrollY + 8)}px`;
    menu.style.left = `${Math.round(Math.max(12, Math.min(r.left + window.scrollX - 12, document.documentElement.clientWidth - menu.offsetWidth - 12)))}px`;
    b.setAttribute('aria-expanded', 'true');
    (menu.querySelector('a.on') || menu.querySelector('a'))?.focus();
  };
  document.addEventListener('click', (e) => {
    if (e.target.closest('.hub-dd')) { e.preventDefault(); e.stopPropagation(); if (menu.hidden) open(); else close(); return; }
    if (!e.target.closest('.hub-menu')) close();
  }, true);
  document.addEventListener('keydown', (e) => {
    if (menu.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(true); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const items = [...menu.querySelectorAll('a')];
      const i = items.indexOf(document.activeElement);
      items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
    }
  });
  window.addEventListener('resize', () => close());
}
function renderMastFlip() {
  const h = document.querySelector('.mast h1');
  if (flipMode) {
    h.innerHTML = `<span class="mast-kicker">${HUB.kicker}</span><span class="mast-flip">${flipText('mast', MAST_NAME)}</span>${HUB_DD}<span class="h1-sub" id="h1-sub"></span>`;
    runFlips(h);
  } else {
    h.innerHTML = `<span class="mast-kicker">${HUB.kicker}</span>${MAST_NAME}${HUB_DD}<span class="h1-sub" id="h1-sub"></span>`;
    flipShown.delete('mast');
  }
  setHeading();
}
function setBoardStyle(flip) {
  flipMode = flip;
  try { localStorage.setItem('boardStyle', flip ? 'flip' : 'standard'); } catch {}
  document.body.classList.toggle('flipboard', flip);
  document.querySelectorAll('.style-seg button').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.style === 'flip') === flip)));
  for (const k of [...flipShown.keys()]) if (k !== 'mast') flipShown.delete(k); // rows flip in fresh
  lastClock = '';
  renderMastFlip(); tick(); render();
}
let lastClock = '';

// ---------- Leave-by times (owner, Dec 12) ----------
// "I'm N min away", a setting on this device (at the foot of the board; the
// same choices as a watched train's reminder, board/push.js, which starts from
// it). Each departure then says when to leave for it ("Leave by 9:42, in 6
// min", "Leave now"), following its expected time when it runs late, as the
// reminder does; subway and bus times sooner than that are dimmed. The minutes
// are the rider's own: the board doesn't guess walking times.
const AWAY_CHOICES = [0, 5, 10, 15, 20, 30];
let awayMin = 0;
try { awayMin = Math.max(0, +localStorage.getItem('awayMin') || 0); } catch {}
const awayDim = (m, html) => (awayMin > 0 && m < awayMin ? `<span class="cant" title="Sooner than you can get here (${awayMin} min away)">${html}</span>` : html);
function leaveByHtml(r) {
  if (!awayMin || view !== 'departures' || r.tone === 'departed' || r.tone === 'stop' || r.tone === 'final') return '';
  const at = (r.leaves ?? r.time) - awayMin * 60;
  const secs = at - Date.now() / 1000;
  if (secs <= -90) return '<small class="leave-by past">Leave-by time passed</small>';
  if (secs <= 0) return '<small class="leave-by now">Leave now</small>';
  const c = clock(at), left = countdown(at);
  // (Within the minute: "Leave now", as the countdown says "now".)
  if (left === 'now' || left === 'gone') return '<small class="leave-by now">Leave now</small>';
  return `<small class="leave-by">Leave by ${c.hm}${c.ap !== clock(Date.now() / 1000).ap ? ` ${c.ap}` : ''}, ${left}</small>`;
}
function setAway(m) {
  awayMin = m;
  try { localStorage.setItem('awayMin', String(m)); } catch {}
  document.querySelectorAll('[data-away]').forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.away === m)));
  if (board) render();
}
(function addAwaySwitch() {
  const foot = document.querySelector('.foot');
  if (!foot || foot.querySelector('[data-away-set]')) return;
  foot.insertAdjacentHTML('beforeend', `<div class="sf-set away-set" data-away-set role="group" aria-label="Leave-by times: how far you are from the platform"><span><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm1 10.4 3.6 2.1-.8 1.4L11 13V6h2z" fill="currentColor"/></svg>Leave-by times: I’m … away</span>${AWAY_CHOICES.map((m) => `<button type="button" data-away="${m}" aria-pressed="${m === awayMin}">${m ? `${m} min` : 'Off'}</button>`).join('')}<small>How long it takes you to reach the platform. Each train then says when to leave, and times you can’t make are dimmed. Kept on this device.</small></div>`);
  foot.querySelector('[data-away-set]').addEventListener('click', (e) => { const b = e.target.closest('[data-away]'); if (b) setAway(+b.dataset.away); });
})();

// Where the Newark Airport Express boards at Port Authority (its own file says W 41 St).
const ewrSideText = (k) => { const x = typeof ewrExpress !== 'undefined' && ewrExpress && ewrExpress.stops && ewrExpress.stops[k]; return x && x.side ? ` · boards on the ${esc(x.side)} side` : ''; };
// A row that can be pinned as "My usual trip" (board/trip.js): its line and
// direction, and for the picker its name and group ("Buses", "Ferries").
const pinAttr = (k, label, group) => ` data-pin="${esc(k)}"${label ? ` data-pin-label="${esc(label)}"` : ''}${group ? ` data-pin-group="${esc(group)}"` : ''}`;
// Secaucus's Level column (owner, Dec 14: the plan's item 8): which level a
// train leaves from, by its line (hub.js njtLevels; feeds.js puts it in
// r.where). Its own column on a computer, above the track on a phone; the
// line under the destination then leaves it out. A plain badge, not flip
// tiles (it's fixed by the line, like the railroad's plate).
const LEVEL_COLUMN = !!HUB.njtLevels;
function levelCell(r) {
  if (!LEVEL_COLUMN) return '';
  const m = /^(upper|lower) level$/i.exec(String(r.where || '').trim());
  if (!m) return '<div class="level none" aria-label="Level not known"><b>–</b></div>';
  const up = /^upper$/i.test(m[1]);
  return `<div class="level ${up ? 'up' : 'down'}" aria-label="${up ? 'Upper' : 'Lower'} level"><b><i aria-hidden="true">${up ? '▲' : '▼'}</i>${up ? 'Upper' : 'Lower'}</b></div>`;
}
// The row's "where" before its line ("Grand Central Madison, …"), unless it's
// the level, which has its own column.
const whereLead = (r) => (r.where && !LEVEL_COLUMN ? `${esc(r.where)}, ` : '');
function trackCell(r, extra = '') {
  if (r.track) {
    const fresh = seenTracks.has(r.id) && seenTracks.get(r.id) !== r.track;
    return `<div class="track${fresh && !flipMode ? ' flip' : ''}${extra}" aria-label="Track ${esc(r.track)}"><b>${flipText(`${r.id}|k`, r.track, extra.includes('ring') ? 'final' : '')}</b></div>`;
  }
  if (r.trackLikely) return `<div class="track likely" aria-label="Track not posted, usually ${esc(r.trackLikely)}"><b>${flipText(`${r.id}|k`, r.trackLikely)}</b><small>usual</small></div>`;
  return `<div class="track none" aria-label="Track not posted"><b>${flipMode ? flipText(`${r.id}|k`, '') : '–'}</b></div>`;
}

const STALE_AFTER_MS = 90 * 1000;
const isStale = () => !lastGood || Date.now() - lastGood > STALE_AFTER_MS;
const fromNjt = (r) => String(r.id).startsWith('njt-'); // NJ Transit text is shown as-is

// A departed LIRR, NJ Transit or Amtrak train stays on the board marked
// "Departed" for this long, then comes off. (Subway and PATH just drop off.)
const DEPARTED_SHOWN_S = 3 * 60;
const AMTRAK_DEPARTED_SHOWN_S = 5 * 60; // owner's choice: Amtrak gets longer
const shownFor = (r) => (r.carrier === 'amtrak' ? AMTRAK_DEPARTED_SHOWN_S : DEPARTED_SHOWN_S);
const REPORT_LAG_S = 4 * 60; // the most a feed's "departed" report lags in practice
const AWAITING_MAX_S = 45 * 60; // an Amtrak train with no news this long past its time comes off
// Amtrak trains leave the board only when Amtrak reports them gone. If its
// estimate passes with no word, the train stays (it is running late) until
// the estimate is this old, which means the data has stopped updating.
const AMTRAK_SILENT_S = 30 * 60;
const flaggedAt = new Map(); // train id -> when we first saw its feed call it departed
const vanished = new Map();  // train id -> row for a train that left the feed as it was due out
const CANCELLED_SHOWN_S = 5 * 60;
const LISTED_PAST_S = 30 * 60; // a non-Amtrak train still listed this long past its time is dropped // a cancelled train stays until this long past its time
const cancelledGone = { departures: new Map(), arrivals: new Map() }; // cancelled trains a feed dropped early
function keepCancelled(prev, next, kind) {
  const nowS = Date.now() / 1000;
  const still = new Set(next[kind].map((r) => r.id));
  const kept = cancelledGone[kind];
  for (const id of still) kept.delete(id);
  for (const r of prev ? prev[kind] : []) {
    if (r.tone === 'stop' && !still.has(r.id) && r.time > nowS - CANCELLED_SHOWN_S) kept.set(r.id, r);
  }
  for (const [id, r] of kept) if (r.time <= nowS - CANCELLED_SHOWN_S) kept.delete(id);
}

// When a train left, or null if it hasn't. Only data says a train has left:
// the feed's own report (Amtrak), or the train dropping out of its feed as
// it's due (LIRR, NJ Transit; see noteVanished). The clock never does: a
// late train whose delay hasn't reached the feed is still at the platform.
function departedAt(r) {
  if (r.tone === 'stop') return null; // a cancelled train never left
  const nowS = Date.now() / 1000;
  if (r.departedAt) return r.departedAt;
  if (r.departed) {
    if (!flaggedAt.has(r.id)) flaggedAt.set(r.id, nowS);
    // Learned long after it was due out (the app was asleep, the feed was
    // slow): it left about when it was due, not when the board found out, so
    // "left N min ago" is right and old departures don't come back (Nov 24).
    const due = r.leaves ?? r.time;
    return flaggedAt.get(r.id) - due > 300 ? due : flaggedAt.get(r.id);
  }
  return null;
}

// A departed train stays on the board for DEPARTED_SHOWN_S from when the
// board learned it had left, not from when it actually left: Amtrak's data
// runs a few minutes behind, so counting from the real departure made late
// reports vanish without ever showing "Departed". ("left N min ago" still
// uses the real time.)
const learnedAt = new Map(); // train id -> when the board first knew it had left
function shownSince(r, at) {
  if (!learnedAt.has(r.id)) learnedAt.set(r.id, Date.now() / 1000);
  return Math.max(at, learnedAt.get(r.id));
}

// Feeds sometimes drop a train the moment it leaves. Remember any that
// disappear close to their time, so they still show as departed.
function noteVanished(prev, next) {
  const nowS = Date.now() / 1000;
  keepCancelled(prev, next, 'departures');
  keepCancelled(prev, next, 'arrivals');
  const still = new Set(next.departures.map((r) => r.id));
  for (const id of still) vanished.delete(id);
  for (const r of prev ? prev.departures : []) {
    if (still.has(r.id) || vanished.has(r.id) || r.tone === 'stop') continue;
    // Dropped because it now starts somewhere else (or is cancelled), per
    // the railroad's notice: crossed off, never "Departed".
    const change = tripChangeFor(r, 'departures', next);
    if (change) { cancelledGone.departures.set(r.id, { ...r, tone: 'stop', status: change.status, changeNote: change.text }); continue; }
    if ((r.leaves ?? r.time) > nowS + 180) continue; // far from due: a feed glitch, not a departure
    if (r.departsByFeed) {
      // Amtrak drops a train that starts at Penn from its data while it's
      // delayed, and brings it back only once it has left. Until then, keep
      // it listed and say there's no news, rather than calling it departed.
      vanished.set(r.id, { ...r, awaiting: true, status: 'No update from Amtrak', tone: 'late' });
      continue;
    }
    const at = departedAt(r) ?? nowS;
    vanished.set(r.id, { ...r, departed: true, departedAt: Math.min(at, nowS) });
  }
  for (const [id, r] of vanished) {
    if (r.awaiting ? nowS - (r.leaves ?? r.time) > AWAITING_MAX_S : nowS - shownSince(r, r.departedAt) > shownFor(r)) vanished.delete(id);
  }
  saveRecentDeparted(next);
}
// Trains that just left stay on the board through a reload (owner, Nov 24:
// tapping "Penn Station" or reopening the page cleared them). Kept in this
// browser only, for the rest of their usual time on the board.
const RECENT_KEY = 'recentDeparted';
function saveRecentDeparted(next) {
  const nowS = Date.now() / 1000;
  const keep = [];
  for (const r of [...vanished.values(), ...(next ? next.departures : [])]) {
    if (r.awaiting || r.tone === 'stop') continue;
    const at = r === vanished.get(r.id) ? r.departedAt : departedAt(r);
    if (at == null || nowS - shownSince(r, at) > shownFor(r)) continue;
    keep.push({ ...r, departed: true, departedAt: at, learned: learnedAt.get(r.id) || nowS });
  }
  try { localStorage.setItem(RECENT_KEY, JSON.stringify({ at: nowS, rows: keep })); } catch {}
}
(function restoreRecentDeparted() {
  try {
    const d = JSON.parse(localStorage.getItem(RECENT_KEY) || 'null');
    if (!d || !Array.isArray(d.rows)) return;
    const nowS = Date.now() / 1000;
    for (const r of d.rows) {
      learnedAt.set(r.id, r.learned || r.departedAt);
      if (nowS - Math.max(r.departedAt, r.learned || 0) > shownFor(r)) continue;
      const { learned, ...row } = r;
      vanished.set(row.id, row);
    }
  } catch {}
})();

function visibleRows(rows, kind) {
  const nowS = Date.now() / 1000;
  // Arrivals go 5 min after arriving, except a through train, which stays
  // until it has left Penn (its feed row disappears then).
  if (kind === 'arrivals') {
    return [...rows, ...cancelledGone.arrivals.values()].sort((a, b) => a.time - b.time)
      .filter((r) => (r.continuesTo ? r.departsAt > nowS - 30 * 60 : r.time > nowS - 5 * 60 || r.awaiting));
  }
  // Ordered by real departure: when a train left, or when it's now expected
  // to leave (delay included), so a delayed train moves down the board.
  const when = (r) => departedAt(r) ?? r.leaves ?? r.time;
  const all = [...rows, ...vanished.values(), ...cancelledGone.departures.values()].sort((a, b) => when(a) - when(b));
  return all.filter((r) => {
    if (r.tone === 'stop') return r.time > nowS - CANCELLED_SHOWN_S; // keep a cancellation up a while
    const at = departedAt(r);
    // ...but never more than REPORT_LAG_S beyond its window after it really
    // left (otherwise opening the page would revive long-gone trains).
    if (at !== null) return nowS - shownSince(r, at) < shownFor(r) && nowS - at < shownFor(r) + REPORT_LAG_S;
    if (r.awaiting) return nowS - (r.leaves ?? r.time) < AWAITING_MAX_S;
    if (r.departsByFeed) return r.time > nowS - AMTRAK_SILENT_S;
    // A train still listed long after its time (a feed that stopped
    // updating) leaves the board without being called departed.
    return (r.leaves ?? r.time) > nowS - LISTED_PAST_S;
  });
}

// A train that has left says "Departed", whatever its last status was. Stale
// data never keeps the green boarding highlight.
// The last call to board, worded "All aboard" on every railroad to match NJ
// Transit, whose own status says that (owner's choice): a boarding train in its
// last minute. NJ Transit rows keep NJ Transit's own wording (its terms ask
// for as-is text); the row still turns red.
// A delayed train's final call starts 2 minutes before its estimated
// departure, so no one misses it; an on-time train's, 1 minute before.
const isDelayed = (r) => (r.lateMin || 0) >= 2;
function finalCall(r, kind) {
  if (kind !== 'departures' || r.tone !== 'go' || isStale()) return false;
  const left = (r.leaves ?? r.time) - Date.now() / 1000;
  // Past its time but still listed and boarding (it hasn't left): final call
  // until its feed shows it has gone. (Amtrak has its own rule.)
  return (r.departsByFeed ? left > 0 : true) && left <= (isDelayed(r) || isLastTrain(r) ? 120 : 60);
}
// The last train of the night on its line (owner, Nov 24: its final call starts
// 2 minutes out too). NJ Transit: the board's own last-train list. LIRR: no
// later train from Penn on the same branch for 90 minutes, by the timetable.
function isLastTrain(r) {
  if (r.carrier === 'njt') return typeof njtLast !== 'undefined' && njtLast.has(String(r.train));
  if (r.carrier !== 'lirr' || typeof lirrTT === 'undefined' || !lirrTT) return false;
  if (lastLirrCache.has(r.id)) return lastLirrCache.get(r.id);
  const leave = r.leaves ?? r.time;
  const mine = lirrTripsNear().find((t) => String(t.train) === String(r.train));
  let last = false;
  if (mine) {
    last = !lirrTripsNear().some((t) => t.route === mine.route && t !== mine && t.calls.some(([sid, at]) => sid === ttFrom(lirrTT) && at > leave + 60 && at < leave + 90 * 60) && t.calls[t.calls.length - 1][0] !== lirrTT.penn);
  }
  lastLirrCache.set(r.id, last);
  return last;
}
const lastLirrCache = new Map();

// A notice in effect now saying a railroad's service into and out of Penn
// is suspended (signal trouble, an incident): its trains are held, whatever
// the feed's own "on time" says.
const PENN_SUSPENDED = /(?:(?:into|in) and out of|to and from|at|from|into|to)\s+(?:new york\s+)?penn(?:sylvania)?\b/i;
function pennSuspension(carrier) {
  return ((board && board.notices && board.notices.rail) || []).find((n) => n.carrier === carrier && happeningNow(n)
    && /suspend|no (?:train )?service/i.test(`${n.type} ${n.text}`) && /suspend|no (?:train )?service/i.test(n.text) && PENN_SUSPENDED.test(n.text));
}
// The board's own words ("On time", "5 min late"), not a railroad's status text.
const ownStatus = (r) => !fromNjt(r) || /^(on time|\d+ min late)$/i.test(String(r.status || '').trim());
function shownStatus(r, kind) {
  // Buses (the bus terminal) keep their own status: no train rules.
  if (r.bus) return { status: r.status, tone: r.tone };
  if (kind === 'departures' && departedAt(r) !== null) return { status: 'Departed', tone: 'departed' };
  // An NJ Transit train past its expected time that hasn't reached New York.
  if (kind === 'arrivals' && r.awaiting && r.tone !== 'stop' && r.time < Date.now() / 1000 - 120) return { status: 'Delayed', tone: 'late', waiting: true };
  if (r.tone !== 'stop' && (ownStatus(r) || r.tone !== 'go') && pennSuspension(r.carrier) && !(kind === 'arrivals' && r.time <= Date.now() / 1000 && !r.continuesTo)) {
    return { status: fromNjt(r) && !ownStatus(r) ? r.status : 'Held', tone: 'held', held: true };
  }
  // A delayed train whose track is posted is boarding (NJ Transit's own text stays).
  if (kind === 'departures' && r.tone === 'late' && r.track && !fromNjt(r)) r = { ...r, status: 'Boarding', tone: 'go' };
  if (finalCall(r, kind)) return { status: fromNjt(r) ? r.status : 'All aboard', tone: 'final' };
  // An Amtrak train past its time that Amtrak hasn't reported boarding or gone.
  if (kind === 'departures' && r.departsByFeed && r.tone !== 'go' && r.tone !== 'stop' && (r.leaves ?? r.time) <= Date.now() / 1000) return { status: 'No update from Amtrak', tone: 'late' };
  // Past its time (by more than 2 min) and still listed, with no word from
  // its feed: it hasn't left, so it isn't "on time". (A boarding train keeps
  // "All aboard"; a railroad's own status text is left alone.)
  if (kind === 'departures' && ownStatus(r) && (r.tone === 'ok' || r.tone === 'late') && (r.leaves ?? r.time) < Date.now() / 1000 - 120) return { status: 'Delayed', tone: 'late', waiting: true };
  if (r.tone !== 'go') return { status: r.status, tone: r.tone };
  if (kind === 'arrivals' && r.time <= Date.now() / 1000 && !r.continuesTo) return { status: r.status, tone: 'quiet' };
  if (isStale()) return { status: r.status, tone: 'quiet' };
  return { status: r.status, tone: r.tone };
}

function finalLeft(r) {
  const s = (r.leaves ?? r.time) - Date.now() / 1000;
  return s > 60 ? 'in 2 min' : s > 0 ? 'under 1 min' : 'due';
}

function agoText(epoch) {
  const m = Math.floor((Date.now() / 1000 - epoch) / 60);
  return m < 1 ? 'left just now' : `left ${m} min ago`;
}

// ---------- arriving trains: cross off the stations already passed ----------
// Amtrak's feed marks each station a train has left. For LIRR the board asks
// LIRR about one train at a time, only while its list of stops is open.
const lirrProgress = new Map(); // train id -> { at, passed: Set of codes, loading }
function loadLirrProgress(id) {
  const p = lirrProgress.get(id);
  if (p && (p.loading || Date.now() - p.at < 20000)) return;
  lirrProgress.set(id, { ...(p || { passed: new Set(), at: 0 }), loading: true });
  fetch(`https://backend-unified.mylirr.org/locations/${encodeURIComponent(id)}`, { headers: { 'accept-version': '3.0' }, cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => {
      const stops = (d.details && d.details.stops) || [];
      lirrProgress.set(id, { at: Date.now(), loading: false, known: true,
        passed: new Set(stops.filter((s) => s.stop_status === 'DEPARTED').map((s) => s.code)) });
    })
    .catch(() => lirrProgress.set(id, { ...(lirrProgress.get(id) || {}), at: Date.now(), loading: false }))
    .then(() => renderRail());
}
// Keep open LIRR arrival lists current (called on every redraw).
function refreshOpenProgress() {
  if (view !== 'arrivals' || !board) return;
  for (const r of board.arrivals) if (r.carrier === 'lirr' && r.viaCodes && openRows.has(r.id)) loadLirrProgress(r.id);
}

// Each stop on the way: 'passed', 'here' (at the station now) or ''. Null if unknown.
function viaStates(r) {
  if (view !== 'arrivals') return null;
  if (r.viaState) return r.viaState;
  if (r.carrier === 'lirr' && r.viaCodes) {
    const p = lirrProgress.get(r.id);
    return p && p.known ? r.viaCodes.map((c) => (p.passed.has(c) ? 'passed' : '')) : null;
  }
  return null;
}

// LIRR fares depend on whether the train is peak or off-peak.
const fareTag = (r) => (r.fare === 'peak' ? ' <span class="fare peak">Peak</span>' : r.fare === 'offpeak' ? ' <span class="fare">Off-peak</span>' : '');

function viaHtml(r) {
  const states = viaStates(r);
  const open = openRows.has(r.id);
  const next = states ? r.via.find((_, i) => states[i] !== 'passed') : null;
  const allPassed = states && !next;
  let where = '';
  if (states && states.some((s) => s)) where = allPassed ? ', next stop Penn Station' : `, next stop ${esc(next)}`;
  const names = r.via.map((name, i) => {
    const s = states && states[i];
    if (s === 'passed') return `<s><span class="sr">passed: </span>${esc(name)}</s>`;
    if (s === 'here') return `<b class="here">${esc(name)}<span class="sr">, at the station now</span></b>`;
    return esc(name);
  }).join(', ');
  const prog = lirrProgress.get(r.id);
  const failed = prog && !prog.loading && !prog.known && prog.at;
  const checking = open && !states && view === 'arrivals' && r.carrier === 'lirr'
    ? `<small class="checking">${failed ? 'LIRR didn’t say where this train is. Trying again shortly.' : 'Checking where the train is…'}</small>` : '';
  // The list always ends with where the train finishes. An arriving train
  // finishes at Penn, unless it carries on (an Amtrak through train).
  // The last stop is a station: no "-SEC" (via Secaucus) or ✈ (via Newark
  // Airport), which describe the way there, not the stop (owner, Nov 24).
  let tail = '', last = String(r.place).replace(/\s*✈\s*/g, ' ').replace(/\s*-\s*SEC\b/gi, '').trim();
  if (view === 'arrivals') {
    last = r.continuesTo || 'Penn Station';
    if (r.continuesTo) tail = ', Penn Station';
  }
  return `<details class="via" data-id="${esc(r.id)}"${open ? ' open' : ''}><summary>${whereLead(r)}${esc(r.line)}, train ${esc(r.train)}, <u>${r.via.length} stop${r.via.length === 1 ? '' : 's'}</u>${where}${fareTag(r)}</summary><p>${names}${tail}</p><p class="last-stop">Last stop: <b>${esc(last)}</b></p>${checking}</details>`;
}

// ---------- How full it is (owner, Nov 28-30) ----------
// Only when a vehicle is getting full; nothing for empty or "seats available".
// Each source says it differently; all end up as one of these levels:
//   few: few seats left · stand: standing room only · full: full · crush: may not pick up more
// The reading must be about the trip you'd board (owner, Nov 30: "full at weird
// times"): a bus or train starting here reports its load on the trip it's still
// finishing, often riders coming INTO the city, so for those only the last 10
// minutes before it leaves count (it's at its gate or platform by then).
// Testing (owner, Dec 1: "implement it on the regular board to test"): every
// reading shows, seats included (green), so the data can be judged on the
// board itself. Set CROWD_ALL to false to go back to warnings only.
const CROWD_ALL = true;
const CROWD_SAY = { empty: 'Plenty of seats', many: 'Many seats', seats: 'Seats available', few: 'Few seats left', stand: 'Standing room only', full: 'Full: standing room may be gone', crush: 'Full: may not pick up more riders' };
const CROWD_RANK = { empty: -3, many: -2, seats: -1, few: 1, stand: 2, full: 3, crush: 4 };
function crowdLevel(x) {
  const l = String(x || '').toUpperCase().replace(/[\s-]/g, '_');
  if (/CRUSH|NOT_ACCEPT/.test(l)) return 'crush';
  if (/^FULL|_FULL$/.test(l)) return 'full';
  if (/STAND/.test(l)) return 'stand';
  if (/FEW_?SEATS|NEAR/.test(l)) return 'few';
  if (!CROWD_ALL) return '';
  if (/MANY_?SEATS/.test(l)) return 'many';
  if (/HALF_EMPTY|SEATS_?AVAILABLE/.test(l)) return 'seats';
  if (/^EMPTY$/.test(l)) return 'empty';
  return '';
}
const CROWD_WINDOW_S = 10 * 60;
const nearDeparture = (r) => { const t = r.leaves ?? r.time; return t - Date.now() / 1000 <= CROWD_WINDOW_S; };
// LIRR and Metro-North: TrainTime's train list (the same source as the board),
// with each car's load. Polled once a minute on boards with those railroads.
const trainLoads = new Map(); // "lirr|1950" -> { occ, cars: [level...], hub: stop status }
let trainLoadsAt = 0;
function loadTrainLoads() {
  const rrs = (HUB.rails || []).filter((c) => c === 'lirr' || c === 'mnr');
  if (!rrs.length || Date.now() - trainLoadsAt < 55000) return;
  trainLoadsAt = Date.now();
  const hubCodes = new Set([HUB.lirrCode, HUB.mnrCode].filter(Boolean));
  Promise.all(rrs.map((c) => fetch(`https://backend-unified.mylirr.org/locations?geometry=NONE&railroad=${c === 'lirr' ? 'LIRR' : 'MNR'}`, { headers: { 'accept-version': '3.0' }, cache: 'no-store' })
    .then((x) => (x.ok ? x.json() : [])).catch(() => []).then((list) => {
      for (const t of Array.isArray(list) ? list : []) {
        const cars = ((t.consist && t.consist.cars) || []).filter((x) => x.revenue !== false && !x.locomotive);
        const at = ((t.details && t.details.stops) || []).find((x) => hubCodes.has(x.code));
        trainLoads.set(`${c}|${trainNo(t.train_num)}`, { occ: t.consist && t.consist.occupancy, cars: cars.map((x) => x.loading), pax: cars.map((x) => x.passengers), hubStatus: at && at.stop_status, at: Date.now() });
      }
    }))).then(() => { if (typeof renderRail === 'function') renderRail(); });
}
// Where the seats are on a train with car-by-car loads: "front", "rear" or ''.
function seatsWhere(cars) {
  const lv = cars.map((x) => CROWD_RANK[crowdLevel(x)] || 0);
  if (lv.length < 4 || !lv.some((x) => x >= 2)) return '';
  const h = Math.floor(lv.length / 2), sum = (a) => a.reduce((x, y) => x + y, 0);
  const f = sum(lv.slice(0, h)), b = sum(lv.slice(-h));
  return f + 2 <= b ? 'front' : b + 2 <= f ? 'rear' : '';
}
// NJ Transit trains: its CAPACITY list (empty in every check so far). Read
// loosely: any percentage in it, the highest one.
function njtTrainPct(cap) {
  let best = null;
  const walk = (o) => { if (!o || typeof o !== 'object') return; for (const [k, v] of Object.entries(o)) { if (/PERCENT/i.test(k) && Number.isFinite(+v) && v !== '') best = Math.max(best ?? 0, +v); else if (typeof v === 'object') walk(v); } };
  walk(cap);
  return best;
}
// One row's crowding: { level, note } or null.
function rowCrowd(r) {
  if (r.carrier === 'njtbus') {
    // Tracked and leaving within 10 min: the bus at its gate.
    if (!nearDeparture(r) || r.status === 'Scheduled') return null;
    const level = crowdLevel(r.load);
    return level ? { level, src: 'NJ Transit' } : null;
  }
  if (r.carrier === 'lirr' || r.carrier === 'mnr') {
    const t = trainLoads.get(`${r.carrier}|${trainNo(r.train)}`);
    if (!t || Date.now() - t.at > 3 * 60000) return null;
    // Starting here: only at the platform, about to leave (the 10-minute rule).
    // TrainTime has no load for a train still waiting at the station it starts
    // from (checked Dec 7 rush hour: "NO_DATA" at Penn and Grand Central), so
    // this rarely shows there. A station trains run through (Flushing): the
    // load on its way in is the trip you'd board, so no track is needed, only
    // that it hasn't left here yet.
    if (HUB.lirrThrough) { if (!nearDeparture(r) || t.hubStatus === 'DEPARTED') return null; }
    else if (!nearDeparture(r) || !r.track) return null;
    const lv = [t.occ, ...t.cars].map(crowdLevel).filter(Boolean).sort((a, b) => CROWD_RANK[b] - CROWD_RANK[a]);
    const overall = crowdLevel(t.occ) || (t.cars.filter((x) => crowdLevel(x)).length > t.cars.length / 2 ? lv[0] : '');
    if (!overall) return null;
    const w = seatsWhere(t.cars);
    return { level: overall, note: w ? `More seats toward the ${w}` : '', src: 'TrainTime' };
  }
  if (r.carrier === 'njt' && r.capacity) {
    if (!nearDeparture(r) || !r.track) return null;
    const pct = njtTrainPct(r.capacity);
    if (pct == null || pct < 75) return null;
    return { level: pct >= 100 ? 'full' : pct >= 90 ? 'stand' : 'few', note: `about ${Math.round(pct)}% full`, src: 'NJ Transit' };
  }
  return null;
}
function crowdPill(c, src) {
  return `<span class="late-pill ${CROWD_RANK[c.level] > 0 ? 'warn-pill' : 'seat-pill'} crowd-pill" title="How full it is, from ${esc(src || c.src)}">${CROWD_SAY[c.level]}${c.note ? ` · ${esc(c.note)}` : ''}</span>`;
}
function crowdHtml(r) {
  const c = rowCrowd(r);
  return c ? `<div class="pills">${crowdPill(c)}</div>` : '';
}
// MTA buses (Bus Time): how full the next bus is as it comes to this stop
// (it's mid-route, so this is the load you'd get on with). SIRI's level,
// or the passenger count when Bus Time has one.
function mtaBusCrowd(b) {
  if (!b) return null;
  const f = b.cap && b.cap.EstimatedPassengerLoadFactor;
  const level = crowdLevel(f) || crowdLevel(b.occ) || (/standing/i.test(b.occ || '') ? 'stand' : '');
  if (!level) return null;
  const n = b.cap && b.cap.EstimatedPassengerCount, cap = b.cap && b.cap.EstimatedPassengerCapacity;
  return { level, note: n != null && cap ? `${n} of ${cap} riders` : '', src: 'MTA Bus Time' };
}

// How late a train or bus usually leaves (owner, Dec 1): the relay notes every
// departure's real lateness every 10 minutes (/delay-history, last 4 weeks, by
// train number, weekday/Saturday/Sunday and scheduled time). Shown once there
// are 5 or more days of it and it's usually 3 minutes or more late.
let delayHist = null, delayHistAt = 0;
function loadDelayHistory() {
  if (!window.PENN_RELAY || !/^(nyp|gct|pabt)$/.test(HUB.id) || Date.now() - delayHistAt < 3600e3) return;
  delayHistAt = Date.now();
  fetch(`${window.PENN_RELAY}/delay-history?hub=${HUB.id}`).then((x) => (x.ok ? x.json() : null)).then((d) => { if (d && d.trains) { delayHist = d.trains; if (typeof renderRail === 'function') renderRail(); } }).catch(() => {});
}
setTimeout(loadDelayHistory, 4000);
setInterval(loadDelayHistory, 600e3);
const HIST_MIN_DAYS = 5, HIST_MIN_LATE = 3;
function usuallyLate(r) {
  if (!delayHist || !r.sched || !r.train && !r.plate) return '';
  const d = nyDayAt(r.sched);
  const type = d.day === 'saturday' ? 'sa' : d.day === 'sunday' ? 'su' : 'wk';
  const hm = `${String(Math.floor(d.mins / 60)).padStart(2, '0')}${String(d.mins % 60).padStart(2, '0')}`;
  const id = r.carrier === 'njtbus' ? `njtbus|${r.plate}` : `${r.carrier}|${String(r.train).replace(/^0+(?=\d)/, '')}`;
  const h = delayHist[`${id}|${type}|${hm}`];
  if (!h || h.n < HIST_MIN_DAYS || h.med < HIST_MIN_LATE) return '';
  return `usually ${h.med} min late`;
}
// Where to board a posted track (owner, Dec 1): hub.js boardFrom, from Jason
// Gibbs's unofficial station guides (credited in the page footer). Departures
// only, railroads only, once the track is posted (not a "usual" guess).
function boardFromHtml(r) {
  if (!HUB.boardFrom || view !== 'departures' || !r.track || r.bus || r.tone === 'departed' || r.tone === 'stop') return '';
  const n = parseInt(r.track, 10);
  const hit = Number.isFinite(n) && HUB.boardFrom.find(([a, b]) => n >= a && n <= b);
  if (!hit) return '';
  // A hall that's closed at this hour (Moynihan, 1-5 AM): its own wording without it.
  const c = HUB.boardFromClosed, m = nyNow().mins;
  const text = c && m >= c.from && m < c.to && c.alt[hit[0]] ? c.alt[hit[0]] : hit[2];
  return `<div class="board-from">${esc(text)}</div>`;
}
// The way out from an arriving train's track (owner, Dec 13: "track to exit
// was supposed to be enabled a long time ago"): hub.js exitTo, the street
// exits printed on the same maps as boardFrom (credited in the footer).
// Arrivals only, once the track is posted; not for a cancelled train.
function exitToHtml(r) {
  if (!HUB.exitTo || view !== 'arrivals' || !r.track || r.bus || r.tone === 'stop') return '';
  const n = parseInt(r.track, 10);
  const hit = Number.isFinite(n) && HUB.exitTo.find(([a, b]) => n >= a && n <= b);
  if (!hit) return '';
  const c = HUB.boardFromClosed, m = nyNow().mins, alt = HUB.exitToClosed && HUB.exitToClosed[hit[0]];
  return `<div class="board-from exit-to">${esc(c && alt && m >= c.from && m < c.to ? alt : hit[2])}</div>`;
}
if (HUB.boardFromCredit) { const f = document.querySelector('.foot'); if (f) { const p = document.createElement('p'); p.textContent = HUB.boardFromCredit; f.append(p); } }
// How often a LIRR or Metro-North train has arrived late lately (owner, Dec
// 1): docs/rail-late.json, rebuilt daily from the MTA's Delay Verification
// open data (late = 6+ min at its destination; about a week behind). Shown
// when it's late or cancelled on at least 20% of its days (and twice).
let railLate = null;
if (/^(nyp|gct)$/.test(HUB.id)) fetch(`rail-late.json?v=${BOARD_V}`).then((x) => (x.ok ? x.json() : null)).then((d) => { if (d && d.trains) { railLate = d; if (typeof renderRail === 'function') renderRail(); } }).catch(() => {});
const DAY_WORD = { wk: 'weekdays', sa: 'Saturdays', su: 'Sundays' };
function lateRecord(r) {
  if (!railLate || !r.sched || (r.carrier !== 'lirr' && r.carrier !== 'mnr')) return '';
  const d = nyDayAt(r.sched);
  const type = d.day === 'saturday' ? 'sa' : d.day === 'sunday' ? 'su' : 'wk';
  const x = railLate.trains[`${HUB.id}|${r.carrier}|${String(r.train).replace(/^0+(?=\d)/, '')}|${type}`];
  const days = ((railLate.days || {})[r.carrier] || {})[type];
  if (!x || !days) return '';
  const [late, cancelled, mins] = x;
  if (late + cancelled < Math.max(2, Math.ceil(days * 0.2))) return '';
  const parts = [];
  if (late) parts.push(`arrived late ${late} of the last ${days} ${DAY_WORD[type]}${mins ? ` (usually ${mins} min)` : ''}`);
  if (cancelled) parts.push(`${late ? 'cancelled' : 'cancelled or cut short'} ${cancelled} of the last ${days} ${DAY_WORD[type]}`);
  return parts.join(', ');
}
// Port Authority gates that aren't wheelchair accessible (hub.js, the Port
// Authority's own accessibility page): said on the row, with the number to call.
function gateAccessHtml(r) {
  const g = parseInt(r.track, 10);
  if (!HUB.noWheelchairGates || !Number.isFinite(g) || r.tone === 'departed' || !HUB.noWheelchairGates.some(([a, b]) => g >= a && g <= b)) return '';
  return `<div class="board-from no-wc">Gate ${esc(String(g))} isn’t wheelchair accessible · for wheelchair pickup call <a href="tel:${esc(HUB.wheelchairPhone.replace(/\D/g, ''))}">${esc(HUB.wheelchairPhone)}</a></div>`;
}
function rowHtml(r) {
  const shown = shownStatus(r, view);
  r = { ...r, status: shown.status, tone: shown.tone };
  const heldBy = shown.held ? pennSuspension(r.carrier) : null;
  const gone = r.tone === 'departed';
  // A delayed train (owner, Dec 7, layout E): the left column keeps its
  // scheduled time, struck through, and says under it "Delayed", "Now 9:08"
  // and the countdown. From 2 min late (isDelayed), on every rail board; on
  // time or 1 min late shows nothing. A train past its time and not gone, or
  // one its railroad calls delayed, says "Delayed" without a new time.
  const lateBy = !gone && r.tone !== 'stop' && !shown.held && !!r.sched && isDelayed(r);
  const t = clock(lateBy ? r.sched : r.time);
  const nowT = lateBy ? clock(r.leaves ?? r.time) : null;
  // "Delayed" shows only in the time column (owner, Dec 7). The status column
  // then says what the rider waits for: an LIRR, Metro-North or NJ Transit
  // train with no track yet reads "Waiting for track"; Amtrak (its estimates
  // are often off, and its tracks come late), buses and arrivals say nothing
  // more. A railroad's own text (NJ Transit "STAND BY") stays as sent.
  if (lateBy && (r.status === `${r.lateMin} min late` || (r.carrier === 'amtrak' && /^on time$/i.test(r.status)))) {
    r = { ...r, status: view === 'departures' && !r.bus && !r.track && /^(lirr|mnr|njt)$/.test(r.carrier) ? 'Waiting for track' : '' };
  }
  // A late train counts down to when it is now expected to leave.
  const left = gone ? agoText(departedAt(r) ?? r.time) : countdown(r.tone === 'stop' ? r.time : (r.leaves ?? r.time));
  // Past its time but not reported gone (late Amtrak, a delayed or held
  // train): still expected, so not dimmed, and the time says "due".
  const due = !gone && left === 'gone' && (r.departsByFeed || shown.waiting || shown.held);
  // Under the status: how late (when the status itself doesn't say) and the
  // scheduled time, so a delayed train that is boarding still reads as delayed.
  const notes = [];
  if (heldBy) notes.push(`service suspended at ${HUB.short}`);
  if (r.changeStatus && r.changeStatus !== r.status) notes.push(esc(r.changeStatus));
  // (How late and the scheduled time are in the time column now. An early
  // arrival still says when it was due.)
  if (r.sched && r.sched - r.time >= 120) notes.push(`scheduled ${clock(r.sched).hm}`);
  if (view === 'arrivals' && r.continuesTo) notes.push(`continues to ${esc(r.continuesTo)}, leaves ${clock(r.departsAt).hm}`);
  if (view === 'departures' && !gone && r.tone !== 'stop') for (const x of [usuallyLate(r), lateRecord(r)]) if (x) notes.push(x);
  const sched = notes.length ? `<small>${notes.join(', ')}</small>` : '';
  const via = r.meta ? `<div class="meta">${esc(r.meta)}${r.gateUsual ? ' · usual gate' : ''}${r.boardAt && typeof ewrWhereBtn === 'function' ? `${ewrSideText(r.boardAt)}${ewrWhereBtn(r.boardAt)}` : ''}</div>` : r.via && r.via.length ? viaHtml(r) : `<div class="meta">${whereLead(r)}${esc(r.line)}, train ${esc(r.train)}${fareTag(r)}</div>`;
  // Departures never fade by the clock: only a train its railroad reports
  // gone ("Departed") is dimmed. (Arrivals past their time still fade.)
  // A cancelled train keeps full colour until its last 30 s on the board.
  const nowS2 = Date.now() / 1000;
  const fading = r.tone === 'stop' ? nowS2 > r.time + CANCELLED_SHOWN_S - 30
    : view === 'arrivals' && left === 'gone' && !gone && !due && !heldBy;
  const delayedWord = lateBy || shown.waiting || (!gone && r.tone !== 'stop' && !heldBy && (due || (r.tone === 'late' && /delay|\blate\b/i.test(r.status))));
  // The time is struck through whenever "Delayed" shows, and for any other
  // change to the train (held, cancelled: cancelled is struck in red).
  const struck = delayedWord || !!heldBy || shown.held || r.tone === 'stop';
  const under = `${delayedWord ? '<span class="dl-word">Delayed</span>' : ''}${nowT ? `<span class="dl-now">Now ${flipText(`${r.id}|n`, nowT.hm)}${nowT.ap !== t.ap ? `<small>${nowT.ap}</small>` : ''}</span>` : ''}`;
  return `<li class="row ${r.tone}${fading ? ' gone' : ''}" data-k="rail|${esc(String(r.id))}">
    <div class="time"><b>${struck ? `<del>${flipText(`${r.id}|t`, t.hm)}</del>` : flipText(`${r.id}|t`, t.hm)}<small>${t.ap}</small></b>${under}<span>${due ? 'due' : r.tone === 'final' ? finalLeft(r) : left === 'gone' ? '' : left}</span></div>
    <div class="carrier"><span class="plate ${r.plateClass || r.carrier}">${esc(r.plate || CARRIERS[r.carrier])}</span></div>
    <div class="dest"><div class="place">${flipText(`${r.id}|p`, r.place)}</div>${via}${boardFromHtml(r)}${exitToHtml(r)}${gateAccessHtml(r)}${njtLastHtml(r)}${railHolidayHtml(r)}${railSpecialHtml(r)}${railAttrsHtml(r)}${crowdHtml(r)}${rowAlertHtml(r)}</div>
    <div class="status ${r.tone}">${flipText(`${r.id}|s`, r.status)}${sched}${leaveByHtml(r)}${typeof watchBtnHtml === 'function' ? watchBtnHtml(r) : ''}</div>
    ${levelCell(r)}${trackCell(r, r.tone === 'final' ? ' ring' : '')}
  </li>`;
}

// Flip board: replace only the rows whose content changed (each row's
// markup, with its tiles' target text, is compared), and keep the rest as
// they are, so the page isn't rebuilt every few seconds.
function patchRows(rows) {
  const ul = $('rows');
  const old = new Map([...ul.children].filter((li) => li.dataset.rid).map((li) => [li.dataset.rid, li]));
  const want = rows.map((r) => {
    const sig = rowHtml(r);
    const li = old.get(r.id);
    if (li && li.dataset.sig === sig) { old.delete(r.id); return li; }
    const t = document.createElement('template');
    t.innerHTML = sig.trim();
    const n = t.content.firstElementChild;
    n.dataset.rid = r.id; n.dataset.sig = sig;
    // An open list of stops stays open.
    if (li) { const d = li.querySelector('details[open]'); const nd = n.querySelector('details'); if (d && nd) nd.open = true; old.delete(r.id); li.remove(); }
    return n;
  });
  for (const li of old.values()) li.remove();
  [...ul.children].forEach((c) => { if (!c.dataset.rid) c.remove(); });
  want.forEach((n, i) => { if (ul.children[i] !== n) ul.insertBefore(n, ul.children[i] || null); });
}

function emptyMessage() {
  const s = board.sources;
  // The Meadowlands (Dec 8): trains only for events, so most days there are none.
  if (HUB.venue && HUB.venue.eventOnly && view === 'departures' && carrier === 'all') return `No trains right now. NJ Transit runs trains here only for events at ${HUB.venue.name}: what’s coming up is listed above.`;
  if (carrier === 'njt') {
    if (view === 'arrivals') return 'NJ Transit publishes departures only, so its arriving trains can’t be listed here.';
    if (s.njt.needsServer || s.njt.needsLogin) return 'NJ Transit data not yet available.';
    if (s.njt.error) return `NJ Transit data didn’t load${plainError(s.njt.error)}. Trying again shortly.`;
  }
  if (carrier !== 'all' && s[carrier] && s[carrier].error) return `${CARRIERS[carrier]} data didn’t load${plainError(s[carrier].error)}. Trying again shortly.`;
  // A chip that isn't a railroad: a direction at a through station ("To Grand
  // Central") or a Metro-North line ("Hudson").
  const chip = carrier === 'all' || CARRIERS[carrier] ? '' : (document.querySelector(`.chips [data-carrier="${carrier}"]`) || {}).textContent || '';
  if (chip && HUB.through && /^(W|E)$/.test(carrier)) return `No ${view} ${chip.charAt(0).toLowerCase()}${chip.slice(1)} in the next few hours.`;
  return `No ${carrier === 'all' ? '' : chip ? `${chip} Line ` : CARRIERS[carrier] + ' '}${view} in the next few hours.`;
}

// The final call starts on the second (owner, Nov 24: it waited for the next
// redraw, up to 10 s late): after each draw, a redraw is set for the next
// moment a train enters its final call (1 or 2 min before it leaves).
let finalTimer = null;
function scheduleFinalCall(rows) {
  clearTimeout(finalTimer);
  if (view !== 'departures') return;
  const nowS = Date.now() / 1000;
  let next = Infinity;
  for (const r of rows) {
    if (r.tone === 'stop' || r.tone === 'departed') continue;
    const at = (r.leaves ?? r.time) - (isDelayed(r) || isLastTrain(r) ? 120 : 60);
    if (at > nowS && at < next) next = at;
  }
  if (next - nowS < 10 * 60) finalTimer = setTimeout(renderRail, (next - nowS) * 1000 + 100);
}
function renderRail() {
  if (!board || view === 'subway' || view === 'alerts' || view === 'buses' || view === 'path') return;
  // The chips filter by railroad, or (Grand Central) by Metro-North line.
  const rows = visibleRows(board[view], view).filter((r) => carrier === 'all' || r.carrier === carrier || (r.group === carrier && !(HUB.through && r.bound === 'W')) || (HUB.through && r.bound === carrier));
  scheduleFinalCall(rows);
  $('col-place').textContent = view === 'arrivals' ? 'From' : 'To';
  if (flipMode && rows.length) patchRows(rows);
  else setHTML($('rows'), rows.length ? rows.map(rowHtml).join('') : `<li class="empty">${esc(emptyMessage())}</li>`);
  for (const r of rows) seenTracks.set(r.id, r.track);
  runFlips($('rows'));
  refreshOpenProgress();
}
// Mark which button of a group is pressed (in core: notices.js uses it at load).
function setPressed(group, attr, value) {
  document.querySelectorAll(`${group} button`).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset[attr] === value)));
}
