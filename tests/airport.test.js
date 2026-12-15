// "To the airport" on every board (owner, Nov 30: built in for every hub).
const BOARDS = ['index.html', 'gct.html', 'pabt.html', 'tsq.html', 'hsq.html', 'col.html', 'usq.html', 'jh.html', 'atl.html', 'can.html', 'w4.html', 'av8.html', 'av6.html', 'st23.html', 'fl.html', 'wtc.html', 'rock.html', 'lex53.html', 'lex59.html', 'e86.html', 'jay.html', 'bwj.html', 'jam.html', 'hlm.html', 'fdm.html', 'wds.html', 'stg.html', 'se.html', 'np.html', 'hb.html', 'jav.html', 'ci.html', 'yst.html', 'cf.html', 'fhs.html', 'ubs.html', 'mls.html', 'pru.html', 'sis.html', 'csq.html', 'hub149.html', 'bhl.html', 'bed.html', 'fbc.html', 'kew.html', 'pkc.html'];

module.exports = [
  ...BOARDS.map((page) => ({
    name: `${page}: options to JFK, LaGuardia and Newark`,
    async run(h, t) {
      const p = await h.open(page, { settle: 5000 });
      await p.evaluate(() => openAirport());
      for (const code of ['JFK', 'LGA', 'EWR', 'ISP', 'SWF']) {
        await p.evaluate((c) => document.querySelector(`[data-airport="${c}"]`).click(), code);
        await p.waitForTimeout(code === 'JFK' ? 5000 : 2500);
        const n = await p.evaluate(() => document.querySelectorAll('#chg-below .opt-card').length);
        // Islip and Stewart can have nothing in the next day; the big three always have something.
        // (Dec 8, owner: the New Jersey boards too, by NJ Transit or PATH into
        // New York first. Secaucus has no PATH: in the small hours, with no
        // NJ Transit train listed yet, it can have none. MetLife Stadium has
        // trains only for events, so it usually has none.)
        const nyHour = +new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', hour: 'numeric', hourCycle: 'h23' }).format(new Date());
        const quiet = (page === 'se.html' && nyHour >= 1 && nyHour < 5) || page === 'mls.html';
        if (['JFK', 'LGA', 'EWR'].includes(code) && !quiet) t.check(n >= 1, `${code}: ${n} option(s)`);
        else console.log(`  (${code}: ${n} option(s))`);
      }
      // Every subway bullet in the cards is in its line's colour (Dec 1: grey 1 2 3).
      const grey = await p.evaluate(() => [...document.querySelectorAll('#chg-below .bullet')].filter((b) => /107, 122, 112/.test(b.style.background)).map((b) => b.textContent));
      t.check(!grey.length, `line bullets coloured${grey.length ? ` (grey: ${grey.join(' ')})` : ''}`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  })),
  {
    // (Dec 15, 11:20 PM: Flatbush Av had no way to LaGuardia. The 5 had
    // stopped, and its late-night way, the 2 and the 7, was shown only with a
    // live bus to meet 80 min ahead, further than the live data looks; on
    // weekends too, when the 5 doesn't run to Flatbush Av. At night the bus
    // now comes from its timetable, none when it isn't running within the
    // hour; by day the usual wait.)
    name: 'Airport buses at night and on weekends: the timetable\'s next bus, none when it isn\'t running',
    async run(h, t) {
      const p = await h.open('fbc.html', { settle: 3000 });
      const r = await p.evaluate(async () => {
        await loadAirportBuses();
        // Midnight (epoch s) of the first day from `from` days ahead that runs
        // `want`'s schedule (days ahead: no live train or bus reaches them).
        const dayOf = (want, from) => {
          for (let d = from; d < from + 14; d++) {
            const e = Math.floor(Date.now() / 1000) + d * 86400, at = nyDayAt(e);
            if (subSched(at) === want) return e - (e % 60) - at.mins * 60;
          }
          return null;
        };
        const wk = dayOf('weekday', 2), sat = dayOf('saturday', 2);
        const hhmm = (e) => { const a = nyDayAt(e); return `${Math.floor(a.mins / 60)}:${String(a.mins % 60).padStart(2, '0')}`; };
        // A made-up timetable: 9:05 PM, 9:30 PM and 12:04 AM on weekdays.
        const fake = { late: { weekday: [1265, 1290, 1444], saturday: [1300], sunday: [] } };
        const unit = [
          [21 * 60, '21:05'], [21 * 60 + 6, '21:30'], [22 * 60, null], [23 * 60 + 30, '0:04'], [12 * 60, undefined],
        ].map(([m, want]) => { const got = lateBusAt(fake, wk + m * 60); return [hhmm(wk + m * 60), want, got == null ? got : hhmm(got)]; });
        const text = (o) => o.legs.map((l) => l[1].replace(/<[^>]+>/g, '')).join(' | ');
        const realOff = lineOffNow;
        lineOffNow = (route) => route === '5'; // the 5 not running (late at night; weekends)
        try {
          return {
            unit, noPlan: lateBusAt({}, wk + 23 * 3600),
            night: airportBusOptions('LGA', wk + (23 * 60 + 20) * 60).map(text),
            day: airportBusOptions('LGA', sat + 12 * 3600).map(text),
          };
        } finally { lineOffNow = realOff; }
      });
      t.check(r.unit.every(([, want, got]) => want === got), `the timetable's next bus within the hour (${r.unit.map(([at, , got]) => `${at}: ${got}`).join(', ')})`);
      t.check(r.noPlan === undefined, 'a plan with no timetable: the usual wait');
      t.check(r.night.length >= 1 && r.night.every((x) => /by the timetable/.test(x) && /^2 /.test(x)), `11:20 PM, the 5 stopped: the 2 and the bus by its timetable (${r.night.length}: ${(r.night[0] || '').slice(0, 120)})`);
      t.check(r.day.length >= 1 && r.day.every((x) => /about every \d+ min/.test(x)), `Saturday noon, no 5 to Flatbush Av: the 2 and the bus's usual wait (${r.day.length}: ${(r.day[0] || '').slice(0, 120)})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // (Dec 15: the Q70 and the M60 on the rail-and-bus ways said "about every
    // 10 min" at any hour. Now the timetable's: by day the bus's own gap, at
    // night its next bus, and no way when none leaves within the hour.)
    name: 'The Q70 and the M60 on the rail-and-bus ways: their gap by day, the timetable\'s next bus at night',
    async run(h, t) {
      const p = await h.open('gct.html', { settle: 2000 });
      const r = await p.evaluate(async () => {
        await loadAirLegBuses();
        const real = airLegBuses;
        const realKeys = real ? Object.entries(real).map(([k, v]) => `${k}:${v.gap}:${Object.keys(v.to).sort().join('/')}:${v.late.weekday.length}`) : [];
        const dayOf = (want, from) => {
          for (let d = from; d < from + 14; d++) {
            const e = Math.floor(Date.now() / 1000) + d * 86400, at = nyDayAt(e);
            if (subSched(at) === want) return e - (e % 60) - at.mins * 60;
          }
          return null;
        };
        const wk = dayOf('weekday', 2);
        const hhmm = (e) => { const a = nyDayAt(e); return `${Math.floor(a.mins / 60)}:${String(a.mins % 60).padStart(2, '0')}`; };
        // A made-up timetable, and a train of each kind 5 min after `now`.
        const fake = {
          'Q70-SBS|553332': { gap: 7, to: { 'Terminal C': 19, 'Terminal B': 22 }, late: { weekday: [0, 20, 1395, 1410, 1425, 1445], saturday: [], sunday: [] } },
          'Q70-SBS|551576': { gap: 7, to: { 'Terminal C': 12, 'Terminal B': 15 }, late: { weekday: [4, 24, 1401, 1416, 1431, 1451], saturday: [], sunday: [] } },
          'M60-SBS|405421': { gap: 5, to: { 'Terminal C': 27, 'Terminal B': 29 }, late: { weekday: [106, 136, 1440, 1475], saturday: [], sunday: [] } },
        };
        const saved = { railTo, subwayFromTo, lirrArrivalAt, lgaTerminal };
        const run = (now, legs) => {
          airLegBuses = legs;
          railTo = (carriers, stop) => (carriers.includes('lirr') && stop === 'Woodside' ? [{ carrier: 'lirr', train: '1', leaves: now + 300, time: now + 300, fare: 'off' }]
            : carriers.includes('mnr') && stop === 'Harlem-125 St' ? [{ carrier: 'mnr', train: '2', leaves: now + 300, time: now + 300, fare: 'off', plate: 'Metro-North' }] : []);
          subwayFromTo = (route, from, to) => (route === '7' && to === '710') || (route === '4' && to === '621') ? { time: now + 300 } : null;
          lirrArrivalAt = () => null;
          return gctAirportOptions('LGA', now).map((o) => ({ at: hhmm(o.at), legs: o.legs.map(([at, x]) => `${hhmm(at)} ${x.replace(/<[^>]+>/g, '')}`) }));
        };
        try {
          const day = run(wk + 12 * 3600, fake);
          const night = run(wk + 23 * 3600, fake);
          const late = run(wk + (2 * 60 + 30) * 60, fake);
          lgaTerminal = 'B';
          const termB = run(wk + 12 * 3600, fake);
          lgaTerminal = saved.lgaTerminal;
          const noFileDay = run(wk + 12 * 3600, null), noFileNight = run(wk + 23 * 3600, null);
          airLegBuses = fake;
          const every = legEvery('Q70-SBS|551576');
          return { realKeys, day, night, late, termB, noFileDay, noFileNight, every };
        } finally { railTo = saved.railTo; subwayFromTo = saved.subwayFromTo; lirrArrivalAt = saved.lirrArrivalAt; lgaTerminal = saved.lgaTerminal; airLegBuses = real; }
      });
      t.check(r.realKeys.length === 3 && r.realKeys.every((k) => /^(Q70-SBS\|55(3332|1576)|M60-SBS\|405421):\d+:Terminal B\/Terminal C:\d{2,}$/.test(k)), `docs/airport-bus-legs.json: the three stops, each with its gap, both terminals and its late buses (${r.realKeys.join(', ')})`);
      const all = (x) => x.map((o) => `${o.at} ← ${o.legs.join(' / ')}`).join(' || ');
      const bus = (x, re) => x.find((o) => o.legs.some((l) => re.test(l)));
      // Noon: the LIRR at 12:05, at Woodside 12:17, at the stop 12:20; the Q70 3½ (4) min later; 19 min to Terminal C.
      const wd = bus(r.day, /LIRR/), sv = bus(r.day, /^\S+ 7 /), mn = bus(r.day, /Metro-North/);
      t.check(r.day.length === 4 && !/every 10 min/.test(all(r.day)), `noon: four ways, none "about every 10 min" (${all(r.day)})`);
      t.check(wd && wd.legs[1] === '12:24 Q70 LaGuardia Link (free), about every 7 min' && wd.at === '12:43', `by the LIRR to Woodside: the Q70 about every 7 min, 19 min to Terminal C (${wd && `${wd.at} ← ${wd.legs.join(' / ')}`})`);
      t.check(sv && /^12:31 Q70 LaGuardia Link \(free\) from Roosevelt Av, about every 7 min$/.test(sv.legs[1]) && sv.at === '12:43', `by the 7 to 74 St: the same (${sv && `${sv.at} ← ${sv.legs.join(' / ')}`})`);
      t.check(mn && /M60-SBS from E 125 St\/Lexington Av to LaGuardia Terminal C, about every 5 min$/.test(mn.legs[2]), `by Metro-North to 125 St: the M60 about every 5 min (${mn && mn.legs[2]})`);
      // 11 PM: the timetable's next bus.
      const nw = bus(r.night, /LIRR/), ns = bus(r.night, /^\S+ 7 /), nm = bus(r.night, /Metro-North/);
      t.check(nw && nw.legs[1] === '23:30 Q70 LaGuardia Link (free), by the timetable' && nw.at === '23:49', `11 PM, by the LIRR: at the stop 11:20, the Q70 at 11:30 by the timetable (${nw && `${nw.at} ← ${nw.legs.join(' / ')}`})`);
      t.check(ns && /^23:36 Q70 .* by the timetable$/.test(ns.legs[1]) && ns.at === '23:48', `11 PM, by the 7: at the stop 11:27, the Q70 at 11:36 (${ns && `${ns.at} ← ${ns.legs[1]}`})`);
      t.check(nm && /^0:00 M60-SBS .* by the timetable$/.test(nm.legs[2]), `11 PM, by Metro-North: the M60 at midnight (${nm && nm.legs[2]})`);
      t.check(!r.late.length, `2:30 AM: no Q70 or M60 within the hour, so no way by them (${all(r.late)})`);
      const tb = bus(r.termB, /LIRR/);
      t.check(tb && tb.at === '12:46', `Terminal B picked: the Q70's 22 min to it (${tb && tb.at})`);
      t.check(r.noFileDay.length === 4 && /Q70 LaGuardia Link \(free\), about every 7 min/.test(all(r.noFileDay)) && /M60-SBS .* about every 5 min/.test(all(r.noFileDay)) && !r.noFileNight.length, `the timetable unreadable: by day the usual gaps; at night no way by these buses (${r.noFileDay.length}, ${r.noFileNight.length})`);
      t.check(r.every === 'about every 7 min, every 20 late at night', `St. George's steps: how often the Q70 runs (${r.every})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // (Owner, Dec 4: the boards away from Midtown. No ride back through
    // Manhattan: the Q70 from outside at Jackson Hts, the LIRR from Atlantic
    // Terminal itself.)
    name: 'Away from Midtown: the Q70 at Jackson Hts, the LIRR from Atlantic Terminal',
    async run(h, t) {
      const cards = async (p, code) => {
        await p.evaluate((c) => document.querySelector(`[data-airport="${c}"]`).click(), code);
        await p.waitForTimeout(code === 'JFK' ? 5000 : 3000);
        return p.evaluate(() => [...document.querySelectorAll('#chg-below .opt-card')].map((c) => c.innerText.replace(/\s+/g, ' ')));
      };
      const jh = await h.open('jh.html', { settle: 5000 });
      await jh.evaluate(() => openAirport());
      const lga = await cards(jh, 'LGA');
      // (Dec 14, 12:37 AM: the next live Q70 was 46 min off, and the 7 to the
      // Q72 or Q90 rightly came first. The sheet shows the quickest two, so a
      // late-night Q70 a long wait away need not be one of them.)
      const q70Wait = await jh.evaluate(() => { const lb = mtaBusLive.get('551576'); const n = lb && lb.buses ? lb.buses.filter((b) => /^Q70/i.test(b.line) && b.at).map((b) => Date.parse(b.at)).sort((x, y) => x - y)[0] : null; return n ? (n - Date.now()) / 60000 : null; });
      const q70Card = lga.find((c) => /Q70/.test(c));
      if (!q70Card && q70Wait != null && q70Wait > 25) t.check(true, `(the next Q70 is ${Math.round(q70Wait)} min off: other buses are quicker now)`);
      else t.check(q70Card && /Free \(the Q70/.test(q70Card) && !/Jackson Hts-Roosevelt Av\b.*Q70/.test(q70Card), `LaGuardia: the Q70 from right here, free (${(lga[0] || '').slice(0, 90)})`);
      t.check(!lga.some((c) => /LIRR/.test(c)), 'no LIRR back through Penn to Woodside');
      const jfk = await cards(jh, 'JFK');
      t.check(jfk.some((c) => /E to Sutphin Blvd/.test(c)), 'JFK: the E to Sutphin Blvd');
      t.check(!jfk.some((c) => /LIRR/.test(c)), 'JFK: no LIRR from Penn');
      await jh.close2();
      const atl = await h.open('atl.html', { settle: 5000 });
      await atl.evaluate(() => openAirport());
      const a = await cards(atl, 'JFK');
      const lirr = a.filter((c) => /LIRR/.test(c));
      t.check(lirr.every((c) => /from Atlantic Terminal/.test(c) && !/Penn Station/.test(c)), `JFK: the LIRR from Atlantic Terminal, no subway to Penn (${lirr.length} card(s))`);
      const l2 = await cards(atl, 'LGA');
      t.check(!l2.some((c) => /Woodside/.test(c)), 'LaGuardia: not by the LIRR to Woodside');
      t.check(!jh.errors.length && !atl.errors.length, 'no errors');
      await atl.close2();
    },
  },
  {
    // (Owner, Dec 10: "Build 1-3", the borough hubs.) Woodside: the Q70 starts
    // outside, so no LIRR to Woodside and no 7 to Jackson Hts; Fordham: the B D
    // to the E or the A for JFK; St. George: the ferry first, the way with no
    // times (the ferry's timetable isn't on the board yet).
    name: 'Borough hubs: Woodside, Fordham and St. George',
    async run(h, t) {
      const cards = async (p, code) => {
        await p.evaluate((c) => document.querySelector(`[data-airport="${c}"]`).click(), code);
        await p.waitForTimeout(code === 'JFK' ? 5000 : 3000);
        return p.evaluate(() => [...document.querySelectorAll('#chg-below .opt-card')].map((c) => c.innerText.replace(/\s+/g, ' ')));
      };
      const wds = await h.open('wds.html', { settle: 5000 });
      await wds.evaluate(() => openAirport());
      const lga = await cards(wds, 'LGA');
      t.check(!lga.some((c) => /LIRR/.test(c) || /74 St-Broadway/.test(c)), `LaGuardia: no LIRR to Woodside or 7 to Jackson Hts (${lga.length} card(s))`);
      const toPenn = await wds.evaluate(() => hubToPenn().text);
      t.check(/Times Sq-42 St/.test(toPenn), `to Penn by the 7 and Times Sq (${toPenn})`);
      await wds.close2();
      const fdm = await h.open('fdm.html', { settle: 5000 });
      await fdm.evaluate(() => openAirport());
      const gct = await fdm.evaluate(() => hubToGct().text());
      t.check(/Bryant Pk/.test(gct), `to Grand Central by the B D and the 7 (${gct})`);
      const jfk = await cards(fdm, 'JFK');
      console.log(`  (Fordham JFK: ${jfk.length} card(s)${jfk[0] ? `: ${jfk[0].slice(0, 120)}` : ''})`);
      t.check(!fdm.errors.length, `Fordham: no errors${fdm.errors.length ? `: ${fdm.errors[0]}` : ''}`);
      await fdm.close2();
      const stg = await h.open('stg.html', { settle: 5000 });
      await stg.evaluate(() => openAirport());
      for (const code of ['JFK', 'LGA', 'EWR', 'ISP', 'SWF']) {
        const c = await cards(stg, code);
        t.check(c.length === 1 && /Staten Island Ferry to Whitehall/.test(c[0]) && !/\d:\d\d/.test(c[0]), `${code}: the ferry first, no clock times (${(c[0] || '').slice(0, 80)})`);
      }
      t.check(await stg.evaluate(() => !!document.querySelector('.ferry-card a[href*="siferryschedule"]')), 'the ferry card links the schedule');
      t.check(!stg.errors.length, `St. George: no errors${stg.errors.length ? `: ${stg.errors[0]}` : ''}`);
      await stg.close2();
    },
  },
  {
    // (Dec 12, CI at 5:40 AM on a Saturday: Harrison's Newark Airport sheet was
    // empty, PATH's live list having no Newark train yet. PATH is the only way.)
    name: 'Harrison: Newark Airport by PATH, with the usual wait when PATH\'s live list has no Newark train yet',
    async run(h, t) {
      const p = await h.open('sis.html', { settle: 3000 });
      await p.waitForFunction(() => typeof board !== 'undefined' && board, null, { timeout: 30000 });
      // The Q70's timetable first: the way to LaGuardia waits for it (the sheet
      // draws again when it's in; asked straight away, as here, it had none:
      // Dec 15, 4:25 AM).
      await p.evaluate(() => loadAirLegBuses());
      const r = await p.evaluate(() => {
        const now = Date.now() / 1000, saved = board.path;
        const run = (path) => { board.path = path; return airportOptions('EWR', now).map((x) => x.legs.map((l) => l[1].replace(/<[^>]+>/g, '')).join(' / ')); };
        // The other way too (CI, 10:33 AM Saturday: a Newark train listed but
        // none to World Trade Center, and JFK and LaGuardia were empty).
        const ny = (code, path) => { board.path = path; return airportOptions(code, now).map((x) => x.legs.map((l) => l[1].replace(/<[^>]+>/g, '')).join(' / ')); };
        const out = {
          live: run([{ dest: 'World Trade Center', time: now + 300 }, { dest: 'Newark', time: now + 420 }]),
          noNewark: run([{ dest: 'World Trade Center', time: now + 300 }]),
          none: run([]),
          jfkLive: ny('JFK', [{ dest: 'World Trade Center', time: now + 300 }]),
          jfkNoWtc: ny('JFK', [{ dest: 'Newark', time: now + 420 }]),
          lgaNoWtc: ny('LGA', [{ dest: 'Newark', time: now + 420 }]),
          jfkNone: ny('JFK', []),
        };
        board.path = saved;
        return out;
      });
      t.check(r.live.length === 2 && r.live.every((x) => /^PATH to Newark Penn Station \//.test(x)), `a live Newark train: NJ Transit or the 62 after it (${r.live.join(' | ').slice(0, 160)})`);
      t.check(r.noNewark.length === 2 && r.noNewark.every((x) => /^PATH to Newark Penn Station \(no live time yet: the usual wait\) \//.test(x)), `none to Newark listed yet: the same ways, the usual wait (${(r.noNewark[0] || '').slice(0, 120)})`);
      t.check(r.none.length === 0, `no PATH trains listed at all: none offered (${r.none.length})`);
      t.check(r.jfkLive.length >= 1 && r.jfkLive.every((x) => /^PATH to World Trade Center \//.test(x)), `JFK with a live World Trade Center train: by it (${(r.jfkLive[0] || '').slice(0, 120)})`);
      t.check(r.jfkNoWtc.length >= 1 && r.lgaNoWtc.length >= 1 && [...r.jfkNoWtc, ...r.lgaNoWtc].every((x) => /^PATH to World Trade Center \(no live time yet: the usual wait\) \//.test(x)),
        `JFK and LaGuardia with none to World Trade Center listed yet: the usual wait (${r.jfkNoWtc.length}, ${r.lgaNoWtc.length}: ${(r.jfkNoWtc[0] || '').slice(0, 120)})`);
      t.check(r.jfkNone.length === 0, `JFK with no PATH trains listed at all: none offered (${r.jfkNone.length})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Newark Airport Express: where to board',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 4000 });
      await p.evaluate(() => openEwrMap('days'));
      await p.waitForTimeout(4000);
      const r = await p.evaluate(() => ({ stops: document.querySelectorAll('#chg-below [data-ewrstop]').length, pins: document.querySelectorAll('#chg-map .ewr-dot').length, side: document.querySelector('#chg-below [data-ewrstop="days"]')?.textContent || '' }));
      t.check(r.stops >= 3, `${r.stops} pickups listed`);
      t.check(r.pins >= 3, `${r.pins} pins on the map`);
      t.check(/W 41 St/.test(r.side), 'Port Authority pickup says the W 41 St side');
      const rows = await p.evaluate(() => document.querySelectorAll('#hub-buses .ewr-line').length);
      t.check(rows >= 1, `bus panel lists the express (${rows} row(s))`);
      t.check(!p.errors.length, 'no errors');
      await p.close2();
    },
  },
];
