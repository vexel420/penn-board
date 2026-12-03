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
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
];
