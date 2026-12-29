// Where to (owner, Dec 15, "Mockups to decide" item 7): a trip to any subway or
// Staten Island Railway station from every board (docs/board/where.js and
// docs/subway-net.json). Routes are checked at fixed times against the MTA's
// timetable, without live trains, so they don't depend on the hour the tests
// run; the sheet is checked with the board's own live data.
const { geoRoute } = require('./geosearch-fake');
// (The service notices for the ways: none, not read, so no test depends on
// what the MTA, the LIRR, Metro-North or PATH say today; a test sets its own.)
const loadAll = (p) => p.evaluate(async () => {
  wtNotes = { bus: [], lirr: [], mnr: [], path: [] };
  wtNotesAt = Date.now() + 1e12;
  loadSubwayData();
  await loadSubwayNet();
  await new Promise((r) => { const t = setInterval(() => { if (subwayData) { clearInterval(t); r(); } }, 50); });
});
// In the page: a timetable-only context at a fixed day and hour.
const CTX = `(day, hh, extra = {}) => ({ nowS: Date.now() / 1000, nowM: hh * 60, day: () => day, live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false, ferry: false, ...extra })`;
// In the page: `per` trips at each of five times, to stations picked at random
// (seeded), each against a full search (Dijkstra, any number of rides, the same
// timetable: the trains an hour, the minutes between stops, the MTA's times to
// change, the walkways), and each leg checked.
function sweep(per) {
  let seed = 20261215;
  const rnd = () => { seed = (seed + 0x6D2B79F5) | 0; let x = seed; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  const C = (day, hh) => ({ nowS: 1765800000, nowM: hh * 60, day: () => day, live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false, ferry: false });
  function full(ctx, starts) {
    const ready = new Map(), arr = new Map(), heap = [], done = new Set();
    const push = (s, T) => {
      const c = ready.get(s);
      if (c != null && T >= c) return;
      ready.set(s, T); heap.push([T, s]);
      for (let i = heap.length - 1; i;) { const j = (i - 1) >> 1; if (heap[j][0] <= heap[i][0]) break; [heap[i], heap[j]] = [heap[j], heap[i]]; i = j; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        for (let i = 0; ;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[i], heap[m]] = [heap[m], heap[i]]; i = m; }
      }
      return top;
    };
    for (const s of starts) { push(s.stop, s.at); for (const [u, min] of subwayNet.xfer[s.stop] || []) push(u, s.at + min * 60); }
    while (heap.length) {
      const [T, s] = pop();
      if (done.has(s) || T > ready.get(s)) continue;
      done.add(s);
      const m = ctx.nowM + (T - ctx.nowS) / 60;
      for (const g of netDown(s)) for (const tt of g.tos) {
        const leg = netLeg(ctx, g.rd, s, tt, m);
        if (!leg) continue;
        const A = T + (leg.wait + leg.ride) * 60;
        if (!(arr.get(tt) <= A)) arr.set(tt, A);
        push(tt, A + netChange(tt) * 60);
        for (const [u, min] of subwayNet.xfer[tt] || []) push(u, A + min * 60);
      }
    }
    return arr;
  }
  // The line runs from s to t that hour (or the hour before or after).
  const runs = (ctx, rd, s, tt, m) => (subwayNet.byRd.get(rd) || []).some((q) => {
    const a = q.at.get(s), b = q.at.get(tt);
    return a != null && b != null && b > a && [-60, 0, 60].some((d) => netCount(ctx, q, m + d - q.cum[a]) > 0);
  });
  const starts0 = new Set((HUB.stations || []).map((x) => x.id));
  const pool = wtStationList().filter((e) => e.boro !== 'SI' && !e.ids.some((id) => starts0.has(id) || (subwayNet.xfer[id] || []).some(([u]) => starts0.has(u))));
  const res = { board: HUB.id, trips: 0, none: [], slow: [], worse: 0, faster: [], bad: [], back: 0, ms: 0 };
  for (const [day, hh] of [['weekday', 8], ['weekday', 12], ['saturday', 14], ['sunday', 20], ['weekday', 2]]) {
    const ctx = C(day, hh);
    const arr = full(ctx, wtStarts(ctx.nowS)[0].starts);
    for (let i = 0; i < per; i++) {
      const dest = pool[Math.floor(rnd() * pool.length)];
      const D = new Set(dest.ids), near = wtNear(D, ctx);
      const best = Math.min(...dest.ids.map((id) => arr.get(id) ?? Infinity), ...[...near].map(([u, w]) => (arr.get(u) ?? Infinity) + w.min * 60));
      const t0 = performance.now();
      const trips = wtTrips(dest, ctx.nowS, ctx);
      res.ms += performance.now() - t0;
      res.trips++;
      const tag = `${dest.name} (${dest.lines.join('')}), ${day} ${hh}:00`;
      const min = (x) => Math.round((x - ctx.nowS) / 60);
      if (!trips.length) { if (best < Infinity) res.none.push(`${tag}: none; the full search, ${min(best)} min`); continue; }
      const over = (trips[0].at - best) / 60;
      if (over > 10) res.slow.push(`${tag}: ${min(trips[0].at)} min by ${trips[0].chain.map((c) => c.route || c.kind).join(', ')}; the full search, ${min(best)}`);
      if (over > 20) res.worse++;
      if (over < -1) res.faster.push(`${tag}: ${min(trips[0].at)} min; the full search, ${min(best)}`);
      for (const x of trips) {
        const ch = x.chain, end = ch[ch.length - 1];
        if (!D.has(end.t)) res.bad.push(`${tag}: ends at ${end.t}`);
        let prev = null;
        for (const c of ch) {
          if (c.kind !== 'ride') continue;
          const m = ctx.nowM + (c.dep - ctx.nowS) / 60;
          if (!runs(ctx, `${c.route}|${c.dir}`, c.s, c.t, m)) res.bad.push(`${tag}: the ${c.route} from ${c.s} to ${c.t} at minute ${Math.round(m)}: not in the timetable`);
          if (!(c.at > c.dep)) res.bad.push(`${tag}: the ${c.route} gets there before it leaves`);
          if (prev) {
            const need = prev.t === c.s ? netChange(c.s) : ((subwayNet.xfer[prev.t] || []).find(([u]) => u === c.s) || [])[1];
            if (need == null) res.bad.push(`${tag}: no change from ${prev.t} to ${c.s}`);
            else if (c.dep < prev.at + need * 60 - 1) res.bad.push(`${tag}: a ${Math.round((c.dep - prev.at) / 60)}-min change at ${c.s}, the MTA's is ${need}`);
          } else if (c.dep < ctx.nowS + 60 - 1) res.bad.push(`${tag}: leaves before you're there`);
          prev = c;
        }
        if (end.kind === 'walk' && (end.at - prev.at) / 60 < end.min - 0.01) res.bad.push(`${tag}: the walk to ${end.t} too short`);
        if (x.fare !== FARES.subway) res.bad.push(`${tag}: fare ${x.fare}`);
        if (wtBack(end)) res.back++;
      }
    }
  }
  res.ms = Math.round(res.ms / res.trips);
  return res;
}

module.exports = [
  {
    name: 'Where to: the network file and the station search',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 1500 });
      await loadAll(p);
      const r = await p.evaluate(() => {
        const bad = [];
        for (const q of subwayNet.pats) {
          for (const s of q.ids) if (!subwayData.stops[s]) bad.push(`${q.route} ${s}`);
          if (q.cum.length !== q.ids.length) bad.push(`${q.route}: ${q.cum.length} times for ${q.ids.length} stops`);
          for (const [d, c] of Object.entries(q.counts)) if (!/^(weekday|saturday|sunday)$/.test(d) || c.length !== 28) bad.push(`${q.route} ${d}`);
        }
        const routes = new Set(subwayNet.pats.map((q) => q.route));
        const noPattern = Object.keys(subwayData.routes).filter((r) => !routes.has(r));
        const xferBad = Object.entries(subwayNet.xfer).flatMap(([a, l]) => l.filter(([b, m]) => !subwayData.stops[a] || !subwayData.stops[b] || !(m >= 0 && m < 15)).map(([b]) => `${a}>${b}`));
        const list = wtStationList();
        const pick = (q) => wtSearch(q).map((e) => `${e.name}|${e.lines.join('')}|${e.boro}`);
        return {
          pats: subwayNet.pats.length, st: Object.keys(subwayNet.st).length, bad: bad.slice(0, 5), noPattern, xferBad: xferBad.slice(0, 5),
          stations: list.length, inAll: Object.keys(subwayData.stops).filter((id) => !list.some((e) => e.ids.includes(id))).length,
          s86: pick('86'), times: wtSearch('times square')[0], tsq42: wtSearch('42nd street').map((e) => e.name),
          bedford: pick('bedford av')[0], bed: pick('bedford').slice(0, 2), fl: pick('flushing')[0], ordinal: pick('4th av')[0], none: wtSearch('zzzz').length,
        };
      });
      t.check(r.pats >= 100 && r.st >= 490 && !r.bad.length, `subway-net.json: ${r.pats} line patterns, ${r.st} stations with their borough and complex${r.bad.length ? `; wrong: ${r.bad.join(', ')}` : ''}`);
      t.check(!r.noPattern.length, `every line has its patterns (${r.noPattern.join(', ') || 'all'})`);
      t.check(!r.xferBad.length, `the changes between parts of a station: known stations, under 15 min${r.xferBad.length ? ` (${r.xferBad.join(', ')})` : ''}`);
      t.check(r.stations >= 420 && r.stations <= 496 && r.inAll === 0, `${r.stations} stations to search, one per complex, every stop in one (${r.inAll} left out)`);
      t.check(r.s86.length >= 6 && r.s86.every((x) => x.startsWith('86 St|')) && new Set(r.s86).size === r.s86.length, `"86": every 86 St, told apart by lines and borough (${r.s86.join('; ')})`);
      t.check(r.times && r.times.name === 'Times Sq-42 St' && r.times.ids.includes('A27') && r.times.names.includes('42 St-Port Authority Bus Terminal'), `"times square": Times Sq-42 St, with 42 St-Port Authority in its complex (${r.times && r.times.names.join(', ')})`);
      t.check(r.tsq42.includes('Times Sq-42 St') && r.tsq42.some((x) => /^42 St-Bryant Pk/.test(x)), `"42nd street" reads as 42 St (${r.tsq42.join('; ')})`);
      t.check(r.bedford === 'Bedford Av|L|Bk', `"bedford av": Bedford Av, the L, Brooklyn first (${r.bedford})`);
      t.check(r.bed[0] === 'Bedford Av|L|Bk' && /^Bedford Park Blvd\|BD\|Bx/.test(r.bed[1]) && r.fl === 'Flushing-Main St|7|Q', `the busiest station first: "bedford", Bedford Av on the L, then Bedford Park Blvd; "flushing", Flushing-Main St (${r.bed.join('; ')}; ${r.fl})`);
      t.check(/^4 Av-9 St\|/.test(r.ordinal || ''), `"4th av" finds 4 Av-9 St (${r.ordinal})`);
      t.check(r.none === 0, 'no match, nothing listed');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Where to: routes by the timetable (weekday noon, Saturday, 2 AM)',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 1500 });
      await loadAll(p);
      const r = await p.evaluate((CTX) => {
        const C = eval(CTX);
        const go = (q, day, hh, extra) => {
          const dest = wtSearch(q)[0], ctx = C(day, hh, extra);
          const trips = wtTrips(dest, ctx.nowS, ctx);
          return trips.map((x) => ({ min: Math.round((x.at - ctx.nowS) / 60), changes: x.changes, legs: x.chain.map((c) => `${[c.route, ...(c.alts || [])].join('/')}:${c.s}>${c.t}`), fare: x.fare, text: x.fareText }));
        };
        const t0 = performance.now();
        const out = {
          bedford: go('bedford av', 'weekday', 12), flushing: go('flushing main', 'weekday', 12), jamaica: go('jamaica center', 'weekday', 12),
          rockaway: go('rockaway park', 'saturday', 14), wakefield: go('wakefield', 'weekday', 12), court: go('court sq', 'weekday', 12),
          night: go('bedford av', 'weekday', 2), bpb: go('bedford park blvd', 'weekday', 2), here: go('times sq', 'weekday', 12),
        };
        out.ms = Math.round((performance.now() - t0) / 9);
        return out;
      }, CTX);
      const f = (x) => (x[0] ? `${x[0].min} min, ${x[0].legs.join(' then ')}` : 'none');
      const b = r.bedford[0];
      t.check(b && b.changes === 1 && /^(N|Q|R|W|1|2|3)/.test(b.legs[0]) && /^L:/.test(b.legs[1]) && b.min >= 15 && b.min <= 40, `Times Sq to Bedford Av, weekday noon: one change, to the L (${f(r.bedford)})`);
      t.check(r.flushing[0] && r.flushing[0].changes === 0 && /^7:/.test(r.flushing[0].legs[0]) && r.flushing[0].min <= 50, `to Flushing-Main St: the 7, no change (${f(r.flushing)})`);
      t.check(r.jamaica[0] && r.jamaica[0].changes === 0 && /^E:A27>/.test(r.jamaica[0].legs[0]), `to Jamaica Center: the E from 42 St-Port Authority (${f(r.jamaica)})`);
      t.check(r.rockaway[0] && /^A:/.test(r.rockaway[0].legs[0]) && /^H:H04>/.test(r.rockaway[0].legs[r.rockaway[0].legs.length - 1]), `Saturday to Rockaway Park: the A, then the shuttle from Broad Channel (${f(r.rockaway)})`);
      t.check(r.wakefield[0] && r.wakefield[0].changes === 0 && /^2:127>/.test(r.wakefield[0].legs[0]), `to Wakefield-241 St: the 2 (${f(r.wakefield)})`);
      const mains = r.court.map((x) => x.legs.map((l) => l.split(':')[0]));
      t.check(r.court.length >= 2 && mains[0].join() !== mains[1].join() && r.court.every((x) => x.min < 40), `to Court Sq: two ways on different lines (${r.court.map((x) => `${x.min} min ${x.legs.join(' then ')}`).join('; ')})`);
      const sig = r.night.map((x) => x.legs.map((l) => l.split(':')[1]).join());
      t.check(r.night.length >= 1 && new Set(sig).size === sig.length && r.night.every((x) => x.legs.every((l) => !l.split(':')[0].split('/').some((r) => r === 'W' || r === 'B'))), `2 AM to Bedford Av: no line that isn't running, and the same stations shown once ("N/Q": ${f(r.night)})`);
      t.check(r.bpb.length && r.bpb.every((x) => x.legs.every((l) => !/^B[:/]/.test(l))), `2 AM to Bedford Park Blvd: the D, not the B (it doesn't run at night) (${f(r.bpb)})`);
      t.check(r.bedford.every((x) => x.fare === 3 && /\$3\.00 one way; changes between subway lines are free/.test(x.text)), `$3.00, changes free (${b && b.text})`);
      t.check(!r.here.length, 'to the board\'s own station: no trip');
      t.check(r.ms < 400, `quick enough on a phone (${r.ms} ms a trip here)`);
      await p.close2();
    },
  },
  {
    name: 'Where to: the first train live from the board; service notices; step-free',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 1500 });
      await loadAll(p);
      await p.evaluate(() => loadAda());
      // (The track shapes: "No [L] between" is read along them. The board loads them
      // when a notice needs them, which some days none does.)
      await p.evaluate(() => loadSubwayShapes());
      const r = await p.evaluate((CTX) => {
        const C = eval(CTX);
        const dest = (q) => wtSearch(q)[0];
        const nowS = Date.now() / 1000;
        // A Q leaving in 2 minutes, listed on the board: it's the first train.
        const q = subwayNet.byRd.get('Q|S').find((x) => x.at.has('R16'));
        const stops = q.ids.slice(q.at.get('R16'));
        const live = { ok: true, by: new Map([['Q|S|R16', [{ time: nowS + 120, stops, track: 'A1' }]]]) };
        const withLive = wtTrips(dest('bedford av'), nowS, C('weekday', 12, { live, nowS }));
        // The board reads the Q here and lists none in the next hour: not running from here.
        const noQ = wtTrips(dest('bedford av'), nowS, C('weekday', 12, { live: { ok: true, by: new Map() }, liveLines: new Set(['Q|R16']), nowS }));
        // A notice: the L isn't stopping at Bedford Av.
        const closed = wtTrips(dest('bedford av'), nowS, C('weekday', 12, { closed: new Map([['L', new Set(['L08'])]]) }));
        // The same about the trains one way only (Dec 25): Brooklyn-bound ones, then Manhattan-bound ones.
        const oneWay = ['S', 'N'].map((d) => wtTrips(dest('bedford av'), nowS, C('weekday', 12, { closed: new Map([[`L|${d}`, new Set(['L08'])]]) })).flatMap((x) => x.chain.map((c) => `${c.route}|${c.dir}:${c.t}`)).filter((x) => /^L/.test(x)));
        // How the notices are read: a one-way skip, a notice about two lines, one with no direction.
        const realN = board.notices.subway, mk = (id, lines, type, text, affected) => ({ id, carrier: 'subway', type, lines, text, desc: '', affected, activeNow: true, periods: [], where: [] });
        board.notices.subway = [mk('c1', ['1'], 'Planned - Stops Skipped', 'Downtown [1] skips 125 St', { 1: ['116'] }), mk('c2', ['E', 'F'], 'Planned - Stops Skipped', 'In Queens, Manhattan-bound [E][F] skips Sutphin Blvd and Briarwood', { E: ['F05'], F: ['F04', 'F05'] }), mk('c3', ['L'], 'Planned - Part Suspended', 'No [L] between Bedford Av and Broadway Junction', { L: ['L10', 'L11'] })];
        const read = Object.fromEntries([...netClosed()].map(([k, v]) => [k, [...v].sort().join()]));
        board.notices.subway = realN;
        // Step-free: a station with no elevator or ramp can't be reached; every stop of a way there is step-free.
        const noSf = Object.keys(subwayAda).find((id) => adaOf(id) && adaOf(id).none && subwayNet.st[id] && subwayNet.st[id][0] === 'M' && wtStationList().find((e) => e.ids.includes(id) && e.ids.every((x) => adaOf(x) && adaOf(x).none)));
        const e = wtStationList().find((x) => x.ids.includes(noSf));
        const sfTo = wtTrips(e, nowS, C('weekday', 12, { stepFree: true }));
        const anyTo = wtTrips(e, nowS, C('weekday', 12));
        const sfOk = dest('jamaica center');
        const sfTrips = wtTrips(sfOk, nowS, C('weekday', 12, { stepFree: true }));
        const sfLegs = sfTrips.flatMap((x) => x.chain.filter((c) => c.kind === 'ride').flatMap((c) => [[c.s, c.dir], [c.t, c.dir]]));
        return {
          live: withLive.map((x) => ({ live: x.live, dep: x.chain[0].dep - nowS, first: x.chain[0].route, track: x.chain[0].train && x.chain[0].train.track })),
          oneWay, read, noQ: noQ.flatMap((x) => [x.chain[0].route]), closed: closed.length, closedLegs: closed.flatMap((x) => x.chain.map((c) => `${c.route}:${c.t}`)),
          noSf: e && e.name, sfTo: sfTo.length, anyTo: anyTo.length, sfTrips: sfTrips.length, sfBad: sfLegs.filter(([s, d]) => adaDirOk(s, d) === false).map(([s]) => s),
        };
      }, CTX);
      t.check(r.live.some((x) => x.live && x.first === 'Q' && Math.round(x.dep) === 120 && x.track === 'A1'), `the Q the board lists, in 2 min: the first train, marked live with its track (${JSON.stringify(r.live)})`);
      t.check(!r.noQ.includes('Q'), `a line the board reads here with none listed in the next hour: not taken from here (${r.noQ.join(', ')})`);
      t.check(!r.closedLegs.includes('L:L08'), `a notice says the L isn't stopping at Bedford Av: no way gets off the L there (${r.closed} ways: ${r.closedLegs.join(', ')})`);
      t.check(!r.oneWay[0].includes('L|S:L08') && r.oneWay[1].includes('L|S:L08'), `about Brooklyn-bound trains only: past it and back on a Manhattan-bound L at best; about Manhattan-bound ones: the L there as usual (${r.oneWay.map((x) => x.join(', ')).join(' / ')})`);
      const two = Object.entries(r.read).filter(([k]) => /^[EF]\|/.test(k)).map(([k, v]) => `${k} ${v}`).sort().join('; ');
      t.check(r.read['1|S'] === '116' && !r.read['1'] && /^E\|([NS]) F05; F\|\1 F04,F05$/.test(two) && r.read.L === 'L10,L11,L12,L13,L14,L15,L16,L17,L19,L20,L21', `the notices read: "Downtown [1] skips" for downtown trains only; "[E][F] skips" for each line; "No [L] between" both ways, not its ends (${JSON.stringify(r.read)})`);
      t.check(r.noSf && r.anyTo > 0 && r.sfTo === 0, `step-free: no way to ${r.noSf}, which has no elevator or ramp (${r.anyTo} ways otherwise)`);
      t.check(r.sfTrips > 0 && !r.sfBad.length, `step-free to Jamaica Center: every station boarded, changed at and left is step-free that way (${r.sfTrips} ways${r.sfBad.length ? `; not: ${r.sfBad.join(', ')}` : ''})`);
      await p.close2();
    },
  },
  {
    // (Dec 15: patterns with under 10 timetable trips were left out, which took
    // the Z, the J's skip-stop runs and the Staten Island Railway's expresses
    // with them; then the J past 121 St and back, a way 19 min slower with two
    // more changes, and "1 stop" to Great Kills when half the trains make 12.)
    name: 'Where to: rush hour (the J and the Z, the Staten Island Railway\'s expresses); only ways worth taking',
    async run(h, t) {
      const p = await h.open('jam.html', { settle: 1500 });
      await loadAll(p);
      const r = await p.evaluate((CTX) => {
        const C = eval(CTX);
        const go = (q, day, hh) => {
          const dest = wtSearch(q)[0], ctx = C(day, hh);
          return wtTrips(dest, ctx.nowS, ctx).map((x) => ({ min: (x.at - ctx.nowS) / 60, rides: x.chain.length, legs: x.chain.map((c) => `${c.route}:${c.dir}:${c.s}>${c.t}`) }));
        };
        // St. George to Great Kills, weekdays at 7:10 AM: the leg, and what the timetable says.
        const ctx = C('weekday', 7), m = 7 * 60 + 10, by = new Map();
        for (const q of subwayNet.byRd.get('SI|S') || []) {
          const a = q.at.get('S31'), b = q.at.get('S19');
          if (a == null || b == null || b <= a) continue;
          const c = netCount(ctx, q, m - q.cum[a]);
          if (c) by.set(b - a, (by.get(b - a) || 0) + c);
        }
        const leg = netLeg(ctx, 'SI|S', 'S31', 'S19', m);
        return {
          z: subwayNet.pats.filter((q) => q.route === 'Z').length, jzRush: subwayNet.pats.filter((q) => q.route === 'J' && q.counts.weekday && q.counts.weekday[7] && !q.counts.weekday[12]).length,
          to121: go('121 st', 'weekday', 7), marcy: go('marcy av', 'weekday', 12), flushing: go('flushing main', 'weekday', 17),
          sir: leg && { stops: leg.b - leg.a, or: leg.or }, sirBy: [...by],
        };
      }, CTX);
      const back = (w) => w.legs.some((l, i) => i && l.split(':')[0] === w.legs[i - 1].split(':')[0] && l.split(':')[1] !== w.legs[i - 1].split(':')[1]);
      const show = (ws) => ws.map((w) => `${Math.round(w.min)} min ${w.legs.map((l) => l.replace(/:[NS]:/, ':')).join(' then ')}`).join('; ') || 'none';
      t.check(r.z >= 2 && r.jzRush >= 1, `the Z and the J's rush-hour runs are in the timetable file (${r.z} Z patterns, ${r.jzRush} J rush-hour only)`);
      t.check(r.to121.length >= 1 && !r.to121.some(back) && r.to121[0].min < 30, `Jamaica to 121 St at 7 AM: no way rides a line past it and back (${show(r.to121)})`);
      // The others against the fastest: fewer changes at most 15 min slower; another
      // line within 20 min with no more changes, 10 with one more, 5 with two.
      const fair = (ws) => {
        const best = ws.reduce((a, b) => (b.min < a.min ? b : a), ws[0]);
        return ws.every((w) => w === best || (w.rides < best.rides ? w.min - best.min <= 15 : w.min - best.min < [20, 10, 5][Math.min(2, w.rides - best.rides)]));
      };
      t.check(r.marcy.length >= 1 && fair(r.marcy) && /^J:/.test(r.marcy[0].legs[0]), `Jamaica to Marcy Av at noon: the J, and nothing much slower (${show(r.marcy)})`);
      t.check(r.flushing.length >= 1 && fair(r.flushing) && !r.flushing.some(back), `Jamaica to Flushing at 5 PM: only ways worth taking (${show(r.flushing)})`);
      const top = [...r.sirBy].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
      t.check(r.sir && top && r.sir.stops === top[0] && r.sir.or.length === r.sirBy.length - 1 && r.sirBy.every(([k]) => k === top[0] || r.sir.or.includes(k)),
        `St. George to Great Kills at 7:10 AM: the stops most trains make, the others noted (${r.sir && r.sir.stops}, or ${r.sir && r.sir.or.join(', ')}; the timetable: ${r.sirBy.map(([k, c]) => `${c} making ${k}`).join(', ')})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // The plan (Dec 14): "a few hundred trips are compared with the timetables".
    // From four boards in four boroughs, at five fixed times, to stations picked
    // at random (the same each run): each trip against a full search of the
    // same timetable (any number of changes), and each leg against the
    // timetable's hours and the MTA's times to change. (Dec 15: it found the
    // fastest ways that need a third change, from Parkchester 12 to 24 min
    // sooner, and Junius St to Livonia Av through the walkway.)
    name: 'Where to: 400 trips at fixed times, each compared with a full search of the timetable',
    async run(h, t) {
      const all = { trips: 0, none: [], slow: [], worse: 0, faster: [], bad: [], back: 0, ms: [] };
      for (const page of ['tsq.html', 'pkc.html', 'fbc.html', 'jam.html']) {
        const p = await h.open(page, { settle: 1500 });
        await loadAll(p);
        const r = await p.evaluate(sweep, 20);
        all.trips += r.trips; all.back += r.back; all.worse += r.worse; all.ms.push(`${r.board} ${r.ms}`);
        for (const k of ['none', 'slow', 'faster', 'bad']) all[k].push(...r[k].map((x) => `${r.board}: ${x}`));
        t.check(!p.errors.length, `${page}: no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
        await p.close2();
      }
      const few = (l) => l.slice(0, 3).join('; ');
      t.check(all.trips === 400, `${all.trips} trips (ms a trip: ${all.ms.join(', ')})`);
      t.check(!all.none.length, `a way to every station the full search reaches${all.none.length ? ` (${all.none.length}: ${few(all.none)})` : ''}`);
      t.check(!all.bad.length, `every leg runs at that hour, every change takes at least the MTA's time, the fare is the subway's${all.bad.length ? ` (${all.bad.length}: ${few(all.bad)})` : ''}`);
      t.check(!all.faster.length, `none faster than the full search${all.faster.length ? ` (${few(all.faster)})` : ''}`);
      t.check(all.slow.length <= 8 && !all.worse, `the fastest way within 10 min of the full search's (${all.slow.length} more, none over 20${all.slow.length ? `: ${few(all.slow)}` : ''})`);
      t.check(all.back <= 4, `ways that ride a line and then the same line back: only when there's no other (${all.back})`);
    },
  },
  {
    name: 'Where to: the Staten Island Ferry, both ways',
    async run(h, t) {
      const res = {};
      for (const [page, q] of [['wtc.html', 'tottenville'], ['stg.html', 'times sq']]) {
        const p = await h.open(page, { settle: 1500 });
        await loadAll(p);
        res[page] = await p.evaluate(async (q) => {
          loadSiFerry();
          await new Promise((r) => { const t = setInterval(() => { if (sifData !== undefined) { clearInterval(t); r(); } }, 50); });
          const nowS = Date.now() / 1000;
          const ctx = { ...wtCtx(nowS), live: { ok: false, by: new Map() } };
          const trips = wtTrips(wtSearch(q)[0], nowS, ctx);
          return { ferry: ctx.ferry, trips: trips.map((x) => ({ legs: x.chain.map((c) => (c.kind === 'ferry' ? `ferry:${c.from}>${c.to}` : `${c.route}:${c.s}>${c.t}`)), text: x.fareText, fare: x.fare })) };
        }, q);
        t.check(!p.errors.length, `${page}: no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
        await p.close2();
      }
      const w = res['wtc.html'], s = res['stg.html'];
      const wl = (w.trips[0] || {}).legs || [];
      t.check(w.ferry && wl.includes('ferry:whitehall>stgeorge') && /^SI:S31>S09$/.test(wl[wl.length - 1] || ''), `World Trade Center to Tottenville: the subway to the ferry, the ferry, then the Staten Island Railway (${wl.join(' then ')})`);
      t.check(w.trips[0] && w.trips[0].fare === 3 && /^\$3\.00 one way \(the ferry is free\): the change from the subway to the Staten Island Railway is free$/.test(w.trips[0].text), `its fare: one, the ferry free and the change from the subway to the railway free (the MTA's tariff, section VI) (${w.trips[0] && w.trips[0].text})`);
      const sl = (s.trips[0] || {}).legs || [];
      t.check(sl[0] === 'ferry:stgeorge>whitehall' && sl.length >= 2, `St. George to Times Sq: the ferry first, then the subway (${sl.join(' then ')})`);
      t.check(s.trips[0] && s.trips[0].fare === 3 && /the ferry is free/.test(s.trips[0].text), `$3.00, the ferry free (${s.trips[0] && s.trips[0].text})`);
    },
  },
  {
    // (Dec 15: typed before the stations were in, the list stayed on
    // "Loading…" until the next key; only the timetable's arrival redrew it.)
    name: 'Where to: typed before the stations are in, the list comes when they are',
    async run(h, t) {
      let release;
      const held = new Promise((r) => { release = r; });
      const p = await h.open('tsq.html', { settle: 300, routes: [[/subway-data\.json/, async (r) => { await held; r.continue(); }]] });
      const before = await p.evaluate(() => subwayData === undefined);
      await p.tap('#where-btn');
      await p.waitForSelector('#wt-q');
      await p.fill('#wt-q', 'bedford av');
      await p.waitForTimeout(800);
      const waiting = await p.evaluate(() => document.getElementById('chg-below').textContent);
      release();
      await p.waitForFunction(() => document.querySelectorAll('#wt-results [data-wt]').length > 0, null, { timeout: 20000 }).catch(() => {});
      const found = await p.evaluate(() => [...document.querySelectorAll('#wt-results [data-wt]')].map((b) => b.querySelector('.wt-nm b').textContent));
      t.check(before && /Loading/.test(waiting), `the stations not in yet: it says so (${waiting.slice(0, 60)})`);
      t.check(found[0] === 'Bedford Av', `when they're in, what was typed is searched (${found.join(', ') || 'nothing'})`);
      await p.press('#wt-q', 'Enter');
      await p.waitForFunction(() => document.querySelectorAll('#chg-below .wt-card').length > 0, null, { timeout: 10000 }).catch(() => {});
      const ways = await p.evaluate(() => document.querySelectorAll('#chg-below .wt-card').length);
      t.check(ways >= 1, `then Enter picks the first: the ways to Bedford Av (${ways})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Where to: the sheet, from "Where to?" beside "To the airport"',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 2500 });
      await p.evaluate(() => { try { localStorage.removeItem('whereRecent'); } catch {} });
      const btn = await p.evaluate(() => { const b = document.getElementById('where-btn'); return b && { text: b.textContent.trim(), next: (b.nextElementSibling || {}).id, shown: !!b.offsetParent, popup: b.getAttribute('aria-haspopup') }; });
      t.check(btn && btn.text === 'Where to?' && btn.next === 'to-airport' && btn.shown && btn.popup === 'dialog', `"Where to?" right before "To the airport" (${JSON.stringify(btn)})`);
      await p.tap('#where-btn');
      await p.waitForFunction(() => document.getElementById('wt-q') && subwayNet, null, { timeout: 20000 });
      await p.waitForTimeout(300);
      const open = await p.evaluate(() => ({ open: $('change').open, h: $('chg-h').textContent, kind: $('chg-kind').textContent, focus: document.activeElement && document.activeElement.id, hint: $('chg-below').textContent, map: $('chg-map').hidden }));
      const from0 = await p.evaluate(() => [(document.querySelector('.wt-from b') || {}).textContent, (document.querySelector('.wt-from small') || {}).textContent].join(' · '));
      t.check(open.open && open.h === 'Where to?' && /^Trip planner · Times Sq/.test(open.kind) && from0 === 'Times Sq–42 St · this board' && open.map, `the sheet: "Where to?", from this board (${open.kind}; From ${from0})`);
      t.check(open.focus === 'wt-q' && /496 subway and Staten Island Railway stations/.test(open.hint), `the search box ready to type in, and what it covers (${open.focus})`);
      await p.fill('#wt-q', 'bedford');
      await p.waitForTimeout(200);
      const hits = await p.evaluate(() => [...document.querySelectorAll('#wt-results .wt-res')].map((b) => ({ name: b.querySelector('.wt-nm b').textContent, lines: [...b.querySelectorAll('.bullet')].map((x) => x.textContent).join(''), boro: b.querySelector('.wt-boro').textContent })));
      t.check(hits.some((x) => x.name === 'Bedford Av' && x.lines === 'L' && x.boro === 'Brooklyn') && hits.some((x) => /^Bedford Park Blvd/.test(x.name) && x.boro === 'Bronx'), `"bedford": the stations, their lines and borough (${hits.map((x) => `${x.name} ${x.lines} ${x.boro}`).join('; ')})`);
      await p.tap('#wt-results [data-wt] >> text=Bedford Av');
      await p.waitForTimeout(600);
      const trip = await p.evaluate(() => ({
        to: (document.querySelector('.wt-to b') || {}).textContent, change: !!document.querySelector('.wt-to [data-wt-search]'),
        cards: [...document.querySelectorAll('#chg-below .wt-card')].map((c) => ({ tags: [...c.querySelectorAll('.tagx')].map((x) => x.textContent), t: c.querySelector('.t').textContent, last: c.querySelector('.legs li:last-child').textContent, fare: c.querySelector('.air-fare').textContent, legs: c.querySelectorAll('.legs li').length })),
        same: (document.querySelector('.wt-same') || {}).textContent || '', note: [...document.querySelectorAll('#chg-below .cm-live')].map((x) => x.textContent).join(' '),
        wide: $('change').querySelector('.cm-body').scrollWidth <= $('change').querySelector('.cm-body').clientWidth + 1,
        recent: JSON.parse(localStorage.getItem('whereRecent') || '[]'),
      }));
      const c0 = trip.cards[0] || {};
      t.check(trip.to === 'Bedford Av' && trip.change, `the station picked, with "Change" (${trip.to})`);
      t.check(trip.cards.length >= 1 && c0.tags.includes('Fastest') && /^Arrive at Bedford Av \(estimated\)/.test(c0.last.replace(/^~?\d{1,2}:\d\d [AP]M/, '')) && c0.legs >= 3, `the ways there, fastest first, to "Arrive at Bedford Av" (${trip.cards.map((c) => `${c.tags.join('/')} ${c.t}, ${c.legs} lines`).join('; ')})`);
      t.check(trip.cards.every((c) => /\$3\.00 one way/.test(c.fare) && /(\d change|no change)/.test(c.fare)), `each with its fare and changes (${c0.fare})`);
      t.check(trip.cards.length < 2 || /Every way here costs the same: \$3\.00 one way/.test(trip.same), `fastest first, one fare for every way (${trip.same || 'one way'})`);
      t.check(/MTA’s timetable/.test(trip.note) && /Check before you travel/.test(trip.note), 'where the times come from, and check before you travel');
      t.check(trip.wide, 'nothing runs off the side');
      t.check(trip.recent[0] && /^c\d+$/.test(trip.recent[0]), `kept as a recent place on this device (${trip.recent.join()})`);
      await p.tap('.wt-to [data-wt-search]');
      await p.waitForTimeout(300);
      const back = await p.evaluate(() => ({ focus: document.activeElement && document.activeElement.id, h: (document.querySelector('.wt-h') || {}).textContent, recent: [...document.querySelectorAll('#wt-results .wt-nm b')].map((x) => x.textContent) }));
      t.check(back.focus === 'wt-q' && back.h === 'Recent' && back.recent[0] === 'Bedford Av', `"Change": the search again, Bedford Av under Recent (${JSON.stringify(back)})`);
      await p.fill('#wt-q', 'times sq');
      await p.keyboard.press('Enter');
      await p.waitForTimeout(400);
      t.check(/this board’s station: you’re here/.test(await p.evaluate(() => $('chg-below').textContent)), 'Enter picks the first match; Times Sq from Times Sq: you\'re here');
      await p.tap('#chg-close');
      await p.waitForTimeout(300);
      t.check(await p.evaluate(() => !$('change').open && changeOpen === null), 'Close closes it');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Owner, Dec 15 (route me, step 1): "Could we have a way to enter an
    // address or station name for the route me feature?" From: this board,
    // or any station; from there, the first train live from the MTA's feed for
    // that station's lines. Here the feed's read is made up (the Q toward
    // Manhattan at Kings Hwy, 4 min away; no B), so the ways are the same
    // whenever the tests run.
    name: 'Where to: From any station (route me, step 1): Change, This board, Cancel; the ways start there, the first train live from its feed',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(() => { try { localStorage.removeItem('whereRecent'); } catch {} });
      await p.evaluate(() => openWhere());
      await p.waitForFunction(() => document.getElementById('wt-q'), null, { timeout: 20000 });
      await p.tap('.wt-from [data-wt-from-edit]');
      await p.waitForTimeout(300);
      const ed = await p.evaluate(() => ({ focus: document.activeElement && document.activeElement.id, here: (document.querySelector('#chg-below [data-wt-from]') || {}).textContent, to: !!document.getElementById('wt-q'), label: $('wt-fq') && $('wt-fq').getAttribute('aria-label'), map: $('chg-map').hidden }));
      t.check(ed.focus === 'wt-fq' && ed.label === 'From: a station or an address' && ed.here === 'Times Sq–42 StThis board' && !ed.to && ed.map, `Change: the From box ready to type in, this board first (${JSON.stringify(ed)})`);
      await p.tap('[data-wt-from-cancel]');
      await p.waitForTimeout(300);
      const back = await p.evaluate(() => ({ from: (document.querySelector('.wt-from b') || {}).textContent, q: !!document.getElementById('wt-q'), fq: !!document.getElementById('wt-fq'), focus: document.activeElement && document.activeElement.dataset.wtFromEdit !== undefined, board: !!document.querySelector('.wt-from .wt-board') }));
      t.check(back.from === 'Times Sq–42 St' && back.q && !back.fq && back.focus && !back.board, `Cancel: from this board still (no link to it), the search for where to (${JSON.stringify(back)})`);
      await p.tap('.wt-from [data-wt-from-edit]');
      await p.fill('#wt-fq', 'kings hwy');
      await p.waitForTimeout(200);
      const hits = await p.evaluate(() => [...document.querySelectorAll('#wt-results [data-wt-from]')].map((b) => `${b.querySelector('.wt-nm b').textContent} ${[...b.querySelectorAll('.bullet')].map((x) => x.textContent).join('')}`));
      t.check(hits.includes('Kings Hwy BQ') && hits.includes('Kings Hwy F') && hits.some((x) => /^Kings Hwy N/.test(x)), `"kings hwy": the three, by their lines (${hits.join('; ')})`);
      // The made-up feed read for Kings Hwy (B, Q), never old during the test.
      const key = await p.evaluate(() => {
        const f = wtSearch('kings hwy').find((e) => e.lines.join('') === 'BQ'), now = Math.floor(Date.now() / 1000);
        const q = subwayNet.pats.find((x) => x.route === 'Q' && x.dir === 'N' && f.ids.some((id) => x.at.has(id)));
        const s = f.ids.find((id) => q.at.has(id));
        window.__kh = { s, dep: now + 240 };
        wtFromLiveData.set(f.key, { at: Date.now() + 3600e3, ok: true, by: new Map([[`Q|N|${s}`, [{ time: now + 240, stops: q.ids.slice(q.at.get(s)) }]]]), lines: new Set(f.ids.flatMap((id) => [...subwayNet.lines.get(id)].map((r) => `${r}|${id}`))) });
        return f.key;
      });
      await p.tap(`#wt-results [data-wt-from="${key}"]`);
      await p.waitForTimeout(300);
      const picked = await p.evaluate(() => ({ from: (document.querySelector('.wt-from b') || {}).textContent, lines: [...document.querySelectorAll('.wt-from .bullet')].map((x) => x.textContent).join(''), boro: (document.querySelector('.wt-from small') || {}).textContent, focus: document.activeElement && document.activeElement.id, recent: JSON.parse(localStorage.getItem('whereRecent') || '[]') }));
      t.check(picked.from === 'Kings Hwy' && picked.lines === 'BQ' && picked.boro === 'Brooklyn' && picked.focus === 'wt-q' && picked.recent[0] === key, `picked: From Kings Hwy (B Q, Brooklyn), kept as a recent place, then the search for where to (${JSON.stringify(picked)})`);
      // (With no recent places, the hint says where the ways start.)
      const hint = await p.evaluate(() => { localStorage.removeItem('whereRecent'); wtResults(); return $('chg-below').textContent; });
      t.check(/The ways there start at Kings Hwy, with the MTA’s live times for the first train/.test(hint), `the hint: where the ways start (${hint})`);
      await p.fill('#wt-q', 'union sq');
      await p.waitForTimeout(200);
      await p.press('#wt-q', 'Enter');
      await p.waitForTimeout(600);
      const ways = await p.evaluate(() => ({
        to: (document.querySelector('.wt-to b') || {}).textContent, from: (document.querySelector('.wt-from b') || {}).textContent,
        cards: [...document.querySelectorAll('#chg-below .wt-card')].map((c) => ({ tags: [...c.querySelectorAll('.tagx')].map((x) => x.textContent), first: c.querySelector('.legs li').textContent, fare: c.querySelector('.air-fare').textContent })),
        first: whereTrips[0] && whereTrips[0].chain[0], kh: window.__kh, start: whereTrips[0] && wtWayStops(whereTrips[0])[0].html,
        note: [...document.querySelectorAll('#chg-below .cm-live')].map((x) => x.textContent).join(' '),
      }));
      const c0 = ways.cards[0] || {};
      t.check(ways.from === 'Kings Hwy' && /Union Sq/.test(ways.to) && ways.cards.length >= 1, `From Kings Hwy to ${ways.to}: ${ways.cards.length} way(s)`);
      t.check(ways.first && ways.first.route === 'Q' && ways.first.live && ways.first.s === ways.kh.s && ways.first.dep === ways.kh.dep && c0.tags.includes('Live') && /^\d{1,2}:\d\d [AP]MQ toward /.test(c0.first) && / · live/.test(c0.first), `the first train: the Q from Kings Hwy, live, at its time (${c0.first})`);
      t.check(ways.cards.every((c) => /\$3\.00 one way/.test(c.fare)) && /^Start here: take/.test(ways.start || ''), `the subway fare; the map's first label "Start here" (${ways.start})`);
      t.check(/live from the MTA’s feed at Kings Hwy where marked live/.test(ways.note), 'where the first train comes from');
      // (Route me, step 3: each end's own board, a hub's or a board for any station.)
      const boards = await p.evaluate(() => [...document.querySelectorAll('.wt-from .wt-board, .wt-to .wt-board')].map((a) => `${a.closest('.wt-from') ? 'from' : 'to'} ${a.getAttribute('href')} ${a.getAttribute('aria-label')}`));
      t.check(boards.length === 2 && boards[0] === 'from station.html?s=D35 Kings Hwy: its board' && /^to usq\.html .*Union Sq: its board$/.test(boards[1]), `Board: each end's own (${boards.join('; ')})`);
      // The same station: where this trip starts.
      await p.tap('.wt-to [data-wt-search]');
      await p.fill('#wt-q', 'kings hwy');
      await p.waitForTimeout(200);
      await p.tap(`#wt-results [data-wt="${key}"]`);
      await p.waitForTimeout(400);
      t.check(/Kings Hwy is where this trip starts\./.test(await p.evaluate(() => $('chg-below').textContent)), 'To the station it starts from: says so');
      // Back to this board, from the From box: the ways from Times Sq again.
      await p.tap('.wt-from [data-wt-from-edit]');
      await p.waitForTimeout(200);
      await p.tap('#chg-below [data-wt-from=""]');
      await p.waitForTimeout(600);
      const home = await p.evaluate(() => ({ from: [(document.querySelector('.wt-from b') || {}).textContent, (document.querySelector('.wt-from small') || {}).textContent].join(' · '), n: document.querySelectorAll('#chg-below .wt-card').length, s: whereTrips[0] && whereTrips[0].chain[0].s, focus: document.activeElement && document.activeElement.dataset.wtFromEdit !== undefined }));
      t.check(home.from === 'Times Sq–42 St · this board' && home.n >= 1 && ['R16', '127', '725', '902', 'A27'].includes(home.s) && home.focus, `This board: the ways from Times Sq again (${JSON.stringify(home)})`);
      // Opened again: from this board.
      await p.tap('#chg-close');
      await p.waitForTimeout(300);
      await p.evaluate(() => openWhere());
      await p.waitForTimeout(300);
      t.check(await p.evaluate(() => whereFrom === null && (document.querySelector('.wt-from small') || {}).textContent === 'this board'), 'opened again: from this board');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // The feed itself (live, so its trains are whatever's running): read for
    // just the station's lines, each train boarded there, in the next hour.
    // And From on a board with no subway (Elmont) and on a New Jersey one
    // (Secaucus, whose ways otherwise start with a train into New York).
    name: 'Where to: From reads the MTA\'s live feed for that station\'s lines; From on Elmont and Secaucus',
    async run(h, t) {
      const p = await h.open('ubs.html', { settle: 2000 });
      await loadAll(p);
      const feed = await p.evaluate(async () => {
        const f = wtSearch('kings hwy').find((e) => e.lines.join('') === 'BQ'), urls = [];
        const orig = window.fetch;
        window.fetch = (u, o) => { if (/mtagtfsfeeds/.test(String(u))) urls.push(String(u)); return orig(u, o); };
        await wtLoadFromLive(f);
        window.fetch = orig;
        const d = wtFromLiveData.get(f.key), now = Date.now() / 1000;
        const trains = [...d.by.entries()].flatMap(([k, l]) => l.map((x) => ({ k, ...x })));
        // (Any line of the two feeds read: a train sent along the Brighton line
        // for work, as the D on the night of Dec 15, really stops there.)
        const other = trains.filter((x) => !['B', 'Q'].includes(x.k.split('|')[0])).map((x) => x.k);
        return { urls, ok: d.ok, lines: [...d.lines], n: trains.length, other: [...new Set(other)], bad: trains.filter((x) => !f.ids.includes(x.stops[0]) || x.k.split('|')[2] !== x.stops[0] || !'BDFMNQRW'.split('').includes(x.k.split('|')[0]) || x.time < now - 90 || x.time > now + 3660 || x.stops.length < 2).length };
      });
      t.check(feed.urls.map((u) => u.replace(/.*%2F/, '')).sort().join() === 'gtfs-bdfm,gtfs-nqrw' && feed.ok, `Kings Hwy (B, Q): the two feeds with its lines, no others (${feed.urls.map((u) => u.replace(/.*%2F/, '')).join()})`);
      t.check(feed.lines.some((x) => /^Q\|/.test(x)) && feed.bad === 0, `its trains: boarded at Kings Hwy, the B or the Q (or a train of those feeds sent that way), in the next hour (${feed.n} now; ${feed.lines.join()}${feed.other.length ? `; also ${feed.other.join()}` : ''})`);
      // Elmont: no subway here; its own LIRR trains (route me, step 4), once
      // the LIRR's timetable is in. From a station, the ways from there.
      await p.evaluate(() => openWhere());
      await p.waitForFunction(() => document.getElementById('wt-q') && ttOf('lirr') !== undefined, null, { timeout: 30000 });
      await p.fill('#wt-q', 'bedford av');
      await p.waitForTimeout(200);
      await p.press('#wt-q', 'Enter');
      await p.waitForTimeout(400);
      const el0 = await p.evaluate(() => ({ text: $('chg-below').textContent, firsts: whereTrips.map((x) => (x.chain[0].kind === 'rail' ? x.chain[0].s : x.chain[0].kind)) }));
      t.check(el0.firsts.length ? el0.firsts.every((s) => s === 'lirr:359') : /No trip there found from /.test(el0.text), `Elmont: the ways start on its own LIRR trains, from Elmont-UBS Arena (${el0.firsts.join() || el0.text.slice(0, 90)})`);
      const jk = await p.evaluate(() => { const f = wtSearch('jamaica 179').find((e) => e.lines.includes('F')); wtFromLiveData.set(f.key, { at: Date.now() + 3600e3, ok: false, by: new Map(), lines: new Set() }); return f.key; });
      await p.tap('.wt-from [data-wt-from-edit]');
      await p.fill('#wt-fq', 'jamaica 179');
      await p.waitForTimeout(200);
      await p.tap(`#wt-results [data-wt-from="${jk}"]`);
      await p.waitForTimeout(600);
      const el = await p.evaluate(() => ({ n: document.querySelectorAll('#chg-below .wt-card').length, tags: [...document.querySelectorAll('#chg-below .wt-card .tagx')].map((x) => x.textContent), note: [...document.querySelectorAll('#chg-below .cm-live')].map((x) => x.textContent).join(' '), s: whereTrips[0] && whereTrips[0].chain[0].s }));
      t.check(el.n >= 1 && el.s === 'F01' && !el.tags.includes('Live') && /live times at Jamaica-179 St didn’t load, so it’s from the timetable too/.test(el.note), `From Jamaica-179 St: the ways, from the timetable when the feed didn't load (${JSON.stringify(el)})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      // Secaucus: from a station in New York, no train into New York first.
      const s = await h.open('se.html', { settle: 2000 });
      await loadAll(s);
      await s.evaluate(() => openWhere());
      await s.waitForFunction(() => document.getElementById('wt-q'), null, { timeout: 20000 });
      const pk = await s.evaluate(() => { const f = wtSearch('34 st penn').find((e) => e.lines.includes('A')); wtFromLiveData.set(f.key, { at: Date.now() + 3600e3, ok: false, by: new Map(), lines: new Set() }); return f.key; });
      await s.tap('.wt-from [data-wt-from-edit]');
      await s.fill('#wt-fq', '34 st penn');
      await s.waitForTimeout(200);
      await s.tap(`#wt-results [data-wt-from="${pk}"]`);
      await s.waitForTimeout(300);
      await s.fill('#wt-q', 'bedford av');
      await s.waitForTimeout(200);
      await s.press('#wt-q', 'Enter');
      await s.waitForTimeout(600);
      const se = await s.evaluate(() => ({ n: whereTrips.length, lead: whereTrips.some((x) => x.lead), fares: [...document.querySelectorAll('#chg-below .air-fare')].map((x) => x.textContent), sort: !!document.querySelector('[data-wtsort]'), s: whereTrips[0] && whereTrips[0].chain[0].s }));
      t.check(se.n >= 1 && !se.lead && !se.sort && se.fares.every((x) => /^\$3\.00 one way/.test(x)) && se.s === 'A28', `Secaucus, From 34 St-Penn Station (A C E): the subway from there, its fare alone (${JSON.stringify(se)})`);
      t.check(!s.errors.length, `no errors${s.errors.length ? `: ${s.errors[0]}` : ''}`);
      await s.close2();
    },
  },
  {
    // Owner, Dec 15 (route me, step 2): "Could we have a way to enter an
    // address or station name for the route me feature? I think having an
    // address would be the best way to incorporate all train subway and bus
    // options across the networks in one place." From and To take a New York
    // City address, found by NYC GeoSearch: here a stand-in for it
    // (tests/geosearch-fake.js; real places, where they are). The ways start
    // or end with a walk, worked out from the distance (about). The timetable
    // at noon on a weekday, no live trains: the same ways whenever the tests run.
    name: 'Where to: addresses (route me, step 2): to and from an address, the walk at each end, on the map; too far; close enough to walk; GeoSearch down',
    async run(h, t) {
      const asked = [];
      const p = await h.open('tsq.html', { settle: 2000, routes: [geoRoute(asked)] });
      await loadAll(p);
      await p.evaluate(() => {
        try { localStorage.removeItem('whereRecent'); } catch {}
        const orig = wtCtx;
        wtCtx = (nowS) => ({ ...orig(nowS), nowM: 12 * 60, day: () => 'weekday', live: { ok: false, by: new Map() }, closed: new Map() });
      });
      await p.evaluate(() => openWhere());
      await p.waitForFunction(() => document.getElementById('wt-q'), null, { timeout: 20000 });
      // The labels on the map: none over another, over the map's buttons and credits, or off it.
      const clash = () => p.evaluate(() => {
        const box = $('chg-map').getBoundingClientRect();
        const ls = [...document.querySelectorAll('#chg-map .cm-label')].map((e) => [e.textContent.replace(/\s+/g, ' ').trim(), e.getBoundingClientRect()]);
        const cs = [...document.querySelectorAll('#chg-map .leaflet-control')].map((e) => e.getBoundingClientRect()).filter((b) => b.width && b.height);
        const over = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
        const bad = [];
        ls.forEach(([n, a], i) => {
          for (const [m, b] of ls.slice(i + 1)) if (over(a, b)) bad.push(`${n} over ${m}`);
          if (cs.some((c) => over(a, c))) bad.push(`${n} over a button or the credits`);
          if (a.left < box.left - 1 || a.right > box.right + 1 || a.top < box.top - 1 || a.bottom > box.bottom + 1) bad.push(`${n} off the map`);
        });
        return bad;
      });
      // To an address: "350 5", the Empire State Building.
      await p.fill('#wt-q', '350 5');
      await p.waitForFunction(() => document.querySelector('.wt-places [data-wt]'), null, { timeout: 10000 });
      const list = await p.evaluate(() => ({
        h: [...document.querySelectorAll('#wt-results .wt-h')].map((x) => x.textContent),
        rows: [...document.querySelectorAll('.wt-places [data-wt]')].map((b) => ({ key: b.dataset.wt, name: b.querySelector('.wt-nm b').textContent, small: b.querySelector('.wt-nm small').textContent, boro: b.querySelector('.wt-boro').textContent, pin: !!b.querySelector('.wt-pin') })),
      }));
      const r0 = list.rows[0] || {};
      t.check(list.h.join() === 'Addresses' && list.rows.length === 1 && r0.name === '350 5 Avenue' && r0.small === 'Address' && r0.boro === 'Manhattan' && r0.pin && r0.key === 'a:40.74844,-73.98566:Manhattan:350 5 Avenue', `"350 5": GeoSearch's 350 5 AVENUE under Addresses, as "350 5 Avenue", Manhattan (${JSON.stringify(list)})`);
      await p.tap('.wt-places [data-wt]');
      await p.waitForFunction(() => typeof changeMap !== 'undefined' && changeMap && changeMap._loaded && [...document.querySelectorAll('#chg-map .cm-label')].some((x) => /Where you’re going/.test(x.textContent)), null, { timeout: 30000 });
      await p.waitForTimeout(800);
      const to = await p.evaluate(() => ({
        to: (document.querySelector('.wt-to b') || {}).textContent, boro: (document.querySelector('.wt-to small') || {}).textContent, pin: !!document.querySelector('.wt-to .wt-pin'), board: !!document.querySelector('.wt-to .wt-board'),
        legs: [...document.querySelectorAll('#chg-below .wt-card')].map((c) => [...c.querySelectorAll('.legs li')].map((li) => li.lastElementChild.textContent)), same: [...document.querySelectorAll('#chg-below .wt-same')].map((x) => x.textContent),
        make: !!document.querySelector('.wt-make'), note: [...document.querySelectorAll('#chg-below .cm-live')].map((x) => x.textContent).join(' '),
        trips: whereTrips.map((x) => ({ off: stationName(x.dest), walk: x.endWalk, to: x.toPlace && x.toPlace.name })),
        recent: JSON.parse(localStorage.getItem('whereRecent') || '[]'),
        labels: [...document.querySelectorAll('#chg-map .cm-label')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
        aria: $('chg-map').getAttribute('aria-label'), key: [...document.querySelectorAll('#wt-under .wt-key li')].map((x) => x.textContent),
      }));
      const fast = to.legs[0] || [];
      const walkAll = +((to.same.join(' ').match(/Or walk: about (\d+) min\./) || [])[1] || 0);
      t.check(to.to === '350 5 Avenue' && to.boro === 'Manhattan' && to.pin && !to.board, `To: 350 5 Avenue, Manhattan, an address (no board of its own) (${JSON.stringify([to.to, to.boro])})`);
      t.check(to.trips.length >= 1 && to.trips.every((x) => x.to === '350 5 Avenue' && x.walk >= 1 && x.walk <= 20) && to.trips[0].off === '34 St-Herald Sq' && to.trips[0].walk <= 6, `the ways: by train to a station near it, then a walk; the fastest to 34 St-Herald Sq (${to.trips.map((x) => `${x.off}, then ${x.walk} min`).join('; ')})`);
      t.check(/^Get off at 34 St-Herald Sq, then walk to 350 5 Avenue \(about \d+ min\)$/.test(fast[fast.length - 2] || '') && fast[fast.length - 1] === 'Arrive at 350 5 Avenue (estimated)', `its last steps: get off, walk there (about), arrive (${fast.slice(-2).join(' | ')})`);
      t.check(walkAll >= 8 && walkAll <= 16, `or walk all the way, about ${walkAll} min (${to.same.join(' | ')})`);
      t.check(!to.make && /Walks to and from an address are worked out from the distance \(about\): allow longer\./.test(to.note), 'no board made to an address; the walks: about, from the distance');
      t.check(to.recent[0] === r0.key, `kept as a recent place (${to.recent[0]})`);
      t.check(to.labels.some((x) => /^34 St–Herald Sq ?Get off, walk about \d+ min$/.test(x)) && to.labels.some((x) => /^350 5 Avenue ?Where you’re going$/.test(x)) && to.key.includes('Walk'), `the map: where to get off and walk, and the address (${to.labels.join(' | ')})`);
      t.check(/^Map of this way to 350 5 Avenue: the .+, then a walk to 350 5 Avenue\.$/.test(to.aria || ''), `the map in words (${to.aria})`);
      const c1 = await clash();
      t.check(!c1.length, `its labels: none over another, the map's buttons or credits, or off it (${c1.join('; ')})`);
      // Under Recent, the address again.
      await p.tap('.wt-to [data-wt-search]');
      await p.waitForTimeout(300);
      const rec = await p.evaluate(() => [...document.querySelectorAll('#wt-results .wt-place')].map((b) => `${b.querySelector('.wt-nm b').textContent}|${b.dataset.wt}`));
      t.check(rec.length === 1 && rec[0] === `350 5 Avenue|${r0.key}`, `under Recent: the address (${rec.join()})`);
      await p.tap('#wt-results .wt-place');
      await p.waitForTimeout(400);
      // From an address: "eastern", 200 Eastern Parkway (the Brooklyn Museum).
      await p.tap('.wt-from [data-wt-from-edit]');
      await p.fill('#wt-fq', 'eastern');
      await p.waitForFunction(() => document.querySelector('.wt-places [data-wt-from]'), null, { timeout: 10000 });
      const fk = await p.evaluate(() => {
        const k = document.querySelector('.wt-places [data-wt-from]').dataset.wtFrom;
        // (The feed near it, read: nothing in it, so the first trains are from the timetable too.)
        wtFromLiveData.set(k, { at: Date.now() + 3600e3, ok: true, by: new Map(), lines: new Set() });
        return k;
      });
      await p.tap(`.wt-places [data-wt-from="${fk}"]`);
      await p.waitForFunction(() => [...document.querySelectorAll('#chg-map .cm-label')].some((x) => /Start here: walk to the train/.test(x.textContent)), null, { timeout: 30000 });
      await p.waitForTimeout(800);
      const fr = await p.evaluate(() => ({
        from: (document.querySelector('.wt-from b') || {}).textContent, boro: (document.querySelector('.wt-from small') || {}).textContent, pin: !!document.querySelector('.wt-from .wt-pin'), board: !!document.querySelector('.wt-from .wt-board'),
        legs: [...document.querySelectorAll('#chg-below .wt-card')].map((c) => [...c.querySelectorAll('.legs li')].map((li) => li.lastElementChild.textContent)), note: [...document.querySelectorAll('#chg-below .cm-live')].map((x) => x.textContent).join(' '),
        trips: whereTrips.map((x) => ({ from: x.fromPlace && x.fromPlace.name, walk: x.startWalk, to: x.toPlace && x.toPlace.name })),
        labels: [...document.querySelectorAll('#chg-map .cm-label')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
        aria: $('chg-map').getAttribute('aria-label'), sig: whereMapSig, wf: whereFrom,
      }));
      const f0 = fr.legs[0] || [];
      t.check(fr.from === '200 Eastern Parkway' && fr.boro === 'Brooklyn' && fr.pin && !fr.board && fr.wf === fk, `From: 200 Eastern Parkway, Brooklyn (${JSON.stringify([fr.from, fr.boro])})`);
      t.check(fr.trips.length >= 1 && fr.trips.every((x) => x.from === '200 Eastern Parkway' && x.to === '350 5 Avenue' && x.walk >= 1 && x.walk <= 20), `the ways: a walk to a station near it, the trains, a walk to 350 5 Avenue (${fr.trips.map((x) => `walk ${x.walk} min first`).join('; ')})`);
      t.check(/^Walk to .+ \(about \d+ min\), then the /.test(f0[0] || '') && /, then walk to 350 5 Avenue \(about \d+ min\)$/.test(f0[f0.length - 2] || ''), `the fastest: the walk to the train first, the walk at the end (${f0.join(' | ')})`);
      t.check(/First train: live from the MTA’s feed near 200 Eastern Parkway where marked live\./.test(fr.note), 'the first train: live from the feed near it, where marked live');
      t.check(fr.labels.some((x) => /^★ 200 Eastern Parkway ?Start here: walk to the (train|bus)$/.test(x)) && fr.labels.some((x) => /^350 5 Avenue ?Where you’re going$/.test(x)) && fr.sig.startsWith(`${fk}>`), `the map: from the address to the address (${fr.labels.join(' | ')})`);
      t.check(/^Map of this way to 350 5 Avenue: a walk from 200 Eastern Parkway to .+, then a walk to 350 5 Avenue\.$/.test(fr.aria || ''), `the map in words (${fr.aria})`);
      const c2 = await clash();
      t.check(!c2.length, `its labels: none over another, the map's buttons or credits, or off it (${c2.join('; ')})`);
      // From the address to a station: the board made is the station the first way starts at.
      await p.tap('.wt-to [data-wt-search]');
      await p.fill('#wt-q', 'union sq');
      await p.waitForTimeout(200);
      await p.press('#wt-q', 'Enter');
      await p.waitForTimeout(800);
      const mk = await p.evaluate(() => {
        const a = document.querySelector('.wt-make a'), x = whereTrips[0], s = a && new URLSearchParams(a.getAttribute('href').split('?')[1]).get('s');
        return { href: a && a.getAttribute('href'), s, near: wtFromSt().ids.includes(s), first: x && (x.chain[0].walk ? x.chain[0].walk.from : x.chain[0].s), small: (document.querySelector('.wt-make small') || {}).textContent, name: s && stationName(s) };
      });
      t.check(!!mk.href && /^station\.html\?s=[^&]+&to=c\d+/.test(mk.href) && mk.near && mk.s === mk.first && (mk.small || '').startsWith(`${mk.name} to `), `Make this a board: from the station the first way starts at, by the address (${mk.href}; ${mk.small})`);
      // Too far from any station: Breezy Point.
      await p.tap('.wt-from [data-wt-from-edit]');
      await p.fill('#wt-fq', 'breezy');
      await p.waitForFunction(() => document.querySelector('.wt-places [data-wt-from]'), null, { timeout: 10000 });
      await p.tap('.wt-places [data-wt-from]');
      await p.waitForFunction(() => /^No subway/.test($('chg-below').textContent.trim()), null, { timeout: 30000 }).catch(() => {});
      const far = await p.evaluate(() => ({ text: $('chg-below').textContent.trim(), map: $('chg-map').hidden, n: document.querySelectorAll('#chg-below .wt-card').length }));
      t.check(far.text === 'No subway, Staten Island Railway, PATH or railroad station is within a 20-minute walk of Breezy Point, and no bus to one stops within an 8-minute walk.' && far.map && !far.n, `Breezy Point: no station within a 20-minute walk, nor a bus to one close by; it says so (${far.text})`);
      // Close enough to walk: from 1 Times Square to Times Sq-42 St.
      await p.tap('.wt-to [data-wt-search]');
      await p.fill('#wt-q', 'times sq');
      await p.waitForTimeout(200);
      await p.tap('#wt-results .wt-list:not(.wt-places) [data-wt]');
      await p.waitForTimeout(300);
      await p.tap('.wt-from [data-wt-from-edit]');
      await p.fill('#wt-fq', 'times sq');
      await p.waitForFunction(() => document.querySelector('.wt-places [data-wt-from]'), null, { timeout: 10000 });
      await p.tap('.wt-places [data-wt-from]');
      await p.waitForTimeout(500);
      const close = await p.evaluate(() => ({ text: $('chg-below').textContent.trim(), map: $('chg-map').hidden }));
      t.check(/^Times Sq-42 St is about (a [1-7]|an 8)-min walk from 1 Times Square: no train needed\.$/.test(close.text) && close.map, `1 Times Square to Times Sq-42 St: a walk, no train needed (${close.text})`);
      // GeoSearch down: stations only, and it says so.
      await p.tap('.wt-to [data-wt-search]');
      await p.fill('#wt-q', 'fail here');
      await p.waitForFunction(() => document.querySelector('#chg-below .wt-geo-off'), null, { timeout: 10000 });
      const down = await p.evaluate(() => $('chg-below').textContent);
      t.check(/No station by that name\./.test(down) && /Addresses can’t be looked up right now \(NYC GeoSearch didn’t answer\): stations only\./.test(down), `GeoSearch down: stations only, and it says so (${down})`);
      // One place per spot: GeoSearch can name a place several ways where it
      // stands ("barclays center", Dec 16: five names); its first is kept.
      await p.fill('#wt-q', 'barclays');
      await p.waitForFunction(() => document.querySelector('.wt-places [data-wt]'), null, { timeout: 10000 }).catch(() => {});
      const one = await p.evaluate(() => ({ st: [...document.querySelectorAll('#wt-results .wt-list:not(.wt-places) [data-wt] .wt-nm b')].map((x) => x.textContent), places: [...document.querySelectorAll('.wt-places [data-wt]')].map((b) => b.querySelector('.wt-nm b').textContent) }));
      t.check(one.st.includes('Atlantic Av-Barclays Ctr') && one.places.length === 1 && one.places[0] === "Barclay's Center", `"barclays": the station, and the arena once, by GeoSearch's first name (${JSON.stringify(one)})`);
      // GeoSearch: asked once for each thing typed (then remembered), only that.
      const typed = ['350 5', 'eastern', 'union sq', 'breezy', 'times sq', 'fail here', 'barclays'];
      t.check(asked.every((x) => typed.includes(x)) && ['350 5', 'eastern', 'breezy', 'times sq', 'fail here', 'barclays'].every((x) => asked.filter((y) => y === x).length === 1), `GeoSearch asked once for each, only what was typed (${asked.join(' | ')})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Dec 25 (the owner's plan: "start from where I am now").
    name: 'Where to: From where I am now (the location, as an address; outside the city, the closest station; location off)',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(async () => {
        try { localStorage.removeItem('whereRecent'); } catch {}
        const orig = wtCtx;
        wtCtx = (nowS) => ({ ...orig(nowS), nowM: 12 * 60, day: () => 'weekday', live: { ok: false, by: new Map() }, closed: new Map() });
        await wtRailLoad();
      });
      await p.context().grantPermissions(['geolocation']);
      await p.context().setGeolocation({ latitude: 40.6712, longitude: -73.9636 }); // by the Brooklyn Museum
      await p.evaluate(() => openWhere());
      await p.waitForFunction(() => document.getElementById('wt-q'), null, { timeout: 20000 });
      await p.fill('#wt-q', 'Bedford Av');
      await p.waitForFunction(() => document.querySelector('#wt-results [data-wt]'), null, { timeout: 10000 });
      await p.tap('#wt-results [data-wt]');
      await p.waitForTimeout(500);
      await p.tap('.wt-from [data-wt-from-edit]');
      await p.waitForTimeout(300);
      const btn = await p.evaluate(() => { const b = document.querySelector('.wt-here [data-wt-locate]'); return b && b.textContent; });
      t.check(btn === 'Where I am nowUses your location; it stays on this device', `under This board: Where I am now (${btn})`);
      await p.tap('.wt-here [data-wt-locate]');
      await p.waitForFunction(() => !whereFromEdit && document.querySelector('#chg-below .wt-card .legs li'), null, { timeout: 20000 }).catch(() => {});
      const a = await p.evaluate(() => {
        const card = document.querySelector('#chg-below .wt-card');
        return { from: (document.querySelector('.wt-from b') || {}).textContent, pin: !!document.querySelector('.wt-from .wt-pin'), key: whereFrom, trips: whereTrips.map((x) => x.fromPlace && x.fromPlace.name),
          first: card ? card.querySelector('.legs li').lastElementChild.textContent : '', recent: localStorage.getItem('whereRecent') || '', make: (document.querySelector('.wt-make-a') || {}).href || '' };
      });
      t.check(a.from === 'Where you are' && a.pin && /^a:40\.6712\d*,-73\.9636\d*::Where you are$/.test(a.key) && a.trips.length && a.trips.every((x) => x === 'Where you are'), `From: where you are, as an address (${JSON.stringify([a.from, a.key, a.trips])})`);
      t.check(/^Walk to .+ \(about \d+ min\)/.test(a.first || ''), `the first step: walk to a station near (${a.first})`);
      t.check(!/40\.67/.test(a.recent) && !/40\.67/.test(a.make), `the location isn't kept among the recent places or put in a link (${a.recent} ${a.make})`);
      // Outside the city: the closest station within a walk (Princeton Junction's NJ Transit).
      await p.context().setGeolocation({ latitude: 40.3165, longitude: -74.6232 });
      await p.tap('.wt-from [data-wt-from-edit]'); await p.waitForTimeout(300);
      await p.tap('.wt-here [data-wt-locate]');
      await p.waitForFunction(() => !whereFromEdit, null, { timeout: 15000 }).catch(() => {});
      const b = await p.evaluate(() => ({ key: whereFrom, from: (document.querySelector('.wt-from b') || {}).textContent }));
      t.check(/^r:njt:/.test(b.key || '') && /Princeton J/i.test(b.from || ''), `outside the city: the closest station (${JSON.stringify(b)})`);
      // Far from any station, and with location off: said, and still choosing.
      await p.context().setGeolocation({ latitude: 39.2, longitude: -75.9 });
      await p.tap('.wt-from [data-wt-from-edit]'); await p.waitForTimeout(300);
      await p.tap('.wt-here [data-wt-locate]');
      await p.waitForFunction(() => document.querySelector('.wt-loc-say'), null, { timeout: 15000 }).catch(() => {});
      const c = await p.evaluate(() => ({ say: (document.querySelector('.wt-loc-say') || {}).textContent, edit: whereFromEdit, key: whereFrom }));
      t.check(/no station listed within a 20-minute walk/.test(c.say || '') && c.edit && /^r:njt:/.test(c.key || ''), `far from any station: said, From unchanged (${JSON.stringify(c)})`);
      await p.evaluate(() => { navigator.geolocation.getCurrentPosition = (ok, bad) => setTimeout(() => bad({ code: 1 }), 10); });
      await p.tap('.wt-here [data-wt-locate]');
      await p.waitForFunction(() => /Location is off/.test((document.querySelector('.wt-loc-say') || {}).textContent || ''), null, { timeout: 10000 }).catch(() => {});
      t.check(/Location is off for this site/.test(await p.evaluate(() => (document.querySelector('.wt-loc-say') || {}).textContent || '')), 'location off: says how to turn it on');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Owner, Dec 15: "I want to incorporate a map feature into the where to
    // feature to give better guidance for people who are visual learners."
    name: 'Where to: the map of a way (its lines in their colours along the track, where to change and get off); "Show on map"',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 2000 });
      await loadAll(p);
      // The timetable at noon on a weekday, no live trains: the same ways whenever the tests run.
      await p.evaluate(() => { const orig = wtCtx; wtCtx = (nowS) => ({ ...orig(nowS), nowM: 12 * 60, day: () => 'weekday', live: { ok: false, by: new Map() }, closed: new Map() }); });
      await p.evaluate(() => openWhere());
      await p.waitForFunction(() => document.getElementById('wt-q'), null, { timeout: 20000 });
      t.check(await p.evaluate(() => $('chg-map').hidden), 'no map while searching');
      // (Two ways there at noon, each with a change: the Q and the L, or the A and the M.)
      await p.fill('#wt-q', 'myrtle wyckoff');
      await p.waitForTimeout(200);
      await p.keyboard.press('Enter');
      const mapIn = () => p.waitForFunction(() => typeof changeMap !== 'undefined' && changeMap && changeMap._loaded && changeMap.getContainer().id === 'chg-map' && document.querySelector('#chg-map .cm-label.wt-l'), null, { timeout: 30000 });
      await mapIn();
      await p.waitForTimeout(800);
      const drawn = () => p.evaluate(() => {
        const on = document.querySelector('#chg-below [data-wtmap][aria-pressed="true"]');
        const trip = (on && whereTrips.find((x) => wtTripSig(x) === on.dataset.wtmap)) || whereTrips[0];
        const lines = [];
        changeMap.eachLayer((l) => {
          if (!(l instanceof L.Polyline) || l instanceof L.Polygon || l.options.color === '#fff') return;
          const ll = l.getLatLngs();
          lines.push({ color: l.options.color, n: ll.length, dash: l.options.dashArray || '', ends: [[ll[0].lat, ll[0].lng], [ll[ll.length - 1].lat, ll[ll.length - 1].lng]] });
        });
        return {
          sig: whereMapSig,
          rides: trip.chain.filter((c) => c.kind === 'ride').map((c) => {
            const ids = wtRideIds(c), pts = wtRidePts(c.route, ids), at = ids.map(wtStopLL);
            return { route: c.route, label: lineInfo(c.route).label, color: lineInfo(c.route).color, stops: c.stops, n: pts.length, ends: [at[0], at[at.length - 1]],
              track: pts.length !== at.length || pts.some((q, i) => q[0] !== at[i][0] || q[1] !== at[i][1]) };
          }),
          lines,
          labels: [...document.querySelectorAll('#chg-map .cm-label')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
          badges: [...document.querySelectorAll('#chg-map .wt-badge .bullet')].map((x) => x.textContent),
          chips: [...document.querySelectorAll('#wt-under .zchip')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()),
          shown: !$('chg-map').hidden, cls: $('chg-map').className, aria: $('chg-map').getAttribute('aria-label'),
          btns: [...document.querySelectorAll('#chg-below .wt-card')].map((c) => { const b = c.querySelector('.wt-mapbtn'); return { pressed: b && b.getAttribute('aria-pressed'), sel: c.classList.contains('wt-sel') }; }),
        };
      });
      const a = await drawn();
      const desc = (x) => x.rides.map((r) => `${r.label} ${r.stops} stops`).join(', then ');
      t.check(a.shown && /\bwt-map\b/.test(a.cls), 'the map shows over the ways');
      t.check(a.rides.length > 0 && a.rides.every((r) => a.lines.some((l) => l.color === r.color && l.n >= 2)), `each ride in its line's colour (${desc(a)}: ${[...new Set(a.lines.map((l) => l.color))].join(' ')})`);
      // Along the line's track (subway-shapes.json), from the station you get on at to the one you get off at.
      const same = (x, y) => Math.abs(x[0] - y[0]) < 1e-6 && Math.abs(x[1] - y[1]) < 1e-6;
      const onTrack = a.rides.filter((r) => r.track && a.lines.some((l) => l.color === r.color && l.n === r.n));
      t.check(onTrack.length > 0, `along the track, not straight from stop to stop (${a.rides.map((r) => `the ${r.label}: ${r.n} points, ${r.stops} stops${r.track ? ', its track' : ''}`).join('; ')})`);
      t.check(a.rides.every((r) => a.lines.some((l) => l.color === r.color && ((same(l.ends[0], r.ends[0]) && same(l.ends[1], r.ends[1])) || (same(l.ends[0], r.ends[1]) && same(l.ends[1], r.ends[0]))))), 'each ride from the station you get on at to the one you get off at');
      t.check(a.rides.every((r) => a.badges.includes(r.label)), `each line's badge on its ride (${a.badges.join(' ')})`);
      t.check(a.labels.some((x) => /You are here/.test(x)) && a.labels.some((x) => /^Myrtle–Wyckoff Avs.*Get off here/.test(x)), `labelled: where you are, and where to get off (${a.labels.join(' | ')})`);
      t.check(a.rides.length < 2 || a.labels.some((x) => /Change to|Walk here, then/.test(x)), 'and where to change');
      t.check(/You are here/.test(a.chips[0] || '') && /^Myrtle–Wyckoff Avs/.test(a.chips[a.chips.length - 1] || ''), `under the map, the stations to zoom to (${a.chips.join(' | ')})`);
      t.check(/^Map of this way to Myrtle-Wyckoff Avs: the /.test(a.aria || ''), `the map in words, for a screen reader (${a.aria})`);
      t.check(a.btns.length > 1 && (a.btns[0].pressed === 'true' && a.btns[0].sel && a.btns.slice(1).every((b) => b.pressed === 'false' && !b.sel)), `the first way on the map at first (${JSON.stringify(a.btns)})`);
      if (a.btns.length > 1) {
        await p.click('#chg-below .wt-card .wt-mapbtn >> nth=1');
        await p.waitForFunction((old) => whereMapSig !== old && changeMap._loaded && document.querySelector('#chg-map .cm-label.wt-l'), a.sig, { timeout: 20000 });
        await p.waitForTimeout(800);
        const b = await drawn();
        t.check(b.btns[1].pressed === 'true' && b.btns[1].sel && b.btns[0].pressed === 'false' && b.rides.every((r) => b.lines.some((l) => l.color === r.color)), `"Show on map" on the second way puts it on the map (${desc(b)})`);
        // The 30-second refresh: the same way stays on the map as it is (a zoom or a pan kept).
        const kept = await p.evaluate(() => { changeMap._kept = 1; renderWhere(); return new Promise((r) => setTimeout(() => r(changeMap._kept === 1 && document.querySelectorAll('#chg-below .wt-card')[1].classList.contains('wt-sel')), 300)); });
        t.check(kept, 'the 30-second refresh leaves the map as it is, the way picked still picked');
      }
      await p.click('#wt-under .zchip >> nth=-1');
      await p.waitForTimeout(1500);
      t.check(await p.evaluate(() => changeMap.getZoom() >= 15), `a station under the map zooms in (zoom ${await p.evaluate(() => changeMap.getZoom())})`);
      await p.tap('#chg-close');
      await p.waitForTimeout(300);
      const closed = await p.evaluate(() => ({ cls: $('chg-map').className, aria: $('chg-map').getAttribute('aria-label') }));
      t.check(!/wt-map/.test(closed.cls) && /service change/.test(closed.aria), `closed: the sheet's map as the other maps use it (${closed.aria})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      // The Staten Island Ferry on the map: St. George to Times Sq.
      const s = await h.open('stg.html', { settle: 1500 });
      await loadAll(s);
      await s.evaluate(async () => {
        loadSiFerry();
        await new Promise((r) => { const tm = setInterval(() => { if (sifData !== undefined) { clearInterval(tm); r(); } }, 50); });
        const orig = wtCtx; wtCtx = (nowS) => ({ ...orig(nowS), live: { ok: false, by: new Map() } });
        openWhere();
      });
      await s.waitForFunction(() => document.getElementById('wt-q'), null, { timeout: 20000 });
      await s.fill('#wt-q', 'times sq');
      await s.waitForTimeout(200);
      await s.keyboard.press('Enter');
      await s.waitForFunction(() => typeof changeMap !== 'undefined' && changeMap && changeMap._loaded && document.querySelector('#chg-map .cm-label.wt-l'), null, { timeout: 30000 });
      await s.waitForTimeout(600);
      const f = await s.evaluate(() => {
        let boat = false;
        changeMap.eachLayer((l) => { if (l instanceof L.Polyline && l.options.color === '#c2571b') boat = true; });
        return { boat, labels: [...document.querySelectorAll('#chg-map .cm-label')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()), first: (whereTrips[0] || { chain: [] }).chain.map((c) => c.kind).join(',') };
      });
      t.check(!/ferry/.test(f.first) || (f.boat && f.labels.some((x) => /Staten Island Ferry/.test(x)) && f.labels.some((x) => /walk to the ferry/.test(x))), `St. George to Times Sq: the ferry drawn across the harbour, labelled (${f.first}: ${f.labels.join(' | ')})`);
      t.check(!s.errors.length, `St. George: no errors${s.errors.length ? `: ${s.errors[0]}` : ''}`);
      await s.close2();
    },
  },
  {
    name: 'Where to: New Jersey boards start with the ways into New York; a board with no subway says how',
    async run(h, t) {
      const p = await h.open('np.html', { settle: 2000 });
      await loadAll(p);
      // Two ways in (as njIntoCity gives them): NJ Transit to Penn Station, fare not
      // known here, and PATH to World Trade Center, $3.00.
      await p.evaluate(() => {
        // (PATH's own timetable held back: its ways in by PATH, as while it
        // loads; with it in, PATH from the board's PATH station: the PATH test.)
        wtPathLoading = Promise.resolve();
        wtPathTT = null;
        window.njIntoCity = (nowS) => [
          { to: 'penn', at: nowS + 25 * 60, legs: [[nowS + 5 * 60, 'NJ Transit train 3900 to New York Penn Station']], fare: null, paid: 'NJ Transit', words: 'the NJ Transit fare to New York', live: true },
          { to: 'wtc', at: nowS + 32 * 60, legs: [[nowS + 4 * 60, 'PATH to World Trade Center']], fare: 3, paid: 'PATH', words: '$3.00 for PATH', live: true },
        ];
      });
      await p.evaluate(() => openWhere());
      await p.waitForFunction(() => document.getElementById('wt-q'), null, { timeout: 20000 });
      await p.fill('#wt-q', 'bedford av');
      await p.waitForTimeout(200);
      await p.tap('#wt-results [data-wt] >> text=Bedford Av');
      await p.waitForTimeout(600);
      const cards = await p.evaluate(() => [...document.querySelectorAll('#chg-below .wt-card')].map((c) => ({ first: c.querySelector('.legs li span:last-child').textContent, fare: c.querySelector('.air-fare').textContent, tags: [...c.querySelectorAll('.tagx')].map((x) => x.textContent) })));
      const nj = cards.find((c) => /NJ Transit train 3900/.test(c.first)), path = cards.find((c) => /PATH to World Trade Center/.test(c.first));
      t.check(!!nj && /^The NJ Transit fare to New York, plus \$3\.00 for the subway/.test(nj.fare), `NJ Transit to Penn Station first, then the subway; its fare isn't known here (${nj && nj.fare})`);
      t.check(!!path && /^\$6\.00 one way \(PATH, subway\)/.test(path.fare), `or PATH to World Trade Center, then the subway: $6.00 (${path && path.fare})`);
      // On the map: the way into New York, straight and dashed (not its track).
      await p.waitForFunction(() => typeof changeMap !== 'undefined' && changeMap && changeMap._loaded && document.querySelector('#chg-map .cm-label.wt-l'), null, { timeout: 30000 });
      const lead = await p.evaluate(() => {
        let dashed = false;
        changeMap.eachLayer((l) => { if (l instanceof L.Polyline && l.options.color === '#555' && l.options.dashArray) dashed = true; });
        return { dashed, labels: [...document.querySelectorAll('#chg-map .cm-label')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()) };
      });
      t.check(lead.dashed && lead.labels.some((x) => /into New York/.test(x)) && lead.labels.some((x) => /You are here/.test(x)), `the map: the way into New York dashed, from this board (${lead.labels.join(' | ')})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      // A board with no subway (Elmont): its own LIRR trains, once the LIRR's
      // timetable is in (route me, step 4); if it couldn't load, it says how.
      const u = await h.open('ubs.html', { settle: 1500 });
      await u.evaluate(() => openWhere());
      await u.waitForFunction(() => document.getElementById('wt-q') && typeof subwayNet !== 'undefined' && subwayNet && ttOf('lirr') !== undefined, null, { timeout: 30000 });
      await u.fill('#wt-q', 'bedford av');
      await u.waitForTimeout(200);
      await u.tap('#wt-results [data-wt] >> text=Bedford Av');
      await u.waitForTimeout(400);
      const ub = await u.evaluate(() => ({ text: $('chg-below').textContent, firsts: whereTrips.map((x) => (x.chain[0].kind === 'rail' ? x.chain[0].s : x.chain[0].kind)) }));
      t.check(ub.firsts.length ? ub.firsts.every((s) => s === 'lirr:359') : /No trip there found from /.test(ub.text), `UBS Arena (no subway): the ways start on its own LIRR trains (${ub.firsts.join() || ub.text.slice(0, 90)})`);
      const noTT = await u.evaluate(() => {
        const real = lirrTT;
        lirrTT = null;
        try { renderWhere(); return $('chg-below').textContent; } finally { lirrTT = real; renderWhere(); }
      });
      t.check(/take the LIRR to Jamaica or Penn Station/.test(noTT), 'UBS Arena, the LIRR\'s timetable not loaded: take the LIRR to Jamaica or Penn Station first');
      t.check(!u.errors.length, `UBS Arena: no errors${u.errors.length ? `: ${u.errors[0]}` : ''}`);
      await u.close2();
    },
  },
  {
    // Owner, Dec 15 (route me, step 4): "incorporate all train subway and bus
    // options across the networks in one place". The LIRR's, Metro-North's and
    // NJ Transit's stations in the same search, and their trains in the ways:
    // by each railroad's timetable (scripts/build-*-timetable.py: names, where,
    // TrainTime's codes, step-free), the board's own trains live; a walk between
    // a railroad station and the subway worked out from the distance (about).
    // Routes at noon on the next weekday all three timetables cover (the page's
    // clock set to it, so the railroads' days are that day too), no live
    // trains: the same ways whenever the tests run. Fares: sample ones put in
    // TrainTime's place (railFares), so no test depends on it.
    name: 'Where to: the railroads (route me, step 4): their stations in the search, their trains in the ways, fares, peak, step-free, the map',
    async run(h, t) {
      const ready = (x) => x.waitForFunction(() => ['lirr', 'mnr', 'njt'].every((rr) => ttOf(rr)) && wtRailList().length > 300, null, { timeout: 60000 });
      // In the page: noon on the next weekday the timetables cover; the work
      // done with the clock there; and sample fares for the LIRR's stations.
      const AT_NOON = `(fn) => {
        const realNow = Date.now, now = Math.floor(realNow() / 1000);
        const covered = (k) => ['lirr', 'mnr', 'njt'].every((rr) => (ttOf(rr).dates[nyNow(k).date.replace(/-/g, '')] || []).length);
        let k = 1;
        while (k < 8 && !(subSched(nyNow(k)) === 'weekday' && covered(k))) k++;
        let noon = now - (now % 60) - nyNow().mins * 60 + k * 86400 + 720 * 60;
        noon += (720 - nyDayAt(noon).mins) * 60;
        Date.now = () => noon * 1000;
        wtRailIx.clear();
        try { return fn(noon); } finally { Date.now = realNow; wtRailIx.clear(); }
      }`;
      const FARES = `() => {
        const c = ttOf('lirr').codes;
        for (const a of Object.values(c)) {
          railFares.set(a + '|' + c['179'], { peak: 21.25, off: 15.25, city: false });
          railFares.set(a + '|' + c['102'], { peak: 7.25, off: 5.25, city: true });
        }
      }`;
      const p = await h.open('tsq.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(() => { try { localStorage.removeItem('whereRecent'); } catch {} openWhere(); });
      await ready(p);
      // Walks between a railroad and the subway (Dec 22): the 2 minutes to
      // find the train only on the way to a railroad's train, not after
      // getting off one. Penn's LIRR and 34 St-Penn Station (the 1 2 3).
      const wk = await p.evaluate(() => {
        const off = wtRailWalks('lirr:237', true).find(([id]) => id === '128'), on = wtRailWalks('128', true).find(([id]) => id === 'lirr:237');
        const sl = wtStopLL('lirr:237'), tl = wtStopLL('128');
        return { off: off && off[1], on: on && on[1], base: sl && tl ? walkMin(sl, tl) : null };
      });
      t.check(wk.base != null && wk.off === wk.base && wk.on === wk.base + 2, `the walk off Penn's LIRR to the 1 2 3: ${wk.off} min, no time to find a train; to the LIRR from the 1 2 3: ${wk.on}, with 2 (${JSON.stringify(wk)})`);
      // The search: a railroad's station with its pill; Grand Central's three.
      await p.fill('#wt-q', 'ronkonkoma');
      await p.waitForTimeout(200);
      const rk = await p.evaluate(() => [...document.querySelectorAll('#wt-results .wt-res')].map((b) => ({ key: b.dataset.wt, name: b.querySelector('.wt-nm b').textContent, pill: (b.querySelector('.wt-ln .pl') || {}).textContent })));
      t.check(rk[0] && rk[0].name === 'Ronkonkoma' && rk[0].pill === 'LIRR' && rk[0].key === 'r:lirr:179', `"ronkonkoma": the LIRR's Ronkonkoma, with its pill (${JSON.stringify(rk)})`);
      await p.fill('#wt-q', 'grand central');
      await p.waitForTimeout(200);
      const gc = await p.evaluate(() => [...document.querySelectorAll('#wt-results .wt-res')].slice(0, 3).map((b) => `${b.querySelector('.wt-nm b').textContent} · ${(b.querySelector('.wt-ln .pl') || {}).textContent || 'subway'}`));
      t.check(['Grand Central · Metro-North', 'Grand Central-42 St · subway', 'Grand Central Madison · LIRR'].every((x) => gc.includes(x)), `"grand central": Metro-North's, the subway's and the LIRR's Grand Central Madison (${gc.join('; ')})`);
      // A way to Ronkonkoma at noon: the subway, a walk (about), the LIRR.
      await p.evaluate(`(${FARES})()`);
      await p.evaluate(() => loadAda().then(() => true));
      const w = await p.evaluate(`(${AT_NOON})((nowS) => {
        const ctx = { ...wtCtx(nowS, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false };
        const dest = wtStation('r:lirr:179'), trips = wtTrips(dest, nowS, ctx), x = trips[0];
        window.wtRailTrip = x;
        const ch = x ? x.chain : [], rail = ch.find((c) => c.kind === 'rail'), ride = ch.find((c) => c.kind === 'ride');
        const div = document.createElement('div');
        if (x) div.innerHTML = wtLegsHtml(x);
        // (Peak: the MTA's rule, at times on that day and the Saturday after.)
        const at = (hh, mm, dk = 0) => nowS + dk * 86400 + (hh * 60 + mm - 720) * 60;
        let sat = 1; while (sat < 8 && nyDayAt(at(17, 30, sat)).day !== 'saturday') sat++;
        const pk = (rr, a, b, ta, tb, flag) => wtRailPeak({ rr, fareFlag: flag || '', trip: { calls: [[a, ta], [b, tb]] } });
        const peak = [pk('lirr', 'lirr:237', 'lirr:179', at(12, 0), at(13, 20)), pk('lirr', 'lirr:237', 'lirr:179', at(17, 30), at(18, 50)), pk('lirr', 'lirr:179', 'lirr:237', at(6, 40), at(8, 0)),
          pk('lirr', 'lirr:179', 'lirr:237', at(9, 40), at(11, 0)), pk('mnr', 'mnr:1', 'mnr:149', at(7, 0), at(8, 40)), pk('njt', 'njt:NY', 'njt:TR', at(17, 30), at(19, 0)),
          pk('lirr', 'lirr:237', 'lirr:179', at(17, 30, sat), at(18, 50, sat)), pk('lirr', 'lirr:237', 'lirr:179', at(12, 0), at(13, 20), 'peak')];
        // Step-free: only stations the railroad's timetable marks step-free; NJ Transit's says none.
        const sf = wtTrips(dest, nowS, { ...ctx, stepFree: true });
        const tr = wtTrips(wtStation('r:njt:TR'), nowS, ctx), trSf = wtTrips(wtStation('r:njt:TR'), nowS, { ...ctx, stepFree: true });
        return { n: trips.length, kinds: ch.map((c) => c.kind), ride: ride && { route: ride.route, s: ride.s, t: ride.t }, rail: rail && { s: rail.s, t: rail.t, rr: rail.rr, walk: rail.walk && { from: rail.walk.from, to: rail.walk.to, about: !!rail.walk.about }, line: wtRailLine(rail), live: rail.live, last: rail === ch[ch.length - 1] },
          mins: x && (x.at - nowS) / 60, fare: x && x.fare, text: x && x.fareText, legs: [...div.querySelectorAll('li')].map((li) => li.textContent.replace(/\\s+/g, ' ')),
          names: rail && [wtSN(rail.s), wtSN(rail.walk ? rail.walk.from : '')], peak,
          sf: { n: sf.length, ok: sf.every((y) => y.chain.filter((c) => c.kind === 'rail').every((c) => wtRailStepFree(c.s) && wtRailStepFree(c.t))) },
          tr: { n: tr.length, njt: tr.some((y) => y.chain.some((c) => c.rr === 'njt')), sfNjt: trSf.some((y) => y.chain.some((c) => c.rr === 'njt')) } };
      })`);
      const r = w.rail || {};
      t.check(w.n >= 1 && r.rr === 'lirr' && r.t === 'lirr:179' && r.last && /^lirr:/.test(r.s) && w.ride && w.kinds[0] === 'ride', `Times Sq to Ronkonkoma at noon: the subway, then the LIRR to Ronkonkoma (${w.kinds.join(', ')}; ${w.ride && `${w.ride.route} ${w.ride.s}>${w.ride.t}`}; LIRR ${r.s}>${r.t})`);
      t.check(!!r.walk && r.walk.about && r.walk.to === r.s && !/^lirr:/.test(r.walk.from) && !r.live && w.mins > 50 && w.mins < 160, `the walk from the subway to the LIRR (about), its train from the timetable, about ${Math.round(w.mins)} min in all (${JSON.stringify(r.walk)})`);
      const railLeg = w.legs.find((x) => / then the LIRR toward /.test(x)) || '';
      t.check(new RegExp(`Walk to ${w.names[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\(about \\d+ min\\), then the LIRR toward .+ \\(${r.line ? `${r.line}, ` : ''}train \\d+\\), \\d+ stops to Ronkonkoma · the LIRR timetable$`).test(railLeg) && /^~/.test(railLeg) && /Arrive at Ronkonkoma \(estimated\)$/.test(w.legs[w.legs.length - 1]),
        `the steps: walk to ${w.names[0]} (about), the LIRR toward its last stop, its line and number, from the timetable (${railLeg})`);
      t.check(w.fare === 18.25 && w.text === '$18.25 one way: $15.25 LIRR, $3.00 for the subway', `its fare: the LIRR's off-peak (TrainTime's, here a sample) and the subway's (${w.text})`);
      t.check(JSON.stringify(w.peak) === JSON.stringify([false, true, true, false, true, false, false, true]), `peak fares: leaving a terminal 4 to 8 PM or reaching one 6 to 10 AM on a weekday, Metro-North from Grand Central 6 to 9 AM; not at noon, on a Saturday or on NJ Transit; the board's own train says (${w.peak.join()})`);
      t.check(w.sf.n >= 1 && w.sf.ok, `step-free: the LIRR's stations on the way all step-free in its timetable (${w.sf.n} ways)`);
      t.check(w.tr.n >= 1 && w.tr.njt && !w.tr.sfNjt, `to Trenton: by NJ Transit; step-free, not (its timetable doesn't say) (${JSON.stringify(w.tr)})`);
      // On the map: the LIRR along its track, in its branch's colour; where to walk to it.
      await p.evaluate(() => wtShowMap(window.wtRailTrip, wtStation('r:lirr:179')));
      await p.waitForFunction(() => typeof changeMap !== 'undefined' && changeMap && changeMap._loaded && [...document.querySelectorAll('#chg-map .cm-label')].some((x) => /Ronkonkoma/.test(x.textContent)), null, { timeout: 30000 });
      await p.waitForTimeout(400);
      const m = await p.evaluate(() => {
        const x = window.wtRailTrip, rail = x.chain.find((c) => c.kind === 'rail'), col = wtRailColor(rail).toLowerCase();
        let pts = 0;
        changeMap.eachLayer((l) => { if (l instanceof L.Polyline && String(l.options.color).toLowerCase() === col) pts = Math.max(pts, l.getLatLngs().length); });
        return { col, generic: col === WT_RR.lirr.color.toLowerCase(), pts, stops: rail.j - rail.i + 1, labels: [...document.querySelectorAll('#chg-map .cm-label')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()), aria: $('chg-map').getAttribute('aria-label'), board: wtSN(rail.s) };
      });
      t.check(m.pts > m.stops && !m.generic, `the LIRR's ride in its branch's colour (${m.col}), along its track: ${m.pts} points for ${m.stops} stops`);
      t.check(m.labels.some((x) => x === `${m.board}Walk here, then LIRR`) && m.labels.some((x) => x === 'RonkonkomaGet off here'), `the labels: walk to ${m.board}, then the LIRR; get off at Ronkonkoma (${m.labels.join(' | ')})`);
      t.check(new RegExp(`then the LIRR from ${m.board} to Ronkonkoma\\.$`).test(m.aria), `the map in words (${m.aria})`);
      // The sheet, now: a railroad's station picked, its pill; its board, if it has one.
      await p.evaluate(() => { whereKey = null; renderWhere(); });
      await p.fill('#wt-q', 'penn station');
      await p.waitForTimeout(200);
      await p.tap('#wt-results [data-wt="r:lirr:237"]');
      await p.waitForTimeout(600);
      const pk = await p.evaluate(() => ({ pill: (document.querySelector('.wt-to .pl') || {}).textContent, board: (document.querySelector('.wt-to .wt-board') || {}).getAttribute ? document.querySelector('.wt-to .wt-board').getAttribute('href') : '', note: [...document.querySelectorAll('#chg-below > .cm-live')].map((x) => x.textContent).join(' '), rail: whereTrips.some((x) => x.chain.some((c) => c.kind === 'rail')), n: whereTrips.length }));
      t.check(pk.pill === 'LIRR' && pk.board === 'index.html', `To Penn Station (LIRR): its pill, and Penn's board (${JSON.stringify({ pill: pk.pill, board: pk.board })})`);
      t.check(!pk.rail || /Railroad trains: the LIRR’s timetable/.test(pk.note), `the note says where the railroad's times come from, when a way takes one (${pk.n} ways)`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      // Penn's board: its own LIRR train live, a few minutes late, with its track and the board's fare flag; cancelled, not offered.
      const q = await h.open('index.html', { settle: 2500 });
      await loadAll(q);
      await q.evaluate(() => openWhere());
      await ready(q);
      const lv = await q.evaluate(() => {
        const nowS = Date.now() / 1000;
        const e = wtRailDeps('lirr:237', nowS + 60, nowS + 2 * 3600)[0];
        if (!e) return { none: true };
        // (Its last stop that's in the search: not a yard.)
        let last = null, dest = null;
        for (let j = e.trip.calls.length - 1; j > e.i && !dest; j--) { last = e.trip.calls[j]; dest = wtStation(`r:lirr:${last[0].split(':')[1]}`); }
        if (!dest) return { none: true };
        const row = { carrier: 'lirr', train: e.trip.train, time: e.dep + 120, leaves: e.dep + 120, sched: e.dep, track: '19', tone: 'late', fare: 'peak' };
        const real = board.departures;
        board.departures = [row, ...(real || [])];
        try {
          const ctx = { ...wtCtx(nowS, true), closed: new Map() };
          const first = (ts) => ts.find((y) => y.chain[0].kind === 'rail' && y.chain[0].s === 'lirr:237' && y.chain[0].train === e.trip.train);
          const ts = wtTrips(dest, nowS, ctx), x = first(ts);
          const faster = !x && ts.some((y) => y.at <= last[1] + 120);
          const div = document.createElement('div');
          if (x) div.innerHTML = wtLegsHtml(x);
          row.tone = 'stop';
          const gone = first(wtTrips(dest, nowS, ctx));
          const tickets = x ? wtRailTickets(x.chain) : [];
          // (arr: at the stop where the way gets off that train. In the evening
          // the quickest way can change at Jamaica to a faster train, as CI's
          // run at 10:19 PM on Dec 15 did: 192 two stops, then on to Babylon.)
          const r0 = x && x.chain[0];
          return { train: e.trip.train, dest: dest && dest.name, x: x && { live: r0.live, late: r0.dep - e.dep, track: r0.track, arr: r0.at - r0.trip.calls[r0.j][1], tag: x.live, peak: tickets[0] && tickets[0].peak, leg: (div.querySelector('li span:last-child') || {}).textContent }, gone: !!gone,
            faster };
        } finally { board.departures = real; }
      });
      t.check(lv.none || (lv.x ? lv.x.live && lv.x.late === 120 && lv.x.track === '19' && lv.x.arr === 120 && lv.x.tag && lv.x.peak && /LIRR at Penn Station toward .* · live, track 19$/.test(lv.x.leg) : lv.faster), `Penn: the board's LIRR train ${lv.train} to ${lv.dest}, live: 2 min late (its stops too), track 19, its fare flag (${JSON.stringify(lv.x || lv)})`);
      t.check(!lv.gone, 'cancelled on the board: that train isn\'t offered');
      t.check(!q.errors.length, `Penn: no errors${q.errors.length ? `: ${q.errors[0]}` : ''}`);
      await q.close2();
      // Secaucus to Jamaica at noon: NJ Transit from the board's own station
      // (not again as its way into New York), the walk at Penn, the LIRR.
      const s = await h.open('se.html', { settle: 2000 });
      await loadAll(s);
      await s.evaluate(() => openWhere());
      await ready(s);
      await s.evaluate(`(${FARES})()`);
      const sj = await s.evaluate(`(${AT_NOON})((nowS) => {
        const real = njIntoCity;
        njIntoCity = (n) => [{ to: 'penn', at: n + 20 * 60, legs: [[n + 5 * 60, 'NJ Transit train 1 to New York Penn Station']], fare: null, paid: 'NJ Transit', words: 'the NJ Transit fare to New York', live: true }];
        try {
          const ctx = { ...wtCtx(nowS, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false };
          const trips = wtTrips(wtStation('r:lirr:102'), nowS, ctx), x = trips[0];
          return { n: trips.length, lead: trips.some((y) => y.lead), legs: x && x.chain.map((c) => c.kind === 'rail' ? c.rr + ' ' + c.s + '>' + c.t + (c.walk ? ' after a walk from ' + c.walk.from + (c.walk.about ? ' (about)' : '') : '') : c.kind), text: x && x.fareText, fare: x && x.fare };
        } finally { njIntoCity = real; }
      })`);
      t.check(sj.n >= 1 && !sj.lead && sj.legs && sj.legs[0] === 'njt njt:SE>njt:NY' && /^lirr lirr:237>lirr:102 after a walk from njt:NY \(about\)$/.test(sj.legs[1]), `Secaucus to Jamaica: NJ Transit to New York Penn Station, a walk, the LIRR; not again by its way in (${JSON.stringify(sj.legs)})`);
      t.check(sj.fare === 10.3 && /^\$10\.30 one way: \$5\.05 NJ Transit \(bought before boarding; \$5 more on the train\), \$5\.25 LIRR CityTicket$/.test(sj.text), `its fare: NJ Transit's from its rider guide, Secaucus to New York $5.05, and the LIRR's CityTicket (${sj.text})`);
      t.check(!s.errors.length, `Secaucus: no errors${s.errors.length ? `: ${s.errors[0]}` : ''}`);
      await s.close2();
    },
  },
  {
    // Route me, step 4: PATH, from its own timetable (docs/path-timetable.json,
    // scripts/build-path-schedule.py), at noon on the next weekday (the page's
    // clock set to it); live at the board's PATH station (board.path, as
    // PATH's feed gives it: where each train goes and when, no numbers).
    name: 'Where to: PATH (route me, step 4): its timetable, its stations in the search, a way by the subway and PATH, its fare, step-free, live at its stations (the board’s and PATH’s whole feed), from Hoboken, the map',
    async run(h, t) {
      const AT_NOON = `(fn) => {
        const realNow = Date.now, now = Math.floor(realNow() / 1000);
        let k = 1;
        while (k < 8 && pathKey(nyNow(k)) !== 'weekday') k++;
        let noon = now - (now % 60) - nyNow().mins * 60 + k * 86400 + 720 * 60;
        noon += (720 - nyDayAt(noon).mins) * 60;
        Date.now = () => noon * 1000;
        wtRailIx.clear();
        try { return fn(noon); } finally { Date.now = realNow; wtRailIx.clear(); }
      }`;
      const ready = (x) => x.waitForFunction(() => wtRailTT('path') && wtRailList().some((e) => e.rail === 'path'), null, { timeout: 60000 });
      const p = await h.open('tsq.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(() => { try { localStorage.removeItem('whereRecent'); } catch {} openWhere(); });
      await ready(p);
      await p.evaluate(() => loadAda().then(() => true));
      // The timetable: PATH's five services on each kind of day; its rides
      // as PATH's own; its step-free stations, from PATH's accessibility page.
      const tt = await p.evaluate(() => {
        const d = wtRailTT('path'), S = d.stops;
        const ride = (r, a, b) => {
          const out = new Set();
          for (const [route, , , sv, f] of d.trips) {
            if (route !== r || d.svc[sv] !== 'weekday') continue;
            const ia = f.findIndex((v, i) => i % 2 === 0 && S[v] === a), ib = f.findIndex((v, i) => i % 2 === 0 && S[v] === b);
            if (ia >= 0 && ib > ia) out.add(f[ib + 1] - f[ia + 1]);
          }
          return [...out].sort((x, y) => x - y);
        };
        return { svc: d.svc.join(), routes: Object.keys(d.routes).sort().join(), days: d.svc.map((x, i) => d.trips.filter((tr) => tr[3] === i).length), ada: d.ada, stops: S,
          hob33: ride('HOB-33', 'HOB', '33S'), hobWtc: ride('HOB-WTC', 'HOB', 'WTC'), nwkWtc: ride('NWK-WTC', 'NWK', 'WTC') };
      });
      t.check(tt.svc === 'weekday,saturday,sunday' && tt.routes === 'HOB-33,HOB-WTC,JSQ-33,JSQ-33H,NWK-WTC' && tt.days.every((n) => n > 300), `PATH's timetable: its five services, each kind of day (${tt.routes}; ${tt.days.join('/')} trains)`);
      t.check(tt.hob33.length && tt.hob33.every((m) => m >= 14 && m <= 17) && tt.hobWtc.length && tt.hobWtc.every((m) => m >= 10 && m <= 13) && tt.nwkWtc.length && tt.nwkWtc.every((m) => m >= 22 && m <= 32), `its rides as PATH's (Hoboken–33 St ${tt.hob33.join('/')} min, Hoboken–World Trade Center ${tt.hobWtc.join('/')}, Newark–World Trade Center ${tt.nwkWtc.join('/')})`);
      t.check(tt.ada.length >= 5 && tt.ada.every((c) => tt.stops.includes(c)) && ['WTC', '33S', 'HOB', 'NWK'].every((c) => tt.ada.includes(c)), `step-free: PATH's elevator-accessible stations (${tt.ada.join()})`);
      // The search: PATH's Hoboken and NJ Transit's, each with its pill.
      await p.fill('#wt-q', 'hoboken');
      await p.waitForTimeout(200);
      const hb = await p.evaluate(() => [...document.querySelectorAll('#wt-results .wt-res')].map((b) => `${b.dataset.wt}|${b.querySelector('.wt-nm b').textContent}|${(b.querySelector('.wt-ln .pl') || {}).textContent || ''}`));
      t.check(hb.includes('r:path:HOB|Hoboken|PATH') && hb.some((x) => /^r:njt:[A-Z]+\|Hoboken\|NJ Transit$/.test(x)), `"hoboken": PATH's and NJ Transit's, each with its pill (${hb.join('; ')})`);
      // Times Sq to Journal Square at noon: the subway, then PATH; $3.00 each.
      const w = await p.evaluate(`(${AT_NOON})((nowS) => {
        const ctx = { ...wtCtx(nowS, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false, pathLive: null };
        const trips = wtTrips(wtStation('r:path:JSQ'), nowS, ctx), x = trips[0];
        const div = document.createElement('div');
        if (x) div.innerHTML = wtLegsHtml(x);
        const pr = x ? x.chain.filter((c) => c.kind === 'rail') : [];
        return { n: trips.length, kinds: x ? x.chain.map((c) => (c.kind === 'rail' ? c.rr : c.kind)) : [], last: pr.length ? pr[pr.length - 1].t : '', lines: pr.map((c) => wtRailLine(c) + ' ' + wtRailColor(c)),
          mins: x && Math.round((x.at - nowS) / 60), fare: x && x.fare, text: x && x.fareText, legs: [...div.querySelectorAll('li')].map((li) => li.textContent.replace(/\\s+/g, ' ')) };
      })`);
      t.check(w.n >= 1 && w.kinds[0] === 'ride' && w.kinds.includes('path') && w.last === 'path:JSQ' && w.mins > 15 && w.mins < 60, `Times Sq to Journal Square at noon: the subway, then PATH (${w.kinds.join(' > ')}, ${w.mins} min)`);
      t.check(w.fare === 6 && w.text === '$6.00 one way: $3.00 PATH, $3.00 for the subway', `its fare: PATH's and the subway's, no free change between them (${w.text})`);
      t.check(w.legs.some((l) => /PATH toward .+ \((Newark–World Trade Center|Journal Square–33 St|Hoboken–33 St|Hoboken–World Trade Center)\), \d+ stops? to Journal Square · the PATH timetable$/.test(l)) && w.lines.length && w.lines.every((l) => / #[0-9A-F]{6}$/i.test(l)), `its PATH ride: toward where, its line and colour, PATH's timetable (${w.legs.join(' / ')}; ${w.lines.join(', ')})`);
      // Step-free: 9 St isn't one of PATH's elevator-accessible stations,
      // Hoboken is (9 St's PATH trains: from Hoboken, below).
      const sf = await p.evaluate(`(${AT_NOON})((nowS) => {
        const ctx = { ...wtCtx(nowS, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), pathLive: null, stepFree: true };
        const hob = wtTrips(wtStation('r:path:HOB'), nowS, ctx).filter((y) => y.chain.some((c) => c.kind === 'rail' && c.rr === 'path' && c.t === 'path:HOB')).length;
        return { hob, free: [wtRailStepFree('path:09S'), wtRailStepFree('path:HOB')] };
      })`);
      t.check(sf.free[0] === false && sf.free[1] === true && sf.hob >= 1, `step-free: 9 St isn't one of PATH's step-free stations, Hoboken is, a PATH train there (${JSON.stringify(sf)})`);
      const sfNote = await p.evaluate(() => {
        const was = stepFree;
        stepFree = true;
        try { whereKey = 'r:path:09S'; renderWhere(); return ($('chg-below').querySelector('.wt-sf') || {}).textContent || ''; } finally { stepFree = was; whereKey = null; renderWhere(); }
      });
      t.check(/^.?\s*9 St isn’t one of PATH’s elevator-accessible stations \(PATH\)\.$/.test(sfNote.trim()), `step-free mode, to 9 St: it says so (${sfNote.trim()})`);
      // A PATH station's board: Newark Penn's (not the Prudential Center's), 14 St's, Harrison's; Grove St has none.
      const links = await p.evaluate(() => ['NWK', '14S', 'HAR', 'GRV'].map((c) => wtBoardHref(wtStation(`r:path:${c}`))));
      t.check(links.join() === 'np.html,av6.html,sis.html,', `a PATH station's board (${links.join()})`);
      // On the map, at the real hour: the PATH ride in its line's colour.
      await p.fill('#wt-q', 'journal square');
      await p.waitForTimeout(200);
      await p.tap('#wt-results [data-wt="r:path:JSQ"]');
      await p.waitForFunction(() => !document.querySelector('#chg-below .wt-card') || (typeof changeMap !== 'undefined' && changeMap && changeMap._loaded && document.querySelector('#chg-map .cm-label.wt-l')), null, { timeout: 30000 }).catch(() => {});
      await p.waitForTimeout(500);
      // (The way on the map can be another at some hours: at 12:11 AM on Christmas
      // an NJ Transit bus came first. Then the PATH way's own "Show on map".)
      const ways = await p.evaluate(() => {
        const cards = [...document.querySelectorAll('#chg-below .wt-card')], by = (c) => /PATH toward/.test(c.textContent), on = (c) => !c.querySelector('[data-wtmap]') || c.querySelector('[data-wtmap]').getAttribute('aria-pressed') === 'true';
        const c = cards.find(by), tap = !!c && !on(c);
        if (tap) c.querySelector('[data-wtmap]').click();
        return { path: !!c, tap };
      });
      if (ways.tap) await p.waitForFunction(() => /the PATH from/.test(($('chg-map') && $('chg-map').getAttribute('aria-label')) || ''), null, { timeout: 15000 }).catch(() => {});
      if (ways.tap) await p.waitForTimeout(700);
      const m = await p.evaluate(() => {
        const cols = new Set(), pathCols = Object.values(wtRailTT('path').routes).map((r) => r.color.toUpperCase());
        if (typeof changeMap !== 'undefined' && changeMap) changeMap.eachLayer((l) => { if (l instanceof L.Polyline && l.options && l.options.color) cols.add(String(l.options.color).toUpperCase()); });
        return { cards: document.querySelectorAll('#chg-below .wt-card').length, path: [...cols].filter((c) => pathCols.includes(c)), labels: [...document.querySelectorAll('#chg-map .cm-label')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()), aria: ($('chg-map') && $('chg-map').getAttribute('aria-label')) || '' };
      });
      t.check(!m.cards || !ways.path || (m.path.length >= 1 && m.labels.some((x) => /PATH/.test(x)) && /the PATH from .+ to Journal Square\.$/.test(m.aria)), `the map: the PATH ride in its line's colour, its labels (${m.path.join()}; ${m.labels.join(' | ')}; ${m.aria})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      // Herald Sq, at PATH's 33 St: a train to Journal Square on PATH's live
      // list a minute after the timetable's second: that one, live; the first,
      // matched by no live time, isn't offered.
      const q = await h.open('hsq.html', { settle: 2000 });
      await loadAll(q);
      await q.evaluate(() => openWhere());
      await ready(q);
      const lv = await q.evaluate(`(${AT_NOON})((nowS) => {
        const real = board.path, realAll = pathFeedAll, realGot = pathFeedGot;
        pathFeedAll = null;
        const deps = wtRailDeps('path:33S', nowS + 120, nowS + 3600).filter((e) => wtPathKey(e.trip) === 'JSQ|false');
        const [a, b] = deps;
        if (!b) return { none: true };
        board.path = [{ dest: 'Journal Square', colors: ['ff9900'], time: b.dep + 60 }];
        try {
          const ctx = { ...wtCtx(nowS, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false };
          const ts = wtTrips(wtStation('r:path:JSQ'), nowS, ctx);
          const direct = ts.filter((y) => y.chain.length === 1 && y.chain[0].kind === 'rail' && y.chain[0].s === 'path:33S');
          const x = direct[0], div = document.createElement('div');
          if (x) div.innerHTML = wtLegsHtml(x);
          const end = b.trip.calls[b.trip.calls.length - 1][1];
          // (From a station picked under From: PATH's live times too, Dec 22.)
          const keep = whereFrom;
          whereFrom = 'r:path:33S';
          let from;
          try { const pl = wtCtx(nowS, true).pathLive; from = pl ? [...pl.keys()] : null; } finally { whereFrom = keep; }
          // PATH's whole feed (relay /path), no board times: the same train,
          // live from the feed, at 33 St and at Grove St.
          board.path = [];
          const up = new Date(nowS * 1000).toISOString();
          const g = b.trip.calls.find((c) => c[0] === 'path:GRV');
          pathFeedAll = { results: [
            { consideredStation: '33S', destinations: [{ label: 'ToNJ', messages: [{ headSign: 'Journal Square', target: 'JSQ', secondsToArrival: String(b.dep + 60 - nowS), lastUpdated: up }] }] },
            { consideredStation: 'GRV', destinations: [{ label: 'ToNJ', messages: g ? [{ headSign: 'Journal Square', target: 'JSQ', secondsToArrival: String(g[1] + 120 - nowS), lastUpdated: up }] : [] }] }] };
          pathFeedGot = Date.now();
          const fm = wtPathLiveMap(nowS), fx = wtTrips(wtStation('r:path:JSQ'), nowS, { ...ctx, pathLive: fm }).find((y) => y.chain.length === 1 && y.chain[0].kind === 'rail' && y.chain[0].s === 'path:33S');
          const feed = { at: fm ? [...fm.keys()].sort() : null, s33: fm && fm.get('path:33S') && fm.get('path:33S').used.get(b.trip) - b.dep, grv: g && fm && fm.get('path:GRV') ? fm.get('path:GRV').used.get(b.trip) - g[1] : null, live: fx && fx.chain[0].live, dep: fx && fx.chain[0].dep - b.dep };
          return { from, feed, at: ctx.pathLive && ctx.pathLive.has('path:33S') ? 'path:33S' : '', n: ts.length, x: x && { live: x.chain[0].live, dep: x.chain[0].dep - b.dep, late: x.at - end, tag: x.live, leg: (div.querySelector('li span:last-child') || {}).textContent }, early: ts.some((y) => y.chain[0].kind === 'rail' && y.chain[0].s === 'path:33S' && y.chain[0].dep === a.dep) };
        } finally { board.path = real; pathFeedAll = realAll; pathFeedGot = realGot; }
      })`);
      t.check(!lv.none && lv.at === 'path:33S' && lv.x && lv.x.live && lv.x.dep === 60 && lv.x.late === 60 && lv.x.tag && /PATH at 33 St toward Journal Square \(Journal Square–33 St\), \d+ stops to Journal Square · live$/.test(lv.x.leg || '') && !lv.early, `Herald Sq: PATH's live train from 33 St, a minute late to Journal Square too; the timetable's train before it not offered (${JSON.stringify(lv)})`);
      t.check(Array.isArray(lv.from) && lv.from.includes('path:33S'), `Herald Sq, from 33 St picked under From: PATH's live times there too (${JSON.stringify(lv.from)})`);
      t.check(lv.feed && JSON.stringify(lv.feed.at) === JSON.stringify(['path:33S', 'path:GRV']) && lv.feed.s33 === 60 && lv.feed.grv === 120 && lv.feed.live && lv.feed.dep === 60,
        `PATH's whole feed: live times at any of its stations (33 St and Grove St here), the way from 33 St live from it (${JSON.stringify(lv.feed)})`);
      t.check(!q.errors.length, `Herald Sq: no errors${q.errors.length ? `: ${q.errors[0]}` : ''}`);
      await q.close2();
      // Hoboken to Times Sq: from PATH's Hoboken station, not again by the
      // way in by PATH the board gives (njIntoCity).
      const hp = await h.open('hb.html', { settle: 2000 });
      await loadAll(hp);
      await hp.evaluate(() => openWhere());
      await ready(hp);
      const hw = await hp.evaluate(`(${AT_NOON})((nowS) => {
        const realIn = njIntoCity, realPath = board.path;
        njIntoCity = (n) => [{ to: 'wtc', at: n + 20 * 60, legs: [[n + 5 * 60, 'PATH to World Trade Center']], fare: 3, paid: 'PATH', words: '$3.00 for PATH', live: true }];
        board.path = [];
        try {
          const ctx = { ...wtCtx(nowS, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false };
          const dest = wtSearch('times sq').find((e) => !e.rail && e.lines.includes('7'));
          const starts = wtStarts(nowS, ctx, dest).map((g) => (g.lead ? 'lead:' + g.lead.paid : g.starts.map((s) => s.stop).join('+')));
          const ts = wtTrips(dest, nowS, ctx), x = ts[0];
          return { starts, n: ts.length, lead: ts.some((y) => y.lead), first: x ? (x.chain[0].kind === 'rail' ? x.chain[0].rr + ' ' + x.chain[0].s : x.chain[0].kind) : '', text: x && x.fareText };
        } finally { njIntoCity = realIn; board.path = realPath; }
      })`);
      t.check(hw.starts.join() === 'path:HOB' && hw.n >= 1 && !hw.lead && hw.first === 'path path:HOB' && hw.text === '$6.00 one way: $3.00 PATH, $3.00 for the subway', `Hoboken to Times Sq: PATH from Hoboken, then the subway; not again by its way in by PATH (${JSON.stringify(hw)})`);
      // Hoboken to 9 St: PATH's train there; in step-free mode, none (9 St
      // isn't one of PATH's elevator-accessible stations).
      const nine = await hp.evaluate(`(${AT_NOON})((nowS) => {
        const realIn = njIntoCity, realPath = board.path;
        njIntoCity = () => [];
        board.path = [];
        try {
          const ctx = { ...wtCtx(nowS, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), pathLive: null };
          const by = (step) => wtTrips(wtStation('r:path:09S'), nowS, { ...ctx, stepFree: step }).filter((y) => y.chain.some((c) => c.kind === 'rail' && c.rr === 'path' && c.t === 'path:09S')).length;
          return { nine: by(false), nineSf: by(true) };
        } finally { njIntoCity = realIn; board.path = realPath; }
      })`);
      t.check(nine.nine >= 1 && nine.nineSf === 0, `Hoboken to 9 St: PATH's train there; in step-free mode, none (${JSON.stringify(nine)})`);
      t.check(!hp.errors.length, `Hoboken: no errors${hp.errors.length ? `: ${hp.errors[0]}` : ''}`);
      await hp.close2();
    },
  },  {
    // Route me, step 4: buses (owner, Dec 15: "incorporate all train subway
    // and bus options across the networks in one place"). The MTA's local and
    // Select Bus Service routes (docs/bus-routes.json, scripts/build-bus-routes.py):
    // a bus for the first or last part of a way to or from a place, or all the
    // way between two places. At noon on the next weekday (the page's clock set
    // to it), the subway and buses only, no live trains; MTA Bus Time's next
    // bus put in its place (wtBusLive), so no test depends on it.
    name: 'Where to: buses (route me, step 4): the MTA’s routes, a bus to and from a place far from the subway, a bus all the way between two places, live from Bus Time, fares, the map',
    async run(h, t) {
      const AT_NOON = `(fn) => {
        const realNow = Date.now, now = Math.floor(realNow() / 1000);
        let k = 1;
        while (k < 8 && subSched(nyNow(k)) !== 'weekday') k++;
        let noon = now - (now % 60) - nyNow().mins * 60 + k * 86400 + 720 * 60;
        noon += (720 - nyDayAt(noon).mins) * 60;
        Date.now = () => noon * 1000;
        try { return fn(noon); } finally { Date.now = realNow; }
      }`;
      const BUS_CTX = `(nowS) => ({ ...wtCtx(nowS, true), rail: false, railHere: new Set(), pathLive: null, live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false })`;
      // Fresh Meadows, Queens: no station within a 20-minute walk. York Avenue
      // and Amsterdam Avenue, Manhattan: across Central Park from each other.
      const FM = 'a:40.73350,-73.78200:Queens:Fresh Meadows';
      const YA = 'a:40.76850,-73.95300:Manhattan:York Avenue', AA = 'a:40.78100,-73.97900:Manhattan:Amsterdam Avenue';
      const legsOf = `(x) => { const div = document.createElement('div'); if (x) div.innerHTML = wtLegsHtml(x); return [...div.querySelectorAll('li')].map((li) => li.lastElementChild.textContent.replace(/\\s+/g, ' ')); }`;
      const p = await h.open('tsq.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(() => { try { localStorage.removeItem('whereRecent'); } catch {} openWhere(); wtLoadBus(); });
      await p.waitForFunction(() => wtBus !== undefined && wtStationList() && wtRailList().length > 300, null, { timeout: 60000 });
      // The routes: local, Select Bus Service and express (owner, Dec 16); how
      // many buses each hour on each kind of day; names as the MTA's files
      // give them, in title case.
      const d = await p.evaluate(() => {
        const routes = Object.keys(wtBus.routes);
        return { pats: wtBus.pats.length, routes: routes.length, stops: wtBus.code.length, exp: routes.filter((r) => /^(SIM|BXM|BM|QM|X)\d/i.test(r)),
          hours: wtBus.pats.every((q) => ['weekday', 'saturday', 'sunday'].every((k) => q.counts[k].length === 28 && q.fac[k].length === 28)),
          noon: wtBus.pats.filter((q) => q.counts.weekday[12] > 0).length, m86: wtBus.pats.filter((q) => q.route === 'M86-SBS').map((q) => q.cum[q.cum.length - 1]),
          name: wtBusName('bus:401881'), heads: ['SELECT BUS YORKVILLE 1AV-92 ST CROSSTOWN', 'SELECT BUS SI MALL via HYLAN', 'RUSH LIJ HOSPITAL via UNION TPKE'].map(wtBusHead) };
      });
      t.check(d.routes > 280 && d.pats > 1100 && d.stops > 10000 && d.exp.length > 60 && d.hours && d.noon > 500, `the MTA's bus routes: ${d.routes} local, Select Bus Service and express routes (${d.exp.length} express), ${d.pats} patterns, ${d.stops} stops; buses each hour of each kind of day (${d.noon} patterns at noon on a weekday)`);
      t.check(d.m86.length >= 2 && d.m86.every((m) => m >= 15 && m <= 40), `the M86-SBS across 86 St at midday: ${d.m86.join('/')} min end to end`);
      t.check(d.name === 'E 79 St/York Av' && d.heads.join('|') === 'Yorkville 1 Av-92 St Crosstown|SI Mall|LIJ Hospital', `a stop's name and where its buses go, in title case, initials kept (${d.name}; ${d.heads.join(' | ')})`);
      // To Fresh Meadows: the subway, then a bus from a station; off near it, then the walk.
      const to = await p.evaluate(`(${AT_NOON})((nowS) => {
        const ctx = (${BUS_CTX})(nowS), dest = wtStation('${FM}'), trips = wtTrips(dest, nowS, ctx), x = trips[0];
        return { ids: dest.ids.length, n: trips.length, all: trips.every((y) => y.chain[y.chain.length - 1].kind === 'bus' && y.toPlace && y.toPlace.name === 'Fresh Meadows' && y.endWalk <= 8),
          kinds: x ? x.chain.map((c) => c.kind) : [], mins: x && Math.round((x.at - nowS) / 60), fare: x && x.fare, text: x && x.fareText, legs: (${legsOf})(x) };
      })`);
      const tl = to.legs;
      t.check(to.ids === 0 && to.n >= 1 && to.all && to.kinds[0] === 'ride' && to.kinds[to.kinds.length - 1] === 'bus' && to.mins > 30 && to.mins < 120, `Times Sq to Fresh Meadows (no station within a 20-minute walk) at noon: the subway, then a bus, then a short walk (${to.kinds.join(' > ')}, ${to.mins} min; ${to.n} way(s))`);
      t.check(/^Walk to .+ \(about \d+ min\), then the Q\d+[A-Z]* toward .+, \d+ stops? to .+ · about every \d+ min$/.test(tl[tl.length - 3] || '') && /^Get off at .+, then walk to Fresh Meadows \(about \d min\)$/.test(tl[tl.length - 2] || '') && tl[tl.length - 1] === 'Arrive at Fresh Meadows (estimated)', `its bus: the walk to its stop, the route, where it's going, the stops, how often; off, then the walk (${tl.slice(-3).join(' | ')})`);
      t.check(to.fare === 3 && to.text === '$3.00 one way: the change between the bus and the subway is free', `its fare: one, the change free (${to.text})`);
      // From Fresh Meadows: a bus to a station first, then the subway.
      const fr = await p.evaluate(`(${AT_NOON})((nowS) => {
        const keep = whereFrom;
        whereFrom = '${FM}';
        try {
          const ctx = (${BUS_CTX})(nowS), dest = wtSearch('times sq').find((e) => !e.rail && e.lines.includes('7'));
          const trips = wtTrips(dest, nowS, ctx), x = trips[0];
          return { n: trips.length, all: trips.every((y) => y.chain[0].kind === 'bus' && y.fromPlace && y.fromPlace.name === 'Fresh Meadows' && y.startWalk <= 8), kinds: x ? x.chain.map((c) => c.kind) : [], text: x && x.fareText, legs: (${legsOf})(x) };
        } finally { whereFrom = keep; }
      })`);
      t.check(fr.n >= 1 && fr.all && fr.kinds[0] === 'bus' && fr.kinds[1] === 'ride', `Fresh Meadows to Times Sq: a bus to a station first, then the subway (${fr.kinds.join(' > ')})`);
      t.check(/^Walk to .+ \(about \d+ min\), then the Q\d+[A-Z]* toward .+, \d+ stops? to .+ · about every \d+ min$/.test(fr.legs[0] || '') && /^Walk to .+ \(about \d+ min\), then the .+ toward .+, \d+ stops? to /.test(fr.legs[1] || '') && fr.text === '$3.00 one way: the change between the bus and the subway is free', `its steps: the walk to the bus, the bus; the walk to the station, the train (${fr.legs.slice(0, 2).join(' | ')}; ${fr.text})`);
      // York Avenue to Amsterdam Avenue: a bus all the way, across the park;
      // Bus Time's next bus where it's boarded, 4 min after you're there: that one, live.
      const xt = await p.evaluate(`(${AT_NOON})((nowS) => {
        const keep = whereFrom;
        whereFrom = '${YA}';
        try {
          const ctx = (${BUS_CTX})(nowS), dest = wtStation('${AA}');
          const trips = wtTrips(dest, nowS, ctx), x = trips.find((y) => y.chain.length === 1 && y.chain[0].kind === 'bus'), leg = x && x.chain[0];
          let live = null;
          if (leg) {
            const code = String(wtBus.code[leg.a]), ready = nowS + 60 + x.startWalk * 60;
            wtBusLive.set(code, { t: nowS, buses: [{ rd: leg.rd, at: ready + 240 }] });
            try {
              const y = wtTrips(dest, nowS, ctx).find((z) => z.chain.length === 1 && z.chain[0].rd === leg.rd && z.chain[0].a === leg.a);
              live = y && { live: y.live, dep: y.chain[0].dep - ready, leg: (${legsOf})(y)[0] };
            } finally { wtBusLive.delete(code); }
          }
          return { n: trips.length, route: leg && leg.route, fare: x && x.fare, text: x && x.fareText, live, legs: (${legsOf})(x) };
        } finally { whereFrom = keep; }
      })`);
      t.check(xt.n >= 1 && /^M\d+/.test(xt.route || '') && /^Walk to .+ \(about \d+ min\), then the M\d+[A-Z]* toward .+, \d+ stops? to .+ · about every \d+ min$/.test(xt.legs[0] || '') && /^Get off at .+, then walk to Amsterdam Avenue \(about \d min\)$/.test(xt.legs[1] || ''), `York Avenue to Amsterdam Avenue: a bus all the way, the ${xt.route} (${xt.legs.join(' | ')})`);
      t.check(xt.fare === 3 && xt.text === '$3.00 one way', `its fare: the bus's (${xt.text})`);
      t.check(!!xt.live && xt.live.live && xt.live.dep === 240 && / · live$/.test(xt.live.leg || ''), `Bus Time's next bus there, 4 min after you're at the stop: that one, live (${JSON.stringify(xt.live)})`);
      // On the screen, at the real hour: each way with its bus; Bus Time asked
      // for the stops they board at (the request put aside); the bus on the
      // map in the blue of the boards' bus badges; no board made from them.
      await p.evaluate((fm) => { window.__asked = []; wtBusAsk = (codes) => { window.__asked.push(...codes); }; whereFrom = null; whereKey = fm; whereSel = null; renderWhere(); }, FM);
      await p.waitForFunction(() => !document.querySelector('#chg-below .wt-card') || (typeof changeMap !== 'undefined' && changeMap && changeMap._loaded && document.querySelector('#chg-map .cm-label.wt-l')), null, { timeout: 30000 }).catch(() => {});
      await p.waitForTimeout(500);
      const ui = await p.evaluate(() => {
        const cols = new Set();
        if (typeof changeMap !== 'undefined' && changeMap) changeMap.eachLayer((l) => { if (l instanceof L.Polyline && l.options && l.options.color) cols.add(String(l.options.color).toLowerCase()); });
        const boards = whereTrips.flatMap((x) => x.chain.filter((c) => c.kind === 'bus').map((c) => String(wtBus.code[c.a])));
        return { cards: [...document.querySelectorAll('#chg-below .wt-card')].map((c) => !!c.querySelector('.legs .bus-pl')), note: [...document.querySelectorAll('#chg-below .cm-live')].map((x) => x.textContent).join(' '),
          asked: [...new Set(window.__asked)].sort().join(), boards: [...new Set(boards)].sort().join(), blue: cols.has('#0b5fa5'), make: !!document.querySelector('.wt-make'),
          labels: [...document.querySelectorAll('#chg-map .cm-label')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()), aria: ($('chg-map') && $('chg-map').getAttribute('aria-label')) || '' };
      });
      t.check(!ui.cards.length || (ui.cards.every(Boolean) && ui.asked === ui.boards && ui.blue && !ui.make && ui.labels.some((x) => /Walk here, then (take )?[A-Z]/.test(x)) && /the Q\S+ bus from .+ to .+, then a walk to Fresh Meadows\.$/.test(ui.aria)), `on the screen: ${ui.cards.length} way(s), each with its bus; Bus Time asked for where they board (${ui.asked}); the bus on the map, blue; no board made (${ui.labels.join(' | ')}; ${ui.aria})`);
      // (At rush hour and in the evening the QM5, an express bus, from the start: "then take QM5", and its fare in the note.)
      t.check(!ui.cards.length || /Buses: the MTA’s bus timetable, the usual wait for how often each route runs at that hour, live from MTA Bus Time where marked live(; an express bus is [\s\S]*?)?\. Walks to and from a bus stop are worked out from the distance \(about\)\./.test(ui.note), 'where the buses\' times are from, and the walks to and from a stop: about');
      // Too far from a station and from a bus to one: Breezy Point.
      const far = await p.evaluate(() => { whereKey = 'a:40.55680,-73.92600:Queens:Breezy Point'; renderWhere(); return { text: $('chg-below').textContent.trim(), map: $('chg-map').hidden }; });
      t.check(far.text === 'No subway, Staten Island Railway, PATH or railroad station is within a 20-minute walk of Breezy Point, and no bus from one stops within an 8-minute walk.' && far.map, `Breezy Point: no station within a 20-minute walk, nor a bus from one close by; it says so (${far.text})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Owner, Dec 16: "Build these: Express buses aren't in Where to … A bus
    // can't be used between two stations, or to or from a railroad or PATH
    // station … Bus detours and the railroads' and PATH's own service notices
    // aren't checked". Express routes (where they let people on and off, their
    // fare named, no price); a bus between two stations and to a railroad
    // station; the MTA's bus, LIRR and Metro-North notices and PATH's, put in
    // place (wtNotes), so no test depends on them. At noon on the next weekday
    // the railroads' timetables cover, no live trains or buses.
    name: 'Where to: express buses, a bus between two stations or to a railroad station, and the service notices checked',
    async run(h, t) {
      const AT_NOON = `(fn) => {
        const realNow = Date.now, now = Math.floor(realNow() / 1000);
        const covered = (k) => ['lirr', 'mnr'].every((rr) => (ttOf(rr).dates[nyNow(k).date.replace(/-/g, '')] || []).length);
        let k = 1;
        while (k < 8 && !(subSched(nyNow(k)) === 'weekday' && covered(k))) k++;
        let noon = now - (now % 60) - nyNow().mins * 60 + k * 86400 + 720 * 60;
        noon += (720 - nyDayAt(noon).mins) * 60;
        Date.now = () => noon * 1000;
        wtRailIx.clear();
        try { return fn(noon); } finally { Date.now = realNow; wtRailIx.clear(); whereFrom = null; }
      }`;
      const CTX = `(nowS, rail) => ({ ...wtCtx(nowS, true), rail, railHere: new Set(), pathLive: null, live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false })`;
      const legsOf = `(x) => { const div = document.createElement('div'); if (x) div.innerHTML = wtLegsHtml(x); return [...div.querySelectorAll('li')].map((li) => li.lastElementChild.textContent.replace(/\\s+/g, ' ')); }`;
      const p = await h.open('tsq.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(() => { try { localStorage.removeItem('whereRecent'); } catch {} openWhere(); wtLoadBus(); loadSiFerry(); });
      await p.waitForFunction(() => wtBus !== undefined && sifData !== undefined && wtStationList() && ['lirr', 'mnr', 'njt'].every((rr) => ttOf(rr)) && wtRailList().length > 300, null, { timeout: 90000 });
      const r = await p.evaluate(`(${AT_NOON})((noon) => {
        const ctxOf = ${CTX}, legs = ${legsOf}, ctx = ctxOf(noon, false);
        const out = {};
        // Express: where a route lets people on (BM1 toward Manhattan: none at
        // E 23 St and 1 Av, where it only lets them off), and its fare named.
        const ps = wtBus.pats.filter((q) => q.rd === 'BM1|1' && q.fl);
        const q = ps.find((x) => wtBusLeg(ctx, x.rd, x.stops[0], x.stops[x.stops.length - 1], noon));
        const off = q && q.stops.find((i) => String(wtBus.name[i]).startsWith('E 23 ST/1 AV'));
        out.bm1 = { pats: ps.length, leg: !!q, off: off != null && wtBus.byRd.get('BM1|1').every((x) => { const ix = x.stops.indexOf(off); return ix < 0 || !wtBusOn(x, ix); }),
          fromOff: off != null ? wtBusLeg(ctx, 'BM1|1', off, q.stops[q.stops.length - 1], noon) : 'none' };
        whereFrom = 'a:40.54000,-74.16500:Staten Island:Hylan Blvd';
        const hy = wtTrips(wtSearch('times sq')[0], noon, ctx);
        out.hylan = hy.map((x) => ({ chain: x.chain.map((c) => c.kind + ':' + (c.route || '')).join(' > '), fare: x.fare, text: x.fareText }));
        // And back: the subway, then the express bus: the difference.
        whereFrom = wtSearch('times sq')[0].key;
        const back = wtTrips(wtPlace ? wtPlace('a:40.54000,-74.16500:Staten Island:Hylan Blvd') : null, noon, ctx).filter((x) => x.chain.some((c) => c.kind === 'ride') && x.chain.some((c) => c.kind === 'bus' && wtBusExp(c.route)));
        out.back = back.map((x) => ({ chain: x.chain.map((c) => c.kind + ':' + (c.route || '')).join(' > '), fare: x.fare, text: x.fareText }));
        // A bus between two stations: Kings Hwy (B Q) to Kings Hwy (F), the B82 SBS.
        const kh = wtSearch('kings hwy');
        const bq = kh.find((e) => !e.rail && e.lines.includes('B')), fF = kh.find((e) => !e.rail && e.lines.includes('F'));
        whereFrom = bq.key;
        const k1 = wtTrips(fF, noon, ctx), kb = k1.find((x) => x.chain.some((c) => c.kind === 'bus' && c.mid));
        out.kh = kb && { chain: kb.chain.map((c) => c.kind + ':' + (c.route || '')).join(' > '), fare: kb.fare, text: kb.fareText, legs: legs(kb), min: Math.round((kb.at - noon) / 60) };
        // A notice for that route: on the way, and its stop closed: not used.
        const bus = kb && kb.chain.find((c) => c.kind === 'bus');
        if (bus) {
          const nm = wtBus.name[bus.a];
          out.stop = nm;
          wtNotes = { bus: [{ id: 'b1', type: 'Detour', head: bus.route.replace('-', ' ') + ' buses are detoured near Coney Island Av', desc: '', routes: [bus.route], stops: [], trips: [] }], lirr: [], mnr: [], path: [] };
          out.note = wtTripNotes(kb).map((n) => n.text);
          const div = document.createElement('div'); div.innerHTML = wtNotesHtml(kb);
          out.noteHtml = div.firstElementChild ? div.firstElementChild.getAttribute('aria-label') + ' | ' + div.textContent : '';
          const streets = String(nm).split('/').map((x) => x.trim());
          wtNotes = { bus: [{ id: 'b2', type: 'Stops Skipped', head: 'Southbound and westbound ' + bus.route.replace('-', ' ') + ' buses will not stop at ' + streets[0] + ' and ' + streets[1], desc: '', routes: [bus.route], stops: [], trips: [] }], lirr: [], mnr: [], path: [] };
          const c2 = ctxOf(noon, false);
          out.shut = wtBusShut(c2, bus.rd, bus.a);
          out.shutLeg = wtBusLeg(c2, bus.rd, bus.a, bus.b, noon);
          out.after = wtTrips(fF, noon, c2).filter((x) => x.chain.some((c) => c.kind === 'bus' && c.a === bus.a && c.rd === bus.rd)).length;
          wtNotes = { bus: [], lirr: [], mnr: [], path: [] };
        }
        // A bus to a railroad station: from Jamaica-179 St, the LIRR's stations.
        const j = wtSearch('jamaica-179 st')[0];
        out.toRail = j ? [...new Set(j.ids.flatMap((id) => wtBusHops(id)).filter((o) => wtIsRail(o.S)).map((o) => o.S))] : [];
        // The LIRR: a train its notice says is cancelled isn't used; another notice for the train taken shows.
        whereFrom = null;
        const rc = ctxOf(noon, true), dest = wtStation('r:lirr:179');
        const t1 = wtTrips(dest, noon, rc)[0], rail1 = t1 && t1.chain.find((c) => c.kind === 'rail');
        out.train1 = rail1 ? rail1.train : '';
        if (rail1) {
          wtNotes = { bus: [], lirr: [{ id: 'l1', type: 'Cancellations', head: 'The ' + rail1.train + ' train is cancelled', desc: '', routes: [], stops: [], trips: ['GO203_26_' + rail1.train] }], mnr: [], path: [] };
          out.cancels = [...wtNoteCancels()];
          const t2 = wtTrips(dest, noon, ctxOf(noon, true))[0], rail2 = t2 && t2.chain.find((c) => c.kind === 'rail');
          out.train2 = rail2 ? rail2.train : '';
          wtNotes = { bus: [], lirr: [{ id: 'l2', type: 'Delays', head: 'Train ' + out.train1 + ' is running 10 minutes late', desc: '', routes: [], stops: [], trips: [] }, { id: 'l3', type: 'Delays', head: 'Train 9999 is running late', desc: '', routes: [], stops: [], trips: [] }], mnr: [], path: [] };
          out.lnotes = wtTripNotes(t1).map((n) => n.text);
        }
        // Metro-North's words: "train #1643".
        out.mnr = wtNoteTrains({ trips: [], head: 'The 12:43 PM train #1643 from Grand Central is cancelled', desc: '' }, 'mnr');
        // PATH: its urgent notices on a way that rides it.
        const pt = wtTrips(wtStation('r:path:JSQ'), noon, ctxOf(noon, true))[0];
        wtNotes = { bus: [], lirr: [], mnr: [], path: [{ id: 'p1', text: 'JSQ-33 trains are running with delays', urgent: true }] };
        out.path = pt ? wtTripNotes(pt).map((n) => n.text) : null;
        wtNotes = { bus: [], lirr: [], mnr: [], path: [] };
        // Fares, the cheapest the MTA's tariff allows (synthetic ways; dep: minutes).
        const S = (k, m, x = {}) => ({ k, dep: noon + m * 60, ...x });
        const F = (segs) => { const r = wtMtaFare(segs); return r.fare + r.why; };
        out.fares = {
          subSir: F([S('subway', 0, { s: '420' }), S('sir', 40, { s: 'S31', t: 'S09' })]),
          ivTo: F([S('bus', 0, { route: 'S78' }), S('sir', 20, { s: 'S19', t: 'S31' }), S('subway', 60, { s: '142' })]),
          ivToNot: F([S('bus', 0, { route: 'S78' }), S('sir', 20, { s: 'S19', t: 'S31' }), S('subway', 60, { s: '127' })]),
          ivFrom: F([S('subway', 0, { s: '127' }), S('sir', 50, { s: 'S31', t: 'S19' }), S('bus', 80, { route: 'S78' })]),
          ivFromNot: F([S('subway', 0, { s: '127' }), S('sir', 50, { s: 'S31', t: 'S19' }), S('bus', 80, { route: 'S62' })]),
          subExp: F([S('subway', 0), S('exp', 20, { route: 'SIM1C' })]),
          expSub: F([S('exp', 0, { route: 'SIM1C' }), S('subway', 60)]),
          expExp: F([S('exp', 0, { route: 'SIM1C' }), S('exp', 60, { route: 'SIM3C' })]),
          expSame: F([S('exp', 0, { route: 'SIM1C' }), S('exp', 60, { route: 'SIM1C' })]),
          busSubBus: F([S('bus', 0, { route: 'B82-SBS' }), S('subway', 20), S('bus', 50, { route: 'B6' })]),
          late: F([S('subway', 0), S('bus', 125, { route: 'B6' })]),
          sirExp: F([S('sir', 0, { s: 'S19', t: 'S31' }), S('exp', 30, { route: 'SIM1C' })]),
          sameBus: F([S('bus', 0, { route: 'M15' }), S('bus', 30, { route: 'M15' })]),
          subBusExp: F([S('subway', 0), S('bus', 20, { route: 'B6' }), S('exp', 40, { route: 'BM1' })]),
        };
        // Parsing a feed: in effect now; a notice that says the change is over isn't one.
        const feed = { entity: [
          { id: 'a', alert: { active_period: [{ start: noon - 3600, end: noon + 3600 }], informed_entity: [{ route_id: 'M15+' }], header_text: { translation: [{ language: 'en', text: 'M15 SBS buses are detoured' }] }, description_text: { translation: [{ language: 'en', text: 'See detour map' }, { language: 'en-html', text: '<p><a href="https://alerts.files.mta.info/m15_water main break-2.png">See detour map</a></p>' }] }, 'transit_realtime.mercury_alert': { alert_type: 'Detour' } } },
          { id: 'd', alert: { active_period: [{ start: noon - 3600 }], informed_entity: [{ route_id: 'B6' }], header_text: { translation: [{ language: 'en', text: 'B6 buses are detoured' }, { language: 'en-html', text: '<a href="http://alerts.files.mta.info/b6.png">map</a> <a href="https://example.com/b6.png">map</a> <a href="https://alerts.files.mta.info/b6.html">page</a>' }] } } },
          { id: 'b', alert: { active_period: [{ start: noon + 7200, end: noon + 9000 }], informed_entity: [{ route_id: 'M15' }], header_text: { translation: [{ language: 'en', text: 'Later' }] } } },
          { id: 'c', alert: { active_period: [{ start: noon - 3600 }], informed_entity: [{ route_id: 'M15' }], header_text: { translation: [{ language: 'en', text: 'Normal service has resumed' }] } } }] };
        const parsed = wtNoteParse(feed, noon);
        out.parsed = parsed.filter((n) => n.id !== 'd').map((n) => n.id + ':' + n.routes.join(','));
        // Each detour's own map, the MTA's, linked from the notice (Dec 22); only an image or PDF on its alerts file server, over https.
        out.maps = parsed.map((n) => n.id + ':' + n.map);
        const keepNotes = wtNotes;
        wtNotes = { bus: parsed, lirr: [], mnr: [], path: [] };
        try { const div = document.createElement('div'); div.innerHTML = wtNotesHtml({ chain: [{ kind: 'bus', route: 'M15-SBS' }] }); const a = div.querySelector('a.wt-note-map'); out.mapLink = a && { href: a.getAttribute('href'), text: a.textContent, tab: a.target, rel: a.rel }; } finally { wtNotes = keepNotes; }
        return out;
      })`);
      t.check(r.bm1.pats && r.bm1.leg && r.bm1.off && r.bm1.fromOff === null, `the BM1 toward Manhattan: rides at noon, but not from E 23 St and 1 Av, where it only lets people off (${JSON.stringify(r.bm1)})`);
      const hy = r.hylan[0];
      t.check(hy && /^bus:SIM/.test(hy.chain) && hy.fare === 7.25 && /^\$7\.25 one way: the change from the express bus to the subway is free$/.test(hy.text), `Hylan Blvd, Staten Island, to Times Sq: an express bus, then the subway; $7.25, the change free (the MTA's tariff) (${JSON.stringify(r.hylan.slice(0, 2))})`);
      const cheap = r.hylan.find((x) => !/bus:SIM/.test(x.chain));
      t.check(cheap && cheap.fare === 3 && /ride:SI > ferry:/.test(cheap.chain) && /^\$3\.00 one way \(the ferry is free\): the change from the Staten Island Railway to the subway is free$/.test(cheap.text), `and the cheapest without an express bus, for Sort by Cheapest: the Staten Island Railway, the ferry and the subway, $3.00 (${cheap && `${cheap.chain}: ${cheap.text}`})`);
      const bk = r.back[0];
      t.check(bk && /^ride:.* > bus:SIM/.test(bk.chain) && bk.fare === 7.25 && /^\$7\.25 one way: the change from the subway to the express bus costs the difference, \$4\.25 more$/.test(bk.text), `Times Sq to Hylan Blvd: the subway, then an express bus; $3.00 and the $4.25 difference (${JSON.stringify(r.back.slice(0, 2))})`);
      t.check(r.kh && /^bus:B82(?:-SBS)? > walk:$/.test(r.kh.chain), `Kings Hwy (B Q) to Kings Hwy (F): the B82 (SBS or local, whichever comes first) between them (${r.kh && r.kh.chain}, ${r.kh && r.kh.min} min)`);
      t.check(r.kh && r.kh.fare === 3 && /^\$3\.00 one way/.test(r.kh.text), `the bus between two stations: one fare (${r.kh && r.kh.text})`);
      t.check(r.kh && r.kh.legs.some((x) => /^Walk to .+ \(about \d+ min\), then the B82/.test(x)) && r.kh.legs.some((x) => /^Walk to Kings Hwy \(about \d+ min\)/.test(x)) && !r.kh.legs.some((x) => /[A-Z]{4,}\/|\/[A-Z]{4,}/.test(x)) && r.kh.legs.some((x) => /Kings Hwy\/McDonald Av/.test(x)), `its steps: a walk to the stop, the bus, a walk to the station (about); stop names not in capitals (${r.kh && r.kh.legs.join(' / ')})`);
      t.check(JSON.stringify(r.maps) === JSON.stringify(['a:https://alerts.files.mta.info/m15_water%20main%20break-2.png', 'd:']), `a detour's own map from the notice; not over http, from another site or not a picture (${JSON.stringify(r.maps)})`);
      t.check(r.mapLink && r.mapLink.href === 'https://alerts.files.mta.info/m15_water%20main%20break-2.png' && r.mapLink.text === 'Detour map (MTA), opens in a new tab' && r.mapLink.tab === '_blank' && r.mapLink.rel === 'noopener', `the way's notice links it: "Detour map (MTA)" (${JSON.stringify(r.mapLink)})`);
      t.check(r.note && r.note.length === 1 && /detoured/.test(r.note[0]) && /^Service notices for this way \| .*detoured/.test(r.noteHtml), `a notice for that B82 shows on the way (${r.noteHtml})`);
      t.check(r.shut === true && r.shutLeg === null && r.after === 0, `a notice that buses won't stop at ${r.stop}: that stop isn't used (${r.shut}, ${r.after} way(s) still from it)`);
      t.check(r.toRail.some((x) => /^lirr:/.test(x)), `a bus from Jamaica-179 St to an LIRR station (${r.toRail.slice(0, 6).join(', ')})`);
      t.check(r.train1 && r.cancels.includes(`lirr:${r.train1}`) && r.train2 && r.train2 !== r.train1, `the LIRR's train ${r.train1} cancelled: not used, train ${r.train2} instead`);
      t.check(r.lnotes && r.lnotes.length === 1 && r.lnotes[0].includes(r.train1), `a notice about the train taken shows, not one about another train (${JSON.stringify(r.lnotes)})`);
      t.check(r.mnr.join() === 'mnr:1643', `Metro-North's "train #1643" (${r.mnr.join()})`);
      t.check(r.path && r.path.join() === 'JSQ-33 trains are running with delays', `PATH's urgent notice on a way by PATH (${JSON.stringify(r.path)})`);
      const fx = {
        subSir: '3: the change from the subway to the Staten Island Railway is free',
        ivTo: '3: the change from the bus to the Staten Island Railway is free, and on to the subway free too (the MTA’s special transfer from Staten Island)',
        ivToNot: '6: the change from the bus to the Staten Island Railway is free, the subway after it isn’t',
        ivFrom: '3: the change from the subway to the Staten Island Railway is free, and on to the bus free too (the MTA’s special transfer from Staten Island)',
        ivFromNot: '6: the change from the subway to the Staten Island Railway is free, the bus after it isn’t',
        subExp: '7.25: the change from the subway to the express bus costs the difference, $4.25 more',
        expSub: '7.25: the change from the express bus to the subway is free',
        expExp: '7.25: the change between the express buses is free',
        expSame: '14.5: 2 fares, with the free changes the MTA allows',
        busSubBus: '6: the change from the bus to the subway is free, the bus after it isn’t',
        late: '6: 2 fares, with the free changes the MTA allows',
        sirExp: '7.25: the change from the Staten Island Railway to the express bus costs the difference, $4.25 more',
        sameBus: '6: 2 fares, with the free changes the MTA allows',
        subBusExp: '10.25: the change from the subway to the bus is free, the express bus after it takes its own fare, $7.25',
      };
      const bad = Object.keys(fx).filter((k) => r.fares[k] !== fx[k]);
      t.check(!bad.length, `fares, the cheapest the MTA's tariff allows: the change to the railway free, Appendix IV's second transfer (listed stations and routes only), an express bus $7.25 and the $4.25 difference, two hours, not the same route${bad.length ? `: ${bad.map((k) => `${k}: ${r.fares[k]}`).join(' | ')}` : ''}`);
      t.check(r.parsed.join(' ') === 'a:M15-SBS', `a feed's notices: the one in effect now, its route M15 SBS; not one later, nor one that says it's over (${r.parsed.join(' ')})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // The owner, W 4 St to Sloatsburg at 4:34 AM: "There should be a route
    // always even if it is the following day we have all of the schedule data".
    // The first train there leaves Hoboken hours later; it's found (with PATH
    // or the subway to it), at 4:34 AM and at 1:30 AM on a weekday, no live data.
    name: 'Where to: always a way, the first train hours later (W 4 St to Sloatsburg before dawn)',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(() => { openWhere(); });
      await p.waitForFunction(() => wtStationList() && ['lirr', 'mnr', 'njt'].every((rr) => ttOf(rr)) && wtRailTT('path') && wtRailList().length > 300, null, { timeout: 90000 });
      const r = await p.evaluate(() => [[4, 34], [1, 30]].map(([hh, mm]) => {
        const realNow = Date.now, now = Math.floor(realNow() / 1000);
        const covered = (k) => (ttOf('njt').dates[nyNow(k).date.replace(/-/g, '')] || []).length;
        let k = 1;
        while (k < 8 && !(subSched(nyNow(k)) === 'weekday' && covered(k))) k++;
        let at = now - (now % 60) - nyNow().mins * 60 + k * 86400 + (hh * 60 + mm) * 60;
        at += (hh * 60 + mm - nyDayAt(at).mins) * 60;
        Date.now = () => at * 1000;
        wtRailIx.clear();
        try {
          whereFrom = wtSearch('w 4 st')[0].key;
          const ctx = { ...wtCtx(at, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false };
          const dest = wtSearch('sloatsburg').find((e) => e.rail);
          const trips = wtTrips(dest, at, ctx);
          return { when: `${hh}:${mm}`, n: trips.length, rail: trips.map((x) => x.chain.some((c) => c.kind === 'rail' && c.rr === 'njt')), late: trips.map((x) => Math.round((x.at - at) / 60)), fares: trips.map((x) => x.fareText) };
        } finally { Date.now = realNow; wtRailIx.clear(); whereFrom = null; }
      }));
      // (A ShortLine bus beside it, once the bus companies' timetable is in: the next test.)
      for (const x of r) t.check(x.n > 0 && x.rail.some(Boolean) && x.late.every((m) => m < 24 * 60), `at ${x.when}: a way by NJ Transit, the first train hours later (${x.n} way(s), ${x.late.join(', ')} min)`);
      // NJ Transit's fares (owner, Dec 16, its rider guides, effective July 1, 2026).
      t.check(r[0].fares.some((f) => /^\$14\.00 one way: \$3\.00 PATH, \$11\.00 NJ Transit/.test(f)), `PATH to Hoboken and NJ Transit's Hoboken to Sloatsburg fare, $11.00 (${r[0].fares.join(' | ')})`);
      const nf = await p.evaluate(() => ({ s: [['HB', 'XG'], ['NY', 'XG'], ['NY', 'PO'], ['NY', 'SV'], ['ND', 'EO'], ['NY', 'GL'], ['NP', 'HG'], ['NA', 'TR'], ['NP', 'NA'], ['NA', 'NY'], ['NY', 'BH'], ['SE', 'XG'], ['NY', 'AC']].map(([a, b]) => njtFare(a, b)), ewr: [FARES.njtEwr, FARES.njtNewarkEwr] }));
      t.check(nf.s.join() === '11,14.8,24.05,11.55,2.65,19.5,14.6,23.9,12.4,17.5,20.35,,' && nf.ewr.join() === '17.5,12.4', `NJ Transit's fares from its guides, one a line, the Newark Airport ones $17.50 and $12.40; pairs they don't price, none (${nf.s.join()} | ${nf.ewr.join()})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // The owner, Dec 16, sent the MTA's fare charts (mta.info/document/194866,
    // 194931, 194936, 194941, 194946): the LIRR's and Metro-North's fares when
    // TrainTime doesn't answer (railChartFare, airport.js). Its zones for every
    // station the timetables have (not the yards), spot fares from each chart,
    // one fare either way; and in Where to, TrainTime refusing, Times Sq to
    // Beacon and to Ronkonkoma at noon on a weekday priced by the charts.
    name: 'Where to: the railroads\' fares from the MTA\'s fare charts when TrainTime doesn\'t answer',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(() => { openWhere(); });
      await p.waitForFunction(() => wtStationList() && ['lirr', 'mnr', 'njt'].every((rr) => ttOf(rr)) && wtRailTT('path') && wtRailList().length > 300, null, { timeout: 90000 });
      const z = await p.evaluate(() => {
        const out = { none: [], asym: 0 };
        for (const rr of ['lirr', 'mnr']) {
          const tt = ttOf(rr), codes = Object.entries(tt.names).filter(([, n]) => !/Yard|Facility/.test(n)).map(([id, n]) => [tt.codes[id], n]);
          for (const [c, n] of codes) if (!RAIL_CHART.zones[rr].has(c)) out.none.push(n);
          for (const [a] of codes) for (const [b] of codes) if (JSON.stringify(railChartFare(a, b)) !== JSON.stringify(railChartFare(b, a))) out.asym++;
        }
        const f = (a, b) => { const x = railChartFare(a, b); return x ? `${x.peak}/${x.off}` : '-'; };
        out.spot = [['NYK', 'RON'], ['JAM', 'NYK'], ['MTK', 'NYK'], ['HVL', 'RON'], ['0NY', '0BC'], ['0NY', '0HL'], ['1WP', '1FO'], ['1FO', '2NR'], ['0YK', '1WP'], ['2SM', '0NY'], ['2SM', '4DN'], ['5WB', '2BP'], ['NYK', '0NY']].map(([a, b]) => f(a, b)).join(' ');
        return out;
      });
      t.check(!z.none.length, `a zone for every LIRR and Metro-North station (${z.none.join(', ') || 'all'})`);
      t.check(!z.asym, `one fare either way (${z.asym} pairs differ)`);
      t.check(z.spot === '21.5/16 7.25/5.25 33/24.5 6.5/6.5 25/18.5 7.25/5.25 4.5/4.5 3.5/3.5 - 17.75/13.25 5.75/5.75 3.5/3.5 -', `the charts' fares: Penn-Ronkonkoma, Jamaica, Montauk, Hicksville-Ronkonkoma, Grand Central-Beacon, -Harlem, White Plains-Fordham, Fordham-New Rochelle, Yonkers-White Plains (two lines: none), Stamford, Stamford-Danbury, Waterbury-Bridgeport, the LIRR to Metro-North (none) (${z.spot})`);
      // TrainTime refusing: the ways priced by the charts once it has answered.
      const r = await p.evaluate(async () => {
        const realFetch = window.fetch;
        window.fetch = (u, o) => (String(u).includes('mylirr.org/fares') ? Promise.resolve(new Response('', { status: 503 })) : realFetch(u, o));
        railFares.clear();
        const realNow = Date.now, now = Math.floor(realNow() / 1000);
        const covered = (k) => ['lirr', 'mnr'].every((rr) => (ttOf(rr).dates[nyNow(k).date.replace(/-/g, '')] || []).length);
        let k = 1;
        while (k < 8 && !(subSched(nyNow(k)) === 'weekday' && covered(k))) k++;
        let at = now - (now % 60) - nyNow().mins * 60 + k * 86400 + 720 * 60;
        at += (720 - nyDayAt(at).mins) * 60;
        const ways = () => {
          Date.now = () => at * 1000;
          wtRailIx.clear();
          try {
            const ctx = { ...wtCtx(at, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false };
            return ['beacon', 'ronkonkoma'].map((q) => wtTrips(wtSearch(q).find((e) => e.rail), at, ctx).map((x) => x.fareText));
          } finally { Date.now = realNow; wtRailIx.clear(); }
        };
        ways();
        await new Promise((res) => setTimeout(res, 1500));
        const out = ways();
        window.fetch = realFetch;
        return out;
      });
      t.check(r[0].some((f) => /\$18\.50 Metro-North\b/.test(f || '')), `Beacon: Metro-North's off-peak fare from Grand Central on its chart, $18.50 (${r[0].join(' | ')})`);
      t.check(r[1].some((f) => /\$16\.00 LIRR\b/.test(f || '')), `Ronkonkoma: the LIRR's off-peak fare from zone 1 to zone 10, $16.00 (${r[1].join(' | ')})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // The owner, Dec 16: "Ideally we want to incorporate any options we have
    // in the where to. For example sloatsburg would make sense to include coach
    // USA". The bus companies' own timetables (docs/coach-timetable.json): W 4 St
    // to Sloatsburg at 7 AM on a weekday both covers, a way by ShortLine from
    // Port Authority and one by NJ Transit's train; a company's stop in the search.
    name: 'Where to: the bus companies (ShortLine to Sloatsburg beside NJ Transit), their stops in the search',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(() => { openWhere(); wtLoadCoach(); });
      await p.waitForFunction(() => wtStationList() && ['lirr', 'mnr', 'njt'].every((rr) => ttOf(rr)) && wtRailTT('path') && wtRailTT('coach') && wtRailList().length > 1000, null, { timeout: 90000 });
      const r = await p.evaluate(() => {
        const realNow = Date.now, now = Math.floor(realNow() / 1000);
        const covered = (k) => ['njt', 'coach'].every((rr) => ((rr === 'coach' ? wtRailTT('coach') : ttOf(rr)).dates[nyNow(k).date.replace(/-/g, '')] || []).length);
        let k = 1;
        while (k < 8 && !(subSched(nyNow(k)) === 'weekday' && covered(k))) k++;
        let at = now - (now % 60) - nyNow().mins * 60 + k * 86400 + 420 * 60;
        at += (420 - nyDayAt(at).mins) * 60;
        Date.now = () => at * 1000;
        wtRailIx.clear();
        try {
          whereFrom = wtSearch('w 4 st')[0].key;
          const ctx = { ...wtCtx(at, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false };
          const dest = wtSearch('sloatsburg').find((e) => e.rail === 'njt');
          const trips = wtTrips(dest, at, ctx);
          const legs = (x) => { const d = document.createElement('div'); d.innerHTML = wtLegsHtml(x); return [...d.querySelectorAll('li')].map((li) => li.textContent.replace(/\s+/g, ' ')); };
          const bus = trips.find((x) => x.chain.some((c) => c.kind === 'rail' && c.rr === 'coach'));
          const train = trips.find((x) => x.chain.some((c) => c.kind === 'rail' && c.rr === 'njt'));
          const stop = wtSearch('mill st sloatsburg').find((e) => e.rail === 'coach');
          return { n: trips.length, bus: bus && { legs: legs(bus), fare: bus.fareText, co: bus.chain.find((c) => c.rr === 'coach').co }, train: train && train.fareText,
            stop: stop && { name: stop.name, co: stop.co }, sf: wtTrips(dest, at, { ...ctx, stepFree: true }).some((x) => x.chain.some((c) => c.rr === 'coach')) };
        } finally { Date.now = realNow; wtRailIx.clear(); whereFrom = null; }
      });
      t.check(r.bus && r.bus.co === 'ShortLine' && r.bus.legs.some((x) => /Walk to Port Authority Bus Terminal \(about \d+ min\), then the ShortLine toward .+ \(route .+\), \d+ stops? to .*Sloatsburg · the ShortLine timetable/.test(x)) && r.bus.legs.some((x) => /Walk to Sloatsburg \(about \d+ min\)/.test(x)), `a way by ShortLine from Port Authority, a walk to the station at the end (${r.bus && r.bus.legs.join(' / ')})`);
      t.check(r.bus && /^The ShortLine fare to .*Sloatsburg, plus \$3\.00 for the subway$/.test(r.bus.fare), `its fare: the company's, not given in its file (${r.bus && r.bus.fare})`);
      t.check(!!r.train && /NJ Transit/.test(r.train), `NJ Transit's train beside it (${r.train})`);
      t.check(r.stop && /Sloatsburg/.test(r.stop.name) && /ShortLine/.test(r.stop.co), `a company's stop in the search, its company named (${JSON.stringify(r.stop)})`);
      t.check(r.sf === false, 'step-free mode leaves the companies\' buses out (their timetables don\'t say)');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Dec 25 (owner, "Is the holiday schedule loaded in?", then yes to both warnings).
    name: 'Where to: holidays (a bus company whose file lists ordinary buses on one; the MTA\'s reduced weekday bus schedule)',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 1500 });
      await loadAll(p);
      await p.evaluate(() => wtLoadCoach());
      const r = await p.evaluate(() => {
        // A small file: A ignores holidays, B runs its Sunday buses on them, C has none that day.
        const tt = { cos: ['A', 'B', 'C'], trips: [['', '', '1', 0, [], 0], ['', '', '2', 1, [], 1], ['', '', '3', 2, [], 1], ['', '', '4', 3, [], 2]],
          dates: { 20261225: [0, 2], 20270101: [0, 2], 20270108: [0, 1, 3], 20270704: [0], 20270711: [0] } };
        const blind = ['A', 'B', 'C'].map((c) => wtCoHolidayBlind(tt, c, '2026-12-25'));
        const other = [wtCoHolidayBlind(tt, 'A', '2027-01-08'), wtCoHolidayBlind(tt, 'A', '2027-07-04')];
        const real = wtCoachTT, ny = Date.parse('2026-12-25T15:00:00Z') / 1000;
        wtCoachTT = { ...tt, ll: {}, names: {} };
        const way = (co, at) => ({ chain: [{ kind: 'rail', rr: 'coach', co, trip: { calls: [['coach:1', at]] } }] });
        const keep = wtNotes;
        wtNotes = null;
        const a = wtNotesHtml(way('A', ny)), b = wtNotesHtml(way('B', ny)), later = wtNotesHtml(way('A', ny + 14 * 86400));
        wtNotes = { bus: [{ id: 'r', type: 'Reduced Service', head: 'Buses will run on a reduced weekday schedule', desc: '', routes: ['M15'], stops: [], trips: [] },
          { id: 's', type: 'Detour', head: 'M15 buses are detoured', desc: '', routes: ['M15'], stops: [], trips: [] }], lirr: [], mnr: [], path: [] };
        const bus = wtTripNotes({ chain: [{ kind: 'bus', route: 'M15' }] }).map((n) => n.text), no = wtTripNotes({ chain: [{ kind: 'bus', route: 'M1' }] }).length;
        wtNotes = keep; wtCoachTT = real;
        return { blind, other, a, b, later, bus, no };
      });
      t.check(r.blind.join() === 'true,false,false' && r.other.join() === 'false,false', `the same buses as an ordinary Friday: yes; its own holiday buses, none that day, not a holiday, a Sunday: no (${JSON.stringify([r.blind, r.other])})`);
      t.check(/this one may not run\. Check with the company/.test(r.a) && !r.b && !r.later, `the warning on that company's way that day only, before the MTA's notices load too (${r.a})`);
      t.check(r.bus[0] === 'Buses will run on a reduced weekday schedule. Waits not marked live are a normal weekday’s: allow longer.' && r.bus[1] === 'M15 buses are detoured' && r.no === 0, `the MTA's reduced schedule: allow longer, on its routes only (${r.bus.join(' | ')})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Dec 25, 1:05 AM: Penn's board had NJ Transit's 1:22 to Trenton (7805), and
    // Where to went on to the 5:10: the timetable file has it a night late. And
    // the 12:43 was the 3803 there, the 7803 on the board: no live time or track.
    name: 'Where to: NJ Transit\'s live list, for the trains its timetable file hasn\'t or has under another number',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(() => { openWhere(); });
      await p.waitForFunction(() => wtStationList() && ttOf('njt') && board && board.departures, null, { timeout: 90000 });
      const r = await p.evaluate(() => {
        const real = njtTT, rows = board.departures, T = Math.floor(Date.now() / 60000) * 60, m = nyNow().mins;
        const ix = (c) => real.stops.indexOf(c), run = (n, svc, at, end = 'TR') => [end === 'LB' ? 'NJCL' : 'NEC', end === 'LB' ? 'Long Branch' : 'Trenton', n, svc, [ix('NY'), m + at, ix('SE'), m + at + 9, ix('NP'), m + at + 18, ix(end), m + at + 100]];
        const live = (train, at, end, code, more = {}) => ({ id: `njt-${train}`, carrier: 'njt', train, sched: T + at * 60, time: T + at * 60, leaves: T + at * 60, tone: 'ok', track: '4', place: '', line: '', lineCode: code, calls: [['SE', T + at * 60 + 540], ['NP', T + at * 60 + 1080], ['ZZ', T + at * 60 + 1100], [end, T + at * 60 + 6000]], ...more });
        const say = (id, list) => list.map((e) => `${e.trip.train}@${Math.round((e.dep - T) / 60)}`).join();
        const out = {};
        try {
          njtTT = { ...real, svc: ['tonight', 'other'], dates: Object.fromEntries([-1, 0, 1].map((k) => [nyNow(k).date.replace(/-/g, ''), [0]])), trips: [run('3803', 0, 10), run('3811', 0, 20), run('3809', 0, 50), run('3205', 0, 50, 'LB'), run('7803', 1, 10), run('7805', 1, 30)] };
          wtRailIx.clear();
          board.departures = [];
          out.file = say('njt:NY', wtRailDeps('njt:NY', T, T + 7200));
          board.departures = [live('7803', 10, 'TR', 'NEC'), live('7805', 30, 'TR', 'NEC'), live('9001', 40, 'LB', 'NJCL'), live('9002', 45, 'TR', '??'), live('3809', 50, 'TR', 'NEC'), live('7801', 1, 'TR', 'NEC', { tone: 'departed' })];
          const list = wtRailDeps('njt:NY', T, T + 7200), x = list.find((e) => e.trip.train === '7805');
          out.live = say('njt:NY', list);
          out.trip = x && `${x.trip.route} ${x.trip.head} ${x.trip.calls.map(([c, at]) => `${c.slice(4)}+${(at - x.dep) / 60}`).join(' ')}`;
          out.track = x && (wtRailLive(x.trip, x.dep) || {}).track;
          out.same = wtRailDeps('njt:NY', T, T + 7200).find((e) => e.trip.train === '7805').trip === x.trip;
          out.np = say('njt:NP', wtRailDeps('njt:NP', T, T + 7200));
          const dest = wtSearch('trenton').find((e) => e.rail === 'njt'), ctx = { ...wtCtx(T + 25 * 60, true), closed: new Map() };
          out.way = wtTrips(dest, T + 25 * 60, ctx).flatMap((w) => w.chain.filter((c) => c.rr === 'njt').map((c) => `${c.train}@${Math.round((c.dep - T) / 60)}`));
        } finally { njtTT = real; board.departures = rows; wtRailIx.clear(); }
        return out;
      });
      t.check(r.file === '3803@10,3811@20,3205@50,3809@50' || r.file === '3803@10,3811@20,3809@50,3205@50', `the file's own (${r.file})`);
      t.check(r.live.split(',').sort().join() === '3205@50,3809@50,3811@20,7803@10,7805@30,9001@40', `with the live list: the 7805 and an extra to Long Branch added, the 7803 for the 3803; not a line it doesn't know, or one that's gone (${r.live})`);
      t.check(r.trip === 'NEC Trenton NY+0 SE+9 NP+18 TR+100' && r.track === '4' && r.same, `its line, stops and times, and its track (${r.trip}; ${r.track})`);
      t.check(r.np === '3803@28,3811@38,3809@68,3205@68' || r.np === '3803@28,3811@38,3205@68,3809@68', `another station: the file's (${r.np})`);
      t.check(r.way.includes('7805@30'), `Penn to Trenton: the 7805 (${r.way})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Dec 25 (the owner's plan: Amtrak in Where to): Amtrak's own timetable,
    // its stops where you can't get on or off kept, no fares.
    name: 'Where to: Amtrak (Penn to Philadelphia; a train that only lets riders on at Newark isn\'t offered to get off there)',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(() => { openWhere(); wtLoadAmtrak(); });
      await p.waitForFunction(() => wtStationList() && ['lirr', 'mnr', 'njt'].every((rr) => ttOf(rr)) && wtRailTT('path') && wtRailTT('amtrak'), null, { timeout: 90000 });
      const r = await p.evaluate(() => {
        const realNow = Date.now, now = Math.floor(realNow() / 1000), tt = wtRailTT('amtrak');
        const covered = (k) => (tt.dates[nyNow(k).date.replace(/-/g, '')] || []).length;
        let k = 1;
        while (k < 8 && !(subSched(nyNow(k)) === 'weekday' && covered(k))) k++;
        const at0 = now - (now % 60) - nyNow().mins * 60 + k * 86400;
        const run = (m, q, pick) => {
          let at = at0 + m * 60;
          at += (m - nyDayAt(at).mins) * 60;
          Date.now = () => at * 1000;
          wtRailIx.clear();
          try {
            const ctx = { ...wtCtx(at, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false };
            const dest = wtSearch(q).find(pick);
            const trips = wtTrips(dest, at, ctx);
            const am = trips.find((x) => x.chain.some((c) => c.rr === 'amtrak'));
            const d = document.createElement('div');
            if (am) d.innerHTML = wtLegsHtml(am);
            return { dest: dest && dest.name, n: trips.length, legs: [...d.querySelectorAll('li')].map((li) => li.textContent.replace(/\s+/g, ' ')), fare: am && am.fareText,
              trains: trips.flatMap((x) => x.chain.filter((c) => c.rr === 'amtrak').map((c) => `${c.train}>${wtRailName(c.t)}`)) };
          } finally { Date.now = realNow; wtRailIx.clear(); }
        };
        // The Palmetto (89) from Penn: Newark is a stop to get on only.
        const p89 = tt.trips.find((x) => x[2] === '89'), nyp = tt.stops.indexOf('NYP'), nwk = tt.stops.indexOf('NWK');
        const dep89 = p89 ? p89[4][p89[4].indexOf(nyp) + 1] : null;
        return {
          phl: run(9 * 60, 'philadelphia 30th', (e) => e.rail === 'amtrak'),
          // (With NJ Transit, PATH and the buses hidden, so Amtrak is the only way there.)
          nwk: dep89 == null ? null : (() => {
            const keep = [njtTT, wtPathTT, wtNjbusTT, wtCoachTT];
            njtTT = null; wtPathTT = null; wtNjbusTT = null; wtCoachTT = null; wtRailSt = null;
            try { return run(dep89 - 3, 'newark penn', (e) => e.rail === 'amtrak'); } finally { [njtTT, wtPathTT, wtNjbusTT, wtCoachTT] = keep; wtRailSt = null; }
          })(),
          rule89: p89 ? JSON.stringify(p89[6]) : '', nwkIx: p89 ? p89[4].indexOf(nwk) / 2 : -1,
          note: wtRailTickets([{ kind: 'rail', rr: 'amtrak', s: 'amtrak:NYP', t: 'amtrak:PHL', trip: { calls: [] } }])[0].words,
          step: wtRailStepFree('amtrak:NYP'),
        };
      });
      t.check(r.phl.dest === 'Philadelphia 30th Street' && r.phl.trains.length && r.phl.legs.some((x) => /^~?\d+:\d+ [AP]MAmtrak at New York Penn Station toward .+\((Acela|Northeast Regional|Keystone Service|[A-Za-z ]+), train \d+\), \d+ stops? to Philadelphia 30th Street · the Amtrak timetable$/.test(x)), `Penn to Philadelphia 30th Street: Amtrak (${r.phl.legs.join(' / ')})`);
      t.check(/^An Amtrak ticket to Philadelphia 30th Street, reserved for this train \(fares vary\)/.test(r.phl.fare || '') && /reserved for this train/.test(r.note), `its fare: an Amtrak ticket for the train, not priced (${r.phl.fare})`);
      t.check(r.rule89.includes(`[${r.nwkIx},2]`) && r.nwk && r.nwk.dest === 'Newark Penn Station' && r.nwk.trains.length && r.nwk.trains.every((x) => /Newark Penn Station$/.test(x)) && !r.nwk.trains.some((x) => /^89>/.test(x)), `the Palmetto lets no one off at Newark: not offered there (${JSON.stringify(r.nwk && r.nwk.trains)} ${r.rule89})`);
      t.check(!r.step, 'no Amtrak station claimed step-free');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // The ferries (owner, Dec 16: "plan to integrate as many options as we
    // have data on"): NYC Ferry's and NY Waterway's boats from their timetables
    // (docs/boat-timetable.json). At 9 AM and noon on a weekday they cover: W 4
    // St to Port Imperial (NY Waterway from W 39th St) and to Governors Island
    // (only by boat); the shuttle buses in their files left out.
    name: 'Where to: the ferries (NY Waterway to Port Imperial, NYC Ferry to Governors Island)',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(() => { openWhere(); wtLoadBoat(); });
      await p.waitForFunction(() => wtStationList() && ['lirr', 'mnr', 'njt'].every((rr) => ttOf(rr)) && wtRailTT('path') && wtRailTT('boat'), null, { timeout: 90000 });
      const r = await p.evaluate(() => [[540, 'port imperial'], [720, 'governors island']].map(([m, q]) => {
        const realNow = Date.now, now = Math.floor(realNow() / 1000), bus = wtNjbusTT;
        wtNjbusTT = null; // (NJ Transit's bus gets to Port Imperial a minute before the boat, once its file is in)
        const covered = (k) => (wtRailTT('boat').dates[nyNow(k).date.replace(/-/g, '')] || []).length;
        let k = 1;
        while (k < 8 && !(subSched(nyNow(k)) === 'weekday' && covered(k))) k++;
        let at = now - (now % 60) - nyNow().mins * 60 + k * 86400 + m * 60;
        at += (m - nyDayAt(at).mins) * 60;
        Date.now = () => at * 1000;
        wtRailIx.clear();
        try {
          whereFrom = wtSearch('w 4 st')[0].key;
          const ctx = { ...wtCtx(at, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false };
          const dest = wtSearch(q).find((e) => e.rail === 'boat');
          const trips = wtTrips(dest, at, ctx);
          const boat = trips.find((x) => x.chain.some((c) => c.rr === 'boat'));
          const d = document.createElement('div');
          if (boat) d.innerHTML = wtLegsHtml(boat);
          return { q, dest: dest && dest.name, co: dest && dest.co, n: trips.length, legs: [...d.querySelectorAll('li')].map((li) => li.textContent.replace(/\s+/g, ' ')), fare: boat && boat.fareText };
        } finally { Date.now = realNow; wtNjbusTT = bus; wtRailIx.clear(); whereFrom = null; }
      }));
      const [pi, gi] = r;
      t.check(pi.dest === 'Port Imperial' && /NY Waterway/.test(pi.co) && pi.legs.some((x) => /then the NY Waterway toward Port Imperial .*1 stop to Port Imperial · the NY Waterway timetable/.test(x)), `W 4 St to Port Imperial: NY Waterway's boat (${pi.legs.join(' / ')})`);
      t.check(/^The NY Waterway fare to Port Imperial, plus \$3\.00 for the subway$/.test(pi.fare || ''), `its fare: NY Waterway's, not shown (${pi.fare})`);
      t.check(gi.dest === 'Governors Island' && gi.legs.some((x) => /then the NYC Ferry toward .*Governors Island · the NYC Ferry timetable/.test(x)), `to Governors Island: NYC Ferry's boat (${gi.legs.join(' / ')})`);
      const names = await p.evaluate(() => Object.values(wtRailTT('boat').names));
      t.check(!names.some((n) => /River Road|Rockaway Beach Boulevard/.test(n)), 'the shuttle buses in their files are left out');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // The owner, Dec 16: "So yes incorporate the 62 ... as it's a main route to
    // Newark". NJ Transit's buses and light rail (docs/njbus-timetable.json,
    // made daily in light-rail.yml from its bus file, the stops and minutes
    // trips share written once): the trips whole again; boarded only at its
    // hubs, Newark Airport's terminals and the light rail's stations (or where
    // the way starts), so the search stays quick; the 62 from Newark Penn to
    // the airport's terminals, and back by way of the train to Times Sq. On the
    // next weekday its file covers, at 8 AM.
    name: 'Where to: NJ Transit\'s buses (the 62 to and from Newark Airport\'s terminals), boarded at its hubs, quick',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 2000 });
      await loadAll(p);
      await p.evaluate(() => { openWhere(); });
      await p.waitForFunction(() => wtStationList() && ['lirr', 'mnr', 'njt'].every((rr) => ttOf(rr)) && wtRailTT('path') && wtRailTT('njbus') && wtRailList().length > 300, null, { timeout: 120000 });
      const r = await p.evaluate(() => {
        const tt = wtRailTT('njbus'), names = Object.values(tt.names);
        const out = { whole: tt.trips.every((x) => x[4].length >= 4 && x[4].length % 2 === 0) && !tt.pats, boardN: tt.boardAt ? tt.boardAt.size : 0,
          hash: names.filter((n) => /#$/.test(n)).length, terms: names.filter((n) => /^Newark Airport Terminal [A-Z]$/.test(n)).length };
        const brd = (n) => { const e = Object.entries(tt.names).find(([, x]) => x === n); return e ? wtRailBoardOk(`njbus:${e[0]}`) : null; };
        out.board = [brd('Newark Penn Station'), brd('Newark Airport Terminal A'), brd('Port Authority Bus Terminal')];
        const realNow = Date.now, now = Math.floor(realNow() / 1000);
        const covered = (k) => (tt.dates[nyNow(k).date.replace(/-/g, '')] || []).length && (ttOf('njt').dates[nyNow(k).date.replace(/-/g, '')] || []).length;
        let k = 1;
        while (k < 8 && !(subSched(nyNow(k)) === 'weekday' && covered(k))) k++;
        let at = now - (now % 60) - nyNow().mins * 60 + k * 86400 + 480 * 60;
        at += (480 - nyDayAt(at).mins) * 60;
        Date.now = () => at * 1000;
        wtRailIx.clear();
        try {
          const way = (from, to) => {
            whereFrom = wtSearch(from)[0].key;
            const ctx = { ...wtCtx(at, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false };
            const t0 = performance.now(), trips = wtTrips(wtSearch(to)[0], at, ctx), ms = Math.round(performance.now() - t0);
            return { ms, ways: trips.map((x) => x.chain.filter((c) => c.kind === 'rail').map((c) => `${c.rr}:${c.route}`).join(' > ')) };
          };
          wtTrips(wtSearch('newark airport')[0], at, { ...wtCtx(at, true), live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false });
          out.to = way('newark penn', 'newark airport terminal a');
          out.back = way('newark airport terminal b', 'times sq');
        } finally { Date.now = realNow; wtRailIx.clear(); whereFrom = null; }
        return out;
      });
      t.check(r.whole && r.boardN > 50, `its trips whole again, its stops to board at (${r.whole}, ${r.boardN})`);
      t.check(r.board.join() === 'true,true,true', `boarded at Newark Penn, Newark Airport's Terminal A and Port Authority (${r.board.join()})`);
      t.check(!r.hash && r.terms >= 3, `names as riders read them: no stray "#", "Newark Airport Terminal A/B/C" (${r.hash}, ${r.terms})`);
      t.check(r.to.ways.some((w) => w === 'njbus:62'), `Newark Penn to Newark Airport Terminal A: the 62 (${r.to.ways.join(' | ')})`);
      t.check(r.back.ways.some((w) => w.startsWith('njbus:62 > njt:')), `Terminal B to Times Sq: the 62 to Newark Penn, then the train (${r.back.ways.join(' | ')})`);
      t.check(r.to.ms < 6000 && r.back.ms < 6000, `each way worked out quickly (${r.to.ms} ms, ${r.back.ms} ms)`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
];
