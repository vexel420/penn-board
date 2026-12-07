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
      tab: { code: 'NYP', serves: 'Amtrak, LIRR, NJ Transit, subway, PATH', label: 'Penn', bg: '#7d2f26', ink: '#e6b751' }, // the station bar (phones) and the station menu (computers), owner Nov 26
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
      boardFromCredit: 'Where to board each track: Moynihan Train Hall’s official map (2023) and Jason Gibbs’s unofficial guide to Penn Station (jasongibbs.com, 2022); Penn may have changed since.',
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
      tab: { code: 'GCT', serves: 'Metro-North, LIRR, subway', label: 'Grand Central', bg: '#1d5c66', ink: '#f3d88f' }, // the station bar (phones) and the station menu (computers), owner Nov 26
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
      boardFromCredit: 'Where to board each track: Jason Gibbs’s unofficial guide to Grand Central (jasongibbs.com, 2026).',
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
      tab: { code: 'PABT', serves: 'Buses, A C E', label: 'Port Authority', bg: '#1d3f86', ink: '#ffd24a' }, // the station bar (phones) and the station menu (computers), owner Nov 26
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
      tab: { code: 'TSQ', serves: 'Subway, A C E across the tunnel', label: 'Times Sq–42 St', bg: '#fbfaf6', ink: '#111111', stripe: '#fccc0a' }, // the station bar (phones) and the station menu (computers), owner Nov 26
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
    // A C, 2 3, 4 5 and J Z at Fulton Center, and PATH in the Oculus. In the
    // rail group, with the PATH terminal. Ferries (Brookfield Place) later.
    wtc: {
      tab: { code: 'WTC', serves: 'PATH, subway 1 2 3 4 5 A C E J Z R W', label: 'World Trade Ctr', bg: '#f4f6f9', ink: '#0f1b2d', stripe: '#8aa0b8' },
      kind: 'rail',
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
  };
  const id = (typeof window !== 'undefined' && window.HUB_ID) || 'nyp';
  const root = typeof window !== 'undefined' ? window : globalThis;
  // Two groups in every list of stations (owner, Dec 4: "organize subway only
  // and heavy rail intermodal hubs"): a hub with railroad departures (or its
  // own `kind: 'rail'`, Port Authority) is a rail and bus terminal; the rest
  // are subway stations. Each group keeps the order of this file.
  const GROUPS = [{ kind: 'rail', label: 'Rail and bus terminals', short: 'Rail' }, { kind: 'subway', label: 'Subway stations', short: 'Subway' }];
  for (const h of Object.values(HUBS)) h.kind = h.kind || ((h.rails || []).length ? 'rail' : 'subway');
  root.HUB_GROUPS = GROUPS.map((g) => ({ ...g, hubs: Object.values(HUBS).filter((h) => h.kind === g.kind) }));
  root.HUBS = HUBS;
  root.HUB = HUBS[id] || HUBS.nyp;
})();
