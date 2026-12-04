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
      ],
    },
    pabt: {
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
      ],
    },
    // Herald Square (owner, Dec 4: "The Herald" design). A subway station like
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
      ],
    },
    // Columbus Circle (owner, Dec 4: "The Globe" design). A subway station.
    col: {
      tab: { code: 'COL', serves: 'Subway 1 A B C D', label: 'Columbus Circle', bg: '#14213d', ink: '#c9d6ea', stripe: '#c9d6ea' },
      platCols: [['A24'], ['125']],
      id: 'col', page: 'col.html', name: '59 St–Columbus Circle', short: 'Columbus Circle', kicker: 'Manhattan · Central Park South', title: 'Columbus Circle', subwayTab: 'subway',
      ll: [40.7682, -73.9819],
      directions: { google: 'https://www.google.com/maps/dir/?api=1&origin=59+St-Columbus+Circle+New+York&travelmode=transit', apple: 'https://maps.apple.com/?saddr=Columbus+Circle+New+York&dirflg=r' },
      layout: 'subway', mainLabel: 'subway',
      stations: [
        { id: 'A24', lines: ['A', 'B', 'C', 'D'], platform: '8 Av line' },
        { id: '125', lines: ['1'], platform: 'Broadway–7 Av line' }],
      subwayName: '59 St–Columbus Circle', subwayWalk: 3,
      dirs: { A24: { N: 'Uptown and the Bronx', S: 'Downtown and Brooklyn' }, 125: { N: 'Uptown and the Bronx', S: 'Downtown' } },
      subwayFeeds: ['gtfs', 'gtfs-ace', 'gtfs-bdfm'], subwayAlerts: 'subway-lines?lines=1,A,B,C,D&stops=A24,125',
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
  };
  const id = (typeof window !== 'undefined' && window.HUB_ID) || 'nyp';
  const root = typeof window !== 'undefined' ? window : globalThis;
  root.HUBS = HUBS;
  root.HUB = HUBS[id] || HUBS.nyp;
})();
