// Part of the board engine (was docs/app.js; split Dec 1, owner: "make changes safer").
// Notices: service notices, elevators, events, city events, MTA bus alerts, the bus terminal.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// ---------- service notices ----------
// One strip per place: railroads above the train list, the subway in its
// panel. It starts collapsed; opening it is remembered for this visit until
// the set of notices changes.
const friendlyType = (t) => {
  const x = t.replace(/^(Upcoming: )?Planned - /, (m, up) => (up ? 'Upcoming planned work, ' : 'Planned work, '));
  return x.charAt(0).toUpperCase() + x.slice(1).toLowerCase(); // sentence case
};
function noticeWho(n) {
  if (n.carrier === 'subway') {
    const lines = [...new Set(n.lines.filter((l) => /^[A-Z0-9]{1,2}$/.test(l)))];
    // (About the whole subway, "Subways operate on a Sunday Schedule for Christmas
    // Day": with its first four bullets it read as news about the 1, 2, 3 and 4.)
    if (lines.length > 12) return '<span class="who-all">Subway</span>';
    return lines.slice(0, 4).map((l) => bulletHtml(l, 'tiny')).join('') || bulletHtml('S', 'tiny');
  }
  if (n.carrier === 'njtbus') return `<span class="plate njt">NJ Transit bus ${esc((n.lines || [])[0] || '')}</span>`;
  return `<span class="plate ${n.carrier}">${CARRIERS[n.carrier]}</span>`;
}
// NJ Transit's bus alerts (Dec 29, step 3 of the plan for a key to NJ Transit's
// places; the relay's /njt-bus-alerts), on the boards that list NJ Transit buses:
// those for the routes the board shows, with a map when the words name the
// route's stops (maps.js njtBusModel).
const NJT_BUS_BOARD = !!(HUB.busTerminal || (HUB.njtBusStops || []).length);
let njtBusNotices = [];
function njtBusRoutesHere() {
  const s = new Set();
  for (const r of (board && board.departures) || []) if (r.carrier === 'njtbus' && r.plate) s.add(String(r.plate));
  if (typeof njtHubBus !== 'undefined' && njtHubBus) for (const r of njtHubBus.rows || []) if (r.plate) s.add(String(r.plate));
  return s;
}
const njtBusNoticesHere = () => { const here = njtBusRoutesHere(); return njtBusNotices.filter((n) => here.has(n.lines[0])); };
async function loadNjtBusAlerts() {
  if (!NJT_BUS_BOARD || !window.PENN_RELAY) return;
  try {
    const got = await (await fetch(`${window.PENN_RELAY}/njt-bus-alerts`, { cache: 'no-store' })).json();
    const now = Date.now() / 1000, seen = new Set();
    njtBusNotices = (Array.isArray(got) ? got : []).filter((a) => a && a.routes && a.routes[0] && (a.desc || a.head) && (!a.end || a.end > now) && !seen.has(a.id) && seen.add(a.id))
      .flatMap((a) => a.routes.filter(Boolean).map((r) => ({ id: `njtbus-${a.id}-${r}`, carrier: 'njtbus', type: /detour/i.test(a.desc) ? 'Detour' : 'Service notice', lines: [String(r)], text: String(a.desc || a.head).trim(), activeNow: !a.start || a.start <= now, urgent: false })));
    if (njtBusNotices.length && typeof loadNjtBusStops === 'function') await loadNjtBusStops().catch(() => {});
    if (board) renderAlertsTab();
  } catch {}
}
if (NJT_BUS_BOARD) { setTimeout(loadNjtBusAlerts, 3000); setInterval(loadNjtBusAlerts, 120000); }
// The MTA writes symbols into notice text: "[1]" is a line, "[SIR]" the
// Staten Island Railway, "[airplane icon]" and the like are pictograms.
// Known pictograms are drawn; unknown ones are dropped rather than shown as words.
const NOTICE_ICONS = {
  airplane: ['Airport', '<path d="M21 15.5v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V8.5l-8 5v2l8-2.5V18l-2 1.5V21l3.5-1 3.5 1v-1.5L13 18v-5z" fill="currentColor"/>'],
  accessibility: ['Accessible', '<circle cx="12" cy="4" r="2" fill="currentColor"/><path d="M19 13v-2c-1.5 0-3-.6-4-1.6l-1.3-1.4c-.4-.4-1-.7-1.6-.7-1.1 0-2 .9-2 2v5.7c0 1.1.9 2 2 2h5v5h2v-5.5c0-1.1-.9-2-2-2h-3v-3.5c1.3 1.1 3 1.9 4.9 2zM12.1 19a3 3 0 0 1-5.8-1 3 3 0 0 1 2.3-2.9v-2.1A5 5 0 1 0 14.1 19z" fill="currentColor"/>'],
  'shuttle bus': ['Shuttle bus', '<path d="M4 16c0 .9.4 1.7 1 2.2V20a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1h8v1a1 1 0 0 0 1 1h1a1 1 0 0 0 1-1v-1.8c.6-.5 1-1.3 1-2.2V6c0-3.5-3.6-4-8-4S4 2.5 4 6zm3.5 1a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm9 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zM18 11H6V6h12z" fill="currentColor"/>'],
};
NOTICE_ICONS.bus = NOTICE_ICONS['shuttle bus'];
const noticeIcon = ([label, path]) => `<svg class="ic notice-ic" viewBox="0 0 24 24" role="img" aria-label="${label}">${path}</svg>`;
const noticeText = (t) => esc(t)
  .replace(/\[([a-z ]+?) icon\]/gi, (m, name) => (NOTICE_ICONS[name.toLowerCase()] ? noticeIcon(NOTICE_ICONS[name.toLowerCase()]) : ''))
  .replace(/\[SIR\]/g, () => (subwayData && subwayData.routes.SI ? bulletHtml('SI', 'tiny') : 'SIR'))
  // The express runs of the 6, 7 and F ("[7X]"): the MTA's diamond bullet, as
  // in its own alerts ("[7] [7X] local/express trains": the round 7 and the
  // diamond 7), not a bare "7X" (owner, Dec 4).
  .replace(/\[([67F])X\]/g, (m, l) => (subwayData && subwayData.routes[l] ? bulletHtml(l, 'tiny diamond').replace(/aria-label="[^"]*"/, `aria-label="${l} express train"`) : `<b>${l} express</b>`))
  // A line in brackets ("[1]") is its badge; until line colours have loaded,
  // just the line's name, never the brackets.
  .replace(/\[([A-Z0-9]{1,2})\]/g, (m, l) => (subwayData && subwayData.routes[l] ? bulletHtml(l, 'tiny') : `<b>${l}</b>`))
  .replace(/ {2,}/g, ' ').trim();
function noticeStrip(list, where) {
  if (!list || !list.length) return '';
  const sig = list.map((n) => n.id).join('|');
  // Starts collapsed (owner's choice); once opened it stays open for this visit
  // until it's closed (owner, Nov 26: it was closing by itself whenever the MTA
  // updated a notice, which changes the notice's id).
  let opened = false;
  try { opened = !!sessionStorage.getItem('opened-' + where); } catch {}
  const urgent = list.some((n) => n.urgent);
  const label = where === 'subway' ? 'Subway service notices' : where === 'path' ? 'PATH alerts' : `Service notices for trains at ${HUB.short}`;
  // Notices that close or reroute part of a line open a map.
  const mapBtn = (n) => (typeof changeModel === 'function' && (mapNotice(n) || lirrModel(n) || pathModel(n) || delayModel(n)) ? ` <button type="button" class="al-map" data-change="${esc(n.id)}">See map</button>` : '');
  const items = list.map((n) => `<div class="al-item${n.urgent ? ' urgent' : ''}${n.weekdayOnly ? ' wk-weekday' : ''}" data-nid="${esc(n.id)}"><span class="who">${noticeWho(n)}</span><p style="margin:0"><span class="kind">${esc(friendlyType(n.type))}</span>${noticeFull(n)}${mapBtn(n)}${optionsBtn(n)}</p></div>`).join('');
  return `<details class="al-strip${urgent ? ' urgent' : ''}" data-where="${where}" data-sig="${esc(sig)}"${opened ? ' open' : ''}><summary><span class="n">${list.length}</span><span>${label}</span><span class="more"><span class="hide">Hide</span><span class="show">Show</span></span></summary>${items}</details>`;
}
// Add #preview to the address to see the next week's planned LIRR and subway
// work as notices, with their maps (to check maps before work is in effect).
const PREVIEW = /preview/i.test(location.hash);
let previewNotices = [];
if (PREVIEW) Promise.all([PennFeeds.upcomingNotices('lirr'), PennFeeds.upcomingNotices('subway')])
  .then(([l, s]) => { previewNotices = [...l, ...s].filter((n) => /planned/i.test(n.type)); renderServiceNotices(); }).catch(() => {});
function renderServiceNotices() {
  if (!board || !board.notices) return;
  if (PREVIEW && previewNotices.length) {
    const have = new Set([...board.notices.rail, ...board.notices.subway].map((n) => n.id));
    for (const n of previewNotices) {
      const p = { ...n, type: `Upcoming: ${n.type}` };
      // Only those that open a map: the point of the preview.
      if (have.has(n.id) || !(lirrModel(p) || changeModel(p))) continue;
      (n.carrier === 'lirr' ? board.notices.rail : board.notices.subway).push(p);
    }
  }
  setHTML($('rail-notices'), noticeStrip(board.notices.rail, 'rail'));
  renderWeekend();
  setHTML($('subway-notices'), noticeStrip(weekendSort(board.notices.subway), 'subway'));
  setHTML($('path-notices'), noticeStrip(board.notices.path, 'path'));
  setHTML($('njt-alt'), railAltHtml());
  renderAlertsTab();
}

// ---------- weekend mode (owner, Dec 4) ----------
// From Friday 5 PM to Monday 5 AM (Tuesday 5 AM after a Monday holiday) the
// subway section opens with "This weekend": one plain line per service change
// on this board's lines, under "Now" or "Later this weekend", so Saturday's
// work shows on Friday evening. Each line opens its map and station list.
// Platforms with a line changing this weekend come first (phones), and notices
// about weekdays only go to the end of the notices strip. The same MTA notices
// as the rest of the board; it switches itself off on Monday morning. Add
// #weekend to the address to see the coming weekend on a weekday.
const WK_FORCED = /weekend/i.test(location.hash);
const nyWeekParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: 'numeric', hourCycle: 'h23' });
// Minutes since Monday 0:00, New York time.
function nyWeekMins(t) {
  const p = {};
  nyWeekParts.formatToParts(new Date(t * 1000)).forEach((x) => { p[x.type] = x.value; });
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday) * 1440 + (+p.hour % 24) * 60 + +p.minute;
}
const WK_FROM = 4 * 1440 + 17 * 60; // Friday 5 PM
const WK_TO = 7 * 1440 + 5 * 60; // Monday 5 AM (the next week's Monday)
// This weekend's span { start, end } in epoch seconds, or null on a weekday.
function weekendWindow(nowS = Date.now() / 1000) {
  const m = nyWeekMins(nowS);
  const at = Math.floor(nowS / 60) * 60;
  const mm = m < 5 * 60 ? m + 7 * 1440 : m; // Monday before 5 AM is still last weekend
  // A Friday holiday (Christmas 2026, New Year's Day 2027) is part of the weekend:
  // from Thursday 5 PM, as a Monday holiday runs it on to Tuesday.
  const from = subwayHoliday(nyDayAt(at - (mm - 4 * 1440 - 12 * 60) * 60).date) ? WK_FROM - 1440 : WK_FROM;
  let span = null;
  if (mm >= from && mm < WK_TO) span = { start: at - (mm - from) * 60, end: at + (WK_TO - mm) * 60 };
  else {
    // A Monday holiday (Memorial Day, Labor Day): the subway runs a Sunday
    // schedule, so the weekend runs on to Tuesday 5 AM.
    const mon0 = at - m * 60;
    if (m < 1440 + 5 * 60 && subwayHoliday(nyDayAt(mon0 + 12 * 3600).date)) span = { start: mon0 - (3 * 1440 - 17 * 60) * 60, end: mon0 + (1440 + 5 * 60) * 60 };
    else if (WK_FORCED) span = { start: at + (from - mm) * 60, end: at + (WK_TO - mm) * 60 };
  }
  if (span && mm >= from && subwayHoliday(nyDayAt(span.end + 12 * 3600).date)) span.end += 86400;
  // (The weekend the clocks change: back to 5 PM and 5 AM on the clock.)
  if (span) {
    const fix = (s, want) => { const d = (nyWeekMins(s) - want + 10080) % 10080; return s - (d > 5040 ? d - 10080 : d) * 60; };
    span.start = fix(span.start, from);
    span.end = fix(span.end, 5 * 60 + (nyWeekMins(span.end) >= 1440 ? 1440 : 0));
  }
  return span;
}
// A notice with a mark on it: the same copy at every redraw, so its map is
// worked out once (maps.js changeModel).
const noticeCopies = new WeakMap();
function noticeAs(n, mark) {
  if (!noticeCopies.has(n)) noticeCopies.set(n, {});
  const c = noticeCopies.get(n);
  return c[mark] || (c[mark] = { ...n, [mark]: true });
}
// Planned work and other changes to service, not live delays or elevators.
// (A holiday's own schedule too: "Subways operate on a Sunday Schedule for Christmas Day".)
const WK_SCHEDULE = /^(sunday|saturday) schedule$/i;
const WK_TYPES = /planned|reduced|suspend|reroute|skip|express to local|local to express|shuttle|special schedule|(sunday|saturday) schedule/i;
const isWeekendChange = (n) => WK_TYPES.test(n.type) && !/elevator|escalator|delay/i.test(n.type);
let wkList = null; // this hub's notices from now to the weekend's end (feeds.js weekendNotices)
let wkKey = '', wkAt = 0, wkLoading = false;
function loadWeekend(span) {
  const key = String(span.end);
  if (wkLoading || (key === wkKey && Date.now() - wkAt < 180000)) return;
  wkLoading = true;
  PennFeeds.weekendNotices(span.end)
    .then((list) => { wkList = list; wkKey = key; })
    .catch(() => {})
    .finally(() => { wkAt = Date.now(); wkLoading = false; if (board) renderServiceNotices(); });
}
// "9:45 PM" today, "Sat 9:45 PM" on another day.
function wkTime(t, nowS = Date.now() / 1000, always = false) {
  const c = clock(t), time = `${c.hm} ${c.ap}`.replace(':00 ', ' ');
  return !always && nyDayAt(t).date === nyDayAt(nowS).date ? time : `${new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' }).format(new Date(t * 1000))} ${time}`;
}
// Each change in effect this weekend: { n, now, from, to } (the first period
// that touches the weekend), "now" ones first, then by start.
function weekendItems(span) {
  if (!board || !board.notices) return [];
  const nowS = Date.now() / 1000;
  const cur = (board.notices.subway || []).filter((n) => !n.preview);
  const have = new Set(cur.map((n) => n.id));
  const reach = (n) => typeof PennFeeds.reachableFromPenn !== 'function' || PennFeeds.reachableFromPenn(n, board.subway);
  // Later this weekend: not on the board yet; they open maps like the rest
  // (maps.js changeModels), without changing any train rows before they start.
  wkExtras = (wkList || []).filter((n) => !have.has(n.id) && reach(n)).map((n) => noticeAs(n, 'preview'));
  const from = Math.max(nowS, span.start);
  const out = [];
  for (const n of [...cur, ...wkExtras]) {
    if (!isWeekendChange(n)) continue;
    const now = happeningNow(n) && nowS >= span.start;
    const ps = (n.periods || []).filter(([a, b]) => a < span.end && b > from).sort((x, y) => x[0] - y[0]);
    if (!now && !ps.length) continue;
    const p = now ? (ps.find(([a]) => a <= nowS + 60) || ps[0] || [nowS, Infinity]) : ps[0];
    out.push({ n, now, from: now ? p[0] : Math.max(p[0], span.start), to: p[1] });
  }
  // (A holiday's schedule first: it's about every train that day.)
  const sched = (x) => WK_SCHEDULE.test(x.n.type);
  return out.sort((x, y) => (y.now - x.now) || (sched(y) - sched(x)) || (x.from - y.from));
}
// Lines with a change this weekend (renderSubway puts their platforms first).
function weekendLines() {
  const span = weekendWindow();
  if (!span) return new Set();
  return new Set(weekendItems(span).filter((x) => !WK_SCHEDULE.test(x.n.type)).flatMap((x) => x.n.lines || [])); // (not a holiday's schedule: that's every line)
}
// Notices about weekdays only, kept for Monday: last in the strip, dimmed.
const weekdayOnly = (n, span) => !happeningNow(n)
  && (((n.periods || []).length > 0 && n.periods.every(([a, b]) => b <= span.start || a >= span.end)) || /\b(weekdays?|rush hours?)\b/i.test(`${n.text} ${n.type}`));
function weekendSort(list) {
  const span = weekendWindow();
  if (!span || !list) return list;
  const later = list.filter((n) => weekdayOnly(n, span));
  return later.length ? [...list.filter((n) => !later.includes(n)), ...later.map((n) => noticeAs(n, 'weekdayOnly'))] : list;
}
function weekendHtml(span) {
  const items = weekendItems(span);
  const nowS = Date.now() / 1000;
  const lines = [...new Set(HUB.stations.flatMap((s) => s.lines))];
  const row = (x) => {
    const n = x.n;
    const when = x.now
      ? (isFinite(x.to) ? `until ${wkTime(x.to, nowS)}` : '')
      : (isFinite(x.to) ? `${wkTime(x.from, nowS)} to ${wkTime(x.to, nowS)}` : `from ${wkTime(x.from, nowS)}`);
    const body = `<span class="who">${noticeWho(n)}</span><span class="wk-text">${noticeText(n.text)}${when ? ` <span class="wk-when">${esc(when)}</span>` : ''}</span>`;
    const hasMap = typeof changeModel === 'function' && (mapNotice(n) || delayModel(n));
    if (hasMap) return `<li><button type="button" class="wk-row" data-change="${esc(n.id)}">${body}<span class="wk-go">Map<span aria-hidden="true"> ›</span></span></button></li>`;
    const more = String(n.desc || n.more || '').split(/\n+/).map((s) => s.trim()).filter(Boolean);
    return more.length
      ? `<li><details class="wk-row" data-k="wk-${esc(n.id)}"><summary>${body}<span class="wk-go">More</span></summary><p class="wk-more">${more.map(noticeText).join('<br>')}</p></details></li>`
      : `<li><div class="wk-row">${body}</div></li>`;
  };
  const group = (label, cls, xs) => (xs.length ? `${label ? `<h4 class="wk-tag ${cls}">${label}</h4>` : ''}<ul class="wk-list">${xs.map(row).join('')}</ul>` : '');
  // Four at most, the rest a tap away (Penn had seven: the panel ran long).
  const SHOW = 4;
  const groups = (xs, labelled) => group(labelled.now ? 'Now' : '', 'now', xs.filter((x) => x.now)) + group(labelled.later ? 'Later this weekend' : '', 'later', xs.filter((x) => !x.now));
  const first = items.slice(0, SHOW), rest = items.slice(SHOW);
  const restHtml = rest.length
    ? `<details class="wk-rest" data-k="wk-rest"><summary><span class="show">${rest.length} more this weekend</span><span class="hide">Fewer</span></summary>${groups(rest, { now: false, later: !first.some((x) => !x.now) })}</details>` : '';
  const span2 = `${wkTime(span.start, nowS, true)} to ${wkTime(span.end, nowS, true)}`;
  const body = items.length
    ? groups(first, { now: true, later: true }) + restHtml
    : `<p class="wk-none">${wkList ? `No planned changes on the ${lines.map((l) => bulletHtml(l, 'tiny')).join('')} this weekend, per the MTA.` : 'Checking the MTA’s plans for this weekend…'}</p>`;
  return `<section class="wknd" aria-labelledby="wknd-h"><h3 id="wknd-h">${ICON.cal}This weekend<span>${esc(span2)}</span></h3>${body}</section>`;
}
function renderWeekend() {
  const sub = $('subway-notices');
  if (!sub) return;
  let el = document.getElementById('weekend');
  const span = weekendWindow();
  document.body.classList.toggle('weekend-mode', !!span);
  if (!span) { wkExtras = []; if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'weekend';
    sub.before(el);
    el.addEventListener('click', (e) => { const b = e.target.closest('[data-change]'); if (b) openChange(b.dataset.change); });
  }
  loadWeekend(span);
  setKeepOpen(el, weekendHtml(span));
}
// ---------- elevator and escalator outages at Penn (owner, Nov 25) ----------
// The MTA's live outage feed (no key; the page reads it directly) for 34 St-Penn
// Station: both subway stations and the LIRR entrance. docs/penn-elevators.json
// (scripts/build-penn-elevators.py, weekly) adds the MTA's own advice for each.
// Shown in the subway panel and on the Alerts tab.
const ENE_FEED = 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fnyct_ene.json';
// A name, or "name|lines" where the MTA gives more than one station the name
// ("14 St" is both 14 St–8 Av and 14 St–6 Av): the equipment's lines tell them apart.
const ENE_STATIONS = new Set(HUB.elevatorStations);
const eneHere = (x) => ENE_STATIONS.has(x.station) || ENE_STATIONS.has(`${x.station}|${x.trainno}`);
const ENE_NAMES = [...new Set(HUB.elevatorStations.map((s) => s.split('|')[0]))];
let eneOut = [], eneInfo = {}, eneAt = 0;
function loadElevators() {
  if (Date.now() - eneAt < 3 * 60000) return;
  eneAt = Date.now();
  if (!Object.keys(eneInfo).length) fetch('penn-elevators.json').then((r) => (r.ok ? r.json() : {})).then((d) => { eneInfo = d || {}; renderElevators(); }).catch(() => {});
  fetch(ENE_FEED, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then((d) => { eneOut = (Array.isArray(d) ? d : []).filter((x) => eneHere(x) && x.isupcomingoutage !== 'Y'); renderElevators(); })
    .catch(() => {});
}
// "11/25/2026 02:00:00 PM" (New York time) -> "about 2 PM today" / "about 2 PM Fri, Nov 27".
function eneWhen(x) {
  const m = /(\d+)\/(\d+)\/(\d+) (\d+):(\d+):\d+ (AM|PM)/.exec(x || '');
  if (!m) return '';
  const time = `${+m[4]}${m[5] !== '00' ? ':' + m[5] : ''} ${m[6]}`;
  const ymd = `${m[3]}-${m[1].padStart(2, '0')}-${m[2].padStart(2, '0')}`;
  if (ymd === nyNow().date) return `about ${time} today`;
  if (ymd === nyNow(1).date) return `about ${time} tomorrow`;
  const d = new Date(`${ymd}T12:00:00`);
  return `about ${time} ${d.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}`;
}
const ENE_ICON = '<svg class="ic ene-ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4" r="2" fill="currentColor"/><path d="M19 13v-2c-1.5 0-3-.6-4-1.6l-1.3-1.4c-.4-.4-1-.7-1.6-.7-1.1 0-2 .9-2 2v5.7c0 1.1.9 2 2 2h5v5h2v-5.5c0-1.1-.9-2-2-2h-3v-3.5c1.3 1.1 3 1.9 4.9 2zM12.1 19a3 3 0 0 1-5.8-1 3 3 0 0 1 2.3-2.9v-2.1A5 5 0 1 0 14.1 19z" fill="currentColor"/></svg>';
// Alerts minimized to one line (event and elevator alerts), remembered on this device.
const readMin = () => { try { return JSON.parse(localStorage.getItem('eventsMin') || '[]'); } catch { return []; } };
const evMin = new Set(readMin());
// Every open board shares the list (side by side, other tabs): take the others'
// changes as they happen, and never save over them with an old copy (owner,
// Nov 26: "it says it's minimized but is still showing").
addEventListener('storage', (e) => {
  if (e.key !== 'eventsMin') return;
  evMin.clear(); readMin().forEach((x) => evMin.add(x));
  renderElevators(); renderEvents();
});
// One box for every elevator and escalator out (owner, Dec 4: "save space and
// merge these into one"). Closed, its one line names what's out, elevators
// first; the same outage twice (two escalators on one stair) is one row.
// Opening it shows each with its return time and the MTA's advice. It stays
// open or closed as the reader left it, on every board. `list`: the rows
// alone (the Alerts tab, under its own heading).
function eneGroups() {
  const groups = new Map();
  for (const x of eneOut) {
    const info = eneInfo[x.equipment] || {};
    const kind = x.equipmenttype === 'ES' ? 'Escalator' : 'Elevator';
    const what = info.short || x.serving || '';
    const key = `${kind}|${what}`;
    const g = groups.get(key) || { kind, what, n: 0, back: '', backT: 0, station: x.trainno, advice: '', id: x.equipment || what };
    g.n += 1;
    // The later return time, when both say.
    const t = Date.parse(x.estimatedreturntoservice || '') || 0;
    if (t >= g.backT) { g.backT = t; g.back = eneWhen(x.estimatedreturntoservice); }
    // The MTA's advice, without its own status line ("out of service for replacement"), which may be older than the outage.
    g.advice = g.advice || String(info.alt || '').replace(/^[^.]*out of service[^.]*\.\s*/i, '');
    groups.set(key, g);
  }
  return [...groups.values()].sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'Elevator' ? -1 : 1));
}
const eneLabel = (g) => (g.n > 1 ? `${g.n} ${g.kind.toLowerCase()}s out` : `${g.kind} out`);
function elevatorsHtml({ list = false } = {}) {
  const groups = eneGroups();
  if (!groups.length) return '';
  // The station's lines only where they differ between rows (Times Square's
  // "A/C/E/N/Q/R/W/1/2/3/7/S" once is enough: it was on every row).
  const oneStation = new Set(groups.map((g) => g.station || '')).size === 1;
  const rows = groups.map((g) => {
    // (Step-free mode: the MTA's advice shows without a tap.)
    const alt = g.advice ? `<details class="ene-alt" data-k="ene-${esc(g.id)}"${stepFree && g.kind === 'Elevator' ? ' open' : ''}><summary>What to do instead</summary><p>${esc(g.advice)}</p></details>` : '';
    return `<div class="ene-row"><p><b>${eneLabel(g)}</b>${g.station && !oneStation ? ` at the ${esc(g.station)} station` : ''}: ${esc(g.what)}.${g.back ? ` Back in service by ${esc(g.back)} (MTA estimate).` : ''}</p>${alt}</div>`;
  }).join('');
  if (list) return `<div class="ene-note ene-list">${ENE_ICON}<div>${oneStation && groups[0].station ? `<p class="ene-at">At the ${esc(groups[0].station)} station</p>` : ''}${rows}</div></div>`;
  let open = false;
  // Step-free mode opens it unless closed there (its own setting).
  try { open = stepFree ? localStorage.getItem('eneOpenSF') !== '0' : localStorage.getItem('eneOpen') === '1'; } catch {}
  // Closed: one entry per kind, "2 elevators out: Street to mezzanine; Mezzanine to downtown B/D/F/M".
  const kinds = [...new Set(groups.map((g) => g.kind))];
  const line = kinds.map((k) => {
    const gs = groups.filter((g) => g.kind === k);
    const n = gs.reduce((s, g) => s + g.n, 0);
    return `<b>${eneLabel({ kind: k, n })}</b>: ${gs.map((g) => esc(g.what)).join('; ')}`;
  }).join('<span class="ene-sep"> · </span>');
  const n = eneOut.length;
  const title = kinds.length > 1 ? `${n} elevators and escalators out` : `${n > 1 ? `${n} ${kinds[0].toLowerCase()}s` : kinds[0]} out`;
  return `<details class="ene-note ene-box"${open ? ' open' : ''}><summary>${ENE_ICON}<span class="ene-line">${line}</span><span class="ene-title">${title}</span><span class="ev-open"><span class="show">Show</span><span class="hide">Hide</span></span></summary><div class="ene-rows">${rows}</div></details>`;
}
document.addEventListener('toggle', (e) => {
  if (!e.target.classList || !e.target.classList.contains('ene-box')) return;
  try { localStorage.setItem(stepFree ? 'eneOpenSF' : 'eneOpen', e.target.open ? '1' : '0'); } catch {}
}, true);
function renderElevators() {
  const el = $('elevators');
  if (el) setKeepOpen(el, elevatorsHtml());
  if (board && board.notices) renderAlertsTab();
}
loadElevators();
setInterval(loadElevators, 60000);

// ---------- Step-free mode (owner, Dec 12) ----------
// A setting on this device (the switch at the foot of the board). Each subway platform
// card says whether it's step-free, from the MTA's station list
// (docs/subway-ada.json, scripts/build-subway-ada.py): "Step-free", "Not
// step-free", or the MTA's note for a station step-free one way only
// ("Manhattan-bound only"), with "Not step-free" on the other direction. An
// elevator out that serves the platform's lines (the MTA's live feed above)
// says so on the card, or that another elevator makes the same trip (the
// MTA's `redundant`). The box of outages opens by itself, with the MTA's
// advice (its alternative route) showing. The airport sheet marks a subway
// leg at a station that isn't step-free (airport.js).
let stepFree = false;
try { stepFree = localStorage.getItem('stepFree') === '1'; } catch {}
let subwayAda = null; // { stop id: 0 | 1 | [2, northbound, southbound, note] }
let adaLoading = null;
const loadAda = () => adaLoading || (adaLoading = fetch('subway-ada.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
  .then((d) => { subwayAda = (d && d.stations) || {}; }));
// { all } | { none } | { part, N, S, note } | null (not in the list).
function adaOf(stopId) {
  const v = subwayAda && subwayAda[stopId];
  return v === 1 ? { all: true } : v === 0 ? { none: true } : Array.isArray(v) ? { part: true, N: !!v[1], S: !!v[2], note: v[3] || '' } : null;
}
// Step-free that way: true, false, or null (unknown).
const adaDirOk = (stopId, dir) => { const a = adaOf(stopId); return !a ? null : a.all ? true : a.none ? false : !!a[dir]; };
const SF_ICON = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4" r="2" fill="currentColor"/><path d="M19 13v-2c-1.5 0-3-.6-4-1.6l-1.3-1.4c-.4-.4-1-.7-1.6-.7-1.1 0-2 .9-2 2v5.7c0 1.1.9 2 2 2h5v5h2v-5.5c0-1.1-.9-2-2-2h-3v-3.5c1.3 1.1 3 1.9 4.9 2zM12.1 19a3 3 0 0 1-5.8-1 3 3 0 0 1 2.3-2.9v-2.1A5 5 0 1 0 14.1 19z" fill="currentColor"/></svg>';
// Elevators out now that serve any of these lines.
const elevatorsOutFor = (lines) => eneOut.filter((x) => x.equipmenttype !== 'ES'
  && String((eneInfo[x.equipment] || {}).lines || x.trainno || '').split('/').some((l) => lines.includes(l.trim())));
// The card's line: step-free or not, and elevators out.
function stepFreeHtml(stn) {
  if (!stepFree || !stn || !stn.id) return '';
  if (!subwayAda) { loadAda().then(() => { if (typeof renderSubway === 'function' && board) renderSubway(); }); return ''; }
  const a = adaOf(stn.id);
  if (!a) return '';
  if (a.none) return `<p class="sf-line no">${SF_ICON}<span>Not step-free: no elevator or ramp to this platform (MTA).</span></p>`;
  const outs = elevatorsOutFor(stn.lines);
  const cut = outs.filter((x) => !(eneInfo[x.equipment] || {}).redundant);
  const say = a.part ? `Step-free: ${a.note || 'one way only'}` : 'Step-free';
  if (!outs.length) return `<p class="sf-line ok">${SF_ICON}<span>${esc(say)} (MTA).</span></p>`;
  const what = [...new Set(outs.map((x) => String((eneInfo[x.equipment] || {}).short || x.serving || 'an elevator').trim().replace(/\.+$/, '')))].join('; ');
  return `<p class="sf-line warn">${SF_ICON}<span>${esc(say)}, but ${outs.length > 1 ? `${outs.length} elevators are` : 'an elevator is'} out: ${esc(what)}.${cut.length ? ' What to do instead is in the elevator notice.' : ' Another elevator makes the same trip.'}</span></p>`;
}
// A direction heading at a station step-free one way only: the other way says so.
const stepFreeDirHtml = (stn, dir) => (stepFree && subwayAda && adaOf(stn.id) && adaOf(stn.id).part && adaDirOk(stn.id, dir) === false
  ? ` <span class="sf-chip no" title="Not step-free in this direction (MTA)">${SF_ICON}Not step-free</span>` : '');
// A subway ride's two stations that aren't step-free the way it goes (the
// airport sheet): " · Not step-free at …", or ''.
function stepFreeLegHtml(route, from, to, nameOf) {
  if (!stepFree || !subwayAda) return '';
  const n = (subwayData && subwayData.routes && subwayData.routes[route] && subwayData.routes[route].normal) || [];
  const a = n.indexOf(from), b = n.indexOf(to);
  const dir = a >= 0 && b >= 0 && a !== b ? (b > a ? 'S' : 'N') : null;
  const bad = [from, to].filter((s) => (dir ? adaDirOk(s, dir) === false : !!(adaOf(s) && adaOf(s).none)));
  return bad.length ? ` <span class="sf-chip no">${SF_ICON}Not step-free at ${bad.map((s) => esc(nameOf(s))).join(' or ')}</span>` : '';
}
function setStepFree(on) {
  stepFree = on;
  try { localStorage.setItem('stepFree', on ? '1' : '0'); } catch {}
  document.body.classList.toggle('step-free', on);
  document.querySelectorAll('.sf-toggle').forEach((b) => b.setAttribute('aria-pressed', String((b.dataset.sf === '1') === on)));
  const redraw = () => {
    if (board) { if (typeof renderSubway === 'function') renderSubway(); renderElevators(); }
    // (The airport sheet, if it's the one open.)
    if (typeof renderAirport === 'function' && typeof changeOpen !== 'undefined' && changeOpen && changeOpen.id === 'airport' && $('change') && $('change').open) renderAirport();
  };
  if (on) loadAda().then(redraw); else redraw();
}
// The switch, at the foot of every board (the board style bar is hidden on
// the subway boards and the phone's subway tab).
(function addStepFreeSwitch() {
  const foot = document.querySelector('.foot');
  if (!foot || foot.querySelector('[data-sf-set]')) return;
  foot.insertAdjacentHTML('beforeend', `<div class="sf-set" data-sf-set role="group" aria-label="Step-free mode"><span>${SF_ICON}Step-free mode</span><button type="button" class="sf-toggle" data-sf="0" aria-pressed="${!stepFree}">Off</button><button type="button" class="sf-toggle" data-sf="1" aria-pressed="${stepFree}">On</button><small>Which platforms have step-free access, and elevators out, from the MTA.</small></div>`);
  foot.querySelector('[data-sf-set]').addEventListener('click', (e) => { const b = e.target.closest('[data-sf]'); if (b) setStepFree(b.dataset.sf === '1'); });
  document.body.classList.toggle('step-free', stepFree);
  if (stepFree) loadAda();
})();

// ---------- event warnings (owner, Nov 25) ----------
// Big events that crowd the stations: games and shows at Madison Square
// Garden (right above Penn) and UBS Arena (LIRR to Elmont-UBS Arena).
// docs/events.json (scripts/build-events.py, daily: the NHL's and MLB's schedules,
// ESPN's for basketball and football, and any owner-listed events) plus Ticketmaster through the relay once its key is set.
// Shown from 2 hours before the start until an hour after the usual end.
let stationEvents = [];
// Every venue board's events, whatever this board warns about (Dec 11: the
// special expresses on the boards they run through, venueGameOn).
let venueEvents = [];
// Every event in the files (allEvents), the days of trains to event-only
// stations (eventTrains) and the usual length of each kind (EVENT_MIN) are in
// docs/boards.js, shared with the lists of boards (swOn) and Home.
let eventsAt = 0;
function loadEvents() {
  if (Date.now() - eventsAt < 30 * 60000) return;
  eventsAt = Date.now();
  swLoadEvents().then((every) => {
    // Only the venues reached from this hub (Penn: Madison Square Garden, UBS Arena).
    venueEvents = every.filter((e) => Object.values(window.HUBS || {}).some((h) => h.venue && h.venue.here && h.venue.here.test(e.venue || '')));
    const all = every.filter((e) => HUB.eventVenues.test(e.venue || ''));
    const seen = new Set();
    stationEvents = all.filter((e) => {
      const k = `${e.venue}|${Math.round(Date.parse(e.start) / 600000)}`; // same venue, same start: one event
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    }).sort((x, y) => Date.parse(x.start) - Date.parse(y.start));
    renderEvents();
    // (A venue board: the game window turns the subway rows' tracks on, trackTag.)
    if (HUB.venue && board && typeof renderSubway === 'function') renderSubway();
  });
}
function eventsNow(nowS) {
  return stationEvents.map((e) => {
    const start = Date.parse(e.start) / 1000;
    const end = start + (EVENT_MIN[e.kind] || 180) * 60;
    return { ...e, startS: start, endS: end };
  }).filter((e) => nowS >= e.startS - 2 * 3600 && nowS <= e.endS + 3600);
}
// A game or event at this venue board's own venue (owner, Dec 11: "at sports
// games … which platform the next subway train will leave from"): from 2 hours
// before it starts until 2 hours after its usual end (EVENT_MIN), when the
// subway rows show each train's track and special expresses get their pill
// (feeds.js specialRun). Other boards: never.
const GAME_AFTER_S = 2 * 3600;
const inGameWindow = (e, t) => { const start = Date.parse(e.start) / 1000; return t >= start - 2 * 3600 && t <= start + (EVENT_MIN[e.kind] || 180) * 60 + GAME_AFTER_S; };
function gameOnHere(t = Date.now() / 1000) {
  if (!HUB.venue || !HUB.venue.here) return false;
  return stationEvents.some((e) => HUB.venue.here.test(e.venue || '') && inGameWindow(e, t));
}
// A game or event on now at the venue of any of these subway stations (the
// venue boards' own stations, hub.js): the same window.
function venueGameOn(stationIds, t = Date.now() / 1000) {
  const res = Object.values(window.HUBS || {}).filter((h) => h.venue && h.venue.here && (h.stations || []).some((x) => stationIds.includes(x.id))).map((h) => h.venue.here);
  return !!res.length && [...stationEvents, ...venueEvents].some((e) => res.some((re) => re.test(e.venue || '')) && inGameWindow(e, t));
}
// How people get from this board to a venue it warns about (Dec 8: Secaucus's
// MetLife warning had said "the 7 to Mets-Willets Point").
const EVENT_HOW = [[/Yankee/i, 'Hudson and Harlem Line trains to Yankees-E 153 St'], [/Citi Field|Billie Jean King|USTA|US Open/i, 'the 7 to Mets-Willets Point'], [/MetLife/i, 'Meadowlands trains from Secaucus Junction'], [/Prudential/i, 'trains and PATH to Newark Penn Station'], [/Sports Illustrated Stadium|Red Bull Arena/i, 'PATH to Harrison'], [/Maimonides|Coney Island/i, 'the D F N Q to Coney Island']];
function eventText(e, nowS) {
  const at = (t) => hm(t).replace(':00 ', ' ');
  // A venue board (Dec 8): the crowds are at this station.
  if (HUB.venue && HUB.venue.here.test(e.venue)) {
    const stn = HUB.name;
    if (nowS < e.startS) return `<b>${esc(e.title)}</b> here at ${esc(e.venue)}, ${at(e.startS)}. Expect crowds at ${esc(stn)} before it starts and when it ends, around ${at(e.endS)}.`;
    if (nowS < e.endS) return `<b>${esc(e.title)}</b> at ${esc(e.venue)} ends around ${at(e.endS)}. Expect crowds at ${esc(stn)} from then.`;
    return `<b>${esc(e.title)}</b> just ended at ${esc(e.venue)}. Expect crowds at ${esc(stn)} for the next hour.`;
  }
  // Barclays Center, right above Atlantic Terminal: crowds in the station itself.
  if (/Barclays/i.test(e.venue)) {
    if (nowS < e.startS) return `<b>${esc(e.title)}</b> at Barclays Center, ${at(e.startS)}. Expect crowds at Atlantic Av–Barclays Ctr before it starts and when it ends, around ${at(e.endS)}.`;
    if (nowS < e.endS) return `<b>${esc(e.title)}</b> at Barclays Center ends around ${at(e.endS)}. Expect crowds in the station from then.`;
    return `<b>${esc(e.title)}</b> just ended at Barclays Center. Expect crowds in the station for the next hour.`;
  }
  // Venues reached from another hub (Grand Central): Yankee Stadium by Metro-North, Citi Field by the 7.
  if (!IS_PENN && !/UBS/i.test(e.venue)) {
    const how = (EVENT_HOW.find(([re]) => re.test(e.venue)) || [null, `the trains to ${e.venue}`])[1];
    if (nowS < e.startS) return `<b>${esc(e.title)}</b> at ${esc(e.venue)}, ${at(e.startS)}. Expect crowds on ${how}.`;
    if (nowS < e.endS) return `<b>${esc(e.title)}</b> at ${esc(e.venue)} ends around ${at(e.endS)}. Expect crowded trains back after that.`;
    return `<b>${esc(e.title)}</b> just ended at ${esc(e.venue)}. Trains back toward Manhattan will be crowded.`;
  }
  const msg = /garden/i.test(e.venue);
  const where = msg ? 'Madison Square Garden' : e.venue;
  if (nowS < e.startS) return msg
    ? `<b>${esc(e.title)}</b> at ${where}, ${at(e.startS)}. Expect crowds at Penn before it starts and when it ends, around ${at(e.endS)}.`
    : `<b>${esc(e.title)}</b> at ${esc(where)}, ${at(e.startS)}. LIRR trains to Elmont-UBS Arena will be crowded.`;
  if (nowS < e.endS) return msg
    ? `<b>${esc(e.title)}</b> at ${where} ends around ${at(e.endS)}. Expect crowds at Penn from then.`
    : `<b>${esc(e.title)}</b> at ${esc(where)} ends around ${at(e.endS)}. Expect crowded LIRR trains back toward ${HUB.short} after that.`;
  return msg
    ? `<b>${esc(e.title)}</b> just ended at ${where}. Expect crowds at Penn for the next hour.`
    : `<b>${esc(e.title)}</b> just ended at ${esc(where)}. LIRR trains back toward ${HUB.short} will be crowded.`;
}
const EVENT_ICON = '<svg class="ic ev-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M16 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm-8 0a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 2c-2.3 0-7 1.2-7 3.5V19h14v-2.5C15 14.2 10.3 13 8 13zm8 0c-.3 0-.6 0-1 .1 1.2.8 2 2 2 3.4V19h6v-2.5c0-2.3-4.7-3.5-7-3.5z" fill="currentColor"/></svg>';
function eventsHtml() {
  const nowS = Date.now() / 1000;
  return cityEventsHtml(nowS) + eventsNow(nowS).map((e) => `<div class="ev-note">${EVENT_ICON}<p>${eventText(e, nowS)}</p></div>`).join('');
}

// ---------- city events: parades, marathons, street closures (owner, Nov 26) ----------
// docs/city-events.json lists each event once, with its route and the MTA's own
// lists of affected bus routes and subway lines. Every hub, now or added later,
// works out for itself whether it's affected: within the event's radiusKm of
// the route, or sharing a bus route or subway line with it. The live MTA bus
// and subway alerts below add the details as the MTA posts them.
let cityEvents = [];
const HUB_BUS_LINES = [...new Set((HUB.busStops || []).flatMap((b) => b.lines))];
const HUB_SUB_LINES = [...new Set(HUB.stations.flatMap((s) => s.lines))];
function kmToRoute(ll, route) {
  const kx = 111.32 * Math.cos(ll[0] * Math.PI / 180), ky = 110.57;
  let best = Infinity;
  for (let i = 0; i + 1 < route.length; i++) {
    const ax = (route[i][1] - ll[1]) * kx, ay = (route[i][0] - ll[0]) * ky, bx = (route[i + 1][1] - ll[1]) * kx, by = (route[i + 1][0] - ll[0]) * ky;
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    const t = l2 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0;
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}
// The daily check of every agency's notices before an event (service-check.json,
// scripts/check-service.py): when it last ran, and the notices about the event.
let serviceCheck = null;
const AGENCY_FOR = { 'MTA subway': 'subway', 'MTA bus': 'bus', LIRR: 'lirr', 'Metro-North': 'mnr', 'NJ Transit': 'njt', PATH: 'path' };
function checkHtml(e, nowS) {
  const c = serviceCheck;
  if (!c || !c.events || !c.events[e.id]) return '';
  const lineName = (r) => r.replace(/\+$/, '-SBS');
  // Only what concerns this hub: its bus routes, its subway lines, its railroads.
  const mine = c.events[e.id].filter((a) => {
    const k = AGENCY_FOR[a.agency];
    if (k === 'bus') return (a.routes || []).some((r) => HUB_BUS_LINES.some((l) => l.toUpperCase() === lineName(r).toUpperCase()));
    if (k === 'subway') return (a.routes || []).some((r) => HUB_SUB_LINES.includes(r));
    if (k === 'path') return !!HUB.path;
    return !k || HUB.rails.includes(k);
  });
  const ok = Object.entries(c.sources || {}).filter(([, v]) => v.ok).map(([n]) => n.replace(/ \(.*\)$/, ''));
  const names = [...new Set(ok)];
  const list = mine.length ? `<ul class="ev-list">${mine.map((a) => `<li><b>${esc(a.agency)}:</b> ${noticeText(a.head)}</li>`).join('')}</ul>` : '';
  return `<span class="ev-sub">${list}<span class="ev-checked">Checked every morning with ${esc(names.join(', '))}; last ${esc(dayTime(c.checked, nowS))}.</span></span>`;
}
function loadCityEvents() {
  fetch('service-check.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => { serviceCheck = d; renderEvents(); });
  fetch('city-events.json', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
    cityEvents = ((d && d.events) || []).map((e) => {
      const near = e.route && e.route.length > 1 ? kmToRoute(HUB.ll, e.route) : Infinity;
      return { ...e, startS: Date.parse(e.start) / 1000, endS: Date.parse(e.end) / 1000, fromS: Date.parse(e.showFrom || e.start) / 1000 - (e.showFrom ? 0 : 48 * 3600),
        near: near <= (e.radiusKm || 1), buses: HUB_BUS_LINES.filter((l) => (e.busRoutes || []).includes(l)), lines: HUB_SUB_LINES.filter((l) => (e.lines || []).includes(l)) };
    }).filter((e) => e.near || e.buses.length || e.lines.length);
    renderEvents();
  });
}
// "today 8:30 AM", "tomorrow", "Sat Nov 28 8:30 AM".
function dayTime(t, nowS = Date.now() / 1000) {
  const c = clock(t), time = `${c.hm} ${c.ap}`.replace(':00 ', ' ');
  const d = nyDayAt(t).date, today = nyDayAt(nowS).date, tmrw = nyDayAt(nowS + 86400).date;
  if (d === today) return `today ${time}`;
  if (d === tmrw) return `tomorrow ${time}`;
  return `${new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric' }).format(new Date(t * 1000))} ${time}`;
}
const cityEventsNow = (nowS) => cityEvents.filter((e) => nowS >= e.fromS && nowS <= e.endS + 2 * 3600);
document.addEventListener('click', (ev) => {
  const b = ev.target.closest('[data-evmin]'); if (!b) return;
  const id = b.dataset.evmin;
  const open = evMin.has(id);
  evMin.clear(); readMin().forEach((x) => evMin.add(x)); // the latest, from every board
  open ? evMin.delete(id) : evMin.add(id);
  try { localStorage.setItem('eventsMin', JSON.stringify([...evMin])); } catch {}
  if (id.startsWith('ene-')) renderElevators(); else renderEvents();
  document.querySelector(`[data-evmin="${CSS.escape(id)}"]`)?.focus();
});
function cityEventsHtml(nowS) {
  return cityEventsNow(nowS).map((e) => {
    const c = clock(e.endS), end = c.hm === '12:00' ? (c.ap === 'PM' ? 'noon' : 'midnight') : `${c.hm} ${c.ap}`;
    const when = nowS < e.startS ? `${dayTime(e.startS, nowS)} to about ${end}` : nowS < e.endS ? `happening now, until about ${end}` : 'just ended; streets are reopening';
    const here = e.near ? `Expect closed streets and crowds near ${esc(HUB.name)}. ` : '';
    const buses = e.buses.length ? `<span class="ev-sub">Buses here with changes: ${e.buses.map(busBadge).join(' ')}</span>` : '';
    const lines = e.lines.length ? `<span class="ev-sub">Subway: ${e.lines.map((l) => bulletHtml(l, 'tiny')).join(' ')} service changes</span>` : '';
    const more = `<span class="ev-sub"><button type="button" class="al-map" data-cityevent="${esc(e.id)}">Route map</button>${e.source ? ` <a class="alt-map" href="${esc(e.source.url)}" target="_blank" rel="noopener">${esc(e.source.label)}&nbsp;↗&#xFE0E;</a>` : ''}</span>`;
    // One short line, the rest folded (it sits above the trains on a phone).
    const which = [e.buses.length ? 'buses' : '', e.lines.length ? 'subway' : ''].filter(Boolean).join(', ');
    // Minimized (owner, Nov 26): one slim line that opens it again; remembered per event.
    if (evMin.has(e.id)) return `<button type="button" class="ev-note city ev-min" data-evmin="${esc(e.id)}" aria-expanded="false">${EVENT_ICON}<span><b>${esc(e.title)}</b>, ${nowS < e.startS ? esc(dayTime(e.startS, nowS)) : nowS < e.endS ? 'happening now' : 'just ended'}</span><span class="ev-open">Show</span></button>`;
    return `<div class="ev-note city">${EVENT_ICON}<div><p><b>${esc(e.title)}</b>, ${when}. ${here}</p><details class="ev-more" data-k="ev-${esc(e.id)}"><summary>Details${which ? `, ${which}` : ''} and route map</summary><p>${e.note ? `${esc(e.note)} ` : ''}${e.routeText ? `Route: ${esc(e.routeText)}. ` : ''}${esc(e.closures || '')}${buses}${lines}${checkHtml(e, nowS)}${more}</p></details></div><button type="button" class="ev-hide" data-evmin="${esc(e.id)}" aria-expanded="true" aria-label="Minimize ${esc(e.title)}" title="Minimize">–</button></div>`;
  }).join('');
}
async function openCityEvent(id) {
  const e = cityEvents.find((x) => x.id === id);
  if (!e) return;
  changeOpen = { id: `city-${id}`, view: 1 };
  $('chg-kind').textContent = `Near ${HUB.short}`;
  $('chg-h').textContent = e.title;
  $('chg-top').innerHTML = `<p class="cm-sum">${esc(e.routeText || '')}. The star is ${esc(HUB.name)}.</p>`;
  $('chg-below').innerHTML = e.buses.length ? `<p class="cm-sum">Buses at ${esc(HUB.short)} with changes: ${e.buses.map(busBadge).join(' ')}</p>` : '';
  openSheet();
  const box = $('chg-map');
  box.hidden = false;
  try {
    const Lf = await loadLeaflet();
    if (!changeOpen || changeOpen.id !== `city-${id}`) return;
    if (changeMap) changeMap.remove();
    changeMap = Lf.map(box, nycMap({ zoomSnap: 0.25, scrollWheelZoom: false }));
    Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'cm-tiles', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors' }).addTo(changeMap);
    Lf.polyline(e.route, { color: '#d4512b', weight: 7, opacity: 0.85 }).addTo(changeMap);
    Lf.marker(HUB.ll, { interactive: false, icon: Lf.divIcon({ className: '', iconSize: [0, 0], html: '<div class="hub-star" aria-label="This station">★</div>' }) }).addTo(changeMap);
    changeMap.fitBounds(Lf.latLngBounds([HUB.ll, ...e.route]).pad(0.15));
  } catch { box.hidden = true; }
}
document.addEventListener('click', (ev) => { const b = ev.target.closest('[data-cityevent]'); if (b) openCityEvent(b.dataset.cityevent); });
loadCityEvents();
setInterval(loadCityEvents, 30 * 60000);

// ---------- live MTA bus alerts for the hub's bus routes (owner, Nov 26) ----------
// The MTA's bus service alerts (detours, closed stops, parades), for the routes
// in the hub's bus panel: in effect now, or starting within 48 hours.
const BUS_ALERTS_URL = 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fbus-alerts.json';
let busAlerts = [];
const busRouteName = (id) => String(id).replace(/\+$/, '-SBS'); // the MTA's "M34+" is the M34-SBS
const alertText = (t) => { const tr = (t && t.translation) || []; return (tr.find((x) => x.language === 'en') || tr.find((x) => !/html/.test(x.language || '')) || {}).text || ''; };
// Corners a text names: "3rd Ave at E 42nd St", "9th Ave/W 40th St", "W 34 St at 8 Av".
const AVE = /\b(?:(\d+)(?:st|nd|rd|th)?|([a-z]+))\s+av(?:e|enue)?\b|\b(broadway)\b/gi;
const STREET = /\b(?:[EW]\.?\s+)?(?:(\d+)(?:st|nd|rd|th)?|([A-Z][a-z]+))\s+[Ss]t(?:reet)?\b/g;
const cornersIn = (text) => ({ aves: [...String(text).matchAll(AVE)].map((m) => (m[1] || m[2] || m[3]).toLowerCase()), sts: [...String(text).matchAll(STREET)].map((m) => (m[1] ? +m[1] : m[2].toLowerCase())) });
// An alert about particular stops ("stop on 3rd Ave at E 42nd St has been
// moved") counts only when it names one of the hub's own stops (same avenue,
// within a block); route-wide ones (detours, schedules, the parade) always do.
function aboutHubStop(head) {
  if (!/\bstops?\b/i.test(head)) return true;
  const c = cornersIn(head);
  if (!c.aves.length && !c.sts.length) return true; // names no place: about the route
  const near = (x, y) => (typeof x === 'number' && typeof y === 'number' ? Math.abs(x - y) <= 1 : x === y);
  return (HUB.busStops || []).some((b) => { const h = cornersIn(b.where); return h.aves.some((a) => c.aves.includes(a)) && h.sts.some((x) => c.sts.some((y) => near(x, y))); });
}
// A notice's own map (Dec 22, "show where a detoured bus goes"; on the boards'
// own bus alerts since Dec 25): the MTA links each detour's map, a picture on its
// alerts file server, from the notice ("See detour map"). Neither the alerts feed
// nor Bus Time gives the detour's streets as a line to draw (HANDOFF.md, Dec 22).
// The link is kept only when it's an image or PDF there, or the MTA site's own
// page for a picture it calls a map ("See a map of the detoured route.",
// mta.info/image/219711), over https.
const WT_NOTE_MAP_HOST = /^(alerts\.)?files\.mta\.info$/;
function wtNoteMap(a) {
  for (const f of [a.description_text, a.header_text]) {
    for (const tr of (f && f.translation) || []) {
      if (!/html/.test(tr.language || '')) continue;
      for (const m of String(tr.text || '').matchAll(/href\s*=\s*["']([^"']{10,400})["'][^>]*>?([^<]{0,120})/gi)) {
        try {
          const u = new URL(m[1].replace(/&amp;/g, '&'));
          const file = WT_NOTE_MAP_HOST.test(u.hostname) && /\.(png|jpe?g|gif|webp|pdf)$/i.test(u.pathname);
          const page = /^(www\.|new\.)?mta\.info$/.test(u.hostname) && /^\/(image|map|document)\/\d+$/.test(u.pathname) && /\bmap\b/i.test(m[2]);
          if (u.protocol === 'https:' && (file || page)) return u.href;
        } catch {}
      }
    }
  }
  return '';
}
const noteMapLink = (n) => (n.map ? `<a class="wt-note-map" href="${esc(n.map)}" target="_blank" rel="noopener">${n.detour ? 'Detour map' : 'Map'} (MTA)<span class="sr">, opens in a new tab</span></a>` : '');
function loadBusAlerts() {
  if (!HUB_BUS_LINES.length) return;
  fetch(BUS_ALERTS_URL).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
    if (!d) return;
    const nowS = Date.now() / 1000;
    busAlerts = (d.entity || []).map((x) => {
      const a = x.alert || {};
      const routes = [...new Set((a.informed_entity || []).map((ie) => ie.route_id && busRouteName(ie.route_id)).filter(Boolean))];
      // (The feed's route ids are upper case: "BXM2" is the board's BxM2.)
      const mine = HUB_BUS_LINES.filter((l) => routes.includes(l) || routes.includes(l.toUpperCase()));
      const per = (a.active_period || []).map((p) => ({ start: +p.start || 0, end: +p.end || Infinity })).filter((p) => p.end > nowS).sort((p, q) => p.start - q.start)[0];
      const head = alertText(a.header_text), desc = alertText(a.description_text);
      return { id: x.id, mine, start: per && per.start, end: per && per.end, head, desc, map: wtNoteMap(a), detour: /detour/i.test(`${(a['transit_realtime.mercury_alert'] || {}).alert_type} ${head} ${desc}`) };
    }).filter((a) => a.mine.length && a.start !== undefined && a.start <= nowS + 48 * 3600 && a.head && aboutHubStop(a.head))
      .sort((p, q) => (p.start > nowS) - (q.start > nowS) || p.start - q.start);
    renderHubBuses();
    if (board && board.notices) renderAlertsTab();
  });
}
function busAlertWhen(a, nowS = Date.now() / 1000) {
  const open = !isFinite(a.end) || a.end - nowS > 90 * 86400; // the MTA's far-off placeholder end dates
  const until = open ? 'until further notice' : `until ${dayTime(a.end, nowS)}`;
  if (open && a.start > nowS) return `From ${dayTime(a.start, nowS)}`;
  return a.start <= nowS ? `Now, ${until}` : `${dayTime(a.start, nowS)} ${isFinite(a.end) ? `to ${dayTime(a.end, nowS)}` : 'on'}`;
}
function busAlertsHtml(cls = 'bus-al') {
  // (The summary's badges are text: links inside it would be a control inside a control.
  // The links to each route's map and schedule are inside, under the details.)
  return busAlerts.map((a) => `<details class="${cls}" data-k="bal-${esc(a.id)}" data-nid="bus-${esc(a.id)}"><summary><span class="bus-al-lines">${a.mine.map(busBadgeText).join(' ')}</span><span class="bus-al-h">${esc(a.head)}<small>${esc(busAlertWhen(a))}${a.map ? ` · ${a.detour ? 'detour map' : 'map'}` : ''}</small></span></summary>${a.map ? `<p class="bus-al-map">${noteMapLink(a)}</p>` : ''}${a.desc ? `<p>${esc(a.desc).replace(/\n+/g, '<br>')}</p>` : ''}<p class="bus-al-maps">Route map and schedule: ${a.mine.map(busBadge).join(' ')}</p></details>`).join('');
}
const busChanged = (ln, nowS = Date.now() / 1000) => busAlerts.some((a) => a.start <= nowS && a.mine.includes(ln));
loadBusAlerts();
setInterval(loadBusAlerts, 5 * 60000);

// ---------- every bus company at the terminal (owner, Nov 26: "I want them all to be listed") ----------
// docs/pabt-carriers.json: the Port Authority's own list, and where the board's
// times for each come from (live, a published schedule, or none found).
const CARRIER_TAG = { live: ['Live', 'tag-live'], scheduled: ['Scheduled', 'tag-sched'], none: ['Check with the company', 'tag-none'] };
function renderCarriers() {
  const box = $('pabt-carriers');
  if (!box) return;
  fetch('pabt-carriers.json').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
    if (!d) { box.innerHTML = '<p class="empty">The list of companies didn’t load.</p>'; return; }
    box.innerHTML = `<ul class="carriers">${d.carriers.map((c) => {
      const [t, cls] = CARRIER_TAG[c.data] || CARRIER_TAG.none;
      const web = c.web ? `<a href="https://${esc(c.web)}" target="_blank" rel="noopener">${esc(c.web.replace(/^www\./, '').split('/')[0])} ↗&#xFE0E;</a>` : '';
      const tel = c.phone ? `<a href="tel:${esc(c.phone.replace(/[^0-9+]/g, ''))}">${esc(c.phone)}</a>` : '';
      return `<li><div class="c-top"><b>${esc(c.name)}</b><span class="tagx ${cls}">${t}</span></div>${c.gates ? `<span class="c-note">${esc(c.gates)}</span>` : ''}<span class="c-links">${[web, tel].filter(Boolean).join(' · ')}</span></li>`;
    }).join('')}</ul><p class="cm-live">From the <a href="${esc(d.source)}" target="_blank" rel="noopener">Port Authority’s list of carriers</a>. “Scheduled” times are each company’s published timetable.</p>`;
  });
}
renderCarriers();
// Holidays at the terminal (owner, Dec 25, the warning Where to has): ShortLine,
// Rockland Coaches, Suburban Transit and Community Coach list an ordinary
// weekday's buses on one. Found from their timetable file (where.js
// wtCoHolidayBlind, loaded only when a listed bus is on a holiday), so it stops
// by itself once a file has the holidays. Each of their rows says the bus may
// not run, and a note above the list says why.
const coBlind = new Map(); // "ShortLine|2026-12-25" -> true or false
function coHolidayBlind(r) {
  if (!r.co || !r.svcDay || !subwayHoliday(r.svcDay) || typeof wtCoHolidayBlind !== 'function') return false;
  if (wtCoachTT === undefined) { if (!wtCoachLoading) wtLoadCoach().then(() => { if (board) render(); }); return false; }
  const k = `${r.co}|${r.svcDay}`;
  if (!coBlind.has(k)) coBlind.set(k, wtCoHolidayBlind(wtCoachTT, r.co, r.svcDay));
  return coBlind.get(k);
}
const coHolidayHtml = (r) => (view === 'departures' && r.tone !== 'departed' && coHolidayBlind(r) ? `<div class="pills"><span class="late-pill warn-pill co-hol">${WARN_IC}Holiday: may not run</span></div>` : '');
function coHolidayNote() {
  if (!HUB.busTerminal) return '';
  const rows = ((board && board.departures) || []).filter(coHolidayBlind);
  if (!rows.length) return '';
  const cos = [...new Set(rows.map((r) => r.co))].sort();
  const day = new Date(`${rows[0].svcDay}T12:00:00Z`).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long' });
  const names = cos.length > 1 ? `${cos.slice(0, -1).join(', ')} and ${cos[cos.length - 1]}` : cos[0];
  return `<b>Holiday:</b> the timetable${cos.length > 1 ? 's' : ''} from ${esc(names)} list${cos.length > 1 ? '' : 's'} ordinary ${esc(day)} buses, so the ones below may not run. Check with the company before you go.`;
}
// Redraws keep folded sections the reader opened (data-k) open.
function setKeepOpen(el, html) {
  const open = new Set([...el.querySelectorAll('details[open][data-k]')].map((d) => d.dataset.k));
  if (!setHTML(el, html)) return; // (unchanged: nothing touched, open sections stay open)
  if (open.size) el.querySelectorAll('details[data-k]').forEach((d) => { if (open.has(d.dataset.k)) d.open = true; });
}
// A venue board's own schedule (Dec 8): the games and shows coming up in the
// building, from the same sources as the crowd warnings (the leagues' schedules,
// the owner's list, Ticketmaster once its key is set). Three weeks ahead at most.
function venueScheduleHtml(nowS = Date.now() / 1000) {
  if (!HUB.venue) return '';
  const v = HUB.venue;
  const list = stationEvents.filter((e) => v.here.test(e.venue || '')).map((e) => ({ ...e, startS: Date.parse(e.start) / 1000 }))
    .filter((e) => e.startS + (EVENT_MIN[e.kind] || 180) * 60 > nowS).slice(0, 6);
  const day = (t) => new Date(t * 1000).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'short', month: 'short', day: 'numeric' });
  const today = day(nowS), tomorrow = day(nowS + 86400);
  const when = (t) => { const d = day(t); return d === today ? 'Today' : d === tomorrow ? 'Tomorrow' : d; };
  const rows = list.map((e) => `<li${when(e.startS) === 'Today' ? ' class="vs-today"' : ''}><span class="vs-when"><b>${esc(when(e.startS))}</b> ${esc(hm(e.startS).replace(':00 ', ' '))}</span><span class="vs-what">${esc(e.title)}</span></li>`).join('');
  const none = v.eventOnly
    ? `Nothing listed at ${esc(v.name)} in the next three weeks. Trains here run only for events.`
    : `Nothing listed at ${esc(v.name)} in the next three weeks.`;
  return `<section class="venue-sched" aria-label="Coming up at ${esc(v.name)}"><h2 class="vs-h">Coming up at ${esc(v.name)}</h2>${rows ? `<ol class="vs-list">${rows}</ol>` : `<p class="vs-none">${none}</p>`}<p class="vs-src">${esc(v.src || 'Games from the leagues’ own schedules; concerts and shows aren’t all listed yet.')}</p></section>`;
}
function renderEvents() {
  // (The heading's kicker: Prudential Center on a day with something on there, hub.js kickerEvent.)
  if (HUB.kickerEvent && typeof swKicker === 'function') { const k = document.querySelector('.mast-kicker'), want = swKicker(HUB); if (k && k.textContent !== want) k.textContent = want; }
  const el = $('events-note');
  if (el) setKeepOpen(el, eventsHtml());
  const vs = $('venue-sched');
  if (vs) setKeepOpen(vs, venueScheduleHtml());
  if (board && board.notices) renderAlertsTab();
}
loadEvents();
setInterval(() => { loadEvents(); renderEvents(); }, 60000);

// Phones: every notice on its own tab, by where it applies, with a count on
// the tab. (Computers keep the strips above the trains and in the subway panel.)
function renderAlertsTab() {
  const rail = board.notices.rail || [], subway = board.notices.subway || [];
  const card = (n) => {
    const map = typeof changeModel === 'function' && (mapNotice(n) || lirrModel(n) || pathModel(n) || delayModel(n)) ? `<button type="button" class="al-map" data-change="${esc(n.id)}">See map</button>` : '';
    const opts = optionsBtn(n);
    return `<div class="al-card${n.urgent ? ' urgent' : ''}" data-nid="${esc(n.id)}"><span class="who">${noticeWho(n)}</span><p><span class="kind">${esc(friendlyType(n.type))}</span>${noticeFull(n)}${map || opts ? `<br>${map}${opts}` : ''}</p></div>`;
  };
  const group = (title, list, none) => `<h2 class="al-h">${title}</h2>${list.length ? list.map(card).join('') : `<p class="al-none">${none}</p>`}`;
  const ev = eventsHtml();
  const lifts = elevatorsHtml({ list: true });
  const railNames = HUB.rails.map((c) => CARRIERS[c]);
  setKeepOpen($('alerts'), (ev ? `<h2 class="al-h">Events</h2>${ev}` : '') + lirrAltHtml() + njtAltHtml() + (railNames.length ? group(`Trains at ${HUB.short}`, rail, `No notices for ${railNames.length > 1 ? `${railNames.slice(0, -1).join(', ')}${railNames.length > 2 ? ',' : ''} or ` : ''}${railNames[railNames.length - 1]} right now.`) : '') // (subway-only boards have no railroads: owner, Dec 7, "No notices for or undefined" at Jay St)
    + group('Subway', subway, `No subway notices for the lines at ${HUB.short} right now.`)
    + (HUB.path ? group('PATH', board.notices.path || [], 'No PATH alerts right now.') : '')
    // Ferry advisories with the other alerts (owner, Dec 7: "Ferry service advisories should be under the normal tab").
    + (HUB.ferries && typeof ferryAlertsHere === 'function' ? `<h2 class="al-h">Ferries</h2>${ferryAlertsHere().length ? ferryAlertsHere().map((a) => `<div class="al-card"><span class="who"><span class="ferry-who">NYC Ferry</span></span><p><span class="kind">Service advisory</span>${esc(a.header || a.text)}${a.header && a.text && a.text !== a.header ? `<br><small>${esc(a.text)}</small>` : ''}</p></div>`).join('') : '<p class="al-none">No NYC Ferry advisories for Battery Park City right now. (NY Waterway publishes none.)</p>'}` : '')
    + (NJT_BUS_BOARD ? group('NJ Transit buses', njtBusNoticesHere(), `No NJ Transit alerts for the buses at ${esc(HUB.short)} right now.`) : '')
    + (HUB_BUS_LINES.length ? `<h2 class="al-h">Buses</h2>${busAlerts.length ? busAlertsHtml('bus-al al-bus') : `<p class="al-none">No MTA alerts for the buses at ${esc(HUB.short)} right now.</p>`}` : '')
    + `<h2 class="al-h">Elevators and escalators</h2>${lifts || (ENE_NAMES.length ? `<p class="al-none">All elevators and escalators at ${esc(ENE_NAMES.join(' and '))} are working, per the MTA.</p>` : `<p class="al-none">The MTA lists no elevators or escalators at the ${esc(HUB.short)} subway station.</p>`)}`);
  const n = rail.length + subway.length + (board.notices.path || []).length + (NJT_BUS_BOARD ? njtBusNoticesHere().length : 0) + (HUB.ferries && typeof ferryAlertsHere === 'function' ? ferryAlertsHere().length : 0) + eventsNow(Date.now() / 1000).length + cityEventsNow(Date.now() / 1000).length + busAlerts.length + eneOut.length;
  $('alerts-count').textContent = n ? String(n) : '';
}
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!d.classList || !d.classList.contains('al-strip')) return;
  try { d.open ? sessionStorage.setItem('opened-' + d.dataset.where, d.dataset.sig) : sessionStorage.removeItem('opened-' + d.dataset.where); } catch {}
}, true);

function renderNotices() {
  if (!board) return;
  const s = board.sources, out = [];
  // No signal, with the times from earlier on screen (refresh, "nothingLoaded").
  if (failed && lastGood && hasTimes(board)) out.push(`<b>No connection.</b> Showing the times from ${savedWhen(lastGood)}. Trains may have changed since; trying again.`);
  // Not connected yet: a one-line note at the bottom of the page, not a banner.
  $('njt-note').textContent = s.njt.needsServer || s.njt.needsLogin ? 'NJ Transit data not yet available.' : '';
  if (s.njt.error) out.push('NJ Transit data didn’t load. The NJ Transit trains shown may not be real time.');
  else if (s.njt.staleSince) out.push(`NJ Transit times are from ${Math.max(1, Math.round((Date.now() / 1000 - s.njt.staleSince) / 60))} min ago and may not be real time. Confirm on the station screens.`);
  for (const k of ['lirr', 'amtrak', 'mnr']) if (s[k] && s[k].error) out.push(`${CARRIERS[k]} data didn’t load${plainError(s[k].error)}. Showing the last trains received.`);
  if (s.subway.error) out.push('Subway times didn’t load. Showing the last times received.');
  if (s.njtbus && s.njtbus.error) out.push('NJ Transit bus times didn’t load. Showing other companies’ schedules.');
  if (s.buses && s.buses.error) out.push('Other bus companies’ schedules didn’t load.');
  const hol = coHolidayNote();
  if (hol) out.push(hol);
  setHTML($('notices'), out.map((m) => `<p>${m}</p>`).join(''));
}

// When the times on screen are from (the plan's item 15): "6:12 AM, 25 min ago".
function savedWhen(ms) {
  const t = clock(ms / 1000), mins = Math.round((Date.now() - ms) / 60000);
  return `${t.hm} ${t.ap}${mins >= 1 ? `, ${mins < 120 ? `${mins} min` : `${Math.round(mins / 60)} hours`} ago` : ''}`;
}
function renderStamp() {
  const el = $('updated');
  // Opened with the times saved last time, the live ones on their way.
  if (restoredAt && !failed) { el.className = 'stale'; el.textContent = `Showing the times from ${savedWhen(restoredAt)}. Getting live times…`; return; }
  if (!lastGood) { el.textContent = failed ? 'Can’t reach the train feeds. Trying again.' : 'Connecting…'; return; }
  const age = Math.round((Date.now() - lastGood) / 1000);
  el.className = failed || age > 60 ? 'stale' : '';
  el.textContent = failed || age > 60
    ? `Can’t reach the train feeds. Last updated ${Math.round(age / 60) || 1} min ago, so this information may not be real time.`
    : `Updated ${age < 5 ? 'just now' : age + ' seconds ago'}.`;
}

// The bus panel is showing: the Buses tab (phones), or the side panel switched to Buses (computers).
// Every board opens on Subway (owner, Nov 26: "default view to be subway not
// busses"); Buses is a tap away and isn't remembered between visits.
let side = 'subway';
try { localStorage.removeItem('sidePanel'); } catch {}
if (HUB.layout === 'subway' || (HUB.noSubway && !HUB.path) || HUB.pathMain) side = 'buses'; // (Secaucus: buses only; Harrison: PATH is the main list)
document.body.dataset.side = side;
const WIDE = matchMedia('(min-width: 961px)');
const busesShown = () => view === 'buses' || (WIDE.matches && side === 'buses') || (WIDE.matches && HUB.layout === 'subway') || (WIDE.matches && HUB.mergeSide && document.body.classList.contains('side-main'));
function setSide(x) {
  side = x; document.body.dataset.side = side;
  setPressed('.side-switch', 'side', side);
  if (busesShown()) { renderBuses(); renderHubBuses(); }
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-side]'); if (b) setSide(b.dataset.side); });
setPressed('.side-switch', 'side', side);
// Computers: the side panel can be the main board, and either side can be
// hidden for a full-width view (owner, Nov 26: "double tap subway and have it
// swap rail and subway"; "a way to minimize the side tab all together").
// Remembered on this device. Phones keep their tabs.
// Each board keeps its own (owner, Nov 26: Subway full screen at Penn made Times
// Square open on its buses). A subway hub (Times Square) always opens with the
// subway as the main board: buses as main is never remembered there.
let sideMain = false, panelOff = false;
const deskKey = (k) => `${k === 'main' ? 'sideMain' : 'panelOff'}:${HUB.id}`;
try {
  sideMain = HUB.layout !== 'subway' && localStorage.getItem(deskKey('main')) === '1';
  panelOff = localStorage.getItem(deskKey('off')) === '1';
  localStorage.removeItem('sideMain'); localStorage.removeItem('panelOff'); // the old shared settings
} catch {}
// (St. George: the Staten Island Railway is "Trains", hub.js mainLabel.)
const mainName = () => (HUB.layout === 'subway' && HUB.mainLabel !== 'trains' ? 'Subway' : (HUB.mainLabel || 'departures').replace(/^./, (c) => c.toUpperCase()));
const sideName = () => (HUB.noSubway ? (HUB.path && side !== 'buses' ? 'PATH' : 'Buses') : HUB.layout === 'subway' ? (HUB.path ? (HUB.ferries ? 'PATH, ferries & buses' : 'PATH & buses') : 'Buses') : (side === 'buses' && !HUB.mergeSide) ? 'Buses' : HUB.mergeSide ? 'Subway & buses' : (HUB.path ? 'Subway & PATH' : 'Subway'));
function applyDeskLayout() {
  document.body.classList.toggle('side-main', sideMain);
  document.body.classList.toggle('panel-off', panelOff);
  document.body.classList.toggle('merge-side', !!HUB.mergeSide);
  document.body.classList.add('stack-dirs'); // (every board: directions stacked, never side by side)
  fitSubCols();
  requestAnimationFrame(() => fitSubZoom());
  // (Deferred: the bus code further down this script is set up by then.)
  setTimeout(() => { if (board && busesShown()) { renderBuses(); renderHubBuses(); } }, 0);
  const swap = document.querySelector('.pt-swap'), hide = document.querySelector('.pt-hide'), back = document.querySelector('.panel-back');
  // What's on the side right now, and what's hidden.
  const onSide = sideMain ? mainName() : sideName();
  if (swap) { swap.setAttribute('aria-pressed', String(sideMain)); swap.title = sideMain ? `Put ${mainName()} back as the main board` : `Make ${sideName()} the main board (double-click its tab for full screen)`; swap.querySelector('span').textContent = sideMain ? `${mainName()} to main` : 'Make main'; }
  if (hide) { hide.title = `Hide ${onSide} for a full-width ${sideMain ? sideName() : mainName()}`; hide.querySelector('span').textContent = `Hide ${onSide}`; }
  if (back) {
    back.hidden = !panelOff; back.querySelector('span').textContent = `Show ${onSide}`;
    // Not floating over the board (owner, Nov 26: it covered the PATH times):
    // with the side panel as the main board, next to its other buttons; with the
    // trains full width, in the row with "Side by side".
    const home = sideMain ? document.querySelector('.panel-tools') : (document.querySelector('.trip-bar') || document.querySelector('.layout'));
    if (home && back.parentElement !== home) home.append(back);
  }
  // The bus map and lists size themselves to their box.
  setTimeout(() => window.dispatchEvent(new Event('resize')), 50);
}
// Subway as the full-screen board: each station one card in its own column,
// directions stacked like Times Square (owner, Nov 26: "no side by side at all
// for subways"), then PATH;
// a fixed order, so a refresh never moves anything (owner: Penn "moving around
// and flashing when it refreshes"). --sub-cols is the number of 18rem tracks
// (18rem each, a card one per direction; stacked: 24rem, one per card); with the trains showing, as many as fit.
function fitSubCols() {
  const box = document.querySelector('aside.subway');
  const b = document.body;
  if (!box || !b.classList.contains('side-main') || b.classList.contains('merge-side')) return;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const n = (box.querySelectorAll('#subway > .stn').length) + (box.querySelector('.path-part') ? 1 : 0);
  const tw = 25; // a 24rem track and its gap, in rem
  const fit = Math.max(1, Math.floor((box.clientWidth - 2.2 * rem + rem) / (tw * rem)));
  b.style.setProperty('--sub-cols', b.classList.contains('panel-off') ? Math.max(1, n) : Math.min(fit, Math.max(1, n)));
}
addEventListener('resize', fitSubCols);
// Full screen (trains hidden): every line on the screen without scrolling
// (owner, Nov 26). Shrink the subway a little when needed (down to 75%); the
// smaller it is, the more side-panel-width columns fit, so the size and the
// number of columns are chosen together, largest size that fits first.
// Port Authority: the subway part only (the bus list beside it can scroll).
const tsqFit = { key: '', z: 1 };
// A subway hub full screen on a computer (owner, Dec 1: "rework the full screen
// non multi board view to fit them all in"): each direction of each platform is
// its own card, the cards flow down N columns in station order, and the whole
// subway part is zoomed so every line is on the screen. Sized once per window
// width + layout (never per refresh: re-sizing on every refresh made Safari on
// the iPad scroll around, Nov 26). A refresh keeps the same columns and only
// steps the size down if the lines no longer fit. Not in the side-by-side page
// (its frames are sized by split.html) and not on phones.
const FIT_MIN = 0.6;
// Scaled as a picture (transform), not with CSS zoom: Safari on the iPad zoomed the
// boxes and icons but not the text, so names wrapped, times ran into the next card
// and the icons looked too small (owner's iPad, Dec 1). The part is laid out at
// 1/z of the width, then scaled down to fit; the space it no longer takes below is
// given back with a negative bottom margin.
function fitScale(box, z) {
  if (box.style.zoom) box.style.zoom = '';
  if (z == null || z >= 0.999) {
    delete box.dataset.scale;
    box.style.transform = box.style.transformOrigin = box.style.width = box.style.marginBottom = '';
    return;
  }
  box.dataset.scale = z.toFixed(2);
  box.style.transformOrigin = '0 0';
  box.style.transform = `scale(${z.toFixed(2)})`;
  box.style.width = `${(100 / z).toFixed(3)}%`;
  box.style.marginBottom = `${Math.round(-box.offsetHeight * (1 - z))}px`;
}
const fitScaleOf = (box) => parseFloat(box.dataset.scale) || 1;
function fitPlatsFull() {
  const b = document.body, box = document.querySelector('.main-sub'), pl = document.querySelector('#subway .plats');
  const on = HUB.layout === 'subway' && WIDE.matches && window.self === window.top && b.dataset.view !== 'buses' && b.dataset.view !== 'path' && b.dataset.view !== 'alerts';
  b.classList.toggle('sub-fit', on);
  if (!box) return;
  if (!on || !pl) { fitScale(box, null); delete box.dataset.fit; return; }
  if (!pl.classList.contains('fit')) {
    // One card per direction (the line bullets and name repeated on each).
    const items = [];
    pl.querySelectorAll('section.stn').forEach((sec) => {
      const dirs = [...sec.querySelectorAll(':scope > .dir')];
      if (dirs.length < 2) { sec.dataset.fk = dirs[0] ? dirs[0].dataset.k : sec.getAttribute('aria-label'); items.push(sec); return; }
      const head = sec.querySelector(':scope > .stn-lines');
      dirs.forEach((d, i) => {
        const c = i ? sec.cloneNode(false) : sec;
        if (i) { if (head) c.append(head.cloneNode(true)); c.append(d); c.classList.add('dir-more'); }
        c.dataset.fk = d.dataset.k;
        items.push(c);
      });
    });
    pl.classList.add('fit');
    pl._items = items;
  }
  const items = pl._items || [];
  if (!items.length) return;
  const place = (groups) => {
    pl.style.setProperty('--fcols', groups.length);
    pl.replaceChildren(...groups.map((g) => { const c = document.createElement('div'); c.className = 'pcol'; c.append(...g); return c; }));
  };
  const bottom = () => Math.max(...items.map((x) => x.getBoundingClientRect().bottom)) + scrollY;
  const fits = () => bottom() <= innerHeight - 10;
  const key = `${innerWidth}|${b.classList.contains('panel-off')}|${b.classList.contains('side-main')}|${flipMode}`;
  let saved = null;
  try { saved = box.dataset.fit === key ? JSON.parse(box.dataset.fitCols) : null; } catch {}
  if (saved && items.every((x) => saved[x.dataset.fk] != null)) {
    // A refresh: the same columns; smaller only if they no longer fit.
    const n = Math.max(...Object.values(saved)) + 1;
    place(Array.from({ length: n }, (_, i) => items.filter((x) => saved[x.dataset.fk] === i)));
    let z = fitScaleOf(box);
    fitScale(box, z);
    while (!fits() && z > FIT_MIN + 0.01) { z -= 0.05; fitScale(box, z); }
    return;
  }
  // A new layout: the largest size (then the fewest columns) where everything fits.
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const split = (n) => {
    // Contiguous groups (station order down each column), the tallest as short as possible.
    place(Array.from({ length: n }, (_, i) => items.filter((_x, j) => j % n === i)));
    const h = items.map((x) => x.getBoundingClientRect().height + 0.75 * rem);
    const k = h.length, pre = [0];
    h.forEach((v) => pre.push(pre[pre.length - 1] + v));
    const best = Array.from({ length: n + 1 }, () => Array(k + 1).fill(Infinity)), cut = Array.from({ length: n + 1 }, () => Array(k + 1).fill(0));
    best[0][0] = 0;
    for (let g = 1; g <= n; g++) for (let j = 1; j <= k; j++) for (let i = g - 1; i < j; i++) {
      const v = Math.max(best[g - 1][i], pre[j] - pre[i]);
      if (v < best[g][j]) { best[g][j] = v; cut[g][j] = i; }
    }
    const groups = []; let j = k;
    for (let g = n; g >= 1; g--) { const i = cut[g][j]; groups.unshift(items.slice(i, j)); j = i; }
    place(groups.filter((x) => x.length));
  };
  let pick = null;
  // (At least three columns, or one per card where there are fewer: 23 St has
  // one platform, two cards.)
  for (let z = 1; z >= FIT_MIN - 0.001 && !pick; z -= 0.05) {
    fitScale(box, z);
    for (let n = Math.min(3, items.length); n <= Math.min(6, items.length); n++) {
      if (pl.clientWidth / n < 16.5 * rem) break; // columns no narrower than a phone screen's text
      split(n);
      if (fits()) { pick = { z, n }; break; }
    }
  }
  if (!pick) {
    // Nothing fits even at the smallest size: the smallest size, the columns that come closest.
    fitScale(box, FIT_MIN);
    let bestN = Math.min(3, items.length), bestB = Infinity;
    for (let n = bestN; n <= Math.min(6, items.length); n++) { if (pl.clientWidth / n < 16.5 * rem) break; split(n); const v = bottom(); if (v < bestB) { bestB = v; bestN = n; } }
    split(bestN);
  }
  fitScale(box, fitScaleOf(box));
  const cols = {};
  [...pl.children].forEach((c, i) => c.querySelectorAll(':scope > section.stn').forEach((x) => { cols[x.dataset.fk] = i; }));
  box.dataset.fit = key; box.dataset.fitCols = JSON.stringify(cols);
}
function fitSubZoom() {
  const b = document.body, merge = b.classList.contains('merge-side');
  // A subway hub (Times Square): the subway is always the main board on a
  // computer, so it always fits its platforms on the screen (owner, Nov 26: in
  // the 2-board view the 7 sat below the screen), in its fixed columns, down to 80%.
  // A subway hub (Times Square): no shrink-to-fit at all. Re-applying a size
  // on every refresh made Safari on the iPad scroll the page around (owner,
  // Nov 26: only Times Square did it). The board scrolls instead.
  if (HUB.layout === 'subway') {
    const plats = document.querySelector('.main-sub .plats');
    if (plats && plats.style.zoom) plats.style.zoom = '';
    fitPlatsFull();
    return;
  }
  const el = document.querySelector('aside.subway .sub-part'), box = document.querySelector('aside.subway');
  if (!el || !box) return;
  if (!(WIDE.matches && b.classList.contains('side-main') && b.classList.contains('panel-off'))) { if (el.style.zoom) el.style.zoom = ''; fitSubCols(); return; }
  fitSubCols();
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const lines = () => Math.max(...[...el.querySelectorAll('#subway > .stn, #path')].map((x) => x.getBoundingClientRect().bottom), 0) + window.scrollY;
  const fits = () => lines() <= innerHeight - 12;
  // A data refresh: keep the size unless the lines no longer fit (then step down).
  // A new layout or window size: the largest size that fits, from the top.
  let z = parseFloat(el.style.zoom) || 1;
  if (!el.dataset.sized || el.dataset.sized !== `${innerWidth}|${b.className}`) {
    el.dataset.sized = `${innerWidth}|${b.className}`;
    // Start no larger than lets every column fit across.
    const n = parseInt(getComputedStyle(b).getPropertyValue('--sub-cols'), 10) || 1;
    z = merge ? 1 : Math.min(1, (box.clientWidth - 2.2 * rem + rem) / (n * 25 * rem));
    z = Math.max(merge ? 0.75 : 0.7, Math.floor(z * 20) / 20);
    el.style.zoom = z.toFixed(2);
  }
  while (!fits() && z > (merge ? 0.76 : 0.71)) { z -= 0.05; el.style.zoom = z.toFixed(2); }
}
addEventListener('resize', () => fitSubZoom());
function setDesk(k, v) {
  if (k === 'main') sideMain = v; else panelOff = v;
  try { localStorage.setItem(deskKey(k), v ? '1' : '0'); } catch {}
  applyDeskLayout();
}
(function deskTools() {
  const aside = document.querySelector('aside.subway'), layout = document.querySelector('.layout');
  if (!aside || !layout) return;
  const tools = document.createElement('div');
  tools.className = 'panel-tools';
  tools.innerHTML = '<button type="button" class="pt-swap" aria-pressed="false"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h11l-3-3 1.4-1.4L22 8l-5.6 5.4L15 12l3-3H7zm10 10H6l3 3-1.4 1.4L2 16l5.6-5.4L9 12l-3 3h11z" fill="currentColor"/></svg><span>Make main</span></button>'
    + '<button type="button" class="pt-hide"><svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 4h2v16H4zm5.4 7H20v2H9.4l3.3 3.3-1.4 1.4L5.6 12l5.7-5.7 1.4 1.4z" fill="currentColor" transform="rotate(180 12 12)"/></svg><span>Hide</span></button>';
  aside.prepend(tools);
  const back = document.createElement('button');
  back.type = 'button'; back.className = 'panel-back'; back.hidden = true;
  back.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M15.4 7.4 14 6l-6 6 6 6 1.4-1.4L10.8 12z" fill="currentColor"/></svg><span>Show</span>';
  layout.append(back);
  tools.querySelector('.pt-swap').addEventListener('click', () => setDesk('main', !sideMain));
  tools.querySelector('.pt-hide').addEventListener('click', () => setDesk('off', true));
  back.addEventListener('click', () => setDesk('off', false));
  // Double-click a panel tab (Subway, Buses): that becomes the main board, or goes back.
  document.querySelector('.side-switch')?.addEventListener('dblclick', (e) => {
    const b = e.target.closest('[data-side]'); if (!b || !WIDE.matches) return;
    if (side !== b.dataset.side) setSide(b.dataset.side);
    // Straight to full screen, the trains hidden (owner, Nov 26); again: back to both.
    const full = !sideMain;
    setDesk('off', full);
    setDesk('main', full);
  });
  document.querySelector('.side-switch')?.addEventListener('click', () => applyDeskLayout());
  applyDeskLayout();
})();

// Safari doesn't keep the reader's place when the board redraws above them
// (Chrome does: "scroll anchoring"). Times Square, with the subway as its main
// board, redraws under the reader every few seconds (owner, Nov 26: "jumping").
// Before a redraw: the element at the reader's eye line; after: scroll so it
// stays put. (Where the browser already did this, the difference is 0.)
function keepAnchor(fn) {
  return function anchored(...args) {
    if (window.scrollY < 5) return fn.apply(this, args);
    const el = document.elementFromPoint(innerWidth / 2, Math.min(160, innerHeight / 3));
    if (!el || el === document.body || el === document.documentElement || el.closest('dialog, [data-sw]')) return fn.apply(this, args);
    const path = []; let n = el;
    while (n && !n.id && n.parentElement && n !== document.body) { path.unshift([...n.parentElement.children].indexOf(n)); n = n.parentElement; }
    const root = n && n.id, sig = el.tagName + '.' + el.className, top = el.getBoundingClientRect().top;
    const out = fn.apply(this, args);
    let m = root ? document.getElementById(root) : null;
    for (const i of path) m = m && m.children[i];
    if (m && m.tagName + '.' + m.className === sig) {
      const d = m.getBoundingClientRect().top - top;
      if (Math.abs(d) > 1 && Math.abs(d) < innerHeight) window.scrollBy(0, d);
    }
    return out;
  };
}
function render() { renderRail(); renderSubway(); renderPath(); renderFerries(); renderLightRail(); renderNotices(); renderServiceNotices(); renderStamp(); if (busesShown()) renderBuses(); }

// With server.js running, the server gathers everything. On static hosting
// (GitHub Pages) there is no server, so the page reads the feeds itself.
let direct = location.hostname.endsWith('github.io');
async function loadBoard(force) {
  if (!direct) {
    const res = await fetch(force ? 'api/board?force=1' : 'api/board', { cache: 'no-store' }).catch(() => null);
    if (res && res.ok) return res.json();
    if (res && res.status !== 404) throw new Error(res.status);
    direct = true;
  }
  // No server: read PATH's live times through the relay, if one is set up.
  const [path, pa] = window.PENN_RELAY && HUB.path ? await Promise.all([PennFeeds.relayPath(force), PennFeeds.relayPathAlerts(force)]) : [null, null];
  return PennFeeds.board({ force, path: path || undefined, pathAlerts: pa && pa.data ? pa.data : [] });
}

