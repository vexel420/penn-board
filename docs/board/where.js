// Part of the board engine. Where to: a trip to any subway or Staten Island
// Railway station (owner, Dec 15, "Mockups to decide" item 7: "For 1 yes let's
// build it the search can be next to the airport, show fastest and cheapest,
// no airports should remain its own thing"). The plan's first step: from every
// board to any of the 496 stations, the first train live from the board.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.
//
// The network: docs/subway-net.json (scripts/build-subway-net.py, rebuilt
// weekly from the MTA's timetable): each line's stopping patterns, the minutes
// between stops and how many trains leave in each hour; the MTA's own minimum
// time to change trains at a station and between the parts of a complex; each
// station's borough and complex.
//
// How a trip is worked out, on the phone: up to four rides (three changes), the
// fastest way to every station after each (rounds, as in RAPTOR), so a trip
// with a change is shown only when it gets there sooner, and one with a third
// change only when it saves 5 minutes or more. The first train is
// the board's own, live, when the board lists it. A later train's wait is half
// the time between trains at that hour (every train of that line, that way,
// that goes on to where you're going), and its ride the timetable's minutes.
// A change takes the MTA's minimum time for it. Lines the board's own service
// notices say aren't stopping somewhere are left out there, and with step-free
// mode on a trip boards, changes and gets off only where the MTA says it can.
// The New Jersey boards start with the quickest ways into New York
// (njIntoCity, airport-hubs.js); the Staten Island Ferry joins St. George and
// Whitehall (NYC DOT's timetable).

let subwayNet;            // undefined: not loaded; null: couldn't load
let subwayNetLoading = null;
function loadSubwayNet() {
  if (subwayNet || subwayNetLoading) return subwayNetLoading || Promise.resolve();
  subwayNetLoading = fetch(`subway-net.json?v=${BOARD_V}`).then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => {
    subwayNetLoading = null;
    subwayNet = d && Array.isArray(d.pats) ? netPrep(d) : null;
    if (whereShown()) renderWhere();
    if (HUB.route) renderRoute(true);
  });
  return subwayNetLoading;
}
function netPrep(d) {
  const pats = d.pats.map(([route, dir, stops, mins, counts]) => {
    const ids = String(stops).split(' '), cum = [0];
    for (const m of mins) cum.push(cum[cum.length - 1] + m);
    return { route, dir, ids, cum, at: new Map(ids.map((s, j) => [s, j])), counts: counts || {} };
  });
  const byRd = new Map(), lines = new Map();
  for (const p of pats) {
    const k = `${p.route}|${p.dir}`;
    if (!byRd.has(k)) byRd.set(k, []);
    byRd.get(k).push(p);
    for (const s of p.ids) { if (!lines.has(s)) lines.set(s, new Set()); lines.get(s).add(p.route); }
  }
  return { built: d.built, pats, byRd, lines, down: new Map(), chg: d.chg || {}, xfer: d.xfer || {}, st: d.st || {} };
}
// From a stop: each line and direction that calls there, and every stop after
// it on any of that line's patterns. Worked out once per stop.
function netDown(s) {
  if (subwayNet.down.has(s)) return subwayNet.down.get(s);
  const by = new Map();
  for (const p of subwayNet.pats) {
    const a = p.at.get(s);
    if (a == null || a === p.ids.length - 1) continue;
    const k = `${p.route}|${p.dir}`;
    if (!by.has(k)) by.set(k, { rd: k, route: p.route, dir: p.dir, tos: new Set() });
    for (let j = a + 1; j < p.ids.length; j++) by.get(k).tos.add(p.ids[j]);
  }
  const out = [...by.values()].map((x) => ({ ...x, tos: [...x.tos] }));
  subwayNet.down.set(s, out);
  return out;
}
const netChange = (s) => { const v = subwayNet.chg[s]; return v == null ? 3 : v; };

// ---------- the timetable's trains an hour, and a ride ----------
// ctx: { nowS, nowM (minutes after today's midnight, New York), day(k): the
// timetable's day k days from today ('weekday', 'saturday', 'sunday') }.
// Trains of pattern q leaving its first stop in the hour of minute m (today's
// clock; past 1440 is tomorrow), with the day before's trains after midnight
// (the timetable's hours 24 to 27).
function netCount(ctx, q, m) {
  const k = Math.floor(m / 1440), h = Math.floor((m - k * 1440) / 60);
  const today = q.counts[ctx.day(k)] || [], prev = q.counts[ctx.day(k - 1)] || [];
  return (today[h] || 0) + (h < 4 ? prev[h + 24] || 0 : 0);
}
// A ride on a line, one way, from s to t for someone on the platform at
// minute m: { wait, every, ride, q (the pattern most of those trains run),
// later (none this hour: the next hour's) }, or null (none for two hours).
// The ride: the average of that hour's trains (St. George to Great Kills at
// 7 AM: 4 nonstop, 4 making every stop); its stops, what most of them make
// (a tie: the more), the others noted ("12 stops (1 on some trains)").
function netLeg(ctx, rd, s, t, m) {
  const pick = (mm) => {
    let n = 0, sum = 0;
    const ps = [], by = new Map();
    for (const q of subwayNet.byRd.get(rd) || []) {
      const a = q.at.get(s), b = q.at.get(t);
      if (a == null || b == null || b <= a) continue;
      const c = netCount(ctx, q, mm - q.cum[a]);
      if (!c) continue;
      n += c; sum += c * (q.cum[b] - q.cum[a]);
      by.set(b - a, (by.get(b - a) || 0) + c);
      ps.push({ q, a, b, c });
    }
    if (!n) return null;
    const k = [...by].sort((x, y) => y[1] - x[1] || y[0] - x[0])[0][0];
    const best = ps.filter((x) => x.b - x.a === k).sort((x, y) => y.c - x.c)[0];
    return { n, best, ride: sum / n, or: [...by.keys()].filter((x) => x !== k).sort((x, y) => x - y) };
  };
  let x = pick(m), lead = 0;
  if (!x) {
    lead = Math.ceil((m + 0.01) / 60) * 60 - m;
    x = pick(m + lead);
    if (!x) return null;
  }
  return { wait: lead + Math.min(30, 30 / x.n), every: 60 / x.n, ride: Math.round(x.ride * 10) / 10, q: x.best.q, a: x.best.a, b: x.best.b, or: x.or, later: lead > 0 };
}

// ---------- live trains from the board ----------
// The board's own next trains, by line, direction and its station: the first
// ride when it lists them.
function netLive() {
  const ok = !!(board && board.sources && board.sources.subway && board.sources.subway.ok && Array.isArray(board.subway));
  const by = new Map();
  if (ok) for (const g of board.subway) for (const tr of g.trains || []) {
    if (!tr.stops || !tr.stops.length) continue;
    const k = `${g.route}|${g.dir}|${tr.stops[0]}`;
    if (!by.has(k)) by.set(k, []);
    by.get(k).push(tr);
  }
  for (const l of by.values()) l.sort((a, b) => a.time - b.time);
  return { ok, by };
}
const HUB_STATION_IDS = new Set((HUB.stations || []).map((x) => x.id));

// ---------- service changes, step-free ----------
// The board's notices that say a line isn't stopping at stations now
// (maps.js changeLines, for each line a notice names): line -> those stations;
// "line|N" or "line|S" when it's about the trains one way only (Dec 25:
// "Downtown [1] skips 125 St" kept Where to from offering the uptown 1 there too).
function netClosed() {
  const out = new Map();
  if (typeof changeLines !== 'function' || !subwayData) return out;
  for (const n of (board && board.notices && board.notices.subway) || []) {
    for (const [r, ids] of changeLines(n)) {
      if (!ids.size) continue;
      const dir = noticeDir(n), k = dir ? `${r}|${dir}` : r;
      if (!out.has(k)) out.set(k, new Set());
      for (const id of ids) out.get(k).add(id);
    }
  }
  return out;
}
const netStepOk = (ctx, s, dir) => !ctx.stepFree || adaDirOk(s, dir) !== false;
// A walk between two stations: within a station complex, always; through a
// walkway to another complex (Junius St and Livonia Av; Lexington Av/63 St and
// 59 St), not in step-free mode: the MTA doesn't say the walkways are step-free.
const netSameCx = (a, b) => !!(subwayNet.st[a] && subwayNet.st[b] && subwayNet.st[a][1] === subwayNet.st[b][1]);
const netWalkOk = (ctx, a, b) => !ctx.stepFree || netSameCx(a, b);

// ---------- the railroads (route me, step 4) ----------
// Owner, Dec 15: "I think having an address would be the best way to
// incorporate all train subway and bus options across the networks in one
// place." Where to rides the LIRR, Metro-North and NJ Transit too, from their
// timetables: the files the boards load for other options (rail-help.js
// loadTT), rebuilt weekly, each with its stations' names, where they are and
// TrainTime's codes. A railroad station is a stop of the network,
// "<railroad>:<its id>" ("lirr:237" is Penn Station's LIRR, "njt:NY" NJ
// Transit's). A ride is a timetable train at its time, to each station it
// stops at after; from the board's own station, the train on the board
// instead, live, with its track. A change between trains of a railroad takes
// the railroad's own time for it (TT in rail-help.js: 3 min, NJ Transit 4);
// a walk between a railroad station and the subway, or another railroad, is
// worked out from the distance with 2 minutes more to find the train (about)
// when it's to a railroad's train; from one, after getting off, none (Dec 22).
// Step-free mode: only stations the railroad's timetable marks step-free (NJ
// Transit's doesn't say, so none of its).
// PATH (route me, step 4, after the railroads) the same way: its own timetable
// (docs/path-timetable.json, scripts/build-path-schedule.py, from PATH's
// schedule pages, with the step-free stations from its accessibility page),
// "path:<the code the boards use>" ("path:33S"); by the kind of day, as the
// boards' PATH times (pathKey); a change between its trains AIR_MIN.change, as
// the airport ways' at Journal Square; its fare FARES.path a ride, changes
// between its trains free. The board's own PATH station: PATH's live times.
const WT_RR = {
  // (terms: the railroad's New York City terminals, for its peak fares.)
  lirr: { name: 'LIRR', poss: 'the LIRR’s', pill: 'p-lirr', color: '#1f56c8', terms: ['237', '349', '241', '90', '118'] },
  mnr: { name: 'Metro-North', poss: 'Metro-North’s', pill: 'p-mnr', color: '#00843d', terms: ['1', '4'] },
  njt: { name: 'NJ Transit', poss: 'NJ Transit’s', pill: 'p-njt', color: '#8a3db5', terms: [] },
  path: { name: 'PATH', poss: 'PATH’s', pill: 'p-path', color: '#d93a30', terms: [] },
  // Amtrak (the owner's plan, Dec 25): its own published timetable, Washington
  // to Boston, Albany and Harrisburg (docs/amtrak-timetable.json,
  // scripts/build-amtrak-timetable.py), with each train's stops where you
  // can't get on or off; Penn's own Amtrak trains live from the board. A
  // reservation for each train; its fares vary and aren't shown.
  amtrak: { name: 'Amtrak', poss: 'Amtrak’s', pill: 'p-amtrak', color: '#1c7a8c', terms: [] },
  // The commuter bus companies (owner, Dec 16: "sloatsburg would make sense to
  // include coach USA"): ShortLine, Rockland Coaches, Suburban Transit,
  // Community Coach, Academy, Lakeland, Trans-Bridge, from their own timetable
  // files (docs/coach-timetable.json, scripts/build-coach-timetable.py), as a
  // railroad's: "coach:<stop>", each trip with its company (trip.co). No fares
  // (their files don't give them) and no step-free stops (none are claimed).
  coach: { name: 'Bus', poss: 'the bus companies’', pill: 'p-coach', color: '#7a5c2e', terms: [], bus: true },
  // NJ Transit's buses (the 62 to Newark Airport…) and its light rail
  // (Hudson-Bergen, Newark), from NJ Transit's bus timetable file, which only
  // the daily light rail workflow can fetch (docs/njbus-timetable.json, the
  // same script with njt=): the same way, each trip with its line (trip.co).
  njbus: { name: 'NJ Transit', poss: 'NJ Transit’s', pill: 'p-njt', color: '#8a3db5', terms: [], bus: true },
  // The ferries: NYC Ferry's and NY Waterway's boats (not their shuttle
  // buses), from their timetable files (docs/boat-timetable.json, the same
  // script): the same way, each trip with its company. (The Staten Island
  // Ferry is its own, below.)
  boat: { name: 'Ferry', poss: 'the ferries’', pill: 'p-ferry', color: '#c4540f', terms: [], bus: true },
};
// A company's or NJ Transit's bus (or light rail), not a railroad's train.
const wtByCo = (rr) => !!(WT_RR[rr] && WT_RR[rr].bus);
const WT_RAIL_WALK = 12; // minutes (the 2 to find the train in them): the stations a railroad station walks to
const wtRailOf = (id) => { const m = /^(lirr|mnr|njt|path|amtrak|coach|njbus|boat):([A-Za-z0-9]{1,8})$/.exec(id || ''); return m ? { rr: m[1], id: m[2] } : null; };
const wtIsRail = (id) => !!wtRailOf(id);
// PATH's timetable (Where to's own: the boards show PATH from path-schedule.json
// and PATH's live times). undefined: not asked for or not in yet; null: couldn't load.
let wtPathTT;
let wtPathLoading = null;
const wtLoadPath = () => wtPathLoading || (wtPathLoading = fetch('path-timetable.json').then((x) => (x.ok ? x.json() : null)).catch(() => null).then((d) => { wtPathTT = d; }));
// The bus companies' timetable, the same way.
let wtCoachTT;
let wtCoachLoading = null;
const wtLoadCoach = () => wtCoachLoading || (wtCoachLoading = fetch('coach-timetable.json').then((x) => (x.ok ? x.json() : null)).catch(() => null).then((d) => { wtCoachTT = d; }));
let wtNjbusTT;
let wtNjbusLoading = null;
const wtLoadNjbus = () => wtNjbusLoading || (wtNjbusLoading = fetch('njbus-timetable.json').then((x) => (x.ok ? x.json() : null)).catch(() => null).then((d) => { wtNjbusTT = wtUnpack(d); }));
// A timetable written with shared patterns (NJ Transit's buses: the stops and
// the minutes after the first, once in "pats"; a trip [pattern, its first
// minute], scripts/build-coach-timetable.py --patterns): each trip whole again.
// Its "board": the stops its buses are boarded at (its hubs, Newark Airport's
// terminals, the light rail's stations), wtRailBoardOk.
function wtUnpack(d) {
  if (!d) return d;
  if (d.pats) {
    for (const t of d.trips) {
      const [p, m] = t[4], [st, off] = d.pats[p], f = new Array(st.length * 2);
      for (let i = 0; i < st.length; i++) { f[2 * i] = st[i]; f[2 * i + 1] = m + off[i]; }
      t[4] = f;
    }
    delete d.pats;
  }
  if (d.board) d.boardAt = new Set(d.board);
  return d;
}
// Where a bus of a timetable with a "board" list can be boarded (else anywhere).
const wtRailBoardOk = (id) => { const r = wtRailOf(id), tt = r && wtRailTT(r.rr); return !tt || !tt.boardAt || tt.boardAt.has(r.id); };
let wtBoatTT;
let wtBoatLoading = null;
let wtAmtrakTT;
let wtAmtrakLoading = null;
const wtLoadAmtrak = () => wtAmtrakLoading || (wtAmtrakLoading = fetch('amtrak-timetable.json').then((x) => (x.ok ? x.json() : null)).catch(() => null).then((d) => { wtAmtrakTT = d; }));
const wtLoadBoat = () => wtBoatLoading || (wtBoatLoading = fetch('boat-timetable.json').then((x) => (x.ok ? x.json() : null)).catch(() => null).then((d) => { wtBoatTT = d; }));
const wtTTOf = (rr) => (rr === 'path' ? wtPathTT : rr === 'coach' ? wtCoachTT : rr === 'njbus' ? wtNjbusTT : rr === 'boat' ? wtBoatTT : rr === 'amtrak' ? wtAmtrakTT : typeof ttOf === 'function' ? ttOf(rr) : null);
// A railroad's timetable, once it's in with its stations (else null).
const wtRailTT = (rr) => { const tt = wtTTOf(rr); return tt && tt.ll && tt.names ? tt : null; };
// The minimum time to change between two trains of a railroad (seconds).
// (A change to a company's bus: 5 minutes, to find its gate or stop.)
// (Between two Amtrak trains: 10 minutes, Penn's long concourses.)
const wtRailChange = (rr) => (rr === 'path' ? AIR_MIN.change * 60 : wtByCo(rr) ? 300 : rr === 'amtrak' ? 600 : TT[rr].change);
// A railroad's services on a day: by its timetable's calendar; PATH's by the
// kind of day (the subway's holidays as a Sunday, as the boards' PATH times).
function wtRailSvc(rr, tt, k) {
  if (rr !== 'path') return new Set((tt.dates && tt.dates[nyNow(k).date.replace(/-/g, '')]) || []);
  const i = (tt.svc || []).indexOf(pathKey(nyNow(k)));
  return new Set(i >= 0 ? [i] : []);
}
// (The LIRR's timetable calls its Grand Central terminal "Grand Central", as
// Metro-North's does its own: the MTA's name for it, as the boards say.)
const WT_RAIL_NAMES = { 'lirr:349': 'Grand Central Madison' };
const wtRailNm = (rr, id, tt) => WT_RAIL_NAMES[`${rr}:${id}`] || (tt && tt.names[id]) || '';
const wtRailName = (id) => { const r = wtRailOf(id), tt = r && wtRailTT(r.rr); return tt ? wtRailNm(r.rr, r.id, tt) : ''; };
// A stop's name: the subway's, or the railroad's.
const wtSN = (id) => (wtIsRail(id) ? wtRailName(id) : wtIsBus(id) ? wtBusName(id) : stationName(id));
// (A company's bus: its company's name, ShortLine, Academy…)
const wtRailPill = (rr, co) => `<span class="pl ${WT_RR[rr].pill}">${esc(wtByCo(rr) && co ? co : WT_RR[rr].name)}</span>`;
const wtRailCo = (x) => (wtByCo(x.rr) && x.co ? x.co : WT_RR[x.rr].name);
const wtRailStepFree = (id) => { const r = wtRailOf(id), tt = r && wtRailTT(r.rr); return !!(tt && (tt.ada || []).includes(r.id)); };
// The timetables, asked for when Where to opens (Metro-North's is the
// biggest, about 1.3 MB, so not before); the list again as each comes in.
let wtRailAsked = false;
function wtRailLoad() {
  if (wtRailAsked || typeof loadTT !== 'function') return;
  wtRailAsked = true;
  for (const rr of Object.keys(WT_RR)) (rr === 'path' ? wtLoadPath() : rr === 'coach' ? wtLoadCoach() : rr === 'njbus' ? wtLoadNjbus() : rr === 'boat' ? wtLoadBoat() : rr === 'amtrak' ? wtLoadAmtrak() : loadTT(rr)).then(() => { if (whereShown()) renderWhere(); });
  // (Metro-North's lines, for its line names, colours and track on the map;
  // the LIRR's every board loads, maps.js.)
  if (typeof loadMnrData === 'function') loadMnrData().catch(() => {});
}
// Each railroad's trains from each station, by time: yesterday's (after
// midnight), today's and tomorrow's, worked out once a day.
const wtRailIx = new Map(); // rr -> { tt, day, at: Map(stop -> [{ dep, trip, i }]) }
// The trains from a railroad station after T: those in the next two hours,
// and for each line and way from here (its next stop) with none then, its
// first in the next day (Hoboken at 5 AM: the Port Jervis line's first at 8:25).
function wtRailDepsFrom(id, T) {
  const near = wtRailDeps(id, T - 3600, T + 2 * 3600);
  const key = (e) => `${e.trip.route}|${e.trip.calls[e.i + 1][0]}`;
  const have = new Set(near.filter((e) => e.dep >= T).map(key)), out = near.slice();
  for (const e of wtRailDeps(id, T + 2 * 3600, T + 24 * 3600)) {
    const k = key(e);
    if (have.has(k)) continue;
    have.add(k);
    out.push(e);
  }
  return out;
}
function wtRailDeps(id, from, to) {
  const r = wtRailOf(id), tt = r && wtRailTT(r.rr);
  if (!tt || !(tt.dates || r.rr === 'path')) return [];
  const today = nyNow().date;
  let ix = wtRailIx.get(r.rr);
  if (!ix || ix.tt !== tt || ix.day !== today) {
    const at = new Map(), nowS = Date.now() / 1000;
    for (let k = -1; k <= 1; k++) {
      const svc = wtRailSvc(r.rr, tt, k);
      if (!svc.size) continue;
      const midnight = nowS + k * 86400 - nyNow().mins * 60 - (nowS % 60);
      for (const [route, head, train, sv, flat, co, rules] of tt.trips) {
        if (!svc.has(sv)) continue;
        const calls = [];
        for (let x = 0; x < flat.length; x += 2) calls.push([`${r.rr}:${tt.stops[flat[x]]}`, midnight + flat[x + 1] * 60]);
        const trip = { rr: r.rr, route, head, train: trainNo(train), calls, ...(tt.cos ? { co: tt.cos[co] } : {}) };
        // (Amtrak's stops where you can't get on, or off: trip.noOff, wtRailOffOk.)
        const noOn = new Set();
        if (rules) { trip.noOff = new Set(); for (const [i, k] of rules) (k === 1 ? noOn : trip.noOff).add(i); }
        for (let i = 0; i < calls.length - 1; i++) {
          if (noOn.has(i)) continue;
          if (!at.has(calls[i][0])) at.set(calls[i][0], []);
          at.get(calls[i][0]).push({ dep: calls[i][1], trip, i });
        }
      }
    }
    for (const l of at.values()) l.sort((a, b) => a.dep - b.dep);
    ix = { tt, day: today, at };
    wtRailIx.set(r.rr, ix);
  }
  const l = ix.at.get(id) || [];
  let lo = 0, hi = l.length;
  while (lo < hi) { const m = (lo + hi) >> 1; if (l[m].dep < from) lo = m + 1; else hi = m; }
  const out = [];
  for (let i = lo; i < l.length && l[i].dep <= to; i++) out.push(l[i]);
  return r.rr === 'njt' ? wtNjtLive(id, out, from, to, tt) : out;
}
// NJ Transit's trains from this board's own station, by its live list. The
// timetable file has some trains after midnight a day late: Penn to Trenton at
// 1:22 AM (7805) runs on Saturdays and holidays, and the file has it the nights
// after those (Dec 25: the board listed it, and Where to went on to the 5:10).
// Others it has under the other schedule's number: the 3803, at 12:43 AM, was
// the 7803. So: a train on the live list and not in the file is added, with
// the stops and times NJ Transit lists, in place of the file's at the same time
// on the same line to the same end, if that one's not on the list.
const WT_NJT_LINE = { NEC: 'NEC', NJCL: 'NJCL', RARV: 'RARV', PASC: 'PASC', 'M&E': 'MNE', MOBO: 'BNTNM', MAIN: 'MNBN', BERG: 'MNBN' };
const wtNjtTrips = new WeakMap(); // a live row → its trip (the same one each time)
const wtNjtKnown = { tt: null, by: new Map() }; // train number → [line, going to], from the file
function wtNjtTrip(d, id, tt) {
  if (wtNjtTrips.has(d)) return wtNjtTrips.get(d);
  if (wtNjtKnown.tt !== tt) { wtNjtKnown.tt = tt; wtNjtKnown.by = new Map(tt.trips.map((x) => [trainNo(x[2]), [x[0], x[1]]])); }
  const n = trainNo(d.train), [route, head] = wtNjtKnown.by.get(n) || [WT_NJT_LINE[d.lineCode]];
  const calls = [[id, d.sched], ...(d.calls || []).filter(([c, t]) => tt.ll[c] && t >= d.sched).map(([c, t]) => [`njt:${c}`, t])];
  const trip = route && calls.length > 1 ? { rr: 'njt', route, head: head || wtRailName(calls[calls.length - 1][0]), train: n, calls } : null;
  wtNjtTrips.set(d, trip);
  return trip;
}
function wtNjtLive(id, list, from, to, tt) {
  if (!(HUB.rails || []).includes('njt') || id !== `njt:${HUB.njtStation || 'NY'}`) return list;
  const rows = ((typeof board !== 'undefined' && board && board.departures) || []).filter((d) => d.carrier === 'njt' && d.sched && d.tone !== 'departed');
  const on = new Set(rows.map((d) => trainNo(d.train))), end = (x) => x.calls[x.calls.length - 1][0];
  let out = list;
  for (const d of rows) {
    if (d.sched < from || d.sched > to) continue;
    const mine = out.find((e) => e.trip.train === trainNo(d.train) && Math.abs(e.dep - d.sched) < 3 * 3600), trip = mine ? mine.trip : wtNjtTrip(d, id, tt);
    if (!trip) continue;
    out = out.filter((e) => e === mine || on.has(e.trip.train) || e.trip.route !== trip.route || Math.abs(e.dep - d.sched) > 120 || end(e.trip) !== end(trip));
    if (!mine) out.push({ dep: d.sched, trip, i: 0 });
  }
  return out === list ? list : out.sort((a, b) => a.dep - b.dep);
}
// The walks between railroad stations and the subway's (and the other
// railroads'): stop -> [[stop, min]], once the timetables are in. `all`: also
// those to a stop where no bus is boarded (NJ Transit's), for the walk at
// either end of a way (wtNear, wtWalkFrom); the search's own leave them out.
let wtRailNear = null;
function wtRailWalks(stop, all = false) {
  const have = Object.keys(WT_RR).filter((rr) => wtRailTT(rr));
  const key = have.join(',');
  if (!wtRailNear || wtRailNear.key !== key) {
    const map = new Map(), every = new Map(), rails = [];
    const put = (m, a, b, min) => { if (!m.has(a)) m.set(a, []); m.get(a).push([b, min]); };
    const add = (a, b, min, both = true) => { put(every, a, b, min); if (both) put(map, a, b, min); };
    for (const rr of have) for (const [id, ll] of Object.entries(wtRailTT(rr).ll)) rails.push([`${rr}:${id}`, ll]);
    const subs = subwayData ? Object.keys(subwayData.stops).map((id) => [id, wtStopLL(id)]).filter((x) => x[1]) : [];
    // (12 minutes' walk is under a kilometre: a box first, the stops in a grid
    // of such boxes, so only those in the next boxes are looked at.)
    const close = (a, b) => Math.abs(a[0] - b[0]) < 0.012 && Math.abs(a[1] - b[1]) < 0.016;
    const cell = (ll) => `${Math.floor(ll[0] / 0.012)},${Math.floor(ll[1] / 0.016)}`;
    const grid = new Map();
    for (const x of rails) { const c = cell(x[1]); if (!grid.has(c)) grid.set(c, []); grid.get(c).push(x); }
    const near = (ll) => {
      const out = [], a = Math.floor(ll[0] / 0.012), b = Math.floor(ll[1] / 0.016);
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) out.push(...(grid.get(`${a + i},${b + j}`) || []));
      return out;
    };
    // (Not to a stop where no bus is boarded, NJ Transit's: nothing to do there.)
    const into = new Set(rails.filter(([r]) => wtRailBoardOk(r)).map(([r]) => r));
    // (Which walks there are: as far as WT_RAIL_WALK with the 2 minutes, either way.)
    for (const [id, sl] of subs) {
      for (const [r, ll] of near(sl)) {
        if (!close(ll, sl)) continue;
        const min = walkMin(ll, sl);
        if (min + 2 <= WT_RAIL_WALK) { add(r, id, min); add(id, r, min + 2, into.has(r)); }
      }
    }
    for (const [r, ll] of rails) {
      for (const [r2, l2] of near(ll)) {
        if (r2 === r || !close(ll, l2)) continue;
        const min = walkMin(ll, l2) + 2;
        if (min <= WT_RAIL_WALK) add(r, r2, min, into.has(r2));
      }
    }
    wtRailNear = { key, map, every };
  }
  return (all ? wtRailNear.every : wtRailNear.map).get(stop) || [];
}
// This board's own railroad stations (Penn's LIRR and NJ Transit, Grand
// Central's Metro-North and LIRR…): where its trips can start too.
function wtRailHere() {
  const r = HUB.rails || [], out = [];
  if (r.includes('lirr') && HUB.lirrStop) out.push(`lirr:${HUB.lirrStop}`);
  if (r.includes('mnr') && HUB.mnrStop) out.push(`mnr:${HUB.mnrStop}`);
  if (r.includes('njt')) out.push(`njt:${HUB.njtStation || 'NY'}`);
  if (r.includes('amtrak') && HUB.amtrakStop) out.push(`amtrak:${HUB.amtrakStop}`);
  // (PATH's station, where the board's is one of its stations: not Penn's,
  // a block away, HUB.pathStation unset; a walk from there.)
  if (HUB.path && HUB.pathStation) out.push(`path:${HUB.pathStation}`);
  return out.filter((id) => wtStopLL(id));
}
// PATH's live times at every PATH station (Dec 22, "use PATH's live times in
// Where to trips beyond the board's own PATH station"): PATH's whole feed
// (relay /path, airport-hubs.js loadPathFeed; each time from PATH's own
// "lastUpdated" and seconds to go), and at the board's own PATH station the
// board's (board.path, feeds.js parsePath: fresher). Where each train is going
// and when it leaves; PATH's have no numbers: each matched to the timetable's
// train to the same end leaving closest to it, within 15 minutes (by way of
// Hoboken or not, as it says, else 10 minutes more apart). A timetable train
// there before the last listed to the same end that no live time matched
// isn't running then. Map: station ("path:GRV") -> { used (trip -> live
// time), last ("end|via" -> the last live time) }, or null.
const wtPathEnd = (d) => (/world trade/i.test(d) ? 'WTC' : /\b33/.test(d) ? '33S' : /journal/i.test(d) ? 'JSQ' : /newark/i.test(d) ? 'NWK' : /harrison/i.test(d) ? 'HAR' : /hoboken/i.test(d) ? 'HOB' : '');
const wtPathKey = (trip) => `${wtRailOf(trip.calls[trip.calls.length - 1][0]).id}|${trip.route === 'JSQ-33H'}`;
// PATH's feed, station by station: Map "path:XXX" -> [{ dest, time }].
function wtPathFeedLists(nowS) {
  const out = new Map();
  const all = typeof pathFeedAll !== 'undefined' && pathFeedAll && Date.now() - pathFeedGot < 3 * 60000 ? pathFeedAll : null;
  for (const r of (all && all.results) || []) {
    const list = [];
    for (const m of (r.destinations || []).flatMap((d) => d.messages || [])) {
      const secs = parseInt(m.secondsToArrival, 10);
      if (!(secs >= 0)) continue;
      // (From when PATH worked it out; the time it came in if that's not usable.)
      const up = Date.parse(m.lastUpdated || '') / 1000;
      const from = up && Math.abs(up - nowS) < 300 ? up : pathFeedGot / 1000;
      list.push({ dest: m.headSign || m.target || '', time: from + secs });
    }
    if (list.length && /^[0-9A-Z]{3}$/.test(r.consideredStation || '')) out.set(`path:${r.consideredStation}`, list);
  }
  const own = (typeof board !== 'undefined' && board && board.path) || [];
  if (HUB.path && own.length) out.set(`path:${HUB.pathStation || '33S'}`, own);
  return out;
}
function wtPathLiveMap(nowS) {
  const tt = wtRailTT('path');
  if (!tt) return null;
  const out = new Map();
  for (const [at, list] of wtPathFeedLists(nowS)) {
    if (!tt.ll[at.slice(5)]) continue;
    const deps = wtRailDeps(at, nowS - 1800, nowS + 3 * 3600), used = new Map(), last = new Map();
    for (const l of list.filter((x) => x.time >= nowS - 60).sort((a, b) => a.time - b.time)) {
      const end = wtPathEnd(l.dest || ''), via = /via hoboken/i.test(l.dest || '');
      if (!end) continue;
      const k = `${end}|${via}`;
      last.set(k, Math.max(last.get(k) || 0, l.time));
      let best = null;
      for (const e of deps) {
        if (used.has(e.trip) || wtPathKey(e.trip).split('|')[0] !== end) continue;
        const d = Math.abs(e.dep - l.time) + ((e.trip.route === 'JSQ-33H') !== via ? 600 : 0);
        if (d <= 900 && (!best || d < best.d)) best = { e, d };
      }
      if (best) used.set(best.e.trip, l.time);
    }
    out.set(at, { used, last });
  }
  return out.size ? out : null;
}
// The train on this board (by its number), not gone or cancelled: its live
// time and track; or null.
function wtRailLive(trip, at) {
  const ds = (typeof board !== 'undefined' && board && board.departures) || [];
  const x = ds.find((d) => d.carrier === trip.rr && trainNo(d.train) === trip.train && Math.abs((d.sched || d.time) - at) < 3 * 3600);
  return x ? { time: x.leaves ?? x.time, track: x.track || '', fare: x.fare || '', gone: x.tone === 'departed' || x.tone === 'stop' } : null;
}
// The line a train runs (the LIRR's branch, Metro-North's line, NJ Transit's
// line): the railroad's map data (maps.js railNet), else the names rail-help.js
// and bus-finder.js keep.
const wtRailNet = (x) => { const n = typeof railNet === 'function' ? railNet(x.rr) : null; return n && n.routes && n.routes[x.route] ? n : null; };
function wtRailLine(x) {
  if (x.rr === 'path') { const tt = wtRailTT('path'), r = tt && tt.routes && tt.routes[x.route]; return r ? r.name : ''; }
  if (x.rr === 'amtrak') return x.route || ''; // (Acela, Northeast Regional, Keystone Service…)
  const n = wtRailNet(x);
  if (n && n.routes[x.route].name) return n.routes[x.route].name;
  if (x.rr === 'mnr') return typeof MNR_ROUTE_NAMES !== 'undefined' && MNR_ROUTE_NAMES[x.route] ? `${MNR_ROUTE_NAMES[x.route][0]} Line` : '';
  if (x.rr === 'njt') return (typeof NJT_LINE_NAMES !== 'undefined' && NJT_LINE_NAMES[x.route]) || '';
  if (wtByCo(x.rr)) return x.route && x.route !== x.co ? `route ${x.route}` : '';
  return '';
}
const wtRailColor = (x) => {
  // (PATH: its line's colour on PATH's map.)
  const tt = x.rr === 'path' && wtRailTT('path'), r = tt && tt.routes && tt.routes[x.route];
  if (r && /^#[0-9a-f]{6}$/i.test(r.color || '')) return r.color;
  const n = wtRailNet(x);
  return n && /^#[0-9a-f]{6}$/i.test(n.routes[x.route].color || '') ? n.routes[x.route].color : WT_RR[x.rr].color;
};

// ---------- the Staten Island Ferry ----------
// Between St. George and Whitehall: the next boat after you get to the
// terminal (NYC DOT's timetable, siFerryNext), about 25 minutes across, and the
// walk between each terminal and the stations by it (from the distance, "about").
const WT_FERRY = {
  stgeorge: { ll: [40.6437, -74.0735], name: 'St. George', stops: ['S31'] },
  whitehall: { ll: [40.7013, -74.0131], name: 'Whitehall', stops: ['142', 'R27', '420'] },
};
const wtStopLL = (id) => {
  if (wtIsBus(id)) { const i = wtBusIx(id); return i == null ? null : wtBus.ll[i]; }
  const r = wtRailOf(id);
  if (r) { const tt = wtRailTT(r.rr); return tt && tt.ll[r.id] ? tt.ll[r.id] : null; }
  return subwayData && subwayData.stops[id] ? [subwayData.stops[id][1], subwayData.stops[id][2]] : null;
};
const wtFerryFrom = (stop) => Object.keys(WT_FERRY).find((k) => WT_FERRY[k].stops.includes(stop)) || null;

// ---------- buses (route me, step 4: the first or last part of a way) ----------
// Owner, Dec 15: "I think having an address would be the best way to
// incorporate all train subway and bus options across the networks in one
// place." The plan (step 4): buses, from MTA Bus Time, live, for the first or
// last part of a trip:
// - from an address, a bus to a subway station, then the trains;
// - to an address, the trains, then a bus from a station to near it (from
//   this board's own station too: a bus all the way);
// - between two addresses, a bus that goes from near one to near the other.
// Owner, Dec 16: express buses too, a bus between two stations (and to or
// from a railroad or PATH station), and the buses' detours checked.
// The MTA's local, Select Bus Service and express routes (docs/bus-routes.json,
// scripts/build-bus-routes.py): their stops, the patterns their buses run
// (where they let people on and off: an express bus mostly picks up only on
// one side of the river and drops off only on the other),
// how many leave in each hour and how long their trips take then. The wait:
// half the time between buses that hour, as the subway's (netLeg). Live: MTA
// Bus Time's next bus at the stop where it's boarded, asked for the ways
// shown (the relay's /mta-bus-stop: the key stays there). A stop is
// `bus:<its stop code>`; walks to and from one are from the distance, about.
const WT_BUS_WALK = 8; // minutes: bus stops this close to an address
const WT_BUS_STN = 4;  // minutes: bus stops this close to a subway station (and 2 more to or from its platform)
let wtBus;             // undefined: not asked for; null: couldn't load
let wtBusLoading = null;
const wtIsBus = (id) => /^bus:/.test(id || '');
const wtBusCell = (ll) => `${Math.floor(ll[0] / 0.005)},${Math.floor(ll[1] / 0.0065)}`; // about 550 m
function wtLoadBus() {
  return wtBusLoading || (wtBusLoading = fetch('bus-routes.json').then((x) => (x.ok ? x.json() : null)).catch(() => null)
    .then((d) => { wtBus = d && d.pats && d.stops ? wtBusPrep(d) : null; if (whereShown() && whereKey) renderWhere(); }));
}
function wtBusPrep(d) {
  const S = d.stops, n = S.code.length, ll = new Array(n), ix = new Map(), grid = new Map();
  for (let i = 0; i < n; i++) {
    ll[i] = [S.lat[i] / 1e5, S.lon[i] / 1e5];
    ix.set(String(S.code[i]), i);
    const k = wtBusCell(ll[i]);
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(i);
  }
  const at = new Map(), byRd = new Map();
  const pats = d.pats.map(([route, dir, head, stops, deltas, counts, fac, fl], pi) => {
    let c = 0;
    const q = { route, rd: `${route.toUpperCase()}|${dir}`, head, stops, cum: deltas.map((x) => (c += x)), counts: {}, fac: {}, fl: fl || '' };
    d.svc.forEach((k, j) => {
      q.counts[k] = [...counts[j]].map((ch) => ch.charCodeAt(0) - 48);
      q.fac[k] = [...fac[j]].map((ch) => (ch.charCodeAt(0) - 48) / 20);
    });
    stops.forEach((st, j) => { if (!at.has(st)) at.set(st, []); at.get(st).push([pi, j]); });
    if (!byRd.has(q.rd)) byRd.set(q.rd, []);
    byRd.get(q.rd).push(q);
    return q;
  });
  return { name: S.name, code: S.code, ll, ix, grid, pats, at, byRd, routes: d.routes || {}, stn: new Map() };
}
// Where a pattern's buses let people on (bit 2 clear) and off (bit 1 clear).
const wtBusOn = (q, i) => !q.fl || !((q.fl.charCodeAt(i) - 48) & 2);
const wtBusOff = (q, i) => !q.fl || !((q.fl.charCodeAt(i) - 48) & 1);
// An express bus (SIM, BxM, QM, BM, X): its own fare, not in the app's fare table.
const wtBusExp = (route) => /^(SIM|BXM|QM|BM|X)\d/i.test(route || '');
const wtBusIx = (id) => (wtBus && wtIsBus(id) ? wtBus.ix.get(id.slice(4)) : undefined);
const wtBusId = (i) => `bus:${wtBus.code[i]}`;
// A stop's name as the MTA's files give it, in capitals: "W 86 ST/WEST END AV",
// written "W 86 St/West End Av".
// (Initials kept as they are: "SI MALL" is "SI Mall", not "Si Mall".)
const WT_BUS_ABBR = new Set(['CC', 'QBCC', 'GW', 'VA', 'LES', 'SI', 'LIJ', 'HBLR', 'IKEA', 'FDR', 'JFK', 'LGA', 'LIRR', 'PA', 'HS', 'PS', 'MTA', 'NYU', 'CUNY']);
const wtBusCase = (x) => wtTitle(x).replace(/\b[A-Za-z]{2,4}\b/g, (w) => (WT_BUS_ABBR.has(w.toUpperCase()) ? w.toUpperCase() : w)).replace(/\bMc([a-z])/g, (m, c) => `Mc${c.toUpperCase()}`);
// (Some names come partly in small letters, "KINGS HWY/McDONALD AV": all in capitals first.)
const wtBusName = (id) => { const i = wtBusIx(id); return i == null ? '' : wtBusCase(String(wtBus.name[i]).toUpperCase().replace(/\s+/g, ' ').replace(/\s*\(.*$/, '').trim()); };
// Where a route's buses go, from its headsign: "SELECT BUS YORKVILLE 1AV-92 ST
// CROSSTOWN" is "Yorkville 1 Av-92 St Crosstown" (and "RUSH", "LIMITED"
// before it left off: the stops and the hours say which buses).
const wtBusHead = (h) => wtBusCase(String(h || '').replace(/^\+?(SELECT BUS|SBS|LTD|LIMITED|RUSH)\s+/i, '').replace(/\s+via\s.*$/i, '').replace(/(\d)(AV|ST)\b/gi, '$1 $2').replace(/\s+/g, ' ').trim());
// (A bus on the map: the blue of the boards' bus badges, every route; the
// colours the MTA's files give the routes aren't used.)
const wtBusColor = () => '#0b5fa5';
// Bus stops within `max` minutes' walk of a point: [[stop, min]].
function wtBusNear(ll, max) {
  const out = [], r = Math.ceil((max * 80) / 1.3 / 550);
  const ci = Math.floor(ll[0] / 0.005), cj = Math.floor(ll[1] / 0.0065);
  for (let a = ci - r; a <= ci + r; a++) for (let b = cj - r; b <= cj + r; b++) {
    for (const i of wtBus.grid.get(`${a},${b}`) || []) { const m = walkMin(ll, wtBus.ll[i]); if (m <= max) out.push([i, m]); }
  }
  return out;
}
// The subway stations a bus stop is a short walk from: [[station, min]]
// (min: the walk and 2 to or from the platform).
// (And the railroads' and PATH's stations, once their timetables are in: a
// bus to or from one. The lists made from them start again when another is in.)
let wtStnGrid = null;
function wtBusStns(i) {
  const have = Object.keys(WT_RR).filter((rr) => wtRailTT(rr)), key = have.join(',');
  if (wtStnGrid && wtStnGrid.key !== key) { wtStnGrid = null; wtBus.stn.clear(); wtBusOptsOf.clear(); wtBusHopsOf.clear(); }
  const c = wtBus.stn.get(i);
  if (c) return c;
  if (!wtStnGrid) {
    wtStnGrid = new Map();
    wtStnGrid.key = key;
    const add = (id, sl) => { const k = wtBusCell(sl); if (!wtStnGrid.has(k)) wtStnGrid.set(k, []); wtStnGrid.get(k).push([id, sl]); };
    for (const id of Object.keys(subwayNet.st)) { const sl = wtStopLL(id); if (sl) add(id, sl); }
    for (const rr of have) for (const [id, ll] of Object.entries(wtRailTT(rr).ll)) if (ll) add(`${rr}:${id}`, ll);
  }
  const ll = wtBus.ll[i], out = [];
  const ci = Math.floor(ll[0] / 0.005), cj = Math.floor(ll[1] / 0.0065);
  for (let a = ci - 1; a <= ci + 1; a++) for (let b = cj - 1; b <= cj + 1; b++) {
    for (const [id, sl] of wtStnGrid.get(`${a},${b}`) || []) { const m = walkMin(ll, sl); if (m <= WT_BUS_STN) out.push([id, m + 2]); }
  }
  wtBus.stn.set(i, out);
  return out;
}
// MTA Bus Time's buses at a stop, once asked: stop code -> { t (when read),
// buses: [{ rd (route|direction), at (due there, epoch s) }] }, or 'asking'.
const wtBusLive = new Map();
function wtBusLiveNext(a, rd, T) {
  const l = wtBusLive.get(String(wtBus.code[a]));
  if (!l || l === 'asking' || Date.now() / 1000 - l.t > 120) return null;
  let best = null;
  for (const x of l.buses) if (x.rd === rd && x.at >= T - 30 && (!best || x.at < best.at)) best = x;
  return best;
}
// Ask Bus Time (through the relay) for the stops the ways shown board a bus
// at, at most four at a time and each again once a minute old; then draw again.
function wtBusAsk(codes) {
  if (!window.PENN_RELAY) return;
  const now = Date.now() / 1000;
  const want = [...new Set(codes)].filter((c) => { const l = wtBusLive.get(c); return l !== 'asking' && (!l || now - l.t > 60); }).slice(0, 4);
  if (!want.length) return;
  for (const c of want) wtBusLive.set(c, 'asking');
  Promise.all(want.map((c) => fetch(`${window.PENN_RELAY}/mta-bus-stop?stop=${encodeURIComponent(c)}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null)
    .then((d) => wtBusLive.set(c, { t: Date.now() / 1000, buses: ((d && d.buses) || []).map((b) => ({ rd: `${String(b.line || '').toUpperCase()}|${b.dir}`, at: Date.parse(b.at) / 1000 })).filter((b) => isFinite(b.at)) }))))
    .then(() => { if (whereShown() && whereKey) renderWhere(); });
}
// A bus from stop a to stop b on route|direction rd, for someone at stop a at
// T (epoch s): { dep, at, ride, every, stops, later, live }, or null (none in
// the next two hours). Its ride: the average of that hour's buses, by how
// long their trips take then.
// (A stop the MTA's notices say is closed or skipped for that route now: none.)
function wtBusLeg(ctx, rd, a, b, T) {
  const ps = wtBus.byRd.get(rd) || [];
  if (ctx.noExp && wtBusExp(rd.split('|')[0])) return null;
  if (ctx.busShut && (wtBusShut(ctx, rd, a) || wtBusShut(ctx, rd, b))) return null;
  const pick = (mm) => {
    let n = 0, sum = 0, most = null;
    for (const q of ps) {
      let ia = q.stops.indexOf(a);
      while (ia >= 0 && !wtBusOn(q, ia)) ia = q.stops.indexOf(a, ia + 1);
      let ib = ia < 0 ? -1 : q.stops.indexOf(b, ia + 1);
      while (ib >= 0 && !wtBusOff(q, ib)) ib = q.stops.indexOf(b, ib + 1);
      if (ib < 0) continue;
      const m = mm - q.cum[ia], k = Math.floor(m / 1440), h = Math.floor((m - k * 1440) / 60);
      const d0 = ctx.day(k), d1 = ctx.day(k - 1);
      const c0 = (q.counts[d0] || [])[h] || 0, c1 = h < 4 ? (q.counts[d1] || [])[h + 24] || 0 : 0;
      if (!c0 && !c1) continue;
      const f = (c0 >= c1 ? (q.fac[d0] || [])[h] : (q.fac[d1] || [])[h + 24]) || 1;
      n += c0 + c1;
      sum += (c0 + c1) * (q.cum[ib] - q.cum[ia]) * f;
      if (!most || c0 + c1 > most.c) most = { c: c0 + c1, stops: ib - ia };
    }
    return n ? { n, ride: sum / n, stops: most.stops } : null;
  };
  const m = ctx.nowM + (T - ctx.nowS) / 60;
  let x = pick(m), lead = 0;
  if (!x) {
    lead = Math.ceil((m + 0.01) / 60) * 60 - m;
    x = pick(m + lead);
    if (!x) return null;
  }
  const ride = Math.max(1, Math.round(x.ride)), live = wtBusLiveNext(a, rd, T);
  const dep = live ? live.at : T + (lead + Math.min(30, 30 / x.n)) * 60;
  return { dep, at: dep + ride * 60, ride, every: 60 / x.n, stops: x.stops, later: !live && lead > 0, live: !!live };
}
// The ride as a step of a way (a label, as the router's).
function wtBusLab(o, leg, prev, walk) {
  return { kind: 'bus', route: o.route, rd: o.rd, head: o.head, s: wtBusId(o.a), t: wtBusId(o.b), a: o.a, b: o.b, dep: leg.dep, at: leg.at,
    stops: leg.stops, every: leg.every, later: leg.later, live: leg.live, walk, prev, n: prev ? prev.n : 0 };
}
// The ways a place can be reached by bus from a subway station (the last part):
// station -> [{ a (where you get on), b (off), rd, route, head, walkIn (min,
// from the platform), walkOut (min, to the place), mid (min, a bus at once) }],
// the quickest of each route there. Not where walking from that station is
// as quick. And from a place by bus to a station (the first part), the same
// way round: station -> [{ a, b, rd, route, head, walkIn (to the stop),
// walkOut (to the platform), mid }].
const wtBusOptsOf = new Map();
function wtBusOpts(p, toPlace) {
  if (!wtBus || !subwayNet || !p || !p.place) return null;
  const k = `${toPlace ? 'to' : 'from'}|${p.key}`;
  if (wtBusOptsOf.has(k)) return wtBusOptsOf.get(k);
  const best = new Map();
  for (const [near, wPlace] of wtBusNear(p.ll, WT_BUS_WALK)) {
    for (const [pi, j] of wtBus.at.get(near) || []) {
      const q = wtBus.pats[pi];
      if (!(toPlace ? wtBusOff(q, j) : wtBusOn(q, j))) continue;
      const from = toPlace ? 0 : j + 1, to = toPlace ? j : q.stops.length;
      for (let i = from; i < to; i++) {
        if (!(toPlace ? wtBusOn(q, i) : wtBusOff(q, i))) continue;
        const other = q.stops[i], ride = toPlace ? q.cum[j] - q.cum[i] : q.cum[i] - q.cum[j];
        for (const [S, wStn] of wtBusStns(other)) {
          const o = { S, a: toPlace ? other : near, b: toPlace ? near : other, rd: q.rd, route: q.route, head: q.head,
            walkIn: toPlace ? wStn : wPlace, walkOut: toPlace ? wPlace : wStn, mid: wStn + ride + wPlace };
          const sl = wtStopLL(S);
          // (Walking between the station and the place is as quick: no bus.)
          if (sl && walkMin(sl, p.ll) + 2 <= o.mid + 3) continue;
          const key = `${S}|${q.rd}`, c = best.get(key);
          if (!c || o.mid < c.mid) best.set(key, o);
        }
      }
    }
  }
  const out = new Map();
  for (const o of best.values()) { if (!out.has(o.S)) out.set(o.S, []); out.get(o.S).push(o); }
  wtBusOptsOf.set(k, out);
  return out;
}
// A bus between two places, from near one to near the other: [{ a, b, rd,
// route, head, walkIn, walkOut, mid }], the quickest of each route.
function wtBusDirect(f, dest) {
  if (!wtBus || !f || !f.place || !dest || !dest.place) return [];
  const ends = new Map(wtBusNear(dest.ll, WT_BUS_WALK)), best = new Map();
  for (const [a, wIn] of wtBusNear(f.ll, WT_BUS_WALK)) {
    for (const [pi, i] of wtBus.at.get(a) || []) {
      const q = wtBus.pats[pi];
      if (!wtBusOn(q, i)) continue;
      for (let j = i + 1; j < q.stops.length; j++) {
        const wOut = ends.get(q.stops[j]);
        if (wOut == null || !wtBusOff(q, j)) continue;
        const o = { a, b: q.stops[j], rd: q.rd, route: q.route, head: q.head, walkIn: wIn, walkOut: wOut, mid: wIn + q.cum[j] - q.cum[i] + wOut };
        const c = best.get(q.rd);
        if (!c || o.mid < c.mid) best.set(q.rd, o);
      }
    }
  }
  return [...best.values()];
}

// A bus between two stations (owner, Dec 16): from a station, a walk to a stop
// near it, a bus, and a walk to another station near where it lets you off,
// subway, railroad or PATH: [{ S (that station), a, b, rd, route, head,
// walkIn, walkOut (each with 2 min to or from the platform), mid (min, a bus
// at once) }], the quickest of each route to each station. Not where walking
// is about as quick, a walkway joins them, or the ride is over an hour.
const WT_BUS_HOP_MAX = 60;  // minutes on the bus
const WT_BUS_EDGE = 180;    // s: a bus in the middle of a way only when it gets there 3 min sooner than the trains
const wtBusHopsOf = new Map();
function wtBusHops(s) {
  if (wtBusHopsOf.has(s)) return wtBusHopsOf.get(s);
  const out = [], sl = wtStopLL(s);
  if (sl) {
    const cx = (id) => (subwayNet.st[id] ? `c${subwayNet.st[id][1]}` : id), here = cx(s), best = new Map();
    for (const [a, w0] of wtBusNear(sl, WT_BUS_STN)) {
      for (const [pi, i] of wtBus.at.get(a) || []) {
        const q = wtBus.pats[pi];
        if (!wtBusOn(q, i)) continue;
        for (let j = i + 1; j < q.stops.length; j++) {
          const ride = q.cum[j] - q.cum[i];
          if (ride > WT_BUS_HOP_MAX) break;
          if (!wtBusOff(q, j)) continue;
          for (const [S, wOut] of wtBusStns(q.stops[j])) {
            if (cx(S) === here) continue;
            const mid = w0 + 2 + ride + wOut, k = `${S}|${q.rd}`, c = best.get(k);
            if (!c || mid < c.mid) best.set(k, { S, a, b: q.stops[j], rd: q.rd, route: q.route, head: q.head, walkIn: w0 + 2, walkOut: wOut, mid });
          }
        }
      }
    }
    const joined = new Set((subwayNet.xfer[s] || []).map(([u]) => u));
    for (const o of best.values()) {
      const tl = wtStopLL(o.S);
      if (joined.has(o.S) || (tl && walkMin(sl, tl) + 2 <= o.mid + 3)) continue;
      out.push(o);
    }
  }
  wtBusHopsOf.set(s, out);
  return out;
}
const wtHasBus = (l) => { for (; l; l = l.prev) if (l.kind === 'bus' || l.bus) return true; return false; };
const wtMidBus = (l) => { for (; l; l = l.prev) if (l.mid) return true; return false; };

// ---------- service notices for the ways (owner, Dec 16) ----------
// The MTA's bus notices (detours, closed and skipped stops), the LIRR's and
// Metro-North's, and PATH's: read when Where to shows the railroads and
// buses, again after 5 minutes. A way that rides a bus, a railroad's line or
// train, or PATH shows the notices in effect now for it; a train its railroad
// says is cancelled isn't offered, and a bus stop a notice for that route says
// is closed, skipped or moved isn't used (the stop's two streets named in it).
const WT_NOTE_FEEDS = {
  bus: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fbus-alerts.json',
  lirr: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Flirr-alerts.json',
  mnr: 'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/camsys%2Fmnr-alerts.json',
};
let wtNotes = null, wtNotesAt = 0, wtNotesLoading = null;
const wtNoteText = (t) => { const tr = (t && t.translation) || []; return String((tr.find((x) => x.language === 'en') || tr.find((x) => !/html/.test(x.language || '')) || {}).text || '').replace(/\s+/g, ' ').trim(); };
// (A notice's own map, the MTA's: notices.js wtNoteMap.)
// (A notice that says the change is over, or only adds trains, isn't one to warn of.)
const WT_NOTE_SKIP = /extra service|no longer|resumed|has resumed|concluded|restored|normal service/i;
// Notices in effect now: [{ id, type, head, desc, map (its map's address, or ''), routes (upper case), stops, trips }].
function wtNoteParse(feed, nowS) {
  const out = [];
  for (const e of (feed && feed.entity) || []) {
    const a = e.alert || {}, meta = a['transit_realtime.mercury_alert'] || {};
    const early = +meta.display_before_active || 0;
    const per = a.active_period || [];
    if (per.length && !per.some((p) => (+p.start || 0) - early <= nowS && (!+p.end || +p.end > nowS))) continue;
    const ie = a.informed_entity || [];
    const head = wtNoteText(a.header_text), type = String(meta.alert_type || '');
    if (!head || WT_NOTE_SKIP.test(`${type} ${head}`)) continue;
    out.push({ id: String(e.id), type, head, desc: wtNoteText(a.description_text), map: wtNoteMap(a),
      routes: [...new Set(ie.map((x) => x.route_id || (x.trip && x.trip.route_id)).filter(Boolean).map((r) => String(r).replace(/\+$/, '-SBS').toUpperCase()))],
      stops: ie.map((x) => x.stop_id).filter(Boolean).map(String),
      trips: ie.map((x) => x.trip && x.trip.trip_id).filter(Boolean).map(String) });
  }
  return out;
}
function wtLoadNotes() {
  const nowMs = Date.now();
  if (wtNotesLoading || (wtNotes && nowMs - wtNotesAt < 5 * 60000)) return;
  const get = (u) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  const relay = window.PENN_RELAY ? String(window.PENN_RELAY).replace(/\/$/, '') : '';
  wtNotesLoading = Promise.all([get(WT_NOTE_FEEDS.bus), get(relay ? `${relay}/alerts/lirr` : WT_NOTE_FEEDS.lirr), get(relay ? `${relay}/alerts/mnr` : WT_NOTE_FEEDS.mnr), relay ? get(`${relay}/path-alerts`) : null])
    .then(([bus, lirr, mnr, path]) => {
      const nowS = Date.now() / 1000;
      const F = typeof PennFeeds !== 'undefined' ? PennFeeds : null;
      wtNotes = { bus: wtNoteParse(bus, nowS), lirr: wtNoteParse(lirr, nowS), mnr: wtNoteParse(mnr, nowS),
        path: path && F && F.parsePathAlerts ? F.parsePathAlerts(path).filter((x) => x.type !== 'Elevator' && x.urgent) : [] };
      wtNotesAt = Date.now();
    }).finally(() => { wtNotesLoading = null; if (whereShown() && whereKey) renderWhere(); });
}
// The streets a stop's name or a notice names, written alike: "E 57 ST/LEXINGTON AV"
// is "57 st" and "lexington av"; "E 57th St at Lexington Ave" names both.
const wtStreetNorm = (x) => ` ${String(x).toLowerCase().replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1').replace(/\bavenue\b|\bave\b/g, 'av').replace(/\bstreet\b/g, 'st')
  .replace(/\b(boulevard)\b/g, 'blvd').replace(/\b(road)\b/g, 'rd').replace(/\b[ewns]\.?\s+(?=\d)/g, '').replace(/[^a-z0-9]+/g, ' ').replace(/\s+/g, ' ').trim()} `;
const WT_SHUT = /clos|skip|bypass|will not (stop|serve)|not (stop|serv)|relocat|moved|detour|no (bus )?service/i;
const wtBusShutOf = new Map();
// A notice in effect now for route|direction rd names stop i's two streets, and says it's closed, skipped or moved.
function wtBusShut(ctx, rd, i) {
  if (wtBusShutOf.src !== ctx.busShut) { wtBusShutOf.clear(); wtBusShutOf.src = ctx.busShut; }
  const k = `${rd}|${i}`;
  if (wtBusShutOf.has(k)) return wtBusShutOf.get(k);
  const route = rd.split('|')[0], parts = String(wtBus.name[i]).split('/').map((x) => wtStreetNorm(x.replace(/\(.*$/, '')).trim()).filter((x) => x.length > 2);
  const shut = parts.length >= 2 && ctx.busShut.some((n) => n.routes.includes(route) && WT_SHUT.test(`${n.type} ${n.head} ${n.desc}`) && parts.every((x) => wtStreetNorm(`${n.head} ${n.desc}`).includes(` ${x} `)));
  wtBusShutOf.set(k, shut);
  return shut;
}
// The railroad trains a notice says are cancelled: `${rr}:${train}`. (The
// LIRR names the trip, its train number last: "GO203_26_600"; Metro-North
// the train in its words: "train #1643".)
function wtNoteTrains(n, rr) {
  const out = new Set(n.trips.map((t) => (/_(\d{1,4})$/.exec(t) || [])[1]).filter(Boolean));
  for (const m of `${n.head} ${n.desc}`.matchAll(/(?:train\s*#?|#)\s*(\d{1,4})\b/gi)) out.add(m[1]);
  return [...out].map((t) => `${rr}:${t}`);
}
function wtNoteCancels() {
  const out = new Set();
  if (!wtNotes) return out;
  for (const rr of ['lirr', 'mnr']) for (const n of wtNotes[rr]) if (/cancel/i.test(`${n.type} ${n.head}`)) for (const t of wtNoteTrains(n, rr)) out.add(t);
  return out;
}
// A bus company's timetable that takes no account of a holiday (owner, Dec 25:
// ShortLine, Rockland Coaches, Suburban Transit and Community Coach list an
// ordinary Friday's buses on Christmas): on a major holiday (subwayHoliday),
// Monday to Saturday, its services are the same as on an ordinary day of that
// weekday, the closest its file covers. date: "2026-12-25".
function wtCoHolidayBlind(tt, co, date) {
  if (!tt || !tt.cos || !tt.dates || !subwayHoliday(date)) return false;
  const noon = Date.parse(`${date}T12:00:00Z`), day = (n) => new Date(noon + n * 86400e3).toISOString().slice(0, 10);
  if (new Date(noon).getUTCDay() === 0) return false; // (a Sunday's buses, on a Sunday)
  const c = tt.cos.indexOf(co), mine = new Set(tt.trips.filter((t) => t[5] === c).map((t) => t[3]));
  const svc = (d) => (tt.dates[d.replace(/-/g, '')] || []).filter((s) => mine.has(s)).sort((a, b) => a - b).join();
  const has = svc(date);
  if (!has) return false;
  const other = [7, -7, 14, -14, 21, -21, 28, -28].map(day).find((d) => tt.dates[d.replace(/-/g, '')] && !subwayHoliday(d));
  return !!other && svc(other) === has;
}
// The notices for a way: [{ who (a badge's html), text }], each once.
function wtTripNotes(trip) {
  const out = [], seen = new Set();
  for (const x of trip.chain) {
    if (x.kind !== 'rail' || x.rr !== 'coach' || !x.co || !x.trip || seen.has(x.co)) continue;
    if (!wtCoHolidayBlind(wtRailTT('coach'), x.co, nyDayAt(x.trip.calls[0][1]).date)) continue;
    seen.add(x.co);
    out.push({ who: wtRailPill('coach', x.co), text: 'Holiday: this company’s timetable file lists its ordinary buses, so this one may not run. Check with the company before you go.', map: '', detour: false });
  }
  if (!wtNotes) return out;
  const add = (n, who) => { if (seen.has(n.id)) return; seen.add(n.id); out.push({ who, text: (n.head || n.text) + (/\breduced\b[^.]*\bschedule/i.test(n.head || '') && wtNotes.bus.includes(n) ? '. Waits not marked live are a normal weekday’s: allow longer.' : ''), map: n.map || '', detour: /detour/i.test(`${n.type} ${n.head} ${n.desc}`) }); };
  for (const x of trip.chain) {
    if (x.kind === 'bus') { for (const n of wtNotes.bus) if (n.routes.includes(String(x.route).toUpperCase())) add(n, busBadgeText(x.route)); continue; }
    if (x.kind !== 'rail') continue;
    if (x.rr === 'path') { for (const n of wtNotes.path) add(n, wtRailPill('path')); continue; }
    if (!wtNotes[x.rr]) continue;
    const ids = [x.s, x.t].map((id) => (wtRailOf(id) || {}).id);
    for (const n of wtNotes[x.rr]) {
      const trains = wtNoteTrains(n, x.rr), mine = trains.includes(`${x.rr}:${x.train}`);
      // (About another train: not this way's. About its line or its stations: yes, unless it's about the timetable on another day.)
      if (trains.length ? !mine : !(n.routes.includes(String(x.route).toUpperCase()) || n.stops.some((s) => ids.includes(s)))) continue;
      if (!mine && /schedule|elevator|escalator/i.test(n.type)) continue;
      add(n, wtRailPill(x.rr));
    }
  }
  return out;
}

// ---------- the router ----------
// starts: [{ stop, at (epoch s, ready to board), walk (min, from where the
// trip starts), lead }]. Rounds of rides: rounds[k] maps a stop to the best way
// there with up to k rides, each way a chain of labels back to its start.
function netRoute(ctx, starts) {
  const r0 = new Map(), best = new Map();
  for (const s of starts) {
    const c = r0.get(s.stop);
    // (bus: a bus first, from an address, then via: the walk from its stop.)
    if (!c || s.at < c.at) r0.set(s.stop, { at: s.at, kind: 'start', stop: s.stop, walk: s.walk || 0, lead: s.lead || null, bus: s.bus || null, via: s.via || null, prev: null, n: 0 });
  }
  for (const [st, l] of r0) best.set(st, l.at);
  const rounds = [r0];
  let changed = r0;
  for (let k = 1; k <= (ctx.maxRides || 3) && changed.size; k++) {
    // Where you can board, and from when: where the last ride left you, after
    // the MTA's time to change there; or a walk to another part of the station.
    const ready = new Map();
    const put = (stop, T, lab, walk) => { const c = ready.get(stop); if (!c || T < c.T) ready.set(stop, { T, lab, walk }); };
    for (const [stop, lab] of changed) {
      // (A walk between a railroad station and the subway's, or another
      // railroad's: from the distance, about.)
      const railWalks = ctx.rail ? wtRailWalks(stop) : [];
      if (lab.kind === 'start') {
        // (After a bus: the walk from its stop, about; on to another part of
        // the station, the two walks as one.)
        const v = lab.via;
        put(stop, lab.at, lab, v);
        // And a walk to a part of the station the board doesn't list (from
        // Port Authority's A, C and E to Times Sq's other lines), or through
        // the walkway to the station next door (Lexington Av/59 St to 63 St).
        for (const [to, min] of subwayNet.xfer[stop] || []) if (!changed.has(to) && netWalkOk(ctx, stop, to)) put(to, lab.at + min * 60, lab, v ? { from: v.from, to, min: v.min + min, about: true } : { from: stop, to, min });
        // (From this board's own railroad station, not to the subway: the
        // board's subway stations are where it starts for that.)
        for (const [to, min] of railWalks) if (!changed.has(to) && !(ctx.railHere.has(stop) && !wtIsRail(to) && (HUB.stations || []).length)) put(to, lab.at + min * 60, lab, v ? { from: v.from, to, min: v.min + min, about: true } : { from: stop, to, min, about: true });
        continue;
      }
      // (Off a bus in the middle of the way: the walk to the station is done.)
      if (lab.kind === 'walk') { put(stop, lab.at, lab, null); continue; }
      const rs = wtRailOf(stop);
      put(stop, lab.at + (rs ? wtRailChange(rs.rr) : netChange(stop) * 60), lab, null);
      for (const [to, min] of subwayNet.xfer[stop] || []) if (netWalkOk(ctx, stop, to)) put(to, lab.at + min * 60, lab, { from: stop, to, min });
      for (const [to, min] of railWalks) put(to, lab.at + min * 60, lab, { from: stop, to, min, about: true });
    }
    const next = new Map(rounds[k - 1]), improved = new Map();
    const offer = (t, lab, edge = 0) => {
      const b = best.get(t);
      if (b != null && lab.at >= b - edge) return;
      best.set(t, lab.at); next.set(t, lab); improved.set(t, lab);
    };
    for (const [s, { T, lab, walk }] of ready) {
      const first = lab.kind === 'start';
      // A bus to another station (at most one bus a way): only when it gets
      // there 3 min sooner than the trains (WT_BUS_EDGE).
      if (ctx.bus && ctx.busMid !== false && !wtHasBus(lab)) {
        for (const o of wtBusHops(s)) {
          const b0 = best.get(o.S);
          if (b0 != null && T + o.mid * 60 >= b0 - WT_BUS_EDGE) continue;
          const leg = wtBusLeg(ctx, o.rd, o.a, o.b, T + o.walkIn * 60);
          if (!leg) continue;
          const bus = wtBusLab(o, leg, lab, walk && walk.to === s ? { from: walk.from, to: wtBusId(o.a), min: walk.min + o.walkIn, about: true } : { from: s, to: wtBusId(o.a), min: o.walkIn, about: true });
          bus.n = k; bus.mid = true;
          offer(o.S, { at: leg.at + o.walkOut * 60, kind: 'walk', s: bus.t, t: o.S, min: o.walkOut, about: true, dep: leg.at, prev: bus, n: k, afterBus: true }, WT_BUS_EDGE);
        }
      }
      // A railroad: its timetable's trains from here in the next two hours;
      // none then (owner, Dec 16, W 4 St to Sloatsburg at 4:34 AM: "There
      // should be a route always even if it is the following day"): the first
      // train from here in the next day, and those in the hour after it. From
      // this board's own station, the board's train, live (a late one: its
      // stops that much later, about).
      if (wtIsRail(s)) {
        if (!ctx.rail || (ctx.stepFree && !wtRailStepFree(s))) continue;
        // (The other kind of way, asked for at the end of wtTrips: no bus
        // company's bus, or no railroad's train.)
        const rr = wtRailOf(s).rr;
        if ((ctx.noCoach && wtByCo(rr)) || (ctx.noRail && !wtByCo(rr) && rr !== 'path') || (ctx.noAmtrak && rr === 'amtrak')) continue;
        // (NJ Transit's buses: boarded at its hubs, Newark Airport's terminals
        // and the light rail's stations, or where the way starts; not at every
        // one of its 5,000 stops on the way, which would make the search slow.)
        if (!first && !wtRailBoardOk(s)) continue;
        for (const e of wtRailDepsFrom(s, T)) {
          if (ctx.railCancel && ctx.railCancel.has(`${e.trip.rr}:${e.trip.train}`)) continue;
          let live = null, shift = 0;
          if (e.trip.rr !== 'path') live = first && ctx.railHere.has(s) ? wtRailLive(e.trip, e.dep) : null;
          else if (ctx.pathLive) {
            // (PATH, at any of its stations PATH's feed lists, after a walk
            // or a change too: live. At one it doesn't: as late as the train
            // was at the last station before that listed it.)
            const here = ctx.pathLive.get(s), t = here && here.used.get(e.trip);
            if (t != null) live = { time: t, track: '', fare: '', gone: false };
            else if (here && e.dep <= (here.last.get(wtPathKey(e.trip)) || 0)) continue;
            else if (!here) {
              for (let b = e.i - 1; b >= 0; b--) {
                const m = ctx.pathLive.get(e.trip.calls[b][0]), u = m && m.used.get(e.trip);
                if (u != null) { shift = Math.max(0, u - e.trip.calls[b][1]); break; }
              }
            }
          }
          if (live && live.gone) continue;
          const dep = live ? live.time : e.dep + shift;
          if (dep < T) continue;
          const late = Math.max(0, dep - e.dep), calls = e.trip.calls;
          for (let j = e.i + 1; j < calls.length; j++) {
            const t = calls[j][0];
            if (ctx.stepFree && !wtRailStepFree(t)) continue;
            if (e.trip.noOff && e.trip.noOff.has(j)) continue;
            offer(t, { at: calls[j][1] + late, kind: 'rail', rr: e.trip.rr, co: e.trip.co, route: e.trip.route, head: e.trip.head, train: e.trip.train, s, t, dep, live: !!live, track: live ? live.track : '', fareFlag: live ? live.fare : '', stops: j - e.i, trip: e.trip, i: e.i, j, walk, prev: lab, n: k });
          }
        }
        continue;
      }
      // The ferry, from a station by its terminal.
      const fFrom = ctx.ferry && wtFerryFrom(s);
      if (fFrom) {
        const fx = WT_FERRY[fFrom], other = fFrom === 'stgeorge' ? 'whitehall' : 'stgeorge', ll = wtStopLL(s);
        const toBoat = ll ? walkMin(ll, fx.ll) : 3;
        const boat = siFerryNext(fFrom, 1, T + toBoat * 60)[0];
        if (boat && boat.at - T < 3 * 3600) {
          for (const t of WT_FERRY[other].stops) {
            const tl = wtStopLL(t), off = tl ? walkMin(WT_FERRY[other].ll, tl) : 3;
            if (ctx.stepFree && adaOf(t) && adaOf(t).none) continue;
            offer(t, { at: boat.arr + off * 60, kind: 'ferry', from: fFrom, to: other, s, t, dep: boat.at, toBoat, off, walk, prev: lab, n: k });
          }
        }
      }
      for (const g of netDown(s)) {
        if (ctx.ban && ctx.ban.has(g.route)) continue;
        const closed = ctx.closed.get(g.route), closedWay = ctx.closed.get(`${g.route}|${g.dir}`);
        const shut = (id) => !!((closed && closed.has(id)) || (closedWay && closedWay.has(id)));
        if (shut(s) || !netStepOk(ctx, s, g.dir)) continue;
        const live = first && ctx.live.ok && (ctx.liveIds || HUB_STATION_IDS).has(s) ? (ctx.live.by.get(`${g.route}|${g.dir}|${s}`) || []) : null;
        // (A line the board, or the live feed read for a station picked under
        // From, reads here with no train in the next hour isn't running from here now.)
        if (live && !live.length && ctx.liveLines.has(`${g.route}|${s}`)) continue;
        const m = ctx.nowM + (T - ctx.nowS) / 60;
        for (const t of g.tos) {
          if (shut(t) || !netStepOk(ctx, t, g.dir)) continue;
          const leg = netLeg(ctx, g.rd, s, t, m);
          const tr = live && live.find((x) => x.time >= T && x.stops.includes(t));
          let lab2;
          if (tr) {
            // (The ride: the timetable's, by the pattern this train runs where
            // there's one; else by the usual pattern, else about 1.75 min a stop.)
            const i = tr.stops.indexOf(t);
            const ride = wtLiveRide(g.rd, s, t, tr.stops) ?? (leg ? leg.ride : i * 1.75);
            lab2 = { at: tr.time + ride * 60, kind: 'ride', route: g.route, dir: g.dir, s, t, dep: tr.time, live: true, train: tr, stops: i, term: tr.stops[tr.stops.length - 1], every: leg && leg.every, walk, prev: lab, n: k };
          } else {
            if (!leg) continue;
            // (The board lists trains, none to there: the next that goes is after them.)
            let dep = T + leg.wait * 60;
            if (live && live.length) dep = Math.max(dep, live[live.length - 1].time + 60);
            lab2 = { at: dep + leg.ride * 60, kind: 'ride', route: g.route, dir: g.dir, s, t, dep, live: false, stops: leg.b - leg.a, stopsOr: leg.or, term: leg.q.ids[leg.q.ids.length - 1], every: leg.every, later: leg.later, walk, prev: lab, n: k };
          }
          offer(t, lab2);
        }
      }
    }
    rounds.push(next);
    changed = improved;
  }
  return rounds;
}
// The timetable's ride for a live train: the pattern that makes the same stops.
function wtLiveRide(rd, s, t, stops) {
  const i = stops.indexOf(s), j = stops.indexOf(t);
  if (i < 0 || j <= i) return null;
  const want = stops.slice(i, j + 1).join(' ');
  for (const q of subwayNet.byRd.get(rd) || []) {
    const a = q.at.get(s), b = q.at.get(t);
    if (a != null && b != null && b > a && q.ids.slice(a, b + 1).join(' ') === want) return q.cum[b] - q.cum[a];
  }
  return null;
}

// ---------- stations to search ----------
const WT_BORO = { M: 'Manhattan', Bx: 'Bronx', Bk: 'Brooklyn', Q: 'Queens', SI: 'Staten Island' };
const WT_ORDER = ['1', '2', '3', '4', '5', '6', '7', 'A', 'C', 'E', 'B', 'D', 'F', 'M', 'G', 'J', 'Z', 'L', 'N', 'Q', 'R', 'W', 'GS', 'FS', 'H', 'SI'];
const WT_WORDS = { street: 'st', streets: 'sts', avenue: 'av', ave: 'av', avenues: 'avs', square: 'sq', boulevard: 'blvd', parkway: 'pkwy', road: 'rd', place: 'pl', heights: 'hts', junction: 'jct', center: 'ctr', centre: 'ctr', saint: 'st', fort: 'ft', mount: 'mt', highway: 'hwy', and: '' };
const wtNorm = (s) => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[‐-―/&-]/g, ' ').replace(/['’.,()]/g, '')
  .replace(/\b(\d+)(st|nd|rd|th)\b/g, '$1').split(/\s+/).map((w) => (w in WT_WORDS ? WT_WORDS[w] : w)).filter(Boolean).join(' ');
let wtStations = null; // [{ key, ids, name, names, lines, boro, trains, norm }], one per station complex
function wtStationList() {
  if (wtStations || !subwayData || !subwayNet) return wtStations;
  const by = new Map();
  // Trains a weekday at each stop, both ways (the timetable's): how busy it is.
  const trainsAt = new Map();
  for (const q of subwayNet.pats) {
    const day = (q.counts.weekday || []).reduce((a, b) => a + b, 0);
    for (const s of q.ids) trainsAt.set(s, (trainsAt.get(s) || 0) + day);
  }
  for (const [id, s] of Object.entries(subwayData.stops)) {
    const st = subwayNet.st[id];
    const key = st ? `c${st[1]}` : `s${id}`;
    if (!by.has(key)) by.set(key, { key, ids: [], weight: new Map(), lines: new Set(), boro: st ? st[0] : '', trains: 0 });
    const e = by.get(key);
    e.ids.push(id);
    e.trains += trainsAt.get(id) || 0;
    const here = new Set([...stationLines(id), ...(subwayNet.lines.get(id) || [])]);
    for (const l of here) e.lines.add(l);
    // (The station's name: the one of its parts with the most lines, "42 St-Bryant Pk" over "5 Av".)
    e.weight.set(s[0], (e.weight.get(s[0]) || 0) + here.size);
  }
  wtStations = [...by.values()].filter((e) => e.lines.size).map((e) => {
    const names = [...e.weight.entries()].sort((a, b) => b[1] - a[1] || a[0].length - b[0].length).map(([n]) => n);
    return { key: e.key, ids: e.ids, name: names[0], names, lines: WT_ORDER.filter((l) => e.lines.has(l)), boro: e.boro, trains: e.trains, norm: names.map(wtNorm) };
  });
  return wtStations;
}
// The railroads' stations, to search once their timetables are in: one each
// (Penn Station's LIRR and NJ Transit are two), busier first as the subway's
// (trains a day there in today's timetable). Not a yard.
let wtRailSt = null; // { key (the railroads in), list }
function wtRailList() {
  const have = Object.keys(WT_RR).filter((rr) => wtRailTT(rr)), key = have.join(',');
  if (wtRailSt && wtRailSt.key === key) return wtRailSt.list;
  const list = [];
  for (const rr of have) {
    const tt = wtRailTT(rr), svc = wtRailSvc(rr, tt, 0), n = new Map(), cos = new Map();
    for (const [, , , sv, flat, co] of tt.trips) {
      // (A company's stop: the companies whose buses stop there, any day.)
      if (tt.cos) for (let i = 0; i < flat.length; i += 2) { if (!cos.has(flat[i])) cos.set(flat[i], new Set()); cos.get(flat[i]).add(tt.cos[co]); }
      if (svc.has(sv)) for (let i = 0; i < flat.length; i += 2) n.set(flat[i], (n.get(flat[i]) || 0) + 1);
    }
    tt.stops.forEach((id, ix) => {
      const name = tt.names[id] && wtRailNm(rr, id, tt);
      if (!name || !tt.ll[id] || /\byard\b/i.test(name)) return;
      list.push({ key: `r:${rr}:${id}`, rail: rr, ids: [`${rr}:${id}`], name, names: [name], lines: [], boro: '', trains: n.get(ix) || 0, norm: [wtNorm(name)], ll: tt.ll[id], ...(cos.has(ix) ? { co: [...cos.get(ix)].join(', ') } : {}) });
    });
  }
  wtRailSt = { key, list };
  return list;
}
const wtStation = (key) => (/^a:/.test(key || '') ? wtPlace(key) : /^r:/.test(key || '') ? wtRailList().find((e) => e.key === key) || null
  : (wtStationList() || []).find((e) => e.key === key) || null);
const wtBoroName = (e) => (e ? WT_BORO[e.boro] || e.boro || '' : '');
// Best first: the name itself, then names that start with what's typed, then
// every word typed starting a word of the name; busier stations first (trains
// a weekday: "bedford" lists Bedford Av on the L before Bedford Park Blvd, and
// "flushing" Flushing-Main St before the Flushing Avs; at first, by the
// number of lines, it was the other way round).
function wtSearch(q) {
  const sub = wtStationList();
  const n = wtNorm(q);
  if (!sub || !n) return [];
  const list = [...sub, ...wtRailList()];
  const qt = n.split(' ');
  const score = (nm) => {
    if (nm === n) return 0;
    if (nm.startsWith(n)) return 1;
    const nt = nm.split(' ');
    if (!qt.every((w) => nt.some((x) => x.startsWith(w)))) return 9;
    return nt[0].startsWith(qt[0]) ? 2 : 3;
  };
  return list.map((e) => ({ e, sc: Math.min(...e.norm.map(score)) })).filter((x) => x.sc < 9)
    .sort((a, b) => a.sc - b.sc || b.e.trains - a.e.trains || b.e.lines.length - a.e.lines.length || a.e.name.localeCompare(b.e.name)).slice(0, 8).map((x) => x.e);
}
const wtBullets = (lines) => lines.map((l) => bulletHtml(l, 'tiny')).join('');
const WT_RECENT = 'whereRecent';
const wtRecent = () => { try { const x = JSON.parse(localStorage.getItem(WT_RECENT) || '[]'); return Array.isArray(x) ? x.filter((k) => typeof k === 'string') : []; } catch { return []; } };
function wtRemember(key) {
  try { localStorage.setItem(WT_RECENT, JSON.stringify([key, ...wtRecent().filter((k) => k !== key)].slice(0, 5))); } catch {}
}

// ---------- addresses (route me, step 2) ----------
// Owner, Dec 15: "Could we have a way to enter an address or station name for
// the route me feature? I think having an address would be the best way to
// incorporate all train subway and bus options across the networks in one
// place." From and To also take a New York City address: NYC GeoSearch (the
// Department of City Planning's, from NYC's Property Address Directory; free,
// no key), asked from the rider's phone, finds it. A way from or to one
// starts or ends with a walk to or from the nearest stations, worked out
// from the distance (walkMin: city blocks) and marked "about"; the fastest
// way wins among the closest few stations. A place is kept as its key,
// "a:<lat>,<lng>:<borough>:<name>", so the recent places need nothing else.
const WT_GEO = 'https://geosearch.planninglabs.nyc/v2/autocomplete';
const WT_PLACE_WALK = 20; // minutes: the stations a way may start or end at
const WT_PIN = '<svg class="wt-pin" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" fill="currentColor"/></svg>';
const wtGeoAsked = new Map(); // what was typed (wtNorm) -> { at, places } or { at, failed }
let wtGeoTimer = 0;
const wtPlaces = new Map();   // key -> the place, its stations worked out once
// GeoSearch writes addresses in capitals: "350 5 AVENUE" -> "350 5 Avenue".
const wtTitle = (x) => (/[a-z]/.test(x) ? x : x.toLowerCase().replace(/(^|[\s\-/(])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(\d+)(St|Nd|Rd|Th)\b/g, (m, n, x2) => n + x2.toLowerCase()));
// (The five boroughs, roughly: GeoSearch covers New York City only.)
const wtInCity = (ll) => ll[0] > 40.47 && ll[0] < 40.93 && ll[1] > -74.27 && ll[1] < -73.68;
const wtPlaceKey = (ll, boro, name) => `a:${ll[0].toFixed(5)},${ll[1].toFixed(5)}:${boro}:${name}`;
// A place from its key: where it is, and the closest stations within a
// 20-minute walk (at most four), each platform with its own walk.
function wtPlace(key) {
  // (Worked out again once a railroad's timetable is in: its stations too.)
  const rk = wtRailList().length;
  if (wtPlaces.has(key) && wtPlaces.get(key).rk === rk) return wtPlaces.get(key);
  const m = /^a:(\d{2}\.\d{1,7}),(-\d{2}\.\d{1,7}):([A-Za-z ]{0,20}):([^:]{1,80})$/.exec(key || '');
  const list = wtStationList();
  if (!m || !list) return null;
  const ll = [+m[1], +m[2]];
  if (!wtInCity(ll)) return null;
  const nearOf = (l) => {
    const near = [];
    for (const e of l) {
      const w = new Map();
      for (const id of e.ids) { const sl = wtStopLL(id); if (sl) w.set(id, walkMin(ll, sl)); }
      const best = Math.min(...w.values());
      if (best <= WT_PLACE_WALK) near.push({ e, best, w });
    }
    return near.sort((a, b) => a.best - b.best || b.e.trains - a.e.trains);
  };
  // (The four closest subway stations, and the three closest railroad or PATH stations.)
  const near = [...nearOf(list).slice(0, 4), ...nearOf(wtRailList()).slice(0, 3)];
  const walks = new Map();
  for (const n of near) for (const [id, min] of n.w) if (min <= WT_PLACE_WALK) walks.set(id, min);
  const p = { key, place: true, name: m[4], names: [m[4]], ll, boro: m[3], lines: [], trains: 0, ids: [...walks.keys()], walks, rk,
    near: near.map((n) => ({ key: n.e.key, name: n.e.name, min: n.best })) };
  wtPlaces.set(key, p);
  return p;
}
// The walk between where a trip starts and where it goes, when one end is a
// place (minutes, about), or null: from a place to a place, a place to the
// station picked, or this board's (or the station picked's) platforms to a place.
function wtPlaceWalk(f, dest) {
  if (!dest) return null;
  const at = (ids, ll) => Math.min(...ids.map((id) => { const sl = wtStopLL(id); return sl ? walkMin(sl, ll) : Infinity; }));
  let w = null;
  if (f && f.place && dest.place) w = walkMin(f.ll, dest.ll);
  else if (f && f.place) w = at(dest.ids, f.ll);
  else if (dest.place) w = at(wtStartIds(), dest.ll);
  return w == null || !isFinite(w) ? null : w;
}
// What GeoSearch found for what's typed (at most five places), [] for
// nothing, or null while it's asked (once the typing stops).
function wtGeo(q) {
  const k = wtNorm(q);
  if (k.length < 3) return [];
  const got = wtGeoAsked.get(k);
  if (got && !(got.failed && Date.now() - got.at > 60000)) return got.places || [];
  clearTimeout(wtGeoTimer);
  wtGeoTimer = setTimeout(() => wtGeoAsk(q, k), 350);
  return null;
}
const wtGeoFailed = (q) => { const g = wtGeoAsked.get(wtNorm(q)); return !!(g && g.failed); };
async function wtGeoAsk(q, k) {
  let entry;
  try {
    const r = await fetch(`${WT_GEO}?text=${encodeURIComponent(q.trim().slice(0, 100))}`, { signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`${r.status}`);
    const j = await r.json();
    const places = [];
    for (const ft of (j && Array.isArray(j.features) ? j.features : [])) {
      const c = ft && ft.geometry && ft.geometry.coordinates, pr = (ft && ft.properties) || {};
      if (!Array.isArray(c) || !Number.isFinite(+c[0]) || !Number.isFinite(+c[1])) continue;
      const ll = [+c[1], +c[0]];
      const name = wtTitle(String(pr.name || String(pr.label || '').split(',')[0]).replace(/[:\s]+/g, ' ').trim()).slice(0, 80);
      const boro = String(pr.borough || '').replace(/[^A-Za-z ]/g, '').trim().slice(0, 20);
      if (!name || !wtInCity(ll)) continue;
      // (One place per spot: GeoSearch can give a place under several names
      // where it stands, as "Barclay's Center", "Barclays Center" and
      // "Barclays Center Nets Arena" (Dec 16). Its first, the best match, is kept.)
      const key = wtPlaceKey(ll, boro, name), spot = `a:${ll[0].toFixed(5)},${ll[1].toFixed(5)}:`;
      if (!places.some((x) => x.key.startsWith(spot))) places.push({ key, name, boro });
      if (places.length >= 5) break;
    }
    entry = { at: Date.now(), places };
  } catch (e) {
    console.warn('Where to, GeoSearch:', e);
    entry = { at: Date.now(), failed: true };
  }
  wtGeoAsked.set(k, entry);
  if (wtGeoAsked.size > 40) wtGeoAsked.delete(wtGeoAsked.keys().next().value);
  if (typeof lvResults === 'function') lvResults(); // (leave-by's address box: leave.js)
  // (Still what's typed: the list again.)
  const box = $(whereFromEdit ? 'wt-fq' : 'wt-q');
  if (whereShown() && box && wtNorm(box.value) === k && (!whereKey || whereFromEdit)) wtResults();
}

// ---------- trips to a station ----------
// The timetable's day k days from today (holidays run Sunday's: subway.js subSched).
// The first train's live times: the board's own, or, from a station picked
// under From, the MTA's feed for that station's lines (wtFromLive).
function wtCtx(nowS, rail = false) {
  // (PATH's live times at all its stations: asked for again every 20 s at most.)
  if (rail && typeof loadPathFeed === 'function') loadPathFeed();
  const days = new Map();
  const day = (k) => { if (!days.has(k)) { const x = nyNow(k); days.set(k, typeof subSched === 'function' ? subSched(x) : x.day); } return days.get(k); };
  const f = wtFromSt(), fl = f && !f.rail && wtFromLive(f);
  const liveLines = new Set(f ? (fl && fl.ok ? fl.lines : []) : []);
  if (!f) for (const s of HUB.stations || []) for (const l of s.lines || []) liveLines.add(`${l}|${s.id}`);
  return { nowS, nowM: nyNow().mins + (nowS % 60) / 60, day, live: f ? (fl && fl.ok ? fl : { ok: false, by: new Map() }) : netLive(),
    liveIds: f ? new Set(f.ids) : HUB_STATION_IDS, liveLines, closed: netClosed(), stepFree: !!(stepFree && subwayAda),
    ferry: typeof siFerryNext === 'function' && typeof sifData !== 'undefined' && !!sifData,
    // (The railroads: in Where to, once a timetable is in; the board's own
    // railroad stations, where its trains are live, and PATH's live times at
    // every PATH station (Dec 22). From a station picked under From: the
    // railroads' timetables, PATH's live times.)
    rail: rail && wtRailList().length > 0, railHere: new Set(rail && !f ? wtRailHere() : []), pathLive: rail ? wtPathLiveMap(nowS) : null,
    // (Buses, once their routes are in: to and from an address, and between
    // two stations. The notices: bus stops closed now, railroad trains cancelled.)
    bus: rail && !!wtBus, busShut: rail && wtNotes ? wtNotes.bus : null, railCancel: rail ? wtNoteCancels() : null };
}
const wtOnSI = () => wtStartIds().some((id) => subwayNet && subwayNet.st[id] && subwayNet.st[id][0] === 'SI');
// Where trips start: the station picked under From, or this board's stations,
// now; from the New Jersey boards, each quickest way into New York (with its
// own fare). [{ lead, starts }]
function wtStarts(nowS, ctx = {}, dest = null) {
  // From an address: first a walk to each of the closest stations (about).
  const f = wtFromSt();
  if (f && f.place) {
    const starts = f.ids.map((stop) => ({ stop, at: nowS + 60 + f.walks.get(stop) * 60, walk: f.walks.get(stop) }));
    // (And a bus to a station further off: the first part of the way.)
    starts.push(...wtBusStarts(f, nowS, ctx));
    return starts.length ? [{ lead: null, starts }] : [];
  }
  // This board's railroad stations too (a New Jersey board's only to a
  // railroad station, beside its ways into New York below, live).
  const nj = typeof NJ_HUB !== 'undefined' && NJ_HUB && typeof njIntoCity === 'function';
  const rails = ctx.railHere ? [...ctx.railHere] : [];
  if (whereFrom || (HUB.stations || []).length || (rails.length && !nj)) {
    const ids = [...wtStartIds(), ...rails];
    return ids.length ? [{ lead: null, starts: ids.map((stop) => ({ stop, at: nowS + 60 })) }] : [];
  }
  if (nj) {
    // (To a railroad station: this board's own trains, by NJ Transit's
    // timetable with its changes, instead of its ways in by NJ Transit. PATH
    // from its station here, once its timetable is in, to anywhere, instead
    // of the ways in by PATH: on to the subway from any of its stations.)
    const path = rails.filter((id) => wtRailOf(id).rr === 'path');
    const ids = dest && dest.rail ? rails : path;
    const own = ids.length ? [{ lead: null, starts: ids.map((stop) => ({ stop, at: nowS + 60 })) }] : [];
    const drop = (lead) => (lead.paid === 'NJ Transit' && dest && dest.rail && rails.some((id) => wtRailOf(id).rr === 'njt')) || (lead.paid === 'PATH' && path.length);
    return [...own, ...njIntoCity(nowS).filter((lead) => !drop(lead)).map((lead) => {
      if (lead.to === 'penn') return { lead, starts: ['128', 'A28'].map((stop) => ({ stop, at: lead.at, lead })) };
      // World Trade Center: the E there; the rest of the complex a walk away (from the distance).
      const ll = PATH_STATIONS.WTC ? [PATH_STATIONS.WTC[1], PATH_STATIONS.WTC[2]] : null;
      return { lead, starts: ((HUBS.wtc && HUBS.wtc.stations) || []).map((x) => {
        const sl = wtStopLL(x.id), w = x.id === 'E01' || !ll || !sl ? 0 : walkMin(ll, sl);
        return { stop: x.id, at: lead.at + w * 60, walk: w, lead };
      }) };
    }).filter((x) => x.starts.length)];
  }
  return [];
}
// From an address by bus to a subway station: a start there for each station
// its buses reach, the quickest of them, with the bus (and the walk to its stop) before it.
function wtBusStarts(f, nowS, ctx) {
  const opts = ctx.bus ? wtBusOpts(f, false) : null, out = [];
  if (!opts) return out;
  for (const [S, os] of opts) {
    let best = null;
    for (const o of os) {
      const leg = wtBusLeg(ctx, o.rd, o.a, o.b, nowS + 60 + o.walkIn * 60);
      if (leg && (!best || leg.at + o.walkOut * 60 < best.at)) best = { at: leg.at + o.walkOut * 60, o, leg };
    }
    if (!best) continue;
    const bus = wtBusLab(best.o, best.leg, { kind: 'start', stop: null, at: nowS + 60, walk: best.o.walkIn, prev: null, n: 0 }, null);
    out.push({ stop: S, at: best.at, walk: 0, bus, via: { from: bus.t, to: S, min: best.o.walkOut, about: true } });
  }
  return out;
}
// The legs of a way there, first to last (the start not included).
function wtChain(lab) {
  const out = [];
  let x = lab;
  for (; x && x.kind !== 'start'; x = x.prev) out.unshift(x);
  // (A bus first, from an address to the station the trains start from.)
  for (let y = x && x.bus; y && y.kind !== 'start'; y = y.prev) out.unshift(y);
  return out;
}
const wtSig = (lab) => wtChain(lab).map((x) => `${x.route || x.kind}:${x.s}>${x.t}`).join(',');
// Stations a walkway joins to this one, in another complex (Junius St and
// Livonia Av; Lexington Av/63 St and 59 St): getting off there, then the walk
// (the MTA's time to change between them). Not in step-free mode (netWalkOk).
function wtNear(D, ctx) {
  const near = new Map();
  for (const [u, l] of Object.entries(subwayNet.xfer)) {
    if (D.has(u)) continue;
    for (const [d, min] of l) if (D.has(d) && netWalkOk(ctx, u, d) && (!near.has(u) || min < near.get(u).min)) near.set(u, { d, min });
  }
  // (And a railroad station a walk from it, or the subway's from a railroad
  // station: off there, then the walk, about.)
  if (ctx.rail) for (const d of D) for (const [u, min] of wtRailWalks(d, true)) if (!D.has(u) && (!near.has(u) || min < near.get(u).min)) near.set(u, { d, min, about: true });
  return near;
}
// Where the trip starts (wtStartIds) that a walkway joins to this one: [stop, min], or null.
// (To or from a railroad station: a walk worked out from the distance, about,
// [stop, min, true]; the shortest, within `max` minutes.)
const WT_RAIL_NO_TRAIN = 8; // minutes: a railroad station this close is a walk, no train
function wtWalkFrom(dest, rail, max = WT_RAIL_WALK) {
  for (const id of wtStartIds()) for (const [u, min] of subwayNet.xfer[id] || []) if (dest.ids.includes(u)) return [id, min];
  if (!rail) return null;
  let best = null;
  for (const id of [...wtStartIds(), ...(whereFrom ? [] : wtRailHere())]) for (const [u, min] of wtRailWalks(id, true)) if (dest.ids.includes(u) && min <= max && (!best || min < best[1])) best = [id, min, true];
  return best;
}
// The ways worth showing to a station: the fastest with each number of rides
// (one with a change only when it gets there sooner), then, when there are
// fewer than three, the fastest that starts on another line.
const wtBack = (lab) => { const r = wtChain(lab).filter((x) => x.kind === 'ride'); return r.some((x, i) => i && x.route === r[i - 1].route && x.dir !== r[i - 1].dir); };
function wtTrips(dest, nowS, ctx = wtCtx(nowS)) {
  // To an address: its closest stations, then the walk from each (not where
  // the trip starts: that's a walk, renderWhere says so). From one: the
  // stations it walks to, not those by where it goes.
  const f = wtFromSt(), fromPlace = !!(f && f.place);
  const dw = dest.place ? dest.walks : null;
  const startIds = new Set(wtStartIds());
  const D = new Set(dw ? dest.ids.filter((id) => !startIds.has(id)) : dest.ids);
  const out = [];
  const isSI = dest.place ? dest.boro === 'Staten Island' : dest.boro === 'SI';
  const maxRides = isSI !== wtOnSI() ? 5 : 4; // (the ferry is a ride of its own)
  const near = dw ? new Map() : wtNear(D, ctx);
  // (To an address: a bus for the last part, from a station: wtBusOpts.)
  const busEnds = ctx.bus && dw ? wtBusOpts(dest, true) : null;
  const railTo = ctx.rail && (dest.rail || [...startIds].some(wtIsRail));
  // (A start a walkway joins to where it goes, or a railroad station that
  // close to it: a walk, no train; renderWhere says so.)
  const touches = (s) => D.has(s.stop) || (subwayNet.xfer[s.stop] || []).some(([u]) => D.has(u)) || (railTo && wtRailWalks(s.stop, true).some(([u, min]) => D.has(u) && min <= WT_RAIL_NO_TRAIN));
  for (const { lead, starts: all } of wtStarts(nowS, ctx, dest)) {
    // (A walk from where the trip starts: no train; renderWhere says so. A
    // bus to the station itself is a way there.)
    const starts = fromPlace ? all.filter((s) => s.bus || !touches(s)) : all;
    if (!starts.length || (!D.size && !(busEnds && busEnds.size)) || (!fromPlace && starts.some(touches))) continue;
    // `any`: a way that rides a line and then the same line back (the J past
    // 121 St at rush hour, when only the Z stops there, then a J back) only
    // when there's no other.
    const run = (ban, any) => {
      const rounds = netRoute({ ...ctx, ban, maxRides }, starts);
      const pick = (back) => {
        const found = [];
        let prevAt = Infinity;
        for (let k = 0; k < rounds.length; k++) {
          let b = null;
          const afterBus = (l) => l && l.kind === 'walk' && l.afterBus;
          for (const id of k ? D : []) {
            const l = rounds[k].get(id);
            if (!l || l.kind === 'start' || (dw && afterBus(l))) continue;
            // (To an address: off here, then the walk, about.)
            const at = dw ? l.at + dw.get(id) * 60 : l.at;
            if (!b || at < b.at) b = dw ? { at, kind: 'out', s: id, min: dw.get(id), dep: l.at, prev: l, n: l.n } : l;
          }
          for (const [id, w] of k ? near : []) {
            const l = rounds[k].get(id);
            if (l && l.kind !== 'start' && !afterBus(l) && (!b || l.at + w.min * 60 < b.at)) b = { at: l.at + w.min * 60, kind: 'walk', s: id, t: w.d, min: w.min, about: !!w.about, dep: l.at, prev: l, n: l.n };
          }
          // To an address: a bus from the station the trains leave you at, or
          // from this board's (or the station picked's): a bus all the way.
          // (From an address, its buses straight there: wtBusDirect, below.)
          if (busEnds) for (const [S, os] of busEnds) {
            const l = rounds[k].get(S);
            if (!l || (l.kind === 'start' && (fromPlace || l.bus)) || afterBus(l) || wtMidBus(l)) continue;
            for (const o of os) {
              const leg = wtBusLeg(ctx, o.rd, o.a, o.b, l.at + o.walkIn * 60);
              if (!leg || (b && leg.at + o.walkOut * 60 >= b.at)) continue;
              const bus = wtBusLab(o, leg, l, { from: S, to: wtBusId(o.a), min: o.walkIn, about: true });
              b = { at: leg.at + o.walkOut * 60, kind: 'out', s: bus.t, min: o.walkOut, dep: leg.at, prev: bus, n: l.n };
            }
          }
          // From an address by bus to the station itself: no train.
          if (!k && fromPlace && !dw) {
            for (const id of D) {
              const l = rounds[0].get(id);
              if (l && l.bus && l.via && (!b || l.at < b.at)) b = { at: l.at, kind: 'walk', s: l.via.from, t: id, min: l.via.min, about: true, dep: l.bus.at, prev: l.bus, n: 0 };
            }
          }
          // A third change only when it saves 5 min or more (Parkchester to
          // 190 St: the 6, the 4, the D and the A, 61 min, not 75 by the 6,
          // the 7 and the A; not the 6 to the 4 at 125 St for a minute).
          const gain = b && wtChain(b).filter((x) => x.kind !== 'walk' && x.kind !== 'out').length > 3 ? 300 : 30;
          if (b && b.n === k && b.at < prevAt - gain && (back || !wtBack(b))) { found.push(b); prevAt = b.at; }
        }
        return found;
      };
      const found = pick(false);
      return found.length || !any ? found : pick(true);
    };
    const found = run(null, true);
    // Another way: the fastest without the fastest's main line (its longest
    // ride), if not much slower: 20 min with no more changes, 10 with one
    // more, 5 with two (Jamaica to Marcy Av at noon: not the E, the F and the
    // M, 19 min after the J).
    const best = found[found.length - 1];
    // A way with fewer changes only when it's at most 15 min slower (Parkchester
    // to 125 St on the 8 Av line at 8 AM: not the 6 down to Bleecker St and
    // the D back up, 25 min after the way with two changes).
    for (let i = found.length - 2; i >= 0; i--) if (found[i].at - best.at > 15 * 60) found.splice(i, 1);
    const main = best && wtChain(best).filter((x) => x.kind === 'ride').sort((a, b) => b.stops - a.stops)[0];
    if (found.length < 3 && main) {
      const alt = run(new Set([main.route]), false).sort((a, b) => a.at - b.at)[0];
      const more = alt ? alt.n - best.n : 0;
      if (alt && alt.at - best.at < (more <= 0 ? 20 : more === 1 ? 10 : 5) * 60 && !found.some((f) => wtSig(f) === wtSig(alt))) found.push(alt);
    }
    out.push(...wtMerge(found.map((lab) => wtTrip(lab, lead, fromPlace ? f : null, dw ? dest : null))));
  }
  // Between two addresses: a bus from near one to near the other, the
  // quickest (and the next quickest when it's another route, at most 10 min later).
  if (ctx.bus && fromPlace && dw) {
    const direct = [];
    for (const o of wtBusDirect(f, dest)) {
      const leg = wtBusLeg(ctx, o.rd, o.a, o.b, nowS + 60 + o.walkIn * 60);
      if (!leg) continue;
      const bus = wtBusLab(o, leg, { kind: 'start', stop: null, at: nowS + 60, walk: o.walkIn, prev: null, n: 0 }, null);
      direct.push(wtTrip({ at: leg.at + o.walkOut * 60, kind: 'out', s: bus.t, min: o.walkOut, dep: leg.at, prev: bus, n: 0 }, null, f, dest));
    }
    direct.sort((a, b) => a.at - b.at);
    out.push(...direct.filter((x, i) => i === 0 || (i === 1 && x.at - direct[0].at <= 600)));
  }
  // (With a bus in it, or beside one: not a way another beats with fewer
  // changes, as quick and no dearer (a fare not known, a railroad's or NJ
  // Transit's on top of the MTA's: dearer); and a bus not more than 15 min
  // after the fastest.)
  const hasBus = (x) => x.chain.some((c) => c.kind === 'bus');
  const first = Math.min(...out.map((x) => x.at));
  const res = out.filter((x) => !(hasBus(x) && x.at - first > 900)
    && !out.some((y) => y !== x && (hasBus(x) || hasBus(y)) && y.changes < x.changes && y.at <= x.at && y.fare != null && (x.fare == null || y.fare <= x.fare)));
  // (Leave-by, leave.js: only the fastest is wanted.)
  if (ctx.quick) return res.sort((a, b) => a.at - b.at);
  // The cheapest (owner, Dec 16): where the ways take an express bus ($7.25),
  // the cheapest way without one too, when it costs less and is at most an
  // hour slower (Hylan Blvd to Times Sq: the Staten Island Railway, the ferry
  // and the subway, $3.00, beside the SIM1C), so Sort by Cheapest has it.
  const isExp = (x) => x.chain.some((c) => c.kind === 'bus' && wtBusExp(c.route));
  if (!ctx.noExp && ctx.bus && res.some(isExp)) {
    const low = Math.min(...res.map((x) => (x.fare == null ? Infinity : x.fare)));
    const alt = wtTrips(dest, nowS, { ...ctx, noExp: true }).filter((x) => x.fare != null && x.fare < low && x.at - first <= 3600)
      .sort((a, b) => a.fare - b.fare || a.at - b.at)[0];
    if (alt) res.push(alt);
  }
  // Where every way takes Amtrak (reserved, its fares much higher), the best
  // way without it too, at most an hour after the first (Times Sq to Trenton:
  // NJ Transit's train beside Amtrak's), Dec 25.
  const isAm = (x) => x.chain.some((c) => c.kind === 'rail' && c.rr === 'amtrak');
  if (!ctx.noAmtrak && ctx.rail && res.length && res.every(isAm)) {
    const alt = wtTrips(dest, nowS, { ...ctx, noAmtrak: true }).filter((x) => !isAm(x) && x.at - first <= 3600).sort((a, b) => a.at - b.at)[0];
    if (alt) res.push(alt);
  }
  // As many kinds of way as there are (owner, Dec 16: "We want this tool to
  // be as diverse as possible"): where the ways take a bus company's bus, the
  // best way without one too (W 4 St to Sloatsburg: ShortLine, and the train
  // from Hoboken); where they take a railroad's train and no bus company's,
  // the best way by a company's bus instead. Each at most two hours after the
  // first way there (half an hour where the ways take no train or company's bus).
  const isCoach = (x) => x.chain.some((c) => c.kind === 'rail' && wtByCo(c.rr));
  const isTrain = (x) => x.chain.some((c) => c.kind === 'rail' && !wtByCo(c.rr) && c.rr !== 'path');
  if (ctx.rail && !ctx.noCoach && !ctx.noRail && (wtRailTT('coach') || wtRailTT('njbus') || wtRailTT('boat'))) {
    // (Ways by the subway, buses and PATH only: a company's bus or a ferry
    // too when it's within half an hour of them: Times Sq to Port Imperial.)
    const other = res.some(isCoach) ? { noCoach: true } : { noRail: true };
    const slack = res.some(isCoach) || res.some(isTrain) ? 7200 : 1800;
    const alt = wtTrips(dest, nowS, { ...ctx, ...other }).filter((x) => x.at - first <= slack && (other.noCoach ? !isCoach(x) : isCoach(x)))
      .sort((a, b) => a.at - b.at)[0];
    if (alt && !res.some((x) => x.at === alt.at && x.chain.length === alt.chain.length)) res.push(alt);
  }
  return res.sort((a, b) => a.at - b.at);
}
// The same stations by another line, the times about the same (the N or the Q
// to Union Sq at night): one way, "the N or the Q". Not a live train: that one's its own.
function wtMerge(trips) {
  const out = [];
  for (const t of trips) {
    const same = out.find((o) => o.lead === t.lead && o.chain.length === t.chain.length && Math.abs(o.at - t.at) <= 180
      && o.chain.every((a, i) => { const b = t.chain[i]; return a.kind === b.kind && a.s === b.s && a.t === b.t && a.stops === b.stops && (a.kind === 'rail' ? (a.rr === 'path' ? a.trip === b.trip : a.train === b.train) : a.kind === 'bus' ? a.rd === b.rd : a.route === b.route || (!a.live && !b.live)); }));
    if (!same) { out.push(t); continue; }
    same.chain.forEach((a, i) => { const r = t.chain[i].route; if (r && r !== a.route && !(a.alts || []).includes(r)) a.alts = [...(a.alts || []), r]; });
  }
  return out;
}
const WT_TOLLED = new Set(['S31', 'S30']); // the Staten Island Railway's fare: at St. George and Tompkinsville only
// A railroad train at peak fare (the MTA): weekday trains scheduled to reach
// a New York City terminal 6 to 10 AM or to leave one 4 to 8 PM; on
// Metro-North, also those leaving Grand Central 6 to 9 AM. Holidays are
// off-peak. The board's own train says which it is (TrainTime).
function wtRailPeak(x) {
  if (x.fareFlag) return x.fareFlag === 'peak';
  const R = WT_RR[x.rr], c = x.trip.calls;
  if (!R.terms.length) return false;
  const wk = (t) => { const d = nyDayAt(t); return (typeof subSched === 'function' ? subSched(d) : d.day) === 'weekday'; };
  const mins = (t) => nyDayAt(t).mins;
  const term = (id) => R.terms.includes(wtRailOf(id).id);
  const [l0, t0] = c[0], [l1, t1] = c[c.length - 1];
  if (term(l1) && wk(t1) && mins(t1) >= 360 && mins(t1) <= 600) return true;
  if (term(l0) && wk(t0) && mins(t0) >= 960 && mins(t0) <= 1200) return true;
  return x.rr === 'mnr' && wtRailOf(l0).id === '1' && wk(t0) && mins(t0) >= 360 && mins(t0) <= 540;
}
// The railroad tickets of a way: [{ rr, s, t, peak, cost (null: not known), words }].
// The LIRR's and Metro-North's fares from TrainTime (railFare, airport.js:
// asked once, the ways again when it's in; the MTA's fare charts when it
// doesn't answer, railChartFare); NJ Transit's from its rider
// guides where they price the pair (njtFare), else no price. PATH's: one fare a ride, its changes free (FARES.path).
function wtRailTickets(chain) {
  const out = [];
  for (const x of chain) {
    if (x.kind !== 'rail') continue;
    const last = out[out.length - 1];
    if (last && last.rr === x.rr && !wtByCo(x.rr) && last.t === x.s) { last.t = x.t; last.peak = last.peak || wtRailPeak(x); continue; }
    out.push({ rr: x.rr, co: x.co, s: x.s, t: x.t, peak: wtRailPeak(x) });
  }
  return out.map((k) => {
    const R = WT_RR[k.rr], to = wtRailName(k.t);
    if (k.rr === 'njt') {
      // NJ Transit's rider guides price a station to New York, Hoboken, Newark
      // and Newark Airport (NJT_FARES, airport.js); other pairs aren't priced.
      const f = typeof njtFare === 'function' ? njtFare(wtRailOf(k.s).id, wtRailOf(k.t).id) : null;
      return { ...k, cost: f, words: f == null ? `the NJ Transit fare to ${to}` : `${money(f)} NJ Transit (bought before boarding; $5 more on the train)` };
    }
    if (k.rr === 'path') return { ...k, cost: FARES.path, words: `${money(FARES.path)} PATH` };
    if (k.rr === 'amtrak') return { ...k, cost: null, words: `an Amtrak ticket to ${to}, reserved for this train (fares vary)` };
    if (wtByCo(k.rr)) return { ...k, cost: null, words: `the ${k.co || WT_RR[k.rr].name} fare to ${to}` };
    const tt = wtRailTT(k.rr), a = tt.codes[wtRailOf(k.s).id], b = tt.codes[wtRailOf(k.t).id];
    const f = typeof railFare === 'function' ? railFare(a, b) : null;
    return { ...k, cost: railCost(f, k.peak), words: railFareText(f, k.peak, R.name, to) };
  });
}
const wtCap = (s) => s.replace(/^./, (c) => c.toUpperCase());
// "a" or "an" before a number of minutes said aloud ("an 8-min walk", "an 11-min walk").
const wtA = (n) => (/^(8|11|18|8\d)$/.test(String(n)) ? 'an' : 'a');
// (From or to an address: `from`, `to`; the last walk is the trip's, not a leg.)
// ---------- MTA fares (owner, Dec 16: "make sure all of this data is calculated in the cheapest option") ----------
// The MTA's Passenger Tariff, effective Jan 4, 2026 (mta.info/document/195636):
// $3.00 for the subway, a local bus or the Staten Island Railway; $7.25 for
// an express bus. Each fare carries one transfer within two hours of paying it:
// free between the subway, local buses (not the same route), the Staten Island
// Railway, and from an express bus to any of them or to another express bus
// (not the same route); to an express bus from the subway, a local bus or the
// railway, the difference ($4.25). The Supplement, Special Transfer Rules
// (mta.info/document/195641), Appendix IV: a second free transfer for a
// Staten Island local bus, then the railway to St. George, then the subway at
// the stations it lists or the M55, M20 or M15; and the other way, the subway
// or a Manhattan local bus, the railway from St. George, then a Staten Island
// local bus it lists. (Its Appendix II's second transfers are between two
// buses in a row, which no way here takes; Appendix I's walks between
// stations count as the subway's own changes.)
const WT_SIR_PAID = WT_TOLLED; // St. George, Tompkinsville
const WT_IV_SUBWAY = new Set(['420', '419', '229', '418', 'A38', 'M22', '230', '142', '139', 'M23', 'R27', 'R26']);
const WT_IV_MBUS = new Set(['M55', 'M20', 'M15', 'M15-SBS']);
const WT_IV_SIBUS = new Set(['S51', 'S81', 'S53', 'S93', 'S54', 'S55', 'S56', 'S57', 'S59', 'S74', 'S84', 'S76', 'S86', 'S78', 'S79-SBS', 'S89']);
// A way's paid parts in order: { k: subway | bus | exp | sir, route, dep, s, t }.
// A run of subway rides is one part; the railway only where it takes a fare.
function wtFareSegs(chain) {
  const segs = [];
  for (const x of chain) {
    if (x.kind === 'bus') segs.push({ k: wtBusExp(x.route) ? 'exp' : 'bus', route: String(x.route).toUpperCase(), dep: x.dep });
    else if (x.kind === 'ride' && x.route === 'SI') { if (WT_SIR_PAID.has(x.s) || WT_SIR_PAID.has(x.t)) segs.push({ k: 'sir', dep: x.dep, s: x.s, t: x.t }); }
    else if (x.kind === 'ride') { const l = segs[segs.length - 1]; if (l && l.k === 'subway') l.t = x.t; else segs.push({ k: 'subway', dep: x.dep, s: x.s, t: x.t }); }
  }
  return segs;
}
const WT_FARE_NAME = { subway: 'subway', bus: 'bus', exp: 'express bus', sir: 'Staten Island Railway' };
// The cheapest the tariff allows: { fare, why (words after the price) }.
function wtMtaFare(segs) {
  const P = (x) => (x.k === 'exp' ? FARES.expressBus : FARES.subway);
  const step = Math.round((FARES.expressBus - FARES.subway) * 100) / 100;
  const ok = (pay, a, b) => b.dep - pay.dep <= 7200 && !(a.k === b.k && (a.k === 'bus' || a.k === 'exp') && a.route === b.route) && !(a.k === 'sir' && b.k === 'sir');
  const up = (a, b) => (b.k === 'exp' && a.k !== 'exp' ? step : 0);
  const second = (a, b, c) => c.dep - a.dep <= 7200 && b.k === 'sir' && (
    (a.k === 'bus' && /^S\d/.test(a.route) && b.t === 'S31' && !WT_SIR_PAID.has(b.s) && ((c.k === 'subway' && WT_IV_SUBWAY.has(c.s)) || (c.k === 'bus' && WT_IV_MBUS.has(c.route))))
    || ((a.k === 'subway' || (a.k === 'bus' && /^M\d/.test(a.route))) && b.s === 'S31' && !WT_SIR_PAID.has(b.t) && c.k === 'bus' && WT_IV_SIBUS.has(c.route)));
  const n = segs.length, best = new Array(n + 1).fill(Infinity), pick = [];
  best[n] = 0;
  for (let i = n - 1; i >= 0; i--) {
    const a = segs[i], b = segs[i + 1], c = segs[i + 2];
    const opts = [];
    if (c && ok(a, a, b) && second(a, b, c)) opts.push([3, P(a) + up(a, b)]);
    if (b && ok(a, a, b)) opts.push([2, P(a) + up(a, b)]);
    opts.push([1, P(a)]);
    for (const [len, cost] of opts) if (cost + best[i + len] < best[i] - 0.001) { best[i] = cost + best[i + len]; pick[i] = len; }
  }
  const groups = [];
  for (let i = 0; i < n; i += pick[i]) groups.push(segs.slice(i, i + pick[i]));
  const N = (x) => WT_FARE_NAME[x.k];
  const chg = (a, b, whole) => (up(a, b) ? `the change from the ${N(a)} to the express bus costs the difference, ${money(step)} more`
    : a.k === b.k ? `the change between the ${a.k === 'bus' ? 'buses' : 'express buses'} is free`
      : whole && [a.k, b.k].sort().join() === 'bus,subway' ? 'the change between the bus and the subway is free' : `the change from the ${N(a)} to the ${N(b)} is free`);
  const desc = (g, whole) => (g.length === 1 ? '' : g.length === 2 ? chg(g[0], g[1], whole)
    : `${chg(g[0], g[1], false)}, and on to the ${N(g[2])} free too (the MTA’s special transfer from Staten Island)`);
  let why;
  if (groups.length === 1) why = groups[0].length === 1 ? (groups[0][0].k === 'exp' ? ': the express bus fare' : '') : `: ${desc(groups[0], true)}`;
  else if (groups.length === 2 && groups[0].length > 1 && groups[1].length === 1) why = `: ${desc(groups[0], false)}, the ${N(groups[1][0])} after it ${groups[1][0].k === 'exp' ? `takes its own fare, ${money(FARES.expressBus)}` : 'isn’t'}`;
  else why = `: ${groups.length} fares, ${groups.every((g) => g.length > 1) ? 'each with one free change' : 'with the free changes the MTA allows'}${groups.some((g) => g.length > 1 && up(g[0], g[1])) ? ', and the difference for an express bus' : ''}`;
  return { fare: Math.round(best[0] * 100) / 100, why };
}
function wtTrip(lab, lead, from, to) {
  const end = lab.kind === 'out' ? lab : null;
  const chain = wtChain(end ? end.prev : lab);
  const rides = chain.filter((x) => x.kind === 'ride');
  const sir = rides.filter((x) => x.route === 'SI'), sub = rides.filter((x) => x.route !== 'SI');
  const ferry = chain.some((x) => x.kind === 'ferry');
  const buses = chain.filter((x) => x.kind === 'bus').length;
  // Fares: the MTA's Passenger Tariff (effective Jan 4, 2026; mta.info/document/195636)
  // and its Special Transfer Rules (mta.info/document/195641), worked out the
  // cheapest way they allow (wtMtaFare). The ferry is free (NYC DOT).
  let fare, text;
  const segs = wtFareSegs(chain);
  if (!segs.length) {
    if (sir.length) { fare = 0; text = `free${ferry ? ' (the ferry is free too)' : ''}: the Staten Island Railway takes its fare only at St. George and Tompkinsville`; }
    else { fare = 0; text = ''; }
  } else if (segs.length === 1 && segs[0].k === 'subway') { fare = FARES.subway; text = `${money(FARES.subway)} one way${ferry ? ' (the ferry is free)' : ''}; changes between subway lines are free`; }
  else if (segs.length === 1 && segs[0].k === 'sir') { fare = FARES.subway; text = `${money(FARES.subway)} one way${ferry ? ' (the ferry is free)' : ''}: the Staten Island Railway takes its fare at St. George and Tompkinsville`; }
  else { const m = wtMtaFare(segs); fare = m.fare; text = `${money(fare)} one way${ferry ? ' (the ferry is free)' : ''}${m.why}`; }
  // The railroads: a ticket for each, from where you get on its trains to
  // where you get off (a change between them on the same ticket), and the
  // subway's fare besides (no free transfer).
  const tickets = wtRailTickets(chain);
  // (What the fare pays for: each railroad, then the subway.)
  const mta = [...(sir.length || sub.length ? ['subway'] : []), ...(buses ? ['bus'] : [])];
  const what = [...tickets.map((k) => (wtByCo(k.rr) && k.co) || WT_RR[k.rr].name), ...mta];
  if (tickets.length) {
    const parts = [...tickets, ...(mta.length ? [{ cost: fare, words: fare == null ? text : `${money(fare)} for the ${mta.join(' and the ')}` }] : [])];
    const all = parts.every((x) => x.cost != null);
    fare = all ? Math.round(parts.reduce((a, x) => a + x.cost, 0) * 100) / 100 : null;
    text = all ? (parts.length === 1 ? `${parts[0].words} one way` : `${money(fare)} one way: ${parts.map((x) => x.words).join(', ')}`) : parts.map((x) => x.words).join(', plus ');
  }
  if (lead) {
    const rest = fare == null ? text : fare ? `${money(fare)} for the ${what.join(' and the ')}` : '';
    if (lead.fare == null || fare == null) { text = rest ? `${lead.words || 'the fare into New York'}, plus ${rest}` : (lead.words || 'the fare into New York'); fare = null; }
    else { fare = Math.round((fare + lead.fare) * 100) / 100; text = `${money(fare)} one way (${[lead.paid, ...what].join(', ')})`; }
  }
  const head = chain[0];
  return { at: lab.at, chain, changes: Math.max(0, chain.filter((x) => x.kind !== 'walk').length - 1), fare, fareText: wtCap(text), lead,
    live: lead ? lead.live !== false : !!(head && head.live), dest: end ? end.s : lab.t, startWalk: head && head.prev ? head.prev.walk : 0,
    endWalk: end ? end.min : 0, fromPlace: from ? { name: from.name, ll: from.ll } : null, toPlace: end && to ? { name: to.name, ll: to.ll } : null };
}

// ---------- From: where the ways start ----------
// Owner, Dec 15 (route me, step 1): "Could we have a way to enter an address
// or station name for the route me feature?" The ways start from this board's
// stations, or from any subway or Staten Island Railway station picked under
// From. From there the first train is live where the MTA's feed lists it: the
// phone reads the feed for each of that station's lines (only those), as the
// boards read theirs (feeds.js), and again once 30 seconds old while it's open.
let whereFrom = null;      // the station the ways start from (its key), or null: this board's stations
let whereFromEdit = false; // choosing where from
const wtFromSt = () => (whereFrom ? wtStation(whereFrom) : null);
// (A board made from a route starts at its station, not at its changes: HUB.startIds.)
function wtStartIds() { const f = wtFromSt(); return f ? f.ids : (HUB.startIds || (HUB.stations || []).map((x) => x.id)); }
const wtFromName = () => { const f = wtFromSt(); return f ? f.name : (HUB.short || HUB.name); };
// The MTA's feed for each line ('gtfs': the 1 to the 7 and the 42 St shuttle).
const WT_FEED_OF = { A: 'ace', C: 'ace', E: 'ace', H: 'ace', FS: 'ace', B: 'bdfm', D: 'bdfm', F: 'bdfm', M: 'bdfm', G: 'g', J: 'jz', Z: 'jz', L: 'l', N: 'nqrw', Q: 'nqrw', R: 'nqrw', W: 'nqrw', SI: 'si' };
const wtFeedUrl = (r) => `https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs${WT_FEED_OF[r] ? `-${WT_FEED_OF[r]}` : ''}`;
// Station -> { at (ms), ok, by (as netLive's), lines ("line|stop" the feed was read for) }.
const wtFromLiveData = new Map();
const wtFromLoads = new Set(); // the stations being read now
// The live trains at a station picked under From: the last read (read again
// once 30 seconds old), or null until the first is in.
function wtFromLive(f) {
  const d = wtFromLiveData.get(f.key) || null;
  if ((!d || Date.now() - d.at > 30000) && !wtFromLoads.has(f.key)) wtLoadFromLive(f);
  return d;
}
// (Straight from the MTA, as rail-help.js reads the NYC Ferry's: the subway's
// feeds let a browser read them. Any failure: no live times, the timetable.)
const wtFeedBuf = (u) => fetch(u, { cache: 'no-store', signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`${r.status}`))));
async function wtReadFromLive(f) {
  const ids = new Set(f.ids);
  const routes = [...new Set(f.ids.flatMap((id) => [...(subwayNet.lines.get(id) || [])]))];
  const urls = [...new Set(routes.map(wtFeedUrl))];
  const got = await Promise.all(urls.map((u) => wtFeedBuf(u).then((b) => PennFeeds.parseTripUpdates(new Uint8Array(b))).catch(() => null)));
  const read = new Set(routes.filter((r) => got[urls.indexOf(wtFeedUrl(r))]));
  const t = Math.floor(Date.now() / 1000), by = new Map();
  for (const trips of got) for (const trip of trips || []) {
    // (As on the boards: the next hour's trains; one that ends here can't be
    // boarded. Near an address, each of its stations the train calls at.)
    trip.stops.forEach((stop, at) => {
      if (!ids.has(stop.id.slice(0, -1)) || at === trip.stops.length - 1) return;
      if (!stop.time || stop.time < t - 30 || stop.time > t + 3600) return;
      const stops = trip.stops.slice(at).map((x) => x.id.slice(0, -1));
      const k = `${trip.route.replace(/X$/, '')}|${stop.id.slice(-1)}|${stops[0]}`;
      if (!by.has(k)) by.set(k, []);
      by.get(k).push({ time: stop.time, stops, ...(stop.track ? { track: stop.track } : {}), ...(stop.trackPlanned ? { trackPlanned: true } : {}) });
    });
  }
  for (const l of by.values()) l.sort((a, b) => a.time - b.time);
  const lines = new Set();
  for (const id of f.ids) for (const r of subwayNet.lines.get(id) || []) if (read.has(r)) lines.add(`${r}|${id}`);
  return { at: Date.now(), ok: read.size > 0, by, lines };
}
async function wtLoadFromLive(f) {
  wtFromLoads.add(f.key);
  let d = null;
  try { d = await wtReadFromLive(f); } catch (e) { console.warn('Where to, From:', e); }
  wtFromLoads.delete(f.key);
  wtFromLiveData.set(f.key, d || { at: Date.now(), ok: false, by: new Map(), lines: new Set() });
  if (wtFromLiveData.size > 6) wtFromLiveData.delete(wtFromLiveData.keys().next().value);
  if (whereShown() && whereFrom === f.key && !whereFromEdit) renderWhere();
}
// A station's own board (owner, Dec 15: "non hub boards can exist if you
// are seeking directions"; route me, step 3): the board that has all of it,
// or a board for that station (station.html, hub.js stationHub). None for
// this board's own station.
function wtBoardHref(st) {
  // (A railroad station: the board it's on, Penn's or Jamaica's, if one is
  // and it's not this one; the railroads have no board of one station yet.
  // A PATH station: the board at it, 14 St's, Hoboken's…)
  if (st && st.rail) {
    const id = wtRailOf(st.ids[0]).id, k = { lirr: 'lirrStop', mnr: 'mnrStop', njt: 'njtStation' }[st.rail];
    const on = st.rail === 'path' ? (h) => !!h.path && h.pathStation === id
      : (h) => (h.rails || []).includes(st.rail) && (h[k] || (st.rail === 'njt' ? 'NY' : '')) === id;
    // (A station's own board before a venue's at it: Newark Penn's, not the Prudential Center's.)
    return on(HUB) ? '' : (Object.values(window.HUBS || {}).filter(on).sort((a, b) => (a.kind === 'venue') - (b.kind === 'venue'))[0] || {}).page || '';
  }
  if (!st || st.place || !(st.ids || []).length || st.ids.some((id) => HUB_STATION_IDS.has(id))) return '';
  const boards = Object.values(window.HUBS || {});
  const all = boards.find((h) => st.ids.every((id) => (h.stations || []).some((x) => x.id === id)));
  if (all) return all.page;
  const own = st.ids.find((id) => !boards.some((h) => (h.stations || []).some((x) => x.id === id))) || st.ids[0];
  return `station.html?s=${encodeURIComponent(own)}`;
}
const wtBoardLink = (st) => { const href = wtBoardHref(st); return href ? `<a class="wt-board" href="${esc(href)}" aria-label="${esc(st.name)}: its board">Board</a>` : ''; };
// The From line over the search, or over the station picked.
function wtFromRowHtml() {
  const f = wtFromSt();
  return `<div class="wt-from"><span class="wt-to-k">From</span><span class="wt-to-n"><b>${f && f.place ? WT_PIN : ''}${esc(wtFromName())}</b>${f && !f.place ? `<span class="wt-ln">${f.rail ? wtRailPill(f.rail, f.co) : wtBullets(f.lines)}</span>` : ''}<small>${f ? esc(wtBoroName(f)) : 'this board'}</small></span>${wtBoardLink(f)}<button type="button" class="wt-change" data-wt-from-edit aria-label="Change start">Change</button></div>`;
}

// ---------- the sheet ----------
let whereKey = null; // the station picked, or null (searching)
let whereSort = 'fast';
const whereShown = () => !!(typeof changeOpen !== 'undefined' && changeOpen && changeOpen.id === 'where' && $('change') && $('change').open);
function wtLegsHtml(trip) {
  const items = (trip.lead ? trip.lead.legs : []).map(([t, txt]) => [t, txt, false]);
  const many = !!trip.lead || new Set(wtStartIds().map((id) => wtSN(id))).size > 1;
  trip.chain.forEach((x, i) => {
    if (x.kind === 'ferry') {
      const from = WT_FERRY[x.from], to = WT_FERRY[x.to];
      items.push([x.dep - x.toBoat * 60, `Walk to the ${esc(from.name)} Ferry Terminal (about ${x.toBoat} min)`, true]);
      // (A bus next, from by the terminal: the walk to its stop is that step's.)
      const nx = trip.chain[i + 1], toBus = !!(nx && nx.kind === 'bus');
      items.push([x.dep, `${airPl('Staten Island Ferry', 'p-sif')} to ${esc(to.name)} (free; NYC DOT’s timetable, about 25 min)${toBus ? '' : `, then walk to ${esc(stationName(x.t))} (about ${x.off} min)`}`, false]);
      return;
    }
    // The walkway to the station next door, at the end (to or from a
    // railroad station: from the distance, about).
    if (x.kind === 'walk') { const m = Math.max(1, Math.round(x.min)); items.push([x.dep, `Walk to ${esc(wtSN(x.t))} (${x.about ? `about ${m} min` : `${m} min, the MTA’s time to change between them`})`, true]); return; }
    // How you get to this train: where the trip starts; a change at the same
    // station; a walk to another part of it (named when it has a name of its own).
    const wMin = x.walk && Math.max(1, Math.round(x.walk.min));
    let pre = i === 0 ? '' : 'Change to the ', post = '';
    // (A walk to or from a railroad or PATH station, from the distance, is to
    // another station, even of the same name: PATH's 23 St and the 1's.)
    if (x.walk && !x.walk.about && wtSN(x.walk.to) === wtSN(x.walk.from)) post = ` (a ${wMin}-min walk to its platform)`;
    else if (x.walk) pre = `Walk to ${esc(wtSN(x.walk.to))} (${i === 0 && trip.startWalk ? `about ${wMin + trip.startWalk}` : x.walk.about ? `about ${wMin}` : wMin} min), then the `;
    else if (i === 0 && trip.startWalk) pre = `Walk to ${esc(wtSN(x.s))} (about ${trip.startWalk} min), then the `;
    // A bus: its route, where it's going and the stops to where you get off;
    // live from MTA Bus Time where marked, else how often it runs then.
    if (x.kind === 'bus') {
      const at = i === 0 && !trip.startWalk && !x.walk ? ` at ${esc(wtSN(x.s))}` : '';
      const how = x.live ? ' · <span class="sb-live">live</span>' : x.later ? ' · after a break in service (timetable)' : ` · about every ${Math.max(2, Math.round(x.every))} min`;
      items.push([x.dep, `${pre}${busBadgeText(x.route)}${at} toward ${esc(wtBusHead(x.head))}${post}, ${x.stops} stop${x.stops === 1 ? '' : 's'} to <b>${esc(wtSN(x.t))}</b>${how}`, !x.live]);
      return;
    }
    // A railroad's train: where it's going, its line and number, and where
    // you get on; the board's own train live, with its track, else the
    // railroad's timetable.
    if (x.kind === 'rail') {
      const what = [wtRailLine(x), x.train ? `train ${x.train}` : ''].filter(Boolean).join(', ');
      const at = i === 0 && !trip.startWalk && !x.walk ? ` at ${esc(wtSN(x.s))}` : '';
      const how = x.live ? ` · <span class="sb-live">live</span>${x.track ? `, track ${esc(x.track)}` : ''}` : ` · the ${esc(wtRailCo(x))} timetable`;
      items.push([x.dep, `${pre}${wtRailPill(x.rr, x.co)}${at} toward ${esc(x.head || wtSN(x.trip.calls[x.trip.calls.length - 1][0]))}${what ? ` (${esc(what)})` : ''}${post}, ${x.stops} stop${x.stops === 1 ? '' : 's'} to <b>${esc(wtSN(x.t))}</b>${how}`, !x.live]);
      return;
    }
    const lines = [x.route, ...(x.alts || [])].map((r) => lineName(r)).join(' or the ');
    const at = i === 0 && many && !trip.startWalk && !x.walk ? ` at ${esc(stationName(x.s))}` : '';
    const n = x.stops, stops = `${n} stop${n === 1 ? '' : 's'}${!x.live && x.stopsOr && x.stopsOr.length ? ` (${x.stopsOr.join(' or ')} on some trains)` : ''}`;
    const how = x.live ? ` · <span class="sb-live">live</span>${x.train && x.train.track ? `, track ${esc(x.train.track)}` : ''}`
      : x.later ? ' · after a break in service (timetable)' : x.every ? ` · about every ${Math.max(2, Math.round(x.every))} min` : '';
    items.push([x.dep, `${pre}${lines}${at} toward ${esc(stationName(x.term))}${post}, ${stops} to <b>${esc(stationName(x.t))}</b>${how}${stepFreeLegHtml(x.route, x.s, x.t, stationName)}`, !x.live]);
  });
  if (trip.toPlace) items.push([trip.at - trip.endWalk * 60, `Get off at ${esc(wtSN(trip.dest))}, then walk to ${esc(trip.toPlace.name)} (about ${trip.endWalk} min)`, true]);
  items.push([trip.at, `Arrive at ${esc(trip.toPlace ? trip.toPlace.name : wtSN(trip.dest))} (estimated)`, false]);
  return `<ul class="legs">${items.map(([t, txt, about]) => `<li><span>${about ? '<span class="wt-about" title="About: from the timetable">~</span>' : ''}${hm(t)}</span><span>${txt}</span></li>`).join('')}</ul>`;
}

// ---------- A board made from a route (route me, step 3) ----------
// Owner, Dec 15: "custom boards based on your route. Like you start at kings
// highway BQ and include the BQ boards then whatever station you transfer to
// those relevant train lines would be included in the 'custom board'. Each
// custom board could show multiple routings like the to the airport feature."
// Where to's "Make this a board" opens station.html?s=<start>&to=<where to>
// &via=<each change: stop.way.lines> (hub.js stationHub reads it): the start
// station's trains, each change's next line the way the route goes, and
// "Your route" over them, the ways there now (renderRoute).
// (A hub's ways can start at more than one station, Penn's 1 2 3 and its A C E:
// the board is the station the first way listed starts at, with the changes
// of the ways from there.)
function wtRouteHref(trips, dest) {
  // (The subway's ways only: a board made from a route has no railroad's trains yet.)
  trips = trips.filter((x) => !x.chain.some((c) => c.kind === 'rail' || c.kind === 'bus' || wtIsRail(c.s) || wtIsRail(c.t)));
  if (!trips.length || !dest || trips.some((x) => x.lead) || !/^c\d+$/.test(dest.key)) return '';
  const boards = (x) => (x.chain.find((c) => c.kind === 'ride') || {}).s;
  const s0 = boards(trips[0]), cx = s0 && (wtStationList() || []).find((e) => e.ids.includes(s0));
  if (!cx || !/^[A-Z0-9]{2,5}$/.test(s0)) return '';
  const via = new Map();
  for (const x of trips.filter((y) => cx.ids.includes(boards(y)))) {
    x.chain.filter((c) => c.kind === 'ride').slice(1).forEach((c) => {
      if (!/^[A-Z0-9]{2,5}$/.test(c.s) || !/^[NS]$/.test(c.dir)) return;
      const k = `${c.s}.${c.dir}`;
      if (!via.has(k)) via.set(k, new Set());
      for (const l of wtRideLines(c)) if (/^[A-Z0-9]{1,2}$/.test(l)) via.get(k).add(l);
    });
  }
  const v = [...via].filter(([, ls]) => ls.size).slice(0, 4).map(([k, ls]) => `${k}.${[...ls].join('_')}`);
  return `station.html?s=${encodeURIComponent(s0)}&to=${dest.key}${v.length ? `&via=${v.join(',')}` : ''}`;
}
// "Your route": the ways there now from this board's station (up to three,
// fastest first, as Where to lists them), drawn with the board's refresh;
// worked out again at most every 15 seconds.
let routeAt = 0;
function renderRoute(force) {
  const r = HUB.route, el = $('route');
  if (!r || !el) return;
  if (!force && Date.now() - routeAt < 15000) return;
  routeAt = Date.now();
  el.hidden = false;
  const head = `<h2 class="route-h" id="route-h"><span class="route-k">Your route</span><span class="route-to">to <b>${esc(r.name)}</b></span></h2>`;
  if (subwayNet === undefined || subwayData === undefined) { loadSubwayNet(); loadSubwayData(); routeAt = 0; setHTML(el, `${head}<p class="cm-live">Working out the ways there…</p>`); return; }
  if (!subwayNet || !subwayData) { setHTML(el, `${head}<p class="cm-live">The subway’s timetable didn’t load, so the ways there aren’t shown. The trains below are live.</p>`); return; }
  const dest = wtStation(r.to);
  if (!dest) { el.hidden = true; return; }
  const nowS = Date.now() / 1000;
  // (Where to's From, if it was changed, isn't this board's route.)
  const keep = whereFrom;
  let trips = [];
  whereFrom = null;
  try { trips = wtTrips(dest, nowS).slice(0, 3); } finally { whereFrom = keep; }
  const fastest = trips.reduce((a, b) => (!a || b.at < a.at ? b : a), null);
  const card = (x) => `<div class="opt-card wt-card route-way"><div class="top"><span>${x === fastest && trips.length > 1 ? '<span class="tagx tag-fast">Fastest</span>' : ''}${x.live ? '<span class="tagx tag-live">Live</span>' : '<span class="tagx tag-sched">Timetable</span>'}</span><span class="t">${minsText(Math.max(1, Math.round((x.at - nowS) / 60)))}</span></div>
    ${wtLegsHtml(x)}${wtNotesHtml(x)}<div class="wt-foot"><div class="air-fare">${esc(x.fareText)} · ${x.changes ? `${x.changes} change${x.changes === 1 ? '' : 's'}` : 'no change'}</div><button type="button" class="wt-mapbtn" data-route-map="${esc(wtTripSig(x))}" aria-haspopup="dialog">Show on map</button></div></div>`;
  setHTML(el, head + (trips.length ? `<div class="route-ways">${trips.map(card).join('')}</div>`
    : `<p class="cm-live">No subway trip to ${esc(r.name)} found from ${esc(HUB.short || HUB.name)} right now. Lines may not be running at this hour, or not to there.</p>`)
    + '<p class="route-note">First train: live from this board where marked live; later trains (~) from the MTA’s timetable. The trains below are this station’s, and at each change the next line, the way this route goes.</p>');
}
if (HUB.route) subwayAlso = () => renderRoute();
// "Show on map": Where to, on that way.
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-route-map]');
  if (!b || !HUB.route) return;
  openWhere();
  whereKey = HUB.route.to; whereSel = b.dataset.routeMap;
  renderWhere();
});

// ---------- the map of a way ----------
// Owner, Dec 15: "I want to incorporate a map feature into the where to feature
// to give better guidance for people who are visual learners." One map over
// the ways, of the way picked (at first, the one listed first): each ride in
// its line's colour along the line's track (subway-shapes.json, as on the
// service-change maps), its badge on it and a dot at each stop; where you
// start, change and get off, labelled; walks dashed; the Staten Island Ferry;
// from a New Jersey board, the way into New York as a straight dashed line
// (not its track). Station names tap to zoom in, entrances show close in
// (maps.js), and the stations to zoom to are listed under the map. "Show on
// map" on a way puts that way on the map. The map is drawn again only when the
// way on it changes: the 30-second refresh leaves a zoom or a pan as it is.
let whereSel = null;       // the way picked for the map (wtTripSig), or null: the first listed
let whereMapSig = '';      // the way on the map now ('': none)
let whereMapFailed = false; // the map couldn't load (no connection): the steps alone, until the sheet opens again
let whereTrips = [];       // the ways listed now
const WT_MAP_LABEL = (document.getElementById('chg-map') || { getAttribute: () => '' }).getAttribute('aria-label');
const wtTripSig = (x) => `${x.lead ? `${x.lead.paid}>${x.lead.to}|` : ''}${x.chain.map((c) => `${[c.route || c.kind, ...(c.alts || [])].join('/')}:${c.s}>${c.t}`).join(',')}`;
const wtNm = (id) => wtSN(id).replace(/-/g, '–');
const wtRideLines = (x) => [x.route, ...(x.alts || [])];
// (A railroad's train: its railroad's pill.)
const wtBul = (x) => (x.kind === 'rail' ? wtRailPill(x.rr, x.co) : x.kind === 'bus' ? busBadgeText(x.route) : wtRideLines(x).map((r) => bulletHtml(r, 'tiny')).join(''));
// The stops of a ride, from where you get on to where you get off: the live
// train's own, else the timetable's pattern that makes that many stops (a
// railroad's train: its own, from the timetable).
function wtRideIds(x) {
  if (x.kind === 'rail') return x.trip.calls.slice(x.i, x.j + 1).map((c) => c[0]);
  // (A bus: the stops of a pattern of its route that goes from one to the other.)
  if (x.kind === 'bus') {
    for (const q of (wtBus && wtBus.byRd.get(x.rd)) || []) {
      const i = q.stops.indexOf(x.a), j = i < 0 ? -1 : q.stops.indexOf(x.b, i + 1);
      if (j > i) return q.stops.slice(i, j + 1).map(wtBusId);
    }
    return [x.s, x.t];
  }
  const st = x.live && x.train && x.train.stops;
  if (st) { const i = st.indexOf(x.s), j = st.indexOf(x.t); if (i >= 0 && j > i) return st.slice(i, j + 1); }
  let best = null;
  for (const q of subwayNet.byRd.get(`${x.route}|${x.dir}`) || []) {
    const a = q.at.get(x.s), b = q.at.get(x.t);
    if (a == null || b == null || b <= a) continue;
    if (!best || (b - a === x.stops && best.length - 1 !== x.stops)) best = q.ids.slice(a, b + 1);
  }
  return best || [x.s, x.t];
}
// Where a ride runs: along its line's track, the path all its stops are on
// (the right branch); else straight from stop to stop. (`paths`: a
// railroad's line's, from its map data; NJ Transit's aren't in it.)
function wtRidePts(route, ids, paths) {
  const pts = ids.map(wtStopLL).filter(Boolean);
  if (pts.length < 2) return pts;
  const a0 = pts[0], b0 = pts[pts.length - 1];
  let best = null;
  for (const path of paths || (typeof subwayShapes !== 'undefined' && subwayShapes && subwayShapes[route]) || []) {
    const a = along(path, a0), b = along(path, b0);
    if (a.d > 0.0015 || b.d > 0.0015 || pts.slice(1, -1).some((p) => along(path, p).d > 0.0015)) continue;
    if (!best || a.d + b.d < best.d) best = { path, a, b, d: a.d + b.d };
  }
  return best ? between(best.path, best.a.s, best.b.s, a0, b0) : pts;
}
// The point halfway along a line (for the line's badge).
function wtMid(pts) {
  const seg = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]));
  let half = seg.reduce((a, b) => a + b, 0) / 2;
  for (let i = 0; i < seg.length; i++) {
    if (half <= seg[i]) { const f = seg[i] ? half / seg[i] : 0; return [pts[i][0] + f * (pts[i + 1][0] - pts[i][0]), pts[i][1] + f * (pts[i + 1][1] - pts[i][1])]; }
    half -= seg[i];
  }
  return pts[pts.length - 1];
}
// Where the way into New York ends: Penn Station, or PATH's World Trade Center.
const wtLeadEnd = (lead) => (lead.to === 'wtc' && PATH_STATIONS.WTC ? [PATH_STATIONS.WTC[1], PATH_STATIONS.WTC[2]] : PENN_STN_LL);
// The stations of a way, in order, with what you do at each: [{ id, ll, name,
// role ('start', 'change', 'off', 'dest'), html (the label's second line) }].
function wtWayStops(trip) {
  const out = [];
  const ch = trip.chain;
  // (From a station picked under From, "Start here": you may not be there yet.)
  const here = whereFrom ? 'Start here' : 'You are here';
  if (trip.lead) out.push({ ll: HUB.ll, name: HUB.short || HUB.name, role: 'start', html: here });
  if (trip.fromPlace) out.push({ ll: trip.fromPlace.ll, name: trip.fromPlace.name, role: 'start', html: `Start here: walk to the ${ch[0] && ch[0].kind === 'bus' ? 'bus' : 'train'}` });
  ch.forEach((x, i) => {
    if (x.kind === 'walk') { out.push({ id: x.s, role: 'off', html: `Get off, walk ${x.about ? 'about ' : ''}${Math.max(1, Math.round(x.min))} min` }); return; }
    const prev = ch[i - 1], ferry = x.kind === 'ferry';
    // (A walk to another station first: through a walkway, from PATH's World
    // Trade Center, from the ferry terminal, or to or from a railroad station.)
    const walked = (x.walk && (x.walk.about || wtSN(x.walk.from) !== wtSN(x.s))) || (i === 0 && trip.startWalk) || (prev && prev.kind === 'ferry');
    if (i === 0 && !trip.lead && !trip.fromPlace) {
      const away = !!x.walk && (x.walk.about || wtSN(x.walk.from) !== wtSN(x.s));
      if (away) out.push({ id: x.walk.from, role: 'start', html: here });
      out.push({ id: away ? x.s : (x.walk ? x.walk.from : x.s), role: away ? 'change' : 'start',
        html: `${away ? 'Walk here, then' : `${here}:`} ${ferry ? 'walk to the ferry' : `take ${wtBul(x)}`}` });
      return;
    }
    out.push({ id: x.s, role: 'change', html: ferry ? 'Get off, walk to the ferry' : `${walked ? 'Walk here, then' : 'Change to'} ${wtBul(x)}` });
  });
  const last = ch[ch.length - 1];
  if (trip.toPlace) {
    out.push({ id: trip.dest, role: 'off', html: `Get off, walk about ${trip.endWalk} min` });
    out.push({ ll: trip.toPlace.ll, name: trip.toPlace.name, role: 'dest', html: 'Where you’re going' });
  } else out.push({ id: last.kind === 'walk' ? last.t : trip.dest, role: 'dest', html: last.kind === 'walk' ? 'Where you’re going' : 'Get off here' });
  for (const s of out) if (s.id) { s.ll = wtStopLL(s.id); s.name = wtNm(s.id); }
  return out.filter((s) => s.ll);
}
// For a screen reader: the map in words (the steps are listed with each way).
function wtMapText(trip, dest) {
  const parts = trip.chain.map((x) => (x.kind === 'ride' ? `the ${wtRideLines(x).map((r) => lineInfo(r).label).join(' or ')} from ${stationName(x.s)} to ${stationName(x.t)}`
    : x.kind === 'rail' ? `the ${wtRailCo(x)} from ${wtSN(x.s)} to ${wtSN(x.t)}`
      : x.kind === 'bus' ? `the ${x.route} bus from ${wtSN(x.s)} to ${wtSN(x.t)}`
      : x.kind === 'ferry' ? `the Staten Island Ferry to ${WT_FERRY[x.to].name}` : `a walk to ${wtSN(x.t)}`));
  if (trip.lead) parts.unshift(`${trip.lead.paid} into New York`);
  if (trip.fromPlace) parts.unshift(`a walk from ${trip.fromPlace.name} to ${wtSN(trip.chain[0].walk ? trip.chain[0].walk.from : trip.chain[0].s)}`);
  if (trip.toPlace) parts.push(`a walk to ${trip.toPlace.name}`);
  return `Map of this way to ${dest.name}: ${parts.join(', then ')}.`;
}
function wtDrawWay(map, trip) {
  const all = [];
  const rides = [], walks = [], dots = [];
  const ch = trip.chain;
  const walkLine = (a, b) => { if (a && b) { walks.push([a, b]); all.push(a, b); } };
  // From New Jersey: the way in, straight (it isn't drawn along its track).
  let leadLine = null;
  if (trip.lead) { leadLine = [HUB.ll, wtLeadEnd(trip.lead)]; all.push(...leadLine); }
  let boat = null;
  if (trip.fromPlace && ch[0]) walkLine(trip.fromPlace.ll, wtStopLL(ch[0].walk ? ch[0].walk.from : ch[0].s));
  if (trip.toPlace) walkLine(wtStopLL(trip.dest), trip.toPlace.ll);
  ch.forEach((x, i) => {
    if (x.kind === 'walk') { walkLine(wtStopLL(x.s), wtStopLL(x.t)); return; }
    if (x.kind === 'ferry') {
      const a = WT_FERRY[x.from].ll, b = WT_FERRY[x.to].ll;
      walkLine(wtStopLL(x.s), a); walkLine(b, wtStopLL(x.t));
      boat = [a, b]; all.push(a, b);
      return;
    }
    if (x.walk) walkLine(wtStopLL(x.walk.from), wtStopLL(x.walk.to));
    else if (i === 0 && trip.lead && trip.lead.to === 'wtc' && trip.startWalk) walkLine(wtLeadEnd(trip.lead), wtStopLL(x.s));
    // (A railroad's train: along its line's track where its map data has
    // it, in the line's colour; else straight from stop to stop.)
    // (A bus: straight from stop to stop, in its route's colour.)
    const rail = x.kind === 'rail', bus = x.kind === 'bus', net = rail && wtRailNet(x);
    const ids = wtRideIds(x), pts = wtRidePts(x.route, ids, rail ? (net && net.shapes && net.shapes[x.route]) || [] : bus ? [] : undefined);
    if (pts.length < 2) return;
    all.push(...pts);
    rides.push({ x, pts, cols: rail ? [wtRailColor(x)] : bus ? [wtBusColor(x)] : [...new Set(wtRideLines(x).map((r) => lineInfo(r).color))] });
    for (const id of ids.slice(1, -1)) { const ll = wtStopLL(id); if (ll) dots.push({ id, ll, small: true }); }
  });
  if (!all.length) return false;
  const stops = wtWayStops(trip);
  for (const s of stops) dots.push({ id: s.id, ll: s.ll, small: false, role: s.role });
  // White edges first, then the colours, so no edge covers a line.
  const casing = (pts, w) => L.polyline(pts, { color: '#fff', weight: w + 4, interactive: false }).addTo(map);
  if (leadLine) { casing(leadLine, 4); L.polyline(leadLine, { color: '#555', weight: 4, dashArray: '10 8', interactive: false }).addTo(map); }
  if (boat) { casing(boat, 5); L.polyline(boat, { color: '#c2571b', weight: 5, dashArray: '12 8', interactive: false }).addTo(map); }
  for (const w of walks) L.polyline(w, { color: '#fff', weight: 8, interactive: false }).addTo(map);
  for (const r of rides) casing(r.pts, 6 * r.cols.length);
  for (const w of walks) L.polyline(w, { color: '#1b1b1b', weight: 4, dashArray: '1 8', lineCap: 'round', interactive: false }).addTo(map);
  for (const r of rides) if (r.cols.length === 1) L.polyline(r.pts, { color: r.cols[0], weight: 6, interactive: false }).addTo(map);
  // A ride by either of two lines of different colours (the E or the F): side
  // by side, like lines sharing a track on the subway map (redrawn on zoom).
  const side = L.layerGroup().addTo(map);
  const drawSide = () => {
    side.clearLayers();
    for (const r of rides) if (r.cols.length > 1) r.cols.forEach((c, k) => L.polyline(offsetLine(map, r.pts, (k - (r.cols.length - 1) / 2) * 6), { color: c, weight: 6, interactive: false }).addTo(side));
  };
  // Stops: dots, bigger where you get on, change and get off.
  const marks = dots.map((d) => [d, L.circleMarker(d.ll, d.role === 'dest' ? { radius: 7, weight: 3, color: '#fff', fillColor: '#1b1b1b', fillOpacity: 1, interactive: false }
    : d.role === 'start' ? { radius: 7, weight: 3, color: '#1b1b1b', fillColor: '#e6b751', fillOpacity: 1, interactive: false }
      : { radius: d.small ? 3 : 6, weight: d.small ? 1.5 : 3, color: '#1b1b1b', fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(map)]);
  // Each line's badge halfway along its ride.
  for (const r of rides) L.marker(wtMid(r.pts), { interactive: false, zIndexOffset: 500, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="wt-badge">${wtBul(r.x)}</div>` }) }).addTo(map);
  // Labels: where you are, change and get off (always); the ferry and the way
  // into New York; zoomed in, every stop's name.
  const labels = stops.map((s) => {
    const words = s.html.replace(/<span class="bullet[^>]*>[^<]*<\/span>/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    // (A railroad's pill: its name measured with the words, and its padding, about 12px.)
    const nb = (s.html.match(/class="bullet/g) || []).length + (s.html.match(/class="pl /g) || []).length * 0.6 + (s.html.match(/class="bus-pl/g) || []).length * 0.9;
    return { at: s.ll, stn: wtIsBus(s.id) ? null : s.id, must: true, cls: `wt-l${s.role === 'start' ? ' here' : s.role === 'dest' ? ' wt-dest' : ''}`,
      html: `${s.role === 'start' ? '★ ' : ''}${esc(s.name)}<small>${s.html}</small>`, w: wtLabelW(`${s.role === 'start' ? '★ ' : ''}${s.name}`, words, nb), h: 38 };
  });
  if (boat) labels.push({ at: wtMid(boat), must: true, cls: 'wt-l', html: `Staten Island Ferry<small>free, about 25 min</small>`, w: wtLabelW('Staten Island Ferry', 'free, about 25 min'), h: 38 });
  if (leadLine) labels.push({ at: wtMid(leadLine), must: true, cls: 'wt-l', html: `${esc(trip.lead.paid)}<small>into New York</small>`, w: wtLabelW(trip.lead.paid, 'into New York'), h: 38 });
  const labelLayer = L.layerGroup().addTo(map);
  const keyIds = new Set(stops.map((s) => s.id).filter(Boolean));
  const names = L.layerGroup();
  const named = new Set(stops.map((s) => s.name));
  for (const d of dots) {
    if (!d.small || named.has(wtNm(d.id))) continue;
    named.add(wtNm(d.id));
    L.marker(d.ll, { interactive: true, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="cm-name tap"${zoomAttr(d.id)}><span class="nm">${esc(wtNm(d.id))}</span></div>` }) }).addTo(names);
  }
  stationEntrances(map, [...keyIds].filter((id) => !wtIsRail(id) && !wtIsBus(id))); // (the subway's entrances: a railroad's aren't in the data)
  // (The lines a label shouldn't cover.)
  const lines = [...rides.map((r) => r.pts), ...walks, ...(boat ? [boat] : []), ...(leadLine ? [leadLine] : [])];
  const sync = () => {
    const z = map.getZoom();
    for (const [d, m] of marks) if (d.small) m.setRadius(z < 12 ? 2 : z < 14 ? 3 : 4);
    if (z >= 14) names.addTo(map); else names.remove();
    wtPlaceLabels(map, labelLayer, labels, lines, stops.map((x) => x.ll));
    drawSide();
  };
  // The whole way again, after zooming in.
  const ctl = L.control({ position: 'topright' });
  ctl.onAdd = () => { const d = L.DomUtil.create('div'); d.innerHTML = '<button type="button" class="bus-all">Whole way</button>'; L.DomEvent.disableClickPropagation(d); d.firstChild.onclick = () => wtFit(map, all, true); return d; };
  ctl.addTo(map);
  wtFit(map, all);
  map.on('zoomend', sync);
  sync();
  // (Once the sheet has its size; skipped if this map was replaced meanwhile.)
  setTimeout(() => { if (map !== changeMap || !map._loaded) return; map.invalidateSize(); wtFit(map, all); sync(); }, 60);
  return true;
}
// A label's width on the map: its name and the line under it, each measured
// in its own font (13px bold; 11px, and 19px for each line's bullet), with
// the padding and border. (At first textWidth, the name's guess letter by
// letter, for both: "Start here: walk to the train" came out half as wide
// again as drawn, so a label left of its stop sat well away from it.)
let wtMeasure = null;
function wtLabelW(name, small, nb = 0) {
  try {
    if (!wtMeasure) wtMeasure = document.createElement('canvas').getContext('2d');
    const fam = getComputedStyle(document.body).fontFamily || 'sans-serif';
    wtMeasure.font = `700 13px ${fam}`;
    const a = wtMeasure.measureText(name).width;
    wtMeasure.font = `600 11px ${fam}`;
    const b = wtMeasure.measureText(small).width + nb * 19;
    return Math.ceil(Math.max(a, b)) + 18;
  } catch { return Math.max(textWidth(name), textWidth(small, nb)); }
}
// The view that fits the way, on the map as it's turned (to Manhattan's grid):
// from where its points fall on the screen, not a north-up box around them,
// which leaves a way that runs across the grid small (Times Sq to
// Myrtle-Wyckoff Avs drew in a third of the map).
function wtFit(map, pts, animate) {
  const size = map.getSize();
  if (!size.x || !size.y || !pts.length) return;
  const cp = pts.map((p) => map.latLngToContainerPoint(p));
  const xs = cp.map((p) => p.x), ys = cp.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  // (Room at the sides for the labels.)
  const k = Math.min((size.x - 2 * 46) / Math.max(1, x1 - x0), (size.y - 2 * 40) / Math.max(1, y1 - y0));
  // (Out to zoom 9: Times Sq to Tottenville didn't fit at 10, its end under the map's credits.)
  const z = Math.max(9, Math.min(16.5, Math.floor((map.getZoom() + Math.log2(k)) * 4) / 4));
  const c = map.containerPointToLatLng(L.point((x0 + x1) / 2, (y0 + y1) / 2));
  if (animate) map.flyTo(c, z, { duration: 0.6 }); else map.setView(c, z, { animate: false });
}
// Labels where they cover neither each other nor the way: each tries the
// right, left, below and above its station, then the corners, then beside it
// a row up or down, and takes the first spot that's clear, else the least in
// the way.
function wtPlaceLabels(map, layer, labels, lines, spots) {
  layer.clearLayers();
  const size = map.getSize();
  const segs = [];
  for (const pts of lines) { const cp = pts.map((p) => map.latLngToContainerPoint(p)); for (let i = 0; i < cp.length - 1; i++) segs.push([cp[i], cp[i + 1]]); }
  const dots = spots.map((p) => map.latLngToContainerPoint(p));
  const inR = (q, r) => q.x >= r.x && q.x <= r.x + r.w && q.y >= r.y && q.y <= r.y + r.h;
  // (How much of a stretch of line the label covers, in pixels: the stretch
  // clipped to it, Liang-Barsky. At first each stretch it touched counted one,
  // and a line's track is drawn in many short stretches: a label over a few
  // pixels of a line's bends came out worse than one over another label.)
  const cut = (a, b, r) => {
    let t0 = 0, t1 = 1;
    const dx = b.x - a.x, dy = b.y - a.y;
    for (const [pp, q] of [[-dx, a.x - r.x], [dx, r.x + r.w - a.x], [-dy, a.y - r.y], [dy, r.y + r.h - a.y]]) {
      if (pp === 0) { if (q < 0) return 0; continue; }
      const t = q / pp;
      if (pp < 0) { if (t > t1) return 0; if (t > t0) t0 = t; } else { if (t < t0) return 0; if (t < t1) t1 = t; }
    }
    return (t1 - t0) * Math.hypot(dx, dy);
  };
  // (Nor the map's buttons and credits: a label by the bottom edge hid under
  // "Leaflet | © OpenStreetMap", From an address.)
  const box = map.getContainer().getBoundingClientRect();
  const taken = [...map.getContainer().querySelectorAll('.leaflet-control')].map((c) => { const b = c.getBoundingClientRect(); return { x: b.left - box.left, y: b.top - box.top, w: b.width, h: b.height }; }).filter((r) => r.w && r.h);
  const over = (r, q) => r.x < q.x + q.w && q.x < r.x + r.w && r.y < q.y + q.h && q.y < r.y + r.h;
  for (const lb of labels) {
    const p = map.latLngToContainerPoint(lb.at);
    const w = lb.w, h = lb.h || 26, g = 11;
    let best = null;
    // (Then beside it a row up or down: two stops in one spot, an address
    // and the station by it, each get a label.)
    for (const [dx, dy] of [[g, -h / 2], [-w - g, -h / 2], [-w / 2, g], [-w / 2, -h - g], [g - 4, g - 4], [-w - g + 4, g - 4], [g - 4, -h - g + 4], [-w - g + 4, -h - g + 4],
      [-w - g, -h * 1.5 - 4], [g, -h * 1.5 - 4], [-w - g, h / 2 + 4], [g, h / 2 + 4]]) {
      const r = { x: p.x + dx, y: p.y + dy, w, h };
      const score = (r.x < 4 || r.x + w > size.x - 4 || r.y < 4 || r.y + h > size.y - 4 ? 1000 : 0) + taken.filter((t) => over(r, t)).length * 100
        + dots.filter((q) => inR(q, r)).length * 10 + segs.reduce((n, [a, b]) => n + cut(a, b, r), 0) / 10;
      if (!best || score < best.score) best = { dx, dy, r, score };
      if (!score) break;
    }
    taken.push(best.r);
    const zoom = lb.stn ? zoomAttr(lb.stn) : zoomAt(lb.at);
    L.marker(lb.at, { interactive: true, zIndexOffset: 1000, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="cm-label tap ${lb.cls || ''}"${zoom} style="transform:translate(${best.dx}px,${best.dy}px)">${lb.html}</div>` }) }).addTo(layer);
  }
}
// Under the map: what the lines mean, and the stations to zoom to.
function wtUnderHtml(trip) {
  const ch = trip.chain, ride = ch.find((x) => x.kind === 'ride' || x.kind === 'rail' || x.kind === 'bus');
  const key = [
    ride ? `<li><span class="sw" style="border-color:${esc(ride.kind === 'rail' ? wtRailColor(ride) : ride.kind === 'bus' ? wtBusColor(ride) : lineInfo(ride.route).color)}"></span>Ride, in the line’s colour</li>` : '',
    ch.some((x) => x.kind === 'walk' || x.kind === 'ferry' || (x.walk && wtSN(x.walk.from) !== wtSN(x.walk.to))) || trip.startWalk || trip.endWalk ? '<li><span class="sw walk"></span>Walk</li>' : '',
    ch.some((x) => x.kind === 'ferry') ? '<li><span class="sw boat"></span>Staten Island Ferry</li>' : '',
    trip.lead ? '<li><span class="sw lead"></span>Into New York, drawn straight</li>' : '',
  ].join('');
  const items = wtWayStops(trip).map((s) => ({ name: s.name, attr: s.id && !wtIsRail(s.id) && !wtIsBus(s.id) ? zoomAttr(s.id) : zoomAt(s.ll), tagHtml: s.html, cls: s.role === 'start' ? 'here' : '' }));
  return `<div id="wt-under"><ul class="cm-key wt-key">${key}</ul>${zoomListHtml(items)}</div>`;
}
function wtHideMap() {
  const b = $('chg-map');
  if (b) { b.hidden = true; b.classList.remove('wt-map'); }
  whereMapSig = '';
}
async function wtShowMap(trip, dest) {
  const box = $('chg-map');
  if (!box || whereMapFailed) { wtHideMap(); return; }
  const sig = `${trip.fromPlace ? `${whereFrom}>` : ''}${dest.key}|${wtTripSig(trip)}`;
  box.classList.add('wt-map');
  box.setAttribute('aria-label', wtMapText(trip, dest));
  box.hidden = false;
  if (sig === whereMapSig) return;
  whereMapSig = sig;
  try {
    const [Lf] = await Promise.all([loadLeaflet(), loadSubwayShapes().catch(() => null)]);
    if (!whereShown() || whereMapSig !== sig) return; // another way, or the sheet closed, meanwhile
    if (changeMap) changeMap.remove();
    changeMap = Lf.map(box, nycMap({ zoomSnap: 0.25, scrollWheelZoom: false }));
    Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, className: 'cm-tiles',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Lines: MTA',
    }).addTo(changeMap);
    if (!wtDrawWay(changeMap, trip)) throw new Error('nothing to draw');
  } catch (e) {
    console.warn('Where to map:', e);
    if (whereMapSig === sig) { whereMapFailed = true; wtHideMap(); }
  }
}
// "Show on map": that way on the map, the map in view.
function wtPick(sig) {
  const trip = whereTrips.find((x) => wtTripSig(x) === sig);
  const dest = wtStation(whereKey);
  if (!trip || !dest) return;
  whereSel = sig;
  for (const c of document.querySelectorAll('#chg-below .wt-card')) {
    const b = c.querySelector('[data-wtmap]'), on = !!b && b.dataset.wtmap === sig;
    c.classList.toggle('wt-sel', on);
    if (b) b.setAttribute('aria-pressed', String(on));
  }
  const u = $('wt-under');
  if (u) u.outerHTML = wtUnderHtml(trip);
  wtShowMap(trip, dest);
  if (!$('chg-map').hidden) $('chg-map').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}
function renderWhere() {
  if (!whereShown()) return;
  if (whereFromEdit) { wtFromView(); return; }
  if (!whereKey) { wtSearchView(); return; }
  // (A message instead of ways: no map.)
  const say = (html) => { wtHideMap(); $('chg-below').innerHTML = html; };
  if (subwayNet === undefined || subwayData === undefined) { loadSubwayNet(); loadSubwayData(); say('<p class="cm-live">Loading the subway’s timetable…</p>'); return; }
  if (!subwayNet || !subwayData) { say('<p class="cm-live">The subway’s timetable didn’t load. Check your connection and try again.</p>'); return; }
  const dest = wtStation(whereKey);
  if (!dest) { whereKey = null; $('chg-top').innerHTML = ''; wtSearchView(); return; }
  if (whereFrom && !wtFromSt()) whereFrom = null; // (a station no longer listed)
  const f = wtFromSt();
  const nowS = Date.now() / 1000;
  $('chg-top').innerHTML = `${wtFromRowHtml()}<div class="wt-to"><span class="wt-to-k">To</span><span class="wt-to-n"><b>${dest.place ? WT_PIN : ''}${esc(dest.name)}</b>${dest.place ? '' : `<span class="wt-ln">${dest.rail ? wtRailPill(dest.rail, dest.co) : wtBullets(dest.lines)}</span>`}<small>${esc(wtBoroName(dest))}</small></span>${wtBoardLink(dest)}<button type="button" class="wt-change" data-wt-search aria-label="Change destination">Change</button></div>`;
  // An address at either end: a walk when it's close (about, from the distance), else the ways and the walk beside them.
  const placeWalk = (dest.place || (f && f.place)) ? wtPlaceWalk(f, dest) : null;
  let walkBy = null; // (a railroad station a longer walk away: the ways, and the walk beside them)
  // (The MTA's bus routes, loaded the first time a way is asked for: to and
  // from an address, and between two stations; and the notices for the ways.)
  if (wtBus === undefined) wtLoadBus();
  wtLoadNotes();
  if (dest.place || (f && f.place)) {
    // No station within a walk: a bus to one (or from one), if a stop's close
    // enough; else it says so.
    const which = dest.place && !dest.ids.length ? dest : f && f.place && !f.ids.length ? f : null;
    if (which) {
      if (wtBus === undefined) { say(`<p class="cm-live">Looking for buses near ${esc(which.name)}…</p>`); return; }
      const byBus = wtBus && ((wtBusOpts(which, which === dest) || new Map()).size || (dest.place && f && f.place && wtBusDirect(f, dest).length));
      if (!byBus) {
        say(`<p class="cm-live">No subway, Staten Island Railway, PATH or railroad station is within a ${WT_PLACE_WALK}-minute walk of ${esc(which.name)}${wtBus ? `, and no bus ${which === dest ? 'from' : 'to'} one stops within ${wtA(WT_BUS_WALK)} ${WT_BUS_WALK}-minute walk` : ''}.${wtBus === null ? ' The MTA’s bus routes didn’t load, so buses aren’t included.' : ''}</p>`);
        return;
      }
    }
    if (placeWalk != null && placeWalk <= 8) { say(`<p class="cm-live">${esc(dest.name)} is about ${wtA(placeWalk)} ${placeWalk}-min walk from ${f ? esc(f.name) : 'this board’s station'}: no train needed.</p>`); return; }
  } else {
    // (This board's own railroad station too: Penn Station's LIRR from Penn's board.)
    if ([...wtStartIds(), ...(f ? [] : wtRailHere())].some((id) => dest.ids.includes(id))) { say(`<p class="cm-live">${esc(dest.name)} is ${f ? 'where this trip starts' : 'this board’s station: you’re here'}.</p>`); return; }
    const walk = wtWalkFrom(dest, true, WT_RAIL_NO_TRAIN);
    if (walk) {
      const m = Math.max(1, Math.round(walk[1]));
      say(walk[2] ? `<p class="cm-live">${esc(dest.name)} is about ${wtA(m)} ${m}-min walk from ${f ? '' : 'this board’s station, '}${esc(wtSN(walk[0]))}: no train needed.</p>`
        : `<p class="cm-live">${esc(dest.name)} is ${wtA(m)} ${m}-min walk from ${f ? '' : 'this board’s station, '}${esc(wtSN(walk[0]))}: the MTA’s time to change between them, no train needed.</p>`);
      return;
    }
    walkBy = wtWalkFrom(dest, true);
  }
  const nj = !f && typeof NJ_HUB !== 'undefined' && NJ_HUB;
  const ctx = wtCtx(nowS, true);
  if (!f && !(HUB.stations || []).length && !nj && !ctx.railHere.size) {
    // (A railroad's board with no subway, Elmont's: its own trains, once its timetable is in.)
    if ((HUB.rails || []).some((rr) => WT_RR[rr] && typeof ttOf === 'function' && ttOf(rr) === undefined)) { wtRailLoad(); say('<p class="cm-live">Loading the railroad’s timetable…</p>'); return; }
    say(`<p class="cm-live">Trips from ${esc(HUB.short || HUB.name)} start once you’re on the subway: take the LIRR to Jamaica or Penn Station, then Where to on that board. Or change From, above, to the station you’re starting from.</p>`);
    return;
  }
  // (From a station picked under From: its live trains first, a moment. A
  // railroad station's: its timetable, nothing to wait for.)
  const fl = f && !f.rail && wtFromLive(f);
  if (f && !f.rail && !fl) { say(`<p class="cm-live">Getting the live times ${f.place ? 'near' : 'at'} ${esc(f.name)}…</p>`); return; }
  const trips = wtTrips(dest, nowS, ctx);
  const rails = new Set(trips.flatMap((x) => x.chain.filter((c) => c.kind === 'rail').map((c) => c.rr)));
  // (Step-free mode: a railroad station its timetable doesn't mark step-free
  // is left out; NJ Transit's timetable doesn't say for any. PATH's: those its
  // accessibility page lists.)
  const sfNote = !(stepFree && subwayAda) ? ''
    : dest.rail ? (wtRailStepFree(dest.ids[0]) ? '' : `<p class="air-note wt-sf">${SF_ICON} ${dest.rail === 'njt' ? `NJ Transit’s timetable doesn’t say which of its stations are step-free, so step-free mode leaves its trains out.`
      : dest.rail === 'path' ? `${esc(dest.name)} isn’t one of PATH’s elevator-accessible stations (PATH).`
      : wtByCo(dest.rail) ? `${dest.rail === 'coach' ? 'The bus companies’ timetables don’t say which of their buses and stops' : dest.rail === 'boat' ? 'The ferries’ timetables don’t say which of their boats and piers' : 'NJ Transit’s bus timetable doesn’t say which of its buses and stops'} are step-free, so step-free mode leaves them out.` : `${esc(dest.name)} isn’t marked step-free in the ${esc(WT_RR[dest.rail].name)} timetable.`}</p>`)
      : !dest.place && dest.ids.every((id) => adaOf(id) && adaOf(id).none) ? `<p class="air-note wt-sf">${SF_ICON} ${esc(dest.name)} isn’t step-free (MTA): no elevator or ramp to its platforms.</p>` : '';
  const priced = trips.filter((x) => x.fare != null);
  const fares = new Set(priced.map((x) => x.fare));
  if (whereSort === 'cheap' && fares.size > 1) trips.sort((a, b) => (a.fare ?? Infinity) - (b.fare ?? Infinity) || a.at - b.at);
  const fastest = trips.reduce((a, b) => (!a || b.at < a.at ? b : a), null);
  const cheapest = fares.size > 1 ? priced.reduce((a, b) => (b.fare < a.fare || (b.fare === a.fare && b.at < a.at) ? b : a)) : null;
  const fewest = trips.length > 1 ? trips.reduce((a, b) => (b.changes < a.changes || (b.changes === a.changes && b.at < a.at) ? b : a)) : null;
  // Fastest and cheapest (owner, Dec 15): a choice when the fares differ (PATH
  // or NJ Transit into New York); else the ways are fastest first, one fare.
  if (fares.size > 1) $('chg-top').insertAdjacentHTML('beforeend', `<div class="air-sort" role="group" aria-label="Sort"><span>Sort by</span><button type="button" data-wtsort="fast" aria-pressed="${whereSort === 'fast'}">Fastest</button><button type="button" data-wtsort="cheap" aria-pressed="${whereSort === 'cheap'}">Cheapest</button></div>`);
  else if (trips.length > 1 && fares.size === 1 && priced.length === trips.length) $('chg-top').insertAdjacentHTML('beforeend', `<p class="wt-same">Fastest first. Every way here costs the same: ${money([...fares][0])} one way.</p>`);
  // The way on the map: the one picked, else the first listed.
  const sel = trips.find((x) => wtTripSig(x) === whereSel) || trips[0];
  whereTrips = trips;
  const mapBtn = (x) => (trips.length > 1 ? `<button type="button" class="wt-mapbtn" data-wtmap="${esc(wtTripSig(x))}" aria-pressed="${x === sel}">Show on map</button>` : '');
  const card = (x) => `<div class="opt-card wt-card${x === sel && trips.length > 1 ? ' wt-sel' : ''}"><div class="top"><span>${x === fastest ? '<span class="tagx tag-fast">Fastest</span>' : ''}${x === cheapest ? '<span class="tagx tag-cheap">Cheapest</span>' : ''}${x === fewest && x !== fastest ? `<span class="tagx tag-few">${x.changes ? 'Fewer changes' : 'No change'}</span>` : ''}${x.live ? '<span class="tagx tag-live">Live</span>' : '<span class="tagx tag-sched">Timetable</span>'}</span><span class="t">${minsText(Math.max(1, Math.round((x.at - nowS) / 60)))}</span></div>
    ${wtLegsHtml(x)}${wtNotesHtml(x)}<div class="wt-foot"><div class="air-fare">${esc(x.fareText)} · ${x.changes ? `${x.changes} change${x.changes === 1 ? '' : 's'}` : 'no change'}</div>${mapBtn(x)}</div></div>`;
  const shown = new Set([...trips.flatMap((x) => x.chain.filter((c) => c.kind === 'ride').map((c) => c.route)), ...dest.lines]);
  const off = [...netClosed().keys()].filter((r) => shown.has(r));
  const note = off.length ? `The ${off.map((r) => lineName(r)).join(' and the ')} ${off.length === 1 ? 'isn’t' : 'aren’t'} stopping at some stations now (this board’s service notices): these ways leave those out. ` : '';
  const none = nj && !wtStarts(nowS).length ? 'No train into New York is listed right now.'
    : `No ${ctx.rail ? '' : 'subway '}trip there found from ${esc(wtFromName())} right now${stepFree && subwayAda ? ' that’s step-free all the way' : ''}. Lines may not be running at this hour, or not to there.`;
  const firstNote = nj ? 'Into New York: live from this board. ' : !f ? 'First train: live from this board where marked live. '
    : f.rail ? `From ${esc(f.name)}: the timetables, no live times. `
      : f.place && !f.ids.length ? '' // (no station near it: a bus first, then the timetable)
      : fl.ok ? `First train: live from the MTA’s feed ${f.place ? 'near' : 'at'} ${esc(f.name)} where marked live. ` : `First train: the MTA’s live times ${f.place ? 'near' : 'at'} ${esc(f.name)} didn’t load, so it’s from the timetable too. `;
  // (Walks to and from an address: from the distance, about.)
  const walkNote = dest.place || (f && f.place) ? 'Walks to and from an address are worked out from the distance (about): allow longer. ' : '';
  // (The railroads in these ways: their timetables, this board's own trains
  // live; the walks to and from them, about; the fares TrainTime gives.)
  // (PATH: its timetable, its live times at this board's PATH station, its fare.)
  const and = (a) => (a.length < 3 ? a.join(' and ') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
  const rrs = [...rails].filter((rr) => rr !== 'path' && !wtByCo(rr)), pathIn = rails.has('path');
  // (The bus companies: their own timetables, no live times or fares.)
  const cos = [...new Set(trips.flatMap((x) => x.chain.filter((c) => c.kind === 'rail' && wtByCo(c.rr)).map((c) => c.co || WT_RR[c.rr].name)))];
  const coachNote = cos.length ? `${and(cos)}: ${cos.length > 1 ? 'their own timetables' : 'its own timetable'}, no live times; fares aren’t shown (they aren’t in ${cos.length > 1 ? 'the timetables' : 'the timetable'}). Walks to and from a ${trips.some((x) => x.chain.some((c) => c.rr === 'boat')) ? 'stop or pier' : 'stop'} are worked out from the distance (about). ` : '';
  const priceable = rrs.filter((rr) => rr !== 'njt' && rr !== 'amtrak');
  const amtrakNote = rails.has('amtrak') ? 'Amtrak: every ticket is for one train, bought before you board; its fares vary by train and aren’t shown. ' : '';
  const railNote = !(rrs.length || pathIn) ? '' : amtrakNote + (rrs.length ? `Railroad trains: ${and(rrs.map((rr) => WT_RR[rr].poss))} timetable${rrs.length > 1 ? 's' : ''}${[...ctx.railHere].some((id) => wtRailOf(id).rr !== 'path') ? ', this board’s own trains live where marked' : ''}. ` : '')
    + (pathIn ? `PATH trains: PATH’s timetable${ctx.pathLive ? ', PATH’s live times where marked' : ''}; ${money(FARES.path)} a ride, changes between PATH trains free. ` : '')
    + `Walks to and from a ${rrs.length && pathIn ? 'railroad or PATH' : rrs.length ? 'railroad' : 'PATH'} station are worked out from the distance (about). `
    + (!rrs.length ? '' : `${priceable.length ? `${wtCap(and(priceable.map((rr) => WT_RR[rr].poss)))} fares from TrainTime, or the MTA’s fare charts (January 2026, the New Haven Line’s Connecticut fares July 2026) when it doesn’t answer${rails.has('njt') ? '; ' : '. '}` : ''}${rails.has('njt') ? `NJ Transit’s from its rail rider guides (fares from July 1, 2026), where they price the trip. ` : ''}`);
  // (Buses: the MTA's timetable, Bus Time's next bus where it's in; the walks to and from a stop, about.)
  const buses = trips.flatMap((x) => x.chain.filter((c) => c.kind === 'bus'));
  const busNote = buses.length ? `Buses: the MTA’s bus timetable, the usual wait for how often each route runs at that hour, live from MTA Bus Time where marked live${buses.some((c) => wtBusExp(c.route)) ? `; an express bus is ${money(FARES.expressBus)}, and from the subway or a local bus the difference (the MTA’s fare tariff)` : ''}. Walks to and from a bus stop are worked out from the distance (about). ` : '';
  // (The notices checked: the buses', the railroads' and PATH's, once read.)
  const notesNote = !ctx.rail ? '' : wtNotes ? 'The MTA’s bus, LIRR and Metro-North notices and PATH’s are checked: a way shows those in effect for it; a cancelled train or a closed bus stop isn’t used. ' : 'The buses’ and railroads’ service notices haven’t loaded yet. ';
  const make = wtRouteHref(trips, dest);
  // (From an address or a railroad station, the board made is the subway
  // station's the first way starts at.)
  const makeFrom = make && f && (f.place || f.rail) ? stationName(new URLSearchParams(make.split('?')[1]).get('s')) : wtFromName();
  const orWalk = placeWalk != null && placeWalk <= WT_PLACE_WALK ? `<p class="wt-same">Or walk: about ${placeWalk} min.</p>`
    : walkBy ? `<p class="wt-same">Or walk from ${esc(wtSN(walkBy[0]))}: about ${Math.max(1, Math.round(walkBy[1]))} min.</p>` : '';
  $('chg-below').innerHTML = sfNote + orWalk + (trips.length ? wtUnderHtml(sel) + trips.map(card).join('') : `<p class="cm-live">${none}</p>`)
    + (make ? `<p class="wt-make"><a class="wt-make-a" href="${esc(make)}">Make this a board</a><small>${esc(makeFrom)} to ${esc(dest.name)}: the trains there and at each change, with these ways, live.</small></p>` : '')
    + `<p class="cm-live">${note}${firstNote}${walkNote}${busNote}${railNote}${coachNote}${notesNote}Later trains (~): the MTA’s timetable, the usual wait for how often each line runs at this hour, and the MTA’s time to change; other lines’ service changes aren’t checked here. Fares from the MTA. Check before you travel.</p>`;
  if (sel) wtShowMap(sel, dest); else wtHideMap();
  // (Bus Time's next buses where the ways shown get on one: then these ways again.)
  if (buses.length) wtBusAsk(buses.map((c) => String(wtBus.code[c.a])));
}
// The notices for a way, under its steps (wtTripNotes).
function wtNotesHtml(trip) {
  const ns = wtTripNotes(trip);
  // (The notice's own map, the MTA's, where it links one: a new tab.)
  const map = (n) => (n.map ? ` ${noteMapLink(n)}` : '');
  return ns.length ? `<ul class="wt-notes" aria-label="Service notices for this way">${ns.map((n) => `<li><span class="wt-note-who">${n.who}</span> ${esc(n.text)}${map(n)}</li>`).join('')}</ul>` : '';
}
// Searching: the box, then what matches (or the last places picked).
function wtSearchView(focus) {
  wtHideMap();
  if (!$('wt-q')) {
    $('chg-top').innerHTML = `${wtFromRowHtml()}<div class="wt-search"><input id="wt-q" class="wt-q" type="search" autocomplete="off" spellcheck="false" enterkeyhint="go" placeholder="A station or an address" aria-label="Where to: a station or an address"></div>`;
    $('wt-q').addEventListener('input', () => wtResults());
    $('wt-q').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const b = document.querySelector('#wt-results [data-wt]');
      if (b) { e.preventDefault(); b.click(); }
    });
  }
  wtResults();
  if (focus) setTimeout(() => { const q = $('wt-q'); if (q) q.focus(); }, 30);
}
// Choosing where from: the box (and Cancel), then this board and what matches
// (or the last places picked).
function wtFromView(focus) {
  wtHideMap();
  if (!$('wt-fq')) {
    $('chg-top').innerHTML = '<div class="wt-search wt-fsearch"><input id="wt-fq" class="wt-q" type="search" autocomplete="off" spellcheck="false" enterkeyhint="go" placeholder="Where you’re starting: a station or an address" aria-label="From: a station or an address"><button type="button" class="wt-change" data-wt-from-cancel>Cancel</button></div>';
    $('wt-fq').addEventListener('input', () => wtResults());
    $('wt-fq').addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const b = document.querySelector('#chg-below [data-wt-from]');
      if (b) { e.preventDefault(); b.click(); }
    });
  }
  wtResults();
  if (focus) setTimeout(() => { const q = $('wt-fq'); if (q) q.focus(); }, 30);
}
function wtResults() {
  if (!whereShown() || (whereKey && !whereFromEdit)) return;
  const from = whereFromEdit;
  const q = ($(from ? 'wt-fq' : 'wt-q') || {}).value || '';
  const attr = from ? 'data-wt-from' : 'data-wt';
  const row = (e) => (e.place ? `<li><button type="button" class="wt-res wt-place" ${attr}="${esc(e.key)}"><span class="wt-nm"><b>${WT_PIN}${esc(e.name)}</b><small>Address</small></span><small class="wt-boro">${esc(wtBoroName(e))}</small></button></li>`
    : `<li><button type="button" class="wt-res" ${attr}="${esc(e.key)}"><span class="wt-nm"><b>${esc(e.name)}</b>${e.names.length > 1 ? `<small>also ${esc(e.names.slice(1).join(', '))}</small>` : ''}</span><span class="wt-ln">${e.rail ? wtRailPill(e.rail, e.co) : wtBullets(e.lines)}</span><small class="wt-boro">${esc(WT_BORO[e.boro] || '')}</small></button></li>`);
  let html;
  if (!wtStationList()) {
    loadSubwayNet(); loadSubwayData();
    html = subwayNet === null ? '<p class="cm-live" id="wt-results">The subway’s stations didn’t load. Check your connection and try again.</p>' : '<p class="cm-live" id="wt-results">Loading the subway’s stations…</p>';
  } else if (q.trim()) {
    const hits = wtSearch(q), geo = wtGeo(q), failed = wtGeoFailed(q);
    const places = (geo || []).map((p) => wtPlace(p.key)).filter(Boolean);
    html = `<div id="wt-results">${hits.length ? `<ul class="wt-list">${hits.map(row).join('')}</ul>` : ''}`
      + (places.length ? `<h3 class="wt-h">Addresses</h3><ul class="wt-list wt-places">${places.map(row).join('')}</ul>` : '')
      + (hits.length || places.length ? '' : geo === null ? '<p class="cm-live">Looking for that address…</p>'
        : `<p class="cm-live">No station${failed ? '' : ' or address'} by that name. Try part of a station’s name (“Bedford”, “86”, “Atlantic”) or a street address (“350 5th Ave”).</p>`)
      + (failed ? '<p class="cm-live wt-geo-off">Addresses can’t be looked up right now (NYC GeoSearch didn’t answer): stations only.</p>' : '')
      + '</div>';
  } else {
    const rec = wtRecent().map(wtStation).filter(Boolean);
    // (Choosing where from: this board first, to go back to it.)
    // (And where you are now, from the phone's location, Dec 25: wtLocate.)
    const loc = from && navigator.geolocation ? `<li><button type="button" class="wt-res wt-place" data-wt-locate=""${wtLocating ? ' aria-busy="true"' : ''}><span class="wt-nm"><b>${WT_PIN}Where I am now</b><small>${wtLocating ? 'Finding where you are…' : 'Uses your location; it stays on this device'}</small></span></button></li>` : '';
    const here = from ? `<ul class="wt-list wt-here"><li><button type="button" class="wt-res" data-wt-from=""><span class="wt-nm"><b>${esc(HUB.short || HUB.name)}</b><small>This board</small></span></button></li>${loc}</ul>${wtLocateSay ? `<p class="cm-live wt-loc-say" role="status">${esc(wtLocateSay)}</p>` : ''}` : '';
    html = here + (rec.length ? `<h3 class="wt-h">Recent</h3><ul class="wt-list" id="wt-results">${rec.map(row).join('')}</ul>`
      : `<p class="cm-live" id="wt-results">${from ? 'Or any of the 496 subway and Staten Island Railway stations, a LIRR, Metro-North, NJ Transit or PATH station, or a New York City address, with the MTA’s live times for the subway’s first train from there.'
        : `Any of the 496 subway and Staten Island Railway stations, a LIRR, Metro-North, NJ Transit or PATH station, or a New York City address. The ways there start ${whereFrom ? `at ${esc(wtFromName())}, with the MTA’s live times` : 'here, with this board’s live times'} for the first train.`}</p>`);
  }
  $('chg-below').innerHTML = html;
}
// Starting from where you are now (owner's plan, Dec 25: "start from where I
// am now"): the phone's location, once, as a place (wtPlace, the same as an
// address: the closest stations within a 20-minute walk, each with its walk).
// Outside New York City, where places aren't worked out, the closest station
// listed within that walk (a railroad's in New Jersey or up the Hudson…).
// Nothing is sent anywhere, and it isn't kept among the recent places.
let wtLocating = false, wtLocateSay = '';
function wtLocate() {
  if (wtLocating) return;
  wtLocating = true; wtLocateSay = ''; wtResults();
  const done = (say) => { wtLocating = false; wtLocateSay = say || ''; };
  navigator.geolocation.getCurrentPosition((pos) => {
    const ll = [pos.coords.latitude, pos.coords.longitude];
    let key = null;
    if (wtInCity(ll)) key = wtPlaceKey(ll, '', 'Where you are');
    else {
      let best = null;
      for (const e of [...(wtStationList() || []), ...wtRailList()]) for (const id of e.ids) {
        const sl = wtStopLL(id), m = sl ? walkMin(ll, sl) : Infinity;
        if (m <= WT_PLACE_WALK && (!best || m < best.m)) best = { key: e.key, m };
      }
      if (best) key = best.key;
    }
    if (!key || !wtStation(key)) { done('There’s no station listed within a 20-minute walk of where you are. Type a station or a New York City address instead.'); if (whereShown() && whereFromEdit) wtResults(); return; }
    done();
    if (!whereShown() || !whereFromEdit) return;
    whereFrom = key; whereFromEdit = false; whereSel = null;
    $('chg-top').innerHTML = '';
    renderWhere(); $('change').querySelector('.cm-body').scrollTop = 0;
    setTimeout(() => { const el = whereKey ? document.querySelector('[data-wt-from-edit]') : $('wt-q'); if (el && whereShown()) el.focus(); }, 30);
  }, (err) => {
    done(err && err.code === 1 ? 'Location is off for this site. Turn it on in your browser’s settings, or type where you’re starting.' : 'Couldn’t find where you are. Try again, or type where you’re starting.');
    if (whereShown() && whereFromEdit) wtResults();
  }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
}
function openWhere() {
  changeOpen = { id: 'where' };
  loadSubwayNet(); loadSubwayData(); loadSiFerry(); wtRailLoad();
  if (typeof sifLoading !== 'undefined' && sifLoading) sifLoading.then(() => renderWhere());
  if (stepFree) loadAda().then(() => renderWhere());
  if (typeof NJ_HUB !== 'undefined' && NJ_HUB && typeof njHubAirportLoad === 'function') njHubAirportLoad();
  whereSel = null; whereMapFailed = false;
  wtHideMap();
  $('chg-kind').textContent = `Trip planner · ${HUB.short || HUB.name}`;
  $('chg-h').textContent = 'Where to?';
  $('chg-top').innerHTML = '';
  whereKey = null; whereFrom = null; whereFromEdit = false;
  openSheet();
  renderWhere();
  setTimeout(() => { const q = $('wt-q'); if (q && whereShown() && !whereKey) q.focus(); }, 60);
}
document.addEventListener('click', (e) => {
  if (!whereShown()) return;
  const pick = e.target.closest('[data-wt]');
  if (pick) { whereKey = pick.dataset.wt; whereSel = null; wtRemember(whereKey); renderWhere(); $('change').querySelector('.cm-body').scrollTop = 0; return; }
  if (e.target.closest('[data-wt-search]')) { whereKey = null; whereSel = null; $('chg-top').innerHTML = ''; wtSearchView(true); return; }
  // From: Change, a station (or this board) picked, Cancel. Then the ways, or
  // the search for where to when there's none yet.
  const from = e.target.closest('[data-wt-from]');
  // (Then the focus: on where to's box when there's no where to yet, else on From's Change; Cancel, back on Change.)
  const after = (change) => setTimeout(() => { const el = change || whereKey ? document.querySelector('[data-wt-from-edit]') : $('wt-q'); if (el && whereShown()) el.focus(); }, 30);
  if (from) {
    whereFrom = from.dataset.wtFrom || null; whereFromEdit = false; whereSel = null;
    if (whereFrom) wtRemember(whereFrom);
    $('chg-top').innerHTML = '';
    renderWhere(); $('change').querySelector('.cm-body').scrollTop = 0; after();
    return;
  }
  if (e.target.closest('[data-wt-locate]')) { wtLocate(); return; }
  if (e.target.closest('[data-wt-from-edit]')) { wtLocateSay = ''; whereFromEdit = true; $('chg-top').innerHTML = ''; wtFromView(true); return; }
  if (e.target.closest('[data-wt-from-cancel]')) { whereFromEdit = false; $('chg-top').innerHTML = ''; renderWhere(); after(true); return; }
  const m = e.target.closest('[data-wtmap]');
  if (m) { wtPick(m.dataset.wtmap); return; }
  const s = e.target.closest('[data-wtsort]');
  if (s) { whereSort = s.dataset.wtsort; renderWhere(); }
});
// "Where to?" beside "To the airport", on every board.
(function () {
  const bar = document.querySelector('.trip-bar');
  if (!bar || document.getElementById('where-btn')) return;
  const b = document.createElement('button');
  b.type = 'button'; b.id = 'where-btn'; b.setAttribute('aria-haspopup', 'dialog');
  b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" fill="currentColor"/></svg>Where to?';
  b.addEventListener('click', () => openWhere());
  const air = document.getElementById('to-airport');
  if (air) air.before(b); else bar.prepend(b);
})();
// Closed: the sheet's map as the other maps use it.
(function () {
  const d = document.getElementById('change');
  if (d) d.addEventListener('close', () => { whereMapSig = ''; whereTrips = []; const b = $('chg-map'); b.classList.remove('wt-map'); if (WT_MAP_LABEL) b.setAttribute('aria-label', WT_MAP_LABEL); });
})();
// Kept current while open (the board's live times move on).
setInterval(() => { if (whereShown() && whereKey && !whereFromEdit) renderWhere(); }, 30000);
