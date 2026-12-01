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
];
