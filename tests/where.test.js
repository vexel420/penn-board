// Where to (owner, Dec 15, "Mockups to decide" item 7): a trip to any subway or
// Staten Island Railway station from every board (docs/board/where.js and
// docs/subway-net.json). Routes are checked at fixed times against the MTA's
// timetable, without live trains, so they don't depend on the hour the tests
// run; the sheet is checked with the board's own live data.
const loadAll = (p) => p.evaluate(async () => {
  loadSubwayData();
  await loadSubwayNet();
  await new Promise((r) => { const t = setInterval(() => { if (subwayData) { clearInterval(t); r(); } }, 50); });
});
// In the page: a timetable-only context at a fixed day and hour.
const CTX = `(day, hh, extra = {}) => ({ nowS: Date.now() / 1000, nowM: hh * 60, day: () => day, live: { ok: false, by: new Map() }, liveLines: new Set(), closed: new Map(), stepFree: false, ferry: false, ...extra })`;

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
          bedford: pick('bedford av')[0], ordinal: pick('4th av')[0], none: wtSearch('zzzz').length,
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
          noQ: noQ.flatMap((x) => [x.chain[0].route]), closed: closed.length, closedLegs: closed.flatMap((x) => x.chain.map((c) => `${c.route}:${c.t}`)),
          noSf: e && e.name, sfTo: sfTo.length, anyTo: anyTo.length, sfTrips: sfTrips.length, sfBad: sfLegs.filter(([s, d]) => adaDirOk(s, d) === false).map(([s]) => s),
        };
      }, CTX);
      t.check(r.live.some((x) => x.live && x.first === 'Q' && Math.round(x.dep) === 120 && x.track === 'A1'), `the Q the board lists, in 2 min: the first train, marked live with its track (${JSON.stringify(r.live)})`);
      t.check(!r.noQ.includes('Q'), `a line the board reads here with none listed in the next hour: not taken from here (${r.noQ.join(', ')})`);
      t.check(!r.closedLegs.includes('L:L08'), `a notice says the L isn't stopping at Bedford Av: no way gets off the L there (${r.closed} ways: ${r.closedLegs.join(', ')})`);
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
      t.check(w.trips[0] && w.trips[0].fare === null && /^The ferry is free; then the subway and Staten Island Railway fares$/.test(w.trips[0].text), `its fare: the ferry free, then both fares (${w.trips[0] && w.trips[0].text})`);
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
      t.check(open.open && open.h === 'Where to?' && /^From Times Sq/.test(open.kind) && open.map, `the sheet: "Where to?", from this board (${open.kind})`);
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
    name: 'Where to: New Jersey boards start with the ways into New York; a board with no subway says how',
    async run(h, t) {
      const p = await h.open('np.html', { settle: 2000 });
      await loadAll(p);
      // Two ways in (as njIntoCity gives them): NJ Transit to Penn Station, fare not
      // known here, and PATH to World Trade Center, $3.00.
      await p.evaluate(() => {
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
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      const u = await h.open('ubs.html', { settle: 1500 });
      await u.evaluate(() => openWhere());
      await u.waitForFunction(() => document.getElementById('wt-q') && typeof subwayNet !== 'undefined' && subwayNet, null, { timeout: 20000 });
      await u.fill('#wt-q', 'bedford av');
      await u.waitForTimeout(200);
      await u.tap('#wt-results [data-wt] >> text=Bedford Av');
      await u.waitForTimeout(400);
      t.check(/take the LIRR to Jamaica or Penn Station/.test(await u.evaluate(() => $('chg-below').textContent)), 'UBS Arena (no subway): take the LIRR to Jamaica or Penn Station first');
      t.check(!u.errors.length, `UBS Arena: no errors${u.errors.length ? `: ${u.errors[0]}` : ''}`);
      await u.close2();
    },
  },
];
