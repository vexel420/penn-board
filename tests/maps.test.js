// Maps: turned to Manhattan's grid, and the Q-via-the-R reroute drawn right.
module.exports = [
  {
    name: 'Q via the R: the bypassed bridge is grey, the temporary route is not',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 2000 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData, null, { timeout: 30000 });
      await p.evaluate(() => {
        board.notices = board.notices || {};
        board.notices.subway = [{ id: 'qtest', carrier: 'subway', type: 'Reroute', text: '[Q] trains run via the [R] between DeKalb Av and Canal St',
          desc: 'Brooklyn-bound and Manhattan-bound [Q] trains run via the [R] from DeKalb Av to Canal St.', affected: { Q: ['R29', 'R28', 'R27', 'R26', 'R25', 'R24'] } }];
        openChange('qtest', 1);
      });
      await p.waitForFunction(() => typeof changeMap !== 'undefined' && changeMap && changeMap._loaded, null, { timeout: 30000 });
      await p.waitForTimeout(1500);
      const r = await p.evaluate(() => {
        const grey = [];
        changeMap.eachLayer((l) => { if (l.options && l.options.dashArray === '8 7' && l.getLatLngs) grey.push(l.getBounds()); });
        // The Manhattan Bridge, between Canal St and DeKalb Av.
        const bridge = L.latLng(40.7075, -73.9905);
        const rector = L.latLng(40.70722, -74.013342);
        return {
          bearing: changeMap.getBearing ? Math.round(changeMap.getBearing()) : null,
          bridgeGrey: grey.some((b) => b.pad(0.05).contains(bridge)),
          rectorGrey: grey.some((b) => b.contains(rector) && b.getNorth() - b.getSouth() < 0.01),
          label: [...document.querySelectorAll('#chg-map .cm-label')].some((x) => /No Q trains/.test(x.textContent)),
        };
      });
      t.check(r.bearing === 331, `map turned to the grid (bearing ${r.bearing})`);
      t.check(r.bridgeGrey, 'the Manhattan Bridge stretch is dashed grey');
      t.check(!r.rectorGrey, 'the temporary route (Rector St) is not grey');
      t.check(r.label, '"No Q trains" label shown');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Tapping a station name zooms in and shows its entrances',
    async run(h, t) {
      const p = await h.open('gct.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData, null, { timeout: 30000 });
      await p.evaluate(() => openReroute({ route: '6', svc: 'local', train: { stops: ['631', '630', '629', '628', '627', '626'] } }));
      await p.waitForFunction(() => typeof rerouteMap !== 'undefined' && rerouteMap && rerouteMap._loaded, null, { timeout: 30000 });
      await p.waitForTimeout(1200);
      await p.click('#reroute-stops li:nth-child(4) .stn-zoom');
      await p.waitForTimeout(2500);
      const r = await p.evaluate(() => ({ zoom: rerouteMap.getZoom(), ents: document.querySelectorAll('#reroute-map .ent').length }));
      t.check(r.zoom >= 17, `zoomed to street level (${r.zoom})`);
      t.check(r.ents > 0, `entrances shown (${r.ents})`);
      t.check(!p.errors.length, 'no errors');
      await p.close2();
    },
  },
  {
    name: 'A delay notice that names a place gets a map with the problem spot',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        board.notices = board.notices || {};
        board.notices.subway = [{ id: 'dtest', carrier: 'subway', type: 'Severe Delays', lines: ['A', 'B', 'C', 'D'],
          text: '[A][B][C][D] trains are running with severe delays in both directions.',
          desc: 'What Happened?\nWe removed debris from the tracks that caused multiple trains\u2019 brakes to activate near 135 St.' }];
        const m = delayModel(board.notices.subway[0]);
        openChange('dtest');
        return { at: m ? m.at.map((x) => stationName(x)) : null, lines: m ? m.lines.join('') : '' };
      });
      await p.waitForFunction(() => typeof changeMap !== 'undefined' && changeMap && changeMap._loaded, null, { timeout: 30000 });
      await p.waitForTimeout(1200);
      const label = await p.evaluate(() => [...document.querySelectorAll('#chg-map .cm-label')].some((x) => /Problem here/.test(x.textContent) && /135 St/.test(x.textContent)));
      t.check(r.at && r.at[0] === '135 St', `problem spot read from the notice (${r.at})`);
      t.check(r.lines === 'ABCD', 'all four lines drawn');
      t.check(label, '"135 St · Problem here" label on the map');
      // The station list under the map: tap one to zoom in, with its entrances.
      const chips = await p.evaluate(() => [...document.querySelectorAll('#chg-below .zchip')].map((x) => x.textContent));
      t.check(chips.some((x) => /135 St/.test(x) && /Problem here/.test(x)), `station list under the map (${chips.length}: ${chips.slice(0, 4).join(' | ')})`);
      await p.evaluate(() => [...document.querySelectorAll('#chg-below .zchip')].find((x) => /Problem here/.test(x.textContent)).click());
      await p.waitForTimeout(2200);
      const z = await p.evaluate(() => ({ zoom: changeMap.getZoom(), ents: document.querySelectorAll('#chg-map .ent').length }));
      t.check(z.zoom >= 17, `tapping it zooms in (${z.zoom})`);
      t.check(z.ents > 0, `entrances shown (${z.ents})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Dec 14 sweep: notices write "3 Av/149 St" and "4 Av/9 St" for 3 Av-149 St
    // and 4 Av-9 St (the [F][G]'s had no map), and the [2][5]'s map put
    // "Problem here" at 149 St-Hostos and E 180 St, where some trains end.
    name: 'A delay notice\'s problem spot: a station written with a slash; not where trains end, nor a platform',
    async run(h, t) {
      const p = await h.open('hub149.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const at = (n) => { const m = delayModel(n); return m ? m.at.join(' ') : null; };
        return {
          two: at({ id: 'd25', carrier: 'subway', type: 'Delays', lines: ['2', '5'],
            text: '[2][5] trains are running with delays in both directions while we perform track maintainence near 3 Av/149 St.',
            desc: 'Some uptown [5] trains will end at 149 St-Hostos. Some downtown [2][5] trains will end at E 180 St. Wakefield-241 St-bound [2] and Eastchester-Dyre Av-bound [5] trains will arrive on the downtown platform at 3 Av/149 St. Listen for announcements to hear how your train will operate.' }),
          fg: at({ id: 'dfg', carrier: 'subway', type: 'Delays', lines: ['F', 'G'],
            text: 'Coney Island-Stillwell Av-bound [F] and Church Av-bound [G] trains are running with delays after we performed track maintenance near 4 Av/9 St.' }),
          lex: [findStation('Lexington Av/59 St', ['N']), findStation('Lexington Av-59 St', ['N']), findStation('59 St', ['R'])],
          xfer: [findStations('Lexington Av/59 St', ['N', 'R', 'W']), findStations('3 Av/149 St', ['2', '5']), findStations('42 St-Port Authority/Times Sq-42 St', ['A', 'C', 'E', '1', '2', '3'])],
        };
      });
      t.check(r.two === '221', `[2][5]: the problem spot is 3 Av-149 St alone (${r.two})`);
      t.check(r.fg === 'F23', `[F][G]: "near 4 Av/9 St" is 4 Av-9 St (${r.fg})`);
      t.check(r.lex[0] === 'R11' && r.lex[1] === 'R11', `Lexington Av/59 St found written either way (${r.lex.slice(0, 2)})`);
      t.check(r.lex[2] === 'R41', `"59 St" on the R is still Brooklyn's 59 St (${r.lex[2]})`);
      t.check(r.xfer[0].join() === 'R11' && r.xfer[1].join() === '221', `a transfer station with a slash in its name is that one station (${r.xfer[0]}; ${r.xfer[1]})`);
      t.check(r.xfer[2].length === 2, `a complex written with a slash is still both its stations (${r.xfer[2]})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Owner, Dec 14: "Be sure to check if a map is justified for all
    // advisories". Metro-North's "Buses replace trains between Bridgeport and
    // Waterbury" (its line, no stations) had none; and every LIRR map said
    // Penn Station was "You are here", even at UBS Arena or Jamaica.
    name: 'Metro-North and LIRR change maps: the stretch a notice names; You are here at the board\'s own station',
    async run(h, t) {
      const labels = (p) => p.evaluate(() => [...document.querySelectorAll('#chg-map .cm-label')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
      const g = await h.open('gct.html', { settle: 1500 });
      await g.waitForFunction(() => typeof mnrData !== 'undefined' && mnrData && typeof lirrData !== 'undefined' && lirrData, null, { timeout: 30000 });
      const r = await g.evaluate(() => {
        const n = { id: 'mtest', carrier: 'mnr', type: 'Planned - Substitute Buses', lines: ['6'], text: 'Buses replace trains between Bridgeport and Waterbury',
          desc: 'Please build in extra travel time, as buses towards Bridgeport leave earlier than scheduled train times.\n\nWhat\u2019s Happening?\nCTDOT, in partnership with Metro-North, are upgrading stations.' };
        board.notices.rail = [...(board.notices.rail || []).filter((x) => x.id !== 'mtest'), n];
        renderServiceNotices();
        const m = lirrModel(n), tt = lirrModel({ ...n, id: 'tt-mnr-x', lines: [] });
        const none = [lirrModel({ id: 'm2', carrier: 'mnr', type: 'Special Schedule', lines: ['1', '2', '3'], text: 'The Hudson, Harlem, and New Haven Lines run on a Friday schedule' }),
          lirrModel({ id: 'm3', carrier: 'mnr', type: 'Some Delays', lines: ['3'], text: 'The 8:59am train from Stamford to Grand Central is operating 10-15 minutes late because of a mechanical issue.' })];
        return { routes: m && m.routes.join(), stns: m ? [...m.affected].map((id) => mnrData.stops[id][0]) : [], here: m && m.here, text: m ? m.text : '', tt: tt ? tt.affected.size : 0, none: none.map(Boolean) };
      });
      // (The board redraws when the screen is quiet: wait for it.)
      r.btn = await g.waitForFunction(() => !!document.querySelector('[data-change="mtest"]'), null, { timeout: 15000 }).then(() => true, () => false);
      await g.evaluate(() => openChange('mtest'));
      t.check(r.routes === '6' && r.stns.join(', ') === 'Bridgeport, Stratford, Derby-Shelton, Ansonia, Seymour, Beacon Falls, Naugatuck, Waterbury', `the Waterbury line, Bridgeport to Waterbury (${r.routes}: ${r.stns.join(', ')})`);
      t.check(r.tt === 8, `TrainTime's copy, naming no line, finds it too (${r.tt})`);
      t.check(r.none.every((x) => !x), 'no map for a special schedule or one late train');
      t.check(r.btn, 'See map on the notice');
      t.check(r.here === '1' && !/CTDOT/.test(r.text), `You are here: Grand Central; the MTA's text without "What's Happening" (${r.here})`);
      await g.waitForFunction(() => typeof changeMap !== 'undefined' && changeMap && changeMap._loaded, null, { timeout: 30000 });
      await g.waitForTimeout(1200);
      const gl = await labels(g), head = await g.evaluate(() => $('chg-h').textContent + ' | ' + $('chg-top').textContent.replace(/\s+/g, ' '));
      t.check(gl.some((x) => /Grand Central/.test(x) && /You are here/.test(x)), `"Grand Central · You are here" (${gl.slice(0, 4).join(' | ')})`);
      t.check(gl.some((x) => /Derby-Shelton/.test(x) && /Buses/.test(x)), 'an affected station labelled Buses');
      t.check(/Metro-North/.test(head) && /Waterbury Line/.test(head) && /Buses replace trains/.test(head), `header and key (${head.slice(0, 120)})`);
      await g.click('#chg-top .cm-go');
      // (Under a full run's load the list can take longer than a moment: wait for it.)
      await g.waitForFunction(() => document.querySelectorAll('#chg-below .cm-stn').length >= 8, null, { timeout: 15000 }).catch(() => {});
      const v2 = await g.evaluate(() => ({ cards: [...document.querySelectorAll('#chg-below .cm-stn')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()), back: $('chg-top').textContent }));
      t.check(v2.cards.length === 8 && /Waterbury/.test(v2.cards[0]), `getting around it: the 8 stations with their lines (${v2.cards[0]})`);
      t.check(/Whole line/.test(v2.back), 'back to the whole line');
      t.check(!g.errors.length, `no errors${g.errors.length ? `: ${g.errors[0]}` : ''}`);
      await g.close2();

      const u = await h.open('ubs.html', { settle: 1500 });
      await u.waitForFunction(() => typeof lirrData !== 'undefined' && lirrData, null, { timeout: 30000 });
      const ur = await u.evaluate(() => {
        const n = { id: 'ltest', carrier: 'lirr', type: 'Planned - Stops Skipped', lines: ['2'], text: 'Westbound trains skip Elmont-UBS Arena, Queens Village, and Hollis', affected: { 2: ['359', '175', '89'] } };
        board.notices.rail = [...(board.notices.rail || []).filter((x) => x.id !== 'ltest'), n];
        openChange('ltest');
        return lirrModel(n).here;
      });
      await u.waitForFunction(() => typeof changeMap !== 'undefined' && changeMap && changeMap._loaded, null, { timeout: 30000 });
      await u.waitForTimeout(1200);
      const ul = await labels(u);
      t.check(ur === '359' && ul.some((x) => /Elmont-UBS Arena/.test(x) && /You are here/.test(x) && /Skipped/.test(x)), `UBS Arena: "Elmont-UBS Arena · You are here · Skipped" (${ul.join(' | ')})`);
      t.check(!ul.some((x) => /Penn Station/.test(x)), 'not Penn Station');
      t.check(!u.errors.length, `no errors${u.errors.length ? `: ${u.errors[0]}` : ''}`);
      await u.close2();
    },
  },
  {
    name: 'Every subway station has entrances (complex stations take the complex\'s)',
    async run(h, t) {
      const fs = require('fs'), path = require('path');
      const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'subway-data.json'), 'utf8'));
      const e = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'docs', 'subway-entrances.json'), 'utf8'));
      const missing = Object.keys(d.stops).filter((id) => !(e[id] || []).length);
      t.check(!missing.length, `all ${Object.keys(d.stops).length} stations have entrances${missing.length ? `; none at ${missing.join(' ')}` : ''}`);
      t.check((e['725'] || []).length > 0, 'Times Sq (7) has entrances');
    },
  },
  {
    name: 'A service change map lists its stations under the map',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData, null, { timeout: 30000 });
      await p.evaluate(() => {
        board.notices = board.notices || {};
        board.notices.subway = [{ id: 'ztest', carrier: 'subway', type: 'Part Suspended', lines: ['1'], text: 'No [1] trains between 96 St and 137 St-City College',
          affected: { 1: ['120', '119', '118', '117', '116', '115'] } }];
        openChange('ztest', 1);
      });
      await p.waitForTimeout(800);
      const chips = await p.evaluate(() => [...document.querySelectorAll('#chg-below .zchip')].map((x) => x.textContent.replace(/\s+/g, ' ').trim()));
      t.check(chips.some((x) => /You are here/.test(x)), 'You are here listed');
      t.check(chips.filter((x) => /No trains/.test(x)).length >= 5, `closed stations listed (${chips.length} chips)`);
      t.check(chips.some((x) => /Trains run here/.test(x)), 'the open stations either side listed');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
];
