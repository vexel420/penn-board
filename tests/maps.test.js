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
    // Owner, Dec 29: "What about Amtrak? Perhaps we can add that to the queue of work too?"
    // Amtrak's notices come a train at a time; the line is in the heading. (Sample text.)
    name: 'Amtrak notices: a stretch, a bridge or tunnel, or a station on the train\'s line gets the map; a delay with no place doesn\'t',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1500 });
      await p.evaluate(() => loadAmtrakData());
      const r = await p.evaluate(() => {
        const mk = (type, text) => ({ id: `amtk-t${type}`, carrier: 'amtrak', type, lines: [], text });
        const at = (type, text) => { const m = lirrModel(mk(type, text)); return m ? `${m.kind} ${m.routes.join('/')} @ ${[...m.affected].sort().join(',')} here=${m.here}` : 'none'; };
        return [
          at('Train 171, Northeast Regional', 'Train 171 is currently stopped near Wilmington due to police activity.'),
          at('Train 2150, Acela', 'Acela 2150 is operating with delays due to a disabled train in the North River Tunnels.'),
          at('Train 643, Keystone Service', 'Service is suspended between Philadelphia and Harrisburg due to a downed wire.'),
          at('Train 141, Northeast Regional', 'This train accumulated a delay due to rail traffic en route.'),
          at('Train 283, Empire Service', 'Train 283 is delayed near Newark due to signal issues.'),
        ];
      });
      t.check(/^board Northeast Regional @ WIL here=NYP$/.test(r[0]), `"stopped near Wilmington": Wilmington on the Northeast Regional (${r[0]})`);
      t.check(/^board Acela @ NWK,NYP /.test(r[1]), `"in the North River Tunnels": Penn Station to Newark Penn, on the Acela (${r[1]})`);
      t.check(/^off Keystone Service @ /.test(r[2]) && /HAR/.test(r[2]) && /LNC/.test(r[2]) && /PHL/.test(r[2]), `"suspended between Philadelphia and Harrisburg": the Keystone's stations between (${r[2]})`);
      t.check(r[3] === 'none' && r[4] === 'none', `no place, or a place not on the train's line ("Newark" alone could be three stations): no map (${r[3]}; ${r[4]})`);
      await p.evaluate(() => { board.notices.rail = [...board.notices.rail, { id: 'amtk-test', carrier: 'amtrak', type: 'Train 643, Keystone Service', lines: [], text: 'Service is suspended between Philadelphia and Harrisburg due to a downed wire.' }]; return openChange('amtk-test'); });
      await p.waitForFunction(() => typeof changeMap !== 'undefined' && changeMap && changeMap._loaded, null, { timeout: 30000 });
      await p.waitForTimeout(1200);
      const m = await p.evaluate(() => ({ head: $('chg-h').textContent + ' | ' + $('chg-top').textContent.replace(/\s+/g, ' '), credit: document.querySelector('#chg-map .leaflet-control-attribution').textContent }));
      t.check(/Amtrak/.test(m.head) && /Keystone Service/.test(m.head) && /Amtrak timetable, drawn station to station/.test(m.credit), `the map: Amtrak, the line, its credit (${m.head.slice(0, 160)})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Owner, Dec 29, step 3 of the plan: NJ Transit's bus alerts name streets, its stops
    // are named by their corner ("Scotland Rd at Tremont Ave"): the route's stops there.
    name: 'NJ Transit bus alerts: the route\'s stops at the streets named get the map',
    async run(h, t) {
      const p = await h.open('pabt.html', { settle: 1500 });
      await p.evaluate(() => loadNjtBusStops());
      const r = await p.evaluate(() => {
        const mk = (route, text) => ({ id: `njtbus-t-${route}`, carrier: 'njtbus', type: /detour/i.test(text) ? 'Detour' : 'Service notice', lines: [route], text, activeNow: true });
        const at = (route, text) => { const m = lirrModel(mk(route, text)); return m ? `${m.kind} @ ${[...m.affected].map((x) => m.D.stops[x][0]).join(', ')}` : 'none'; };
        return [
          at('92', 'Bus route 92, is on a detour on Scotland Rd between Tremont St and Laurel St in Orange due to construction. Buses will use Heywood Ave, Lincoln Ave, Tremont Ave and Scotland Rd.'),
          at('92', 'We are currently experiencing 15-minute delays in both directions. Sorry for the inconvenience.'),
          at('92', 'Bus route 92 is on a detour on Scotland Rd between Tremont Ave and Argyle Ave due to a water main break.'),
          at('nope', 'Bus route nope is on a detour on Main St between A St and B St.'),
        ];
      });
      t.check(/^detour @ Scotland Rd at Tremont Ave(, Scotland Rd at Tremont Ave)?$/.test(r[0]), `"on Scotland Rd between Tremont St and Laurel St": the stop at Tremont (each way) (${r[0]})`);
      t.check(r[1] === 'none' && r[3] === 'none', `no place named, or a route not in the timetable: no map (${r[1]}; ${r[3]})`);
      t.check(/^detour @ /.test(r[2]) && /Tremont Ave/.test(r[2]) && /Chestnut St/.test(r[2]) && /Argyle Ave/.test(r[2]), `"between Tremont Ave and Argyle Ave": the stops from one to the other (${r[2]})`);
      await p.evaluate(() => { njtBusNotices = [{ id: 'njtbus-test', carrier: 'njtbus', type: 'Detour', lines: ['92'], text: 'Bus route 92 is on a detour on Scotland Rd between Tremont Ave and Argyle Ave due to a water main break.', activeNow: true }]; return openChange('njtbus-test'); });
      await p.waitForFunction(() => typeof changeMap !== 'undefined' && changeMap && changeMap._loaded, null, { timeout: 30000 });
      await p.waitForTimeout(1200);
      const m = await p.evaluate(() => ({ head: $('chg-h').textContent + ' | ' + $('chg-top').textContent.replace(/\s+/g, ' '), credit: document.querySelector('#chg-map .leaflet-control-attribution').textContent }));
      t.check(/NJ Transit/.test(m.head) && /Bus 92/.test(m.head) && /Detoured/.test(m.head) && /drawn stop to stop/.test(m.credit), `the map: the route, "Detoured", NJ Transit's credit (${m.head.slice(0, 160)})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Owner, Dec 29: the key for NJ Transit too ("NjT will be more complicated"), then
    // "Go ahead with the plan": its advisories on the rail map (docs/njt-data.json).
    name: 'NJ Transit advisories: a stretch, a bridge or a station gets the rail map; one train\'s news doesn\'t',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1500 });
      await p.waitForFunction(() => typeof njtData !== 'undefined' && njtData, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const mk = (text) => ({ id: `njt-${text.slice(0, 20)}`, carrier: 'njt', type: 'Service notice', lines: [], text, activeNow: true });
        const at = (text) => { const m = lirrModel(mk(text)); return m ? `${m.kind}: ${m.routes.map((x) => m.D.routes[x].name).join(', ')} @ ${[...m.affected].map((x) => m.D.stops[x][0]).join(', ')}` : 'none'; };
        return [
          at('Raritan Valley Line rail service is suspended between Raritan and High Bridge due to downed wires. NJ TRANSIT buses are cross-honoring.'),
          at('NEC and NJCL trains are subject to up to 20-minute delays in both directions due to a Portal Bridge malfunction.'),
          at('Morris & Essex trains are subject to 15-minute delays in both directions due to police activity near Summit.'),
          at('NJCL train #3297, the 11:18 PM from PSNY scheduled to arrive in Long Branch at 12:54 AM, is cancelled due to originally scheduled engineer not available.'),
          at('NJ TRANSIT monitoring anticipated Severe Weather for Thursday, December 24, 2026. Click HERE for more information.'),
          at('Midtown Direct trains are subject to delays of up to 30 minutes due to Amtrak overhead wire problems in the North River Tunnels.'),
        ];
      });
      t.check(r[0] === 'off: Raritan Valley Line @ Raritan, North Branch, White House, Lebanon, Annandale, High Bridge' || /^off: Raritan Valley Line @ /.test(r[0]) && r[0].includes('High Bridge') && r[0].includes('Raritan'), `"suspended between Raritan and High Bridge": the stretch, no trains (${r[0]})`);
      t.check(/^board: Northeast Corridor, North Jersey Coast Line @ Secaucus Junction, Newark Penn$/.test(r[1]), `"Portal Bridge": the stations either side, on the lines named (${r[1]})`);
      t.check(/^board: Morristown Line, Gladstone Branch @ Summit$/.test(r[2]), `"near Summit" on the Morris & Essex (${r[2]})`);
      t.check(r[3] === 'none' && r[4] === 'none', `a cancelled train, a weather watch: no map (${r[3]}; ${r[4]})`);
      t.check(/@ New York Penn Station, Secaucus Junction$/.test(r[5]), `"the North River Tunnels": New York Penn and Secaucus (${r[5]})`);
      // The map opens, with NJ Transit's credit.
      await p.evaluate(() => { board.notices.rail = [...(board.notices.rail || []), { id: 'njt-test', carrier: 'njt', type: 'Service notice', lines: [], text: 'Raritan Valley Line rail service is suspended between Raritan and High Bridge due to downed wires.', activeNow: true }]; return openChange('njt-test'); });
      await p.waitForFunction(() => typeof changeMap !== 'undefined' && changeMap && changeMap._loaded, null, { timeout: 30000 });
      await p.waitForTimeout(1200);
      const m = await p.evaluate(() => ({ paths: document.querySelectorAll('#chg-map .leaflet-overlay-pane path').length, credit: document.querySelector('#chg-map .leaflet-control-attribution').textContent, list: [...document.querySelectorAll('#chg-below li')].map((x) => x.textContent.trim()) }));
      t.check(m.paths > 2 && /NJ Transit timetable, drawn station to station/.test(m.credit) && m.list.some((x) => /High Bridge/.test(x)), `the map: the line, the stations listed, NJ Transit's credit (${m.paths} paths; ${m.credit}; ${m.list.slice(0, 3).join(", ")})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Owner, Dec 29: the same key for PATH ("Path is a small system it should be easy").
    // PATH's own wording, from its alerts of Dec 28-29.
    name: 'PATH alerts: the spot each names, in PATH\'s own spellings; a direction or a tube',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1500 });
      const r = await p.evaluate(() => {
        const at = (text) => { const m = pathModel({ id: 'p', carrier: 'path', text }); return m ? `${Object.entries(m.state).map(([k, v]) => `${k} ${v}`).join(', ')} @ ${[...m.spots].sort().join(' ') || '-'} (${m.cause})` : 'none'; };
        return [
          at('11:23 AM: JSQ-33 delayed. Crew reported a track condition at 33 St. HOB-33, HOB-WTC, NWK-WTC running normal service.'),
          at('JSQ-33, HOB-33 delayed. Crew reported weather related signal problems between HOB, NWPT, CHRS St. Alternate Travel: https://www.panynj.gov/path_alt'),
          at('05:02 PM: PATHAlert: JSQ-33 delayed. PAPD responding to a reported incident at NWPT. NWK-WTC, HOB-WTC, HOB-33 running.'),
          at('NWK-WTC delayed. Newark-bound trains held for a disabled train at Harrison.'),
          at('HOB-WTC delayed. Signal problems in the uptown tubes.'),
          at('NWK-WTC delayed. Signal problems at Pavonia/Newport.'),
        ];
      });
      t.check(r[0] === 'JSQ-33 delay, HOB-33 run, HOB-WTC run, NWK-WTC run @ 33S (Track condition)', `"a track condition at 33 St" (${r[0]})`);
      t.check(r[1].endsWith('@ CHR HOB NEW (Signal problems)'), `"between HOB, NWPT, CHRS St": all three (${r[1]})`);
      t.check(/@ NEW \(Police activity|@ NEW \(Delays here/.test(r[2]), `"at NWPT" is Newport (${r[2]})`);
      t.check(/@ HAR \(Disabled train\)$/.test(r[3]), `"Newark-bound" is where trains go, not a spot; Harrison is (${r[3]})`);
      t.check(/@ CHR HOB NEW \(/.test(r[4]), `the uptown tubes: Hoboken and Newport to Christopher St (${r[4]})`);
      t.check(/@ NEW \(/.test(r[5]), `Newport's old name, Pavonia (${r[5]})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Owner, Dec 29: a "master key" from every past MTA alert (docs/alert-key.json,
    // scripts/build-alert-key.py), so wording the board hasn't seen still gets a map.
    name: 'The key to the MTA\'s place names: old names, spellings, bridges and tunnels, yards, two run together; a borough is no place',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && alertKey, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const at = (name, lines) => placeIds(name, lines).map(stationName).join() || '-';
        const spot = (text, lines, type = 'Delays') => { const m = delayModel({ id: 'k', carrier: 'subway', type, lines, text, desc: '', affected: {}, periods: [], activeNow: true }); return m ? m.at.map(stationName).join(' + ') : '-'; };
        return {
          renamed: [at('149 St-Grand Concourse', ['4']), at('Christopher St-Sheridan Sq', ['1']), at('Central Park North (110 St)', ['2', '3']), at('Jamaica Center-Parsons/Archer', ['E'])],
          spelled: [at('34 St - Hudson Yds', ['7']), at('Jackson Heights-Roosevelt Av', ['E', 'F']), at('W 4 St-Washington Sq', ['B', 'D']), at('Bedford Pk Blvd', ['4']), at('Avenue U', ['Q']), at('Queensboro Plz', ['7']), at('Roosevelt Av-Jackson Heights', ['F'])],
          same: [at('59 St', ['D', 'N', 'R']), at('City Hall', ['R']), at('Astoria - Ditmars Blvd', ['N']), at('Utica Av', ['3', '4']), at('207 St', ['A']), at('Cortlandt St', ['1']), at('36 St(Qns)', ['E', 'F', 'R'])],
          yards: [at('Jamaica Yard', ['E', 'F']), at('Coney Island Yard', ['D', 'F', 'N']), at('239 St Yard', ['2', '5']), at('Westchester Train Yards', ['6'])],
          split: [at('Far Rockaway/Lefferts Blvd', ['A']), at('14 St-Union Sq or Lexington Av/59 St', ['N', 'Q', 'R', 'W']), at('Lexington Av/53 St', ['E', 'M']), at('Myrtle Ave/Broadway', ['J']), at('Penn Station/Grand Central', ['E']), at('Parsons/Archer', ['E'])],
          none: [at('Brooklyn', ['4', '5']), at('Queens', ['7']), at('Manhattan', ['N']), at('A', ['A']), at('4', ['A', 'C', 'D'])],
          bridge: [spot('A S trains are delayed in both directions while the South Channel Bridge opens for marine traffic to pass.', ['A', 'H']), spot('[L] trains are running with delays while we address a signal problem in the Canarsie Tube.', ['L']), spot('Downtown C E trains are delayed while we request EMS for someone in need on a train at World Trade Center.', ['C', 'E'])],
        };
      });
      t.check(r.renamed.join() === '149 St-Hostos,Christopher St-Stonewall,110 St-Malcolm X Plaza,Jamaica Center-York College', `old names (${r.renamed})`);
      t.check(r.spelled.join() === '34 St-Hudson Yards,Jackson Hts-Roosevelt Av,W 4 St-Wash Sq,Bedford Park Blvd-Lehman College,Avenue U,Queensboro Plaza,Jackson Hts-Roosevelt Av', `other spellings (${r.spelled})`);
      t.check(r.same.join() === '59 St,City Hall,Astoria-Ditmars Blvd,Crown Hts-Utica Av,Inwood-207 St,WTC Cortlandt,36 St', `the one on the alert's lines (${r.same})`);
      t.check(r.yards.join() === 'Briarwood,Coney Island-Stillwell Av,Nereid Av,Westchester Sq-E Tremont Av', `a train yard: the station its tracks join (${r.yards})`);
      t.check(r.split.join('; ') === 'Far Rockaway-Mott Av,Ozone Park-Lefferts Blvd; 14 St-Union Sq,Lexington Av/59 St; Lexington Av/53 St; -; -; Jamaica Center-York College', `two places run together: a pin each; not a station's own slash; none for a street corner (which station?), the LIRR's Penn Station/Grand Central or Jamaica Center's old name (${r.split.join('; ')})`);
      t.check(r.none.every((x) => x === '-'), `a borough or a line's letter isn't a station (${r.none})`);
      t.check(r.bridge[0] === 'Broad Channel + Beach 67 St + Beach 90 St' && r.bridge[1] === '1 Av + Bedford Av' && r.bridge[2] === 'World Trade Center', `a bridge or tunnel: the stations at its ends (${r.bridge.join('; ')})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Owner, Dec 25: "We're missing maps for advisories".
    name: 'Notices of other kinds that name the spot get a map too (Express to Local, Stops Skipped, Reduced Service, a boarding change); schedules don\'t',
    async run(h, t) {
      const p = await h.open('index.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && lirrData, null, { timeout: 30000 });
      const r = await p.evaluate(() => {
        const S = (id, type, lines, text, desc, more = {}) => ({ id, carrier: 'subway', type, lines, text, desc, affected: {}, periods: [], activeNow: true, ...more });
        const near = 'What\u2019s Happening?\nWe\u2019re performing urgent track maintenance near Euclid Av\n\nBoarding Change:\nAt Nostrand Av, board trains on the lower-level local platform.\nTransfer between [A] and [C] at Jay St-MetroTech.';
        const list = [S('m1', 'Express to Local', ['A'], '[A] trains are running with delays in both directions. Queens-bound [A] local in Brooklyn.', near),
          S('m2', 'Stops Skipped', ['C'], '[C] trains are running with delays in both directions. Euclid Av-bound [C] express in Brooklyn.', near),
          S('m3', 'Reduced Service', ['2'], '[2] runs approximately every 15 minutes', '[2] operates on a modified schedule because trains are running on a single track at 3 Av-149 St.\n\nWhat\'s happening?\nTrack maintenance'),
          S('m4', 'Sunday Schedule', ['A', 'C'], 'Subways operate on a Sunday Schedule for Christmas Day', ''),
          S('m5', 'Station Notice', ['A'], 'At Euclid Av, use the elevator near Pitkin Av to exit', 'Board at the front.', { affected: { A: ['A55'] } })];
        const lirr = { id: 'm6', carrier: 'lirr', type: 'Boarding Change', lines: ['12'], text: 'You must be in the first four cars to exit at Forest Hills', desc: '', affected: { 12: ['55'] }, periods: [], activeNow: true };
        const out = list.map((n) => { const m = delayModel(n); return m ? `${m.at.map(stationName).join('+')}:${m.tag}` : null; });
        const rail = lirrModel(lirr);
        board.notices = { ...(board.notices || {}), subway: list };
        const btn = [skipMapBtn([list[1]]), delayMapBtn([list[0]])].map((x) => /See map/.test(x));
        openChange('m1');
        return { out, rail: rail && rail.kind, btn };
      });
      await p.waitForFunction(() => changeMap && changeMap._loaded, null, { timeout: 30000 });
      await p.waitForTimeout(1000);
      const label = await p.evaluate(() => [...document.querySelectorAll('#chg-map .cm-label')].map((x) => x.textContent).join(' | '));
      t.check(r.out[0] === 'Euclid Av:Track work here' && r.out[1] === r.out[0], `the A's and C's: the track work, not where to board or change (${r.out[0]}; ${r.out[1]})`);
      t.check(r.out[2] === '3 Av-149 St:Track work here', `the 2's single track (${r.out[2]})`);
      t.check(r.out[3] === null, `a schedule has no place: no map (${r.out[3]})`);
      t.check(r.out[4] === 'Euclid Av:Applies here', `a notice for one station the MTA lists (${r.out[4]})`);
      t.check(r.rail === 'board', `the LIRR's boarding change at Forest Hills (${r.rail})`);
      t.check(r.btn.join() === 'true,true', `"See map" under the trains' pills (${r.btn})`);
      t.check(/Euclid Av.*Track work here/.test(label), `named on the map (${label})`);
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
  {
    // Dec 25 (owner: "make sure the … reroute notices are loaded with maps
    // included"): five of the feed's changes had no map, as the MTA sent no
    // stations with them; six said a line isn't running on the holiday. The texts
    // are the MTA's.
    name: 'Reroutes and skips the MTA sends without stations get a map from their words; a line not running on a holiday, all of it',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && subwayData.routes, null, { timeout: 30000 });
      const r = await p.evaluate(async () => {
        await loadSubwayShapes();
        const make = (id, line, type, text, desc = '', affected = {}) => ({ id, carrier: 'subway', type, lines: [].concat(line), text, desc, affected, activeNow: true, periods: [[Date.now() / 1000 - 3600, Date.now() / 1000 + 7200]], where: [] });
        const names = (ids) => [...ids].map(stationName).sort();
        const read = (n) => { const m = changeModel(n); return m ? { route: m.route, also: m.also, bound: m.bound, closed: names(m.closed), via: m.via.map((v) => `${v.line} ${v.from}>${v.to}`), stops: m.via.flatMap((v) => (v.stops || []).map(stationName)) } : null; };
        const q = make('tQ', 'Q', 'Planned - Reroute', 'In Manhattan and Brooklyn, Coney Island-bound [Q] runs via the [R] from Canal St to DeKalb Av', 'Trains stop at City Hall, Cortlandt St, Rector St, Whitehall St-South Ferry, Court St and Jay St-MetroTech.');
        const ef = make('tE', ['E', 'F'], 'Planned - Stops Skipped', 'In Queens, Manhattan-bound [E][F] skips Sutphin Blvd and Briarwood', 'Note: [E] runs via the [F] in both directions between Briarwood and Jamaica-179 St during this time.');
        const out = {
          q: read(q),
          r: read(make('tR', 'R', 'Planned - Reroute', 'In Manhattan and Queens, Forest Hills-bound [R] runs via Roosevelt Island [F] from 57 St/7 Av to 36 St', 'Trains stop at Lexington Av/63 St, Roosevelt Island and 21 St-Queensbridge.')),
          d: read(make('tD', 'D', 'Planned - Reroute', 'In Brooklyn, Manhattan-bound [D] runs via the [N] from Coney Island-Stillwell Av to 36 St', 'Trains stop at 62 St/New Utrecht Av.')),
          n2: read(make('tN2', 'N', 'Planned - Reroute', 'In Lower Manhattan and Brooklyn, [N] runs via the [R] in both directions between Canal St and Atlantic Av-Barclays Ctr', 'Trains stop at City Hall, Cortlandt St, Rector St, Whitehall St-South Ferry, Court St, Jay St-MetroTech and DeKalb Av.')),
          skip: read(make('tN', 'N', 'Planned - Stops Skipped', 'In Brooklyn, Manhattan-bound [N] local skips 53 St, 45 St, 25 St, Prospect Av, 4 Av-9 St and Union St')),
          ef: read(ef), efLines: changeLines(ef).map(([l, c]) => `${l}: ${names(c)}`),
          cp: ['1', 'C'].map((l) => read(make(`tC${l}`, l, 'Planned - Stops Skipped', `In Manhattan, uptown [${l}] skips 103 St, Cathedral Pkwy-110 St and 116 St`, '', l === '1' ? { 1: ['119', '118', '117'] } : { C: ['A18', 'A17', 'A16'] })).closed.join()),
          bay: read(make('tB', 'R', 'Planned - Part Suspended', 'In Brooklyn, no [R] between 36 St and Bay Ridge-95 St - Late night [R] service is suspended')),
          nq: read(make('tNQ', ['N', 'Q'], 'Planned - Stops Skipped', 'In Manhattan, uptown [N][Q] skip Prince St, 8 St-NYU, 23 St and 28 St', '', { N: ['R22', 'R21', 'R19', 'R18'], Q: ['R22', 'R21', 'R19', 'R18'] })),
        };
        // Which trains the pill goes on, for a reroute that closes nothing: the ones heading into it.
        const n2 = make('tN2', 'N', 'Planned - Reroute', 'In Lower Manhattan and Brooklyn, [N] runs via the [R] in both directions between Canal St and Atlantic Av-Barclays Ctr', 'Trains stop at City Hall, Cortlandt St, Rector St, Whitehall St-South Ferry, Court St, Jay St-MetroTech and DeKalb Av.');
        const bare = { ...n2, desc: '' }; // (and with no stops listed: every station of the R's way)
        out.into = [n2, bare].map((x) => ['R16', 'R31'].map((id) => ['N', 'S'].filter((d) => headsInto(x, 'N', d, id)).join('')).join('/'));
        const real = board.notices.subway;
        const open = async (n) => {
          board.notices.subway = [n]; await openChange(n.id); await new Promise((k) => setTimeout(k, 1200));
          const x = { off: [...document.querySelectorAll('#chg-map .cm-label.off')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), key: [...document.querySelectorAll('#chg-top .cm-key li')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), list: [...document.querySelectorAll('#chg-below li')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()), drawn: document.querySelectorAll('#chg-map path').length };
          document.getElementById('change').close(); await new Promise((k) => setTimeout(k, 450)); return x;
        };
        try {
          out.qMap = await open(q); out.efMap = await open(ef);
          out.fg = await open(make('tFG', ['F', 'G'], 'Planned - Stops Skipped', 'In Brooklyn, some Coney Island-bound [F] and some Church Av-bound [G] trains will skip 4 Av/9 St, 15 St-Prospect Park, and Fort Hamilton Pkwy', '', { F: ['F23', 'F25'], G: ['F23', 'F25'] })); // (the MTA's own list, without the third)
          const w = subwayData.routes.W.normal.filter((id) => subwayData.stops[id]);
          const off = make('tW', 'W', 'No Scheduled Service', '[W] service is not operating because subways are running on a Sunday schedule for Christmas Day', 'Take the [N] or [R] instead.', { W: w.slice(0, w.indexOf('R27') + 1) });
          out.w = read(off); out.wMap = await open(off);
        } finally { board.notices.subway = real; }
        return out;
      });
      const has = (x, ...n) => n.every((k) => x.includes(k));
      t.check(r.q && r.q.via.join() === 'R R23>R30' && !r.q.closed.length && r.q.bound === 'Coney Island-bound' && r.q.stops.length === 6, `the Q via the R, from the R's platform at Canal St: its temporary stops, nothing closed (${JSON.stringify(r.q)})`);
      t.check(r.r && r.r.closed.join() === '5 Av/59 St,Lexington Av/59 St,Queens Plaza' && /^F R14>G20$/.test(r.r.via[0]), `the R via Roosevelt Island: to 36 St in Queens, not Brooklyn's (${JSON.stringify(r.r)})`);
      t.check(r.d && r.d.stops.join() === 'New Utrecht Av' && !has(r.d.closed, '62 St') && has(r.d.closed, '9 Av', '79 St', 'Bay 50 St'), `the D via the N stops only at 62 St/New Utrecht Av (${JSON.stringify(r.d)})`);
      t.check(r.n2 && !r.n2.closed.length && r.n2.bound === '' && r.n2.stops.length === 7, `"in both directions": the N stops at the R's stations, not "No trains" (${JSON.stringify(r.n2)})`);
      t.check(r.into.join() === 'S/N,S/N', `its "Reroute" pill: on downtown trains at Times Sq, on uptown ones at Atlantic Av (${r.into})`);
      t.check(r.skip && r.skip.closed.length === 6 && has(r.skip.closed, 'Union St', '53 St') && r.skip.bound === 'Manhattan-bound', `skipped stops by name (${r.skip && r.skip.closed})`);
      t.check(r.ef && r.ef.route === 'F' && r.ef.closed.join() === 'Briarwood,Sutphin Blvd', `"[E][F] skips Sutphin Blvd": the F's, not the E's Archer Av station (${JSON.stringify(r.ef)})`);
      t.check(r.efLines.join(' / ') === 'F: Briarwood,Sutphin Blvd / E: Briarwood' && r.efMap.off.join() === 'E and F trains skip Manhattan-bound' && r.efMap.key.some((x) => /^Manhattan-bound E F trains skip these stations$/.test(x)), `both lines on its map, each with its own stations for Where to (${r.efLines.join(' / ')}; ${JSON.stringify(r.efMap.off)}; ${r.efMap.key[1]})`);
      t.check(r.fg.off.join() === 'F and G trains skip One way only' && r.fg.key.some((x) => /^Some Coney Island-bound F and some Church Av-bound G trains skip these stations$/.test(x)), `two lines, each its own way (${JSON.stringify(r.fg.off)}; ${r.fg.key[1]})`);
      t.check(r.cp.every((x) => /^103 St,116 St[^,]*,Cathedral Pkwy \(110 St\)$/.test(x)), `"Cathedral Pkwy-110 St" is Cathedral Pkwy (110 St) (${r.cp.join(' / ')})`);
      t.check(r.fg.list.filter((x) => /Skipped/.test(x)).length === 3 && r.fg.list.some((x) => /^Fort Hamilton Pkwy Skipped$/.test(x)), `a station the headline names and the list leaves out (${r.fg.list.join(' | ')})`);
      t.check(r.bay && r.bay.closed.length === 7 && has(r.bay.closed, 'Bay Ridge-95 St', '45 St'), `36 St to Bay Ridge: Brooklyn's 36 St (${r.bay && r.bay.closed})`);
      t.check(r.nq && r.nq.also.join() === 'Q', `both lines named (${JSON.stringify(r.nq)})`);
      t.check(r.qMap.off.join() === 'No Q trains Coney Island-bound' && r.qMap.drawn > 20 && r.qMap.list.some((x) => /^City Hall Coney Island-bound Q trains stop here · follow the R signs$/.test(x)), `its map says which way (${JSON.stringify(r.qMap.off)}; ${r.qMap.list[1]})`);
      t.check(r.w && has(r.w.closed, 'Astoria-Ditmars Blvd', 'Times Sq-42 St', 'Whitehall St-South Ferry') && r.wMap.off.join() === 'No W trains' && r.wMap.key.some((x) => /^No W trains today$/.test(x)) && !r.wMap.key.some((x) => /trains running/.test(x)), `the W on a holiday: all of it grey (${JSON.stringify(r.wMap.key)})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Dec 25, every suspension and reroute in the MTA's feed read against its own
    // text: its list of stations has ends where trains do stop (137 St and 168 St
    // said "No trains"), and leaves out some they don't.
    name: 'A change\'s map goes by the notice\'s own words where the MTA\'s station list differs: the ends trains run to, stations left out',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 1500 });
      await p.waitForFunction(() => typeof subwayData !== 'undefined' && subwayData && subwayData.routes, null, { timeout: 30000 });
      const r = await p.evaluate(async () => {
        await loadSubwayShapes();
        const make = (id, line, type, text, desc, list) => ({ id, carrier: 'subway', type: `Planned - ${type}`, lines: [line], text, desc, affected: { [line]: list }, activeNow: true, periods: [[Date.now() / 1000 - 3600, Date.now() / 1000 + 7200]], where: [] });
        const names = (ids) => [...ids].map(stationName).sort();
        const read = (n) => { const m = changeModel(n); return { closed: names(m.closed), ends: names(m.stretchEnds), ids: [...m.closed] }; };
        const one = make('w1', '1', 'Part Suspended', 'In Upper Manhattan, no [1] between 137 St-City College and 168 St-Washington Hts', '[1] service operates in two sections:\n1. Between South Ferry and 137 St-City College, every 8 minutes (days/evenings)\n2. Between 168 St and Van Cortlandt Park-242 St, every 12 minutes (days/evenings)\n\n[shuttle bus icon] Free T204 shuttle buses run between 137 St-City College and 168 St, stopping at 145 St and 157 St.', ['112', '113', '114', '115']);
        const out = {
          one: read(one),
          j: read(make('w2', 'J', 'Part Suspended', 'In Manhattan, No [J] between Chambers St and Broad St', '[J] runs between Jamaica Center-York College and Chambers St, the last stop.', ['M21', 'M22', 'M23'])),
          n: read(make('w3', 'N', 'Reroute', 'In Brooklyn, Manhattan-bound [N] runs via the [D] from Coney Island-Stillwell Av to 36 St', 'Trains stop at 62 St/New Utrecht Av.\n\nFor service to 86 St, Avenue U, Kings Hwy, Bay Pkwy, 20 Av and 18 Av, take the [N] to 62 St/New Utrecht Av [accessibility icon] and transfer to a Coney Island-bound [N].\n\nFor service to Fort Hamilton Pkwy and 8 Av, take the [N] to 36 St and transfer to a Coney Island-bound [N].', ['R41', 'R40', 'R39', 'R36'])),
          e: read(make('w4', 'E', 'Reroute', 'World Trade Center-bound [E] runs via Roosevelt Island [F] from 21 St-Queensbridge, Queens to W 4 St-Wash Sq, Manhattan', 'Travel alternatives:\nFor Queens Plaza, use the nearby Queensboro Plaza [accessibility icon] | [7][N] station.\n\nFor Court Sq-23 St, take the [7] instead. \n\nFor Lexington Av/53 St, use the nearby Lexington Av/59 St [N]  station. Or, take the [4] local or [6] at 51 St to connect with the [7] at Grand Central-42 St [accessibility icon].\n\nFor 5 Av/53 St, use nearby [F] stations at 57 St or 47-50 Sts-Rockefeller Ctr.\n\nFor 7 Av, take the [D] instead.\n\nFor 50 St, 42 St-Port Authority, 34 St-Penn Station, 23 St and 14 St, take the [A] or use nearby [F] stations along 6 Av.\n\nTransfer stations:\nJackson Hts-Roosevelt Av/74 St-Broadway [accessibility icon] | [7][E][F]\n47-50 Sts-Rockefeller Ctr [accessibility icon] | [E][D][F]\n42 St-Port Authority/Times Sq/Bryant Park\n[7][A][E][D][F][N]\n34 St-Herald Sq [accessibility icon] | [E][D][F][N]\nW 4 St-Wash Sq [accessibility icon] | [A][E][D][F]', ['G21', 'F09', 'F11', 'F12', 'D14', 'A25', 'A27', 'A28', 'A30', 'A31', 'A32'])),
          a: read(make('w5', 'A', 'Part Suspended', 'No [A] between Euclid Av, Brooklyn and Lefferts Blvd/Howard Beach-JFK Airport, Queens', '[A] service operates in two sections:\n1. Between Inwood-207 St and Euclid Av\n2. Between Howard Beach-JFK Airport and Far Rockaway-Mott Av', ['A65', 'A64', 'A63', 'A61', 'A60', 'A59'])),
          two: read(make('w6', '2', 'Part Suspended', 'In Brooklyn, no [2] between Franklin Av and Flatbush Av', '[2] runs between Wakefield-241 St and Franklin Av via the [3] to/from Crown Hts-Utica Av, the last stop.', ['241', '242', '243', '244', '245', '246', '247'])),
          bridge: read(make('w7', 'N', 'Reroute', 'In Manhattan and Brooklyn, Coney Island-bound [N] local runs express via the Manhattan Bridge from Canal St to 36 St and skips DeKalb Av', 'For City Hall, Cortlandt St, Rector St, Whitehall St-South Ferry, Court St, Jay St-MetroTech and DeKalb Av, take a Coney Island-bound [Q] making these stops.\n\nTransfer between [N] and [Q] at 14 St-Union Sq or Atlantic Av-Barclays Ctr.\n\nFor 25 St , Prospect Av, 4 Av-9 St and Union St, take a local Manhattan-bound [D] or [N].', ['R23', 'R24', 'R25', 'R26', 'R27', 'R30', 'R31'])),
          end: read(make('w8', '2', 'Part Suspended', 'In the Bronx, no [2] at Wakefield-241 St', '[2] runs between Flatbush Av-Brooklyn College and Nereid Av, the last stop.', ['201'])),
        };
        // On the map, and the list under it.
        const real = board.notices.subway; board.notices.subway = [one];
        try {
          await openChange(one.id); await new Promise((k) => setTimeout(k, 1200));
          out.list = [...document.querySelectorAll('#chg-below li')].map((e) => e.innerText.replace(/\s+/g, ' ').trim());
          document.getElementById('change').close();
        } finally { board.notices.subway = real; }
        // Its labels: none over another, or under the map's buttons ("No E trains" sat on "E via F").
        board.notices.subway = [make('w9', 'E', 'Reroute', 'World Trade Center-bound [E] runs via Roosevelt Island [F] from 21 St-Queensbridge, Queens to W 4 St-Wash Sq, Manhattan', 'Trains stop at Roosevelt Island, Lexington Av/63 St, 57 St, 47-50 Sts-Rockefeller Ctr, 42 St-Bryant Pk, 34 St-Herald Sq, 23 St and 14 St [F] stations.', ['G21', 'F09', 'F11', 'F12', 'D14', 'A25', 'A27', 'A28', 'A30', 'A31', 'A32'])];
        try {
          await new Promise((k) => setTimeout(k, 700)); // (the first map's close goes back a page)
          await openChange('w9'); await new Promise((k) => setTimeout(k, 1500));
          const rect = (e) => e.getBoundingClientRect(), hit = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2;
          const ls = [...document.querySelectorAll('#chg-map .cm-label')], bs = [...document.querySelectorAll('#chg-map .leaflet-control')], say = (e) => e.innerText.replace(/\s+/g, ' ').trim();
          out.labels = ls.map(say);
          out.over = ls.flatMap((a, i) => [...ls.slice(i + 1), ...bs].filter((b) => hit(rect(a), rect(b))).map((b) => `${say(a)} / ${say(b)}`));
          document.getElementById('change').close();
        } finally { board.notices.subway = real; }
        // The last piece of track, past the last stop, isn't drawn as running.
        const m = changeModel(make('w8', '2', 'Part Suspended', 'In the Bronx, no [2] at Wakefield-241 St', '[2] runs between Flatbush Av-Brooklyn College and Nereid Av, the last stop.', ['201']));
        out.piece = lineSegments('2', m.closed, m.stretchEnds).segs.filter((x) => [x.a, x.b].includes('201')).map((x) => x.closed);
        return out;
      });
      const is = (x, ...n) => x.closed.join() === n.sort().join();
      t.check(is(r.one, '145 St', '157 St') && r.one.ends.join() === '137 St-City College,168 St-Washington Hts', `no 1 between 137 St and 168 St: trains run to both (${JSON.stringify(r.one)})`);
      t.check(r.list.some((x) => /^137 St-City College Trains run here$/.test(x)) && r.list.some((x) => /^145 St No trains$/.test(x)), `the list under its map (${r.list.join(' | ')})`);
      t.check(r.labels.some((x) => /^E ?via ?F$/.test(x)) && r.labels.some((x) => /^No E trains/.test(x)) && !r.over.length, `labels: the E's temporary route and its closed part, none over another or a button (${r.labels.join(' | ')}${r.over.length ? `; OVER: ${r.over.join(', ')}` : ''})`);
      t.check(is(r.j, 'Fulton St', 'Broad St'), `the J: "and Chambers St, the last stop" (${r.j.closed})`);
      t.check(r.n.closed.length === 11 && r.n.closed.includes('86 St') && r.n.closed.includes('8 Av') && r.n.ids.every((id) => !/^Q/.test(id)), `the N via the D: the eight it misses that the list leaves out, 86 St in Brooklyn (${r.n.closed})`);
      t.check(r.e.closed.includes('42 St-Port Authority Bus Terminal') && !r.e.closed.includes('W 4 St-Wash Sq') && r.e.closed.length === 10, `the E down the F: a change at Bryant Park isn't a stop at Port Authority (${r.e.closed})`);
      t.check(r.a.closed.length === 9 && ['Grant Av', 'Aqueduct Racetrack', 'Aqueduct-N Conduit Av'].every((x) => r.a.closed.includes(x)) && r.a.ends.includes('Euclid Av') && r.a.ends.includes('Howard Beach-JFK Airport'), `both branches of the A (${r.a.closed})`);
      t.check(r.two.closed.length === 7 && !r.two.closed.includes('Nostrand Av') && r.two.ends.join() === 'Franklin Av-Medgar Evers College', `not the 3's Nostrand Av, beside the 2's track (${r.two.closed})`);
      t.check(r.bridge.closed.length === 11 && ['Court St', 'Union St', '25 St'].every((x) => r.bridge.closed.includes(x)) && !r.bridge.closed.includes('Canal St') && !r.bridge.closed.includes('Atlantic Av-Barclays Ctr'), `an N local sent express over the bridge (${r.bridge.closed})`);
      t.check(is(r.end, 'Wakefield-241 St') && r.end.ends.join() === 'Nereid Av' && r.piece.length > 0 && r.piece.every(Boolean), `past the last stop: grey (${JSON.stringify(r.end)}; ${r.piece})`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
];
