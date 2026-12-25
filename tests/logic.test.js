// The board's rules, run inside a real page (the functions are page globals).
const { geoRoute } = require('./geosearch-fake');

module.exports = [
  {
    name: 'Suspension advisory: MTA alternatives, no circular advice',
    async run(h, t) {
      const p = await h.open('col.html', { settle: 2500 });
      const r = await p.evaluate(() => {
        const desc = "[A] runs local between Queens and 59 St-Columbus Circle, the last stop.\n\n[shuttle bus icon] Free shuttle buses run between 168 St and 110 St, connecting with the [1] at Cathedral Pkwy (110 St).\n\nTravel alternatives:\nFor stations between 207 St and 145 St, use nearby [1] stops, the M4 and/or free shuttle buses.\n\nFor [A] stations along Central Park West, use nearby [1][2][3] stations.\n\nKey transfer stations:\n168 St [1], M4 and [shuttle bus icon]\nNote: No [D] service between 161 St-Yankee Stadium and 59 St-Columbus Circle during this time.";
        const m = mtaAlternatives(desc);
        const stn = HUB.stations.find((s) => s.id === 'A24');
        // Nothing running uptown here; the notice names the D (also out uptown).
        const how = suggestionHtml(stn, 'A', 'N', [], Date.now() / 1000, { desc });
        return { buses: m.buses, alts: m.alts, how };
      });
      t.check(r.buses.length === 1 && /^\[shuttle bus icon\] Free shuttle buses run between 168 St and 110 St/.test(r.buses[0]), 'the shuttle bus line, and only it');
      t.check(r.alts.length === 2 && /Central Park West/.test(r.alts[1]) && !r.alts.some((x) => /Key transfer|168 St \[1\]/.test(x)), 'travel alternatives end at "Key transfer stations"');
      t.check(!/Use the <span class="bullet[^>]*>D/.test(r.how), 'no "use the D" when the D is not running that way');
      await p.close2();
    },
  },
  {
    name: 'Express F (diamond) only in its timetable hours',
    async run(h, t) {
      const p = await h.open('hsq.html', { settle: 1500 });
      const r = await p.evaluate(() => {
        const F = window.PennFeeds;
        const at = (iso) => Date.parse(iso) / 1000;
        // Planned work: Coney Island-bound F from Smith-9 Sts to 7 Av, then straight to Church Av.
        const skip = ['A41', 'F20', 'F21', 'F22', 'F24', 'F27', 'F29'];
        // The express F: Jay St to 7 Av to Church Av.
        const fx = ['A41', 'F24', 'F27', 'F29'];
        return {
          night: F.diamondTrain('F', skip, at('2026-12-04T03:20:00-05:00')),
          nightFx: F.diamondTrain('F', fx, at('2026-12-04T03:20:00-05:00')),
          rush: F.diamondTrain('F', fx, at('2026-12-03T08:00:00-05:00')),
          saturday: F.diamondTrain('F', fx, at('2026-12-05T08:00:00-05:00')),
          hours: !!(F.subwayRules().diamondHours || {}).F,
        };
      });
      t.check(r.hours, 'the rules file has the express hours');
      t.check(r.night === false && r.nightFx === false, 'at 3 AM no F is called express (planned work skips the same stops)');
      t.check(r.rush === true, 'a weekday 8 AM F from 7 Av straight to Church Av is express');
      t.check(r.saturday === false, 'no express F on Saturdays');
      await p.close2();
    },
  },
  {
    name: 'Game warnings from the sports schedules: Barclays Center at Atlantic Terminal, not at Penn',
    async run(h, t) {
      // Owner, Dec 4: use the sports data (MLB, ESPN) until the Ticketmaster key.
      const ev = { id: 'espn-1', kind: 'basketball', venue: 'Barclays Center', title: 'Brooklyn Nets vs. Boston Celtics', start: new Date(Date.now() + 3600e3).toISOString() };
      const p = await h.open('atl.html', { settle: 1500 });
      const r = await p.evaluate((e) => { stationEvents = [e].filter((x) => HUB.eventVenues.test(x.venue)); return eventsHtml(); }, ev);
      t.check(/Brooklyn Nets vs\. Boston Celtics<\/b> at Barclays Center/.test(r) && /Atlantic Av–Barclays Ctr/.test(r), `Atlantic Terminal warns of the game: ${r.replace(/<[^>]+>/g, '').slice(0, 160)}`);
      await p.close2();
      const q = await h.open('index.html', { settle: 1500 });
      const r2 = await q.evaluate((e) => HUB.eventVenues.test(e.venue), ev);
      t.check(!r2, 'Penn leaves Barclays Center out');
      await q.close2();
    },
  },
  {
    name: 'Express or local: decided where the trains first part, not further on',
    async run(h, t) {
      // Dec 4 (owner, Jackson Hts at 6:45 AM: "Is the F supposed to be local?"):
      // the F and E run express to Forest Hills, then stop at 75 Av, which the
      // weekday E skips; the board had called them local.
      const p = await h.open('jh.html', { settle: 1500 });
      const r = await p.evaluate(() => {
        const F = window.PennFeeds, s = F.serviceAt;
        return {
          f: s('G14', 'N', 'F', ['G14', 'G08', 'F07', 'F06']),
          m: s('G14', 'N', 'M', ['G14', 'G13', 'G12', 'G11']),
          d: s('A24', 'N', 'D', ['A24', 'A15', 'D13', 'D12']),
          b: s('A24', 'N', 'B', ['A24', 'A22', 'A21', 'A20']),
          n: s('R20', 'N', 'N', ['R20', 'R17', 'R16', 'R15']),
          q: s('R17', 'S', 'Q', ['R17', 'R20', 'Q01', 'R30']),
          r: s('R17', 'S', 'R', ['R17', 'R18', 'R19', 'R20']),
          usual: ['G14|F|N', 'A24|D|N', 'R20|N|N', 'R17|Q|S'].map((k) => F.subwayRules().usual[k]),
        };
      });
      t.check(r.f === 'express' && r.m === 'local', `Jackson Hts uptown: the F express, the M local (${r.f}, ${r.m})`);
      t.check(r.d === 'express' && r.b === 'local', `59 St uptown: the D express, the B local (${r.d}, ${r.b})`);
      t.check(r.n === 'express', `Union Sq uptown: the N express to 34 St (${r.n})`);
      t.check(r.q === 'express' && r.r === 'local', `Herald Sq downtown: the Q express, the R local (${r.q}, ${r.r})`);
      t.check(r.usual.every((x) => x === 'express'), `usual sections: ${r.usual}`);
      await p.close2();
    },
  },
  {
    name: 'Express or local: the MTA\'s own track first, with a note where the stops change soon after',
    async run(h, t) {
      // Owner, Dec 4: "If the MTA classifies trains as local or express we should default to their guidance."
      const p = await h.open('hsq.html', { settle: 1500 });
      const r = await p.evaluate(() => {
        const F = window.PennFeeds;
        // A one-train GTFS-realtime feed: stop R17N on track A4 (the NYCT extension, field 1001).
        const enc = (n, bytes) => [n * 8 + 2, bytes.length, ...bytes];
        const s = (x) => [...new TextEncoder().encode(x)];
        // (field 1001, wire type 2: its key is a two-byte varint)
        const key = (n) => { const k = n * 8 + 2; return k < 128 ? [k] : [(k & 127) | 128, k >> 7]; };
        const stu2 = [...enc(4, s('R17N')), ...key(1001), 4, ...enc(1, s('A4'))];
        const tu = [...enc(1, [...enc(5, s('N'))]), ...enc(2, stu2)];
        const feed = new Uint8Array([...enc(2, [...enc(3, tu)])]);
        const parsed = F.parseTripUpdates(feed);
        return {
          track: parsed[0] && parsed[0].stops[0].track,
          kinds: [['G14', 'D4'], ['G14', 'D2'], ['128', '2'], ['128', '4'], ['235', '3'], ['621', '2'], ['710', 'M']].map(([st, tr]) => F.trackKind(st, tr)),
          // The N at Herald Sq uptown: express track, then 49 St.
          nUp: F.patternOf('express', 'local', ['R17', 'R16', 'R15', 'R14'], 'N', []),
          // The N at Times Sq downtown: local track, then express after Herald Sq.
          nDown: F.patternOf('local', 'express', ['R16', 'R17', 'R20', 'Q01'], 'S', [['R17', 'R18', 'R19']]),
          // The B and D at Herald Sq uptown part from the F and M: no note.
          bd: F.patternOf('express', 'local', ['D17', 'D16', 'D15', 'D14'], 'N', []),
        };
      });
      t.check(r.track === 'A4', `the track is read from the MTA's feed (${r.track})`);
      t.check(JSON.stringify(r.kinds) === JSON.stringify(['express', 'local', 'express', 'local', 'express', null, null]), `lettered 3-4 and numbered 2-3 express; 125 St and odd tracks left to the stops (${r.kinds})`);
      t.check(r.nUp && r.nUp.kind === 'local' && r.nUp.after === 'R16', `N uptown at Herald Sq: local after Times Sq (${JSON.stringify(r.nUp)})`);
      t.check(r.nDown && r.nDown.kind === 'express' && r.nDown.after === 'R17', `N downtown at Times Sq: express after Herald Sq (${JSON.stringify(r.nDown)})`);
      t.check(r.bd === null, 'no note where the lines simply part');
      await p.close2();
    },
  },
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
      // Flushing (trains run through): the load on the way in, no track needed; none once it has left.
      const q = await h.open('fl.html', { settle: 1000 });
      const f = await q.evaluate(() => {
        const now = Date.now() / 1000;
        const row = { carrier: 'lirr', train: '425', time: now + 300, leaves: now + 300, status: 'On time', track: '' };
        trainLoads.set('lirr|425', { occ: 'FEW_SEATS', cars: [], hubStatus: 'EN_ROUTE', at: Date.now() });
        const coming = (rowCrowd(row) || {}).level || null;
        trainLoads.set('lirr|425', { occ: 'FEW_SEATS', cars: [], hubStatus: 'DEPARTED', at: Date.now() });
        return { coming, left: rowCrowd(row) };
      });
      t.check(f.coming === 'few' && f.left === null, `Flushing through train: ${JSON.stringify(f)}`);
      await q.close2();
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
    name: 'Delayed trains (layout E): scheduled time struck, "Delayed" and "Now" under it, no late pill, from 2 min late',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1000 });
      const r = await p.evaluate(() => {
        const at = Math.floor(Date.now() / 1000 / 60) * 60 + 3600;
        const base = { carrier: 'lirr', train: '9999', place: 'Babylon', line: 'Babylon Branch', sched: at, time: at, leaves: at, lateMin: 0, status: 'On time', tone: 'ok' };
        const row = (x) => { const d = document.createElement('div'); d.innerHTML = rowHtml({ ...base, id: `t-${Math.random()}`, ...x }); return d.firstElementChild; };
        const late = row({ time: at + 420, leaves: at + 420, lateMin: 7, status: '7 min late', tone: 'late' });
        const one = row({ time: at + 60, leaves: at + 60, lateMin: 1 });
        const cxl = row({ status: 'Cancelled', tone: 'stop' });
        const njt = row({ carrier: 'njt', time: at + 300, leaves: at + 300, lateMin: 5, status: 'STAND BY', tone: 'late' });
        const amtk = row({ carrier: 'amtrak', time: at + 180, leaves: at + 180, lateMin: 3, status: 'On time', tone: 'ok' });
        const txt = (li, s) => (li.querySelector(s) || { textContent: '' }).textContent.trim();
        return {
          late: [txt(late, '.time b del'), txt(late, '.dl-word'), txt(late, '.dl-now'), txt(late, '.status'), late.textContent.includes('min late'), late.textContent.includes('scheduled')],
          sched: clock(at).hm, now: clock(at + 420).hm,
          one: [!!one.querySelector('del, .dl-word, .dl-now'), txt(one, '.time b')],
          cxl: [!!cxl.querySelector('.time b del'), !!cxl.querySelector('.dl-word')],
          njt: [txt(njt, '.status'), txt(njt, '.dl-word'), txt(njt, '.dl-now')],
          amtk: [txt(amtk, '.status'), txt(amtk, '.dl-word')],
        };
      });
      t.check(r.late[0] === r.sched && r.late[1] === 'Delayed' && r.late[2].replace(/[AP]M$/, '') === `Now ${r.now}`, `7 min late: ${JSON.stringify(r.late)}`);
      t.check(r.late[3] === 'Waiting for track' && !r.late[4] && !r.late[5], `status "Waiting for track", no "7 min late" or "scheduled …": ${r.late[3]}`);
      t.check(!r.one[0], `1 min late shows nothing: ${JSON.stringify(r.one)}`);
      t.check(r.cxl[0] && !r.cxl[1], 'cancelled: time struck, no "Delayed"');
      t.check(r.amtk[0] === '' && r.amtk[1] === 'Delayed', `Amtrak: "Delayed" on the left, nothing in the status: ${JSON.stringify(r.amtk)}`);
      t.check(r.njt[0] === 'STAND BY' && r.njt[1] === 'Delayed' && /^Now /.test(r.njt[2]), `NJ Transit keeps its own status: ${JSON.stringify(r.njt)}`);
      await p.close2();
    },
  },
  {
    name: 'Ferries at WTC: timetable, NYC Ferry live times (own stop or a delay carried forward), boats gone, alerts',
    async run(h, t) {
      const p = await h.open('wtc.html', { settle: 1500 });
      const r = await p.evaluate(() => {
        // (On the minute, so the minutes below come out exact whatever the seconds.)
        const nowS = Math.floor(Date.now() / 60000) * 60, d = nyNow();
        const mid = Math.floor((nowS - d.mins * 60) / 60) * 60;
        const m = d.mins;
        ferryData = { sources: { nycf: { name: 'NYC Ferry', validUntil: '2099-01-01' }, nyw: { name: 'NY Waterway', validUntil: '2099-01-01' } },
          routes: [{ o: 'nycf', to: 'Pier 79', via: [], route: 'St. George', color: 'D0006F' }, { o: 'nyw', to: 'Paulus Hook', via: [], route: 'PH', color: '2164AF' }],
          days: { [d.date]: [[m + 10, 0, 'A'], [m + 20, 0, 'B'], [m + 30, 0, 'C'], [m + 15, 1], [m + 200, 1]] },
          pre: { A: { 136: m + 10 }, B: { 11: m + 5, 136: m + 20 }, C: { 136: m + 30 } } };
        ferryLive = { at: Date.now(), trips: new Map([
          ['A', [{ id: '136', time: mid + (m + 14) * 60 }]],            // its own stop: 4 min late
          ['B', [{ id: '11', time: mid + (m + 11) * 60 }]],             // upstream 6 min late -> carried forward
          ['C', [{ id: '138', time: mid + (m + 2) * 60 }]],             // only a stop past Vesey: gone
        ]) };
        ferryLiveAt = Date.now();
        const g = nextFerries(nowS);
        const nycf = g.find((x) => x.ri === 0), nyw = g.find((x) => x.ri === 1);
        // An alert for the St. George route (hand-built protobuf).
        const v = (n) => { const o = []; do { let b = n & 127; n = Math.floor(n / 128); if (n) b |= 128; o.push(b); } while (n); return o; };
        const f = (k, bytes) => [...v(k * 8 + 2), ...v(bytes.length), ...bytes];
        const te = (x) => [...new TextEncoder().encode(x)];
        const alert = [...f(5, f(2, te('SG'))), ...f(10, f(1, f(1, te('Vesey St landing closed'))))];
        const feed = new Uint8Array([...f(1, f(1, te('2.0'))), ...f(2, [...f(1, te('a1')), ...f(5, alert)])]);
        ferryAlerts = PennFeeds.parseRtAlerts(feed);
        renderFerries();
        return { nycf: nycf.times.map((x) => [Math.round((x.at - nowS) / 60), x.live, x.late]), nyw: nyw.times.map((x) => [Math.round((x.at - nowS) / 60), x.live]),
          alerts: ferryAlertsHere().map((a) => a.header), html: document.querySelector('#ferries').textContent };
      });
      t.check(JSON.stringify(r.nycf) === '[[14,true,4],[26,true,6]]', `NYC Ferry: own stop 4 late, upstream delay carried, gone boat dropped: ${JSON.stringify(r.nycf)}`);
      t.check(JSON.stringify(r.nyw) === '[[15,false]]', `NY Waterway: timetable only, next 90 min: ${JSON.stringify(r.nyw)}`);
      t.check(r.alerts[0] === 'Vesey St landing closed' && /NYC Ferry: Vesey St landing closed/.test(r.html), `alert shown: ${JSON.stringify(r.alerts)}`);
      t.check(/live, 4 min late/.test(r.html) && /scheduled/.test(r.html), 'rows say live or scheduled');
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
    // Owner, Dec 13: "track to exit was supposed to be enabled a long time ago".
    name: 'The way out from an arriving train’s track (Penn and Grand Central)',
    async run(h, t) {
      const penn = await h.open('index.html', { settle: 800 });
      const strip = (x) => x.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');
      const a = await penn.evaluate(() => {
        const c = HUB.boardFromClosed, saved = [c.from, c.to, view];
        c.from = c.to = 0; view = 'arrivals';
        const day = [exitToHtml({ track: '3', carrier: 'njt' }), exitToHtml({ track: '7', carrier: 'njt' }), exitToHtml({ track: '14', carrier: 'lirr' }), exitToHtml({ track: '20', carrier: 'lirr' }), exitToHtml({ track: '', trackLikely: '20', carrier: 'lirr' }), exitToHtml({ track: '14', carrier: 'lirr', tone: 'stop' }), boardFromHtml({ track: '14', carrier: 'lirr' }), rowHtml({ id: 'x1', carrier: 'lirr', train: '1234', place: 'Babylon', time: Date.now() / 1000 + 600, track: '14', status: 'On time', tone: 'ok' })];
        c.from = 0; c.to = 1440;
        const night = [exitToHtml({ track: '7', carrier: 'njt' }), exitToHtml({ track: '20', carrier: 'lirr' }), exitToHtml({ track: '3', carrier: 'njt' })];
        view = 'departures';
        const dep = exitToHtml({ track: '14', carrier: 'lirr' });
        [c.from, c.to, view] = saved;
        return { day, night, dep };
      });
      t.check(/7th Av by the NJ Transit concourse/.test(a.day[0]) && /8th Av by the Main Concourse/.test(a.day[0]) && !/Moynihan/.test(a.day[0]), `track 3: ${strip(a.day[0])}`);
      t.check(/8th Av & 31st or 33rd St by Moynihan/.test(strip(a.day[1])) && /7th Av/.test(a.day[1]), `track 7: ${strip(a.day[1])}`);
      t.check(/34th St and 7th Av by the LIRR concourse/.test(a.day[2]) && /Moynihan/.test(a.day[2]) && /Main Concourse/.test(a.day[2]), `track 14: ${strip(a.day[2])}`);
      t.check(/LIRR concourse/.test(a.day[3]) && /West End Concourse to Moynihan/.test(a.day[3]) && !/Main Concourse/.test(a.day[3]), `track 20: ${strip(a.day[3])}`);
      t.check(a.day[4] === '' && a.day[5] === '', 'nothing until the track is posted, or for a cancelled train');
      t.check(a.day[6] === '' && a.dep === '', 'arrivals only: departures keep "Board from"');
      t.check(/class="board-from exit-to"/.test(a.day[7]) && /Way out: /.test(a.day[7]), 'in the arriving train\'s row');
      t.check(!/by Moynihan|to Moynihan/.test(a.night[0] + a.night[1]) && /closed until 5 AM/.test(a.night[0]) && /closed until 5 AM/.test(a.night[1]) && !/closed/.test(a.night[2]), `while Moynihan is closed, it isn't suggested (${strip(a.night[1])})`);
      await penn.close2();
      const gct = await h.open('gct.html', { settle: 800 });
      const b = await gct.evaluate(() => { const v = view; view = 'arrivals'; const out = [exitToHtml({ track: '24', carrier: 'mnr' }), exitToHtml({ track: '41', carrier: 'mnr' }), exitToHtml({ track: '108', carrier: 'mnr' }), exitToHtml({ track: '203', carrier: 'lirr' }), exitToHtml({ track: '9', carrier: 'mnr' })]; view = v; return out; });
      t.check(/47th St passage/.test(b[0]) && /Lexington Av/.test(b[0]), `GCT 24: ${strip(b[0])}`);
      t.check(/Main Concourse/.test(b[1]) && !/47th/.test(b[1]), `GCT 41: ${strip(b[1])}`);
      t.check(/Dining Concourse/.test(b[2]) && /Shuttle/.test(b[2]), `GCT 108: ${strip(b[2])}`);
      t.check(/Madison Concourse/.test(b[3]) && /One Vanderbilt/.test(b[3]), `GCT 203: ${strip(b[3])}`);
      t.check(b[4] === '', 'a track the guide doesn\'t list: nothing');
      t.check(/and the way out/.test(await gct.evaluate(() => document.querySelector('.foot').textContent)), 'credited in the footer');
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
  {
    name: 'Weekend mode: Friday 5 PM to Monday 5 AM, Tuesday after a Monday holiday, from Thursday before a Friday one',
    async run(h, t) {
      const p = await h.open('hsq.html', { settle: 500 });
      const r = await p.evaluate(() => {
        const at = (s) => weekendWindow(Date.parse(s) / 1000);
        const f = (x) => x && new Date(x * 1000).toLocaleString('en-US', { timeZone: 'America/New_York', weekday: 'short', hour: 'numeric', minute: '2-digit' });
        return {
          friEarly: at('2026-12-04T16:59:00-05:00'), friOn: at('2026-12-04T17:00:00-05:00'), monLate: at('2026-12-07T04:59:00-05:00'), monOff: at('2026-12-07T05:00:00-05:00'),
          memorial: f((at('2027-05-31T12:00:00-04:00') || {}).end), clocks: f((at('2026-11-01T12:00:00-05:00') || {}).start),
          // Christmas 2026 and New Year's Day 2027 are Fridays; Thanksgiving, a Thursday, isn't a long weekend's start.
          thuEarly: at('2026-12-24T16:59:00-05:00'), xmas: [at('2026-12-24T17:00:00-05:00'), at('2026-12-26T12:00:00-05:00'), at('2026-12-31T20:00:00-05:00')].map((x) => x && `${f(x.start)}-${f(x.end)}`), thanks: at('2027-11-25T20:00:00-05:00'),
        };
      });
      t.check(r.friEarly === null && !!r.friOn, 'on at 5 PM Friday, not before');
      t.check(!!r.monLate && r.monOff === null, 'off at 5 AM Monday');
      t.check(r.memorial === 'Tue 5:00 AM', `Memorial Day weekend runs to Tuesday 5 AM (${r.memorial})`);
      t.check(r.clocks === 'Fri 5:00 PM', `starts 5 PM the weekend the clocks change (${r.clocks})`);
      t.check(r.thuEarly === null && r.xmas.every((x) => x === 'Thu 5:00 PM-Mon 5:00 AM'), `a Friday holiday's weekend from Thursday 5 PM (${r.xmas.join(', ')})`);
      t.check(r.thanks === null, 'not from a Thursday holiday');
      await p.close2();
    },
  },
  {
    name: 'Weekend mode: "This weekend" card, later changes open maps, weekday notices step back',
    async run(h, t) {
      const p = await h.open('hsq.html#weekend', { settle: 4000 });
      await p.evaluate(() => {
        const span = weekendWindow();
        const later = { id: 'wk-test-1', type: 'Planned - Reroute', lines: ['F'], text: 'Test: [F] trains are rerouted via [C] between Jay St-MetroTech and Church Av', more: '', desc: '',
          affected: { F: ['A41', 'F20', 'F21', 'F22', 'F23', 'F24', 'F25', 'F26', 'F27'] }, where: [], activeNow: false, periods: [[span.start + 6 * 3600, span.end]], trips: [], carrier: 'subway' };
        wkList = [later]; wkKey = String(span.end); wkAt = Date.now();
        const weekday = { id: 'wk-test-2', type: 'Planned - Stops Skipped', lines: ['M'], text: 'Weekdays, [M] skips 23 St', activeNow: false, periods: [[span.end + 4 * 3600, span.end + 14 * 3600]], affected: {}, where: [], carrier: 'subway' };
        board.notices.subway = [weekday, ...board.notices.subway.filter((n) => !/^wk-test/.test(n.id))];
        renderServiceNotices(); // (redraws wait a moment for the scroll guard: board/scroll.js)
      });
      await p.waitForTimeout(400);
      const r = await p.evaluate(() => {
        const card = document.getElementById('weekend');
        const strip = [...document.querySelectorAll('#subway-notices .al-item')];
        return {
          before: !!card && card.nextElementSibling === document.getElementById('subway-notices'),
          later: !!card && /Later this weekend/i.test(card.textContent) && card.textContent.includes('Test: F trains are rerouted'),
          opens: !!card && !!card.querySelector('[data-change="wk-test-1"]') && changeModels().some((m) => m.n.id === 'wk-test-1'),
          // (Only the test notice: a real F change can be on this weekend, as on Dec 5-6.)
          offRows: typeof changeFor === 'function' && (changeFor('F', 'S') || { n: {} }).n.id !== 'wk-test-1',
          // (In the dimmed group at the end: real weekday-only notices can follow it, as on Dec 8.)
          last: (() => { const i = strip.findIndex((e) => e.dataset.nid === 'wk-test-2'); return i >= 0 && strip.slice(i).every((e) => e.classList.contains('wk-weekday')); })(),
        };
      });
      t.check(r.before, 'the card is at the top of the subway section');
      t.check(r.later, 'a change starting later this weekend is listed under "Later this weekend"');
      t.check(r.opens, 'it opens its map');
      t.check(r.offRows, 'it doesn\'t change the train rows before it starts');
      t.check(r.last, 'a weekday-only notice goes last in the strip, dimmed');
      await p.close2();
    },
  },
  {
    name: 'Elevators and escalators out: one box, the same outage once',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 1500 });
      await p.evaluate(() => {
        eneOut = [
          { equipment: 'T1', equipmenttype: 'EL', serving: 'Landing to mezzanine', trainno: '1/2/3' },
          { equipment: 'T2', equipmenttype: 'ES', serving: '7 platform to upper mezzanine', trainno: '1/2/3' },
          { equipment: 'T3', equipmenttype: 'ES', serving: '7 platform to upper mezzanine', trainno: '1/2/3' },
        ];
        renderElevators(); // (redraws wait for the page to be still: read it after)
      });
      await p.waitForTimeout(800);
      const r = await p.evaluate(() => {
        const el = document.getElementById('elevators');
        return { boxes: el.querySelectorAll('.ene-box').length, line: el.querySelector('.ene-line')?.textContent || '', rows: el.querySelectorAll('.ene-row').length };
      });
      t.check(r.boxes === 1, `one box (${r.boxes})`);
      t.check(/^Elevator out: Landing to mezzanine · 2 escalators out: 7 platform to upper mezzanine$/.test(r.line), `one line, elevators first: "${r.line}"`);
      t.check(r.rows === 2, `the two escalators on one stair are one row (${r.rows} rows)`);
      await p.close2();
    },
  },
  {
    name: 'A sheet holds the board still, and Close leaves no history behind',
    async run(h, t) {
      // (Owner, Dec 4, 59 St: the board scrolled behind the airport sheet, and
      // Close went to a blank white screen in side by side.)
      const p = await h.open('col.html', { settle: 1500 });
      await h.touch(p);
      await p.evaluate(() => window.scrollTo(0, 300));
      await p.waitForTimeout(300);
      const y0 = await p.evaluate(() => Math.round(scrollY));
      const len0 = await p.evaluate(() => history.length);
      await p.evaluate(() => document.getElementById('to-airport').click());
      await p.waitForTimeout(800);
      const box = await (await p.$('#change')).boundingBox();
      await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      for (let i = 0; i < 10; i++) { await p.mouse.wheel(0, 500); await p.waitForTimeout(30); }
      await p.waitForTimeout(400);
      const open = await p.evaluate(() => ({ y: Math.round(scrollY), entry: !!(history.state && history.state.changeMap), len: history.length }));
      t.check(open.y === y0, `the board stays put behind the sheet (${y0} -> ${open.y})`);
      t.check(open.entry && open.len === len0 + 1, 'on its own page the sheet adds one Back step (the phone\'s Back closes it)');
      await p.evaluate(() => document.getElementById('chg-close').click());
      await p.waitForTimeout(600);
      const closed = await p.evaluate(() => ({ y: Math.round(scrollY), state: history.state, open: document.getElementById('change').open }));
      t.check(!closed.open && closed.y === y0, `closed, and the board where it was (${closed.y})`);
      t.check(!closed.state, 'its Back step is gone');
      // A Back step left from before a reload is never undone by a Close.
      await p.evaluate(() => history.replaceState({ changeMap: 'from-an-earlier-page' }, ''));
      await p.reload();
      await p.waitForFunction(() => typeof board !== 'undefined' && board, null, { timeout: 60000 });
      const afterReload = await p.evaluate(() => history.state);
      t.check(!afterReload, 'an old Back step is cleared on load');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Side by side: a sheet inside a board adds no Back step',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 500, desktop: true });
      await p.goto(p.url().replace('index.html', 'split.html?from=col'));
      await p.waitForTimeout(6000);
      const f = p.frames().find((x) => /\/col\.html/.test(x.url()));
      t.check(!!f, 'Columbus Circle is in a frame');
      if (f) {
        const len0 = await p.evaluate(() => history.length);
        await f.evaluate(() => document.getElementById('to-airport').click());
        await p.waitForTimeout(800);
        const r = await f.evaluate(() => ({ open: document.getElementById('change').open, state: history.state }));
        const len1 = await p.evaluate(() => history.length);
        t.check(r.open && !r.state && len1 === len0, `the sheet opens with no Back step (${len0} -> ${len1})`);
        await f.evaluate(() => document.getElementById('chg-close').click());
        await p.waitForTimeout(800);
        t.check(/split\.html/.test(p.url()) && /col\.html/.test(f.url()), 'Close keeps both pages where they were');
      }
      await p.close2();
    },
  },
  {
    name: 'Buses: coming first, not running last, with the timetable\'s next bus',
    async run(h, t) {
      // (Owner, Dec 4: "If there are no busses due soon please move them to the
      // bottom" and late-night buses treated like the subway.)
      const p = await h.open('col.html', { settle: 1500 });
      await p.evaluate(() => {
        // 3:50 AM on a weekday; the M10 starts at 5:38 AM, the M7 runs hourly
        // at night (next at 4:44), the M104 all night.
        nyNow = (off = 0) => ({ day: 'weekday', mins: 230 + off * 1440, date: `2026-12-${String(9 + off).padStart(2, '0')}` });
        const day = (f, l, g = []) => ({ weekday: { f, l, g }, saturday: { f, l, g }, sunday: { f, l, g } });
        busHours = { stops: {
          '404871|M10': day(338, 1456),
          '401016|M7': day(5, 1450, [[224, 284]]),
          '401016|M104': day(0, 1500),
        } };
        const soon = new Date(Date.now() + 6 * 60000).toISOString();
        hubBuses.clear();
        hubBuses.set('401016', [{ line: 'M104', at: soon }]);
        for (const s of ['404871', '403781', '403562']) hubBuses.set(s, []);
        renderHubBuses(); // (redraws wait for the page to be still: read it after)
      });
      await p.waitForTimeout(800);
      // (The local buses: express routes have their own section after them.)
      const r = await p.evaluate(() => [...document.querySelectorAll('#hub-buses section.stn:not(.exp-buses) .sline')].map((x) => `${x.querySelector('.bus-pl').textContent}: ${x.querySelector('.smins').textContent}`));
      t.check(/^M104: /.test(r[0]) && /min/.test(r[0]), `a bus with live times first (${r[0]})`);
      t.check(/^M10: No buses until 5:38 AM/.test(r[r.length - 1]), `the M10, not running until 5:38 AM, last (${r[r.length - 1]})`);
      t.check(r.some((x) => /^M7: next 4:44 AM/.test(x)), `the hourly M7 shows its next bus from the timetable (${r.find((x) => /^M7/.test(x))})`);
      const firstQuiet = r.findIndex((x) => !/min/.test(x));
      t.check(firstQuiet > 0 && r.slice(firstQuiet).every((x) => !/\d+ min/.test(x)), `nothing due below everything coming (${r.join(' | ')})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Change map: the stretch to a named end station is closed too',
    async run(h, t) {
      // (Owner, Dec 4: "No [D] between 161 St and 59 St" drew the D running
      // 59 St to 125 St, its express run with no stops between.)
      const p = await h.open('col.html', { settle: 1500 });
      const r = await p.evaluate(() => {
        const mk = (text, ids) => changeModel({ id: 't', carrier: 'subway', type: 'Planned - Part Suspended', text, affected: { [text.match(/\[(\w)\]/)[1]]: ids } });
        const d = mk('No [D] between 161 St-Yankee Stadium, Bronx and 59 St-Columbus Circle, Manhattan', ['D12', 'D13', 'A15']);
        const a = mk('In Manhattan, no [A] between Inwood-207 St and 59 St-Columbus Circle', ['A02', 'A03', 'A24']);
        const order = subwayData.routes.D.normal;
        return { d: [...d.stretchEnds].sort(), a: [...a.stretchEnds], next: order[order.indexOf('A15') + 1] };
      });
      t.check(r.d.join() === 'A24,D11', `the D's ends: 161 St and 59 St (${r.d.join(', ')})`);
      t.check(!r.a.length, 'an end already among the closed stations adds nothing');
      t.check(r.next === 'A24', `the D's stations in line order: 125 St, then 59 St (${r.next})`);
      await p.close2();
    },
  },
  {
    name: 'Daytime service: a heads-up the hour before the first train, then when it gets here',
    async run(h, t) {
      // (Owner, Dec 4: at 4:54 AM "There is no daytime banner about the M train
      // starting"; at 5:38 "Daytime service has started on the B" with the B 32 min away.)
      const p = await h.open('hsq.html', { settle: 2500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && typeof board !== 'undefined' && board, null, { timeout: 30000 });
      let lastRead = '';
      const read = async (mins, firstIn) => {
        await p.evaluate(async ([mins, firstIn]) => {
          // (No refreshes while this runs, and none still loading: a refresh
          // swaps in a new board object, and the trains pinned below went with
          // the old one. The 3:50 AM read came back empty in two full runs,
          // Dec 14 and 15.)
          refresh = () => Promise.resolve();
          try { await loading; } catch {}
          nyNow = (off = 0) => ({ day: 'weekday', mins: mins + off * 1440, date: `2026-12-${String(9 + off).padStart(2, '0')}` });
          const T = { after: 1385, until: 350, firstStart: 320, svc: 'local' };
          subwayData.nightGaps.D17 = { ...(subwayData.nightGaps.D17 || {}), M: { N: { weekday: T, saturday: T, sunday: T } } };
          const now = Date.now() / 1000;
          const mock = [
            { route: 'M', dir: 'N', svc: 'local', dest: 'G08', trains: [{ time: now + firstIn * 60, stops: ['D17', 'D16', 'D15'] }] },
            { route: 'F', dir: 'N', svc: 'local', dest: 'F01', trains: [{ time: now + 240, stops: ['D17', 'D16', 'D15', 'B06'] }] },
          ];
          // (A live refresh mid-test would put the real trains back: it was flaky.)
          Object.defineProperty(board, 'subway', { get: () => mock, set: () => {}, configurable: true });
          renderSubway();
        }, [mins, firstIn]);
        // (Redraws can be held a moment, by the scroll gate: wait for this one.
        // Up to 10 s: on Dec 14 a busy full run once had none of the M's
        // lines on screen for the 4.8 s this waited then.)
        const text = () => p.evaluate(() => [...document.querySelectorAll('#subway .svc-line, #subway .none-row')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()).filter((x) => /\bM\b/.test(x)).join(' | '));
        let x = '';
        for (let i = 0; i < 25; i++) { await p.waitForTimeout(400); x = await text(); if (x && x !== lastRead) break; }
        lastRead = x;
        return x;
      };
      const before = await read(294, 56); // 4:54 AM, the first M at 5:50
      // (Clock times come from the real clock; the minutes from the mock.)
      t.check(/Daytime service on the uptown M starts at \d+:\d\d [AP]M, in 56 min\. Until then, use the F\./.test(before), `4:54 AM: a heads-up for the M (${before})`);
      const early = await read(230, 120); // 3:50 AM: still the usual note
      t.check(/No M trains uptown until 5:50 AM/.test(early) && !/starts at/.test(early), `3:50 AM: "No M trains until 5:50 AM" (${early})`);
      const started = await read(330, 20); // 5:30 AM: the first M is on its way
      t.check(/Daytime service has started on the uptown M\. The first M is due here at \d+:\d\d [AP]M, in 20 min\./.test(started), `5:30 AM: started, and when the first M gets here (${started})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Suspensions: the end of a closed stretch is closed only toward it',
    async run(h, t) {
      // (Owner, Dec 4, 59 St at 4:58 AM: "The last downtown A train leaves at
      // 4:59 AM. Then no downtown A trains until 5:00 AM": the A ends at 59 St
      // and downtown trains leave from there.)
      const p = await h.open('col.html', { settle: 2500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && typeof board !== 'undefined' && board, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const now = Date.now() / 1000;
        const n = { id: 't-a', type: 'Planned - Part Suspended', text: 'In Manhattan, no [A] between Inwood-207 St and 59 St-Columbus Circle', lines: ['A'], affected: { A: ['A02', 'A03', 'A05', 'A24'] }, periods: [[now - 5 * 3600, now + 2 * 3600]] };
        const keep = board.notices;
        board.notices = { ...keep, subway: [n] };
        const stn = HUB.stations.find((s) => s.id === 'A24');
        const down = [{ route: 'A', dir: 'S', svc: 'local', dest: 'H11', trains: [{ time: now + 60, stops: ['A24', 'A25'] }, { time: now + 1500, stops: ['A24', 'A25'] }] }];
        const out = {
          into: stretchDirAt('A24', 'A', n),
          down: suspensionNote(stn, down, 'A', 'S', 'local', now),
          up: suspensionNote(stn, [], 'A', 'N', lineSection([], 'A24', 'A', 'N'), now),
        };
        n.periods = [[now - 5 * 3600, now + 4 * 60]]; // ends in 4 min: the rows say it
        out.upEnding = suspensionNote(stn, [], 'A', 'N', lineSection([], 'A24', 'A', 'N'), now);
        board.notices = keep;
        return out;
      });
      t.check(r.into === 'N', `the stretch is uptown of 59 St (${r.into})`);
      t.check(r.down === null, 'downtown: no "last train" and no "no trains" (trains leave from here)');
      t.check(/No uptown A trains until/.test(String(r.up).replace(/<[^>]+>/g, '')), `uptown: "No uptown A trains until …" (${String(r.up).replace(/<[^>]+>/g, '').slice(0, 80)})`);
      t.check(r.upEnding === null, 'in the last minutes of the suspension, no note');
      await p.close2();
    },
  },
  {
    name: 'Express buses at Columbus Circle: their own heading, where each goes, the right direction only',
    async run(h, t) {
      // (Owner, Dec 4: "Staten Island express bus services ... for now just do 59th street".)
      const p = await h.open('col.html', { settle: 1500 });
      await p.evaluate(() => {
        nyNow = (off = 0) => ({ day: off >= 2 ? 'weekday' : off === 1 ? 'sunday' : 'saturday', mins: 600 + off * 1440, date: `2026-12-${String(5 + off).padStart(2, '0')}` });
        const wk = (f, l) => ({ weekday: { f, l, g: [] }, saturday: null, sunday: null });
        busHours = { stops: { '404923|SIM30': wk(950, 1140), '404923|SIM3': wk(895, 1095) } };
        const at = (m) => new Date(Date.now() + m * 60000).toISOString();
        hubBuses.clear();
        hubBuses.set('404923', [{ line: 'SIM1C', dir: '1', at: at(8) }, { line: 'SIM30', dir: '0', at: at(3) }]);
        hubBuses.set('401014', [{ line: 'BXM2', dir: '0', at: at(12) }, { line: 'M5', dir: '0', at: at(2) }]);
        for (const s of ['401016', '404871', '403781', '403562']) hubBuses.set(s, []);
        renderHubBuses();
      });
      await p.waitForTimeout(800);
      const r = await p.evaluate(() => {
        const el = document.getElementById('hub-buses');
        const h3 = el.querySelector('.bus-sub-h');
        const exp = [...el.querySelectorAll('.exp-buses .sline')].map((x) => `${x.querySelector('.bus-pl').textContent} ${x.querySelector('.dname').textContent}: ${x.querySelector('.smins').textContent}`);
        const local = [...el.querySelectorAll('section.stn:not(.exp-buses) .sline')].map((x) => x.querySelector('.bus-pl').textContent);
        return { h3: h3 && h3.textContent, exp, local, green: !!el.querySelector('.exp-buses a.bus-pl.exp') };
      });
      t.check(r.h3 === 'Express buses', `an "Express buses" heading (${r.h3})`);
      t.check(!r.local.some((x) => /^(SIM|BxM)/i.test(x)), 'no express routes among the local buses');
      t.check(/^SIM1C Eltingville via Hylan Blvd: 8 min/.test(r.exp[0]), `the SIM1C first, with where it goes (${r.exp[0]})`);
      t.check(r.exp.some((x) => /^BxM2 Riverdale.*: 12 min/.test(x)), `Bus Time's "BXM2" is the BxM2 (${r.exp.find((x) => /BxM2/.test(x))})`);
      const sim30 = r.exp.find((x) => /^SIM30/.test(x)) || '';
      t.check(!/3 min/.test(sim30) && /No buses until \w{3} 3:50 PM/.test(sim30), `the SIM30 heading into Midtown isn't counted; on a Saturday, Monday's first (${sim30})`);
      t.check(r.green, 'express route badges in express green');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Express buses on every board: Staten Island and the rest, set up alike; a stop shared with local buses',
    async run(h, t) {
      // (Owner, Dec 7: "have we expanded their implementation to all boards? I
      // specifically want to include any Statton Island busses if they are
      // within the station radius".)
      const p = await h.open('wtc.html', { settle: 1500 });
      // (The page's own Bus Time fetches stopped, and any still on the way let land first.)
      await p.evaluate(() => { window.PENN_RELAY = null; });
      await p.waitForTimeout(1500);
      const r = await p.evaluate(() => {
        const bad = [], count = {};
        for (const [id, hb] of Object.entries(window.HUBS || {})) {
          for (const b of hb.busStops || []) {
            const exp = b.lines.filter((ln) => EXPRESS_BUS.test(ln));
            if (!b.express) { if (exp.length) bad.push(`${id} ${b.stop}: ${exp} among the local buses`); continue; }
            count[id] = (count[id] || 0) + b.lines.length;
            if (!/^[01]$/.test(b.dir || '')) bad.push(`${id} ${b.stop}: no direction`);
            if (!b.where || !b.label || !b.ll) bad.push(`${id} ${b.stop}: no where, label or place`);
            for (const ln of b.lines) {
              if (!EXPRESS_BUS.test(ln)) bad.push(`${id} ${b.stop}: ${ln} isn't an express route`);
              if (!(b.to && b.to[ln])) bad.push(`${id} ${b.stop}: no destination for ${ln}`);
              if (busHours && !busHours.stops[`${b.stop}|${ln.toUpperCase()}`]) bad.push(`${id} ${b.stop}: ${ln} not in bus-hours.json`);
            }
          }
        }
        // WTC: the M55 and the SIM32 share Broadway at Barclay St (one fetch, two sections).
        const at = (m) => new Date(Date.now() + m * 60000).toISOString();
        hubBuses.clear();
        for (const b of HUB_BUS_STOPS) hubBuses.set(b.stop, []);
        hubBuses.set('404225', [{ line: 'M55', dir: '1', at: at(4) }, { line: 'SIM32', dir: '1', at: at(9) }, { line: 'X27', dir: '0', at: at(2) }]);
        renderHubBuses();
        return { bad, count };
      });
      await p.waitForTimeout(800);
      Object.assign(r, await p.evaluate(() => {
        const el = document.getElementById('hub-buses');
        const row = (sel, ln) => { const x = [...el.querySelectorAll(`${sel} .sline`)].find((y) => y.querySelector('.bus-pl').textContent === ln); return x ? x.querySelector('.smins').textContent : null; };
        return { m55: row('section.stn:not(.exp-buses)', 'M55'), sim32: row('.exp-buses', 'SIM32'), x27: row('.exp-buses', 'X27'), sim32local: row('section.stn:not(.exp-buses)', 'SIM32') };
      }));
      t.check(!r.bad.length, `every express stop has a direction, a destination for each route and timetable hours (${r.bad.slice(0, 3).join('; ')})`);
      for (const id of ['nyp', 'gct', 'pabt', 'tsq', 'hsq', 'col', 'usq', 'st23', 'can', 'wtc']) t.check(r.count[id] > 0, `${id} lists express buses (${r.count[id] || 0} routes)`);
      for (const id of ['jh', 'atl', 'fl', 'w4', 'av8', 'av6']) t.check(!r.count[id], `${id}: no express pickup within 450 m, none listed`);
      t.check(/^4 min/.test(r.m55 || ''), `WTC: the M55 among the local buses (${r.m55})`);
      t.check(/^9 min/.test(r.sim32 || '') && r.sim32local === null, `WTC: the SIM32 at the same stop, under "Express buses" (${r.sim32})`);
      t.check(!/^2 min/.test(r.x27 || ''), `WTC: an X27 heading the other way isn't counted (${r.x27})`);
      // The MTA's alerts name the route "BXM18": the board's BxM18 gets them.
      const al = await p.evaluate(async () => {
        const real = window.fetch, nowS = Math.floor(Date.now() / 1000);
        window.fetch = (u) => (String(u) === BUS_ALERTS_URL ? Promise.resolve(new Response(JSON.stringify({ entity: [{ id: 'x1', alert: { informed_entity: [{ route_id: 'BXM18' }], active_period: [{ start: nowS - 60 }], header_text: { translation: [{ language: 'en', text: 'BxM18 buses are detoured' }] } } }] }))) : real(u));
        loadBusAlerts();
        await new Promise((res) => setTimeout(res, 500));
        window.fetch = real;
        return busAlerts.map((a) => a.mine.join());
      });
      t.check(al.includes('BxM18'), `a "BXM18" alert reaches the BxM18 row (${al})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Buses: List | Map switch; a pin per block with the minutes to its next bus; tapping a pin shows its routes',
    async run(h, t) {
      // (Owner, Dec 7: "I like the option B for busses let's try that".)
      const p = await h.open('hsq.html', { settle: 1500 });
      await p.evaluate(() => { window.PENN_RELAY = null; try { localStorage.removeItem('busView'); } catch {} });
      await p.waitForTimeout(1500);
      await p.evaluate(() => {
        const at = (m) => new Date(Date.now() + m * 60000).toISOString();
        hubBuses.clear();
        for (const b of HUB_BUS_STOPS) hubBuses.set(b.stop, []);
        // Two stops on W 34 St at Broadway (one pin): the M34A in 9 min, the M34 in 4.
        const [a, b] = HUB_BUS_STOPS.filter((x) => /W 34 St at Broadway/.test(x.where));
        hubBuses.set(a.stop, [{ line: a.lines[0], at: at(9) }]);
        hubBuses.set(b.stop, [{ line: b.lines[b.lines.length - 1], at: at(4) }]);
        renderHubBuses();
      });
      await p.waitForTimeout(500);
      const r0 = await p.evaluate(() => ({ seg: !!document.querySelector('[data-busview="map"]'), list: !document.getElementById('hub-buses').hidden, map: !document.getElementById('bus-mapview').hidden }));
      t.check(r0.seg && r0.list && !r0.map, 'the list first, with a List | Map switch above it');
      await p.evaluate(() => document.querySelector('[data-busview="map"]').click());
      await p.waitForFunction(() => document.querySelectorAll('#bus-map .bus-pin').length > 0, null, { timeout: 30000 });
      await p.waitForTimeout(800);
      const r = await p.evaluate(() => {
        const pins = [...document.querySelectorAll('#bus-map .bus-pin')];
        const spot = BUS_SPOTS.find((s) => s.stops.some((i) => /W 34 St at Broadway/.test(HUB_BUS_STOPS[i].where)));
        const pin = pins.find((x) => x.querySelector('.bus-pin-n').textContent === String(spot.n));
        return { pins: pins.length, spots: BUS_SPOTS.length, merged: spot.stops.length, pinText: pin && pin.querySelector('b').textContent, sel: pin && pin.classList.contains('sel'),
          card: document.querySelector('#bus-card .bus-card-h').textContent, cardRows: [...document.querySelectorAll('#bus-card .sline')].map((x) => `${x.querySelector('.bus-pl').textContent}: ${x.querySelector('.smins').textContent}`),
          listHidden: document.getElementById('hub-buses').hidden, saved: localStorage.getItem('busView'), stops: HUB_BUS_STOPS.length };
      });
      t.check(r.pins >= r.spots && r.spots < r.stops, `one pin per block, not per stop (${r.spots} pins for ${r.stops} stops)`);
      t.check(r.merged >= 2, `the W 34 St at Broadway stops share a pin (${r.merged})`);
      t.check(r.pinText === '4' && r.sel, `that pin shows the sooner bus, 4 min, and is picked first (${r.pinText})`);
      t.check(/W 34 St at Broadway/.test(r.card) && r.cardRows.some((x) => /^M34.*: 4 min/.test(x)) && r.cardRows.some((x) => /: 9 min/.test(x)), `its card lists both stops' routes (${r.cardRows.join(' | ')})`);
      t.check(r.listHidden, 'the list is hidden while the map shows');
      t.check(r.saved === 'map', 'the choice is remembered');
      // Tap another pin: its card.
      const r2 = await p.evaluate(async () => {
        const other = BUS_SPOTS.find((s) => !s.stops.some((i) => /W 34 St at Broadway/.test(HUB_BUS_STOPS[i].where)));
        busMapV.markers.get(other.key).fire('click');
        await new Promise((res) => setTimeout(res, 300));
        return { want: HUB_BUS_STOPS[other.stops[0]].where, card: document.querySelector('#bus-card .bus-card-h').textContent, sel: busMapV.markers.get(other.key).getElement().querySelector('.bus-pin').classList.contains('sel') };
      });
      t.check(r2.card.includes(r2.want) && r2.sel, `tapping another pin shows its stop (${r2.card})`);
      // A refresh keeps the map and the pin that's picked.
      const r3 = await p.evaluate(async () => { const m = busMapV.map; renderHubBuses(); await new Promise((res) => setTimeout(res, 300)); return { same: busMapV.map === m, card: document.querySelector('#bus-card .bus-card-h').textContent }; });
      t.check(r3.same && r3.card === r2.card, 'a refresh keeps the map and the picked stop');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.evaluate(() => { try { localStorage.removeItem('busView'); } catch {} });
      await p.close2();
    },
  },
  {
    name: 'Bus map opened on a hidden tab fits the stops, not the whole world',
    async run(h, t) {
      // (Owner, Dec 7: WTC's Buses tab opened with Map remembered showed the world map.)
      const p = await h.open('jay.html', { settle: 500 });
      await p.evaluate(() => { try { localStorage.setItem('busView', 'map'); } catch {} });
      await p.reload(); await p.waitForTimeout(2500);
      await p.tap('.seg button[data-view="buses"]');
      await p.waitForFunction(() => typeof busMapV !== 'undefined' && busMapV && busMapV.map, null, { timeout: 30000 });
      await p.waitForTimeout(1500);
      const z = await p.evaluate(() => busMapV.map.getZoom());
      t.check(z >= 13, `zoomed in on the stops (zoom ${z})`);
      await p.evaluate(() => { try { localStorage.removeItem('busView'); } catch {} });
      await p.close2();
    },
  },
  {
    name: 'Alerts tab: no railroad line on subway-only boards; a closure with no stations listed gets its map from the text',
    async run(h, t) {
      // (Owner, Dec 7, Jay St: "No notices for or undefined right now", and "The A should have a map".)
      const p = await h.open('jay.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && board && board.notices, null, { timeout: 60000 });
      const r = await p.evaluate(async () => {
        await loadSubwayShapes();
        const n = { id: 't-arock', carrier: 'subway', type: 'Part Suspended', lines: ['A'], affected: {}, text: 'There is no [A] service in either direction between Far Rockaway-Mott Av and Euclid Av.' };
        const m = changeModel(n);
        renderAlertsTab();
        return { closed: m ? [...m.closed].sort() : null, txt: document.getElementById('alerts').textContent };
      });
      t.check(!/No notices for|undefined/.test(r.txt), 'no railroad notices line at a subway-only board');
      t.check(r.closed && r.closed.includes('H11') && r.closed.includes('H01') && !r.closed.includes('A57') && !r.closed.includes('A55'), `Far Rockaway branch closed; Euclid Av and the Lefferts stretch open (${r.closed})`);
      await p.close2();
    },
  },
  {
    name: 'Subway maps draw the routes running at the hour (the N: Montague tunnel at night only, never 2 Av)',
    async run(h, t) {
      // (Owner, Dec 4, the N's delay map at 5:40 AM: "I also don't think this map is correct".)
      const p = await h.open('tsq.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData, null, { timeout: 30000 });
      const r = await p.evaluate(async () => {
        await loadSubwayShapes();
        const on = (id) => linePaths('N').some((path) => along(path, LL(id)).d < 0.0015);
        const at = (mins) => { nyNow = (off = 0) => ({ day: 'weekday', mins: mins + off * 1440, date: '2026-12-09' }); return { court: on('R28'), bridge: on('Q01'), east96: on('Q05') }; };
        return { noon: at(13 * 60), night: at(2 * 60), must: (nyNow = () => ({ day: 'weekday', mins: 780, date: '2026-12-09' }), linePaths('N', new Set(['R28'])).some((path) => along(path, LL('R28')).d < 0.0015)) };
      });
      t.check(r.noon.bridge && !r.noon.court && !r.noon.east96, `1 PM: over the Manhattan Bridge only (${JSON.stringify(r.noon)})`);
      t.check(r.night.court && !r.night.east96, `2 AM: through the Montague tunnel (${JSON.stringify(r.night)})`);
      t.check(r.must, 'a closure on the late-night route draws it by day too');
      await p.close2();
    },
  },
  {
    name: 'Alert text: "[7X]" is the diamond 7, as in the MTA\'s own alerts',
    async run(h, t) {
      // (Owner, Dec 4: "In Queens, all Manhattan-bound [7] 7X local/express
      // trains": the 7X came out as bare text after the round 7.)
      const p = await h.open('gct.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const box = document.createElement('div');
        box.innerHTML = noticeText('In Queens, all Manhattan-bound [7] [7X] local/express trains stop at 74 St-Broadway');
        const b = [...box.querySelectorAll('.bullet')];
        return { n: b.length, diamond: b.map((x) => x.classList.contains('diamond')), labels: b.map((x) => x.getAttribute('aria-label')), text: box.textContent, lines: bulletsIn('[7] [7X]') };
      });
      t.check(r.n === 2 && !r.diamond[0] && r.diamond[1], `the round 7, then the diamond 7 (${JSON.stringify(r.diamond)})`);
      t.check(!/7X/.test(r.text), `no bare "7X" (${r.text})`);
      t.check(r.labels[1] === '7 express train', `read aloud as "7 express train" (${r.labels[1]})`);
      t.check(JSON.stringify(r.lines) === '["7"]', `the notice's lines are the 7 (${JSON.stringify(r.lines)})`);
      await p.close2();
    },
  },
  {
    name: 'Elevators at a station the MTA names twice: 14 St–8 Av gets its own, not 14 St–6 Av\'s',
    async run(h, t) {
      const p = await h.open('av8.html', { settle: 1500 });
      const r = await p.evaluate(() => ({
        own: eneHere({ station: '14 St', trainno: 'A/C/E/L' }),
        l: eneHere({ station: '8 Av', trainno: 'A/C/E/L' }),
        other: eneHere({ station: '14 St', trainno: 'F/M/L/1/2/3' }),
        names: ENE_NAMES,
      }));
      t.check(r.own && r.l, 'the A C E and L elevators count');
      t.check(!r.other, 'the 14 St–6 Av complex\'s "14 St" elevators don\'t');
      t.check(JSON.stringify(r.names) === '["14 St","8 Av"]', `named as the MTA does (${JSON.stringify(r.names)})`);
      await p.close2();
    },
  },
  {
    name: 'The 6X, 7X and FX are always the diamond, never a "7X" circle (notice headings too)',
    async run(h, t) {
      const p = await h.open('gct.html', { settle: 1500 });
      const r = await p.evaluate(() => ['6X', '7X', 'FX'].map((l) => {
        const d = document.createElement('div'); d.innerHTML = bulletHtml(l, 'tiny');
        const b = d.firstElementChild;
        return { l, diamond: b.classList.contains('diamond'), text: b.textContent, aria: b.getAttribute('aria-label') };
      }).concat([(() => { const d = document.createElement('div'); d.innerHTML = noticeWho({ carrier: 'subway', lines: ['7', '7X'] }); return { who: [...d.children].map((b) => `${b.textContent}${b.classList.contains('diamond') ? '◆' : ''}`).join(' ') }; })()]));
      for (const x of r.slice(0, 3)) t.check(x.diamond && x.text === x.l[0] && !/X/.test(x.aria), `${x.l}: a diamond ${x.l[0]} (${x.text}, ${x.aria})`);
      t.check(r[3].who === '7 7◆', `a notice for the 7 and 7X: the round 7 and the diamond 7 (${r[3].who})`);
      await p.close2();
    },
  },
  {
    name: 'Terminals: the track the next train leaves from, "planned" until the MTA confirms it; not at stations trains pass through',
    async run(h, t) {
      const p = await h.open('fl.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && subwayData.terminals, null, { timeout: 30000 });
      const r = await p.evaluate(() => ({
        planned: trackTag('701', '7', 'S', { track: '1', trackPlanned: true }),
        sure: trackTag('701', '7', 'S', { track: 'M' }),
        lettered: trackTag('E01', 'E', 'N', { track: 'A2' }),
        through: trackTag('710', '7', 'S', { track: '1' }),
        arriving: trackTag('701', '7', 'N', { track: '1' }),
      }));
      t.check(/Track 1/.test(r.planned) && /planned/.test(r.planned) && /trk-tag planned/.test(r.planned), `planned track at Flushing (${r.planned})`);
      t.check(/Middle track/.test(r.sure) && !/planned/.test(r.sure), `confirmed middle track (${r.sure})`);
      t.check(/Track 2/.test(r.lettered), `the E at World Trade Center, track A2 as "Track 2" (${r.lettered})`);
      t.check(!r.through && !r.arriving, 'nothing at 74 St (trains pass through) or for trains ending here');
      await p.close2();
    },
  },
  {
    name: 'Game day at Citi Field: each train\'s track, and the "Special express" pill on expresses the timetable doesn\'t run then',
    async run(h, t) {
      const p = await h.open('cf.html', { settle: 1500 });
      await p.waitForFunction(() => PennFeeds.subwayRules() && PennFeeds.subwayRules().regularRuns && typeof subwayData !== 'undefined' && subwayData && subwayData.terminals, null, { timeout: 30000 });
      const r = await p.evaluate(async () => {
        // (No refreshes until the row is read, and none still loading: a
        // refresh swaps in a new board object, and the trains pinned below
        // would go with the old one. Put back after.)
        window.__realRefresh = refresh;
        refresh = () => Promise.resolve();
        try { await loading; } catch {}
        const sat10pm = Date.UTC(2026, 11, 13, 3, 0) / 1000; // Sat Dec 12, 10 PM
        const wk7am = Date.UTC(2026, 11, 10, 12, 0) / 1000; // Thu Dec 10, 7 AM
        const game = (at) => ({ id: `t${at}`, venue: 'Citi Field', kind: 'baseball', title: 'Mets vs. Test', start: new Date((at - 3 * 3600) * 1000).toISOString() });
        const superX = ['702', '712', '718', '719', '720', '721', '723'];
        const local = ['702', '705', '706', '707', '708', '709', '710', '711', '712', '713', '714'];
        const x7 = ['702', '707', '710', '711', '712', '713', '714', '715', '716', '718', '719'];
        const sp = PennFeeds.specialRun, out = {};
        const real = stationEvents;
        stationEvents = [game(sat10pm), game(wk7am)];
        out.superSat = sp('7', 'S', superX, sat10pm);
        out.localSat = sp('7', 'S', local, sat10pm);
        out.x7Rush = sp('7', 'S', x7, wk7am);
        out.x7Sat = sp('7', 'S', x7, sat10pm);
        out.toFlushing = sp('7', 'N', ['702', '701'], sat10pm);
        stationEvents = [];
        out.noGame = sp('7', 'S', superX, sat10pm);
        out.tagNoGame = trackTag('702', '7', 'S', { track: '1' });
        out.tagSpecial = trackTag('702', '7', 'S', { track: 'M', special: true });
        stationEvents = [game(Date.now() / 1000)];
        out.gameNow = gameOnHere();
        out.tagGame = trackTag('702', '7', 'S', { track: '1', trackPlanned: true });
        const t0 = Date.now() / 1000;
        window.__realSub = board.subway;
        // The real 7 expresses toward Manhattan are left out: the board puts
        // every train of a line, way and service in one row, and the pill
        // follows the row's next train, so a real express due before the
        // special hid it (Dec 12, Saturday: real 7 expresses ran all day,
        // stops skipped for work; CI found no row twice).
        const mock = [...board.subway.filter((g) => !g.special && !(g.route === '7' && g.dir === 'S' && g.svc === 'express')), { route: '7', dir: 'S', svc: 'express', dest: '726', special: true,
          trains: [{ time: t0 + 240, stops: superX.concat(['724', '725', '726']), code: '', track: 'M', special: true }] }];
        // (Pinned too, so a live refresh mid-test can't put the real trains
        // back before the row is read.)
        Object.defineProperty(board, 'subway', { get: () => mock, set: () => {}, configurable: true });
        renderSubway();
        window.__realEvents = real;
        return out;
      });
      // (Redraws can be held a moment, by the scroll gate: wait for the row.)
      let row = { row: '', heading: '', express: '' };
      for (let i = 0; i < 15 && !row.row; i++) {
        await p.waitForTimeout(400);
        row = await p.evaluate(() => {
          const el = [...document.querySelectorAll('#subway .sline')].find((x) => x.querySelector('.spx-pill'));
          return { row: el ? el.innerText.replace(/\s+/g, ' ') : '', heading: document.getElementById('sub-h').innerText, express: el ? el.closest('.svc').querySelector('h4').textContent : '' };
        });
      }
      await p.evaluate(() => {
        Object.defineProperty(board, 'subway', { value: window.__realSub, writable: true, configurable: true, enumerable: true });
        stationEvents = window.__realEvents;
        refresh = window.__realRefresh;
      });
      t.check(r.superSat && r.x7Sat, `after a Saturday night game, the 7 to 61 St-Woodside and the 7X's stops (not run then) are special (${r.superSat}, ${r.x7Sat})`);
      t.check(!r.localSat && !r.x7Rush && !r.toFlushing, `the local, the weekday-morning 7X and the 7 to Flushing are not (${r.localSat}, ${r.x7Rush}, ${r.toFlushing})`);
      t.check(!r.noGame, 'no game, no special');
      t.check(!r.tagNoGame && /Middle track/.test(r.tagSpecial), 'no track at a through station without a game; a special always shows its track');
      t.check(r.gameNow && /Track 1/.test(r.tagGame) && /planned/.test(r.tagGame), `during a game every train shows its track (${r.tagGame.replace(/<[^>]+>/g, '')})`);
      t.check(/Special express/.test(row.row) && /next stop 61 St-Woodside/.test(row.row) && /Middle track/.test(row.row) && row.express === 'Express', `the row: ${row.row} (${row.express})`);
      t.check(/Event today: tracks and platforms/.test(row.heading), `the heading says so (${row.heading})`);
      // The platform each track is reached from (hub.js platforms, Dec 12).
      t.check(/Middle track · island platform/.test(r.tagSpecial) && /Track 1 · side platform/.test(r.tagGame), `the platform with the track (${r.tagSpecial.replace(/<[^>]+>/g, '')}; ${r.tagGame.replace(/<[^>]+>/g, '')})`);
      await p.close2();
    },
  },
  {
    name: 'Special express on the boards the trains run through: Woodside for Citi Field, 125 St for Yankee Stadium',
    async run(h, t) {
      const out = {};
      for (const id of ['wds', 'hlm']) {
        const p = await h.open(`${id}.html`, { settle: 1000 });
        await p.waitForFunction(() => PennFeeds.subwayRules() && PennFeeds.subwayRules().afterVenue, null, { timeout: 30000 });
        out[id] = await p.evaluate(() => {
          const sat10pm = Date.UTC(2026, 11, 13, 3, 0) / 1000; // Sat Dec 12, 10 PM
          const g = (venue) => ({ id: venue, venue, kind: 'baseball', title: 'Test game', start: new Date((sat10pm - 3 * 3600) * 1000).toISOString() });
          const realV = venueEvents, realS = stationEvents;
          const run = (game, route, dir, stops) => { venueEvents = game ? [g(game)] : []; stationEvents = []; return PennFeeds.specialRun(route, dir, stops, sat10pm); };
          const r = HUB.id === 'wds' ? {
            express: run('Citi Field', '7', 'S', ['712', '718', '719', '720', '721', '723', '724', '725', '726']),
            local: run('Citi Field', '7', 'S', ['712', '713', '714', '715', '716', '718', '719', '720', '721', '723']),
            noGame: run(null, '7', 'S', ['712', '718', '719', '720', '721', '723']),
            otherVenue: run('Yankee Stadium', '7', 'S', ['712', '718', '719', '720', '721', '723']),
          } : {
            express: run('Yankee Stadium', '4', 'S', ['621', '631', '635', '640', '418']),
            local: run('Yankee Stadium', '4', 'S', ['621', '626', '629', '631', '635', '640', '418', '419', '420', '423']),
            noGame: run(null, '4', 'S', ['621', '631', '635', '640', '418']),
            otherVenue: run('Citi Field', '4', 'S', ['621', '631', '635', '640', '418']),
          };
          venueEvents = realV; stationEvents = realS;
          return r;
        });
        await p.close2();
      }
      t.check(out.wds.express && !out.wds.local, `Woodside, after a Mets game: the 7 straight to Queensboro Plaza is special, the local isn't (${out.wds.express}, ${out.wds.local})`);
      t.check(!out.wds.noGame && !out.wds.otherVenue, 'no game, or a game at Yankee Stadium: no special 7');
      t.check(out.hlm.express && !out.hlm.local, `125 St, after a Yankees game: a 4 straight to Grand Central is special, the usual express isn't (${out.hlm.express}, ${out.hlm.local})`);
      t.check(!out.hlm.noGame && !out.hlm.otherVenue, 'no game, or a game at Citi Field: no special 4');
    },
  },
  {
    name: 'Game-day railroad trains: "Special train" (not in the timetable) and "Extra stop" at the venue stations and on the boards they run through',
    async run(h, t) {
      const out = {};
      for (const [id, c] of [['cf', 'lirr'], ['index', 'lirr'], ['yst', 'mnr'], ['gct', 'mnr']]) {
        const p = await h.open(`${id}.html`, { settle: 1000 });
        out[id] = await p.evaluate(async (c) => {
          await loadTT(c);
          const tt = ttOf(c);
          const venue = c === 'mnr' ? { code: '0YS', stop: '622', at: 'Yankee Stadium', other: 'Citi Field' } : { code: 'SSM', stop: '199', at: 'Citi Field', other: 'Yankee Stadium' };
          // A day the timetable has, and two of its trains that day: one that stops at the venue, one that doesn't.
          const day = Object.keys(tt.dates).sort()[2];
          const nums = [...ttTrainsOn(c, day)];
          const stopsThere = nums.find(([, at]) => at.has(venue.stop))[0];
          const not = nums.find(([, at]) => !at.has(venue.stop))[0];
          const nowS = Date.now() / 1000;
          const runDate = `${day.slice(0, 4)}-${day.slice(4, 6)}-${day.slice(6)}`;
          const here = (HUB.lirrCode === venue.code || HUB.mnrCode === venue.code);
          // On a board the trains run through, the venue station is one of the train's stops.
          const row = (train) => ({ id: `t${train}`, carrier: c, train, runDate, sched: nowS, time: nowS, tone: 'ok', place: 'Far End',
            via: here ? ['A'] : ['A', 'The Venue Station'], viaCodes: here ? ['XA'] : ['XA', venue.code], stopCodes: here ? ['XA', 'XZ'] : ['XA', venue.code, 'XZ'] });
          const realV = venueEvents, realS = stationEvents;
          const game = (v) => { venueEvents = v ? [{ id: v, venue: v, kind: 'baseball', title: 'Test game', start: new Date((nowS - 3600) * 1000).toISOString() }] : []; stationEvents = []; };
          const res = {};
          game(venue.at);
          res.extra = railSpecialHtml(row('98761'));
          res.regular = railSpecialHtml(row(stopsThere));
          res.extraStop = railSpecialHtml(row(not));
          res.offDay = railSpecialHtml({ ...row('98761'), runDate: '2031-01-01' });
          res.departed = railSpecialHtml({ ...row('98761'), tone: 'departed' });
          res.elsewhere = railSpecialHtml({ ...row('98761'), stopCodes: ['XA', 'XZ'] });
          game(venue.other);
          res.otherVenue = railSpecialHtml(row('98761'));
          game(null);
          res.noGame = railSpecialHtml(row('98761'));
          venueEvents = realV; stationEvents = realS;
          res.here = here;
          res.attrs = railAttrsHtml({ attrs: ['HOLIDAY_LIGHTS'], tone: 'ok' });
          return res;
        }, c);
        await p.close2();
      }
      for (const [id, o] of Object.entries(out)) {
        const name = o.here ? '' : ' · The Venue Station';
        t.check(o.extra.includes(`Special train${name}<`) && o.extra.includes('spx-pill'), `${id}: a train not in the timetable during a game: ${o.extra}`);
        t.check(o.regular === '', `${id}: a timetable train that stops there: nothing (${o.regular})`);
        t.check(o.extraStop.includes(o.here ? 'Extra stop<' : 'Extra stop: The Venue Station<'), `${id}: a timetable train that doesn't stop there by the timetable: ${o.extraStop}`);
        t.check(!o.offDay && !o.departed && !o.otherVenue && !o.noGame, `${id}: a day the timetable doesn't have, a departed train, a game at the other venue, no game: nothing`);
        t.check(o.here || !o.elsewhere, `${id}: a train that doesn't stop at the venue: nothing (${o.elsewhere})`);
        t.check(/>Holiday lights</.test(o.attrs), `${id}: TrainTime's label, as sent (${o.attrs})`);
      }
    },
  },
  {
    name: 'Late-night pills: weekend trips the timetable lacks, lines that stop here only at night, and the heading tag where no line switches',
    async run(h, t) {
      const p = await h.open('st23.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && subwayData.night && subwayData.nightGaps, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const sat233 = Date.UTC(2026, 11, 5, 7, 33) / 1000; // Sat Dec 5, 2:33 AM
        const sat2pm = Date.UTC(2026, 11, 5, 19, 0) / 1000;
        const w = subwayData.night.D18.F.N.saturday;
        const nearEnd = Date.UTC(2026, 11, 5, 5, 0) / 1000 + (w.to - 10) * 60; // 10 min before the night ends
        const out = {
          rerouted: lateNightTrain('D18', 'F', 'N', sat233, '011600'),
          dayUnknown: lateNightTrain('D18', 'F', 'N', sat2pm, '099999'),
          edgeUnknown: lateNightTrain('D18', 'F', 'N', nearEnd, '099999'),
          two59: lateNightTrain('125', '2', 'S', sat233, '099999'),
          four: lateNightTrain('639', '4', 'N', sat233),
          nCortlandt: lateNightTrain('R25', 'N', 'S', sat233),
          twoDay: lateNightTrain('125', '2', 'S', sat2pm),
          // Across midnight: Saturday's 11:23 PM F (140300) at 23 St at 12:08 AM Sunday
          // is a day train (12 min apart), not Sunday night's 11:23 PM train.
          satLate: lateNightTrain('D18', 'F', 'S', Date.UTC(2026, 11, 6, 5, 8) / 1000, '140300'),
          // Friday night: Friday's 12:34 AM F has the pill, so does Saturday's first, at 12:47 AM.
          friLast: lateNightTrain('D18', 'F', 'S', Date.UTC(2026, 11, 5, 5, 34) / 1000, '142500'),
          satFirst: lateNightTrain('D18', 'F', 'S', Date.UTC(2026, 11, 5, 5, 47) / 1000, '000300'),
          // The Z runs only in the rush hours: never late night.
          zRush: lateNightTrain('M20', 'Z', 'S', Date.UTC(2026, 11, 7, 13, 4) / 1000),
        };
        const realNow = Date.now, realSubway = board.subway;
        Date.now = () => sat233 * 1000 - 60000;
        board.subway = [{ route: 'F', dir: 'N', svc: 'local', trains: [{ time: sat233, code: '011600', stops: ['D18'] }] },
          { route: 'F', dir: 'S', svc: 'local', trains: [{ time: sat233 + 120, code: '011950', stops: ['D18'] }] }];
        try { renderSubwayTags([]); out.allNight = document.getElementById('subway').classList.contains('all-night'); } finally { Date.now = realNow; board.subway = realSubway; }
        return out;
      });
      t.check(r.rerouted, 'the 2:33 AM uptown F at 23 St on a trip the timetable lacks (011600, rerouted this weekend): late night');
      t.check(!r.dayUnknown && !r.edgeUnknown, `an unknown trip at 2 PM, or 10 min before the night ends: not late night (${r.dayUnknown}, ${r.edgeUnknown})`);
      t.check(r.two59 && r.four && r.nCortlandt, `lines that stop here only late nights (2 at 59 St, 4 at Canal, N at Cortlandt): late night (${r.two59}, ${r.four}, ${r.nCortlandt})`);
      t.check(!r.twoDay, 'a 2 at 59 St at 2 PM (a reroute): not late night');
      t.check(!r.satLate, 'a trip that set off before midnight is matched to last night, not the next (23 St, 12:08 AM Sunday)');
      t.check(r.friLast && r.satFirst, `Friday night into Saturday's timetable keeps the pill (${r.friLast}, ${r.satFirst})`);
      t.check(!r.zRush, 'the Z (rush hours only) at 8:04 AM Monday: not late night');
      t.check(r.allNight, 'a board with no switching line (23 St) shows "Late-night service" when every line is on late nights');
      await p.close2();
    },
  },
  {
    name: 'The A running local for a suspended C opens the C map, which says the A stops at those stations; tabs for the notices sharing it',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && subwayData.routes, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const cIds = subwayData.routes.C.normal.filter((id) => subwayData.stops[id]);
        const c = { id: 'tC', carrier: 'subway', type: 'Planned - Suspended', lines: ['C'], text: '[C] is suspended - take [A][F]', desc: '[A] runs local in both directions between 168 St and Canal St all weekend.', affected: { C: cIds } };
        const a = { id: 'tA', carrier: 'subway', type: 'Planned - Express to Local', lines: ['A'], text: '[A] runs local in both directions between 168 St, Manhattan and Euclid Av, Brooklyn', desc: 'Note: [C] service is suspended during this time.', affected: { A: cIds } };
        const lone = { ...a, id: 'tA2', desc: 'Schedule reminder: Late night [A] also runs local.' };
        const aIds = subwayData.routes.A.normal.filter((id) => subwayData.stops[id]);
        const north = { id: 'tAN', carrier: 'subway', type: 'Planned - Part Suspended', lines: ['A'], text: 'In Upper Manhattan, no [A] between 168 St and 207 St', desc: 'Notes: [A] runs local. [C] service is suspended during this time.', affected: { A: aIds.slice(0, 5) } };
        const other = { id: 'tF', carrier: 'subway', type: 'Planned - Suspended', lines: ['F'], text: '[F] is suspended', desc: '', affected: { F: subwayData.routes.F.normal.filter((id) => subwayData.stops[id]) } };
        // (Only these notices: this weekend's real ones, later in the weekend
        // (wkExtras), would join the tabs. Dec 12, the C's planned work did.)
        const real = board.notices.subway, realWk = wkExtras;
        board.notices.subway = [c, a, lone, north, other];
        wkExtras = [];
        try {
          const m = mapNotice(a), m2 = mapNotice(lone);
          const cm = changeModels().find((x) => x.n.id === 'tC');
          const tabs = (id) => { const d = document.createElement('div'); d.innerHTML = mapTabsHtml(id); return [...d.querySelectorAll('[data-tab]')].map((b) => `${b.dataset.tab}${b.getAttribute('aria-selected') === 'true' ? '*' : ''}`).join(' '); };
          return { linked: m && m.n.id, lone: !!m2, stand: standIns(cm).map((x) => x.id), tabsC: tabs('tC'), tabsN: tabs('tAN'), tabsF: tabs('tF') };
        } finally { board.notices.subway = real; wkExtras = realWk; }
      });
      t.check(r.linked === 'tC', `the A's notice opens the C's map (${r.linked})`);
      t.check(!r.lone, 'an A notice that names no suspended line has no map');
      t.check(JSON.stringify(r.stand) === '["tA"]', `the C map lists the A running local (${JSON.stringify(r.stand)})`);
      t.check(r.tabsC === 'tC* tA tAN' && r.tabsN === 'tC tA tAN*', `one tab per notice sharing the map, the open one picked (${r.tabsC} | ${r.tabsN})`);
      t.check(r.tabsF === '', `an unrelated notice gets no tabs (${r.tabsF})`);
      await p.close2();
    },
  },
  {
    name: 'Skipped stops: only the stops the headline names; an express run\'s ends and its named stops are stops',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && subwayData.routes, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const ids = (route, names) => subwayData.routes[route].normal.filter((id) => subwayData.stops[id] && names.includes(stationName(id)));
        const six = ['Hunts Point Av', 'Whitlock Av', 'Elder Av', 'Parkchester', 'Castle Hill Av', 'Pelham Bay Park'];
        const bronx = { id: 's6', carrier: 'subway', type: 'Planned - Stops Skipped', lines: ['6'], text: 'In the Bronx, Pelham Bay Park-bound [6] runs express from Hunts Point Av to Pelham Bay Park', desc: 'Trains stop at Parkchester and board from the Manhattan-bound platform.', affected: { 6: ids('6', six) } };
        const seven = { id: 's7', carrier: 'subway', type: 'Planned - Stops Skipped', lines: ['7'], text: 'In Queens, Flushing-bound [7] skips 52 St and 69 St. All trains at Woodside-61 St board from the Manhattan-bound platform', desc: '', affected: { 7: ids('7', ['52 St', '61 St-Woodside', '69 St']) } };
        const name = (n) => [...changeModel(n).closed].map(stationName).sort().join(', ');
        return { bronx: name(bronx), seven: name(seven) };
      });
      t.check(r.bronx === 'Castle Hill Av, Elder Av, Whitlock Av', `the 6 stops at Hunts Point Av, Parkchester and Pelham Bay Park (skipped: ${r.bronx})`);
      t.check(r.seven === '52 St, 69 St', `the 7 skips only 52 St and 69 St, not Woodside (${r.seven})`);
      await p.close2();
    },
  },
  {
    name: 'Express further on: the 4 and A to Brooklyn from Fulton St are express; the E and a 6 skipping stops are not',
    async run(h, t) {
      const p = await h.open('wtc.html', { settle: 1500 });
      const r = await p.evaluate(() => {
        const at = (route, stops) => { const x = window.PennFeeds.expressAfter(route, stops); return x ? stationName(x) : '-'; };
        return {
          four: at('4', ['418', '419', '420', '423', '234', '235', '239', '250']),
          a: at('A', ['A38', 'A40', 'A41', 'A42', 'A46', 'A48', 'A51']),
          aLocal: at('A', ['A38', 'A40', 'A41', 'A42', 'A43', 'A44', 'A45']),
          six: at('6', ['634', '633', '632', '631', '629', '626', '621']),
          e: at('E', ['E01', 'A36', 'A34', 'A33', 'A32', 'A31', 'A30', 'A28']),
          late4: at('4', ['418', '419', '420', '423', '234', '235', '236', '237']),
        };
      });
      t.check(r.four === 'Atlantic Av-Barclays Ctr', `the 4 to Utica Av: express after Atlantic Av (${r.four})`);
      t.check(r.a === 'Hoyt-Schermerhorn Sts', `the A to Brooklyn: express after Hoyt-Schermerhorn (${r.a})`);
      t.check(r.aLocal === '-' && r.late4 === '-', `the A running local and the late-night 4 stay local (${r.aLocal}, ${r.late4})`);
      t.check(r.six === '-', `a 6 skipping 51 St and 68 St for planned work isn't express (${r.six})`);
      t.check(r.e === '-', `the E from World Trade Center is local (${r.e})`);
      await p.close2();
    },
  },
  {
    name: 'One official start and end of late nights per line: a train is late night at every station it passes, or at none',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && subwayData.night, null, { timeout: 30000 });
      const r = await p.evaluate(async () => {
        const times = (await (await fetch('subway-times.json')).json()).penn;
        const by = {};
        for (const [stn, lines] of Object.entries(subwayData.night)) for (const [line, dirs] of Object.entries(lines)) for (const [dir, days] of Object.entries(dirs)) for (const [day, w] of Object.entries(days)) {
          const all = String((((times[stn] || {})[line] || {})[dir] || {})[day] || '').split(',').filter(Boolean).map((x) => x.split(':')[0]);
          (by[`${line} ${dir} ${day}`] = by[`${line} ${dir} ${day}`] || []).push({ stn, night: new Set(w.trips), all: new Set(all) });
        }
        const bad = [];
        for (const [k, sts] of Object.entries(by)) for (let i = 0; i < sts.length; i++) for (let j = i + 1; j < sts.length; j++) {
          const c = [...sts[i].all].find((x) => sts[j].all.has(x) && sts[i].night.has(x) !== sts[j].night.has(x));
          if (c) { bad.push(`${k}: trip ${c} at ${sts[i].stn}/${sts[j].stn}`); break; }
        }
        return { n: Object.keys(by).length, bad };
      });
      t.check(r.n > 50 && r.bad.length === 0, `every line switches on the same trains at every station (${r.n} line/direction/days; ${r.bad.slice(0, 3).join('; ') || 'none differ'})`);
      await p.close2();
    },
  },
  {
    name: 'Weekend pills on each train only at a late-night change-over, not because of advisory pills',
    async run(h, t) {
      const p = await h.open('wtc.html', { settle: 1500 });
      await p.waitForFunction(() => document.querySelector('#subway section.stn'), null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const sub = document.getElementById('subway');
        // An advisory pill on a row, as on a weekend with planned work.
        const row = sub.querySelector('section.stn');
        const pill = document.createElement('span'); pill.className = 'late-pill info-pill'; pill.textContent = 'Reduced service'; row.appendChild(pill);
        const night = !!sub.querySelector('.ln-pill');
        renderSubway();
        return { night, nosp: sub.classList.contains('no-sp'), info: !!sub.querySelector('.info-pill') };
      });
      if (r.night) t.check(true, '(late-night pills on the board right now: a change-over, nothing to check)');
      else t.check(r.nosp, `with no late-night pill, weekend/holiday pills are hidden on the trains (no-sp: ${r.nosp}, advisory pills: ${r.info})`);
      await p.close2();
    },
  },
  {
    // Dec 25, 12:37 AM: NJ Transit's 3888 and Metro-North's 596, on Thursday's
    // timetable, said "Holiday schedule" beside the 7803, on Friday's.
    name: 'Railroads on the night into a holiday and out of it: each train by the day whose timetable has it; last night\'s trains in "other options"',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 800 });
      await p.clock.setFixedTime(Date.parse('2026-12-25T00:37:00-05:00'));
      const r = await p.evaluate(async () => {
        const at = (s) => Date.parse(`${s}:00-05:00`) / 1000;
        const row = (carrier, train, when, runDate = '') => ({ carrier, train, sched: at(when), time: at(when), tone: 'ok', runDate });
        const pill = (...a) => /Holiday schedule/.test(railHolidayHtml(row(...a)));
        const tt = (trips) => ({ penn: 'NY', stops: ['NY', 'TR'], names: {}, ll: {}, svc: ['wk', 'hol', 'hol a day earlier'], dates: { 20261224: [0, 2], 20261225: [1, 2], 20261226: [1] }, trips });
        const was = [njtTT, mnrTT, ttAsked.njt, view];
        ttDayTrains.clear();
        view = 'departures';
        const out = {};
        try {
          njtTT = tt([['NEC', 'New York Penn Station', '3888', 0, [1, 1403, 0, 1495]], ['MNE', 'Dover', '6603', 0, [0, 1496, 1, 1590]], ['NEC', 'Trenton', '7803', 1, [0, 1483, 1, 1579]], ['NEC', 'Trenton', '7813', 1, [0, 310, 1, 401]], ['NEC', 'Trenton', '7811', 1, [0, 275, 1, 366]], ['NEC', 'Trenton', '7805', 2, [0, 1522, 1, 1624]]]);
          mnrTT = tt([['2', 'Grand Central', '0596', 0, [1, 1450, 0, 1511]], ['2', 'Grand Central', '6596', 1, [1, 1450, 0, 1511]]]);
          out.into = [pill('njt', '3888', '2026-12-25T00:35'), pill('njt', '6603', '2026-12-25T00:56'), pill('mnr', '596', '2026-12-25T01:00', '2026-12-25'), pill('lirr', '1000', '2026-12-25T00:20', '2026-12-24')];
          out.on = [pill('njt', '7803', '2026-12-25T00:43'), pill('njt', '7805', '2026-12-25T01:22'), pill('lirr', '6102', '2026-12-25T00:39', '2026-12-25'), pill('njt', '7811', '2026-12-25T04:35'), pill('njt', '7813', '2026-12-25T05:10'), pill('mnr', '6596', '2026-12-26T01:00', '2026-12-26')];
          out.after = [pill('njt', '7803', '2026-12-26T00:43'), pill('njt', '7811', '2026-12-26T04:35'), pill('njt', '7813', '2026-12-26T05:10'), pill('mnr', '6596', '2026-12-27T01:00', '2026-12-27'), pill('njt', '9999', '2026-12-25T00:50')];
          // "Other options" for a delayed train just after midnight.
          out.near = ttTripsNear(njtTT).map((x) => `${x.train} ${clock(x.calls[0][1]).hm}`);
          // The timetable not here yet: no pill, and it's asked for.
          njtTT = undefined; ttAsked.njt = false; ttDayTrains.clear();
          out.wait = [pill('njt', '7803', '2026-12-25T00:43'), ttAsked.njt, pill('njt', '7813', '2026-12-25T05:10')];
        } finally { [njtTT, mnrTT, ttAsked.njt, view] = was; ttDayTrains.clear(); }
        return out;
      });
      t.check(r.into.join() === 'false,false,false,false', `12:35 to 1 AM on Christmas, Thursday's trains: no holiday pill (NJ Transit 3888 and 6603, Metro-North 596 though dated the 25th, the LIRR by its own date: ${r.into})`);
      t.check(r.on.join() === 'true,true,true,true,true,true', `the holiday's own, from NJ Transit's 12:43 and 1:22 AM (the 7805, on both nights in its file), and Metro-North's late trains after midnight the next night (${r.on})`);
      t.check(r.after.join() === 'false,false,false,false,false', `not NJ Transit's after midnight the next night (Saturday's) or the next morning's, nor a train in neither day's timetable (${r.after})`);
      t.check(['3888 11:23', '6603 12:56', '7805 1:22', '7811 4:35', '7813 5:10'].every((x) => r.near.includes(x)), `other options at 12:37 AM: last night's trains still to come too (${r.near.join(', ')})`);
      t.check(r.wait.join() === 'false,true,true', `no pill while the timetable loads, only where it's needed (${r.wait})`);
      await p.close2();
    },
  },
  {
    // NJ Transit's file has the 7805 (Penn to Trenton, 1:22 AM on Saturdays and
    // holidays) a day late: Friday nights had no 1:22, Sunday nights two.
    name: 'NJ Transit\'s timetable: trains after midnight on the right night (the weekly build)',
    async run(h, t) {
      const root = require('path').join(__dirname, '..');
      const doc = { svc: ['a', 'b', 'c'], dates: { 20261224: [2], 20261225: [1, 2], 20261226: [1, 2], 20261227: [0, 1, 2], 20261228: [0, 2], 20261229: [0, 2] },
        trips: [['NEC', 'Trenton', '3805', 0, [0, 1522, 1, 1624]], ['NEC', 'Trenton', '7805', 1, [0, 1522, 1, 1624]], ['NEC', 'Trenton', '7803', 1, [0, 1483, 1, 1579]], ['NEC', 'Trenton', '3861', 2, [0, 993, 1, 1080]], ['NEC', 'Trenton', '3947', 2, [0, 993, 1, 1075]], ['MNE', 'Dover', '6601', 2, [0, 1442, 2, 1530]], ['MNE', 'Dover', '6901', 2, [0, 1442, 2, 1530]]] };
      const py = 'import importlib.util,json,sys\ns=importlib.util.spec_from_file_location("b",sys.argv[1]);m=importlib.util.module_from_spec(s);sys.dont_write_bytecode=True;s.loader.exec_module(m)\nd=json.load(sys.stdin);print(json.dumps([m.fix_nights(d),d]))';
      const [moved, d] = JSON.parse(require('child_process').execFileSync('python3', ['-c', py, `${root}/scripts/build-njt-timetable.py`], { input: JSON.stringify(doc) }));
      const nights = (n) => { const s = d.trips.find((x) => x[2] === n)[3]; return Object.keys(d.dates).filter((k) => d.dates[k].includes(s)).map((k) => k.slice(4)).join(); };
      t.check(moved.join() === '7805' && nights('7805') === '1224,1225,1226' && nights('3805') === '1227,1228,1229', `the 7805 a night earlier, the 3805 as it was (${moved}; ${nights('7805')}; ${nights('3805')})`);
      t.check(nights('7803') === '1225,1226,1227' && nights('6901') === '1224,1225,1226,1227,1228,1229', `nothing else moved: not two trains by day, nor a pair moving wouldn't clear (${nights('7803')}; ${nights('6901')})`);
      const tt = JSON.parse(require('fs').readFileSync(`${root}/docs/njt-timetable.json`, 'utf8')), at = new Map(), twice = [];
      for (const [day, on] of Object.entries(tt.dates)) for (const x of tt.trips) {
        if (x[4][1] < 1440 || !on.includes(x[3])) continue;
        const k = `${day}|${x[0]}|${x[4][0]}|${x[4][x[4].length - 2]}|${x[4][1]}`;
        if (at.has(k) && at.get(k) !== x[2]) twice.push(`${k} ${at.get(k)}+${x[2]}`);
        at.set(k, x[2]);
      }
      t.check(at.size > 100 && !twice.length, `the page's own file: no two trains the same minute of a night on one line (${at.size} checked${twice.length ? `; ${twice.slice(0, 3)}` : ''})`);
    },
  },
  {
    // Dec 25 (owner: "make sure the holiday transition and reroute notices are
    // loaded with maps"): at 11:48 PM on the 24th, trains due after midnight said
    // "Holiday schedule", and at 12:01 AM the boards said "Holiday service",
    // hours before Christmas Day's first trains.
    name: 'Holidays: pills and the heading tag from 4 AM to 4 AM, the schedule by the MTA\'s own notice, its label by its words',
    async run(h, t) {
      const p = await h.open('hsq.html', { settle: 500 });
      const r = await p.evaluate(() => {
        const kind = (s) => { const x = specialPills(Date.parse(s) / 1000, false); return /Holiday schedule/.test(x) ? 'holiday' : /Weekend schedule/.test(x) ? 'weekend' : '-'; };
        const real = board.notices.subway;
        const n = (text, type, on = true) => ({ id: 'tH', carrier: 'subway', type, lines: ['F'], text, desc: '', activeNow: on, periods: [], affected: {}, where: [] });
        const say = (...ns) => { board.notices.subway = ns; const x = scheduleNotice(); return x ? `${x.day}${x.holiday ? ' holiday' : ''}` : '-'; };
        const out = {};
        try {
          board.notices.subway = [];
          out.kinds = ['2026-12-24T23:50', '2026-12-25T00:30', '2026-12-25T03:59', '2026-12-25T04:00', '2026-12-25T23:50', '2026-12-26T00:30', '2026-12-26T04:00', '2026-12-29T12:00', '2027-01-01T00:10', '2027-01-01T12:00'].map((x) => kind(`${x}:00-05:00`));
          out.said = [say(n("Subways operate on a Sunday Schedule for Christmas Day", 'Sunday Schedule')), say(n('[SIR] Staten Island Railway runs on a Sunday schedule for Christmas Day', 'Sunday Schedule')),
            say(n('Subways operate on a Saturday Schedule for Presidents’ Day', 'Saturday Schedule')), say(n("Subways operate on a Sunday Schedule for New Year's Day", 'Sunday Schedule', false)), say(n('Ride the Holiday Nostalgia Train on Saturdays', 'Extra Service')),
            say({ ...n("Subways operate on a Sunday Schedule for Christmas Day", 'Sunday Schedule'), periods: [[Date.now() / 1000 - 90000, Date.now() / 1000 - 3600]] })]; // (over an hour ago, on a board that couldn't refresh)
        } finally { board.notices.subway = real; }
        const alert = (text, type) => ({ id: type, alert: { header_text: { translation: [{ language: 'en', text }] }, informed_entity: [{ route_id: 'SI' }], active_period: [], 'transit_realtime.mercury_alert': { alert_type: type } } });
        out.types = PennFeeds.parseAlerts({ entity: [alert('[SIR] Staten Island Railway runs on a Sunday schedule for Christmas Day', 'Saturday Schedule'), alert('Subways operate on a Saturday Schedule', 'Saturday Schedule')] }, () => true).map((x) => x.type);
        const who = (lines) => { const d = document.createElement('div'); d.innerHTML = noticeWho({ carrier: 'subway', lines }); return d.textContent.trim(); };
        out.who = [who('1234567ACDEFGJLMNQR'.split('')), who(['F', 'M'])];
        return out;
      });
      t.check(r.kinds.join() === '-,-,-,holiday,holiday,holiday,weekend,-,-,holiday', `trains' pills across Christmas and New Year's (${r.kinds.join(', ')})`);
      t.check(r.said.join() === 'sunday holiday,sunday holiday,saturday holiday,-,-,-', `the MTA's notice read: the subway's, the railway's, another holiday's; not one still to start or already over, nor the Nostalgia Train (${r.said.join(', ')})`);
      t.check(r.types.join() === 'Sunday Schedule,Saturday Schedule', `a "Saturday Schedule" that says Sunday is labeled Sunday (${r.types.join(', ')})`);
      t.check(r.who[0] === 'Subway' && r.who[1] === 'FM', `a notice about every line isn't marked 1, 2, 3 and 4 (${r.who.join(' | ')})`);
      const tags = [];
      // (By the calendar alone: today's own notices would be read as that day's.)
      await p.evaluate(() => { board.notices.subway = []; });
      for (const [at, states] of [['2026-12-25T00:30', ['night', 'day']], ['2026-12-25T07:30', ['night', 'morning']], ['2026-12-25T10:00', ['day', 'day']], ['2026-12-26T00:30', ['night', 'started']], ['2026-12-26T02:30', ['night', 'night']], ['2026-12-26T10:00', ['day', 'day']]]) {
        await p.clock.setFixedTime(Date.parse(`${at}:00-05:00`));
        tags.push(await p.evaluate((st) => { renderSubwayTags(st.map((phase) => ({ phase }))); return [...document.querySelectorAll('#sub-h .tag:not(.wx):not(.game)')].map((x) => (x.textContent.match(/Late-night|Holiday|Weekend/) || [''])[0]).join('+') || '-'; }, states));
      }
      t.check(tags.join() === '-,Late-night+Holiday,Holiday,Late-night+Holiday,Late-night,Weekend', `the heading: nothing at 12:30 AM on Christmas; both tags at each change-over; Holiday by day; Weekend on Saturday (${tags.join(', ')})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Dec 25: M34-SBS and M34A-SBS were detoured outside Penn, each notice with
    // the MTA's map of the detour, and the boards left the maps out.
    name: 'Bus alerts on the boards carry the MTA\'s own map of a detour; other links in a notice aren\'t taken for one',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1500 });
      const r = await p.evaluate(() => {
        const a = (html) => ({ header_text: { translation: [{ language: 'en', text: 'x' }] }, description_text: { translation: [{ language: 'en', text: 'x' }, { language: 'en-html', text: html }] } });
        const maps = ['<p><a href="https://alerts.files.mta.info/M34sbs  -1-.png">View a map of the detour.</a></p>', '<a href="https://files.mta.info/s3fs-public/2026-06/BxM1.png?VersionId=K">map</a>', '<a href="https://www.mta.info/image/219711">See a map of the detoured route.</a>',
          '<a href="https://www.mta.info/image/219711">See the notice</a>', '<a href="https://www.timessquarenyc.org/nye/nye-landing">New Year\'s Eve in Times Square</a>', '<a href="https://www.mta.info/">website</a>', '<a href="http://alerts.files.mta.info/a.png">map</a>'].map((x) => wtNoteMap(a(x)));
        const real = busAlerts, now = Date.now() / 1000;
        busAlerts = [{ id: 't1', mine: ['M34-SBS'], start: now - 60, end: Infinity, head: 'M34-SBS buses are detoured', desc: 'View a map of the detour.', map: maps[0], detour: true }, { id: 't2', mine: ['M20'], start: now - 60, end: Infinity, head: 'M20 buses are delayed', desc: '', map: '', detour: false }];
        const d = document.createElement('div');
        d.innerHTML = busAlertsHtml();
        const links = [...d.querySelectorAll('a.wt-note-map')].map((x) => `${x.childNodes[0].textContent} ${x.href} ${x.target} ${x.rel}`), says = [...d.querySelectorAll('.bus-al-h small')].map((x) => / · detour map$/.test(x.textContent));
        // The row's own "Service change" pill, opened.
        openDrops.add('tBus');
        const drop = pills(dropPill('tBus', 'Service change', 'warn', [{ id: 'bus-t1', text: 'M34-SBS buses are detoured', desc: '', map: maps[0], detour: true, periods: [[now - 60, Infinity]] }]));
        openDrops.delete('tBus'); busAlerts = real;
        return { maps, links, says, drop: /class="wt-note-map" href="https:\/\/alerts\.files\.mta\.info\/M34sbs/.test(drop) };
      });
      t.check(r.maps[0] === 'https://alerts.files.mta.info/M34sbs%20%20-1-.png' && /BxM1\.png\?VersionId=K$/.test(r.maps[1]) && r.maps[2] === 'https://www.mta.info/image/219711', `the MTA's pictures, and its own page for one (${r.maps.slice(0, 3).join(' | ')})`);
      t.check(r.maps.slice(3).every((x) => x === ''), `not its other links, another site's, or one not over https (${r.maps.slice(3).join('|')})`);
      t.check(r.links.length === 1 && /^Detour map \(MTA\) https:\/\/alerts\.files\.mta\.info\/\S+ _blank noopener$/.test(r.links[0]) && r.says.join() === 'true,false', `the detoured route's alert has the link and says so before it's opened (${r.links.join(' | ')}; ${r.says})`);
      t.check(r.drop, 'and in the row\'s "Service change" pill');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Dec 25 (owner: "Yes for sure"): the warning Where to has, on the board.
    name: 'Port Authority: on a holiday, buses of companies whose timetables list ordinary days say they may not run',
    async run(h, t) {
      const p = await h.open('pabt.html', { settle: 1500 });
      const r = await p.evaluate(async () => {
        const T = Date.parse('2026-12-25T15:00:00Z') / 1000;
        const row = (co, k) => ({ id: `t-${co}-${k}`, carrier: 'bus', bus: true, group: 'commuter', co, svcDay: new Date((T + k * 86400) * 1000).toISOString().slice(0, 10), plate: co, plateClass: 'p-commuter', time: Date.now() / 1000 + 1200, leaves: Date.now() / 1000 + 1200, place: 'Test', meta: co, track: '', status: 'Scheduled', tone: 'ok' });
        const real = wtCoachTT, deps = board.departures;
        // (As where.test.js: A and D ignore holidays, B runs its Sunday buses, C none.)
        wtCoachTT = { cos: ['Test A', 'Test B', 'Test C', 'Test D'], trips: [['', '', '1', 0, [], 0], ['', '', '2', 1, [], 1], ['', '', '3', 2, [], 1], ['', '', '4', 3, [], 2], ['', '', '5', 4, [], 3]], dates: { 20261225: [0, 2, 4], 20270101: [0, 2, 4], 20270108: [0, 1, 3, 4] } };
        try {
          const rows = [row('Test A', 0), row('Test B', 0), row('Test A', -1), row('Test D', 0), { ...row('', 0), co: undefined, carrier: 'njtbus' }];
          const said = rows.map((x) => /Holiday: may not run/.test(rowHtml(x)));
          board.departures = rows; const note = coHolidayNote(); renderNotices(); await new Promise((k) => setTimeout(k, 400)); /* (redraws wait for the scroll guard) */ const shown = document.getElementById('notices').textContent.includes('Test A and Test D');
          board.departures = rows.slice(0, 1); const one = coHolidayNote();
          board.departures = rows.slice(1, 3); const none = coHolidayNote();
          return { said, note, shown, one, none };
        } finally { wtCoachTT = real; board.departures = deps; renderNotices(); }
      });
      t.check(r.said.join() === 'true,false,false,true,false', `only those companies' buses, only on the holiday (${r.said})`);
      t.check(/the timetables from Test A and Test D list ordinary Friday buses, so the ones below may not run\. Check with the company/.test(r.note) && r.shown, `one note above the list names them (${r.note})`);
      t.check(/the timetable from Test A lists ordinary Friday buses/.test(r.one) && r.none === '', `one company; no note when none is listed (${r.one})`);
      const rows = await p.evaluate(() => { const p2 = {}; const t0 = PennFeeds.now(); new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).formatToParts(new Date(t0 * 1000)).forEach((x) => { p2[x.type] = x.value; }); const day = `${p2.year}-${p2.month}-${p2.day}`, mins = Math.round((t0 - PennFeeds.nyToEpoch(+p2.year, +p2.month, +p2.day, 0, 0, 0)) / 60) + 5; const x = PennFeeds.busTerminalRows([], { days: { [day.replace(/-/g, '')]: [0] }, trips: [['ShortLine', '17M', 'Newburgh', '405', mins]], kinds: {} })[0]; return [x.co, x.svcDay === day]; });
      t.check(rows.join() === 'ShortLine,true', `a row carries its company and its timetable's day (${rows})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Rerouted "via [C]": the F map lists the C stations it stops at, under the C signs; Jay St is open',
    async run(h, t) {
      const p = await h.open('av6.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && subwayData.routes, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const ids = subwayData.routes.F.normal.filter((id) => subwayData.stops[id]);
        const from = ids.indexOf('A41');
        const n = { id: 'tFr', carrier: 'subway', type: 'Planned - Reroute', lines: ['F'], text: 'In Brooklyn, [F] trains are rerouted in both directions via [C] between Jay St-MetroTech and Euclid Av, the last stop', desc: '', affected: { F: ids.slice(from) } };
        const m = changeModel(n);
        const d = document.createElement('div'); d.innerHTML = changeZoomList(m);
        const chips = [...d.querySelectorAll('.zchip')].map((b) => `${b.querySelector('span').textContent}: ${b.querySelector('small') ? b.querySelector('small').textContent : ''}`);
        return { via: m.via, jay: m.closed.has('A41'), chips };
      });
      t.check(r.via.length === 1 && r.via[0].line === 'C' && r.via[0].from === 'A41' && r.via[0].to === 'A55', `the temporary route is read: via the C, Jay St to Euclid Av (${JSON.stringify(r.via)})`);
      t.check(!r.jay, 'Jay St-MetroTech is not "No trains"');
      t.check(r.chips.includes('Hoyt-Schermerhorn Sts: F trains stop here · follow the C signs') && r.chips.includes('Euclid Av: F trains end here · follow the C signs'), `the C stations listed (${r.chips.slice(0, 4).join(' | ')} …)`);
      t.check(r.chips.includes('Bergen St: No trains'), 'the F stations it misses still say No trains');
      await p.close2();
    },
  },
  {
    name: 'The A running local for planned work: its Express section says so, like late nights',
    async run(h, t) {
      const p = await h.open('col.html', { settle: 1500 });
      await p.waitForFunction(() => document.querySelector('#subway section.stn') && board.notices && window.PennFeeds.subwayRules(), null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const nowS = Date.now() / 1000;
        const aLocal = board.subway.some((g) => g.route === 'A' && g.svc === 'local') && !board.subway.some((g) => g.route === 'A' && g.svc === 'express');
        const night = ['N', 'S'].some((d) => { const st = switchState('A24', 'A', d); return st && st.phase !== 'day'; });
        const real = board.notices.subway;
        board.notices.subway = [...real.filter((n) => !/express to local/i.test(n.type)), { id: 'tAe', carrier: 'subway', type: 'Planned - Express to Local', lines: ['A'], text: '[A] runs local', desc: '', activeNow: true, periods: [[nowS - 3600, nowS + 7200]], affected: {}, where: [] }];
        try {
          renderSubway();
          const ex = [...document.querySelectorAll('#subway .svc')].filter((x) => /^Express/.test(x.innerText)).map((x) => x.innerText).join(' ');
          return { aLocal, night, row: /Local until|A trains run local/.test(ex) };
        } finally { board.notices.subway = real; renderSubway(); }
      });
      if (!r.aLocal || r.night) t.check(true, '(no A running local in the feed right now, or late nights: nothing to check)');
      else t.check(r.row, 'the Express section has the A running local row');
      await p.close2();
    },
  },
  {
    name: 'A notice with no end time: no "Invalid time value" (run local, suspensions)',
    async run(h, t) {
      // Dec 14: a live "Express to Local" for the D N R with no end time (period
      // end Infinity) threw "Invalid time value" on Union Sq and Atlantic Terminal.
      const p = await h.open('usq.html', { settle: 1500 });
      const r = await p.evaluate(() => {
        const nowS = Date.now() / 1000;
        const open = { periods: [[nowS - 3600, Infinity]] };
        const ends = { periods: [[nowS - 3600, nowS + 7200]] };
        const out = {};
        for (const [k, f] of Object.entries({ openLocal: () => runLocalUntil(open, nowS), endsLocal: () => runLocalUntil(ends, nowS), openUntil: () => untilText(open) })) {
          try { out[k] = f(); } catch (e) { out[k] = `ERR ${e}`; }
        }
        return out;
      });
      t.check(r.openLocal === '', `run local with no end: no "until" (${JSON.stringify(r.openLocal)})`);
      t.check(/^ until \d{1,2}:\d\d [AP]M/.test(r.endsLocal), `run local with an end: " until <time>" (${JSON.stringify(r.endsLocal)})`);
      t.check(r.openUntil === '', `a suspension with no end: no "until" (${JSON.stringify(r.openUntil)})`);
      await p.close2();
    },
  },
  {
    name: 'Staten Island Ferry: NYC DOT timetable at St. George (weekday, weekend, holiday; next boats; airport guide)',
    async run(h, t) {
      // Dec 14 (owner: "Get the Staten Island ferry data needed"): docs/siferry-data.json.
      const p = await h.open('stg.html', { settle: 2500 });
      const r = await p.evaluate(async () => {
        for (let i = 0; i < 40 && sifData === undefined; i++) await new Promise((res) => setTimeout(res, 100));
        const nowS = Date.now() / 1000, next = siFerryNext('stgeorge', 4, nowS), back = siFerryNext('whitehall', 2, nowS);
        return {
          ok: !!sifData, mon: sifServices('2026-12-14'), sat: sifServices('2026-12-19'), xmas: sifServices('2026-12-25'), thanks: sifServices('2027-11-25'),
          next: next.map((x) => [x.at - nowS, x.arr - x.at]), back: back.length,
          card: (document.getElementById('si-ferry') || {}).innerText || '',
          guide: typeof sifNextText === 'function' ? sifNextText() : '',
        };
      });
      t.check(r.ok, 'the ferry timetable loads');
      t.check(r.mon.join() === 'weekday' && r.sat.join() === 'weekend' && r.xmas.join() === 'holiday' && r.thanks.join() === 'holiday', `services: Mon ${r.mon}, Sat ${r.sat}, Dec 25 ${r.xmas}, Thanksgiving 2027 ${r.thanks}`);
      const asc = r.next.every((x, i) => i === 0 || x[0] > r.next[i - 1][0]);
      t.check(r.next.length === 4 && asc && r.next[0][0] >= -30 && r.next[0][0] <= 31 * 60 && r.next.every((x) => x[1] === 25 * 60) && r.back === 2, `next four boats, in order, within half an hour, 25 min across (${JSON.stringify(r.next.map((x) => Math.round(x[0] / 60)))})`);
      t.check(/Whitehall/.test(r.card) && /arrives \d{1,2}:\d\d [AP]M/.test(r.card) && /NYC DOT/.test(r.card) && !/aren’t on this board/.test(r.card), `the ferry card shows the next boats (${r.card.replace(/\s+/g, ' ').slice(0, 120)})`);
      t.check(/^Next boats from St\. George: \d{1,2}:\d\d/.test(r.guide), `the airport guide names the next boats (${r.guide.slice(0, 80)})`);
      await p.close2();
    },
  },
  {
    name: 'Step-free mode: each platform from the MTA station list, one-way stations, elevators out, the airport legs, the switch at the foot',
    async run(h, t) {
      const p = await h.open('csq.html', { settle: 1500 });
      const r = await p.evaluate(async () => {
        await loadAda();
        const realOut = eneOut, realInfo = eneInfo, realSF = stepFree;
        stepFree = true;
        const stn = (id) => HUB.stations.find((x) => x.id === id);
        const res = {};
        eneOut = []; eneInfo = {};
        res.seven = stepFreeHtml(stn('719'));
        res.ef = stepFreeHtml(stn('F09'));
        res.efN = stepFreeDirHtml(stn('F09'), 'N');
        res.efS = stepFreeDirHtml(stn('F09'), 'S');
        res.sevenN = stepFreeDirHtml(stn('719'), 'N');
        res.notListed = stepFreeHtml({ id: 'XX9', lines: ['7'] });
        // An elevator out on the 7's lines: no second elevator, then with one.
        eneOut = [{ equipment: 'ELT1', equipmenttype: 'EL', station: 'Court Sq', trainno: '7' }];
        eneInfo = { ELT1: { lines: '7', short: 'Mezzanine to Flushing-bound platform.', redundant: false } };
        res.out = stepFreeHtml(stn('719'));
        res.outG = stepFreeHtml(stn('G22'));
        eneInfo.ELT1.redundant = true;
        res.outBackup = stepFreeHtml(stn('719'));
        // Escalators aren't step-free ways: not on the card.
        eneOut = [{ equipment: 'EST1', equipmenttype: 'ES', station: 'Court Sq', trainno: '7' }];
        res.escalator = stepFreeHtml(stn('719'));
        // Airport legs: Court St (R28) isn't step-free; Court Sq-23 St is Manhattan-bound only.
        res.legBad = stepFreeLegHtml('R', 'R28', 'R20', (x) => ({ R28: 'Court St', R20: '14 St-Union Sq' }[x] || x));
        res.legOk = stepFreeLegHtml('7', '719', '725', (x) => x);
        res.legOneWayOk = stepFreeLegHtml('F', 'F09', 'D15', (x) => x);   // toward Manhattan
        res.legOneWayBad = stepFreeLegHtml('E', 'F09', 'G08', (x) => ({ F09: 'Court Sq-23 St' }[x] || x));  // toward Queens
        stepFree = false;
        res.off = stepFreeHtml(stn('719')) + stepFreeDirHtml(stn('F09'), 'N') + stepFreeLegHtml('R', 'R28', 'R20', (x) => x);
        eneOut = realOut; eneInfo = realInfo; stepFree = realSF;
        // The switch: at the foot, and it sets the mode on this device.
        const set = document.querySelector('.foot [data-sf-set]');
        res.switch = !!set && set.querySelectorAll('button[data-sf]').length === 2;
        set.querySelector('[data-sf="1"]').click();
        // (The lines come with the subway's data, which can still be on its way.)
        for (let i = 0; i < 100 && !document.querySelector('#subway .sf-line'); i++) await new Promise((ok) => setTimeout(ok, 100));
        res.onClass = document.body.classList.contains('step-free') && localStorage.getItem('stepFree') === '1';
        res.cards = document.querySelectorAll('#subway .sf-line').length;
        set.querySelector('[data-sf="0"]').click();
        await new Promise((ok) => setTimeout(ok, 300));
        res.offClass = !document.body.classList.contains('step-free') && localStorage.getItem('stepFree') === '0' && !document.querySelector('#subway .sf-line');
        return res;
      });
      await p.close2();
      t.check(/Step-free \(MTA\)/.test(r.seven) && /sf-line ok/.test(r.seven), `a step-free platform (${r.seven})`);
      t.check(/Step-free: Manhattan-bound only/.test(r.ef), `one way only, in the MTA's words (${r.ef})`);
      t.check(/Not step-free/.test(r.efN) && !r.efS && !r.sevenN, 'the other direction says "Not step-free"; the step-free ones say nothing');
      t.check(r.notListed === '', 'a station not in the MTA list: nothing');
      t.check(/an elevator is out: Mezzanine to Flushing-bound platform\. What to do instead/.test(r.out) && /sf-line warn/.test(r.out), `an elevator out (${r.out})`);
      t.check(!/elevator is out/.test(r.outG), `not on another line's card (${r.outG})`);
      t.check(/Another elevator makes the same trip/.test(r.outBackup), 'a second elevator (the MTA\'s redundant)');
      t.check(!/out/.test(r.escalator), 'escalators are left to the elevator notice');
      t.check(/Not step-free at Court St</.test(r.legBad) && !r.legOk && !r.legOneWayOk && /Not step-free at Court Sq-23 St/.test(r.legOneWayBad), `airport legs (${r.legBad}; ${r.legOneWayBad})`);
      t.check(r.off === '', 'off: nothing');
      t.check(r.switch && r.onClass && r.cards >= 3 && r.offClass, `the switch at the foot turns it on and off (${r.cards} cards)`);
    },
  },
  {
    name: 'Leave-by times: worked out from an address (none without one), each departure\'s leave-by line, subway and bus times sooner than that dimmed, a watch starts from it',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1500 });
      const r = await p.evaluate(async () => {
        const res = {};
        const nowS = Date.now() / 1000;
        const row = (leaves, extra = {}) => ({ id: 'x', carrier: 'lirr', time: leaves, leaves, tone: 'ok', ...extra });
        const realAway = awayMin, realView = view;
        view = 'departures';
        awayMin = 0;
        res.off = leaveByHtml(row(nowS + 1800)) + awayDim(3, '3');
        awayMin = 10;
        res.later = leaveByHtml(row(nowS + 25 * 60 + 20));
        res.now = leaveByHtml(row(nowS + 10 * 60 + 10));
        res.passed = leaveByHtml(row(nowS + 5 * 60));
        res.late = leaveByHtml(row(nowS + 40 * 60, { time: nowS + 30 * 60 }));   // follows its expected time
        res.gone = leaveByHtml(row(nowS + 1800, { tone: 'departed' })) + leaveByHtml(row(nowS + 1800, { tone: 'stop' }));
        view = 'arrivals';
        res.arrivals = leaveByHtml(row(nowS + 1800));
        view = 'departures';
        res.dim = awayDim(4, '<b>4</b> min');
        res.noDim = awayDim(12, '12');
        // The watch sheet starts from the setting.
        res.choices = (typeof PUSH_LEAVE !== 'undefined' && PUSH_LEAVE.join()) === AWAY_CHOICES.join();
        // The foot: an address asked for; the minutes worked out from it (made up here).
        const set = document.querySelector('.foot [data-away-set]'), btn = set.querySelector('[data-lv-edit]');
        const realNowMin = lvNowMin, wait = () => new Promise((k) => setTimeout(k, 60));
        lvNowMin = async () => 24;
        lvSetFrom(null);
        res.none = [awayMin, btn.textContent, set.querySelectorAll('[data-away]').length, leaveByHtml(row(nowS + 1800))].join('|');
        lvSetFrom('a:40.74844,-73.98566:Manhattan:350 5 Avenue'); await wait();
        res.set = [awayMin, btn.textContent, JSON.parse(localStorage.getItem('leaveFrom')).key].join('|');
        lvSetFrom(null);
        res.cleared = [awayMin, localStorage.getItem('leaveFrom'), btn.textContent].join('|');
        lvNowMin = realNowMin;
        awayMin = realAway; view = realView;
        return res;
      });
      await p.close2();
      t.check(r.off === '3', 'off: no leave-by line, nothing dimmed');
      t.check(/Leave by [0-9:]+.*, in 15 min/.test(r.later) && /Leave now/.test(r.now) && /Leave-by time passed/.test(r.passed), `the line (${r.later}; ${r.now}; ${r.passed})`);
      t.check(/in 30 min/.test(r.late), `a late train: from its expected time (${r.late})`);
      t.check(r.gone === '' && r.arrivals === '', 'not for a departed or cancelled train, nor arrivals');
      t.check(/class="cant"/.test(r.dim) && r.noDim === '12', 'a time sooner than that is dimmed');
      t.check(r.choices, 'the same choices as a watched train\'s reminder');
      t.check(r.none === '0|Add your address|0|', `no address: it's asked for, no minutes to pick, no leave-by times (${r.none})`);
      t.check(r.set === '24|350 5 Avenue · about 24 min|a:40.74844,-73.98566:Manhattan:350 5 Avenue', `an address: the minutes from it, kept on this device (${r.set})`);
      t.check(r.cleared === '0||Add your address', `forgotten: off again (${r.cleared})`);
    },
  },
  {
    // Leave-by option B (owner, Dec 15: "Can you build B and C for me to
    // test?"; board/leave.js): leave for one train.
    name: 'Leave-by option B: tap a train, "When do I leave?", the address asked for first, and a countdown for that one train at the top (late, Leave now, Too late with the next one, cancelled, gone)',
    async run(h, t) {
      const p = await h.open('index.html?leave=b', { settle: 2500, routes: [geoRoute()] });
      const r = await p.evaluate(async () => {
        const res = {};
        const nowS = Date.now() / 1000;
        const sync = () => { gate.userEvt = performance.now(); };
        res.style = [leaveStyle, localStorage.getItem('leaveStyle'), document.body.classList.contains('leave-b'), document.querySelector('[data-away-set]').hidden, (document.querySelector('[data-leave-style][aria-pressed="true"]') || { dataset: {} }).dataset.leaveStyle];
        // Trains made up for the test (the board's own are put back after).
        const real = board.departures;
        const mk = (id, min, extra = {}) => ({ id, carrier: 'lirr', train: id.slice(1), time: nowS + min * 60, leaves: nowS + min * 60, sched: nowS + min * 60, place: 'Babylon', line: 'Babylon Branch', tone: 'ok', status: 'On time', track: '', ...extra });
        const t1 = mk('T901', 20), t2 = mk('T902', 45), t3 = mk('T903', 30, { place: 'Wantagh' }), soon = mk('T904', 0.5), gone = mk('T905', 10, { tone: 'departed' });
        board.departures = [t1, t2, t3, soon, gone];
        const box = document.getElementById('leave-for'), realPlan = lvPlan;
        // (The way there made up: 15 minutes; the real one is checked below.)
        const FROM = 'a:40.74844,-73.98566:Manhattan:350 5 Avenue', pause = () => new Promise((k) => setTimeout(k, 60));
        lvPlan = async (from, kind, dep) => (dep - Date.now() / 1000 > 15 * 60 ? { at: dep - 900, min: 15, walk: 10, pad: 5, target: null } : { late: true, need: 15 });
        lvSetFrom(null);
        const st = () => { const [s, html] = lfCardHtml(lfGet()) || ['', '']; const d = document.createElement('div'); d.innerHTML = html; return { s, text: d.textContent, sw: (d.querySelector('[data-lf-switch]') || { dataset: {} }).dataset.lfSwitch || '' }; };
        try {
          res.btn = leaveForRowHtml(t1);
          res.noBtn = leaveForRowHtml(soon) + leaveForRowHtml(gone) + leaveForRowHtml(mk('T906', 20, { tone: 'stop' }));
          res.line = leaveByHtml(t1);
          // The sheet: the address first, and no Start without one.
          lfOpen(t1);
          res.ask = { open: $('change').open, h: $('chg-h').textContent, top: $('chg-top').textContent, box: !!$('lv-q'), start: !!document.querySelector('[data-lf-start]'), res: !!document.querySelector('.lf-res'), mins: document.querySelectorAll('#chg-below .nt-chips').length };
          lvPicked(FROM); await pause();
          res.plan = [document.querySelector('.lf-from b').textContent, document.querySelector('.lf-res').textContent, !!document.querySelector('[data-lf-remind]')];
          // Another train from the same address: not asked again. Too far for one leaving sooner: the next one offered.
          const near = mk('T907', 9); board.departures.push(near);
          lfOpen(near); await pause();
          res.far = [document.querySelector('.lf-res').textContent, !!document.querySelector('[data-lf-start]')];
          board.departures.pop();
          lfOpen(t1); await pause();
          document.querySelector('[data-lf-start]').click();
          res.card = { open: $('change').open, hidden: box.hidden, text: box.textContent, kept: JSON.parse(localStorage.getItem('leaveFor') || '{}').nyp };
          res.tag = leaveForRowHtml(t1);
          res.other = leaveForRowHtml(t2);
          // Late: the leave-by time moves with the train.
          t1.time = t1.leaves = t1.sched + 240; t1.lateMin = 4;
          res.late = st();
          // Time to go: gold.
          t1.time = t1.leaves = nowS + 15 * 60 - 10; t1.lateMin = 0; t1.track = '18';
          res.go = st();
          // Too late: the next one the rider can still make, the same place first.
          t1.time = t1.leaves = nowS + 15 * 60 - 120;
          res.miss = st();
          res.missedAt = !!lfGet().missedAt;
          sync(); renderLeaveFor();
          box.querySelector('[data-lf-switch]').click();
          res.switched = [lfGet().id, lfGet().min, lfGet().missedAt || 0];
          // Cancelled.
          t2.tone = 'stop'; t2.status = 'Cancelled';
          res.cancelled = st();
          t2.tone = 'ok'; t2.status = 'On time';
          // Gone: the countdown ends...
          await lfBegin(t2, 15, false);
          t2.tone = 'departed';
          res.gone = [st().s, lfGet()];
          // ...unless it had said "Too late": that stays, with the next one.
          t2.tone = 'ok';
          lfBegin(t2, 15, false);
          t2.time = t2.leaves = nowS + 15 * 60 - 120;
          st();
          t2.tone = 'departed';
          res.goneMissed = st();
          // Stop.
          sync(); renderLeaveFor();
          box.querySelector('.lf-x').click();
          res.stopped = [lfGet(), box.hidden, JSON.parse(localStorage.getItem('leaveFor') || '{}').nyp || null];
        } finally {
          board.departures = real; lvPlan = realPlan;
          closeChange();
        }
        return res;
      });
      t.check(r.style.join() === 'b,b,true,true,b', `?leave=b picks option B, kept on this device; "I'm … away" hidden (${r.style})`);
      t.check(/class="lf-b"/.test(r.btn) && /data-leavefor="T901"/.test(r.btn) && r.noBtn === '' && r.line === r.btn, `a clock on each train that can be picked, not on one leaving now, gone or cancelled (${r.noBtn})`);
      t.check(r.ask.open && r.ask.h === 'When do I leave?' && /^The \d+:\d\d [AP]M to Babylon$/.test(r.ask.top), `the sheet: "When do I leave?" and the train (${r.ask.top})`);
      t.check(r.ask.box && !r.ask.start && !r.ask.res && !r.ask.mins, `no address yet: it's asked for, no minutes to pick, no time and no Start (${JSON.stringify(r.ask)})`);
      t.check(r.plan[0] === '350 5 Avenue' && /^Leave by \d+:\d\d [AP]Min 5 min · moves if the train runs laterWalk about 10 minAbout, with 5 min to spare to find your track\.$/.test(r.plan[1]) && r.plan[2], `an address: leave by, the way, and "Tell me when it's time" (${r.plan})`);
      t.check(/^Too far to make this one.*about 15 min.*Try the \d+:\d\d [AP]M to Babylon$/.test(r.far[0]) && !r.far[1], `too far for a train: says so, with the next one (${r.far})`);
      t.check(!r.card.open && !r.card.hidden && /Your train · from 350 5 Avenue/.test(r.card.text) && /Leave in 5 min/.test(r.card.text) && /for the \d+:\d\d to Babylon/.test(r.card.text) && /track shows here once it’s posted/.test(r.card.text), `Start: the countdown at the top (${r.card.text})`);
      t.check(r.card.kept && r.card.kept.id === 'T901' && r.card.kept.min === 15 && r.card.kept.from === 'a:40.74844,-73.98566:Manhattan:350 5 Avenue', 'kept on this device, with the address');
      t.check(/class="lf-tag"/.test(r.tag) && /leave \d+:\d\d/.test(r.tag) && /class="lf-b"/.test(r.other), 'the chosen train says when to leave; the others keep their clock');
      t.check(r.late.s === 'count' && /Leave in 9 min/.test(r.late.text) && /4 min late, now \d+:\d\d, so your time moved 4 min later/.test(r.late.text), `late: the time moves with the train (${r.late.text})`);
      t.check(r.go.s === 'go' && /Leave now/.test(r.go.text) && /Track 18/.test(r.go.text) && /It leaves in 15 min/.test(r.go.text), `time to go: "Leave now", with the track (${r.go.text})`);
      t.check(r.miss.s === 'miss' && /Too late for the \d+:\d\d to Babylon/.test(r.miss.text) && /next you can make: the \d+:\d\d to Babylon, leave by about \d+:\d\d [AP]M/.test(r.miss.text) && r.miss.sw === 'T902' && r.missedAt, `too late: the next to the same place (${r.miss.text})`);
      t.check(r.switched[0] === 'T902' && r.switched[1] === 15 && !r.switched[2], `Switch: the countdown moves to it (${r.switched})`);
      t.check(r.cancelled.s === 'miss' && /is cancelled/.test(r.cancelled.text) && r.cancelled.sw === 'T903', `cancelled: says so, with the next one on the line (${r.cancelled.text})`);
      t.check(r.gone[0] === '' && r.gone[1] === null, 'the countdown ends when the train leaves');
      t.check(r.goneMissed.s === 'miss' && /Too late/.test(r.goneMissed.text), `after "Too late", it stays when the train has left (${r.goneMissed.text})`);
      t.check(r.stopped[0] === null && r.stopped[1] && r.stopped[2] === null, 'Stop (✕): the countdown goes');
      // The reminder: a watched train's leave-by notification (push.js), with the relay stubbed.
      const rem = await p.evaluate(async () => {
        const res = {};
        const nowS = Date.now() / 1000;
        const real = board.departures, realSave = pushSave, realEnable = pushEnable, realPrefs = JSON.stringify(pushPrefs);
        const t1 = { id: 'T911', carrier: 'lirr', train: '911', time: nowS + 1800, leaves: nowS + 1800, sched: nowS + 1800, place: 'Babylon', line: 'Babylon Branch', tone: 'ok', status: 'On time', track: '' };
        board.departures = [t1];
        pushSave = async () => {}; pushEnable = async () => { pushPrefs.on = true; };
        try {
          res.can = lfCanRemind(t1, 10);
          pushPrefs.watches = [];
          await lfBegin(t1, 10, true);
          const w = (pushPrefs.watches || []).find((y) => y.train === '911');
          res.on = [!!w, w && w.leave, lfGet().remind, lfGet().mine];
          gate.userEvt = performance.now(); renderLeaveFor();
          res.btn = (document.querySelector('#leave-for [data-lf-remind-toggle]') || {}).textContent;
          // Off from the card: the watch it started goes.
          document.querySelector('#leave-for [data-lf-remind-toggle]').click();
          res.off = [(pushPrefs.watches || []).length, lfGet().remind];
          // A train already watched with its bell: the countdown's reminder
          // rides on that watch, and Stop leaves the watch without it.
          pushPrefs.watches = [{ ...pushWatchable(t1), leave: 0 }];
          await lfBegin(t1, 10, true);
          res.had = [lfGet().mine, pushPrefs.watches.length, pushPrefs.watches[0].leave];
          lfStop();
          res.kept = [pushPrefs.watches.length, pushPrefs.watches[0] && pushPrefs.watches[0].leave];
          // Over 90 minutes (the relay's longest): no reminder; without an address, no countdown.
          res.long = lfCanRemind(t1, 91);
          lvSetFrom(null);
          await lfBegin(t1, 10, false);
          res.noFrom = lfGet();
        } finally {
          board.departures = real; pushSave = realSave; pushEnable = realEnable; pushPrefs = JSON.parse(realPrefs); pushStore();
        }
        return res;
      });
      if (rem.can) {
        t.check(rem.on.join() === 'true,10,true,true' && /Reminder on/.test(rem.btn), `"Tell me when it's time": the train is watched with a reminder 10 min before (${rem.on}; ${rem.btn})`);
        t.check(rem.off.join() === '0,false', `Reminder off: the watch it started goes (${rem.off})`);
        t.check(rem.had.join() === 'false,1,10' && rem.kept.join() === '1,0', `a train already watched: the reminder rides on that watch, Stop leaves the watch (${rem.had}; ${rem.kept})`);
        t.check(rem.long === false, 'over 90 minutes ahead: no reminder offered');
      } else t.check(true, 'this browser can’t get notifications (reminder skipped)');
      t.check(rem.noFrom === null, 'no address: no countdown');
      // A tap on a train itself (the board's own trains).
      const id = await p.evaluate(() => { render(); const b = document.querySelector('#rows .lf-b'); return b ? b.dataset.leavefor : ''; });
      if (id) {
        await p.evaluate((x) => document.querySelector(`#rows li.row[data-k="rail|${CSS.escape(x)}"] .place`).scrollIntoView({ block: 'center' }), id);
        await p.tap(`#rows li.row[data-k="rail|${id}"] .place`); await p.waitForTimeout(400);
        const tapped = await p.evaluate(() => ({ open: $('change').open, h: $('chg-h').textContent, rid: lfPick && lfPick.rid }));
        t.check(tapped.open && tapped.h === 'When do I leave?' && tapped.rid === id, `a tap on a train opens it (${JSON.stringify(tapped)})`);
        await p.evaluate(() => closeChange());
      } else t.check(true, 'no train to tap right now (skipped)');
      // The real thing: an address typed, a train three hours from now, by the
      // timetables. Setting out then makes it; four minutes later doesn't.
      await p.waitForTimeout(700); // (the sheet before, closed, goes back a page)
      await p.evaluate(() => { const dep = Date.now() / 1000 + 3 * 3600; window.lvReal = board.departures; window.lvDep = dep; const mine = [{ id: 'T999', carrier: 'lirr', train: '999', time: dep, leaves: dep, sched: dep, place: 'Babylon', line: 'Babylon Branch', tone: 'ok', status: 'On time', track: '' }]; board.departures = mine; window.lvKeep = setInterval(() => { board.departures = mine; }, 50); lvSetFrom(null); lfOpen(mine[0]); }); // (kept when the board refreshes)
      await p.fill('#lv-q', 'nowhere at all'); await p.waitForFunction(() => /No New York City address/.test($('lv-results').textContent), null, { timeout: 8000 }).catch(() => {});
      const none = await p.evaluate(() => $('lv-results').textContent);
      t.check(/No New York City address by that name/.test(none), `an address that isn't found (${none})`);
      await p.fill('#lv-q', 'eastern parkway'); await p.waitForSelector('[data-lv-from]', { timeout: 8000 });
      await p.press('#lv-q', 'Enter');
      await p.waitForFunction(() => lfPick && lfPick.plan, null, { timeout: 60000 }).catch(() => {});
      const way = await p.evaluate(async () => {
        const g = lfPick.plan, from = lvFrom(), dep = window.lvDep;
        if (!g || !g.trip) return { g: JSON.stringify(g || null).slice(0, 200) };
        const arr = async (T) => (await lvWay(from, g.target, T, lvCtx(from)) || { at: Infinity }).at;
        const out = { name: from.name, min: g.min, on: await arr(g.at) <= dep - 300 + 60, after: await arr(g.at + 240) > dep - 300, way: document.querySelector('.lf-way').textContent, steps: document.querySelectorAll('.lf-steps li').length, back: whereFrom };
        clearInterval(window.lvKeep); board.departures = window.lvReal; closeChange(); lvSetFrom(null);
        return out;
      });
      t.check(way.name === '200 Eastern Parkway' && way.min > 20 && way.min < 120 && /^Walk \d+ min/.test(way.way) && way.steps >= 3 && way.back === null, `from the Brooklyn Museum: the way, its steps, how long before (${JSON.stringify(way)})`);
      t.check(way.on && way.after, 'setting out at that time makes the train; four minutes later doesn\'t');
      // The switch at the foot.
      const sw = await p.evaluate(() => {
        const out = {};
        document.querySelector('[data-leave-style="c"]').click();
        out.c = [leaveStyle, localStorage.getItem('leaveStyle'), document.querySelectorAll('#rows .lf-b').length, document.body.classList.contains('leave-b'), /usual trip/.test(document.querySelector('[data-leave-style-set] small').textContent)];
        document.querySelector('[data-leave-style="today"]').click();
        out.today = [leaveStyle, document.querySelector('[data-away-set]').hidden, document.querySelectorAll('[data-leave-style][aria-pressed="true"]').length];
        return out;
      });
      t.check(sw.c.join() === 'c,c,0,false,true' && sw.today.join() === 'today,false,1', `the switch at the foot: C, then back (${JSON.stringify(sw)})`);
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      await p.close2();
    },
  },
  {
    // Leave-by option C (owner, Dec 15; board/trip.js): on My usual trip.
    name: 'Leave-by option C: an address asked for on My usual trip\'s card; its trains say when to leave, ones you can\'t make aren\'t listed, and the rest of the board doesn\'t change',
    async run(h, t) {
      const p = await h.open('index.html?leave=c', { settle: 2500 });
      const r = await p.evaluate(async () => {
        const res = {};
        const nowS = Date.now() / 1000;
        const sync = () => { gate.userEvt = performance.now(); };
        try { localStorage.removeItem('usualTrip'); } catch {}
        const realNowMin = lvNowMin, pause = () => new Promise((k) => setTimeout(k, 60));
        lvNowMin = async () => 10;
        lvSetFrom(null);
        const real = board.departures;
        // (A line no real train has: the board also lists trains that have just gone.)
        const mk = (id, min, extra = {}) => ({ id, carrier: 'lirr', train: id.slice(1), time: nowS + min * 60, leaves: nowS + min * 60, sched: nowS + min * 60, place: 'Testville', line: 'Test Branch', tone: 'ok', status: 'On time', track: '', ...extra });
        const rows = [mk('T801', 8), mk('T802', 10.4, { track: '15' }), mk('T803', 25), mk('T804', 30, { tone: 'stop', status: 'Cancelled' }), mk('T805', 50)];
        board.departures = rows;
        const box = document.getElementById('usual-trip');
        try {
          const k = tripRailKey(rows[0]);
          tripSet({ k, label: 'Test Branch' });
          sync(); renderUsualTrip();
          res.before = { btn: (box.querySelector('[data-lv-edit]') || {}).textContent, rows: box.querySelectorAll('.sline.ut-rail').length, first: (box.querySelector('.sline.ut-rail') || {}).textContent };
          box.querySelector('[data-lv-edit]').click();
          res.ask = [$('change').open, !!$('lv-q'), $('chg-h').textContent];
          lvPicked('a:40.74844,-73.98566:Manhattan:350 5 Avenue'); await pause();
          sync(); renderUsualTrip();
          res.set = [$('change').open, box.querySelector('[data-lv-edit]').textContent];
          const read = () => [...box.querySelectorAll('.sline.ut-rail')].map((x) => ({ t: x.querySelector('.ut-time').textContent, lb: x.querySelector('.smins').textContent, sub: x.querySelector('.sdest small').textContent }));
          res.rows = read();
          res.note = (box.querySelector('.ut-note') || {}).textContent;
          // A late train: from its expected time.
          rows[2].time = rows[2].leaves = rows[2].sched + 240; rows[2].lateMin = 4;
          sync(); renderUsualTrip();
          res.late = read()[1];
          res.lateBy = clock(rows[2].leaves - 600).hm;
          // The rest of the board doesn't change: no line under each train,
          // nothing dimmed (each time just carries its minutes).
          res.board = [leaveByHtml(rows[2]), awayDim(4, '<b>4</b> min')];
          // Other options: no minutes on the card.
          setLeaveStyle('today');
          sync(); renderUsualTrip();
          res.today = { btn: !!box.querySelector('[data-lv-edit]'), rows: box.querySelectorAll('.sline.ut-rail').length };
          setLeaveStyle('c');
          // A subway pin (the board's own times): the card's times sooner than that dimmed, and when to leave.
          board.departures = real;
          sync(); renderSubway();
          const o = tripOptions().find((x) => x.group === 'Subway' && tripBoardRows(x.k).some((el) => el.querySelector('.lt[data-m]'))) || tripOptions().find((x) => x.group === 'Subway');
          tripSet({ k: o.k, label: o.label });
          sync(); renderUsualTrip(); await pause(); sync(); renderUsualTrip();
          const ts = [...box.querySelectorAll('.ut-rows .lt[data-m]')].map((x) => [+x.dataset.m, x.classList.contains('cant')]);
          res.sub = { k: o.k, ts, note: (box.querySelector('.ut-note') || {}).textContent || '', rows: tripBoardRows(o.k).length, card: box.textContent.slice(0, 160) };
        } finally {
          board.departures = real;
          lvNowMin = realNowMin; tripSet(null); lvSetFrom(null);
          sync(); renderUsualTrip();
        }
        return res;
      });
      t.check(r.before.btn === 'Leave-by' && r.before.rows === 3, `before: a Leave-by button on the card, the next three trains (${JSON.stringify(r.before)})`);
      t.check(r.ask.join() === 'true,true,Your address', `it asks for an address (${r.ask})`);
      t.check(r.set.join() === 'false,about 10 min away', `an address: how far it is, worked out (${r.set})`);
      const [a, b, c] = r.rows;
      t.check(r.rows.length === 3 && /Leave now/.test(a.lb) && /Track 15 · in 10 min/.test(a.sub) && /^Leave by \d+:\d\d/.test(b.lb) && c.lb === '' && /Cancelled/.test(c.sub), `the trains: the one in 8 min gone, then Leave now, Leave by, a cancelled one with none (${JSON.stringify(r.rows)})`);
      t.check(/Trains you can’t make from 10 min away aren’t listed/.test(r.note), `says why (${r.note})`);
      t.check(new RegExp(`^Leave by ${r.lateBy}`).test(r.late.lb), `a late train: from its expected time (${r.late.lb}, ${r.lateBy})`);
      t.check(r.board[0] === '' && r.board[1] === '<span class="lt" data-m="4"><b>4</b> min</span>', `the rest of the board doesn't change (${r.board.join(' ; ')})`);
      t.check(!r.today.btn && r.today.rows === 3, 'with another option: no leave-by on the card');
      if (r.sub.ts.length) {
        t.check(r.sub.ts.every(([m, dim]) => dim === (m < 10)) && /From 10 min away/.test(r.sub.note), `a subway pin: times sooner than 10 min dimmed, and when to leave (${JSON.stringify(r.sub)})`);
      } else t.check(true, `no subway times right now (skipped: ${JSON.stringify(r.sub)})`);
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      await p.evaluate(() => setLeaveStyle('today'));
      await p.close2();
    },
  },
  {
    name: 'Light rail at Hoboken and Newark Penn: scheduled times by destination from NJ Transit\'s timetable, none on a day it doesn\'t cover, dimmed when sooner than "I\'m N min away"',
    async run(h, t) {
      for (const [page, hub, line] of [['hb.html', 'hb', 'Hudson-Bergen Light Rail'], ['np.html', 'np', 'Newark Light Rail']]) {
        const p = await h.open(page, { settle: 1500 });
        const r = await p.evaluate(({ hub, line }) => {
          const res = {};
          const now = nyNow().mins, key = (k) => nyNow(k).date.replace(/-/g, '');
          const st = (svc, dates) => ({ route: 'X', name: line, at: 'Here', dests: ['8th Street', 'Tonnelle Avenue'], svc, dates });
          const every = { [key(-1)]: [0], [key(0)]: [0], [key(1)]: [0] };
          const realData = lrData, realAway = awayMin;
          const el = document.getElementById('lightrail');
          res.tab = document.querySelector('button[data-view="subway"]').textContent;
          res.head = document.getElementById('lr-h').textContent;
          awayMin = 10;
          lrData = { stations: { [hub]: st([[[now + 4, 0], [now + 12, 0], [now + 20, 0], [now + 30, 0], [now + 7, 1], [now + 150, 1]]], every) } };
          renderLightRail();
          res.rows = [...el.querySelectorAll('.sline.lr')].map((x) => ({ dest: x.querySelector('.sdest').firstChild.textContent, times: x.querySelector('.smins').textContent, dim: x.querySelectorAll('.smins .cant').length, sub: x.querySelector('.every-sub').textContent }));
          res.note = (el.querySelector('.sched-note') || {}).textContent || '';
          awayMin = 0;
          renderLightRail();
          res.undimmed = el.querySelectorAll('.smins .cant').length;
          lrData = { stations: { [hub]: st([[[now + 4, 0]]], { [key(-3)]: [0] }) } };
          renderLightRail();
          res.uncovered = el.textContent;
          lrData = { stations: { [hub]: st([[[now + 200, 0]]], every) } };
          renderLightRail();
          res.later = el.textContent;
          lrData = null;
          renderLightRail();
          res.none = el.textContent;
          lrData = realData; awayMin = realAway;
          return res;
        }, { hub, line });
        await p.close2();
        const [a, b] = r.rows;
        t.check(r.tab === 'PATH & light rail' && r.head.includes(line), `${page}: the tab and the heading (${r.tab}; ${r.head})`);
        t.check(r.rows.length === 2 && a.dest === '8th Street' && b.dest === 'Tonnelle Avenue' && a.times.split(',').length === 3 && b.times.split(',').length === 1, `${page}: soonest destination first, the next three in 90 minutes (${JSON.stringify(r.rows)})`);
        t.check(/next in [34] min, scheduled/.test(a.sub) && /not live/.test(r.note), `${page}: says the times are scheduled (${a.sub}; ${r.note})`);
        t.check(a.dim === 1 && b.dim === 1 && r.undimmed === 0, `${page}: only the trains sooner than 10 min away are dimmed (${a.dim}, ${b.dim})`);
        t.check(/timetable for today isn’t on the board yet/.test(r.uncovered) && !/\d:\d\d/.test(r.uncovered), `${page}: a day the timetable doesn't cover shows no times (${r.uncovered})`);
        t.check(/No light rail trains leave in the next 90 minutes\. Next: \d+:\d\d (AM|PM)( tomorrow)? to 8th Street\./.test(r.later), `${page}: late at night, when the next train is (${r.later})`);
        t.check(/aren’t available right now/.test(r.none), `${page}: no file (${r.none})`);
      }
      // Boards without light rail draw nothing for it.
      const p = await h.open('se.html', { settle: 800 });
      const se = await p.evaluate(() => ({ el: !!document.getElementById('lightrail'), hub: !!HUB.lightRail, runs: (() => { try { renderLightRail(); return true; } catch (e) { return e.message; } })() }));
      t.check(!se.el && !se.hub && se.runs === true && !p.errors.length, `Secaucus: no light rail section, nothing thrown (${JSON.stringify(se)})`);
      await p.close2();
    },
  },
  {
    name: 'Night hours from the timetable: a line counts as stopped only where its own break says so (airport ways at 4 AM); a last train just after midnight (the weekend shuttle) isn\'t the night all afternoon',
    async run(h, t) {
      // (Dec 12, 4:24 AM: Atlantic Terminal's LaGuardia sheet was empty. The F
      // at Herald Sq took Court Sq's weekday-only break, and the N at Canal St,
      // which stops there only at night, read its daytime break as the night.)
      const p = await h.open('atl.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && subwayData.nightGaps, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const real = nyNow;
        if (board && board.notices) board.notices.subway = []; // (today's own schedule notice, on a holiday, would be read as that day's)
        const at = (day, mins, date) => { nyNow = (off = 0) => ({ day, wd: { weekday: 'Wed', saturday: 'Sat', sunday: 'Sun' }[day], mins: mins + off * 1440, date }); };
        const out = {};
        at('saturday', 265, '2026-12-12'); // 4:25 AM
        out.am = ['F|D17|G14', 'F|D16|G14', 'N|R23|R03', 'Q|D24|R17', 'D|R31|D16', '5|235|631'].map((k) => [k, lineOffNow(...k.split('|'))]);
        at('saturday', 780, '2026-12-12'); // 1 PM
        out.pm = ['N|R23|R03', 'W|R11|R03', 'F|D17|G14'].map((k) => [k, lineOffNow(...k.split('|'))]);
        at('weekday', 1380, '2026-12-09'); // 11 PM, a Wednesday
        out.hub = lineOffNow('5', '221', '635');
        at('weekday', 1200, '2026-12-09'); // 8 PM
        out.hubEarly = lineOffNow('5', '221', '635');
        // The 42 St Shuttle on a weekend: its last train at 12:00 AM.
        const gs = (day, mins, date) => { at(day, mins, date); const g = nightGapState('901', 'GS', 'N'); return g && `${g.phase}${g.left != null ? ` ${g.left}` : ''}${g.phase === 'night' ? ` after ${g.after}` : ''}`; };
        out.gs = [gs('saturday', 780, '2026-12-12'), gs('saturday', 1390, '2026-12-12'), gs('sunday', 30, '2026-12-13'), gs('sunday', 370, '2026-12-13'), gs('weekday', 780, '2026-12-09'), gs('weekday', 1437, '2026-12-09')];
        // A shuttle suspension ending on a Saturday afternoon: back then.
        at('weekday', 600, '2026-12-09');
        let e = Math.floor(Date.now() / 1000);
        for (let k = 0; k < 8 && nyDayAt(e).day !== 'saturday'; k++) e += 86400;
        const sat = e - nyDayAt(e).mins * 60 + 13 * 3600;
        out.back = resumesAt('902', 'GS', 'S', sat) === sat;
        nyNow = real;
        return out;
      });
      const want = { 'F|D17|G14': false, 'F|D16|G14': false, 'N|R23|R03': false, 'Q|D24|R17': false, 'D|R31|D16': false, '5|235|631': true };
      t.check(r.am.every(([k, v]) => v === want[k]), `Saturday 4:25 AM: the F from Herald Sq and 42 St, the N from Canal St, the Q and the D run; no 5 in Brooklyn (${JSON.stringify(r.am)})`);
      const pm = Object.fromEntries(r.pm);
      t.check(pm['N|R23|R03'] === true && pm['W|R11|R03'] === true && pm['F|D17|G14'] === false, `Saturday 1 PM: no N at Canal St's local platform by day, no W on a Saturday; the F runs (${JSON.stringify(r.pm)})`);
      t.check(r.hub === true && r.hubEarly === false, `The Hub: the 5 has stopped by 11 PM, runs at 8 PM (${r.hub}, ${r.hubEarly})`);
      t.check(JSON.stringify(r.gs) === JSON.stringify([null, 'countdown 50', 'night after 1440', 'morning', null, 'night after 1435']),
        `the weekend shuttle: running Saturday afternoon, counting down at 11:10 PM, off at 12:30 AM, starting at 6:10 AM; weekdays as before (${JSON.stringify(r.gs)})`);
      t.check(r.back, 'a shuttle suspension ending Saturday at 1 PM: back at 1 PM, not next morning');
      // The sheet itself at 4:25 AM: LaGuardia has a way (the Q and the F to the Q70).
      const lga = await p.evaluate(async () => {
        await loadAirportBuses();
        const real = nyNow;
        nyNow = (off = 0) => ({ day: 'saturday', wd: 'Sat', mins: 265 + off * 1440, date: '2026-12-12' });
        const o = airportBusOptions('LGA', Date.now() / 1000);
        nyNow = real;
        return o.map((x) => x.legs.map((l) => l[1].replace(/<[^>]+>/g, '')).join(' / '));
      });
      t.check(lga.some((x) => /F to Jackson Hts/.test(x) && /Q70/.test(x)), `LaGuardia at 4:25 AM: the F to the Q70 (${lga.join(' | ').slice(0, 200)})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Owner, Dec 14: "do all of the ready to build tasks" (the plan's item 8,
    // a Level column at Secaucus; each row already named its level).
    // (Dec 14, owner: "it's only showing upper platforms": NJ Transit lists
    // the two levels as two stations, SE and TS, and a train's level is the
    // one it's listed at.)
    name: 'Secaucus: a Level column (upper for trains NJ Transit lists at SE, lower for those at TS)',
    async run(h, t) {
      // NJ Transit's own trains, as its two Secaucus boards send them; the
      // last, listed at a station with no level known, shows "–".
      const fake = () => {
        const d = new Date(Date.now() + 20 * 60e3);
        const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).formatToParts(d).map((x) => [x.type, x.value]));
        const when = `${p.day}-${p.month}-${p.year} ${p.hour}:${p.minute}:${p.second} ${p.dayPeriod}`;
        const it = (id, code, line, dest, track) => ({ TRAIN_ID: id, LINECODE: code, LINE: line, DESTINATION: dest, SCHED_DEP_DATE: when, TRACK: track, STATUS: '', SEC_LATE: '0', STOPS: [] });
        return { SE: [it('3851', 'NE', 'Northeast Corrdr Line', 'Trenton', 'B'), it('5401', 'RV', 'Raritan Valley Line', 'Raritan', 'B')],
          TS: [it('1611', 'ML', 'Main Line', 'Suffern', 'F'), it('1863', 'PV', 'Pascack Valley Line', 'Spring Valley', 'H'), it('1157', 'BC', 'Bergen Co. Line ', 'Suffern', 'H')],
          XX: [it('9999', 'XX', 'Special', 'Somewhere', '')] };
      };
      const p = await h.open('se.html', { settle: 800 });
      const r = await p.evaluate((items) => {
        const rows = Object.entries(items).flatMap(([code, list]) => PennFeeds.parseNjt(list, code));
        const ul = document.getElementById('rows');
        ul.innerHTML = rows.map(rowHtml).join('');
        const lis = [...ul.children];
        const cell = (li) => li.querySelector('.level');
        return {
          levels: lis.map((li) => cell(li) && cell(li).getAttribute('aria-label')),
          words: lis.map((li) => cell(li) && cell(li).textContent.replace(/[▲▼]/g, '').trim()),
          meta: lis.map((li) => (li.querySelector('.meta, summary') || {}).textContent || ''),
          order: lis.map((li) => [...li.children].map((c) => c.className.split(' ')[0]).join(' ')),
          // On a phone: the level above the track, in the same column.
          phone: lis.slice(0, 2).map((li) => { const a = cell(li).getBoundingClientRect(), b = li.querySelector('.track').getBoundingClientRect(); return a.bottom <= b.top + 2 && a.left < b.right && b.left < a.right; }),
          wide: document.documentElement.scrollWidth <= innerWidth + 1,
        };
      }, fake());
      t.check(JSON.stringify(r.levels) === JSON.stringify(['Upper level', 'Upper level', 'Lower level', 'Lower level', 'Lower level', 'Level not known']),
        `SE's Northeast Corridor and Raritan Valley upper, TS's Main, Pascack Valley and Bergen County lower, a station with no level "–" (${JSON.stringify(r.levels)})`);
      t.check(r.words[0] === 'Upper' && r.words[2] === 'Lower' && r.words[5] === '–', `the badge says Upper or Lower (${JSON.stringify(r.words)})`);
      t.check(r.meta.every((m) => !/level/i.test(m)) && /^Northeast Corrdr Line, train 3851/.test(r.meta[0]), `the line under the destination no longer repeats the level (${JSON.stringify(r.meta.slice(0, 2))})`);
      t.check(r.order.every((o) => /status level track$/.test(o)), `the level comes between the status and the track (${r.order[0]})`);
      t.check(r.phone.every(Boolean) && r.wide, `on a phone the level sits above the track, nothing runs off the side (${JSON.stringify(r.phone)})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      // On a computer: its own column, headed "Level", between Status and Track.
      const d = await h.open('se.html', { desktop: true, settle: 800 });
      const c = await d.evaluate((items) => {
        const ul = document.getElementById('rows');
        ul.innerHTML = Object.entries(items).flatMap(([code, list]) => PennFeeds.parseNjt(list, code)).map(rowHtml).join('');
        const x = (el) => { const b = el.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.right)]; };
        const head = [...document.querySelectorAll('.cols span')].map((s) => s.textContent);
        const li = ul.children[1];
        return { head, st: x(li.querySelector('.status')), lv: x(li.querySelector('.level')), tk: x(li.querySelector('.track')), hd: x(document.querySelector('.cols .col-level')) };
      }, fake());
      t.check(c.head.join('|') === 'Time||To|Status|Level|Track', `the heading: Time, To, Status, Level, Track (${c.head.join('|')})`);
      t.check(c.st[1] <= c.lv[0] && c.lv[1] <= c.tk[0] && c.hd[0] <= c.lv[0] + 4 && c.lv[1] <= c.hd[1] + 4, `the badge sits under "Level", between the status and the track (${JSON.stringify(c)})`);
      t.check(!d.errors.length, `no errors on a computer${d.errors.length ? `: ${d.errors[0]}` : ''}`);
      await d.close2();
      // Other boards: no Level column; Grand Central's LIRR still says Grand Central Madison.
      const g = await h.open('gct.html', { settle: 800 });
      const o = await g.evaluate(() => ({ col: LEVEL_COLUMN, cell: levelCell({ where: 'Upper level' }), lead: whereLead({ where: 'Grand Central Madison' }) }));
      t.check(o.col === false && o.cell === '' && o.lead === 'Grand Central Madison, ', `other boards: no Level column, the LIRR's "Grand Central Madison" stays (${JSON.stringify(o)})`);
      await g.close2();
    },
  },
  {
    // Dec 14 sweep: ShortLine's 2:45 PM to Newburgh leaves from 405 and 408,
    // and both rows had one id.
    name: 'Port Authority: two buses at one minute to one place from two gates are two rows; a trip listed twice is one',
    async run(h, t) {
      const p = await h.open('pabt.html', { settle: 1500 });
      const r = await p.evaluate(() => {
        const F = PennFeeds, t0 = F.now(), p = {};
        new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(t0 * 1000)).forEach((x) => { p[x.type] = x.value; });
        const mins = Math.round((t0 - F.nyToEpoch(+p.year, +p.month, +p.day, 0, 0, 0)) / 60) + 30, who = 'Test Coach Lines';
        const tt = { days: { [`${p.year}${p.month}${p.day}`]: [0, 1, 2] }, trips: [[who, '', 'Newburgh', '405', mins], [who, '', 'Newburgh', '408', mins], [who, '', 'Newburgh', '408', mins]], kinds: {} };
        return F.busTerminalRows([], tt).map((x) => ({ id: x.id, gate: x.track }));
      });
      t.check(r.length === 2, `two rows (${r.length})`);
      t.check(new Set(r.map((x) => x.id)).size === r.length, `each its own id (${r.map((x) => x.id).join(' | ')})`);
      t.check(r.map((x) => x.gate).sort().join() === '405,408', `gates 405 and 408 (${r.map((x) => x.gate)})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Dec 14 sweep: at UBS Arena the skip notice came from TrainTime alone,
    // without the stations it affects, and had no map.
    name: 'A rail notice from both TrainTime and the MTA shows once, with the MTA\'s stations, so it has a map',
    async run(h, t) {
      const p = await h.open('ubs.html', { settle: 1500 });
      await p.waitForFunction(() => typeof lirrData !== 'undefined' && lirrData, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const text = 'Westbound trains skip Elmont-UBS Arena, Queens Village, and Hollis';
        const list = PennFeeds.mergeRailNotices([
          { id: 'tt-lirr-a', carrier: 'lirr', type: 'Planned - Stops Skipped', text },
          { id: 'tt-lirr-b', carrier: 'lirr', type: 'Delays', text: 'Train 1234 is 10 minutes late' },
          { id: 'lmm:planned_work:1', carrier: 'lirr', type: 'Planned - Stops Skipped', text, desc: 'Elmont-UBS Arena riders should use Bellerose station instead.', affected: { 2: ['359', '175', '89'] } },
          { id: 'lmm:planned_work:2', carrier: 'lirr', type: 'Planned - Stops Skipped', text: text.toUpperCase() },
        ]);
        return { ids: list.map((n) => n.id), map: !!lirrModel(list[0]), desc: list[0].desc || '' };
      });
      t.check(r.ids.length === 2, `two notices (${r.ids.join(' | ')})`);
      t.check(r.ids[0] === 'lmm:planned_work:1' && r.ids[1] === 'tt-lirr-b', 'the shared one first, as the MTA\'s');
      t.check(r.map, 'it has a map');
      t.check(/Bellerose/.test(r.desc), 'with the MTA\'s details');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Owner, Dec 14: "There is a bug with seacacus, it's only showing upper
    // platforms." NJ Transit lists Secaucus's levels as two stations, SE
    // (upper) and TS (lower), and the board asked for SE alone; the Hoboken
    // lines' trains name their Secaucus stop TS, so Hoboken's and the
    // Meadowlands' changes at Secaucus never showed either. The relay's
    // boards are faked here, NJ Transit's fields as it sends them.
    name: 'Secaucus: both levels on the board (NJ Transit\'s SE and TS); Hoboken and the Meadowlands change at Secaucus',
    async run(h, t) {
      const when = (min) => {
        const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true }).formatToParts(new Date(Date.now() + min * 60e3)).map((x) => [x.type, x.value]));
        return `${p.day}-${p.month}-${p.year} ${p.hour}:${p.minute}:${p.second} ${p.dayPeriod}`;
      };
      const stop = (code, name, min) => ({ STATION_2CHAR: code, STATIONNAME: name, TIME: when(min), DEP_TIME: when(min), DEPARTED: 'NO' });
      const it = (id, code, line, dest, track, min, stops) => ({ TRAIN_ID: id, LINECODE: code, LINE: line, DESTINATION: dest, SCHED_DEP_DATE: when(min), TRACK: track, STATUS: '', SEC_LATE: '0', STOPS: stops });
      const boards = {
        SE: [it('3847', 'NE', 'Northeast Corrdr', 'Trenton &#9992', 'B', 22, [stop('SE', 'Secaucus Upper Lvl', 22), stop('NP', 'Newark Penn Station', 32), stop('NA', 'Newark Airport', 36), stop('TR', 'Trenton', 80)]),
          it('3844', 'NE', 'Northeast Corrdr', 'New York', 'A', 30, [stop('SE', 'Secaucus Upper Lvl', 30), stop('NY', 'New York Penn Station', 40)])],
        TS: [it('1157', 'BC', 'Bergen Co. Line ', 'Suffern', 'H', 12, [stop('TS', 'Secaucus Lower Lvl', 12), stop('SF', 'Suffern', 70)]),
          it('1116', 'ML', 'Main Line', 'Hoboken', 'E', 26, [stop('TS', 'Secaucus Lower Lvl', 26), stop('HB', 'Hoboken', 36)])],
        HB: [it('1213', 'ML', 'Main Line', 'Waldwick -SEC', '5', 6, [stop('HB', 'Hoboken', 6), stop('TS', 'Secaucus Lower Lvl', 13), stop('WK', 'Waldwick', 50)])],
        XU: [it('7001', 'MW', 'Meadowlands Rail', 'Secaucus', '1', 5, [stop('XU', 'Meadowlands Sports Complex', 5), stop('TS', 'Secaucus Lower Lvl', 15)])],
      };
      const asked = [];
      const routes = [[/\/njt\?station=[A-Z0-9]{2}\b/, (route) => {
        const code = /station=(\w+)/.exec(route.request().url())[1];
        asked.push(code);
        route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ STATION: code, ITEMS: boards[code] || [], MESSAGES: [], ARRIVALS: [] }) });
      }]];
      const p = await h.open('se.html', { settle: 2000, routes });
      const r = await p.evaluate(() => ({
        rows: board.departures.filter((x) => x.carrier === 'njt').map((x) => `${x.train} ${x.where} ${x.track} ${x.at}`),
        shown: [...document.querySelectorAll('#rows > li')].map((li) => `${(li.querySelector('.level') || {}).textContent || ''} ${li.innerText}`.replace(/\s+/g, ' ')),
        watch: pushWatchable(board.departures.find((x) => x.train === '1157')),
      }));
      t.check(asked.includes('SE') && asked.includes('TS'), `the board asks NJ Transit for both levels (${[...new Set(asked)].join(', ')})`);
      t.check(r.rows.join(' | ') === '1157 Lower level H TS | 3847 Upper level B SE | 1116 Lower level E TS | 3844 Upper level A SE',
        `both levels' trains, in time order, each with its own level and track (${r.rows.join(' | ')})`);
      t.check(r.shown.some((x) => /Lower.*Suffern/.test(x)) && r.shown.some((x) => /Upper.*Trenton/.test(x)), `the board shows the lower level's Suffern train and the upper level's Trenton train (${r.shown.slice(0, 3).join(' | ').slice(0, 220)})`);
      t.check(r.watch && r.watch.st === 'TS' && r.watch.k === 'njt-TS-1157', `a watch on a lower-level train asks NJ Transit's TS for it (${JSON.stringify(r.watch && { st: r.watch.st, k: r.watch.k })})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      // Hoboken: a Main Line train to Secaucus's lower level, then the upper
      // level's train to Newark Airport (Secaucus's own board, SE).
      const hb = await h.open('hb.html', { settle: 2000, routes });
      await hb.evaluate(() => loadNjtSe());
      await hb.waitForFunction(() => njtSe.length > 0, null, { timeout: 15000 }).catch(() => {});
      const ewr = await hb.evaluate(() => njHubAirportOptions('EWR', Date.now() / 1000).map((o) => o.legs.map((l) => l[1].replace(/<[^>]+>/g, '')).join(' / ')));
      t.check(ewr.some((x) => /train 1213 to Secaucus Junction/.test(x) && /Change at Secaucus for NJ Transit train 3847 to Newark Airport \(upper level\), track B/.test(x)),
        `Hoboken to Newark Airport: train 1213 to Secaucus, then train 3847 from the upper level (${ewr.join(' || ').slice(0, 300)})`);
      t.check(!hb.errors.length, `no errors at Hoboken${hb.errors.length ? `: ${hb.errors[0]}` : ''}`);
      await hb.close2();
      // The Meadowlands on an event day: its train to Secaucus, then the upper
      // level's train to New York.
      const ml = await h.open('mls.html', { settle: 2000, routes });
      await ml.evaluate(() => loadNjtSe());
      await ml.waitForFunction(() => njtSe.length > 0, null, { timeout: 15000 }).catch(() => {});
      const ny = await ml.evaluate(() => njIntoCity(Date.now() / 1000).map((o) => o.legs.map((l) => l[1].replace(/<[^>]+>/g, '')).join(' / ')));
      t.check(ny.some((x) => /train 7001 to Secaucus Junction/.test(x) && /Change at Secaucus for NJ Transit train 3844 to New York Penn Station \(upper level\), track A/.test(x)),
        `the Meadowlands to New York: train 7001 to Secaucus, then train 3844 from the upper level (${ny.join(' || ').slice(0, 300)})`);
      t.check(!ml.errors.length, `no errors at the Meadowlands${ml.errors.length ? `: ${ml.errors[0]}` : ''}`);
      await ml.close2();
    },
  },
  {
    // Owner, Dec 15: "The flip board animation is a little choppy". A redraw
    // (every 10 s, and after each refresh) compared rows by their tiles, which
    // change as soon as a field starts turning, so it rebuilt every row that
    // was turning and its flip jumped to the end. Rows now compare by what
    // they are to show, and a row rebuilt for another reason keeps the tiles
    // still turning.
    name: 'Flip board: a redraw while a destination turns over leaves it turning; a row rebuilt mid-flip keeps the turning tiles',
    async run(h, t) {
      // (A tall screen, so the rows are on it: rows off screen don't animate.)
      const p = await h.open('index.html', { viewport: { width: 390, height: 2400 }, settle: 2500 });
      // (The Board style button, pressed without scrolling down to it.)
      await p.evaluate(() => document.querySelector('.style-seg button[data-style="flip"]').click());
      await p.waitForFunction(() => flipMode && document.querySelectorAll('#rows .f').length > 20 && !flapsMoving.size && !flipRunning && !flipQueue.length, null, { timeout: 30000 });
      const r = await p.evaluate(async () => {
        // (No refreshes meanwhile: a refresh swaps in a new board.)
        refresh = () => Promise.resolve();
        try { await loading; } catch {}
        const wait = (ms) => new Promise((res) => setTimeout(res, ms));
        const rowEl = (id) => [...document.querySelectorAll('#rows > li[data-rid]')].find((x) => x.dataset.rid === id);
        // A timed redraw, run now (as the scroll gate runs them once the page is still).
        const draw = () => { gate.running = true; try { renderRail(); } finally { gate.running = false; } };
        // A train in the feed (not one kept after it left it), on the screen.
        let li0 = null, row = null;
        for (const x of visibleRows(board[view], view)) {
          if (!board[view].includes(x) || x.tone === 'departed' || x.tone === 'stop') continue;
          const el = rowEl(String(x.id)), b = el && el.getBoundingClientRect();
          if (el && el.querySelector('.place .fl') && b.top >= 0 && b.bottom < innerHeight - 50) { li0 = el; row = x; break; }
        }
        if (!li0) return { none: true };
        const id = li0.dataset.rid;
        row.place = /montauk/i.test(row.place) ? 'Babylon' : 'Montauk';
        draw(); // the change: the destination starts turning over
        const li1 = rowEl(id), fl1 = li1.querySelector('.place .fl');
        await wait(150);
        const turning = flapsMoving.size + flipQueue.length + flipRunning;
        draw(); // a redraw while it turns
        const li2 = rowEl(id);
        row.changeStatus = 'Test note'; // something else in the row changes: it is rebuilt
        draw();
        const li3 = rowEl(id), fl3 = li3.querySelector('.place .fl');
        const stillTurning = [...flapsMoving].some((m) => m.ft.isConnected) || flipQueue.length > 0;
        for (let i = 0; i < 80 && (flapsMoving.size || flipRunning || flipQueue.length); i++) await wait(100);
        const shown = [...fl3.querySelectorAll('.f > .t b')].map((b) => b.textContent).join('').trim();
        return { turning, kept: li2 === li1, rebuilt: li3 !== li1, carried: fl3 === fl1, stillTurning, shown, want: row.place.toUpperCase(), note: /Test note/.test(li3.textContent) };
      });
      if (!t.check(!r.none, 'a row with a destination on the screen')) { await p.close2(); return; }
      t.check(r.turning > 0, `the new destination turns over (${r.turning} flaps moving or waiting)`);
      t.check(r.kept, 'a redraw while it turns keeps the row (and its flip)');
      t.check(r.rebuilt && r.carried && r.note, `a row rebuilt mid-flip (a note added) keeps the destination's turning tiles (rebuilt ${r.rebuilt}, carried ${r.carried})`);
      t.check(r.stillTurning, 'still turning after both redraws');
      t.check(r.shown === r.want, `it lands on the new name (${r.shown} / ${r.want})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
];
