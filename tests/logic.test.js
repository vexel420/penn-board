// The board's rules, run inside a real page (the functions are page globals).
module.exports = [
  {
    name: 'Crowding levels and the 10-minute rule',
    async run(h, t) {
      const p = await h.open('pabt.html', { settle: 1000 });
      const r = await p.evaluate(() => {
        const now = Date.now() / 1000;
        const bus = (mins, load, status = 'On time') => ({ carrier: 'njtbus', time: now + mins * 60, leaves: now + mins * 60, load, status });
        return {
          levels: ['FEW_SEATS', 'fewSeatsAvailable', 'STANDING_ROOM_ONLY', 'standingAvailable', 'FULL', 'CRUSHED_STANDING_ROOM_ONLY', 'NOT_ACCEPTING_PASSENGERS', 'HALF_EMPTY', 'no data', ''].map(crowdLevel),
          nearFull: (rowCrowd(bus(4, 'FULL')) || {}).level || null,
          farFull: rowCrowd(bus(40, 'FULL')),
          untracked: rowCrowd(bus(4, 'FULL', 'Scheduled')),
          mta: (mtaBusCrowd({ occ: 'seatsAvailable', cap: { EstimatedPassengerCount: 31, EstimatedPassengerCapacity: 80, EstimatedPassengerLoadFactor: 'fewSeatsAvailable' } }) || {}),
        };
      });
      const [few1, few2, st1, st2, full, crush1, crush2, half, none, empty] = r.levels;
      t.check(few1 === 'few' && few2 === 'few', 'few seats (NJ Transit and MTA wording)');
      t.check(st1 === 'stand' && st2 === 'stand', 'standing room');
      t.check(full === 'full' && crush1 === 'crush' && crush2 === 'crush', 'full and not picking up');
      t.check(half !== 'few' && half !== 'full' && none === '' && empty === '', 'half empty and no data never warn');
      t.check(r.nearFull === 'full', 'a tracked bus leaving in 4 min reads full');
      t.check(r.farFull === null, 'a bus 40 min out shows nothing (its load is from another trip)');
      t.check(r.untracked === null, 'an untracked (scheduled) bus shows nothing');
      t.check(r.mta.level === 'few' && /31 of 80/.test(r.mta.note || ''), 'MTA bus: few seats, with the count');
      await p.close2();
    },
  },
  {
    name: 'PATH: live direct Journal Square trains are never late night',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1000 });
      await p.waitForFunction(() => typeof pathSchedule !== 'undefined' && pathSchedule, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const now = Date.now() / 1000, saved = board.path;
        board.path = [{ dest: 'Journal Square via Hoboken', time: now + 300 }]; const viaOnly = liveDirectJsq();
        board.path = [{ dest: 'Journal Square', time: now + 300 }]; const direct = liveDirectJsq(); const state = pathState();
        board.path = saved;
        return { viaOnly, direct, phase: state && state.phase, pill: pathLateNight('Journal Square', now) };
      });
      t.check(r.viaOnly === false && r.direct === true, 'tells direct trains from via-Hoboken ones');
      t.check(r.phase !== 'night', 'a live direct train means day service has begun');
      t.check(r.pill === false, 'a direct Journal Square train never gets a late-night pill');
      await p.close2();
    },
  },
  {
    name: 'Reroute notices: "via the [R]" read both ways',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1000 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData, null, { timeout: 30000 });
      const r = await p.evaluate(() => ({
        between: readVia('[Q] trains run via the [R] between DeKalb Av and Canal St', 'Q'),
        fromTo: readVia('Headline only.\nBrooklyn-bound [Q] trains run via the [R] from DeKalb Av to Canal St.', 'Q'),
      }));
      const ok = (v) => v.length === 1 && v[0].line === 'R' && v[0].from === 'R30' && v[0].to === 'R23';
      t.check(ok(r.between), `"between X and Y" → ${JSON.stringify(r.between)}`);
      t.check(ok(r.fromTo), `"from X to Y" in the details → ${JSON.stringify(r.fromTo)}`);
      await p.close2();
    },
  },
  {
    name: 'Usually late: shown from 5 days of history and 3+ minutes',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1000 });
      const r = await p.evaluate(() => {
        const d = nyDayAt(Date.now() / 1000 + 3600);
        const type = d.day === 'saturday' ? 'sa' : d.day === 'sunday' ? 'su' : 'wk';
        const hm = `${String(Math.floor(d.mins / 60)).padStart(2, '0')}${String(d.mins % 60).padStart(2, '0')}`;
        const sched = Date.now() / 1000 + 3600;
        delayHist = { [`lirr|1980|${type}|${hm}`]: { n: 6, med: 4 }, [`njt|3887|${type}|${hm}`]: { n: 3, med: 9 }, [`njt|3889|${type}|${hm}`]: { n: 9, med: 1 } };
        return [usuallyLate({ carrier: 'lirr', train: '1980', sched }), usuallyLate({ carrier: 'njt', train: '3887', sched }), usuallyLate({ carrier: 'njt', train: '3889', sched })];
      });
      t.check(r[0] === 'usually 4 min late', `6 days, 4 min: "${r[0]}"`);
      t.check(r[1] === '', 'only 3 days: nothing');
      t.check(r[2] === '', 'usually 1 min: nothing');
      await p.close2();
    },
  },
  {
    name: 'Where to board a posted track (Penn and Grand Central)',
    async run(h, t) {
      const penn = await h.open('index.html', { settle: 800 });
      // (Daytime wording, whatever the hour: Moynihan's 1-5 AM closing is checked below.)
      const a = await penn.evaluate(() => { const c = HUB.boardFromClosed, saved = [c.from, c.to]; c.from = c.to = 0; const out = [boardFromHtml({ track: '7', carrier: 'njt' }), boardFromHtml({ track: '19', carrier: 'lirr' }), boardFromHtml({ track: '', trackLikely: '19', carrier: 'lirr' }), document.querySelector('.foot').textContent]; [c.from, c.to] = saved; return out; });
      t.check(/Moynihan/.test(a[0]) && /NJ Transit/.test(a[0]), `track 7: ${a[0].replace(/<[^>]+>/g, '')}`);
      t.check(/LIRR concourse/.test(a[1]) && /West End Concourse/.test(a[1]) && /Central Concourse/.test(a[1]), `track 19: ${a[1].replace(/<[^>]+>/g, '')}`);
      t.check(a[2] === '', 'nothing until the track is posted');
      t.check(/Moynihan Train Hall’s official map/.test(a[3]) && /Jason Gibbs/.test(a[3]), 'credits in the footer');
      // Moynihan closes 1-5 AM: pretend it's closed all day and check its routes drop out.
      const night = await penn.evaluate(() => { const c = HUB.boardFromClosed, saved = [c.from, c.to]; c.from = 0; c.to = 1440; const out = [boardFromHtml({ track: '7', carrier: 'njt' }), boardFromHtml({ track: '20', carrier: 'lirr' }), boardFromHtml({ track: '2', carrier: 'njt' })]; [c.from, c.to] = saved; return out; });
      t.check(!/Board from Moynihan|via the West End/.test(night[0] + night[1]) && /closed until 5 AM/.test(night[0]) && /closed until 5 AM/.test(night[1]), 'while Moynihan is closed, it isn\'t suggested');
      t.check(/NJ Transit or Main/.test(night[2]) && !/closed/.test(night[2]), 'tracks 1-4 unchanged at night');
      await penn.close2();
      const gct = await h.open('gct.html', { settle: 800 });
      const b = await gct.evaluate(() => [boardFromHtml({ track: '302', carrier: 'lirr' }), boardFromHtml({ track: '105', carrier: 'mnr' }), boardFromHtml({ track: '40', carrier: 'mnr' })]);
      t.check(/down from the LIRR mezzanine/.test(b[0]), `GCT 302: ${b[0].replace(/<[^>]+>/g, '')}`);
      t.check(/Lower level/.test(b[1]) && /45th St/.test(b[1]), `GCT 105: ${b[1].replace(/<[^>]+>/g, '')}`);
      t.check(/upper level/.test(b[2]) && !/47th/.test(b[2]), `GCT 40: ${b[2].replace(/<[^>]+>/g, '')}`);
      await gct.close2();
    },
  },
  {
    name: '"Service ends early" notices: back next morning, not at the notice\'s end',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 800 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const wed2330 = Date.UTC(2026, 11, 3, 4, 30) / 1000; // Wed Dec 2, 11:30 PM in New York
        const wed2100 = Date.UTC(2026, 11, 3, 2, 0) / 1000;  // Wed Dec 2, 9:00 PM
        return { late: resumesAt('A27', 'C', 'S', wed2330), early: resumesAt('A27', 'C', 'S', wed2100) };
      });
      t.check(r.late === Date.UTC(2026, 11, 3, 10, 15) / 1000, `ends 11:30 PM, after the C's last train: back at the first morning train (${new Date(r.late * 1000).toISOString()})`);
      t.check(r.early === Date.UTC(2026, 11, 3, 2, 0) / 1000, 'ends 9 PM: back at 9 PM');
      await p.close2();
    },
  },
  {
    name: 'Port Authority: published Lakeland gates and the gates without wheelchair access',
    async run(h, t) {
      const p = await h.open('pabt.html', { settle: 1500 });
      const r = await p.evaluate(() => ({
        gate: (d) => 0,
        table: ['Dover via Boonton', 'Dover', 'Rockaway Mall via Dover', 'Sparta', 'Stanhope', 'Bernardsville', 'Bernardsville via Warren P&R', 'Mt. Arlington Park & Ride'].map((d) => { const x = HUB.gateTable.find(([c, re]) => c === 'Lakeland' && re.test(d)); return x ? x[2] : ''; }),
        lakelandRows: board.departures.filter((x) => /Lakeland/.test(x.meta || '')).map((x) => [x.place, x.track, x.gateUsual]).slice(0, 40),
        flag: [gateAccessHtml({ track: '53' }), gateAccessHtml({ track: '210' }), gateAccessHtml({ track: '307' })],
      }));
      t.check(r.table.join(',') === '8,10,10,12,14,16,20,', `destinations to gates: ${r.table.join(',')}`);
      const noGate = r.lakelandRows.filter(([d, g]) => !g && !/Arlington/.test(d));
      t.check(!noGate.length, `Lakeland rows get their published gate (${r.lakelandRows.length} rows${noGate.length ? `; missing: ${noGate.map((x) => x[0]).join(', ')}` : ''})`);
      t.check(r.lakelandRows.every(([, g, usual]) => !g || usual), 'shown as the usual gate');
      t.check(/isn’t wheelchair accessible/.test(r.flag[0]) && /212-564-8484/.test(r.flag[1]) && r.flag[2] === '', 'gates 53 and 210 flagged, 307 not');
      await p.close2();
    },
  },
  {
    name: 'Late record from the MTA\'s Delay Verification data',
    async run(h, t) {
      const p = await h.open('gct.html', { settle: 2500 });
      await p.waitForFunction(() => typeof railLate !== 'undefined' && railLate, null, { timeout: 20000 });
      const r = await p.evaluate(() => {
        const d = nyDayAt(Date.now() / 1000 + 3600);
        const type = d.day === 'saturday' ? 'sa' : d.day === 'sunday' ? 'su' : 'wk';
        const sched = Date.now() / 1000 + 3600, saved = railLate;
        railLate = { days: { mnr: { [type]: 20 } }, trains: { [`gct|mnr|9001|${type}`]: [6, 0, 8], [`gct|mnr|9002|${type}`]: [2, 0, 7], [`gct|mnr|9003|${type}`]: [0, 4, 0] } };
        const out = [lateRecord({ carrier: 'mnr', train: '9001', sched }), lateRecord({ carrier: 'mnr', train: '9002', sched }), lateRecord({ carrier: 'mnr', train: '9003', sched })];
        railLate = saved;
        return out;
      });
      t.check(/arrived late 6 of the last 20/.test(r[0]) && /usually 8 min/.test(r[0]), `6 of 20: "${r[0]}"`);
      t.check(r[1] === '', '2 of 20 (10%): nothing');
      t.check(/cancelled or cut short 4 of the last 20/.test(r[2]), `cancellations: "${r[2]}"`);
      await p.close2();
    },
  },
];
