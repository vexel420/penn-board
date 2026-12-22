// Part of the board engine (was docs/app.js; split Dec 1, owner: "make changes safer").
// Each hub's part of the airport helper (airport.js has the shared part).
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// ---------- airport helper: Penn's part (owner, Nov 24-25) ----------
// The screen, fares, airport buses, the Newark Airport Express, Islip and
// Stewart are shared with the other hubs in airport.js; Penn's own routes are here.
const PENN_AIR = {
  id: 'nyp', from: 'Penn Station', buses: 'airport-buses.json',
  ewrFrom: 'days', ewrWalk: 10, ewrWalkText: 'Walk up 8 Av to Port Authority (41 St), or the A, C or E one stop', ewrStop: 'Port Authority Bus Terminal',
  toPabt: 10, toPabtText: 'Walk up 8 Av to Port Authority (41 St), or the A, C or E one stop',
  toGct: 15, toGctText: () => `${lineName('2')} or ${lineName('3')} to Times Sq, then the ${lineName('S')} or ${lineName('7')} to Grand Central`,
};
function pennAirportLoad() { loadLirrTT(); loadNjtStop(NEWARK_PENN_62_STOP); loadSubwayGuide(); loadPathFeed(); }
// The next live departures from Penn that call at a station (railroads).
function railTo(carriers, stop, nowS) {
  return ((board && board.departures) || []).filter((r) => carriers.includes(r.carrier) && r.tone !== 'stop' && r.tone !== 'departed' && !r.departed
    && (r.leaves ?? r.time) >= nowS + 60 && (r.via || []).concat(r.place).some((v) => new RegExp(`^${stop}\\b`, 'i').test(v)))
    .sort((a, b) => (a.leaves ?? a.time) - (b.leaves ?? b.time));
}
// The next live subway trains from Penn (8 Av) whose stops include one.
function subwayTo(route, stopId, nowS) {
  return ((board && board.subway) || []).filter((g) => g.route === route && g.trains[0] && g.trains[0].stops[0] === 'A28')
    .flatMap((g) => g.trains).filter((t) => t.time >= nowS + 60 && (t.stops || []).includes(stopId)).sort((a, b) => a.time - b.time);
}
const subRide = (key, fallback) => { const r = subwayGuide && subwayGuide.rides && subwayGuide.rides[key]; return (r && (nyNow().mins < 5 * 60 ? r.night : r.day)) || fallback; };
// The next train on a subway route from one Penn station that reaches a station.
function subwayFromTo(route, from, to, nowS) {
  return ((board && board.subway) || []).filter((g) => g.route === route && g.trains[0] && g.trains[0].stops && g.trains[0].stops[0] === from)
    .flatMap((g) => g.trains).filter((t) => t.time >= nowS + 60 && (t.stops || []).includes(to)).sort((a, b) => a.time - b.time)[0];
}
// When a live LIRR train from Penn reaches a station, by the timetable (else null).
function lirrArrivalAt(r, station) {
  if (typeof lirrTT === 'undefined' || !lirrTT || !lirrData) return null;
  const id = Object.keys(lirrData.stops).find((k) => normName2(lirrData.stops[k][0]) === normName2(station));
  const trip = lirrTripsNear().find((x) => x.train === trainNo(r.train));
  const at = trip && trip.calls.find(([sid]) => sid === id);
  const penn = trip && trip.calls.find(([sid]) => sid === ttFrom(lirrTT));
  return at && penn ? at[1] + ((r.leaves ?? r.time) - penn[1]) : null;
}
// The Q70 and the M60 where the rail-and-bus ways to LaGuardia meet them
// (docs/airport-bus-legs.json, scripts/build-airport-buses.py): by day about
// every `gap` min, the wait half that; at night (9 PM to 6 AM, by when you reach
// the stop) the timetable's next bus, and no way at all when none leaves within
// the hour. The ride to your terminal is the timetable's. (Dec 15: these said
// "about every 10 min" at any hour; the Q70 runs about every 20 min at night,
// the M60 about every 30 between 1 and 3 AM.)
const Q70_WOODSIDE = 'Q70-SBS|553332', Q70_74ST = 'Q70-SBS|551576', M60_LEX = 'M60-SBS|405421';
let airLegBuses;          // undefined: not loaded; null: couldn't load
let airLegBusesLoading = null;
const loadAirLegBuses = () => airLegBusesLoading || (airLegBusesLoading = fetch('airport-bus-legs.json').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => { airLegBuses = d; if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport(); }));
// The bus `key` for someone at its stop at `ready` (epoch s): { at, text, ride }
// (ride: to the LaGuardia terminal picked, else the nearer; `ride` if unknown),
// or null: none within the hour, or the timetable not in yet (drawn again when
// it is). If it can't load: by day the bus's usual gap, at night no way to say.
function legBus(key, ready, ride) {
  loadAirLegBuses();
  if (airLegBuses === undefined) return null;
  const p = airLegBuses && airLegBuses[key];
  if (!p) {
    const m = nyDayAt(ready).mins, gap = /^M60/.test(key) ? 5 : 7;
    return m < 360 || m >= 1260 ? null : { at: ready + Math.round(gap / 2) * 60, text: `about every ${gap} min`, ride };
  }
  const s = lateBusAt(p, ready);
  if (s === null) return null;
  const to = p.to || {}, mine = typeof lgaTerminal === 'string' ? to[`Terminal ${lgaTerminal}`] : undefined;
  const r = mine ?? Math.min(...Object.values(to));
  return { at: s || ready + Math.round(p.gap / 2) * 60, text: s ? 'by the timetable' : `about every ${p.gap} min`, ride: Number.isFinite(r) ? r : ride };
}
// How often it runs, for a guide with no clock times (St. George): by day, and
// late at night (the timetable's usual gap between 9 PM and 6 AM on a weekday).
function legEvery(key) {
  loadAirLegBuses();
  const p = airLegBuses && airLegBuses[key];
  if (!p) return 'less often late at night';
  const n = ((p.late && p.late.weekday) || []).filter((m) => m >= 1260 || m < 360).sort((a, b) => a - b);
  const g = n.slice(1).map((m, i) => m - n[i]).filter((d) => d > 0 && d < 120).sort((a, b) => a - b);
  const night = g.length ? g[Math.floor(g.length / 2)] : null;
  return `about every ${p.gap} min${night && night > p.gap ? `, every ${night} late at night` : ''}`;
}
const q70Leg = (q, from) => `${airPl('Q70 LaGuardia Link', 'p-sbs')} (free)${from ? ` from ${from}` : ''}, ${q.text}`;
// Penn's own routes (JFK, LaGuardia, Newark); airport.js adds the shared ones.
function pennAirportOptions(code, nowS) {
  const o = [];
  const lirrFare = (r) => (r.fare === 'peak' ? FARES.cityPeak : FARES.cityOff);
  if (code === 'JFK') {
    const l = railTo(['lirr'], 'Jamaica', nowS)[0];
    if (l) { const dep = l.leaves ?? l.time, at = dep + (AIR_MIN.lirrJamaica + AIR_MIN.change + AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60;
      o.push({ at, fare: lirrFare(l) + FARES.airtrainJfk, legs: [[dep, `${airPl('LIRR', 'p-lirr')} to Jamaica${l.track ? `, track ${esc(l.track)}` : ''}`], [dep + (AIR_MIN.lirrJamaica + AIR_MIN.change) * 60, `${airPl('AirTrain', 'p-air')} to your terminal`]] }); }
    const e = subwayTo('E', 'G06', nowS)[0];
    if (e) { const ride = subRide('E|A28|G06', 35); const at = e.time + (ride + AIR_MIN.change + AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60;
      o.push({ at, fare: FARES.subway + FARES.airtrainJfk, legs: [[e.time, `${lineName('E')} to Sutphin Blvd-Archer Av-JFK`], [e.time + (ride + AIR_MIN.change) * 60, `${airPl('AirTrain', 'p-air')} to your terminal`]] }); }
    const a = subwayTo('A', 'H03', nowS)[0];
    if (a) { const ride = subRide('A|A28|H03', 46); const at = a.time + (ride + AIR_MIN.change + AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60;
      o.push({ at, fare: FARES.subway + FARES.airtrainJfk, legs: [[a.time, `${lineName('A')} to Howard Beach-JFK`], [a.time + (ride + AIR_MIN.change) * 60, `${airPl('AirTrain', 'p-air')} to your terminal`]] }); }
  } else if (code === 'LGA') {
    const l = railTo(['lirr'], 'Woodside', nowS)[0];
    const q = l && legBus(Q70_WOODSIDE, (l.leaves ?? l.time) + (AIR_MIN.lirrWoodside + AIR_MIN.change) * 60, AIR_MIN.q70FromWoodside);
    if (q) { const dep = l.leaves ?? l.time;
      o.push({ at: q.at + q.ride * 60, fare: lirrFare(l), legs: [[dep, `${airPl('LIRR', 'p-lirr')} to Woodside${l.track ? `, track ${esc(l.track)}` : ''}`], [q.at, q70Leg(q)]] }); }
  } else if (code === 'EWR') {
    const n = railTo(['njt'], 'Newark Airport', nowS)[0];
    if (n) { const dep = n.leaves ?? n.time, at = dep + (AIR_MIN.njtEwr + AIR_MIN.change + AIR_MIN.airtrainEwrWait + AIR_MIN.airtrainEwrRide) * 60;
      o.push({ at, fare: FARES.njtEwr, legs: [[dep, `${airPl('NJ Transit', 'p-njt')} to Newark Airport${n.track ? `, track ${esc(n.track)}` : ''}`], [dep + (AIR_MIN.njtEwr + AIR_MIN.change) * 60, `${airPl('AirTrain', 'p-air')} to your terminal (included)`]] }); }
    const m = railTo(['amtrak'], 'Newark Airport', nowS)[0];
    if (m) { const dep = m.leaves ?? m.time, at = dep + (AIR_MIN.amtrakEwr + AIR_MIN.change + AIR_MIN.airtrainEwrWait + AIR_MIN.airtrainEwrRide) * 60;
      o.push({ at, fare: null, fareText: 'Amtrak fare varies by train', note: 'Reservation required: buy an Amtrak ticket for this train before you board. NJ Transit tickets aren’t valid on Amtrak.', legs: [[dep, `${airPl('Amtrak', 'p-amtrak')} ${esc(m.line || '')} to Newark Airport${m.track ? `, track ${esc(m.track)}` : ''}`], [dep + (AIR_MIN.amtrakEwr + AIR_MIN.change) * 60, `${airPl('AirTrain', 'p-air')} to your terminal (included)`]] }); }
    // PATH to Newark Penn, then one stop on NJ Transit or the 62 bus.
    const p = ((board && board.path) || []).find((x) => /journal square/i.test(x.dest || '') && x.time >= nowS + AIR_MIN.walkToPath * 60);
    if (p) {
      const night = nyNow().mins < 6 * 60 || nyNow().mins >= 23 * 60;
      const atNewark = p.time + ((/hoboken/i.test(p.dest) ? AIR_MIN.pathJsqViaHob : AIR_MIN.pathJsq) + AIR_MIN.change + (night ? AIR_MIN.pathNewarkWaitNight : AIR_MIN.pathNewarkWait) + AIR_MIN.pathNewark) * 60;
      const pathLegs = [[p.time - AIR_MIN.walkToPath * 60, 'Walk to the 33 St PATH station (6 Av & 32 St)'],
        [p.time, `${airPl('PATH', 'p-path')} to ${esc(p.dest)}, then change for Newark`]];
      o.push(...newarkPennOptions(pathLegs, atNewark, night, FARES.path, 'PATH'));
    }
    // The E to World Trade Center, then PATH straight to Newark (no change at
    // Journal Square). Same as the Grand Central board's 4/5 to Fulton St route.
    const e = subwayFromTo('E', 'A28', 'E01', nowS);
    if (e) {
      const night = nyNow().mins < 6 * 60 || nyNow().mins >= 23 * 60;
      const w = pathFromStation('WTC', /newark/i, e.time + (11 + 5) * 60);
      if (w) {
        o.push(...newarkPennOptions([[e.time, `${lineName('E')} to World Trade Center, then walk through to the PATH station`],
          [w.time, `${airPl('PATH', 'p-path')} to Newark`]], w.time + 22 * 60, night, FARES.subway + FARES.path, 'subway + PATH'));
      }
    }
  }
  return o;
}
// PATH's live departures at any station (relay /path), for the World Trade
// Center route and Where to's PATH trains (where.js wtPathLiveMap).
// pathFeedGot: when it came in (ms).
let pathFeedAll = null, pathFeedAt = 0, pathFeedGot = 0;
function loadPathFeed() {
  if (!window.PENN_RELAY || Date.now() - pathFeedAt < 20000) return;
  pathFeedAt = Date.now();
  fetch(`${window.PENN_RELAY}/path`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d) return;
    const first = !pathFeedAll;
    pathFeedAll = d; pathFeedGot = Date.now();
    if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport();
    // (Where to, open on a way: once, when PATH's times first come in.)
    if (first && typeof whereShown === 'function' && whereShown() && typeof whereKey !== 'undefined' && whereKey) renderWhere();
  }).catch(() => {});
}
function pathFromStation(station, destRe, after) {
  const st = ((pathFeedAll && pathFeedAll.results) || []).find((r) => r.consideredStation === station);
  const t = Date.now() / 1000;
  return ((st && st.destinations) || []).flatMap((d) => d.messages || []).map((m) => ({ dest: m.headSign || '', time: t + (parseInt(m.secondsToArrival, 10) || 0) }))
    .filter((x) => destRe.test(x.dest) && x.time >= after).sort((a, b) => a.time - b.time)[0];
}

// ---------- airport helper: Grand Central's part (owner, Nov 25) ----------
// Its own routes: LIRR from Grand Central Madison, the 6/E and 7/A to JFK, the 7
// and LIRR to the Q70, and Newark by NJ Transit or Amtrak from Penn, PATH from
// 33 St (a walk) or World Trade Center (the 4/5), with the shared Newark Penn
// connections. airport.js adds buses, the Newark Airport Express (from 41 St),
// Islip and Stewart.
const GCT_AIR = {
  id: 'gct', from: 'Grand Central', buses: 'airport-buses-gct.json',
  ewrFrom: 'gct', ewrWalk: 4, ewrWalkText: 'Walk to the Newark Airport Express stop on 41 St, between Park and Lexington Avs', ewrStop: 'Grand Central (41 St)',
  toPabt: 15, toPabtText: 'The S to Times Sq-42 St, then walk west on 42 St to Port Authority (8 Av)',
  toGct: 0, lirrFrom: ' from Grand Central Madison',
};
const TO_PENN_MIN = 15; // the S to Times Sq, then the 1, 2 or 3 one stop, to the NJ Transit concourse
// NJ Transit's live departures from Penn (for Newark Airport), through the relay.
let njtPenn = [], njtPennAt = 0;
function loadNjtPenn() {
  if (!window.PENN_RELAY || Date.now() - njtPennAt < 30000) return;
  njtPennAt = Date.now();
  fetch(`${window.PENN_RELAY}/njt`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
    njtPenn = d && d.ITEMS ? PennFeeds.parseNjt(d.ITEMS).filter((x) => x.carrier === 'njt') : [];
    if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport();
  }).catch(() => {});
}
// Amtrak trains from Penn that stop at Newark Airport (Amtraker, as on the Penn board).
let amtrakEwr = [], amtrakEwrAt = 0;
function loadAmtrakEwr() {
  if (Date.now() - amtrakEwrAt < 60000) return;
  amtrakEwrAt = Date.now();
  const epoch = (iso) => (iso ? Date.parse(iso) / 1000 : 0);
  fetch('https://api-v3.amtraker.com/v3/trains', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
    const out = [];
    for (const list of Object.values(d || {})) for (const tr of list) {
      const st = tr.stations || [];
      const a = st.findIndex((x) => x.code === 'NYP'), b = st.findIndex((x) => x.code === 'EWR');
      if (a < 0 || b <= a || st[a].status === 'Departed') continue;
      out.push({ dep: epoch(st[a].dep || st[a].schDep), arr: epoch(st[b].arr || st[b].schArr), line: tr.routeName, train: tr.trainNum });
    }
    amtrakEwr = out.filter((x) => x.dep).sort((x, y) => x.dep - y.dep);
    if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport();
  }).catch(() => {});
}
const WALK_33ST_MIN = 18; // Grand Central (42 St & Park Av) to the 33 St PATH station (6 Av & 32 St)
const FULTON_TO_WTC_PATH_MIN = 6; // through the Fulton Center and the Oculus
const PATH_WTC_NEWARK_MIN = 22;
// The M60-SBS eastbound at E 125 St/Lexington Av (MTA stop 405421), and its
// usual ride from there to LaGuardia by hour of the day (MTA Manhattan bus
// timetable, Nov 2026: about 21 min overnight, 33 min at 4 PM to Terminal C).
const M60_125 = '405421';
const M60_RIDE = {
  C: [22, 22, 22, 21, 21, 24, 25, 27, 27, 27, 27, 27, 27, 27, 29, 29, 33, 31, 28, 28, 26, 26, 25, 23],
  B: [24, 24, 24, 23, 23, 26, 27, 30, 30, 30, 30, 30, 30, 30, 32, 32, 36, 34, 31, 31, 29, 28, 27, 25],
};
function gctAirportLoad() { loadLirrTT(); loadNjtPenn(); loadPathFeed(); loadAmtrakEwr(); loadNjtStop(NEWARK_PENN_62_STOP); }
function gctAirportOptions(code, nowS) {
  const o = [];
  const lirrFare = (r) => (r.fare === 'peak' ? FARES.cityPeak : FARES.cityOff);
  const lirrLeg = (r, to) => `${airPl('LIRR', 'p-lirr')} to ${to} from Grand Central Madison${r.track ? `, track ${esc(r.track)}` : ''}`;
  if (code === 'JFK') {
    // LIRR from Grand Central Madison to Jamaica, then the AirTrain.
    const l = railTo(['lirr'], 'Jamaica', nowS)[0];
    if (l) {
      const arr = lirrArrivalAt(l, 'Jamaica') || (l.leaves ?? l.time) + 22 * 60;
      const air = arr + AIR_MIN.change * 60;
      o.push({ at: air + (AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60, fare: lirrFare(l) + FARES.airtrainJfk,
        legs: [[l.leaves ?? l.time, lirrLeg(l, 'Jamaica')], [air, `${airPl('AirTrain', 'p-air')} to your terminal`]] });
    }
    // The 6 one stop to 51 St, walk through to the E at Lexington Av/53 St, the E to Sutphin Blvd, the AirTrain.
    const six = subwayFromTo('6', '631', '630', nowS);
    if (six) {
      const e = six.time + (2 + 5) * 60;
      const air = e + (23 + AIR_MIN.change) * 60;
      o.push({ at: air + (AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60, fare: FARES.subway + FARES.airtrainJfk,
        legs: [[six.time, `${lineName('6')} one stop to 51 St, then walk through to the ${lineName('E')} at Lexington Av/53 St`], [e, `${lineName('E')} to Sutphin Blvd-Archer Av-JFK`], [air, `${airPl('AirTrain', 'p-air')} to your terminal`]] });
    }
    // The 7 to Times Sq, through to the A at 42 St-Port Authority, the A to Howard Beach, the AirTrain.
    const seven = subwayFromTo('7', '723', '725', nowS);
    if (seven) {
      const a = seven.time + (3 + 5) * 60;
      const air = a + (48 + AIR_MIN.change) * 60;
      o.push({ at: air + (AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60, fare: FARES.subway + FARES.airtrainJfk,
        legs: [[seven.time, `${lineName('7')} to Times Sq-42 St, then walk through to the ${lineName('A')} at 42 St-Port Authority`], [a, `${lineName('A')} to Howard Beach-JFK`], [air, `${airPl('AirTrain', 'p-air')} to your terminal`]] });
    }
  } else if (code === 'LGA') {
    // LIRR to Woodside, then the Q70 LaGuardia Link (free).
    const l = railTo(['lirr'], 'Woodside', nowS)[0];
    if (l) {
      const arr = lirrArrivalAt(l, 'Woodside') || (l.leaves ?? l.time) + 12 * 60;
      const q = legBus(Q70_WOODSIDE, arr + AIR_MIN.change * 60, AIR_MIN.q70FromWoodside);
      if (q) o.push({ at: q.at + q.ride * 60, fare: lirrFare(l),
        legs: [[l.leaves ?? l.time, lirrLeg(l, 'Woodside')], [q.at, q70Leg(q)]] });
    }
    // To 125 St, then the M60-SBS from E 125 St/Lexington Av (owner, Nov 26:
    // "Metro-North to Harlem-125th St to the M60" can beat the rest at some hours).
    // The bus is live from MTA Bus Time, else its usual wait (at night the
    // timetable's next bus: legBus); its ride is the timetable's for that hour.
    const m60 = (ready) => {
      loadMtaBusStop(M60_125);
      const lb = mtaBusLive.get(M60_125);
      const next = lb && lb.buses ? lb.buses.filter((b) => /^M60/i.test(String(b.line)) && b.at && Date.parse(b.at) / 1000 >= ready).sort((a, b) => Date.parse(a.at) - Date.parse(b.at))[0] : null;
      const sched = next ? null : legBus(M60_LEX, ready);
      if (!next && !sched) return null;
      const at = next ? Date.parse(next.at) / 1000 : sched.at;
      const b = lgaTerminal === 'B';
      const ride = (b ? M60_RIDE.B : M60_RIDE.C)[Math.floor(nyDayAt(at).mins / 60) % 24];
      return { at, arrive: at + ride * 60, term: b ? 'Terminal B' : 'Terminal C',
        leg: [at, `${airPl('M60-SBS', 'p-mtabus')} from E 125 St/Lexington Av to LaGuardia ${b ? 'Terminal B' : 'Terminal C'}${next ? ' · <span class="sb-live">live</span>' : `, ${sched.text}`}`] };
    };
    const mn = railTo(['mnr'], 'Harlem-125 St', nowS)[0];
    if (mn) {
      const dep = mn.leaves ?? mn.time;
      const bus = m60(dep + (AIR_MIN.mnrHarlem + AIR_MIN.walkHarlemLex) * 60);
      const f = railFare(HUB.mnrCode, '0HL'), pk = mn.fare === 'peak';
      if (bus) {
      const rail = railCost(f, pk) ?? (pk ? FARES.cityPeak : FARES.cityOff);
      o.push({ at: bus.arrive, fare: rail + FARES.subway, term: bus.term, live: true,
        fareText: `${money(rail)} Metro-North${f && f.city ? ' CityTicket' : ''}${pk ? ' (peak)' : ''}, plus ${money(FARES.subway)} for the bus (no free transfer)`,
        legs: [[dep, `<span class="plate ${esc(mn.plateClass || 'mnr')}">${esc(mn.plate || 'Metro-North')}</span> train ${esc(mn.train)} to Harlem-125 St${mn.track ? `, track ${esc(mn.track)}` : ''}`],
          [dep + AIR_MIN.mnrHarlem * 60, 'Walk east on 125 St to Lexington Av, about 3 min'], bus.leg] });
      }
    }
    const lex = ['4', '5'].map((r) => { const t = subwayFromTo(r, '631', '621', nowS); return t && { ...t, route: r }; }).filter(Boolean).sort((x, y) => x.time - y.time)[0];
    if (lex) {
      const bus = m60(lex.time + (AIR_MIN.lexTo125 + 2) * 60);
      if (bus) o.push({ at: bus.arrive, fare: FARES.subway, term: bus.term, live: true,
        fareText: `${money(FARES.subway)} one way (subway, free transfer to the bus)`,
        legs: [[lex.time, `${lineName(lex.route)} to 125 St`], bus.leg] });
    }
    // The 7 to 74 St-Broadway, then the Q70 LaGuardia Link (free).
    const seven = subwayFromTo('7', '723', '710', nowS);
    if (seven) {
      const q = legBus(Q70_74ST, seven.time + (19 + AIR_MIN.change) * 60, AIR_MIN.q70FromJacksonHts);
      if (q) o.push({ at: q.at + q.ride * 60, fare: FARES.subway,
        fareText: `${money(FARES.subway)} one way (the Q70 is free)`,
        legs: [[seven.time, `${lineName('7')} to 74 St-Broadway`], [q.at, q70Leg(q, 'Roosevelt Av')]] });
    }
  } else if (code === 'EWR') {
    o.push(...ewrViaPenn(nowS, { toPenn: TO_PENN_MIN, toPennText: `${lineName('S')} to Times Sq, then the ${lineName('1')}, ${lineName('2')} or ${lineName('3')} one stop to 34 St-Penn Station`, walk33: WALK_33ST_MIN,
      wtc: { routes: ['4', '5'], from: '631', to: '418', ride: 10, walk: FULTON_TO_WTC_PATH_MIN, text: (r) => `${lineName(r)} to Fulton St, then walk through to the World Trade Center PATH station` } }));
  }
  return o;
}
// Newark from Midtown without the hub's own NJ Transit trains (Grand Central,
// and every hub without a railroad): the subway to Penn for NJ Transit
// (live) or Amtrak; PATH from 33 St (a walk) with a change at Journal Square;
// or the subway to World Trade Center and PATH straight to Newark. The
// Newark Penn connections are shared (newarkPennOptions).
// c: { toPenn, toPennText, walk33, walk33Text?, wtc: { routes, from, to, ride, walk, text(route) } | null }
function ewrViaPenn(nowS, c) {
  const o = [];
  // The way to Penn: the subway, or (c.toPennPaid, UBS Arena) the LIRR, its fare null until it loads.
  const tp = c.toPennPaid, toFare = tp ? tp.fare : FARES.subway;
  const toWords = tp ? (tp.fare == null ? `the ${tp.paid} fare to Penn Station` : `${money(tp.fare)} ${tp.paid}`) : `${money(FARES.subway)} for the subway`;
  const ready = nowS + (c.toPenn + 3) * 60;
  const toPennLeg = (dep) => [dep - (c.toPenn + 3) * 60, c.toPennText];
  const n = njtPenn.filter((r) => (r.leaves ?? r.time) >= ready && (r.via || []).concat(r.place).some((v) => /^Newark Airport\b/i.test(v))).sort((a, b) => (a.leaves ?? a.time) - (b.leaves ?? b.time))[0];
  if (n) {
    const dep = n.leaves ?? n.time;
    o.push({ at: dep + (AIR_MIN.njtEwr + AIR_MIN.change + AIR_MIN.airtrainEwrWait + AIR_MIN.airtrainEwrRide) * 60, fare: toFare == null ? null : FARES.njtEwr + toFare,
      fareText: `${money(FARES.njtEwr)} NJ Transit (AirTrain included), plus ${toWords}`,
      legs: [toPennLeg(dep),
        [dep, `${airPl('NJ Transit', 'p-njt')} from Penn Station to Newark Airport${n.track ? `, track ${esc(n.track)}` : ''}`],
        [dep + (AIR_MIN.njtEwr + AIR_MIN.change) * 60, `${airPl('AirTrain', 'p-air')} to your terminal (included)`]] });
  }
  // Amtrak from Penn (reservation required), after the subway to Penn.
  const m = amtrakEwr.find((x) => x.dep >= ready);
  if (m) {
    o.push({ at: (m.arr || m.dep + AIR_MIN.amtrakEwr * 60) + (AIR_MIN.change + AIR_MIN.airtrainEwrWait + AIR_MIN.airtrainEwrRide) * 60, fare: null, fareText: `Amtrak fare varies by train, plus ${toWords}`,
      note: 'Reservation required: buy an Amtrak ticket for this train before you board. NJ Transit tickets aren’t valid on Amtrak.',
      legs: [toPennLeg(m.dep),
        [m.dep, `${airPl('Amtrak', 'p-amtrak')} ${esc(m.line || '')} from Penn Station to Newark Airport`],
        [(m.arr || m.dep + AIR_MIN.amtrakEwr * 60) + AIR_MIN.change * 60, `${airPl('AirTrain', 'p-air')} to your terminal (included)`]] });
  }
  const night = nyNow().mins < 6 * 60 || nyNow().mins >= 23 * 60;
  // a) Walk to the 33 St PATH station (cheapest: no subway fare), change at Journal Square.
  // PATH's feed looks about 20 min ahead, so past the walk there may be no
  // live train yet: then the usual gap (every 10 min by day, 20 at night), marked Estimated.
  // (c.path: another 6 Av PATH station, or 33 St after the subway to Penn; the other hubs, owner Dec 4.)
  const pw = c.path || { stn: '33S', walk: c.walk33, text: c.walk33Text || `Walk to the 33 St PATH station (6 Av & 32 St), about ${c.walk33} min`, fare: FARES.path, fareLabel: 'PATH' };
  const live33 = pathFromStation(pw.stn, /journal square/i, nowS + pw.walk * 60);
  const p = live33 || { dest: 'Journal Square', time: nowS + (pw.walk + (night ? 10 : 5)) * 60, est: true };
  const atNewark = p.time + ((/hoboken/i.test(p.dest) ? AIR_MIN.pathJsqViaHob : AIR_MIN.pathJsq) + AIR_MIN.change + (night ? AIR_MIN.pathNewarkWaitNight : AIR_MIN.pathNewarkWait) + AIR_MIN.pathNewark) * 60;
  o.push(...newarkPennOptions([[p.time - pw.walk * 60, pw.text],
    [p.time, `${airPl('PATH', 'p-path')} to ${esc(p.dest)}, then change for Newark${p.est ? `, about every ${night ? 20 : 10} min` : ''}`]], atNewark, night, pw.fare, pw.fareLabel, p.est ? false : undefined));
  // b) The subway to World Trade Center, then PATH straight to Newark (the
  // way that gets to the PATH station first, when there are several).
  const w0 = [].concat(c.wtc || []).flatMap((v) => v.routes.map((r) => { const t = subwayFromTo(r, v.from, v.to, nowS); return t && { ...t, route: r, v, ready: t.time + (v.ride + v.walk) * 60 }; }))
    .filter(Boolean).sort((x, y) => x.ready - y.ready)[0];
  if (w0) {
    const w = pathFromStation('WTC', /newark/i, w0.ready);
    if (w) {
      o.push(...newarkPennOptions([[w0.time, w0.v.text(w0.route)],
        [w.time, `${airPl('PATH', 'p-path')} to Newark`]], w.time + PATH_WTC_NEWARK_MIN * 60, night, FARES.subway + FARES.path, 'subway + PATH'));
    }
  }
  return o;
}

// ---------- airport helper: every other hub (owner, Nov 30) ----------
// "Built in from the start": a hub without routes of its own here (Times
// Square, Port Authority, and any hub added to hub.js later) gets the airport
// helper from what it has: its subway lines (live, from the board), the
// subway to Penn for the LIRR (timetable) and NJ Transit/Amtrak (live), PATH,
// the hub's own airport buses (docs/airport-buses-<hub>.json, built for every
// hub), and the shared Newark Airport Express, Islip and Stewart in airport.js.
// Walks are worked out from where the hub is (hub.js `ll`).
const distM = ([a, b], [c, d]) => 6371000 * Math.hypot((d - b) * Math.PI / 180 * Math.cos((a + c) / 2 * Math.PI / 180), (c - a) * Math.PI / 180);
const walkMin = (a, b) => Math.max(2, Math.round(distM(a, b) * 1.3 / 80)); // city blocks, about 80 m a minute
const PENN_STN_LL = [40.7506, -73.9935], PABT_LL = [40.7569, -73.9908], GCT_LL = [40.7527, -73.9772], PATH33_LL = [40.7491, -73.9883];
const hubLines = () => new Set(HUB.stations.flatMap((x) => x.lines));
const hubStationFor = (route) => (HUB.stations.find((x) => x.lines.includes(route)) || {}).id;
const stnLL = (id) => (typeof subwayData !== 'undefined' && subwayData && subwayData.stops[id] ? [subwayData.stops[id][1], subwayData.stops[id][2]] : null);
const listLines = (rs) => rs.map((r) => lineName(r)).join(', ').replace(/, ([^,]*)$/, ' or $1');
// The subway from this hub to a station: each of the hub's lines that runs
// there, its minutes from the subway guide (the timetable), the slowest of
// them (any of the trains will do). Before the guide is in, about 2 min a km.
// (Owner, Dec 4: Union Sq, Jackson Hts and Atlantic Terminal are a long way
// from the Midtown terminals; the old fixed 8 minutes and the walks were for Midtown.)
function hubRide(routes, to) {
  const ls = hubLines();
  const rs = routes.filter((r) => ls.has(r) && hubStationFor(r) !== to
    && (typeof subwayData === 'undefined' || !subwayData || !subwayData.routes[r] || (subwayData.routes[r].normal || []).includes(to)));
  if (!rs.length) return null;
  const guess = (r) => { const a = stnLL(hubStationFor(r)), b = stnLL(to); return a && b ? Math.round(distM(a, b) / 1000 * 2) + 2 : 10; };
  const mins = Math.max(...rs.map((r) => subRide(`${r === 'S' ? 'GS' : r}|${hubStationFor(r)}|${to}`, guess(r))));
  return { routes: rs, mins };
}
// The best of several ways (each [routes, station, extra walk minutes, text(lines)]).
function hubBest(ways) {
  return ways.map(([routes, to, walk, text]) => { const r = hubRide(routes, to); return r && { min: r.mins + walk, text: () => text(listLines(r.routes)) }; })
    .filter(Boolean).sort((x, y) => x.min - y.min)[0] || null;
}
// The subway to Penn from this hub: straight there on the 1 2 3 or A C E, or
// to 34 St-Herald Sq and a short walk; else a walk.
function hubToPenn() {
  // An LIRR board with no subway (UBS Arena, Dec 10): its own trains to Penn,
  // by the timetable (it walked for hours before).
  if (HUB_LIRR && !HUB.stations.length) {
    const nowS = Date.now() / 1000, p = lirrViaPenn('Penn Station', nowS);
    if (p) {
      // The LIRR's own fare to Penn (Elmont-UBS Arena is outside the city: no
      // CityTicket), peak for a weekday train into Penn 6-10 AM; null until it loads.
      const d = nyDayAt(p.arrive || p.leave + 45 * 60), pk = d.day === 'weekday' && d.mins >= 6 * 60 && d.mins < 10 * 60;
      return { min: Math.max(5, Math.round(((p.arrive || p.leave + 45 * 60) - nowS) / 60)), text: `${airPl('LIRR', 'p-lirr')} to Penn Station (timetable)`, // (no train number: the leg's time is worked back from the next train)
        paid: 'LIRR', fare: railCost(railFare(HUB.lirrCode, 'NYK'), pk) };
    }
  }
  const herald = walkMin(stnLL('R17') || [40.7496, -73.9877], PENN_STN_LL);
  const best = hubBest([
    [['1', '2', '3'], '128', 0, (l) => `${l} to 34 St-Penn Station`],
    [['A', 'C', 'E'], 'A28', 0, (l) => `${l} to 34 St-Penn Station`],
    [['N', 'Q', 'R', 'W'], 'R17', herald, (l) => `${l} to 34 St-Herald Sq, then walk to Penn Station, about ${herald} min`],
    [['B', 'D', 'F', 'M'], 'D17', herald, (l) => `${l} to 34 St-Herald Sq, then walk to Penn Station, about ${herald} min`],
    // (Dec 10, Woodside: the 7 alone, as at Flushing and Citi Field, was a walk of hours.)
    [['7'], '725', 7, (l) => `${l} to Times Sq-42 St, then the ${lineName('1')}, ${lineName('2')} or ${lineName('3')} one stop to 34 St-Penn Station`],
    // (Dec 10: the 4 5 6 boards, Harlem-125 St and 86 St, walked for hours.) As from Grand Central (TO_PENN_MIN).
    [['4', '5', '6'], '631', TO_PENN_MIN, (l) => `${l} to Grand Central-42 St, then the ${lineName('S')} to Times Sq and the ${lineName('1')}, ${lineName('2')} or ${lineName('3')} one stop to 34 St-Penn Station`],
  ]);
  if (best) return { min: best.min, text: best.text() };
  const w = walkMin(HUB.ll, PENN_STN_LL);
  return { min: w, text: `Walk to Penn Station, about ${w} min` };
}
function hubToGct() {
  // Port Authority: the tunnel to Times Sq (hub.js says so), then the S.
  if (HUB.stations.some((x) => /tunnel/i.test(x.note || '') && /Times Sq/i.test(x.note || ''))) return { min: 12, text: () => `Through the tunnel to Times Sq–42 St, then the ${lineName('S')} to Grand Central` };
  const best = hubBest([
    [['GS'], '901', 0, () => `${lineName('S')} to Grand Central`],
    [['7'], '723', 0, (l) => `${l} to Grand Central`],
    [['4', '5', '6'], '631', 0, (l) => `${l} to Grand Central-42 St`],
    // (Dec 10, Fordham: the B D.) 42 St-Bryant Pk and 5 Av are one station.
    [['B', 'D', 'F', 'M'], 'D16', 8, (l) => `${l} to 42 St-Bryant Pk, then the ${lineName('7')} one stop from 5 Av to Grand Central`],
    // (Dec 10: Jamaica and Broadway Jct walked for hours.) As from Port Authority, above.
    [['A', 'C', 'E'], 'A27', 12, (l) => `${l} to 42 St-Port Authority Bus Terminal, then through the tunnel to Times Sq-42 St and the ${lineName('S')} to Grand Central`],
  ]);
  if (best) return best;
  const w = walkMin(HUB.ll, GCT_LL);
  const pn = w > 30 && hubToPenn();
  if (pn && pn.min + TO_PENN_MIN < w) return { min: pn.min + TO_PENN_MIN, paid: pn.paid, fare: pn.fare, text: () => `${pn.text}, then the ${lineName('1')}, ${lineName('2')} or ${lineName('3')} to Times Sq and the ${lineName('S')} to Grand Central` };
  return { min: w, text: () => `Walk to Grand Central, about ${w} min` };
}
// Port Authority Bus Terminal: a walk when it's close (15 min or less), else
// the A, C or E to 42 St-Port Authority, or a train to Times Sq and the walk through.
function hubToPabt() {
  const w = walkMin(HUB.ll, PABT_LL);
  if (w <= 3) return { min: w, text: 'At Port Authority: Coach USA (ShortLine) leaves from the terminal’s gates; check the screens' };
  const walkText = `Walk to Port Authority Bus Terminal (8 Av & 42 St), about ${w} min`;
  if (w <= 15) return { min: w, text: walkText };
  const tsq = walkMin(stnLL('127') || [40.7553, -73.9873], PABT_LL);
  const then = `, then walk to Port Authority Bus Terminal (8 Av & 42 St), about ${tsq} min`;
  const best = hubBest([
    [['A', 'C', 'E'], 'A27', 0, (l) => `${l} to 42 St-Port Authority Bus Terminal`],
    [['1', '2', '3'], '127', tsq, (l) => `${l} to Times Sq-42 St${then}`],
    [['N', 'Q', 'R', 'W'], 'R16', tsq, (l) => `${l} to Times Sq-42 St${then}`],
    [['7'], '725', tsq, (l) => `${l} to Times Sq-42 St${then}`],
    [['4', '5', '6'], '631', 7 + tsq, (l) => `${l} to Grand Central-42 St, then the ${lineName('S')} to Times Sq${then}`],
    // (Dec 10, Fordham: the B D. Bryant Park is two avenues from the bus terminal.)
    [['B', 'D', 'F', 'M'], 'D16', walkMin(stnLL('D16') || [40.754222, -73.984569], PABT_LL), (l) => `${l} to 42 St-Bryant Pk, then walk to Port Authority Bus Terminal (8 Av & 42 St), about ${walkMin(stnLL('D16') || [40.754222, -73.984569], PABT_LL)} min`],
  ]);
  if (best && best.min < w) return { min: best.min, text: best.text() };
  // No line of this hub's toward the bus terminal and a long walk: by way of Penn.
  const pw = walkMin(PENN_STN_LL, PABT_LL), pn = hubToPenn();
  if (w > 30 && pn.min + pw < w) return { min: pn.min + pw, text: `${pn.text}, then walk up 8 Av to Port Authority Bus Terminal (42 St), about ${pw} min` };
  return { min: w, text: walkText };
}
// PATH to Newark from the nearest 6 Av station (33 St, 23 St, 14 St, 9 St,
// Christopher St) when it's a walk of 20 min or less; else from 33 St after
// the subway to Penn.
const PATH_6AV = ['33S', '23S', '14S', '09S', 'CHR'];
function hubPathWalk() {
  const near = PATH_6AV.map((id) => ({ id, ll: [PATH_STATIONS[id][1], PATH_STATIONS[id][2]], name: PATH_STATIONS[id][0] }))
    .map((x) => ({ ...x, w: walkMin(HUB.ll, x.ll) })).sort((a, b) => a.w - b.w)[0];
  if (near.w <= 20) return { stn: near.id, walk: near.w, text: `Walk to the ${near.name} PATH station, about ${near.w} min`, fare: FARES.path, fareLabel: 'PATH' };
  const p = hubToPenn(), w = walkMin(PENN_STN_LL, PATH33_LL);
  return { stn: '33S', walk: p.min + 3 + w, text: `${p.text}, then walk to the 33 St PATH station (6 Av & 32 St), about ${w} min`,
    fare: p.paid ? (p.fare == null ? null : p.fare + FARES.path) : FARES.subway + FARES.path, fareLabel: `${p.paid || 'subway'} + PATH` };
}
// The subway to World Trade Center for PATH straight to Newark: the E to its
// last stop, the R or W to Cortlandt St, the 2 or 3 to Park Place, the 4 or 5
// to Fulton St, the A or C to Chambers St, each a walk through to the PATH station.
function hubWtc() {
  const via = [[['E'], 'E01', 5, 'World Trade Center'], [['1'], '138', FULTON_TO_WTC_PATH_MIN, 'WTC Cortlandt'], [['R', 'W'], 'R25', FULTON_TO_WTC_PATH_MIN, 'Cortlandt St'], [['2', '3'], '228', FULTON_TO_WTC_PATH_MIN, 'Park Place'],
    [['4', '5'], '418', FULTON_TO_WTC_PATH_MIN, 'Fulton St'], [['A', 'C'], 'A36', FULTON_TO_WTC_PATH_MIN, 'Chambers St']];
  return via.flatMap(([routes, to, walk, name]) => {
    const r = hubRide(routes, to);
    return r ? r.routes.map((route) => ({ routes: [route], from: hubStationFor(route), to, ride: r.mins, walk, text: (rt) => `${lineName(rt)} to ${name}, then walk through to the World Trade Center PATH station` })) : [];
  });
}
// A hub with the LIRR on its own board (Atlantic Terminal): its trains, no subway to Penn first.
const HUB_LIRR = !IS_PENN && HUB.id !== 'gct' && !!HUB.lirrStop;
function genericHubAir() {
  return {
    id: HUB.id, from: HUB.short, buses: `airport-buses-${HUB.id}.json`,
    ewrFrom: 'near', // every Newark Airport Express pickup within a walk (ewr-express.json stops)
    // (Worked out when shown: at load the line colours and the subway guide aren't in yet, owner Nov 30: grey 1 2 3.)
    get toPabt() { return hubToPabt().min; }, get toPabtText() { return hubToPabt().text; },
    get toGct() { return hubToGct().min; }, toGctText: () => hubToGct().text(),
    get toPenn() { return hubToPenn().min; }, get toPennText() { return hubToPenn().text; },
    // (UBS Arena: the LIRR to Penn first, not the subway: { paid, fare } with fare null until it loads.)
    get toPennPaid() { const p = hubToPenn(); return p.paid ? { paid: p.paid, fare: p.fare } : null; },
    get toGctPaid() { const p = hubToGct(); return p.paid ? { paid: p.paid, fare: p.fare } : null; },
    lirrFrom: HUB_LIRR ? ` from ${HUB.short}` : ' from Penn Station',
  };
}
// The LIRR from Penn by its timetable (this hub has no LIRR on its board):
// the first train you can reach after the subway to Penn.
function lirrViaPenn(station, nowS) {
  if (typeof lirrTT === 'undefined' || !lirrTT || !lirrData) return null;
  const id = Object.keys(lirrData.stops).find((k) => normName2(lirrData.stops[k][0]) === normName2(station));
  if (!id) return null;
  return ttPlans(lirrTT, TT.lirr.change, new Set([id]), null, nowS + (HUB_LIRR ? 3 : HUB_AIR.toPenn + 3) * 60, 3).get(id) || null;
}
function genericAirportLoad() { loadLirrTT(); loadLirrData().then(() => { if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport(); }).catch(() => {}); loadNjtPenn(); loadPathFeed(); loadAmtrakEwr(); loadNjtStop(NEWARK_PENN_62_STOP); loadSubwayGuide(); }
// ---------- airport helper: the New Jersey hubs (Secaucus, Newark Penn, Hoboken) ----------
// (Owner, Dec 8: "just because you are in NJ doesn't mean you won't go to a NY
// airport".) Every airport, as from any other board: into New York first,
// then on from Penn Station or World Trade Center the same ways the other
// boards use.
//   Into New York: the next NJ Transit train on this board to New York Penn
//   (NJ Transit's own time there), or the next PATH train (live, from this
//   board) to 33 St or World Trade Center, with PATH's timetable rides below.
//   On from Penn: the LIRR (timetable) to Jamaica or Woodside, the E; from
//   World Trade Center, the E. Islip and Stewart start from Penn too.
//   Newark Airport: the NJ Transit trains on this board that stop there (and
//   the 62 at Newark Penn); from Hoboken, NJ Transit to Secaucus and a train
//   to the airport (both live from NJ Transit), or PATH to Newark Penn.
// PATH's weekday timetable (panynj.gov schedule pages, effective Nov 16,
// 2026): the usual minutes between stations.
const PATH_RIDE = { HOB_33S: 15, HOB_WTC: 11, HOB_EXP: 7, HOB_JSQ: 13, EXP_NWK: 21, JSQ_NWK: 14, NWK_WTC: 25,
  // Harrison (Dec 8, the venue boards): the median of PATH's own timetable file
  // (GTFS): to World Trade Center 23, to Newark 2.
  HAR_WTC: 23, HAR_NWK: 2 };
// The New Jersey boards: NJ Transit's own station board, or PATH alone (Harrison).
const NJ_HUB = !!HUB.njtStation || !!HUB.pathMain;
const NJ_SUB_WAIT = 5; // the first subway train after you get to the platform (no live subway times here)
const SE_CHANGE_MIN = 8; // Secaucus: from a lower-level train to the upper level
// When a train gets to Secaucus, either level: NJ Transit lists each as its own
// station, SE upper and TS lower, and the Hoboken lines' trains stop at TS
// (Dec 14: these connections looked only for SE, so never showed from Hoboken).
const atSecaucus = (x) => (x.stopAt && (x.stopAt.SE || x.stopAt.TS)) || 0;
const njNight = () => nyNow().mins < 6 * 60 || nyNow().mins >= 23 * 60;
const njRows = (nowS) => ((board && board.departures) || []).filter((r) => r.carrier === 'njt' && r.tone !== 'stop' && !r.departed && (r.leaves ?? r.time) >= nowS + 60)
  .sort((a, b) => (a.leaves ?? a.time) - (b.leaves ?? b.time));
const njtLeg = (r, to) => [r.leaves ?? r.time, `${airPl('NJ Transit', 'p-njt')} train ${esc(r.train)} to ${to}${r.track ? `, track ${esc(r.track)}` : ''}`];
// Into New York: { to: 'penn' | 'wtc', at (on the platform or concourse there),
// legs, fare (null when NJ Transit's isn't known here), paid (what for), live }.
function njIntoCity(nowS) {
  const out = [];
  const r = njRows(nowS).find((x) => x.stopAt && x.stopAt.NY > (x.leaves ?? x.time));
  // NJ Transit's fare from here to New York, from its rider guides (NJT_FARES, airport.js).
  const toNy = njtFare(HUB.njtStation, 'NY');
  if (r) out.push({ to: 'penn', at: r.stopAt.NY + AIR_MIN.change * 60, legs: [njtLeg(r, 'New York Penn Station')], fare: toNy, paid: 'NJ Transit', words: toNy == null ? 'the NJ Transit fare to New York' : `${money(toNy)} NJ Transit`, live: true });
  // The Meadowlands (Dec 8): its trains run to Secaucus, where the trains to
  // New York leave from the upper level (both NJ Transit's own times).
  if (!r && HUB.njtStation === 'XU') {
    loadNjtSe();
    for (const m of njRows(nowS).filter(atSecaucus).slice(0, 3)) {
      const atSe = atSecaucus(m);
      const s = njtSe.filter((x) => !x.departed && (x.leaves ?? x.time) >= atSe + SE_CHANGE_MIN * 60 && x.stopAt && x.stopAt.NY > (x.leaves ?? x.time)).sort((a, b) => a.stopAt.NY - b.stopAt.NY)[0];
      if (!s) continue;
      out.push({ to: 'penn', at: s.stopAt.NY + AIR_MIN.change * 60, legs: [njtLeg(m, 'Secaucus Junction'), [s.leaves ?? s.time, `Change at Secaucus for ${airPl('NJ Transit', 'p-njt')} train ${esc(s.train)} to New York Penn Station (upper level)${s.track ? `, track ${esc(s.track)}` : ''}`]],
        fare: null, paid: 'NJ Transit', words: 'the NJ Transit fare to New York', live: true });
      break;
    }
  }
  const path = ((board && board.path) || []).filter((x) => x.time >= nowS + 60).sort((a, b) => a.time - b.time);
  const p33 = HUB.pathStation === 'HOB' && path.find((x) => /33/.test(x.dest || ''));
  if (p33) {
    const w = walkMin(PATH33_LL, PENN_STN_LL), arr = p33.time + PATH_RIDE.HOB_33S * 60;
    out.push({ to: 'penn', at: arr + w * 60, legs: [[p33.time, `${airPl('PATH', 'p-path')} to 33 St`], [arr, `Walk to Penn Station, about ${w} min`]], fare: FARES.path, paid: 'PATH', words: `${money(FARES.path)} for PATH`, live: true });
  }
  const wtc = path.find((x) => /world trade/i.test(x.dest || ''));
  const ride = HUB.pathStation === 'HOB' ? PATH_RIDE.HOB_WTC : HUB.pathStation === 'NWK' ? PATH_RIDE.NWK_WTC : HUB.pathStation === 'HAR' ? PATH_RIDE.HAR_WTC : null;
  if (wtc && ride) out.push({ to: 'wtc', at: wtc.time + (ride + AIR_MIN.change) * 60, legs: [[wtc.time, `${airPl('PATH', 'p-path')} to World Trade Center`]], fare: FARES.path, paid: 'PATH', words: `${money(FARES.path)} for PATH`, live: true });
  // (Harrison, Dec 12, CI at 10:33 AM on a Saturday: PATH's live list had a
  // Newark train but none to World Trade Center yet, and every way into New
  // York was gone; PATH is the only one from here. The usual wait, marked as
  // such, as for Newark. Nothing when no PATH trains are listed at all.)
  else if (HUB.pathStation === 'HAR' && path.length) {
    const t = nowS + (njNight() ? AIR_MIN.pathNewarkWaitNight : AIR_MIN.pathNewarkWait) * 60;
    out.push({ to: 'wtc', at: t + (ride + AIR_MIN.change) * 60, legs: [[t, `${airPl('PATH', 'p-path')} to World Trade Center (no live time yet: the usual wait)`]], fare: FARES.path, paid: 'PATH', words: `${money(FARES.path)} for PATH`, live: false });
  }
  return out;
}
// The quickest way to Penn Station (null when there's none), then on to
// Grand Central or Port Authority from there (Islip and Stewart).
function njLead(nowS, dest = 'penn') {
  const all = njIntoCity(nowS);
  let p = all.filter((x) => x.to === 'penn').sort((a, b) => a.at - b.at)[0];
  // Harrison (Dec 8): no train to Penn, so PATH to World Trade Center and the E up to 34 St.
  const w = !p && all.filter((x) => x.to === 'wtc').sort((a, b) => a.at - b.at)[0];
  if (w) {
    const dep = w.at + NJ_SUB_WAIT * 60;
    p = { ...w, to: 'penn', at: dep + (subRide('E|E01|A28', 12) + AIR_MIN.change) * 60, legs: [...w.legs, [dep, `${lineName('E')} from World Trade Center to 34 St-Penn Station`]],
      fare: w.fare + FARES.subway, paid: 'PATH, subway', via: `${airPl('PATH', 'p-path')} to World Trade Center and the ${lineName('E')}`, words: `${money(w.fare + FARES.subway)} for PATH and the subway` };
  }
  if (!p || dest === 'penn') return p || null;
  const [min, text] = dest === 'gct' ? [PENN_AIR.toGct, PENN_AIR.toGctText()] : [PENN_AIR.toPabt, PENN_AIR.toPabtText];
  return { ...p, base: p, extra: [min, text], at: p.at + min * 60, legs: [...p.legs, [p.at, text]], fare: p.fare == null ? null : p.fare + FARES.subway, paid: `${p.paid}, subway`,
    words: p.fare == null ? `${p.words} and ${money(FARES.subway)} for the subway` : `${money(p.fare + FARES.subway)} for ${p.paid} and the subway` };
}
// When the next train on from New York (Islip, Stewart) leaves long after
// you'd get there: when to be at Penn Station instead of the next train in
// (the board lists only the next few, so no later train is named).
function njLeadLegs(lead, needAt) {
  if (needAt - lead.at <= 45 * 60) return lead.legs;
  const base = lead.base || lead, extra = lead.extra;
  const pennBy = needAt - (lead.at - base.at) - 5 * 60, ride = base.at - base.legs[0][0];
  const how = base.via || (base.paid === 'PATH' ? `${airPl('PATH', 'p-path')} to 33 St and walk` : airPl('NJ Transit', 'p-njt'));
  return [[pennBy - ride, `${how} to New York Penn Station, to be there by ${hm(pennBy)} (about ${Math.round(ride / 60)} min)`], ...(extra ? [[pennBy, extra[1]]] : [])];
}
// Fare and its words for a whole trip: what got you into New York, plus the rest.
function njFare(lead, more, moreText) {
  if (lead.fare == null) return { fare: null, fareText: `NJ Transit fare to New York, plus ${money(more)} (${moreText})` };
  const total = lead.fare + more;
  return { fare: total, fareText: `${money(total)} one way (${lead.paid}${moreText ? `, ${moreText}` : ''})` };
}
// The LIRR from Penn by its timetable, the first train you can reach after fromS.
function lirrFromPennAt(station, fromS) {
  if (typeof lirrTT === 'undefined' || !lirrTT || !lirrData) return null;
  const id = Object.keys(lirrData.stops).find((k) => normName2(lirrData.stops[k][0]) === normName2(station));
  return id ? ttPlans(lirrTT, TT.lirr.change, new Set([id]), null, fromS, 3).get(id) || null : null;
}
// NJ Transit's live departures at Secaucus (relay), for Hoboken's trains to the airport.
let njtSe = [], njtSeAt = 0;
function loadNjtSe() {
  if (!window.PENN_RELAY || Date.now() - njtSeAt < 30000) return;
  njtSeAt = Date.now();
  fetch(`${window.PENN_RELAY}/njt?station=SE`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
    njtSe = d && d.ITEMS ? PennFeeds.parseNjt(d.ITEMS, 'SE').filter((x) => x.carrier === 'njt' && x.tone !== 'stop') : [];
    if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport();
  }).catch(() => {});
}
function njHubAirportLoad() {
  loadLirrTT(); loadLirrData().then(() => { if (changeOpen && changeOpen.id === 'airport' && $('change').open) renderAirport(); }).catch(() => {});
  loadSubwayGuide(); loadNjtStop(NEWARK_PENN_62_STOP);
  if (HUB.njtStation === 'HB' || HUB.njtStation === 'XU') loadNjtSe();
}
function njHubAirportOptions(code, nowS) {
  const o = [];
  const air = (t) => [t, `${airPl('AirTrain', 'p-air')} to your terminal`];
  if (code === 'JFK' || code === 'LGA') {
    const jfk = code === 'JFK';
    for (const lead of njIntoCity(nowS)) {
      // The LIRR from Penn (timetable): Jamaica and the AirTrain, or Woodside and the Q70.
      const l = lead.to === 'penn' && lirrFromPennAt(jfk ? 'Jamaica' : 'Woodside', lead.at + 3 * 60);
      if (l) {
        const pk = peakOut(l.leave), city = pk ? FARES.cityPeak : FARES.cityOff;
        const arr = l.arrive || l.leave + (jfk ? AIR_MIN.lirrJamaica : AIR_MIN.lirrWoodside) * 60;
        const legs = [...lead.legs, [l.leave, `${airPl('LIRR', 'p-lirr')} train ${esc(l.first.train)} to ${jfk ? 'Jamaica' : 'Woodside'} (timetable)`]];
        if (jfk) {
          const at = arr + AIR_MIN.change * 60;
          o.push({ at: at + (AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60, live: lead.live, ...njFare(lead, city + FARES.airtrainJfk, `LIRR CityTicket${pk ? ' peak' : ''}, AirTrain`), legs: [...legs, air(at)] });
        } else {
          const q = legBus(Q70_WOODSIDE, arr + AIR_MIN.change * 60, AIR_MIN.q70FromWoodside);
          if (q) o.push({ at: q.at + q.ride * 60, live: lead.live, ...njFare(lead, city, `LIRR CityTicket${pk ? ' peak' : ''}; the Q70 is free`),
            legs: [...legs, [q.at, q70Leg(q)]] });
        }
      }
      // The E, from 34 St-Penn Station (8 Av) or World Trade Center.
      const from = lead.to === 'penn' ? 'A28' : 'E01';
      const fromName = lead.to === 'penn' ? '34 St-Penn Station (8 Av)' : 'World Trade Center';
      const dep = lead.at + NJ_SUB_WAIT * 60;
      if (jfk) {
        const at = dep + (subRide(`E|${from}|G06`, from === 'A28' ? 35 : 47) + AIR_MIN.change) * 60;
        o.push({ at: at + (AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60, live: lead.live, ...njFare(lead, FARES.subway + FARES.airtrainJfk, 'subway, AirTrain'),
          legs: [...lead.legs, [dep, `${lineName('E')} from ${fromName} to Sutphin Blvd-Archer Av-JFK`], air(at)] });
      } else {
        const q = legBus(Q70_74ST, dep + (subRide(`E|${from}|G14`, from === 'A28' ? 19 : 31) + AIR_MIN.change) * 60, AIR_MIN.q70FromJacksonHts);
        if (q) o.push({ at: q.at + q.ride * 60, live: lead.live, ...njFare(lead, FARES.subway, 'subway; the Q70 is free'),
          legs: [...lead.legs, [dep, `${lineName('E')} from ${fromName} to Jackson Hts-Roosevelt Av`], [q.at, q70Leg(q, 'Roosevelt Av')]] });
      }
    }
    return o;
  }
  if (code !== 'EWR') return o;
  // The NJ Transit trains on this board that stop at Newark Airport.
  for (const r of njRows(nowS).filter((x) => (x.viaCodes || []).includes('NA')).slice(0, 2)) {
    const dep = r.leaves ?? r.time, arr = r.airportAt && r.airportAt > dep ? r.airportAt : null;
    if (!arr) continue;
    const at = arr + AIR_MIN.change * 60;
    o.push({ at: at + (AIR_MIN.airtrainEwrWait + AIR_MIN.airtrainEwrRide) * 60, live: true,
      fare: njtFare(HUB.njtStation, 'NA'), fareText: njtFare(HUB.njtStation, 'NA') != null ? undefined : 'NJ Transit fare to Newark Airport (the AirTrain is included)',
      legs: [njtLeg(r, 'Newark Airport'), [at, `${airPl('AirTrain', 'p-air')} to your terminal (included)`]] });
  }
  if (HUB.njtStation === 'NP') {
    const b62 = njtStopBuses(NEWARK_PENN_62_STOP).find((x) => x.route === '62' && /AIRPORT/i.test(x.sign) && x.at >= nowS + AIR_MIN.change * 60);
    if (b62) o.push({ at: b62.at + AIR_MIN.bus62Ride * 60, fare: FARES.njtBus1, live: !!b62.live, fareText: `${money(FARES.njtBus1)} one way (one-zone bus fare)`,
      legs: [[b62.at, `${airPl('62 bus', 'p-njt')} (Raymond Blvd${b62.gate ? `, gate ${esc(b62.gate)}` : ''}) to your terminal${b62.live ? ' · <span class="sb-live">live</span>' : ' (scheduled)'}`]] });
  }
  if (HUB.pathStation === 'HAR') {
    // Harrison: PATH one stop to Newark Penn, then the shared Newark Penn connections.
    const live = ((board && board.path) || []).filter((x) => x.time >= nowS + 60);
    const p = live.filter((x) => /newark/i.test(x.dest || '')).sort((a, b) => a.time - b.time)[0];
    if (p) o.push(...newarkPennOptions([[p.time, `${airPl('PATH', 'p-path')} to Newark Penn Station`]], p.time + PATH_RIDE.HAR_NWK * 60, njNight(), FARES.path, 'PATH'));
    // (PATH's live list has trains here but none to Newark yet, as at 5:40 AM
    // on a Saturday, Dec 12: it's the only way from here, so the usual wait,
    // marked as such. Nothing when no PATH trains are listed at all.)
    else if (live.length) {
      const night = njNight(), t = nowS + (night ? AIR_MIN.pathNewarkWaitNight : AIR_MIN.pathNewarkWait) * 60;
      o.push(...newarkPennOptions([[t, `${airPl('PATH', 'p-path')} to Newark Penn Station (no live time yet: the usual wait)`]], t + PATH_RIDE.HAR_NWK * 60, night, FARES.path, 'PATH', false));
    }
  }
  if (HUB.njtStation === 'HB' || HUB.njtStation === 'XU') {
    // NJ Transit to Secaucus, then a train to the airport from the upper level
    // (both NJ Transit's own times: this board's, and Secaucus's). (Hoboken, and
    // the Meadowlands on event days.)
    loadNjtSe();
    for (const r of njRows(nowS).filter(atSecaucus).slice(0, 3)) {
      const atSe = atSecaucus(r);
      const s = njtSe.filter((x) => !x.departed && (x.leaves ?? x.time) >= atSe + SE_CHANGE_MIN * 60 && x.airportAt > (x.leaves ?? x.time)).sort((a, b) => a.airportAt - b.airportAt)[0];
      if (!s) continue;
      const at = s.airportAt + AIR_MIN.change * 60;
      const viaSe = njtFare(HUB.njtStation, 'NA'); // Hoboken: the guides' Newark/Hoboken fare, by way of Secaucus
      o.push({ at: at + (AIR_MIN.airtrainEwrWait + AIR_MIN.airtrainEwrRide) * 60, live: true, fare: viaSe, fareText: viaSe != null ? `${money(viaSe)} one way (NJ Transit, the AirTrain included)` : 'NJ Transit fare to Newark Airport (the AirTrain is included)',
        legs: [njtLeg(r, 'Secaucus Junction'), [s.leaves ?? s.time, `Change at Secaucus for ${airPl('NJ Transit', 'p-njt')} train ${esc(s.train)} to Newark Airport (upper level)${s.track ? `, track ${esc(s.track)}` : ''}`], [at, `${airPl('AirTrain', 'p-air')} to your terminal (included)`]] });
      break;
    }
    // PATH to Newark Penn: at night and weekends the Hoboken trains to Journal
    // Square, else a World Trade Center train to Exchange Place; then a Newark
    // train, and the shared Newark Penn connections.
    const night = njNight();
    const path = ((board && board.path) || []).filter((x) => x.time >= nowS + 60).sort((a, b) => a.time - b.time);
    const jsq = path.find((x) => /journal/i.test(x.dest || ''));
    const exp = path.find((x) => /world trade/i.test(x.dest || ''));
    const wait = (night ? AIR_MIN.pathNewarkWaitNight : AIR_MIN.pathNewarkWait);
    const way = [jsq && { p: jsq, at: jsq.time + (PATH_RIDE.HOB_JSQ + AIR_MIN.change + wait + PATH_RIDE.JSQ_NWK) * 60, text: `${airPl('PATH', 'p-path')} to Journal Square, then change for Newark` },
      exp && { p: exp, at: exp.time + (PATH_RIDE.HOB_EXP + AIR_MIN.change + wait + PATH_RIDE.EXP_NWK) * 60, text: `${airPl('PATH', 'p-path')} toward World Trade Center to Exchange Place, then change for Newark` }]
      .filter(Boolean).sort((a, b) => a.at - b.at)[0];
    if (way) o.push(...newarkPennOptions([[way.p.time, way.text]], way.at, night, FARES.path, 'PATH'));
  }
  return o;
}
function genericAirportOptions(code, nowS) {
  if (NJ_HUB) return njHubAirportOptions(code, nowS);
  const o = [];
  const toPennLeg = (dep) => [dep - (HUB_AIR.toPenn + 3) * 60, HUB_AIR.toPennText];
  // A subway line from this hub straight to a station (live first train), then the rest.
  const ride = (route, to, fallback) => {
    const from = hubStationFor(route);
    const t = from && from !== to && subwayFromTo(route, from, to, nowS);
    return t ? { t, from, route, mins: subRide(`${route}|${from}|${to}`, fallback) } : null;
  };
  // The LIRR: from this hub's own station (Atlantic Terminal), or from Penn
  // after the subway when Penn is close (not from Jackson Hts: back through
  // Manhattan to Long Island is never the way).
  const viaPenn = !HUB_LIRR && HUB_AIR.toPenn <= 15;
  const lirrLegs = (l, to) => [...(HUB_LIRR ? [] : [toPennLeg(l.leave)]), [l.leave, `${airPl('LIRR', 'p-lirr')} train ${esc(l.train)} to ${to}${HUB_AIR.lirrFrom} (timetable)`]];
  const lirrFare = (l) => (l.fare == null ? null : HUB_LIRR ? l.fare : FARES.subway + l.fare);
  // (l.fare null: the LIRR's own fare from this hub hasn't loaded; see lirr below.)
  const lirrFareText = (l, more) => (l.fare == null ? `The LIRR fare to ${l.station}${more ? `, plus ${money(more)}` : ''} (` : `${money(lirrFare(l) + (more || 0))} one way (`)
    + `${HUB_LIRR ? '' : 'subway, '}LIRR${l.city ? ' CityTicket' : ''}${l.pk ? ' peak' : ''}`;
  const lirr = (station, fallbackMin) => {
    if (!HUB_LIRR && !viaPenn) return null;
    const p = lirrViaPenn(station, nowS);
    if (!p) return null;
    const pk = peakOut(p.leave);
    // From this hub's own station, the LIRR's own fare (Dec 10: Elmont-UBS
    // Arena is outside the city, where CityTicket isn't sold); from Penn, CityTicket.
    const f = HUB_LIRR ? railFare(HUB.lirrCode, { Jamaica: 'JAM', Woodside: 'WDD' }[station]) : null;
    return { leave: p.leave, arrive: p.arrive || p.leave + fallbackMin * 60, train: p.first.train, station, pk,
      fare: HUB_LIRR ? railCost(f, pk) : pk ? FARES.cityPeak : FARES.cityOff, city: HUB_LIRR ? !!(f && f.city) : true };
  };
  if (code === 'JFK' && HUB.airtrainJfk) {
    // Jamaica: AirTrain JFK leaves from here (no live times are published).
    const go = nowS + AIR_MIN.change * 60;
    o.push({ at: go + (AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60, fare: FARES.airtrainJfk, live: false,
      legs: [[go, `${airPl('AirTrain', 'p-air')} to your terminal from ${esc(HUB.short)}`]] });
  } else if (code === 'JFK') {
    const l = lirr('Jamaica', 20);
    if (l) {
      const air = l.arrive + AIR_MIN.change * 60;
      o.push({ at: air + (AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60, fare: lirrFare(l) == null ? null : lirrFare(l) + FARES.airtrainJfk, live: false, tag: 'Scheduled',
        fareText: `${lirrFareText(l, FARES.airtrainJfk)}, AirTrain)`,
        legs: [...lirrLegs(l, 'Jamaica'), [air, `${airPl('AirTrain', 'p-air')} to your terminal`]] });
    }
    // A hub on the 6 with no E (Harlem-125 St): the 6 to 51 St, through to the E at
    // Lexington Av/53 St, as from Grand Central (the same transfer allowance).
    const six = !hubStationFor('E') && ride('6', '630', 15);
    if (six) {
      const e = six.t.time + (six.mins + 5) * 60;
      const air = e + (subRide('E|F11|G06', 23) + AIR_MIN.change) * 60;
      o.push({ at: air + (AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60, fare: FARES.subway + FARES.airtrainJfk,
        legs: [[six.t.time, `${lineName('6')} to 51 St, then walk through to the ${lineName('E')} at Lexington Av/53 St`], [e, `${lineName('E')} to Sutphin Blvd-Archer Av-JFK`], [air, `${airPl('AirTrain', 'p-air')} to your terminal`]] });
    }
    // A hub on the B D with no E or A (Fordham, Dec 10): the B or D to 7 Av for
    // the E, or to 59 St-Columbus Circle for the A (each one station).
    for (const [to, toName, next, dest, destName, onward, fb] of [['D14', '7 Av', 'E', 'G06', 'Sutphin Blvd-Archer Av-JFK', subRide('E|D14|G06', subRide('E|F11|G06', 23) + 3), 25],
      ['A24', '59 St-Columbus Circle', 'A', 'H03', 'Howard Beach-JFK', subRide('A|A24|H03', 51), 22]]) {
      if (hubStationFor(next)) continue;
      const bd = ['B', 'D'].map((rt) => ride(rt, to, fb)).filter(Boolean).sort((a, b) => a.t.time + a.mins * 60 - (b.t.time + b.mins * 60))[0];
      if (!bd) continue;
      const ch = bd.t.time + (bd.mins + AIR_MIN.change + 2) * 60;
      const air = ch + (onward + AIR_MIN.change) * 60;
      o.push({ at: air + (AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60, fare: FARES.subway + FARES.airtrainJfk,
        legs: [[bd.t.time, `${lineName(bd.route)} to ${toName}`], [ch, `${lineName(next)} to ${destName}`], [air, `${airPl('AirTrain', 'p-air')} to your terminal`]] });
    }
    for (const [route, to, name, fb] of [['E', 'G06', 'Sutphin Blvd-Archer Av-JFK', 34], ['A', 'H03', 'Howard Beach-JFK', 48]]) {
      const r = ride(route, to, fb);
      if (!r) continue;
      const air = r.t.time + (r.mins + AIR_MIN.change) * 60;
      o.push({ at: air + (AIR_MIN.airtrainJfkWait + AIR_MIN.airtrainJfkRide) * 60, fare: FARES.subway + FARES.airtrainJfk, legs: [[r.t.time, `${lineName(route)} to ${name}`], [air, `${airPl('AirTrain', 'p-air')} to your terminal`]] });
    }
  } else if (code === 'LGA') {
    // (Not from Atlantic Terminal: its trains go to Jamaica, past Woodside the
    // wrong way. From Jamaica, a through station, the trains to Penn call there.)
    // (Not from Woodside itself, Dec 10: the Q70 leaves from outside, airport.js
    // airportBusOptions, with no ride first.)
    const l = (HUB_LIRR && !HUB.through) || HUB.q70Here ? null : lirr('Woodside', 11);
    const q = l && legBus(Q70_WOODSIDE, l.arrive + AIR_MIN.change * 60, AIR_MIN.q70FromWoodside);
    if (q) {
      o.push({ at: q.at + q.ride * 60, fare: lirrFare(l), live: false, tag: 'Scheduled',
        fareText: `${lirrFareText(l)}; the Q70 is free)`,
        legs: [...lirrLegs(l, 'Woodside'), [q.at, q70Leg(q)]] });
    }
    // The 7 to 74 St-Broadway, then the Q70 (the bus plans file has the E/R to Jackson Hts).
    const r = !HUB.q70Here && ride('7', '710', 22);
    const q2 = r && legBus(Q70_74ST, r.t.time + (r.mins + AIR_MIN.change) * 60, AIR_MIN.q70FromJacksonHts);
    if (q2) {
      o.push({ at: q2.at + q2.ride * 60, fare: FARES.subway, fareText: `${money(FARES.subway)} one way (the Q70 is free)`,
        legs: [[r.t.time, `${lineName('7')} to 74 St-Broadway`], [q2.at, q70Leg(q2, 'Roosevelt Av')]] });
    }
  } else if (code === 'EWR') {
    o.push(...ewrViaPenn(nowS, { toPenn: HUB_AIR.toPenn, toPennText: HUB_AIR.toPennText, toPennPaid: HUB_AIR.toPennPaid, path: hubPathWalk(), wtc: hubWtc() }));
  }
  return o;
}
// ---------- airport helper: St. George (owner, Dec 10: "Build 1-3") ----------
// Every airport starts with the Staten Island Ferry to Whitehall Terminal in
// Manhattan. Its timetable isn't on the board yet (nyc.gov refuses automated
// downloads), so St. George gets the way to go, step by step, with no clock
// times: the ferry, then from Whitehall the subway lines that run there (the
// MTA's subway data: the J at Broad St to Sutphin Blvd-Archer Av-JFK; the R at
// Whitehall St to Jackson Hts-Roosevelt Av; the R and W to Cortlandt St for
// the World Trade Center PATH; the 1 at South Ferry to Penn; the 4 and 5 at
// Bowling Green to Grand Central), then the same connections as every board.
const WHITEHALL_LL = [40.7013, -74.0131];
const STG_FERRY = () => `${airPl('Staten Island Ferry', 'p-ferry')} to Whitehall Terminal, Manhattan (free, about 25 min across)`;
const stgWalk = (id, fb) => { const ll = stnLL(id); return ll ? walkMin(WHITEHALL_LL, ll) : fb; };
function stgGuide(code) {
  const ways = {
    JFK: { steps: [STG_FERRY(), `Walk to Broad St, about ${stgWalk('M23', 6)} min, for the ${lineName('J')} to Sutphin Blvd-Archer Av-JFK`, `${airPl('AirTrain', 'p-air')} to your terminal`],
      fare: `The ferry is free; then ${money(FARES.subway + FARES.airtrainJfk)} (subway and AirTrain)` },
    LGA: { steps: [STG_FERRY(), `${lineName('R')} from Whitehall St to Jackson Hts-Roosevelt Av`, `${airPl('Q70 LaGuardia Link', 'p-sbs')} (free) from Roosevelt Av, ${legEvery(Q70_74ST)}`],
      fare: `The ferry and the Q70 are free; then ${money(FARES.subway)} (subway)` },
    EWR: { steps: [STG_FERRY(), `${lineName('R')} or ${lineName('W')} from Whitehall St to Cortlandt St, then walk through to the World Trade Center PATH station`, `${airPl('PATH', 'p-path')} to Newark Penn Station`, `${airPl('NJ Transit', 'p-njt')} one stop to Newark Airport, then the ${airPl('AirTrain', 'p-air')} to your terminal`],
      fare: 'The ferry is free; then the subway, PATH and NJ Transit fares' },
    ISP: { steps: [STG_FERRY(), `${lineName('1')} from South Ferry to 34 St-Penn Station`, `${airPl('LIRR', 'p-lirr')} to Ronkonkoma`, 'Taxi or ride-hail to the terminal, about 5 min'],
      fare: 'The ferry is free; then the subway, LIRR and taxi fares' },
    SWF: { steps: [STG_FERRY(), `Walk to Bowling Green, about ${stgWalk('420', 4)} min, for the ${lineName('4')} or ${lineName('5')} to Grand Central-42 St`, `${airPl('Metro-North', 'p-mnr')} Hudson Line to Beacon`, `${airPl('Newburgh Beacon Bridge Shuttle', 'p-partner')} (free in 2026) to the terminal, on the runs that stop there`],
      fare: 'The ferry is free; then the subway and Metro-North fares' },
  };
  return ways[code] || null;
}
const stgHubAir = () => ({ id: HUB.id, from: HUB.short, buses: null, guide: stgGuide, toPenn: 0, toGct: 0, toPabt: 0, toPennText: '', toPabtText: '', toGctText: () => '' });
// This hub's part of the airport helper (airport.js calls these).
// (A New Jersey hub: into New York first, njLead; Islip and Stewart use it too.)
const njHubAir = () => ({ id: HUB.id, from: HUB.short, buses: null, lead: njLead, leadLegs: njLeadLegs,
  get toPenn() { const l = njLead(Date.now() / 1000); return l ? Math.round((l.at - Date.now() / 1000) / 60) : 60; } });
const HUB_AIR = IS_PENN ? PENN_AIR : HUB.id === 'gct' ? GCT_AIR : NJ_HUB ? njHubAir() : HUB.ferryFirst ? stgHubAir() : genericHubAir();
const hubAirportOptions = (code, nowS) => (IS_PENN ? pennAirportOptions(code, nowS) : HUB.id === 'gct' ? gctAirportOptions(code, nowS) : genericAirportOptions(code, nowS));
const hubAirportLoad = () => (IS_PENN ? pennAirportLoad() : HUB.id === 'gct' ? gctAirportLoad() : NJ_HUB ? njHubAirportLoad() : HUB.ferryFirst ? null : genericAirportLoad());

