// Part of the board engine (was docs/app.js; split Dec 1, owner: "make changes safer").
// When trains are disrupted or late: other ways, delay options, last trains, railroad and PATH timetables.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// ---------- NJ Transit disruption: other ways to New Jersey ----------
// Ready-made guides to Newark Penn and Hoboken by PATH, offered when NJ
// Transit trains at Penn are badly delayed or cancelled. The words are the
// board's own (not NJ Transit's data); NJ Transit's notices stay as sent.
const NJT_GUIDES = {
  newark: {
    title: 'To Newark Penn Station by PATH', dest: 'NWK', live: /journal/i, liveLabel: 'Journal Square trains from 33 St',
    state: { 'JSQ-33': 'focus', 'NWK-WTC': 'focus', 'HOB-33': 'faint', 'HOB-WTC': 'faint' },
    marks: { '33S': 'Board a Journal Square train', JSQ: 'Change for Newark', NWK: 'NJ Transit and Amtrak here' },
    steps: [
      'Walk to PATH 33 St (6 Av at 32 St, about 5 min).',
      'Take a Journal Square train (via Hoboken late nights and weekends).',
      'Change at Journal Square for Newark, 2 stops on.',
      'Or: downtown [E] to World Trade Center, then PATH direct to Newark.',
    ],
  },
  hoboken: {
    title: 'To Hoboken Terminal by PATH', dest: 'HOB', live: /hoboken/i, liveLabel: 'Trains to Hoboken from 33 St',
    state: { 'HOB-33': 'focus', 'JSQ-33': 'faint', 'NWK-WTC': 'faint', 'HOB-WTC': 'faint' },
    marks: { '33S': 'Board a Hoboken train', HOB: 'NJ Transit trains here' },
    steps: [
      'Walk to PATH 33 St (6 Av at 32 St, about 5 min).',
      'Take a Hoboken train (late nights and weekends: Journal Square via Hoboken).',
      'NJ Transit trains leave from Hoboken Terminal.',
    ],
  },
};
async function openGuide(key) {
  const g = NJT_GUIDES[key];
  changeOpen = { id: `guide-${key}`, view: 1 };
  $('chg-kind').textContent = 'Other ways to New Jersey';
  $('chg-h').innerHTML = esc(g.title);
  const nowS = Date.now() / 1000;
  const next = ((board && board.path) || []).filter((x) => g.live.test(x.dest || '') && x.time >= nowS - 30).slice(0, 3)
    .map((x) => { const m = Math.max(0, Math.round((x.time - nowS) / 60)); return m ? `${m} min` : 'now'; });
  const other = key === 'newark' ? 'hoboken' : 'newark';
  $('chg-top').innerHTML = `<ol class="cm-steps">${g.steps.map((s) => `<li>${noticeText(s)}</li>`).join('')}</ol>
    ${next.length ? `<p class="cm-sum"><b>${esc(g.liveLabel)}:</b> ${next.join(', ')}</p>` : ''}
    <button type="button" class="cm-back" data-guide="${other}">${other === 'hoboken' ? 'To Hoboken instead' : 'To Newark Penn instead'} →</button>`;
  const d = directionsTo(PP(g.dest), key === 'newark' ? 'Newark Penn Station' : 'Hoboken Terminal');
  const njtNotes = ((board && board.notices && board.notices.rail) || []).filter((n) => n.carrier === 'njt');
  $('chg-below').innerHTML = `<p class="cm-live">PATH charges its own fare. During major disruptions NJ Transit sometimes accepts its tickets on PATH (cross-honoring); check NJ Transit’s notices before you go.</p>
    <p class="cm-live">Directions: <a href="${esc(d.google)}" target="_blank" rel="noopener">Google Maps</a> · <a href="${esc(d.apple)}" target="_blank" rel="noopener">Apple Maps</a></p>
    ${njtNotes.length ? `<h3 class="cm-h">From NJ Transit</h3><div class="cm-mta">${njtNotes.map((n) => `<p>${noticeFull(n)}</p>`).join('')}</div>` : ''}`;
  openSheet();
  try { drawPathMap(await freshMap(), { state: g.state, marks: g.marks, fit: ['33S', g.dest, 'JSQ'] }); } catch (e) { console.warn('guide map:', e); $('chg-map').hidden = true; }
}
// ---------- LIRR: other ways to Long Island when Penn is suspended or badly delayed ----------
const LIRR_GUIDES = {
  gcm: {
    title: 'LIRR from Grand Central Madison', short: 'Grand Central Madison', at: [40.7527, -73.9772], name: 'Grand Central Madison',
    steps: [
      'Some LIRR trains run from Grand Central Madison (Madison Av at 44 St). Check its board before you go.',
      'From Penn: uptown [1] [2] [3] one stop to Times Sq, then the shuttle (about 15 min). Or walk, about 25 min.',
    ],
  },
  woodside: {
    title: 'By the 7 to Woodside', short: '[7] to Woodside', at: [40.7459, -73.9029], name: 'Woodside Station',
    steps: [
      'Take the [7] to 61 St–Woodside from Grand Central, Times Sq (uptown [1] [2] [3] one stop) or 34 St–Hudson Yards (10 min walk west).',
      'LIRR Woodside is right below. Port Washington and most Main Line trains stop there.',
    ],
  },
  jamaica: {
    title: 'By the E to Forest Hills, Kew Gardens or Jamaica', short: '[E] to Forest Hills or Jamaica', at: [40.7003, -73.808], name: 'Jamaica Station', live: 'E',
    steps: [
      'Take a Queens-bound [E] from 34 St–Penn (8 Av side).',
      'Change to the LIRR at Forest Hills–71 Av (about 25 min), Kew Gardens–Union Tpke, or Sutphin Blvd for Jamaica (about 35 min).',
      'All branches except Port Washington stop at Jamaica.',
    ],
  },
};
// The LIRR's notice about Penn, cut to its advice for everyone (no
// branch-by-branch train lists, no "click here").
const lirrPennNotice = () => pennSuspension('lirr') || ((board && board.notices && board.notices.rail) || []).find((n) => n.carrier === 'lirr' && happeningNow(n) && /penn/i.test(n.text) && /delay|suspend/i.test(`${n.type} ${n.text}`));
function lirrAdvice(n) {
  const parts = String((n && n.desc) || '').split(/\n+/).map((x) => x.trim()).filter(Boolean);
  const out = [];
  for (const x of parts) {
    if (/service alerts$|^(east|west)bound|^the \d/i.test(x)) break;
    if (/click here/i.test(x)) continue;
    out.push(x);
  }
  return out;
}
// The MTA's standing map of ways to Long Island when LIRR service at Penn
// is suspended (owner, Nov 2026: a dedicated map, not tonight's only). Shown
// with every LIRR disruption banner and guide; linked, not copied here.
const MTA_LIRR_ALT_MAP = 'https://www.mta.info/image/186211';
const altMapLink = () => `<a class="alt-map" href="${MTA_LIRR_ALT_MAP}" target="_blank" rel="noopener">MTA map of travel alternatives ↗&#xFE0E;</a>`;
function openLirrGuide(key) {
  const g = LIRR_GUIDES[key];
  changeOpen = { id: `lguide-${key}`, view: 1 };
  $('chg-map').hidden = true;
  $('chg-kind').textContent = 'Other ways to Long Island';
  $('chg-h').innerHTML = esc(g.title);
  const nowS = Date.now() / 1000;
  const next = g.live ? ((board && board.subway) || []).filter((x) => x.route === g.live && x.dir === 'N' && x.trains[0] && x.trains[0].stops[0] === 'A28')
    .flatMap((x) => x.trains).filter((t) => t.time >= nowS - 30).sort((a, b) => a.time - b.time).slice(0, 3)
    .map((t) => { const m = Math.max(0, Math.round((t.time - nowS) / 60)); return m ? `${m} min` : 'now'; }) : [];
  const n = lirrPennNotice(), advice = lirrAdvice(n);
  const others = Object.keys(LIRR_GUIDES).filter((k) => k !== key);
  $('chg-top').innerHTML = `<div class="cm-mta">${advice.length ? `<b>From the MTA:</b>${advice.map((x) => `<p>${noticeText(x)}</p>`).join('')}` : ''}${altMapLink()}</div>
    <ol class="cm-steps">${g.steps.map((x) => `<li>${noticeText(x)}</li>`).join('')}</ol>
    ${next.length ? `<p class="cm-sum"><b>Queens-bound ${lineName('E')} trains from Penn:</b> ${next.join(', ')}</p>` : ''}
    <p class="lchips">${others.map((k) => `<button type="button" class="cm-back" data-lguide="${k}">${noticeText(LIRR_GUIDES[k].short)} →</button>`).join(' ')}</p>`;
  const d = directionsTo(g.at, g.name);
  const notes = ((board && board.notices && board.notices.rail) || []).filter((n) => n.carrier === 'lirr' && happeningNow(n));
  const honored = advice.some((x) => /honou?ring LIRR/i.test(x));
  $('chg-below').innerHTML = `${honored ? '' : '<p class="cm-live">The subway charges its own fare unless the MTA says LIRR tickets are accepted (cross-honoring); check the LIRR notices.</p>'}
    <p class="cm-live">Directions: <a href="${esc(d.google)}" target="_blank" rel="noopener">Google Maps</a> · <a href="${esc(d.apple)}" target="_blank" rel="noopener">Apple Maps</a></p>
    ${notes.length ? `<h3 class="cm-h">From the LIRR</h3><div class="cm-mta">${notes.map((n) => `<p>${noticeFull(n)}</p>`).join('')}</div>` : ''}`;
  openSheet();
}
// LIRR service into and out of Penn suspended, or most of the next hour's
// LIRR trains badly late.
function lirrDisrupted() {
  if (!board) return '';
  if (pennSuspension('lirr')) return 'suspended';
  const nowS = Date.now() / 1000;
  const rows = board.departures.filter((r) => r.carrier === 'lirr' && (r.leaves ?? r.time) > nowS - 300 && r.time < nowS + 75 * 60);
  const late = rows.filter((r) => (r.lateMin || 0) >= 15 || (r.leaves ?? r.time) < nowS - 600).length;
  return rows.length >= 4 && late >= 3 && late / rows.length >= 0.4 ? 'delayed' : '';
}
// The banner carries the MTA's own advice (diversions, which subway lines
// take LIRR fares) and its map, then the guides.
const lirrAltHtml = () => {
  if (!IS_PENN) return ''; // the guide is about LIRR service at Penn
  const d = lirrDisrupted();
  if (!d) return '';
  const n = lirrPennNotice(), advice = lirrAdvice(n);
  return `<div class="njt-alt lirr-alt"><p><b>${d === 'suspended' ? 'LIRR service into and out of Penn is suspended.' : 'LIRR trains from Penn are badly delayed.'}</b></p>
  <div class="lirr-advice">${advice.map((x) => `<p>${noticeText(x)}</p>`).join('')}${altMapLink()}</div>
  <p>Other ways to Long Island:</p>
  <div>${Object.keys(LIRR_GUIDES).map((k) => `<button type="button" data-lguide="${k}">${noticeText(LIRR_GUIDES[k].short)}</button>`).join('')}</div></div>`;
};
// Railroad banners for the chosen railroad (all: LIRR first).
const railAltHtml = () => `${carrier === 'all' || carrier === 'lirr' ? lirrAltHtml() : ''}${carrier === 'all' || carrier === 'njt' ? njtAltHtml() : ''}`;
// When to offer the guides: several NJ Transit trains from Penn cancelled, or
// most of the next hour's badly late, or an NJ Transit notice about a
// suspension or major delays at Penn. Always in #preview mode.
function njtDisrupted() {
  if (!board) return false;
  if (typeof PREVIEW !== 'undefined' && PREVIEW) return true;
  const nowS = Date.now() / 1000;
  const rows = board.departures.filter((r) => r.carrier === 'njt' && (r.leaves ?? r.time) > nowS - 300 && r.time < nowS + 75 * 60);
  const cancelled = rows.filter((r) => r.tone === 'stop').length;
  const late = rows.filter((r) => (r.lateMin || 0) >= 15).length;
  const notice = (board.notices.rail || []).some((n) => n.carrier === 'njt' && /suspend|no service|major delay|severe delay|significant delay|cross[- ]?honor/i.test(n.text) && /new york|penn station|psny|\bnec\b|northeast corridor|all lines/i.test(n.text));
  return cancelled >= 3 || (rows.length >= 4 && late >= 3 && late / rows.length >= 0.4) || notice;
}
// Says "delayed", "cancelled" or both, by what the next hour's trains show.
function njtTrouble() {
  const nowS = Date.now() / 1000;
  const rows = ((board && board.departures) || []).filter((r) => r.carrier === 'njt' && (r.leaves ?? r.time) > nowS - 300 && r.time < nowS + 75 * 60);
  const c = rows.some((r) => r.tone === 'stop'), d = rows.some((r) => (r.lateMin || 0) >= 15);
  return c && d ? 'delayed or cancelled' : c ? 'cancelled' : 'delayed';
}
const njtAltHtml = () => (IS_PENN && njtDisrupted() ? `<div class="njt-alt"><p><b>NJ Transit trains from Penn are ${njtTrouble()}.</b> Other ways to New Jersey:</p>
  <div><button type="button" data-guide="newark">To Newark Penn by PATH</button><button type="button" data-guide="hoboken">To Hoboken by PATH</button><button type="button" data-guide="bus">By bus from Port Authority</button></div>${njtBusHonored() ? '<p class="njt-honor">NJ Transit says rail tickets and passes are accepted on NJ Transit buses now.</p>' : ''}</div>` : '');
// NJ Transit's own notice that rail tickets are good on its buses (cross-honoring).
const njtBusHonored = () => ((board && board.notices && board.notices.rail) || []).some((n) => n.carrier === 'njt' && /cross[- ]?honou?r/i.test(n.text) && /\bbus/i.test(n.text));

// ---------- delays on the trains they affect, with other options ----------
const NJT_LINE_WORDS = [[/\bNEC\b|Northeast Corridor/i, /Northeast/i], [/North Jersey Coast|\bNJCL\b/i, /Jersey Coast/i], [/Morris (and|&) Essex|\bM&E\b/i, /Morristown|Gladstone/i],
  [/Montclair-Boonton|\bMOBO\b/i, /Montclair|Boonton/i], [/Raritan Valley/i, /Raritan/i], [/Main\/Bergen|Main Line|Bergen County/i, /Main|Bergen/i], [/Pascack/i, /Pascack/i], [/Gladstone/i, /Gladstone/i]];
const DELAY_TYPES = /delay|cancel|suspend|single track/i;
// A live LIRR train's branch name -> the MTA's LIRR route id (notices use
// these). Huntington trains are the Port Jefferson Branch in the MTA's data.
const LIRR_ALIASES = { 'Huntington Branch': 'Port Jefferson Branch', 'Greenport Branch': 'Greenport Service', 'Belmont Park Branch': 'Belmont Park', 'City Terminal Branch': 'City Terminal Zone' };
const lirrRouteFor = (line) => lirrData && Object.keys(lirrData.routes).find((k) => lirrData.routes[k].name === (LIRR_ALIASES[line] || line));
// Only notices about delays get "Other options". A train switched between
// local and express (or rerouted) is itself another way to travel, even when
// the MTA files it under "Delays", so those don't.
const SERVICE_SWITCH = /\b(running|runs|run|operating|operates)\s+(express|local)\b|\bexpress (between|from|to|in)\b|\blocal (between|from|to|in)\b|\breroute|\bruns? via\b/i;
// Notes on individual trains only for events happening now: not notices the
// MTA shows ahead of their start, nor #preview's upcoming work.
const happeningNow = (n) => n.activeNow !== false && !n.preview;
const isDelayNotice = (n) => happeningNow(n) && (DELAY_TYPES.test(n.type) || /\bdelay|\blate\b|cancel/i.test(n.text)) && !SERVICE_SWITCH.test(n.text);
// A train running late whose status on the board doesn't say so (owner,
// Nov 24): late by its railroad's own numbers (2+ min), or 2+ min past its
// time and not gone, while the board shows "BOARDING", "On time" and the like.
// Returns the minutes late (0 if only overdue), or null. Any railroad.
function hiddenDelayMin(r) {
  if (r.tone === 'stop' || r.tone === 'departed' || r.departed || departedAt(r) !== null) return null;
  const shown = shownStatus(r, 'departures');
  if (shown.tone === 'departed' || shown.tone === 'stop' || /late|delay|stand ?by|no update|held/i.test(String(shown.status || ''))) return null;
  if ((r.lateMin || 0) >= 2) return r.lateMin;
  return (r.leaves ?? r.time) < Date.now() / 1000 - 120 ? 0 : null;
}
const njtHiddenDelay = (r) => hiddenDelayMin(r) !== null;
const NJT_SYSTEMWIDE = /\bNJ ?TRANSIT (rail )?(service|trains)\b|\ball (NJ ?TRANSIT )?(rail )?(service|trains)\b|\b(into and out of|to and from|in and out of) (Penn Station New York|PSNY|New York Penn|Penn Station)\b/i;
// The trains a railroad notice names ("The 9:11pm train from Babylon to Penn
// Station is operating 30-35 minutes late"): [{ hm: '9:11', ap: 'PM', from, to }].
const NAMED_TRAIN = /\b(\d{1,2}:\d{2})\s*([ap])\.?\s?m\.?\s+train\s+from\s+(.+?)(?:\s+(?:to|due(?:\s+(?:in|at))?)\s+(.+?))?(?=\s+(?:is|was|will|has|have|are|and|due|at|which|departing|leaving|originat\w*|terminat\w*)\b|[.,;:(<]|$)/gi;
function namedTrains(n) {
  const text = String(n.text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  return [...text.matchAll(NAMED_TRAIN)].map((m) => ({ hm: m[1], ap: m[2].toUpperCase() + 'M', from: m[3], to: m[4] || '' }));
}
const HUB_NAME = IS_PENN ? /\bpenn\b/i : /grand central/i;
// A notice naming trains belongs only on those trains leaving this hub (owner,
// Nov 26: an inbound train running late shouldn't show on every train out;
// only on the outgoing train delayed by it). The railroads publish no link
// between an inbound train and the train it turns into, so an outgoing train
// gets the notice only when the notice itself names it ("...as a result, the
// 10:07pm train from Penn Station to Babylon will depart 15 minutes late").
// null: it names no train (then the branch rule decides).
function namedTrainFits(n, r) {
  const refs = namedTrains(n);
  if (!refs.length) return null;
  const at = clock(r.sched || r.time);
  return refs.some((t) => HUB_NAME.test(t.from) && t.hm === at.hm && t.ap === at.ap);
}
function rowNotices(r) {
  const all = (board && board.notices && board.notices.rail) || [];
  if (r.carrier === 'lirr' && lirrData) {
    const id = lirrRouteFor(r.line);
    // A notice covering (nearly) every branch is about the LIRR as a whole: only
    // on trains actually running late whose status doesn't say so, like NJ Transit's.
    return id ? all.filter((n) => n.carrier === 'lirr' && isDelayNotice(n) && (namedTrainFits(n, r) ?? ((n.lines || []).includes(id)
      && ((n.lines || []).length < 8 || hiddenDelayMin(r) !== null)))) : [];
  }
  if (r.carrier === 'mnr') {
    // Metro-North: notices naming the train's line (its route id); one about
    // (nearly) every line only on trains actually running late.
    const id = Object.keys(MNR_ROUTE_NAMES).find((k) => `${MNR_ROUTE_NAMES[k][0]} Line` === r.line);
    return id ? all.filter((n) => n.carrier === 'mnr' && isDelayNotice(n) && (namedTrainFits(n, r) ?? ((n.lines || []).includes(id)
      && ((n.lines || []).length < 4 || hiddenDelayMin(r) !== null)))) : [];
  }
  if (r.carrier === 'njt') {
    return all.filter((n) => {
      if (n.carrier !== 'njt' || !isDelayNotice(n)) return false;
      const nums = [...String(n.text).matchAll(/#\s?(\d{3,5})/g)].map((m) => m[1]);
      if (nums.length) return nums.includes(String(r.train));
      if (NJT_LINE_WORDS.some(([inText, inLine]) => inText.test(n.text) && inLine.test(r.line || ''))) return true;
      // About NJ Transit service as a whole, naming no line or train ("NJ
      // TRANSIT rail service is subject to up to 20-minute delays into and out
      // of Penn Station New York"): only trains actually running late whose
      // status doesn't already say so (owner, Nov 24), not every train.
      // A train on "STAND BY" (waiting for its track) gets it too (owner, Nov 24).
      return !NJT_LINE_WORDS.some(([inText]) => inText.test(n.text)) && NJT_SYSTEMWIDE.test(n.text) && (njtHiddenDelay(r) || /stand ?by/i.test(String(r.status || '')));
    });
  }
  return [];
}
// ---------- NJ Transit's last trains before the overnight break ----------
// From NJ Transit's whole-day schedule for Penn (relay /njt-day, refreshed
// every 30 min): for each line, the last departure before a break of 2 hours
// or more that runs past 3 AM, and the first train after it; the same for NJ
// Transit as a whole. Matched to live rows by train number.
let njtLast = new Map(); // train number -> { line: true?, all: true?, until }
function njtTime2(s) { // "18-Nov-2026 10:05:00 PM"
  const m = /^(\d+)-(\w+)-(\d+) (\d+):(\d+):\d+ (AM|PM)$/.exec(s || '');
  if (!m) return 0;
  const mon = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].indexOf(m[2]) + 1;
  return PennFeeds.nyToEpoch(+m[3], mon, +m[1], (+m[4] % 12) + (m[6] === 'PM' ? 12 : 0), +m[5], 0);
}
function lastBeforeBreak(list) { // [{t, id}] sorted -> [{id, until|null}]
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const a = list[i], b = list[i + 1];
    // Covers 3 AM: from the train's time to the next (or the list's end, if none).
    const end = b ? b.t : a.t + 6 * 3600;
    if (end - a.t < 2 * 3600) continue;
    // The next 3 AM after this train: is it inside the break?
    const t3 = a.t + ((180 - nyDayAt(a.t).mins + 1440) % 1440) * 60;
    if (t3 <= end) out.push({ id: a.id, t: a.t, until: b ? b.t : null });
  }
  // The schedule ends with tonight's last trains, so tomorrow's first isn't in
  // it: use this morning's (same time a day later) when tomorrow is the same
  // kind of day (weekday, Saturday, Sunday) as today.
  const known = out.find((o) => o.until);
  for (const o of out) {
    if (o.until || !known) continue;
    const guess = known.until + Math.round((o.t - known.t) / 86400) * 86400;
    if (guess > o.t && nyDayAt(guess).day === nyDayAt(known.until).day) o.until = guess;
  }
  return out;
}
async function loadNjtLast() {
  if (!window.PENN_RELAY) return;
  try {
    const d = await (await fetch(`${window.PENN_RELAY.replace(/\/$/, '')}/njt-day`)).json();
    const deps = (d.ITEMS || []).filter((x) => x.dest && !/^new york/i.test(x.dest)).map((x) => ({ t: njtTime2(x.t), id: String(x.id), line: x.line })).filter((x) => x.t).sort((a, b) => a.t - b.t);
    const map = new Map();
    const byLine = new Map();
    for (const x of deps) { if (!byLine.has(x.line)) byLine.set(x.line, []); byLine.get(x.line).push(x); }
    for (const [line, list] of byLine) for (const o of lastBeforeBreak(list)) map.set(o.id, { ...(map.get(o.id) || {}), line: true, until: o.until, t: o.t, lineName: line });
    for (const o of lastBeforeBreak(deps)) map.set(o.id, { ...(map.get(o.id) || {}), all: true, allUntil: o.until, t: o.t });
    njtLast = map;
    renderRail();
  } catch (e) { console.warn('NJ Transit day schedule:', e); }
}
if (IS_PENN) { loadNjtLast(); setInterval(loadNjtLast, 30 * 60 * 1000); }
// The schedule's last train may be cancelled or missing from the live list (a
// storm, a holiday change: owner, Nov 26): then the latest train of that line
// (or of NJ Transit) that is listed, leaving no more than an hour before it, is the last.
const njtLineKey = (l) => String(l || '').toLowerCase().replace(/\s+line$/, '').replace(/[^a-z]+/g, '');
function njtLastFallback(r) {
  const listed = ((board && board.departures) || []).filter((x) => x.carrier === 'njt' && x.tone !== 'stop');
  const has = new Set(listed.map((x) => String(x.train)));
  const t = r.leaves ?? r.time;
  const out = {};
  for (const [id, e] of njtLast) {
    if (has.has(id) || !e.t || t > e.t + 15 * 60 || t < e.t - 60 * 60) continue;
    if (e.line && njtLineKey(e.lineName) === njtLineKey(r.line) && !listed.some((x) => njtLineKey(x.line) === njtLineKey(r.line) && (x.leaves ?? x.time) > t)) { out.line = true; out.until = e.until; }
    if (e.all && !listed.some((x) => (x.leaves ?? x.time) > t)) { out.all = true; out.allUntil = e.allUntil; }
  }
  return out.line || out.all ? out : null;
}
// The day whose timetable a railroad train is on, 'YYYY-MM-DD'. The LIRR's day
// starts at midnight, and TrainTime dates its trains right. Metro-North's and
// NJ Transit's late trains are the day before's, though TrainTime gives
// Metro-North's the date they set out, and NJ Transit's list gives none; and
// some NJ Transit lines start the new day's at midnight. Each day's timetable
// has its own train numbers, so those tell (Dec 25, 12:37 AM: NJ Transit's 3888
// and Metro-North's 596 were Thursday's, the 7803 Friday's; all three said
// "Holiday schedule"). '' while the timetable isn't here, or hasn't the train.
const nyDayBefore = (day) => new Date(Date.parse(`${day}T12:00:00Z`) - 864e5).toISOString().slice(0, 10);
const ttAsked = {};
function railServiceDay(r) {
  const { date, mins } = nyDayAt(r.sched || r.time), day = r.runDate || date, c = r.carrier;
  if (!['mnr', 'njt'].includes(c) || day !== date || mins >= 5 * 60) return day;
  if (ttOf(c) === undefined) {
    if (!ttAsked[c]) { ttAsked[c] = true; loadTT(c).then(() => { if (typeof renderRail === 'function' && board) renderRail(); }); }
    return '';
  }
  const before = nyDayBefore(day), on = (d) => ttTrainsOn(c, d.replace(/-/g, '')), today = on(day), last = on(before), n = trainNo(r.train);
  if (!today || !last || !(today.has(n) || last.has(n))) return '';
  // (On both: NJ Transit's is the new day's, as on its lines that change at
  // midnight (the 7805 at 1:22 AM, a holiday's train on the 24th's night);
  // Metro-North's the day before's, unless it's a first train of the morning.)
  return !last.has(n) || (today.has(n) && (c === 'njt' || mins >= 4 * 60)) ? day : before;
}
function railHolidayHtml(r) {
  // Every LIRR, Metro-North and NJ Transit train of a holiday's service day
  // (each runs a holiday schedule; Amtrak doesn't), including its trains after midnight.
  if (view !== 'departures' || r.tone === 'departed' || !['lirr', 'mnr', 'njt'].includes(r.carrier)) return '';
  const day = r.runDate || nyDayAt(r.sched || r.time).date;
  // (The timetable is only needed on the night into a holiday, or out of one.)
  const on = subwayHoliday(day) === subwayHoliday(nyDayBefore(day)) ? day : railServiceDay(r);
  return on && subwayHoliday(on) ? `<div class="pills">${HOLIDAY_PILL}</div>` : '';
}
function njtLastHtml(r) {
  if (r.carrier !== 'njt' || view !== 'departures' || r.tone === 'departed' || r.tone === 'stop') return '';
  const x = njtLast.get(String(r.train)) || njtLastFallback(r);
  if (!x) return '';
  const until = (t) => (t ? ` until ${clock(t).hm} ${clock(t).ap}` : ' tonight');
  const say = x.all ? `Last NJ Transit train from Penn${until(x.allUntil)}.` : `Last ${esc(r.line)} train from Penn${until(x.until)}.`;
  return `<div class="row-last">${ICON.moon}<span>${say}</span></div>`;
}

// A delay notice on a train: one short line ("⚠ Delays up to 45 min") that
// opens to the notice's own words and other options. Opened ones stay open
// across refreshes.
const openRowAlerts = new Set();
const normNotice = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function rowAlertSummary(ns) {
  const all = ns.map((n) => n.text).join(' ');
  const mins = [...all.matchAll(/(\d+)[- ]?(?:to[- ]\d+[- ]?)?min(?:ute)?s?\b/gi)].map((m) => +m[1]).filter((x) => x > 0 && x < 300);
  const range = all.match(/(\d+)\s*(?:-|to)\s*(\d+)[- ]?min/i);
  if (/suspend/i.test(all)) return 'Service suspended';
  if (/cancel/i.test(all) && !/delay/i.test(all)) return 'Cancellations';
  // "Subject to", "may", "could": delays that might happen, said as such.
  const maybe = /\b(subject to|may|might|could|possible|potential)\b/i.test(all) ? 'Possible delays' : 'Delays';
  if (range) return `${maybe} of ${range[1]}–${range[2]} min`;
  if (mins.length && /delay|late/i.test(all)) return `${maybe} up to ${Math.max(...mins)} min`;
  return /delay|late/i.test(all) ? maybe : 'Service alert';
}
// A railroad train's notices as pills that open a dropdown: its delay
// notices (LIRR: the LIRR's own type, e.g. "Some delays"; NJ Transit, which
// sends no type: "Delays up to 45 min"), and boarding changes at a station
// it stops at (LIRR's "Boarding change", e.g. at Forest Hills).
function rowAlertHtml(r) {
  if (view !== 'departures' || r.tone === 'departed') return '';
  let ns = rowNotices(r);
  // The same notice sent twice, short and long: keep the long one.
  ns = ns.filter((n) => !ns.some((m) => m !== n && normNotice(m.text).length > normNotice(n.text).length && normNotice(m.text).startsWith(normNotice(n.text))));
  const label = ns.length ? (r.carrier === 'lirr' ? mtaType(ns[0].type) : rowAlertSummary(ns)) : '';
  const delay = ns.length ? dropPill(`${r.id}|alert`, `${label}${ns.length > 1 ? ` (${ns.length})` : ''}`, 'warn', ns, `<button type="button" class="al-map" data-options="${esc(r.id)}">Other options</button>`) : '';
  const stops = [...(r.via || []), r.place].map(normName2);
  const boarding = r.carrier === 'lirr' ? ((board && board.notices && board.notices.rail) || []).filter((n) => n.carrier === 'lirr' && happeningNow(n) && /boarding change/i.test(n.type)
    && stops.some((st) => st && normName2(n.text).includes(st))) : [];
  const board2 = boarding.length ? dropPill(`${r.id}|boarding`, 'Boarding change', 'info', boarding) : '';
  // (A train running late with no notice to explain it says so in the time
  // column now: "Delayed", "Now 9:08". No pill, owner Dec 7.)
  return pills(delay, board2);
}
document.addEventListener('toggle', (e) => {
  const d = e.target;
  if (!d.classList || !d.classList.contains('row-alert') || !d.dataset.key) return;
  if (d.open) openRowAlerts.add(d.dataset.key); else openRowAlerts.delete(d.dataset.key);
}, true);
// Subway: delay notices on a line's rows.
// (A notice that starts "Downtown" or "Uptown" applies to that direction only.)
const subwayDelays = (route, dir) => ((board && board.notices && board.notices.subway) || []).filter((n) => /delay/i.test(n.type) && isDelayNotice(n) && (n.lines || []).includes(route)
  && dirMatch(n, dir));

// Some of a line's trains running express (skipping local stops): the
// riders affected are those using local stops, so the note and its options go
// under the line's local service (or, if none is listed, its Local section).
// A notice naming one direction ("Some uptown C trains...") applies to that one.
// Which way a notice's trains run, for any line at any hub (owner, Nov 26):
// "uptown"/"northbound" and "downtown"/"southbound" say it outright; "<place>-
// bound" ("Woodlawn-bound [4]", "Flushing-bound [7]", "Manhattan-bound",
// "Brooklyn-bound") is the direction whose last stops are nearest that place,
// measured from where the notice applies. null: both ways (or can't tell).
const BOROUGH_AT = { manhattan: [40.758, -73.985], brooklyn: [40.65, -73.95], bronx: [40.85, -73.88], queens: [40.73, -73.82] };
const normStn = (x) => String(x).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const kmLL = (a, b) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 84);
const noticeDirs = new Map();
function noticeDir(n) {
  const memo = `${n.id}|${n.text}`;
  if (noticeDirs.has(memo)) return noticeDirs.get(memo);
  const first = String(n.text).split(/\.\s/)[0];
  const down = /\b(downtown|southbound)\b/i.test(first), up = /\b(uptown|northbound)\b/i.test(first);
  let dir = down !== up ? (down ? 'S' : 'N') : null;
  const bound = [...first.matchAll(/([A-Z][\w.'’]*(?:[ -][A-Z0-9][\w.'’]*)*)-bound\b/g)].map((m) => m[1]);
  if (!dir && bound.length && subwayData) {
    const line = (n.lines || []).map((l) => l.replace(/X$/, '')).find((l) => subwayData.terminals && subwayData.terminals[l]);
    const ends = line && subwayData.terminals[line];
    if (ends) {
      // Where the notice applies: its stations on that line, else this hub.
      const at = ((n.affected || {})[line] || []).filter((id) => subwayData.stops[id]).map(LL)[0] || HUB.ll;
      const votes = bound.map((place) => {
        const key = normStn(place);
        const p = BOROUGH_AT[key] || (() => {
          const hit = Object.entries(subwayData.stops).find(([, v]) => normStn(v[0]) === key) || Object.entries(subwayData.stops).find(([, v]) => normStn(v[0]).startsWith(key));
          return hit && [hit[1][1], hit[1][2]];
        })();
        if (!p) return null;
        // The direction whose last stops are nearer that place than the notice's stretch is.
        const score = (d) => Math.min(...(ends[d] || []).filter((id) => subwayData.stops[id]).map((id) => kmLL(LL(id), p) - kmLL(at, p)));
        return score('N') < score('S') ? 'N' : 'S';
      }).filter(Boolean);
      if (votes.length && votes.every((v) => v === votes[0])) dir = votes[0];
    }
  }
  if (subwayData) noticeDirs.set(memo, dir);
  return dir;
}
const dirMatch = (n, dir) => {
  const d = noticeDir(n);
  return !dir || !d || d === dir;
};
// Trains skipping local stops ("running express", "local to express"). Not
// "express to local": that's an express line making extra local stops.
const isSwitchNotice = (n) => happeningNow(n) && !/express to local/i.test(`${n.type} ${n.text}`)
  && /\b(running|runs|run|operating|operates)\s+express\b|\bexpress (between|from|in)\b|\bexpress to (?!local)|local to express/i.test(`${n.type} ${n.text}`);
const subwayExpressSwitch = (route, dir) => ((board && board.notices && board.notices.subway) || []).filter((n) => isSwitchNotice(n) && (n.lines || []).includes(route) && dirMatch(n, dir));
// (Only used when the line has no local row to carry the pill.)
const switchNoteHtml = (route, dir) => (subwayExpressSwitch(route, dir).length
  ? `<div class="none-row">${bulletHtml(route)}<span>Some ${lineName(route)} trains are running express and skip local stops. Other options are in the service notices.</span></div>` : '');

// The options sheet: other ways to where the delayed train goes.
// Stations every train shares (Penn itself, the hubs on the way out): not a reason to switch.
const SHARED_SKIP = /^(new york penn station|penn station|jamaica|woodside|forest hills|kew gardens|secaucus.*|newark penn station|grand central|grand central madison|harlem 125 st)$/i;
const normName2 = (s) => String(s || '').toLowerCase().replace(/-sec\b|✈|&#9992;?/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// ---------- Railroad timetables: LIRR and NJ Transit ----------
// For a delayed train: the quickest ways from Penn to the stations it serves,
// direct or with one change (at Jamaica, Secaucus, Newark…), from the
// railroad's timetable (scripts/build-lirr-timetable.py, build-njt-timetable.py).
// A first train that's on the live board shows its live time and track
// instead (matched by train number), so a card switches from "Scheduled" to
// "Live" by itself (owner, Nov 24).
// Metro-North (Grand Central): docs/mnr-timetable.json, the same format, from Grand Central.
const TT = { lirr: { file: 'lirr-timetable.json', change: 180 }, njt: { file: 'njt-timetable.json', change: 240 }, mnr: { file: 'mnr-timetable.json', change: 180 } };
let lirrTT, njtTT, mnrTT;  // undefined: not loaded; null: couldn't load
const ttLoading = {};
const ttOf = (c) => (c === 'lirr' ? lirrTT : c === 'mnr' ? mnrTT : njtTT);
const loadTT = (c) => ttLoading[c] || (ttLoading[c] = fetch(TT[c].file).then((x) => (x.ok ? x.json() : null)).catch(() => null).then((d) => { if (c === 'lirr') { lirrTT = d; lastLirrCache.clear(); } else if (c === 'mnr') mnrTT = d; else njtTT = d; }));
// Where trips start in a timetable: the hub's own station (the LIRR file's "penn" is Penn;
// at Grand Central the LIRR leaves from Grand Central Madison, HUB.lirrStop).
const ttFrom = (tt) => (tt && tt === lirrTT ? HUB.lirrStop || tt.penn : tt && tt === mnrTT ? HUB.mnrStop || tt.penn : tt && tt.penn);
const loadLirrTT = () => loadTT('lirr');
setTimeout(loadLirrTT, 3000); // for last trains of the night (final call)
const trainNo = (x) => String(x || '').replace(/^0+(?=\d)/, '');
// Today's and tomorrow's trains, and last night's still to come after midnight
// (NJ Transit's and Metro-North's 12:43 AM is the day before's, at 24:43), as
// { route, head, train, calls: [[stop, epoch s], ...] }.
function ttTripsNear(tt, aheadH = 14) {
  const out = [];
  const nowS = Date.now() / 1000;
  for (let k = -1; k < 2; k++) {
    const day = new Set(tt.dates[nyNow(k).date.replace(/-/g, '')] || []);
    const midnight = nowS + k * 86400 - nyNow().mins * 60 - (nowS % 60);
    for (const [route, head, train, svc, flat] of tt.trips) {
      if (!day.has(svc)) continue;
      const calls = [];
      for (let i = 0; i < flat.length; i += 2) calls.push([tt.stops[flat[i]], midnight + flat[i + 1] * 60]);
      if (calls[calls.length - 1][1] < nowS || calls[0][1] > nowS + aheadH * 3600) continue;
      out.push({ route, head, train: trainNo(train), calls });
    }
  }
  return out;
}
const lirrTripsNear = () => ttTripsNear(lirrTT);

// ---------- Game-day trains at the venue stations (owner, Dec 12) ----------
// For games and events the railroads add trains to the venue stations
// (Metro-North to Yankees-E 153 St; the LIRR to Mets-Willets Point for the
// Mets and the US Open, to Forest Hills and to Elmont-UBS Arena) and add the
// stop to some regular trains. While a game or event is on at the venue (the
// window of the subway's special expresses, inGameWindow in board/notices.js),
// a train to or from its station that isn't in the railroad's timetable on
// its service day gets "Special train", in the special express's look; a
// timetable train that the timetable doesn't stop there but that stops there
// today gets "Extra stop". On the venue's own board and on the boards those
// trains run through (Penn, Woodside, Jamaica, Grand Central, 125 St…). Only
// where the timetable file has that day (Metro-North's runs three weeks
// ahead, rebuilt weekly). Checked Dec 11: all 211 live trains at 11 stations
// were in the timetables by number and stopped where they said.
const ttDayTrains = new Map(); // `${carrier}|YYYYMMDD` → Map(train number → Set of stop ids)
function ttTrainsOn(c, day) {
  const tt = ttOf(c);
  if (!tt || !tt.dates || !tt.dates[day]) return null;
  const k = `${c}|${day}`;
  if (!ttDayTrains.has(k)) {
    const svc = new Set(tt.dates[day]), m = new Map();
    for (const [, , train, s, flat] of tt.trips) {
      if (!svc.has(s)) continue;
      const n = trainNo(train), at = m.get(n) || new Set();
      for (let i = 0; i < flat.length; i += 2) at.add(tt.stops[flat[i]]);
      m.set(n, at);
    }
    ttDayTrains.set(k, m);
  }
  return ttDayTrains.get(k);
}
// The venue boards' railroad stations: { code (TrainTime), stop (timetable), hub }.
const railVenues = (c) => Object.values(window.HUBS || {}).filter((h) => h.venue && h.venue.here && (h.rails || []).includes(c))
  .map((h) => ({ code: c === 'mnr' ? h.mnrCode : h.lirrCode, stop: c === 'mnr' ? h.mnrStop : h.lirrStop, hub: h }))
  .filter((v) => v.code && v.stop);
const railVenueOn = (h, t) => typeof inGameWindow === 'function'
  && [...(typeof stationEvents !== 'undefined' ? stationEvents : []), ...(typeof venueEvents !== 'undefined' ? venueEvents : [])].some((e) => h.venue.here.test(e.venue || '') && inGameWindow(e, t));
// { kind: 'train' | 'stop', venue, here, name } or null.
function railSpecial(r) {
  const c = r.carrier;
  if ((c !== 'lirr' && c !== 'mnr') || r.tone === 'departed' || !r.train) return null;
  const t = r.sched || r.time;
  const hereCode = c === 'mnr' ? HUB.mnrCode : HUB.lirrCode;
  const at = railVenues(c).filter((v) => (v.code === hereCode || (r.stopCodes || []).includes(v.code)) && railVenueOn(v.hub, t));
  if (!at.length) return null;
  const tt = ttOf(c);
  if (tt === undefined) {
    // (Metro-North's timetable loads only now: a game is on.)
    if (!ttAsked[c]) { ttAsked[c] = true; loadTT(c).then(() => { if (typeof renderRail === 'function' && board) renderRail(); }); }
    return null;
  }
  // (A late train after midnight is the day before's: railServiceDay.)
  const trains = ttTrainsOn(c, String(railServiceDay(r) || r.runDate || nyDayAt(t).date).replace(/-/g, ''));
  if (!trains) return null;
  const stops = trains.get(trainNo(r.train));
  const v = stops ? at.find((x) => !stops.has(x.stop)) : at[0];
  if (!v) return null;
  const here = v.code === hereCode;
  // The station's name as the row has it (its stops, or its end).
  const i = (r.viaCodes || []).indexOf(v.code);
  const name = here ? HUB.name : i >= 0 ? r.via[i] : r.place;
  return { kind: stops ? 'stop' : 'train', venue: v.hub.venue.name, here, name };
}
function railSpecialHtml(r) {
  const s = railSpecial(r);
  if (!s) return '';
  const rr = r.carrier === 'mnr' ? 'Metro-North' : 'LIRR';
  const text = s.kind === 'train' ? `Special train${s.here ? '' : ` · ${s.name}`}` : `Extra stop${s.here ? '' : `: ${s.name}`}`;
  const title = s.kind === 'train' ? `An extra train for the crowd at ${s.venue}: not in the ${rr} timetable`
    : `${s.here ? 'Stops here' : `Stops at ${s.name}`} for the crowd at ${s.venue}: not a stop in the ${rr} timetable`;
  return `<div class="pills"><span class="late-pill spx-pill" title="${esc(title)}">${BOLT_ICON}${esc(text)}</span></div>`;
}
// TrainTime's own labels on a train, as sent ("HOLIDAY_LIGHTS": "Holiday lights").
const attrText = (x) => { const s = String(x).replace(/_+/g, ' ').trim().toLowerCase(); return s.charAt(0).toUpperCase() + s.slice(1); };
function railAttrsHtml(r) {
  if (!(r.attrs || []).length || r.tone === 'departed') return '';
  return `<div class="pills">${r.attrs.map((x) => `<span class="late-pill" title="TrainTime’s note on this train">${esc(attrText(x))}</span>`).join('')}</div>`;
}
// Best plan to each target station: { first, leave, change?: { at, time, second }, arrive }.
// (windowH: how far ahead the first train may leave; the airport looks into tomorrow.)
function ttPlans(tt, changeS, targets, skipTrain, fromS, windowH = 12) {
  const trips = ttTripsNear(tt, windowH + 4);
  const penn = ttFrom(tt);
  const byStop = new Map();
  for (const t of trips) t.calls.forEach(([sid], i) => { if (!byStop.has(sid)) byStop.set(sid, []); byStop.get(sid).push([t, i]); });
  const firsts = trips.map((t) => [t, t.calls.findIndex(([sid]) => sid === penn)])
    .filter(([t, i]) => i >= 0 && i < t.calls.length - 1 && t.calls[i][1] >= fromS && t.calls[i][1] <= fromS + windowH * 3600 && t.train !== skipTrain);
  const best = new Map();
  // Earliest arrival; for the same arrival, no change beats a change, then the
  // later train from Penn (less waiting at the change).
  const offer = (sid, plan) => {
    const b = best.get(sid);
    if (!b || plan.arrive < b.arrive || (plan.arrive === b.arrive && ((!plan.change && b.change) || (!!plan.change === !!b.change && plan.leave > b.leave)))) best.set(sid, plan);
  };
  for (const [t, i] of firsts) {
    const leave = t.calls[i][1];
    for (let j = i + 1; j < t.calls.length; j++) {
      const [hub, at] = t.calls[j];
      if (targets.has(hub)) offer(hub, { first: t, leave, arrive: at });
      for (const [u, k] of byStop.get(hub) || []) {
        if (u === t || u.train === skipTrain || u.calls[k][1] < at + changeS || u.calls[k][1] > at + 90 * 60) continue;
        if (u.calls.slice(k + 1).some(([sid]) => sid === penn)) continue; // heading back toward Penn
        for (let m = k + 1; m < u.calls.length; m++) if (targets.has(u.calls[m][0])) offer(u.calls[m][0], { first: t, leave, change: { at: hub, time: u.calls[k][1], second: u }, arrive: u.calls[m][1] });
      }
    }
  }
  return best;
}
const hmap = (t) => { const c = clock(t); return `${c.hm} ${c.ap}`; };
const ttStopName = (c, id) => (c === 'lirr' ? (lirrData && lirrData.stops[id] ? lirrData.stops[id][0] : id) : c === 'mnr' ? ((mnrTT && mnrTT.names[id]) || id) : ((njtTT && njtTT.names[id]) || id));
// Metro-North's route ids in its timetable and notices: 1 Hudson, 2 Harlem, 3 New Haven, 4-6 its branches.
const MNR_ROUTE_NAMES = { 1: ['Hudson', 'hu'], 2: ['Harlem', 'ha'], 3: ['New Haven', 'nh'], 4: ['New Canaan', 'nh'], 5: ['Danbury', 'nh'], 6: ['Waterbury', 'nh'] };
const ttChip = (c, route) => (c === 'lirr'
  ? lirrChip((lirrData && lirrData.routes[route]) || { name: 'LIRR', color: '#555', text: '#fff' })
  : c === 'mnr' ? `<span class="plate ${(MNR_ROUTE_NAMES[route] || ['', 'mnr'])[1]}">${esc((MNR_ROUTE_NAMES[route] || ['Metro-North'])[0])}</span>`
  : `<span class="pl p-njt">${esc((typeof NJT_LINE_NAMES !== 'undefined' && NJT_LINE_NAMES[route]) || route)}</span>`);
// The options cards for a delayed train; null while its timetable loads.
function ttPlansHtml(r, mineNames) {
  const c = r.carrier;
  // (NJ Transit's timetable file runs from New York; a New Jersey hub has no plans from it yet.)
  if (c === 'njt' && HUB.njtStation) return '';
  const tt = ttOf(c);
  if (tt === undefined) return null;
  if (!tt || (c === 'lirr' && !lirrData)) return '';
  const targets = c === 'njt'
    ? new Set((r.viaCodes || []).filter((x) => x !== 'SE' && x !== 'NP'))
    : c === 'mnr' ? new Set(Object.keys(tt.names).filter((id) => mineNames.has(normName2(tt.names[id])) && !SHARED_SKIP.test(normName2(tt.names[id]))))
    : new Set(Object.keys(lirrData.stops).filter((id) => mineNames.has(normName2(lirrData.stops[id][0])) && !SHARED_SKIP.test(normName2(lirrData.stops[id][0]))));
  if (!targets.size) return '';
  const best = ttPlans(tt, TT[c].change, targets, trainNo(r.train), Date.now() / 1000 + 60);
  const groups = new Map();
  for (const [sid, p] of best) {
    const key = `${p.first.train}|${p.change ? p.change.second.train : ''}`;
    if (!groups.has(key)) groups.set(key, { p, stops: [] });
    groups.get(key).stops.push([sid, p.arrive]);
  }
  const cards = [...groups.values()].sort((a, b) => a.p.leave - b.p.leave || b.stops.length - a.stops.length).slice(0, 5).map(({ p, stops }) => {
    const live = board.departures.find((x) => x.carrier === c && trainNo(x.train) === p.first.train && x.tone !== 'departed');
    const leave = live ? (live.leaves ?? live.time) : p.leave;
    const tag = live ? '<span class="tagx tag-live">Live</span>' : '<span class="tagx tag-sched">Scheduled</span>';
    const how = p.change ? `Change at ${esc(ttStopName(c, p.change.at))} for the ${hmap(p.change.time)} train to ${esc(p.change.second.head)}.` : 'No change.';
    stops.sort((a, b) => a[1] - b[1]);
    const gets = stops.slice(0, 6).map(([sid, at]) => `${esc(ttStopName(c, sid))} ${hmap(at)}`).join(', ') + (stops.length > 6 ? ` and ${stops.length - 6} more` : '');
    return `<li class="cm-stn"><div class="opt-h">${ttChip(c, p.first.route)}<span>${tag} ${hmap(leave)}${live && live.track ? `, track ${esc(live.track)}` : ''}</span></div>
      <span class="cm-dir">To ${esc(p.first.head)}. ${how} Gets you to ${gets}.</span></li>`;
  }).join('');
  return cards ? `<h3 class="cm-h">Other ways to the same stations</h3><ul class="cm-stns">${cards}</ul>` : '';
}
function openOptions(r) {
  changeOpen = { id: 'options', view: 1 };
  $('chg-map').hidden = true;
  const nowS = Date.now() / 1000;
  const ns = rowNotices(r);
  $('chg-kind').textContent = 'Other options';
  $('chg-h').innerHTML = `${esc(r.line)} to ${esc(r.place)}`;
  $('chg-top').innerHTML = ns.map((n) => `<p class="cm-sum">⚠ ${noticeFull(n)}</p>`).join('');
  const mine = new Set([...(r.via || []), r.place].map(normName2));
  const going = board.departures.filter((x) => x.carrier === r.carrier && x.id !== r.id && x.tone !== 'stop' && x.tone !== 'departed' && (x.leaves ?? x.time) > nowS && x.time < nowS + 3 * 3600 && rowNotices(x).length === 0);
  // Other trains from Penn (not affected by the notice) calling at stations
  // this train serves, by line: the next one and the stations they share.
  const byLine = new Map();
  for (const x of going) {
    const shared = [...(x.via || []), x.place].filter((s) => mine.has(normName2(s)) && !SHARED_SKIP.test(normName2(s)));
    if (!shared.length || x.line === r.line && (r.carrier === 'lirr' || r.carrier === 'mnr')) continue;
    const k = x.line;
    if (!byLine.has(k)) byLine.set(k, { line: k, next: x, shared: new Set() });
    shared.forEach((s) => byLine.get(k).shared.add(s));
  }
  // LIRR and NJ Transit: direct or one-change trips from the timetable, live once on the board.
  let timetable = '';
  if (TT[r.carrier]) {
    const html = ttPlansHtml(r, mine);
    if (html === null) { loadTT(r.carrier).then(() => { if (changeOpen && changeOpen.id === 'options' && $('change').open) openOptions(r); }); timetable = '<p class="cm-live">Checking the timetable…</p>'; }
    else timetable = html;
  }
  const items = [...byLine.values()].sort((a, b) => b.shared.size - a.shared.size).slice(0, 6).map((o) => {
    const t = clock(o.next.leaves ?? o.next.time);
    const s = [...o.shared];
    return `<li class="cm-stn"><div class="opt-h"><b>${esc(o.line)}</b><span>next ${t.hm} ${t.ap}${o.next.track ? `, track ${esc(o.next.track)}` : ''} to ${esc(o.next.place)}</span></div>
      <span class="cm-dir">Also stops at ${esc(s.slice(0, 6).join(', '))}${s.length > 6 ? ` and ${s.length - 6} more` : ''}</span></li>`;
  }).join('');
  const lirrDone = TT[r.carrier] && ttOf(r.carrier);
  $('chg-below').innerHTML = `${lirrDone ? (timetable || `<p class="cm-live">No other train from ${HUB.short} reaches these stations in the next few hours.</p>`)
    : `${items ? `<h3 class="cm-h">Other trains from ${HUB.short} to the same stations</h3><ul class="cm-stns">${items}</ul>` : '<p class="cm-live">No other train on the board right now stops at the same stations.</p>'}${timetable}`}
    ${r.carrier === 'njt' && IS_PENN ? '<h3 class="cm-h">Or by PATH or bus</h3><p class="lchips"><button type="button" class="cm-back" data-guide="newark">To Newark Penn by PATH</button> <button type="button" class="cm-back" data-guide="hoboken">To Hoboken by PATH</button> <button type="button" class="cm-back" data-guide="bus">By bus from Port Authority</button></p>' : ''}
    <p class="cm-live">${TT[r.carrier] ? `Live: time and track from the live board. Scheduled: from the ${CARRIERS[r.carrier]} timetable until the train is on the board. ` : 'Times and tracks from the live board. '}Fares and tickets differ by line; check before you board.</p>`;
  openSheet();
}
// Subway delay options: other lines at the same Penn station going the same
// way that share stations with the delayed one.
function openSubwayOptions(route, dir, stnId, mode) {
  changeOpen = { id: 'options', view: 1 };
  $('chg-map').hidden = true;
  $('chg-kind').textContent = 'Other options';
  $('chg-h').innerHTML = `${bulletHtml(route, 'tiny')} ${dir === 'N' ? 'uptown' : 'downtown'} from ${esc(stationName(stnId))}`;
  $('chg-top').innerHTML = (mode === 'local' ? subwayExpressSwitch(route, dir) : subwayDelays(route, dir)).map((n) => `<p class="cm-sum">⚠ ${noticeFull(n)}</p>`).join('');
  $('chg-below').innerHTML = subwayOptionsHtml(route, dir, stnId, mode);
  openSheet();
}
// The Penn station each subway line stops at.
// The hub's station each subway line stops at (Penn: 1 2 3 at 128, A C E at A28).
const PENN_SUBWAY = Object.fromEntries(HUB.stations.flatMap((x) => x.lines.map((l) => [l, x.id])));
// "Other options" on a subway notice (delays, or local stops skipped).
const noticeHasOptions = (n) => n.carrier === 'subway' && (n.lines || []).some((l) => PENN_SUBWAY[l])
  && ((/delay/i.test(n.type) && isDelayNotice(n)) || isSwitchNotice(n));
const optionsBtn = (n) => (noticeHasOptions(n) ? ` <button type="button" class="al-map" data-nopt="${esc(n.id)}">Other options</button>` : '');
function openNoticeOptions(id) {
  const n = ((board && board.notices && board.notices.subway) || []).find((x) => x.id === id);
  if (!n || !subwayData) return;
  const mode = isSwitchNotice(n) && !(/delay/i.test(n.type) && isDelayNotice(n)) ? 'local' : '';
  changeOpen = { id: 'options', view: 1 };
  $('chg-map').hidden = true;
  $('chg-kind').textContent = 'Other options';
  const lines = n.lines.filter((l) => PENN_SUBWAY[l] && subwayData.routes[l]);
  $('chg-h').innerHTML = `${lines.map((l) => bulletHtml(l, 'tiny')).join('')} from ${esc(stationName(PENN_SUBWAY[lines[0]] || HUB.stations[0].id))}`;
  $('chg-top').innerHTML = `<p class="cm-sum">⚠ ${noticeFull(n)}</p>`;
  const dirs = ['N', 'S'].filter((d) => dirMatch(n, d));
  $('chg-below').innerHTML = lines.flatMap((l) => dirs.map((d) => `<h3 class="cm-h">Instead of the ${dirs.length > 1 ? (d === 'N' ? 'uptown ' : 'downtown ') : ''}${lineName(l)}</h3>${subwayOptionsHtml(l, d, PENN_SUBWAY[l], mode, true)}`)).join('');
  openSheet();
}
function subwayOptionsHtml(route, dir, stnId, mode, bare) {
  const nowS = Date.now() / 1000;
  const mine = subwayData.routes[route].normalSet;
  // For local stops being skipped, only trains that make local stops help.
  const groups = board.subway.filter((g) => g.route !== route && g.dir === dir && g.trains[0] && g.trains[0].stops[0] === stnId && (mode !== 'local' || g.svc === 'local'));
  const best = new Map();
  for (const g of groups) {
    const shared = subwayData.routes[g.route].normal.filter((id) => mine.has(id) && id !== stnId).length;
    const t = g.trains.find((x) => x.time >= nowS - 30);
    if (!shared || !t) continue;
    if (!best.has(g.route) || best.get(g.route).t.time > t.time) best.set(g.route, { route: g.route, shared, t, svc: g.svc });
  }
  // What it does for the rider (owner, Nov 24: not "shares N stations"): how far
  // it goes along this line's route before you'd change back.
  // "Shares N stations with the X", tap to see which (owner, Nov 24), in the
  // order the other train reaches them.
  const helps = (o) => {
    const ids = [...new Set((o.t.stops || []).filter((id) => mine.has(id) && id !== stnId))];
    if (!ids.length) return `Shares ${o.shared} stations with the ${lineName(route)}`;
    return `<details class="shared"><summary>Shares ${ids.length} station${ids.length === 1 ? '' : 's'} with the ${lineName(route)}</summary><ul>${ids.map((id) => `<li>${esc(stationName(id))}</li>`).join('')}</ul></details>`;
  };
  const items = [...best.values()].sort((a, b) => b.shared - a.shared).map((o) => `<li class="cm-stn"><div class="opt-h">${bulletHtml(o.route, 'tiny')}<span>${o.svc === 'express' ? 'Express' : 'Local'}, next in ${Math.max(0, Math.round((o.t.time - nowS) / 60))} min${subwayDelays(o.route, dir).length ? ' (also delayed)' : ''}</span></div><span class="cm-dir">${helps(o)}</span></li>`).join('');
  if (!items) return '<p class="cm-live">No other line from this station shares its stops.</p>';
  return `${bare ? '' : `<h3 class="cm-h">${mode === 'local' ? 'Other trains making local stops' : 'Other trains from this platform'}</h3>`}<ul class="cm-stns">${items}</ul>`;
}
document.addEventListener('click', (e) => {
  const lg = e.target.closest('[data-lguide]');
  if (lg) { e.preventDefault(); openLirrGuide(lg.dataset.lguide); return; }
  const g = e.target.closest('[data-guide]');
  if (g && g.dataset.guide === 'bus') { e.preventDefault(); openBusFinder(); return; }
  if (g) { e.preventDefault(); openGuide(g.dataset.guide); return; }
  const o = e.target.closest('[data-options]');
  if (o) { e.preventDefault(); e.stopPropagation(); const r = board.departures.find((x) => x.id === o.dataset.options); if (r) openOptions(r); return; }
  const s = e.target.closest('[data-sopt]');
  if (s) { e.preventDefault(); e.stopPropagation(); const [route, dir, stn, mode] = s.dataset.sopt.split('|'); openSubwayOptions(route, dir, stn, mode); return; }
  const no = e.target.closest('[data-nopt]');
  if (no) { e.preventDefault(); e.stopPropagation(); openNoticeOptions(no.dataset.nopt); }
}, true);
$('path-notices')?.addEventListener('click', (e) => {
  const b = e.target.closest('[data-change]');
  if (b) openChange(b.dataset.change);
});

$('change').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) return closeChange();
  // (Only the map's own view buttons: the page's <body data-view> matched too, so
  // on phones a tap on a station name reopened the map and undid the zoom; Dec 3.)
  const tb = e.target.closest('#change [data-tab]');
  if (tb) return openChange(tb.dataset.tab);
  const v = e.target.closest('#change [data-view]');
  if (v && changeOpen && /^\d+$/.test(v.dataset.view)) openChange(changeOpen.id, +v.dataset.view);
});
$('chg-close').addEventListener('click', closeChange);
$('alerts').addEventListener('click', (e) => {
  const b = e.target.closest('[data-change]');
  if (b) openChange(b.dataset.change);
});
$('rail-notices').addEventListener('click', (e) => {
  const b = e.target.closest('[data-change]');
  if (b) openChange(b.dataset.change);
});
$('subway-notices').addEventListener('click', (e) => {
  const b = e.target.closest('[data-change]');
  if (b) openChange(b.dataset.change);
});
// "See map" inside a pill's dropdown on the subway list (reroutes, skipped stops).
$('subway').addEventListener('click', (e) => {
  const b = e.target.closest('[data-change]');
  if (b) openChange(b.dataset.change);
});
// A "Rerouted, see map" row opens the notice behind it when there is one.
const changeFor = (route, dir) => changeModels().find((m) => m.route === route && !m.skip && happeningNow(m.n) && dirMatch(m.n, dir));
// Trains sent express under a notice (sometimes on another line's express
// track) aren't "rerouted": the notice's own pill covers them. A notice about
// skipping a station never adds stations, so it doesn't count (owner, Nov 26:
// "Woodlawn-bound 4 skips Burnside Av" was hiding a rerouted 4).
const skipFor = (route, dir) => changeModels().find((m) => m.route === route && m.skip && isSwitchNotice(m.n) && happeningNow(m.n) && dirMatch(m.n, dir));

function renderPath() {
  if (!board || !HUB.path) return; // PATH's 33 St station is Penn's neighbour
  const nowS = Date.now() / 1000;
  const byDest = new Map();
  for (const x of board.path || []) {
    const m = Math.round((x.time - nowS) / 60);
    if (m < 0) continue;
    if (!byDest.has(x.dest)) byDest.set(x.dest, { colors: x.colors, mins: [], first: x.time });
    byDest.get(x.dest).mins.push(m);
  }
  if (!byDest.size) { renderPathSchedule(); return; }
  loadPathSchedule(); // its switch times drive the tags and banner
  // (At Hoboken, owner Dec 8: "This is Hoboken why are we saying via Hoboken?"
  // PATH's sign "Journal Square via Hoboken" is for riders at 33 St; here it's just "Journal Square".)
  const shown = (d) => (HUB.pathStation === 'HOB' ? d.replace(/\s+via Hoboken\s*$/i, '') : d);
  setHTML($('path'), renderPathPattern() + [...byDest].map(([dest, g]) => {
    const mins = g.mins.slice(0, 3);
    // (Leave-by: a train sooner than the rider can get here is dimmed, awayDim.)
    const firstMin = awayDim(mins[0], mins[0] === 0 ? '<b class="now">now</b>' : `<b>${mins[0]}</b> min`);
    const rest = mins.length > 1 ? `, ${mins.slice(1).map((m) => awayDim(m, String(m))).join(', ')}` : '';
    const dots = (g.colors.length ? g.colors : ['']).map((c) => `<i${c ? ` style="background:#${c}"` : ''}></i>`).join('');
    const lateP = pathLateNight(dest, nowS + (mins[0] || 0) * 60);
    const pill = lateP ? LATE_PILL : (holidayOn(nowS + (mins[0] || 0) * 60) ? HOLIDAY_PILL : '');
    return `<div class="sline" data-k="path|${esc(dest)}"${pinAttr(`path|${dest}`, `PATH to ${shown(dest)}`, 'PATH')}><span class="pdots" aria-hidden="true">${dots}</span><span class="sdest">${esc(shown(dest))}${pills(pill, pathTrouble(dest, g.first))}</span><span class="smins">${firstMin}${rest}</span></div>`;
  }).join('') + '<p class="sched-note live-note">Live times from PATH.</p>');
  holdHeights($('path'));
}

// ---------- PATH timetable, shown when live PATH times aren't available ----------
// docs/path-schedule.json is built from PATH's published timetable by
// scripts/build-path-schedule.py. Holidays and one-off construction
// timetables aren't covered.

let pathSchedule;          // undefined: not loaded yet; null: couldn't load
let pathScheduleLoading = null;
function loadPathSchedule() {
  if (pathSchedule !== undefined || pathScheduleLoading) return;
  pathScheduleLoading = fetch('path-schedule.json')
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
    .then((d) => { pathSchedule = d; pathScheduleLoading = null; renderPath(); });
}

const PATH_COLORS = { 'Journal Square via Hoboken': ['#ff9900', '#4d92fb'] };
const nyParts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hourCycle: 'h23', weekday: 'short', hour: 'numeric', minute: 'numeric', year: 'numeric', month: '2-digit', day: '2-digit' });
function nyNow(offsetDays = 0) {
  const p = {};
  nyParts.formatToParts(new Date(Date.now() + offsetDays * 86400000)).forEach((x) => { p[x.type] = x.value; });
  const day = p.weekday === 'Sat' ? 'saturday' : p.weekday === 'Sun' ? 'sunday' : 'weekday';
  return { day, mins: +p.hour * 60 + +p.minute, date: `${p.year}-${p.month}-${p.day}`, wd: p.weekday };
}
const fmtMins = (t) => { const h = Math.floor(t / 60) % 24, m = t % 60; return `${h % 12 || 12}:${String(m).padStart(2, '0')}`; };

// Scheduled departures in the next hour, today's and (near midnight) tomorrow's.
function nextScheduledPath() {
  const today = nyNow(), tomorrow = nyNow(1);
  const list = [
    ...(pathSchedule.days[pathKey(today)] || []).filter((d) => d.t >= today.mins),
    ...(pathSchedule.days[pathKey(tomorrow)] || []).map((d) => ({ ...d, t: d.t + 1440 })),
  ].filter((d) => d.t < today.mins + 120);
  const byDest = new Map();
  for (const d of list) {
    if (!byDest.has(d.to)) byDest.set(d.to, { colors: PATH_COLORS[d.to] || [d.color], times: [], later: [] });
    byDest.get(d.to)[d.t < today.mins + 60 ? 'times' : 'later'].push(d.t);
  }
  for (const [dest, g] of byDest) if (!g.times.length) byDest.delete(dest);
  return { byDest, today };
}

// The timetable is 33 St's only (Penn, Herald Sq): any other PATH station
// (14 St, 23 St, WTC) says the times aren't available instead of showing 33 St's.
const PATH_SCHED_HERE = (HUB.pathStation || '33S') === '33S';
function renderPathSchedule() {
  if (!PATH_SCHED_HERE) { setHTML($('path'), '<p class="empty">PATH times aren’t available right now. Check the screens in the station.</p>'); return; }
  if (pathSchedule === undefined) { loadPathSchedule(); setHTML($('path'), '<p class="empty">Loading PATH times…</p>'); return; }
  if (!pathSchedule) {
    setHTML($('path'), '<p class="empty">PATH times aren’t available right now. Trains from 33 St run to Hoboken and Journal Square.</p>');
    return;
  }
  const { byDest, today } = nextScheduledPath();
  const outdated = pathSchedule.validUntil && today.date > pathSchedule.validUntil;
  // Shown under the times: short, but says they aren't live.
  const note = `<p class="sched-note">Scheduled times, not live.${outdated
    ? ' PATH’s timetable ran to ' + new Date(pathSchedule.validUntil + 'T12:00:00').toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) + ', so times may have changed.'
    : ''}</p>`;
  const lines = [...byDest].map(([dest, g]) => {
    const [first, ...rest] = g.times.slice(0, 3).map((t) => awayDim(t - today.mins, fmtMins(t)));
    const dots = g.colors.map((c) => `<i style="background:${esc(c)}"></i>`).join('');
    const tP = Date.now() / 1000 + (((g.times[0] - nyNow().mins) % 1440) + 1440) % 1440 * 60;
    const pill = pathLateNight(dest, tP) ? LATE_PILL : (holidayOn(tP) ? HOLIDAY_PILL : '');
    // How often trains run: the typical gap between the next few trains.
    const ts = [...g.times, ...g.later].slice(0, 5);
    const gaps = ts.slice(1).map((t, i) => t - ts[i]).sort((a, b) => a - b);
    const every = gaps.length ? `<span class="every-sub">About every ${gaps[Math.floor(gaps.length / 2)]} min</span>` : '';
    return `<div class="sline"${pinAttr(`path|${dest}`, `PATH to ${dest}`, 'PATH')}><span class="pdots" aria-hidden="true">${dots}</span><span class="sdest">${esc(dest)}${pills(pill, pathTrouble(dest))}${every}</span><span class="smins"><b>${first}</b>${rest.length ? ', ' + rest.join(', ') : ''}</span></div>`;
  }).join('');
  setHTML($('path'), renderPathPattern() + (lines || '<p class="empty">No PATH trains are scheduled from 33 St in the next hour.</p>') + note);
}

// ---------- Ferries (World Trade Center; owner, Dec 5: priority 5) ----------
// docs/ferry-data.json (scripts/build-ferries.py): NYC Ferry from Battery Park
// City/Vesey St (St. George route) and NY Waterway from Brookfield Place, by
// destination, for the next 28 days. NYC Ferry's live times come through the
// relay (/nycferry): its feed lists each boat's next stop or two, so a time
// reported at an earlier stop carries its delay forward to Vesey St. NY
// Waterway publishes no live feed: its times are the timetable.
const FERRY_AHEAD_MIN = 90;
let ferryData, ferryLoading = null, ferryLive = null, ferryAlerts = [], ferryLiveAt = 0;
function loadFerries() {
  if (ferryData !== undefined || ferryLoading) return;
  ferryLoading = fetch(`ferry-data.json?v=${BOARD_V}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((d) => { ferryData = d; ferryLoading = null; renderFerries(); });
}
function loadFerryLive() {
  const base = window.PENN_RELAY && String(window.PENN_RELAY).replace(/\/$/, '');
  if (!base || Date.now() - ferryLiveAt < 25000) return;
  ferryLiveAt = Date.now();
  const buf = (u) => fetch(u, { cache: 'no-store', signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status)))).then((b) => new Uint8Array(b));
  buf(`${base}/nycferry`).then((b) => {
    const m = new Map();
    for (const t of PennFeeds.parseTripUpdates(b)) m.set(t.trip, t.stops);
    ferryLive = { at: Date.now(), trips: m };
  }).catch(() => { ferryLive = null; }).then(renderFerries);
  buf(`${base}/nycferry-alerts`).then((b) => { ferryAlerts = PennFeeds.parseRtAlerts(b); }).catch(() => {}).then(() => { renderFerries(); if (board && board.notices) renderAlertsTab(); });
}
// A NYC Ferry boat's live time at Vesey St (epoch s), from the feed: its own
// stop if listed; else an earlier stop's delay carried forward. undefined: no
// live data for it; null: it has already left here.
function ferryLiveTime(trip, schedS, midnight) {
  if (!ferryLive || Date.now() - ferryLive.at > 3 * 60000 || !ferryLive.trips.has(trip)) return undefined;
  const ups = ferryLive.trips.get(trip).filter((u) => u.time);
  const here = ups.find((u) => u.id === '136');
  if (here) return here.time;
  const pre = (ferryData.pre || {})[trip] || {};
  const before = ups.find((u) => u.id in pre);
  if (before) return schedS + Math.max(0, before.time - (midnight + pre[before.id] * 60));
  return ups.length ? null : undefined; // only stops past this one: it has left
}
// The next departures by destination: [{ route, times: [{ at, live, late }] }].
function nextFerries(nowS = Date.now() / 1000) {
  const today = nyNow(), tomorrow = nyNow(1);
  const midnight = Math.floor((nowS - today.mins * 60) / 60) * 60;
  const list = [
    ...(ferryData.days[nyNow(-1).date] || []).filter((d) => d[0] >= 1440).map((d) => [d, midnight - 86400]),
    ...(ferryData.days[today.date] || []).map((d) => [d, midnight]),
    ...(ferryData.days[tomorrow.date] || []).map((d) => [d, midnight + 86400]),
  ];
  const groups = new Map();
  for (const [[mins, ri, trip], mid] of list) {
    const sched = mid + mins * 60;
    let at = sched, live = false;
    if (trip) { const l = ferryLiveTime(trip, sched, mid); if (l === null) continue; if (l !== undefined) { at = Math.max(l, sched); live = true; } }
    if (at < nowS - 30 || at > nowS + FERRY_AHEAD_MIN * 60) continue;
    if (!groups.has(ri)) groups.set(ri, { route: ferryData.routes[ri], ri, times: [] });
    groups.get(ri).times.push({ at, sched, live, late: Math.round((at - sched) / 60) });
  }
  for (const g of groups.values()) g.times.sort((a, b) => a.at - b.at);
  return [...groups.values()].sort((a, b) => a.times[0].at - b.times[0].at);
}
function ferryAlertsHere() {
  return ferryAlerts.filter((a) => (a.routes.includes('SG') || a.stops.includes('136'))
    && (!a.periods.length || a.periods.some(([s, e]) => (!s || s <= Date.now() / 1000) && (!e || e >= Date.now() / 1000))));
}
function renderFerries() {
  renderSiFerry();
  if (!HUB.ferries || !$('ferries')) return;
  if (ferryData === undefined) { loadFerries(); return; }
  if (!ferryData) { setHTML($('ferries'), '<p class="empty">Ferry times aren’t available right now.</p>'); return; }
  loadFerryLive();
  const nowS = Date.now() / 1000;
  const groups = nextFerries(nowS);
  const al = ferryAlertsHere().map((a) => `<p class="walk ferry-alert">${WARN_IC}<b>NYC Ferry:</b> ${esc(a.header || a.text)}</p>`).join('');
  const rows = groups.map((g) => {
    const r = g.route, op = ferryData.sources[r.o].name;
    const ts = g.times.slice(0, 3);
    const t0 = ts[0], mins = Math.max(0, Math.round((t0.at - nowS) / 60));
    const how = t0.live ? (t0.late >= 2 ? `live, ${t0.late} min late` : 'live') : 'scheduled';
    const via = r.via.length ? ` via ${r.via.map(esc).join(', ')}` : '';
    return `<div class="sline ferry" data-k="ferry|${g.ri}"${pinAttr(`ferry|${op}|${r.to}`, `${op} to ${r.to}`, 'Ferries')}><span class="pdots" aria-hidden="true"><i style="background:#${esc(r.color)}"></i></span>`
      + `<span class="sdest">${esc(r.to)}<span class="every-sub">${esc(op)}${via} · ${mins ? `next in ${mins} min` : 'leaving now'}, ${how}</span></span>`
      + `<span class="smins">${ts.map((x, i) => { const c = clock(x.at); return awayDim(Math.max(0, Math.round((x.at - nowS) / 60)), i ? c.hm : `<b>${c.hm}</b>`); }).join(', ')}</span></div>`;
  }).join('');
  let empty = '';
  if (!rows) {
    // Nothing in the next 90 minutes: say when the next boat is.
    const later = [0, 1].flatMap((k) => (ferryData.days[nyNow(k).date] || []).map((d) => [d, k])).find(([d, k]) => k * 1440 + d[0] > nyNow().mins);
    empty = `<p class="empty">No ferries leave in the next ${FERRY_AHEAD_MIN} minutes.${later ? ` Next: ${fmtMins(later[0][0])} ${later[0][0] % 1440 < 720 ? 'AM' : 'PM'}${later[1] ? ' tomorrow' : ''} to ${esc(ferryData.routes[later[0][1]].to)} (${esc(ferryData.sources[ferryData.routes[later[0][1]].o].name)}).` : ''}</p>`;
  }
  const outdated = Object.values(ferryData.sources).some((x) => x.validUntil && nyNow().date > x.validUntil);
  const note = `<p class="sched-note">NYC Ferry: live where its boats report, otherwise scheduled. NY Waterway: scheduled times, not live.${outdated ? ' A timetable has run out, so times may have changed.' : ''}</p>`;
  setHTML($('ferries'), al + (rows || empty) + note);
  holdHeights($('ferries'));
}

// ---------- The Staten Island Ferry (St. George; owner, Dec 14) ----------
// docs/siferry-data.json (scripts/build-siferry.py): NYC DOT's timetable, each
// service's departures from each terminal plus the service calendar and its
// holidays, so every day the feed covers is worked out here. Scheduled times:
// NYC DOT publishes no live ferry feed. Shown in St. George's ferry card
// (#si-ferry) and, for the airport helper, siFerryNext().
let sifData, sifLoading = null;
function loadSiFerry() {
  if (sifData !== undefined || sifLoading) return;
  sifLoading = fetch(`siferry-data.json?v=${BOARD_V}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((d) => { sifData = d; sifLoading = null; renderSiFerry(); });
}
// The services running on a date ("2026-12-14"): the calendar's weekdays, then the date's exceptions.
function sifServices(date) {
  if (!sifData) return [];
  const wd = (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday 0
  const on = new Set();
  for (const [s, c] of Object.entries(sifData.calendar || {})) if (c.days[wd] === '1' && date >= c.start && date <= c.end) on.add(s);
  for (const [s, k] of Object.entries((sifData.exceptions || {})[date] || {})) { if (k === 1) on.add(s); else if (k === 2) on.delete(s); }
  return [...on];
}
// The next boats from a terminal ('stgeorge' or 'whitehall'): [{ at, arr }] in epoch seconds.
function siFerryNext(from = 'stgeorge', n = 4, nowS = Date.now() / 1000) {
  if (!sifData) return [];
  const today = nyNow();
  const midnight = Math.floor((nowS - today.mins * 60) / 60) * 60;
  const out = [];
  for (const k of [0, 1]) {
    const date = nyNow(k).date, mid = midnight + k * 86400;
    const mins = [...new Set(sifServices(date).flatMap((s) => (sifData.services[s] || {})[from] || []))].sort((a, b) => a - b);
    for (const m of mins) {
      const at = mid + m * 60;
      if (at >= nowS - 30) out.push({ at, arr: at + (sifData.ride || 25) * 60 });
    }
  }
  return out.slice(0, n);
}
function renderSiFerry() {
  const el = $('si-ferry');
  if (!el) return;
  if (sifData === undefined) { loadSiFerry(); return; }
  if (!sifData) { setHTML(el, '<p class="empty">Ferry times aren’t available right now.</p>'); return; }
  const nowS = Date.now() / 1000, next = siFerryNext('stgeorge', 4, nowS);
  if (!next.length) { setHTML(el, '<p class="empty">No ferry times for today in NYC DOT’s timetable.</p>'); return; }
  const gap = next.length > 1 ? Math.round((next[1].at - next[0].at) / 60) : 0;
  const t0 = next[0], mins = Math.max(0, Math.round((t0.at - nowS) / 60));
  const outdated = sifData.source && sifData.source.validUntil && nyNow().date > sifData.source.validUntil;
  setHTML(el, `<div class="sline ferry" data-k="siferry"${pinAttr('siferry', 'Staten Island Ferry to Whitehall', 'Ferries')}><span class="pdots" aria-hidden="true"><i style="background:#ff8330"></i></span>`
    + `<span class="sdest">Whitehall<span class="every-sub">${mins ? `next in ${mins} min` : 'leaving now'} · arrives ${clock(t0.arr).hm} ${clock(t0.arr).ap}${gap ? ` · every ${gap} min` : ''}</span></span>`
    + `<span class="smins">${next.map((x, i) => { const c = clock(x.at); return awayDim(Math.max(0, Math.round((x.at - nowS) / 60)), i ? c.hm : `<b>${c.hm}</b>`); }).join(', ')}</span></div>`
    + `<p class="sched-note">Scheduled times from NYC DOT’s timetable; it publishes no live times, so a late or cancelled boat isn’t shown.${outdated ? ' The timetable has run out, so times may have changed.' : ''}</p>`);
}

// ---------- Light rail (Hoboken, Newark Penn; owner, Dec 12) ----------
// docs/lightrail-data.json (scripts/build-light-rail.py, daily): NJ Transit's
// scheduled light rail departures from its bus timetable, by service pattern
// and date. NJ Transit publishes no live light rail data (checked Dec 17:
// its GTFS-realtime lists the trips with no times), so these are
// scheduled times, and a date the file doesn't cover shows none.
const LR_AHEAD_MIN = 90;
let lrData, lrLoading = null;
function loadLightRail() {
  if (lrData !== undefined || lrLoading) return;
  lrLoading = fetch(`lightrail-data.json?v=${BOARD_V}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((d) => { lrData = d && d.stations ? d : null; lrLoading = null; renderLightRail(); });
}
const lrKey = (k) => nyNow(k).date.replace(/-/g, '');
const nyNowAt = (at) => nyNow((at * 1000 - Date.now()) / 86400000).date.replace(/-/g, '');
// This station's departures from (about) now: [{ at, dest }], soonest first.
// Yesterday's after-midnight trains count; tomorrow's when it's late.
function lightRailDeps(st, nowS = Date.now() / 1000, aheadMin = LR_AHEAD_MIN) {
  const midnight = Math.floor((nowS - nyNow().mins * 60) / 60) * 60;
  const out = [];
  for (const k of [-1, 0, 1]) {
    for (const ix of st.dates[lrKey(k)] || []) {
      for (const [m, d] of st.svc[ix] || []) {
        if (k === -1 && m < 1440) continue;
        const at = midnight + k * 86400 + m * 60;
        if (at >= nowS - 30 && at <= nowS + aheadMin * 60) out.push({ at, dest: st.dests[d] });
      }
    }
  }
  return out.sort((a, b) => a.at - b.at);
}
function renderLightRail() {
  const el = $('lightrail');
  if (!HUB.lightRail || !el) return;
  if (lrData === undefined) { loadLightRail(); return; }
  const st = lrData && lrData.stations[HUB.id];
  if (!st) { setHTML(el, '<p class="empty">Light rail times aren’t available right now.</p>'); return; }
  const nowS = Date.now() / 1000;
  if (!st.dates[lrKey(0)]) {
    // No timetable for today (the file ran out, or NJ Transit's new one isn't in yet): no guessing.
    setHTML(el, `<p class="empty">NJ Transit’s light rail timetable for today isn’t on the board yet. Trains run from ${esc(st.at)} to ${st.dests.slice(0, 2).map(esc).join(' and ')}.</p>`);
    return;
  }
  const groups = new Map();
  for (const x of lightRailDeps(st, nowS)) {
    if (!groups.has(x.dest)) groups.set(x.dest, []);
    groups.get(x.dest).push(x.at);
  }
  const rows = [...groups].map(([dest, ts]) => {
    const mins = Math.max(0, Math.round((ts[0] - nowS) / 60));
    const times = ts.slice(0, 3).map((at, i) => { const c = clock(at).hm, m = Math.max(0, Math.round((at - nowS) / 60)); return awayDim(m, i ? c : `<b>${c}</b>`); }).join(', ');
    return `<div class="sline lr" data-k="lr|${esc(dest)}"${pinAttr(`lr|${dest}`, `Light rail to ${dest}`, 'Light rail')}><span class="pdots" aria-hidden="true"><i></i></span>`
      + `<span class="sdest">${esc(dest)}<span class="every-sub">${mins ? `next in ${mins} min` : 'leaving now'}, scheduled</span></span>`
      + `<span class="smins">${times}</span></div>`;
  }).join('');
  let empty = '';
  if (!rows) {
    // Nothing in the next 90 minutes (late at night): say when the first train is.
    const next = lightRailDeps(st, nowS, 24 * 60)[0];
    empty = `<p class="empty">No light rail trains leave in the next ${LR_AHEAD_MIN} minutes.${next ? ` Next: ${clockText(next.at)}${lrKey(0) !== nyNowAt(next.at) ? ' tomorrow' : ''} to ${esc(next.dest)}.` : ''}</p>`;
  }
  setHTML(el, (rows || empty) + '<p class="sched-note">Scheduled times from NJ Transit’s timetable, not live.</p>');
  holdHeights(el);
}

