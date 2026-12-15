// Hubs (owner, Nov 25: "port all of the same features to both"): every
// station board runs the same engine (feeds.js + docs/board/ + airport.js); this
// file is what differs between them. Every hub gets every shared feature
// ("To the airport" included, owner Nov 30) unless its entry turns one off
// (`airport: false`). The data builds (scripts/hubs.py) read
// each hub's subway stations from here too, so a new hub needs only an entry. A page picks its hub by setting
// window.HUB_ID before loading this file ('nyp' if it doesn't).
(function () {
  const HUBS = {
    nyp: {
      tab: { code: 'NYP', serves: 'Amtrak, LIRR, NJ Transit, subway, PATH', label: 'Penn', bg: '#7d2f26', ink: '#e6b751' }, // the board switcher (phones) and the station menu (computers), owner Nov 26
      venueAlias: 'Madison Square Garden', // (listed with the stadiums and arenas too)
      id: 'nyp', page: 'index.html', name: 'Penn Station', short: 'Penn', kicker: 'New York', title: 'Penn Station', subwayTab: 'subway and PATH',
      pill: { href: 'gct.html', label: 'Grand Central' },
      ll: [40.7506, -73.9935],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=34+St-Penn+Station,+New+York,+NY&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Penn+Station,+New+York,+NY&dirflg=r' },
      // Subway stations at the hub, their lines, and how each direction is named.
      stations: [{ id: '128', lines: ['1', '2', '3'] }, { id: 'A28', lines: ['A', 'C', 'E'] }],
      // The station's name over the subway panel, and minutes to walk between its subway stations.
      subwayName: '34 St–Penn Station', subwayWalk: 8,
      dirs: { '128': { N: 'Uptown and the Bronx', S: 'Downtown and Brooklyn' }, A28: { N: 'Uptown and Queens', S: 'Downtown and Brooklyn' } },
      subwayFeeds: ['gtfs', 'gtfs-ace', 'gtfs-bdfm'],
      subwayAlerts: 'subway',
      // Railroads on the board, and the LIRR's stop id for this hub in its timetable.
      rails: ['lirr', 'njt', 'amtrak'], lirrStop: '237', lirrCode: 'NYK',
      // Where to board each track (owner, Dec 1), shown once a track is posted.
      // Moynihan: its official map (moynihantrainhall.nyc, "Map & Directory",
      // 2023-10-04): the train hall's concourse gives "Access to: Tracks 5–16";
      // "Access to tracks 17–21 only via the WEC" (West End Concourse, "Access
      // to: Tracks 5–21"), by the stair and elevator marked "Subway & WEC,
      // Tracks 17–21"; closed 1–5 AM ("please use Penn Station").
      // Penn Station's own concourses: Jason Gibbs's unofficial guide to Penn
      // Station (jasongibbs.com, Rev. 2022-06-15), its Lower and Upper Level
      // maps and its words on elevators ("to tracks 1-12 ... at the Exit
      // Concourse and the NJ Transit Concourse"; "to tracks 13-21 ... at the
      // Central Concourse"). [first, last, text]; boardFromHtml leaves Moynihan
      // out while it's closed.
      boardFrom: [
        [1, 4, 'Board from the NJ Transit or Main concourse · elevators: Exit and NJ Transit concourses'],
        [5, 12, 'Board from Moynihan Train Hall or the NJ Transit or Main concourse · elevators at all three'],
        [13, 16, 'Board from Moynihan Train Hall or the LIRR or Main concourse · elevators: Moynihan and the Central Concourse'],
        [17, 21, 'Board from the LIRR concourse, or from Moynihan via the West End Concourse · elevators: Central Concourse, and Moynihan down to the West End Concourse'],
      ],
      // The way out from an arriving train's track (owner, Dec 13: "track to
      // exit was supposed to be enabled a long time ago"): the street exits
      // printed on the same maps, nothing more. Moynihan's map: "Exit to: 8th
      // Avenue & 31st Street, 8th Avenue & 33rd Street", its concourse reaching
      // tracks 5–16 and the West End Concourse 5–21. Jason Gibbs's Upper
      // Level: the Main Concourse (stairs to tracks 1–16) has its "Exit to
      // Street" on the 8th Avenue side, the NJ Transit concourse (stairs to
      // 1–8) its own on the 7th Avenue side; his Lower Level: the LIRR
      // concourse (stairs to 11–21) has "Exit to Street" on 34th Street and on
      // 7th Avenue. [first, last, text]; exitToHtml, arrivals only.
      exitTo: [
        [1, 4, 'Way out: 7th Av by the NJ Transit concourse, or 8th Av by the Main Concourse'],
        [5, 8, 'Way out: 8th Av & 31st or 33rd St by Moynihan, 8th Av by the Main Concourse, or 7th Av by the NJ Transit concourse'],
        [9, 10, 'Way out: 8th Av & 31st or 33rd St by Moynihan, or 8th Av by the Main Concourse'],
        [11, 16, 'Way out: 8th Av & 31st or 33rd St by Moynihan, 8th Av by the Main Concourse, or 34th St and 7th Av by the LIRR concourse'],
        [17, 21, 'Way out: 34th St and 7th Av by the LIRR concourse, or up the West End Concourse to Moynihan and 8th Av & 31st or 33rd St'],
      ],
      // (Moynihan closed, 1–5 AM.)
      exitToClosed: { 5: 'Way out: 8th Av by the Main Concourse, or 7th Av by the NJ Transit concourse (Moynihan is closed until 5 AM)', 9: 'Way out: 8th Av by the Main Concourse (Moynihan is closed until 5 AM)', 11: 'Way out: 8th Av by the Main Concourse, or 34th St and 7th Av by the LIRR concourse (Moynihan is closed until 5 AM)', 17: 'Way out: 34th St and 7th Av by the LIRR concourse (Moynihan is closed until 5 AM)' },
      boardFromCredit: 'Where to board each track, and the way out: Moynihan Train Hall’s official map (2023) and Jason Gibbs’s unofficial guide to Penn Station (jasongibbs.com, 2022); Penn may have changed since.',
      // Moynihan Train Hall closes 1–5 AM (its official map): its routes are left out then.
      boardFromClosed: { name: 'Moynihan', from: 60, to: 300, alt: { 5: 'Board from the NJ Transit or Main concourse (Moynihan is closed until 5 AM) · elevators: Exit and NJ Transit concourses', 13: 'Board from the LIRR or Main concourse (Moynihan is closed until 5 AM) · elevator: Central Concourse', 17: 'Board from the LIRR concourse (Moynihan is closed until 5 AM) · elevator: Central Concourse' } },
      path: true, buses: true,
      elevatorStations: ['34 St-Penn Station'],
      eventVenues: /Madison Square Garden|UBS Arena/i,
      busStops: [
        { stop: '401819', ll: [40.751988, -73.993312], lines: ['M34-SBS', 'M34A-SBS'], label: '34 St crosstown, eastbound', where: 'W 34 St at 8 Av' },
        { stop: '401848', ll: [40.752301, -73.993588], lines: ['M34-SBS'], label: '34 St crosstown, to Javits Center', where: 'W 34 St at 8 Av' },
        { stop: '401231', ll: [40.752329, -73.993258], lines: ['M34A-SBS'], label: 'To Port Authority on 8 Av', where: '8 Av at W 34 St' },
        { stop: '404847', ll: [40.749952, -73.994947], lines: ['M20'], label: 'Uptown on 8 Av', where: '8 Av at W 31 St' },
        { stop: '401360', ll: [40.750627, -73.99102], lines: ['M20', 'M7'], label: 'Downtown on 7 Av', where: '7 Av at W 34 St' },
        // Express buses (owner, Dec 7: "have we expanded their implementation to
        // all boards? I specifically want to include any Staten Island busses if
        // they are within the station radius"): every MTA express route that picks
        // up within 450 m (Columbus Circle's furthest, 426 m), at its nearest stop,
        // from the MTA's timetables (scripts: HANDOFF.md, "express buses").
        { stop: '405166', ll: [40.752353, -73.993674], express: true, dir: '1', lines: ['SIM23', 'SIM24'], label: 'Express to Staten Island', where: 'W 34 St at 8 Av',
          to: { SIM23: 'Annadale via Arden Av', SIM24: 'Prince’s Bay via Huguenot Av' } },
      ],
    },
    gct: {
      tab: { code: 'GCT', serves: 'Metro-North, LIRR, subway', label: 'Grand Central', bg: '#1d5c66', ink: '#f3d88f' }, // the board switcher (phones) and the station menu (computers), owner Nov 26
      id: 'gct', page: 'gct.html', name: 'Grand Central', short: 'Grand Central', kicker: 'New York', title: 'Grand Central', subwayTab: 'subway',
      pill: { href: 'index.html', label: 'Penn Station' },
      ll: [40.7527, -73.9772],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Grand+Central+Terminal+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Grand+Central+Terminal+New+York&dirflg=r' },
      stations: [{ id: '631', lines: ['4', '5', '6'] }, { id: '723', lines: ['7'] }, { id: '901', lines: ['GS'] }],
      subwayName: 'Grand Central–42 St', subwayWalk: 5,
      dirs: { 631: { N: 'Uptown and the Bronx', S: 'Downtown and Brooklyn' }, 723: { N: 'Queens', S: 'Times Sq and Hudson Yards' }, 901: { N: 'Times Sq-42 St', S: 'Times Sq-42 St' } },
      subwayFeeds: ['gtfs'],
      subwayAlerts: 'subway-gct',
      rails: ['mnr', 'lirr'], lirrStop: '349', lirrCode: 'GCT', mnrStop: '1', mnrCode: '0NY',
      // Where to board each track (owner, Dec 1). From Jason Gibbs's unofficial
      // guide to Grand Central (jasongibbs.com, Rev. 2026-05-18): Main Concourse
      // tracks 11-42; Dining Concourse / Lower Level 100-115; the 47th St
      // Cross-Passage reaches 11-38 and the 45th St Cross-Passage 101-115; LIRR
      // tracks 201-204 are above the LIRR mezzanine and 301-304 below it,
      // reached from the Madison Concourse. [first, last, text]
      boardFrom: [
        [11, 38, 'Main Concourse (upper level), or the 47th St cross-passage'],
        [39, 42, 'Main Concourse (upper level)'],
        [100, 100, 'Lower level, from the Dining Concourse'],
        [101, 115, 'Lower level, from the Dining Concourse or the 45th St cross-passage'],
        [201, 204, 'Grand Central Madison: Madison Concourse, then up from the LIRR mezzanine'],
        [301, 304, 'Grand Central Madison: Madison Concourse, then down from the LIRR mezzanine'],
      ],
      // The way out from an arriving train's track (Dec 13), from the same
      // guide: the Main Concourse (the south end of tracks 11–42) has exits to
      // 42nd St, to Vanderbilt Av, and by the Graybar Passage, Grand Central
      // Market and Lexington Passage to Lexington Av, with the subway; the
      // 47th St Cross-Passage (11–38, the north end) "Exit up to Street (270
      // Park Ave)", "(383 Madison Ave)" and "Exit to 47th St"; the Dining
      // Concourse (100–115) "Up to Main Concourse" and the 4 5 6 7 and Shuttle;
      // the Madison Concourse (LIRR) "Exit up to Street (270 Park Ave)",
      // "(383 Madison Ave)", "Exit to Street (One Vanderbilt)" and "Up to
      // Subway, Main Concourse".
      exitTo: [
        [11, 38, 'Way out: Main Concourse (42nd St, Vanderbilt Av, Lexington Av, subway), or the north end’s 47th St passage (47th St, 270 Park Ave, 383 Madison Ave)'],
        [39, 42, 'Way out: Main Concourse (42nd St, Vanderbilt Av, Lexington Av, subway)'],
        [100, 115, 'Way out: Dining Concourse (4 5 6 7, Shuttle), or up to the Main Concourse (42nd St, Vanderbilt Av, Lexington Av)'],
        [201, 204, 'Way out: Madison Concourse (270 Park Ave, 383 Madison Ave, One Vanderbilt), or up to the Main Concourse and subway'],
        [301, 304, 'Way out: Madison Concourse (270 Park Ave, 383 Madison Ave, One Vanderbilt), or up to the Main Concourse and subway'],
      ],
      boardFromCredit: 'Where to board each track, and the way out: Jason Gibbs’s unofficial guide to Grand Central (jasongibbs.com, 2026).',
      path: false, buses: false,
      elevatorStations: ['Grand Central-42 St'],
      eventVenues: /UBS Arena|Yankee Stadium|Citi Field/i,
      busStops: [
        { stop: '405241', ll: [40.752111, -73.97748], lines: ['M42'], label: '42 St crosstown, westbound', where: 'E 42 St at Park Av' },
        { stop: '403459', ll: [40.75188, -73.97733], lines: ['M42'], label: '42 St crosstown, eastbound', where: 'E 42 St at Park Av' },
        { stop: '402843', ll: [40.753095, -73.974905], lines: ['M101', 'M102', 'M103'], label: 'Downtown on Lexington Av', where: 'Lexington Av at E 45 St' },
        { stop: '402679', ll: [40.751085, -73.974122], lines: ['M101', 'M102', 'M103'], label: 'Uptown on 3 Av', where: '3 Av at E 42 St' },
        { stop: '400018', ll: [40.753349, -73.978759], lines: ['M1', 'M2'], label: 'Uptown on Madison Av', where: 'Madison Av at E 43 St' },
        { stop: '400561', ll: [40.753337, -73.978759], lines: ['M3', 'M4'], label: 'Uptown on Madison Av', where: 'Madison Av at E 42 St' },
        // Express buses (Dec 7): every route picking up within 450 m, at its nearest stop (see Penn's note).
        { stop: '982460', ll: [40.753764, -73.978495], express: true, dir: '0', lines: ['BxM6', 'BxM9', 'BxM18'], label: 'Express to the Bronx', where: 'Madison Av at E 44 St',
          to: { BxM6: 'Parkchester via Metropolitan Av', BxM9: 'Throgs Neck via Tremont Av', BxM18: 'Riverdale (263 St) via Madison Av' } },
        { stop: '450097', ll: [40.754032, -73.9783], express: true, dir: '0', lines: ['BxM7', 'BxM8', 'BxM10'], label: 'Express to the Bronx', where: 'Madison Av at E 44 St',
          to: { BxM7: 'Co-op City via Bruckner Expy', BxM8: 'Pelham Bay via Bruckner Blvd', BxM10: 'Williamsbridge via Morris Park Av' } },
        { stop: '402843', ll: [40.753095, -73.974905], express: true, dir: '1', lines: ['SIM6', 'SIM11', 'SIM22', 'SIM26'], label: 'Express to Staten Island', where: 'Lexington Av at E 45 St',
          to: { SIM6: 'Eltingville via Father Capodanno Blvd', SIM11: 'New Dorp via Hylan Blvd', SIM22: 'Eltingville via Arthur Kill Rd', SIM26: 'Tottenville via Bloomingdale Rd' } },
        { stop: '450098', ll: [40.754483, -73.977988], express: true, dir: '0', lines: ['QM21'], label: 'Express to Queens', where: 'Madison Av at E 45 St',
          to: { QM21: 'Rochdale Village via Brewer Blvd' } },
        { stop: '400358', ll: [40.755015, -73.977583], express: true, dir: '0', lines: ['BxM3', 'BxM4'], label: 'Express to the Bronx', where: 'Madison Av at E 45 St',
          to: { BxM3: 'Yonkers (Getty Sq) via Sedgwick Av', BxM4: 'Woodlawn (242 St) via the Grand Concourse' } },
        { stop: '400019', ll: [40.755267, -73.977407], express: true, dir: '0', lines: ['BxM11'], label: 'Express to the Bronx', where: 'Madison Av at E 46 St',
          to: { BxM11: 'Wakefield (241 St) via White Plains Rd' } },
        { stop: '404298', ll: [40.751419, -73.980196], express: true, dir: '0', lines: ['QM63', 'QM64', 'QM68'], label: 'Express to Queens', where: 'Madison Av at E 40 St',
          to: { QM63: 'Rosedale', QM64: 'Elmont', QM68: 'Floral Park' } },
        { stop: '450004', ll: [40.751559, -73.973767], express: true, dir: '0', lines: ['QM32', 'QM34', 'QM40', 'QM42'], label: 'Express to Queens', where: '3 Av at E 43 St',
          to: { QM32: 'Bay Terrace via Whitestone Expy', QM34: 'Glendale (73 Pl) via Eliot Av', QM40: 'Lefrak City', QM42: 'Forest Hills' } },
        { stop: '400134', ll: [40.7545, -73.980223], express: true, dir: '1', lines: ['X27', 'X28', 'X37', 'X38'], label: 'Express to Brooklyn', where: '5 Av at W 44 St',
          to: { X27: 'Bay Ridge via Shore Rd', X28: 'Sea Gate and Bensonhurst via Cropsey Av', X37: 'Bay Ridge via Shore Rd', X38: 'Sea Gate and Bensonhurst via Cropsey Av' } },
        { stop: '450060', ll: [40.754111, -73.980576], express: true, dir: '1', lines: ['SIM23', 'SIM24'], label: 'Express to Staten Island', where: '5 Av at W 43 St',
          to: { SIM23: 'Annadale via Arden Av', SIM24: 'Prince’s Bay via Huguenot Av' } },
        { stop: '450005', ll: [40.751994, -73.973438], express: true, dir: '0', lines: ['QM31', 'QM35', 'QM36', 'QM44'], label: 'Express to Queens', where: '3 Av at E 44 St',
          to: { QM31: 'Fresh Meadows (188 St) via Union Tpke', QM35: 'Glen Oaks (260 St) via Horace Harding Expy', QM36: 'Lake Success via Union Tpke', QM44: 'Electchester (164 St) via Jewel Av' } },
        { stop: '403257', ll: [40.75357, -73.98098], express: true, dir: '1', lines: ['SIM8', 'SIM25', 'SIM30'], label: 'Express to Staten Island', where: 'W 42 St at 5 Av',
          to: { SIM8: 'Arden Heights via Richmond Av', SIM25: 'Tottenville via Rossville Av', SIM30: 'Rosebank and Sunnyside via Forest Av' } },
        { stop: '450048', ll: [40.749971, -73.974926], express: true, dir: '0', lines: ['BxM1'], label: 'Express to the Bronx', where: '3 Av at E 41 St',
          to: { BxM1: 'Riverdale (263 St) via Inwood' } },
        { stop: '404228', ll: [40.752548, -73.981679], express: true, dir: '1', lines: ['SIM1C', 'SIM3', 'SIM3C', 'SIM10', 'SIM31', 'SIM33C'], label: 'Express to Staten Island', where: '5 Av at W 40 St',
          to: { SIM1C: 'Eltingville via Hylan Blvd', SIM3: 'Port Richmond via Watchogue Rd', SIM3C: 'Port Richmond via Watchogue Rd', SIM10: 'Eltingville via Hylan Blvd', SIM31: 'Eltingville via Forest Hill Rd', SIM33C: 'Mariners Harbor via Gannon Av' } },
        { stop: '404205', ll: [40.752314, -73.981856], express: true, dir: '1', lines: ['SIM4C'], label: 'Express to Staten Island', where: '5 Av at W 40 St',
          to: { SIM4C: 'Huguenot via Richmond Av' } },
        { stop: '450057', ll: [40.751679, -73.982272], express: true, dir: '0', lines: ['BM1', 'BM2', 'BM3', 'BM4', 'BM5'], label: 'Express to Brooklyn', where: '5 Av at W 39 St',
          to: { BM1: 'Mill Basin via Avenue K', BM2: 'Canarsie via Avenues H and M', BM3: 'Sheepshead Bay via Ocean Av', BM4: 'Gerritsen Beach', BM5: 'Spring Creek via Linden Blvd' } },
      ],
    },
    pabt: {
      kind: 'rail', // (a bus terminal: with the rail and bus terminals in the station lists)
      tab: { code: 'PABT', serves: 'Buses, A C E', label: 'Port Authority', bg: '#1d3f86', ink: '#ffd24a' }, // the board switcher (phones) and the station menu (computers), owner Nov 26
      // Computers, side panel as the main board: subway (only the A C E) and MTA buses together (owner, Nov 26).
      mergeSide: true,
      id: 'pabt', page: 'pabt.html', name: 'Port Authority Bus Terminal', short: 'Port Authority', kicker: 'New York', title: 'Port Authority Bus Terminal', subwayTab: 'subway',
      pill: { href: 'tsq.html', label: 'Times Square–42 St' },
      ll: [40.7572, -73.9903],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Port+Authority+Bus+Terminal+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Port+Authority+Bus+Terminal+New+York&dirflg=r' },
      // The bus terminal (owner, Nov 26): departures are buses (NJ Transit live,
      // other companies from their timetables, docs/pabt-departures.json).
      busTerminal: true, mainLabel: 'bus departures',
      // Gates the Port Authority itself publishes (panynj.gov, Midtown Bus
      // Terminal pages; owner, Dec 1: "check open data").
      // Lakeland Bus Lines, "Lakeland Bus Lines Gate Changes" (as of Oct 2, 2023):
      // Route 46 to Dover Local (Boonton) Gate 8; Route 46 to Dover EXPRESS (… Dover –
      // Rockaway Mall – Howard Boulevard) Gate 10; Route 80 to Sparta Gate 12; Route 80
      // to Newton (… Stanhope – Andover – Newton) Gate 14; Route 78 to Bernardsville
      // Local Gate 16; Route 78 Express (Warren Park and Ride – …) Gate 20. Matched by
      // the destination in Lakeland's timetable (it has no route numbers); a
      // destination the table doesn't name gets no gate. [carrier, destination, gate]
      gateTable: [
        ['Lakeland', /^Dover via Boonton$/i, '8'],
        ['Lakeland', /^(Dover|Rockaway Mall( P&R)? via Dover)$/i, '10'],
        ['Lakeland', /^Sparta$/i, '12'],
        ['Lakeland', /^(Stanhope|Newton)$/i, '14'],
        ['Lakeland', /^Bernardsville$/i, '16'],
        ['Lakeland', /^Bernardsville via Warren P&R$/i, '20'],
      ],
      // "Gates 50-56 and 200-234 are not wheelchair accessible … To arrange for
      // wheelchair pickup … please call 212-564-8484." (Port Authority, accessibility)
      noWheelchairGates: [[50, 56], [200, 234]], wheelchairPhone: '212-564-8484',
      stations: [{ id: 'A27', lines: ['A', 'C', 'E'], note: 'Connected by an underground tunnel to Times Sq–42 St for the 1 2 3, 7, N Q R W and shuttle: follow the signs for Times Sq. About 5 min.', noteLink: { href: 'tsq.html', label: 'Times Square–42 St board' } }],
      subwayName: '42 St–Port Authority Bus Terminal', subwayWalk: 5,
      dirs: { A27: { N: 'Uptown and Queens', S: 'Downtown and Brooklyn' } },
      subwayFeeds: ['gtfs-ace'], subwayAlerts: 'subway-lines?lines=A,C,E&stops=A27',
      rails: [], path: false, buses: true,
      elevatorStations: ['42St/Port Authority-Bus Terminal'],
      eventVenues: /^$/,
      busStops: [
        { stop: '401851', ll: [40.757575, -73.990464], lines: ['M42'], label: '42 St crosstown, westbound', where: 'W 42 St at 8 Av' },
        { stop: '403239', ll: [40.757191, -73.989904], lines: ['M42'], label: '42 St crosstown, eastbound', where: 'W 42 St at 8 Av' },
        { stop: '404870', ll: [40.757537, -73.98947], lines: ['M104', 'M20'], label: 'Uptown on 8 Av', where: '8 Av at W 42 St' },
        { stop: '401497', ll: [40.758584, -73.992665], lines: ['M11', 'M34A-SBS'], label: '9 Av, downtown and to Penn', where: '9 Av at W 42 St' },
        // Express buses (Dec 7): every route picking up within 450 m, at its nearest stop (see Penn's note).
        { stop: '401851', ll: [40.757575, -73.990464], express: true, dir: '1', lines: ['SIM8', 'SIM22', 'SIM25', 'SIM26', 'SIM30'], label: 'Express to Staten Island', where: 'W 42 St at 8 Av',
          to: { SIM8: 'Arden Heights via Richmond Av', SIM22: 'Eltingville via Arthur Kill Rd', SIM25: 'Tottenville via Rossville Av', SIM26: 'Tottenville via Bloomingdale Rd', SIM30: 'Rosebank and Sunnyside via Forest Av' } },
      ],
    },
    tsq: {
      tab: { code: 'TSQ', serves: 'Subway, A C E across the tunnel', label: 'Times Sq–42 St', bg: '#fbfaf6', ink: '#111111', stripe: '#fccc0a' }, // the board switcher (phones) and the station menu (computers), owner Nov 26
      // Computers: the platform cards in three fixed columns (owner, Nov 26: three columns; the 7 near the top).
      platCols: [['127', '902'], ['725', 'R16'], ['A27']],
      id: 'tsq', page: 'tsq.html', name: 'Times Square–42 St', short: 'Times Sq–42 St', kicker: 'New York', title: 'Times Square–42 St', subwayTab: 'subway',
      pill: { href: 'pabt.html', label: 'Port Authority' },
      ll: [40.7557, -73.9871],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Times+Sq-42+St+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Times+Square+New+York&dirflg=r' },
      // A subway station (owner, Nov 26): the subway is the main view, one card per
      // platform (they're far apart), and the side panel has only buses.
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: '127', lines: ['1', '2', '3'], platform: 'Broadway–7 Av line' },
        { id: 'R16', lines: ['N', 'Q', 'R', 'W'], platform: 'Broadway line' },
        { id: '725', lines: ['7'], platform: 'Flushing line' },
        { id: '902', lines: ['GS'], platform: '42 St Shuttle' },
        { id: 'A27', lines: ['A', 'C', 'E'], platform: '8 Av line', heading: '42 St–Port Authority Bus Terminal', sub: 'A separate station at the bus terminal', note: 'Connected by an underground tunnel: follow the signs for the A C E / Port Authority Bus Terminal. About 5 min.', noteLink: { href: 'pabt.html', label: 'Port Authority board' } }],
      subwayName: 'Times Sq–42 St', subwayWalk: 5,
      dirs: { 127: { N: 'Uptown and the Bronx', S: 'Downtown and Brooklyn' }, R16: { N: 'Uptown and Queens', S: 'Downtown and Brooklyn' }, 725: { N: 'Grand Central and Queens', S: '34 St-Hudson Yards' }, 902: { N: 'Grand Central', S: 'Grand Central' }, A27: { N: 'Uptown and Queens', S: 'Downtown and Brooklyn' } },
      subwayFeeds: ['gtfs', 'gtfs-nqrw', 'gtfs-ace'], subwayAlerts: 'subway-lines?lines=1,2,3,7,N,Q,R,W,GS,S,A,C,E&stops=127,R16,725,902,A27',
      rails: [], path: false, buses: true,
      elevatorStations: ['Times Sq-42 St', '42St/Port Authority-Bus Terminal'], // (the A C E at the bus terminal is on this board too)
      eventVenues: /^$/,
      busStops: [
        { stop: '405549', ll: [40.756311, -73.987403], lines: ['M42'], label: '42 St crosstown, westbound', where: 'W 42 St at 7 Av' },
        { stop: '403240', ll: [40.756259, -73.987735], lines: ['M42'], label: '42 St crosstown, eastbound', where: 'W 42 St at 7 Av' },
        { stop: '404153', ll: [40.755694, -73.987208], lines: ['M104'], label: 'Downtown on 7 Av', where: '7 Av at W 42 St' },
        { stop: '450045', ll: [40.755498, -73.987324], lines: ['M7', 'M20'], label: 'Downtown on 7 Av', where: '7 Av at W 41 St' },
        // Express buses (Dec 7): every route picking up within 450 m, at its nearest stop (see Penn's note).
        { stop: '403259', ll: [40.756311, -73.98737], express: true, dir: '1', lines: ['SIM8', 'SIM22', 'SIM25', 'SIM26', 'SIM30'], label: 'Express to Staten Island', where: 'W 42 St at 7 Av',
          to: { SIM8: 'Arden Heights via Richmond Av', SIM22: 'Eltingville via Arthur Kill Rd', SIM25: 'Tottenville via Rossville Av', SIM26: 'Tottenville via Bloomingdale Rd', SIM30: 'Rosebank and Sunnyside via Forest Av' } },
        { stop: '450014', ll: [40.75459, -73.984193], express: true, dir: '0', lines: ['QM2', 'QM4', 'QM20'], label: 'Express to Queens', where: '6 Av at W 42 St',
          to: { QM2: 'Bay Terrace via Whitestone Expy', QM4: 'Electchester (164 St) via Jewel Av', QM20: 'Bay Terrace via Willets Point Blvd' } },
        { stop: '450015', ll: [40.754737, -73.984088], express: true, dir: '0', lines: ['QM1', 'QM5', 'QM6'], label: 'Express to Queens', where: '6 Av at W 42 St',
          to: { QM1: 'Fresh Meadows (188 St) via Union Tpke', QM5: 'Glen Oaks via Fresh Meadows', QM6: 'Lake Success via Union Tpke' } },
        { stop: '404040', ll: [40.75365, -73.984867], express: true, dir: '0', lines: ['BxM2'], label: 'Express to the Bronx', where: '6 Av at W 40 St',
          to: { BxM2: 'Riverdale (263 St) via Henry Hudson Pkwy' } },
        { stop: '450016', ll: [40.75576, -73.983318], express: true, dir: '0', lines: ['QM10', 'QM12', 'QM24'], label: 'Express to Queens', where: '6 Av at W 43 St',
          to: { QM10: 'Lefrak City', QM12: 'Forest Hills', QM24: 'Glendale (73 Pl) via Eliot Av' } },
        { stop: '450017', ll: [40.755988, -73.983132], express: true, dir: '0', lines: ['QM15', 'QM16', 'QM17', 'QM18'], label: 'Express to Queens', where: '6 Av at W 44 St',
          to: { QM15: 'Lindenwood and Howard Beach via Woodhaven Blvd', QM16: 'Neponsit (Riis Park) via Cross Bay Blvd', QM17: 'Far Rockaway via Cross Bay Blvd', QM18: 'South Ozone Park via Lefferts Blvd' } },
      ],
    },
    // Herald Square (owner, Dec 4: 'The Herald' design). A subway station like
    // Times Square, with PATH's 33 St station in the same complex (owner, Dec 4:
    // "if PATH is close by for a quick transfer … include it like Penn").
    hsq: {
      tab: { code: 'HSQ', serves: 'Subway, PATH 33 St', label: 'Herald Sq', bg: '#f5f0e6', ink: '#111111', stripe: '#ff6319' },
      platCols: [['D17'], ['R17']],
      id: 'hsq', page: 'hsq.html', name: '34 St–Herald Sq', short: 'Herald Sq', kicker: 'New York · Broadway at Sixth Avenue', title: '34 St–Herald Sq', subwayTab: 'subway and PATH',
      ll: [40.7496, -73.9877],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=34+St-Herald+Sq+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Herald+Square+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'D17', lines: ['B', 'D', 'F', 'M'], platform: '6 Av line' },
        { id: 'R17', lines: ['N', 'Q', 'R', 'W'], platform: 'Broadway line' }],
      subwayName: '34 St–Herald Sq', subwayWalk: 3,
      dirs: { D17: { N: 'Uptown, the Bronx and Queens', S: 'Downtown and Brooklyn' }, R17: { N: 'Uptown and Queens', S: 'Downtown and Brooklyn' } },
      subwayFeeds: ['gtfs-bdfm', 'gtfs-nqrw'], subwayAlerts: 'subway-lines?lines=B,D,F,M,N,Q,R,W&stops=D17,R17',
      // PATH: its 33 St station is in the complex, at 6 Av and 32 St.
      rails: [], path: true, pathStation: '33S', pathName: '33 St station, 6 Av at 32 St', buses: true,
      elevatorStations: ['34 St-Herald Sq'],
      eventVenues: /^$/,
      busStops: [
        { stop: '401821', ll: [40.749624, -73.987617], lines: ['M34-SBS', 'M34A-SBS'], label: '34 St crosstown, eastbound', where: 'W 34 St at Broadway' },
        { stop: '400716', ll: [40.749982, -73.98805], lines: ['M34-SBS', 'M34A-SBS'], label: 'To Javits Center and Port Authority', where: 'W 34 St at Broadway' },
        { stop: '400933', ll: [40.74986, -73.987669], lines: ['M5', 'M7', 'M55'], label: 'Uptown on 6 Av', where: '6 Av at W 34 St' },
        { stop: '400552', ll: [40.748909, -73.989861], lines: ['Q32'], label: 'To Jackson Heights, Queens', where: 'W 32 St at 7 Av' },
        // Express buses (Dec 7): every route picking up within 450 m, at its nearest stop (see Penn's note).
        { stop: '400715', ll: [40.749773, -73.98753], express: true, dir: '1', lines: ['SIM23', 'SIM24'], label: 'Express to Staten Island', where: 'W 34 St at 6 Av',
          to: { SIM23: 'Annadale via Arden Av', SIM24: 'Prince’s Bay via Huguenot Av' } },
        { stop: '450066', ll: [40.750341, -73.987222], express: true, dir: '0', lines: ['BxM2', 'QM10', 'QM12', 'QM24'], label: 'Express to the Bronx and Queens', where: '6 Av at W 35 St',
          to: { BxM2: 'Riverdale (263 St) via Henry Hudson Pkwy', QM10: 'Lefrak City', QM12: 'Forest Hills', QM24: 'Glendale (73 Pl) via Eliot Av' } },
        { stop: '450392', ll: [40.750759, -73.986967], express: true, dir: '0', lines: ['QM2', 'QM20'], label: 'Express to Queens', where: '6 Av at W 35 St',
          to: { QM2: 'Bay Terrace via Whitestone Expy', QM20: 'Bay Terrace via Willets Point Blvd' } },
        { stop: '450011', ll: [40.751003, -73.98679], express: true, dir: '0', lines: ['QM4'], label: 'Express to Queens', where: '6 Av at W 36 St',
          to: { QM4: 'Electchester (164 St) via Jewel Av' } },
        { stop: '450538', ll: [40.748974, -73.9855], express: true, dir: '0', lines: ['QM15', 'QM16', 'QM17', 'QM18'], label: 'Express to Queens', where: 'W 34 St at 5 Av',
          to: { QM15: 'Lindenwood and Howard Beach via Woodhaven Blvd', QM16: 'Neponsit (Riis Park) via Cross Bay Blvd', QM17: 'Far Rockaway via Cross Bay Blvd', QM18: 'South Ozone Park via Lefferts Blvd' } },
        { stop: '450453', ll: [40.751378, -73.986524], express: true, dir: '0', lines: ['QM6'], label: 'Express to Queens', where: '6 Av at W 37 St',
          to: { QM6: 'Lake Success via Union Tpke' } },
        { stop: '450012', ll: [40.751612, -73.986325], express: true, dir: '0', lines: ['QM1', 'QM5'], label: 'Express to Queens', where: '6 Av at W 37 St',
          to: { QM1: 'Fresh Meadows (188 St) via Union Tpke', QM5: 'Glen Oaks via Fresh Meadows' } },
        { stop: '450055', ll: [40.748726, -73.984482], express: true, dir: '1', lines: ['BxM18'], label: 'Express to Lower Manhattan', where: '5 Av at W 34 St',
          to: { BxM18: 'Wall St via 5 Av and Broadway' } },
        { stop: '405049', ll: [40.748922, -73.984296], express: true, dir: '1', lines: ['X27', 'X28', 'X37', 'X38'], label: 'Express to Brooklyn', where: '5 Av at W 35 St',
          to: { X27: 'Bay Ridge via Shore Rd', X28: 'Sea Gate and Bensonhurst via Cropsey Av', X37: 'Bay Ridge via Shore Rd', X38: 'Sea Gate and Bensonhurst via Cropsey Av' } },
        { stop: '401822', ll: [40.748302, -73.984386], express: true, dir: '0', lines: ['BM5'], label: 'Express to Brooklyn', where: 'E 34 St at 5 Av',
          to: { BM5: 'Spring Creek via Linden Blvd' } },
        { stop: '400323', ll: [40.749477, -73.983921], express: true, dir: '1', lines: ['SIM10', 'SIM31'], label: 'Express to Staten Island', where: '5 Av at W 36 St',
          to: { SIM10: 'Eltingville via Hylan Blvd', SIM31: 'Eltingville via Forest Hill Rd' } },
        { stop: '404206', ll: [40.747215, -73.985526], express: true, dir: '1', lines: ['SIM1C', 'SIM3', 'SIM3C', 'SIM4C', 'SIM33C'], label: 'Express to Staten Island', where: '5 Av at W 32 St',
          to: { SIM1C: 'Eltingville via Hylan Blvd', SIM3: 'Port Richmond via Watchogue Rd', SIM3C: 'Port Richmond via Watchogue Rd', SIM4C: 'Huguenot via Richmond Av', SIM33C: 'Mariners Harbor via Gannon Av' } },
        { stop: '450157', ll: [40.746027, -73.986439], express: true, dir: '0', lines: ['BM1', 'BM2', 'BM3', 'BM4'], label: 'Express to Brooklyn', where: '5 Av at W 30 St',
          to: { BM1: 'Mill Basin via Avenue K', BM2: 'Canarsie via Avenues H and M', BM3: 'Sheepshead Bay via Ocean Av', BM4: 'Gerritsen Beach' } },
      ],
    },
    // Columbus Circle (owner, Dec 4: 'The Globe' design). A subway station.
    col: {
      tab: { code: 'COL', serves: 'Subway 1 A C B D', label: 'Columbus Circle', bg: '#14213d', ink: '#c9d6ea', stripe: '#c9d6ea' },
      platCols: [['A24'], ['125']],
      id: 'col', page: 'col.html', name: '59 St–Columbus Circle', short: 'Columbus Circle', kicker: 'Manhattan · Central Park South', title: 'Columbus Circle', subwayTab: 'subway',
      ll: [40.7682, -73.9819],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=59+St-Columbus+Circle+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Columbus+Circle+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'A24', lines: ['A', 'C', 'B', 'D'], platform: '8 Av line' },
        { id: '125', lines: ['1'], platform: 'Broadway–7 Av line' }],
      subwayName: '59 St–Columbus Circle', subwayWalk: 3,
      dirs: { A24: { N: 'Uptown and the Bronx', S: 'Downtown and Brooklyn' }, 125: { N: 'Uptown and the Bronx', S: 'Downtown' } },
      subwayFeeds: ['gtfs', 'gtfs-ace', 'gtfs-bdfm'], subwayAlerts: 'subway-lines?lines=1,A,C,B,D&stops=A24,125',
      rails: [], path: false, buses: true,
      elevatorStations: ['59 St-Columbus Circle'],
      eventVenues: /^$/,
      busStops: [
        { stop: '401016', ll: [40.769517, -73.981883], lines: ['M5', 'M7', 'M104'], label: 'Uptown on Broadway', where: 'Broadway at W 61 St' },
        { stop: '404871', ll: [40.768686, -73.98134], lines: ['M10', 'M20'], label: 'Uptown on Central Park W', where: 'Central Park W at Columbus Circle' },
        { stop: '403781', ll: [40.767567, -73.980989], lines: ['M7', 'M20', 'M104'], label: 'Downtown on 7 Av and Broadway', where: 'Central Park S at Columbus Circle' },
        { stop: '403562', ll: [40.766592, -73.982719], lines: ['M31', 'M57'], label: '57 St crosstown, eastbound', where: 'W 57 St at 8 Av' },
        // Express buses (owner, Dec 4: "any Staten Island express bus services
        // ... potentially any express busses since they are basically the same
        // as NJT busses"; "for now just do 59th street"). The stops near the
        // circle where express buses pick up, from the MTA's timetables: the
        // Staten Island routes on Central Park South at 6 Av, the BxM2 at 7 Av.
        // `to`: where each route goes, from its timetable's destination sign;
        // `dir`: the direction that picks up here (Bus Time's DirectionRef, the
        // timetable's direction_id): the SIM30 also stops here inbound, to let
        // people off on its way to Midtown.
        { stop: '404923', ll: [40.766314, -73.977491], express: true, dir: '1', lines: ['SIM1C', 'SIM3C', 'SIM4C', 'SIM33C', 'SIM3', 'SIM10', 'SIM30'], label: 'Express to Staten Island', where: 'Central Park S at 6 Av',
          to: { SIM1C: 'Eltingville via Hylan Blvd', SIM3C: 'Port Richmond via Watchogue Rd', SIM4C: 'Huguenot via Richmond Av', SIM33C: 'Mariners Harbor via Gannon Av', SIM3: 'Port Richmond via Watchogue Rd', SIM10: 'Eltingville via Hylan Blvd', SIM30: 'Rosebank and Sunnyside via Forest Av' } },
        { stop: '401014', ll: [40.767046, -73.979239], express: true, dir: '0', lines: ['BxM2'], label: 'Express to Riverdale, the Bronx', where: 'Central Park S at 7 Av',
          to: { BxM2: 'Riverdale (263 St) via Henry Hudson Pkwy' } },
      ],
    },
    // 14 St–Union Square (owner, Dec 4: "Let's build 7, 9 and 6"; "Metronome"
    // design: the square's giant public clock). A subway station: three
    // platforms, one card each.
    usq: {
      tab: { code: 'USQ', serves: 'Subway 4 5 6 L N Q R W', label: 'Union Sq', bg: '#1b1d20', ink: '#ff8c1a', stripe: '#00933c' },
      platCols: [['635'], ['R20'], ['L03']],
      id: 'usq', page: 'usq.html', name: '14 St–Union Sq', short: 'Union Sq', kicker: 'New York · Union Square', title: '14 St–Union Sq', subwayTab: 'subway',
      ll: [40.7356, -73.9906],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=14+St-Union+Sq+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Union+Square+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: '635', lines: ['4', '5', '6'], platform: 'Lexington Av line' },
        { id: 'R20', lines: ['N', 'Q', 'R', 'W'], platform: 'Broadway line' },
        { id: 'L03', lines: ['L'], platform: 'Canarsie line' }],
      subwayName: '14 St–Union Sq', subwayWalk: 4,
      dirs: { 635: { N: 'Uptown and the Bronx', S: 'Downtown and Brooklyn' }, R20: { N: 'Uptown and Queens', S: 'Downtown and Brooklyn' }, L03: { N: '8 Av', S: 'Williamsburg and Canarsie' } },
      subwayFeeds: ['gtfs', 'gtfs-nqrw', 'gtfs-l'], subwayAlerts: 'subway-lines?lines=4,5,6,L,N,Q,R,W&stops=635,R20,L03',
      rails: [], path: false, buses: true,
      elevatorStations: ['14 St-Union Sq'],
      eventVenues: /^$/,
      busStops: [
        { stop: '403893', ll: [40.735465, -73.992137], lines: ['M14A-SBS', 'M14D-SBS'], label: '14 St crosstown, westbound', where: 'E 14 St at Union Sq W' },
        { stop: '404271', ll: [40.735177, -73.991881], lines: ['M14A-SBS', 'M14D-SBS'], label: '14 St crosstown, eastbound', where: 'E 14 St at University Pl' },
        { stop: '404120', ll: [40.73555, -73.989612], lines: ['M1', 'M2', 'M3'], label: 'Uptown on Park Av S', where: 'Union Sq E at E 15 St' },
        // Express buses (Dec 7): every route picking up within 450 m, at its nearest stop (see Penn's note).
        { stop: '404993', ll: [40.734565, -73.990896], express: true, dir: '1', lines: ['SIM1C', 'SIM3C', 'SIM4C', 'SIM33C'], label: 'Express to Staten Island', where: 'Broadway at E 13 St',
          to: { SIM1C: 'Eltingville via Hylan Blvd', SIM3C: 'Port Richmond via Watchogue Rd', SIM4C: 'Huguenot via Richmond Av', SIM33C: 'Mariners Harbor via Gannon Av' } },
        { stop: '404197', ll: [40.733849, -73.991058], express: true, dir: '1', lines: ['SIM7', 'SIM9', 'SIM33', 'X28'], label: 'Express to Staten Island and Brooklyn', where: 'Broadway at E 13 St',
          to: { SIM7: 'Eltingville via Hylan Blvd', SIM9: 'Eltingville via Father Capodanno Blvd', SIM33: 'Mariners Harbor via Gannon Av', X28: 'Sea Gate and Bensonhurst via Cropsey Av' } },
        { stop: '404914', ll: [40.733779, -73.991037], express: true, dir: '1', lines: ['X27'], label: 'Express to Brooklyn', where: 'Broadway at E 13 St',
          to: { X27: 'Bay Ridge via Shore Rd' } },
      ],
    },
    // Jackson Heights (owner, Dec 4; "Diversity Plaza" design). A subway
    // station: the E F M R underground at Jackson Hts–Roosevelt Av and the 7
    // on the elevated 74 St–Broadway, one complex. The Q70 LaGuardia Link
    // leaves from here, so its buses come first.
    jh: {
      tab: { code: 'JH', serves: 'Subway 7 E F M R, Q70 to LaGuardia', label: 'Jackson Hts', bg: '#f6b026', ink: '#2b1600', stripe: '#b933ad' },
      platCols: [['G14'], ['710']],
      id: 'jh', page: 'jh.html', name: 'Jackson Hts–Roosevelt Av', short: 'Jackson Hts', kicker: 'Queens · Roosevelt Av at 74 St', title: 'Jackson Heights', subwayTab: 'subway',
      ll: [40.7468, -73.8912],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Jackson+Hts-Roosevelt+Av+Queens&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Jackson+Heights+Roosevelt+Av+Queens&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'G14', lines: ['E', 'F', 'M', 'R'], platform: 'Queens Blvd line' },
        { id: '710', lines: ['7'], platform: 'Flushing line, 74 St–Broadway (elevated)' }],
      subwayName: 'Jackson Hts–Roosevelt Av / 74 St–Broadway', subwayWalk: 4,
      dirs: { G14: { N: 'Forest Hills and Jamaica', S: 'Manhattan' }, 710: { N: 'Flushing', S: 'Manhattan' } },
      subwayFeeds: ['gtfs', 'gtfs-ace', 'gtfs-bdfm', 'gtfs-nqrw'], subwayAlerts: 'subway-lines?lines=7,E,F,M,R&stops=G14,710',
      rails: [], path: false, buses: true,
      elevatorStations: ['Jackson Hts-Roosevelt Av', '74 St-Broadway'],
      eventVenues: /Citi Field/i, // (the 7 to Mets-Willets Point)
      busStops: [
        { stop: '551576', ll: [40.746543, -73.890686], lines: ['Q70-SBS'], label: 'LaGuardia Link to Terminals B and C (free)', where: '74 St at Roosevelt Av' },
        { stop: '551114', ll: [40.746637, -73.890854], lines: ['Q33'], label: 'To LaGuardia Terminal A', where: '74 St at Roosevelt Av' },
        { stop: '552999', ll: [40.746588, -73.890747], lines: ['Q49'], label: 'To East Elmhurst', where: '74 St at Roosevelt Av' },
        { stop: '551580', ll: [40.74664, -73.891184], lines: ['Q47'], label: 'To East Elmhurst', where: 'Broadway at Roosevelt Av' },
        { stop: '553012', ll: [40.746004, -73.890028], lines: ['Q53-SBS'], label: 'To the Rockaways', where: 'Broadway at 75 St' },
        { stop: '503319', ll: [40.746985, -73.891152], lines: ['Q32'], label: 'To Manhattan (Penn Station)', where: 'Roosevelt Av at 74 St' },
      ],
    },
    // Atlantic Terminal (owner, Dec 4; "Weathering Steel" design, for the
    // Barclays Center). A railroad hub like Grand Central: LIRR departures
    // and arrivals (TrainTime, ATL), the subway at Atlantic Av–Barclays Ctr
    // beside them, and buses.
    atl: {
      tab: { code: 'ATL', serves: 'LIRR, subway 2 3 4 5 B D N Q R', label: 'Atlantic Terminal', bg: '#8f4422', ink: '#fbe9d3', stripe: '#2b140a' },
      venueAlias: 'Barclays Center',
      id: 'atl', page: 'atl.html', name: 'Atlantic Terminal', short: 'Atlantic Terminal', kicker: 'Brooklyn · Barclays Center', title: 'Atlantic Terminal', subwayTab: 'subway',
      ll: [40.6842, -73.9772],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Atlantic+Terminal+Brooklyn&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Atlantic+Terminal+Brooklyn&dirflg=r' },
      stations: [{ id: '235', lines: ['2', '3', '4', '5'] }, { id: 'D24', lines: ['B', 'Q'] }, { id: 'R31', lines: ['D', 'N', 'R'] }],
      subwayName: 'Atlantic Av–Barclays Ctr', subwayWalk: 4,
      dirs: { 235: { N: 'Manhattan', S: 'Flatbush, Crown Hts and New Lots' }, D24: { N: 'Manhattan', S: 'Brighton Beach and Coney Island' }, R31: { N: 'Manhattan', S: 'Bay Ridge and Coney Island' } },
      subwayFeeds: ['gtfs', 'gtfs-bdfm', 'gtfs-nqrw'], subwayAlerts: 'subway-lines?lines=2,3,4,5,B,D,N,Q,R&stops=235,D24,R31',
      // The LIRR: every train runs to Jamaica (change there for the rest of Long Island).
      rails: ['lirr'], lirrStop: '241', lirrCode: 'ATL', lirrWhere: '',
      path: false, buses: true,
      elevatorStations: ['Atlantic Av-Barclays Ctr'],
      eventVenues: /UBS Arena|Barclays Center/i, // (change at Jamaica for Elmont-UBS Arena; Barclays Center is right here)
      busStops: [
        { stop: '303295', ll: [40.684187, -73.977626], lines: ['B41', 'B67'], label: 'South on Flatbush Av', where: 'Flatbush Av at Atlantic Av' },
        { stop: '303254', ll: [40.684771, -73.977818], lines: ['B41', 'B45', 'B67'], label: 'To Downtown Brooklyn', where: 'Flatbush Av at Atlantic Av' },
        { stop: '305412', ll: [40.684422, -73.978557], lines: ['B63'], label: 'To Park Slope and Bay Ridge', where: 'Atlantic Av at 4 Av' },
        { stop: '308570', ll: [40.683316, -73.979312], lines: ['B37', 'B103'], label: 'South on 4 Av: Bay Ridge, and Canarsie (limited)', where: '4 Av at Dean St' },
        { stop: '303526', ll: [40.683769, -73.976996], lines: ['B45'], label: 'To Crown Heights', where: 'Atlantic Av at Flatbush Av' },
      ],
    },
    // Canal St (owner, Dec 4: the weekend subway batch; "Lantern" design, for
    // Chinatown). A subway station: four platforms in one complex, the 6 on
    // Lafayette St, the N Q over the Manhattan Bridge, the R W on Broadway and
    // the J Z on Centre St.
    can: {
      tab: { code: 'CNL', serves: 'Subway 6 J Z N Q R W', label: 'Canal St', bg: '#b3121f', ink: '#ffd76a', stripe: '#ffd76a' },
      platCols: [['639', 'M20'], ['Q01', 'R23']],
      id: 'can', page: 'can.html', name: 'Canal St', short: 'Canal St', kicker: 'Manhattan · Chinatown', title: 'Canal St', subwayTab: 'subway',
      ll: [40.7188, -74.0002],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Canal+St+Station+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Canal+St+Station+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: '639', lines: ['6'], platform: 'Lexington Av line' },
        { id: 'M20', lines: ['J', 'Z'], platform: 'Nassau St line' },
        { id: 'Q01', lines: ['N', 'Q'], platform: 'Broadway line, Manhattan Bridge' },
        { id: 'R23', lines: ['R', 'W'], platform: 'Broadway line, local' }],
      subwayName: 'Canal St', subwayWalk: 4,
      dirs: { 639: { N: 'Uptown and the Bronx', S: 'Brooklyn Bridge–City Hall' }, M20: { N: 'Brooklyn and Jamaica', S: 'Fulton St and Broad St' }, Q01: { N: 'Uptown and Queens', S: 'Brooklyn' }, R23: { N: 'Uptown and Queens', S: 'Lower Manhattan and Brooklyn' } },
      subwayFeeds: ['gtfs', 'gtfs-jz', 'gtfs-nqrw'], subwayAlerts: 'subway-lines?lines=6,J,Z,N,Q,R,W&stops=639,M20,Q01,R23',
      rails: [], path: false, buses: true,
      elevatorStations: ['Canal St'],
      eventVenues: /^$/,
      busStops: [
        { stop: '405266', ll: [40.718758, -74.002543], lines: ['M55'], label: 'Downtown on Broadway, to South Ferry', where: 'Broadway at Walker St' },
        // Express buses (Dec 7): every route picking up within 450 m, at its nearest stop (see Penn's note).
        { stop: '405218', ll: [40.718583, -74.002673], express: true, dir: '1', lines: ['X27', 'X28'], label: 'Express to Brooklyn', where: 'Broadway at Walker St',
          to: { X27: 'Bay Ridge via Shore Rd', X28: 'Sea Gate and Bensonhurst via Cropsey Av' } },
        { stop: '405277', ll: [40.721704, -74.000018], express: true, dir: '1', lines: ['SIM1', 'SIM1C', 'SIM3C', 'SIM4C', 'SIM33C', 'SIM34'], label: 'Express to Staten Island', where: 'Broadway at Broome St',
          to: { SIM1: 'Eltingville via Hylan Blvd', SIM1C: 'Eltingville via Hylan Blvd', SIM3C: 'Port Richmond via Watchogue Rd', SIM4C: 'Huguenot via Richmond Av', SIM33C: 'Mariners Harbor via Gannon Av', SIM34: 'Mariners Harbor via Watchogue Rd' } },
      ],
    },
    // W 4 St–Washington Sq (owner, Dec 4; "The Arch" design, for Washington
    // Square). A subway station: the A C E above the B D F M.
    w4: {
      tab: { code: 'W4', serves: 'Subway A C E B D F M', label: 'W 4 St', bg: '#ece6da', ink: '#1d2a44', stripe: '#0039a6' },
      platCols: [['A32'], ['D20']],
      id: 'w4', page: 'w4.html', name: 'W 4 St–Washington Sq', short: 'W 4 St', kicker: 'Manhattan · Greenwich Village', title: 'W 4 St–Washington Sq', subwayTab: 'subway',
      ll: [40.7323, -74.0005],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=W+4+St-Washington+Sq+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=W+4+St+Washington+Sq+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'A32', lines: ['A', 'C', 'E'], platform: '8 Av line, upper level' },
        { id: 'D20', lines: ['B', 'D', 'F', 'M'], platform: '6 Av line, lower level' }],
      subwayName: 'W 4 St–Washington Sq', subwayWalk: 3,
      dirs: { A32: { N: 'Uptown, the Bronx and Queens', S: 'Downtown and Brooklyn' }, D20: { N: 'Uptown, the Bronx and Queens', S: 'Downtown and Brooklyn' } },
      subwayFeeds: ['gtfs-ace', 'gtfs-bdfm'], subwayAlerts: 'subway-lines?lines=A,C,E,B,D,F,M&stops=A32,D20',
      rails: [], path: false, buses: true,
      elevatorStations: ['W 4 St-Wash Sq'],
      eventVenues: /^$/,
      busStops: [
        { stop: '400723', ll: [40.733006, -73.999838], lines: ['M55'], label: 'Uptown on 6 Av', where: '6 Av at Waverly Pl' },
        { stop: '401536', ll: [40.733369, -73.999159], lines: ['M8'], label: '8 St crosstown, eastbound', where: 'W 8 St at 6 Av' },
      ],
    },
    // 14 St–8 Av (owner, Dec 4; "High Line" design, for the Meatpacking
    // District). A subway station: the A C E and the L's Manhattan end.
    av8: {
      tab: { code: '8AV', serves: 'Subway A C E L', label: '14 St–8 Av', bg: '#2c3530', ink: '#cfe6b8', stripe: '#0039a6' },
      platCols: [['A31'], ['L01']],
      id: 'av8', page: 'av8.html', name: '14 St–8 Av', short: '14 St–8 Av', kicker: 'Manhattan · Meatpacking District', title: '14 St–8 Av', subwayTab: 'subway',
      ll: [40.7400, -74.0022],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=14+St+and+8+Av+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=14+St+and+8+Av+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'A31', lines: ['A', 'C', 'E'], platform: '8 Av line' },
        { id: 'L01', lines: ['L'], platform: 'Canarsie line, 8 Av (the end of the line)' }],
      subwayName: '14 St / 8 Av', subwayWalk: 3,
      dirs: { A31: { N: 'Uptown, the Bronx and Queens', S: 'Downtown and Brooklyn' }, L01: { N: '8 Av', S: 'Williamsburg and Canarsie' } },
      subwayFeeds: ['gtfs-ace', 'gtfs-l'], subwayAlerts: 'subway-lines?lines=A,C,E,L&stops=A31,L01',
      rails: [], path: false, buses: true,
      // (The MTA calls more than one station "14 St": the lines tell them apart.)
      elevatorStations: ['14 St|A/C/E/L', '8 Av|A/C/E/L'],
      eventVenues: /^$/,
      busStops: [
        { stop: '403897', ll: [40.740027, -74.002966], lines: ['M14A-SBS', 'M14D-SBS', 'M12'], label: '14 St crosstown, westbound', where: 'W 14 St at 8 Av' },
        { stop: '401575', ll: [40.739621, -74.002394], lines: ['M14A-SBS', 'M14D-SBS'], label: '14 St crosstown, eastbound', where: 'W 14 St at 8 Av' },
        { stop: '401223', ll: [40.739885, -74.002263], lines: ['M20'], label: 'Uptown on 8 Av', where: '8 Av at W 14 St' },
      ],
    },
    // 14 St–6 Av (owner, Dec 4; "Ladies' Mile" design). A subway station
    // joined to PATH: the F M, the L and the 1 2 3 at 7 Av, one complex, and
    // PATH's 14 St station on 6 Av.
    av6: {
      tab: { code: '6AV', serves: 'Subway 1 2 3 F M L, PATH 14 St', label: '14 St–6 Av', bg: '#0f4c57', ink: '#ffe3b8', stripe: '#ff6319' },
      platCols: [['D19'], ['132'], ['L02']],
      id: 'av6', page: 'av6.html', name: '14 St–6 Av', short: '14 St–6 Av', kicker: 'Manhattan · 14 St at 6 Av', title: '14 St–6 Av', subwayTab: 'subway and PATH',
      ll: [40.7380, -73.9970],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=14+St+and+6+Av+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=14+St+and+6+Av+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'D19', lines: ['F', 'M'], platform: '6 Av line' },
        { id: '132', lines: ['1', '2', '3'], platform: 'Broadway–7 Av line, at 7 Av' },
        { id: 'L02', lines: ['L'], platform: 'Canarsie line' }],
      subwayName: '14 St / 6 Av', subwayWalk: 4,
      dirs: { D19: { N: 'Uptown and Queens', S: 'Downtown and Brooklyn' }, 132: { N: 'Uptown and the Bronx', S: 'Downtown and Brooklyn' }, L02: { N: '8 Av', S: 'Williamsburg and Canarsie' } },
      subwayFeeds: ['gtfs', 'gtfs-bdfm', 'gtfs-l'], subwayAlerts: 'subway-lines?lines=1,2,3,F,M,L&stops=D19,132,L02',
      rails: [], path: true, pathStation: '14S', pathName: '14 St station, 6 Av at 14 St', buses: true,
      elevatorStations: ['14 St|F/M/L/1/2/3', '6 Av|F/M/L/1/2/3'],
      eventVenues: /^$/,
      busStops: [
        { stop: '403895', ll: [40.737664, -73.997362], lines: ['M14A-SBS', 'M14D-SBS'], label: '14 St crosstown, westbound', where: 'W 14 St at 6 Av' },
        { stop: '401577', ll: [40.737093, -73.996431], lines: ['M14A-SBS', 'M14D-SBS'], label: '14 St crosstown, eastbound', where: 'W 14 St at 6 Av' },
        { stop: '405579', ll: [40.738553, -73.995894], lines: ['M7', 'M55'], label: 'Uptown on 6 Av', where: '6 Av at W 16 St' },
      ],
    },
    // 23 St (owner, Dec 4; "Flatiron" design). A subway station joined to
    // PATH: the F M and PATH's 23 St station, both under 6 Av.
    st23: {
      tab: { code: '23S', serves: 'Subway F M, PATH 23 St', label: '23 St', bg: '#e6d6bb', ink: '#3b2414', stripe: '#ff6319' },
      platCols: [['D18']],
      id: 'st23', page: 'st23.html', name: '23 St', short: '23 St', kicker: 'Manhattan · 6 Av at 23 St', title: '23 St', subwayTab: 'subway and PATH',
      ll: [40.7429, -73.9928],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=23+St+and+6+Av+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=23+St+and+6+Av+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'D18', lines: ['F', 'M'], platform: '6 Av line' }],
      subwayName: '23 St', subwayWalk: 3,
      dirs: { D18: { N: 'Uptown and Queens', S: 'Downtown and Brooklyn' } },
      subwayFeeds: ['gtfs-bdfm'], subwayAlerts: 'subway-lines?lines=F,M&stops=D18',
      rails: [], path: true, pathStation: '23S', pathName: '23 St station, 6 Av at 23 St', buses: true,
      // (The F M station here has no elevators; the MTA's "23 St" elevators are on the 6.)
      elevatorStations: [],
      eventVenues: /^$/,
      busStops: [
        { stop: '402152', ll: [40.743101, -73.993064], lines: ['M23-SBS'], label: '23 St crosstown, westbound', where: 'W 23 St at 6 Av' },
        { stop: '402128', ll: [40.74236, -73.991763], lines: ['M23-SBS'], label: '23 St crosstown, eastbound', where: 'W 23 St at 6 Av' },
        { stop: '400929', ll: [40.743027, -73.992644], lines: ['M7', 'M55'], label: 'Uptown on 6 Av', where: '6 Av at W 23 St' },
        // Express buses (Dec 7): every route picking up within 450 m, at its nearest stop (see Penn's note).
        { stop: '402130', ll: [40.741142, -73.98879], express: true, dir: '1', lines: ['SIM10', 'SIM31'], label: 'Express to Staten Island', where: 'E 23 St at Broadway',
          to: { SIM10: 'Eltingville via Hylan Blvd', SIM31: 'Eltingville via Forest Hill Rd' } },
        { stop: '450054', ll: [40.743613, -73.988216], express: true, dir: '0', lines: ['BM3', 'BM4'], label: 'Express to Brooklyn', where: '5 Av at W 26 St',
          to: { BM3: 'Sheepshead Bay via Ocean Av', BM4: 'Gerritsen Beach' } },
        { stop: '404942', ll: [40.741032, -73.988625], express: true, dir: '1', lines: ['SIM1C', 'SIM3', 'SIM3C', 'SIM4C', 'SIM33C', 'X27', 'X28', 'X37', 'X38'], label: 'Express to Staten Island and Brooklyn', where: 'E 23 St at Broadway',
          to: { SIM1C: 'Eltingville via Hylan Blvd', SIM3: 'Port Richmond via Watchogue Rd', SIM3C: 'Port Richmond via Watchogue Rd', SIM4C: 'Huguenot via Richmond Av', SIM33C: 'Mariners Harbor via Gannon Av', X27: 'Bay Ridge via Shore Rd', X28: 'Sea Gate and Bensonhurst via Cropsey Av', X37: 'Bay Ridge via Shore Rd', X38: 'Sea Gate and Bensonhurst via Cropsey Av' } },
        { stop: '981012', ll: [40.743842, -73.988048], express: true, dir: '0', lines: ['BM1', 'BM2'], label: 'Express to Brooklyn', where: '5 Av at W 27 St',
          to: { BM1: 'Mill Basin via Avenue K', BM2: 'Canarsie via Avenues H and M' } },
        { stop: '981012', ll: [40.743842, -73.988048], express: true, dir: '1', lines: ['BxM18'], label: 'Express to Lower Manhattan', where: '5 Av at W 27 St',
          to: { BxM18: 'Wall St via 5 Av and Broadway' } },
      ],
    },
    // Flushing–Main St (owner, Dec 4; "Main Street" design). A railroad hub
    // like Atlantic Terminal: the 7's last stop, the LIRR's Flushing Main
    // Street station (Port Washington Branch, TrainTime FLS) a block south,
    // and the buses at Main St and Roosevelt Av. The Q90 to LaGuardia first.
    fl: {
      tab: { code: 'FLU', serves: 'Subway 7, LIRR, Q90 to LaGuardia', label: 'Flushing', bg: '#b933ad', ink: '#fff3fb', stripe: '#3a0a35' },
      id: 'fl', page: 'fl.html', name: 'Flushing–Main St', short: 'Flushing', kicker: 'Queens · Main St at Roosevelt Av', title: 'Flushing–Main St', subwayTab: 'subway',
      ll: [40.7596, -73.8300],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Flushing-Main+St+Queens&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Flushing+Main+St+Queens&dirflg=r' },
      stations: [{ id: '701', lines: ['7'] }],
      subwayName: 'Flushing–Main St', subwayWalk: 4,
      dirs: { 701: { N: 'Flushing', S: 'Manhattan' } },
      subwayFeeds: ['gtfs'], subwayAlerts: 'subway-lines?lines=7&stops=701',
      // The LIRR: Port Washington Branch trains, west to Penn Station or Grand Central, east to Port Washington.
      rails: ['lirr'], lirrStop: '56', lirrCode: 'FLS', lirrWhere: '', lirrThrough: true, // (trains both ways: Departures only, no Arrivals tab)
      path: false, buses: true,
      elevatorStations: ['Flushing-Main St'],
      eventVenues: /Citi Field/i, // (the 7 or the LIRR one stop to Mets-Willets Point)
      busStops: [
        { stop: '553293', ll: [40.759052, -73.831809], lines: ['Q90'], label: 'To LaGuardia Airport', where: 'Roosevelt Av at Prince St' },
        { stop: '505225', ll: [40.760423, -73.830658], lines: ['Q44-SBS', 'Q20'], label: 'South on Main St, to Jamaica', where: 'Main St at 39 Av' },
        { stop: '501090', ll: [40.760782, -73.83062], lines: ['Q44-SBS', 'Q20'], label: 'North: College Point and the Bronx', where: 'Main St at 38 Av' },
        { stop: '551050', ll: [40.759003, -73.830017], lines: ['Q25'], label: 'To Jamaica (LIRR)', where: 'Main St at 40 Rd' },
        { stop: '982247', ll: [40.759307, -73.830749], lines: ['Q66', 'Q19'], label: 'West: Astoria and Long Island City', where: 'Roosevelt Av at Main St' },
        { stop: '501367', ll: [40.759909, -73.830233], lines: ['Q50'], label: 'To Co-op City, the Bronx', where: 'Main St at Roosevelt Av' },
      ],
    },
    // World Trade Center–Fulton St (owner, Dec 4: "I want to try one unified
    // tab first"; "Oculus" design). One board for the whole complex: the E at
    // World Trade Center, the 1 at WTC Cortlandt, the R W at Cortlandt St, the
    // A C, 2 3, 4 5 and J Z at Fulton Center, and PATH in the Oculus. With the
    // subway stations (owner, Dec 7: "the WTC station should be linked in with
    // subway"); on phones PATH and the ferries have a tab, the buses another.
    wtc: {
      tab: { code: 'WTC', serves: 'PATH, subway 1 2 3 4 5 A C E J Z R W', label: 'World Trade Ctr', bg: '#f4f6f9', ink: '#0f1b2d', stripe: '#8aa0b8' },
      platCols: [['E01', '138', 'R25'], ['A38', '229'], ['418', 'M22']],
      id: 'wtc', page: 'wtc.html', name: 'World Trade Center', short: 'WTC–Fulton', kicker: 'Lower Manhattan · Fulton St · PATH', title: 'World Trade Center', subwayTab: 'subway and PATH',
      ll: [40.7115, -74.0102],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=World+Trade+Center+Transportation+Hub+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=World+Trade+Center+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'E01', lines: ['E'], platform: 'World Trade Center' },
        { id: '138', lines: ['1'], platform: 'WTC Cortlandt' },
        { id: 'R25', lines: ['R', 'W'], platform: 'Cortlandt St' },
        { id: 'A38', lines: ['A', 'C'], platform: 'Fulton St' },
        { id: '229', lines: ['2', '3'], platform: 'Fulton St' },
        { id: '418', lines: ['4', '5'], platform: 'Fulton St' },
        { id: 'M22', lines: ['J', 'Z'], platform: 'Fulton St' }],
      subwayName: 'World Trade Center–Fulton St', subwayWalk: 6,
      dirs: { E01: { N: 'Midtown and Queens', S: 'World Trade Center' }, 138: { N: 'Uptown and the Bronx', S: 'South Ferry' }, R25: { N: 'Midtown and Queens', S: 'Downtown and Brooklyn' }, A38: { N: 'Uptown', S: 'Brooklyn and Queens' }, 229: { N: 'Uptown and the Bronx', S: 'Brooklyn' }, 418: { N: 'Uptown and the Bronx', S: 'Downtown and Brooklyn' }, M22: { N: 'Brooklyn and Queens', S: 'Broad St' } },
      subwayFeeds: ['gtfs', 'gtfs-ace', 'gtfs-nqrw', 'gtfs-jz'], subwayAlerts: 'subway-lines?lines=1,2,3,4,5,A,C,E,J,Z,R,W&stops=E01,138,R25,A38,229,418,M22',
      rails: [], path: true, pathStation: 'WTC', pathName: 'World Trade Center, under the Oculus', buses: true,
      ferries: true, // NYC Ferry (live) and NY Waterway (timetable): docs/ferry-data.json, rail-help.js renderFerries
      // (The MTA's names: 'Cortlandt St' is both WTC Cortlandt's 1 and the
      // R W/E side; "Fulton St" is also the G in Brooklyn: the lines tell them apart.)
      elevatorStations: ['World Trade Center', 'Cortlandt St|1', 'Cortlandt St|A/C/E/R/W/2/3', 'Fulton St|A/C/J/2/3/4/5/Z', 'Fulton St|A/C/E/J/R/W/2/3/4/5/Z'],
      eventVenues: /^$/,
      busStops: [
        { stop: '404108', ll: [40.712127, -74.010049], lines: ['M55'], label: 'Uptown on 6 Av', where: 'Church St at Vesey St' },
        { stop: '404225', ll: [40.711896, -74.008313], lines: ['M55'], label: 'To South Ferry', where: 'Broadway at Barclay St' },
        { stop: '403639', ll: [40.711591, -74.007131], lines: ['M103'], label: 'Uptown on Lexington and 3 Av', where: 'Park Row at Beekman St' },
        // Express buses (Dec 7): every route picking up within 450 m, at its nearest stop (see Penn's note).
        { stop: '450402', ll: [40.711665, -74.010267], express: true, dir: '0', lines: ['QM7', 'QM8', 'QM11', 'QM25', 'QM65'], label: 'Express to Queens', where: 'Church St at Fulton St',
          to: { QM7: 'Fresh Meadows (188 St) via Union Tpke', QM8: 'Glen Oaks (260 St) via Horace Harding Expy', QM11: 'Forest Hills', QM25: 'Glendale (73 Pl) via Eliot Av', QM65: 'Laurelton' } },
        { stop: '450402', ll: [40.711665, -74.010267], express: true, dir: '1', lines: ['SIM15'], label: 'Express to Staten Island', where: 'Church St at Fulton St',
          to: { SIM15: 'Eltingville via Richmond Av' } },
        { stop: '405060', ll: [40.711917, -74.010139], express: true, dir: '0', lines: ['BxM18'], label: 'Express to the Bronx', where: 'Church St at Vesey St',
          to: { BxM18: 'Riverdale (263 St) via Madison Av' } },
        { stop: '404220', ll: [40.711545, -74.008596], express: true, dir: '1', lines: ['SIM2', 'SIM34'], label: 'Express to Staten Island', where: 'Broadway at Vesey St',
          to: { SIM2: 'Tottenville via Huguenot Av', SIM34: 'Mariners Harbor via Watchogue Rd' } },
        { stop: '404225', ll: [40.711896, -74.008313], express: true, dir: '1', lines: ['SIM32', 'X27', 'X28'], label: 'Express to Staten Island and Brooklyn', where: 'Broadway at Barclay St',
          to: { SIM32: 'Travis via Victory Blvd', X27: 'Bay Ridge via Shore Rd', X28: 'Sea Gate and Bensonhurst via Cropsey Av' } },
        { stop: '404240', ll: [40.709999, -74.009912], express: true, dir: '1', lines: ['SIM4', 'SIM4C'], label: 'Express to Staten Island', where: 'Broadway at Cortlandt St',
          to: { SIM4: 'Annadale via Richmond Av', SIM4C: 'Huguenot via Richmond Av' } },
        { stop: '404238', ll: [40.712076, -74.008112], express: true, dir: '1', lines: ['SIM1', 'SIM1C', 'SIM3C'], label: 'Express to Staten Island', where: 'Broadway at Barclay St',
          to: { SIM1: 'Eltingville via Hylan Blvd', SIM1C: 'Eltingville via Hylan Blvd', SIM3C: 'Port Richmond via Watchogue Rd' } },
        { stop: '450387', ll: [40.713055, -74.009355], express: true, dir: '0', lines: ['BM1', 'BM2'], label: 'Express to Brooklyn', where: 'Church St at Park Pl',
          to: { BM1: 'Mill Basin via Avenue K', BM2: 'Canarsie via Avenues H and M' } },
        { stop: '450176', ll: [40.713187, -74.009252], express: true, dir: '0', lines: ['BM3', 'BM4'], label: 'Express to Brooklyn', where: 'Church St at Park Pl',
          to: { BM3: 'Sheepshead Bay via Ocean Av', BM4: 'Gerritsen Beach' } },
        { stop: '404201', ll: [40.71233, -74.007961], express: true, dir: '1', lines: ['SIM33C'], label: 'Express to Staten Island', where: 'Broadway at Barclay St',
          to: { SIM33C: 'Mariners Harbor via Gannon Av' } },
      ],
    },
    // 47–50 Sts–Rockefeller Ctr (owner, Dec 7: "Let's build 1-6 right now"; made with scripts/new-subway-board.py).
    rock: {
      tab: { code: 'RCK', serves: 'Subway B D F M', label: '47–50 Sts', bg: '#1a1712', ink: '#e0bb5c', stripe: '#ff6319' },
      platCols: [['D15']],
      id: 'rock', page: 'rock.html', name: '47–50 Sts–Rockefeller Ctr', short: '47–50 Sts', kicker: 'Manhattan · Rockefeller Center', title: '47–50 Sts–Rockefeller Ctr', subwayTab: 'subway',
      ll: [40.7587, -73.9813],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=47-50+Sts-Rockefeller+Ctr+Station+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=47-50+Sts-Rockefeller+Ctr+Station+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'D15', lines: ['B', 'D', 'F', 'M'], platform: '6 Av line' }],
      subwayName: '47–50 Sts–Rockefeller Ctr', subwayWalk: 4,
      dirs: { D15: { N: 'Uptown, the Bronx and Queens', S: 'Downtown and Brooklyn' } },
      subwayFeeds: ['gtfs-bdfm'], subwayAlerts: 'subway-lines?lines=B,D,F,M&stops=D15',
      rails: [], path: false, buses: true,
      elevatorStations: ['47-50 Sts-Rockefeller Ctr'], // (the MTA's names in its elevator feed; 'name|lines' where the name is shared)
      eventVenues: /^$/,
      busStops: [
        { stop: '400938', ll: [40.75829, -73.981468], dir: '0', lines: ['M5', 'M7'], label: 'Uptown on 6 Av', where: '6 Av at W 47 St' },
        { stop: '402191', ll: [40.759503, -73.981121], dir: '1', lines: ['M50'], label: 'Crosstown to the West Side, 42 St pier', where: 'W 49 St at 6 Av' },
        { stop: '402169', ll: [40.759675, -73.980215], dir: '0', lines: ['M50'], label: 'Crosstown to the East Side, 1 Av', where: 'W 50 St at 6 Av' },
        { stop: '405292', ll: [40.760601, -73.983615], dir: '1', lines: ['M104'], label: 'Downtown on 7 Av, to 41 St', where: '7 Av at W 49 St' },
        // Express buses (Dec 7): every route picking up within 450 m, at its nearest stop (see Penn's note).
        { stop: '450020', ll: [40.758935, -73.981008], express: true, dir: '0', lines: ['QM2', 'QM4', 'QM20'], label: 'Express to Queens', where: '6 Av at W 48 St',
          to: { QM2: 'Bay Terrace via Whitestone Expy', QM4: 'Electchester (164 St) via Jewel Av', QM20: 'Bay Terrace via Willets Point Blvd' } },
        { stop: '450021', ll: [40.759191, -73.98082], express: true, dir: '0', lines: ['QM1', 'QM5', 'QM6'], label: 'Express to Queens', where: '6 Av at W 49 St',
          to: { QM1: 'Fresh Meadows (188 St) via Union Tpke', QM5: 'Glen Oaks via Fresh Meadows', QM6: 'Lake Success via Union Tpke' } },
        { stop: '450067', ll: [40.757659, -73.981913], express: true, dir: '0', lines: ['BxM2'], label: 'Express to the Bronx', where: '6 Av at W 46 St',
          to: { BxM2: 'Riverdale (263 St) via Henry Hudson Pkwy' } },
        { stop: '450023', ll: [40.760335, -73.979922], express: true, dir: '0', lines: ['QM15', 'QM16', 'QM17', 'QM18'], label: 'Express to Queens', where: '6 Av at W 51 St',
          to: { QM15: 'Lindenwood and Howard Beach via Woodhaven Blvd', QM16: 'Neponsit (Riis Park) via Cross Bay Blvd', QM17: 'Far Rockaway via Cross Bay Blvd', QM18: 'South Ozone Park via Lefferts Blvd' } },
        { stop: '450022', ll: [40.760426, -73.979877], express: true, dir: '0', lines: ['QM10', 'QM12', 'QM24'], label: 'Express to Queens', where: '6 Av at W 51 St',
          to: { QM10: 'Lefrak City', QM12: 'Forest Hills', QM24: 'Glendale (73 Pl) via Eliot Av' } },
        { stop: '450059', ll: [40.757419, -73.978122], express: true, dir: '0', lines: ['BM1', 'BM2', 'BM3', 'BM4', 'BM5'], label: 'Express to Brooklyn', where: '5 Av at W 48 St',
          to: { BM1: 'Mill Basin via Avenue K', BM2: 'Canarsie via Avenues H and M', BM3: 'Sheepshead Bay via Ocean Av', BM4: 'Gerritsen Beach', BM5: 'Spring Creek via Linden Blvd' } },
        { stop: '450124', ll: [40.757018, -73.978429], express: true, dir: '1', lines: ['SIM30'], label: 'Express to Staten Island', where: '5th Ave at W 48th St',
          to: { SIM30: 'Rosebank and Sunnyside via Forest Av' } },
        { stop: '404873', ll: [40.757004, -73.978433], express: true, dir: '1', lines: ['SIM1C', 'SIM3', 'SIM3C', 'SIM4C', 'SIM8', 'SIM33C'], label: 'Express to Staten Island', where: '5 Av at W 48 St',
          to: { SIM1C: 'Eltingville via Hylan Blvd', SIM3: 'Port Richmond via Watchogue Rd', SIM3C: 'Port Richmond via Watchogue Rd', SIM4C: 'Huguenot via Richmond Av', SIM8: 'Arden Heights via Richmond Av', SIM33C: 'Mariners Harbor via Gannon Av' } },
        { stop: '404204', ll: [40.755853, -73.979247], express: true, dir: '1', lines: ['SIM23', 'SIM24', 'SIM25'], label: 'Express to Staten Island', where: '5 Av at W 46 St',
          to: { SIM23: 'Annadale via Arden Av', SIM24: 'Prince’s Bay via Huguenot Av', SIM25: 'Tottenville via Rossville Av' } },
        { stop: '404179', ll: [40.759519, -73.976567], express: true, dir: '1', lines: ['X27', 'X28', 'X37', 'X38'], label: 'Express to Brooklyn', where: '5 Av at W 52 St',
          to: { X27: 'Bay Ridge via Shore Rd', X28: 'Sea Gate and Bensonhurst via Cropsey Av', X37: 'Bay Ridge via Shore Rd', X38: 'Sea Gate and Bensonhurst via Cropsey Av' } },
        { stop: '450122', ll: [40.759735, -73.976414], express: true, dir: '1', lines: ['SIM10', 'SIM31'], label: 'Express to Staten Island', where: '5 Av at W 51 St',
          to: { SIM10: 'Eltingville via Hylan Blvd', SIM31: 'Eltingville via Forest Hill Rd' } },
      ],
    },
    // Lexington Av–53 St (owner, Dec 7: "Let's build 1-6 right now"; made with scripts/new-subway-board.py).
    lex53: {
      tab: { code: 'L53', serves: 'Subway E F 4 6', label: 'Lex Av–53 St', bg: '#2b323c', ink: '#eef2f6', stripe: '#0039a6' },
      platCols: [['F11', '630']],
      id: 'lex53', page: 'lex53.html', name: 'Lexington Av–53 St', short: 'Lex Av–53 St', kicker: 'Manhattan · Midtown East', title: 'Lexington Av–53 St', subwayTab: 'subway',
      ll: [40.7573, -73.9705],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Lexington+Av-53+St+Station+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Lexington+Av-53+St+Station+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'F11', lines: ['E', 'F'], platform: '53 St line' },
        { id: '630', lines: ['4', '6'], platform: 'Lexington Av line, 51 St' }],
      subwayName: 'Lexington Av–53 St', subwayWalk: 4,
      dirs: { F11: { N: 'Queens', S: 'Midtown West, Downtown and Brooklyn' }, 630: { N: 'Uptown and the Bronx', S: 'Downtown and Brooklyn' } },
      subwayFeeds: ['gtfs', 'gtfs-ace', 'gtfs-bdfm'], subwayAlerts: 'subway-lines?lines=E,F,4,6&stops=F11,630',
      rails: [], path: false, buses: true,
      elevatorStations: ['Lexington Av/53 St', '51 St|E/F/6'], // (the MTA's names in its elevator feed; 'name|lines' where the name is shared)
      eventVenues: /^$/,
      busStops: [
        { stop: '402839', ll: [40.758062, -73.971336], dir: '1', lines: ['M101', 'M102', 'M103'], label: 'Downtown on Lexington Av', where: 'Lexington Av at E 53 St' },
        { stop: '405488', ll: [40.757751, -73.969235], dir: '0', lines: ['M101', 'M102', 'M103'], label: 'Uptown on 3 Av', where: '3 Av at E 53 St' },
        { stop: '402173', ll: [40.756243, -73.972135], dir: '0', lines: ['M50'], label: 'Crosstown to the East Side, 1 Av', where: 'E 50 St at Lexington Av' },
        { stop: '402185', ll: [40.755381, -73.971417], dir: '1', lines: ['M50'], label: 'Crosstown to the West Side, 42 St pier', where: 'E 49 St at 3 Av' },
        // Express buses (Dec 7): every route picking up within 450 m, at its nearest stop (see Penn's note).
        { stop: '402839', ll: [40.758062, -73.971336], express: true, dir: '1', lines: ['SIM6', 'SIM11', 'SIM22', 'SIM26'], label: 'Express to Staten Island', where: 'Lexington Av at E 53 St',
          to: { SIM6: 'Eltingville via Father Capodanno Blvd', SIM11: 'New Dorp via Hylan Blvd', SIM22: 'Eltingville via Arthur Kill Rd', SIM26: 'Tottenville via Bloomingdale Rd' } },
        { stop: '405403', ll: [40.758873, -73.968456], express: true, dir: '0', lines: ['QM32', 'QM34', 'QM40', 'QM42'], label: 'Express to Queens', where: '3 Av at E 55 St',
          to: { QM32: 'Bay Terrace via Whitestone Expy', QM34: 'Glendale (73 Pl) via Eliot Av', QM40: 'Lefrak City', QM42: 'Forest Hills' } },
        { stop: '450049', ll: [40.755084, -73.971226], express: true, dir: '0', lines: ['BxM1'], label: 'Express to the Bronx', where: '3 Av at E 49 St',
          to: { BxM1: 'Riverdale (263 St) via Inwood' } },
        { stop: '404169', ll: [40.759026, -73.968297], express: true, dir: '0', lines: ['QM31', 'QM35', 'QM36', 'QM44'], label: 'Express to Queens', where: '3 Av at E 55 St',
          to: { QM31: 'Fresh Meadows (188 St) via Union Tpke', QM35: 'Glen Oaks (260 St) via Horace Harding Expy', QM36: 'Lake Success via Union Tpke', QM44: 'Electchester (164 St) via Jewel Av' } },
        { stop: '450104', ll: [40.75885, -73.97471], express: true, dir: '0', lines: ['BxM8', 'BxM10'], label: 'Express to the Bronx', where: 'Madison Av at E 52 St',
          to: { BxM8: 'Pelham Bay via Bruckner Blvd', BxM10: 'Williamsbridge via Morris Park Av' } },
        { stop: '450102', ll: [40.75856, -73.974951], express: true, dir: '0', lines: ['BxM6', 'BxM9'], label: 'Express to the Bronx', where: 'Madison Av at E 51 St',
          to: { BxM6: 'Parkchester via Metropolitan Av', BxM9: 'Throgs Neck via Tremont Av' } },
        { stop: '450030', ll: [40.760391, -73.968015], express: true, dir: '0', lines: ['QM15', 'QM16', 'QM17', 'QM18', 'QM21'], label: 'Express to Queens', where: 'E 57 St at 3 Av',
          to: { QM15: 'Lindenwood and Howard Beach via Woodhaven Blvd', QM16: 'Neponsit (Riis Park) via Cross Bay Blvd', QM17: 'Far Rockaway via Cross Bay Blvd', QM18: 'South Ozone Park via Lefferts Blvd', QM21: 'Rochdale Village via Brewer Blvd' } },
        { stop: '450330', ll: [40.75836, -73.975077], express: true, dir: '0', lines: ['BxM7'], label: 'Express to the Bronx', where: 'Madison Av at E 51 St',
          to: { BxM7: 'Co-op City via Bruckner Expy' } },
        { stop: '405638', ll: [40.76052, -73.968291], express: true, dir: '0', lines: ['QM1', 'QM5', 'QM6'], label: 'Express to Queens', where: 'E 57 St at Lexington Av',
          to: { QM1: 'Fresh Meadows (188 St) via Union Tpke', QM5: 'Glen Oaks via Fresh Meadows', QM6: 'Lake Success via Union Tpke' } },
        { stop: '405639', ll: [40.760493, -73.96822], express: true, dir: '0', lines: ['QM4', 'QM10', 'QM12', 'QM24'], label: 'Express to Queens', where: 'E 57 St at 3 Av',
          to: { QM4: 'Electchester (164 St) via Jewel Av', QM10: 'Lefrak City', QM12: 'Forest Hills', QM24: 'Glendale (73 Pl) via Eliot Av' } },
        { stop: '450105', ll: [40.759829, -73.974017], express: true, dir: '0', lines: ['BxM3', 'BxM4'], label: 'Express to the Bronx', where: 'Madison Av at E 53 St',
          to: { BxM3: 'Yonkers (Getty Sq) via Sedgwick Av', BxM4: 'Woodlawn (242 St) via the Grand Concourse' } },
        { stop: '405011', ll: [40.760812, -73.968693], express: true, dir: '1', lines: ['SIM8', 'SIM25', 'SIM31'], label: 'Express to Staten Island', where: 'E 57 St at Lexington Av',
          to: { SIM8: 'Arden Heights via Richmond Av', SIM25: 'Tottenville via Rossville Av', SIM31: 'Eltingville via Forest Hill Rd' } },
        { stop: '405618', ll: [40.75991, -73.96678], express: true, dir: '0', lines: ['QM63', 'QM64', 'QM68'], label: 'Express to Queens', where: 'E 57 St at 3 Av',
          to: { QM63: 'Rosedale', QM64: 'Elmont', QM68: 'Floral Park' } },
        { stop: '450106', ll: [40.760291, -73.973714], express: true, dir: '0', lines: ['BxM11'], label: 'Express to the Bronx', where: 'Madison Av at E 54 St',
          to: { BxM11: 'Wakefield (241 St) via White Plains Rd' } },
        { stop: '403617', ll: [40.76126, -73.969737], express: true, dir: '0', lines: ['BM1', 'BM2', 'BM3', 'BM4', 'BM5'], label: 'Express to Brooklyn', where: 'E 57 St at Lexington Av',
          to: { BM1: 'Mill Basin via Avenue K', BM2: 'Canarsie via Avenues H and M', BM3: 'Sheepshead Bay via Ocean Av', BM4: 'Gerritsen Beach', BM5: 'Spring Creek via Linden Blvd' } },
      ],
    },
    // Lexington Av–59 St (owner, Dec 7: "Let's build 1-6 right now"; made with scripts/new-subway-board.py).
    lex59: {
      tab: { code: 'L59', serves: 'Subway N R W 4 5 6', label: 'Lex Av–59 St', bg: '#13243a', ink: '#ff6b5e', stripe: '#fccc0a' },
      platCols: [['R11', '629']],
      id: 'lex59', page: 'lex59.html', name: 'Lexington Av–59 St', short: 'Lex Av–59 St', kicker: 'Manhattan · East 59th St', title: 'Lexington Av–59 St', subwayTab: 'subway',
      ll: [40.7626, -73.9676],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Lexington+Av-59+St+Station+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Lexington+Av-59+St+Station+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'R11', lines: ['N', 'R', 'W'], platform: 'Broadway line, 60 St tunnel' },
        { id: '629', lines: ['4', '5', '6'], platform: 'Lexington Av line' }],
      subwayName: 'Lexington Av–59 St', subwayWalk: 4,
      dirs: { R11: { N: 'Queens', S: 'Downtown and Brooklyn' }, 629: { N: 'Uptown and the Bronx', S: 'Downtown and Brooklyn' } },
      subwayFeeds: ['gtfs', 'gtfs-nqrw'], subwayAlerts: 'subway-lines?lines=N,R,W,4,5,6&stops=R11,629',
      rails: [], path: false, buses: true,
      elevatorStations: ['Lexington Av/59 St', '59 St|N/R/W/4/5/6'], // (the MTA's names in its elevator feed; 'name|lines' where the name is shared)
      eventVenues: /^$/,
      busStops: [
        { stop: '404171', ll: [40.762106, -73.968336], dir: '1', lines: ['M101', 'M102', 'M103'], label: 'Downtown on Lexington Av', where: 'Lexington Av at E 59 St' },
        { stop: '403545', ll: [40.762558, -73.965738], dir: '0', lines: ['M101', 'M102', 'M103'], label: 'Uptown on 3 Av', where: '3 Av at E 60 St' },
        { stop: '402379', ll: [40.761984, -73.967743], dir: '0', lines: ['Q32'], label: 'To Queens: Jackson Heights', where: 'E 59 St at Lexington Av' },
        { stop: '405215', ll: [40.7629, -73.967616], dir: '1', lines: ['Q32'], label: 'To Penn Station', where: 'E 60 St at Lexington Av' },
        { stop: '402214', ll: [40.760727, -73.968725], dir: '0', lines: ['M31', 'M57'], label: '57 St crosstown, eastbound', where: 'E 57 St at Lexington Av',
          to: { M31: 'To York Av and 92 St', M57: 'To 1 Av and 55 St' } },
        { stop: '403617', ll: [40.76126, -73.969737], dir: '1', lines: ['M31', 'M57'], label: '57 St crosstown, westbound', where: 'E 57 St at Lexington Av',
          to: { M31: 'To 11 Av', M57: 'To the West Side, Broadway and 72 St' } },
        // Express buses (Dec 7): every route picking up within 450 m, at its nearest stop (see Penn's note).
        { stop: '402379', ll: [40.761984, -73.967743], express: true, dir: '0', lines: ['QM2', 'QM20'], label: 'Express to Queens', where: 'E 59 St at Lexington Av',
          to: { QM2: 'Bay Terrace via Whitestone Expy', QM20: 'Bay Terrace via Willets Point Blvd' } },
        { stop: '450050', ll: [40.76267, -73.965679], express: true, dir: '0', lines: ['BxM1'], label: 'Express to the Bronx', where: '3 Av at E 61 St',
          to: { BxM1: 'Riverdale (263 St) via Inwood' } },
        { stop: '405011', ll: [40.760812, -73.968693], express: true, dir: '1', lines: ['SIM8', 'SIM22', 'SIM25', 'SIM26', 'SIM31'], label: 'Express to Staten Island', where: 'E 57 St at Lexington Av',
          to: { SIM8: 'Arden Heights via Richmond Av', SIM22: 'Eltingville via Arthur Kill Rd', SIM25: 'Tottenville via Rossville Av', SIM26: 'Tottenville via Bloomingdale Rd', SIM31: 'Eltingville via Forest Hill Rd' } },
        { stop: '403617', ll: [40.76126, -73.969737], express: true, dir: '0', lines: ['BM1', 'BM2', 'BM3', 'BM4', 'BM5'], label: 'Express to Brooklyn', where: 'E 57 St at Lexington Av',
          to: { BM1: 'Mill Basin via Avenue K', BM2: 'Canarsie via Avenues H and M', BM3: 'Sheepshead Bay via Ocean Av', BM4: 'Gerritsen Beach', BM5: 'Spring Creek via Linden Blvd' } },
        { stop: '405638', ll: [40.76052, -73.968291], express: true, dir: '0', lines: ['QM1', 'QM5', 'QM6'], label: 'Express to Queens', where: 'E 57 St at Lexington Av',
          to: { QM1: 'Fresh Meadows (188 St) via Union Tpke', QM5: 'Glen Oaks via Fresh Meadows', QM6: 'Lake Success via Union Tpke' } },
        { stop: '405639', ll: [40.760493, -73.96822], express: true, dir: '0', lines: ['QM4', 'QM10', 'QM12', 'QM24'], label: 'Express to Queens', where: 'E 57 St at 3 Av',
          to: { QM4: 'Electchester (164 St) via Jewel Av', QM10: 'Lefrak City', QM12: 'Forest Hills', QM24: 'Glendale (73 Pl) via Eliot Av' } },
        { stop: '450030', ll: [40.760391, -73.968015], express: true, dir: '0', lines: ['QM15', 'QM16', 'QM17', 'QM18', 'QM21'], label: 'Express to Queens', where: 'E 57 St at 3 Av',
          to: { QM15: 'Lindenwood and Howard Beach via Woodhaven Blvd', QM16: 'Neponsit (Riis Park) via Cross Bay Blvd', QM17: 'Far Rockaway via Cross Bay Blvd', QM18: 'South Ozone Park via Lefferts Blvd', QM21: 'Rochdale Village via Brewer Blvd' } },
        { stop: '405618', ll: [40.75991, -73.96678], express: true, dir: '0', lines: ['QM63', 'QM64', 'QM68'], label: 'Express to Queens', where: 'E 57 St at 3 Av',
          to: { QM63: 'Rosedale', QM64: 'Elmont', QM68: 'Floral Park' } },
        { stop: '903244', ll: [40.760314, -73.969642], express: true, dir: '1', lines: ['SIM6'], label: 'Express to Staten Island', where: 'Lexington Av at E 56 St',
          to: { SIM6: 'Eltingville via Father Capodanno Blvd' } },
        { stop: '450109', ll: [40.764005, -73.97096], express: true, dir: '0', lines: ['BxM8'], label: 'Express to the Bronx', where: 'Madison Av at E 60 St',
          to: { BxM8: 'Pelham Bay via Bruckner Blvd' } },
        { stop: '450029', ll: [40.76386, -73.971096], express: true, dir: '0', lines: ['BxM10'], label: 'Express to the Bronx', where: 'Madison Av at E 59 St',
          to: { BxM10: 'Williamsbridge via Morris Park Av' } },
        { stop: '450107', ll: [40.763682, -73.971246], express: true, dir: '0', lines: ['BxM6', 'BxM7', 'BxM9'], label: 'Express to the Bronx', where: 'Madison Av at E 59 St',
          to: { BxM6: 'Parkchester via Metropolitan Av', BxM7: 'Co-op City via Bruckner Expy', BxM9: 'Throgs Neck via Tremont Av' } },
        { stop: '905219', ll: [40.759677, -73.970083], express: true, dir: '1', lines: ['SIM11'], label: 'Express to Staten Island', where: 'Lexington Av at E 55 St',
          to: { SIM11: 'New Dorp via Hylan Blvd' } },
        { stop: '404169', ll: [40.759026, -73.968297], express: true, dir: '0', lines: ['QM31', 'QM35', 'QM36', 'QM44'], label: 'Express to Queens', where: '3 Av at E 55 St',
          to: { QM31: 'Fresh Meadows (188 St) via Union Tpke', QM35: 'Glen Oaks (260 St) via Horace Harding Expy', QM36: 'Lake Success via Union Tpke', QM44: 'Electchester (164 St) via Jewel Av' } },
        { stop: '450111', ll: [40.766013, -73.969579], express: true, dir: '0', lines: ['BxM11'], label: 'Express to the Bronx', where: 'Madison Av at E 63 St',
          to: { BxM11: 'Wakefield (241 St) via White Plains Rd' } },
        { stop: '405403', ll: [40.758873, -73.968456], express: true, dir: '0', lines: ['QM32', 'QM34', 'QM40', 'QM42'], label: 'Express to Queens', where: '3 Av at E 55 St',
          to: { QM32: 'Bay Terrace via Whitestone Expy', QM34: 'Glendale (73 Pl) via Eliot Av', QM40: 'Lefrak City', QM42: 'Forest Hills' } },
        { stop: '405490', ll: [40.766311, -73.969348], express: true, dir: '0', lines: ['BxM3', 'BxM4'], label: 'Express to the Bronx', where: 'Madison Av at E 63 St',
          to: { BxM3: 'Yonkers (Getty Sq) via Sedgwick Av', BxM4: 'Woodlawn (242 St) via the Grand Concourse' } },
        { stop: '402227', ll: [40.762524, -73.972826], express: true, dir: '1', lines: ['X27', 'X28', 'X37', 'X38'], label: 'Express to Brooklyn', where: 'E 57 St at Madison Av',
          to: { X27: 'Bay Ridge via Shore Rd', X28: 'Sea Gate and Bensonhurst via Cropsey Av', X37: 'Bay Ridge via Shore Rd', X38: 'Sea Gate and Bensonhurst via Cropsey Av' } },
      ],
    },
    // 86 St (owner, Dec 7: "Let's build 1-6 right now"; made with scripts/new-subway-board.py).
    e86: {
      tab: { code: 'E86', serves: 'Subway 4 5 6', label: '86 St', bg: '#6d1f2b', ink: '#f0dcb0', stripe: '#00933c' },
      platCols: [['626']],
      id: 'e86', page: 'e86.html', name: '86 St', short: '86 St', kicker: 'Manhattan · Upper East Side', title: '86 St', subwayTab: 'subway',
      ll: [40.7795, -73.9556],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=86+St+Lexington+Av+Station+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=86+St+Lexington+Av+Station+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: '626', lines: ['4', '5', '6'], platform: 'Lexington Av line' }],
      subwayName: '86 St', subwayWalk: 4,
      dirs: { 626: { N: 'Uptown and the Bronx', S: 'Downtown and Brooklyn' } },
      subwayFeeds: ['gtfs'], subwayAlerts: 'subway-lines?lines=4,5,6&stops=626',
      rails: [], path: false, buses: true,
      elevatorStations: ['86 St|4/5/6'], // (the MTA's names in its elevator feed; 'name|lines' where the name is shared)
      eventVenues: /^$/,
      busStops: [
        { stop: '403419', ll: [40.77931, -73.955763], dir: '1', lines: ['M102', 'M98'], label: 'Downtown on Lexington Av', where: 'Lexington Av at E 86 St' },
        { stop: '405358', ll: [40.779281, -73.955768], dir: '1', lines: ['M101', 'M103'], label: 'Downtown on Lexington Av', where: 'Lexington Av at E 85 St' },
        { stop: '405652', ll: [40.778595, -73.954028], dir: '0', lines: ['M101', 'M98'], label: 'Uptown on 3 Av', where: '3 Av at E 86 St' },
        { stop: '403434', ll: [40.778468, -73.954121], dir: '0', lines: ['M102', 'M103'], label: 'Uptown on 3 Av', where: '3 Av at E 85 St' },
        { stop: '401905', ll: [40.779177, -73.954877], dir: '0', lines: ['M86-SBS'], label: '86 St crosstown, to York Av and 92 St', where: 'E 86 St at Lexington Av' },
        { stop: '401922', ll: [40.779905, -73.956476], dir: '1', lines: ['M86-SBS'], label: '86 St crosstown, to the West Side', where: 'E 86 St at Lexington Av' },
        // Express buses (Dec 7): every route picking up within 450 m, at its nearest stop (see Penn's note).
        { stop: '403434', ll: [40.778468, -73.954121], express: true, dir: '0', lines: ['BxM1', 'BxM10'], label: 'Express to the Bronx', where: '3 Av at E 85 St',
          to: { BxM1: 'Riverdale (263 St) via Inwood', BxM10: 'Williamsbridge via Morris Park Av' } },
        { stop: '405651', ll: [40.778284, -73.954265], express: true, dir: '0', lines: ['BxM6', 'BxM9'], label: 'Express to the Bronx', where: '3 Av at E 85 St',
          to: { BxM6: 'Parkchester via Metropolitan Av', BxM9: 'Throgs Neck via Tremont Av' } },
        { stop: '450436', ll: [40.779424, -73.953443], express: true, dir: '0', lines: ['BxM7', 'BxM8'], label: 'Express to the Bronx', where: '3 Av at E 87 St',
          to: { BxM7: 'Co-op City via Bruckner Expy', BxM8: 'Pelham Bay via Bruckner Blvd' } },
        { stop: '981050', ll: [40.779634, -73.959594], express: true, dir: '0', lines: ['BxM2', 'BxM3', 'BxM4', 'BxM11'], label: 'Express to the Bronx', where: 'Madison Av at E 84 St',
          to: { BxM2: 'Riverdale (263 St) via Henry Hudson Pkwy', BxM3: 'Yonkers (Getty Sq) via Sedgwick Av', BxM4: 'Woodlawn (242 St) via the Grand Concourse', BxM11: 'Wakefield (241 St) via White Plains Rd' } },
      ],
    },
    // Jay St–MetroTech (owner, Dec 7: "Let's build 1-6 right now"; made with scripts/new-subway-board.py).
    jay: {
      tab: { code: 'JAY', serves: 'Subway A C F N R W', label: 'Jay St', bg: '#4a2e1c', ink: '#f2c98f', stripe: '#ff6319' },
      platCols: [['A41', 'R29']],
      id: 'jay', page: 'jay.html', name: 'Jay St–MetroTech', short: 'Jay St', kicker: 'Brooklyn · Downtown', title: 'Jay St–MetroTech', subwayTab: 'subway',
      ll: [40.6923, -73.9867],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Jay+St-MetroTech+Station+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Jay+St-MetroTech+Station+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'A41', lines: ['A', 'C', 'F'], platform: '8 Av and Culver lines' },
        { id: 'R29', lines: ['N', 'R', 'W'], platform: '4 Av line' }],
      subwayName: 'Jay St–MetroTech', subwayWalk: 4,
      dirs: { A41: { N: 'Manhattan', S: 'Brooklyn and the Rockaways' }, R29: { N: 'Manhattan and Queens', S: 'Bay Ridge and Coney Island' } },
      subwayFeeds: ['gtfs-ace', 'gtfs-bdfm', 'gtfs-nqrw'], subwayAlerts: 'subway-lines?lines=A,C,F,N,R,W&stops=A41,R29',
      rails: [], path: false, buses: true,
      elevatorStations: ['Jay St-MetroTech', 'Jay St-Metro Tech'], // (the MTA's names in its elevator feed; 'name|lines' where the name is shared)
      eventVenues: /^$/,
      busStops: [
        { stop: '306960', ll: [40.691711, -73.98725], dir: '0', lines: ['B57', 'B62', 'B67'], label: 'North on Jay St', where: 'Jay St at Fulton St',
          to: { B57: 'To Maspeth', B62: 'To Williamsburg, Long Island City and Astoria', B67: 'To the Navy Yard and Williamsburg' } },
        { stop: '305211', ll: [40.691633, -73.987375], dir: '1', lines: ['B57', 'B67'], label: 'South on Jay St and Smith St', where: 'Jay St at Fulton St',
          to: { B57: 'To Red Hook', B67: 'To Park Slope and Kensington' } },
        { stop: '302945', ll: [40.69148, -73.987534], dir: '0', lines: ['B25', 'B38', 'B52'], label: 'East on Fulton St', where: 'Fulton St at Smith St',
          to: { B25: 'To Bed-Stuy and Broadway Junction via Fulton St', B38: 'To Bushwick and Ridgewood via DeKalb Av', B52: 'To Bushwick and Ridgewood via Gates Av' } },
        { stop: '302445', ll: [40.692314, -73.987319], dir: '0', lines: ['B26'], label: 'To Bushwick and Ridgewood via Halsey St', where: 'Jay St at Willoughby St' },
        { stop: '308472', ll: [40.694503, -73.987123], dir: '0', lines: ['B54'], label: 'To Bushwick and Ridgewood via Myrtle Av', where: 'Jay St at Myrtle Promenade' },
        { stop: '306328', ll: [40.691215, -73.987395], lines: ['B61', 'B65'], label: 'From Smith St at Fulton St', where: 'Smith St at Fulton St',
          to: { B61: 'To Red Hook and Park Slope', B65: 'To Crown Heights via Dean St' } },
        { stop: '303290', ll: [40.690347, -73.987739], dir: '0', lines: ['B45', 'B103'], label: 'East from Livingston St', where: 'Livingston St at Smith St',
          to: { B45: 'To Crown Heights via Atlantic Av', B103: 'To Canarsie (limited)' } },
        { stop: '308051', ll: [40.692839, -73.989175], dir: '1', lines: ['B41'], label: 'To Flatbush, Kings Plaza and Bergen Beach', where: 'Adams St at Brooklyn Supreme Court' },
      ],
    },
    // Broadway Junction (owner, Dec 7: "Let's build 1-6 right now"; made with scripts/new-subway-board.py).
    bwj: {
      tab: { code: 'BWJ', serves: 'Subway A C J Z L', label: 'Broadway Jct', bg: '#24302b', ink: '#f0b323', stripe: '#996633' },
      platCols: [['A51', 'J27', 'L22']],
      id: 'bwj', page: 'bwj.html', name: 'Broadway Junction', short: 'Broadway Jct', kicker: 'Brooklyn · East New York', title: 'Broadway Junction', subwayTab: 'subway',
      ll: [40.6789, -73.9043],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Broadway+Junction+Station+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Broadway+Junction+Station+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'A51', lines: ['A', 'C'], platform: 'Fulton St line' },
        { id: 'J27', lines: ['J', 'Z'], platform: 'Jamaica line' },
        { id: 'L22', lines: ['L'], platform: 'Canarsie line' }],
      subwayName: 'Broadway Junction', subwayWalk: 4,
      dirs: { A51: { N: 'Manhattan', S: 'Queens and the Rockaways' }, J27: { N: 'Jamaica, Queens', S: 'Williamsburg and Manhattan' }, L22: { N: 'Williamsburg and 8 Av', S: 'Canarsie' } },
      subwayFeeds: ['gtfs-ace', 'gtfs-jz', 'gtfs-l'], subwayAlerts: 'subway-lines?lines=A,C,J,Z,L&stops=A51,J27,L22',
      rails: [], path: false, buses: true,
      elevatorStations: ['Broadway Junction'], // (the MTA's names in its elevator feed; 'name|lines' where the name is shared)
      eventVenues: /^$/,
      busStops: [
        { stop: '307897', ll: [40.678111, -73.903408], lines: ['B20', 'B83', 'Q24', 'Q56'], label: 'From Van Sinderen Av at Fulton St', where: 'Van Sinderen Av at Fulton St',
          to: { B20: 'To East New York, Stanley Av', B83: 'To Spring Creek, Gateway Center', Q24: 'To Jamaica via Atlantic Av', Q56: 'To Jamaica via Jamaica Av' } },
        { stop: '307238', ll: [40.677953, -73.903754], lines: ['B20', 'B25', 'Q24'], label: 'From Fulton St at Van Sinderen Av', where: 'Fulton St at Van Sinderen Av',
          to: { B20: 'To Ridgewood', B25: 'To Downtown Brooklyn via Fulton St', Q24: 'To Bushwick and Bed-Stuy via Broadway' } },
      ],
    },
    // Jamaica (owner, Dec 8: "Let's build 8-12", the rail hubs). The LIRR's
    // hub: nearly every branch stops here and trains run through both ways, so
    // every train is a departure unless it ends here (`through`, feeds.js), with
    // chips for each way. The E J Z at Sutphin Blvd–Archer Av–JFK Airport, in
    // the same complex; AirTrain JFK leaves from here (no live times published).
    jam: {
      tab: { code: 'JAM', serves: 'LIRR, AirTrain JFK, subway E J Z', label: 'Jamaica', bg: '#1c2050', ink: '#ffc56a', stripe: '#ffb547' },
      id: 'jam', page: 'jam.html', name: 'Jamaica', short: 'Jamaica', kicker: 'Queens · Sutphin Blvd and Archer Av', title: 'Jamaica', subwayTab: 'subway',
      ll: [40.6996, -73.8086],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Jamaica+Station+Queens+NY&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Jamaica+Station+Queens+NY&dirflg=r' },
      stations: [{ id: 'G06', lines: ['E', 'J', 'Z'], platform: 'Archer Av line' }],
      subwayName: 'Sutphin Blvd–Archer Av–JFK Airport', subwayWalk: 4,
      dirs: { G06: { N: 'Jamaica Center', S: 'Manhattan (E) and Brooklyn (J Z)' } },
      subwayFeeds: ['gtfs-ace', 'gtfs-jz'], subwayAlerts: 'subway-lines?lines=E,J,Z&stops=G06',
      rails: ['lirr'], lirrStop: '102', lirrCode: 'JAM', lirrWhere: '', through: true, airtrainJfk: true,
      path: false, buses: true,
      elevatorStations: ['Sutphin Blvd-Archer Av-JFK Airport'],
      eventVenues: /^$/,
      busStops: [
        { stop: '504980', ll: [40.700654, -73.807565], dir: '0', lines: ['Q20', 'Q44-SBS'], label: 'North to Flushing and beyond', where: 'Archer Av at Sutphin Blvd', to: { Q20: 'To College Point', 'Q44-SBS': 'To the Bronx Zoo via Main St, Flushing' } },
        { stop: '504480', ll: [40.700514, -73.807829], dir: '0', lines: ['Q30', 'Q31', 'Q75'], label: 'East on Archer Av (rush hours)', where: 'Archer Av at Sutphin Blvd', to: { Q30: 'To Little Neck', Q31: 'To Bay Terrace', Q75: 'To Queensborough Community College' } },
        { stop: '504481', ll: [40.700505, -73.807825], dir: '0', lines: ['Q43'], label: 'To Floral Park via Hillside Av (rush hours)', where: 'Archer Av at Sutphin Blvd' },
        { stop: '504559', ll: [40.700637, -73.807238], dir: '0', lines: ['Q24'], label: 'To Jamaica, Parsons Blvd–Hillside Av', where: 'Archer Av at Sutphin Blvd' },
        { stop: '550039', ll: [40.699916, -73.807458], dir: '1', lines: ['Q24', 'Q41', 'Q8'], label: 'South on Sutphin Blvd', where: 'Sutphin Blvd at Archer Av', to: { Q24: 'To Bushwick and Bed-Stuy via Atlantic Av', Q41: 'To Howard Beach', Q8: 'To Spring Creek via 101 Av' } },
        { stop: '550031', ll: [40.700523, -73.807598], dir: '1', lines: ['Q60'], label: 'To Midtown East via Queens Blvd', where: 'Sutphin Blvd at Archer Av' },
        { stop: '550184', ll: [40.700766, -73.807887], dir: '1', lines: ['Q6'], label: 'To the JFK cargo area via Rockaway Blvd', where: 'Sutphin Blvd at 91 Av' },
        { stop: '553139', ll: [40.69914, -73.807077], dir: '0', lines: ['Q25', 'Q65'], label: 'North to Flushing and College Point', where: 'Sutphin Blvd at 94 Av', to: { Q25: 'To College Point via Kissena Blvd', Q65: 'To Flushing via 164 St' } },
        { stop: '502030', ll: [40.701989, -73.807903], dir: '0', lines: ['Q1'], label: 'To Bellerose via Hillside Av', where: 'Sutphin Blvd at Jamaica Av' },
        { stop: '503727', ll: [40.701715, -73.807033], dir: '0', lines: ['Q54', 'Q56'], label: 'East on Jamaica Av, to 170 St', where: 'Jamaica Av at 147 Pl' },
        { stop: '503184', ll: [40.701836, -73.808716], dir: '1', lines: ['Q56'], label: 'West on Jamaica Av, to Broadway Junction', where: 'Jamaica Av at 146 St' },
        { stop: '804206', ll: [40.701847, -73.808733], dir: '1', lines: ['Q54'], label: 'West on Jamaica Av, to Williamsburg', where: 'Jamaica Av at 146 St' },
      ],
    },
    // Harlem-125 St (owner, Dec 8: "Let's build 8-12"). Every Metro-North
    // Hudson, Harlem and New Haven Line train stops here both ways on the Park
    // Av viaduct, so it is a through station (`through`, feeds.js): trains to
    // Grand Central are departures too, with a chip of their own; the line chips
    // show the trains leaving north. The 4 5 6 at 125 St (Lexington Av), and the
    // M60 Select Bus to LaGuardia from 125 St.
    hlm: {
      tab: { code: 'HLM', serves: 'Metro-North, subway 4 5 6, M60 to LaGuardia', label: 'Harlem–125 St', bg: '#3a1f2b', ink: '#f4d9b0', stripe: '#c2410c' },
      id: 'hlm', page: 'hlm.html', name: 'Harlem–125 St', short: 'Harlem–125 St', kicker: 'Manhattan · Park Av and E 125 St', title: 'Harlem–125 St', subwayTab: 'subway',
      ll: [40.8052, -73.9391],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Harlem-125+St+Station+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Harlem-125+St+Station+New+York&dirflg=r' },
      stations: [{ id: '621', lines: ['4', '5', '6'], platform: 'Lexington Av line' }],
      subwayName: '125 St', subwayWalk: 3,
      dirs: { 621: { N: 'The Bronx', S: 'Downtown and Brooklyn' } },
      subwayFeeds: ['gtfs'], subwayAlerts: 'subway-lines?lines=4,5,6&stops=621',
      rails: ['mnr'], mnrStop: '4', mnrCode: '0HL', through: true,
      path: false, buses: true,
      elevatorStations: ['125 St|4/5/6'],
      eventVenues: /Yankee Stadium/i,
      busStops: [
        { stop: '405422', ll: [40.805531, -73.940279], dir: '0', lines: ['M60-SBS'], label: 'To LaGuardia Airport', where: 'E 125 St at Madison Av' },
        { stop: '405473', ll: [40.805301, -73.939442], dir: '1', lines: ['M60-SBS'], label: 'West on 125 St, to Broadway–106 St', where: 'E 125 St at Park Av' },
        { stop: '402662', ll: [40.804825, -73.938662], dir: '0', lines: ['M125'], label: 'To the Hub, 3 Av–149 St (the Bronx)', where: 'E 125 St at Park Av' },
        { stop: '402504', ll: [40.805301, -73.939475], dir: '', lines: ['M125', 'M101'], label: 'West on 125 St', where: 'E 125 St at Park Av', to: { M125: 'To Manhattanville, 12 Av', M101: 'To Fort George via Amsterdam Av' } },
        { stop: '903375', ll: [40.805129, -73.939387], dir: '1', lines: ['M101'], label: 'Downtown on Lexington Av, to the East Village', where: 'E 125 St at Park Av' },
        { stop: '404255', ll: [40.803886, -73.937851], dir: '1', lines: ['M103'], label: 'Downtown on Lexington Av, to City Hall', where: 'Lexington Av at E 124 St' },
        { stop: '403415', ll: [40.804807, -73.939454], dir: '1', lines: ['M98'], label: 'Limited, to Lexington Av–68 St (rush hours)', where: 'Park Av at E 125 St' },
        { stop: '400054', ll: [40.806015, -73.940348], dir: '0', lines: ['M1'], label: 'Up Madison Av, to Harlem–147 St', where: 'Madison Av at E 125 St' },
        { stop: '402458', ll: [40.804729, -73.937179], dir: '0', lines: ['M35'], label: 'To Randalls and Wards Islands', where: 'Lexington Av at E 126 St' },
        { stop: '400053', ll: [40.804757, -73.941344], express: true, dir: '0', lines: ['BxM2', 'BxM3', 'BxM4'], label: 'Express to the Bronx and Yonkers', where: 'Madison Av at E 123 St',
          to: { BxM2: 'Riverdale (263 St) via the Henry Hudson Pkwy', BxM3: 'Yonkers (Getty Sq) via Sedgwick Av', BxM4: 'Woodlawn (242 St) via the Grand Concourse' } },
      ],
    },
    // ---- The borough hubs (owner, Dec 10: "Build 1-3", the plan in HANDOFF). ----
    // Fordham: Metro-North's Fordham on the Harlem and New Haven Lines, a
    // through station both ways like Harlem-125 St (`through`, feeds.js); the
    // B D at Fordham Rd under the Grand Concourse, about 620 m west along
    // Fordham Rd (no elevators there: the MTA lists none); the Bx12 Select Bus
    // and the other Fordham Rd buses at Fordham Plaza.
    fdm: {
      tab: { code: 'FOR', serves: 'Metro-North, subway B D, Bx12 SBS', label: 'Fordham', bg: '#23303b', ink: '#f3e6c8', stripe: '#d4a24c' },
      id: 'fdm', page: 'fdm.html', name: 'Fordham', short: 'Fordham', kicker: 'The Bronx · Fordham Plaza', title: 'Fordham', subwayTab: 'subway',
      ll: [40.86146, -73.89035],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Fordham+Metro-North+Station+Bronx&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Fordham+Metro-North+Station+Bronx&dirflg=r' },
      stations: [{ id: 'D05', lines: ['B', 'D'], platform: 'Concourse line, under the Grand Concourse' }],
      // (The walk from the Metro-North station along Fordham Rd: walkMin, airport-hubs.js.)
      subwayName: 'Fordham Rd', subwayWalk: 10,
      dirs: { D05: { N: 'Bedford Park Blvd and Norwood', S: 'Manhattan and Brooklyn' } },
      subwayFeeds: ['gtfs-bdfm'], subwayAlerts: 'subway-lines?lines=B,D&stops=D05',
      // Metro-North's Fordham: timetable stop 56, TrainTime 1FO.
      rails: ['mnr'], mnrStop: '56', mnrCode: '1FO', through: true,
      path: false, buses: true,
      elevatorStations: [],
      eventVenues: /Yankee Stadium/i, // (the D to 161 St)
      busStops: [
        { stop: '104015', ll: [40.861137, -73.890431], dir: '0', lines: ['Bx12-SBS', 'Bx12'], label: 'East on Fordham Rd and Pelham Pkwy', where: 'E Fordham Rd at 3 Av', to: { 'Bx12-SBS': 'To Bay Plaza and Co-op City', Bx12: 'To Pelham Bay' } },
        { stop: '103999', ll: [40.861596, -73.891066], dir: '1', lines: ['Bx12-SBS', 'Bx12'], label: 'West on Fordham Rd, to Inwood (Manhattan)', where: 'E Fordham Rd at Webster Av', to: { 'Bx12-SBS': 'To Inwood, Broadway', Bx12: 'To Inwood or Sedgwick Av' } },
        { stop: '104090', ll: [40.861077, -73.890088], dir: '0', lines: ['Bx9', 'Bx22'], label: 'West and north', where: 'E Fordham Rd at 3 Av', to: { Bx9: 'To Riverdale, 262 St', Bx22: 'To Bedford Park' } },
        { stop: '104102', ll: [40.860827, -73.889882], dir: '1', lines: ['Bx9', 'Bx22'], label: 'South and east', where: 'E Fordham Rd at 3 Av', to: { Bx9: 'To West Farms', Bx22: 'To Castle Hill, Zerega Av' } },
        { stop: '104557', ll: [40.862256, -73.890512], dir: '0', lines: ['Bx41-SBS'], label: 'North on Webster Av, to Gun Hill Rd', where: 'Webster Av at E Fordham Rd' },
        { stop: '104096', ll: [40.861901, -73.890985], dir: '0', lines: ['Bx41'], label: 'North on Webster Av, to Gun Hill Rd', where: 'Webster Av at E Fordham Rd' },
        { stop: '102806', ll: [40.861287, -73.891854], dir: '1', lines: ['Bx41-SBS'], label: 'South on Webster Av, to the Hub (3 Av–149 St)', where: 'Webster Av at E Fordham Rd' },
        { stop: '104561', ll: [40.861522, -73.891617], dir: '1', lines: ['Bx41'], label: 'South on Webster Av, to the Hub (150 St)', where: 'Webster Av at E Fordham Rd' },
        { stop: '104223', ll: [40.860483, -73.890837], dir: '1', lines: ['Bx15'], label: 'South on 3 Av, to the Hub (149 St)', where: '3 Av at E 189 St' },
        { stop: '104017', ll: [40.860236, -73.890885], dir: '1', lines: ['Bx17'], label: 'To Port Morris, 135 St', where: 'Fordham Plaza bus terminal' },
      ],
    },
    // Woodside: the LIRR's Woodside (stop 214, TrainTime WDD), where the Main
    // Line and Port Washington trains run through both ways (`through`); the 7
    // at 61 St–Woodside on the El above, one station; the Q70 LaGuardia Link
    // starts here (`q70Here`: the airport helper sends you straight to it).
    wds: {
      tab: { code: 'WDS', serves: 'LIRR, subway 7, Q70 to LaGuardia', label: 'Woodside', bg: '#1f3d33', ink: '#eaf2e4', stripe: '#e0a43a' },
      id: 'wds', page: 'wds.html', name: 'Woodside', short: 'Woodside', kicker: 'Queens · Roosevelt Av and 61 St', title: 'Woodside', subwayTab: 'subway',
      ll: [40.74585, -73.90298],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Woodside+Station+Queens+NY&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Woodside+Station+Queens+NY&dirflg=r' },
      stations: [{ id: '712', lines: ['7'], platform: 'Flushing line, on the El' }],
      subwayName: '61 St–Woodside', subwayWalk: 3,
      dirs: { 712: { N: 'Flushing', S: 'Manhattan' } },
      subwayFeeds: ['gtfs'], subwayAlerts: 'subway-lines?lines=7&stops=712',
      rails: ['lirr'], lirrStop: '214', lirrCode: 'WDD', lirrWhere: '', through: true, q70Here: true,
      path: false, buses: true,
      elevatorStations: ['61 St-Woodside'],
      eventVenues: /Citi Field|Billie Jean King|USTA|US Open/i, // (the 7 and the Port Washington trains to Mets-Willets Point)
      busStops: [
        { stop: '553332', ll: [40.745673, -73.90211], dir: '', lines: ['Q70-SBS', 'Q53-SBS'], label: 'From Roosevelt Av at 61 St', where: 'Roosevelt Av at 61 St',
          to: { 'Q70-SBS': 'LaGuardia Link to Terminals B and C (free)', 'Q53-SBS': 'To Rockaway Park, Beach 116 St' } },
        { stop: '503324', ll: [40.7457, -73.90329], dir: '1', lines: ['Q32'], label: 'To Manhattan (Penn Station)', where: 'Roosevelt Av at 61 St' },
        { stop: '505335', ll: [40.745551, -73.903164], dir: '0', lines: ['Q32'], label: 'To Jackson Heights', where: 'Roosevelt Av at 61 St' },
        { stop: '550592', ll: [40.745114, -73.904027], dir: '1', lines: ['Q18'], label: 'To Astoria', where: 'Woodside Av at 61 St' },
        { stop: '982256', ll: [40.744962, -73.90399], dir: '0', lines: ['Q18'], label: 'To Maspeth', where: 'Woodside Av at 60 St' },
      ],
    },
    // St. George: Staten Island's front door. The Staten Island Railway starts
    // here (S31; every train leaves for Tottenville), the Staten Island Ferry to
    // Whitehall in Manhattan (free; its timetable isn't on the board yet, so the
    // board says how to get it and gives no times), and the buses from the
    // terminal's ramps A to D. A rail and ferry terminal (`kind: 'rail'`) laid
    // out like a subway board (`layout: 'subway'`).
    stg: {
      tab: { code: 'STG', serves: 'Staten Island Railway, ferry, buses', label: 'St. George', bg: '#12324a', ink: '#fff1e0', stripe: '#f37021' },
      kind: 'rail', ferryFirst: true,
      platCols: [['S31']],
      id: 'stg', page: 'stg.html', name: 'St. George', short: 'St. George', kicker: 'Staten Island · St. George Ferry Terminal', title: 'St. George', subwayTab: 'trains',
      ll: [40.643748, -74.073643],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=St.+George+Ferry+Terminal+Staten+Island&travelmode=transit', apple: 'https://maps.apple.com/?saddr=St.+George+Ferry+Terminal+Staten+Island&dirflg=r' },
      layout: 'subway', mainLabel: 'trains',
      stations: [{ id: 'S31', lines: ['SI'], platform: 'Staten Island Railway' }],
      subwayName: 'St. George', subwayHeading: 'Staten Island Railway', subwayWalk: 3,
      // The railway starts here: every train leaves for Tottenville.
      dirs: { S31: { S: 'Tottenville', N: 'St. George' } },
      subwayFeeds: ['gtfs-si'], subwayAlerts: 'subway-lines?lines=SI,SIR&stops=S31',
      rails: [], path: false, buses: true,
      elevatorStations: [],
      eventVenues: /^$/,
      busStops: [
        { stop: '202592', ll: [40.643005, -74.073996], dir: '1', lines: ['S62', 'S92'], label: 'To Travis via Victory Blvd', where: 'Ramp A' },
        { stop: '203006', ll: [40.642963, -74.074089], dir: '1', lines: ['S61', 'S91'], label: 'To the Staten Island Mall', where: 'Ramp A' },
        { stop: '203540', ll: [40.643096, -74.073716], dir: '1', lines: ['S66'], label: 'To Port Richmond via Grymes Hill', where: 'Ramp A' },
        { stop: '805163', ll: [40.643368, -74.073326], dir: '1', lines: ['S76', 'S86'], label: 'To Oakwood', where: 'Ramp B' },
        { stop: '202864', ll: [40.64323, -74.073714], dir: '1', lines: ['S74', 'S84'], label: 'To Bricktown Mall via Arthur Kill Rd', where: 'Ramp B' },
        { stop: '203637', ll: [40.643133, -74.074001], dir: '1', lines: ['S51', 'S81'], label: 'To Grant City via Bay St', where: 'Ramp B' },
        { stop: '202881', ll: [40.643471, -74.073406], dir: '1', lines: ['S48', 'S98'], label: 'West along the North Shore', where: 'Ramp C', to: { S48: 'To Arlington via Forest Av', S98: 'Limited, to Mariners Harbor' } },
        { stop: '202538', ll: [40.643352, -74.073774], dir: '1', lines: ['S46', 'S96'], label: 'To West Shore Plaza via Castleton Av', where: 'Ramp C' },
        { stop: '805164', ll: [40.643261, -74.074069], dir: '1', lines: ['S78'], label: 'To Bricktown Mall via Hylan Blvd', where: 'Ramp C' },
        { stop: '202577', ll: [40.643379, -74.074135], dir: '1', lines: ['S40', 'S90'], label: 'Along Richmond Terrace', where: 'Ramp D', to: { S40: 'To Matrix Park', S90: 'Limited, to Matrix Park' } },
        { stop: '202579', ll: [40.643334, -74.07421], dir: '1', lines: ['S42', 'S52'], label: 'Short trips from the ferry', where: 'Ramp D', to: { S42: 'To Clyde Pl and Arnold St', S52: 'To Staten Island Hospital, Seaview' } },
        { stop: '202569', ll: [40.643321, -74.074269], dir: '1', lines: ['S44', 'S94'], label: 'To the Staten Island Mall via Yukon Av', where: 'Ramp D' },
      ],
    },
    // The New Jersey hubs (owner, Dec 8: "Let's build 8-12"). NJ Transit's own
    // board for each station through the relay (`njtStation`: /njt?station=,
    // departures with tracks and NJ Transit's status as sent), PATH from the
    // Port Authority, NJ Transit buses from NJ Transit's departure screens at
    // the stops outside (`njtBusStops`, stop numbers from NJ Transit's bus
    // timetable). No subway. Trains to New York are departures too, with a
    // chip each way (`bound`, feeds.js parseNjt).
    se: {
      tab: { code: 'SEC', serves: 'NJ Transit, buses', label: 'Secaucus Junction', bg: '#155054', ink: '#f6efdc', stripe: '#f0b36a' },
      id: 'se', page: 'se.html', name: 'Secaucus Junction', short: 'Secaucus', kicker: 'New Jersey · the Meadowlands', title: 'Secaucus Junction', subwayTab: 'subway',
      ll: [40.7612, -74.0758],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Secaucus+Junction+NJ&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Secaucus+Junction+NJ&dirflg=r' },
      stations: [], dirs: {}, subwayFeeds: [], subwayName: '', noSubway: true,
      rails: ['njt'], njtStation: 'SE', through: true,
      // Two levels, and NJ Transit lists each as a station of its own: SE,
      // "Secaucus Upper Lvl" (tracks A and B), for the lines to and from New
      // York Penn; TS, "Secaucus Lower Lvl" (tracks E to H), for the Hoboken
      // lines (Main, Bergen County, Pascack Valley, Port Jervis). The board
      // shows both, each train's level by the station it's listed at (owner,
      // Dec 14: "it's only showing upper platforms": it asked for SE alone).
      // { NJ Transit station code: level }
      njtLevels: { SE: 'Upper level', TS: 'Lower level' },
      path: false, buses: true, busStops: [],
      njtBusStops: ['32472', '32471', '32470', '32469', '32468'], njtBusHere: /^Secaucus Junction$/i, njtBusGate: 'Lane',
      elevatorStations: [],
      eventVenues: /MetLife/i,
    },
    np: {
      tab: { code: 'NWK', serves: 'NJ Transit, Amtrak, PATH, buses', label: 'Newark Penn', bg: '#1f4d3a', ink: '#f4eedc', stripe: '#c9a24a' },
      id: 'np', page: 'np.html', name: 'Newark Penn Station', short: 'Newark Penn', kicker: 'New Jersey · Raymond Plaza', title: 'Newark Penn', subwayTab: 'subway',
      ll: [40.7347, -74.1644],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Newark+Penn+Station+NJ&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Newark+Penn+Station+NJ&dirflg=r' },
      stations: [], dirs: {}, subwayFeeds: [], subwayName: '', noSubway: true,
      rails: ['njt'], njtStation: 'NP', through: true,
      path: true, pathStation: 'NWK', pathName: 'Newark Penn Station',
      lightRail: true, // NJ Transit light rail, scheduled (lightrail-data.json; rail-help.js renderLightRail)
      buses: true, busStops: [],
      // The bus lanes on the Raymond Blvd side (gates 1A-4B), Market St both ways.
      njtBusStops: ['18835', '18741', '18733'], njtBusHere: /^(Newark Penn( Station)?|Nwk Penn Station)$/i, njtBusGate: 'Gate',
      njtBusGateNames: { MKT_W: 'Market St bus lane, Raymond Plaza West', MKT_E: 'Eastbound Market St, under the bridge' }, // (NJ Transit's names for these stops)
      elevatorStations: [],
      eventVenues: /Prudential Center/i,
    },
    hb: {
      tab: { code: 'HOB', serves: 'NJ Transit, PATH, buses', label: 'Hoboken', bg: '#1d5e57', ink: '#f2e6cf', stripe: '#b87333' },
      id: 'hb', page: 'hb.html', name: 'Hoboken Terminal', short: 'Hoboken', kicker: 'New Jersey · Hudson Pl', title: 'Hoboken', subwayTab: 'subway',
      ll: [40.7349, -74.0275],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Hoboken+Terminal+NJ&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Hoboken+Terminal+NJ&dirflg=r' },
      stations: [], dirs: {}, subwayFeeds: [], subwayName: '', noSubway: true,
      rails: ['njt'], njtStation: 'HB',
      path: true, pathStation: 'HOB', pathName: 'Hoboken Terminal',
      lightRail: true, // NJ Transit light rail, scheduled (lightrail-data.json; rail-help.js renderLightRail)
      buses: true, busStops: [],
      njtBusStops: ['20496'], njtBusHere: /^Hoboken( Terminal)?$/i, njtBusGate: 'Lane',
      elevatorStations: [],
      eventVenues: /^$/,
    },
    // ---- Stadiums and arenas (owner, Dec 8: "build all of the stadium/ event space
    // boards and put them in its own tab for now"). `kind: 'venue'` puts them in
    // the Venues group; `venue` names the building: its games and shows are listed
    // on the board (notices.js renderVenueSchedule), and crowd warnings speak of
    // the station itself. Madison Square Garden (Penn) and Barclays Center
    // (Atlantic Terminal) are listed in the group too (`venueAlias`).
    yst: {
      tab: { code: 'YAN', serves: 'Subway 4 B D, Metro-North, Bronx buses', label: 'Yankee Stadium', bg: '#0c2340', ink: '#ffffff', stripe: '#c4ced4' },
      kind: 'venue', venue: { name: 'Yankee Stadium', here: /Yankee Stadium/i },
      id: 'yst', page: 'yst.html', name: '161 St–Yankee Stadium', short: 'Yankee Stadium', kicker: 'The Bronx · River Av and E 161 St', title: 'Yankee Stadium', subwayTab: 'subway',
      ll: [40.8279, -73.9257],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=161+St-Yankee+Stadium+Station+Bronx&travelmode=transit', apple: 'https://maps.apple.com/?saddr=161+St-Yankee+Stadium+Station+Bronx&dirflg=r' },
      stations: [{ id: '414', lines: ['4'], platform: 'Jerome Av line, on the El' }, { id: 'D11', lines: ['B', 'D'], platform: 'Concourse line, underground' }],
      subwayName: '161 St–Yankee Stadium', subwayWalk: 4,
      dirs: { 414: { N: 'Woodlawn', S: 'Manhattan and Brooklyn' }, D11: { N: 'Bedford Park Blvd and Norwood', S: 'Manhattan and Brooklyn' } },
      subwayFeeds: ['gtfs', 'gtfs-bdfm'], subwayAlerts: 'subway-lines?lines=4,B,D&stops=414,D11',
      // Metro-North's Yankees-E 153 St, on the Hudson Line: timetable stop 622.
      rails: ['mnr'], mnrStop: '622', mnrCode: '0YS', through: true,
      path: false, buses: true,
      elevatorStations: ['161 St-Yankee Stadium'],
      eventVenues: /Yankee Stadium/i,
      busStops: [
        { stop: '103807', ll: [40.827816, -73.925724], dir: '1', lines: ['Bx6-SBS', 'Bx6'], label: 'West on 161 St, to Washington Hts', where: 'E 161 St at River Av' },
        { stop: '100363', ll: [40.827792, -73.926096], dir: '0', lines: ['Bx6-SBS', 'Bx6'], label: 'East on 161 St, to Hunts Point', where: 'E 161 St at River Av' },
        { stop: '102966', ll: [40.82788, -73.926034], dir: '1', lines: ['Bx13'], label: 'To Washington Hts, GW Bridge', where: 'E 161 St at River Av' },
        { stop: '802117', ll: [40.827665, -73.926283], dir: '0', lines: ['Bx13'], label: 'To River Av–149 St', where: 'E 161 St at River Av' },
        { stop: '100025', ll: [40.826453, -73.922795], dir: '0', lines: ['Bx1', 'Bx2'], label: 'North on the Grand Concourse', where: 'Grand Concourse at E 161 St', to: { Bx1: 'To Riverdale, 231 St', Bx2: 'To Kingsbridge Hts' } },
        { stop: '100133', ll: [40.826258, -73.923044], dir: '1', lines: ['Bx1', 'Bx2'], label: 'South on the Grand Concourse, to Mott Haven', where: 'Grand Concourse at E 161 St' },
        { stop: '100134', ll: [40.825136, -73.923808], express: true, dir: '1', lines: ['BxM4'], label: 'Express to Manhattan', where: 'Grand Concourse at E 158 St',
          to: { BxM4: 'Midtown, 26 St, via 5 Av' } },
      ],
    },
    cf: {
      tab: { code: 'CTF', serves: 'Subway 7, LIRR, Q90 to LaGuardia', label: 'Citi Field & US Open', bg: '#7a3b2e', ink: '#f7efe2', stripe: '#f27d24' },
      kind: 'venue', venue: { name: 'Citi Field', here: /Citi Field|Billie Jean King|USTA|US Open/i },
      id: 'cf', page: 'cf.html', name: 'Mets–Willets Point', short: 'Citi Field', kicker: 'Queens · Citi Field and the USTA tennis center', title: 'Citi Field', subwayTab: 'subway',
      ll: [40.7546, -73.8456],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Mets-Willets+Point+Station+Queens&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Mets-Willets+Point+Station+Queens&dirflg=r' },
      stations: [{ id: '702', lines: ['7'], platform: 'Flushing line, on the El' }],
      subwayName: 'Mets–Willets Point', subwayWalk: 3,
      dirs: { 702: { N: 'Flushing', S: 'Manhattan' } },
      // The platform each track is reached from, said with the track during a
      // game (owner, Dec 12: platform names at the stadium stations; Dec 11:
      // "which platform the next subway train will leave from … especially for
      // special express trains following MLB games"). Not in the MTA's data
      // (its elevator list has none here: the station has ramps). The layout as
      // two sources give it (search results, Dec 12; wikipedia.org itself isn't
      // reachable from the build sessions): Wikipedia's infobox, "2 side
      // platforms (local), 1 island platform (express & northbound local)", and
      // SubwayNut, "an Island platform shared with the Flushing-bound local
      // track … used by all Flushing-bound trains, and post-game special event
      // Express trains back to Manhattan". The Mets' own page: after games the
      // expresses "arrive on the middle track". Tracks as the MTA's live feed
      // names them (check-subway-tracks.py, Dec 12): 1 to Manhattan, 2 to
      // Flushing, M the middle. Still to check on site on the first game day.
      platforms: { 702: { 1: 'side platform', 2: 'island platform', M: 'island platform' } },
      platformNote: 'The middle track is reached from the island platform, the one the Flushing-bound trains use.',
      subwayFeeds: ['gtfs'], subwayAlerts: 'subway-lines?lines=7&stops=702',
      // The LIRR's Mets-Willets Point, on the Port Washington Branch (stop 199).
      rails: ['lirr'], lirrStop: '199', lirrCode: 'SSM', lirrWhere: '', through: true,
      path: false, buses: true,
      elevatorStations: ['Mets-Willets Point'],
      eventVenues: /Citi Field|Billie Jean King|USTA|US Open/i,
      busStops: [
        { stop: '700942', ll: [40.756066, -73.843556], dir: '1', lines: ['Q90'], label: 'To LaGuardia Airport', where: 'Seaver Way at Roosevelt Av' },
        { stop: '505444', ll: [40.755973, -73.84357], dir: '0', lines: ['Q90'], label: 'To Flushing', where: 'Seaver Way at Roosevelt Av' },
      ],
    },
    fhs: {
      tab: { code: 'FHS', serves: 'Subway E F M R, LIRR, Queens buses', label: 'Forest Hills Stadium', bg: '#3b2a1e', ink: '#f3e8d0', stripe: '#2f5d3a' },
      kind: 'venue', venue: { name: 'Forest Hills Stadium', here: /Forest Hills Stadium/i },
      id: 'fhs', page: 'fhs.html', name: 'Forest Hills–71 Av', short: 'Forest Hills', kicker: 'Queens · Queens Blvd and 71 Av', title: 'Forest Hills', subwayTab: 'subway',
      ll: [40.7217, -73.8445],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Forest+Hills-71+Av+Station+Queens&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Forest+Hills-71+Av+Station+Queens&dirflg=r' },
      stations: [{ id: 'G08', lines: ['E', 'F', 'M', 'R'], platform: 'Queens Blvd line' }],
      subwayName: 'Forest Hills–71 Av', subwayWalk: 3,
      dirs: { G08: { N: 'Jamaica', S: 'Manhattan' } },
      subwayFeeds: ['gtfs-ace', 'gtfs-bdfm', 'gtfs-nqrw'], subwayAlerts: 'subway-lines?lines=E,F,M,R&stops=G08',
      // The LIRR's Forest Hills, on the Main Line (stop 55).
      rails: ['lirr'], lirrStop: '55', lirrCode: 'FHL', lirrWhere: '', through: true,
      path: false, buses: true,
      elevatorStations: ['Forest Hills-71 Av'],
      eventVenues: /Forest Hills Stadium/i,
      busStops: [
        { stop: '551694', ll: [40.721832, -73.844065], dir: '1', lines: ['Q60'], label: 'To Midtown East via Queens Blvd', where: 'Queens Blvd at 108 St' },
        { stop: '551657', ll: [40.72115, -73.843898], dir: '0', lines: ['Q60'], label: 'To South Jamaica via Queens Blvd', where: 'Queens Blvd at 71 Av' },
        { stop: '551810', ll: [40.722097, -73.844686], dir: '0', lines: ['Q64'], label: 'To Electchester via Jewel Av', where: 'Queens Blvd at 70 Rd' },
        { stop: '505559', ll: [40.722286, -73.844022], dir: '0', lines: ['Q23'], label: 'To East Elmhurst', where: '108 St at 70 Rd' },
        { stop: '701030', ll: [40.722177, -73.844832], dir: '1', lines: ['Q23'], label: 'To Union Tpke', where: '70 Rd at Queens Blvd' },
        { stop: '701050', ll: [40.722518, -73.845653], dir: '0', lines: ['Q74'], label: 'To Queensborough Community College', where: 'Queens Blvd at 70 Av' },
        { stop: '551695', ll: [40.72268, -73.846017], express: true, dir: '1', lines: ['QM11', 'QM18'], label: 'Express to Manhattan', where: 'Queens Blvd at 70 Av',
          to: { QM11: 'Downtown', QM18: 'Midtown, 57 St, via 6 Av' } },
        { stop: '552678', ll: [40.724338, -73.845425], express: true, dir: '1', lines: ['QM4', 'QM44'], label: 'Express to Manhattan', where: '69 Rd at 108 St',
          to: { QM4: 'Midtown, 57 St, via 6 Av', QM44: 'East Midtown, 55 St, via 3 Av' } },
      ],
    },
    ubs: {
      tab: { code: 'UBS', serves: 'LIRR, Q110', label: 'UBS Arena', bg: '#0f4d3a', ink: '#f3efe4', stripe: '#c9a227' },
      kind: 'venue', venue: { name: 'UBS Arena', here: /UBS Arena|Belmont/i },
      id: 'ubs', page: 'ubs.html', name: 'Elmont–UBS Arena', short: 'Elmont', kicker: 'Long Island · Belmont Park', title: 'UBS Arena', subwayTab: 'subway',
      ll: [40.7201, -73.7255],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Elmont-UBS+Arena+Station+NY&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Elmont-UBS+Arena+Station+NY&dirflg=r' },
      stations: [], dirs: {}, subwayFeeds: [], subwayName: '', noSubway: true,
      // The LIRR's Elmont-UBS Arena, on the Hempstead Branch (stop 359).
      rails: ['lirr'], lirrStop: '359', lirrCode: 'EMT', lirrWhere: '', through: true,
      path: false, buses: true,
      elevatorStations: [],
      eventVenues: /UBS Arena|Belmont/i,
      busStops: [
        { stop: '501954', ll: [40.723151, -73.728523], dir: '1', lines: ['Q110', 'Q36'], label: 'West on Jamaica Av, to Jamaica', where: 'Jamaica Av at 239 St', to: { Q110: 'To Jamaica, Parsons Blvd', Q36: 'To Jamaica (rush hours)' } },
        { stop: '501939', ll: [40.723341, -73.727243], dir: '0', lines: ['Q110', 'Q36'], label: 'East on Jamaica Av', where: 'Jamaica Av at 240 St', to: { Q110: 'To Floral Park', Q36: 'To Little Neck LIRR (rush hours)' } },
      ],
    },
    mls: {
      tab: { code: 'MET', serves: 'NJ Transit (event days)', label: 'MetLife Stadium', bg: '#2b3036', ink: '#e9edf1', stripe: '#5fa36b' },
      kind: 'venue', venue: { name: 'MetLife Stadium', here: /MetLife/i, eventOnly: true },
      id: 'mls', page: 'mls.html', name: 'Meadowlands', short: 'Meadowlands', kicker: 'New Jersey · the Meadowlands', title: 'MetLife Stadium', subwayTab: 'subway',
      ll: [40.8128, -74.0742],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=MetLife+Stadium+NJ&travelmode=transit', apple: 'https://maps.apple.com/?saddr=MetLife+Stadium+NJ&dirflg=r' },
      stations: [], dirs: {}, subwayFeeds: [], subwayName: '', noSubway: true,
      // NJ Transit's Meadowlands station (XU): trains only for big events, to and
      // from Secaucus Junction.
      rails: ['njt'], njtStation: 'XU', through: true,
      path: false, buses: true, busStops: [], njtBusStops: [],
      elevatorStations: [],
      eventVenues: /MetLife/i,
    },
    pru: {
      tab: { code: 'PRU', serves: 'NJ Transit, Amtrak, PATH, buses', label: 'Prudential Center', bg: '#5a1f1b', ink: '#f5e7d6', stripe: '#a8b4bf' },
      kind: 'venue', venue: { name: 'Prudential Center', here: /Prudential Center/i },
      id: 'pru', page: 'pru.html', name: 'Newark Penn Station', short: 'Newark Penn', kicker: 'Newark · from Newark Penn Station', title: 'Prudential Center', subwayTab: 'subway',
      ll: [40.7347, -74.1644],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Newark+Penn+Station+NJ&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Newark+Penn+Station+NJ&dirflg=r' },
      stations: [], dirs: {}, subwayFeeds: [], subwayName: '', noSubway: true,
      // The same station as the Newark Penn board (NJ Transit, Amtrak, PATH, buses).
      rails: ['njt'], njtStation: 'NP', through: true,
      path: true, pathStation: 'NWK', pathName: 'Newark Penn Station',
      buses: true, busStops: [],
      njtBusStops: ['18835', '18741', '18733'], njtBusHere: /^(Newark Penn( Station)?|Nwk Penn Station)$/i, njtBusGate: 'Gate',
      njtBusGateNames: { MKT_W: 'Market St bus lane, Raymond Plaza West', MKT_E: 'Eastbound Market St, under the bridge' },
      elevatorStations: [],
      eventVenues: /Prudential Center/i,
    },
    sis: {
      tab: { code: 'HAR', serves: 'PATH', label: 'Sports Illustrated Stadium', bg: '#2e3b4a', ink: '#f2f4f6', stripe: '#d8262f' },
      kind: 'venue', venue: { name: 'Sports Illustrated Stadium', here: /Sports Illustrated Stadium|Red Bull Arena/i },
      id: 'sis', page: 'sis.html', name: 'Harrison', short: 'Harrison', kicker: 'New Jersey · Sports Illustrated Stadium', title: 'Harrison', subwayTab: 'PATH',
      ll: [40.7390, -74.1559],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Harrison+PATH+Station+NJ&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Harrison+PATH+Station+NJ&dirflg=r' },
      stations: [], dirs: {}, subwayFeeds: [], subwayName: '', noSubway: true,
      // PATH only: the board's main list is PATH (pathMain).
      rails: [], pathMain: true,
      path: true, pathStation: 'HAR', pathName: 'Harrison',
      buses: true, busStops: [], njtBusStops: [],
      elevatorStations: [],
      eventVenues: /Sports Illustrated Stadium|Red Bull Arena/i,
    },
    // Javits Center (owner, Dec 8: the stadium and event-space boards, in their own
    // Venues group). The 7's terminal, a block from the Javits Center.
    jav: {
      tab: { code: 'JAV', serves: 'Subway 7, M34 SBS, M12', label: 'Javits Center', bg: '#14283a', ink: '#e4f2fc', stripe: '#b933ad' },
      kind: 'venue', venue: { name: 'Javits Center', here: /Javits/i, src: 'Conventions and shows aren’t listed yet.' },
      platCols: [['726']],
      id: 'jav', page: 'jav.html', name: '34 St–Hudson Yards', short: 'Javits Center', kicker: 'Manhattan · 34 St–Hudson Yards', title: 'Javits Center', subwayTab: 'subway',
      ll: [40.755882, -74.00191],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=34+St-Hudson+Yards+Station+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=34+St-Hudson+Yards+Station+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: '726', lines: ['7'], platform: 'Flushing line' }],
      subwayName: '34 St–Hudson Yards', subwayWalk: 2,
      // The 7 starts here: every train leaves for Times Sq, Grand Central and Queens.
      dirs: { 726: { N: 'Times Sq, Grand Central and Queens', S: '34 St–Hudson Yards' } },
      subwayFeeds: ['gtfs'], subwayAlerts: 'subway-lines?lines=7&stops=726',
      rails: [], path: false, buses: true,
      elevatorStations: ['34 St-Hudson Yards'],
      eventVenues: /Javits/i,
      busStops: [
        { stop: '405587', ll: [40.755718, -74.001884], dir: '0', lines: ['M34-SBS'], label: 'East on 34 St, to Penn Station and the FDR Dr', where: 'W 34 St at 11 Av' },
        { stop: '405285', ll: [40.755629, -74.002186], dir: '1', lines: ['M34-SBS', 'M12'], label: 'To the Javits Center and down 11 Av', where: '11 Av at W 34 St', to: { 'M34-SBS': 'To the Javits Center, 12 Av', M12: 'Downtown on 11 Av, to the West Village' } },
        { stop: '405457', ll: [40.756398, -74.005125], dir: '0', lines: ['M12'], label: 'Uptown on 12 Av, to Columbus Circle', where: '12 Av at W 33 St' },
        { stop: '401404', ll: [40.754475, -73.999157], dir: '0', lines: ['M11'], label: 'Uptown on 10 Av, to Riverbank', where: '10 Av at W 34 St' },
      ],
    },
    // Coney Island (owner, Dec 8: the venue boards): the boardwalk, Luna Park,
    // Maimonides Park and the summer crowds. Four lines end here.
    ci: {
      tab: { code: 'CNY', serves: 'Subway D F N Q, Brooklyn buses', label: 'Coney Island', bg: '#0e5a8a', ink: '#fff4d6', stripe: '#e8483f' },
      kind: 'venue', venue: { name: 'Maimonides Park', here: /Maimonides|Coney Island/i },
      platCols: [['D43']],
      id: 'ci', page: 'ci.html', name: 'Coney Island–Stillwell Av', short: 'Coney Island', kicker: 'Brooklyn · Stillwell Av and Surf Av', title: 'Coney Island', subwayTab: 'subway',
      ll: [40.577422, -73.981233],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Coney+Island-Stillwell+Av+Station+Brooklyn&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Coney+Island-Stillwell+Av+Station+Brooklyn&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'D43', lines: ['D', 'F', 'N', 'Q'], platform: 'Stillwell Av terminal' }],
      subwayName: 'Coney Island–Stillwell Av', subwayWalk: 3,
      // Every line ends here: all trains leave toward Manhattan.
      dirs: { D43: { N: 'Manhattan', S: 'Coney Island' } },
      subwayFeeds: ['gtfs-bdfm', 'gtfs-nqrw'], subwayAlerts: 'subway-lines?lines=D,F,N,Q&stops=D43',
      rails: [], path: false, buses: true,
      elevatorStations: ['Coney Island-Stillwell Av'],
      eventVenues: /Maimonides|Coney Island/i,
      busStops: [
        { stop: '308478', ll: [40.577042, -73.981163], dir: '0', lines: ['B82'], label: 'To Spring Creek via Kings Hwy', where: 'Stillwell Av bus loop' },
        { stop: '308479', ll: [40.577015, -73.981308], dir: '0', lines: ['B68'], label: 'To Windsor Terrace via Coney Island Av', where: 'Stillwell Av bus loop' },
        { stop: '901340', ll: [40.577038, -73.98159], dir: '0', lines: ['B64'], label: 'To Bay Ridge, Shore Rd', where: 'Stillwell Av at Mermaid Av' },
        { stop: '307952', ll: [40.575529, -73.980963], dir: '0', lines: ['B36'], label: 'East on Surf Av, to Sheepshead Bay', where: 'Surf Av at Stillwell Av' },
        { stop: '302854', ll: [40.575581, -73.981204], dir: '1', lines: ['B36'], label: 'West on Surf Av, to W 37 St', where: 'Surf Av at Stillwell Av' },
      ],
    },
    // Court Sq, Long Island City (Dec 12): the 7 on its El, the E and F under
    // 23 St, the G's last stop. One station complex (the MTA's 7-E-F-G
    // transfer); the F (not the M) runs via 53 St since Dec 2025. Walk: the
    // MTA's own transfer time, 7 to E/F (GTFS transfers.txt, 300 s).
    csq: {
      tab: { code: 'CSQ', serves: 'Subway 7 E F G', label: 'Court Sq', bg: '#163638', ink: '#e6f4f1', stripe: '#b933ad' },
      platCols: [['719', 'F09', 'G22']],
      id: 'csq', page: 'csq.html', name: 'Court Sq', short: 'Court Sq', kicker: 'Queens · Long Island City', title: 'Court Sq', subwayTab: 'subway',
      ll: [40.7471, -73.945],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Court+Sq+Station+Long+Island+City&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Court+Sq+Station+Long+Island+City&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: '719', lines: ['7'], platform: 'Flushing line' },
        { id: 'F09', lines: ['E', 'F'], platform: 'Queens Blvd line' },
        { id: 'G22', lines: ['G'], platform: 'Crosstown line' }],
      subwayName: 'Court Sq', subwayWalk: 5,
      // (The G starts here: its trains to Court Sq end here and aren't listed.)
      dirs: { 719: { N: 'Flushing', S: 'Manhattan' }, F09: { N: 'Forest Hills and Jamaica', S: 'Manhattan and Brooklyn' }, G22: { N: 'Court Sq', S: 'Brooklyn' } },
      subwayFeeds: ['gtfs', 'gtfs-ace', 'gtfs-bdfm', 'gtfs-g'], subwayAlerts: 'subway-lines?lines=7,E,F,G&stops=719,F09,G22',
      rails: [], path: false, buses: true,
      elevatorStations: ['Court Sq', 'Court Sq-23 St'], // (the MTA's names in its elevator feed)
      eventVenues: /^$/,
      // Stops where these buses leave from (not where they end: the Q67,
      // Q102, Q63 and B32 toward Court Sq), from the MTA's bus timetables.
      busStops: [
        { stop: '505290', ll: [40.745927, -73.945494], dir: '1', lines: ['Q101'], label: 'To Hunters Point', where: 'Jackson Av at 23 St' },
        { stop: '504410', ll: [40.745864, -73.945299], dir: '0', lines: ['Q101'], label: 'To Astoria via Steinway St', where: 'Jackson Av at Davis St' },
        { stop: '804234', ll: [40.746675, -73.943632], dir: '0', lines: ['Q67'], label: 'To Maspeth', where: 'Jackson Av at 45 Av' },
        { stop: '505403', ll: [40.746586, -73.942908], dir: '0', lines: ['Q102', 'Q63'], label: 'East on Thomson Av', where: 'Thomson Av at Jackson Av',
          to: { Q102: 'To Roosevelt Island', Q63: 'To Flushing via Northern Blvd (a Rush route: fewer stops)' } },
        { stop: '700901', ll: [40.747046, -73.942389], dir: '1', lines: ['Q39'], label: 'To Glendale', where: '44 Dr at Jackson Av' },
        { stop: '700900', ll: [40.747052, -73.942303], dir: '0', lines: ['Q39'], label: 'To Queens Plaza', where: '44 Dr at Jackson Av' },
        { stop: '505530', ll: [40.74825, -73.94721], dir: '0', lines: ['B62', 'Q103'], label: 'North on 21 St, to Astoria', where: '21 St at 44 Dr' },
        { stop: '551923', ll: [40.747794, -73.947564], dir: '1', lines: ['B62'], label: 'To Greenpoint, Williamsburg and Downtown Brooklyn', where: '21 St at 44 Dr' },
        { stop: '505252', ll: [40.747857, -73.947515], dir: '1', lines: ['B32'], label: 'To Greenpoint and Williamsburg', where: '21 St at 44 Dr' },
        { stop: '505512', ll: [40.748208, -73.947403], dir: '1', lines: ['Q103'], label: 'To Hunters Point (Center Blvd)', where: '21 St at 44 Dr' },
      ],
    },
    // 3 Av-149 St, the Bronx (Dec 12; renamed from "The Hub" Dec 14): where 3 Av, Willis Av, Melrose
    // Av, 149 St and Westchester Av meet; the 2 and 5, and the Bronx buses that
    // start and end here. (149 St-Grand Concourse, for the 4, is a separate
    // station about 10 min west: not on this board.)
    hub149: {
      tab: { code: '149', serves: 'Subway 2 5, Bronx buses', label: '3 Av–149 St', bg: '#3d1220', ink: '#fff0dc', stripe: '#ffb627' },
      platCols: [['221']],
      id: 'hub149', page: 'hub149.html', name: '3 Av–149 St', short: '3 Av–149 St', kicker: 'The Bronx · The Hub', title: '3 Av–149 St', subwayTab: 'subway',
      ll: [40.816109, -73.917757],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=3+Av-149+St+Station+Bronx&travelmode=transit', apple: 'https://maps.apple.com/?saddr=3+Av-149+St+Station+Bronx&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: '221', lines: ['2', '5'], platform: 'White Plains Rd line' }],
      subwayName: '3 Av–149 St', subwayWalk: 3,
      dirs: { 221: { N: 'The Bronx', S: 'Manhattan and Brooklyn' } },
      subwayFeeds: ['gtfs'], subwayAlerts: 'subway-lines?lines=2,5&stops=221',
      rails: [], path: false, buses: true,
      elevatorStations: ['3 Av-149 St'], // (the MTA's name in its elevator feed)
      eventVenues: /^$/,
      // Stops where these buses leave from, from the MTA's bus timetables (the
      // Bx4, Bx15, Bx41 and M125 that end at the Hub aren't listed that way).
      busStops: [
        { stop: '104515', ll: [40.816492, -73.916829], dir: '0', lines: ['Bx15'], label: 'North on 3 Av, to Fordham Plaza', where: '3 Av at Westchester Av' },
        { stop: '802173', ll: [40.815909, -73.917815], dir: '0', lines: ['Bx41'], label: 'North on Webster Av, to Gun Hill Rd', where: '3 Av at 149 St' },
        { stop: '103980', ll: [40.81561, -73.918311], dir: '0', lines: ['Bx41-SBS'], label: 'North on Webster Av, to Gun Hill Rd', where: '3 Av at 148 St' },
        { stop: '103983', ll: [40.816092, -73.917441], dir: '0', lines: ['Bx21'], label: 'To Westchester Sq', where: '3 Av at E 149 St' },
        { stop: '101066', ll: [40.816142, -73.917547], dir: '1', lines: ['M125', 'Bx21'], label: 'South on 3 Av', where: '3 Av at E 150 St',
          to: { M125: 'To Manhattan, along 125 St to 12 Av', Bx21: 'To Mott Haven, 136 St' } },
        { stop: '104233', ll: [40.81628, -73.918103], lines: ['Bx19', 'Bx2'], label: 'West on 149 St', where: 'E 149 St at Melrose Av',
          to: { Bx19: 'To Manhattan, along 145 St to Riverbank Park', Bx2: 'To Kingsbridge Hts via the Grand Concourse' } },
        { stop: '103748', ll: [40.815686, -73.916991], dir: '0', lines: ['Bx19'], label: 'East on 149 St, to Bronx Park via Southern Blvd', where: 'E 149 St at Bergen Av' },
        { stop: '104601', ll: [40.815664, -73.916625], dir: '0', lines: ['Bx4'], label: 'To Westchester Sq via Westchester Av', where: 'E 149 St at Bergen Av' },
        { stop: '101310', ll: [40.816543, -73.919779], dir: '1', lines: ['Bx2'], label: 'To Mott Haven, 138 St', where: 'E 149 St at Courtlandt Av' },
      ],
    },
    // Borough Hall-Court St, Brooklyn (Dec 12): the 2 3 and the 4 5 at Borough
    // Hall, the R (N late nights) at Court St; one station complex. Walk: the
    // MTA's own transfer time, 2 3 to 4 5 (GTFS transfers.txt, 300 s).
    bhl: {
      tab: { code: 'BHL', serves: 'Subway 2 3 4 5 N R W', label: 'Borough Hall', bg: '#2c303a', ink: '#f3ecdc', stripe: '#d6b46a' },
      platCols: [['232', '423', 'R28']],
      id: 'bhl', page: 'bhl.html', name: 'Borough Hall', short: 'Borough Hall', kicker: 'Brooklyn · Civic Center', title: 'Borough Hall', subwayTab: 'subway',
      ll: [40.6932, -73.9906],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Borough+Hall+Station+Brooklyn&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Borough+Hall+Station+Brooklyn&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: '232', lines: ['2', '3'], platform: 'Broadway–7 Av line' },
        { id: '423', lines: ['4', '5'], platform: 'Lexington Av line' },
        { id: 'R28', lines: ['N', 'R', 'W'], platform: '4 Av line, Court St' }],
      subwayName: 'Borough Hall–Court St', subwayWalk: 5,
      dirs: { 232: { N: 'Manhattan', S: 'Flatbush and New Lots' }, 423: { N: 'Manhattan', S: 'Crown Hts, New Lots and Flatbush' }, R28: { N: 'Manhattan and Queens', S: 'Bay Ridge and Coney Island' } },
      subwayFeeds: ['gtfs', 'gtfs-nqrw'], subwayAlerts: 'subway-lines?lines=2,3,4,5,N,R,W&stops=232,423,R28',
      rails: [], path: false, buses: true,
      elevatorStations: ['Borough Hall', 'Court St'], // (the MTA's names in its elevator feed)
      eventVenues: /^$/,
      // Stops where these buses leave from, from the MTA's bus timetables
      // (the B26, B38, B41, B52 and B103 that end by Cadman Plaza aren't).
      busStops: [
        { stop: '307460', ll: [40.692973, -73.989171], dir: '0', lines: ['B25', 'B38', 'B52'], label: 'East from Adams St', where: 'Adams St at Brooklyn Supreme Court',
          to: { B25: 'To Bed-Stuy and Broadway Junction via Fulton St', B38: 'To Bushwick and Ridgewood via DeKalb Av', B52: 'To Bushwick and Ridgewood via Gates Av' } },
        { stop: '308051', ll: [40.692839, -73.989175], dir: '1', lines: ['B41'], label: 'To Flatbush, Kings Plaza and Bergen Beach', where: 'Adams St at Brooklyn Supreme Court' },
        { stop: '307408', ll: [40.692022, -73.989228], lines: ['B61', 'B65'], label: 'From Boerum Pl at Joralemon St', where: 'Boerum Pl at Joralemon St',
          to: { B61: 'To Red Hook and Park Slope', B65: 'To Crown Heights via Dean St' } },
        { stop: '303517', ll: [40.691341, -73.99088], dir: '0', lines: ['B45'], label: 'To Crown Heights via Atlantic Av', where: 'Livingston St at Court St' },
        { stop: '306053', ll: [40.691085, -73.991778], dir: '1', lines: ['B57'], label: 'To Red Hook', where: 'Court St at Schermerhorn St' },
        { stop: '350208', ll: [40.694772, -73.989104], dir: '0', lines: ['B103'], label: 'To Canarsie (limited)', where: 'Adams St at Johnson St' },
        { stop: '307404', ll: [40.695776, -73.990905], dir: '0', lines: ['B26'], label: 'To Bushwick and Ridgewood via Halsey St', where: 'Cadman Plaza West at Johnson St' },
        { stop: '308791', ll: [40.693227, -73.990599], dir: '1', lines: ['B25'], label: 'To Front St, DUMBO', where: 'Cadman Plaza West at Remsen St' },
      ],
    },
    // Bedford Av, Brooklyn (Dec 14): the L's first stop in Brooklyn, under
    // Bedford Av in Williamsburg; one island platform. Only the B62 stops
    // close by (the B32 and Q59 are blocks away).
    bed: {
      tab: { code: 'BED', serves: 'Subway L', label: 'Bedford Av', bg: '#a7a9ac', ink: '#111111', stripe: '#d4512f' },
      platCols: [['L08']],
      id: 'bed', page: 'bed.html', name: 'Bedford Av', short: 'Bedford Av', kicker: 'Brooklyn · Williamsburg', title: 'Bedford Av', subwayTab: 'subway',
      ll: [40.717304, -73.956872],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Bedford+Av+Station+Brooklyn&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Bedford+Av+Station+Brooklyn&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'L08', lines: ['L'], platform: 'Canarsie line' }],
      subwayName: 'Bedford Av', subwayWalk: 3,
      dirs: { L08: { N: 'Manhattan', S: 'Bushwick and Canarsie' } },
      subwayFeeds: ['gtfs-l'], subwayAlerts: 'subway-lines?lines=L&stops=L08',
      rails: [], path: false, buses: true,
      elevatorStations: ['Bedford Av'], // (the MTA's name in its elevator feed)
      eventVenues: /^$/,
      // Stops where these buses leave from, from the MTA's bus timetables.
      busStops: [
        { stop: '308837', ll: [40.718383, -73.957057], dir: '0', lines: ['B62'], label: 'To Greenpoint, Long Island City and Astoria', where: 'Bedford Av at N 8 St' },
        { stop: '305181', ll: [40.716878, -73.956671], dir: '1', lines: ['B62'], label: 'To the Navy Yard and Downtown Brooklyn', where: 'Driggs Av at N 7 St' },
      ],
    },
    // Flatbush Av-Brooklyn College, Brooklyn (Dec 14): the end of the 2 and the
    // 5 (the 5 only on weekdays), at Flatbush and Nostrand Avs by Brooklyn
    // College; the B41, the B44 SBS and the Q35 to the Rockaways.
    fbc: {
      tab: { code: 'FBC', serves: 'Subway 2 5', label: 'Flatbush Av', bg: '#f3e9d6', ink: '#6b1f2a', stripe: '#ee352e' },
      platCols: [['247']],
      id: 'fbc', page: 'fbc.html', name: 'Flatbush Av–Brooklyn College', short: 'Flatbush Av', kicker: 'Brooklyn · Flatbush', title: 'Flatbush Av', subwayTab: 'subway',
      ll: [40.632836, -73.947642],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Flatbush+Av-Brooklyn+College+Station+Brooklyn&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Flatbush+Av-Brooklyn+College+Station+Brooklyn&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: '247', lines: ['2', '5'], platform: 'Nostrand Av line' }],
      subwayName: 'Flatbush Av–Brooklyn College', subwayWalk: 3,
      // Every train ends here: all trains leave toward Manhattan.
      dirs: { 247: { N: 'Manhattan and the Bronx', S: 'Flatbush Av' } },
      subwayFeeds: ['gtfs'], subwayAlerts: 'subway-lines?lines=2,5&stops=247',
      rails: [], path: false, buses: true,
      elevatorStations: ['Flatbush Av-Brooklyn College'], // (the MTA's name in its elevator feed)
      eventVenues: /^$/,
      // Stops where these buses leave from, from the MTA's bus timetables (the
      // B11, Q35 and some B103s end here; they leave from the stops below).
      busStops: [
        { stop: '303317', ll: [40.632295, -73.947221], dir: '1', lines: ['B41'], label: 'To Kings Plaza and Bergen Beach', where: 'Flatbush Av at Nostrand Av' },
        { stop: '307839', ll: [40.631992, -73.946701], dir: '0', lines: ['B41', 'B11'], label: 'From Flatbush Av at E 31 St', where: 'Flatbush Av at E 31 St',
          to: { B41: 'To Downtown Brooklyn via Flatbush Av', B11: 'To Sunset Park via Avenue J' } },
        { stop: '307839', ll: [40.631992, -73.946701], dir: '1', lines: ['B103'], label: 'To Downtown Brooklyn (limited)', where: 'Flatbush Av at E 31 St' },
        { stop: '307840', ll: [40.632512, -73.947447], dir: '0', lines: ['B103'], label: 'To Canarsie (limited)', where: 'Flatbush Av at Nostrand Av' },
        { stop: '306906', ll: [40.632685, -73.947721], dir: '1', lines: ['B44-SBS'], label: 'South on Nostrand Av, to Sheepshead Bay', where: 'Nostrand Av at Flatbush Av' },
        { stop: '308713', ll: [40.632571, -73.947689], dir: '1', lines: ['B44'], label: 'South on Nostrand Av, to Sheepshead Bay', where: 'Nostrand Av at Flatbush Av' },
        { stop: '901278', ll: [40.631827, -73.947438], dir: '0', lines: ['B44-SBS'], label: 'North to Crown Hts and Williamsburg', where: 'Nostrand Av at Avenue H' },
        { stop: '303380', ll: [40.632352, -73.947522], dir: '0', lines: ['B44'], label: 'North on Nostrand Av, to Williamsburg', where: 'Nostrand Av at Flatbush Av' },
        { stop: '350260', ll: [40.631608, -73.946878], dir: '0', lines: ['Q35'], label: 'To the Rockaways over the Marine Pkwy Bridge (a Rush route: fewer stops)', where: 'Avenue H at Nostrand Av' },
        { stop: '300541', ll: [40.633953, -73.947823], dir: '0', lines: ['B6'], label: 'East to Canarsie and East New York', where: 'Glenwood Rd at Nostrand Av' },
        { stop: '300635', ll: [40.634055, -73.947662], dir: '1', lines: ['B6'], label: 'West to Bensonhurst', where: 'Glenwood Rd at Nostrand Av' },
        { stop: '350027', ll: [40.631852, -73.946005], express: true, dir: '1', lines: ['BM2'], label: 'Express to Manhattan', where: 'Avenue H at E 32 St',
          to: { BM2: 'Midtown, 57 St, via Church St and Madison Av' } },
      ],
    },
    // Kew Gardens-Union Tpke, Queens (Dec 14): the E and F express stop at
    // Queens Blvd and Union Tpke, by Queens Borough Hall; the Q10 and Q80 to
    // the JFK AirTrain, the Union Tpke buses and the Q60. (Kew Gardens LIRR is
    // a separate station about 15 min away: not on this board.)
    kew: {
      tab: { code: 'KEW', serves: 'Subway E F', label: 'Kew Gardens', bg: '#4b4a26', ink: '#f6eed8', stripe: '#ff6319' },
      platCols: [['F06']],
      id: 'kew', page: 'kew.html', name: 'Kew Gardens–Union Tpke', short: 'Kew Gardens', kicker: 'Queens · Kew Gardens', title: 'Kew Gardens', subwayTab: 'subway',
      ll: [40.714441, -73.831008],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Kew+Gardens-Union+Tpke+Station+Queens&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Kew+Gardens-Union+Tpke+Station+Queens&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'F06', lines: ['E', 'F'], platform: 'Queens Blvd line' }],
      subwayName: 'Kew Gardens–Union Tpke', subwayWalk: 3,
      dirs: { F06: { N: 'Jamaica', S: 'Manhattan and Brooklyn' } },
      subwayFeeds: ['gtfs-ace', 'gtfs-bdfm'], subwayAlerts: 'subway-lines?lines=E,F&stops=F06',
      rails: [], path: false, buses: true,
      elevatorStations: ['Kew Gardens-Union Tpke'], // (the MTA's name in its elevator feed)
      eventVenues: /^$/,
      // Stops where these buses leave from, from the MTA's bus timetables (the
      // Q10, Q80, Q37 and the Union Tpke buses end here; they leave from these).
      busStops: [
        { stop: '550349', ll: [40.713641, -73.830248], dir: '1', lines: ['Q10', 'Q80'], label: 'To JFK Airport (the AirTrain at Lefferts Blvd)', where: 'Kew Gardens Rd at 80 Rd',
          to: { Q10: 'To JFK Airport via Lefferts Blvd and 130 St (a Rush route: fewer stops)', Q80: 'To JFK Airport via Lefferts Blvd' } },
        { stop: '551231', ll: [40.714036, -73.831214], dir: '1', lines: ['Q37'], label: 'To South Ozone Park', where: 'Union Tpke at Kew Gardens Rd' },
        { stop: '504488', ll: [40.715206, -73.831983], dir: '0', lines: ['Q46', 'Q45', 'Q48'], label: 'East on Union Tpke', where: 'Queens Blvd at 78 Av',
          to: { Q46: 'To LIJ Hospital (a Rush route: fewer stops)', Q45: 'To Fresh Meadows', Q48: 'To Glen Oaks (a Rush route: fewer stops)' } },
        { stop: '502490', ll: [40.714421, -73.831749], dir: '0', lines: ['Q60'], label: 'East on Queens Blvd, to Jamaica', where: 'Queens Blvd at Union Tpke' },
        { stop: '551666', ll: [40.714121, -73.830107], dir: '1', lines: ['Q60'], label: 'West on Queens Blvd, to Manhattan', where: 'Queens Blvd at Union Tpke' },
        { stop: '505194', ll: [40.715411, -73.832102], express: true, dir: '1', lines: ['QM18', 'QM63', 'QM64', 'QM65', 'QM68'], label: 'Express to Manhattan', where: 'Queens Blvd at 78 Av',
          to: { QM18: 'Midtown, 57 St, via 6 Av', QM63: 'Midtown via Madison Av', QM64: 'Midtown via Madison Av', QM65: 'Downtown', QM68: 'Midtown via Madison Av' } },
      ],
    },
    // Parkchester, the Bronx (Dec 14): the 6 at Hugh J. Grant Circle, where the
    // Pelham express (the <6>) starts its express run in rush hours and some
    // locals end; the Bx4, Bx11, Bx36, Bx39 and Q44 SBS, and the BxM6.
    pkc: {
      tab: { code: 'PKC', serves: 'Subway 6', label: 'Parkchester', bg: '#b15632', ink: '#fff4e8', stripe: '#00933c' },
      platCols: [['608']],
      id: 'pkc', page: 'pkc.html', name: 'Parkchester', short: 'Parkchester', kicker: 'The Bronx · Parkchester', title: 'Parkchester', subwayTab: 'subway',
      ll: [40.833226, -73.860816],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=Parkchester+Station+Bronx&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Parkchester+Station+Bronx&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: '608', lines: ['6'], platform: 'Pelham line' }],
      subwayName: 'Parkchester', subwayWalk: 3,
      dirs: { 608: { N: 'Pelham Bay Park', S: 'Manhattan' } },
      subwayFeeds: ['gtfs'], subwayAlerts: 'subway-lines?lines=6&stops=608',
      rails: [], path: false, buses: true,
      elevatorStations: ['Parkchester'], // (the MTA's name in its elevator feed)
      eventVenues: /^$/,
      // Stops where these buses leave from, from the MTA's bus timetables (the
      // Bx11 ends here; it leaves from Hugh J. Grant Circle).
      busStops: [
        { stop: '104068', ll: [40.833592, -73.861187], dir: '1', lines: ['Bx4', 'Bx4A', 'Bx11'], label: 'West from Hugh J. Grant Circle', where: 'Hugh J. Grant Circle at the Cross Bronx Service Rd',
          to: { Bx4: 'To the Hub, 3 Av-149 St, via Westchester Av', Bx4A: 'To West Farms and Southern Blvd', Bx11: 'To Washington Hts and the George Washington Bridge' } },
        { stop: '104068', ll: [40.833592, -73.861187], dir: '0', lines: ['Q44-SBS'], label: 'To the Bronx Zoo', where: 'Hugh J. Grant Circle at the Cross Bronx Service Rd' },
        { stop: '103392', ll: [40.832922, -73.861742], dir: '1', lines: ['Q44-SBS'], label: 'To Flushing and Jamaica via the Whitestone Bridge', where: 'Westchester Av at Hugh J. Grant Circle' },
        { stop: '103613', ll: [40.832774, -73.860428], dir: '0', lines: ['Bx4'], label: 'East to Westchester Sq', where: 'Hugh J. Grant Circle at Westchester Av' },
        { stop: '103272', ll: [40.833917, -73.860731], dir: '0', lines: ['Bx4A'], label: 'East to Westchester Sq via Metropolitan Oval', where: 'Metropolitan Av at Benedict Av' },
        { stop: '103321', ll: [40.833367, -73.862704], lines: ['Bx39', 'Bx36'], label: 'From White Plains Rd at Westchester Av', where: 'White Plains Rd at Westchester Av',
          to: { Bx39: 'North to Wakefield, 241 St', Bx36: 'West to Washington Hts via Tremont Av' } },
        { stop: '102394', ll: [40.833064, -73.862876], lines: ['Bx39', 'Bx36'], label: 'From White Plains Rd at Westchester Av', where: 'White Plains Rd at Westchester Av',
          to: { Bx39: 'South to Clason Point', Bx36: 'East to Soundview' } },
        { stop: '103037', ll: [40.833748, -73.861047], express: true, dir: '1', lines: ['BxM6'], label: 'Express to Manhattan', where: 'Hugh J. Grant Circle at Metropolitan Av',
          to: { BxM6: 'Midtown, 23 St, via 5 Av' } },
      ],
    },
  };
  const id = (typeof window !== 'undefined' && window.HUB_ID) || 'nyp';
  const root = typeof window !== 'undefined' ? window : globalThis;
  // A board for any subway or Staten Island Railway station (owner, Dec 15:
  // "non hub boards can exist if you are seeking directions"; route me, step
  // 3): station.html?s=<stop id>, the station and the rest of its complex,
  // from the MTA's list of stations (docs/subway-stations.js,
  // scripts/build-subway-stations.py: names, the official words for each
  // direction, lines) and each station's own timetable tables
  // (docs/stations/<stop id>.json, scripts/build-subway-data.py). Not in HUBS:
  // it isn't one of the boards in the lists, the menu or side by side. A
  // station that's on a board already opens that board; an unknown one, Home.
  function stationHub() {
    const list = root.SUBWAY_STATIONS && root.SUBWAY_STATIONS.stops;
    const has = (k) => !!list && Object.prototype.hasOwnProperty.call(list, k);
    let P;
    try { P = new URLSearchParams(root.location.search); } catch { P = new URLSearchParams(''); }
    const s = String(P.get('s') || '').trim().toUpperCase();
    const me = has(s) ? list[s] : null;
    if (!me) return { go: 'home.html' };
    const boardOf = (stop) => Object.values(HUBS).find((h) => (h.stations || []).some((x) => x.id === stop));
    // The subway's colours (the MTA's, as in subway-data.json): the tile, the
    // stripe, and the lines a route may name.
    const LINE = { A: '#0062CF', C: '#0062CF', E: '#0062CF', B: '#EB6800', D: '#EB6800', F: '#EB6800', M: '#EB6800', G: '#799534', J: '#8E5C33', Z: '#8E5C33', L: '#7C858C',
      N: '#F6BC26', Q: '#F6BC26', R: '#F6BC26', W: '#F6BC26', GS: '#7C858C', FS: '#7C858C', H: '#7C858C', 1: '#D82233', 2: '#D82233', 3: '#D82233', 4: '#009952', 5: '#009952', 6: '#009952', 7: '#9A38A1', SI: '#08179C' };
    const complexIds = (c) => Object.keys(list).filter((k) => list[k][7] === c);
    // A board made from a route (route me, step 3; owner, Dec 15: "you start at
    // kings highway BQ and include the BQ boards then whatever station you
    // transfer to those relevant train lines would be included"):
    // &to=<Where to's station: c + the MTA's complex>&via=<stop>.<N|S>.<line>_<line>,…
    // (where each way changes: the stop, the way and the lines boarded there).
    // Made by Where to's "Make this a board"; anything it can't read is left out.
    const toKey = String(P.get('to') || '').trim();
    const destIds = /^c\d{1,5}$/.test(toKey) ? complexIds(toKey.slice(1)) : [];
    const startCx = me[7];
    const route = destIds.length && toKey.slice(1) !== startCx ? { to: toKey, ids: destIds, via: [] } : null;
    if (route) {
      for (const v of String(P.get('via') || '').split(',').slice(0, 6)) {
        const m = /^([A-Za-z0-9]{2,5})\.([NS])\.([A-Za-z0-9_]{1,14})$/.exec(v.trim());
        if (!m) continue;
        const stop = m[1].toUpperCase(), dir = m[2], lines = [...new Set(m[3].toUpperCase().split('_'))].filter((l) => LINE[l]);
        if (!has(stop) || list[stop][7] === startCx || !lines.length) continue;
        const same = route.via.find((x) => x.stop === stop);
        if (same) { same.lines = [...new Set([...same.lines, ...lines])]; if (same.dir !== dir) same.dir = ''; } else route.via.push({ stop, dir, lines });
      }
      route.via = route.via.slice(0, 4);
    }
    if (!route && boardOf(s)) return { go: boardOf(s).page };
    const [name, boro, lat, lon, , , , complex, line] = me;
    const ids = [s, ...Object.keys(list).filter((k) => k !== s && list[k][7] === complex)];
    const BORO = { M: 'Manhattan', Bk: 'Brooklyn', Q: 'Queens', Bx: 'The Bronx', SI: 'Staten Island' };
    const dash = (x) => String(x).replace(/\s*-\s*/g, '–');
    const lineText = (x) => `${dash(x)} line`;
    const show = (l) => ({ GS: 'S', FS: 'S', H: 'S', SI: 'SIR' }[l] || l);
    const orList = (xs) => (xs.length < 3 ? xs.join(' or ') : `${xs.slice(0, -1).join(', ')} or ${xs[xs.length - 1]}`);
    // The station's own signs' words for each way ("Manhattan", "Coney
    // Island"); "Last Stop" is the way no train leaves in.
    const words = (w, d) => (!w || /^last stop$/i.test(w) ? (d === 'N' ? 'Northbound' : 'Southbound') : w);
    // (Platforms named only where the complex has more than one, as the hubs
    // do; one with another name says which station it's in.)
    const stations = ids.map((k) => {
      const x = list[k];
      return { id: k, lines: x[4].split(' ').filter(Boolean), platform: ids.length < 2 ? '' : x[0] === name ? lineText(x[8]) : `${dash(x[0])}, ${lineText(x[8])}` };
    });
    // A route's changes: each a platform of its own, the lines boarded there
    // only, the way they go only ("Change at 14 St–Union Sq: the 4 or 5, Uptown").
    if (route) {
      for (const v of route.via) {
        const x = list[v.stop];
        stations.push({ id: v.stop, lines: v.lines, change: true, only: v.dir ? { dir: v.dir } : {},
          platform: `Change at ${dash(x[0])}: the ${orList([...new Set(v.lines.map(show))])}${v.dir ? `, ${words(x[v.dir === 'N' ? 5 : 6], v.dir)}` : ''}` });
      }
    }
    const all = stations.map((x) => x.id);
    const lines = [...new Set(stations.flatMap((x) => x.lines))];
    const homeLines = [...new Set(stations.filter((x) => !x.change).flatMap((x) => x.lines))];
    const dirs = Object.fromEntries(all.map((k) => [k, { N: words(list[k][5], 'N'), S: words(list[k][6], 'S') }]));
    const FEED = { 1: 'gtfs', 2: 'gtfs', 3: 'gtfs', 4: 'gtfs', 5: 'gtfs', 6: 'gtfs', 7: 'gtfs', GS: 'gtfs', A: 'gtfs-ace', C: 'gtfs-ace', E: 'gtfs-ace', H: 'gtfs-ace', FS: 'gtfs-ace',
      B: 'gtfs-bdfm', D: 'gtfs-bdfm', F: 'gtfs-bdfm', M: 'gtfs-bdfm', G: 'gtfs-g', J: 'gtfs-jz', Z: 'gtfs-jz', L: 'gtfs-l', N: 'gtfs-nqrw', Q: 'gtfs-nqrw', R: 'gtfs-nqrw', W: 'gtfs-nqrw', SI: 'gtfs-si' };
    const feeds = ['gtfs', 'gtfs-ace', 'gtfs-bdfm', 'gtfs-g', 'gtfs-jz', 'gtfs-l', 'gtfs-nqrw', 'gtfs-si'].filter((f) => lines.some((l) => FEED[l] === f));
    // (The MTA's notices name the shuttles "S" too, and the railway "SIR".)
    const alertLines = [...lines, ...(lines.some((l) => /^(GS|FS|H)$/.test(l)) ? ['S'] : []), ...(lines.includes('SI') ? ['SIR'] : [])];
    // The MTA's elevator feed names stations as its list of stations does;
    // a name more than one station has (Kings Hwy: the B Q, the F, the N)
    // with the station's lines, as the feed writes them.
    const elevName = (k) => {
      const x = list[k], cx = x[7];
      const shared = Object.values(list).some((y) => y[0] === x[0] && y[7] !== cx);
      return shared ? `${x[0]}|${[...new Set(complexIds(cx).flatMap((c) => list[c][4].split(' ').filter(Boolean)))].map(show).join('/')}` : x[0];
    };
    const label = dash(name);
    const destName = route ? (() => {
      // (The complex's name: the one of its stations with the most lines, as Where to names it.)
      const best = [...route.ids].sort((a, b) => list[b][4].split(' ').length - list[a][4].split(' ').length || list[a][0].length - list[b][0].length)[0];
      return dash(list[best][0]);
    })() : '';
    const onBoards = new Set(Object.values(HUBS).flatMap((h) => (h.stations || []).map((x) => x.id)));
    const tablesAt = [...new Set(all)].filter((k) => !onBoards.has(k)).map((k) => `stations/${k}.json`);
    let tables = null;
    // Its tile (Home, the rail): the station's initials ("KH"), or its number
    // ("86"), on its first line's colour.
    const num = /^\d+/.exec(name);
    const code = num ? num[0].slice(0, 3) : name.split(/[\s\-–/]+/).filter((w) => /^[A-Za-z]/.test(w) && !/^(St|Sts|Av|Avs)$/i.test(w)).map((w) => w[0]).join('').slice(0, 3).toUpperCase();
    // (Its letters white or near-black, whichever reads better on that colour at a
    // tile's small size: white on the B's orange, the G's green or the L's grey is too faint.)
    const lum = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .reduce((a, v, i) => a + (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * [0.2126, 0.7152, 0.0722][i], 0);
    const bg = LINE[homeLines[0]] || '#6b7a70', ink = 1.05 / (lum(bg) + 0.05) >= (lum(bg) + 0.05) / (lum('#111111') + 0.05) ? '#ffffff' : '#111111';
    const stripe = lines.map((l) => LINE[l]).find((c) => c && c !== bg) || '';
    const via = route ? route.via.flatMap((v) => (v.dir ? [v.dir] : ['N', 'S']).map((d) => `${v.stop}.${d}.${v.lines.join('_')}`)).join(',') : '';
    const title = route ? `${label} to ${destName}` : label;
    const word = route ? '· your route' : stations.every((x) => x.lines.includes('SI')) ? 'trains' : 'subway';
    return { hub: {
      id: route ? `r-${s}-${route.to}` : `s-${s}`, kind: 'station', stop: s,
      // (Its borough, for the lists: the kicker can name another, "Queens Blvd line".)
      boro: (BORO[boro] || 'Manhattan').replace(/^The /, ''),
      page: `station.html?s=${encodeURIComponent(s)}${route ? `&to=${route.to}${route.via.length ? `&via=${via}` : ''}` : ''}`,
      name: title, short: label, title, kicker: route ? `Your route · ${BORO[boro] || ''} to ${destName}` : [BORO[boro], lineText(line)].filter(Boolean).join(' · '),
      // The tab title (refresh.js setHeading): "Kings Hwy subway", "Great Kills
      // trains" (as St. George's), "Kings Hwy to Grand Central–42 St · your route".
      subwayTab: word,
      tab: { code: code || show(homeLines[0]), serves: route ? `Route: ${[...new Set(lines.map(show))].join(' ')} to ${destName}` : `${lines.includes('SI') ? 'Staten Island Railway' : 'Subway'} ${[...new Set(lines.filter((l) => l !== 'SI').map(show))].join(' ')}`.trim(), label: title, bg, ink, stripe, lines: lines.map(show), colors: [...new Set(lines.map((l) => LINE[l]).filter(Boolean))] },
      ll: [lat, lon],
      directions: { google: `https://www.google.com/maps/dir/?api=1&origin=${lat},${lon}&travelmode=transit`, apple: `https://maps.apple.com/?saddr=${lat},${lon}&dirflg=r` },
      layout: 'subway', mainLabel: word, stations, subwayName: label, dirs,
      // (Where to starts its ways at the station, not at the changes.)
      startIds: ids,
      route: route ? { to: route.to, name: destName, via: route.via } : null,
      subwayFeeds: feeds, subwayAlerts: `subway-lines?lines=${alertLines.join(',')}&stops=${[...new Set(all)].join(',')}`,
      rails: [], path: false, buses: false, airport: false, busStops: [],
      elevatorStations: [...new Set([s, ...(route ? route.via.map((v) => v.stop) : [])].map(elevName))],
      eventVenues: /^$/,
      // Its stations' timetable tables, beside the hubs' (the hubs' own stations are in those already).
      stationData: tablesAt,
      // One download for the board's readers (feeds.js: express or local;
      // board/subway.js: late nights, and on time or late), merged.
      stationTables: () => tables || (tables = Promise.all(tablesAt.map((u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null))).then((docs) => {
        const out = { switches: {}, nightGaps: {}, night: {}, runDays: {}, expressDays: {}, times: {}, localNext: {}, usual: {} };
        for (const d of docs) if (d) for (const k of Object.keys(out)) Object.assign(out[k], d[k] || {});
        if (docs.some((d) => !d)) tables = null; // (one didn't load: asked again next time)
        return out;
      })),
    } };
  }
  const STATION = id === 'station' && typeof window !== 'undefined' ? stationHub() : null;
  if (STATION && STATION.go) root.STATION_GO = STATION.go;
  // Two groups in every list of stations (owner, Dec 4: "organize subway only
  // and heavy rail intermodal hubs"): a hub with railroad departures (or its
  // own `kind: 'rail'`, Port Authority) is a rail and bus terminal; the rest
  // are subway stations. Each group keeps the order of this file.
  // A third group (owner, Dec 8): stadiums and arenas, `kind: 'venue'`. Boards
  // that already serve a venue (Penn: Madison Square Garden; Atlantic Terminal:
  // Barclays Center) are listed there too, under the venue's name (`also`), but
  // stay in their own group in the full list, the menu and side by side.
  const GROUPS = [{ kind: 'rail', label: 'Rail and bus terminals', short: 'Rail' }, { kind: 'subway', label: 'Subway stations', short: 'Subway' }, { kind: 'venue', label: 'Stadiums and arenas', short: 'Venues' }];
  for (const h of Object.values(HUBS)) h.kind = h.kind || ((h.rails || []).length ? 'rail' : 'subway');
  root.HUB_GROUPS = GROUPS.map((g) => ({ ...g, hubs: Object.values(HUBS).filter((h) => h.kind === g.kind), also: g.kind === 'venue' ? Object.values(HUBS).filter((h) => h.venueAlias) : [] }));
  root.HUBS = HUBS;
  root.HUB = (STATION && STATION.hub) || HUBS[id] || HUBS.nyp;
})();
