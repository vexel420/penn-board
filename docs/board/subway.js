// Part of the board engine (was docs/app.js; split Dec 1, owner: "make changes safer").
// The subway: lines, service patterns (late nights, weekends, holidays), suspensions, buses to skipped stops, subway rows.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// ---------- subway lines: colours, station names, reroutes ----------
// docs/subway-data.json is built from the MTA's timetable by
// scripts/build-subway-data.py: every line's colours, every station, and the
// stations each line normally serves.
let subwayData;            // undefined: not loaded yet; null: couldn't load
let subwayDataLoading = null;
function loadSubwayData() {
  if (subwayData !== undefined || subwayDataLoading) return;
  // (If it doesn't load, say on a weak phone connection, it's tried again in
  // 20 s rather than never: line badges and maps depend on it.)
  subwayDataLoading = Promise.all([fetch(`subway-data.json?v=${BOARD_V}`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
    HUB.stationTables ? HUB.stationTables().catch(() => null) : null])
    .then(([d, t]) => {
      subwayDataLoading = null;
      if (!d) { setTimeout(loadSubwayData, 20000); return; }
      // A board for any station (station.html): its stations' own late-night
      // tables beside the hubs' (docs/stations/, hub.js stationTables).
      if (t) for (const k of ['switches', 'nightGaps', 'night', 'runDays', 'expressDays']) d[k] = { ...(d[k] || {}), ...t[k] };
      for (const r of Object.values(d.routes)) r.normalSet = new Set(r.normal);
      subwayData = d; renderSubway(); renderServiceNotices(); if (typeof renderEvents === "function") renderEvents();
      // (Where to, if it's open and was waiting for the stations: where.js loads later.)
      if (typeof renderWhere === "function") renderWhere();
    });
}
// ("S" is the 42 St Shuttle, "GS" in the MTA's data: Dec 1, a grey S in the airport helper.)
const lineInfo = (route) => (subwayData && (subwayData.routes[route] || (route === 'S' && subwayData.routes.GS))) || { label: route, color: '#6b7a70', text: '#ffffff' };
const stationName = (id) => (subwayData && subwayData.stops[id] ? subwayData.stops[id][0] : '');
// Stations on this train's way that its line doesn't normally serve.
// A stop the line doesn't usually make. Another platform of a station the
// line does serve (145 St's lower level, for a C ending there) isn't one:
// same name, same place.
const placeKey = (id) => { const x = subwayData.stops[id]; return x ? `${x[0]}|${x[1].toFixed(3)}|${x[2].toFixed(3)}` : id; };
function unusualStops(route, train) {
  const r = subwayData && subwayData.routes[route];
  if (!r || !train.stops) return [];
  if (!r.normalPlaces) r.normalPlaces = new Set([...r.normalSet].map(placeKey));
  return train.stops.filter((id) => subwayData.stops[id] && !r.normalSet.has(id) && !r.normalPlaces.has(placeKey(id)));
}
// A line named in a sentence ("Use the 2."): its badge, at text size.
const lineName = (route) => bulletHtml(route, 'inl');
// Express runs of the 6 and the 7 (Grand Central) get the MTA's diamond; the
// feed decides express by the stops a train makes (feeds.js serviceAt, from subway-rules.json).
const DIAMOND_NOTE = { 6: 'express in the Bronx', 7: 'express in Queens', F: 'express in Brooklyn' };
// They run local in Manhattan, so they share the local row with the circle
// trains: the bullet and note follow the train shown (t.diamond, feeds.js).
const isDiamond = (g, t) => !!(t && t.diamond);
const bulletShown = new Map(); // row -> diamond shown last, to flip when it changes
function rowBullet(g, t, key) {
  const d = isDiamond(g, t);
  const before = key ? bulletShown.get(key) : undefined;
  if (key) bulletShown.set(key, d);
  return bulletHtml(g.route, `${d ? 'diamond' : ''}${before !== undefined && before !== d ? ' bflip' : ''}`);
}
// A train on the MTA's express track that makes local stops a stop or two on,
// or on the local track then running express (feeds.js patternOf): said under
// its name the same way.
const patternNote = (t) => {
  const p = t && t.pattern;
  if (!p) return '';
  const name = stationName(p.after || p.at);
  if (!name) return '';
  return `<small class="dnote">${p.at ? `stops at ${esc(name)}` : `${p.kind} after ${esc(name)}`}</small>`;
};
const diamondNote = (g, t) => (t && t.special ? specialNote(t) : isDiamond(g, t) ? `<small class="dnote">${DIAMOND_NOTE[g.route] || 'express part of the way'}</small>` : patternNote(t));
// The track the next train leaves from, where trains start their trip (owner,
// Dec 5: "yes build the option one"): Flushing–Main St, World Trade Center,
// 8 Av. The MTA's own track numbers ("M": Flushing's middle track), marked
// "planned" until the MTA confirms the track, a few minutes before it leaves
// (planned tracks do change). Which side of the platform each track is isn't
// in the data, so it isn't said.
// At a venue board during a game (owner, Dec 11: "at sports games we
// incorporate which platform the next subway train will leave from"), every
// row's next train, and a special express always (feeds.js specialRun): the
// trains after the game don't all leave from the usual track (the Mets' site:
// the expresses come in on the middle track). The MTA gives the track, not the
// platform, so the track is what's said.
function trackTag(stnId, route, dir, t) {
  if (!t || !t.track) return '';
  const ends = subwayData && subwayData.terminals && subwayData.terminals[route];
  const startsHere = !!ends && (ends[dir === 'N' ? 'S' : 'N'] || []).includes(stnId);
  if (!startsHere && !t.special && !gameTracks()) return '';
  const m = /^[A-Z]?([1-9])$/.exec(t.track);
  const name = t.track === 'M' ? 'Middle track' : m ? `Track ${m[1]}` : '';
  if (!name) return '';
  // The platform it's reached from, where the hub knows its layout (hub.js
  // `platforms`: Mets-Willets Point, from its published layout, not the MTA).
  const plat = ((HUB.platforms || {})[stnId] || {})[t.track];
  const title = `${t.trackPlanned ? 'The track the MTA plans; it can change before the train leaves' : 'The track the MTA says this train is on'}${plat ? `. Reached from the ${plat}.${t.track === 'M' && HUB.platformNote ? ` ${HUB.platformNote}` : ''}` : ''}`;
  return ` <span class="trk-tag${t.trackPlanned ? ' planned' : ''}" title="${esc(title)}">${name}${plat ? ` · ${esc(plat)}` : ''}${t.trackPlanned ? ' <small>planned</small>' : ''}</span>`;
}
const gameTracks = () => !!HUB.venue && typeof gameOnHere === 'function' && gameOnHere();
// The special express pill (feeds.js specialRun) and, under the name, its next
// stop: the stops it skips to get there are the point of it.
// (The bolt is shared with the railroads' game-day trains: railSpecialHtml, board/rail-help.js.)
const BOLT_ICON = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z" fill="currentColor"/></svg>';
const SPECIAL_PILL = `<span class="late-pill spx-pill" title="An extra express train for the crowd: not in the regular timetable">${BOLT_ICON}Special express</span>`;
const specialNote = (t) => {
  const next = t && t.special && t.stops && stationName(t.stops[1]);
  return next ? `<small class="dnote">next stop ${esc(next)}</small>` : '';
};
// How many platform columns the last draw used, to redraw when a resize changes it.
let platColsShown = 0, platColsTimer = 0;
addEventListener('resize', () => {
  if (!HUB.platCols || typeof renderSubway !== 'function') return;
  clearTimeout(platColsTimer);
  platColsTimer = setTimeout(() => {
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const w = ($('subway') && $('subway').clientWidth) || innerWidth;
    const fit = Math.max(1, Math.floor((w + rem) / (17.5 * rem)));
    const per = Math.ceil(HUB.platCols.length / Math.min(fit, HUB.platCols.length));
    if (Math.ceil(HUB.platCols.length / per) !== platColsShown) renderSubway();
  }, 250);
});
function bulletHtml(route, extraClass = '') {
  // The express runs of the 6, 7 and F, as the MTA's alerts name them ("7X"):
  // always the diamond of the line, never a "7X" circle (owner, Dec 5: "The 7X
  // bug is still on some boards"; the notice headings drew the alert's lines).
  const x = /^([67F])X$/.exec(route || '');
  if (x) return bulletHtml(x[1], `${extraClass} diamond`.trim()).replace(/aria-label="[^"]*"/, `aria-label="${x[1]} express train"`);
  const l = lineInfo(route);
  return `<span class="bullet ${extraClass}${l.label.length > 2 ? ' wide' : ''}" style="background:${esc(l.color)};color:${esc(l.text)}" aria-label="${esc(l.label)} train">${esc(l.label)}</span>`;
}

// ---------- subway service pattern: late nights, weekends, holidays, weather ----------
// The A (8 Av) and the 2 (7 Av) run express through Penn by day and local
// late at night. When they switch, per direction and day, comes from the MTA
// timetable (subway-data.json "switches", minutes after the service day's
// midnight). Phases for one line in one direction:
//   day      normal daytime service
//   started  the first late-night train has set off; express trains still due
//            (banner: late-night service has started, last express leaves at...)
//   night    no more express trains until morning ("No express trains late nights")
//   morning  the first daytime express has set off but hasn't reached Penn
//            (banner: daytime service has started)
const ICON = {
  moon: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" fill="currentColor"/></svg>',
  sun: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.5" fill="currentColor"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8"/></g></svg>',
  warn: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 2 21h20zm0 6v6m0 2.2v1.6" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>',
  cal: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M3.5 10h17M8 3v4M16 3v4" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="7" y="13" width="4" height="4" rx=".5" fill="currentColor"/></svg>',
  star: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" fill="currentColor"/></svg>',
  snow: '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2v20M3.3 7l17.4 10M3.3 17l17.4-10M9 3.5l3 2.5 3-2.5M9 20.5l3-2.5 3 2.5"/></g></svg>',
};
const subwayNoticeText = () => ((board && board.notices && board.notices.subway) || []).map((n) => `${n.type} ${n.text}`).join('\n');
// The MTA's own word that today runs another day's schedule: "Subways operate on
// a Sunday Schedule for Christmas Day". (None of its texts says "holiday", which
// this used to look for: Dec 25.) { day: 'sunday' or 'saturday', holiday: it's
// for a named day }, from a notice in effect now about the whole subway (St.
// George: the Staten Island Railway), or null.
function scheduleNotice() {
  // (Its own dates checked too: a board left open without a connection still has
  // yesterday's notices.)
  const nowS = Date.now() / 1000, on = (n) => happeningNow(n) && (!(n.periods || []).length || n.periods.some(([a, b]) => a <= nowS && nowS <= b));
  for (const n of (board && board.notices && board.notices.subway) || []) {
    const m = on(n) && /\b(?:subways?|staten island railway)\b[^.]*\b(sunday|saturday) schedule\b([^.]*)/i.exec(n.text);
    if (m) return { day: m[1].toLowerCase(), holiday: /\bfor\b.*\b(day|thanksgiving)\b|\bholiday\b/i.test(m[2]) };
  }
  return null;
}
const weatherNotice = () => /severe weather|winter weather|snow|storm|hurricane|flood/i.test(subwayNoticeText());
// Major holidays, when the subway runs its Sunday schedule (the MTA's
// pattern: New Year's Day, Memorial Day, July 4, Labor Day, Thanksgiving,
// Christmas). date: "2026-11-26".
function subwayHoliday(date) {
  const [y, m, d] = date.split('-').map(Number);
  const wd = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 Sunday
  const nth = Math.ceil(d / 7), last = d + 7 > new Date(Date.UTC(y, m, 0)).getUTCDate();
  return (m === 1 && d === 1) || (m === 7 && d === 4) || (m === 12 && d === 25)
    || (m === 5 && wd === 1 && last) || (m === 9 && wd === 1 && nth === 1) || (m === 11 && wd === 4 && nth === 4);
}
// On a holiday the MTA says which schedule runs; use that day's switch times.
// Without a notice, the holiday calendar above (Sunday schedule).
function scheduleToday(day) {
  const n = scheduleNotice();
  return n ? n.day : subwayHoliday(nyNow().date) ? 'sunday' : day;
}
// The subway schedule a day runs (x: from nyNow or nyDayAt): today's as
// above, other days by the holiday calendar.
const subSched = (x) => (x.date === nyNow().date ? scheduleToday(x.day) : subwayHoliday(x.date) ? 'sunday' : x.day);
const fmtClock = (t) => {
  const m = ((t % 1440) + 1440) % 1440, h = Math.floor(m / 60);
  return `${h % 12 || 12}:${String(m % 60).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
};
const morningReached = new Set(); // date|station|line|dir once the first daytime express shows "now"
// The first daytime train has already left this station: it was due 3+ min ago
// and the earliest one listed now is 8+ min after it. (A board opened after it
// passed never saw it show "now"; owner, Nov 26: the C banner stayed at Times
// Square after Penn's had cleared.) A late first train (under 8 min) still counts as coming.
// The train this board first saw coming while the banner was up, per banner:
// once its time has passed, it has arrived (the board refreshes every 30 s and
// can miss its "now"; owner, Nov 26: the banners must go once the first
// daytime express arrives, on every board).
const morningWatch = new Map();
function morningArrived(key, here, line, dir, svc, nowS) {
  const times = here.filter((g) => g.route === line && g.dir === dir && (!svc || (g.svc || 'local') === svc))
    .flatMap((g) => g.trains.map((t) => t.time)).filter((t) => t >= nowS - 30);
  if (times.some((t) => t - nowS < 30)) return true; // showing "now"
  const seen = morningWatch.get(key);
  if (seen != null && nowS > seen + 30) return true;
  if (seen == null && times.length) morningWatch.set(key, Math.min(...times));
  return false;
}
function firstMorningGone(here, line, dir, svc, untilMins, nowS) {
  if (untilMins == null) return false;
  const due = minsToEpoch(untilMins);
  if (nowS < due + 180) return false;
  const times = here.filter((g) => g.route === line && g.dir === dir && (!svc || (g.svc || 'local') === svc))
    .flatMap((g) => g.trains.map((t) => t.time)).filter((t) => t >= nowS - 30);
  return times.length > 0 && Math.min(...times) >= due + 480;
}

// The next day a line runs here (or runs express), when tomorrow it doesn't:
// subway-data.json runDays / expressDays list the days, for the lines that
// skip some (the W, B, M, Z and the weekday F on weekends; the 5's Bronx
// express). { entry, k: days ahead, wd: 'Mon' }, or null when tomorrow is one.
// (Dec 12: a Friday night said "No W trains until 7:42 AM"; Monday's.)
function nextServiceDay(table, stationId, line, dir, entries) {
  const days = ((((subwayData && subwayData[table]) || {})[stationId] || {})[line] || {})[dir];
  if (!days || days.includes(subSched(nyNow(1)))) return null;
  for (let k = 2; k <= 8; k++) {
    const d = nyNow(k), s = subSched(d);
    if (days.includes(s) && entries[s]) return { entry: entries[s], k, wd: d.wd };
  }
  return null;
}
// "7:42 AM", or "Mon 7:42 AM" when that's after tomorrow (untilDay).
const svcUntilText = (st) => `${st.untilDay ? `${st.untilDay} ` : ''}${fmtClock(st.until)}`;

function switchState(stationId, line, dir) {
  const sw = subwayData && subwayData.switches && ((subwayData.switches[stationId] || {})[line] || {})[dir];
  if (!sw) return null;
  const today = nyNow(), yest = nyNow(-1), tom = nyNow(1);
  const T = sw[subSched(today)], Y = sw[subSched(yest)], N = sw[subSched(tom)];
  if (!T) return null;
  const m = today.mins;
  const key = `${today.date}|${stationId}|${line}|${dir}`;
  let phase, lastExpress, until, untilDay = '';
  // (Dec 10, St. George: an express that stops in the evening, the SIR's or the
  // 6's, runs only at rush hours; before midnight the board doesn't call that
  // "late nights". After midnight it is late nights for every line.)
  const evening = m >= 12 * 60 && (T.nightStart ?? 1440) < 21 * 60;
  if (m >= 12 * 60) {
    phase = m < T.nightStart ? 'day' : m < T.lastExpress ? 'started' : 'night';
    lastExpress = T.lastExpress;
    until = N ? N.firstExpressPenn : T.firstExpressPenn;
    // (No express at all tomorrow, the 5 at 3 Av-149 St on a Friday night:
    // the next day that has one.)
    const nx = !N && nextServiceDay('expressDays', stationId, line, dir, sw);
    if (nx) { until = nx.entry.firstExpressPenn; untilDay = nx.wd; }
  } else if (Y && m + 1440 < Y.lastExpress) {
    // Just after midnight, yesterday's express trains can still be due.
    phase = m + 1440 >= Y.nightStart ? 'started' : 'day';
    lastExpress = Y.lastExpress;
    until = T.firstExpressPenn;
  } else {
    until = T.firstExpressPenn;
    if (m < T.firstExpressStart) phase = 'night';
    else if (!morningReached.has(key) && m < T.firstExpressPenn + 30) phase = 'morning';
    else phase = 'day';
  }
  return { phase, lastExpress, until, untilDay, key, evening };
}

// Lines with no trains from Penn late at night (the C; the 3 downtown, which
// ends at Penn), from the timetable: subway-data.json "nightGaps" holds the
// last train before the break, the first after it, and when that first
// morning train sets off. Phases: 'night' (no trains), then 'morning' from
// when the first train sets off until one shows "now" at Penn ("Daytime
// service has started on the C").
function nightGapState(stationId, line, dir) {
  const g = subwayData && subwayData.nightGaps && ((subwayData.nightGaps[stationId] || {})[line] || {})[dir];
  if (!g) return null;
  const today = nyNow(), tom = nyNow(1);
  const T = g[subSched(today)];
  if (!T) return null;
  // (No trains here at all tomorrow, the W on a Friday night: the next day
  // that has them, by name; untilK, how many days ahead.)
  const nx = nextServiceDay('runDays', stationId, line, dir, g);
  const N = nx ? nx.entry : g[subSched(tom)] || T;
  const m = today.mins;
  const key = `${today.date}|${stationId}|${line}|${dir}|gap`;
  // (A last train just after midnight, the weekend shuttle's 12:00 AM or the
  // 3's 12:03 AM at 14 St: the break starts in the small hours, so the
  // afternoon and evening come before it. Dec 12: all weekend afternoon read
  // as the night, which hid a weekend shuttle suspension's message.) `after`
  // is then on the evening's clock (24:03), as the callers count it.
  const small = T.after < 3 * 60 && T.after < T.until && T.until < 12 * 60;
  if (small && m >= 12 * 60) return m >= T.after + 1440 - 60 ? { ...T, after: T.after + 1440, phase: 'countdown', left: T.after + 1440 - m, key } : null;
  if (small && m <= T.after) return { ...T, phase: 'countdown', left: T.after - m, key };
  if (small && m < (T.firstStart ?? T.until)) return { ...T, after: T.after + 1440, phase: 'night', key };
  if (m >= 12 * 60 && m > T.after) return { ...T, until: N.until, untilDay: nx ? nx.wd : '', untilK: nx ? nx.k : 1, phase: 'night', key };
  // The hour before the last train: count down to it.
  if (m >= 12 * 60 && m >= T.after - 60) return { ...T, phase: 'countdown', left: T.after - m, key };
  if (m < 12 * 60 && m < (T.firstStart ?? T.until)) return { ...T, phase: 'night', key };
  if (m < 12 * 60 && !morningReached.has(key) && m < T.until + 30) return { ...T, phase: 'morning', key };
  return null;
}
// A line that isn't running now from a station, by the timetable: in its
// break there (nightGaps), or not running at all today (runDays: the W, B, M
// and Z on weekends). Which way: its stations' order, north to south. For the
// airport routes (Dec 12: The Hub offered "5 to 14 St-Union Sq" at 11 PM; the
// 5 had stopped for the night).
// The station that tells: `from` when it's a hub station (the timetable was
// read there: a line with no break there runs all night, the F at Herald Sq),
// else the first hub station on the way to `to` (a change of trains on the
// way). (Dec 12, 4:24 AM: Atlantic Terminal's LaGuardia sheet was empty. The
// F at Herald Sq took Court Sq's weekday-only break, and the N at Canal St,
// which stops there only at night, read its daytime break as the night.)
function lineOffNow(route, from, to) {
  const r = subwayData && subwayData.routes && subwayData.routes[route];
  const n = (r && r.normal) || [];
  const a = n.indexOf(from), b = n.indexOf(to);
  if (a < 0 || b < 0 || a === b) return false;
  const dir = b > a ? 'S' : 'N';
  const pick = (table, st) => (((subwayData[table] || {})[st] || {})[route] || {})[dir];
  const hubStation = (st) => ['nightGaps', 'night', 'switches'].some((t) => (subwayData[t] || {})[st]);
  const now = nyNow(), today = subSched(now), m = now.mins;
  // On a 24-hour clock that can run past midnight: after lo, before hi.
  const within = (x, lo, hi) => (lo <= hi ? x > lo && x < hi : x > lo || x < hi);
  // (A stand-in's break must be the night's, over 3:30 AM and not noon: the 4
  // stops at 51 St only late at night, so its break there is the day; the Z
  // runs only in the rush hours.)
  const nightly = (e) => { const w = e[today] || e.weekday; return !w || (within(3.5 * 60, w.after, w.until) && !within(12 * 60, w.after, w.until)); };
  const step = b > a ? 1 : -1;
  for (let i = a; i !== b + step; i += step) {
    const st = n[i];
    if (!hubStation(st)) continue;
    const e = pick('nightGaps', st), days = pick('runDays', st);
    if (st !== from && e && !nightly(e)) continue;
    if (days && !days.includes(today)) return true;
    const w = e && e[today];
    if (!w) return false;
    // In its break: from its last train until the first after it sets off.
    const end = w.firstStart != null && within(w.firstStart, w.after, w.until) ? w.firstStart : w.until;
    return within(m, w.after, end);
  }
  return false;
}
// A train at Penn at this time (epoch seconds) is a late-night train when its
// own line runs its late-night timetable then: subway-data.json "night" has,
// per line, direction and day, when trains start running 15+ min apart in the
// evening ("from") and when they come closer together again in the morning
// ("to"), from the MTA timetable. Each line ramps up at its own time, so the
// pills drop off line by line, and each stays on its train until it leaves.
const nyDayAt = (epoch) => {
  const p = {};
  nyParts.formatToParts(new Date(epoch * 1000)).forEach((x) => { p[x.type] = x.value; });
  return { day: p.weekday === 'Sat' ? 'saturday' : p.weekday === 'Sun' ? 'sunday' : 'weekday', mins: +p.hour * 60 + +p.minute, date: `${p.year}-${p.month}-${p.day}` };
};
function lateNightTrain(stationId, route, dir, epoch, code) {
  const w = subwayData && subwayData.night && ((subwayData.night[stationId] || {})[route] || {})[dir];
  if (!w) return nightOnlyStop(stationId, route, dir, epoch);
  const at = nyDayAt(epoch), m = at.mins, day = at;
  const sched = (x) => w[subSched(x)];
  // (Dec 10, St. George: the SIR's "night" in the timetable starts when its
  // rush-hour express ends, at 7:51 PM. Before midnight that's the evening, not
  // late nights: no pill, as with the heading's tag, renderSubwayTags.)
  if (m >= 12 * 60 && sched(day) && sched(day).from < 21 * 60) return false;
  // By the clock: inside the line's late-night hours here, at least `slack`
  // minutes from either end of them.
  const clock = (slack, slackFrom = slack) => {
    if (m >= 12 * 60) { const T = sched(day); return !!T && T.from >= 12 * 60 && m >= T.from + slackFrom; }
    // After midnight: the night began the evening before (or just after midnight).
    const T = sched(day), Y = sched(nyDayAt(epoch - 86400));
    if (!T || m >= T.to - slack) return false;
    return !Y || Y.from >= 12 * 60 || m >= Y.from + slackFrom;
  };
  // Like PATH: go by which scheduled trip this train is (its id in the live
  // feed). A night train running late keeps its pill until it leaves Penn; a
  // day train never gets one. Morning: today's early trips, or last night's
  // trips listed past midnight (start 24:00+, id 144000 and up).
  if (code) {
    const T = sched(day), Y = sched(nyDayAt(epoch - 86400));
    // After midnight, a trip that set off before midnight is last night's,
    // even with an id under 144000 (owner's audit, Dec 5: the F that leaves
    // Jamaica at 11:23 PM, 140300, is at 23 St at 12:08 AM, and took the pill
    // of the next night's 11:23 PM train).
    const lastNight = m < 12 * 60 && (code >= '144000' || +code / 100 > m + 60);
    const list = lastNight ? Y : T;
    const exact = !!(list && list.trips && list.trips.includes(code));
    if (exact) return true;
    // The live feed's id can be a few minutes off the timetable's (owner, Nov
    // 28: the 4:34 AM uptown 7 was 027150, its late-night trip 027650, and got
    // the weekend pill). Within 5 minutes of a late-night trip, and inside the
    // late-night hours by the clock: late night.
    const near = (x) => !!(x && x.trips && x.trips.some((c) => Math.abs(+c - +code) <= 500));
    if (near(list)) return clock(0);
    // Not a late-night trip in the timetable: a day train, or a trip the
    // timetable doesn't have at all (weekend work adds its own: owner, Dec 5,
    // the 2:33 AM uptown F at 23 St and 14 St, 011600, rerouted via the C in
    // Brooklyn, had no pill). Go by the clock, well inside the late-night
    // hours so a day train at either edge still has none. After midnight on
    // today's own trip, from when last night's late-night service began
    // (Friday night at 23 St: the 12:34 AM F is Friday's last, the 12:47 AM is
    // Saturday's first, and Saturday's own night "starts" at 1:07 AM).
    return lastNight || m >= 12 * 60 ? clock(30) : clock(30, 0);
  }
  return clock(0);
}
// A line that stops here only late at night (the 2 at 59 St, the 4 at Canal
// St, the N at Canal St and Cortlandt St): subway-data.json "nightGaps" has
// its break here over the middle of the day. Its trains outside that break
// are late-night trains (owner, Dec 5: none had a pill).
function nightOnlyStop(stationId, route, dir, epoch) {
  const g = subwayData && subwayData.nightGaps && ((subwayData.nightGaps[stationId] || {})[route] || {})[dir];
  if (!g) return false;
  const at = nyDayAt(epoch), m = at.mins;
  const inGap = (x, t) => (x.after <= x.until ? t > x.after && t < x.until : t > x.after || t < x.until);
  // (Its trains run only at night: the last before the break by 8 AM, the
  // first after it from 8 PM. Not the Z, which runs only in the rush hours.)
  const overDay = (x) => !!x && inGap(x, 12 * 60) && x.after <= 8 * 60 && (x.until >= 20 * 60 || x.until <= 3 * 60);
  // (Each day's timetable holds its own small hours, so the day the train runs.)
  const T = g[subSched(at)];
  if (!overDay(T)) return false;
  // A train here in the middle of the day is a reroute, not the night; the
  // last one of the night running a little late keeps its pill.
  return !inGap(T, m) || (m < 12 * 60 && m <= T.after + 30);
}

// A line with no late-night trains in either direction (the C), by the
// timetable: its messages name no direction. (The 3 stops only downtown.)
const bothWaysOff = (stationId, line) => {
  const g = subwayData && subwayData.nightGaps && (subwayData.nightGaps[stationId] || {})[line];
  return !!(g && g.N && g.S);
};

// The A and the 2 run local late at night: once that switch has begun (and
// until the first daytime express reaches Penn), their local trains are
// late-night trains, even before trains get 15+ minutes apart.
// Judged by the train's own time at Penn: after the first late-night train
// sets off (evening), or before the first daytime express reaches Penn.
const localNight = (stationId, g, dir, epoch) => {
  if (g.svc !== 'local') return false;
  const sw = subwayData && subwayData.switches && ((subwayData.switches[stationId] || {})[g.route] || {})[dir];
  if (!sw) return false;
  const t = epoch ?? (g.trains && g.trains[0] && g.trains[0].time) ?? Date.now() / 1000;
  const at = nyDayAt(t), mins = at.mins;
  const T = sw[subSched(at)];
  if (!T) return false;
  // (Dec 10: an express that stops in the evening, the SIR's or the 6's: its
  // locals before midnight aren't late-night trains; switchState `evening`.)
  return mins >= 12 * 60 ? T.nightStart >= 21 * 60 && mins >= T.nightStart : mins < T.firstExpressPenn;
};

// The 3 stops running downtown from Penn late at night (it only runs Penn
// to Harlem): once the last downtown 3 has left, uptown 3 trains are on
// their late-night pattern, until downtown trains start again in the morning.
// (Any line that stops one way only at Penn at night, per nightGaps.)
const cutbackNight = (stationId, route, dir, epoch) => {
  const ng = subwayData && subwayData.nightGaps && (subwayData.nightGaps[stationId] || {})[route];
  const other = dir === 'N' ? 'S' : 'N';
  if (!ng || ng[dir] || !ng[other]) return false;
  const at = nyDayAt(epoch), mins = at.mins;
  if (mins >= 12 * 60) {
    const g = ng[other][subSched(at)];
    return !!g && g.after >= 12 * 60 && mins > g.after;
  }
  const g = ng[other][subSched(nyDayAt(epoch - 86400))];
  return !!g && mins < g.until && (g.after >= 12 * 60 || mins > g.after);
};

// ---------- a line suspended by a notice (planned overnight work) ----------
// The notice's next period (in effect now, or starting within 4 hours) that
// suspends this line at this Penn station.
function suspensionFor(stnId, line, nowS) {
  let best = null;
  for (const n of (board && board.notices && board.notices.subway) || []) {
    if (n.preview || !/suspend/i.test(n.type) || !(n.lines || []).includes(line) || !((n.affected || {})[line] || []).includes(stnId)) continue;
    for (const [start, end] of n.periods || []) {
      if (end > nowS && start - nowS < 4 * 3600 && (!best || start < best.start)) best = { n, start, end };
    }
  }
  return best;
}
// Which section (express or local) a line's trains are listed in this way.
function lineSection(here, stnId, line, dir) {
  const g = here.find((x) => x.route === line && x.dir === dir);
  if (g) return g.svc || 'local';
  const gap = subwayData && subwayData.nightGaps && ((subwayData.nightGaps[stnId] || {})[line] || {})[dir];
  const any = gap && Object.values(gap)[0];
  const rules = PennFeeds.subwayRules && PennFeeds.subwayRules();
  return any ? any.svc : ((rules && rules.usual[`${stnId}|${line}|${dir}`]) || 'local');
}
// Other lines at this station to use instead of `line` going this way,
// judged by where the trains go on the map, not by stops in common (owner,
// Nov 23): a line counts if it takes you at least ALT_REACH of the way
// toward the missing line's last stop (its main last stops, from the
// timetable), measured as the distance covered before the two lines part.
// Uptown C (168 St): the A, which goes on to Inwood; not the E, which turns
// off to Queens. Downtown C (Euclid Av): the A. Missing E uptown (Jamaica):
// nothing here goes there. Two stations within 400 m count as one (Chambers
// St for World Trade Center). Best first; none if nothing goes that way.
// `skip` leaves out lines not running.
const ALT_REACH = 0.7;
const kmBetween = (a, b) => { const dy = (a[1] - b[1]) * 111.2, dx = (a[2] - b[2]) * 111.2 * Math.cos(a[1] * Math.PI / 180); return Math.hypot(dx, dy); };
function directionAlts(stn, line, dir, skip = () => false) {
  const r = subwayData && subwayData.routes[line];
  const here = subwayData && subwayData.stops[stn.id];
  const ends = ((subwayData && subwayData.terminals && subwayData.terminals[line]) || {})[dir] || [];
  if (!r || !here || !ends.length) return [];
  const pos = (id) => subwayData.stops[id];
  const scores = stn.lines.filter((l) => l !== line && !skip(l) && subwayData.routes[l]).map((l) => {
    const alt = [...subwayData.routes[l].normalSet].map(pos).filter(Boolean);
    let reach = 0;
    for (const end of ends) {
      const t = pos(end);
      if (!t) continue;
      const total = kmBetween(here, t);
      if (total < 0.5) continue;
      // The missing line's stops the other line also serves (or has a
      // station beside), beyond this station: the one nearest its last stop.
      let nearest = Infinity;
      for (const id of r.normalSet) {
        const x = pos(id);
        if (!x || kmBetween(x, here) < 0.3 || kmBetween(x, t) >= total) continue;
        if (alt.some((y) => kmBetween(x, y) < 0.4)) nearest = Math.min(nearest, kmBetween(x, t));
      }
      if (isFinite(nearest)) reach = Math.max(reach, (total - nearest) / total);
    }
    return { l, reach };
  });
  return scores.filter((x) => x.reach >= ALT_REACH).sort((a, b) => b.reach - a.reach).map((x) => x.l);
}
// The lines a notice itself names, at this station (the MTA's own advice).
const noticeAlts = (n, stn, line) => [...new Set([...String(`${n.desc || ''}`).matchAll(/\[([A-Z0-9]{1,2})\]/g)].map((m) => m[1].replace(/^([67F])X$/, '$1')))].filter((l) => l !== line && stn.lines.includes(l));

// The fastest way to where a missing line goes (subway-guide.json, built
// from the MTA timetable by scripts/build-subway-guide.py): a direct line,
// or one change inside the subway, by travel time (owner, Nov 24).
let subwayGuide, subwayGuideLoading = null;
function loadSubwayGuide() {
  if (subwayGuide !== undefined || subwayGuideLoading) return;
  subwayGuideLoading = fetch('subway-guide.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((d) => { subwayGuide = d; subwayGuideLoading = null; if (board) { slideStarted = -Infinity; renderSubway(); } });
}
const shortStop = (id) => String((subwayGuide && subwayGuide.names[id]) || stationName(id) || id).split('-')[0].trim();
const linesText = (ls0) => { const ls = [...ls0].sort((a, b) => String(a).localeCompare(String(b), 'en', { numeric: true })); return `${ls.slice(0, -1).map(lineName).join(', ')}${ls.length > 1 ? ' or ' : ''}${lineName(ls[ls.length - 1])}`; };
// The plan to show now: the fastest whose first train is running.
function guidePlan(stn, line, dir, here, nowS) {
  const byDir = ((subwayGuide && subwayGuide.plans[stn.id]) || {})[line] || {};
  // A shuttle runs one way from the hub; the board files it under one direction (feeds.js).
  const per = byDir[dir] || (/^(GS|FS|H)$/.test(line) ? byDir.N || byDir.S : null) || {};
  const e = (nyNow().mins < 5 * 60 ? per.night : per.day) || {};
  for (const p of e.plans || []) {
    const l0 = p.legs[0];
    const first = l0.routes.filter((l) => here.some((x) => x.route === l && x.dir === l0.dir && x.trains.some((t) => t.time >= nowS - 30)));
    if (first.length) return { ...p, legs: [{ ...l0, routes: first }, ...p.legs.slice(1)], walk: e.walk };
  }
  return e.walk ? { legs: [], walk: e.walk } : null;
}
// A line's name in a sentence; the 42 St and other shuttles are "the shuttle".
const routesText = (rs) => (rs.every((r) => /^(GS|FS|H|S)$/.test(r)) ? 'shuttle' : linesText(rs.filter((r) => !/^(GS|FS|H|S)$/.test(r))));
// What to do instead, as short sentences: the MTA notice's own advice
// first; then the fastest plan ("Take the 3 to Times Sq, the shuttle to
// Grand Central, then the 4 or 5."), with walking through Penn Station to
// the other subway station as a second choice; then a line going the same way.
function suggestionHtml(stn, line, dir, here, nowS, n) {
  // Only lines with trains going this way now (owner, Dec 4: at 59 St overnight
  // the A's notice named the D and the D's named the A, both suspended uptown:
  // "No A, use the D" and "No D, use the A").
  const running = (l) => here.some((x) => x.route === l && x.dir === dir && x.trains.some((t) => t.time >= nowS - 30));
  const named = n ? noticeAlts(n, stn, line).filter(running) : [];
  if (named.length) return `Use the ${linesText(named)}.`;
  const p = guidePlan(stn, line, dir, here, nowS);
  // (From a station with no other line, the walk can go on with a change:
  // "walk through Grand Central to the 4, 5 or 6 to 59 St, then the N or W to Queensboro Plaza".)
  const walkThen = (w) => (w.then ? ` to ${esc(shortStop(w.to))}, then ${w.then.map((l) => `the ${routesText(l.routes)} to ${esc(shortStop(l.to))}`).join(', then ')}` : '');
  const walk = p && p.walk ? `<span class="src">Or walk through ${esc(HUB.name)} to the ${routesText(p.walk.routes)}${walkThen(p.walk)}.</span>` : '';
  // The fastest plan starts the other way (down to 42 St and back up) while
  // the walk is to a line going this way: the walk first (owner, Dec 4).
  if (p && p.walk && p.legs.length && p.legs[0].dir !== dir && !p.walk.then) return `Walk through ${esc(HUB.name)} to the ${routesText(p.walk.routes)}.`;
  if (p && p.legs.length === 1) return `Use the ${routesText(p.legs[0].routes)}${p.legs[0].dir !== dir ? (p.legs[0].dir === 'N' ? ' uptown' : ' downtown') : ''}.${walk}`;
  if (p && p.legs.length > 1) {
    const ls = p.legs;
    const way = ls[0].dir !== dir ? (ls[0].dir === 'N' ? ' uptown' : ' downtown') : '';
    const mid = ls.slice(1, -1).map((l) => `the ${routesText(l.routes)} to ${esc(shortStop(l.to))}, `).join('');
    return `Take the ${routesText(ls[0].routes)}${way} to ${esc(shortStop(ls[0].to))}, ${mid}then the ${routesText(ls[ls.length - 1].routes)}.${walk}`;
  }
  const alts = directionAlts(stn, line, dir, (l) => !here.some((x) => x.route === l && x.dir === dir));
  if (alts.length) return `Use the ${linesText(alts)}.${walk}`;
  return walk ? walk.replace('<span class="src">Or walk', '<span>Walk') : '';
}
const howHtml = (h) => (h ? `<span class="how">${h}</span>` : '');

// Nothing leaving a platform one way because of a suspension (owner, Dec 4: at
// 59 St-Columbus Circle overnight the A and D end there and no B or C run, so
// nothing goes uptown; "we need service advisories explaining how to get uptown
// and alternative options"). At the top of that direction: the MTA's
// headlines, the hub's other platforms going the same way (live), and the
// MTA's own shuttle buses and travel alternatives.
// The MTA's text, line by line: its shuttle bus lines, and its "Travel alternatives:" list.
function mtaAlternatives(desc) {
  const lines = String(desc || '').split('\n').map((x) => x.trim()).filter(Boolean);
  const buses = lines.filter((x) => /^(\[shuttle bus icon\]\s*)?(free )?shuttle bus(es)? (run|runs|provide|operate)/i.test(x) && !/:$/.test(x));
  const alts = [];
  let on = false;
  for (const x of lines) {
    if (/^travel alternatives:?$/i.test(x)) { on = true; continue; }
    if (on && (/:$/.test(x) || /^(note|what.?s happening|travel tip)\b/i.test(x))) on = false;
    if (on) alts.push(x);
  }
  return { buses, alts };
}
function dirAdvisory(stn, here, dir, nowS) {
  if (here.some((g) => g.dir === dir && g.trains.some((t) => t.time >= nowS - 30))) return '';
  const sus = stn.lines.map((l) => ({ l, s: suspensionFor(stn.id, l, nowS) }))
    .filter((x) => x.s && x.s.start <= nowS + 60 && dirMatch(x.s.n, dir));
  if (!sus.length) return '';
  // Lines that end here under a notice (the D: "No D between 161 St and 59 St").
  for (const l of stn.lines) {
    if (sus.some((x) => x.l === l)) continue;
    const n = ((board.notices && board.notices.subway) || []).find((x) => !x.preview && happeningNow(x) && (x.lines || []).includes(l) && /reroute|suspend/i.test(x.type) && dirMatch(x, dir));
    const p = n && (n.periods || []).find(([a, b]) => a <= nowS + 60 && b > nowS);
    if (p) sus.push({ l, s: { n, start: p[0], end: p[1] } });
  }
  const heading = String((DIRS[stn.id] || {})[dir] || '');
  const way = /^uptown/i.test(heading) ? 'uptown ' : /^downtown/i.test(heading) ? 'downtown ' : '';
  const back = Math.min(...sus.map((x) => resumesAt(stn.id, x.l, dir, x.s.end)));
  const until = isFinite(back) ? ` until ${clockText(back)}` : '';
  const notices = [...new Map(sus.map((x) => [x.s.n.id, x.s.n])).values()];
  const items = [];
  // The hub's other platforms with trains going the same way now.
  for (const o of HUB.stations) {
    if (o.id === stn.id) continue;
    const gs = board.subway.filter((g) => (g.trains[0] && g.trains[0].stops ? g.trains[0].stops[0] : '') === o.id && g.dir === dir)
      .map((g) => ({ g, t: g.trains.find((t) => t.time >= nowS - 30) })).filter((x) => x.t).sort((a, b) => a.t.time - b.t.time);
    if (!gs.length) continue;
    const ls = [...new Set(gs.map((x) => x.g.route))];
    const m = Math.max(0, Math.round((gs[0].t.time - nowS) / 60));
    const where = o.heading ? esc(o.heading) : `the ${esc(o.platform || 'other')} platform in this station`;
    items.push(`<li class="adv-go">Take the ${linesText(ls)} ${way}from ${where}: next ${m < 1 ? '<b>now</b>' : `in <b>${m}</b> min`}.</li>`);
  }
  const seen = new Set();
  const uniq = (x) => { const k = x.toLowerCase().replace(/\W+/g, ' '); if (seen.has(k)) return false; seen.add(k); return true; };
  const mta = notices.map((n) => mtaAlternatives(n.desc));
  for (const b of mta.flatMap((x) => x.buses).filter(uniq).slice(0, 2)) items.push(`<li>${noticeText(b)}</li>`);
  const alts = mta.flatMap((x) => x.alts).filter(uniq);
  const maps = notices.filter((n) => typeof changeModel === 'function' && mapNotice(n)).map((n) => `<button type="button" class="al-map" data-change="${esc(n.id)}">See map${notices.length > 1 ? `: ${n.lines.map((l) => lineName(l)).join(' ')}` : ''}</button>`).join(' ');
  return `<div class="dir-adv" role="note"><p class="adv-h">${ICON.warn}<span><b>No ${way}trains from this platform${until}.</b></span></p>`
    + `<ul class="adv-mta">${notices.map((n) => `<li>${noticeText(n.text)}.</li>`).join('')}</ul>`
    + (items.length ? `<p class="adv-sub">How to go ${way || 'this way '}instead:</p><ul>${items.join('')}</ul>` : '')
    + (alts.length ? `<details class="adv-more" data-k="adv|${stn.id}|${dir}"><summary>MTA travel alternatives</summary><ul>${alts.map((a) => `<li>${noticeText(a)}</li>`).join('')}</ul></details>` : '')
    + (maps ? `<p class="adv-maps">${maps}</p>` : '') + '</div>';
}

// A line rerouted or suspended so it doesn't stop at this station at all
// (the C via the D and F): shown like the overnight C, with the notice's end.
function lineAwayNote(stn, here, line, dir, svc, nowS) {
  if (here.some((x) => x.route === line && x.dir === dir && x.trains.some((t) => t.time >= nowS - 30))) return null;
  const g = nightGapState(stn.id, line, dir);
  if (g && (g.phase === 'night' || g.phase === 'countdown')) return null;
  const n = ((board && board.notices && board.notices.subway) || []).find((x) => !x.preview && happeningNow(x) && (x.lines || []).includes(line)
    && /reroute|suspend/i.test(x.type) && dirMatch(x, dir));
  if (!n) return null;
  if (lineSection(here, stn.id, line, dir) !== svc) return '';
  const u = untilText(n);
  const map = typeof changeModel === 'function' && mapNotice(n) ? ` <button type="button" class="al-map" data-change="${esc(n.id)}">See map</button>` : '';
  // Still stopping here the other way (the D ends at 59 St overnight: downtown
  // trains leave from here; owner, Dec 4): "No uptown D trains".
  const heading = String((DIRS[stn.id] || {})[dir] || '');
  const way = /^uptown/i.test(heading) ? 'uptown ' : /^downtown/i.test(heading) ? 'downtown ' : '';
  const otherWay = here.some((x) => x.route === line && x.dir !== dir && x.trains.some((t) => t.time >= nowS - 30));
  const what = otherWay ? `No ${way}${lineName(line)} trains` : `No ${lineName(line)} trains at ${esc(stationName(stn.id))}`;
  return `<div class="none-row"${pinAttr(`sub|${stn.id}|${line}|${dir}`)}>${bulletHtml(line)}<span>${what}${u ? ` ${esc(u)}` : ''}.${howHtml(suggestionHtml(stn, line, dir, here, nowS, n))}${map}</span></div>`;
}

// When a line comes back after a notice ending at `end` (epoch s): `end`
// itself, or the first train next morning when the line would have stopped
// for the night before then anyway (subway-data.json nightGaps: "after" is its
// usual last train, "firstStart" the first in the morning, minutes).
function resumesAt(stnId, line, dir, end) {
  const g = subwayData && subwayData.nightGaps && ((subwayData.nightGaps[stnId] || {})[line] || {})[dir];
  if (!g) return end;
  const at = nyDayAt(end);
  if (at.mins < 12 * 60) return end; // it ends in the morning: back then
  const T = g[subSched(at)];
  // (A last train just after midnight, the weekend shuttle's: still to come.)
  if (!T || at.mins < T.after || T.after < 3 * 60) return end; // trains run again before the usual last one
  const next = nyDayAt(end + 86400);
  const N = g[subSched(next)] || T;
  const first = N.firstStart ?? N.until;
  return end - at.mins * 60 + 1440 * 60 + first * 60;
}
// A station named as an end of a suspended stretch ("no [A] between Inwood-207
// St and 59 St-Columbus Circle": the A ends at 59 St) is closed only toward the
// stretch: downtown A trains still leave from there. The direction ('N' or
// 'S') toward the stretch, or null when the station isn't such an end. (The
// line's stations are in running order, uptown end first.)
function stretchDirAt(stnId, line, n) {
  if (!subwayData || !subwayData.routes) return null; // (not loaded yet: the first draw)
  const m = /\bbetween\b(.*)$/i.exec(String(n.text || ''));
  const ids = ((subwayData.routes[line] || {}).normal || []).filter((id) => subwayData.stops[id]);
  const at = ids.indexOf(stnId);
  if (!m || at < 0 || typeof normName !== 'function') return null;
  const text = ` ${normName(m[1].replace(/\[[^\]]*\]/g, ' '))} `;
  if (!text.includes(` ${normName(stationName(stnId))} `)) return null;
  const others = (((n.affected || {})[line]) || []).map((id) => ids.indexOf(id)).filter((i) => i >= 0 && i !== at).sort((a, b) => a - b);
  if (!others.length) return null;
  return others[Math.floor(others.length / 2)] < at ? 'N' : 'S';
}
// null: no suspension to show here (the usual messages apply).
function suspensionNote(stn, here, line, dir, svc, nowS) {
  const s = suspensionFor(stn.id, line, nowS);
  if (!s) return null;
  // Owner, Dec 4 (59 St at 4:58 AM: "The last downtown A train leaves at 4:59
  // AM. Then no downtown A trains until 5:00 AM"): the end of the stretch is
  // closed only one way; trains listed here well into the suspension mean it
  // doesn't stop them here this way; and in its last minutes the rows say it.
  const into = stretchDirAt(stn.id, line, s.n);
  if (into && into !== dir) return null;
  const listed = here.filter((x) => x.route === line && x.dir === dir).flatMap((x) => x.trains).map((t) => t.time);
  if (listed.some((t) => t >= nowS - 30 && t >= s.start + 45 * 60 && t < s.end - 5 * 60)) return null;
  if (nowS >= s.start && s.end - nowS <= 10 * 60) return null;
  // A direction already off for the night by the timetable keeps its message.
  const g = nightGapState(stn.id, line, dir);
  if (g && g.phase === 'night') return null;
  if (lineSection(here, stn.id, line, dir) !== svc) return '';
  const label = lineName(line);
  const way = bothWaysOff(stn.id, line) || line === 'GS' ? '' : (dir === 'N' ? 'uptown ' : 'downtown ');
  // What to take instead: the advisory's own lines ("[2] makes [3] stops..."),
  // else the fastest way (suggestionHtml), on its own line.
  const how = suggestionHtml(stn, line, dir, here, nowS, s.n);
  const use = `.${how ? ` ${how}` : ''}`;
  // When the line comes back: the notice's end, or, when that's after the
  // line's usual last train of the night ("[C] service ends early", 9:30 to
  // 11:30 PM: the C stops for the night anyway), its first train next morning
  // (owner, Nov 30: "no C trains until 11:30 PM" was wrong).
  // (A notice with no end time: "until further notice", Dec 14.)
  const back = isFinite(s.end) ? resumesAt(stn.id, line, dir, s.end) : s.end;
  const until = !isFinite(s.end) ? 'until further notice' : back === s.end ? `until ${clockText(s.end)}` : `until about ${clockText(back)} tomorrow`;
  // The last train: once the live feed reaches the start, its last train in
  // this direction before the end (trains already on their way finish their
  // runs: Nov 30, downtown C at 9:45 and 10:02 after a 9:30 start, listed in
  // the rows below). Before the feed reaches the start, there's no telling.
  const times = here.filter((x) => x.route === line && x.dir === dir).flatMap((x) => x.trains).map((t) => t.time).filter((t) => t >= nowS - 30);
  const reaches = times.some((t) => t >= s.start - 10 * 60);
  const last = reaches ? times.filter((t) => t < s.end).sort((a, b) => b - a)[0] : null;
  if (last && back - last < 10 * 60) return null; // (no real gap after it)
  if (last) return `<p class="svc-line night">${ICON.moon}<span><b>The last ${way}${label} train leaves at ${clockText(last)}, ${inText(last, nowS)}.</b> Then no ${way}${label} trains ${until}${use}</span></p>`;
  if (nowS < s.start) return `<p class="svc-line night">${ICON.moon}<span><b>No ${way}${label} trains from ${clockText(s.start)} ${until}</b>${use}</span></p>`;
  return `<div class="none-row"${pinAttr(`sub|${stn.id}|${line}|${dir}`)}>${bulletHtml(line)}<span>No ${way}${label} trains ${until}.${howHtml(how)}</span></div>`;
}

// Timetable minutes (after today's midnight, may pass 24:00) -> epoch seconds.
const minsToEpoch = (mins) => { const n = nyNow(); return Math.floor(Date.now() / 60000) * 60 - n.mins * 60 + mins * 60; };
// The live train that is the timetable's last one: the line's train in this
// direction (express or local, if given) closest to the scheduled time within
// 15 min, so the banner shows the same time and minutes as the row below it.
// Without a match, the timetable's time.
// The last train is the latest one: a train running late (up to an hour) or
// a little early still counts, and nothing scheduled after it can be listed.
function liveLast(groups, line, dir, svc, sched, nowS) {
  let best = null;
  for (const g of groups) {
    if (g.route !== line || g.dir !== dir || (svc && g.svc !== svc)) continue;
    for (const t of g.trains) if (t.time >= nowS - 30 && t.time >= sched - 10 * 60 && t.time <= sched + 60 * 60 && (!best || t.time > best)) best = t.time;
  }
  return best ?? sched;
}
// The same, but null when no live train matches.
function liveLastOnly(groups, line, dir, svc, sched, nowS) {
  const t = liveLast(groups, line, dir, svc, sched, nowS);
  return t === sched && !groups.some((g) => g.route === line && g.dir === dir && g.trains.some((x) => x.time === sched)) ? null : t;
}
// Each scheduled trip's time at Penn, by its live-feed id (subway-times.json,
// built by scripts/build-subway-data.py): to tell on-time trains from late ones.
let subwayTimes, subwayTimesLoading = null;
function loadSubwayTimes() {
  if (subwayTimes !== undefined || subwayTimesLoading) return;
  // (A board for any station: its stations' own times; the hubs' file only
  // when one of its stations is on a hub's board too.)
  const own = HUB.stationTables && (HUB.stationData || []).length === HUB.stations.length;
  subwayTimesLoading = Promise.all([own ? null : fetch('subway-times.json').then((r) => (r.ok ? r.json() : null)).catch(() => null),
    HUB.stationTables ? HUB.stationTables().catch(() => null) : null]).then(([d, t]) => {
    if (t && Object.keys(t.times).length) d = { ...(d || {}), penn: { ...((d && d.penn) || {}), ...t.times } };
    subwayTimes = null;
    if (d && d.penn) {
      subwayTimes = new Map();
      for (const [stn, ls] of Object.entries(d.penn)) for (const [line, ds] of Object.entries(ls)) for (const [dir, days] of Object.entries(ds)) for (const [day, list] of Object.entries(days)) {
        subwayTimes.set(`${stn}|${line}|${dir}|${day}`, new Map(list.split(',').map((x) => { const [c, m] = x.split(':'); return [c, +m]; })));
      }
    }
    subwayTimesLoading = null;
    if (board) renderSubway();
  });
}
// Seconds a train is behind its scheduled time at Penn (negative: early);
// null when it can't be matched to a scheduled trip.
function subwayLateBy(stnId, route, dir, x) {
  if (!subwayTimes || !x || !x.code) return null;
  let best = null;
  // Its service day: today's, yesterday's (trains after midnight) or tomorrow's.
  for (const off of [-1, 0, 1]) {
    const day = subSched(nyNow(off));
    const m = (subwayTimes.get(`${stnId}|${route}|${dir}|${day}`) || new Map()).get(x.code);
    if (m == null) continue;
    const diff = x.time - minsToEpoch(off * 1440 + m);
    if (Math.abs(diff) < 3 * 3600 && (best == null || Math.abs(diff) < Math.abs(best))) best = diff;
  }
  return best;
}
const subwayOnTime = (stnId, route, dir, x) => { const d = subwayLateBy(stnId, route, dir, x); return d != null && d <= ON_TIME_S; };
const clockText = (t) => { const c = clock(t); return `${c.hm} ${c.ap}`; };
const inText = (t, nowS) => { const m = Math.max(0, Math.round((t - nowS) / 60)); return m < 1 ? 'now' : `in ${m} min`; };
// " until 2:00 PM" (" until 5:00 AM Monday" on another day) for a notice in
// effect now; '' when it has no end time (Dec 14: an open-ended "Express to
// Local" threw "Invalid time value" on Union Sq and Atlantic Terminal).
function runLocalUntil(n, nowS) {
  const p = (n.periods || []).find(([a, b]) => a <= nowS + 60 && b > nowS);
  if (!p || !isFinite(p[1])) return '';
  const day = (t) => new Date(t * 1000).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'America/New_York' });
  return ` until ${clockText(p[1])}${day(p[1]) === day(nowS) ? '' : ` ${day(p[1])}`}`;
}
// Two or more late-night banners in one section become one box, each still
// counting down on its own line.
// Several lines starting daytime service in one section: one banner ("on the 2 and 3").
function mergeDayBanners(html) {
  const re = /<p class="svc-line">(<svg[^]*?<\/svg>)<span><b>Daytime service has started on the (.*?)\.<\/b>(.*?)<\/span><\/p>/g;
  const items = [...html.matchAll(re)];
  if (items.length < 2) return html;
  const names = [...new Set(items.map((m) => m[2]))];
  const list = names.length > 2 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names.join(' and ');
  const tails = items.map((m) => m[3]).join('');
  let done = false;
  return html.replace(re, () => (done ? '' : ((done = true), `<p class="svc-line">${items[0][1]}<span><b>Daytime service has started on the ${list}.</b>${tails}</span></p>`)));
}
function mergeNightBanners(html) {
  const re = new RegExp(`<p class="svc-line night">${ICON.moon.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}<span>(.*?)</span></p>`, 'g');
  const items = [...html.matchAll(re)].map((m) => m[1]);
  if (items.length < 2) return html;
  const rest = html.replace(re, '');
  return `<p class="svc-line night merged">${ICON.moon}<span>${items.map((x) => `<span class="nl">${x}</span>`).join('')}</span></p>${rest}`;
}

const LATE_PILL = `<span class="late-pill">${ICON.moon}Late night</span>`;
// Subway: the pill opens the MTA's late-night subway map in a new tab.
const MTA_NIGHT_MAP = 'https://www.mta.info/map/5336';
// A train still on the holiday's schedule after midnight, once the next day's
// service has begun (owner, Nov 26): the subway feed's trip ids start with the
// scheduled start, and the holiday's late trips start at 24:00 or later (144000+).
const HOLIDAY_PILL = `<span class="late-pill hol-pill">${'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" fill="currentColor"/></svg>'}Holiday schedule</span>`;
const subHolidayTrip = (t) => !!(t && t.code && t.code >= '144000' && !subwayHoliday(nyNow().date) && subwayHoliday(nyNow(-1).date));
// A special schedule running today (owner, Nov 26: "every train under that
// schedule should have a holiday pill until the transition into late nite or
// the end of the holiday schedule … all special schedules like weather"):
// every daytime train gets the pill; a late-night train gets the late-night
// pill instead. Weather: while the MTA's severe-weather service notice is up.
const WX_PILL = `<span class="late-pill wx-pill">${'<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M11 2h2v4.2l3-1.7 1 1.7-4 2.3v2.3l2-1.2V7.3h2V11l2 1.1-1 1.8-2-1.2-2 1.2v2.3l4 2.3-1 1.7-3-1.7V22h-2v-4.2l-3 1.7-1-1.7 4-2.3v-2.3l-2 1.2V17H7v-3.7l-2-1.1 1-1.8 2 1.2 2-1.2V7.9L6 5.6l1-1.7 3 1.7z" fill="currentColor"/></svg>'}Severe weather schedule</span>`;
// A holiday's service starts with its first morning trains: before 4 AM it's
// still the night before's (Dec 24, 11:48 PM: trains due after midnight, already
// on their way, said "Holiday schedule"), as with weekends below. The same way
// round, its own late trains keep it after midnight.
const serviceDate = (epoch) => nyDayAt(epoch - 4 * 3600).date;
function holidayOn(epoch) {
  const d = serviceDate(epoch);
  if (subwayHoliday(d)) return true;
  const n = d === nyNow().date ? scheduleNotice() : null; // (a holiday not in the calendar above, by the MTA's notice)
  return !!(n && n.holiday);
}
// Weekend service, the same way as a holiday (owner, Nov 26): Saturday and
// Sunday daytime trains, when the day isn't a holiday.
const WKND_PILL = `<span class="late-pill wknd-pill">${ICON.cal}Weekend schedule</span>`;
function specialPills(epoch, late) {
  // Severe weather: on every train, late-night ones too, all the time it's in
  // effect, to call out last-minute changes (owner, Nov 26).
  const wx = weatherNotice() ? WX_PILL : '';
  if (late) return wx;
  const day = nyDayAt(epoch).day;
  // (Just after midnight Saturday the trains are still Friday's trips: weekend
  // service starts with Saturday morning's. Owner, Nov 28: weekend pills showed at 12:09 AM.)
  const fridayLate = day === 'saturday' && nyDayAt(epoch).mins < 4 * 60;
  const sched = holidayOn(epoch) ? HOLIDAY_PILL : ((day === 'saturday' && !fridayLate) || day === 'sunday') ? WKND_PILL : '';
  // (The holiday/weekend pill is wrapped: shown only while the hub is changing
  // over to or from late nights; see renderSubway.)
  return (sched ? `<span class="sp-pills">${sched}</span>` : '') + wx;
}
const SUB_LATE_PILL = `<a class="late-pill ln-pill" href="${MTA_NIGHT_MAP}" target="_blank" rel="noopener" title="MTA late-night subway map (opens in a new tab)">${ICON.moon}Late night<span class="ext" aria-hidden="true">↗&#xFE0E;</span><span class="sr">, MTA late-night map, opens in a new tab</span></a>`;
// Trouble on a line (delays, skipped stops, reroutes): a pill on its rows.
// The notice itself, its map and other options are in the service notices.
const WARN_IC = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 1.5 21h21zM11 9h2v6h-2zm0 8h2v2h-2z" fill="currentColor" fill-rule="evenodd"/></svg>';
const warnPill = (txt) => `<span class="late-pill warn-pill">${WARN_IC}${txt}</span>`;
// Pills that open a dropdown under the row with the railroad's own words
// (owner, Nov 23). dropPill makes the pill; pills() lays out a row's pills
// and adds the dropdown of any that are open.
const openDrops = new Set();
const dropBodies = new Map(); // pill key -> its dropdown, for this render
// The notice's own type, MTA style: "Planned - Express to Local" -> "Express to local".
const mtaType = (t) => { const x = String(t || '').replace(/^(Upcoming: )?Planned - /, ''); return x.charAt(0).toUpperCase() + x.slice(1).toLowerCase(); };
// When a notice ends: "5:00 AM", or "Mon 5:00 AM" on another day.
function untilText(n) {
  const nowS = Date.now() / 1000;
  const p = (n.periods || []).find(([a, b]) => a <= nowS + 60 && b > nowS);
  if (!p || !isFinite(p[1])) return '';
  const sameDay = new Date(p[1] * 1000).toLocaleDateString('en-US', { timeZone: 'America/New_York' }) === new Date().toLocaleDateString('en-US', { timeZone: 'America/New_York' });
  const day = sameDay ? '' : `${new Date(p[1] * 1000).toLocaleDateString('en-US', { timeZone: 'America/New_York', weekday: 'short' })} `;
  return `until ${day}${clockText(p[1])}`;
}
// A headline that leads into a list ("The following trains will make added
// stops at Elmont-UBS Arena tonight:") is shown with the list that follows it
// in the notice (owner, Nov 24: it was cut off).
const leadsIn = (n) => /(:|following[^.]*)\s*$/i.test(String(n.text || '').trim()) && String(n.desc || n.more || '').trim();
function noticeFull(n) {
  // (NJ Transit's "Click HERE": the link to its advisory, feeds.js clickHere.)
  if (n.url && !leadsIn(n)) return PennFeeds.clickHere(noticeText(n.text), n.url);
  if (!leadsIn(n)) return noticeText(n.text);
  const rows = String(n.desc || n.more).split(/\n+/).map((x) => x.trim()).filter(Boolean)
    .map((x) => (/:$/.test(x) && x.length < 40 ? `<b>${noticeText(x)}</b>` : noticeText(x)));
  return `${noticeText(n.text)}<span class="n-more">${rows.join('<br>')}</span>`;
}
// Errors in plain words: a dropped connection is "the connection dropped", not
// "Failed to fetch"; anything else keeps the railroad's own message.
const plainError = (e) => (/failed to fetch|load failed|networkerror|network|aborted|timed? ?out|timeout/i.test(String(e)) ? ' (the connection dropped)' : `: ${esc(e)}`);
function dropPill(key, label, kind, ns, extra = '') {
  const open = openDrops.has(key);
  ns = ns.filter(Boolean);
  if (open) {
    const items = ns.map((n) => { const u = untilText(n); return `<span class="drop-n">${noticeFull(n)}${n.map ? `<br>${noteMapLink(n)}` : ''}${u ? `<small>${esc(u)}</small>` : ''}</span>`; }).join('');
    const link = ns.length ? `<button type="button" class="al-map" data-goto="${esc(ns[0].id)}">See full alert</button>` : '';
    dropBodies.set(key, `<span class="drop${kind === 'warn' ? '' : ' info'}">${items}<span class="drop-links">${link}${extra}</span></span>`);
  }
  const cls = kind === 'warn' ? 'warn-pill' : 'info-pill';
  return `<button type="button" class="late-pill ${cls}" data-drop="${esc(key)}" aria-expanded="${open}">${kind === 'warn' ? WARN_IC : ''}${esc(label)}<span class="chev" aria-hidden="true">${open ? '▾' : '▸'}</span></button>`;
}
const pills = (...ps) => {
  const h = ps.filter(Boolean).join('');
  if (!h) return '';
  const drops = [...h.matchAll(/data-drop="([^"]+)"/g)].map((m) => m[1].replace(/&quot;/g, '"').replace(/&amp;/g, '&')).filter((k) => openDrops.has(k)).map((k) => dropBodies.get(k) || '').join('');
  return `<span class="pills">${h}</span>${drops}`;
};
// Inside a row that is itself a button, pills can't be buttons.
const staticPills = (h) => h.replace(/<button([^>]*)>/g, '<span$1>').replace(/<\/button>/g, '</span>').replace(/data-drop=/g, 'data-x=');
// The "Delays" pill comes off a train that is running on time (within
// ON_TIME_S of its scheduled time at Penn); a train we can't match to the
// timetable keeps it.
const ON_TIME_S = 180;
// Trial toggle (owner, Nov 20): "All late trains" also gives a pill to a
// train running LATE_PILL_MIN or more behind its timetable with no advisory.
const LATE_PILL_MIN = 5;
let allLatePills = false;
try { allLatePills = localStorage.getItem('subwayLatePills') === 'all'; } catch {}
function subwayDelayPill(route, dir, stnId, train) {
  const ds = subwayDelays(route, dir);
  // (An open dropdown stays while its notice does, even when the row turns to an on-time train.)
  const key = `${stnId}|${route}|${dir}|delays`;
  if (ds.length) return subwayOnTime(stnId, route, dir, train) && !openDrops.has(key) ? '' : dropPill(key, 'Delays', 'warn', ds, typeof delayMapBtn === 'function' ? delayMapBtn(ds) : '');
  if (!allLatePills) return '';
  const late = subwayLateBy(stnId, route, dir, train);
  return late != null && late >= LATE_PILL_MIN * 60 ? warnPill(`${Math.round(late / 60)} min late`) : '';
}
// Subway notices on a line's rows, each pill named with the MTA's own type.
const subNotices = (route, dir, re) => ((board && board.notices && board.notices.subway) || []).filter((n) => happeningNow(n) && (n.lines || []).includes(route) && re.test(n.type) && dirMatch(n, dir));
function subwayPills(route, dir, svc, stnId, train) {
  const k = (x) => `${stnId}|${route}|${dir}|${x}`;
  const sw = subwayExpressSwitch(route, dir);
  const e2l = subNotices(route, dir, /express to local/i);
  const red = subNotices(route, dir, /reduced service/i);
  // Extra service (owner, Dec 1: the shuttle running at 3 AM looked wrong; the
  // MTA's "42 Street Shuttle service runs overnight" during planned work).
  const extra = subNotices(route, dir, /extra service/i);
  // The pill says what the MTA calls it (owner, Nov 24); a notice already on
  // the switch pill isn't shown again as a second pill.
  const swIds = new Set(svc === 'local' ? sw.map((n) => n.id) : []);
  const skip = subNotices(route, dir, /stops skipped/i).filter((n) => !swIds.has(n.id) && !e2l.includes(n));
  return subwayDelayPill(route, dir, stnId, train)
    + (svc === 'local' && sw.length ? dropPill(k('switch'), mtaType(sw[0].type), 'warn', sw, skipMapBtn(sw)) : '')
    + (e2l.length ? dropPill(k('e2l'), 'Express to local', 'info', e2l) : '')
    + (skip.length && !changeNoticesFor(route, dir, stnId).length ? dropPill(k('skip'), 'Stops skipped', 'warn', skip, skipMapBtn(skip)) : '')
    + (red.length ? dropPill(k('reduced'), 'Reduced service', 'info', red) : '')
    + (extra.length ? dropPill(k('extra'), 'Extra service', 'info', extra) : '')
    + changePill(route, dir, k('change'), skip);
}
// Part of the line suspended or rerouted (storms, flooding, track work): a
// pill on the line's rows at the hub, named as the MTA does ("Part
// suspended", "Reroute"), with its map (owner, Nov 26).
// A notice naming no direction, about a stretch on one side of the hub (no 1
// trains above 96 St): only trains heading into that stretch, whatever the hub.
function headsInto(n, route, dir, stnId) {
  const m = changeModel(n);
  const ends = subwayData && subwayData.terminals && subwayData.terminals[route];
  if (!m || m.whole || !ends || !subwayData.stops[stnId] || noticeDir(n)) return true;
  // Which side of the hub each closed station is on, along the line's axis
  // from its southern to its northern end (km east and north).
  const here = LL(stnId);
  const at = (d) => { const ts = (ends[d] || []).filter((t) => subwayData.stops[t]).map(LL); return ts.length ? [ts.reduce((a, t) => a + t[0], 0) / ts.length, ts.reduce((a, t) => a + t[1], 0) / ts.length] : null; };
  const tn = at('N'), ts = at('S');
  if (!tn || !ts) return true;
  const ax = [(tn[0] - ts[0]) * 111, (tn[1] - ts[1]) * 84];
  // (And the stops of a temporary route: "[N] runs via the [R] in both directions"
  // closes no station, Dec 25.)
  const stretch = [...m.closed, ...m.via.flatMap((v) => viaStations(v, m.route)).filter((id) => !m.via.some((v) => id === v.from || id === v.to))];
  return stretch.filter((id) => subwayData.stops[id]).some((id) => {
    const x = LL(id);
    if (kmLL(x, here) < 0.3) return true; // the stretch includes the hub itself
    const side = (x[0] - here[0]) * 111 * ax[0] + (x[1] - here[1]) * 84 * ax[1];
    return dir === 'N' ? side > 0 : side < 0;
  });
}
const changeNoticesFor = (route, dir, stnId) => subNotices(route, dir, CHANGE_TYPES).filter((n) => !isSwitchNotice(n) && headsInto(n, route, dir, stnId));
// Stops skipped as well (owner, Dec 1: "merge them and reroute pills together
// and call them both reroute"): one "Reroute" pill with both notices and maps.
function changePill(route, dir, key, skip = []) {
  const stnId = key.split('|')[0];
  const ns = changeNoticesFor(route, dir, stnId);
  if (!ns.length) return '';
  const m = ns.map(changeModel).find(Boolean);
  const map = m ? `<button type="button" class="al-map" data-change="${esc(m.n.id)}">See map</button>` : '';
  if (skip.length) return dropPill(key, 'Reroute', 'warn', [...ns, ...skip], map + (skipMapBtn(skip) || ''));
  return dropPill(key, mtaType(ns[0].type), 'warn', ns, map);
}
// "See map" in a skipped-stops dropdown, when the notice names the stations,
// and the buses to those stations (below).
const skipMapBtn = (ns) => { const n = ns.find((x) => changeModel(x)); const m = n && changeModel(n); return n ? `<button type="button" class="al-map" data-change="${esc(n.id)}">See map</button>${m.skip ? skipBusHtml(m) : ''}` : ''; };

// ---------- buses to skipped stops (MTA Bus Time) ----------
// When trains skip stations, each skipped station gets the quickest MTA bus
// from the station either side of the skipped stretch (owner, Nov 24).
// docs/subway-bus-links.json (scripts/build-subway-bus-links.py) has the bus
// links between nearby stations; live times come from the relay's
// /mta-bus-stop (MTA Bus Time, key kept on the relay).
let subwayBusLinks;        // undefined: not loaded; null: couldn't load
let busLinksLoading = null;
const mtaBusLive = new Map(); // stop code -> { at, buses } | { at, error } | { loading }
function loadBusLinks() {
  if (subwayBusLinks !== undefined || busLinksLoading) return;
  busLinksLoading = fetch('subway-bus-links.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((d) => { subwayBusLinks = d; busLinksLoading = null; refreshSkipBuses(); });
}
function loadMtaBusStop(stop) {
  const c = mtaBusLive.get(stop);
  if (!window.PENN_RELAY || (c && (c.loading || Date.now() - c.at < 30000))) return;
  mtaBusLive.set(stop, { ...(c || {}), loading: true });
  fetch(`${window.PENN_RELAY}/mta-bus-stop?stop=${encodeURIComponent(stop)}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.status))))
    .then((d) => mtaBusLive.set(stop, { at: Date.now(), buses: d.buses || [] }))
    .catch(() => mtaBusLive.set(stop, { at: Date.now(), error: true }))
    .finally(() => { refreshSkipBuses(); if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport(); });
}
// Each skipped station's best bus: from the open station just before or just after the skipped stretch.
function skipBusPlan(model) {
  const ids = subwayData.routes[model.route].normal.filter((id) => subwayData.stops[id]);
  const idx = [...model.closed].map((id) => ids.indexOf(id)).filter((i) => i >= 0);
  if (!idx.length || !subwayBusLinks) return [];
  const ends = [ids[Math.min(...idx) - 1], ids[Math.max(...idx) + 1]].filter((id) => id && !model.closed.has(id));
  return ids.filter((id) => model.closed.has(id)).map((id) => {
    const opts = ends.flatMap((e) => (subwayBusLinks[`${e}|${id}`] || []).map((o) => ({ ...o, end: e })));
    opts.sort((a, b) => (a.t + (a.gap || 10) / 2) - (b.t + (b.gap || 10) / 2));
    return { id, opt: opts[0] || null };
  });
}
// Subway first (owner, Nov 24): the MTA's own advice in the notice, or other
// lines at the skipped station; a bus only for stations with neither.
function skipBusHtml(model) {
  const key = `data-skipbus="${esc(model.n.id)}"`;
  if (model.alt && model.alt.text) return `<div class="skip-bus" ${key}><span class="sb-h">Getting to the skipped stops</span><div class="sb-mta">${mtaTextHtml(model.alt.text)}</div></div>`;
  const otherLines = (id) => [...stationLines(id)].filter((l) => l !== model.route);
  const byTrain = [...model.closed].filter((id) => subwayData.stops[id] && otherLines(id).length);
  const trainHtml = byTrain.map((id) => `<li><b>${esc(stationName(id))}</b><span>Take the ${otherLines(id).map((l) => bulletHtml(l, 'tiny')).join(' ')} instead</span></li>`).join('');
  if (byTrain.length === [...model.closed].filter((id) => subwayData.stops[id]).length) return trainHtml ? `<div class="skip-bus" ${key}><span class="sb-h">Getting to the skipped stops</span><ul>${trainHtml}</ul></div>` : '';
  loadBusLinks();
  if (subwayBusLinks === undefined) return `<div class="skip-bus" ${key}><span class="sb-h">Getting to the skipped stops</span>${trainHtml ? `<ul>${trainHtml}</ul>` : ''}<span class="sb-dim">Finding buses…</span></div>`;
  const plan = skipBusPlan(model).filter((x) => !byTrain.includes(x.id));
  if (!plan.some((x) => x.opt)) return trainHtml ? `<div class="skip-bus" ${key}><span class="sb-h">Getting to the skipped stops</span><ul>${trainHtml}</ul></div>` : '';
  const nowMs = Date.now();
  // Stations reached by the same bus from the same stop share one line.
  const groups = [];
  for (const { id, opt } of plan) {
    const g = opt && groups.find((x) => x.opt && x.opt.from === opt.from && x.opt.r === opt.r);
    if (g) { g.ids.push(id); g.rides.push(opt.ride); } else groups.push({ ids: [id], opt, rides: opt ? [opt.ride] : [] });
  }
  const items = groups.map(({ ids: gi, opt, rides }) => {
    const names = gi.map((id) => esc(stationName(id))).join(', ');
    if (!opt) return `<li><b>${names}</b><span class="sb-dim">No bus nearby</span></li>`;
    loadMtaBusStop(opt.from);
    const live = mtaBusLive.get(opt.from);
    const buses = live && live.buses ? live.buses.filter((b) => String(b.line).toUpperCase() === opt.r.toUpperCase() && b.at)
      .map((b) => ({ m: Math.round((Date.parse(b.at) - nowMs) / 60000), late: b.aimed ? Math.round((Date.parse(b.at) - Date.parse(b.aimed)) / 60000) : 0 }))
      .filter((b) => b.m >= 0).sort((a, b) => a.m - b.m).slice(0, 2) : null;
    const next = buses ? buses.map((b) => b.m) : null;
    // Late by MTA Bus Time's own schedule (2+ min).
    const lateTxt = buses && buses[0] && buses[0].late >= 2 ? ` <span class="bus-late">${buses[0].late} min late</span>` : '';
    const when = next && next.length ? `<span class="sb-live">next ${next[0] === 0 ? 'now' : `in ${next[0]} min`}${next[1] != null ? `, ${next[1]}` : ''}</span>${lateTxt}`
      : next ? '<span class="sb-dim">none due soon</span>' : opt.gap ? `<span class="sb-dim">about every ${opt.gap} min</span>` : '';
    const lo = Math.min(...rides), hi = Math.max(...rides);
    return `<li><b>${names}</b><span>Get off at ${esc(stationName(opt.end))}, then the <span class="pl p-mtabus">${esc(opt.r)}</span> (${lo === hi ? lo : `${lo}–${hi}`} min ride) · ${when}</span></li>`;
  }).join('');
  return `<div class="skip-bus" ${key}><span class="sb-h">Getting to the skipped stops</span><ul>${trainHtml}${items}</ul><span class="sb-dim">No other subway line stops at ${byTrain.length ? 'the rest' : 'these'}, so here are buses. Live times from MTA Bus Time.</span></div>`;
}
function refreshSkipBuses() {
  document.querySelectorAll('[data-skipbus]').forEach((el) => {
    const m = changeModels().find((x) => x.n.id === el.dataset.skipbus);
    if (m) el.outerHTML = skipBusHtml(m) || '<span></span>';
  });
}
// A reroute pill, with the notice behind it (and its map) when there is one.

// PATH's late-night service: the hours when weekday trains from 33 St run to
// Journal Square via Hoboken (about 11 PM to 6 AM). PATH trains leaving in
// those hours get the pill on any day; weekend daytime via-Hoboken trains are
// the weekend pattern, not late night.
// PATH's day and late-night patterns from 33 St, per day, from PATH's
// timetable: direct Journal Square trains by day, Journal Square via Hoboken
// late at night (weekdays about 10:40 PM to 6 AM; weekends 9 PM to 10 AM).
// Which of PATH's timetables runs on a day. On the major holidays (New Year's,
// Memorial Day, July 4, Labor Day, Thanksgiving, Christmas) PATH runs a holiday
// schedule close to its weekend one (Nov 26: Thanksgiving's trains matched the
// weekend times; measured against the weekday timetable they looked late all
// night, and the banner said direct Journal Square trains started at 6 AM).
const pathKey = (d) => (subwayHoliday(d.date) ? 'sunday' : d.day);
function pathDay(day) {
  const list = pathSchedule && pathSchedule.days && pathSchedule.days[day];
  if (!list) return null;
  const direct = list.filter((d) => d.to === 'Journal Square').map((d) => d.t);
  const via = list.filter((d) => /via/i.test(d.to)).map((d) => d.t);
  if (!direct.length || !via.length) return null;
  const lastDirect = Math.max(...direct);
  const viaAfter = via.filter((t) => t > lastDirect);
  const firstDirect = Math.min(...direct);
  const viaBefore = via.filter((t) => t < firstDirect);
  return {
    firstDirect,
    // The last via-Hoboken train of the night, before direct trains resume.
    lastNight: viaBefore.length ? Math.max(...viaBefore) : null,
    lastDirect,
    nightStart: viaAfter.length ? Math.min(...viaAfter) : null, // first via-Hoboken train of the night
  };
}
// Where PATH stands now: 'countdown' (last direct train within the hour),
// 'night' (no direct Journal Square trains until morning) or 'day'.
function pathState() {
  const now = nyNow(), T = pathDay(pathKey(now));
  if (!T) return null;
  const m = now.mins;
  // Morning: late-night service lasts until its last train via Hoboken has
  // left, not until the first direct train (live PATH data, when there is
  // some, says so sooner: no via-Hoboken trains left in it).
  if (m < T.firstDirect) {
    // A live direct Journal Square train means day service has begun, whatever
    // the timetable says: late nights only run via Hoboken. Holidays need this
    // (owner, Nov 30): PATH publishes no holiday timetables, the board uses the
    // weekend one, and on Thanksgiving direct trains started at 9:40 AM, not 10:10.
    if (liveDirectJsq()) return { phase: 'day' };
    const nearEnd = T.lastNight == null || m >= T.lastNight - 60;
    const live = nearEnd && board && board.path && board.path.length ? board.path : null;
    const viaLeft = live ? live.some((x) => /via/i.test(x.dest || '')) : true;
    if (!viaLeft || (T.lastNight != null && m > T.lastNight)) return { phase: 'day' };
    return { phase: 'night', until: T.firstDirect };
  }
  // Still counting down while the last direct train, running late, hasn't left.
  if (m > T.lastDirect && livePathLast(T.lastDirect)) return { phase: 'countdown', lastDirect: T.lastDirect, nightStart: T.nightStart, left: 0 };
  // Any other live direct train after the timetable's last one (an extra, or
  // one over an hour late): direct trains are still running, as in the
  // morning above. (The full suite, Saturday 10:25 PM, after the weekend's
  // last direct train at 9 PM: a live direct train still read as the night.)
  if (m > T.lastDirect && liveDirectJsq()) return { phase: 'day' };
  if (m > T.lastDirect) {
    const N = pathDay(pathKey(nyNow(1)));
    return { phase: 'night', until: N ? N.firstDirect : T.firstDirect };
  }
  if (m >= T.lastDirect - 60) return { phase: 'countdown', lastDirect: T.lastDirect, nightStart: T.nightStart, left: T.lastDirect - m };
  return { phase: 'day' };
}
// PATH's late-night trains, per line (Journal Square, direct or via Hoboken;
// Hoboken), from its timetable: trains 16+ min apart are the night pattern
// (PATH's normal evening service is every 15). 'to' is the first morning
// train that's part of frequent service again; 'from' the first evening train
// of the night pattern. A live train is matched to its scheduled departure,
// so a late-running night train keeps its pill until it leaves.
const PATH_NIGHT_GAP = 16;
const pathLine = (dest) => (/journal/i.test(dest) ? 'JSQ' : /hoboken/i.test(dest) ? 'HOB' : dest);
const pathNightCache = new Map();
function pathNightWindow(day, line) {
  const key = `${day}|${line}`;
  if (pathNightCache.has(key)) return pathNightCache.get(key);
  const list = ((pathSchedule && pathSchedule.days[day]) || []).filter((d) => pathLine(d.to) === line).map((d) => d.t).sort((a, b) => a - b);
  const morning = list.filter((t) => t < 720), evening = list.filter((t) => t >= 720);
  let to = 720;
  for (let i = 0; i < morning.length; i++) {
    const t = morning[i], prev = morning[i - 1], next = morning[i + 1];
    // Frequent again: soon after the train before; or, for a line's first
    // train of the day (Hoboken), soon before the next one.
    const firstOfDay = prev == null || t - prev > 180;
    if (t >= 180 && ((!firstOfDay && t - prev < PATH_NIGHT_GAP) || (firstOfDay && next != null && next - t < PATH_NIGHT_GAP))) { to = t; break; }
  }
  const night = [...evening, ...morning.filter((t) => t < to).map((t) => t + 1440)];
  let from = null;
  for (let i = night.length - 1; i > 0; i--) {
    if (night[i] - night[i - 1] < PATH_NIGHT_GAP) break;
    from = night[i] % 1440;
  }
  const w = { from, to, times: list };
  pathNightCache.set(key, w);
  return w;
}
function pathLateNight(dest, epoch) {
  if (!pathSchedule) return false;
  // A direct Journal Square train is never late-night service (those go via Hoboken).
  if (/journal/i.test(dest || '') && !/via/i.test(dest || '')) return false;
  const at = nyDayAt(epoch), day = pathKey(at), mins = at.mins;
  const W = pathNightWindow(day, pathLine(dest));
  // The scheduled departure this train is (closest within 8 min), else its own time.
  const near = W.times.reduce((best, t) => (Math.abs(t - mins) < Math.abs(best - mins) ? t : best), Infinity);
  const m = Math.abs(near - mins) <= 8 ? near : mins;
  if (m < 12 * 60 && m < W.to) {
    const Y = pathNightWindow(pathKey(nyDayAt(epoch - 86400)), pathLine(dest));
    return Y.from == null ? false : Y.from >= 720 || m >= Y.from;
  }
  return W.from != null && W.from >= 720 && m >= W.from;
}
// A direct (not via Hoboken) Journal Square train in PATH's live data, from now on.
function liveDirectJsq() {
  const nowS = Date.now() / 1000;
  return ((board && board.path) || []).some((x) => x.live !== false && !x.scheduled && /journal/i.test(x.dest || '') && !/via/i.test(x.dest || '') && x.time >= nowS - 60);
}
// The live PATH train that is the timetable's last direct Journal Square one
// (the latest direct JSQ train from 10 min before to an hour after its time),
// and the first via-Hoboken train of the night; null if not in PATH's data.
function livePathLast(schedMins) {
  const nowS = Date.now() / 1000, sched = minsToEpoch(schedMins);
  let best = null;
  for (const x of (board && board.path) || []) {
    if (!/journal/i.test(x.dest || '') || /via/i.test(x.dest || '')) continue;
    if (x.time >= nowS - 30 && x.time >= sched - 600 && x.time <= sched + 3600 && (!best || x.time > best)) best = x.time;
  }
  return best;
}
function livePathFirstVia(schedMins) {
  const nowS = Date.now() / 1000, sched = minsToEpoch(schedMins);
  let best = null;
  for (const x of (board && board.path) || []) {
    if (!/via/i.test(x.dest || '')) continue;
    if (x.time >= nowS - 30 && x.time >= sched - 600 && x.time <= sched + 3600 && (!best || x.time < best)) best = x.time;
  }
  return best;
}

// Tags beside the PATH heading, and what goes above the train rows.
// (The late-night Journal Square pattern is the 33 St line's: not at Newark or Hoboken.)
const PATH_ON_33_LINE = new Set(['33S', '23S', '14S', '09S', 'CHR']);
function renderPathPattern() {
  const st = PATH_ON_33_LINE.has(HUB.pathStation || '33S') ? pathState() : null;
  const tags = [];
  const day = nyNow().day;
  // Late night or weekend, not both (owner: keep the two patterns distinct).
  if (st && st.phase === 'night') tags.push(`<span class="tag night">${ICON.moon}Late-night service</span>`);
  else if (day === 'saturday' || day === 'sunday') tags.push(`<span class="tag wknd">${ICON.cal}Weekend service</span>`);
  setHTML($('path-h'), `PATH${tags.join('')}<span>${esc(HUB.pathName || '33 St station, Sixth Av at 32 St')}</span>`);
  if (!st) return '';
  if (st.phase === 'countdown') {
    // Live times where PATH has them, so the banner agrees with the rows below.
    const nowS = Date.now() / 1000;
    const last = livePathLast(st.lastDirect) ?? minsToEpoch(st.lastDirect);
    const via = st.nightStart != null ? (livePathFirstVia(st.nightStart) ?? minsToEpoch(st.nightStart)) : null;
    const starts = via != null ? `Late-night service starts at ${clockText(via)}. ` : '';
    const left = Math.max(0, Math.round((last - nowS) / 60));
    return `<p class="svc-line night">${ICON.moon}<span>${starts}<b>The last direct Journal Square train leaves ${left < 1 ? 'now' : `in ${left} min`}</b>, at ${clockText(last)}.</span></p>`;
  }
  if (st.phase === 'night') {
    const dots = '<span class="pdots" aria-hidden="true" style="opacity:.35"><i style="background:#ff9900"></i></span>';
    return `<div class="none-row">${dots}<span>No direct Journal Square trains late nights. Trains run to Journal Square via Hoboken until ${fmtClock(st.until)}.</span></div>`;
  }
  return '';
}

// All of a line's trains in one direction and service (express or local)
// share one row, whatever their last stop: Far Rockaway, Lefferts Blvd, a
// short trip to Euclid Av, or a service change like A to Chambers St. When
// they go to more than one place, the row takes turns (see renderSubway).
// ...except when any of those trains is rerouted: then the turning stops and
// each destination gets its own still row, so a rerouted one can show
// "Rerouted, see map".
function mergeScheduled(groups) {
  const out = [], merged = new Map();
  const rerouted = new Set(groups.filter((g) => g.trains.some((t) => unusualStops(g.route, t).length)).map((g) => `${g.route}|${g.dir}|${g.svc}`));
  for (const g of groups) {
    const k = `${g.route}|${g.dir}|${g.svc}`;
    if (rerouted.has(k)) { out.push(g); continue; }
    if (!merged.has(k)) { const m = { ...g, scheduled: true, trains: [] }; merged.set(k, m); out.push(m); }
    merged.get(k).trains.push(...g.trains);
  }
  for (const m of merged.values()) m.trains.sort((a, b) => a.time - b.time);
  return out;
}
// The destination name, sliding to the next one when it changes (the row's
// next train now goes somewhere else).
const destShown = new Map();
const minsShown = new Map(); // what each row's times showed, to slide out on a turn
const ROTATE_MS = 8000;      // how long each end of the line shows
let subwayTurning = false;   // a row is taking turns (redraw on each turn)
const turnCycles = new Map(); // row -> { order of its ends, turn it started on }
// `alts`: every name this row takes turns between. Each sits invisibly in the
// same spot, so the row is always as tall as its longest name and doesn't grow
// and shrink as it turns (owner, Nov 26: "Ozone Park-Lefferts Blvd" moved the
// Times Square board on every turn).
function destName(key, name, extra = '', alts = []) {
  const html = esc(name) + extra;
  const before = destShown.get(key);
  destShown.set(key, html);
  const size = alts.length > 1 ? alts.map((a) => `<span class="dname-size" aria-hidden="true">${esc(a)}${extra}</span>`).join('') : '';
  if (before === undefined || before === html) return `<span class="dname"><span>${html}</span>${size}</span>`;
  slideStarted = performance.now();
  return `<span class="dname changing"><span class="out" aria-hidden="true">${before}</span><span class="in">${html}</span>${size}</span>`;
}

// ---------- subway rows, option B (trial) ----------
// A row with trains to more than one place lists each place with its next
// times (up to 3), in order of the next train. It stays still: no switching.
let subwayStyle = 'turns';
try { subwayStyle = localStorage.getItem('subwayStyle') === 'b' ? 'b' : 'turns'; } catch {}
const bShown = new Map(); // row -> what it showed last, to slide from
function optionBRow(g, stn, dir, upcoming, ends, arriving, nowS) {
  const key = `${stn.id}|${g.route}|${dir}|${g.svc}|B`;
  const c = turnCycles.get(key), order = ends.join(','), turnNow = Math.floor(Date.now() / ROTATE_MS);
  if (!c || c.order !== order) turnCycles.set(key, { order, from: turnNow });
  const phase = 2; // (owner, Nov 19: just the list, no switching or animation)
  const linePills = subwayPills(g.route, dir, g.svc, stn.id, upcoming[0]);
  const name = (id) => stationName(id) || id;
  const lastOf = (x) => `${x.stops[x.stops.length - 1]}${x.diamond ? '|d' : ''}`;
  const anyDiamond = upcoming.some((x) => isDiamond(g, x));
  const pill = lateNightTrain(stn.id, g.route, dir, upcoming[0].time, upcoming[0].code) || localNight(stn.id, g, dir, upcoming[0].time) || cutbackNight(stn.id, g.route, dir, upcoming[0].time) ? SUB_LATE_PILL : '';
  let html;
  if (phase === 1) {
    html = `<span class="b-dests">${ends.map((e) => esc(name(e))).join('<span class="sep"> · </span>')}${pills(pill, linePills)}</span>`;
  } else {
    html = `<span class="b-times">${ends.map((e, k) => {
      const mine = upcoming.filter((x) => lastOf(x) === e);
      const ts = mine.slice(0, 3).map((x) => Math.max(0, Math.round((x.time - nowS) / 60)));
      const first = awayDim(ts[0], ts[0] === 0 ? '<b class="now">now</b>' : `<b>${ts[0]}</b> min`);
      // Late-night pill by this destination's next train.
      const lateB = !!(lateNightTrain(stn.id, g.route, dir, mine[0].time, mine[0].code) || localNight(stn.id, g, dir, mine[0].time) || cutbackNight(stn.id, g.route, dir, mine[0].time));
      const p = (mine[0].special ? SPECIAL_PILL : '') + (lateB ? SUB_LATE_PILL : '') + (subHolidayTrip(mine[0]) ? HOLIDAY_PILL : specialPills(mine[0].time, lateB));
      // A row with diamond trains marks each end with its own small bullet.
      const mark = anyDiamond ? bulletHtml(g.route, `tiny${isDiamond(g, mine[0]) ? ' diamond' : ''}`) + ' ' : '';
      return `<span class="b-row"><span>${mark}${esc(name(e.split('|')[0]))}${diamondNote(g, mine[0])}${trackTag(stn.id, g.route, dir, mine[0])}${pills(p, subwayPills(g.route, dir, g.svc, stn.id, mine[0]))}</span><span class="smins">${first}${ts.length > 1 ? `, ${ts.slice(1).join(', ')}` : ''}</span></span>`;
    }).join('')}</span>`;
  }
  const before = bShown.get(key);
  bShown.set(key, html);
  const body = `<span class="b-wrap">${html}</span>`;
  return `<div class="sline optb" data-k="${esc(`${stn.id}|${g.route}|${dir}|${g.svc}|b`)}"${pinAttr(`sub|${stn.id}|${g.route}|${dir}`)}>${rowBullet(g, upcoming[0])}${body}</div>`;
}
$('sub-toggles').addEventListener('click', (e) => {
  const lp = e.target.closest('[data-latepills]');
  if (lp) {
    allLatePills = lp.dataset.latepills === 'all';
    try { localStorage.setItem('subwayLatePills', allLatePills ? 'all' : 'advisory'); } catch {}
    keepToggles(lp.dataset.latepills, () => { slideStarted = -Infinity; renderSubway(); renderPath(); });
    return;
  }
  const b = e.target.closest('[data-sstyle]');
  if (!b) return;
  subwayStyle = b.dataset.sstyle;
  try { localStorage.setItem('subwayStyle', subwayStyle); } catch {}
  keepToggles(b.dataset.sstyle, () => { bShown.clear(); slideStarted = -Infinity; renderSubway(); });
});
// The display choices redraw the section they sit in: afterwards, scroll so
// they're exactly where the finger was (owner, Nov 26: switching Take turns /
// All destinations jumped the page to the top on the iPad).
function keepToggles(value, redraw) {
  const box = $('sub-toggles');
  const before = box ? box.getBoundingClientRect().top : null;
  redraw();
  const btn = document.querySelector(`#sub-toggles [data-sstyle="${value}"], #sub-toggles [data-latepills="${value}"]`);
  if (btn) btn.focus({ preventScroll: true });
  if (before == null) return;
  const tapAt = performance.now();
  const fix = () => { if (userMovedSince(tapAt)) return; const after = $('sub-toggles').getBoundingClientRect().top; if (Math.abs(after - before) > 1) progScroll(() => window.scrollBy(0, after - before)); };
  fix(); requestAnimationFrame(fix); setTimeout(fix, 120);
}
const subwayStyleHtml = () => `<div class="sub-style"><span>Rows with more than one destination</span><div class="style-seg">
  <button type="button" data-sstyle="turns" aria-pressed="${subwayStyle === 'turns'}">Take turns</button><button type="button" data-sstyle="b" aria-pressed="${subwayStyle === 'b'}">All destinations</button></div></div>
  <div class="sub-style"><span>Delay pills</span><div class="style-seg">
  <button type="button" data-latepills="advisory" aria-pressed="${!allLatePills}">With advisories</button><button type="button" data-latepills="all" aria-pressed="${allLatePills}">All late trains</button></div></div>`;

let subwayShown = [];      // the groups drawn, so a tap can find its train
const DIRS = HUB.dirs; // each hub's stations and how their directions are named (docs/hub.js)
// The panel is redrawn often (new data, the 10 s tick, each turn). Redrawing
// while a destination is sliding would cut the slide short and make it jump,
// so a redraw that comes mid-slide waits until the slide has finished.
const SLIDE_MS = 1000; // .dname slide: .75 s out, .8 s in after .15 s
let slideStarted = -Infinity, slideWait = 0;
// Rows and sections never shrink back between refreshes (owner, Nov 26: "still
// so much movement" at Penn and Times Square): each keeps the tallest height it
// has had, so a pill, a wrapped name or a time changing inside it can't make
// everything under it bounce. Forgotten when the window, the layout or the
// subway style changes, and every 15 minutes (one settle, not constant motion).
const rowMax = new Map();
let rowMaxKey = '', rowMaxAt = 0, pageMax = 0;
function holdHeights(root) {
  if (!root) return;
  const key = `${innerWidth}|${document.body.className}|${document.body.dataset.view}|${flipMode}`; // (not the height: Safari's toolbar changes it all the time; not the subway style: switching it mustn't collapse the page)
  if (key !== rowMaxKey || Date.now() - rowMaxAt > 15 * 60000) {
    rowMax.clear(); rowMaxKey = key; rowMaxAt = Date.now();
    document.querySelectorAll('#subway, #path').forEach((x) => { x.style.minHeight = ''; });
    pageMax = 0; document.body.style.minHeight = '';
  }
  // The page as a whole never gets shorter either: at the very bottom, a page
  // getting shorter (a bus row, an alert) made Safari pull the view up (owner,
  // Nov 26). Spare room, if any, sits at the very end of the page.
  requestAnimationFrame(() => {
    const h = document.body.offsetHeight;
    if (h > pageMax) { pageMax = h; document.body.style.minHeight = `${h}px`; }
  });
  const els = [...root.querySelectorAll('[data-k]')];
  for (const el of els) { const m = rowMax.get(el.dataset.k); if (m) el.style.minHeight = `${m}px`; }
  for (const el of els) {
    // (A row or section with a notice opened under a pill isn't held at that size.)
    if (el.querySelector('[data-drop][aria-expanded="true"]')) { el.style.minHeight = ''; continue; }
    const h = el.offsetHeight, m = rowMax.get(el.dataset.k) || 0;
    if (h > m) { rowMax.set(el.dataset.k, h); el.style.minHeight = `${h}px`; }
  }
}
// Let go of the held page height (a phone tab switch, or spare room: below).
function releasePageHeight() { pageMax = 0; document.body.style.minHeight = ''; }
// Where the page's own content ends: the fine print, and the room kept for the
// phone board switcher.
function contentEnd() {
  const m = document.querySelector('main.wrap');
  return m ? m.getBoundingClientRect().bottom + window.scrollY + (parseFloat(getComputedStyle(document.body).paddingBottom) || 0) : Infinity;
}
let subwayEmptySince = 0;
// (Also between redraws: the bus list and alerts change on their own timers.)
setInterval(() => {
  if (typeof scrollBusy === 'function' && scrollBusy()) return;
  // Spare room under the fine print is only for a reader at the bottom of a
  // page that just got a little shorter (the Nov 26 Safari pull). Out of
  // sight, or more than a third of a screen of empty page in sight, it goes
  // (owner, Dec 4: scrolling to the bottom went "way too far … to a fully
  // green screen": the Alerts or Buses tab held the Departures tab's height).
  if (document.body.style.minHeight) {
    const end = contentEnd(), viewEnd = window.scrollY + innerHeight;
    if (pageMax > end + 2 && (viewEnd <= end + 2 || viewEnd - end > innerHeight / 3)) releasePageHeight();
  }
  const h = document.body.offsetHeight;
  if (h > pageMax) { pageMax = h; document.body.style.minHeight = `${h}px`; }
}, 1000);
// (A board made from a route: where.js draws "Your route" over the trains
// with each redraw, inside the scroll gate; it sets this when it loads.)
let subwayAlso = null;
function renderSubway() {
  if (!board) return;
  if (subwayAlso) subwayAlso();
  const busy = SLIDE_MS - (performance.now() - slideStarted);
  if (busy > 0) {
    if (!slideWait) slideWait = setTimeout(() => { slideWait = 0; renderSubway(); }, busy + 20);
    return;
  }
  loadSubwayData();
  loadSubwayTimes();
  loadSubwayGuide();
  if (!board.subway.length) {
    // One refresh with no subway trains (a feed hiccup) keeps the trains on the
    // screen; only after 2 minutes with none does the message replace them.
    // Emptying the board for a moment made the page short, and Safari sent
    // the reader to the top (owner, Nov 26: "every 20 seconds it force goes to the top").
    subwayEmptySince = subwayEmptySince || Date.now();
    if ($('subway').querySelector('.stn') && Date.now() - subwayEmptySince < 120000) return;
    setHTML($('subway'), `<p class="empty">${board.sources.subway.error ? 'Subway times didn’t load. Trying again shortly.' : 'No subway trains reported right now.'}</p>`);
    // The heading's tags still say which service is running.
    renderSubwayTags(HUB.stations.flatMap((stn) => stn.lines.flatMap((line) => ['N', 'S'].map((dir) => switchState(stn.id, line, dir)))).filter(Boolean));
    return;
  }
  subwayEmptySince = 0;
  const nowS = Date.now() / 1000;
  subwayShown = [];
  subwayTurning = false;
  // Each direction splits into express and local, by how each train is
  // actually running from Penn (night service and reroutes included).
  const SVC = { express: 'Express', local: 'Local' };
  // Two separate stations: the 7 Av line (1 2 3) and the 8 Av line (A C E).
  // A train belongs to the station it calls at, so a rerouted train lands
  // in the right box.
  // Weekend mode (notices.js): platforms with a line changing this weekend
  // first (on phones; computers keep their fixed columns), marked as such.
  const wkLines = typeof weekendLines === 'function' ? weekendLines() : new Set();
  const wkHit = (stn) => stn.lines.some((l) => wkLines.has(l));
  const STATIONS = wkLines.size ? [...HUB.stations.filter(wkHit), ...HUB.stations.filter((s) => !wkHit(s))] : HUB.stations;
  const states = [];
  setHTML($('subway'), STATIONS.map((stn) => {
  // (A change on a board made from a route, station.html: the lines boarded
  // there only, the way the route goes only. hub.js stationHub.)
  const here = mergeScheduled(board.subway.filter((g) => (g.trains[0] && g.trains[0].stops ? g.trains[0].stops[0] : '') === stn.id
    && (!stn.change || stn.lines.includes(String(g.route).replace(/X$/, '')))));
  const dirs = ['N', 'S'].filter((dir) => !(stn.only && stn.only.dir) || dir === stn.only.dir).map((dir) => {
    // Lines at this station that switch between express and local, and where
    // each stands right now.
    const switching = stn.lines.map((line) => ({ line, st: switchState(stn.id, line, dir) })).filter((x) => x.st);
    for (const x of switching) {
      // The first daytime express showing "now" at Penn ends the morning.
      // (Lines that change pattern at night, like the 2: the banner goes when the
      // first daytime express arrives. Owner, Nov 26.)
      if (x.st.phase === 'morning' && (morningArrived(x.st.key, here, x.line, dir, 'express', nowS) || firstMorningGone(here, x.line, dir, 'express', x.st.until, nowS))) {
        morningReached.add(x.st.key);
        x.st = switchState(stn.id, x.line, dir);
      }
      states.push(x.st);
    }
    const parts = ['express', 'local'].map((svc) => {
    let notes = '';
    // A line that isn't running late at night says which train to take.
    const gaps = stn.lines.map((line) => {
      // A notice suspending the line here (the overnight 3): count down to its
      // last train, then point to the line the advisory names.
      const sus = suspensionNote(stn, here, line, dir, svc, nowS);
      if (sus !== null) return sus;
      const away = lineAwayNote(stn, here, line, dir, svc, nowS);
      if (away !== null) return away;
      let g = nightGapState(stn.id, line, dir);
      // The first morning train showing "now" at Penn ends "Daytime service has started".
      if (g && g.phase === 'morning' && (morningArrived(g.key, here, line, dir, null, nowS) || firstMorningGone(here, line, dir, g.svc, g.until, nowS))) {
        morningReached.add(g.key);
        g = nightGapState(stn.id, line, dir);
      }
      // Its notes go where its trains are listed: by the MTA's track, which can
      // differ from the timetable's guess (the B and D uptown at Herald Sq, Dec 4).
      const listedIn = new Set(here.filter((x) => x.route === line && x.dir === dir).map((x) => x.svc));
      if (g && listedIn.size === 1) g = { ...g, svc: [...listedIn][0] };
      // The first morning train here, as listed live (else none).
      const firstLive = (from, to) => here.filter((x) => x.route === line && x.dir === dir).flatMap((x) => x.trains).map((t) => t.time)
        .filter((t) => t >= nowS - 30 && t >= from && t <= to).sort((a, b) => a - b)[0];
      // Say which way when the other way is at another stage: at dawn one
      // direction can start an hour before the other (Union Sq's W, Dec 4: "has
      // started on the W" beside "Daytime service on the W starts at 7:21 AM").
      const og = g && nightGapState(stn.id, line, dir === 'N' ? 'S' : 'N');
      const dawnWay = line !== 'GS' && g && (!bothWaysOff(stn.id, line) || !og || og.phase !== g.phase) ? `${dir === 'N' ? 'uptown' : 'downtown'} ` : '';
      // Daytime service has started (the first train has set off), and when it
      // gets here (owner, Dec 4: "has started on the B" with the B 32 min away).
      if (g && g.phase === 'morning' && g.svc === svc) {
        const due = minsToEpoch(g.until), t = firstLive(due - 15 * 60, due + 45 * 60);
        return `<p class="svc-line">${ICON.sun}<span><b>Daytime service has started on the ${dawnWay}${lineName(line)}.</b>${t ? ` The first ${lineName(line)} is due here at ${clockText(t)}, ${inText(t, nowS)}.` : ''}</span></p>`;
      }
      // "The last C train leaves at 10:34 PM, in 25 min." / "The last downtown 3 train..."
      // The last train running late: keep counting down until it has left.
      const lateLast = g && g.phase === 'night' && g.svc === svc
        ? liveLastOnly(here, line, dir, null, minsToEpoch(g.after - (nyNow().mins < 720 ? 1440 : 0)), nowS) : null;
      if (g && ((g.phase === 'countdown' && g.svc === svc) || lateLast)) {
        const way = bothWaysOff(stn.id, line) || line === 'GS' ? '' : (dir === 'N' ? 'uptown ' : 'downtown ');
        const t = lateLast ?? liveLast(here, line, dir, null, minsToEpoch(g.after), nowS);
        return `<p class="svc-line night">${ICON.moon}<span><b>The last ${way}${lineName(line)} train leaves at ${clockText(t)}, ${inText(t, nowS)}.</b> No ${way}${lineName(line)} trains late nights.</span></p>`;
      }
      if (g && g.phase === 'countdown') return '';
      // Still in the overnight gap while the only trains listed are the first
      // morning ones (the shuttle's 6:04 AM shows up hours ahead).
      const gapEnd = g && g.phase === 'night' ? minsToEpoch(g.until + (nyNow().mins >= 720 ? 1440 * (g.untilK || 1) : 0)) : Infinity;
      if (!g || g.svc !== svc || here.some((x) => x.route === line && x.dir === dir && x.trains.some((t) => t.time >= nowS - 30 && t.time < gapEnd - 120))) return '';
      // The other lines at this station still running this way (C: A or E; 3: 1 or 2).
      // The shuttle: the 7 makes the same trip, one stop between Times Sq and
      // Grand Central (owner, Nov 26: "advise people to take the 7").
      const how = line === 'GS' ? `Take the ${routesText(['7'])} to ${esc(shortStop((HUB.dirs[stn.id] || {})[dir] || 'Grand Central'))} until the first shuttle.` : suggestionHtml(stn, line, dir, here, nowS, null);
      const way = dir === 'N' ? 'uptown' : 'downtown';
      const label = lineName(line);
      // Short: "No C trains until 5:41 AM, use the A or E." A line not running
      // either way gets no direction; when only one direction stops (the 3
      // ends at Penn), say which.
      const oneWay = !bothWaysOff(stn.id, line) && line !== 'GS'; // (the shuttle has no uptown or downtown)
      // The hour before the first morning train: a heads-up that daytime
      // service is about to start, counting down to it (owner, Dec 4: "There is
      // no daytime banner about the M train starting"; "Same with the R").
      if (nyNow().mins < 720 && gapEnd - nowS <= 3600) {
        const t = firstLive(gapEnd - 15 * 60, gapEnd + 45 * 60) ?? gapEnd;
        const until = how ? ` Until then, ${how.replace(/^(Use|Take)\b/, (w) => w.toLowerCase()).replace(/ until the first shuttle\./, '.')}` : '';
        return `<p class="svc-line dawn">${ICON.sun}<span><b>Daytime service on the ${dawnWay}${label} starts at ${clockText(t)}, ${inText(t, nowS)}.</b>${until}</span></p>`;
      }
      const say = oneWay
        ? `No ${label} trains ${way} until ${svcUntilText(g)}.${howHtml(how)}`
        : `No ${label} trains until ${svcUntilText(g)}.${howHtml(how)}`;
      return `<div class="none-row"${pinAttr(`sub|${stn.id}|${line}|${dir}`)}>${bulletHtml(line)}<span>${say}</span></div>`;
    }).join('');
    if (svc === 'express') {
      // Other lines still running express in this direction (the 3 uptown, late at night).
      const otherExpress = (line) => here.some((g) => g.route !== line && g.dir === dir && g.svc === 'express' && g.trains.some((t) => t.time >= nowS - 30));
      notes = switching.map(({ line, st }) => {
        const label = lineName(line);
        if (st.phase === 'started') {
          // (After midnight the last express can be yesterday's evening schedule.)
          const base = st.lastExpress >= 1440 && nyNow().mins < 720 ? -1440 : 0;
          const t = liveLast(here, line, dir, 'express', minsToEpoch(st.lastExpress + base), nowS);
          if (st.evening) return `<p class="svc-line night">${ICON.moon}<span><b>${label} express service is ending for the day.</b> The last express train leaves at ${clockText(t)}, ${inText(t, nowS)}.</span></p>`;
          return `<p class="svc-line night">${ICON.moon}<span><b>Late-night service has started on the ${label}.</b> The last express train leaves at ${clockText(t)}, ${inText(t, nowS)}.</span></p>`;
        }
        if (st.phase === 'morning') {
          const due = minsToEpoch(st.until);
          const t = here.filter((g) => g.route === line && g.dir === dir && g.svc === 'express').flatMap((g) => g.trains).map((x) => x.time)
            .filter((x) => x >= nowS - 30 && x >= due - 15 * 60 && x <= due + 45 * 60).sort((a, b) => a - b)[0];
          return `<p class="svc-line">${ICON.sun}<span><b>Daytime service has started on the ${label}.</b>${t ? ` The first ${label} express is due here at ${clockText(t)}, ${inText(t, nowS)}.` : ''}</span></p>`;
        }
        const expressDue = here.some((g) => g.route === line && g.dir === dir && g.svc === 'express' && g.trains.some((t) => t.time >= nowS - 30));
        // The last express running late: still counting down.
        if (st.phase === 'night' && expressDue) {
          const base = nyNow().mins < 720 ? -1440 : 0;
          const t = liveLastOnly(here, line, dir, 'express', minsToEpoch((st.lastExpress ?? 0) + base), nowS);
          if (t) return `<p class="svc-line night">${ICON.moon}<span><b>The last ${label} express train leaves at ${clockText(t)}, ${inText(t, nowS)}.</b></span></p>`;
        }
        if (st.phase === 'night' && !expressDue && nyNow().mins < 720 && st.until - nyNow().mins <= 60 && st.until > nyNow().mins) {
          return `<p class="svc-line dawn">${ICON.sun}<span><b>Express ${label} service starts at ${fmtClock(st.until)}, in ${st.until - nyNow().mins} min.</b> Until then, ${label} trains run local.</span></p>`;
        }
        if (st.phase === 'night' && !expressDue) {
          const say = st.evening ? (otherExpress(line) ? `${label} trains run local until ${svcUntilText(st)}.` : `No express trains until ${svcUntilText(st)}. ${label} trains run local until then.`)
            : otherExpress(line) ? `${label} trains run local late nights, until ${svcUntilText(st)}.` : `No express trains late nights. ${label} trains run local until ${svcUntilText(st)}.`;
          return `<div class="none-row"${pinAttr(`sub|${stn.id}|${line}|${dir}`)}>${bulletHtml(line)}<span>${say}</span></div>`;
        }
        return '';
      }).join('');
    }
    notes += gaps;
    // A line that runs express here running local for planned work: its express
    // section says so, the way late nights do (owner, Dec 5: "treat the A
    // express to local like we do overnight and still have an express section
    // listing it is running local"). Its trains stay listed under Local.
    if (svc === 'express') for (const line of stn.lines) {
      const rules = window.PennFeeds && window.PennFeeds.subwayRules();
      if (!rules || (rules.usual || {})[`${stn.id}|${line}|${dir}`] !== 'express') continue;
      const sw = switching.find((x) => x.line === line);
      if (sw && sw.st.phase !== 'day') continue;
      const ofLine = (v) => here.some((g) => g.route === line && g.dir === dir && g.svc === v && g.trains.some((t) => t.time >= nowS - 30));
      if (ofLine('express') || !ofLine('local')) continue;
      const n = subNotices(line, dir, /express to local/i)[0];
      if (!n) continue;
      const label = lineName(line);
      notes += `<div class="none-row">${bulletHtml(line)}<span>${label} trains run local${runLocalUntil(n, nowS)}.</span></div>`;
    }
    notes = mergeDayBanners(mergeNightBanners(notes));
    // Express trains skipping local stops, with no local trains of that line listed.
    if (svc === 'local') for (const line of stn.lines) {
      if (!here.some((g) => g.route === line && g.dir === dir && g.svc === 'local')) notes += switchNoteHtml(line, dir);
    }
    const lines = here.filter((g) => g.dir === dir && (g.svc || 'local') === svc).map((g) => {
      let upcoming = g.trains.filter((x) => x.time >= nowS - 30);
      // (Every place this row may show, for its size.)
      const endNames = [...new Set(upcoming.map((x) => stationName(x.stops && x.stops[x.stops.length - 1]) || x.dest).filter(Boolean))];
      // A shared row with trains to more than one end of the line (the A
      // downtown) takes turns: each end's own next trains for a few seconds,
      // soonest first, sliding from one to the next.
      // (The diamond 6 and 7 count as their own end: circle and diamond take turns.)
      const lastOf = (x) => x.stops && `${x.stops[x.stops.length - 1]}${x.diamond ? '|d' : ''}`;
      const ends = g.scheduled ? [...new Set(upcoming.map(lastOf))] : [];
      // ...except while a train is "now": then it stops on that train and lists
      // every A train's time, whatever its end.
      const arriving = upcoming.length && Math.round((upcoming[0].time - nowS) / 60) <= 0;
      if (ends.length > 1) subwayTurning = true;
      // Trial (owner, Nov 19): option B, set with the switch under the panel.
      if (ends.length > 1 && subwayStyle === 'b') return optionBRow(g, stn, dir, upcoming, ends, arriving, nowS);
      // The turns always start with the end whose train comes first, and start
      // over from it whenever that order changes (a train leaves, or a "now").
      if (ends.length > 1) {
        const order = arriving ? '' : ends.join(',');
        const c = turnCycles.get(`${stn.id}|${g.route}|${dir}|${g.svc}`);
        const turnNow = Math.floor(Date.now() / ROTATE_MS);
        if (!c || c.order !== order) turnCycles.set(`${stn.id}|${g.route}|${dir}|${g.svc}`, { order, from: turnNow });
        const from = turnCycles.get(`${stn.id}|${g.route}|${dir}|${g.svc}`).from;
        if (!arriving) upcoming = upcoming.filter((x) => lastOf(x) === ends[(turnNow - from) % ends.length]);
      }
      const trains = upcoming.slice(0, 3);
      if (!trains.length) return '';
      // Late-night pill by the next train's own time and line (stays until it leaves).
      const lateT = !!(lateNightTrain(stn.id, g.route, dir, trains[0].time, trains[0].code) || localNight(stn.id, g, dir, trains[0].time) || cutbackNight(stn.id, g.route, dir, trains[0].time));
      const pill = (trains[0].special ? SPECIAL_PILL : '') + (lateT ? SUB_LATE_PILL : '')
        + (subHolidayTrip(trains[0]) ? HOLIDAY_PILL : specialPills(trains[0].time, lateT));
      const mins = trains.map((x) => Math.max(0, Math.round((x.time - nowS) / 60)));
      const first = trains[0];
      const last = first.stops && first.stops[first.stops.length - 1];
      const dest = stationName(last) || first.dest || (dir === 'N' ? 'Uptown' : 'Downtown');
      const rowKey = `${stn.id}|${g.route}|${dir}|${g.svc}|${g.scheduled ? 'sched' : last}`;
      const note = diamondNote(g, first);
      const turned = destShown.has(rowKey) && destShown.get(rowKey) !== esc(dest) + note;
      const destHtml = destName(rowKey, dest, note, endNames);
      // The times slide over with the name when the row turns to another end.
      const minsHtml = (html) => (turned ? `<span class="dname changing"><span class="out" aria-hidden="true">${minsShown.get(rowKey) || ''}</span><span class="in">${html}</span></span>` : html);
      // (Leave-by times: a train sooner than the rider can get here is dimmed, awayDim.)
      const firstMin = awayDim(mins[0], mins[0] === 0 ? '<b class="now">now</b>' : `<b>${mins[0]}</b> min`);
      const rest = mins.slice(1).length ? `, ${mins.slice(1).map((m) => awayDim(m, String(m))).join(', ')}` : '';
      minsShown.set(rowKey, firstMin + rest);
      const rerouted = !skipFor(g.route, dir) && trains.find((x) => unusualStops(g.route, x).length);
      // Delays and skipped stops: pills on the row (the notice, its map and
      // other options are in the service notices).
      const linePills = subwayPills(g.route, dir, svc, stn.id, trains[0]);
      // (A rerouted train under a notice: the notice's pill is already in linePills.)
      if (!rerouted || changeFor(g.route, dir)) {
        return `<div class="sline" data-k="${esc(rowKey)}"${pinAttr(`sub|${stn.id}|${g.route}|${dir}`)}>${rowBullet(g, first, rowKey)}<span class="sdest">${destHtml}${trackTag(stn.id, g.route, dir, first)}${pills(pill, linePills)}</span><span class="smins">${minsHtml(firstMin + rest)}</span></div>`;
      }
      // Rerouted with no notice behind it: the row itself opens the map.
      const i = subwayShown.push({ route: g.route, dir, svc: g.svc, train: rerouted }) - 1;
      return `<button type="button" class="sline rerouted" data-k="${esc(rowKey)}"${pinAttr(`sub|${stn.id}|${g.route}|${dir}`)} data-reroute="${i}" aria-haspopup="dialog">${rowBullet(g, first, rowKey)}<span class="sdest">${destHtml}${trackTag(stn.id, g.route, dir, first)}${staticPills(pills(pill && LATE_PILL, linePills))}<span class="reroute-tag">Rerouted, see map</span></span><span class="smins">${minsHtml(firstMin + rest)}</span></button>`;
    }).join('');
      return lines || notes ? `<div class="svc"><h4>${SVC[svc]}</h4>${notes}${lines}</div>` : '';
    }).join('');
    const adv = dirAdvisory(stn, here, dir, nowS);
    return parts || adv ? `<div class="dir" data-k="${stn.id}|${dir}"><h3>${DIRS[stn.id][dir]}${typeof stepFreeDirHtml === 'function' ? stepFreeDirHtml(stn, dir) : ''}</h3>${adv}${parts}</div>` : '';
  }).join('');
  // Each platform named by its line where the hub says (Times Square: they're far apart).
  const label = stn.lines.map((l) => bulletHtml(l, 'small')).join('') + (stn.platform ? `<span class="plat-name">${esc(stn.platform)}</span>` : '')
    + (wkHit(stn) ? `<span class="wk-chip">${ICON.cal}Changes this weekend</span>` : '');
  // A platform in another station of the complex gets that station's name above
  // it, like PATH (owner, Nov 26: the A C E on the Times Square board, under
  // "42 St–Port Authority Bus Terminal"), and how to get there: the tunnel.
  const note = stn.note ? `<p class="walk">${esc(stn.note)}${stn.noteLink ? ` <a href="${esc(stn.noteLink.href)}">${esc(stn.noteLink.label)} →</a>` : ''}</p>` : '';
  const head = stn.heading ? `<h2 class="path-h stn-head">${esc(stn.heading)}${stn.sub ? ` <span>${esc(stn.sub)}</span>` : ''}</h2>${note}` : '';
  // Subway hubs: a platform in another station of the complex says so in one
  // short line under its bullets, linking that station's board (owner, Nov 26:
  // the tunnel note took a whole row; the station has signs for the A C E).
  const where = HUB.layout === 'subway' && stn.heading
    ? `<p class="plat-where">At ${esc(stn.heading)}, through the tunnel${stn.noteLink ? ` · <a href="${esc(stn.noteLink.href)}">${esc(stn.noteLink.label)} →</a>` : ''}</p>` : '';
  // (--dirs: how many directions this card holds; side by side in it when the subway is the full-screen board.)
  const sec = `<section class="stn" style="--dirs:${Math.max(1, (dirs.match(/<div class="dir">/g) || []).length)}" aria-label="${stn.change && stn.platform ? esc(stn.platform) : `${stn.lines.join(', ')} trains`}"><div class="stn-lines">${label}</div>${where}${typeof stepFreeHtml === 'function' ? stepFreeHtml(stn) : ''}${dirs || '<p class="empty">No trains reported right now.</p>'}</section>`;
  return { head, sec, tail: stn.heading ? '' : note, id: stn.id };
  }).reduce((html, x, i, all) => {
    if (HUB.layout !== 'subway') return html + x.head + x.sec + x.tail;
    // Subway hubs: every platform a card. With fixed columns (hub.js platCols)
    // each card keeps its column, so a refresh never moves one; phones show
    // them in station order (CSS order).
    if (i < all.length - 1) return html;
    const card = (y) => y.sec.replace('<section class="stn" style="', `<section class="stn" style="order:${all.indexOf(y)};`);
    // Fewer columns where each would be too narrow for a row (side by side,
    // an iPad): the name ran into the minutes (owner, Dec 5: "WTC is having
    // overlapping text"; the 14 St boards too). The columns join in order.
    let pc = HUB.platCols;
    if (pc) {
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const w = ($('subway') && $('subway').clientWidth) || innerWidth;
      const fit = Math.max(1, Math.floor((w + rem) / (17.5 * rem)));
      if (fit < pc.length) {
        const per = Math.ceil(pc.length / fit);
        pc = Array.from({ length: Math.ceil(pc.length / per) }, (_, i) => pc.slice(i * per, i * per + per).flat());
      }
      platColsShown = pc.length;
    }
    if (pc) {
      const placed = new Set(pc.flat());
      const cols = pc.map((ids) => `<div class="pcol">${ids.map((id) => all.find((y) => y.id === id)).filter(Boolean).map(card).join('')}</div>`);
      const rest = all.filter((y) => !placed.has(y.id)).map(card).join('');
      return `<div class="plats fixed-cols" style="--pcols:${pc.length}">${cols.join('')}${rest}</div>`;
    }
    return `<div class="plats">${all.map(card).join('')}</div>`;
  }, ''));
  setHTML($('sub-toggles'), subwayStyleHtml());
  renderSubwayTags(states);
  // The holiday/weather pill on each train only while late-night service is
  // starting or ending at this hub (some train or line still on late nights);
  // once it's all daytime service, only the tag by the Subway heading says so,
  // until the next change-over tonight (owner, Nov 26).
  const changing = !!$('subway').querySelector('.ln-pill')
    || states.some((st) => st.phase === 'night' || st.phase === 'morning');
  $('subway').classList.toggle('no-sp', !changing);
  applySubDesign();
  if (typeof fitPlatsFull === 'function') fitPlatsFull();
  holdHeights($('subway'));
}

// ---------- Short "not running" notes (owner, Dec 1: layout trial 1, kept for
// the 2-board view; phones keep the full notes). On a computer-width board each
// "No R trains until …" / "runs local until …" note is one short line, so every
// line fits on the screen side by side. Express/Local headings never change.
const SUB_WIDE = matchMedia('(min-width: 961px)');
let subDesign = SUB_WIDE.matches ? 1 : 0;
function setSubDesignClasses() {
  const b = document.body.classList;
  // (Its own class: the place-keeping heights start afresh when the layout changes.)
  b.toggle('subd-v1', subDesign === 1); b.toggle('subd-v0', subDesign === 0);
  b.toggle('subd-notes', subDesign === 1);
}
setSubDesignClasses();
SUB_WIDE.addEventListener('change', () => {
  subDesign = SUB_WIDE.matches ? 1 : 0;
  setSubDesignClasses();
  document.querySelectorAll('#subway, #subway *').forEach((x) => { x.style.minHeight = ''; });
  const el = $('subway'); if (el) { el.innerHTML = ''; htmlShown.delete(el); }
  renderSubway();
});
function subNoteShort(span) {
  const c = span.cloneNode(true);
  c.querySelectorAll('.src').forEach((x) => x.remove()); // the "Or walk…" alternative: the full note has it
  const how = c.querySelector('.how');
  const advice = how ? how.innerHTML.trim() : '';
  if (how) how.remove();
  let h = c.innerHTML;
  h = h.replace(/No express trains late nights\.\s*/, '');
  h = h.replace(/No express trains until ([^.<]+)\.\s*(<span class="bullet[^>]*>[^<]*<\/span>)\s*trains run local until then\./, '$2 local until <b>$1</b>'); // (an evening express: St. George)
  h = h.replace(/(<span class="bullet[^>]*>[^<]*<\/span>)\s*trains run local( late nights)?,?\s*until ([^.<]+)\.?/g, '$1 local until <b>$3</b>');
  h = h.replace(/No ((?:uptown |downtown )?<span class="bullet[^>]*>[^<]*<\/span>) trains( downtown| uptown)? until ([^.<]+)\.?/g, 'No $1 until <b>$3</b>');
  h = h.replace(/(<span class="bullet[^>]*>[^<]*<\/span>) trains /g, '$1 ').replace(/\.\s*$/, '');
  return advice ? `${h} · ${advice.replace(/^Use the /, 'use the ').replace(/^Take the /, 'take the ')}` : h;
}
// The MTA's way (owner, Dec 4: "I don't like that the letters are mixed in"):
// the line's bullet on the left, under the trains' bullets, as on phones; the
// note itself says "No trains until …", with small bullets only for other lines.
const NOTE_BULLET = '<span class="bullet[^>]*>([^<]*)</span>';
function subNoteItem(r) {
  const icon = r.querySelector(':scope > .bullet');
  let h = subNoteShort(r.querySelector(':scope > span:not(.bullet)') || r);
  const mine = (m, letter) => icon && letter.trim() === icon.textContent.trim();
  h = h.replace(new RegExp(`^No ((?:uptown |downtown )?)${NOTE_BULLET}\\s*`), (m, dir, l) => (mine(m, l) ? `No ${dir}trains ` : m))
    .replace(new RegExp(`^${NOTE_BULLET}\\s*local until`), (m, l) => (mine(m, l) ? 'Local until' : m))
    .replace(new RegExp(`^${NOTE_BULLET}\\s*`), (m, l) => (mine(m, l) ? '' : m));
  return `<div class="it">${icon ? icon.outerHTML : '<span></span>'}<span class="t">${h}</span></div>`;
}
function applySubDesign() {
  const root = $('subway');
  if (!root || !subDesign) return;
  root.querySelectorAll('.svc').forEach((svc) => {
    const rows = [...svc.querySelectorAll(':scope > .none-row')];
    if (!rows.length) return;
    const box = document.createElement('div');
    box.className = 'nc';
    box.innerHTML = rows.map(subNoteItem).join('');
    rows[0].before(box); rows.forEach((r) => r.remove());
  });
}

// Each line and direction here, by its next train: 'night' when that train
// is a late-night train, else 'day' (for renderSubwayTags).
function nightByTrains() {
  const ids = new Set(HUB.stations.map((x) => x.id)), nowS = Date.now() / 1000;
  return ((board && board.subway) || []).flatMap((g) => {
    const t = (g.trains || []).find((x) => x.time >= nowS - 30);
    const stn = t && t.stops ? t.stops[0] : '';
    if (!t || !ids.has(stn)) return [];
    const night = lateNightTrain(stn, g.route, g.dir, t.time, t.code) || localNight(stn, g, g.dir, t.time) || cutbackNight(stn, g.route, g.dir, t.time);
    return [{ phase: night ? 'night' : 'day' }];
  });
}

// Tags beside the Subway heading. Late-night service shows once no more
// daytime express trains are due on any switching line, and goes in the
// morning when the first daytime express shows "now" at Penn.
function renderSubwayTags(states) {
  const tags = [];
  // A board with no line that switches between express and local at night
  // (23 St's F, Flushing's 7) goes by its trains' own late-night pills
  // instead (owner, Dec 5: 23 St never showed "Late-night service").
  if (!states.length) states = nightByTrains();
  const isNight = (st) => !st.evening && (st.phase === 'night' || st.phase === 'morning'); // (an evening express: not late nights yet)
  const allNight = states.length > 0 && states.every(isNight);
  const someNight = states.some(isNight);
  // A holiday's schedule is daytime service: late-night service runs as usual
  // overnight (owner, Nov 26). So the holiday tag shows once daytime service
  // has started; while some lines are still on late nights, both tags show.
  // Daytime service has started once any line's first morning train is on its
  // way ('morning': "Daytime service has started on the C"), not only once a
  // line is fully back to daytime (owner, Nov 26: "as soon as daytime service
  // has started … show both pills until late nite has concluded").
  const started = !states.length || states.some((st) => st.phase !== 'night');
  // (From 4 AM on the day to 4 AM the next: holidayOn.)
  const holiday = holidayOn(Date.now() / 1000) && started;
  // Weekend service works the same way (owner, Nov 26: "this same logic … on
  // other transitions like weekend service"): its tag once daytime service has
  // started, both tags while some lines are still on late nights.
  const day = nyNow().day;
  // (Not just after midnight Saturday: that's still Friday night's service.)
  const weekend = !holiday && ((day === 'saturday' && nyNow().mins >= 4 * 60) || day === 'sunday') && !subwayHoliday(nyNow().date) && started;
  const fridayNight = day === 'saturday' && nyNow().mins < 4 * 60;
  // Every line on late nights: the tag by the heading says it, so the per-train
  // "Late night" pills go (owner, Dec 1: "all service is late night now");
  // they stay during the change-overs, when they tell trains apart.
  $('subway').classList.toggle('all-night', allNight);
  if (allNight || ((holiday || weekend || fridayNight) && someNight)) tags.push(`<a class="tag night" href="${MTA_NIGHT_MAP}" target="_blank" rel="noopener" title="MTA late-night subway map (opens in a new tab)">${ICON.moon}Late-night service<span class="ext" aria-hidden="true">↗&#xFE0E;</span><span class="sr">, MTA late-night map, opens in a new tab</span></a>`); // (opens the MTA late-night map, owner Dec 1)
  if (holiday) tags.push(`<span class="tag hol">${ICON.star}Holiday service</span>`);
  else if (weekend) tags.push(`<span class="tag wknd">${ICON.cal}Weekend service</span>`);
  if (weatherNotice()) tags.push(`<span class="tag wx">${ICON.snow}Severe weather service</span>`);
  // A game or event here (Dec 11): the rows show each train's track (trackTag).
  if (gameTracks()) tags.push(`<span class="tag game" title="${esc(`Each train shows the track it leaves from, from the MTA's live feed; dashed until the MTA confirms it.${HUB.platforms ? ` ${HUB.platformNote || ''}` : ''}`)}">${typeof EVENT_ICON === 'string' ? EVENT_ICON : ''}Event today: ${HUB.platforms ? 'tracks and platforms' : 'tracks shown'}</span>`);
  setHTML($('sub-h'), `${esc(HUB.subwayHeading || 'Subway')}${tags.join('')}<span>${esc(HUB.subwayName || HUB.name)}</span>`); // (St. George: "Staten Island Railway")
}

