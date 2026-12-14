// Part of the board engine (was docs/app.js; split Dec 1, owner: "make changes safer").
// Trains that won't run, loading the data, tabs and filters, the clock tick.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// ---------- trains that won't run to or from Penn, from the railroads' own notices ----------
// LIRR: "The 10:20pm train from Penn Station to Huntington will originate at
// Jamaica at 10:42pm." / "The 9:16pm train from Huntington to Penn Station is
// canceled at Jamaica." / "... will be diverted to Grand Central."
// NJ Transit: "train #3880 ... is canceled" / "will originate at Newark".
// Such a train is crossed off at Penn, saying where it starts or ends instead.
const placeShort = (x) => String(x || '').replace(/\s+(station|terminal)$/i, '').trim();
function lirrTripChanges(b) {
  const out = [];
  for (const n of (b.notices && b.notices.rail) || []) {
    if (n.carrier !== 'lirr' || n.activeNow === false || n.preview) continue;
    for (const t of n.trips || []) {
      const m = /^The (\d{1,2}):(\d{2})\s*([ap])m train from (.+?) to (.+?) (is|will) (.*)$/i.exec(t);
      if (!m) continue;
      const [, h, mi, ap, from, to, , rest] = m;
      const mins = (+h % 12 + (ap.toLowerCase() === 'p' ? 12 : 0)) * 60 + +mi;
      const at = (re) => { const x = re.exec(rest); return x ? placeShort(x[1]) : ''; };
      let change = null;
      if (/originate/i.test(rest)) { const when = /at (\d{1,2}:\d{2})\s*[ap]m\.?$/i.exec(rest); change = { status: `Starts at ${at(/originate (?:at|from|in) (.+?)(?: at \d|\.|$)/i)}${when ? ` ${when[1]}` : ''}` }; }
      else if (/divert/i.test(rest)) change = { status: `To ${at(/diverted to (.+?)(?:\.|$)/i) || 'another station'}` };
      else if (/terminate/i.test(rest)) change = { status: `Ends at ${at(/terminate (?:at|in) (.+?)(?:\.|$)/i)}` };
      else if (/cancel/i.test(rest)) { const where = at(/cancel(?:l)?ed (?:at|in) (.+?)(?:\.|$)/i); change = { status: where ? `Ends at ${where}` : 'Cancelled', whole: !where }; }
      if (!change) continue;
      out.push({ ...change, mins, from: placeShort(from), to: placeShort(to), text: t });
    }
  }
  return out;
}
const sameName = (a, b) => { const x = normName2(a).split(' ')[0], y = normName2(b).split(' ')[0]; return !!x && x === y; };
// The notice line that changes this train, if any (b: the board whose notices to read).
function tripChangeFor(r, kind, b, lirr = lirrTripChanges(b)) {
  const njtMsgs = ((b.notices && b.notices.rail) || []).filter((n) => n.carrier === 'njt' && n.activeNow !== false).map((n) => n.text);
  {
    {
      let hit = null;
      if (r.carrier === 'lirr') {
        const { mins } = nyDayAt(r.sched || r.time);
        hit = lirr.find((c) => c.mins === mins && (kind === 'departures' ? /penn/i.test(c.from) && sameName(c.to, r.place) : /penn/i.test(c.to) && sameName(c.from, r.place)));
        // A Penn departure that starts elsewhere: not cancelled outright.
      } else if (r.carrier === 'njt' && r.train) {
        const msg = njtMsgs.find((t) => new RegExp(`#\\s*${r.train}\\b`).test(t));
        if (msg) {
          const after = msg.slice(msg.search(new RegExp(`#\\s*${r.train}\\b`)));
          const sentence = after.split(/\.\s/)[0];
          const o = /originat\w* (?:at|in|from) ([A-Z][\w .'-]+?)(?:[,.]|\s+(?:at|due|and)\b|$)/.exec(sentence);
          const e = /terminat\w* (?:at|in) ([A-Z][\w .'-]+?)(?:[,.]|\s+(?:at|due|and)\b|$)/.exec(sentence);
          if (kind === 'departures' && o && !/^(new york|penn station|psny|ny penn)/i.test(o[1])) hit = { status: `Starts at ${placeShort(o[1])}`, text: sentence };
          else if (kind === 'arrivals' && e && !/^(new york|penn station|psny|ny penn)/i.test(e[1])) hit = { status: `Ends at ${placeShort(e[1])}`, text: sentence };
          else if (/\bcancel+ed\b/i.test(sentence) && /psny|new york|penn/i.test(sentence)) hit = { status: 'Cancelled', text: sentence };
        }
      }
      return hit;
    }
  }
}
function applyTripChanges(b) {
  if (!b || !b.departures) return;
  const lirr = lirrTripChanges(b);
  for (const kind of ['departures', 'arrivals']) {
    for (const r of b[kind] || []) {
      if (r.tone === 'stop' || r.departed) continue;
      const hit = tripChangeFor(r, kind, b, lirr);
      if (!hit) continue;
      // NJ Transit's own status text, when it has one, stays.
      const own = r.carrier === 'njt' && !/^(on time|\d+ min late)$/i.test(String(r.status || '').trim()) ? r.status : '';
      Object.assign(r, { tone: 'stop', status: own || hit.status, changeStatus: hit.status, changeNote: hit.text });
    }
  }
}

// LIRR inbound changes name the train by its start time at the far end
// ("the 9:16pm from Huntington"), which the Penn feed doesn't carry. Look
// up only the arrivals from that station (once each) and match the time.
const lirrStarts = new Map(); // train id -> its scheduled start (epoch), or 0 if unknown
async function matchLirrArrivals(b) {
  const changes = lirrTripChanges(b).filter((c) => /penn/i.test(c.to));
  if (!changes.length) return;
  const rows = (b.arrivals || []).filter((r) => r.carrier === 'lirr' && r.tone !== 'stop' && changes.some((c) => sameName(c.from, r.place)));
  let changed = false;
  await Promise.all(rows.map(async (r) => {
    if (!lirrStarts.has(r.id)) {
      lirrStarts.set(r.id, 0);
      try {
        const d = await (await fetch(`https://backend-unified.mylirr.org/locations/${encodeURIComponent(r.id)}`, { headers: { 'accept-version': '3.0' }, cache: 'no-store' })).json();
        const first = ((d.details && d.details.stops) || [])[0];
        lirrStarts.set(r.id, (first && first.sched_time) || 0);
      } catch {}
    }
    const start = lirrStarts.get(r.id);
    if (!start) return;
    const c = changes.find((x) => x.mins === nyDayAt(start).mins && sameName(x.from, r.place));
    if (c) { Object.assign(r, { tone: 'stop', status: c.status, changeNote: c.text }); changed = true; }
  }));
  if (changed && b === board) renderRail();
}

// Pill dropdowns open and close; "See full alert" goes to the notice itself.
document.addEventListener('click', (e) => {
  const d = e.target.closest('[data-drop]');
  if (d) {
    e.preventDefault(); e.stopPropagation();
    const k = d.dataset.drop;
    // Opening or closing a pill's notice changes its row's height on purpose:
    // let go of the heights held for that row, its section and the page, so
    // closing it doesn't leave the opened size behind as empty space (owner, Nov 28).
    for (let el = d.closest('[data-k]'); el; el = el.parentElement && el.parentElement.closest('[data-k]')) { rowMax.delete(el.dataset.k); el.style.minHeight = ''; }
    pageMax = 0; document.body.style.minHeight = '';
    if (openDrops.has(k)) openDrops.delete(k); else openDrops.add(k);
    // Keep the tapped pill where the finger is: the redraw replaces it, and
    // iPhone Safari jumped to the top of the page (owner, Nov 28).
    const y = window.scrollY;
    const rowKey = d.closest('[data-k]') && d.closest('[data-k]').dataset.k;
    renderRail(); slideStarted = -Infinity; renderSubway(); renderPath(); renderFerries(); renderHubBuses();
    // Opening or closing a notice changes nothing above its row, so the page
    // simply goes back to exactly where it was (owner's debug log, Nov 29:
    // lining up on the pill moved the page 727 px when it found another copy).
    const tapAt = performance.now();
    const fix = () => { if (userMovedSince(tapAt)) return; if (Math.abs(window.scrollY - y) > 1) progScroll(() => window.scrollTo(0, y)); };
    const now = rowKey && document.querySelector(`[data-k="${CSS.escape(rowKey)}"] [data-drop="${CSS.escape(k)}"]`);
    if (now) now.focus({ preventScroll: true });
    fix(); requestAnimationFrame(fix); setTimeout(fix, 150); setTimeout(fix, 400);
    return;
  }
  const g = e.target.closest('[data-goto]');
  if (!g) return;
  e.preventDefault(); e.stopPropagation();
  const id = g.dataset.goto;
  const tab = document.querySelector('.seg button[data-view="alerts"]');
  if (tab && getComputedStyle(tab).display !== 'none') tab.click();
  const sel = `[data-nid="${CSS.escape(id)}"]`;
  let el = document.querySelector(`#alerts ${sel}`);
  if (!el || !el.offsetParent) {
    el = document.querySelector(`.al-strip ${sel}`);
    if (el) el.closest('details').open = true;
  }
  // A bus alert (computers): the one in the bus panel, opened.
  if (!el || !el.offsetParent) {
    el = document.querySelector(`#hub-buses ${sel}`);
    if (el) { el.open = true; const all = el.closest('.bus-al-all'); if (all) all.open = true; }
  }
  if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 1600); }
}, true);

// ---------- the last times, kept for no signal (the plan's item 15, Dec 14) ----------
// Each good load is kept in this browser (localStorage "lastBoard:<board>", for
// the six boards used last), so a board opens at once with the times it last
// had, and keeps showing them, marked with when they're from, when there's no
// connection. Saved copies over 12 hours old aren't shown.
const LAST_KEY = (id) => `lastBoard:${id}`;
const LAST_LIST = 'lastBoards', LAST_KEEP = 6, LAST_MAX_AGE_MS = 12 * 3600 * 1000;
let lastSaved = 0;
// Every feed this board reads failed (no signal, or the server down). Feeds a
// board doesn't use, or can't use yet, don't count.
function nothingLoaded(b) {
  const s = Object.values((b && b.sources) || {}).filter((x) => x && !x.hidden && (x.ok || x.error));
  return s.length > 0 && s.every((x) => !x.ok);
}
function saveLastBoard(b) {
  if (Date.now() - lastSaved < 50 * 1000) return;
  lastSaved = Date.now();
  let list = [];
  try { list = JSON.parse(localStorage.getItem(LAST_LIST) || '[]').filter((x) => typeof x === 'string' && x !== HUB.id); } catch {}
  list.unshift(HUB.id);
  const text = JSON.stringify({ at: lastGood, board: b });
  try {
    for (const id of list.splice(LAST_KEEP)) localStorage.removeItem(LAST_KEY(id));
    localStorage.setItem(LAST_LIST, JSON.stringify(list));
    try { localStorage.setItem(LAST_KEY(HUB.id), text); } catch {
      // (Out of room: let the other boards' copies go, then try once more.)
      for (const id of list.slice(1)) localStorage.removeItem(LAST_KEY(id));
      localStorage.setItem(LAST_LIST, JSON.stringify([HUB.id]));
      localStorage.setItem(LAST_KEY(HUB.id), text);
    }
  } catch {}
}
function restoreLastBoard() {
  try {
    const d = JSON.parse(localStorage.getItem(LAST_KEY(HUB.id)) || 'null');
    if (!d || !d.at || !hasTimes(d.board) || Date.now() - d.at > LAST_MAX_AGE_MS) return false;
    board = d.board; lastGood = d.at; restoredAt = d.at;
    return true;
  } catch { return false; }
}

let loading = null;
async function refresh(force = false) {
  if (loading && !force) return loading;
  const run = (async () => {
    try {
      const next = await loadBoard(force);
      if (nothingLoaded(next)) {
        // No signal: the times already on screen stay, marked with their time.
        failed = true;
        if (!hasTimes(board)) board = next;
      } else {
        applyTripChanges(next);
        matchLirrArrivals(next);
        // (A saved copy, or a list from before a long spell with no signal, isn't
        // a train list that just changed: nothing on it "departed" just now.)
        noteVanished(restoredAt || (failed && Date.now() - lastGood > 5 * 60 * 1000) ? null : board, next);
        board = next;
        lastGood = Date.now();
        failed = false;
        restoredAt = 0;
        saveLastBoard(next);
        // (This board's line in the rail of boards on a computer: docs/boards.js, summary.js.)
        if (window.BoardSummary) BoardSummary.put(HUB.id, next);
      }
    } catch { failed = true; }
    render();
  })();
  loading = run;
  run.finally(() => { if (loading === run) loading = null; });
  return run;
}

// Departure times fall on the minute, so at each minute: redraw at once (a
// train whose time has just passed stops showing as boarding), then fetch
// fresh data from every feed and redraw again.
function everyMinute() {
  const wait = 60000 - (Date.now() % 60000) + 500;
  setTimeout(() => { renderRail(); refresh(true); everyMinute(); }, wait);
}

document.querySelector('.seg').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  view = b.dataset.view; document.body.dataset.view = view;
  // Another tab is another page: the last tab's height isn't kept (owner, Dec 4).
  releasePageHeight();
  setPressed('.seg', 'view', view); setHeading(); render();
});

// The masthead names the view: Penn Station departures, arrivals, or subway and PATH.
const HEADINGS = { departures: HUB.mainLabel || 'departures', arrivals: 'arrivals', subway: HUB.subwayTab, alerts: 'service alerts', buses: 'buses', path: HUB.ferries ? 'PATH and ferries' : 'PATH' };
// No airport routes from this hub yet (Port Authority, Times Square): no button.
if (HUB.airport === false) { const b = document.getElementById('to-airport'); if (b) { b.hidden = true; b.style.display = 'none'; } }
// A subway hub (Times Square): the subway is the main view and the side panel holds only buses.
if (HUB.layout === 'subway') document.body.classList.add('layout-subway');
function setHeading() {
  $('h1-sub').textContent = HEADINGS[view];
  document.title = `${HUB.title} ${HEADINGS[view]}`;
}
document.querySelector('.chips').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  carrier = b.dataset.carrier;
  try { localStorage.setItem(`carrier:${HUB.id}`, carrier); } catch {}
  setPressed('.chips', 'carrier', carrier); renderRail(); setHTML($('njt-alt'), railAltHtml());
});
$('rows').addEventListener('toggle', (e) => {
  const id = e.target.dataset && e.target.dataset.id; if (!id) return;
  e.target.open ? openRows.add(id) : openRows.delete(id);
  if (e.target.open) refreshOpenProgress();
}, true);
// The Subway tab only exists on narrow screens; fall back when the window widens.
matchMedia('(min-width: 961px)').addEventListener('change', (e) => {
  if (e.matches && (view === 'subway' || view === 'alerts' || view === 'buses' || view === 'path')) {
    // (Coming from the Buses tab: the side panel shows the buses.)
    if (view === 'buses' || view === 'subway') setSide(view);
    document.querySelector('.seg button[data-view="departures"]').click();
  }
});

function tick() {
  const t = clock(Date.now() / 1000);
  if (flipMode) {
    // Tiles turn only when the minute changes.
    if (lastClock !== t.hm + t.ap) { $('clock').innerHTML = flipText('clock', t.hm); $('clock-ap').innerHTML = flipText('clock-ap', t.ap); runFlips($('clock').parentNode); lastClock = t.hm + t.ap; }
    $('clock-s').textContent = ''; // no seconds on the flip board
    holdClock();
    renderStamp();
    return;
  }
  $('clock').textContent = t.hm;
  $('clock-s').textContent = ':' + nySecs.format(new Date()).padStart(2, '0');
  $('clock-ap').textContent = t.ap;
  holdClock();
  renderStamp();
}
// The clock never gets narrower (owner, Nov 30: the page jumping on iPhone):
// the station name sits beside it, and a clock a few pixels narrower or wider
// ("1" vs "0") re-wrapped a long name ("Times Square–42 St"), changing the
// header's height and moving the whole page, as often as every second.
let clockW = 0;
function holdClock() {
  const c = document.querySelector('.mast .clock');
  if (!c) return;
  const w = Math.ceil(c.getBoundingClientRect().width);
  if (w > clockW) { clockW = w; c.style.minWidth = `${w}px`; }
}
addEventListener('resize', () => { const c = document.querySelector('.mast .clock'); if (c && innerWidth !== holdClock.w) { holdClock.w = innerWidth; clockW = 0; c.style.minWidth = ''; holdClock(); } });
// Tick on the second, so the seconds never skip or stall.
function everySecond() { setTimeout(() => { tick(); everySecond(); }, 1000 - (Date.now() % 1000) + 5); }
setPressed('.chips', 'carrier', carrier);
// (Redraws used to be wrapped in keepAnchor() to hold the reader's place in
// Safari. Row and section heights are now held instead (holdHeights), and the
// scroll adjustment itself moved the page on iPad, so only the fit remains.)
renderSubway = ((f) => function () { const out = f.apply(this, arguments); fitSubZoom(); return out; })(renderSubway);
// Scroll diagnostics, on request (owner's iPad; Safari can't be tested here):
// add ?debug=scroll to the address (side by side passes it to its boards). A
// small box lists every jump of 20+ px that no touch, wheel or key caused, with
// the page height before and after and what redrew just before.
