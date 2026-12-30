# Handoff: Penn Station departure board

Written 16 Nov 2026 (evening, New York time). Read this first, then `README.md`.

> **Dec 1, 2026: `docs/app.js` no longer exists.** It was split, unchanged, into
> `docs/board/*.js` (core, subway, maps, rail-help, notices, refresh, scroll,
> buses, airport-hubs, bus-finder, boot). Older notes below that say "app.js"
> mean those files: `docs/board/README.md` says which part holds what, and the
> two rules for editing them.

## Game plan (owner, Dec 4, 10 AM)
"Monday I want to implement a lot of heavy building ... focus more on subway builds this weekend since they are mostly plumbed in then next week go for heavy rail hubs." Each batch ships with time to watch for bugs before the next.
- **Dec 4 until 10:50 AM:** bug fixes only (Express/Local by track and its notes; side-by-side overlap on the iPad, not testable in Safari here; A C B D at Columbus Circle; Barclays game warnings).
- **Weekend, subway-only boards** (existing pieces: subway, alerts, elevators, buses, weekend mode, airport helper; a hub.js entry, data rebuilds, a theme). Run scripts/check-subway-tracks.py for each.
  - **Built Dec 4 midday (owner moved them up):** Canal St, W 4 St, 14 St/8 Av, 14 St/6 Av + PATH, 23 St + PATH, Flushing–Main St. Bedford Av skipped (only the L). See "Dec 4 (midday)" below.
  - (Was) Saturday (weekend-heavy, test under real crowds): Canal St, W 4 St, Bedford Av, 14 St/8 Av.
  - Sunday (PATH already wired): 14 St/6 Av + PATH 14 St, 23 St + PATH, Flushing–Main St (LIRR stop already in the LIRR data).
  - Later (weekday office stations, test on a weekday): 47–50 Sts, Lex/53 St, Lex/59 St, 86 St.
- **WTC:** weekend or next week; mostly subway + PATH, ferries are the new part. Needs the owner's pick of one tab or two (mockups). Possible: Sunday without ferries, ferries next week.
- (Built Dec 8 together, owner: "Let's build 8-12"; see "Dec 8: five rail hubs" below. Still to watch each for a day.) **From Monday, rail hubs one at a time, a day of watching each:** Jamaica (LIRR wired, AirTrain JFK); Secaucus (relay takes SE; MetLife game warnings, data already collected); Hoboken (NJ Transit, PATH, HBLR, ferries); Newark Penn (NJ Transit, Amtrak, PATH, Newark Light Rail; the heaviest).
- **Open any time:** owner's verdict on the delayed-train layout (mockup E).
- **Priority order for Monday and next week (owner, Dec 5):** 1) ~~one official start and end of late-night service per line~~ (done Dec 7, see below); 2) ~~delayed-train layout E~~ (done Dec 7, see below); 3) Ticketmaster key in the relay; 4) ~~events check-up~~ (done Dec 6, see below); 5) ~~ferries at WTC~~ (done Dec 7, see below); 6) ~~starter script for new subway boards~~ (done Dec 7, see below); 7) ~~last-train countdown for the subway~~ (already built: see Dec 6 note); 8) ~~crowding on trains and MTA buses~~ (done Dec 7 as far as the data goes, see below); 9) "Watch my train"; 10) "My usual trip" pin and leave-by countdown; 11) ~~subway office boards (47-50 Sts, Lex/53 St, Lex/59 St, 86 St), Jay St-MetroTech (A C F R, N late nights) and Broadway Junction (A C J Z L)~~ (built Dec 7, see below) (owner, Dec 5: "add jay st metrotech to the board and broadway junction to the planned work next week"), Bedford Av if wanted, then the "Going to the game" sheet; 12) Jamaica; 13) Harlem-125 St; 14) Secaucus; 15) Newark Penn; 16) Hoboken; 17) step-free mode; 18) app name, icon and link preview; 19) "About and data sources" page (owner, Dec 7: "maybe", not required); 20) accessibility pass. Also (owner, Dec 7): **redesign how to change boards** — on phones the bottom bar of 22 tabs is cluttered ("maybe the icons need to be bigger or we need a total redesign"; mockups first), and on desktop "regardless" (a redesign is on the list whatever the phone choice is). Not in the order: the MTA/licensing email (owner sends), the Times Sq phone jump (held).
  - **Delayed-train layout E (owner, Dec 5: "I want E"):** every rail board (Penn, Grand Central, Port Authority, Atlantic Terminal, Flushing, WTC). The left column keeps the scheduled time, with "Delayed" and "Now 9:08" in amber under it, then "in N min"; the "N min late" pill and the "scheduled …" text after the status go. The scheduled time gets a line through it when the train is late or its status has changed (owner: "if it's late or status has changed"); cancelled: the scheduled time red with a line through it. Mockup: scratchpad dm-E.png (today's layout: dm-now.png). Keep NJ Transit's "Possible delays" pill as is. **Decided (owner, Dec 7: "I guess 2 minutes should be the rule at this point for consistency and clarity"):** the scheduled time is struck through whenever "Delayed" shows under it, from 2 min late (the board's existing `isDelayed`, lateMin >= 2); on time or 1 min late shows nothing, as today. Any other status change (a new posted time, etc.) is struck through too; cancelled is red and struck through.
- **(Done Dec 7, see "Dec 7: ferries at World Trade Center") Monday Dec 7: ferries at WTC (owner, Dec 5: "put that on the list for Monday").** Checked Dec 5, 3 AM:
  - NYC Ferry: stop 136 "Battery Park City/Vesey St." is served only by the St. George route (St. George, Battery Park City, Wall St/Pier 11, Midtown West/Pier 79). Weekdays about 6:36 AM-9 PM; weekends shorter (about 9:20 AM-9:15 PM, or 10 AM-6 PM by service; match the service ids to days first). Feeds, no key: timetable `http://nycferry.connexionz.net/rtt/public/resource/gtfs.zip` (also https), live `https://nycferry.connexionz.net/rtt/public/utility/gtfsrealtime.aspx/tripupdate` and `/alert` (empty at 3 AM, no boats; confirm they fill in the daytime). Terms on ferry.nyc/developer-tools: revocable, non-exclusive right to use; read ferry.nyc/legal before going live.
  - NY Waterway: its sites (gtfs.nywaterway.com, www.nywaterway.com) answered 522 (server down) Dec 5. Third-party listings (not yet confirmed by NY Waterway) name Hoboken (NJT terminal, 14th St), Paulus Hook, Harborside, Liberty Harbor, Edgewater and Port Imperial/Weehawken from Brookfield Place. It seems to publish a timetable only (no live data found). Retry, confirm the routes, then add as scheduled times.
  - Plan: a Ferries section on the WTC tab, NYC Ferry live first, NY Waterway from its timetable; reuse NY Waterway for Hoboken. The four hosts are allowed in the penn-board environment.
- **Monday Dec 7: one official end-of-night train per line (owner, Dec 5: "I want to have a train be the official end to the service on every line to avoid inconsistency since the MTA doesn't have a official transition we should make one").** No 6:30 cap: a line still on night spacing keeps its pill.
  - Rule: per line, direction and day, the first morning train after which trains stay 15 min apart or less for three gaps in a row (one close pair doesn't count). Chosen once for the whole line and stored by its trip (start time = trip id), so every station drops the pill on the same train as it travels. build-subway-data.py `night_window` + subway.js `lateNightTrain`. Pattern-change pills (local overnight, the 3 at Penn, night-only stops) stay as they are.
  - Why: today 27 of 81 line/direction/day combinations end the night on different trains at different stations. Biggest: Sunday downtown F (23 St 5:41, W 4 St 5:44, Jackson Hts 8:21, Herald Sq 8:39, 14 St 8:42); Sunday uptown 2 (14 St 7:50 to Park Pl 9:10); Sunday 6 (Canal 7:49 vs Grand Central 8:43; downtown Union Sq 6:59 vs Canal 8:04); Sunday uptown A (Fulton 6:53 vs Penn 7:47); Saturday uptown 4 (Union Sq 6:23 vs Fulton 7:02); Saturday downtown A (59 St 6:43 vs the rest about 6:00); Saturday downtown F (Jackson Hts 6:40 vs Manhattan 5:39-5:44). Most weekday ones are a single train apart.
  - Check with scratchpad dawn.js (one change each way, every board, three nights) and confirm one train per line.
  - **The evening start has the same problem (checked Dec 7, owner asked "did we make sure we did the same as the morning transition?").** `night_window`'s `from` is worked out per station too: 27 of 90 line/direction/day combinations start late nights on different trains at different stations. Biggest: Sunday downtown F (Herald Sq 11:00 PM, Jackson Hts 11:09 PM, 23 St 12:07 AM); weekday downtown D (59 St 11:54 PM vs Herald Sq 1:05 AM); Saturday J (Canal 10:27 PM vs Fulton 11:39 PM); weekday uptown 3 (Times Sq 11:28 PM vs Penn 11:45 PM, but the 3's pattern changes at Penn, so check that one by hand). Most are one train apart. **Decided (owner, Dec 7: "Yes I want the morning and the night to follow the same rules please"):** part of priority 1. The same rule mirrored: per line, direction and day, one official first late-night train (the first evening train after which trains stay 15+ min apart), chosen once for the whole line and stored by its trip, so the pill turns on at every station on that train, as the official last train turns it off in the morning.
- **Held (owner, Dec 5: "not seeing any jumping right now"):** the Times Sq phone jump when "Changes this weekend" arrives after load (scroll test fails on and off, before Dec 5 too).
- **Monday Dec 7 (reminder scheduled for 8:40 AM):** the Ticketmaster key (relay secret `TICKETMASTER_KEY`), and the MTA data/license email (see "Licensing" in the list above; mention the subway boards too).
- **Maybe: every sports venue (owner, Dec 4: "either as an on demand thing or with dedicated boards all the time").** Suggested first step: an on-demand "Going to the game" sheet on every board, built like "To the airport" (the venue, the best way from this hub, crowding, the trip back after the final whistle), shown when a game is on that day; the game data is already collected daily. Venues: Madison Square Garden (Penn), Barclays Center (Atlantic Terminal), UBS Arena (LIRR Elmont), Citi Field and the US Open (the 7 and LIRR Port Washington to Mets–Willets Point), Yankee Stadium (4 B D to 161 St, Metro-North Yankees–E 153 St), MetLife Stadium (NJ Transit via Secaucus, the 351 from Port Authority), Prudential Center (Newark Penn), Sports Illustrated Stadium in Harrison (PATH). Dedicated venue boards later only for the ones that warrant it (Yankee Stadium, Citi Field, MetLife).
- **Before the weekend batch (suggested Dec 4):** run the "Refresh events" workflow by hand once to confirm GitHub's runners can reach ESPN and the MLB (only checked from here); add the MLB and ESPN to the health check so a silent break opens an issue; a script that starts a new subway-only hub (page, hub.js entry, theme stub, data rebuilds, test lists), since about ten are planned; keep the full test run fast as boards are added (the smoke tests load every board; about 9 min now).
- **Organizing the hubs (owner considering, Dec 4):** with ~20 boards the switcher needs groups. Proposed: hub.js gets `kind: 'rail'` (Penn, Grand Central, Port Authority, Atlantic Terminal, then Jamaica, Secaucus, Hoboken, Newark Penn, WTC) or `kind: 'subway'` (Times Sq, Herald Sq, Columbus Circle, Union Sq, Jackson Hts and the weekend boards); the switcher, the side-by-side pickers and the 4-board chooser show two labeled groups ("Rail and bus terminals", "Subway stations"), and possibly by borough within the subway group once it passes ~10. Decide before the weekend batch so new boards land in the right group. **Decided (owner, Dec 4): two groups to start**; build it first in the weekend batch.
- (Built Dec 8: `hlm.html`.) **Harlem–125 St (Metro-North), added to the rail list (owner, Dec 4: "essentially the Secaucus Junction of MNR").** Every Hudson, Harlem and New Haven Line train stops there (it's in Manhattan, the last stop before the Bronx). Light for a rail hub: Metro-North is already wired for Grand Central (`mnrStop`/TrainTime), so it needs departures both ways (to Grand Central and outbound), plus the 4 5 6 at 125 St (`621`) and buses (M60 to LaGuardia, crosstown M125/M100/M101). Note: `621` is the one station where the MTA's track numbers don't follow the pattern (TRACKS_UNLIKE_THE_REST), so express/local there goes by stops; check it by hand. Slot: early next week alongside Jamaica.

## Next week: features to build when the owner's usage resets (list started Nov 26)

The owner is spending the rest of this week's usage on **bugs only**. New features
wait for next week. Add to this list instead of building them now.

**Asked for by the owner**
- [x] (done Nov 30, see "Airport helper on every hub" below) **"To the airport" on the Times Square–42 St board** (owner, Nov 26). The
  button is hidden there now (`airport: false` in hub.js). It needs routes from
  Times Sq: the subway to Penn/Grand Central/Port Authority connections, the A/E to
  JFK via Howard Beach/Jamaica, the M60-SBS/Q70 for LaGuardia, and NJ Transit or
  Newark Airport Express from Port Authority for Newark. Same fastest/cheapest sort.

**Carried over from earlier (offered or open; confirm with the owner first)**
- [x] (done Nov 30) "To the airport" on the Port Authority board too (also hidden; the Newark
  Airport Express already leaves from there).
- [x] (dropped Dec 1 by the owner: the station's signs cover it; keeps the board tight) A note under the Times Square 7 about 42 St–Bryant Park: no in-station
  walkway; ride the 7 one stop to 5 Av, or walk two avenue blocks (offered Nov 26).
- [x] (done Dec 1: live direct trains end late-night mode; see below) PATH holiday timetables: today the board uses the weekend timetable on
  holidays, which is close but not exact (Thanksgiving's direct Journal Square
  trains started 9:40 AM, the weekend's 10:10 AM).
- [x] Owner's feedback on the delayed-train layout (mockup E): chosen and built Dec 7.
- ~~Ticketmaster key in the relay (event warnings beyond the NHL schedule).~~ (Dec 11, owner: "I cannot make a ticket master API it requires a business email": no key coming. The relay's `/events` code stays, unused. Games come from the leagues' own schedules; concerts and shows need another way, see "Dec 11: no Ticketmaster key".)
- [ ] Licensing: check the FlixBus/Greyhound GTFS terms and NY Waterway's (its GTFS is published through Trillium; its website terms reserve the site's own content); MTA data email (mention
  Grand Central/Metro-North); a Port Authority MyTerminal data request (offered).
- [ ] A name for the app.

- [x] (done Dec 7 as far as the data goes: MTA buses, NJ Transit buses, LIRR through Flushing; see "Dec 7: crowding") **Crowding on trains and MTA buses** (owner, Nov 28; only show when a vehicle is getting full). Done: NJ Transit buses at Port Authority ("Getting full" / "Full" pills from NJ Transit's `passload`). To do: MTA buses (Bus Time SIRI may carry occupancy for some routes), LIRR/Metro-North (TrainTime has car loads on some trains), NJ Transit rail (check whether the rail API gives a load). Subway has no public crowding feed.

- [x] (done Nov 30: pickups and "Where to board"; no live bus location exists) **Newark Airport Express: where it is** (owner, Nov 28; tabled until Monday). Show where the bus
  is and where it stops (likely a map, like the MTA bus stop map). First check for a live vehicle
  location source (Coach USA / Newark Airport Express publishes a GTFS timetable via Trillium; look
  for GTFS-realtime vehicle positions or a public tracker API before building). If none, show the
  route and stops from the timetable (Port Authority, Bryant Park/42 St, Grand Central, EWR
  terminals) with scheduled times.

- [x] **Reroute map for "runs via another line"**: done Nov 30, see "Maps turned to the grid; Q via the R (Nov 30)" below.

- [x] **Rotate every map to Manhattan's grid**: done Nov 30 (same section).

**Planned hub additions (owner, Dec 3: "which of these are worth building boards for … update the document to include them as planned additions"; then, from the MTA's 2025 top-10 busiest stations: "they are technically hubs … maybe Secaucus and Hoboken and Newark Penn")**
A new hub is mostly a docs/hub.js entry (stations, dirs, subwayFeeds, tab, page) plus a page file. The subway rules, notices, maps, airport helper, crowding and side-by-side already work for any hub. Subway-only hubs copy Times Square (`layout: 'subway'`, station cards, buses in the side panel), so they're cheap.

The MTA's 2025 top-10 busiest stations, for reference: Times Sq 61.2M (board), Grand Central 35.8M (board), Herald Sq 26.3M, Union Sq 24.3M, Fulton St 20.5M, Penn A C E 19.9M + 1 2 3 17.8M (board), Columbus Circle 17.2M, Flushing–Main St 14.8M, 74 St–Broadway 14.8M.

*Tier 1: build next*
- [x] (built Dec 8: `jam.html`, see "Dec 8: five rail hubs" below) **Jamaica (LIRR + E J Z + AirTrain JFK + buses).** Nearly every LIRR branch stops here, it's the JFK connection, and the LIRR data is already wired (LIRR stop `102`). New work:
  - It's a through station, not a terminal. The board needs "To Manhattan" (Penn / Grand Central / Atlantic Terminal) and "East" (each branch) instead of one departures list.
  - Tracks: check that TrainTime posts Jamaica tracks the way it does at Penn.
  - Subway: E J Z at Sutphin Blvd–Archer Av–JFK (`G06`), E at Jamaica Center (`G05`).
  - AirTrain JFK: no public live feed known, so show its frequency and walk time; the airport helper becomes "AirTrain from here".
  - Buses: the Jamaica bus terminals from MTA Bus Time.
  - Medium to large.
- [x] (built Dec 4: `hsq.html`, see "Dec 4" below) **34 St–Herald Sq (B D F M N Q R W + PATH 33 St). #3 busiest.** Subway-only board like Times Square: `D17` (B D F M), `R17` (N Q R W), feeds gtfs-bdfm, gtfs-nqrw. PATH 33 St is the same station Penn's PATH panel already uses. Small. (Replaces the earlier idea of adding it to the Penn board; it can be both: a hub of its own, and it shows up next to Penn in side by side.)
- [x] (built: `wtc.html`) **World Trade Center / Fulton St (PATH + 1 2 3 4 5 A C E J Z R W + ferries). Fulton #5 busiest.**
  - PATH from World Trade Center: both NJ lines; the relay's /path already has WTC.
  - Subway, as station cards: `418` 4 5, `229` 2 3, `A38` A C, `M22` J Z (Fulton Center); `E01` E; `138` 1; `R25` R W.
  - The airport helper already knows "4 5 to Fulton, walk to WTC PATH to Newark".
  - Ferries at Brookfield Place (NY Waterway, NYC Ferry): check for live feeds first; NYC Ferry is believed to publish GTFS-realtime.
  - Medium to large: the subway part needs the full-screen fit.
- [x] (built Dec 4: `atl.html`, see "Dec 4: Union Sq, Jackson Hts and Atlantic Terminal" below; Barclays events still to do) **Atlantic Terminal / Atlantic Av–Barclays Ctr (LIRR + 2 3 4 5 B D N Q R + buses + Barclays events).**
  - An LIRR terminal (`241`, Atlantic Branch), so departures work like Penn.
  - Subway: `235` 2 3 4 5, `D24` B Q, `R31` D N R.
  - Barclays Center events like the Madison Square Garden ones (Ticketmaster key still pending).
  - Medium.
- [x] (built Dec 8: `se.html`; MetLife event warnings still to do) **Secaucus Junction (NJ Transit rail transfer hub + MetLife Meadowlands trains + buses).** Where most NJ Transit lines meet; game and concert trains to MetLife Stadium leave from here.
  - Uses the NJ Transit API the Penn board already uses. Done Dec 4: the relay takes `/njt?station=SE` (also `HB`, `NP`; NY by default, unchanged), cached per station. Next: `relayNjt` in feeds.js passes `HUB.njtStation`.
  - The board engine assumes a subway panel. A New Jersey hub needs a "no subway" layout: rail main board, side panel with buses (and PATH or light rail where there is one).
  - MetLife events: from the events source, with the Meadowlands Rail Line.
  - Local buses are a must (owner, Dec 4): NJ Transit buses live through the relay, the same NJ Transit bus API (getBusDV) Port Authority already uses, with Secaucus's stop codes instead of PABT.
  - Show the level (upper or lower) on every train (mocked Dec 3: Hoboken-bound Main/Bergen, Port Jervis and Pascack Valley lines are lower; the rest upper).
  - Medium (the relay and "no subway" work is shared with Hoboken and Newark Penn).

*Tier 2: worth it, after tier 1*
- [x] (built Dec 4: `usq.html`) **14 St–Union Sq (4 5 6 L N Q R W). #4 busiest.** Subway-only, like Times Square: `635` 4 5 6, `L03` L, `R20` N Q R W; PATH 14 St (6 Av) nearby. Small.
- [x] (built Dec 8: `hb.html`; light rail and ferries still to do) **Hoboken Terminal (NJ Transit rail terminal + PATH + Hudson-Bergen Light Rail + ferries + buses).** NJ Transit rail `HB` via the relay change above; PATH from Hoboken (relay /path has HOB). Light rail: check NJ Transit for live light-rail data (timetable otherwise). NY Waterway ferry: check for live data. Medium (after Secaucus).
- [x] (built Dec 8: `np.html`; Newark Light Rail still to do) **Newark Penn Station (NJ Transit rail + Amtrak + PATH + Newark Light Rail + buses).** NJ Transit `NP` via the relay change; Amtrak from the Amtraker feed the Penn board already uses (station NWK); PATH from Newark. Airport: Newark Airport is one NJ Transit or Amtrak stop away (the airport helper's EWR rail leg). Local buses are a must (owner, Dec 4): NJ Transit buses live through the relay's NJ Transit bus API, with Newark Penn's stop codes. Medium (after Secaucus).
- [x] (built: `fl.html`) **Flushing–Main St (7 + LIRR Port Washington branch + Queens' busiest buses). #9 busiest.** Subway `701`; LIRR `56` (Flushing Main Street) is already in the LIRR data; buses are the main thing here. Small to medium.
- [x] (built Dec 4: `jh.html`) **74 St–Broadway / Jackson Hts–Roosevelt Av (7 E F M R + the Q70 LaGuardia Link). #10 busiest.** Subway-only board (`710` 7, `G14` E F M R) plus the Q70 to LaGuardia (MTA Bus Time), which makes it the subway's LaGuardia connection for the airport helper. Small.

*Maybe*
- [x] (built Dec 4: `col.html`, see "Dec 4" below) **59 St–Columbus Circle (1 A C B D). #8 busiest.** (`125` 1, `A24` A B C D) Subway-only, cheap, but no railroad, airport or big bus terminal to add. Only if the owner uses it.

*PATH on subway boards (owner, Dec 4: "if PATH is close by for a quick transfer … include it like Penn")*
- Any hub with a PATH station a short walk away gets a PATH section like Penn's (live times from the relay's /path, with its station code): Herald Sq (33 St, same corridor), World Trade Center (WTC), Union Sq (14 St at 6 Av, about 7 min west), Hoboken (HOB), Newark Penn (NWK); and 23 St (23S), 14 St / 6 Av (14S), W 4 St (9 St, 09S) below if they're built. No free transfer between PATH and the subway: say so.

*Maybe (owner, Dec 4: weekend- and weekday-heavy stations, all kept as maybes). MTA 2025 averages, weekday / weekend day*
- [x] (built: `can.html`) **Canal St (J N Q R W Z 6).** 34,550 / 60,661 (+76% on weekends). Shopping and Chinatown.
- [x] (built: `w4.html`) **W 4 St–Washington Sq (A B C D E F M).** 34,370 / 58,450 (+70%). PATH 9 St is a block away.
- [ ] **Bedford Av (L).** 26,695 / 55,977 (more than double on weekends). One line, so a small board.
- [x] (built: `av8.html`) **14 St / 8 Av (A C E L).** 35,558 / 54,835 (+54%).
- [x] (built: `av6.html`) **14 St / 6 Av (F M 1 2 3 L) + PATH 14 St.** 33,587 / 52,168 (+55%). Directly connected to PATH 14 St.
- [x] (built: `st23.html`) **23 St (F M) + PATH 23 St.** 20,992 / 18,366. (Owner said "20th St station"; taken as 23 St, the nearest station with PATH. Check.)
- [x] (built: `rock.html`) **47–50 Sts–Rockefeller Ctr (B D F M).** 44,889 / 37,968: a weekday (office) station, #11.
- [x] (built: `lex53.html`) **Lexington Av–53 St / 51 St (E F 6).** 44,755 / 35,748: weekday, #12.
- [x] (built: `lex59.html`) **Lexington Av / 59 St (N Q R 4 5 6).** 38,657 / 40,720: #14 on weekdays.
- [x] (built: `e86.html`) **86 St (4 5 6).** 34,903 / 42,910: #16 on weekdays.

*Not worth a board*
- **Broadway Junction, Queensboro Plaza.** Subway-to-subway transfer points with nothing else to show; people change trains there rather than plan trips from there, and their lines are on other boards.
- Later, if wanted: St. George (Staten Island Ferry + Staten Island Railway + buses).

**Hub designs (mockups Dec 3; each hub gets its own look so people know where they are).** Each: its own dark palette, title typeface and masthead motif; the layout engine stays shared. Mockup code (browser-only patches) was in the session scratchpad, not the repo.
- Jamaica "Runway": night indigo, runway approach lights, amber type, dashed centreline. Strip: next train to Penn / Grand Central / Atlantic with tracks. AirTrain card.
- Herald Sq "The Herald": newspaper masthead (paper, Playfair Display, dateline kicker between rules, double rule over 6 Av orange / Broadway yellow).
- World Trade Center "Oculus": white with fanning ribs, thin wide capitals, steel blue. Open: 7 platforms shrink too small on computers; proposed tabs "Fulton Center" / "WTC & Cortlandt".
- Atlantic Terminal "Weathering Steel": corten gradient, lattice bands, heavy expanded cream type.
- Secaucus "Meadowlands": dawn sky, reeds, deep teal; Level column; "Which level?" card.
- Union Sq "Metronome": graphite, amber LED-dot field, amber mono clock, tick rule over 4 5 6 / L / N Q R W colours.
- Hoboken "Copper Clock Tower": verdigris, clock tower, Zilla Slab, copper rules.
- Newark Penn "Station Clock" (owner chose, Dec 4, over Deco, Ironbound Brick and Modern Signage): ivory masthead, deep green Libre Baskerville name, a large station clock face behind the time, green and gold double rule; deep green board.
- Flushing "End of the Line": 7 purple, elevated truss; buses lead (wide two-column panel; Buses first tab on phones); live LIRR card.
- Jackson Heights "Diversity Plaza": marigold, woven band in E F M R 7 colours; Q70 first in buses.
- Columbus Circle "The Globe": navy and silver wire globe, DM Serif Display.
- Bus order from the MTA's 2025 bus ridership tables: Flushing Q25, Q65 (MTA Bus #1, #2), Q27, Q44, Q17, Q66; Jamaica Q25, Q44, Q65, Q60; Jackson Hts Q49, Q47, Q33 (Q70 free, no count); Atlantic B41, B63, B103.
- AirTrain JFK and Newark: no live or timetable data on the board yet; the airport helper uses fixed estimates (AIR_MIN: JFK wait 4 + ride 8 min, Newark wait 3 + ride 10). Look for a Port Authority feed or status page before showing anything live.

**Daily-use features (owner, Dec 4: "I like all 10 ideas", for every board)**
- [ ] **My usual trip.** Pin a line and direction per board (e.g. uptown Q at Herald Sq); it stays at the top. Remembered on the device.
- [ ] **Leave-by countdown.** "Leave in 4 min" from the walk time to each platform.
- [ ] **"Next to where people go" strip.** Per hub: Jamaica to Penn / Grand Central / Atlantic; Secaucus to New York / Hoboken; Atlantic to Jamaica.
- [ ] **Level or concourse column** where it matters (Secaucus upper/lower; Penn already has where to board).
- [x] (built Dec 4, see "Dec 4" below) **Weekend mode.** Herald Sq, Union Sq, Flushing and 74 St are busier on weekends (MTA 2025 tables): on Sat/Sun put weekend service changes at the top.
- [x] **Last train countdown for the subway.** (Built: nightGapState 'countdown', every board, Dec 6 check.) Rail already flags the last LIRR and NJ Transit train (final call at 2 min) and the subway has late-night gap notes; new: after 11 PM, "last Q in 18 min" per line and direction.
- [x] (Dec 8: AirTrain from Jamaica, NJ Transit to Newark Airport from Newark Penn and Secaucus, the 62 at Newark Penn) **Airport helper per hub.** AirTrain JFK from Jamaica, Q70 from Jackson Hts, NJ Transit to Newark Airport from Newark Penn and Secaucus.
- [ ] **Event crowd warnings.** Barclays Center, MetLife Stadium, Citi Field (Ticketmaster key pending).
- [ ] **Step-free mode.** Flag platforms behind an elevator outage and give the alternative.
- [ ] **Live LIRR card on subway-first boards** where an LIRR station is next door (Flushing; mocked Dec 3).

**Improvement ideas, Dec 1 (owner chose 1-3, 6, 7 to build now; these wait)**
- [ ] **Install it like an app (home-screen icon, works with weak signal).** Partly there:
  `docs/sw.js` already keeps the site's files for no connection. Still to do: a web app
  manifest and icons, plus keeping the last data in the service worker so
  it opens instantly and still shows the timetable underground. Opens full screen
  without Safari's bars. Small to medium.
- [ ] **"Watch my train."** Tap a train to pin it to the top; while the page is open,
  a track posting, track change or delay is flagged with a sound or vibration.
  Alerts with the page closed need web push through the relay and only work once
  it's installed as an app (above). Medium.
- [ ] **Accessibility pass.** Screen-reader labels on rows, pills and maps, a
  larger-text option, colour-contrast checks (amber on enamel, the pill colours).
  Small to medium.
- [ ] **A name, icon and link preview.** Waits on the app's name. A favicon and
  home-screen icon, and Open Graph tags so a shared link shows a proper card.
- [ ] **An "About and data sources" page.** Where each piece of data comes from,
  its limits (scheduled vs live, crowding caveats, PATH holidays), the
  not-affiliated notice. Useful for the MTA / NJ Transit / Port Authority licensing
  conversations. Small.

**Bugs still open going into next week**
- [x] (Rebuilt Nov 30, see "Scrolling rebuild" below; reopen if the owner still sees jumps with ?debug=scroll v2.) **MAJOR: scrolling on the owner's iPad AND iPhone (Safari), worst at Times Square** (owner, Nov 26–28; Nov 28: "jumping down and up on iPhone too"; emulated iPhone in Chromium: page height steady, no movement):
  the page scrolls/jumps on its own, sometimes to the top. Can't be reproduced in Chromium (this
  environment has no WebKit; `playwright install` isn't allowed). Already done: rows/sections/page
  hold their tallest height (`holdHeights`, body min-height), no keepAnchor scroll adjustments,
  one-shot reload restore, no Times Square zoom, width-only layout keys, split.html ignores
  height-only resizes, a blank subway refresh keeps the trains, the toggles keep their place.
  Next step: have the owner open `split.html?debug=scroll` (or `tsq.html?debug=scroll`) on the
  iPad and screenshot the green log box after a jump — it names the redraw (or "no redraw") and
  the page-height change behind each jump. Then fix that cause. If it's "no redraw", suspect
  Safari itself (iframe scrolling in split view; try the board on its own page to compare).
- [ ] Times Square "jumping" in the 4-board view: not reproducible in Chromium.
  Fixes shipped Nov 26 for Safari (keepAnchor, locked split page); waiting on the
  owner's device and browser if it still happens.
- [ ] Watch the S's "Daytime service has started" and the Thanksgiving holiday
  pills on the live board (first seen working Nov 26 for the Q).

## Update, later the same evening

- The project is on GitHub: https://github.com/vexel420/penn-board (public, `main`).
- `public/` was renamed `docs/` and the feed readers moved to `docs/feeds.js`,
  which both `server.js` and the page load. The page now runs **without a server**:
  it asks for `api/board`, and on a 404 (or on a `github.io` host) it reads LIRR,
  Amtrak and subway feeds directly in the browser. Tested this way with a plain
  static file server. NJ Transit and PATH still need `server.js` (NJ Transit needs
  a private login; the PATH feed sends no CORS header).
- Intended free hosting: GitHub Pages from `main` / `docs`, giving
  https://vexel420.github.io/penn-board/ . The owner has to switch Pages on in the
  repository settings; a session cannot do it. Not confirmed live.
- A Claude artifact cannot run the board: artifact pages are not allowed to fetch
  from other sites. Where the notes below say `public/`, read `docs/`.

## Subway lines and reroutes (added 17 Nov)

- `docs/subway-data.json`, built by `scripts/build-subway-data.py` from the
  MTA's GTFS (https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip, current copy
  covers Nov 2026 to May 2027), holds every line's official colours, every
  station's name and location, and the stations each line normally serves.
- The subway reader also takes the B/D/F/M feed and keeps each train's stops
  from Penn onwards. The page colours bullets and names terminals from the data
  file, so any line that turns up (a 5 on the 7 Av line, an F on the 8 Av line)
  draws correctly.
- A train calling at any station its line doesn't normally serve is marked
  "Rerouted, see map". Tapping opens a dialog with a Leaflet map (cdnjs,
  OpenStreetMap tiles darkened in CSS; CARTO's tiles now need an API key) and
  the stop list, unusual stops in gold. The line joins stations in order and
  says it doesn't trace exact tracks. Tested with simulated 5 and F reroutes;
  none was running during the session.
- Rebuild the data file when the MTA publishes a new timetable (dates in its
  feed_info); a stale file could flag a newly normal stop as a reroute.

## PATH scheduled times (added 17 Nov)

- The live PATH feed (`www.panynj.gov/bin/portauthority/ridepath.json`) has
  returned no trains since at least 16 Nov, day and night. A community live
  source, `path.api.razza.dev`, reset every connection on 17 Nov.
- So the PATH panel shows scheduled times whenever live times are missing (and
  always on GitHub Pages): `docs/path-schedule.json`, built by
  `scripts/build-path-schedule.py` from PATH's GTFS timetable at
  https://data.trilliumtransit.com/gtfs/path-nj-us/path-nj-us.zip . It uses only
  the regular weekday, Saturday and Sunday timetables; holiday and construction
  timetables are ignored, and the page says so.
- That timetable was published May 2025 and covers service only to 1 June 2026.
  It was the newest copy found; the page warns that times may have changed.
  Rerun the script when PATH publishes a newer one (the page's warning goes
  away by itself once `validUntil` is in the future).
- This session ran in a personal cloud environment named `penn-board` that
  allows the transit hosts, including `data.trilliumtransit.com` and
  `path.api.razza.dev`.

## Subway stations and LIRR fares (19 Nov)

- The subway panel has two boxes, 1 2 3 (stop 128) and A C E (stop A28),
  headed only by line symbols (owner: no explanatory notes; station signs do
  that). A train goes in the box of the Penn stop it calls at.
- LIRR rows carry a Peak or Off-peak tag from `peak_code` (P/O).
- Day/night/weekend indication is for the subway only (owner's choice).
  Approved on 19 Nov, not yet built: late-night trains carry a pill with a
  moon and "Late night"; a banner counts down to late-night service from one
  hour before; while express and late-night trains overlap in the evening the
  banner says late-night service has started (and when the last express
  leaves); late at night the Express heading stays, with "No express trains
  late nights. A trains run local until 5:38 AM."; in the morning a daytime
  banner shows only until the first express train leaves, while remaining
  late-night trains keep their marker. Both station boxes follow the same
  rules. See `design/switchover-updated.png`. Weekend options in
  `design/weekend-options.png`, awaiting a choice. The real switch
  times vary by line and day: from the MTA GTFS, downtown A trains run local at
  Penn from about 22:42 to 05:38 on weekdays (Sat from 22:38, Sun until 07:26);
  the 2 from about 23:03 to 05:47. Plan: precompute these per line and day
  into `subway-data.json` to drive the countdowns.

## Dec 4 (midday): six more boards — Canal St, W 4 St, 14 St–8 Av, 14 St–6 Av, 23 St, Flushing
Owner, Dec 4: "Let's build 1,2,4,5,6, 7 now and skip over Bedford av unless there are meaningful connections." Bedford Av (the L alone) was skipped.
- **Pages and ids:** `can.html` (Canal St, "Lantern"), `w4.html` (W 4 St–Washington Sq, "The Arch"), `av8.html` (14 St–8 Av, "High Line"), `av6.html` (14 St–6 Av + PATH 14 St, "Ladies' Mile"), `st23.html` (23 St + PATH 23 St, "Flatiron"), `fl.html` (Flushing–Main St, "Main Street"). Themes in style.css after Atlantic Terminal's, flip tiles with the others.
- **Stations:** Canal 639 (6), M20 (J Z), Q01 (N Q, Manhattan Bridge), R23 (R W); W 4 St A32, D20; 14/8 Av A31, L01; 14/6 Av D19, 132 (1 2 3 at 7 Av), L02; 23 St D18 only (the R W's 23 St at Broadway is a different station).
- **"20th St" was read as 23 St** (the F M with PATH 23 St). Confirm with the owner.
- **Flushing is in the rail group** (it has the LIRR: TrainTime `FLS`, GTFS stop 56). Trains run through Flushing both ways, so `lirrThrough: true` lists every train as a departure (feeds.js `trainTimeRows`) and the page has no Arrivals tab. Buses: the Q90 to LaGuardia first, then Q44-SBS/Q20 both ways, Q25, Q66/Q19, Q50.
- **Tracks (check-subway-tracks.py, Dec 4 noon):** every new hub station follows the MTA's track pattern. Flushing (701) added to `TRACKS_UNLIKE_THE_REST`: at the 7's terminal a local left from the middle track, so there it goes by stops.
- **Elevators:** the MTA calls two stations "14 St" (and has "6 Av"/"8 Av"). `elevatorStations` entries can be `'name|lines'` (`'14 St|A/C/E/L'`), matched on the feed's `trainno` (notices.js `eneHere`, build-penn-elevators.py). The F M at 23 St has no elevators in the MTA's list: the Alerts tab says so instead of "all working at ''".
- **Subway fit on computers (notices.js fitPlatsFull):** it tried 3–6 columns only, so a station with two cards (23 St) never fit and dropped to the smallest size. Now at least three columns, or one per card when there are fewer.
- **Data:** subway-data, subway-guide, subway-rules, subway-times, bus-hours, penn-elevators rebuilt (existing hubs unchanged: additions only); `airport-buses-{can,w4,av8,av6,st23,fl}.json` new. The weekly workflow covers them (it loops over hub.js).
- **Not inferred:** no walk times or entrance directions were added. The page notes are the LIRR station's location (Main St at 41 Av) and links to the Union Sq and Herald Sq boards.

## Dec 4 (afternoon): World Trade Center–Fulton St, one unified tab
Owner, Dec 4: "I want to try one unified tab first" (of the two WTC mockups). `wtc.html`, "Oculus" theme, `kind: 'rail'` (PATH terminal).
- Seven platforms in three fixed columns: E01 (E), 138 (1, WTC Cortlandt), R25 (R W, Cortlandt St) | A38 (A C), 229 (2 3) | 418 (4 5), M22 (J Z). PATH `WTC`. Buses M55 both ways, M103.
- Elevators by name and lines (the MTA's "Cortlandt St" is both WTC Cortlandt and the R W/E side; "Fulton St" is also the G).
- Tracks: all follow the pattern; the A and C share the express tracks through Fulton St (one kind per direction, so it goes by stops).
- **Fix:** the PATH timetable fallback is 33 St's alone; 14 St, 23 St and WTC (rail-help.js `PATH_SCHED_HERE`) now say the times aren't available instead of showing 33 St's.
- **Not yet:** ferries at Brookfield Place (see "Wiring in ferries" plan: data check, timetable build, panel, hub.js `ferries`). The two-tab version stays possible (scratchpad mockup) if one tab is too long on phones.

## Dec 5: 7X diamond everywhere, side-by-side overlap, track at terminals
- **7X (owner: "The 7X bug is still on some boards please make sure it is the diamond"):** the notice headings drew the alert's own line list, where the diamond 7 is "7X". `bulletHtml` now turns 6X/7X/FX into the diamond of the line wherever it's called; a notice for the 7 and 7X shows the round 7 and the diamond 7. Test in logic.test.js.
- **Overlapping text (owner: WTC and two 14 St boards):** in side by side (and other narrow widths) the fixed platform columns (`platCols`) made cards narrower than a row, so names ran into the minutes. subway.js now joins columns, in order, until each is at least 17.5rem (`platColsShown`, redrawn on resize). Checked with every new board paired in side by side at 1024–1440 px wide: no overlaps. (Script: scratchpad ovsplit.js.)
- **Track at terminals (owner: "yes build the option one"):** `trackTag` in subway.js: where a line starts its trip (subway-data `terminals`, the other direction's end), the next train's track from the MTA feed (NYCT extension 1001): "Track 1", "Middle track" (Flushing's M), lettered tracks by number (the E's A2 at WTC = "Track 2"). Dashed and "planned" until the MTA sends the actual track (a few minutes before it leaves; planned ones change: Dec 4 Hudson Yards, planned 2, left from 1). Shows today at Flushing (7), WTC (E), 8 Av (L) and the Times Sq shuttle. **Not said:** which side of the platform each track is (not in the data; the owner may check Flushing's signs).
- Fixed a race: `stretchDirAt` ran before subway-data.json loaded on a first draw with a suspension (WTC page error).
- Test made steady: "Daytime service: a heads-up…" mocked trains were replaced by a live refresh mid-test, and read before the redraw; it failed now and then before these changes.

## Dec 5 (overnight): late-night pills re-audited; side-by-side bar at the bottom
Owner, 2:33 AM Sat: "I believe there is a bug at 23rd st with the late nite pills… re Audit the late nite pills", "14th st 6th Av and flushing seem to also have the bug". Audited every row on all 15 subway boards (scratchpad lnaudit.js: each line's next train, what `lateNightTrain`/`localNight`/`cutbackNight` say, and what the page shows). Three causes:
- **Trips the timetable lacks:** this weekend's work runs its own trips (the rerouted F's 011600; D, N, 4, A trips too), so the trip-id match found nothing and the train got no pill even at 2:30 AM. `lateNightTrain` now goes by the clock for an unknown trip, but only 30+ min inside the late-night hours (a day train at either edge still has none). Known trips work as before (exact, then within 5 min).
- **Lines that stop somewhere only late at night** (the 2 at 59 St, the 4 and N at Canal St, the N at Cortlandt St) have no late-night window, only a `nightGaps` break over the middle of the day. `nightOnlyStop`: their trains outside that break are late-night trains (one in the middle of the day is a reroute: none).
- **No "Late-night service" by the heading at 23 St and Flushing:** that tag came only from lines that switch express/local at night, which those boards don't have. `renderSubwayTags` now goes by each line's next train there (`nightByTrains`). As on the other boards, once every line is on late nights the tag says it and the per-train pills hide (Dec 1). 14 St–6 Av was already all late nights (the 2 switches there), so its pills were hidden by design; its uptown F was the first cause.
- After the fix: every row on every board is late night at 2:37 AM. Test in logic.test.js.
- **Transitions checked against the timetable (owner: "verify the schedules for the transition into daytime/weekend service too"):** every scheduled train 9 PM–10 AM, every line and direction at all 16 boards (566), Fri→Sat, Sat→Sun and Sun→Mon, through the pill logic (scratchpad dawn.js, dawntrips.py). Fixed along the way:
  - A trip that sets off before midnight and gets here after it (the F leaving Jamaica 11:23 PM, id 140300, at 23 St 12:08 AM) was matched to the *next* night's 11:23 PM trip: a stray pill on one day train. After midnight an id later than the train's own time (+1 h) now goes to last night's timetable.
  - Friday night into Saturday: Friday's last F (12:34 AM) had the pill, Saturday's first (12:47 AM) didn't, the next (1:07 AM) did. Today's own trip after midnight is late night from when last night's late-night service began.
  - The Z (rush hours only) got the pill on Monday morning from the new night-only rule; that rule now needs trains only at night (last before the break by 8 AM, first after it from 8 PM).
  - Now each line's pill comes on once in the evening and goes once in the morning, everywhere. Tests in logic.test.js.
- **Open (owner's call):** Sunday mornings many lines keep the pill until 8–10 AM (1, 2, 3, 5, A C E, F, J, R…), on old and new boards alike, because Sunday trains stay 15+ min apart until then (the NIGHT_HEADWAY rule). One-minute timetable differences split neighbours: the downtown F's pill goes at 5:41 AM at 23 St but 8:42 AM at 14 St. A cap (e.g. no later than 6:30 AM) would make them agree.
- **Side by side (owner: the station pickers blurry, "an iOS Liquid Glass issue… maybe we need to move it down"):** the bar is now at the bottom edge (split.html), where each board's station bar already sits and stays sharp; the boards start under the status bar.

## Dec 5 (afternoon): the A running local opens the C's map
Owner: "Can we make a map for the A going local maybe link it with the C advisory to reuse the same map?" This weekend the C is suspended and the A runs local from 168 St to Euclid Av in its place; the A's "Express to Local" notice had no map. maps.js `linkedChange(n)`: a notice whose text says another line is suspended ("[C] service is suspended"), where that line's own notice names this line too and this line's notice covers 90%+ of the suspended stretch, opens that line's map (`mapNotice` = `changeModel` or this; buttons in the notice strip, weekend card, Alerts tab and subway rows). The C map adds "[A] runs local here, stopping at these stations" while such a notice is in effect (`standIns`). Test in logic.test.js.
- **Tabs across the shared map (owner: "Could we link the no A between 168st and 207 map too? … have it zoom into the section it's not running. Maybe we could have options to select at the top to show each advisory since the map is shared"):** `mapGroup(id)` gathers the suspended line, the lines standing in for it, and every other mapped notice on those lines (this weekend: [C] No trains, [A] Running local, [A] Part closed); `mapTabsHtml` draws them as tabs above the key, the open one gold. Each tab opens that notice's own map, which already opens on its affected part (the A's 168-207 St stretch, with the shuttle buses), "Whole line" to see it all. A linked notice's tab shows its own heading over the shared map. Unrelated notices (the F) get no tabs.

## Deploying changes (cache busting)

GitHub Pages lets browsers keep files for 10 minutes. The board pages
(the sixteen listed below) load every script and the
stylesheet with `?v=<stamp>`; bump the stamp on all of them whenever anything
changes (this covers `board/*.js` too):
`V=$(date -u +%Y%m%d%H%M); sed -i -E "s#((board/)?[a-z-]+\.(js|css))\?v=[0-9]+#\1?v=$V#g" docs/index.html docs/gct.html docs/pabt.html docs/tsq.html docs/hsq.html docs/col.html docs/usq.html docs/jh.html docs/atl.html docs/can.html docs/w4.html docs/av8.html docs/av6.html docs/st23.html docs/fl.html docs/wtc.html docs/rock.html docs/lex53.html docs/lex59.html docs/e86.html docs/jay.html docs/bwj.html docs/jam.html docs/hlm.html docs/fdm.html docs/wds.html docs/stg.html docs/se.html docs/np.html docs/hb.html docs/jav.html docs/ci.html docs/yst.html docs/cf.html docs/fhs.html docs/ubs.html docs/mls.html docs/sis.html docs/csq.html docs/hub149.html docs/bhl.html docs/bed.html docs/fbc.html docs/kew.html docs/pkc.html docs/station.html docs/home.html docs/map.html docs/about.html`.
A new board page goes on this list, in the tests' board lists (tests/smoke.test.js, tests/airport.test.js, the split frame regex) and in docs/board/README.md.
Testing (owner, Dec 17, to cut usage): for a small change, run only the tests for the part that changed, then push; run the full suite (`npm test`, or `QUICK=1 node tests/run.js`) only for a big change, or once a day when anything was pushed that day. GitHub runs it too.
Worker changes deploy separately (Workers API with the saved token, or the
dashboard); the board's alerts now come through `/alerts/subway` and
`/alerts/lirr` on the Worker, refreshed every 20 s.

## PATH (updated 19 Nov)

- Timetable: `scripts/build-path-schedule.py` now reads PATH's own schedule
  pages (`/content/path/en/schedules-maps/weekday-schedules.model.json` and
  `weekend-schedules.model.json` on panynj.gov; only the "Saturday Schedule" /
  "Sunday Schedule" lists, not the old dated special weekends). The weekday
  timetable is effective 16 Nov 2026 and the pages give no end date. The old
  Trillium GTFS was a May 2025 copy and missed PATH's new weekend service
  (direct Journal Square trains 10 AM to 9 PM on weekends).
- Weekday from 33 St: last direct Journal Square 10:30 PM, via Hoboken from
  10:42 PM, last Hoboken 10:47 PM, first direct Journal Square 6:03 AM.
  Weekends: direct Journal Square 10:10 AM to 9:00 PM, Hoboken 10:15 AM to
  9:27 PM, via Hoboken otherwise.
- Display (owner-approved): option B (next scheduled times plus "About every N
  min"); tags beside the PATH heading (Weekend service, Late-night service); a
  countdown banner from one hour before the last direct Journal Square train;
  late at night "No direct Journal Square trains late nights. Trains run to
  Journal Square via Hoboken until <first direct>"; Late night pill on trains
  in that period. No morning banner. `pathDay`, `pathState`,
  `renderPathPattern` in `docs/app.js`.
- Live PATH (`/bin/portauthority/ridepath.json`) works again as of 19 Nov but
  sends no CORS header, so only `server.js` can use it.
  The GitHub Pages version can use it through a Cloudflare Worker relay
  (`worker/worker.js`, setup in `worker/README.md`): set its address in
  `docs/config.js` (`window.PENN_RELAY`). Deployed 17 Nov as `penn-board-relay` on the
  owner's Cloudflare account: https://penn-board-relay.pennstationboard.workers.dev
  (set in `docs/config.js`). Redeploy by uploading `worker/worker.js` (module
  syntax) via the dashboard or the Workers API; a Cloudflare API token for
  api.cloudflare.com is saved as a network secret on the `penn-board` cloud
  environment (expires; make a new one with the "Edit Cloudflare Workers"
  template if it has). The same Worker is the
  intended home for NJ Transit, with the login as a Worker secret.
- PATH alerts: the site uses `/bin/portauthority/alerts?agency=PATH&hours=8`
  (Everbridge). It returned [] for every query on 19 Nov and sends no CORS
  header; its item format is unknown, so it isn't wired in yet.

## How Amtrak's data behaves at Penn (observed 17-19 Nov)

Watched Amtraker (`api-v3.amtraker.com/v3/trains`) once a minute:
- Each train's data is 1 to 5.5 minutes old at any moment (`lastValTS`).
- The NYP `platform` (track) field is always empty: Amtrak tracks at Penn
  only come from NJ Transit's feed (server version with login).
- A through train shows NYP status `Station` 3 to 5 min after it arrives;
  the board therefore treats a through train whose arrival time has passed
  as boarding (departures only).
- A train ending at Penn never shows `Station`; the whole trip goes
  `Completed` a few minutes after arrival. The board shows it as Arrived for
  5 min instead of dropping it.
- A train starting at Penn (Keystone, Empire Service) is listed before its
  scheduled time, drops out of the data while delayed, and reappears only as
  `Departed` (Keystone 639 on 17 Nov: due 21:00, left 21:47). The board keeps
  such a train as "No update from Amtrak" for up to 45 min past its time.
- Other Amtrak track sources checked on 19 Nov, none usable: the Moynihan
  Train Hall website board (Cloudflare blocks automated requests and it isn't
  open to other sites); LIRR's `backend-unified.mylirr.org/solari/NYK` (the
  Penn board feed, LIRR trains only). NJ Transit's feed remains the only way.
- Departed Amtrak trains show for 5 min from when the board learns of it
  (others 3 min), never more than 4 min beyond that after the real departure.

## Subway late-night / daytime / weekend (built 19 Nov)

Owner decisions so far (see `design/switchover-tags-express-banner.png`):
- Tags beside the "Subway" heading: "Late-night service" (moon) and
  "Weekend service" (calendar), both shown together when both apply.
- Late-night trains carry a pill: moon + "Late night".
- Banners live inside each station box's Express section; 1 2 3 and A C E
  follow the same rules.
- Evening: NO countdown phase (owner removed it). The banner appears when the
  first late-night train sets off from its terminal (A leaves Inwood 22:08
  weekdays): "Late-night service has started on the A. The last express train
  leaves at 10:33 PM." It goes once the last express has left Penn; then the
  normal late-night layout.
- Implementation: `switches` in `docs/subway-data.json` (built by
  `scripts/build-subway-data.py`: nightStart, lastExpress, firstExpressStart,
  firstExpressPenn per station/line/direction/day, minutes after the service
  day's midnight); `switchState`, `renderSubwayTags` and the Express-section
  notes in `docs/app.js`. Holiday notices that name a Saturday/Sunday schedule
  switch the times used. Tested with a simulated clock at 9:30 PM, 10:15 PM,
  10:40 PM, 1:12 AM, 5:20 AM, 5:37 AM and Saturday 1 PM.
- Late nights: the Express heading stays with "No express trains late nights.
  A trains run local until 5:38 AM."
- Morning: no countdown banner. Express trains simply appear with their
  normal minute countdowns. A "Daytime service has started" banner shows only
  until the first express train reaches Penn; late-night trains still at Penn
  keep their pill.
- Times come from the MTA GTFS per line and day (weekday / Saturday / Sunday).
- Tags are specific: "Late-night service", "Weekend service", "Holiday
  service", "Severe weather service" (from MTA schedule/weather notices).
  See `design/service-tags.png`.
- The "Late-night service" tag shows only once no more daytime trains are
  due at Penn (after the last express has left), and is removed in the
  morning when the first daytime express train's countdown reaches "now" at
  Penn. (Owner, 19 Nov.)
- Banner wording once late nights have begun on the line: "Late-night service
  has started on the [line]. The last express train leaves at [time]."

## Service notices (18 Nov, owner chose option A)

- `docs/feeds.js`: MTA alert feeds (`camsys/subway-alerts.json` ~1 MB, read
  every 3 min and never forced; `camsys/lirr-alerts.json` every 2 min), both
  CORS-open. Active notices only (`active_period`, `display_before_active`).
  Subway: lines 1/2/3/A/C/E or stops 128/A28. LIRR: all. Amtrak: per-train
  `alerts` from Amtraker. `board().notices = { rail, subway }`; urgent types
  (delays, suspensions, severe weather...) sort first and turn the strip amber.
- Page: a collapsible strip above the train list (rail) and one at the top of
  the subway panel (subway); on phones each sits under its own tab. Closing a
  strip is remembered for the visit until the set of notices changes.
- No PATH notice source exists that the site can read (the Port Authority
  publishes PATH alerts on its app and social media only). NJ Transit notices
  will need the developer login (`extra.njtNotices` is the hook).
- Express/local subheadings no longer carry "fewer stops"/"every stop".

## Changes of 18 Nov (evening)

- Arrivals: stations an arriving train has passed are crossed off, with "next
  stop" in the summary. Amtrak: from its per-station status (`viaState`). LIRR:
  `backend-unified.mylirr.org/locations/{train_id}` (~9 KB, CORS open), fetched
  only while that train's stop list is open, every 20 s (`lirrProgress`).
- Every stop list ends with "Last stop: X" (Penn Station for arrivals, or the
  onward destination for an Amtrak through train).
- Amtrak through trains stay on arrivals ("At Penn, continues to X, leaves
  h:mm") until they leave Penn (`continuesTo`, `departsAt`).
- A delayed LIRR or Amtrak train with its track posted (or an Amtrak train at
  Penn) shows "Boarding" with "N min late" underneath. Final call starts 2 min
  before the estimated departure for delayed trains (`lateMin` >= 2), 1 min
  for on-time ones.
- Subway panel splits each direction into Express and Local, decided per train
  from its next stops after Penn (`serviceFromPenn` in `docs/feeds.js`), so
  night service and reroutes sort themselves. No diamond symbols (owner's
  request). LIRR/Amtrak/NJ Transit have no reliable express flag, so rail rows
  aren't labelled.

## Ordering by real departure (18 Nov)

- Rows are ordered by when each train is really expected to leave (`leaves`,
  delay included), departed rows by when they left (`visibleRows`), so a delayed
  train moves down the board. The feed-side sort uses the same key.
- LIRR's `time` is the SCHEDULED time (checked against `/locations` sched_time);
  `status.otp` is the delay in seconds (negative = late). Rows now carry
  `time` = scheduled + delay and `sched` = scheduled, so the expected time is
  the big one with "scheduled h:mm" underneath when 2+ minutes apart.
- Amtrak departures use the later of the estimate and the schedule (Amtrak
  estimates an early ARRIVAL at Penn, but trains don't leave before schedule).
- NJ Transit rows still display NJ Transit's scheduled time as-is but are
  placed by scheduled + SEC_LATE, so one can look out of order by clock time.

## Freshness rules (added 17 Nov)

- The page forces a fresh fetch of every feed just after each minute (and on
  tab focus), and waits for it; the 20 s poll in between may show cached data.
  `source()` in `docs/feeds.js` honours a forced read at most every 10 s, so many
  open pages can't multiply feed requests (matters for NJ Transit's daily cap).
- Departed trains (`departedAt`, `noteVanished`, `visibleRows`, `shownStatus` in
  `docs/app.js`): an LIRR, NJ Transit or Amtrak departure shows "Departed" and
  "left N min ago" for 3 minutes (owner's choice, 18 Nov), then comes off.
  Amtrak departs only on Amtrak's own report (`departsByFeed`): a late train
  whose estimate passes stays, marked "due", until reported gone or the estimate
  is 30 min stale. "Departed" comes from the feed
  where it says so (LIRR `stop_status: DEPARTED`; Amtrak station status
  `Departed`, kept for 10 min in `docs/feeds.js`), else from the clock using
  `leaves` (departure time plus any delay; NJ Transit `SEC_LATE`). A train that
  drops out of a feed within 3 min of its time is kept and shown as departed.
  Late trains count down to `leaves`; cancelled trains stay 5 min; arrivals
  5 min. Subway and PATH are untouched (they simply drop off). The owner chose
  this to avoid anyone thinking a gone train can still be caught. Note: for NJ
  Transit rows "Departed" replaces NJ Transit's own status text once the train
  is due out (a judgment call against the as-is clause; see chat history).
- When the data is over 90 s old no row keeps the green boarding highlight.

## What the owner wants

A single website showing everything leaving New York Penn Station: LIRR, NJ Transit
and Amtrak with track numbers and status (boarding, delayed, cancelled), plus subway
times. Arrival tracks are a nice-to-have. Their focus is "a unified NYP departure
board"; they may publish it publicly. An earlier attempt by another assistant never
worked and was not used.

## State of the project

Everything is in this folder. It is not in git and has never been deployed.

| File | What it is |
| --- | --- |
| `server.js` | Zero-dependency Node server (Node 18+). Fetches each feed, normalises it, serves `/api/board` and the static page. |
| `public/index.html`, `style.css`, `app.js` | The page. Polls `/api/board` every 20 s. No build step, no framework. |
| `README.md` | How to run, how to add the NJ Transit login, data sources. |
| `screenshot.png` | Desktop screenshot from before the PATH panel was added. |

Run: `node server.js`, open http://localhost:3000.
In a Claude cloud container, Node's fetch ignores the proxy unless you run
`NODE_USE_ENV_PROXY=1 node server.js`.

### Verified against live data

- **LIRR** (MTA TrainTime, `backend-unified.mylirr.org/arrivals/NYK`, needs header
  `accept-version: 3.0`): departures and arrivals, posted track, usual track
  (`sched_track`, shown greyed and labelled "usual"), status.
- **Amtrak** (Amtraker community feed, `api-v3.amtraker.com/v3/trains`): departures
  and arrivals, delay, scheduled time. The `platform` field is usually empty and
  fills in shortly before departure.
- **Subway** (MTA GTFS-realtime, feeds `nyct%2Fgtfs` and `nyct%2Fgtfs-ace`): 1/2/3
  (stop `128`) and A/C/E (stop `A28`). Decoded by a small hand-written protobuf
  reader in `server.js`; no library.
- Page checked with Playwright at desktop and iPhone sizes: no console errors, no
  horizontal overflow.

### Written but never run against real data

- **NJ Transit** (`raildata.njtransit.com/api/TrainData/getToken` and
  `getTrainSchedule`, station `NY`). Needs `NJT_USERNAME` / `NJT_PASSWORD` env vars
  from a free developer account. The owner was reading the developer terms and had
  not confirmed they have a login. Field names (`ITEMS`, `SCHED_DEP_DATE`, `TRACK`,
  `STATUS`, `SEC_LATE`, `TRAIN_ID`, `LINE`, `LINEABBREVIATION`, `DESTINATION`,
  `STOPS`) are from memory of the API docs: expect to fix details on first run.
  Assumptions to check: Amtrak rows are identified by line name or a `TRAIN_ID`
  starting with `A` followed by digits, and are merged into the Amtraker rows by
  train number to supply tracks. The token is cached in `.njt-token.json` because
  NJ Transit limits token requests per day.
- **PATH** (`www.panynj.gov/bin/portauthority/ridepath.json`, station `33S`). The
  feed answered `{"results":[]}` on every check that evening, although PATH runs
  all night. `parsePath` was tested only against a hand-written sample. First job:
  check the feed in the daytime. If still empty, treat it as retired and find
  another source; the agreed fallback is PATH's published timetable, labelled as
  scheduled and not live.

## Decisions already made (do not reopen without asking)

- **Server-side aggregation.** Required: the NJ Transit login must stay off the
  browser, and NJ Transit's terms forbid apps where visitors pull from its servers
  directly. Redistribution from your own server is explicitly allowed.
- **NJ Transit terms compliance** (owner asked for these): NJ Transit status,
  destination and scheduled time are shown verbatim, only the row colour is derived;
  footer disclaims accuracy and affiliation and says data is redistributed from this
  server; a "may not be real time" notice appears after 60 s without an update.
  Polling is capped at one NJ Transit request per 30 s (about 2,900 a day; the
  limit is 100,000).
- **No mock or sample data on the page.** A feed that is missing says so.
- **No scraping NJ Transit's public DepartureVision site or reusing its embedded
  credentials.** That was attempted once and blocked; use the developer account.
- **Design:** Pennsylvania Railroad palette (Brunswick green ground, Tuscan red
  masthead, gold-leaf track plates, ivory text), Archivo (using its width axis)
  for everything except the masthead, which the owner chose on 18 Nov from five
  options (`design/`): option D, "Penn Station" in Limelight with "departures"
  in light Archivo and a triple gold rule. The gold track plate is the one loud element; it flips once when a
  track is newly posted. Subway and PATH are side panels, not rows in the rail list,
  because they would flood it. On phones they become a third tab.
- **PATH is included with an explicit note** that it is not in Penn Station (33 St
  station, one block east on Sixth Avenue, own fare).

## Next steps, in order

1. Daytime check of the PATH feed (see above).
2. When the owner has an NJ Transit login: run with it, fix the adapter against the
   real response, confirm Amtrak tracks merge correctly.
3. **Disruption alternatives** (owner wants this; needs step 2 first). When several
   upcoming NJ Transit trains are cancelled or badly late (suggested start: 3 of the
   next 8 cancelled or 20+ min late) or an NJ Transit alert is posted, show a banner
   with ways out of New York: PATH to Hoboken then NJ Transit from Hoboken Terminal;
   PATH to Newark Penn via Journal Square then NEC / Coast / Raritan Valley; NJ
   Transit buses from the bus terminal if that feed works. Include next NJ Transit
   departures from Hoboken and Newark Penn (same API, other station codes) and quote
   any cross-honouring alert text verbatim. Thresholds are the owner's call.
4. Ideas discussed, not committed: service alerts (MTA and NJ Transit feeds); Herald
   Square subway lines grouped with PATH as "one block east"; a destination filter
   ("every way to Newark"); 7 train at Hudson Yards; M34 buses (needs a free MTA key);
   Citi Bike docks. A Port Authority Bus Terminal page was judged only partly
   feasible (NJ Transit buses only, and only if the bus feed carries gate numbers);
   the owner's priority is Penn Station.
5. Hosting, if they decide to publish: any Node host (Render, Railway, Fly.io) with
   the two NJ Transit env vars. Not started.

## Known rough edges

- LIRR station and branch names are a hard-coded code-to-name table in `server.js`;
  an unknown code shows as the raw code.
- Subway destinations come from a hard-coded table of terminal stop IDs; an unlisted
  terminal falls back to "Uptown" / "Downtown".
- LIRR `otp` is assumed to be seconds, negative meaning late.
- Amtrak rows only exist once Amtraker lists the train, so departures many hours out
  may be missing.
- NJ Transit publishes departures only; there are no NJ Transit arrivals.

## Environment notes

The owner's Default cloud environment had these hosts added for this project:
`api-endpoint.mta.info`, `backend-unified.mylirr.org`, `api-v3.amtraker.com`,
`www.njtransit.com`, `dv.njtransit.com`, `raildata.njtransit.com`, `www.panynj.gov`.
`www.njtransit.com` and `dv.njtransit.com` are no longer needed by the code.

## Late-night subway fixes (Nov 18, 2026)
- Trains that end at Penn (the 3 downtown late nights) are skipped in `docs/feeds.js`.
- `subway-data.json` now has `nightGaps` (built by `scripts/build-subway-data.py`): the C (both ways) and the 3 downtown have no trains from Penn late nights. The board shows "No C trains until T. For downtown service, use the A or E." in that line's usual section (the 3: "No 3 trains downtown until T. Use the 1 or 2."). The alternatives are the station's other lines still running that way.
- Late nights the 3 still runs express uptown from Penn, so the uptown 2 note says "2 trains run local late nights, until T." instead of "No express trains".

## Service-change map (Nov 18, 2026)
Subway notices that close or reroute part of a line ("Planned - Part Suspended",
"Suspended", "Reroute") get a **See map** button in the notices strip; a
"Rerouted, see map" train row opens the same map when a notice covers that line.
- **View 1, the whole line:** the line's own track (from `docs/subway-shapes.json`,
  built by `scripts/build-subway-data.py`), grey and dashed between the stations
  the notice names (both ends named = closed), live rerouted trains drawn in the
  line's colour, labels for Penn, the line's ends and where it stops/restarts.
- **View 2, "How to get around this":** read from the notice's own text
  (`readAlternatives` in `docs/app.js`): transfer stations ("Name | [A][N]", or a
  "Transfer stations:" list), shuttle buses ("... between X and Y, stopping at
  ..."), and lines the MTA says to take/consider/use. Those lines are drawn only
  near the closed part. Stations listed under the map zoom in when tapped, each
  with Google/Apple Maps transit directions (from the person's location). The
  MTA's full text is always shown underneath, plus "Live directions from Penn".
- Nothing is invented: what can't be read from the notice isn't drawn. On 18 Nov,
  50 of 51 system-wide route-change notices got view 1, and 36 a drawn view 2
  (the rest show the MTA's text only).
- The relay now passes subway notices' full text (`description_text`); about 30 KB.
- Map: Leaflet + OpenStreetMap tiles, made pale in CSS (`.cm-tiles`); labels are
  placed to avoid overlaps (`placeLabels`) and re-placed on zoom.

## Fixes (Nov 18, 2026, afternoon)
- Subway rows: one row per destination (`route|dir|svc|last stop`), so a line
  with two destinations during a service change no longer flips between them.
- Rerouted-train map note names the line borrowed: "running via the A line from
  59 St-Columbus Circle to Inwood-207 St" (the line normally serving most of the
  unusual stops).
- Late-night pill is per train and per line (`lateNightTrain`): subway-data.json
  "night" holds, per line/direction/day, when that line starts running 15+ min
  apart in the evening ("from") and when trains come closer again in the
  morning ("to"), from the MTA timetable. Pills drop off line by line.
  Like PATH, the pill goes by which scheduled trip each live train is:
  "trips" lists every night trip's id (the 6-digit scheduled start that begins
  the MTA's live trip_id, e.g. "033750" of "033750_1..N03R"), so a late night
  train keeps its pill until it leaves.
- PATH pills: per line (Journal Square incl. via Hoboken; Hoboken) from PATH's
  timetable, trains 16+ min apart = night (`pathNightWindow`); a live train is
  matched to its scheduled departure (within 8 min). Weekday JSQ: 10:58 PM to
  6:03 AM; Hoboken has no night trains, so never a pill.
- "Daytime service has started on the C/3" banners: `nightGaps` now has
  `firstStart` (first morning train leaves its terminal); the banner shows from
  then until a train of that line shows "now" at Penn (or 30 min after due).
- Departed is never assumed from the clock (owner's rule). It comes from the
  feed's report (Amtrak), or from the train dropping out of its feed as it's due
  (LIRR: watched 18 Nov, its Penn feed never says DEPARTED and drops a train
  ~30 s after it really leaves; NJ Transit likewise). A boarding train still
  listed past its time stays on Final call until it drops out; one still listed
  30 min past its time is dropped quietly (`LISTED_PAST_S`).
- The greyed "usual" LIRR track is LIRR's own `sched_track` (scheduled track);
  the posted `track` replaces it.
- Late nights a line not running either way (the C) says "No C trains until T. Use the A or E." with no direction.
- C and downtown 3: in the hour before their last train, a banner counts down
  ("The last downtown 3 train leaves at 10:24 PM, in 14 min.").
- PATH's late-night banner ends when the night's last via-Hoboken train has
  left (`lastNight` in the timetable), or sooner if live PATH data has no
  via-Hoboken trains left in the last hour of night service.
- Subway notices: station, boarding-change and elevator notices show only if
  they name a Penn station (128/A28). Skipped-stop notices show only if a live
  train leaving Penn in that direction calls at a skipped station
  (`reachableFromPenn`, using the notice's per-stop direction_id: 0 uptown,
  1 downtown); kept if that line/direction has no trains listed. Suspensions,
  reroutes and delays on Penn lines always show.

## Flip board style and phone Alerts tab (Nov 18, 2026)
- "Board style: Standard | Flip board" switch above the footer (owner chose
  style B: dark green tiles, ivory/gold letters; masthead and clock on the red
  masthead as red tiles with gold letters). Choice kept in localStorage
  `boardStyle`. Flip mode turns the masthead, clock (hh:mm and AM/PM; no seconds in flip mode;
  stay plain) and each train's time, destination, status and track into tiles.
  `flipText(key, text)` draws tiles showing the field's previous text
  (`flipShown`), and `runFlips(root)` turns changed tiles after each redraw.
  Flips even with Reduce Motion on (owner's choice). At final call the track
  tiles flip over and turn red (`flipLook`). Subway and PATH panels stay standard.
- Phones (≤960px): an "Alerts" tab with a count; notices grouped Trains at
  Penn / Subway / PATH (`renderAlertsTab`). The notice strips are hidden on
  phones; computers keep them.
- Flip performance: flips are queued a few rows at a time (`FLIP_ROWS_AT_ONCE`,
  `flipQueue`); off-screen rows get their new text without animating; rows are
  measured (not tiles) so off-screen rows aren't laid out (`content-visibility:
  auto` on flip rows); only rows whose markup changed are replaced
  (`patchRows`); flaps animate transform only. On a 4x-slowed phone the worst
  freeze on a tab switch went from ~1150 ms to ~120 ms.
- Tapping "Penn Station" in the masthead reloads the page.
- Flip animation engine (rewritten for smoothness): each tile has permanent
  halves and two flat flaps (`.ft` old upper half folds down with scaleY,
  `.fb` new lower half unfolds); one requestAnimationFrame loop
  (`flapFrame`) moves every flap; flaps chain back to back (150 ms each).
  No 3D, no WAAPI, no elements created mid-flip: a trace showed layer
  rebuilding ("Layerize") was most of the cost before. Tiles use
  `contain: layout paint style`. On a 4x-slowed phone, stutters (>34 ms
  frames) in a 40-field change went from 15 to 1.
- **Dec 15 (owner: "The flip board animation is a little choppy"):**
  - Flips were cut short. `patchRows` compared each row's markup with the
    tiles in it, and the tiles show what a field showed before, which changes
    the moment it starts turning (`flipShown`). So the next redraw (every
    10 s, after each refresh, at each minute, when other data came in) took
    every row still turning, or waiting its turn, for a changed one and
    rebuilt it, and its tiles jumped to the end. Measured on Penn's Arrivals
    (CPU 4x slower): 106 rows rebuilt mid-flip in 9 s; now only the tab's
    own. Rows now compare by what each field is to show (`flipSig`:
    `flipText` writes the text alone), and a row rebuilt for anything else
    (the minutes left, a note) takes over the tiles of each field still
    turning to the same text in the same colour.
  - The flaps: 200 ms each (was 150: four or five frames a half at 60 a
    second, which read as a flicker), at most two a tile (was three:
    starting a flap is what costs, and the board settles about as fast), and
    each darkens toward the hinge (`--sh`, `FLAP_SHADE`). A controlled flip
    (every destination on screen at once), CPU 2x slower: 95% of frames
    within 16.8 ms (before, 33.3); 4x: frames over 34 ms down from a median
    of 11 to 1.
  - Test: logic "Flip board: a redraw while a destination turns over …"
    (on the code before, the row is rebuilt and the flip cut short).
- Subway rows: a line's trains to its main last stops (10%+ of its trips) share one
  row (`mergeScheduled`, subway-data.json "terminals"), named by the next
  train's last stop; the name slides to the next one when it changes
  (`destName`, `.dname.changing`). A last stop not in the timetable (service
  change) keeps its own row. The weekday rush-hour A to Rockaway Park shares
  the A's row too (`SHARE_ROW` in the build script); Euclid Av A trips stay separate.
- Trial (owner, Nov 18): a shared row with trains to more than one end (the A
  downtown) takes turns every 8 s (`ROTATE_MS`), showing each end's own next
  trains; each cycle starts with the end whose train comes first and restarts
  whenever that order changes (`turnCycles`); name and times slide together. Euclid Av A
  trips keep their own row. While its next train is "now" the row stops
  turning and lists every A train's time (named by the "now" train).
- Owner adopted the turning row for every subway line (Nov 18): all of a
  line's trains in one direction and service (express/local) share one row
  whatever their last stop (main ends, short trips, service changes), taking
  turns every 8 s when they go to more than one place, soonest first, and
  stopping on all times while a train is "now". Express and local stay in
  their own sections. subway-data.json "terminals" (and SHARE_ROW in the build
  script) are no longer used for this; kept in case per-destination rows return.

## NJ Transit (approved Nov 18, 2026)
- Owner's RailData login is stored as Worker secrets NJT_USERNAME / NJT_PASSWORD
  on penn-board-relay (redeploy with metadata `keep_bindings: ["secret_text"]`
  so the secrets survive). Worker route `GET /njt` gets a token (kept in memory
  and the Cache API for 23 h), then getTrainSchedule (station NY) and
  getStationMSG, cached 30 s. API docs: raildata.njtransit.com/swagger/index.html.
- Working since Nov 18: the owner's account exists only on NJ Transit's TEST
  server (testraildata.njtransit.com; the main server says "Missing user
  account."), which serves live data. The relay tries the main server, then
  the test one, and keeps the token with the server that issued it (a token
  only works there). Swap order/remove the test host once NJ Transit moves the
  account to production.
- The page reads `${PENN_RELAY}/njt` (`relayNjt` in docs/feeds.js);
  `parseNjt` / `njtNotices` are shared with server.js. NJ Transit's agreement
  requires data "as-is": destinations and line names are shown exactly as
  sent ("Trenton -SEC", "Northeast Corrdr Line"); only "&#9992" is rendered
  as ✈. Footer says the data "may not be real-time" (required when latency
  can exceed 1 min). Agreement also: data only from our own server (relay ✓),
  no implying NJT licence or accuracy, max 100,000 requests/day (relay: ~2
  calls per 30 s per Cloudflare location), and "not to be relied on for any
  commercial purposes" (owner asked about ads: ask passcomm@njtransit.com first). Blank NJT status shows
  "On time" or "N min late"; NJT's own status text is shown as-is. NJT's list
  includes Amtrak trains (ids "A2127") with tracks, merged into Amtrak rows.
- Nov 18 check: on the TEST server none of getTrainSchedule, getTrainSchedule19Rec or getStationSchedule carry tracks or statuses (0 of 19 / 474 trains). Production access is needed for tracks.
- "Final call" is now worded "All aboard" on every railroad (owner, Nov 18), matching NJ Transit.
- NJ Transit's RailData guide (V2.1): registration emails SEPARATE Test and
  Production credentials. Worker secrets: NJT_USERNAME/NJT_PASSWORD = test,
  NJT_PROD_USERNAME/NJT_PROD_PASSWORD = production (preferred when set; only
  production has tracks/statuses). getToken + isValidToken: 10 calls a day in
  total, so tokens are cached 23 h per setup (`njt-token-prod` / `-test`).
  Data calls: 40,000 a day.
- raildata.njt.gov (address in the portal's newer docs) didn't resolve on Nov 18 (Cloudflare 1016); kept first in NJT_HOSTS so it's used if it goes live. /njt-server reports which host the relay uses.
- Relay hardening (Nov 18 evening): NJ Transit token shared across all
  Cloudflare locations in Workers KV (namespace "penn-board-relay-njt",
  binding NJT_KV; keys token-test / token-prod, 23 h). When NJ Transit says
  the day's sign-ins are used up, `signin-blocked` stops further tries until
  NY midnight. Only an "Invalid token" error triggers a new sign-in. `/njt`
  keeps the last good copy 6 h and serves it marked `STALE: {since, reason}`
  instead of a 502; the page then says "NJ Transit times are from N min ago".
  Deploy metadata must include the KV binding and keep_bindings secret_text.
- Subway slides: renderSubway waits until a destination slide (1 s, SLIDE_MS) has finished before redrawing, so data/tick redraws no longer cut slides short.
- Subway: if any train in a line/direction/service is rerouted, that line's destinations stop turning and get separate still rows (so the rerouted one shows 'Rerouted, see map').
- PATH alerts (Nov 18): relay /path-alerts (Port Authority's alerts?agency=PATH&hours=8, a list of messages per incident 'ebid' with state Open/Closed). The board shows each open incident's latest message (time stamp removed) in a 'PATH alerts' strip above PATH times and in the phone Alerts tab.
- subway-data.json: if it fails to load it's retried every 20 s (was: never, leaving raw '[1]' text and grey 'S' badges). Notice text shows a line's name instead of '[1]' until line colours load.

## LIRR service-change map (Nov 19, 2026)
- docs/lirr-data.json (scripts/build-lirr-data.py, from the MTA's gtfslirr.zip):
  branches (name, colour, stations), stations (ids = stop_id in LIRR notices),
  simplified track paths; Penn = stop 237.
- LIRR notices of type stops skipped / substitute buses / suspended / reroute /
  single track / service change get "See map" (`lirrModel`, `openLirrChange`,
  `drawLirrChange` in docs/app.js, same dialog as the subway map). View 1: the
  branch in its colour, other LIRR lines thin grey, affected stations ringed
  red ("Skipped" / "Buses" / "No trains"); for buses or suspensions the stretch
  between affected stations is dotted / dashed. View 2 (when the notice has
  text before "What's happening?"): the MTA's text, affected stations to tap
  and zoom, Google/Apple Maps directions.
- Preview mode: add #preview to the address to list the next week's planned LIRR and subway work that has a map, labelled 'Upcoming planned work' (relay /alerts/{feed}?ahead=168).
- LIRR map: station cards and the tapped station's map label list the branches calling there as coloured chips (lirrBranchesAt; City Terminal Zone left out). Other LIRR branches are drawn in their own colours (thin, lighter).
- Subway map view 2: detour lines are trimmed by segment (any stretch touching the area is kept, ends included), not by point; the 1's track data has one straight stretch 157 St-Dyckman St with no points inside, which used to vanish.
- Reroute notices: readVia() reads '[C] runs via the [F] from X to Y and via the [D] to Z'; the map draws the line in its colour over those tracks, with its badge beside each borrowed station (zoom 13-14), a 'C via F D' tag further out, and station names listing it closer in.
- Reroute maps draw the rerouted line and the line it borrows side by side on the shared stretch (offsetLine, redrawn on zoom), like a subway-map trunk.
- Subway map: a 'Suspended' (not 'Part Suspended') notice draws the whole line as closed (whole: true); notices may list only the stations the line serves at that time (overnight 3: 34 St-148 St).

## PATH maps, NJ Transit fallback guides, delay options (Nov 19, 2026)
- PATH alerts get "See map" (`pathModel`, `openPathIssue`, `drawPathMap` in
  docs/app.js). PATH's network is built in (PATH_STATIONS / PATH_LINES, drawn
  station to station, lines side by side). Each sentence of the alert sets the
  lines it names ("JSQ-33 delayed" -> delays, "NWK-WTC ... running" -> running,
  "suspended" -> no trains); a station named in the first sentence of an
  elevator/escalator/closed alert is ringed red.
- NJ Transit disruption guides (`NJT_GUIDES`, `openGuide`): "To Newark Penn by
  PATH" (33 St -> Journal Square -> Newark; or E to WTC then Newark train) and
  "To Hoboken by PATH", with live PATH times, cross-honoring caveat and NJT's
  own notices as sent. A purple banner (#njt-alt, and top of the phone Alerts
  tab) offers them when `njtDisrupted()`: 3+ NJT cancellations in the next 75
  min, or 3+ trains 15+ min late making up 40%+ of them, or an NJT notice about
  a suspension / major delays / cross-honoring at Penn. Always in #preview.
- Delay notices under the trains they affect (`rowNotices`, `rowAlertHtml`):
  LIRR by branch (notice route id = lirr-data route), NJT by train number
  ("#6671") or line words (NEC, Morris & Essex...). Subway delay notices show
  under that line's rows. "Other options" (`openOptions`, `openSubwayOptions`):
  other trains on the board (next 3 h, not under a notice) stopping at the
  same stations, grouped by line; LIRR also lists branches serving those
  stations by timetable; NJT also links the PATH guides; subway lists other
  lines from the same platform sharing stations.
- Trial (owner, Nov 19): subway 'Rows with more than one destination: Take turns | All destinations' switch under the subway panel (localStorage subwayStyle). Option B (optionBRow): a still list, one line per destination with its next 3 times, ordered by next train (owner removed the switching and animation).
- Other options only for delay notices (isDelayNotice): a notice saying trains run express/local or are rerouted (even typed 'Delays') gets none. Subway delay notices starting 'Downtown'/'Uptown' apply to that direction only.
- 'Some C trains running express' notices: no note on express trains; a note with Other options (local-stopping lines only) goes under that line's local service, or in its Local section if no local train is listed (switchNoteHtml). Direction from 'uptown'/'downtown' anywhere in the first sentence (dirMatch).
- Notes on individual trains (delays, express changes, reroute rows' maps) only for notices in effect now (parseAlerts' activeNow; not shown-early notices, not #preview). LIRR row branch names map to MTA route ids via LIRR_ALIASES (Huntington = Port Jefferson Branch in the MTA's data).
- NJ Transit notices: `njtActiveNow` reads the dates in the text ("Saturday,
  November 21", "Beginning on Monday, November 23", "through Friday, November
  20"); if every date is still to come the notice isn't put on trains (it stays
  in the notices). Undated messages count as happening now.
- Last NJ Transit trains of the night: relay `/njt-day` (getStationSchedule,
  station NY, NJTOnly; cached 1 h) -> the page (`loadNjtLast`, every 30 min)
  finds, per line and overall, the last departure before a 2 h+ break that
  runs past 3 AM, and the first after it (tomorrow's estimated from this
  morning's when it's the same kind of day). Matched by train number, the row
  gets a banner: "Last Morristown Line train from Penn until 5:58 AM." /
  "Last NJ Transit train from Penn until 4:28 AM." (or "tonight" if unknown).
- Late-night pill also on local A/2 trains (localNight): judged by the train's own Penn time, from when the first late-night local sets off (switches nightStart, e.g. 10:08 PM downtown A) until the first daytime express reaches Penn.
- Late-night banners use the live train that matches the timetable's last train
  (`liveLast`: same line/direction[/service], within 15 min of the scheduled
  time) for "leaves at h:mm, in N min", so they agree with the rows; the 2/A
  "Late-night service has started" banner now counts down too. Two or more
  night banners in one section merge into one box (`mergeNightBanners`), one
  line each. Option B rows give each destination its own late-night pill.
- Last-train banners use live times: subway liveLast takes the latest live train from 10 min before to 60 min after the timetable time (liveLastOnly keeps the countdown up while a late last train hasn't left); PATH countdown uses livePathLast/livePathFirstVia and stays up while a late last direct JSQ train is still to come.
- Subway and PATH trouble shows as pills on rows (warnPill: Delays / Some trains skip stops / Rerouted / Suspended), not boxes under them. PATH pills come from pathModel states (Hoboken = HOB-33, Journal Square = JSQ-33, via Hoboken = both). 'Other options' for subway delay/express-switch notices is a button on the notice (strip and Alerts tab, data-nopt -> openNoticeOptions), beside See map. A rerouted row opens a map itself only when no notice covers it. Rail rows (LIRR/NJT/Amtrak) keep their row-alert boxes.
- Delays pill comes off on-time trains: subway matches each live train's trip code to docs/subway-times.json (scheduled minute at Penn per station/line/dir/day, built by build-subway-data.py) and drops the pill when it's no more than ON_TIME_S (3 min) behind; trains with no timetable match keep it. PATH drops it when the next live train leaves within 2 min of a scheduled departure to the same place (path-schedule.json). 'Suspended' and 'Some trains skip stops' pills stay.
- Subway 'Late night' pills are links (SUB_LATE_PILL) to the MTA late-night subway diagram page, mta.info/map/5336, in a new tab. PATH pills and pills inside a rerouted (button) row stay plain.
- Late-night pill (owner, Nov 19, final): back to the original rules. A and 2 local trains from their switch to local (localNight); any line once its trains are 15+ min apart at night (night_window, NIGHT_HEADWAY). The 12-min/after-last-express rule and the 3 cut-back rule were tried and dropped.
- The 3 uptown also has a pattern rule (cutbackNight): once the last downtown 3 has left Penn for the night (nightGaps 128/3/S 'after', weekdays 10:24 PM), uptown 3 trains get the pill until downtown trains restart (or the 15-min rule ends it later in the morning).
- Suspension notices (suspensionNote in app.js): a subway notice whose type says Suspended, naming a Penn line and that Penn station, in effect now or within 4 h. Before it starts: 'The last uptown 3 train leaves at {live time}... Then no 3 trains until {end}. use the 2.' (comma, one sentence; the line comes from the advisory text; its details stay in the notice). During: 'No uptown 3 trains until {end}. Use the 2.'. A direction already off by the timetable keeps its usual message. feeds.js parseAlerts now keeps each notice's periods.
- Lines named in subway sentences (banners, 'No C trains... Use the A or E', options sheet) show as their badge at text size: lineName(route) = bulletHtml(route, 'inl'), styled .bullet.inl.
- NJ Transit production (raildata.njtransit.com) accepted the main login on Nov 19, 2026 (checked with a one-off route, since removed). The relay now serves production data: tracks and NJ Transit's own statuses (BOARDING, CANCELLED...), shown as-is. raildata.njt.gov still doesn't resolve (Cloudflare 1016).
- Railroad train delay notices (rowAlertHtml) are collapsed to one line ('⚠ Delays up to 45 min', rowAlertSummary) that opens to NJ Transit's/MTA's own words and Other options; opened ones stay open across refreshes (openRowAlerts). A notice sent twice (short and long) shows once.
- Penn suspensions (pennSuspension in app.js): an in-effect railroad notice saying service into/out of (to/from, at) Penn is suspended shows that railroad's trains as 'Held' (red, 'service suspended at Penn' under it) in departures and arrivals; NJ Transit's own status text is kept. A train past its time by 2+ min with only the board's own status ('On time'/'N min late') shows 'Delayed'. LIRR trains with no branch from LIRR show 'LIRR' (not 'undefined Branch').
- LIRR disruption banner (lirrAltHtml, blue, above NJ Transit's): when LIRR service into/out of Penn is suspended (pennSuspension) or most of the next hour's LIRR trains are badly late. Two guides (LIRR_GUIDES/openLirrGuide): LIRR from Grand Central Madison, and the Queens-bound E to Sutphin Blvd for Jamaica (with the next live E times). Banners follow the railroad filter. The NJ Transit banner now says delayed / cancelled / both from what its trains show.
- LIRR banner and guides carry the MTA's own advice from the Penn notice's description (lirrAdvice: diversions to Grand Central, which subway lines take LIRR fares; branch train lists and 'click here' dropped) plus a link to the MTA's standing travel-alternatives map for Penn suspensions (MTA_LIRR_ALT_MAP, mta.info/image/186211, linked not copied; always shown with the LIRR banner and guides). Guides: Grand Central Madison, the 7 to Woodside, the E to Forest Hills/Kew Gardens/Jamaica.
- Guide wording (owner): short but detailed. LIRR and NJ Transit guide steps trimmed, lines shown as badges ([7], [E] in step text via noticeText); guide buttons use short names. External-link arrows use the text form (↗ + U+FE0E) so iPhones don't draw an emoji.
- Trains that won't run to/from Penn (applyTripChanges, tripChangeFor, matchLirrArrivals): LIRR's alert text names them ('The 10:20pm train from Penn Station to Huntington will originate at Jamaica at 10:42pm', '... is canceled at Jamaica', '... diverted to Grand Central'); feeds.js keeps those lines as n.trips (merged across branch alerts). Departures match by Penn time + destination; arrivals by the train's start time, looked up once per candidate from LIRR's locations API. NJ Transit messages match by train number ('#3880 ... canceled / will originate at Newark'). Matched trains are crossed off (tone 'stop') with 'Starts at Jamaica 10:42' / 'Ends at Jamaica' / 'To Grand Central' / 'Cancelled'; NJ Transit's own status text stays, with ours under it. A train that drops out of its feed because of such a change goes to cancelledGone, never 'Departed'.
- NJ Transit arrivals: the relay also reads NJ Transit's Secaucus board (getTrainSchedule SE, every 30 s) and, for trains that skip Secaucus, the Newark Penn (NP) and Newark Broad St (ND) boards (every 2 min, newarkBoards), merged by train number with Secaucus first and sends ARRIVALS: trains to New York with their stops. It remembers trains past Secaucus (Cache API, per location) until 10 min after their New York time. parseNjtArrivals uses the New York stop's DEP_TIME (scheduled) and TIME (expected); 'Arrived' only when NJ Transit marks the New York stop DEPARTED. Track at New York isn't in this data.
- Delayed (past-due) and Held trains aren't dimmed (no 'gone' class); their time column says 'due'. Departures never dim by the clock (only 'Departed' rows fade); an All aboard train past its time says 'due' instead of 'under 1 min'. Arrivals past their time still fade.
- NJ Transit arrivals past Secaucus/Newark are followed with getTrainStopList (per train, cached 45 s) so a train held on the way in keeps updating; the relay keeps it until NJ Transit marks the New York stop DEPARTED (then 10 more min), or 3 h past its time. On the board such a train (awaiting) stays listed past its expected time, showing 'Delayed' and 'due', until it's marked arrived.
- NJ Transit 'DEPARTED' more than 5 min before a train's time (seen: 6299, 45 min early) is set aside in parseNjt and the board's own status shown. NJ Transit departure stop lists no longer include New York Penn itself.
- Trial toggle 'Delay pills' in the subway panel (localStorage subwayLatePills): 'With advisories' (default: pill only with an MTA delay advisory, off for trains confirmed on time) or 'All late trains' (also a '7 min late' pill on any train LATE_PILL_MIN = 5+ min behind its timetable at Penn, no advisory needed). Applies to PATH too: pathLateBy measures a live train from the latest scheduled 33 St departure at or before it (trains start at 33 St and don't leave early).
- Subway reroute check (unusualStops) treats another platform of a station the line serves (same name and place, e.g. 145 St lower level D13 for a C ending there) as a normal stop, so such a train isn't 'rerouted'. Reroute note says 'via the B line at X' for a single station. The reroute map names Penn and the last stop always, other stations only at zoom 14+ (.show-names).
- Subway and PATH heading tags: Late-night service or Weekend service, never both (late night wins); Holiday and Severe weather tags still show with either.
- Cancelled trains keep full colour (struck through) until their last 30 s on the board, then fade. Board style toggle hidden on the phone Subway/PATH tab. Subway toggles (rows with more than one destination, delay pills) render into #sub-toggles under PATH.
- isSwitchNotice no longer matches 'Express to Local' notices (an express line making extra local stops), which had put 'Some trains skip stops' on the A.
- Nov 23 build (owner-approved):
  - Pills open a dropdown (dropPill/pills in app.js; openDrops keeps them open across refreshes): the railroad's own sentence, its end time ("until Mon 5:00 AM") and "See full alert", which jumps to that notice on the Alerts tab (phones) or in the notice strip (computers), highlighted. Used for subway, PATH and railroad rows (railroad rows' old collapsible alert line is now a pill; "Other options" is inside the dropdown).
  - Pill wording is the railroads' own: MTA types (Delays, Reroute, Express to local, Stops skipped, Reduced service, or the switch notice's type such as "Local to express"); LIRR types ("Some delays", "Boarding change"); NJ Transit keeps "Delays up to 45 min" (it sends no type). "Reduced service" and "Express to local" are blue-grey (info), the rest amber.
  - LIRR "Boarding change" notices put a pill on trains that stop at the named station (e.g. Forest Hills).
  - A line rerouted or suspended away from the station (lineAwayNote): "No C trains at 34 St-Penn Station until Mon 5:00 AM, use the A." Subway messages name the station the MTA way ("34 St-Penn Station").
  - Alternatives by destination (directionAlts, owner Nov 23): a line at the station counts if it takes you at least 70% (ALT_REACH) of the way, on the map, toward the missing line's main last stop(s) before the two part (stations within 400 m count as one); none if nothing goes there. The MTA notice's own named lines win. Uptown C: A; downtown C: A; uptown E: none; downtown E: A or C; downtown 3: 2; uptown 1 and 2: none. Used for overnight gaps, suspensions and lines away.
- Holidays (subwayHoliday/subSched): New Year's Day, Memorial Day, July 4, Labor Day, Thanksgiving and Christmas run the subway's Sunday timetable for late-night rules, switches, gaps and on-time checks, including the overnight after (an MTA notice naming a schedule still wins); the Holiday service tag shows on those days. PATH keeps its own timetable by the real day.
- Fastest-route guidance (owner, Nov 24): scripts/build-subway-guide.py reads the MTA timetable and writes docs/subway-guide.json: for each Penn line and direction, the fastest plans (day 6 AM-9 PM and night midnight-5 AM) to a reference stop where that line goes (HUBS), using other lines from the station: direct, or one change inside the subway (MTA transfers.txt times, no street walks), time = rides + transfer + half the second line's gap; the missing line is never used. Arriving anywhere in the reference stop's station counts. Rebuild with the subway timetable: `python3 scripts/build-subway-guide.py gtfs_subway.zip`.
  - Board (suggestionHtml): the MTA notice's own lines first; else the fastest plan whose first train is running ("Use the A." / "Take the A or C to 42 St, then the 7."); else a line going the same way (directionAlts). Shown as a second line under "No E trains at 34 St-Penn Station until …." in overnight gaps, suspensions and lines away.
- Guidance now allows up to two changes (build-subway-guide.py: MAX_LEGS 3, +2 min per change, routes merged within 2 min: "Take the 3 to Times Sq, the shuttle to Grand Central, then the 4."), plus "Or walk through Penn Station to the A." when a train from the other Penn subway station goes straight there within 5 min of the best (WALK_MIN 8).
- Weekly rebuild: .github/workflows/rebuild-data.yml (Mondays 07:23 UTC, or Run workflow by hand) downloads the MTA subway and LIRR timetables, reruns build-subway-data.py, build-subway-guide.py, build-lirr-data.py and build-path-schedule.py (PATH may fail without stopping the rest), and commits docs/*.json only if something changed.
- Airport helper (owner, Nov 24): "To the airport" button (index.html .trip-bar) opens the sheet with JFK / LGA / EWR. Options: JFK = LIRR to Jamaica + AirTrain, E to Sutphin Blvd + AirTrain, A (Rockaway trains) to Howard Beach + AirTrain; LGA = E to Jackson Hts + Q70, LIRR to Woodside + Q70; EWR = NJ Transit or Amtrak to Newark Airport + AirTrain. First train live from the board; subway rides from subway-guide.json "rides" (timetable medians, rebuilt weekly); other connection minutes in AIR_MIN. Fastest = earliest arrival; Cheapest = lowest fare. Fares in FARES (app.js) with their official sources and date; update there when fares change. Amtrak fares vary, so Amtrak isn't priced.
- NJ Transit bus (BUSDATA V1 doc from the owner's developer portal): relay /njt-bus-pabt = BUSDV2 getBusDV for stop PABT (live departures, next hour; gate, time, destination, load), cached 30 s; token from BUSDV2 authenticateUser with the same NJT login, kept in KV 'bus-token' (~20 h). Only the documented BUSDV2 endpoints are used (not the BUSConsole staff API on the same host).

## NJ Transit bus finder data (Nov 24, 2026)
- `scripts/build-njt-bus-finder.py bus.zip rail.zip` → `docs/njt-bus-finder.json`: for each NJT rail station on a Penn line, NJT bus routes from Port Authority (stop 26229; the part after `-` is the gate) stopping within 1.2 km, with usual ride, walk, gates and weekday trips. Stations with no walkable bus get the two closest routes within 8 km (5 miles), marked `far` (then a taxi/local ride). The page shows distances in miles (owner: US audience, no kilometers).
- Inputs come from NJT's developer API with the owner's login: bus `POST https://pcsdata.njtransit.com/api/GTFSG2/authenticateUser` then `getGTFS` (token form field); rail `POST https://raildata.njtransit.com/api/GTFSRT/getToken` (10 sign-ins/day) then `getGTFS`. Both also offer getTripUpdates / getVehiclePositions / getAlerts (GTFS-RT protobuf, no daily limit).
- The files were fetched once through a temporary relay route, which was then removed. The NJT bus file only has NJ TRANSIT BUS and covers about two weeks at a time.
- Partner companies (owner uploaded the portal's "GTFS Data Downloads", Nov 24; not committed — the repo is public): Coach USA `gtfs.zip` (ShortLine Hudson, Rockland Coaches, Suburban Transit, Community Coach, Newark Airport Express), Academy, Lakeland, Trans-Bridge, Seastreak `google_transit.zip`. Pass them as `Label=path` after the two NJT files. Trips count when they leave within 350 m of Port Authority (Seastreak: Manhattan piers). Result: 101 of 155 stations have a bus within a walk, 48 more within 8 km; none for Morristown, Hackettstown, Hamilton, Trenton, Otisville, White House.
- Not useful: Broadway Bus (expired 2022), Tuckerton (2024 only), county shuttles.
- Not shown on the board yet.

## Airport helper: Newark via PATH, Amtrak reservation note (Nov 24, 2026)
- EWR adds two PATH options from the live 33 St departures to Journal Square: change for Newark, then NJ Transit one stop to Newark Airport ($3.00 + $12.30 = $15.30, per njtransit.com/ewr) or the 62 bus from Newark Penn (Raymond Blvd, gate 3A; 2A after 10 PM, per newarkairport.com) ($3.00 + $1.90 one-zone bus fare from NJT's Northern Intrastate chart).
- Amtrak option carries a note: reservation required, NJ Transit tickets not valid.
- Not added: NJT 107 (Port Authority to the terminals, evenings only, fare zone not published per stop) and Newark Airport Express ($23.50, ~50 min, newarkairport.com; scheduled times are in the Coach USA file).

## Buses tab (testing, Nov 24, 2026)
- New "Buses · test" tab (`data-view="buses"`, `#buses`, `renderBuses()` at the end of app.js). On phones it sits on its own row under the other tabs.
- Pick a station (remembered in localStorage `busStation`). Step 1, get to Port Authority: next live uptown A/C/E from 34 St-Penn Station that stop at 42 St-Port Authority (A27); if none, the 1/2/3 to Times Sq-42 St (127) and the underground passage; and the 10-minute walk up 8 Av.
- Step 2, buses: NJ Transit routes show live departures from `/njt-bus-pabt` (refreshed every 30 s), kept only when the bus's sign is one of the signs whose trips reach the station (`heads` in njt-bus-finder.json; live headers match NJT's GTFS trip_headsign exactly). If none are listed live, or for partner companies, the next scheduled times (`times.wk/sa/su`, minutes after midnight at Port Authority). Ordered by which gets there first. No bus: link to NJT's alternate service plans (njtransit.com/abc).
- Later: show it from the NJ Transit banner only during big delays, cancellations or a strike, and remove the tab.

## Nov 24 fixes: express pills, skip maps, Secaucus, airport wording
- A local line the MTA says is "running express" gets a "Local to express" pill (once; it was showing the MTA's "Stops skipped" type and again as a second Stops skipped pill). An express line a notice says is "running local" gets "Express to local" whatever the notice type.
- Skipped stops and local-to-express notices now have a map (`changeModel` with `skip: true`): zoomed to the skipped stations and their neighbours, grayed out, "N trains skip". "See map" in the pill's dropdown; `#subway` now opens `[data-change]`. `changeFor` ignores skip models; `skipFor` stops those trains also showing as rerouted.
- Airport helper: "Arrive at the airport (estimated)".
- Bus finder: rail stops within 150 m are one station (Secaucus Junction); NAME_FIX for names riders know (Montclair State University, Ho-Ho-Kus, Wayne/Route 23...); title() capitalizes after - and /.

## Subway entrances data (Nov 24, 2026; not used by the page yet)
- `scripts/build-subway-entrances.py` → `docs/subway-entrances.json` from the MTA's "Subway Entrances and Exits" on data.ny.gov (i9wp-a4ja; host added to the environment). {GTFS stop id: [[lat, lon, type S/E/X/R/D, way B/X/N]]}, 2,120 entrances at 485 stations.
- For the map redesign (owner wants entrances shown like Google Maps). Mock-up proposed: show only at stations you'd use (transfers, destination, Penn), smaller markers, zoomed in; awaiting approval.

## Buses to skipped subway stops (Nov 24, 2026)
- Relay `/mta-bus-stop?stop=NNNNNN`: MTA Bus Time SIRI stop monitoring with the owner's key (Worker secret `MTA_BUSTIME_KEY`), simplified to {line, dest, dir, at, away}, cached 30 s.
- `scripts/build-subway-bus-links.py` → `docs/subway-bus-links.json` (~600 KB, loaded only when needed): for station pairs up to 6 stops apart on a line, MTA bus routes stopping within 300 m of both (in order), with the Bus Time stop codes, ride, walks, sign, daytime gap. Weekly rebuild downloads the six MTA bus GTFS files.
- On a skipped-stops / local-to-express notice (dropdown and map sheet): "Buses to the skipped stops", grouped by bus, from the open station just before or after the skipped stretch, with live next arrivals. E.g. the 1 express 207–242 St: Bx9 from Van Cortlandt Park-242 St to 238/231/225 St; M100 from 207 St to 215 St.
- Update (owner): pills use the MTA's own type again ("Stops skipped"), shown once. "Getting to the skipped stops": the MTA's advice from the notice if it has any; else other lines at each skipped station ("Take the A C instead"); buses only for stations with no other line.

## Entrances on the service-change maps (Nov 24, 2026)
- `drawChange` draws entrances from docs/subway-entrances.json only at zoom ≥ 16 (ENT_MIN_ZOOM), only for stations the advisory sends people to: the open stations either side of a closed/skipped stretch, where trains end, the MTA's transfer stations (view 2), and Penn. 12–18 px by zoom; green stairs, blue elevator, gray exit only.
- Owner decision (Nov 24): do NOT infer which direction an entrance serves (too error-prone). Entrances at the relevant stations show for both directions. Only add uptown/downtown filtering if an official source ever gives entrance direction.
- Still open: drawing platforms from OpenStreetMap outlines (Overpass, overpass-api.de now allowed). Overpass connections kept dropping through the session proxy (ws_closed_mid_exchange), so retry later. Drawing only, no direction guessing.
- "Other options" cards (owner, Nov 24): no more "Shares N stations with the X". From the live trains' upcoming stops: "Makes all the same stops as the X", "Goes as far as <station>, then change for the X", or for an express "Stops at A, B and C. Change for the X for other stops".
- Alerts whose headline leads into a list ("...tonight:", "The following trains...") now show the rest of the notice (its description, with line breaks; short "Westbound:" lines in bold) everywhere notice text is shown (`noticeFull`). Fixed the LIRR Elmont-UBS Arena notice being cut off.
- Update (owner): "Other options" cards are back to "Shares N stations with the X", now counted only along the other train's way from Penn, and tapping it lists those stations in order (`details.shared`).

## Readability pass (owner-approved, Nov 24, 2026)
- End of style.css, "Readability": one color per message (notes, card details, fares, bus notes); gray only for a purpose (departed/not-running, crossed-off stops, unselected tabs, fine print `.foot`/`.cm-live` #9aa79b); `--dim` lightened to #c4ccc2; small text raised to about 13.5px minimum (pills .84rem, tags, gates, line labels), supporting text about 10% bigger; `.time span` stays on one line.
- `glueBullets` (end of app.js, MutationObserver): a line bullet keeps the punctuation after it on the same line.
- Keep new styles to these rules: no gray for ordinary text, no text under ~.82rem.

## "NJ Transit data didn't load" blips (Nov 24, 2026)
- Relay and NJ Transit were fine (no relay errors in 24 h, sign-in valid, not blocked). Cause: phones cancel requests in flight when the screen locks or the app switches, and the next read only came a full ttl later, so the banner flashed.
- feeds.js `source()`: a failed read retries once after 2 s, then 5 s later instead of a full ttl; failures aren't reported while the last good copy is under ERROR_GRACE (90 s) old. A real outage still shows the message. `plainError` words connection drops plainly.

## LIRR "Other options" from the timetable (Nov 24, 2026)
- `scripts/build-lirr-timetable.py gtfslirr.zip` → `docs/lirr-timetable.json` (~190 KB, ~60 KB gzipped; weekly rebuild): every LIRR trip with train number, headsign, service, and [stop, minutes] pairs; `dates` maps YYYYMMDD to running services (holidays included).
- `lirrPlans` (app.js): for the delayed train's stations, earliest arrival from Penn in the next 12 h, direct or one change (≥3 min, ≤90 min wait, at any station), never using the delayed train; same arrival → no change, then the later Penn train. Grouped into cards by the trains used.
- A card's first train shows "Live" with the board's time and track once a train with that number is on the live board, else "Scheduled". Replaces the old guess from branch maps (which claimed Montauk trains stop at Mineola) and the separate live-only list for the LIRR. NJ Transit options unchanged.

## Nov 24: last-train final call, departed trains survive reloads, last stop
- `isLastTrain(r)`: NJ Transit from `njtLast` (the "Last … train from Penn" list); LIRR from lirr-timetable.json (no later train on the branch from Penn for 90 min). Its final call ("All aboard"/red) starts 2 min out, like a delayed train.
- Recently departed trains are saved in localStorage (`recentDeparted`) on every refresh and restored into `vanished` at start, for the rest of their time on the board (3 min, Amtrak 5), so a reload or tapping "Penn Station" keeps them.
- "Last stop:" drops NJ Transit's "-SEC" and ✈ (the destination itself stays as NJ Transit sends it).

## NJ Transit "Other options" from its timetable (Nov 24, 2026)
- Relay `/njt-rail-gtfs`: NJ Transit's rail GTFS zip (GTFSRT getToken + getGTFS, token in KV `gtfs-token-rail`). Locked: a GitHub Actions OIDC token (audience `penn-board-relay`, repository vexel420/penn-board, checked against GitHub's JWKS in `githubActionsCaller`), or the Worker secret REBUILD_KEY (for manual rebuilds from a session; its value is not stored anywhere else). GitHub's secrets API is blocked from cloud sessions, hence OIDC.
- `scripts/build-njt-timetable.py rail.zip` → `docs/njt-timetable.json` (same format as lirr-timetable.json plus `names`; stops are NJ Transit 2-letter codes; Secaucus TS→SE; no light rail; `fix_nights`, Dec 25). Weekly rebuild step uses the OIDC token (`id-token: write`).
- feeds.js keeps each NJ Transit train's `viaCodes` (STATION_2CHAR). The planner (`ttPlans`/`ttPlansHtml`) is shared by LIRR and NJ Transit: direct or one change (NJ Transit ≥4 min), never the delayed train, never a connection heading back to Penn; Live once the first train is on the board (train numbers without leading zeros). PATH buttons stay on NJ Transit cards.

## Masthead (owner's pick T3, Nov 24, 2026)
- "NEW YORK" kicker (`.mast-kicker`) over "Penn Station"; the view name (#h1-sub) is hidden on the page and kept only in the browser tab title.

## Installable app (Nov 24, 2026)
- `docs/manifest.webmanifest` (name "NYP Board" on home screens, owner Nov 24; standalone, theme #7d2f26), icons in `docs/icons/` ("NYP" in Limelight gold on Tuscan red with the masthead's gold rules; maskable version for Android; apple-touch-icon 180). No railroad logos.
- `docs/sw.js`: network first for this site's own files (always the latest version, last copy kept for no connection); never touches live data from other hosts. Registered at the end of app.js.
- iPhone: apple-mobile-web-app meta tags, `viewport-fit=cover`, safe-area padding on the masthead.
- Install: iPhone Safari → Share → Add to Home Screen. Android Chrome → menu → Install app / Add to Home screen.
- Nov 24 fixes: full-screen sheets (`.cm-head`) pad for the iPhone status bar in the installed app (Close button was under it). PATH "Delays" pills no longer drop for an on-time departure: PATH trains start at 33 St, so the delay is further along (the on-time removal stays for the subway, where Penn is mid-route).
- PATH maps (Nov 24): every station is labelled where there's room. `pathModel` reads where a delay comes from ("track condition at 14 St" → spot 14S, cause "Track condition"; list of causes in the regex) and "JSQ-33 via HOB" marks both 33 St lines. The sheet zooms to the spot and its neighbours on the affected lines (Penn included only when close), rings the spot and labels it with the cause; the key shows the cause.
- NJ Transit notices about service as a whole (no train number, no line named; `NJT_SYSTEMWIDE`, e.g. "NJ TRANSIT rail service is subject to up to 20-minute delays into and out of Penn Station New York") put their pill only on NJ Transit trains running late (2+ min by NJ Transit, or 2+ min past their time and not gone) whose status doesn't already say late/delayed (`njtHiddenDelay`, owner Nov 24). Before, they only showed in the Alerts list.

## Hidden delays on every railroad and bus (Nov 24, 2026)
- `hiddenDelayMin(r)`: a train late by its railroad's numbers (2+ min) or 2+ min overdue and not gone, whose shown status doesn't say late/delayed/held (e.g. a late LIRR or Amtrak train with its track posted shows "Boarding"; NJ Transit's own "BOARDING"). Such a train gets a "N min late" (or "Running late") pill even with no notice.
- Railroad-wide advisories pill only those trains: NJ Transit (`NJT_SYSTEMWIDE`) and LIRR (a notice naming 8+ branches).
- Buses: NJ Transit live departures show "N min late" (departuretime vs sched_dep_time); MTA buses to skipped stops show it from Bus Time (relay `/mta-bus-stop` now passes `aimed`, the scheduled time). Partner bus companies have no live data.
- NJ Transit-wide advisories also pill trains on "STAND BY" (owner, Nov 24). Pill wording: notices saying "subject to / may / could / possible / potential" read "Possible delays up to N min" (`rowAlertSummary`).
- Final call timing (Nov 24): `scheduleFinalCall` sets a redraw for the exact second the next train enters its final call (the 10 s redraw could start it up to 10 s late). Departures learned 5+ min after the train was due (app asleep, slow feed) date from when it was due, so "left N min ago" is right and old departures don't reappear after a wake.

## Airport helper: buses, LaGuardia terminals, Islip (Nov 25, 2026)
- `scripts/build-airport-buses.py` → `docs/airport-buses.json` (weekly rebuild): per MTA bus route reaching an airport stop (JFK Lefferts Blvd AirTrain or Terminal 8; LGA Terminals B and C), the fastest subway ride from Penn (≤1 change) to a stop of that bus, the bus ride to each airport stop, its daytime gap. Today: JFK Q80/Q10 (E to Kew Gardens), B15 (A+L to New Lots), Q3 (E to Jamaica-179 St, Terminal 8); LGA Q70 (E to Jackson Hts), M60 (N to Astoria Blvd), Q72, Q90.
- `airportBusOptions`: first subway leg live from the board when listed, bus live from MTA Bus Time (`/mta-bus-stop`, with "N min late"), else the usual gap. JFK Lefferts Blvd adds the free AirTrain (fee only at Jamaica/Howard Beach). $3.00 (free subway-bus transfer). Two quickest shown per airport.
- LaGuardia terminals, from LaGuardia Airport's website (checked Nov 25): Terminal B = Air Canada, American, Frontier, JetBlue, Porter, Southwest, United; Terminal C = Delta; Terminal A has no passenger flights (Modern Aviation; Spirit ceased operations). Picker (Any/B/C, "Not sure?" airline list, remembered in localStorage `lgaTerminal`/`lgaAirline`) only names your terminal and ride time: every LaGuardia bus serves B and C. JFK and Newark need no picker (all buses reach every terminal).
- Islip (ISP): LIRR to Ronkonkoma (live) + taxi/ride-hail about 5 min (no confirmed scheduled shuttle; fare not shown).
- Newark Airport Express: `scripts/build-ewr-express.py <Coach USA gtfs.zip>` → `docs/ewr-express.json` (Port Authority departures to Terminals B, C, A by weekday/Saturday/Sunday; file runs to May 1, 2027). Not public, so rebuilt by hand when Coach USA changes its schedule. Shown as "Scheduled", $23.50 (newarkairport.com).
- Islip bus: Suffolk County Transit route 6 (the only bus to the terminal) from the LIRR's Central Islip or Patchogue station; `scripts/build-isp-bus.py` (feed https://tracksctbus.org/gtfs, no key; weekly rebuild) → `docs/isp-bus.json`, fare $2.25 from its fare data. LIRR arrival from lirr-timetable.json (`lirrArrivalAt`).
- Not yet: live NJ Transit 62 at Newark Penn.

## Nov 25: Stewart (SWF), Islip on hold, live 62 bus
- Airport buttons: JFK, LGA, EWR, ISP, SWF (owner brought Islip back, Nov 25; five across, `.sheet-air.five`).
- Stewart: per swfny.com (Nov 2026) there's no direct NYC bus any more. Two options, both ending on Leprechaun Lines' Newburgh Beacon Bridge Shuttle (free in 2026), on runs that stop at the terminal:
  1. Subway to Grand Central, then the Metro-North Hudson Line to Beacon, then the shuttle. Metro-North is live from TrainTime (`backend-unified.mylirr.org/arrivals/0NY`, matched by train number), with the timetable from the MTA's gtfsmnr.zip.
  2. Coach USA 700 from Port Authority to the Newburgh ShortLine Transportation Center (Route 17K Park & Ride), then the shuttle. Scheduled; Coach USA has no live data or fares in its file.
- `scripts/build-swf.py` builds `docs/swf.json`. The shuttle times are typed from Leprechaun's brochure dated 07/04/26 (westbound runs that stop at Stewart). Re-type them when the brochure changes.
- The weekly Action rebuilds the Metro-North part only. The Coach USA part comes from the uploaded Coach USA GTFS, which isn't public, and its dates run out 2027-05-01. Rebuild with: `python3 scripts/build-swf.py gtfsmnr.zip coach-usa-gtfs.zip`.
- Weekday holidays use the weekend shuttle table. They're detected as weekdays with few Metro-North trains to Beacon (`weekendDates`).
- Coach USA's file has a Stewart stop (2577798), but no trip calls there.
- Live 62 bus: the relay has a new route, `/njt-bus-stop?stop=NNNNN` (getBusDV, digits only, cached 30 s). Newark Penn's Raymond Blvd bus lanes are stop 18835. The PATH + 62 option uses the first 62 "VIA AIRPORT" bus after you reach Newark Penn, with its gate. It's shown as live when a vehicle is assigned, otherwise as scheduled.

## Nov 25: event warnings and elevator outages
- **Event warnings.** `docs/events.json` is built by `scripts/build-events.py` from two sources: the NHL's own schedule (Rangers home games at MSG, Islanders home games at UBS Arena) and `docs/events-extra.json`.
  - `docs/events-extra.json` is the owner's own list, for concerts, Knicks games, parades and the like. Entries look like `{"venue","title","start" with offset,"kind"}`.
  - A daily Action (`.github/workflows/events.yml`) rebuilds the file. It also runs when `events-extra.json` changes.
  - The relay's `/events` route adds Ticketmaster Discovery events at MSG and UBS Arena once the Worker secret `TICKETMASTER_KEY` is set. Without the key it returns nothing.
  - The NBA blocks automated access to its own files, so we don't fetch them, and we don't send browser-like headers to get around that.
  - The NHL rate-limits the relay (429), which is why hockey is a daily file and not fetched live.
  - On the board, a gold banner shows above the trains and on the Alerts tab. It appears from 2 h before an event's start until 1 h after its usual end. Usual lengths: hockey 160 min, basketball 150, other sports and shows 180.
  - MSG text: crowds at Penn before the start and when it ends. UBS Arena text: crowded LIRR trains to Elmont-UBS Arena.
- **Elevator and escalator outages at 34 St-Penn Station.**
  - Live from the MTA's feed (`nyct%2Fnyct_ene.json`, no key, open to browsers), refreshed every 3 min.
  - The MTA's "what to do instead" advice comes from `docs/penn-elevators.json` (`scripts/build-penn-elevators.py`, weekly). The advice's own status sentence is dropped because it can be older than the outage.
  - Shown in the subway panel and on the Alerts tab under "Elevators and escalators", which says when all are working.
  - Amtrak and NJ Transit don't publish elevator status for the Penn concourses, so only the MTA's equipment is covered (subway, plus the LIRR entrance elevators EL34X and EL618).

## Nov 25: Grand Central board (Celestial), the hub pill and the side-by-side view
- **`docs/gct.html` + `docs/gct.js`.** The Grand Central board has its own script, so a Grand Central bug can't break Penn. It shares `style.css`, and `body.hub-gct` overrides the color variables for the Celestial theme: teal and gold, gold constellations in the masthead, Cinzel for the name.
- **Trains** come from TrainTime: `/arrivals/0NY` for Metro-North and `/arrivals/GCT` for the LIRR at Grand Central Madison.
  - Times are scheduled times. otp is in seconds and negative means late, as at Penn. Departures never run early.
  - Grand Central posts tracks early, so a row says "Boarding" only once a track is posted and the train leaves within 15 min. "All aboard" covers the last 60 s.
  - A train that drops off the list near its time shows as Departed for 3 min.
  - Metro-North station names: `docs/mnr-stations.json` (`scripts/build-mnr-stations.py`, rebuilt in the weekly job). LIRR names reuse feeds.js.
- **Subway:** the MTA's 1–7/S feed, read in the page. Stations are 631 (4/5/6), 723 (7) and 901 (S).
- **Diamonds (fixed Nov 25):** the MTA's feed can label trains "7X" that make all stops, so a train only counts as express (diamond) if its stops ahead skip every local-only station on the express stretch (`LOCAL_ONLY`, `STRETCH_END` in gct.js), as Penn judges express by stops. Downtown 6s and Hudson Yards-bound 7s are local from Grand Central on and get the circle. Earlier note: express runs of the 6 and 7 (the MTA's "6X", "7X") use the MTA's diamond bullet (`.bullet.diamond`), in the subway panel and in notices. Uptown 6 diamonds say "express in the Bronx" and Flushing-bound 7 diamonds say "express in Queens"; trains already past that stretch get the diamond without the note.
- **Buses:** MTA Bus Time through the relay, at 6 stops (codes in `BUS_STOPS`): M42 both ways at Park Av, M101–M103 downtown on Lexington and uptown on 3 Av, M1–M4 uptown on Madison.
- **Notices:** three new relay routes. `/alerts/mnr` is Metro-North. `/alerts/subway-gct` covers the 4 5 6 7 S lines and the Grand Central stations. LIRR notices are kept unless they're about Penn only. TrainTime's own alerts (special schedules) are included too.
- **Elevators:** `docs/penn-elevators.json` now also lists Grand Central-42 St equipment.
- **feeds.js exports** `parseTripUpdates`, `parseAlerts`, `alertUrl`, `lirrStationName`, `LIRR_BRANCHES` and `URGENT` for the Grand Central page.
- **Tap to reload:** tapping the station name reloads that board on both pages (Grand Central added Nov 25); taps on the pill switch boards instead.
- **Switching:** the owner's choice for testing is a pill on the masthead's "New York" line. Penn says "⇄ Grand Central" and Grand Central says "⇄ Penn Station". On Penn the masthead's tap-to-reload ignores taps on the pill, and `HUB_PILL` is redrawn with the flip-board masthead.
- **Side by side:** `docs/split.html` puts both live pages in frames. At desktop size each board is drawn 1150 px wide and gets `html.split-big` (set by split.html only): text 118%, with narrower fixed row columns and a 19.5rem subway panel so destinations keep their room. Below 1100 px wide (phones) it loads neither board and shows a short note with links to each instead. "Desktop size" renders each at 1280 px and scales it to fit. "Phone size" renders each at 390×844. Swap sides and Reload both are on the toolbar. The "Side by side" button shows only at 1100 px and wider, and hides inside the frames (`.in-split`).
- **Same toggles as Penn on Grand Central (Nov 25):**
  - Board style (Standard / Flip board).
  - Subway "Rows with more than one destination" (Take turns / All destinations).
  - "Delay pills" (With advisories / All late trains).
  - The choices are saved under the same keys, so both boards follow one setting.
  - The flip engine moved unchanged from app.js into `docs/flip.js`, which both pages load before their own script.
  - Subway pills on Grand Central: Delays (dropped when the train runs on time), the MTA's skipped-stops type, Express to local and Reduced service. Each opens the notice's words; "See full alert" goes to the notices.
  - On-time checks use `subway-times.json`, which now also has Grand Central's 631 and 723. `build-subway-data.py` adds the `GCT` station set; Penn's data is unchanged. The shuttle (901) has only two stops, so it has no timetable entry.

## Nov 25: the airport helper at every hub
- **The split:** the shared part lives in `docs/airport.js`, loaded after each board's own script. It holds the screen, fares, the LaGuardia airline picker, airport buses, the Newark Airport Express, Islip and Stewart.
- **Each hub provides:**
  - `HUB_AIR`, which says where trips start, the bus plans file, the Newark Airport Express pickup and walk, how to reach Port Authority (Stewart coach) and Grand Central (Stewart trains), and `lirrFrom`.
  - `hubAirportOptions(code, nowS)` for its own trains, plus `hubAirportLoad()`, `railTo()`, `lirrArrivalAt()`, `subwayFromTo()`, `lineName()`, `loadMtaBusStop()`/`mtaBusLive`, `openSheet()` and `changeOpen`.
- **Penn's part** (JFK/LGA/EWR rail, subway, PATH and the 62) stays in app.js, unchanged.
- **Grand Central's part** is in gct.js:
  - JFK: LIRR from Grand Central Madison to Jamaica plus AirTrain; or the 6 one stop to 51 St, through to the E at Lexington Av/53 St, the E to Sutphin, then AirTrain.
  - LaGuardia: LIRR to Woodside plus Q70; or the 7 to 74 St plus Q70.
  - Newark: NJ Transit from Penn, live through the relay's /njt, after the S and 1/2/3 to Penn (15 min).
  - LIRR arrival times come from lirr-timetable.json, with Grand Central Madison as stop 349.
- **Data:**
  - `docs/ewr-express.json` now also has `gct`: departures from Grand Central (41 St between Park and Lexington). 77 trips a day start there; Port Authority's times are unchanged.
  - `docs/airport-buses-gct.json` comes from `build-airport-buses.py --from gct` (weekly job).
- **Same options at every hub (owner, Nov 25: "not giving one hub better information than others").**
  - The PATH-to-Newark-Penn connections (NJ Transit one stop, or the live 62 bus) are one shared function, `newarkPennOptions()` in airport.js. The 62 reader (`loadNjtStop`/`njtStopBuses`) is shared too.
  - Newark from either hub:
    - the Newark Airport Express;
    - NJ Transit and Amtrak (Grand Central: after the subway to Penn; Amtrak from Amtraker);
    - PATH from 33 St, changing at Journal Square (Grand Central: an 18-min walk. PATH's feed looks only about 20 min ahead, so without a live train far enough out it's estimated from the usual gap and marked Estimated);
    - PATH from World Trade Center straight to Newark (Penn: the E; Grand Central: the 4/5 to Fulton St).
  - JFK from either hub: LIRR, the E and the A with the AirTrain, and buses. Grand Central reaches the A via the 7 to Times Sq.
  - Checked Nov 25 (options per airport, Penn / Grand Central): JFK 5/5, LGA 3/4 (Grand Central adds the 7 + Q70), EWR 7/7, ISP 2/2, SWF 2/2.
  - A hub's own functions must not be defined in airport.js: a function declared twice across scripts silently replaces the first.

## Nov 25: features ported between the boards (owner: "port all of the same features to both")
- **Penn gained** a live "Buses" list under PATH: Bus Time at `HUB_BUS_STOPS` (M34/M34A Select Bus on 34 St, M20 on 8 Av and 7 Av, M7 on 7 Av).
- **Grand Central gained:**
  - Train-row pills: the railroad's delay notices for the train's line (Metro-North route ids 1–6 by branch; LIRR route ids from lirr-data.json, with the same aliases as Penn), LIRR boarding changes at a stop, and "N min late" or "Running late" when the status doesn't show the delay.
  - A 2-minute final call for late trains.
  - Departed trains kept through a reload (`gctDeparted` in localStorage).
  - Event banners for UBS Arena (and Yankee Stadium or Citi Field once a source lists them); MSG stays on Penn.
- **"Other options" for a delayed train on Grand Central** (the button in a row's notice dropdown): the quickest trips to the same stations, direct or with one change, from the timetable.
  - The LIRR uses lirr-timetable.json from Grand Central Madison (stop 349).
  - Metro-North uses the new `docs/mnr-timetable.json` (`build-lirr-timetable.py --mnr`, weekly job). It's the same format, plus `names`, and keeps only the next 3 weeks because Metro-North's file has many date-specific services (about 0.9 MB, loaded only when the sheet opens).
  - Trains already on the live board show live time and track.

## Nov 25: one board engine for every hub (owner: "the subway needs all of the same features for sure")
- **Grand Central runs Penn's engine.** `gct.html` sets `window.HUB_ID = 'gct'` and loads hub.js, feeds.js, flip.js, app.js and airport.js. gct.js is retired.
- **What differs per hub** lives in `docs/hub.js`:
  - name, short name, kicker and the pill to the other hub;
  - map center, live-directions links, and the subway stations with their lines and direction names;
  - subway feeds and the alerts feed (`subway` or `subway-gct`);
  - railroads and the LIRR stop (Penn NYK/237, Grand Central Madison GCT/349);
  - whether PATH and the NJ Transit Buses tab apply, the elevator stations, event venues and nearby bus stops.
- **feeds.js:**
  - A TrainTime reader for any station (`trainTime(code, railroad)`): the LIRR at NYK or GCT, Metro-North at 0NY with names from mnr-stations.json. It drops 0HB and the like, and only says "Boarding" within 15 min at Grand Central, where tracks post early.
  - Metro-North rows carry `plate`, `plateClass` and `group` (HU/HA/NH), which the chips filter on.
  - `hubBoard()` assembles the board for a hub without NJ Transit, Amtrak or PATH; the stub sources are `hidden`.
  - Express or local is judged by stops: Lexington locals call at 51 St (630) and 33 St (632); the diamond 6 and 7 count as express only if they skip every local-only stop on the express stretch.
- **app.js:**
  - Reads `HUB` for names, plates, line chips, subway stations, map center, the "you are here" label and entrances, notices, events, elevators and buses.
  - The timetables start from the hub (`ttFrom`). Metro-North gets "Other options" (mnr-timetable.json, `MNR_ROUTE_NAMES`) and train-row notices by route id.
  - The airport helper dispatches by hub (`pennAirportOptions` / `gctAirportOptions`).
  - Penn-only parts are off elsewhere: PATH, NJ Transit's last trains, and the "other ways" guides.
- **Checked on both boards:**
  - Departures, arrivals and the flip board.
  - Both subway toggles, delay and skipped-stop pills, and subway maps with "Getting to the skipped stops" and entrances.
  - "Other options", the airport helper, nearby buses and elevators.
  - Penn unchanged: its PATH panel, maps and airport options.
- **Late-night subway banners** come from subway-data.json `switches`/`nightGaps`/`night` by station, which now cover Grand Central too. `build-subway-data.py` knows its local-only next stops (630, 632), so the 4 switches from express to local late nights. The 5 is in `NIGHT_GAP_LINES` (no Manhattan service late nights: "No 5 trains until…, use the 4"). Penn's entries are unchanged.

## Buses panel: fixed order, route links, stop map (Nov 25)
- Owner: buses should stay in a fixed order, not reorder by which comes next. `renderHubBuses` lists rows in `HUB.busStops` order (one row per line per stop) and shows "none due soon" / "no live times" instead of dropping a row. Times more than 90 minutes out are hidden.
- Each route badge links to the MTA route page, `https://www.mta.info/schedules/bus/<route lowercase>` (e.g. m34-sbs), in a new tab.
- "Map of the stops" opens a Leaflet sheet: hub star plus numbered stop dots (nudged apart when two stops share a corner) and a numbered list. Stop coordinates (`ll`) in hub.js come from the MTA Manhattan bus GTFS.
- Tapping a stop in the list under the map flies the map to it (zoom 18.5), highlights its dot and list row, and opens its popup; a "Show all stops" button on the map zooms back out. Tapping a route badge still opens the MTA page.

## Diamond 6 and 7 listed as local (Nov 26)
- Owner: "If the diamond 6 is running on local tracks at Grand Central then it needs to be listed as local." In Manhattan the diamond trains make every local stop, so `serviceFromPenn` returns 'local' for the 6 and 7; uptown trains that run express in the Bronx/Queens carry `diamond: true` (feeds.js, `diamondExpress`).
- Take turns: a diamond train counts as its own "end" (`lastOf` = last stop + '|d'), so the row turns between circle and diamond like the A's ends; the bullet flips (`.bflip`, rotateY) and the "express in the Bronx" note slides with the name (destName takes extra html).
- All destinations: rows with diamond trains mark each end with its own small circle or diamond bullet.

## Train-specific railroad notices (Nov 26)
- Owner: an LIRR notice about an inbound train running late shouldn't show on every outgoing train. `namedTrains(n)` reads the trains a notice names ("The 9:11pm train from Babylon to Penn Station …", also "… from Grand Central due Poughkeepsie …"). If a notice names any train, `namedTrainFits` puts it only on the departure leaving this hub (Penn: /penn/, Grand Central: /grand central/) at that scheduled time; inbound-only notices go on no departure (they stay in the Alerts tab). Notices naming no train keep the branch rule. Applies to LIRR and Metro-North.

## Subway rules are universal (Nov 26)
- Owner: every subway rule must work for any future hub (Times Sq, WTC…). Adding a hub now needs only its entry in docs/hub.js (`stations`, `dirs`, `subwayFeeds`, `subwayName`, `subwayWalk`, `elevatorStations`); the data builds read the hub list from there via `scripts/hubs.py`.
- `docs/subway-rules.json` (built by build-subway-data.py `service_rules`, from the MTA timetable):
  - `localNext["<station>|<N/S>"]`: stations within the next three stops that only local trains call at (some trains pass them on the way to a later stop). feeds.js `serviceAt`: a train calling at one is local, one passing them is express; no entry means every train makes the same stops (all local: the 7, the shuttle); too few stops left: `usual`.
  - `usual["<station>|<line>|<dir>"]`: the line's usual section there (also lineSection's fallback in app.js).
  - `diamond["<line>"]`: "a|b" stop pairs the 6X/7X/FX run between while the line's daytime locals stop in between (6 in the Bronx, 7 in Queens, F in Brooklyn). A live train with such a pair is a diamond train, listed with its line's row (local in Manhattan) and taking turns with the circle.
  - Replaces the hand lists LOCAL_NEXT, USUALLY_EXPRESS, DIAMOND_LOCAL_ONLY/END and NIGHT_GAP_LINES (every line is now checked for a night break). Penn's and Grand Central's generated data matched the old output exactly.
- build-subway-guide.py covers every hub station: Penn's hand-picked targets stay; other lines head for the farthest stop ≥80% of their trips reach that another line also serves. A station with no other line (the 7, the shuttle) gets a walk to the hub's other stations, possibly with a change (`walk.to`/`walk.then`). Grand Central's lines now get skipped-stop advice (they had none).
- Fixed: the subway heading said "34 St–Penn Station" on Grand Central whenever a weekend/late-night tag showed (now `HUB.subwayName`); "walk through Penn Station" now uses the hub's name.
- Still per hub by nature: the airport routes (PENN_AIR / GCT_AIR) and the LIRR "other ways" guides.
- Railroad notices: `NAMED_TRAIN` also reads "the 10:07pm train from Penn Station will depart…" (no "to"). An outgoing train gets a notice only when the notice names it; the LIRR/MNR feeds and timetables carry no link between an inbound train and the one it turns into (checked: no block_id, TrainTime has no such field).

## City events + live MTA bus alerts (Nov 26: the postponed Macy's parade)
- `docs/city-events.json`: big street events (parades, marathons). Each has start/end, `showFrom`, a `route` polyline, `radiusKm`, the MTA's own `busRoutes` (named like the board: "M34-SBS") and subway `lines`, and a `source` link. Every hub works out for itself whether it's affected (app.js `loadCityEvents`): within radiusKm of the route, or sharing a bus route (from `HUB.busStops`) or subway line (from `HUB.stations`). Shown in #events-note (one line, details folded, "Route map" opens the route on a map with the hub's star) and in the Alerts tab. To add an event, add an entry; no code change.
- First entry: the 100th Macy's parade, postponed by the storm to Sat Nov 28, 8:30 AM–noon (NBC/CNBC/ABC, Nov 25). The MTA's alerts lmm:planned_work:36814 (buses, Fri–Sat; includes M34/M34A SBS, M20, M7, M42, M1–M4) and :36813 (B, C trains) supplied the lists; their details say "check back later", which the live alerts will pick up.
- Live MTA bus alerts (`camsys/bus-alerts.json`, CORS open, every 5 min) for the hub's bus routes, in effect now or within 48 h: folded at the top of the bus panel ("N MTA alerts for these buses"), a "Service change" tag on rows whose route has one in effect, and a Buses group in the Alerts tab. The feed gives no stop ids, so an alert about particular stops counts only when its text names one of the hub's own stops (same avenue, within a block; `aboutHubStop`). Far-off placeholder end dates read "until further notice".
- Found this way at Grand Central: the downtown M101–M103 stop at Lexington Av/E 45 St is the temporary stop for E 46 St (water main work), and the uptown 3 Av/E 42 St stop has moved before the intersection (construction).
- Folded sections keep their open state across redraws (`setKeepOpen`, details[data-k]).

## Daily service check before events (Nov 26)
- Owner: check daily until the parade (Sat Nov 28) so nothing from any agency is missed. `.github/workflows/service-check.yml` runs `scripts/check-service.py` every day at about 5:07 AM New York time (and on pushes to city-events.json). For each event in city-events.json with a `watch` pattern that hasn't ended, it reads the MTA's subway, bus, LIRR and Metro-North alert feeds, NJ Transit's and PATH's messages (relay /njt, /path-alerts) and TrainTime's Penn and Grand Central notices; adds any bus route or subway line the MTA ties to the event (lists only grow); writes docs/service-check.json (sources, notices about the event, holiday/special-schedule headlines through the event). While an event is coming up it also starts rebuild-data.yml so timetables refresh daily. With no event coming up it does nothing, so it's ready for future events.
- Amtrak has no public service-alert feed: not covered.
- The banner's folded details list the notices that concern the hub (its bus routes, subway lines, railroads) and when the check last ran.
- First run (Nov 25 evening): NJ Transit says the extra trains planned for Thursday's parade won't run; LIRR and Metro-North list extra/added Thanksgiving service; MTA bus and subway parade notices as above; no new routes beyond the MTA's lists.

## Storm readiness: skipped stops, reroutes, suspensions, dropdowns (Nov 26)
- Skipped-stop maps: a skipped station (the line keeps running past it) gets a red-ringed dot and a red "SKIPPED" tag; the legend shows the same dot. A lone skipped stop was easy to miss (only its name was greyed).
- Notice direction for any hub (`noticeDir`): uptown/downtown/northbound/southbound, or "<place>-bound" (Woodlawn-, Flushing-, Far Rockaway-, Manhattan-, Brooklyn-bound…) resolved from the line's terminals (subway-data "terminals") and where the notice applies. Replaces the fixed word lists, which missed "Woodlawn-bound" (pill showed both ways) and always took "Manhattan-bound" as uptown (wrong for the 7, E…).
- Reroute detection: a "skips <station>" notice no longer switches off "Rerouted, see map" for the whole line (the live "Woodlawn-bound 4 skips Burnside Av" was hiding a 4 rerouted via the 2); only "running express" notices in that direction do.
- Temporary routes: `readVia` reads the headline and details, any wording ("[4] trains run / are running / operate via the [2] from X to Y").
- New row pill for suspensions and reroutes (`changePill`): "Part suspended", "Suspended", "Reroute" (the MTA's own type) with See map, on the line's rows at the hub. A notice naming no direction goes only on trains heading into the closed stretch (`headsInto`, by which side of the hub it lies along the line's axis): "no 1 above 96 St" is on the uptown 1 only.
- Tested with simulated storm notices and rerouted trains at both hubs: 4 via the 2 to Flatbush, 7 part suspended in Queens with shuttle buses, 6 and E suspended, uptown 5 skipping 86 St, A/C via the F, 1 part suspended uptown. Rows, pills, maps (both views) and "getting around it" all work, no errors.
- Fixed a map error when switching views quickly (a delayed fit ran on a replaced map).
- Dropdowns: the notice strips ("Subway service notices" etc.) now stay open until closed; they closed whenever the MTA updated any notice (its ids change with each version). A row's open "Delays" dropdown stays while its notice does, even when the row turns to an on-time train. The elevator panel's "What to do instead" keeps its open state.

## Islip: next available trains from the timetable (Nov 26)
- Owner: "If there is nothing today we should try to work out the next available time." When no live LIRR train to Ronkonkoma / Central Islip / Patchogue is on the board, `ispScheduled` (airport.js) plans from the LIRR timetable with `ttPlans` (now with a `windowH` horizon; 30 h here), direct or with a change (at Grand Central Madison in the evening every Ronkonkoma trip changes at Jamaica, which is why the screenshot showed nothing: the live path only looked for direct trains). Cards are tagged Scheduled (and "Tomorrow" when the train is on another day); if the first train is on the live board and on time, the card is Live with its track. Tested at both hubs, live and with the board emptied, and at 2:15 AM (finds the 6:00 AM from Grand Central Madison).
- Mockups (not shipped): monitor with 3 / 4 / compact 4 / 2×2 boards (docs/_mock-monitor.html, local only, git-excluded), and a separate Buses tab (phone tab; desktop Subway/Buses switch in the side panel). Awaiting the owner's pick; recommended a combined Port Authority / Times Square hub next.

## Airport: sort, official rail fares, Metro-North/4/5 + M60 to LaGuardia (Nov 26)
- Sort by Fastest (earliest arrival) or Cheapest (by fare, unknown fares last, then arrival); remembered (localStorage airportSort). The Fastest/Cheapest tags still mark the best of each whatever the order.
- LIRR and Metro-North fares are the railroads' own from TrainTime (`https://backend-unified.mylirr.org/fares?from=&to=&time=`, header accept-version 3.0, CORS open; one-way adult, CityTicket where it applies), cached for the visit (`railFare`). Neither railroad's GTFS has fares, which is why Metro-North had none. Now filled: Islip (RON/CI/PGE: $16.00 off-peak from either hub, plus the Suffolk bus), Stewart (Grand Central to Beacon 0BC: $18.50 off-peak), Harlem-125 St (0HL: $5.25/$7.25 CityTicket, matching the MTA's 2026 fare table). Peak from the train's own TrainTime flag; for scheduled trains, weekday departures 4-8 PM count as peak (`peakOut`). Metro-North rows now carry their peak/off-peak flag too (feeds.js).
- LaGuardia from Grand Central: Metro-North to Harlem-125 St (live train, 11 min), walk to Lexington Av, then the M60-SBS from E 125 St/Lexington Av (stop 405421, live from Bus Time); and the 4/5 to 125 St then the same bus (free transfer). The M60 ride is the Manhattan bus timetable's median by hour (M60_RIDE: 21-33 min to Terminal C, 23-36 to B). First run: Metro-North + M60 43 min, tied with the subway + Q70.

## Buses get their own tab (Nov 26, owner: "busses in a separate tab looks better, push that")
- Phones: tabs Departures · Arrivals · Subway(, PATH) · Buses · Alerts on one row (the old "Buses test" tab is folded in). Computers: a Subway / Buses switch at the top of the side panel (`data-side` on body, remembered in localStorage sidePanel); widening from the Buses tab keeps the panel on Buses.
- The side panel has `.sub-part` (subway, PATH, toggles) and `.bus-part` (#bus-panel: the hub's MTA buses with alerts and stop map, then "NJ Transit buses from Port Authority": the bus finder, #buses, rendered when shown via `busesShown()`). Phone rules are last in style.css so the tab always decides, whatever a computer picked.
- NJ Transit's own cross-honoring notice shows above the finder when there is one (Penn; Grand Central doesn't load NJ Transit). Grand Central now has the finder too, with directions to Port Authority by the shuttle or the 7 to Times Sq (`portAuthorityFromGct`).
- Monitor for more hubs (decided): when there are 3-4 hubs, the side-by-side page gets a 4-across option using each board's phone layout (the compact mockup, docs/_mock-monitor.html locally).

## Station headings in the subway panel; hub list reader (Nov 26)
- A hub station entry may carry `heading`, `sub` and `note`: the subway panel then puts that station's name above its platforms, like PATH (for the A C E on a future Times Square board: "42 St–Port Authority Bus Terminal", "Through the underground passage…").
- scripts/hubs.py reads station lists that span lines or carry extra fields (it silently skipped them before).
- Owner, Nov 26: Port Authority Bus Terminal and Times Square are different places: two boards, each linking the other, the A C E on both (on Times Square under its own heading). Times Square looks mocked: Broadway (red, marquee bulbs), Signage (white with the lines' colors), Sunset (pink-orange), Daylight (light page; needs contrast work). Awaiting the owner's pick.

## Port Authority Bus Terminal and Times Square boards (Nov 26)
- Two new hubs in docs/hub.js, pages docs/pabt.html and docs/tsq.html. The station pill is now a "⇄ Stations" menu of the other hubs (each hub has `page`).
- **Port Authority Bus Terminal** (`busTerminal: true`, blue/yellow): departures are buses. NJ Transit live from NJ Transit (relay /njt-bus-pabt: its departure screens, with gates; >30 min "late" is treated as another trip, not a delay); every other company with a published timetable from docs/pabt-departures.json (scripts/build-pabt-departures.py, weekly workflow): Coach USA (ShortLine, Suburban, Rockland, Community Coach, Newark Airport Express, with usual gates) from Trillium's megabus-us file, Greyhound from FlixBus's US file (gtfs.gis.flix.tech), Adirondack/Pine Hill/New York Trailways and Fullington from 511NY (NYSDOT), Academy, Lakeland and Trans-Bridge from njtransit.com. 14 days ahead. Filters: All, NJ Transit, Commuter, Long distance, Airport; column "Gate" ("usual gate" for timetable gates; Greyhound's official range in the row). Bus rows keep their own status (no train rules). The A C E as its subway, with a tunnel note to Times Square. Buses tab: MTA buses, the NJ Transit bus finder (no "get to Port Authority" step here), and all 23 companies from the Port Authority's list (docs/pabt-carriers.json: live / scheduled / check with the company).
- **Times Square** (`layout: 'subway'`, white signage header): the subway is the main view, one card per platform named by its line (1 2 3 Broadway–7 Av, N Q R W Broadway, 7 Flushing, S 42 St Shuttle); the A C E under "42 St–Port Authority Bus Terminal" with "Connected by an underground tunnel: follow the signs for the A C E / Port Authority Bus Terminal". Side panel: buses only, plus a link to the Port Authority board. Phone tabs: Subway, Buses, Alerts.
- No airport button on either yet (`airport: false`): the airport helper's routes are written per hub.
- Relay: /alerts/subway-lines?lines=…&stops=… (any hub's subway notices); hubs set `subwayAlerts` to it.
- Hubs without railroads skip the LIRR/Metro-North feeds (hubBoard `rails`).

## Fixes the same day
- Late-night pills/banners: the subway timetable build skipped trips with only one stop left after the hub (`i + 2 < len`), so the 42 St Shuttle had no timetable data at all (no "no shuttle late nights", no on-time check) and the 7 to Hudson Yards at Times Sq would have none. Now any trip with a stop left counts; Penn's and Grand Central's other lines unchanged. The shuttle now uses the timetable's direction (from Grand Central N, from Times Sq S) instead of always S, so the data matches; shuttle messages say no uptown/downtown.
- NJ Transit last-train-of-the-night pill: if the schedule's last train is cancelled or not on the live list (storm/holiday changes), the latest listed train of that line (or of NJ Transit) leaving within an hour before it gets the pill (`njtLastFallback`).
- NJ Transit bus finder removed from Grand Central (owner: confusing there); kept at Penn and Port Authority.
- Bus "Service change" tags are now pills that open to the MTA's alert text (like the subway's), with "See full alert".

## Holidays vs late nights (Nov 26)
- Owner: a holiday's schedule doesn't override late-night service. The subway heading shows "Late-night service" alone overnight; on a holiday, "Holiday service" appears once daytime service has started (a line's switch phase is "day"); while some lines are still on late nights and others have started the day, both show (`renderSubwayTags`). Weekend tag not shown on a holiday.
- After a holiday, trains still on its schedule keep a "Holiday schedule" pill until they leave: subway trips whose id starts 144000+ (scheduled start past 24:00, the holiday's late trips) the day after a holiday (`subHolidayTrip`); LIRR and Metro-North rows whose TrainTime service date (`runDate`, from `run_date`) is a past holiday (`railHolidayHtml`). Holidays: `subwayHoliday` (New Year's, Memorial Day, July 4, Labor Day, Thanksgiving, Christmas).
- Tested with the page clock set: Thanksgiving 2:15 AM and 5:40 AM late night only; 8:00 AM both; 8:30 AM and 10 AM holiday only; Friday 1:30 AM late night only, holiday-schedule trains pilled.

## Station bar (Nov 26)
- Owner: "Let's do bottom bar for now". The "⇄ Stations" pill and its menu are gone from the masthead.
- app.js `stationBar()` builds a `<nav class="station-bar">` from every hub in hub.js that has `page` and `tab` ({code, label, bg, ink, stripe?}). A new hub only needs a `tab` entry.
- Phones: fixed to the bottom edge (safe-area aware), body gets `has-station-bar` padding.
- Computers (≥961px), owner: "bottom bar for mobile and B for desktop": the bar is hidden and a ▾ button (`.hub-dd`, in the masthead h1 via `HUB_DD`) opens `#hub-menu`: color tile, full name, `tab.serves`, ✓ on the current one. Closes on Esc (focus back to ▾), outside click, resize; arrow keys move through it. Clicking ▾ doesn't trigger the name's reload.
- Not drawn inside split.html's frames (window.top check). Hidden when printing.
- Mockups A (strip), B (tap-name sheet), D (arrows) were the alternatives if the owner revisits.
- Times Square board is named "Times Square–42 St" everywhere (owner, Nov 26). MTA data has no in-station link from Times Sq to 42 St–Bryant Park (only Bryant Park ↔ 5 Av on the 7).

## Side by side: any board, and 4 at once (Nov 26)
- Owner: "build it and also make sure the two desktop Split View can be swapped to any board".
- split.html now loads hub.js and builds its frames from every hub with a `page` (a new hub shows up by itself).
- "2 boards": Left/Right pickers (picking the board already on the other side swaps them), ⇄ swap, Desktop/Phone size. "4 boards": the first four hubs, each at phone width (390 px) scaled to its column, as tall as the screen allows. Choices are kept in localStorage (splitCount, splitPair, splitSize).
- Frames already open are kept when switching layouts (only frames that move reload).
- Each board's "Side by side" button links to split.html?from=<hub>: that board starts on the left, and the toolbar's back link returns to it.
- Toolbar fits from 1100 px (title and Left/Right words hide under 1350 px).
- Port Authority rows: wider company column (long names like "Newark Airport Express" wrap inside it instead of running into the destination).

## Holiday pills from the first morning train; narrow train columns stack (Nov 26)
- Holiday tag now shows as soon as any line's daytime service has started (phase 'morning' counts, not only 'day'), alongside Late-night until every line is out of late nights. Simulated Thanksgiving at all 4 hubs: night → "Late-night"; first morning trains → both; all day → "Holiday" only.
- The subway heading's tags render even when no subway trains are listed (was an early return).
- `.rail` is a size container: below 760 px (690 px in split-big) each row stacks like the phone layout. Fixes the destination column squeezed to a sliver at laptop widths (~960–1150 px) on every board, worst at Port Authority (owner: "overlapping").

## Event alerts minimize; side panel opens on Subway (Nov 26)
- City event alerts (the parade) have a – button: minimized to one slim line with "Show". Remembered per event in localStorage `eventsMin` (all boards share it); `renderEvents()` re-renders.
- The side panel always opens on Subway (owner: "default view to be subway not busses"). The old remembered `sidePanel` choice is removed on load and no longer saved.
- Elevator/escalator alerts minimize the same way (ids `ene-<equipment>` in the same `eventsMin` set; `renderElevators()` re-renders).

## Shuttle overnight: take the 7 (Nov 26)
- Overnight the S says "No S trains until 6:04 AM. Take the 7 to Grand Central (or Times Sq) until the first shuttle." (destination from HUB.dirs). Then "Daytime service has started on the S" (existing 'morning' phase) until the first shuttle shows "now".
- Overnight notes now show while the only trains listed for that line are after the gap ends (the first morning trains appear in the feed hours early; before, that hid the note — Grand Central's S had none). This applies to every line, e.g. Penn's C now says "No C trains until 7:51 AM. Use the A." before 7:51 even with the first C listed.

## PATH on holidays (Nov 26)
- Owner asked whether PATH was really late all night. It wasn't: PATH ran its Thanksgiving schedule (its 5 AM notice), and the board measured live trains against the weekday timetable (live 5:56 vs weekday 5:48 = "8 min late"; banner said direct Journal Square from 6:03 AM; PATH said 9:40 AM).
- `pathKey(d)`: on subwayHoliday() days PATH's weekend ('sunday') timetable is used for late measurement, on-time checks, the late-night pill/banner and the scheduled fallback. Approximate: Thanksgiving's direct Journal Square trains start 9:40 AM vs the weekend's 10:10 AM.
- `pathLateBy` returns 0 when the train is within 2 min of a scheduled time (a train leaving 2 min before its slot was counted late from the slot before).
- PATH's own overnight advisory ("Overnight trains may leave up to 10 minutes late") is real and daily, but it's in a Closed state in the feed, so the board doesn't show it.

## Keep your place on reload (Nov 26)
- Owner: boards "jumping back to the top on each refresh". The 30-second data refresh keeps position (tested 70 s on all 4 boards with scroll anchoring off, like iOS Safari). A reload (tapping the station name, or the browser's refresh) lost it: the board fills in after load, so the browser's restore found a short page.
- `keepPlace()` in app.js: saves scroll, phone tab (`view`) and side panel to sessionStorage (`place:<hub>`) on pagehide/hidden; on a reload within 30 min it restores the tab/side, then scrolls back once the page is tall enough, holding the spot 5 s while content fills in above, and stops at the first wheel/touch/key/mouse input. A fresh visit still starts at the top, on Subway.

## Desktop: swap and hide; Safari place-keeping (Nov 26)
- Owner: double-click Subway to make it the main board with the trains on the right; a way to hide the side panel for full screen.
- `.panel-tools` (injected at the top of aside.subway, computers only): "Make main" / "<Main> to main" (swap) and "Hide <side>". Double-clicking a side-switch tab also swaps. A hidden side gets a tab at the right edge ("Show …"). Body classes `side-main`, `panel-off`; remembered in localStorage `sideMain`, `panelOff`.
- Swapped: aside takes the wide column (each subway station's two directions side by side), the rail sits in a 27rem column on the right (its rows stack via the rail container query). Times Square swapped: buses main, platforms stack.
- Times Square "jumping" (owner, 4-board view): not reproducible in Chromium (it has scroll anchoring). Likely Safari, which has none: Times Square's main board is the subway, redrawn every few seconds. `keepAnchor()` wraps renderSubway/Rail/Path/Events/Elevators/HubBuses/Buses: element at the reader's eye line before → scroll by its movement after. split.html: html/body overflow hidden + overscroll-behavior none; boards in a frame get overscroll-behavior contain (owner: "the entire webpage is trying to scroll").
- Full-width subway (Nov 26, owner: "see all of the lines at once without scrolling", side-panel sizes): with the side panel as the main board, `#subway` uses newspaper columns (18rem) and each direction stays whole, so a big station's directions continue in the next column. Grand Central at 1440×900: 4 5 6 up | 4 5 6 down | 7 | S, all on screen.
- Port Authority (`mergeSide: true` in hub.js): as the main board, the subway (A C E, text 1.12×) and the MTA buses show side by side, with no Subway/Buses switch; with the trains hidden, the A C E's two directions sit side by side.
- Revised the same day (owner: "not stretched wide", see every line with the side bar hidden): subway columns are a fixed 18rem (the side panel's content width), as many as fit (`--sub-cols` from `fitSubCols()`), never wider. The Subway/Buses switch and the tool buttons share one row. Grand Central at 1440×900 with the trains hidden: 4 columns, everything on screen. Port Authority with the trains hidden: A C E in two 18rem columns (uptown | downtown) beside a 32rem bus column.
- Later Nov 26: double-clicking a side-panel tab goes straight to full screen (that panel as the main board, the trains hidden); double-click again for both. In full screen `fitSubZoom()` picks the largest zoom (1 → 0.75, steps of 0.05) and the column count together so every line (down to the last station / PATH) fits on the screen; the whole `.sub-part` flows in the columns, PATH included (Penn gets 1 2 3 up | down | A C E up | down | PATH). Port Authority zooms only its subway part. 1440×900 results: Penn 80%, Port Authority 80%, Grand Central 90%.
- split.html: the station name labels over each board are gone (they covered the bottom rows).
- Fix (owner's iPad, side-by-side at desktop size): `html.split-big body.side-main .layout` kept a 22rem column even with the trains hidden, so the full-screen subway sat in ~60% of the board. `html.split-big body.panel-off .layout` now gives one column.
- Port Authority full screen inside side-by-side: its two columns (subway 37rem, buses 32rem) are now shrinkable (`minmax(0, …)`); at the split view's larger text the fixed widths had squeezed the buses to a sliver (owner's iPad photo).
- Minimized alerts are shared by every open board: a toggle re-reads localStorage before saving (an old copy in another frame/tab no longer saves over it), and a `storage` listener re-renders the other boards at once (owner: "it says it's minimized but is still showing").
- Times Square also lists the bus terminal station's elevators (its board shows the A C E there).

## Special-schedule pills on every train (Nov 26)
- Owner: every train under a holiday schedule gets the pill until it turns late night or the holiday ends; the same for other special schedules like weather. Built on Thanksgiving to watch live.
- Subway: `specialPills(epoch, late)`: a daytime train on a holiday (subwayHoliday of the train's own date) gets "Holiday schedule"; while the severe-weather notice is up, "Severe weather schedule" (`WX_PILL`). A late-night train gets only the late-night pill. The after-midnight holiday trips (`subHolidayTrip`) keep their pill as before.
- PATH (live and timetable): "Holiday schedule" unless the late-night pill applies.
- Rail: every LIRR, Metro-North and NJ Transit train of a holiday's service day (`railServiceDay`, Dec 25); Amtrak none.
- First look, 6:40 AM Thanksgiving: Penn 8 late / 4 holiday, Grand Central 2 / 5, Times Square 9 / 13; no train with both.
- Times Square platforms (Nov 26, owner: a gap under the shuttle in the 2-board view; fit the A C E in): all platform cards, the A C E included, are one `.plats` flowing in 2 CSS columns (computers; 1 on phones; 1 when buses are the main board), each card whole. The A C E's separate heading and tunnel paragraph became one line under its bullets (`.plat-where`: "At 42 St–Port Authority Bus Terminal, through the tunnel · Port Authority board →"). hub.js keeps `heading`/`note` for other uses.
- Layout choices are per board (localStorage `sideMain:<hub>`, `panelOff:<hub>`; the old shared keys are removed on load). Owner, Nov 26: Subway full screen at Penn made Times Square open on its buses. Times Square never remembers "buses as main": it always opens with the subway main (hiding the bus panel is remembered).

## Full-screen subway reworked: fixed cards, no movement on refresh (Nov 26, later)
- Owner: Penn "moving around and flashing when it refreshes" (side panel hidden); "try not to split subway or path lines across multiple columns".
- Cause: CSS newspaper columns re-balanced on every redraw (heights change with Take turns and new times), moving blocks between columns, and the fit re-ran from 100% on every redraw.
- Now: `.sub-part` is a grid of 18rem tracks; each station is ONE card spanning one track per direction (`--dirs`, set in renderSubway), directions side by side inside it; PATH (wrapped in `.path-part` in index.html) is its own track. Penn: 1 2 3 | A C E | PATH; Grand Central: 4 5 6 | 7 | S.
- `fitSubZoom()` sizes once per window size + layout (`dataset.sized`); a data refresh only steps the zoom down if the lines stop fitting. Tested: 0 changes in 24 s on Penn and Grand Central, all lines on screen at 1440×900 and in the 2-board view.
- Times Square (owner: "three columns instead of two"): `platCols` in hub.js puts the cards in fixed columns on computers: 1 2 3 + S | 7 + N Q R W | A C E (phones: one column, station order via CSS `order`). Same once-per-layout sizing, 80% minimum. In the 2-board view with the bus panel showing it doesn't quite fit (A C E bottom ~15% below); with the bus panel hidden it fits at 85%.
- Then (owner: "no side by side at all for subways"; side-by-side directions made text run together at Grand Central): every board, full-screen subway = one card per line in its own 24rem column, uptown above downtown, like Times Square; PATH its own column at Penn; Port Authority's A C E one column. `body.stack-dirs` is always on; `--dirs` on cards is now unused. Fixed order, sized once (0 changes over 10 s). 1440×900: Grand Central fits at 75%; Penn (70%) and Port Authority (75%) run a little below the screen; in the 2-board view Grand Central and Penn fit.
- Take-turns rows keep one height (owner: "Ozone Park-Lefferts Blvd keeps making it move"): `destName(key, name, extra, alts)` puts every name the row turns between invisibly in the same grid cell (`.dname-size`), so the row is always as tall as its longest name. Times Square card heights unchanged over 20 s of turns and refreshes.
- "Show …" (the hidden side) is no longer a tab floating on the right edge (owner: it covered the PATH times). With the side panel as the main board it sits with "… to main" in `.panel-tools`; with the trains full width, in `.trip-bar` next to "Side by side". `.panel-back[hidden]` forced hidden (a `.panel-tools button` rule was overriding it).
- Subway rows: the minutes column is a fixed 6.8rem (was auto). Its width followed the text ("12 min, 32" vs "now, 16, 31"), so the name and pills beside it re-wrapped and the card changed height on refreshes (owner: the A at Times Square "moving a lot"). Over 60 s at Times Square, the only height changes left were the "Daytime service has started" banners ending (once per line per morning).
- Per-train holiday/weather pills only during a change-over (owner, Nov 26): `specialPills` wraps them in `.sp-pills`; after each subway render, `#subway.no-sp` hides them unless some train shows the late-night pill or some line is in a 'night'/'morning' phase. So: on through the morning switch-over, gone once all lines are on daytime service, back when late nights start tonight. The tags by the Subway heading are larger (0.9rem, outlined). Tested by serving app.js with the late-night checks forced off: Times Square showed no train pills, only "Holiday service" by the heading.
- Weekend works like a holiday (owner, Nov 26): Saturday/Sunday daytime trains (not holidays) get "Weekend schedule" (`WKND_PILL`, in `.sp-pills`, so only during late-night change-overs); the header shows Weekend service once daytime service has started, both tags while some lines are still on late nights (the old "late night or weekend, not both" rule is gone).
- Severe weather: `WX_PILL` on every train, late-night ones too, the whole time the weather notice is up (not hidden outside change-overs), to call out last-minute changes.
- "Daytime service has started on the X" also ends when the first daytime train has evidently left: due 3+ min ago and the earliest listed train is 8+ min after it (`firstMorningGone`). Before, a board opened after that train showed "now" kept the banner up to 30 min (owner, Nov 26: the C banner stuck at Times Square while Penn had cleared). Checked at 7:33: downtown C/A/2 banners gone on all boards; uptown C stays until its 7:52 first train.
- Morning banners end on arrival, every board (owner, Nov 26): `morningArrived(key, …)` notes the time of the first express (or, for night-gap lines like the C, the first train) listed when the banner first shows; once that time has passed, the train has arrived and the banner clears, even if a 30-second refresh never caught its "now". "now" and `firstMorningGone` still end it too. Checked 7:34: Times Square watching uptown A 7:48, 2 and C 7:54; Penn one minute earlier.
- Lines whose late-night pattern is only fewer trains (no switch, no gap; e.g. the 3 uptown at Penn, the 1, the E) now also get "Daytime service has started on the X" (`windowMorning`): from when the first daytime trip (not in the timetable's night trips) is listed until it arrives, within 90 min before / 20 min after the night window's end (`night[..].to`). Several in one section merge: "on the 2 and 3" (`mergeDayBanners`). Owner, Nov 26: "the banner is missing the 3 at Penn". Note: on today's Sunday/holiday timetable the uptown 3's 7:37 and 7:52 are night trips (its daytime trips from ~9:36), and the downtown 3 resumes 8:01 (banner from 7:42).
- PATH alert pills (owner, Nov 26: some alerts got no pill): PATH_NAMES also match PATH's short names (HOB, EX PL/EXP, JSQ, NWPT, GRV, HAR, NWK, CHR), so "elevators at HOB & EX PL will be closed" is understood; parenthetical text ("trains to 33 St and WTC") no longer flags stations; a notice naming no line but all/overnight/PATH trains + late/delay ("Overnight trains may leave up to 10 minutes late") delays every line; and a train gets "Elevator out" / "Station closed" (drop pill with the notice) when an elevator or closure alert names a station it stops at.
- Rows and sections don't shrink back (owner, Nov 26: "still so much movement" at Penn and Times Square): subway rows (`data-k` = rowKey), option-B rows, each direction section (`stn|dir`) and PATH rows keep the tallest height they've had (`holdHeights()`, min-height), forgotten on a window/layout/style change and every 15 min. Cause found by logging every height change for 90 s: at Times Square the C's uptown 168 St row kept disappearing and reappearing (A C E box ±42 px every 20–30 s); otherwise only the morning banners ending. After: 0 height changes in 90 s on Penn and Times Square.
- PATH, later Nov 26 (owner: elevator out is not a pill; delays that stopped service got none): no elevator pill (closures still get "Station closed"). `parsePathAlerts` keeps a delay/suspension/failure alert from the last 90 min whose latest message isn't PATH's all-clear ("Final Update", "resuming", "normal service") even when PATH's feed already marks it Closed (it does: today's 7:12 "JSQ-33 via HOB delayed … network communication problems" incident and the schedule advisories all read Closed). "Network Communication Failure" etc. now type as Delays.
- No "Daytime service has started" banner for lines that run all night with only fewer trains (owner, Nov 26: the trains' pills say late night or normal); `windowMorning` removed. Banners remain for express/local switches and overnight gaps.
- Times Square 2-board view "constant moving" on the owner's iPad (not reproducible in Chromium, even with scroll anchoring off): removed the keepAnchor scroll adjustments (they scrolled the page after redraws; heights are held now); layout keys for the fit and held heights use the width only (Safari's toolbar changes the height constantly, which reset the zoom to 100% and re-shrank it, and cleared held heights); split.html ignores resizes that only change the height by < 120 px.
- Lines that run all night (express/local switch lines): the morning banner ends as soon as the last late-night train has left, i.e. no listed train of that line and direction still gets the late-night pill (`lastNightGone`), not only when the first daytime express arrives (owner, Nov 26). Lines with an overnight gap (C, 5) keep the first-train rule.
- Reverted `lastNightGone` (owner: "the exception is … like the 2: once the first express 2 train arrives is when the banner gets removed for services that have different patterns at night"). Final rules: lines that change pattern at night (express/local switch) — banner until the first daytime express arrives; lines with an overnight gap (C, 5) — until the first train arrives; lines that only run less often at night (E, 1, 3 uptown) — no banner, the trains' late-night pills say it.
- split.html "Reload": each frame is opened afresh at `page?fresh=<time>` instead of `location.reload()` (Safari answered that from its cache; owner had to refresh each board by hand). Tested with 4 boards: four new documents fetched, every board re-created and loaded.
- Times Square fit: the zoom now lives on `#subway` (stable) instead of the `.plats` grid that every refresh rebuilds (which re-measured from 100% each refresh; Safari can paint that).
- `?debug=scroll` (owner's iPad, "keeps scrolling up" at Times Square; Safari can't be tested here): a small on-screen log of every scroll jump of 20+ px with no touch/wheel/key before it, with page height before/after and which render ran in the last 400 ms; also logs page height changes. split.html?debug=scroll passes it to every board (kept by Reload).
- Owner, Nov 26: "now it's scrolling all the way up". Two fixes: the zoom is back on the `.plats` grid (on `#subway`, refilling a zoomed element may make Safari scroll to the top), with the size found per width/layout kept in `tsqFit` and re-applied to each new grid (no re-measuring from 100%); and keepPlace also restores the scroll position after side by side's Reload (`?fresh=` loads). Tested: Times Square scrolled to 600 stays at 600 through Reload and 30 s of refreshes.
- Owner, Nov 26 (iPad): "every time I go to scroll it starts trying to go back up then every 20 seconds it force goes to the top" / "constantly fighting me". Fixes: keepPlace restores ONCE and lets go (cancelled by any scroll it didn't make, touchmove, pointerdown, wheel, key); a refresh with no subway trains keeps the trains on screen for up to 2 min (`subwayEmptySince`) instead of emptying the board (the page went short and Safari jumped to the top); `#subway` and `#path` themselves are held at their tallest too (cleared on the 15-min/layout reset). Tested: empty refresh keeps y; after Reload, a user scroll is never pulled back; y unchanged over 32 s.
- Times Square: shrink-to-fit removed entirely (owner, Nov 26: still "scrolling all over", only on Times Square, the one board that re-applied a CSS zoom on every refresh; likely a Safari zoom/scroll problem). The board scrolls instead. `tsqFit` is now unused.
- Owner screenshot, Nov 26: stable for 30 s, but at the very bottom it moved up once, with a gap under the cards (the held #subway height). Now: no hold on #subway itself; instead the page (body min-height) never gets shorter (checked each redraw and every second; reset with the 15-min/layout reset), so Safari never has to pull the view up at the bottom. Tested: at the bottom, shrinking the bus list leaves the view where it is.
- Late-night window (build-subway-data.py `night_window`): in the morning it also ends at the first trip on the line's usual daytime route (origin → terminus most common 10 AM–7 PM) that follows a trip on another route. Owner, Nov 26: the uptown 3 kept "Late night" on its 9:05 and 9:22, which run the full New Lots route on a Sunday morning's 15–17 min spacing; the late-night 3s are the ones that start at Penn (last one 7:52). Changed windows: the 3 at Penn/Times Sq (Sun 9:36 → 8:47; weekday 7:11 → 6:24; Sat 7:14 → 6:47) and the 4 at Grand Central Saturday (6:06 → 5:53); every other line and section unchanged. Trip tuples in `at_penn` now carry the origin and terminus.
- Subway heading: "Subway" 1.65rem, tags 1rem, laid out as a flex row so the tags sit centred on the word (owner, Nov 26).
- NJ Transit disruption banner: third button "By bus from Port Authority" (owner, Nov 26: the bus option planned for cancellations was missing) → `openBusFinder()`: computers show the side panel's Buses (un-hiding/un-swapping it), phones the Buses tab, scrolled to and focused on "Choose your station". Also in a cancelled NJT train's "Other options". When an NJT notice says rail tickets are cross-honored on buses (`njtBusHonored`), the banner adds "NJ Transit says rail tickets and passes are accepted on NJ Transit buses now." Live Nov 26: banner on (3 cancelled parade extras), cross-honoring line shown.
- Removed the unused `.dir-lines` (line bullets inside each direction heading, left from the per-direction column layout): the rule hiding them only applied at computer width, so phone-size boards (4-board view) showed the logos twice, stacked (owner screenshot, Nov 26).
- The railroad/bus filter chip choice is per board (`carrier:<hub>`; old shared `carrier` key removed on load), and a saved choice that isn't one of this board's chips falls back to All. It was shared: Penn's "NJ Transit" (njt) made Port Authority show "No NJ Transit departures" with no chip pressed, and Port Authority's bus filters emptied Penn's train list (owner screenshots, Nov 26).
- Nov 28: weekend pills skip Friday's late trips between midnight and 4 AM Saturday (they're still Friday's schedule; owner saw "Weekend schedule" at 12:09 AM). Take turns / All destinations and Delay pills buttons keep their place on the screen after the redraw (`keepToggles`), and switching them no longer resets the held heights (owner: the page jumped to the top).
- Header "Weekend service" tag not between midnight and 4 AM Saturday (Friday night), like the train pills. Owner, Nov 28: asked whether late nights differ on weekends; yes, weekend late-night service lasts longer into the morning (e.g. uptown A at Penn to 6:41 Sat vs 6:15 weekdays), so the Late-night tag stays.
- Nov 28: NJ Transit bus rows carry `load` (passload); `crowdHtml` shows "Getting full" (standing room / few seats) or "Full", nothing otherwise (EMPTY, HALF_EMPTY, "no data", N/A).
- Opening/closing a pill's notice (drop) releases the held heights for its row, the enclosing sections and the page, and a row/section with an open notice is never held (owner, Nov 28: closing a "Stops skipped" pill left a screen of empty space). Tested: row 53 → 955 open → 53 closed, and stays 53 after a refresh.
- Tapping a pill (open/close its notice): the redraw replaced the tapped button and iPhone Safari jumped to the top (owner's ?debug=scroll screenshot, Nov 28: taps aren't logged since a touch precedes them; the logged small "no redraw" jumps are Safari's momentum after the finger lifts). Now the new pill gets focus (preventScroll) and the page is scrolled so it stays exactly under the finger (same idea as keepToggles). Tested at iPhone size: 3 pills, open and close, pill stays at the same screen position.
- Pill tap follow-up (owner debug log, Nov 28: "jump y445→2782 [renderRail, … fitSubZoom]" right after a tap): the pill is now looked up inside the tapped row (`data-k`), else the visible copy nearest the finger, and the correction is capped at one screen (bigger = wrong copy → stay at the old scroll position).
- lateNightTrain: a live trip id that isn't an exact timetable night trip but is within 5 min (±500) of one falls through to the clock check (inside the night window → late night). Owner, Nov 28 4:33 AM: the uptown 7 (live 027150 vs timetable 027650) showed "Weekend schedule" instead of "Late night" at Times Square and Grand Central.
- Bus crowding pills in plain words (owner, Nov 28): "Few seats left", "Standing room only", "Full: standing room may be gone", "Full: may not pick up more riders" (crushed / not accepting); hover title says it is NJ Transit's load data.
- Pill tap, final (owner debug log Nov 29: "jump y527→1254 [renderRail…renderBuses]" on iPad): after the redraw the page simply goes back to the exact scroll position it had (opening/closing a notice changes nothing above its row); no more lining up on a pill copy. Tested at iPad size: 3 pills open/close, scroll unchanged.

## Scrolling rebuild (Nov 30; owner: top priority, iPhone and iPad)
Diagnosis from the owner's ?debug=scroll screenshots and Chromium with scroll anchoring off:
- Most logged "jumps" were the reader's own glide after lifting a finger (the old logger counted them).
- Redraws ran while a finger was down or the page was gliding; iOS/iPadOS Safari stutters/jumps when content is replaced mid-scroll.
- The header: station name and clock side by side (flex); proportional digits changed the clock's width every second, which could re-wrap a long name (Times Square–42 St) and change the header's height — moving the whole page without any scroll event.
- The tap/toggle place-keeping re-checked 150/400 ms later and pulled back a reader who had started scrolling.
What changed (docs/app.js, style.css):
1. `gate` / `gated()` / `flushGate()` (the "Hold still" block): timed redraws (renderRail, renderSubway, renderPath, renderNotices, renderServiceNotices, renderBuses, renderHubBuses, renderEvents, renderElevators, renderAlertsTab) wait while a finger is down or scroll events are < 350 ms apart, then run together in `quietRun()`. Anything from a tap/click/key (marked on window, capture phase) redraws at once.
2. `quietRun()` keeps the reader's place by the first `[data-k]` row at the top of the screen (rail rows now have `data-k="rail|id"`), else the same scroll position; never more than a screen; gives way if the reader moved (`userMovedSince`). The board's own scrolls go through `progScroll()` so they aren't mistaken for the reader's.
3. `setHTML(el, html)`: periodic parts are written only when their content changed (WeakMap of last html + first child), so identical refreshes don't touch the page; `setKeepOpen` uses it.
4. Clock: tabular digits, `flex-shrink: 0`, and `holdClock()` keeps its width from ever shrinking (reset on width change); `.mast h1 { min-width: 0 }`.
5. Pill tap / toggles: follow-up position fixes stop as soon as the reader touches or scrolls.
6. The page-height hold interval skips while scrolling.
7. `?debug=scroll` v2: ignores the reader's own scrolling and glide; logs JUMP (scroll moved with no reader input, with the redraw before it), MOVED (a row moved on screen with no scroll), "kept your place" (the board's compensation) and "held N redraws while you scrolled".
Tests (Chromium, iPhone 13 profile, overflow-anchor none): 90 s of scroll bursts + rests on Times Square and Penn: 0 movements while still; redraws held during scrolling; unchanged redraws leave the page untouched; 180 px added above → row stays put; header height constant over 12 s; pills open/close instantly with no scroll change; tap-then-scroll never pulled back; toggles stay under the finger; full-screen subway 0 changes; split 2/4 boards load; station menu and reload place OK; no errors.

## Maps turned to the grid; Q via the R (Nov 30)

- **Rotation:** every NYC map is turned −29° (`NYC_BEARING`), so the avenues run up the screen like the MTA map. This covers the service-change/reroute maps, the PATH guide and issue maps, the city-event map and the bus-stop map. The LIRR change map stays north-up (Long Island).
  - It uses leaflet-rotate 0.6.2 (GPL-3.0), loaded at run time from jsDelivr right after Leaflet in `loadLeaflet()`. It is not copied into the repo.
  - If the plugin doesn't load, the maps are just north-up.
  - `nycMap(opts)` adds `rotate`, `bearing`, a starting view over Midtown (the plugin throws "Set map center and zoom first" without one) and turns off every way to rotate by hand (no compass, touch-rotate or shift-drag).
  - Sign check: Fifth Ave 59→110 St draws vertical at −29 (+29 doubles the tilt).
- **Q via the R:**
  - `readVia` now also reads "via the [R] between X and Y", and it tries every sentence that mentions the reroute, not just the first (the headline often says "between", the details "from … to").
  - In `drawChange`, notice stations that aren't on the line's normal route but are on the borrowed line (Whitehall, Rector, Cortlandt, City Hall) no longer count as closed.
  - The line's own track between where it leaves and rejoins its route (along the track shape, within 0.003° of `v.from`/`v.to`) is drawn dashed grey. For the Q that's the Manhattan Bridge.
  - The "No Q trains" label sits on that stretch.
  - Checked zoomed to Lower Manhattan with a mock notice (`scratchpad/qmap.js`).


## Browser-made jumps after a redraw (Nov 30, debug v3)

- **The report:** iPhone, Times Square, `?debug=scroll`. The log showed `JUMP y604→2366 page h3202→3202 after redraw [renderSubway] anchor 127|S` with no touch, landing on the Take turns / Delay pills toggles. The board's own place-keeping can't make that move (it's capped at one screen and logs "kept your place"), so Safari moved the page itself. The likely cause is bringing the still-focused toggle button (focused by `keepToggles`) into view.
- **Fix 1:** `quietRun` blurs a focused button, link or summary before a timed redraw. It leaves dialogs and text boxes alone.
- **Fix 2:** for 1 s after each timed redraw, a scroll guard puts the page back where the redraw left it if it moves more than 40 px without the reader's input. Reader input means touch, wheel, key, mouse button or click, tracked in `gate.lastInput`; a scroll event alone doesn't count as input.
- **Debug v3:** logs "UNDID a jump y→y the browser made (focus was …)", and JUMP lines now name the focused element.
- **Tests:** in Chromium (scratchpad `undo.js`), a fake browser jump is undone, a touch scroll after a redraw is kept, and the soak test shows 0 moves.
- **Not changed:** the small decreasing "no redraw" JUMPs in the same log (1195→1112→…→843 within a second) look like the reader's own glide being missed by the logger's glide detection, not the board.

## Airport helper on every hub; Newark Airport Express pickups (Nov 30)

- **Every hub by default:** `airport: false` is gone from hub.js. A hub gets "To the airport" unless its entry says `airport: false`.
- **Shared engine:** Penn and Grand Central keep their own routes. Any other hub (Times Square, Port Authority, and any hub added later) uses `genericAirportOptions` / `genericHubAir()` in app.js. It builds everything from hub.js (stations, lines, `ll`):
  - **JFK:** E to Sutphin Blvd and A to Howard Beach (live first train), and the subway to Penn plus the LIRR to Jamaica (timetable, "Scheduled").
  - **LaGuardia:** 7 to 74 St plus the Q70, and the LIRR to Woodside plus the Q70.
  - **Newark:** `ewrViaPenn`, shared with Grand Central (the old Grand Central block moved into it): NJ Transit or Amtrak from Penn, PATH from 33 St (walk worked out from `ll`), and the E to World Trade Center plus PATH.
  - **Shared parts in airport.js:** the hub's airport buses, the Newark Airport Express, Islip (LIRR from Penn after the subway, `toPenn`) and Stewart (`toGct`: the S or 7, the tunnel from Port Authority, else a walk; `toPabt`).
- **Data builds cover every hub automatically:**
  - `build-airport-buses.py` loops over every hub in hub.js (`--from <id>` for one). Penn writes `airport-buses.json`, every other hub `airport-buses-<id>.json`. The workflow is one call.
  - `build-subway-guide.py` rides: every hub station × its lines × the airport targets (G06, H03, G14, 710, E01).
  - Only the `rides` part of subway-guide.json was refreshed locally (from the Nov 26 subway file); the weekly build refreshes the rest.
- **Newark Airport Express pickups:**
  - **Data:** `build-ewr-express.py` now also writes `bp` (Bryant Park departures) and `stops` (each pickup's location from Coach USA's own stops.txt, plus the curb when Coach USA gives one: Port Authority's is the W 41 St side). Port Authority and Grand Central times are unchanged. Rebuilt from the Coach USA file (scratchpad `cusa/`).
  - **Airport helper:** a hub with `ewrFrom: 'near'` uses every pickup within 900 m (Times Square: Port Authority and Bryant Park) and shows the one that gets there first.
  - **"Where to board" button:** in the airport helper's Newark Airport Express leg, on Port Authority's Newark Airport Express departures (`boardAt: 'days'` from feeds.js, plus "boards on the W 41 St side"), in the bus panel rows and in the bus map popups. It opens `openEwrMap(key)`: the pickups on the map (✈ pins), the next three scheduled times from each, walking directions in Google or Apple Maps, and "← To the airport" when opened from there.
  - **Bus panel:** each hub's bus panel lists the Newark Airport Express from pickups within 900 m. The bus map has ✈ pins for them and list items.
  - **No live position:** Coach USA publishes no live vehicle data, so times are marked scheduled.

## Scrolling: browser anchoring jumps (Nov 30, later)

- **What the logs showed:** two v3 logs had jumps inside `renderSubway` straight to the bottom of the page (y413→2272 and 604→2366, each the page's maximum scroll). They happened before the next frame, so the 1-second net missed them (it armed one frame later), and the place-keeping refused to move back more than a screen.
- **Likely cause:** Safari's scroll anchoring (newer Safari supports `overflow-anchor`).
- **Fix:**
  - `html, body, * { overflow-anchor: none }` in style.css; the board's own `quietRun` keeps the reader's place.
  - `quietRun` now anchors by the row's place on the page (rect top + scrollY), not on the screen. The target is `y0 + shift` (shift under one screen), so any browser scroll during the redraw is undone and logged as "UNDID a jump".
  - The net is armed straight away.
- **Testing note:** scripted scrolls with no touch, wheel, key or click within 1 s after a timed redraw now count as browser jumps and are undone. Tests must send a touch first (taptest.js line 26 and undo.js do).

- Fix (Nov 30): the 1 2 3 bullets in "to 34 St-Penn Station" were grey on Times Square's airport helper. `genericHubAir()` runs at load, before subway-data.json (line colours) is in, so `toPennText` is now a getter built when the card is drawn.

## Crowding from every source; the 10-minute rule (Nov 30)

- **NJ Transit buses (Port Authority):** `passload` is the bus's load right now, often on the trip it's still finishing into the city. Sample at noon, 253 departures: 208 no data, 44 HALF_EMPTY, 1 FULL. Only HALF_EMPTY, FULL, "no data" and N/A have been seen. The pill now shows only when the bus is tracked (status isn't "Scheduled") and leaves within 10 min (`CROWD_WINDOW_S`).
- **MTA buses (all hub bus panels):**
  - The relay's `/mta-bus-stop` now passes `occ` (SIRI Occupancy: seatsAvailable…) and `cap` (Extensions.Capacities: EstimatedPassengerCount, EstimatedPassengerCapacity, EstimatedPassengerLoadFactor: manySeatsAvailable / fewSeatsAvailable / …). Redeployed Nov 30 (Workers API, the command in this session's notes: PUT the script with `keep_bindings: ["secret_text"]` and the NJT_KV binding).
  - About 60% of arrivals carry a level and about a third a count.
  - The next bus on a route gets a pill when it's within 20 min and few seats / standing / full, e.g. "Few seats left · 31 of 80 riders". Mid-route, so the reading is the trip you'd board.
- **LIRR / Metro-North:**
  - `loadTrainLoads()` polls TrainTime's `/locations?geometry=NONE&railroad=LIRR|MNR` once a minute on boards with those railroads. It has per-car `loading` and per-stop `occupancy`, but stop occupancy is only filled in after the train has left a stop.
  - In the Nov 30 noon check, none of the trains about to leave Penn or Grand Central were in the list yet, even with a track posted, so the departure pill (rule: in the list, track posted, within 10 min) rarely fires.
  - `?debug=crowd` will show whether boarding trains ever appear (rush hour).
  - "More seats toward the front/rear" comes from the car loads.
- **NJ Transit trains:** feeds.js keeps `CAPACITY` (`r.capacity`) when it isn't empty. It has been empty on every train checked, and its format is unknown. `njtTrainPct` reads any `*PERCENT*` number loosely and shows "about N% full" from 75% (same 10-minute and track rule).
- **Levels:** all sources map to `crowdLevel()`: few / stand / full / crush, worded by `CROWD_SAY`. Nothing is shown for empty or seats available. The redesign (mockup `design/njt-bus-crowding-mockup.html`) is still to choose.
- **`?debug=crowd`:** a panel with every raw reading per source and whether it makes a pill. Tap the panel to fold it.

- Testing mode (Dec 1, owner: "implement it on the regular board to test"): `CROWD_ALL = true` in app.js shows every reading, seats too: green "Plenty of seats" / "Many seats" / "Seats available" (`.seat-pill`), amber from "Few seats left". Same timing rules (NJ Transit buses and trains starting here: tracked and within 10 min; MTA buses: next bus within 20 min). Set it to false to go back to warnings only once a design is picked.

## PATH on holidays (Dec 1)

- PATH publishes no holiday timetables: panynj.gov has only the regular weekday/weekend pages and an old Memorial Day weekend page. The holiday paths I tried (holidays/thanksgiving-day-schedule and the like) return 404. Saturday and Sunday are identical (direct Journal Square trains 10:10 AM–9 PM), and Thanksgiving's 9:40 AM start matches neither, so it was a one-off.
- The board keeps the Sunday timetable on holidays (`pathKey`), but PATH's live trains now overrule it:
  - `liveDirectJsq()`: a live direct "Journal Square" train (not "via Hoboken") ends the morning late-night state in `pathState()` at once (banner gone).
  - `pathLateNight()` never marks a direct Journal Square train as late night (PATH's late nights only run via Hoboken).
- `board.path` is always live (relay), never timetable fill-ins, so the timetable can't trigger this.


## Tests in the repo (Dec 1)

- `tests/` holds the board's tests; `node tests/run.js` (or `npm test`) runs them, `node tests/run.js scroll maps` runs only those files, and `QUICK=1` shortens the scroll soak. They serve `docs/` themselves on port 8099 and use Playwright's Chromium (GitHub installs `playwright@1.63.0` and Chromium; locally, the preinstalled one).
  - smoke: every board on a phone (no errors, main part drawn, clock, airport button, every timed redraw still wrapped by the scroll gate, no sideways scroll), Penn and Times Square on a computer, side by side.
  - logic: crowding levels and the 10-minute rule, PATH direct-train rule, `readVia` both wordings.
  - scroll: still while redraws happen (Times Square and Penn subway), a browser jump after a redraw is undone and the reader's own scroll kept, pill taps and display toggles keep the place.
  - airport: JFK/LGA/EWR options on all four boards, line bullets in colour, the Newark Airport Express map and bus-panel rows.
  - maps: the Q-via-R map (bridge grey, temporary route not, bearing 331, label).
- `.github/workflows/tests.yml` runs them (QUICK) on every push to main that touches `docs/`, `tests/` or the workflow, and on pull requests. They use live data, so a failure can be a source being down: the log names the check.
- Where jsDelivr is blocked (this cloud sandbox), set `LEAFLET_ROTATE_FILE` to a local leaflet-rotate.js.
- Scripted scrolls in tests must send a touch first (`h.touch(p)`), or the board's jump guard undoes them.
- The first run found a bug: "S" (the 42 St Shuttle) is "GS" in the MTA's data, so `lineName('S')` drew a grey bullet in the airport legs. `lineInfo` now maps S to GS.

## Split of app.js; health check; delay history (Dec 1)

- **Split (#3):** `docs/app.js` (5,600 lines) is now `docs/board/*.js`, cut at its section headers in the same order. Only three changes were needed:
  - The scroll-gate wrapping of timed redraws and the start-up sequence moved to `board/boot.js`, the last part. Several redraw functions are declared after where the wrapping used to sit, which only worked while everything was one file.
  - `setPressed` moved to `core.js`: `notices.js` calls it at load.
  - `.then(renderHubBuses)` and `setInterval(renderHubBuses, …)` are now `() => renderHubBuses()`, so they get the gated version.
  - The data-file version comes from `BOARD_V` (core.js, `document.currentScript`) instead of looking up `script[src^="app.js"]`.
  - Checked by `tests/load-order.js` (an acorn-based check that nothing running at load uses a later part; CI runs it) and the full test suite: 82 passed, the same as before the split. Rules for editing are in `docs/board/README.md`.
- **Health check (#2):** `scripts/health-check.py`, run by `.github/workflows/health-check.yml` four times a day.
  - Live sources checked: relay /njt, /path, /njt-bus-pabt, /mta-bus-stop, /alerts/*, /events; TrainTime arrivals at NYK and 0NY; Amtraker; the MTA subway feed.
  - Timetable files must reach 7+ days ahead (LIRR, Metro-North, NJ Transit, Stewart) or 5+ (Port Authority buses); the hand-built Newark Airport Express file 30+.
  - The weekly rebuild must have succeeded in the last 9 days.
  - On a problem it opens a `health-check` issue (GitHub emails watchers), updates its body quietly on later runs, and comments and closes it when all is well.
  - Not checkable from GitHub: the Cloudflare API token on the cloud environment.
- **Delay history (#6):**
  - **Recording:** the relay has a cron trigger (`*/10 * * * *`, set through the Workers API `/schedules`) running `recordDelays`. It notes how late departures left: LIRR and Metro-North from TrainTime `/locations` (`act_depart_time` minus `sched_time` at the first stop, exact), NJ Transit and Amtrak at Penn from NJ Transit's board (`SEC_LATE`) once within 5 min of the time, and NJ Transit buses at Port Authority (tracked, leaving within 5 min).
  - **Storage:** one KV record per New York day, `hist:YYYY-MM-DD` = { "hub|carrier|train|wk/sa/su|HHMM": minutes late }, kept 35 days. That's 144 writes a day, within the free plan's 1,000.
  - **Endpoint:** `/delay-history?hub=nyp|gct|pabt` gives n, median, 80th percentile and the count of 5+ min late per train over the last 28 days (cached 1 h).
  - **On the board:** `usuallyLate(r)` in core.js adds "usually N min late" under a departure from 5 days of history when the median is 3+ min.
  - **Timing:** expect the first notes about a week after Dec 1.
  - **Not included:** Amtrak trains not on NJ Transit's board (Amtraker's full list is too big for the free plan's per-run CPU).
- **Where to board (#7):**
  - **Source:** the owner supplied Jason Gibbs's unofficial guides (jasongibbs.com: Penn, Rev. 2022-06-15; Grand Central, Rev. 2026-05-18). The official sites (amtrak.com, mta.info, grandcentralterminal.com, moynihantrainhall.nyc) refuse automated access, so they couldn't be checked.
  - **Data:** `boardFrom` in hub.js holds [first track, last track, text] for nyp and gct: facts only, in our own words, with comments saying which page each comes from. Credited in the page footer (`boardFromCredit`).
  - **Penn:** Moynihan reaches 5–21 through the West End Concourse (stairs on the Lower Level map); elevators per the guide's text (1–12 Exit and NJ Transit concourses, 13–21 Central Concourse, 5–17 Moynihan/West End). The guide predates the LIRR concourse work.
  - **Grand Central:** Main Concourse 11–42 (47th St cross-passage 11–38); lower level 100–115 (45th St cross-passage 101–115); Madison 201–204 above and 301–304 below the LIRR mezzanine.
  - **Board:** `boardFromHtml(r)` in core.js adds the line under a departure once its track is posted (not "usual" guesses), for railroads only.
  - **Possible follow-up:** ask the author's permission; shorten the Penn line if it's too long on phones (it wraps to 4 lines).

- **Fix (Nov 30, 9:19 PM, owner's screenshot): "[C] service ends early".**
  - **The notice:** "Planned - Part Suspended", 9:30–11:30 PM Mon–Thu. The banners said "The last C leaves at 9:33 PM. Then no C trains until 11:30 PM", while the live feed still listed downtown C trains at 9:45 and 10:02.
  - **Last train:** `suspensionNote` now takes the live feed's last train in that direction before the notice's end, once the feed reaches the start (trains already on their way finish their runs). Before that it says "No C trains from 9:30 PM".
  - **Coming back:** `resumesAt()` returns the line's first train next morning (nightGaps `firstStart`) when the notice ends after its usual last train of the night. "Until 11:30 PM" became "until about 5:15 AM tomorrow" (uptown 5:43). Tested in logic.test.js.
- **Where to board, update (Dec 1): Moynihan from its official map.** The owner supplied Moynihan Train Hall's "Map & Directory" (moynihantrainhall.nyc, 2023-10-04; not committed).
  - It says: the train hall reaches tracks 5–16; "Access to tracks 17–21 only via the WEC" (West End Concourse, which reaches 5–21), by the stair/elevator marked "Subway & WEC, Tracks 17–21"; the hall is closed 1–5 AM ("please use Penn Station").
  - Penn's lines now follow it (17–21: "from the LIRR concourse, or from Moynihan via the West End Concourse").
  - `boardFromClosed` in hub.js swaps in wording without Moynihan from 1 to 5 AM.
  - Jason Gibbs's guide is still the source for Penn Station's own concourses (Main, Exit, NJ Transit, Central, LIRR). Both are credited in the footer.

## Open data check (Dec 1): what was found and built

- **Port Authority's own pages** (`www.panynj.gov/content/bus-terminals/en/port-authority*.model.json`):
  - Lakeland's gate per route (Oct 2023): now in hub.js `gateTable`, matched by destination in feeds.js `busTerminalRows` and shown as the usual gate. "Mt. Arlington Park & Ride" isn't in the table, so it gets no gate.
  - "Gates 50-56 and 200-234 are not wheelchair accessible … call 212-564-8484": `noWheelchairGates` in hub.js; `gateAccessHtml` in core.js flags any row at those gates (NJ Transit live gates included).
  - Express jitney tickets are sold at Gate 56 (not used).
  - No MyTerminal data feed is referenced anywhere in the site's content.
- **data.ny.gov:** nothing on tracks or gates. "MTA LIRR Delay Verification" (wkbk-y3dt) and "MTA Metro-North Delay Verification" (crxu-7hda) list every late (6+ min at destination), cancelled or cut-short train by date and number, about a week behind.
  - `scripts/build-rail-late.py` turns them into `docs/rail-late.json` (trains leaving Penn or Grand Central, last 28 days, by weekday/Saturday/Sunday; days counted from the calendar minus holidays). `.github/workflows/rail-late.yml` rebuilds it daily.
  - On the board, `lateRecord(r)` in core.js adds "arrived late 6 of the last 20 weekdays (usually 8 min)" when late or cancelled on 20%+ of days (and at least twice), next to the relay's own "usually N min late".
- **Greyhound's internal endpoint** (`pegasus.greyhound.com`): the owner approved adding the host to the environment, but Claude Code's safety check blocked the request as unauthorized access (it's Greyhound's internal driver-assignment system). Not used. The host is still on the environment's allowed list.
- **Northbound Amtrak tracks at Penn:** no open source (NJ Transit's board only has trains into New Jersey; Amtraker's NYP platform is empty; TrainTime is LIRR only). Route: an Amtrak data request.
- **"Extra service" pill (Dec 1, 3 AM, owner: "the shuttle is still running, is that correct?").** It was correct: the MTA's notice "Extra Service: [S] 42 Street Shuttle service runs overnight" (12:01–6 AM, Mon–Thu nights this week, "additional service … during planned work"). The board showed the trains with no explanation. `subwayPills` now adds an "Extra service" info pill for any line with an active Extra Service notice; it opens to the MTA's text.
- **Late-night pills during full late-night service (Dec 1, owner: "the late night pills should be gone, all service is late night now").** When every line at the hub is on late nights (`allNight` in `renderSubwayTags`, the same test as the heading's "Late-night service" tag), `#subway.all-night` hides the per-train "Late night" pills (`.ln-pill`). They still show during the evening and morning change-overs.
- **Maps, Dec 1 (owner's photos):**
  - **Tap a station to zoom in.** Any station name, in a map's list or on the map (`placeLabels` labels on every map, subway station names, the train-route map's tooltips and stop list), flies the map to street level (17.5). For subway stations it also draws that station's entrances (stairs, elevators, exit-only, from docs/subway-entrances.json): `data-zoomll`/`data-stn`, `zoomAttr()`, `stationEntrances()` in maps.js. LIRR and PATH names zoom in, but have no entrance data.
  - **Wrong shuttle-bus station.** "Free shuttle buses run between 168 St and 110 St" was matched to the 4/6's 110 St in East Harlem (a bus line drawn across Manhattan). `findStationOn()` matches a notice's station names among the line's own and the notice's affected stations first, including a name containing it ("Cathedral Pkwy (110 St)"), and drops a match more than about 1 km from the line.
  - **Opening view.** View 1 of a service-change map now opens on the affected part (closed or bypassed stretch, temporary route, shuttle buses), padded, with a "Whole line" / "Affected part" button. Whole-line suspensions still open on the whole line.
- **Layout trial switch (Dec 1, owner: "a Now, 1, 2, 3, 4 button next to the late night service pill").** `subDesign` in subway.js (remembered per device as `subDesign`), switched by the buttons in the Subway heading (`subDesignHtml`). `applySubDesign()` runs after each subway render, before `holdHeights`:
  - 1: "not running" notes as one short line each (`.nc`).
  - 2: an Express section with no trains folded into one line (`.xfold`).
  - 3: body `.subd-slim`, a smaller masthead and one-line elevator notices.
  - 4: a platform in another station (`.plat-where`, Times Square's A C E) as a small card (`.ace-mini`), with hub.js `platCols4` moving the 7 into that column.
  - Measured in the 2-board view with Buses hidden (Times Square, Dec 1, 3:48 AM): Now 794px over, 1: 466, 2: 399, 3: 215, 4: 10.
  - Known rough spot: the "take the Q to Lexington Av/63 St, then the F" note is squashed.
  - When the owner picks one, make it the side-by-side default and remove the switch.
- **Trial 5 (Dec 1, owner: "keep the same layout … N and Q icons as one line … the same one line strategy with the R/W"):** `mergeSubNotes()` combines neighbouring notes of the same kind in a section into one row with the bullets side by side ("No express trains late nights. N/Q trains run local until 5:52 AM / 5:46 AM"; "No R/W trains until 5:50 AM / 6:35 AM. Use the N."; advice per line when it differs). Every design now sets its own body class `subd-vN`, so `holdHeights` starts afresh on a switch. Measured: N Q R W card 1160 → 1080px; the board is still 718px too tall in the 2-board view (799 today).
- **Late-night tag opens the map (Dec 1, owner).** The Subway heading's "Late-night service" tag is now a link to the MTA late-night subway map (`MTA_NIGHT_MAP`, new tab, ↗), like the per-train pills that are hidden while every line is on late nights. PATH's tag is unchanged (the MTA map doesn't cover PATH).
- **Pills and trials, Dec 1 (owner):**
  - **Pills on one line:** `.late-pill { white-space: nowrap }`, so "Stops skipped" no longer wraps to two lines (all boards, all layouts).
  - **One "Reroute" pill:** a train with both Stops skipped and a reroute/part-suspended notice gets one "Reroute" pill with both notices and both maps (`changePill(route, dir, key, skip)`).
  - **Switch:** now Now · 1 · 3 · 5 (2 and 4 removed; 3 is 1 plus the slim top).
  - **`subNoteShort`** edits the note's parts (drops the `.src` alternative, keeps the `.how` advice whole). It used to cut the markup mid-tag, which left "take the Q to Lexington Av/63 St, then the F" as tiny black text.
  - **Times Square, 2-board view, Buses hidden, 4 AM:** Now 729px over (was 799), 1: 424, 3: 240, 5: 648.
- Design 1/3 short notes: bigger line icons (1.35rem; owner, Dec 1). Measured after: Now 706px over, 1: 463, 3: 280 (the bigger icons cost ~40px).
- Design 1/3 short notes, follow-up (owner, Dec 1: "only alter the notice icons"): only the note's own line icon (`.nc .it > .bullet:first-of-type`, e.g. the 2 in "2 local until 6:04 AM") is enlarged to 1.75rem, centred on the text. A tried grid layout for the whole card was undone at the owner's request and never shipped.
- Trial design 3 removed (owner, Dec 1: "Option 3 does not solve the issue"): the switch is Now · 1 · 5; the slim-header CSS (`subd-slim`) is gone; a saved choice of 3 falls back to Now. Finding the same night: the extra height is not the pills (removing every notice changed 0px; 675px over at 4 AM), it is the late-night "runs local / no trains until" lines; Times Square has not shrunk to fit since Nov 26 (the iPad jumping fix).
- Design 1 icons (owner, Dec 1: "change all icons to be the same size as now on all boards but exclude the nqrw"): on every board, short-note icons match the Now layout (lead icon 2rem like the train rows, icons inside the text at the normal inline size); only the N Q R W card (`section.stn[aria-label^="N, Q, R, W"]`) keeps the larger short-note icon. The N Q R W is the Times Square fit problem; other boards fit already.

### Dec 1 (late): layout trials settled; Times Square full screen fits
- **Short notes (trial 1) are now the computer layout** (owner: "implement option 1 on 2 boards view … mobile to remain how it's been"). `subDesign` is no longer a switch: 1 when the board is computer width (`SUB_WIDE`, min-width 961px; the 2-board view's frames and full-screen computers), 0 on phones (and the side-by-side page's Phone mode). Crossing the width redraws. The Now/1/5 switch, trials 2/4/5 (`xfold`, `ace-mini`, `mergeSubNotes`, `platCols4`) and their CSS are removed. Icon sizes from the last trial edits stay (Now-size icons, larger on the N Q R W card).
- **Full screen on a computer at a subway hub** (owner: "rework the full screen non multi board view to fit them all in"): `fitPlatsFull()` (notices.js, called from renderSubway before holdHeights and from fitSubZoom) adds `body.sub-fit` when not framed, computer width, Subway view. Each direction of each platform card becomes its own card (line bullets + name repeated; `dir-more`), in the order they show; the cards flow down N columns (3–6, no narrower than 16.5rem) as contiguous groups in station order (smallest tallest column), and `.main-sub` is zoomed to the largest size (1 → 0.6, steps of .05) where every card is on the screen. Masthead shorter, elevator notices one line ("What to do instead" hidden; the – still minimizes). Sized once per width + bus panel + layout (key in `.main-sub` `data-fit`, column per direction in `data-fit-cols`); a refresh re-places the same columns and only steps the size down if they no longer fit (the Nov 26 iPad jumping came from re-sizing every refresh).
- Measured tonight (4:30 AM, late-night service): 1180×820 buses hidden 65% / 6 columns, buses shown 60% / 4; 1440×900 70% / 6, 65% / 4; 1920×1080 85% / 4, 80% / 4. All fit; refresh keeps size and columns.
- **Fix, same night (owner's iPad screenshot: "the icons look inconsistent and a little weird"):** Safari applied CSS `zoom` to boxes and icons but not to text, so names wrapped into 3–4 lines, times ran into the next card and icons looked too small. `fitPlatsFull` now scales `.main-sub` with `transform: scale(z)` (laid out at `100/z`% width, origin top left, the freed space returned with a negative bottom margin, re-set on each redraw; `fitScale()` / `data-scale`). Nothing inside `.main-sub` is position fixed/sticky (checked), so the transform doesn't move any pop-ups. Same sizes as before (1180×820: 65%/6 columns buses hidden, 60%/4 shown). Penn/Grand Central's own `fitSubZoom` still uses CSS zoom (not reported as a problem; consider the same switch if it shows on the iPad).

### Dec 3: delay notices get a map
- Owner: "there is no map for the service advisory for ABCD" (live: "[A][B][C][D] trains are running with severe delays … Some [A][D] trains will make local stops", desc "…debris … near 135 St"). `changeModel` only maps suspensions/reroutes/skipped stops with affected stations, so delay notices never had one.
- New in maps.js: `delayModel(n)` for subway notices typed "…Delays": the notice's lines, the places it names (`delayPlaces`: "near/at/approaching/outside/by X", "between X and Y"; on one of the notice's lines first, so 135 St is the B C's, not the 2 3's; times ignored), and live trains off their usual stops on those lines (`liveDetours`). A map only when there's a place or a live detour. `openDelay`/`drawDelay`: the lines side by side in their colours (redrawn on zoom), a red ring + "⚠ 135 St · Problem here" label, You are here, dashed live detours, names and entrances zoomed in, opens on the problem spot + the hub with a "Whole lines" button; the MTA's text under the map.
- "See map" on the notice (alerts list and service-notice strip, via `mapBtn`) and inside the Delays pill on rows (`delayMapBtn`). `openChange` falls back to delay models.
- Test: tests/maps.test.js "A delay notice that names a place…" (synthetic notice).
- **Clean-up, same day (owner's iPhone screenshot: "this looks very rough"):** the problem ring sat off the line on the grid-turned map (a custom pane outside leaflet-rotate's `rotatePane`; now created inside it: `delayRing`, also holding the station dots above the lines). Lines are drawn once per colour (A C blue, B D orange) side by side with one white edge under all of them; every track piece is oriented north→south first, so the side-by-side offset lands on the same side (mixed directions put the colours on top of each other and made them jagged). Smaller station dots at middle zooms.
- Testing note: the local tests can't reach the CDN for leaflet-rotate; with `LEAFLET_ROTATE_FILE=<scratch copy>/leaflet-rotate.js` all map tests pass (the "map turned to the grid" failure seen locally was only that).

### Dec 3: entrances at every station; station lists under the maps
- Owner: "some stations do not show entrances/exits on maps … verify they all have them". 14 of 496 had none (222, 718, 725 Times Sq 7, A12/D13 145 St, A32/D20 W 4 St, A38 Fulton, J27/L22 Broadway Junction, L03 Union Sq, M08 Myrtle-Wyckoff, Q01 Canal, R09): the MTA's entrances data files each entrance under ONE station of its complex. `scripts/build-subway-entrances.py` now also reads the MTA "Subway Stations" open data (39hk-dx4f, station → complex) and gives a station with none of its own its complex's entrances (stations with their own keep them). All 496 have entrances; test "Every subway station has entrances" guards it. (The weekly rebuild-data workflow runs the script.) Entrances still show only at the map's chosen stations (advisory ends, transfers, the hub, the problem spot) plus any station tapped (Nov 24 rule).
- Owner: "many maps do not have the list of stations under the map to zoom in". `zoomListHtml()` (maps.js) chips under: the subway service-change map view 1 (`changeZoomList`: You are here, closed/skipped stations in line order, the open ones either side; a whole-line suspension lists the ends), the delay map (problem spot, the stations either side on each line, live last stops, You are here), the LIRR map view 1 (affected stations). Already had lists: reroute map, change view 2 (transfers), LIRR view 2, PATH.
- **Bug found on the way (phones):** the change dialog's click handler did `closest('[data-view]')`, which matched `<body data-view="departures">`, so any tap inside the map dialog (a station name on the map or in a list) reopened the map and cancelled the zoom. Now `closest('#change [data-view]')` with a numeric view only.

### Dec 4: Herald Sq and Columbus Circle boards, weekend mode, NJ Transit stations, one elevator box, no empty page at the bottom
- **Two new boards** (owner: "build 34 St Herald Sq and 59 St Columbus Circle … make sure all features remain consistent"). Both are subway-first like Times Square (`layout: 'subway'`, fixed platform columns `platCols`), built from `tsq.html`, with the full feature set: station bar and menu, side by side, To the airport (`airport-buses-hsq/col.json`), elevators, buses (MTA Bus Time stops in hub.js), alerts, maps, flip board, late-night/weekend/holiday tags.
  - **Herald Sq** (`hsq.html`, "The Herald": paper masthead, Playfair Display nameplate, dateline kicker between rules, double rule over the 6 Av orange and Broadway yellow). `D17` B D F M, `R17` N Q R W. **PATH 33 St** in the side panel above the buses, like Penn's: hub.js `path: true, pathStation: '33S', pathName`. Engine changes for any hub with PATH: `hubBoard` takes the PATH times and alerts loadBoard already fetches (`extra.path`, `extra.pathAlerts`); `parsePath` reads `HUB.pathStation`; the PATH heading uses `HUB.pathName`; the PATH map's star says the hub's name and `HUB.pathWalk` (default 5 min). Bus note links Penn (a block west). On phones the side tab says **PATH & buses** (`sideName`, and the heading in refresh.js `HEADINGS.buses`, when `HUB.path`); in hsq.html `.path-part` comes before `.bus-part` so PATH is on screen first on desktop, and its heading has no top margin when it starts the panel (style.css, next to `.bus-h:first-child`). Smoke test "Herald Square shows PATH".
  - **Columbus Circle** (`col.html`, "The Globe": navy and silver, a wire globe in the masthead `.motif`, DM Serif Display). `A24` A B C D, `125` 1.
  - Data: subway-data, subway-guide, subway-rules/times, airport buses and penn-elevators.json rebuilt with the new stations (the weekly workflow reads hub.js, so they stay in).
  - Phone station bar: six stations now fit (names wrap to two lines; more than fit scroll sideways, starting at this board's station).
  - Fixed on the way: the reroute dialog's list said "Stops from Grand Central" on the Port Authority and Times Sq boards; it now names the train's first station.
- **Weekend mode** (all boards; notices.js "weekend mode"). From Friday 5 PM to Monday 5 AM (Tuesday 5 AM after a Monday holiday; from Thursday 5 PM when Friday is one, Dec 25; 5 PM/5 AM on the clock the weekend the clocks change):
  - "This weekend" card at the top of the subway section (`#weekend`, made by the script before `#subway-notices`): one line per planned change on the board's lines, under **Now** and **Later this weekend** with its times, four shown and the rest behind "N more". A line with a map opens it (later ones too: `wkExtras` joins `changeModels`, and `happeningNow` keeps them off the train rows until they start); others open the MTA's text.
  - Source: `PennFeeds.weekendNotices(end)`: the hub's subway notices through the relay with `ahead=` hours to the weekend's end, parsed with `parseAlerts(…, { until })` so later periods are kept; same filters as the board (`subwayKeep`, `reachableFromPenn`); planned work / reduced service / suspensions / reroutes / skips only (not live delays). Fetched every 3 min. Notices with the same text now keep all their periods (`parseAlerts` merge).
  - Platforms with a line changing this weekend come first on phones and carry a "Changes this weekend" chip (desktop columns don't move). Weekday-only notices (all periods outside the weekend, or "weekdays"/"rush hours") go last in the notices strip, dimmed.
  - Add `#weekend` to a board's address to see the coming weekend on a weekday. Tests: logic.test.js (window times; card, maps, weekday notices).
- **Relay: NJ Transit station parameter** (deployed Dec 4). `/njt?station=SE|HB|NP|…` gives that station's departures and messages (no arrivals; those are New York's); cached 60 s per station, messages 5 min, last good copy 6 h per station (`njt-last-XX`). `/njt` with no station is New York exactly as before. `/njt-day?station=` too. Bad codes get a 400. Checked live: NY 19 departures + 14 arrivals; SE, HB and NP each 19 departures (SE and NP with tracks).
- **One box for elevators and escalators** (owner's screenshot: three one-line notes, two of them the same escalator). `elevatorsHtml()`: closed, one line naming what's out, elevators first ("Elevator out: Landing to mezzanine · 2 escalators out: 7 platform to upper mezzanine"); open, a row each with its return time and "What to do instead"; the same outage twice is one row; the station's lines only when they differ. Open/closed is remembered (`localStorage eneOpen`). The Alerts tab lists the rows under its own heading. The old per-note minimize is gone for elevators (events keep it).
- **Bug: scrolling past the fine print into empty green** (owner, on a phone). The page never got shorter (holdHeights' `pageMax`, the Nov 26 fix for Safari pulling the view up), and a phone tab switch kept the longest tab's height: Penn's Alerts tab had 2,819px of empty page under the footer, Buses 3,915px. Now a tab switch lets the height go (`releasePageHeight`), the held-height key includes the view, and every second spare room is let go when it's out of sight or more than a third of a screen of it is showing (a little is still kept while the reader is at the bottom, so the Nov 26 fix holds). Test: scroll.test.js "No empty page under the fine print". (Dec 15: CI on its slower machine once read 9px under the fine print 1.5 s after the switch to Departures: room left by something that got shorter after a switch goes on that once-a-second check, so the test now waits up to 4 s for it.)

### Dec 4 (overnight): owner's fixes from the live boards

- **The F called "express in Brooklyn" at 3 AM.** Planned work had Coney Island-bound F trains skip 4 Av-9 St, 15 St-Prospect Park and Fort Hamilton Pkwy, so live trains went 7 Av straight to Church Av, the same jump the express F makes (the live feed still labelled them plain "F"). The diamond now also needs the hour: `subway-rules.json` `diamondHours` (scripts/build-subway-data.py: when the timetable's 6X, 7X and FX trips run, by day type, merged spans in minutes after midnight) and `diamondHour()` in feeds.js (20 min either side; last night's service counts past 24:00). Express F: weekdays 7:07-8:55 AM and 4:26-6:30 PM. Test: logic "Express F (diamond) only in its timetable hours".
- **Herald Sq's N Q R W notes used Times Square's sizes.** The Dec 1 rule keeping the larger short-note icons on the N Q R W card matched any card with those lines; it is now Times Square only (`body.hub-tsq`).
- **Short notes on computers, the MTA's way** (owner: "I don't like that the letters are mixed in"). `subNoteItem()` (subway.js): the line's bullet in the left column under the trains' bullets (faded, like a phone's not-running row), then "No trains until 6:44 AM · use the (D)"; small bullets only for other lines.
- **Side by side looked blurry at the top on an iPad.** split.html had no `theme-color` and its bar scrolled with the page, so Safari softened it under its top edge. Now: `theme-color` #121815, `viewport-fit=cover`, the bar `position: fixed` with the safe-area inset.
- **59 St-Columbus Circle overnight: nothing uptown** (owner: "we need service advisories explaining how to get uptown and alternative options"). FasTrack: no A north of 59 St and no D between 161 St and 59 St, Mon-Fri nights. Three changes, for any board:
  - `suggestionHtml` only suggests lines with trains going that way now. It had been "No A, use the D" and "No D, use the A", because each notice names the other line.
  - It no longer suggests backtracking ("the D downtown to 42 St, the 7, then the 1") when the guide's walk is to a line going your way: "Walk through 59 St-Columbus Circle to the 1."
  - A line that ends here under a notice but still leaves the other way reads "No uptown D trains", not "No D trains at 59 St-Columbus Circle".
  - New **advisory card** (`dirAdvisory`, style `.dir-adv`) at the top of a direction when nothing leaves the platform that way and a suspension or reroute notice covers one of its lines: the MTA's headlines; "How to go uptown instead" with the hub's other platforms going the same way (live next train), the MTA's shuttle bus line(s); the MTA's "Travel alternatives" folded; a map per notice. `mtaAlternatives(desc)` reads the notice text. Test: logic "Suspension advisory".

### Dec 4 (early morning): airport sheet, the D's map, buses at night, choosing four boards

- **The board scrolled behind the To the airport sheet, and Close went to a blank white screen** (owner, 59 St, on the iPad's side by side). Any open sheet now holds the board still: `html:has(dialog[open]) { overflow: hidden }` (the scroll bar's space kept) and `overscroll-behavior: contain` on the sheets. The white screen came from history: each sheet adds a Back step so a phone's Back closes it, and Close undid it with `history.back()`, which inside a side-by-side frame can move the whole iPad page. Now (maps.js `sheetEntry`): no Back step inside a frame; on a board's own page Close only undoes the step this page added (a token per page load), and a step left from before a reload (iPhone Safari reloads tabs it set aside) is cleared on load. Tests: logic "A sheet holds the board still…", "Side by side: a sheet inside a board adds no Back step".
- **The D's map drew it running 59 St to 125 St** while "No [D] between 161 St and 59 St" (no uptown trains). Two causes:
  1. Each line's `normal` station list in subway-data.json was sorted by stop id, so the D's 125 St (A15) and 59 St (A24) came first and "the station next to it" was wrong (the list under the map showed 7 Av). build-subway-data.py `line_orders()` now lists stations in running order: the busiest stopping pattern (southbound), with other patterns' stations slotted in beside their neighbours, and a one-off detour's stations (under 2% of trips) at the end. Same stations, new order only.
  2. A stretch was drawn closed only between two closed stations. The MTA lists the stations in between, not the ends where trains still stop. `stretchEnds()` (maps.js) finds the open stations next to the closed ones that the notice names after "between", and the piece from them to a closed station is closed too. When the MTA lists the end itself ("no [A] between Inwood-207 St and 59 St"), nothing is added. Test: logic "Change map: the stretch to a named end station is closed too".
- **Buses at night, like the subway** (owner: "Do we have late nite bus services that should be treated differently like the subway?"). Yes: at Columbus Circle only the M104 runs all night and the M7 hourly; the M5, M10, M20, M31 and M57 stop (the M20 until 7:24 AM). Bus Time lists only buses on the road, so those showed "none due soon". New `scripts/build-bus-hours.py` → `docs/bus-hours.json` (~15 KB, weekly with the other MTA builds): for every bus stop in hub.js (scripts/hubs.py now reads `busStops`), each route's first and last bus and every gap of 30+ min, for a sample Wednesday, Saturday and Sunday. With nothing live, `busNextScheduled()` (buses.js) gives the timetable's next bus: an hour or more away, "No buses until 5:38 AM"; nearer, "next 4:44 AM · timetable"; inside a short gap, "none due soon". Also found: the downtown M101 at Lexington Av/E 45 St (Grand Central) makes no stops there from about 6:48 AM to 9:44 PM on weekdays.
- **Buses with nothing coming go to the bottom** (owner: "so arriving bus info is at the top"). Rows keep hub.js order within each group: live times; then none due or the timetable's next; then not running. The Newark Airport Express row sinks too when its next bus is an hour or more away.
- **The Newark Airport Express was listed three times at Herald Sq** (owner: "Why is this listed 3 times?"). It is one bus calling at Grand Central, Bryant Park and Port Authority in turn, all within the 15-minute walk. The bus list now shows only the nearest pickup; the stop map and the airport helper still have all three.
- **Choosing the four boards** (owner: "I need to be able to customize the 4 boards layout"). split.html "4 boards" has a picker for each place (saved as `splitFour`); picking a board already shown swaps the two, as with two boards. Test: smoke "Side by side: the four boards are chosen and kept".

### Dec 4 (dawn): daytime-start banners, the A at 59 St, the N's map; express buses at Columbus Circle

- **No banner before the M and R started** (owner at 4:54 AM, Herald Sq: "There is no daytime banner about the M train starting"; "Same with the R"). Within the hour before a line's first train, its night note becomes a heads-up: "Daytime service on the uptown M starts at 5:50 AM, in 56 min. Until then, use the F." (`renderSubway`, the night gap's countdown; the express switch has the same: "Express D service starts at …. Until then, D trains run local."). The time is the first live train if one is listed, else the timetable's.
- **"Daytime service has started on the B" with the B 32 minutes away** (owner at 5:38: "it's very delayed"). The banner goes up when the first train leaves its terminal, so it now says when that train gets here: "The first B is due here at 6:10 AM, in 32 min." (night gaps and express switches; merged banners keep each line's time).
- **59 St-Columbus Circle, A trains at 4:58 AM** (owner's screenshot): "No uptown A trains until 5:00 AM" with an uptown A 7 minutes away, and "The last downtown A train leaves at 4:59 AM … then no downtown A trains until 5:00 AM". The FasTrack notice ("no A between Inwood-207 St and 59 St") lists 59 St itself, so both directions looked suspended. `suspensionNote` now:
  - `stretchDirAt()`: at a station named as an end of the closed stretch, only the direction into the stretch is closed (downtown A trains leave 59 St as usual).
  - Live trains listed that way well inside the suspension's hours mean it isn't in effect here: no note.
  - No note in the suspension's last 10 minutes, and no "last train" note when service is back within 10 minutes of it.
- **The N's delay map drew three routes** (owner at 5:40, Times Sq: "I also don't think this map is correct"): the usual route over the Manhattan Bridge, the late-night route through the Montague tunnel, and the few rush-hour trips to 96 St on 2 Av. `build-subway-data.py` now records how many trips use each drawn path, hour by hour (`use` in subway-shapes.json), and `linePaths()` (maps.js) draws the paths running within an hour either side of now (a path with under 3% of the trips never counts). A closed or affected station on a path not running now still brings its path in. Dots are drawn only on the drawn track.
- **Express buses at Columbus Circle** (owner: "any Staten Island express bus services … potentially any express busses since they are basically the same as NJT busses"; "for now just do 59th street and we can consider more later"):
  - Under their own "Express buses" heading after the local buses, with green route badges (`EXPRESS_BUS` in buses.js; `express: true` on a stop in hub.js).
  - Central Park S at 6 Av (stop 404923): SIM1C, SIM3C, SIM4C, SIM33C, SIM3, SIM10, SIM30; Central Park S at 7 Av (401014): BxM2. Each row names where the route goes (`to` in hub.js), since the Staten Island routes share a stop.
  - `dir` on a stop: only buses going the way that picks up there count (Bus Time lists the SIM30 at 404923 on its way into Midtown too, dropping off).
  - The timetable's hours come from the Staten Island GTFS (gtfs_si, now in the weekly rebuild). Most express routes are weekday only, so "No buses until" looks up to a week ahead and names the day: "No buses until Mon 2:00 PM". Express routes not running are listed soonest first.
  - Bus Time writes "BXM2"; matching is case-insensitive. No fare is stated (the MTA's express fare is on its site).
  - More stops later: the same `express`, `dir` and `to` fields on any hub's `busStops`.
- **Idea for later (Atlantic Terminal):** Barclays Center events (the board's eventVenues has none yet).

### Dec 4: Union Sq, Jackson Hts and Atlantic Terminal

Owner: "Let's build 7, 9 and 6 now"; "make sure all features remain consistent across the boards". All three run on the shared engine from their docs/hub.js entries, and appear in the station bar, side by side and the tests by themselves.

- **14 St–Union Sq** (`usq.html`, "Metronome": the square's giant public clock). Graphite masthead, an amber LED-dot field, the clock in amber Space Mono, tick marks over the 4 5 6 green, L grey and N Q R W yellow. Subway-first like Times Sq: `635` 4 5 6, `R20` N Q R W, `L03` L (L directions "8 Av" and "Williamsburg and Canarsie"). Buses from MTA Bus Time: the M14A and M14D SBS both ways on 14 St, and the M1, M2 and M3 uptown on Park Av S.
- **Jackson Heights** (`jh.html`, "Diversity Plaza"). Marigold masthead, a dotted textile field, a woven band in the E/F/M blue-orange, the R yellow and the 7 purple; brown type. `G14` E F M R and `710` 7 (elevated, "Flushing line, 74 St–Broadway"). Buses: the Q70 LaGuardia Link first, then Q33, Q49, Q47, Q53 SBS, Q32. Citi Field events (`eventVenues`).
- **Atlantic Terminal** (`atl.html`, "Weathering Steel": the Barclays Center's rusted-steel lattice). A rail board like Grand Central: LIRR departures and arrivals from TrainTime (`lirrCode: 'ATL'`, stop `241`; every train goes to Jamaica: "change there for the rest of Long Island"), with subway `235` 2 3 4 5, `D24` B Q, `R31` D N R, and buses on Flatbush, Atlantic and 4 Av. No line chips (one railroad: `.chips[hidden]` now hides them). UBS Arena events (change at Jamaica); Barclays Center events still to come.
- **Airport helper away from Midtown** (airport-hubs.js). The old helper assumed a Midtown hub: Penn was "8 min" on any 1 2 3 or A C E, everything else a walk.
  - Every ride is timed from the subway guide (`subwayGuide.rides`, `HUB_TARGETS` in build-subway-guide.py: 34 St-Penn, Herald Sq, Grand Central, 42 St-Port Authority, Times Sq, and the stations by the WTC PATH). `hubRide()` takes the slowest of the hub's lines that go there (any of them will do).
  - To Penn: the 1 2 3 or A C E straight there, or N Q R W / B D F M to Herald Sq and the walk. To Grand Central: the S, the 7, or now the 4 5 6. To Port Authority: a walk up to 15 min, else the A C E to 42 St or a train to Times Sq and the walk (Columbus Circle now says the A or C, not a 23-minute walk).
  - Newark by PATH: from the nearest 6 Av PATH station within 20 min (Union Sq: 14 St), else the subway to Penn and the walk to 33 St (Columbus Circle no longer walks 36 minutes). PATH to Newark from World Trade Center by whichever line gets there first: the E, the 1 (WTC Cortlandt), R W (Cortlandt St), 2 3 (Park Place), 4 5 (Fulton St), A C (Chambers St).
  - The LIRR: from Atlantic Terminal itself (no subway leg; never to Woodside, which is the wrong way); from Penn only when Penn is 15 minutes or less away (not from Jackson Hts: back through Manhattan to Long Island).
  - Jackson Hts: the Q70 from right outside, with no subway ride (build-airport-buses.py: at the hub's own station, no "ride out and back"), "Free (the Q70 LaGuardia Link)".
- **Dawn banners name the direction when the two differ.** At Union Sq the downtown W started at 6:21 and the uptown at 7:21; the banners now say "Daytime service has started on the downtown W" and "Daytime service on the uptown W starts at 7:21 AM".
- Data: subway-data, subway-guide, bus-hours, airport-buses-{usq,jh,atl}.json and penn-elevators.json rebuilt with the new stations (the weekly workflow reads hub.js).
- Tests: the three pages in smoke (phone, computer, side by side) and airport (every board); airport.test.js "Away from Midtown" checks the Q70 at Jackson Hts and the LIRR from Atlantic Terminal.

### Dec 4 (morning): Express and Local follow the MTA's tracks; no overlapping text side by side
Owner at Jackson Hts, 6:45 AM: "Is the F supposed to be local?", then "I want to make sure express and local tracks are not being mixed up" and "If the MTA classifies trains as local or express we should default to their guidance."
- **The bug.** The timetable rule (scripts/build-subway-data.py `service_rules`) looked at each train's next three stops for a stop only locals make. Uptown from Jackson Hts the F runs express to Forest Hills, then stops at 75 Av, which the weekday E skips, so the F (and the early-morning E, with a "Late night" tag) were filed as Local. The same mistake hit the D uptown at 59 St, the Q downtown at Herald Sq and Union Sq, the N uptown at Union Sq and some N and D trains at Atlantic Av. Fixed: a train already past the locals' stops counts as express from there, whatever it does further on. The rebuilt subway-rules.json/subway-data.json differ only there (and in those lines' late-night switch times).
- **The MTA's own track decides first now** (docs/feeds.js `trackKind`). The MTA's live feed gives every train's track at every stop (NYCT extension 1001: actual track where signals report it, else the planned one). Lettered lines: tracks 1 and 2 local, 3 and 4 express (A1, D4); numbered lines: 1 and 4 local, 2 and 3 express. Used only where both kinds of track are in use in that direction right now; two-track lines (the 7, the L, the shuttle, the B and Q at Atlantic Av) and a direction down to one track fall back to the stops.
- Checked against the stops across the whole system (scripts/check-subway-tracks.py, Dec 4 7 AM): 21,468 pairs agree (the train on the local track makes the stops the express skips); the only station that doesn't follow the numbering is 125 St on Lexington Av (621), not a hub, listed in `TRACKS_UNLIKE_THE_REST`. Run the script when adding a hub.
- Where the track and the next stops tell different stories, a note under the train, like the diamond 7's: the N at Herald Sq uptown is on the express track, then stops at 49 St ("local after Times Sq-42 St"); the N at Times Sq downtown is on the local track, then skips 28 St ("express after 34 St-Herald Sq"); a rerouted Q at Atlantic Av on the express track "stops at DeKalb Av". No note where lines simply part (the B and D from the F and M at Herald Sq).
- What changed on the boards (live, Dec 4 7 AM): the 4 and 5 uptown at Atlantic Av (express track, were Local); the B and D uptown at Herald Sq (express track, were Local); the B downtown at 59 St (local track, was Express: it joins the D on the 6 Av line, same stops after).
- **Overlapping text in "2 boards" on an iPad**: the boards are drawn 1150 wide and shrunk; iPad Safari enlarged their text but not their columns, so the minutes ran over the station names. `text-size-adjust: 100%` on every board and on split.html; the minutes column can widen (`minmax(6.8rem, max-content)`) and the "Stops skipped" kind of tag wraps only when the name column is narrower than it.

### Dec 4 (morning): game warnings from the sports schedules (until the Ticketmaster key)
Owner: "I also have a lot of sports data with diamond weather ... can we use that until I get a Ticketmaster key". Diamond Weather has no server of its own: it reads the MLB's schedule and ESPN's public scoreboard in the browser. scripts/build-events.py (daily, events.yml) now reads the same sources: the MLB (statsapi.mlb.com) for the Mets at Citi Field and the Yankees at Yankee Stadium; ESPN (site.api.espn.com, unofficial, no key) for the Knicks and St. John's at Madison Square Garden, the Nets and Liberty at Barclays Center, the Giants and Jets at MetLife Stadium. Only games at those venues; a source that fails keeps its last copy.
- Atlantic Terminal now warns of Barclays Center games (crowds in the station itself). MetLife games are in the data but on no board yet (for Secaucus or PABT's 351 later).
- Concerts and shows still need Ticketmaster (relay `/events`, `TICKETMASTER_KEY`); the board drops a second listing of the same venue and start, so ESPN and Ticketmaster can run together.
- ~~Ticketmaster key: concerts at MSG, Barclays Center, UBS Arena.~~ (Dec 11, owner: "I cannot make a ticket master API it requires a business email": no key coming. The relay's `/events` code stays, unused. Games come from the leagues' own schedules; concerts and shows need another way, see "Dec 11: no Ticketmaster key".)

## Dec 5 (evening): skipped-stop maps, express further on

- **Skipped-stop maps mark only skipped stations (owner: "express doesn't mean it stops running").** The MTA's affected list for a skip notice also has the stops trains make: the 6's "runs express from Hunts Point Av to Pelham Bay Park … Trains stop at Parkchester" marked all three skipped; the uptown 6 had Grand Central and 125 St; the 7 had Woodside, Junction Blvd, 46 St and Mets. `changeModel` now keeps only the stations the headline lists after "skip(s)" (`skipNamed`, names matched by parts: "103 St" = "103 St-Corona Plaza", "Woodside-61 St" = "61 St-Woodside"); with no such list, it drops the ends of "express from X to Y" and the desc's "Trains stop at …" (`skipStillStops`). Test in logic.test.js.
- **Express further on (owner: "Atlantic terminal calls them express so let's keep them express in both directions other than the 5 on weekends").** At Fulton St the Brooklyn-bound 4 was "Local" (every train makes the same stops for five stops) while Atlantic Av calls it express. `subway-rules.json` `expressPairs[line]` (build-subway-data.py): consecutive stops each line's weekday daytime trains run between while other trains call between. feeds.js `expressAfter`: where the MTA's track doesn't decide, a non-diamond train listed local that runs one of its own line's pairs within its next six stops is express, listed as express with no note (owner, Dec 5: "I dont like the note just keep it simple it is a express train"). Its own line's pairs only, so a 6 skipping stops for planned work isn't express; the late-night 4 (local in Brooklyn), the A running local, and the 5 ending at Bowling Green stay local. Weekdays this also makes the A to Brooklyn at Fulton express (after Hoyt-Schermerhorn) and the rush-hour J/Z express after Marcy Av. Checked every board Dec 5: only the Fulton 4 changed. Grand Central, Union Sq and Atlantic Av already had the 4 and 5 express both ways (the MTA's track there).
- **Fulton St 4/5 and Cortlandt St R/W downtown: "Downtown and Brooklyn"** (owner: "it should say downtown as well as Brooklyn if all trains are not going to Brooklyn": the 5 ends at Bowling Green on weekends and evenings, the W at Whitehall St).
- **Weekend/holiday pills on every train again (bug):** advisory pills ("Reduced service", "Express to local") use the late-pill class and counted as a late-night change-over, so `no-sp` was off on 11 boards all day. Only a late-night pill (`.ln-pill`) or a line at night/morning counts now. Test in logic.test.js.
- **F "rerouted in both directions via [C]" (owner: "it should show up under the C even if the C is not running since the signs in the station will be C still"):** `readVia` now reads "rerouted … via [C]" (no "the"), so the map draws the F on the C. The station list adds the C stations it stops at, "F trains stop here · follow the [C] signs", and Jay St-MetroTech (where the temporary route starts) is no longer "No trains".
- **A line running local for planned work keeps a row in its Express section** (owner: "treat the A express to local like we do overnight and still have an express section listing it is running local"): "A · Local until 10:30 PM" (the notice's current period end; a weekday name when it ends another day), where the line usually runs express (`usual`), none of its trains are express and some are local, and not while late-night service is on (its own row says it). Its trains stay listed under Local with their "Express to local" pill.

## Dec 6: events check-up (priority 4)

- **GitHub's runners reach every sports source.** The daily "Refresh events" run (events.yml) has succeeded every day; Dec 6's built 130 events (ESPN 77, NHL 53) with no source falling back to its old copy. The MLB answered with no games (off-season, December). No hand run needed.
- **Health check (scripts/health-check.py):** live checks for the MLB, ESPN and NHL schedules (a failing source keeps its last copy in build-events.py, so the workflow alone wouldn't show it), and the daily events refresh must have succeeded within 2 days (`workflow_check`, shared with the weekly rebuild's 9-day check).
- **Last-train countdown (priority 7) was already built.** `nightGapState` gives every line that stops overnight a countdown banner in the hour before its last train ("The last downtown 3 train leaves at 10:24 PM, in 14 min."), on every board: the 2, 3, 4, 5, B, C, M, N, R, W, Z and the shuttle at the hubs that have them. The last express before late nights ("The last A express train leaves at …") and PATH's last direct train count down the same way. Lines that run all night have no last train. Owner told Dec 6; nothing to add unless they want more.
- **About page (19):** not required. Every board's footer already has the MTA/NJ Transit data notices and "not affiliated"; the Jason Gibbs boarding guides are credited where they're used.

## Dec 7: one official start and end of late nights per line (priority 1)

- **Owner, Dec 5 and 7:** "I want to have a train be the official end to the service on every line"; "I want the morning and the night to follow the same rules".
- **Rule (build-subway-data.py `night_window`, `RUN = 3`):** the night ends with the first morning train (3 AM or later) after which three gaps in a row are under 15 min; it starts with the first evening train after the last run of three gaps in a row under 15 min. One close pair doesn't start or end it. The 3's usual-route rule (Nov 26) still ends its night at Penn.
- **Chosen once per line (`official_nights`):** for each line, direction and day the rule runs at the hub station most of the line's trips pass; every other station takes the same trips as late-night trips (`trips`), and its `from`/`to` are that station's times for the official first and first-daytime trains. A trip that doesn't pass the reference station (a branch, a short run) goes by that station's own rule. Nothing changed in subway.js: `lateNightTrain` already goes by trip.
- **Result:** before, a trip passing two stations was night at one and day at the other in 21 evening and 31 morning line/direction/day combinations; now none (test "One official start and end of late nights per line"). Overnight audit (scratchpad dawn.js, Fri-Sun nights, every board): every row switches on once and off once; the only rows with no switch are stops served only at night (the 2 at 59 St, the 4 at Canal St, the N at Canal St and Cortlandt St).
- **What moved:** Sunday mornings end later where trains stay 15+ min apart with only the odd closer pair (Sunday downtown F 9:42-9:45 AM everywhere, was 5:41 at 23 St but 8:42 at 14 St; Sunday uptown 2 about 8:48-9:09 AM; Sunday uptown 4 about 8:02-8:23 AM), as the owner asked (no 6:30 cap). Evenings now start together (Sunday downtown F about 11:00 PM at every station, was 12:07 AM at 23 St).

## Dec 7: delayed-train layout E (priority 2)

- Every rail board (Penn, Grand Central, Port Authority, Atlantic Terminal, Flushing, WTC), departures and arrivals, and Port Authority's buses: `rowHtml` in core.js.
- From 2 min late (`isDelayed`, owner: "2 minutes should be the rule at this point for consistency and clarity"): the left column keeps the scheduled time, struck through (`<del>`, digits only), then "Delayed" and "Now 9:08" in amber, then the countdown. On time or 1 min late: nothing.
- "Delayed" without a new time: a train past its time and not gone ("due"), an NJ Transit arrival not yet in, or a train its railroad calls delayed or late.
- Struck through for any other change too: held (service suspended), cancelled (red).
- Gone: the "N min late" pill (`rowAlertHtml`, hidden delays) and the "N min late, scheduled …" text under the status. The board's own status "7 min late" reads "Delayed"; railroads' own text stays as sent (NJ Transit "STAND BY"). An early arrival still says "scheduled …". NJ Transit's "Possible delays" notice pill is unchanged.
- Flip-board mode: the struck time is dimmed, not lined (lines don't read across the tiles).
- "Delayed" shows only on the left (owner, Dec 7: "I only want it to show delayed off to the left. We can do waiting for track instead if it's late we should probably exclude Amtrak"). The status column of a late LIRR, Metro-North or NJ Transit departure with no track yet reads "Waiting for track". For Amtrak (its estimates are often off), buses and arrivals the board's own "N min late" / "On time" is blanked. Railroads' own text (NJ Transit "STAND BY") still shows.
- Test: logic "Delayed trains (layout E)".

## Dec 7: crowding (priority 8): what the data allows

Checked at Monday rush hour (9 AM, `?debug=crowd` and TrainTime's `/locations` directly):
- **MTA buses:** live on every board; about 85% of arrivals carry a level, a third a count ("Few seats left · 30 of 80 riders").
- **NJ Transit buses (Port Authority):** live (`passload`).
- **LIRR and Metro-North starting at Penn, Grand Central or Atlantic Terminal: not possible.** A train waiting at the platform it starts from is either missing from TrainTime's list or listed with "NO_DATA" (829 and 1323 berthed at Penn, 423 at Grand Central). Loads appear only once it has left. So no pill there before boarding; the rule stays in case that changes.
- **LIRR through Flushing: built.** Port Washington trains carry their load on the way in (425: few seats). At a station trains run through (`HUB.lirrThrough`) the pill now needs no track, only that the train is within 10 min and hasn't left Flushing yet.
- **NJ Transit trains:** `CAPACITY` still empty on all 15 trains checked. Nothing to show.
- **Subway, PATH, ferries:** no public crowding data.
- `CROWD_ALL` (testing mode, every reading incl. seats) is unchanged; set it to false for warnings only.

## Dec 7: ferries at World Trade Center (priority 5)

- A "Ferries" section on the WTC board, between PATH and Buses (`HUB.ferries`, `renderFerries` in rail-help.js). Phone tab: "PATH, ferries & buses".
- **NYC Ferry**, stop 136 "Battery Park City/Vesey St." (St. George route): toward Midtown West 39th St–Pier 79, and toward Wall St/Pier 11 via St. George, Bay Ridge and Pier 6. About 21 boats each way on weekdays.
  - Timetable: its GTFS (`http://nycferry.connexionz.net/rtt/public/resource/gtfs.zip`).
  - Live: relay `/nycferry` (trip updates) and `/nycferry-alerts`, passed through as protobuf; the site sends no CORS header. Deployed Dec 7, keeping the secret and storage bindings (`keep_bindings: ["secret_text","kv_namespace"]`).
  - The feed lists only a boat's next stop or two. A time at Vesey St is used as is. A time at an earlier stop carries its delay forward, using `pre` (the trip's scheduled times before Vesey). A boat listed only at stops past Vesey has left.
  - Alerts for route SG or stop 136 show above the times.
  - Terms (ferry.nyc/developer-tools, read Dec 7): a non-exclusive, revocable right to use the feeds. No logos are used.
- **NY Waterway**, "Brookfield Place/Battery Park City": Hoboken NJ Transit Terminal, Hoboken 14th St, Paulus Hook, Port Imperial, and the South Amboy boats (Pier 11, Midtown, South Amboy).
  - Its GTFS comes from Trillium (`http://data.trilliumtransit.com/gtfs/nywaterway-nj-us/nywaterway-nj-us.zip`; valid to Apr 1, 2027). Its own site has no GTFS (403).
  - There's no live feed, so these are scheduled times only. Buses in the same file (Edgewater) are left out.
- `scripts/build-ferries.py nycferry.zip nywaterway.zip` writes `docs/ferry-data.json` (about 60 KB): 28 days of departures by destination. It's in the weekly rebuild (continue-on-error) and the health check (needs 7+ days ahead).
- Rows: destination, operator (and via), "next in N min", "live" / "live, N min late" / "scheduled", then the next three times within 90 min. When nothing is due, it says when the next boat is.
- Test: logic "Ferries at WTC".

## Dec 7: starter script for new subway boards (priority 6)

`scripts/new-subway-board.py ID "Name" --code ABC --ll lat,lon --station 'A41=A,C,F:platform name' [--station ...] [--kicker "Brooklyn · Downtown"] [--walk 4] [--dry-run]`

What it does:
- Copies `docs/can.html` to `docs/ID.html`, with the new name, kicker and a plain look.
- Adds a hub.js entry at the end. The live feeds, notice filter, tab line list and directions links are worked out from the lines.
- Adds a theme stub to style.css (colours, masthead, flip tiles).
- Puts the board in tests/smoke.test.js (board list, side-by-side list, frame regex), tests/airport.test.js, docs/board/README.md, and the cache-stamp command above.

It doesn't guess anything else. These are marked TODO in hub.js and printed at the end:
- each direction's words (`dirs`)
- nearby bus stops
- the elevator feed name
- tab colours
- the theme design

It then prints the data rebuilds to run (scripts/hubs.py reads hub.js, so the builds pick the board up). It's tried on a scratch copy with Jay St–MetroTech (A41 A C F, R29 R): the page loads in the smoke test and hubs.py reads it. Nothing was added to the real board.

## Dec 7: express buses on every board

Owner, Dec 7: "have we expanded their implementation to all boards? I specifically want to include any Statton Island busses if they are within the station radius like we currently operate."

- Every MTA express route (SIM, X, BM, QM, BxM) that picks up within 450 m of a board, at its nearest stop. 450 m: Columbus Circle's furthest express stop was 426 m.
- Each route counts only buses going the way that picks up there (`dir`). From Manhattan that is outbound, except the BxM18 downtown at Herald Sq and 23 St.
- Routes per board: Penn 2 (SIM23, SIM24 on W 34 St at 8 Av), Grand Central 47, Herald Sq 33, WTC 22, Times Sq 19, 23 St 16, Union Sq 9, Canal 8, Columbus Circle 8 (unchanged), Port Authority 5.
- No express pickup within 450 m: Jackson Hts, Atlantic Terminal, Flushing, W 4 St, 14 St/8 Av, 14 St/6 Av. None listed there.
- How the stops were picked:
  - Scratch scripts, not in the repo. They read the six MTA bus timetables (`rrgtfsfeeds.s3.amazonaws.com/gtfs_{m,bx,q,b,busco,si}.zip`).
  - They found every stop within 450 m where an express trip picks up (pickup_type not 1), then kept each route's nearest stop.
  - Destination names (`to`) were cleaned by hand from the timetables' headsigns.
- To redo: rerun that search and edit hub.js. Then run `python3 scripts/build-bus-hours.py gtfs_m.zip gtfs_bx.zip gtfs_q.zip gtfs_b.zip gtfs_busco.zip gtfs_si.zip`. All six are needed: express routes are in the Bronx, Queens, Brooklyn, MTA Bus Co. and Staten Island files.
- Fixes found on the way:
  - `scripts/hubs.py` kept only the last entry for a stop listed twice (local and express, or express each way). Port Authority's and Grand Central's local routes at shared poles had lost their timetable hours. It now merges them (bus-hours.json: 258 → 270 stop/route pairs).
  - The board fetches each stop once.
  - The relay returns up to 30 buses per stop, not 12, so locals can't crowd out the express buses.
  - Bus alerts: the MTA's feed says "BXM2"; the boards say "BxM2". BxM alerts never matched, Columbus Circle included. Case is now ignored.
- Grand Central's list is long (47 routes). Routes not running sit at the bottom with "No buses until …". If it's too much, a per-board limit or a "show all" fold is the next step.
- Test: logic "Express buses on every board".


## Dec 7: six more subway boards (priority 11)

Owner, Dec 7: "Let's build 1-6 right now" (47–50 Sts, Lex/53 St, Lex/59 St, 86 St, Jay St–MetroTech, Broadway Junction). Made with `scripts/new-subway-board.py`, then filled in by hand. All are `kind: 'subway'`.

| Page | Board | Stations (lines) | Theme |
|---|---|---|---|
| `rock.html` | 47–50 Sts–Rockefeller Ctr | D15 (B D F M) | "Deco": gold on black, Limelight |
| `lex53.html` | Lexington Av–53 St | F11 (E F; the F runs via 53 St since the Dec 2025 F/M swap), 630 (4 6, 51 St) | "Slant": silver |
| `lex59.html` | Lexington Av–59 St | R11 (N R W), 629 (4 5 6) | "Tramway": navy with a red cabin |
| `e86.html` | 86 St (Lexington Av) | 626 (4 5 6) | "Museum Mile": burgundy, Cinzel |
| `jay.html` | Jay St–MetroTech | A41 (A C F), R29 (N R W) | "Brownstone": brown, Zilla Slab |
| `bwj.html` | Broadway Junction | A51 (A C), J27 (J Z), L22 (L) | "The El": green lattice, amber |

- **Directions (`dirs`)** are the MTA's own terms for each platform (Uptown and the Bronx / Downtown and Brooklyn, Queens / Manhattan, etc.); see hub.js.
- **Elevators:** the MTA's names are `47-50 Sts-Rockefeller Ctr`, `Lexington Av/53 St` plus `51 St|E/F/6`, `Lexington Av/59 St` plus `59 St|N/R/W/4/5/6`, `86 St|4/5/6` (there are several "86 St"), `Jay St-MetroTech` and `Jay St-Metro Tech` (both spellings appear in the feed), `Broadway Junction`.
- **Buses:** local stops within the usual radius (rock 4, lex53 4, lex59 6, e86 6, jay 8, bwj 2) plus express stops by the Dec 7 rule (rock 11, lex53 15, lex59 18, e86 4; none at Jay St or Broadway Jct).
- **Tracks:** check-subway-tracks.py says every new station follows the pattern. **Fix in feeds.js:** "by track" was decided per platform, but Jay St–MetroTech has both the lettered A/C/F tracks and numbered ones in one direction. Express/local kinds are now tracked per platform *and* trunk letter (`trunk`), so the C there is local again. Some southbound F trains show express at Jay St: those are the F express trains via the Culver express tracks, so that is right.
- **Late-night official trains shifted slightly:** they are chosen once per line across every board station, so the new stations moved three choices: Sunday uptown A (about 15 min later), weekday northbound J (one train earlier), weekend southbound L (one train earlier). Other boards' data is unchanged.
- **Starter-script fix:** its list edits anchored on `wtc`, so it worked only once in a row (and reversed the smoke-test order). They now anchor on the last entry of each list.
- **Data:** subway-data, subway-guide, subway-rules, subway-times, bus-hours (435 stop/route pairs), penn-elevators (209) rebuilt; `airport-buses-{rock,lex53,lex59,e86,jay,bwj}.json` new.
- **Still to come from priority 11:** Bedford Av (optional), then the "Going to the game" sheet.

## Dec 7: buses, List | Map (option B)

Owner, Dec 7: "I like the option B for busses let's try that and if I dislike it we can redesign it." Every board's Buses panel now has a **List | Map** switch (buses.js, after `renderHubBuses`; styles after `#hub-buses .bus-sub-h`).
- **Map:** one pin per block: a stop joins a pin when it is within 60 m of that pin's first stop (`BUS_SPOT_M`; single-linkage chained four Madison Av corners). Pins are numbered by distance from the board and show the minutes to the soonest bus there ("—" when nothing is coming, gold for express, a plane for the Newark airport bus). Tapping a pin opens a card under the map with that block's rows, as in the list. The first card is the soonest live stop (not EWR).
- Pins that overlap on screen are spread in a ring (`busDeclutter`, re-run on zoom). The map is rotated like the other maps, so its fit has extra padding. Leaflet loads only when Map is opened.
- The choice is remembered per browser (`localStorage.busView`), and refreshes keep the map and the selected pin.
- Grand Central's 47 express routes stay as they are (owner, Dec 7). Desktop Grand Central still hides the bus panel, as before.
- Test: logic "Buses: List | Map switch; a pin per block…".

## Dec 7 (afternoon): switcher beta, WTC with the subway, PATH tabs, fixes

- **Board switchers to try (owner: "build all 4 ways so we can beta test it").** Phones only (computers keep the ▾ menu; the desktop redesign is still on the list). core.js `buildSwitcher`, styles after `.station-bar`'s.
  - Classic: today's bar. A: bigger tiles, one group at a time (Rail | Subway | ★ Mine). B: one button with this board's name that opens the full list. C: a dock with your starred boards (Penn, Grand Central, Times Sq to start) plus this board, and "All boards".
  - The full list (B, C, A's Mine "Edit"): search by name or line ("L", "7", "PATH": a short query must match a line in `tab.serves` exactly), Recent (B), ★ stars (C), then rail terminals and the subway by borough (from the kicker).
  - Picked under each board ("Board switcher (beta)") or with `?switcher=classic|a|b|c`. localStorage: `switcher`, `myBoards`, `recentBoards`.
  - When the owner picks one, delete the others and the chooser. (Done Dec 13: option C, see "Dec 13" below.)
- **WTC is in the subway group** (owner: "the WTC station should be linked in with subway").
- **Phone tabs on the subway boards with PATH** (WTC, Herald Sq, 14 St–6 Av, 23 St): Subway | PATH (WTC: "PATH & ferries") | Buses | Alerts (owner: "make PATH and ferries one tab and busses another"; done on all four to keep them alike). New view `path`; the CSS is with the other phone tab rules.
- **Ferry advisories** are on the Alerts tab on phones (owner: "Ferry service advisories should be under the normal tab"); computers keep them above the ferry times.
- **Fixes:**
  - The bus map opened on a hidden tab with Map remembered showed the whole world. busFit now measures the map first.
  - The Alerts tab on subway-only boards said "No notices for or undefined right now". That railroad line is now left out there.
  - A closure the MTA sends without a station list (Dec 7: "no [A] … between Far Rockaway-Mott Av and Euclid Av") had no map. maps.js `inferAffected` reads the stretch from the text along the line's track, so the right branch is closed. Stations another regular branch still serves stay open (the Lefferts A).

## Dec 8: five rail hubs (owner: "Let's build 8-12")

Jamaica, Harlem–125 St, Secaucus Junction, Newark Penn and Hoboken, all in the rail group, each in the look planned for it (hub designs, above). Not yet watched for a day each.

- **Through stations (Jamaica, Harlem–125 St, and the New Jersey hubs): hub.js `through`.** Trains run through both ways, so every train is a departure unless it ends here (those are arrivals). feeds.js `trainTimeRows`: TrainTime's `stops` at Jamaica are the stops still ahead (a train ending here lists this station last); Metro-North sends the whole trip, stops already made included, so the list is cut at this station. Each row has `bound` (TrainTime `direction`: W toward Manhattan, E away). Chips: Jamaica "To Manhattan & Brooklyn" (W) / "To Long Island" (E); Harlem "To Grand Central" (W) / Hudson / Harlem / New Haven (the line chips show the trains leaving north, core.js `renderRail`). Harlem has no Arrivals tab (no train ends there). The empty-list text names the chip ("No departures to Grand Central in the next few hours.").
- **Jamaica** (`jam.html`, "Runway"). LIRR `JAM` (stop `102`), subway `G06` E J Z, 12 bus stops on Archer Av, Sutphin Blvd and Jamaica Av (stop codes and directions from the MTA timetable). Airport helper: "AirTrain to your terminal from Jamaica" first for JFK (hub.js `airtrainJfk`; fixed AIR_MIN estimates, no live AirTrain data), and the LIRR to Woodside for the Q70 (a through station: its trains to Penn call there; Atlantic Terminal's don't).
- **Harlem–125 St** (`hlm.html`, "Viaduct": the riveted arches of the Park Av viaduct, brownstone). Metro-North `0HL` (timetable stop `4`, rail-help.js `ttFrom` now takes `HUB.mnrStop`), subway `621` 4 5 6, buses on 125 St with the M60 to LaGuardia first, and the BxM2/3/4 express pickups on Madison Av. JFK from Harlem: the 6 to 51 St, the E to Sutphin Blvd, the AirTrain (as from Grand Central).
- **New Jersey hubs: Secaucus (`se.html`, "Meadowlands"), Newark Penn (`np.html`, "Station Clock", the owner's pick), Hoboken (`hb.html`, "Copper Clock Tower").**
  - Trains: NJ Transit's own board for the station through the relay (hub.js `njtStation`: `/njt?station=SE|NP|HB`, feeds.js `relayNjtHere`), status text as NJ Transit sends it. `parseNjt(items, here)` keeps the stops after this station. At Newark Penn, NJ Transit's board also carries Amtrak's trains with their tracks, so Amtrak comes from there (an Amtrak chip). Chips: "To New York" (W: New York Penn among the stops ahead) / "Elsewhere". Departures only (NJ Transit publishes no arrivals for these stations), so no Arrivals tab.
  - Secaucus shows each train's level, by its line (hub.js `njtLevels`: upper for the New York lines, lower for the Hoboken lines and the Meadowlands), in the row's line ("Upper level, Northeast Corrdr, train 3893").
  - No subway (hub.js `noSubway`): no subway feed or notices are fetched. The side panel is PATH | Buses (Newark: NWK, Hoboken: HOB, relay /path); Secaucus has buses only. The late-night Journal Square note is for the 33 St line only (subway.js `PATH_ON_33_LINE`).
  - NJ Transit buses: NJ Transit's departure screens at the stops outside (relay `/njt-bus-stop`, getBusDV, cached 30 s; hub.js `njtBusStops`, stop numbers from NJ Transit's bus timetable), in buses.js `renderNjtHubBuses`: route, destination, lane or gate, the next three times. Buses ending here are left out (`njtBusHere`). Stops: Secaucus 32468-32472 (the bus plaza), Newark Penn 18835 (Raymond Blvd lanes, gates 1A-4B), 18741 and 18733 (Market St), Hoboken 20496. At most 6 stops more for NJ Transit's bus API, each read at most twice a minute.
  - Airport helper (owner, Dec 8: "The boards need to offer ways to all of the same airports"): every airport, into New York first (board/airport-hubs.js `njIntoCity`, `njLead`).
    - Into New York: the next NJ Transit train on the board to New York Penn (NJ Transit's own time there: feeds.js `stopAt`), or the next live PATH train to 33 St (Hoboken; then the walk to Penn) or World Trade Center (Hoboken, Newark).
    - PATH rides are PATH's weekday timetable (panynj.gov, Nov 16, 2026): Hoboken–33 St 15, Hoboken–WTC 11, Hoboken–Exchange Pl 7, Hoboken–Journal Sq 13, Exchange Pl–Newark 21, Journal Sq–Newark 14, Newark–WTC 25 (`PATH_RIDE`).
    - On from Penn: the LIRR timetable to Jamaica (AirTrain) or Woodside (Q70), the E to Sutphin Blvd or Jackson Hts (Q70). From WTC: the E. No live subway on these boards: the first E is 5 min after you get there (`NJ_SUB_WAIT`).
    - Islip and Stewart: from Penn (or Grand Central, Port Authority) after the ride in. When the next train on leaves long after, the card says when to be at Penn by (`njLeadLegs`), not tonight's next train.
    - Newark Airport: the NJ Transit trains on the board that stop there (and the live 62 at Newark Penn). Hoboken: NJ Transit to Secaucus and a train to the airport from the upper level (both NJ Transit's own times; relay `/njt?station=SE`, 8 min to change), or PATH to Newark Penn (Journal Sq at night and weekends, else Exchange Pl) and the shared Newark Penn connections.
    - Fares: NJ Transit's fares between these stations aren't on the board, so those cards say "NJ Transit fare to New York, plus $X (…)". The airport buses and the Newark Airport Express (they start in Manhattan) aren't offered here.
  - Not yet: Newark Light Rail and Hudson-Bergen Light Rail (no live data known; NJ Transit's bus timetable has their schedules: routes NLR, HBLR), Hoboken ferries (NY Waterway's terms still to check), MetLife event warnings at Secaucus, "Other options" plans for a delayed NJ Transit train (the timetable file runs from New York only).
- **Phones, every board with buses:** the Buses tab no longer starts with a rule over its heading (the Dec 7 fix covered subway boards only).
- Data rebuilt with the new stations: subway-data, subway-guide, subway-bus-links, bus-hours, penn-elevators.json; airport-buses-jam.json and airport-buses-hlm.json are new.

## Dec 8 (evening): stadium and event-space boards, in their own Venues group

Owner, Dec 8: "Can we build all of the stadium/ event space boards and put them in its own tab for now." Nine boards, `kind: 'venue'` in hub.js, a third group in every list of boards: "Stadiums and arenas" (short "Venues": the A switcher's third tab, the full list's last section, the desktop ▾ menu, side by side). Penn (as Madison Square Garden) and Atlantic Terminal (as Barclays Center) are listed there too (hub.js `venueAlias`, group `also`), but the station bar and side by side show each board once, in its own group. Searching the full list finds a board by its venue's name too.

| Page | Board (masthead) | Station and data | Theme |
|---|---|---|---|
| `yst.html` | Yankee Stadium | Metro-North Yankees-E 153 St (`0YS`, timetable stop 622, Hudson Line, both ways); subway 161 St 414 (4) and D11 (B D); Bx6/Bx6 SBS, Bx13, Bx1/Bx2, BxM4 express | "Frieze": the roof's scalloped frieze, white on navy |
| `cf.html` | Citi Field (and the USTA tennis center) | LIRR Mets-Willets Point (`SSM`, stop 199, Port Washington Branch, both ways); the 7 at 702; Q90 both ways | "Rotunda": brick, arched windows, blue and orange bands |
| `fhs.html` | Forest Hills (Forest Hills Stadium) | LIRR Forest Hills (`FHL`, stop 55, Main Line); E F M R at G08; Q60, Q64, Q23, Q74; QM4/QM11/QM18/QM44 express | "Tudor": half-timbering, cream and oak, Cormorant Garamond |
| `ubs.html` | UBS Arena | LIRR Elmont-UBS Arena (`EMT`, stop 359, Hempstead Branch); no subway; Q110 and the rush-hour Q36 on Jamaica Av | "Paddock": Belmont's white rail on racing green, Libre Baskerville |
| `mls.html` | MetLife Stadium | NJ Transit Meadowlands (`XU`), trains only for events; no buses listed ("Getting here": the Meadowlands trains from Secaucus and the 351 from Port Authority on event days) | "Night Game": banks of lights over a striped field |
| `pru.html` | (merged Dec 22) | Sends to `np.html`: Prudential Center is on Newark Penn's board now (below, "Dec 22: one board for Newark Penn and Prudential Center"). |
| `sis.html` | Harrison (Sports Illustrated Stadium) | PATH Harrison (`HAR`) only: PATH is the main list (hub.js `pathMain`; the page puts #path in the main column) | "Riverside": the Passaic, a red rule |
| `jav.html` | Javits Center | 34 St-Hudson Yards (726, where the 7 starts); M34 SBS, M12, M11 | "Space Frame": the glass and steel lattice, a 7-purple rule |
| `ci.html` | Coney Island (Maimonides Park) | Coney Island-Stillwell Av (D43, D F N Q end here); B82, B68, B64, B36 | "Boardwalk": the wheel over the boardwalk, Bungee |

- **What's on (notices.js `venueScheduleHtml`, `#venue-sched` under the crowd warnings, phones too):** the next six games and shows in the building, three weeks ahead, from the same sources as the crowd warnings. "Today"/"Tomorrow" by New York date. Empty: "Nothing listed at … in the next three weeks."
- **Crowd warnings on a venue board** speak of the station itself ("… here at Yankee Stadium, 7:05 PM. Expect crowds at 161 St-Yankee Stadium before it starts and when it ends"). Other boards say how to get there (`EVENT_HOW`). **Fixed on the way:** Secaucus's MetLife warning said "the 7 to Mets-Willets Point" (every non-Penn venue fell back to that).
- **Events (scripts/build-events.py):** the Devils (NHL, Prudential Center), the Brooklyn Cyclones (MLB's High-A schedule, sportId 13, Maimonides Park), NYCFC (Yankee Stadium and Citi Field), the Red Bulls and Gotham FC (Sports Illustrated Stadium), Seton Hall basketball (Prudential Center). `EVENT_MIN.soccer` 120. Nothing yet for Forest Hills Stadium and the Javits Center: those come from Ticketmaster once its key is set; the relay's `TM_VENUES` now lists every venue (matched by name and state; Ticketmaster's city names vary), cache key `events-v5`. **The relay isn't redeployed yet** (no key, so no change until then).
- **MetLife (hub.js `venue.eventOnly`):** NJ Transit's answer "no departures" there is an empty board, not a failure (feeds.js `relayNjtHere`): "No trains right now. NJ Transit runs trains here only for events at MetLife Stadium: what's coming up is listed above." The airport sheet says the same. On event days the airport helper goes via Secaucus (its upper-level trains to New York, or to Newark Airport), like Hoboken's.
- **Airport helper:** Harrison is a New Jersey board (airport-hubs.js `NJ_HUB`): PATH to World Trade Center and the E (JFK, LaGuardia; and on to Penn for Islip and Stewart), or PATH one stop to Newark Penn and the Newark Penn connections (Newark Airport). PATH rides from Harrison: the median of PATH's timetable file, to World Trade Center 23 min, to Newark 2 (`PATH_RIDE.HAR_*`).
- **Masthead:** a venue board shows the venue (hub.js `title`), not the station (`name`), core.js `MAST_NAME`.
- **Not done / to check:** each board watched on an event day; the elevator names (`161 St-Yankee Stadium`, `Mets-Willets Point`, `Forest Hills-71 Av`, `34 St-Hudson Yards`, `Coney Island-Stillwell Av`) are checked against the feed by the penn-elevators build; NJ Transit buses at MetLife and Harrison (none found in NJ Transit's timetable near either); the Meadowlands board's look on a game day.

## Dec 8 (evening): plan for more hubs in the other boroughs (1-3 built Dec 10)

Owner, Dec 8: "Can we also plan out any more hubs in other boroughs." Built so far outside Manhattan: Jackson Hts, Flushing, Jamaica, Atlantic Terminal, Jay St-MetroTech, Broadway Junction, and the venue boards (Yankee Stadium, Citi Field, Forest Hills, UBS Arena, Coney Island). Suggested, most useful first (station ids from the MTA timetable; check each with scripts/check-subway-tracks.py):

1. (Built Dec 10: `stg.html`.) **St. George (Staten Island).** The ferry terminal: the Staten Island Railway's terminal (`S31`, the `gtfs-si` feed), the Staten Island Ferry, and dozens of bus routes from the ramps. New work: the ferry (NYC DOT publishes a timetable; whether it has a live feed is to be checked), SIR as the main list, a bus panel grouped by ramp. Rail-and-ferry hub; the first board on Staten Island.
2. (Built Dec 10: `fdm.html`.) **Fordham (the Bronx).** Metro-North Fordham (`1FO`, Harlem Line, through both ways like Harlem-125 St), the B D at Fordham Rd (`D05`) a walk away, the Bx12 SBS and the other Fordham Rd buses. Rail group.
3. (Built Dec 10: `wds.html`.) **Woodside (Queens).** LIRR Woodside (stop 214, `WDD`: most branches stop), the 7 at 61 St-Woodside (`712`), and the Q70 LaGuardia Link: the airport helper already sends people here. Rail group.
4. **Court Sq-Long Island City (Queens).** The 7 (`719`), the G (`G22`) and the E M (`F09` Court Sq-23 St) in one complex; offices and new towers. Subway group (`new-subway-board.py`).
5. **The Hub: 3 Av-149 St and 149 St-Grand Concourse (the Bronx).** The 2 5 at 3 Av-149 St (`221`); 149 St-Grand Concourse (`222` 2 5, `415` 4; the current timetable names it "149 St-Hostos") a few blocks west. Pick one complex or both as two platforms; Bx19, Bx2, Bx4 and others. Subway group.
6. **Borough Hall/Court St (Brooklyn).** 2 3 4 5 at Borough Hall (`232`, `423`) and the R at Court St (`R28`): the courts and Brooklyn Heights; close to Jay St-MetroTech, so maybe one board with two platforms. Subway group.
7. **Bedford Av (Brooklyn).** The L only (`L08`); weekend crowds; already on the list as optional (Dec 5). Subway group.
8. **Flatbush Av-Brooklyn College (Brooklyn).** The 2 5's terminal (`247`), the B41, B44 SBS, Q35 to the Rockaways; Brooklyn College. Subway group.
9. **Kew Gardens-Union Tpke (Queens).** E F (`F06`), Queens Blvd buses and the Q10 toward JFK; Kew Gardens LIRR (stop 107) a walk away. Subway group, or rail with the LIRR.
10. **Parkchester (the Bronx).** The 6 and the Pelham express (`608`), the Bx buses. Subway group.

For each: a hub.js entry (the starter script for subway-only ones), its own look, the data rebuilds, and a day of watching. Decide which the owner wants and in what order before building.

## Dec 8 (evening): notifications (push, even with the board closed)

Owner, Dec 8: "Can we implant notifications somehow?" Chosen: push, even when the board is closed; all four kinds: watch my train, my lines' service changes, event crowds, leave-by reminder.

- **Page:** `docs/board/push.js` (loaded on every board after bus-finder.js). A 🔔 on each LIRR, Metro-North and NJ Transit departure (Amtrak trains too, where NJ Transit lists them with tracks at Penn; not the Amtraker rows), and **Notify me** beside To the airport. Both open the shared sheet (`#change`). Choices are kept on the phone (`localStorage` `pb-push`) and sent to the relay with the phone's push address; turning off deletes them there. Watches older than 3 hours are dropped on the next save. The bell is part of the row markup (`watchBtnHtml` in core.js `rowHtml`), so the flip board updates it.
- **Service worker** (`docs/sw.js`): `push` shows the notification (same tag = a later message about the same train replaces the earlier one and alerts again); `notificationclick` focuses or opens the board it came from.
- **Relay** (`worker/worker.js`, deployed Dec 8): `/push/key|save|delete|test`, standard Web Push (RFC 8291 encryption and RFC 8292 VAPID signing, in WebCrypto). Secret `VAPID_JWK` (generated straight into the secret, never shown); cron `* * * * *` added beside `*/10 * * * *`. What is sent and when:
  - watched train, every minute: track posted, track changed, 5+ min late (again when it moves by 5 more), back on time, cancelled, final call (2½ min or less before it leaves), leave-by (N min before its live time, so a late train's reminder comes later). Everything new about one train in a minute goes in one notification. Kept 5 min by the push service, so a late delivery isn't shown.
  - lines, every 5 min: new MTA subway notices touching a followed line (header text as the MTA sends it), unplanned only unless "Planned work too" is ticked. The first run only records what's already up.
  - venues, every 5 min: 2 hours before an event at a followed venue (events.json plus Ticketmaster through `/events`), with when crowds come and go (the board's own EVENT_MIN lengths).
- **Not done / to check on a real phone:** delivery hasn't been seen end to end. The container's Chromium has no push service (`AbortError: Registration failed`), so `tests/push.test.js` checks the encryption with an independent decoder and the train checks with made-up feeds, and the live relay was checked only up to serving its key. **iPhone/iPad:** works only from the Home Screen app (iOS 16.4+); the sheet says so. Subscriptions per phone are capped at 300 in all; abuse protection is light (push-service hosts only, sizes capped).
- **Free-plan budget:** each minute 1 + phones + 1 KV reads (fine up to a few dozen phones), writes only when something changed; one TrainTime or NJ Transit call per station with a watched train (NJ Transit: at most 1,440 a day per station, inside its 40,000).

## Dec 10: three borough hubs, St. George, Fordham and Woodside (owner: "Build 1-3")

The first three of the Dec 8 borough plan, each its own look, in the rail group.

- **Fordham** (`fdm.html`, "Concourse Deco": the Grand Concourse's Art Deco, a gold sunburst and stepped chevrons on slate, Limelight for the name). Metro-North Fordham (timetable stop `56`, TrainTime `1FO`), a through station both ways like Harlem-125 St (`through`): chips To Grand Central, Harlem, New Haven; no Arrivals. The B D at Fordham Rd (`D05`), about 620 m west along Fordham Rd under the Grand Concourse (`subwayWalk: 10`, from the walk formula; the MTA lists no elevators there, so `elevatorStations` is empty). Ten bus rows at Fordham Plaza: Bx12 SBS and local both ways, Bx9/Bx22, Bx41 SBS and local both ways, Bx15, Bx17. Crowd warnings for Yankee Stadium (the D).
- **Woodside** (`wds.html`, "El": the 7's lattice girder over Roosevelt Av, amber on deep green, condensed caps). LIRR Woodside (stop `214`, TrainTime `WDD`), through both ways (To Manhattan / To Long Island; no Arrivals). The 7 at 61 St-Woodside (`712`) with its elevators (`61 St-Woodside`). Buses: the Q70 LaGuardia Link (starts here) and Q53 SBS from one stop, Q32 both ways, Q18 both ways. Crowd warnings for Citi Field and the US Open. `q70Here`: the airport helper doesn't send you by the LIRR to Woodside or the 7 to Jackson Hts.
- **St. George** (`stg.html`, "Harbor": the orange ferry on the harbor, navy and orange). `kind: 'rail'`, `layout: 'subway'`: the Staten Island Railway (`S31`, feed `gtfs-si`) is the main list, called "Trains" (`mainLabel`) under the heading "Staten Island Railway" (`subwayHeading`). Twelve bus rows by ramp (A to D, `where`). A **ferry card** above the trains: free, every day, around the clock, about 25 min across (NYC DOT's schedule page; 24 hours from siferry.com), linking NYC DOT's schedule page. **No ferry times:** the Staten Island Ferry timetable couldn't be downloaded (nyc.gov's Akamai answers automated downloads with 403; the Mobility Database mirror was refused by this session's safety check). To add times: download the ferry GTFS by hand and drop the zip in the scratchpad, or allow the download, then build it like the PATH or NYC Ferry timetables.
- **Airport helper** (board/airport-hubs.js):
  - St. George (`ferryFirst`, `stgGuide`): each airport is one card, "The way to go", step by step with no clock times: the ferry to Whitehall, then the J from Broad St (JFK), the R from Whitehall St to Jackson Hts and the Q70 (LaGuardia), the R or W to Cortlandt St for PATH to Newark Penn and NJ Transit one stop (Newark), the 1 from South Ferry to Penn and the LIRR (Islip), the 4 or 5 from Bowling Green to Grand Central and Metro-North to Beacon (Stewart). Lines checked against subway-data.json `normal`. Walks from Whitehall by the walk formula.
  - Fordham: JFK by the B or D to 7 Av for the E, or to 59 St-Columbus Circle for the A (any hub on the B D with no E or A). The subway guide now also times rides to `D14`, `A24` and `D16`.
  - Shared fixes found while checking (every board): `hubToPenn` gains the 7 to Times Sq and the 1 2 3 one stop (Woodside, Flushing, Citi Field walked for hours), and the 4 5 6 by way of Grand Central (Harlem-125 St, 86 St); an LIRR board with no subway (UBS Arena) goes by its own LIRR to Penn (timetable). `hubToGct` gains the B D F M to Bryant Pk and the 7 one stop, and the A C E through the Port Authority tunnel to the S (Jamaica, Broadway Jct); else by way of Penn. `hubToPabt` gains the B D F M to Bryant Pk and a walk, the 4 5 6 by way of Grand Central and the S, else by way of Penn.
  - UBS Arena fares: with the LIRR to Penn first, Newark (NJ Transit, Amtrak, PATH, the 62) and Stewart (Metro-North) add the LIRR's own fare from Elmont, not the subway's (`hubToPenn` returns `paid`, `fare`; `HUB_AIR.toPennPaid`, `toGctPaid`). From an LIRR board's own station to Jamaica or Woodside, the LIRR's own fare (`railFare`, the fares service the Islip options use): Elmont-UBS Arena is outside the city, where CityTicket isn't sold (it said CityTicket before); the boards in the city still get CityTicket from it. Checked Dec 10: Elmont to Penn $13.50 peak, $10.00 off-peak; to Jamaica $9.00, $6.75; Woodside to Jamaica CityTicket $7.25, $5.25. Until a fare loads the card says "the LIRR fare to …".
  - scripts/build-airport-buses.py: a bus from the hub's own stop wins unless the subway way is 10 min quicker (Woodside's Q70 had been planned as the 7 one stop to catch the same bus at 74 St, for a fare).
- **Rush-hour express in the evening** (board/subway.js): the SIR's express from St. George stops at 7:51 PM and the 6's at 125 St at 5:29 PM; the board called that "late nights" (banner, heading tag, "Late night" pills). Now, before midnight, an express whose evening switch is before 9 PM says "No express trains until 7:01 AM. SIR trains run local until then." / "6 express service is ending for the day", with no late-night tag or pills; after midnight it's late nights as before (`switchState().evening`, `localNight`, `lateNightTrain`).
- Data rebuilt: subway-data, subway-guide, airport buses (every hub), subway-bus-links, bus-hours, elevators.
- Tests: smoke and airport lists include the three; airport test "Borough hubs: Woodside, Fordham and St. George".
- Still to check by eye on a weekday: Fordham's Metro-North chips through a rush hour (Harlem and New Haven both stop), Woodside's track numbers at rush hour, the SIR express in the rush hours.

## Dec 11: game-day tracks and the "Special express" pill (owner: "at sports games we incorporate which platform the next subway train will leave from … I want to make a pill to specify which trains are special express trains")
- **Game window** (board/notices.js `gameOnHere`): a venue board only (hub.js `venue`), from 2 hours before an event at its own venue starts until 2 hours after its usual end (`EVENT_MIN`, baseball 190 min). Events from events.json (MLB's own schedule for the Mets and Yankees, build-events.py). When events load, a venue board redraws its subway.
- **Tracks:** during the window every subway row's next train shows its track (`trackTag`, the MTA's own track from the live feed: "Track 1", "Middle track", dashed and "planned" until the MTA confirms it), with "Event today: tracks shown" by the subway heading. Outside the window, as before: only where trains start their trips.
- **Platform, not said:** the MTA's data gives the track, not which platform reaches it. The Mets' own site says the post-game expresses "arrive on the middle track every six minutes" (search result; www.mlb.com isn't reachable from the build sessions), so the board says the track. If the owner confirms each stadium station's platforms, a platform name could be added per track.
- **Special express** (feeds.js `specialRun`): at a venue board's station during the window, a train on a run of stops the line's timetable doesn't have from there at that hour, skipping a stop the timetable's trains make. `regularRuns` in subway-rules.json (build-subway-data.py `regular_runs`, the venue stations from scripts/hubs.py `venue_stations`): every run of the next 10 stops the timetable's trains make from each venue station, by line and direction, with its hours by day type. At Mets-Willets Point toward Manhattan: the all-day local and the weekday-morning express (6:17-9:52 AM) only, so a 7 going straight to 61 St-Woodside after a game, or one on the 7X's stops on a Saturday night, is special; the weekday-morning 7X isn't.
  - It gets its own row (in the Express section), the orange "Special express" pill, "next stop …" under its name, and its track always.
  - Not Metro-North's Yankees specials (rail rows). The boards the trains run through: see "Dec 12" below.
  - The Mets' site (2026 season): construction at 61 St-Woodside may stop 7 express service, the Super Express included, between Queensboro Plaza and 74 St-Broadway; then the extra trains run local and get no pill (they aren't expresses).
- **Checked:** a mocked game now on all five venue boards with live trains (Dec 11, 5 AM): no train wrongly special; tracks shown where the MTA sends them. No real post-game special until the spring: on the first game day, check the pill and the track on Citi Field's subway tab.
- Test: logic.test.js "Game day at Citi Field".

## Dec 11: no Ticketmaster key
Owner: "I cannot make a ticket master API it requires a business email." So no `TICKETMASTER_KEY`; the relay's `/events` route returns nothing, as now.
- **Still covered:** games, from the leagues' own schedules (build-events.py: MLB, NHL; ESPN's public schedules for the NBA, WNBA, NFL, MLS, NWSL and college games).
- **Not covered:** concerts and shows (Madison Square Garden, Barclays Center, UBS Arena, Forest Hills Stadium, MetLife and Citi Field concerts, Javits).
- **Options put to the owner:** a daily scheduled Claude task that reads the StubHub connector on the owner's account and writes docs/events-extra.json (checked Dec 11: it lists Andrea Bocelli at Madison Square Garden Dec 16 and 17, 8 PM; StubHub is a resale marketplace, not the venue); or the owner lists big shows by hand in docs/events-extra.json.

## Dec 15: concerts and shows from StubHub (owner: "I have a stub hub key im not sure where to add it in")
No key goes anywhere: the StubHub connector on the owner's Claude account is what reads StubHub, and a key must never be pasted into a chat or committed.
- **docs/events-extra.json** now has 16 shows from StubHub, Dec 16 to Jan 15 (searched Dec 15 at Madison Square Garden, Barclays Center, UBS Arena and Prudential Center): Andrea Bocelli, Phish, John Mulaney, Ms. Lauryn Hill and Wyclef Jean, the Jonas Brothers, Disney On Ice and others. Each has `"src": "stubhub"`; entries without it are the owner's own and the daily task leaves them alone. build-events.py ignores `src`.
- Picked by hand: no passes, packages, parking or tours; no listings with a 12:00 AM placeholder time; no teams the league schedules already cover. A multi-day pass gives only its first day's time (Phish "4 Day Pass (Dec 30 - Jan 2)"), so only Dec 30 is listed: no time is ever guessed.
- **Daily scheduled task** "Departures NYC: StubHub concerts and shows" (trig_01SAdXo6GPFrGqkSXytWnPDL, 4:07 AM New York, a fresh session each run): searches the 12 venues for the next 21 days, merges into events-extra.json by the rules above (drops past ones, keeps an entry it didn't see unless a performer search shows it gone), checks the file and pushes only that file to main. The "Refresh events" workflow then rebuilds events.json.
  - **Not running yet:** this account can't attach connectors to a scheduled task from a session, so the owner adds the StubHub connector on the task's page (claude.ai/code/routines/trig_01SAdXo6GPFrGqkSXytWnPDL) and turns it on. It was paused on creation so it wouldn't fire without StubHub.
- StubHub's venue searches are loose (about 4 results each, dates outside the range, the same show twice): the task searches the arenas week by week and checks each result's venue and date.

## Dec 12: the special express on the boards it runs through (owner: "Build the pass through for sure")
- `afterVenue` in subway-rules.json (build-subway-data.py `after_venue`): for each line and direction, the hub stations its timetable trains reach after a venue station: the 7 to Manhattan from Mets-Willets Point (Jackson Hts, Woodside, Grand Central, Times Sq), the 7 to Flushing; the 4 from 161 St (125 St, 86 St, 59 St, Grand Central, Union Sq, Fulton St, Atlantic Av …); the B and D from 161 St (Fordham one way; Columbus Circle, 47-50 Sts, Herald Sq, W 4 St, Atlantic Av the other); the E and F from Forest Hills. Not from Coney Island or 34 St-Hudson Yards, nor the M and R at Forest Hills: the timetable's trips start there, so every train comes from the venue and it tells nothing.
- `regularRuns` now also covers those stations, for those lines and directions (12 KB in all).
- feeds.js `specialRun`: at a pass-through station, the game that counts is at the venue its trains that way come from (`venueGameOn`, board/notices.js, from `venueEvents`: every venue board's events, whatever this board warns about). Same window, same rule, same row, pill and note.
- At Woodside the timetable's only run toward Manhattan is the local (the weekday 7X runs local from 74 St while 61 St-Woodside is under construction), so a 7 going straight to Queensboro Plaza after a game is special. In Manhattan the special makes every stop, so it's an ordinary local there and gets no pill (Grand Central, Times Sq).
- Checked: fake games now at Citi Field, Yankee Stadium and Forest Hills Stadium on 23 boards with live trains (Dec 12): no train wrongly special.
- Test: logic "Special express on the boards the trains run through".

## Dec 12: three subway boards, game-day trains, platforms, step-free, leave-by, icons, light rail (owner: "Build 1,2,19,11,14,3,4,5, resolve data issues if possible")
- **Court Sq, The Hub, Borough Hall** (`csq.html`, `hub149.html`, `bhl.html`; subway layout, each its own theme). Court Sq: the 7 (719), E and F (F09), G (G22), Long Island City buses. The Hub: the 2 and 5 at 3 Av-149 St (221), Bronx buses. Borough Hall: 2 3 (232), 4 5 (423), N R W at Court St (R28). Data rebuilt for them (subway-data, guide, rules, times, bus-hours, penn-elevators, airport-buses-*.json). On the cache-bust list, in the tests' board lists and docs/board/README.md.
- **"Until Mon":** a line that doesn't run at all tomorrow said "No W trains until 7:42 AM" on a Friday night (Monday's train). subway-data.json `runDays` / `expressDays` (build-subway-data.py) list the days for the lines that skip some (W, B, M, Z, the weekday F on weekends; the 5's Bronx express); subway.js `nextServiceDay` finds the next day and `svcUntilText` says "Mon 7:42 AM".
- **Airport sheet at night:** subway.js `lineOffNow(route, from, to)`: a line not running now by the timetable (its night break, or not today). The airport sheet then uses the plan's late-night way (airport-buses-*.json `night`, build-airport-buses.py: the network from midnight to 5 AM), only with a live bus to meet. (The Hub offered "5 to 14 St-Union Sq" at 11 PM.) Which station tells: `from` when it is a hub station (every hub station has nightGaps/night/switches data, so a line with no break there runs all night: the F at Herald Sq), else the first hub station on the way to `to` whose break is a night one (over 3:30 AM, not noon). The break is read on a 24-hour clock that can wrap, so a line that stops somewhere only at night (the N at Canal St's local platform) is off by day and running at night. (The full suite caught Atlantic Terminal's LaGuardia sheet empty at 4:24 AM: the F had borrowed Court Sq's weekday-only break, and the N's daytime break at Canal St read as the night.)
- **Last train just after midnight:** subway.js `nightGapState` and `resumesAt`: when a line's last train is in the small hours (the 42 St Shuttle at 12:00 AM on weekends, the uptown 3 at 14 St at 12:03 AM), the afternoon and evening come before the break (countdown from the hour before, `after` on the evening's clock, 24:00). Before, every weekend afternoon read as the shuttle's night, which would have hidden a weekend shuttle suspension's message. Test: logic "Night hours from the timetable".
- **CI time limit:** tests.yml had `timeout-minutes: 20`; the suite now takes about 30 min (45 boards), so every CI run since Dec 8 was cut off at 20 min and showed as "cancelled" (the last full pass was eee1843, 19m40s). Raised to 60. If it keeps growing, split tests/run.js suites into a matrix (logic, smoke, airport, push, scroll, maps).
- **Light rail, first file:** light-rail.yml ran on the push and committed docs/lightrail-data.json (3b02205): NJ Transit's file covers Dec 11 to Jan 10; Hoboken 60 departures on weekends, 165 on weekdays; Newark Penn 93 to 247.
- **CI's first full run (a73c9ab) failed two checks, both from the hour (5:40 AM Saturday):** (1) Harrison's Newark Airport sheet was empty: its only way is PATH to Newark Penn, and PATH's live list had trains but none to Newark yet. airport-hubs.js now offers the same ways with the usual wait, "no live time yet" (nothing when no PATH trains are listed at all; test "Harrison: Newark Airport by PATH…"). (2) push.test.js expected the first bell at Grand Central to be Metro-North; at 5:40 AM it is an LIRR train (works the same), so either passes now.
- **CI's next run (43614d8) failed one check:** logic "Game day at Citi Field", the row with the Special express pill, empty. First guess, a live refresh putting the real trains back: the test now pins the mock with a getter (as "Daytime service" does) and polls for the row, then restores (c3e564a). That wasn't it (the next local full run failed it again). The cause: the board puts every train of a line, way and service in one row (`mergeScheduled`), and the pill follows the row's next train. On Dec 12 real 7 expresses toward Manhattan ran all day (stops skipped for work), so the fake special (due in 4 min) joined their row behind a real one due sooner, and the row showed no pill. The mock now leaves the real 7 expresses toward Manhattan out. (The board itself is right: the pill is for the train shown.)
- **CI's third run (c3e564a, 10:33 AM Saturday) failed Harrison's JFK and LaGuardia:** the other way round. PATH's live list at Harrison shows about one train each way (weekend trains about 20 min apart), and it had a Newark train but none to World Trade Center, so every way into New York was gone. `njIntoCity` now gives Harrison the World Trade Center way with the usual wait, "no live time yet" (nothing when no PATH trains are listed at all); the Harrison airport test checks both directions.
- **Game-day railroad trains** (rail-help.js `railSpecial`, `railSpecialHtml`): during a game or event at a venue station (the special express's window), a train to or from it that isn't in the railroad's timetable on its service day gets the orange "Special train" pill (on a board it runs through, "Special train · Yankees-E 153 St"); a timetable train the timetable doesn't stop there but that stops there today gets "Extra stop: …". Metro-North to Yankees-E 153 St; the LIRR to Mets-Willets Point, Forest Hills, Elmont-UBS Arena. Only where the timetable file has that day. TrainTime's own `attributes` (e.g. "Holiday lights") show as plain pills (feeds.js `trainTimeRows` keeps `attrs` and `stopCodes`). Checked Dec 11: all 211 live trains at 11 stations were in the timetables by number and stopped where the timetables said.
- **Platforms at Mets-Willets Point** (hub.js `cf.platforms`, `platformNote`): track 1 the side platform, track 2 and the middle track the island platform; the game-day track tag reads "Track 2 · island platform" and the heading "Event today: tracks and platforms". From secondary sources (Wikipedia's station infobox and SubwayNut, both seen as search results; the Mets' page says the post-game trains "arrive on the middle track"), not the MTA: **check on site on the first game day.** Live track ids checked (check-subway-tracks.py): 702S on track 1, 702N on track 2, the middle track M. Other stadium stations: tracks only, no platform names yet.
- **Step-free mode** (the "Step-free mode" Off | On switch at the foot of every board; localStorage `stepFree`): each subway platform says whether it's step-free, from the MTA's station list on data.ny.gov (39hk-dx4f; scripts/build-subway-ada.py → docs/subway-ada.json: 496 stations, 166 step-free, 8 one way only, e.g. Court Sq E/F "Manhattan-bound only"), and warns when an elevator there is out (ENE outages, not escalators), with "Another elevator makes the same trip" where the MTA marks it redundant (build-penn-elevators.py `redundant`). The elevator notices open, with their "what to do instead" text. The airport sheet's subway legs say when a station on the way isn't step-free. Weekly rebuild step "Step-free stations (MTA open data)".
- **Leave-by times** ("Leave-by times: I’m … away" at the foot: 0, 5, 10, 15, 20, 30 min; localStorage `awayMin`, this device only; no walk times are guessed): each railroad departure row says "Leave by 4:20, in 15 min", "Leave now" or "Leave-by time passed"; times sooner than that are dimmed everywhere a list of times is shown (subway, MTA and NJ Transit buses, the Newark Airport Express, PATH, ferries, light rail). A watched train's reminder (push.js) starts from the same setting.
- **Icons and link previews** (scripts/build-board-icons.py; Inter fonts): every board but Penn gets its own home-screen icon, drawn like its switcher tile (docs/icons/<page>/: 32, 180 Apple, 192, 512, maskable 512), its own manifest (manifest-<page>.webmanifest: installing a board opens that board), and every board a 1200×630 link-preview card (docs/og/<page>.png) and Open Graph tags between the `board icon` markers in its head. Home-screen titles "<board> Board". Notifications show the board's own icon and a white-on-clear badge (sw.js `boardIcons`, by the page the message is about; icons/<page>/badge-96.png). Penn keeps its own icon and manifest. **No app name yet:** set `APP_NAME` in the script and run it again; run it too after adding a board or changing a board's title or tab colours. Link previews need full addresses: `SITE`.
- **NJ Transit light rail** (data gap): the Hudson-Bergen Light Rail from Hoboken Terminal and the Newark Light Rail from Newark Penn, scheduled times by destination for the next 90 min, under PATH (the tab is now "PATH & light rail"; rail-help.js `renderLightRail`, hub.js `lightRail`). NJ Transit publishes no live light rail data we know of; the schedules are in its bus timetable (GTFS, routes HBLR and NLR). The relay's new `/njt-bus-gtfs` (deployed Dec 12; locked like `/njt-rail-gtfs`; token in KV `gtfs-token-bus`) downloads it with the owner's login; `.github/workflows/light-rail.yml` runs scripts/build-light-rail.py daily (NJ Transit replaces the file every week or two, only a few days ahead) and on a push that changes the build, and commits docs/lightrail-data.json (about 6 KB). A day the file doesn't cover shows no times. Destinations are NJ Transit's stop names, "LIGHT RAIL STATION" dropped. In the health check (2 days ahead; the workflow within 2 days). Checked Dec 17: no live light rail anywhere in NJ Transit's API (see "Dec 17: live light rail").
- **Data gaps not resolved:**
  - Staten Island Ferry times: the one agreed try at siferry.com/schedules/ failed (the host isn't on this environment's allowed list: DNS refused). Stopped there. The ferry card still links NYC DOT's schedule page. To add times: allow siferry.com (or nyc.gov's timetable download) for one more try, or drop the ferry's timetable file in by hand.
  - AirTrain JFK and Newark: no official Port Authority live data found. MobilityData lists a static AirTrain JFK GTFS hosted on 511NY's storage (not a Port Authority address); it would add timetables, not status, so it isn't used. The airport sheet keeps its usual waits.
  - NY Waterway: still blocked, as before.
- Tests: smoke "Board icons, manifests and link previews"; logic "Game-day railroad trains", "Step-free mode", "Leave-by times", "Light rail at Hoboken and Newark Penn"; the Citi Field game-day test now checks the platform names.

## Dec 13: the board switcher is option C (owner: "I want option c for the board switcher")

- **Phones: the dock only** (core.js `buildSwitcher`, style.css "switching boards"): your boards (★ in the full list, up to four; Penn, Grand Central and Times Sq to start, localStorage `myBoards`) plus this board, and "All boards", the full list with search and stars (`swSheetHtml`: your boards, then the rail and bus terminals, the subway by borough, the stadiums and arenas). Computers keep the ▾ menu; side by side is unchanged.
- **Deleted, as planned in the Dec 7 notes:** Classic (the bar of every board), A (one group at a time), B (one button), the "Board switcher (beta)" chooser under each board, `?switcher=` (an old link just gets the dock) and A and B's "Recent". The phone's old `switcher` and `recentBoards` keys are removed on load. Classes now say what they are: `body.has-dock`, `nav.sw-dock` (were `has-station-bar` with `sw-mode-c`, and `sw-c`).
- Test: smoke "Board switcher on a phone: your boards, this one, and All boards" (the dock, a phone that tried the beta, the full list, search, starring on and off).
- **PATH after the last direct train** (subway.js `pathState`): a live direct Journal Square train after the timetable's last one (9 PM on weekends) now reads as daytime service, as it already did in the morning. Found by the full suite on a Saturday at 10:25 PM (logic "PATH: live direct Journal Square trains are never late night").

## Dec 13: MetLife on the schedule, and the way out from the track (owner: "Can't we enable MetLife with our weekly schedule checks? … track to exit was supposed to be enabled a long time ago")

- **Event trains in events.json** (scripts/build-events.py `event_train_days`, daily): it reads docs/njt-timetable.json, rebuilt Mondays by rebuild-data.yml, and writes `trains: {"MetLife Stadium": [[yyyymmdd, first, last], …]}` from today on: the days NJ Transit runs trains to Meadowlands (XU), with the first and last train there (minutes after midnight). These trains also run for concerts and college games that the sports schedules miss. Dec 12's trains were probably for the Army–Navy game; no listed event matched them. Add another event-only station to `EVENT_TRAINS`.
- **All boards** (core.js `swOn`, `swQuiet`): today's games and events at a venue put it first under Stadiums and arenas, with "Today 1 PM" or "On now" and the event. The Madison Square Garden and Barclays Center tiles count too. MetLife (`venue.eventOnly`) is listed only from the day before a game or event trains until an hour after (it shows "Tomorrow 1 PM" or "Event trains from 9:54 AM"). Between events it's hidden, with a note under the section; search finds it any day, and a starred MetLife stays. Other venues are always listed. The desktop ▾ menu (no search box) puts today's venues first the same way but keeps MetLife listed every day. Data: notices.js `allEvents` and `eventTrains`, loaded with events.json.
- **The way out** (hub.js `exitTo`, core.js `exitToHtml`): on Penn's and Grand Central's arrivals, once the track is posted, a "↥ Way out: …" line under the train. It uses only the street exits printed on the same maps as "Board from": Moynihan's official map (8th Avenue & 31st and & 33rd Street, tracks 5–16 and 17–21 by the West End Concourse), and Jason Gibbs's Penn (Main Concourse exits on the 8th Avenue side, NJ Transit concourse on 7th Avenue, LIRR concourse to 34th Street and 7th Avenue) and Grand Central guides (Main Concourse, 47th St passage, Dining Concourse, Madison Concourse). Moynihan is left out 1–5 AM (`exitToClosed`). The footer credit now reads "Where to board each track, and the way out". Atlantic Terminal and Jamaica have no published guide, so they're left out.
- Tests: smoke "All boards: MetLife on event days, today's games first"; logic "The way out from an arriving train's track (Penn and Grand Central)".

## Dec 14: one app icon on every board's home screen (owner: "make sure every board saved to the Home Screen uses that icon … Times Square did not have the normal Penn icon")

- Every board's apple-touch-icon, tab icon and manifest icons are now the app's one icon (docs/icons/icon-*.png, today Penn's "NYP"), set in scripts/build-board-icons.py. Each board keeps its own manifest, so a saved board still opens that board. The board's own tiles (docs/icons/<page>/) are kept for its notifications only (sw.js `boardIcons`).
- To change the app icon, replace docs/icons/icon-32.png, icon-192.png, icon-512.png, icon-maskable-512.png and apple-touch-icon.png (180). Six options were mocked up Dec 14; the owner picks. A board already on a home screen keeps its old icon until it's removed and added again (iOS stores the icon when it's added).
- Home-screen titles still differ by board ("Times Square–42 St Board"; Penn "NYP Board") until the app has a name (APP_NAME).

## Dec 14: "The Hub" board renamed 3 Av–149 St

Owner: "Let's do 3av-149th st." `hub149` keeps its id, page and theme; its name, short, title and tab label are now "3 Av–149 St", the tab code is `149`, and "The Hub" (the shopping district) moved to the kicker ("The Bronx · The Hub") and the page `<title>`, so searching "hub" still finds it. Home-screen title: "3 Av–149 St Board". Anyone who saved the old one keeps "The Hub Board" until they re-add it.

## Dec 14: notices with no end time

A live MTA "Express to Local" for the D N R (a stalled work train at 4 Av–9 St) came with no end time; feeds.js gives such a period the end `Infinity`, and the express section's "N trains run local until …" called `clockText(Infinity)`: "Invalid time value" broke Union Sq and Atlantic Terminal. subway.js `runLocalUntil(n, nowS)` now returns '' for an open end (like `untilText`), and a suspension with no end reads "until further notice". Test: logic "A notice with no end time".

## Dec 14: the app is Departures NYC, logo C (the D-arrow)

Owner: "Let's go with departures NYC", then "I like C" (from six logo mockups: a gold D with a navy arrow cut through it, on navy #0f1b2d / gold #ffb627). scripts/build-board-icons.py now draws the app's icon (`app_icon`: docs/icons/icon-32, -192, -512, -maskable-512 (mark at 80% for Android's mask) and apple-touch-icon) and has `APP_NAME = 'Departures NYC'`: on every link-preview card ("DEPARTURES NYC" above the board's name), as each page's `og:site_name`, and in each manifest's long `name` ("Court Sq · Departures NYC"; Penn's hand-kept manifest.webmanifest too). Home-screen labels stay "<board> Board" (`short_name`, apple-mobile-web-app-title): iOS cuts off long labels, and with one icon the label tells boards apart. Page `<title>`s are unchanged. Notification badges are still each board's code (an open question with the owner). departuresnyc.com and .app were unregistered on Dec 14; the owner registers them. A board already on someone's home screen keeps its old icon until it is removed and re-added.

## Dec 14: the move to the new logo (owner: "let's transition to the new logo")

- Notifications: the badge (Android's status bar) is now the app's mark, the D-arrow, white on clear, for every board: one file, docs/icons/badge-96.png (`badge()` in scripts/build-board-icons.py). The per-board code badges are gone. The notification's picture is still the board's own tile, so you can tell which board a message is about; Penn now has one too (docs/icons/nyp/icon-192.png), since Penn's old picture had become the app icon. sw.js `boardIcons`; the default title is "Departures NYC".
- README now says Departures NYC. The repository and the site's address keep the name penn-board.
- Test: smoke "Board icons, manifests and link previews" (no per-board badges left; every board's tile; one badge).

## Dec 14: Staten Island Ferry times (owner: "Get the Staten Island ferry data needed")

- **Source:** NYC DOT's own Staten Island Ferry GTFS (feed version 18, Jan 1 2026 to Jan 17 2028), the file nyc.gov publishes as siferry-gtfs.zip. nyc.gov still refuses automated downloads (Akamai, 403), so it comes from the Mobility Database's mirror of the same file (feed `mdb-518`, `https://files.mobilitydatabase.org/mdb-518/latest.zip`). The earlier try at that mirror (Dec 10) was stopped by the session's safety check; with the owner's ask it went through.
- **Build:** `scripts/build-siferry.py siferry.zip` writes `docs/siferry-data.json` (2.5 KB): each service's departures from each terminal (weekday every 15–30 min, weekend and holidays every 30, round the clock), the calendar and its holiday exceptions, and the crossing (25 min). The board works out any date the feed covers, so it doesn't need weekly rebuilds, but the weekly rebuild (rebuild-data.yml) refreshes it from the mirror anyway; the health check warns a month before the feed runs out. The raw zip isn't committed.
- **St. George:** the ferry card shows the next four boats to Whitehall with the arrival time and how often they run (`#si-ferry`, rail-help.js `renderSiFerry`, called from `renderFerries`), marked as NYC DOT's scheduled times (no live feed exists). The airport helper's guide now names the next three boats ("Next boats from St. George: 1:30, 2:00 and 2:30 AM"); the trains after the ferry still aren't timed (airport.js `sifNextText`).
- Test: logic "Staten Island Ferry: NYC DOT timetable at St. George".


## Dec 14: About and data sources (the plan's item 17), and the app's name on the boards

- `docs/about.html`: one page for every board, in the app's own colours (gold on navy, the D-arrow): what the app is, how far to trust the times (the "may not be real-time … Confirm on the station screens" wording the NJ Transit agreement asks for), a table of every operator's data and where it comes from, the station guides and map credits (Moynihan Train Hall's map, Jason Gibbs's guides, OpenStreetMap, Leaflet), and privacy (no accounts, ads or analytics; settings stay on the device; notifications keep the push address and choices on the relay until they're turned off). No contact details on purpose. "Back to the boards" returns to the board you came from.
- Linked from every board's footer (`.foot-about`, after the "independent project" line), the foot of the phone's "Change board" sheet (`.sw-about`: the app's name and mark) and the end of the computer's board menu (`.hub-about`). Both come from core.js `appAbout`, with the mark as an inline SVG (`APP_MARK`).
- When a source changes, update the table there too.
- Test: smoke "About and data sources: one page, linked from every board".

## Dec 14: Secaucus's Level column (the plan's item 8)

- Secaucus rows have a Level column between Status and Track: "▲ Upper" (teal: the New York lines) or "▼ Lower" (amber: the Hoboken lines), by the NJ Transit station the train is listed at (since Dec 14's fix below: SE upper, TS lower; hub.js `njtLevels`, feeds.js `where`). A train listed anywhere else shows "–". On a phone (or a narrow train column) the badge sits above the track number. The line under the destination no longer repeats the level ("Northeast Corrdr Line, train 3851").
- core.js `levelCell` and `LEVEL_COLUMN` (on for any hub with `njtLevels`; only Secaucus today); `whereLead` keeps other boards' "where" (Grand Central's "Grand Central Madison, …"). The heading is in se.html's `.cols`; the column widths are under `.hub-se` in style.css.
- Test: logic "Secaucus: a Level column".

## Dec 14: My usual trip (the plan's item 6)

- "My usual trip" sits beside "To the airport" and "Notify me" on every board. It opens a picker (`<dialog id="trip-pick">`, a bottom sheet on phones) with everything the board can pin: each subway line both ways (by platform where a board has several), then PATH, trains, ferries, light rail and buses. The pin's next three times then stay at the top of the board under the tabs (`#usual-trip`), whichever tab is open, with Change and ✕ (unpin). One pin per board, kept on the device only (localStorage `usualTrip`: `{board id: {k, label}}`).
- Keys: `sub|stop|line|N or S`, `path|dest`, `ferry|operator|dest`, `siferry`, `lr|dest`, `bus|stop|route`, `njtbus|plate|place`, `ewr`, and `rail|carrier|line|bound` (the bound only at stations trains pass through both ways; the bus terminal's buses use the route instead of the line).
- Every row that can be pinned carries `data-pin` (core.js `pinAttr`, set in subway.js, rail-help.js and buses.js); the card copies those rows as the board draws them (notes and pills included; flip tiles become text, and the copies lose their ids and keys). The subway's service banners aren't tagged: the night and day banner merges find them by their markup. Trains come from the board's data instead (`tripRailHtml`: time, destination, track, Secaucus's level, status), since the departures list only redraws while its own tab is open.
- `docs/board/trip.js`, after push.js. The card redraws when a list it can come from changes (a MutationObserver on `#subway`, `#path`, `#hub-buses`, `#rows`, `#ferries`, `#si-ferry`, `#lightrail`) and every 15 s for trains; `renderUsualTrip` is a timed redraw, so boot.js wraps it in the scroll gate.
- Test: smoke "My usual trip: pin a line, kept at the top until unpinned".

## Dec 14: four more subway boards (the plan's items 1-4): Bedford Av, Flatbush Av–Brooklyn College, Kew Gardens–Union Tpke, Parkchester

Made with `scripts/new-subway-board.py`, then filled in by hand. Each is a subway-layout board with every shared feature (alerts, maps, buses, airport sheet, notify me, step-free, leave-by, weekend mode, My usual trip), in the Subway stations group (Brooklyn, Queens or the Bronx in "All boards").
- **Bedford Av** (`bed.html`, "Water towers": Williamsburg's rooftop tanks over brick at dusk; tile L-grey with a brick-red line). The L at `L08` ("Manhattan" / "Bushwick and Canarsie"). Only the B62 stops close by, both ways (the B32 and Q59 are blocks away).
- **Flatbush Av–Brooklyn College** (`fbc.html`, "The Quad": the Georgian clock tower over Brooklyn College's brick and ivy; limestone tile with maroon). The 2 and 5's terminal `247`: every train ends here, so only trains toward Manhattan and the Bronx are listed (the 5 on weekdays only). Buses: B41 both ways, B44 and B44 SBS both ways, B6 both ways, B11, B103 both ways, the Q35 to the Rockaways, the BM2 express.
- **Kew Gardens–Union Tpke** (`kew.html`, "Tudor": Kew Gardens' half-timbered gables; olive tile, the E's blue and F's orange). The E and F at `F06` ("Jamaica" / "Manhattan and Brooklyn"). Buses: the Q10 and Q80 to the JFK AirTrain at Lefferts Blvd, the Q37, the Union Tpke buses (Q45, Q46, Q48), the Q60 both ways, and the QM18, QM63, QM64, QM65, QM68 expresses. Kew Gardens LIRR is a separate station about 15 min away: not on the board.
- **Parkchester** (`pkc.html`, "Deco": brick towers and terracotta round the Metropolitan Oval's fountain; terracotta tile with the 6's green). The 6 and the Pelham express at `608` ("Pelham Bay Park" / "Manhattan"). Buses round Hugh J. Grant Circle: Bx4, Bx4A, Bx11, Bx36, Bx39, the Q44 SBS both ways and the BxM6 express.
- The bus stops are where these buses leave from, from the MTA's bus timetables (Dec 14 files); routes that end here are listed at the stop they leave from. The elevator names are the MTA's own (`Bedford Av`, `Flatbush Av-Brooklyn College`, `Kew Gardens-Union Tpke`, `Parkchester`).
- Home-screen names: "Bedford Av Board", "Flatbush Av Board", "Kew Gardens Board", "Parkchester Board" (`title`; the masthead keeps the full station name). Icons, manifests and link previews from scripts/build-board-icons.py.
- Data rebuilt for them (subway-data, guide, rules, times, airport-buses-*.json, bus-hours, penn-elevators) from the Dec 14 MTA files.
- **Fixed on the way:** scripts/hubs.py read the last hub in hub.js as `kind: 'rail'` (its text ran on into the groups code after the list; Borough Hall had it), and a hub as a venue when the comment over the next hub said "kind: 'venue'" (Hoboken). Neither changed a build's output (only venue stations are read), but now only a hub's own `kind:` line counts.
- Tests: the four in the boards' lists (phone, computer, side by side, airport); the "Change board" search for "L" now finds Bedford Av too.
- **Not done / to check:** a day of watching each, as with every new board; Parkchester's rush-hour 6 locals that end here are left out like any train ending at a board.

## Dec 14: install as an app, with the last times when there's no signal (the plan's item 15)

Owner's list: "Install as an app: opens instantly and shows the last times with no signal".
- **The last times, kept on the phone** (`docs/board/refresh.js`): each good load is saved in localStorage as `lastBoard:<board>` (the board object, at most once every 50 s; 2-115 KB a board), for the six boards used last (`lastBoards`, newest first; out of room, the other boards' copies go first). Copies over 12 hours old aren't shown.
- **Opening** (`boot.js`): `restoreLastBoard()` puts the saved copy on screen before the first load, so the board appears at once; the footer says "Showing the times from 6:12 AM. Getting live times…" (`restoredAt`, core.js) until the live ones arrive and replace it. Statuses go quiet as for any old data (`isStale`).
- **No signal** (`refresh`): when every feed the board reads fails (`nothingLoaded`: feeds a board doesn't use, or can't use yet, don't count), the times on screen stay and `failed` is set; `lastGood` is no longer moved on to "now" by a load where nothing loaded (before, a board with every feed down said "Updated just now"). A line at the top says "No connection. Showing the times from 6:12 AM, 25 min ago. Trains may have changed since; trying again." (`renderNotices`), and the footer keeps its "Can't reach the train feeds. Last updated N min ago" line. The `online` event loads at once when the signal's back. Trains on a saved copy, or on a list from before 5+ min with no signal, aren't marked "Departed" when they're gone from the live one.
- **The app itself** (`docs/sw.js`): still network first, but if the network hasn't answered in 2.5 s (`WAIT_MS`) and there's a saved copy, the copy is used and the network's answer is saved for next time, so a weak signal no longer holds the app on a blank screen. A file of an older ?v= falls back to the copy kept. `tidy()` keeps only the ?v= files a saved page asks for, plus the newest of each (on activate, and at most every 10 min after a page load), so old versions don't pile up.
- **Fonts with no signal:** Google Fonts' stylesheet now loads with `crossorigin` (Google sends `access-control-allow-origin: *`), so the worker can keep it; font files (fonts.gstatic.com) are kept and served saved-copy-first. Each board keeps its own type offline. (All 48 real pages; the preconnect hints match.)
- **About page:** an "Install it as an app" section (Safari: Share, Add to Home Screen; Chrome: ⋮, Install app), and the privacy list mentions the saved times.
- Tests: smoke "No signal: the board opens with its last times, saying when they're from" (Herald Sq: the copy is kept; every feed blocked and the page reloaded: the saved times at once, the No connection line, the stamp; feeds back and an `online` event: live again). Checked by hand with the real worker on localhost and the browser offline: Bedford Av and Penn reopen in about 0.2 s with the saved times and their own fonts.
- **Not done:** buses, elevators and alerts aren't saved (bus times go stale within minutes); maps need the network (map tiles and Leaflet aren't kept).

## Dec 14: the way out at Atlantic Terminal and Jamaica (the plan's item 10): no official map data reachable

Searched for data to build a way-out line at the two LIRR boards: the LIRR timetable (GTFS, Dec 14) has no entrances, pathways or levels (stops.txt has one point a station; no pathways.txt); data.ny.gov has the subway's entrances (already used), station envelopes (outlines for zoning) and rail station points, nothing on which exit is near which track. The official station pages and maps those datasets link to are all on www.mta.info, which this environment can't reach. Nothing was built and nothing was guessed. To build it: the official Jamaica and Atlantic Terminal station maps (PDFs from the stations' pages on mta.info), downloaded by the owner and added to the repository or the chat, then exitTo lines from what they print, as at Penn.


## Dec 14: accessibility pass (the plan's item 16)

axe-core 4.10.2 (WCAG 2.0, 2.1 and 2.2, levels A and AA) on 24 boards on a phone (each tab: Departures, Arrivals, Subway, Buses, Alerts), 8 on a computer, the sheets (to the airport, Change board, My usual trip, Notify me), the computer's station menu, side by side and About. Most of each board already passed (labels, names, the `aria-pressed` tabs, dialogs, focus rings, reduced motion). What it found, and the fixes:
- **A link inside a tap target** (bus alerts): each alert's summary line, which you tap to open it, held the routes' badges as links to the MTA's route pages: two controls in one, and badges too small to tap (50×18 px). The summary's badges are now text (`busBadgeText`, buses.js); the links are inside the alert, "Route map and schedule: M20 M55", at least 26 px tall.
- **The board's title**: the masthead `h1` was made a button (tap the name to reload), so screen readers had no heading, and on a computer the ▾ station menu was a button inside it. The title stays a heading; tapping or clicking it still reloads (boot.js).
- **My usual trip**: the picker's choices said `aria-pressed="null"` when nothing was pinned (now `false`), and a bus's choice, a button, held the bus's badge as its link to the route page (now text there; `tripBadge`).
- **Small white type below 4.5:1**: the Hudson Line plate (#009b3a → #008733), the New Haven's (#ee0034 → #e00030), express buses' green (#00933c → #00853a), and Parkchester's tile (#c8643c → #b15632; its notification icons, manifest and link preview rebuilt with scripts/build-board-icons.py, only Parkchester's files changed).
- **Arrived and cancelled trains on their way off the board** were dimmed to 50%, which took their grey text under 4.5:1; now 72% (the lowest that keeps every board's grey readable is 68%, Union Sq).
- **Dec 15, found by CI:** a cancelled train fades too, in its last 30 s on the board, and its red "Cancelled" (#f07f6e) at 72% was about 4:1 (axe on Penn's arrivals tab, the one time live data had such a train on screen during the check). In a faded row the cancelled status is now a lighter red, #ffb3a8 (5.5:1 or more on every board's colours; the big time keeps the red, 3:1 is enough for it), and a faded row drops the boarding highlight (`.row.go.gone`: on Grand Central's lighter ground the orange "Delayed" in a faded boarding row would be 4.2:1). Live data seldom has a fading row on screen when the check runs, so the test "rows as they fade" makes four (cancelled, late, a through train boarding after it arrived, on time) and checks them on each of the 44 boards' colours.
- **Left as they are, on purpose:** the subway's route bullets keep the MTA's colours (white on the 4 5 6's green is 3.7:1, on the B D F M's orange 3.2:1): they're symbols riders know by colour, each has its name for screen readers ("4 train"), and WCAG's exemption for logotypes is the closest fit (axe reports one-letter text for a person to judge, not as a failure). Text mid-animation (`.changing`, a destination sliding to the next train's, under a second) isn't checked.
- Test: tests/a11y.test.js (new file in tests/run.js; CI installs axe-core beside Playwright): Penn on a phone, each tab and each sheet; Grand Central, Times Sq, Secaucus, St. George, Yankee Stadium and Parkchester; About; Penn on a computer with its station menu; Jamaica on a computer. Each check names the rule and the first element it failed on.
- **Not done:** the maps (Leaflet: pins and the stop sheets) weren't part of the scan beyond their buttons; a screen-reader run on a real iPhone (VoiceOver) and Android (TalkBack) is still worth doing once.

## Dec 14: bug sweep (owner: "There is a bug with seacacus, it's only showing upper platforms. Can you go through all of the boards and verify there are no bugs … Be sure to check if a map is justified for all advisories")

- **Secaucus showed only its upper level.** NJ Transit lists Secaucus as two stations: `SE` "Secaucus Upper Lvl" (tracks A and B: Northeast Corridor, North Jersey Coast, Morris & Essex, Montclair-Boonton, Raritan Valley) and `TS` "Secaucus Lower Lvl" (tracks E to H: Main, Bergen County, Pascack Valley). The board asked for `SE` alone. Now hub.js `njtLevels: { SE: 'Upper level', TS: 'Lower level' }` names the codes the board reads and each one's level; feeds.js `relayNjtBoard(code)` reads one, and `relayNjtHere` reads them all and merges them (by time, each train once, each notice once, the older `staleSince`). A row's `at` is the station it was listed at, and its Level column comes from that (a train listed anywhere else shows "–"); Notify me watches the row's own station (board/push.js `r.at`). The relay and the Worker take any two-letter code: no Worker change.
- **The same cause, two more places:** the Hoboken board's change at Secaucus for Newark Airport, and the Meadowlands' change at Secaucus into New York, looked for `SE` only, but Hoboken-line trains list their Secaucus stop as `TS`, so neither ever showed (board/airport-hubs.js `atSecaucus`).
- **Every board swept** (all 46, on a phone, live data, mid-afternoon Dec 14): page errors, failed sources, banners, odd text ("undefined", "NaN", "null"), stale rows, rows with no destination, duplicate rows and ids. Clean except:
  - **Port Authority:** scheduled buses leaving at one minute for one place from two gates (ShortLine's 2:45 PM to Newburgh from 405 and 408; Rockland's pairs at 409/410 and 410/413) shared one row id. The gate is now part of the id, and a trip listed twice shows once (feeds.js `busTerminalRows`).
  - **Left as sent:** NJ Transit's own bus feed lists three 128 North Bergen trips (4:05, 4:15 and 4:25 PM) twice each, with different trip numbers, the same gate (212) and time. NJ Transit's data is shown as sent.
- **Every advisory checked for a map** (14 notices across the boards):
  - Maps right: the [2]'s delay (problem at 233 St), the [N][W]'s (Astoria-Ditmars Blvd), the [7] skipping 52 St and 69 St, the [4] skipping Burnside Av, the LIRR skipping Elmont-UBS Arena, Queens Village and Hollis.
  - No map, rightly: NJ Transit's notices about one late train, PATH's general evening-commute notice (no place named), the LIRR's boarding change (which cars to ride).
  - **Fixed:** the [F][G]'s delay "near 4 Av/9 St" had no map on 12 boards, and the [2][5]'s "near 3 Av/149 St" put "Problem here" at 149 St-Hostos and E 180 St (where some trains end) and missed 3 Av-149 St. board/maps.js `normName` reads a slash as a dash (notices write "3 Av/149 St" for 3 Av-149 St), and `delayPlaces` skips a place after "end", "terminate", "turn" or "platform".
  - **Fixed:** a transfer station in a notice whose whole name is one station's ("Lexington Av/59 St") is that station (`findStations`), not Brooklyn's 59 St; "42 St-Port Authority/Times Sq-42 St" is still both.
  - **Fixed:** at UBS Arena the LIRR's skip notice had no map: it came from both TrainTime and the MTA, and TrainTime's copy (without the stations it affects) was kept. feeds.js `mergeRailNotices`: a notice in both keeps TrainTime's place with the MTA's details.
  - **Built: Metro-North change maps.** "Buses replace trains between Bridgeport and Waterbury" (at Grand Central, Harlem-125 St, Fordham and Yankee Stadium) had no map: there was no Metro-North map data, and the notice names only its line (route 6) and a stretch, no stations. Now `docs/mnr-data.json` (scripts/build-mnr-data.py, from the MTA's Metro-North timetable; in the weekly rebuild) holds each line's colour (the board's plates), stations, track and stations in running order. The LIRR's change map draws either railroad (maps.js `lirrModel`, `openLirrChange`, `drawLirrChange` take the railroad's data from the notice); `railStretch` reads "between X and Y" on the notice's line (or any line, for TrainTime's copy, which names none) when the notice lists no stations. A special schedule, extra trains or one late train get no map. The map data loads only on boards with Metro-North (`HUB.rails`).
  - **Fixed:** every LIRR change map said "★ Penn Station, You are here", at Jamaica, Atlantic Terminal, Woodside, UBS Arena and the rest. "You are here" is now the board's own station (`HUB.lirrStop`, `HUB.mnrStop`), with "· Skipped" (or "· Buses") when it's one of the affected ones; none on a board with no station on that railroad.
  - Also: the MTA's text under a map drops its "What's Happening?" part when the apostrophe is curly too (Metro-North writes "What’s"; maps.js, subway.js).
- Tests: logic "Secaucus: both levels on the board …", "Port Authority: two buses at one minute to one place from two gates …", "A rail notice from both TrainTime and the MTA shows once …"; maps "A delay notice's problem spot: a station written with a slash …", "Metro-North and LIRR change maps: the stretch a notice names; You are here at the board's own station" (Grand Central: the Waterbury notice, its See map, labels, the station list; UBS Arena: You are here at Elmont, not Penn). Each fails on the code before the fix.

## Dec 15: Home, the rail of boards, the map of the boards, Citi Bike (the owner's calls in "Mockups to decide", Dec 14)

### Home: a card per saved board (item 3, build with changes: "I want the bottom selector to be removed and replaced with the card design")

- `docs/home.html` (+ home.js): a live card for each starred board, in the board's own colours: its next departures (railroads and bus terminals) or next trains by station and direction (subway boards), tracks as they post, and the alerts in effect. Edit: hold a card (or Edit), drag ≡ to reorder (or its arrow keys), swipe left or × to remove, with Undo. "+ Add a board" opens Change board with its stars; Map of the boards sits under the cards.
- Up to six boards now (`SW_MAX` in boards.js; the dock held four). Stars are `localStorage.myBoards` (none saved yet: Penn, Grand Central, Times Sq); the old dock's `switcher` and `recentBoards` keys are removed.
- The dock is gone. On a phone the D-arrow by a board's name goes Home, and the ▾ after the name opens Change board (search and stars).
- `docs/summary.js` reads any board's summary from that board's own feeds (`PennFeeds.forHub`), for Home's cards and the rail. `docs/boards.js` holds the switching code for every page: the boards, Home and the map.
- Unchanged, for the owner to decide: the site's address (index.html) is still Penn's board, and a board saved to the Home Screen opens that board (`start_url` like `./atl.html?app=1`), not Home.

### Changing boards on a computer (item 4, build as shown)

- From 961 px wide (`SW_RAIL_MQ`), the boards sit in a rail on the left: your boards with each one's next departure or alert, then the three groups folding open in place (each group's state kept: `railGroup:<kind>`), then Map of the boards and Side by side (2, 3 or 4 boards, kept as `splitCount`). The ▾ menu is gone on a computer.
- Find a board: ⌘K on a Mac, Ctrl K elsewhere, by code, name, street or line. Return opens the board; Option/Alt-Return opens it beside the current one. ⌘/Ctrl 1–6 open your boards in order while the rail shows (some browsers keep those keys for their tabs).
- **Room for the board's columns** (fecfafb): a train list's columns need 760 px. At 1440 px the first rail (18rem) left 744 px and the rows stacked like a phone's (Secaucus lost its Level column; the full run caught it). The rail is now 16.5rem. From 1432 px (`SW_RAIL_ROOM`) it sits beside the board, and » folds it (kept: `railOff`). Narrower computers start with it folded to its tiles; opened there, it lies over the board (`sw-rail-over`, not kept), and Escape, a click on the board, or Tab back onto the board folds it again.

### Map of the boards (item 5, build as shown)

- `docs/map.html`: every board on a map in its own colours; boards close together gather into a number named for the area (Midtown, Queens…) until you zoom in. A board tapped, on the map or in the list, shows what it serves and its next departures (summary.js), with Open board and Save to Home.
- Filters: All, Rail & bus, Subway, Stadiums (today's games first, starred on the map). Search: a board, a line or an area. Near me lists the nearest boards by straight-line distance; where you are stays in the browser. On a computer the list sits beside the map.
- Opened from Home, the rail (`?from=` sets the way back), Change board on a phone, and Find a board (`?q=`).
- Not built: searching by street address, which needs a geocoder (none is used).
- **Fixed after the full run (Dec 15):** the map's first view is set in the frame after it's made (so the sheet is laid out first). Today's games, or Near me's location, could arrive before that frame on a busy phone, and drawing then threw Leaflet's "Set map center and zoom first" (the full run caught it once). Now nothing is drawn until the first view (`mapReady`), and that first view fits Near me when it's on. A search with no boards on arrival (`?q=zzzz`) fits every board, so the map still has a view, and a search with one board no longer takes its zoom from an unset one. Test: smoke "Map of the boards: nothing drawn before the map has its first view …" holds the map's frames back, so the games and Near me always come first (it fails on the old map.js).

### Citi Bike (item 2, build with changes: "I want this redesigned to incorporate a map of citi bikes. Like the pills I want you to click on the alert under the train and it pull up a map. I want to map to be very detailed but clean.")

- **Off until the owner's OK on Citi Bike's data terms.** `window.CITIBIKE_GBFS` in docs/config.js is `''`; set it to `https://gbfs.citibikenyc.com/gbfs/en/` to turn it on for everyone, and the About page's Citi Bike row shows. `?citibike=1` on a board's address turns it on in that browser to preview it (kept in `localStorage.citibike`); `?citibike=0` turns it off.
- `docs/board/citibike.js`, after buses.js on all 46 boards:
  - Under an arriving train with its track and way out (Penn, Grand Central): a pill, "12 Citi Bikes by the way out" ("near the way out", "near the station"; "No Citi Bikes … right now"), with the dock's name where the row has room. Its dock (`cbForExit`, matching the way out's streets with the docks' names): one with bikes first, at the corner the way out names, else on one of its streets, else the nearest to the station. The pill opens the map at that dock.
  - Above the buses: the four nearest docks within about 1,000 ft (305 m), each with bikes, e-bikes and open docks and a bar of the three; empty, full and closed docks marked; "Map of the docks (N)" opens the map.
  - The map: the streets turned to the grid like the board's other maps; the station and its subway entrances, a ring at 1,000 ft, each dock's pin (bikes, e-bikes, a bar), shrinking to dots below zoom 17 so none covers another; the list of docks under it. A dock chosen gets "Walk there" (Google Maps, or Apple Maps on an iPhone).
  - **leaflet-rotate:** markers there ignore `zIndexOffset`, and a pane made inside the rotating pane tilts with the map. The station and the docks get their own panes, made beside the marker pane (`getPane('markerPane').parentElement`): the station at z 620 and the docks at 640, above the entrances (the marker pane, 600), and they stay upright.
  - The feed (GBFS) is read by the rider's browser. `station_information.json` (where the docks are) once a day per board, keeping only the 12 nearest docks within 305 m in localStorage. `station_status.json` (the counts) at most once every 55 s, and only while a Citi Bike part is on screen. Both files cover the whole city. Once the terms are OK'd, a relay route returning only a board's docks would cut riders' data use.
  - Counts as Citi Bike publishes them, with their time ("as of"); distances straight-line from the station; plain line drawings for the bike and the dock, not Citi Bike's marks or blue.
  - **Not yet tried against the live feed** (this work environment can't reach it). The first look with `?citibike=1` should confirm that a browser may read the feed from another site (CORS) at that address. If it can't, the parts say "Citi Bike counts aren't available right now", and the relay route above is the way.
- Tests: tests/citibike-fake.js answers the feed with sample docks inside the browser (Playwright `page.route`), so nothing is asked of Citi Bike's servers (this work environment can't reach them anyway). Smoke "Citi Bike (sample feed): …" checks off by default with no requests; the strip and its states; the pill and its dock per track; the map, its list, Escape and the overview; ?citibike=0; the feed down. An a11y test, "Accessibility: Citi Bike (sample feed) …", covers the same parts.

### The switch animation (item 6)

- The owner asked for more to pick from: options B to E (the card opens into the board, split-flap, slide over, doors open) are in the doc with their frames and a side-by-side GIF, drawn on the real Home and Grand Central screens. Nothing is built until one is picked.

### Also

- Asset stamp `?v=202612150444` (was 202612150354, before that 202612150335) on all 49 pages: the 46 boards plus home.html, map.html and about.html. The stamp command above now lists those three too.
- tests/lib.js: `h.open(page, { viewport })` for other computer sizes (the rail at 1366 px). The step-free test now waits for the subway's lines; it failed once in a busy full run.

### The relay's day schedule (found by the live check, Dec 15)

- **Penn's "last train before the overnight break" notes were missing:** the relay's `/njt-day` answered 502 because NJ Transit allows 5 `getStationSchedule` calls a day per login ("Daily usage limit:5. Your current daily usage: 6"), and the route's 1-hour cache is kept per Cloudflare location, so each location asked on its own. The board shrugs the error off (rail-help.js `loadNjtLast`), so nothing looked broken.
- **Fixed in `worker/worker.js`:** the schedule is kept in Workers KV (`njt-day:NY`), which every location shares, and asked for again after 8 hours (3 calls a day at most). When NJ Transit says no, the last copy is served and `njt-day:hold` stops further asks until midnight in New York (after any other failure, for an hour). Penn only: `?station=` other than NY is refused, so nothing else can use up Penn's 5 calls. Each location caches the answer for 30 minutes in front of KV.
- Test: push "Relay: NJ Transit's day schedule is kept in KV …" (fails on the old route: no KV copy, NJ Transit asked every time).
- **Deployed Dec 15 (owner: "the relay fix is ok if it resolved an issue")** with the Workers API, as before: PUT `worker/worker.js` (module, `keep_bindings` secret_text and kv_namespace). The bindings (NJT_KV and the five secrets) and both cron schedules (`* * * * *`, `*/10 * * * *`) came through. Just before midnight `/njt-day` still answered 503 (that day's 5 calls were used up and KV had no copy yet); at 3:21 AM it answered 200 with 17 items, and Penn's last-train notes are back.

### Airport buses at night and on weekends (found by the full run, Dec 14, 11:20 PM)

- **Flatbush Av had no way to LaGuardia late at night, or at all on weekends.** All four LaGuardia buses (Q70, M60, Q72, Q90) are reached by the 5, which doesn't run to Flatbush Av at night or on weekends. The board then takes each plan's late-night way (the 2 and the 7, or the 2 and the N), but it showed that way only with a live bus to meet. The ride to the bus is about 80 minutes, further ahead than MTA Bus Time looks, so no option was ever shown. The same held for any board whose late-night way is a long ride.
- **Fixed with the timetable.** `scripts/build-airport-buses.py` now gives each plan `late`: the bus's departures from its boarding stop toward the airport before 7 AM and from 8 PM, for a weekday, a Saturday and a Sunday. The minutes count from that day's midnight and run past 1440 after midnight, as in the MTA's files. The services come from the same sample days as `build-bus-hours.py`, which it imports. At night (9 PM to 6 AM, by when you reach the stop) `docs/airport.js` `lateBusAt` takes the timetable's next bus. A plan with no bus within the hour is left out, for example the Q72 and Q90 between about 1:30 and 4:30 AM. By day the wait is half the bus's daytime gap, as before. A live bus still wins when there is one. The late-night way no longer needs a live bus, except with an old file that has no `late`. The leg says "by the timetable" when the time comes from the timetable.
- The builder now reads each bus timetable once for every hub (nothing in it depends on the hub). All 39 files rebuild in about 14 s instead of about 14 s each. The rebuilt files are the same as before apart from `late`, which adds 150 KB across the 39 files (Flatbush Av's file: 14 → 18 KB).
- Test: airport "Airport buses at night and on weekends …". It checks `lateBusAt` against a made-up timetable (the next bus within the hour, none after that, by day the usual wait). It also checks Flatbush Av with the 5 stopped and days ahead, so no live data reaches them: at 11:20 PM on a weekday, the 2 and a bus "by the timetable"; at Saturday noon, the 2 and the bus's usual wait.

### The Q70 and the M60 on the rail-and-bus ways to LaGuardia (found Dec 15, checking the night buses)

- **They said "about every 10 min" at any hour, with a fixed 5-min wait.** That covered the LIRR to Woodside (Penn, Grand Central, every board on the LIRR, the New Jersey boards through Penn), the 7 or the E to 74 St-Broadway, and Metro-North or the 4 and 5 to 125 St for the M60. By the timetable the Q70 runs about every 7 min by day and every 20 at night; the M60 every 5 by day and about every 30 between 1 and 3 AM.
- **Fixed with the timetable.** `scripts/build-airport-buses.py` also writes `docs/airport-bus-legs.json` (2 KB): for the three stops these ways use (the Q70 at Roosevelt Av/61 St and at 74 St/Roosevelt Av, the M60 at E 125 St/Lexington Av), the daytime gap, the late departures (as `late` in the plans) and the ride to each terminal. `docs/board/airport-hubs.js` `legBus` gives the bus: by day half the gap and "about every N min", at night (9 PM to 6 AM) the timetable's next bus ("by the timetable"), and the way is left out when none leaves within the hour. A live M60 still wins. The Q70's ride is the timetable's, to the terminal picked (from Woodside 19 min to C, 22 to B; it was 16 for both).
- If the file can't load: by day the usual gaps (7 and 5 min); at night these ways are left out. While it loads, they wait for it (the sheet is drawn again, as for the airport buses).
- St. George's steps (no clock times) say "about every 7 min, every 20 late at night" from the same file (`legEvery`).
- The weekly rebuild writes the new file too (`git add docs/*.json`).
- Test: airport "The Q70 and the M60 on the rail-and-bus ways …" (Grand Central with made-up trains and timetable: noon, 11 PM, 2:30 AM, Terminal B, the file unreadable, St. George's words; and the real file's three stops).

### Test clock (the same run)

- smoke "Map of the boards: by place …" set its sample game an hour from now. After 11 PM in New York that is tomorrow's game, so Stadiums rightly said "Nothing on today". After 11 PM the game now started half an hour ago ("On now"), and the check takes "On now" as well as a time.

## Dec 15, after midnight: the owner's decisions ("im ok with the terms add citi bike"; Where to: build it; option C; Home as the start page)

### Citi Bike on for everyone

- `docs/config.js` `window.CITIBIKE_GBFS` now holds the feed's address, so every board within about 1,000 ft of a dock shows Citi Bike. `?citibike=0` on a board's address turns it off in that browser (kept in localStorage as `'0'`, so every board stays off there), and `?citibike=1` turns it back on.
- Tried against the real feed first (gbfs.citibikenyc.com is now allowed in the work environment, at the owner's OK): it answers with `Access-Control-Allow-Origin: *`, so riders' browsers read it directly and the relay isn't needed. Penn 5 docks, Grand Central 7, Times Sq 5, Bedford Av 5, each with its map; Jamaica, St. George, Flatbush Av and Parkchester have no dock within 1,000 ft and show nothing. No errors.
- Test: smoke "Citi Bike (sample feed): on for everyone, ?citibike=0 off in one browser …" (still the sample feed, for fixed counts).

### Home is the start page (owner: "yes open home for the start page")

- **The site's own address opens Home.** `docs/index.html` (Penn's board) starts with a line that sends the bare root to `home.html`, and the root with just `?app=1` (an app installed from Penn before today) to `home.html?app=1&from=index`. Penn's board is `index.html`, as the board list, the rail and Home's cards already link it. The root with anything else in it, or a `#`, still opens Penn, so older links with a parameter keep working.
- **Every installed app opens Home.** Each board's manifest's `start_url` is `./home.html?app=1&from=<page>` (`scripts/build-board-icons.py` writes them; Penn's hand-kept `manifest.webmanifest` the same, with `from=index`). Each `id` is unchanged (Penn's is now written out as its old start address, `./?app=1`), so a phone keeps an installed app as the same app and picks up the new start page.
- **The board the app came from goes on Home, once.** `docs/home.js`: with `?from=`, the first time (`homeFrom:<board>` in localStorage), that board goes first on Home if it isn't there and there's room (six at most). Taken off later, it stays off.
- **No signal and Home never opened on that phone:** `docs/sw.js` answers `home.html?from=<page>` with the saved copy's address of the board the app was installed from (a redirect), when that board is saved and Home isn't. `index.html` falls back to the copy saved at the site's own address, where an app installed from Penn before today kept it.
- Tests: smoke "Home is the start page …" (the root and `?app=1` open Home; index.html is Penn; `from=atl` adds Atlantic Terminal first, once; not with six boards; an unknown board adds nothing), smoke "The installed app with no signal …" (sw.js run with a fake cache and no network), and "Board icons, manifests and link previews" (every manifest opens Home, ids unchanged).

### Changing boards: the split-flap (owner: "I like C", "Mockups to decide" item 6)

- **How it looks:** opening a board from Home, All boards, the map or the rail, the screen turns over in 16 strips, top to bottom, like a departure board: each strip about 0.22 s, 24 ms after the one above, 0.58 s in all. Going back (the back button, or to Home) it turns over bottom to top. On a computer the rail of boards stays still and only the board turns. Reduce Motion: a 0.15 s cross-fade.
- **How it works:** a view transition between the two pages (Chrome and Edge 126+, Safari 18.2+; elsewhere the board opens at once, as before). `docs/switch.js`, in the `<head>` of the 46 boards, Home and the map, turns them on (`@view-transition { navigation: auto }`) and, on the new page's `pagereveal`, draws the strips: 16 mask layers on the old and new screens, each a band about its strip's middle line that closes on the old screen and then opens on the new one, as a turning flap looks from the front (Web Animations, 20 ms frames). `docs/style.css` holds the layers, the board's dark between the strips, the rail's own part of the change (`view-transition-name: sw-rail`, shown at once) and the Reduce Motion cross-fade.
- Only pages with `switch.js` take part: About and Side by side change as before. A reload, the root sending you on to Home, or the same board with something added to its address: no flip.
- `window.flapLast` says what the last change did (`dir`: forward, back, fade or none), for the test.
- Test: smoke "Changing boards: the split-flap …" (a Home card, the back button, the same board, Reduce Motion, the rail on a computer).
- Leaving a board for About or Side by side (no `switch.js` there): Chrome started the change on the board and dropped it on the new page, reporting the dropped change as an uncaught error (the About test, Dec 15). `switch.js` now skips the change on `pageswap` when the next page is `about.html` or `split.html`, and catches the change's promises there.

### Where to: a trip to any station (owner: "For 1 yes let's build it the search can be next to the airport, show fastest and cheapest, no airports should remain its own thing")

The plan's first step ("Plan: a trip to any station" in the plan doc): from every board to any of the 496 subway and Staten Island Railway stations. The airport sheet stays as it is.

- **Where it is:** "Where to?" on every board, right before "To the airport" in the trip bar (`docs/board/where.js` adds it). It opens the shared sheet (`#change`, `changeOpen.id === 'where'`) with a search box: any station by name ("times square", "42nd street", "4th av" all work; street, avenue, square and ordinals are read the MTA's short way). One result per station complex (Times Sq-42 St with 42 St-Port Authority in it), with its lines and borough, so the eight 86 Sts are told apart. The order: the name itself, then names starting with what's typed, then the rest; among those, the busiest station first, by trains a weekday in the timetable (`trains` in `wtStationList`): "bedford" lists Bedford Av on the L before Bedford Park Blvd, as in the approved mockup, and "flushing" Flushing-Main St before the two Flushing Avs (at first the tie-break was the number of lines, which put Bedford Park Blvd first). Enter picks the first match. The last five picked are kept on the device (`localStorage` `whereRecent`) and listed under Recent.
- **The ways there:** cards like the airport's. Each says when to be on which train, toward where, how many stops to which station, each change (a change at the same station; "a 3-min walk to its platform" in a complex; "Walk to 6 Av (3 min), then the L" between differently named parts), and when you get there. Tags: Fastest; Fewer changes or No change when that way is slower; Live when the first train is the board's own live train (its track if posted), Timetable otherwise. Times from the timetable carry a "~".
- **Fastest and cheapest:** every subway way is $3.00 (changes free), so the sheet says "Fastest first. Every way here costs the same: $3.00 one way." Where fares differ (from New Jersey: PATH or NJ Transit into New York) it has the airport's Sort by Fastest / Cheapest and a Cheapest tag; NJ Transit's fare isn't known in the app, so a way by NJ Transit says "The NJ Transit fare to New York, plus $3.00 for the subway". Fares: the subway $3.00; the Staten Island Railway takes its fare only at St. George and Tompkinsville; the ferry is free. A way with both the subway and the Staten Island Railway says "the subway and Staten Island Railway fares" (no total).
- **How the ways are worked out (on the phone, about 40 to 90 ms a station on a computer):** `docs/subway-net.json` (`scripts/build-subway-net.py`, from the MTA's `gtfs_subway.zip`; now in the weekly rebuild after the subway guide): each line's stopping patterns (191, counting the rush-hour ones such as the J/Z skip-stop; ones with fewer than 10 trains a week left out), the minutes between stops, and the trains leaving each pattern's first stop in each hour of a weekday, Saturday and Sunday (hours 24 to 27 are the timetable's after-midnight times); the MTA's minimum change times from `transfers.txt` (`chg`: at a station where it isn't 3 min; `xfer`: between the parts of a complex); each station's borough and complex from the MTA's station list (data.ny.gov 39hk-dx4f; the last copy's kept if it can't be read). About 13 KB compressed, loaded when the sheet opens.
  - Rounds of rides as in RAPTOR (`netRoute`): the fastest way to every station with one ride, two, three, four (five when the ferry is one of them), each round only keeping what gets somewhere sooner, so a way with a change is shown only when it's quicker, one with a third change only when it saves 5 min or more, and a way with fewer changes only when it's at most 15 min slower than the fastest. (Dec 15: up to two changes at first; the 400-trip test below found the ways that need a third, from Parkchester 12 to 24 min sooner: to 190 St by the 6, the 4, the D and the A, 61 min, not 75 by the 6, the 7 and the A. A third change for a minute or two, such as the 6 to the 4 at 125 St, isn't shown.)
  - Walkways: a trip starts at the board's stations and at the parts of the station the board doesn't list, a walk away by the MTA's time to change (Port Authority's board lists the A, C and E: "Walk to Times Sq-42 St (3 min), then the 7"; World Trade Center to Park Pl and Chambers St). Two walkways join stations in different complexes, Junius St and Livonia Av, and Lexington Av/63 St and 59 St: a trip can end with the walk ("Walk to Livonia Av (5 min, the MTA's time to change between them)"; from Flatbush Av 37 min, not 66 by the A and the L), and the walk isn't counted as a change. In step-free mode no trip uses these two walkways, at the start, in a change or at the end (`netWalkOk`): the MTA doesn't say they're step-free. From the Lexington Av/59 St board to Lexington Av/63 St the sheet says it's a 5-min walk, no train needed (`wtNear`, `wtWalkFrom`). Then the fastest without the fastest's main line (its longest ride) as another way, if not much slower: within 20 min with no more changes, 10 with one more, 5 with two. A way that rides a line and then the same line back (the J past 121 St at rush hour, when only the Z stops there) only when there's no other. Two ways at the same stations on different lines, about the same time and the same number of stops, are one card ("the N or the Q"); the J and the Z make different stops, so they stay two.
  - The first train is the board's own live train when the board lists one that goes there (`board.subway`, its stop list); the ride is the timetable's minutes for the pattern that makes the same stops. A line the board reads at its station with no train listed in the next hour isn't taken from there.
  - A later train's wait is half the time between trains at that hour, counting every train of that line, that way, that goes on to where you're going (all its patterns); its ride, the average of those trains; its stops, what most of them make, the others noted (St. George to Great Kills at 7 AM, 4 nonstop and 4 locals: "12 stops (1 on some trains)"). With no train that hour, the next hour's (marked "after a break in service"); none in two hours, not taken. So lines that don't run at night (the B, the W) drop out by themselves.
  - Lines the board's own service notices say aren't stopping at stations now (`changeModel`, maps.js) don't board or get off there. Other lines' notices aren't read here, and the sheet says so.
  - Step-free mode on: a way boards, changes and gets off only where the MTA's list says step-free that way (`adaDirOk`); to a station with none, "isn't step-free (MTA)" and no way.
  - The Staten Island Ferry joins St. George (the SIR's St George) and Whitehall (South Ferry, Whitehall St, Bowling Green): the next boat after you reach the terminal from NYC DOT's timetable (`siFerryNext`), about 25 min across, and the walks from the distance ("about").
- **New Jersey boards** (Secaucus, Newark Penn, Hoboken, the Meadowlands, Prudential Center, Sports Illustrated Stadium): each way starts with one of the quickest ways into New York from `njIntoCity` (NJ Transit to Penn Station, PATH to 33 St or World Trade Center), its legs as on the airport sheet, then the subway from Penn Station (1 2 3, A C E) or World Trade Center (the E there; the rest of the complex a walk from PATH's station, from the distance). **UBS Arena** (no subway) says to take the LIRR to Jamaica or Penn Station and use Where to on that board.
- Not in this step (the plan's later steps): the railroads (LIRR, Metro-North, NJ Transit) and PATH as part of a trip, live times for trains after the first, other lines' service notices, buses.
- Loading: the sheet needs `subway-net.json` (where.js) and `subway-data.json` (subway.js, the board's own). Each one's arrival redraws an open sheet (`loadSubwayData` calls `renderWhere` when it's defined), so a station typed before they're in is searched when they are. (Dec 15: only the first redrew it, and on a slow connection the list stayed on "Loading…" until the next key.) Accessibility: the search, the stations found and the ways to one are checked with axe (a11y, Penn on a phone).
- Tests: `tests/where.test.js` (run after the airport tests): the network file and the search; routes at fixed times without live trains (Times Sq to Bedford Av at noon: one change, to the L; Flushing by the 7; Jamaica Center by the E; Saturday to Rockaway Park by the A and the shuttle; Court Sq two ways on different lines; 2 AM no B or W, the N or the Q as one way); a live train from the board as the first train, a line the board lists none of, a notice closing Bedford Av on the L, step-free; the ferry both ways; the sheet on Times Sq (button, search, picking, Change, Recent, Enter, you're here, Close); typed before the stations are in (`subway-data.json` held back): searched when they are; rush hour from Jamaica (the Z in the file, no riding a line past 121 St and back, nothing much slower to Marcy Av or Flushing) and St. George to Great Kills at 7 AM (the stops most trains make, the others noted, against the timetable); Newark Penn with two fixed ways into New York ($6.00 by PATH; NJ Transit's fare not known); UBS Arena. And 400 trips at fixed times (Times Sq, Parkchester, Flatbush Av, Jamaica; weekday 8 AM and noon, Saturday 2 PM, Sunday 8 PM, 2 AM; stations picked at random, the same each run), each against a full search of the same timetable with any number of changes (Dijkstra, in the test): a way to every station the full search reaches, none faster than it, the fastest within 10 min of it (at most 8 over, none over 20), every leg running at that hour, every change at least the MTA's time, ways back along the same line only when there's no other. About 60 ms a trip.

### Where to: a map of each way (owner, Dec 15: "I want to incorporate a map feature into the where to feature to give better guidance for people who are visual learners")

- **What it shows** (`docs/board/where.js`, "the map of a way"): the sheet's map (`#chg-map`, class `wt-map`, shorter than a service-change map so the first way still shows under it on a phone) over the list of ways, drawing the way picked, at first the one listed first. Each ride in its line's colour along the line's track (`subway-shapes.json` through `loadSubwayShapes`, the path all the ride's stops are on, so the right branch; straight from stop to stop if there's none), its badge halfway along, a dot at each stop (`wtRideIds`: the live train's own stops, else the timetable's pattern with that many stops). Two lines of different colours on one ride ("the E or the F") side by side (`offsetLine`, redrawn on zoom). Labels where you start ("★ … You are here: take [Q]"), change ("Change to [L]", or "Walk here, then [M]" after a walk to a differently named station), and get off ("Get off here", dark); walks dashed; the Staten Island Ferry across the harbour (dashed orange, "free, about 25 min"); from a New Jersey board, the way into New York as a straight dashed grey line from the board, labelled "NJ Transit/PATH into New York" (it isn't drawn along its track, and the key under the map says "drawn straight"). Zoomed in (14+), every stop's name; closer (16+), the entrances at the start, changes and end (`stationEntrances`).
- **"Show on map"** on each way (when there's more than one; `aria-pressed`, the way on the map outlined in gold) puts that way on the map and scrolls the map into view (`wtPick`). The 30-second refresh redraws the cards but not the map while the way on it is the same (`whereMapSig`), so a zoom or a pan stays. Picking another station or "Change" goes back to the first way.
- **Under the map:** a key (only what this way has: the ride, a walk, the ferry, the way in from New Jersey) and "Tap a station to zoom in" with the start, the changes and the end (`zoomListHtml`, as on the other maps). "Whole way" (top right) flies back.
- **Fit and labels:** the map is turned to Manhattan's grid like the others, and a north-up box around the way, turned, left it small (Times Sq to Myrtle-Wyckoff Avs drew in a third of the map), so `wtFit` fits the view from where the way's points fall on the screen. Labels (`wtPlaceLabels`) try the right, left, below and above their station, then the corners, then beside it a row up or down, scoring each spot by what it would cover: off the map, another label or the map's buttons and credits, another station, the pixels of the way's own lines; the first clear spot wins, else the least bad. Their widths are measured (`wtLabelW`; see the addresses section below).
- **No map:** while searching, for a message instead of ways, or when Leaflet doesn't load (no connection: the steps alone until the sheet opens again, `whereMapFailed`). Closing the sheet gives the map back to the other maps (class and label).
- **For screen readers:** the map's label says the way in words ("Map of this way to Myrtle-Wyckoff Avs: the Q from Times Sq-42 St to 14 St-Union Sq, then the L …"); the steps stay listed on each way. The sheet maps (`#chg-map`, `#reroute-map`) were `role="img"` on every page, and axe's nested-interactive check failed on the first drawn map it saw (zoom buttons and tappable labels inside an image): now `role="region"` with the same labels.
- **Tests:** `tests/where.test.js` "the map of a way …": Times Sq to Myrtle-Wyckoff Avs at a pinned weekday noon (the Q and the L, or the A and the M): each ride in its colour along its track, from the station you get on at to the one you get off at; badges; labels; the stations under the map; the label in words; "Show on map" on the second way; the refresh keeping the map; a station chip zooming in; closing; and St. George to Times Sq with the ferry. The New Jersey test checks the dashed way in. The a11y test's "Where to, the ways to a station" now runs axe with the map drawn.

### Leave-by times: options B and C, to try (owner, Dec 15: "Can you build B and C for me to test?")

(Decided Dec 25: B stays and the rest is gone, with the minutes worked out from an address: "Leave-by: B it is", at the end.)

The owner found today's leave-by line under every train confusing ("we need to redesign this to be more useful or we need to drop it") and, after seeing the mockups (Mockups doc, item 8: today, A, B and C), asked for B and C built to try. All three are on every board, one at a time:
- **Choosing:** "Leave-by times · trying out" at the foot of the board: "Under every train" (today's, still the default), "B: one train", "C: my usual trip" (core.js `LEAVE_STYLES`, `leaveStyle`, `setLeaveStyle`; localStorage `leaveStyle`, this device only). `?leave=b` (or `c`, `today`) in the address picks one and keeps it, so each can be opened from a link. "I'm … away" shows only with today's.
- **B, leave for one train** (`docs/board/leave.js`): a tap on a train in the Departures list (anywhere on the row away from its buttons and links, or the small clock under its status, `leaveForRowHtml`) opens "When do I leave?" in the shared sheet: the train ("The 5:48 PM to Long Branch · running 4 min late, now 5:52 · Track 7"), "How long to the platform from where you are?" (I'm here, 5 to 30 min; ones the train doesn't leave time for are off; the minutes used last come first, `leaveForMin`), the leave-by time ("Leave by 5:42 PM, in 11 min · moves if the train runs later"), "Tell me when it's time" (a watched train's leave-by notification through the relay, as the bell's; only for trains that can be watched, and not for I'm here) and Start. The countdown then sits under the tabs, above My usual trip, whichever tab is open (`#leave-for`, `renderLeaveFor` each second, redrawn only when its text changes, in the scroll gate): "Your train · 10 min away", "Leave in 11 min", "by 5:42 PM, for the 5:48 to Long Branch", how late it is ("4 min late, now 5:52, so your time moved 4 min later") and its track, or "The track shows here once it's posted"; "Remind me"/"Reminder on" and "Change minutes". From the leave-by time it turns gold, "Leave now" (said once to screen readers). 90 s after it, "Too late for the 5:48 to Long Branch" with the next train on the same line (one to the same place first) the rider can still make: "Switch to the 6:14" or "Stop". A cancelled train says so, with the next one. The countdown ends when the train leaves (after "Too late" it stays with the next one for 30 min, or until Switch or Stop). I'm here: "Leaves in 21 min", for following a train to its track. The chosen train's row says "leave 5:42" under its status; the others don't change. One countdown per board (localStorage `leaveFor`). A reminder the countdown started goes with Stop; one the rider had already (the bell) keeps watching, without its leave-by reminder.
- **C, on My usual trip** (`docs/board/trip.js`): the pinned trip's card gets a "Leave-by" button (then "10 min away"); it opens the minutes on the card (Off, 5 to 30; localStorage `tripAway`, per board). A train pin's rows then say "Leave now" (gold) or "Leave by 5:57", from a late train's expected time, with "in 36 min" under the name; trains the rider can't make aren't listed ("Trains you can't make from 10 min away aren't listed."). A subway, bus, PATH, ferry or light rail pin dims the card's times sooner than that and says "From 10 min away: leave in 4 min, for the one in 14 min." (each time on the board carries its minutes in C, `awayDim`'s `<span class="lt" data-m>`, and only the card's copy is dimmed). The rest of the board doesn't change.
- **Not changed:** today's line under every train, the dimming and "I'm … away" work as before when "Under every train" is chosen, and a watched train's reminder still starts from `awayMin`.
- **Tests:** logic "Leave-by option B …" (made-up trains: the clock, the sheet and its minutes, Start, late, Leave now, Too late with the next, Switch, cancelled, I'm here, gone, Stop; the reminder with the relay stubbed: on, off from the card, riding on a watch made with the bell, none for I'm here; a tap on a real train; the switch at the foot) and "Leave-by option C …" (made-up trains on a made-up line, as the board also lists trains just gone: the minutes on the card, Leave now, Leave by, a late one, one you can't make left off, the rest of the board unchanged, and a subway pin's dimmed times); a11y "leave-by options B and C" (the clocks, the sheet, the countdown counting, gold and too late, the card with its minutes).
- **Next:** the owner tries both and picks (or keeps both, or drops leave-by); then the other two come out.

### Where to: From any station (route me, step 1; owner, Dec 15: "Could we have a way to enter an address or station name for the route me feature?")

- **What it does** (`docs/board/where.js`, "From: where the ways start"): a From line over the search and over the station picked: this board ("Times Sq–42 St · this board") or any of the 496 subway and Staten Island Railway stations. "Change" opens a From box (`#wt-fq`, "From: a station or an address") with Cancel; empty, it lists This board, then Recent; typing, the stations that match (`wtSearch`). Picking one starts the ways there (`wtStarts` and `wtStartIds`); the focus then goes to where to's box, or to From's Change once a station is picked under To. The sheet's kicker is now "Trip planner · Times Sq–42 St" (it said "From Times Sq–42 St"). From goes back to this board each time Where to opens, as To does; stations picked under From join Recent.
- **The first train, live:** from a station picked under From, the phone reads the MTA's GTFS-realtime feed for each of that station's lines and no others (`WT_FEED_OF`, `wtFeedUrl`; Kings Hwy's B and Q: `gtfs-bdfm` and `gtfs-nqrw`), straight from api-endpoint.mta.info as the boards read theirs, parsed by `PennFeeds.parseTripUpdates` (`wtReadFromLive`): each train boarded there in the next hour, keyed as `netLive`'s (line, direction, stop). `wtCtx` uses it as it uses the board's own (`liveIds`, `liveLines`): a line whose feed was read with no train there in the next hour isn't running from there now. It's read again once 30 seconds old while the sheet is open (`wtFromLive`; "Getting the live times at Kings Hwy…" shows only before the first read). A feed that doesn't load: that line from the timetable; none: "the MTA's live times at … didn't load, so it's from the timetable too." Up to 6 stations' reads are kept.
- **Words that change with From:** "Kings Hwy is where this trip starts."; a walkway "from Kings Hwy" (not "this board's station"); "No subway trip there found from Kings Hwy"; the map's first label "Start here: take [Q]" (not "You are here"); the foot note "First train: live from the MTA's feed at Kings Hwy where marked live." On a New Jersey board, From a station skips the trains into New York (the subway fare alone). On a board with no subway (Elmont), the message adds "Or change From, above, to the station you're starting from."
- **Not checked from another station:** service notices are still this board's (the foot note already says other lines' aren't checked).
- **Tests:** where "From any station …" (Times Sq: Change, the box, This board, Cancel; Kings Hwy's three stations by their lines; a made-up feed read at Kings Hwy, the Q in 4 min and no B: the Q live at its time, the fare, "Start here", the note; To the same station; back to This board; opened again) and "From reads the MTA's live feed …" (the real feed for Kings Hwy: just its two feeds, each train boarded there in the next hour; Elmont: the message, then From Jamaica-179 St with the feed not loaded; Secaucus: From 34 St-Penn Station, no NJ Transit first, $3.00). The sheet test checks the kicker and the From line. a11y: "Where to, choosing where from" and "the stations to start from".
- **Next** (plan doc, "Plan: route me from anywhere"): step 2, addresses, and step 3, boards for any station and made from a route, are built (below).

### A board for any station (route me, step 3; owner, Dec 15: "non hub boards can exist if you are seeking directions")

- **What it is** (`docs/station.html?s=<stop id>`, `docs/hub.js` `stationHub`): a board for any subway or Staten Island Railway station that isn't on a hub's board. It runs the shared board engine (the subway layout), with its settings made from the MTA's list of stations (`docs/subway-stations.js`, data.ny.gov 39hk-dx4f, built by `scripts/build-subway-stations.py`): the station's name, borough and line ("Brooklyn · Broadway–Brighton line"), the platforms in its complex (the stop asked for first), the MTA's direction words ("Manhattan", "Southbound"; "Last Stop" becomes Northbound or Southbound), its lines' feeds and alerts, and its elevators by its name. It uses station signage colours: white, with a stripe of its lines' colours (`--stn-stripe`). No buses, airport or PATH yet. A stop the MTA's list doesn't have opens Home; a stop on a hub's board opens that board (station.html?s=R16 opens tsq.html). The stop id may be in any case.
- **Its timetable tables** (`docs/stations/<stop>.json`: 421 files, 5.5 MB): `scripts/build-subway-data.py` (`write_station_tables`) writes them from the same GTFS run as the hubs' files. Each holds the station's late-night tables (switches, nightGaps, night, runDays, expressDays), its scheduled times (as in subway-times.json) and its express and local rules (localNext, usual). The page reads only its own stations' files (`HUB.stationTables()`) and merges them into the hubs' (feeds.js `loadSubwayRules`; board/subway.js `loadSubwayData` and `loadSubwayTimes`). It skips subway-times.json when none of its stations is on a hub's board. The hubs' own output files are byte-identical to before this change.
- **Starred:** ★ in Change board or in the rail's "This board". On its own page the station is listed with its borough's boards; once starred, it is listed on every page. A starred station's settings stay on that device (localStorage `myStations`, `swStationKeep`, without the tables), so Home, the rail, the map and Find a board know it (`SW_STATIONS` in `SWITCH_HUBS`). Its own page refreshes that copy. Home's card reads its lines like any subway board's (summary.js `hubOf`). Side by side and the map, opened from it, link back to it. Its tile's letters are white or near-black, whichever reads better on its first line's colour; white on the B's orange was too faint at the rail's size.
- **Where to links to boards:** the From and To lines have a "Board" link (`wtBoardHref`): the hub's board that has all of the station, else the station's own board. There is none for this board's own station.
- **Notifications:** a train watched on a station board links back to `station.html?s=…` (push.js `PUSH_PAGE`). The service worker shows the app's own picture for it and opens that station's board, not another station's.
- **Deploying:** station.html is on the stamp list. The weekly rebuild runs build-subway-stations.py and commits docs/stations and docs/subway-stations.js with the other data.
- **Tests:**
  - smoke "A board for any station …", for Kings Hwy:
    - its name, borough and line; its card each way, in the MTA's words;
    - its own tables, and not the hubs' times file; from them, the B express and weekdays only and the Q local; the stripe;
    - ★ kept on the device; Home's card live; Side by side and the map linking back to it;
    - an unknown stop opening Home; R16 opening Times Sq.
  - where "From any station …": the Board links (Kings Hwy's own, Union Sq's hub; none for this board).
  - a11y "a board for any station": phone, alerts, Change board, and a computer with the rail.
- **Borough in the lists:** a station board carries `boro` (hub.js); boards.js `swBoro` uses it, since the kicker can name another borough (7 Av and 5 Av/53 St, in Manhattan, are on the "Queens Blvd line"). On the map, starred station boards count as subway stations (map.js `kindOf`). Staten Island Railway stations call their main view "trains", as St. George does.

### Boards made from a route (route me, step 3; owner, Dec 15: "custom boards based on your route … Each custom board could show multiple routings like the to the airport feature")

- **The link:** Where to, under the ways, "Make this a board" (`.wt-make-a`, where.js `wtRouteHref`) → `station.html?s=<stop>&to=c<complex>&via=<stop>.<N|S>.<line>_<line>,…`. The start is the station the first way listed starts at (a hub's ways can start at more than one station: Penn's 1 2 3 and its A C E). The changes are the boarding stops of each later ride in the ways from there, with their direction and lines (at most 4). There is no link when the ways start with a train into New York (the New Jersey boards).
- **The board** (hub.js `stationHub`, `HUB.route`): the start station's complex as on a station board, then a card for each change: "Change at Bleecker St: the 6, Uptown", with only those lines, only that way (`stn.change`, `stn.only.dir`; board/subway.js `here` and `dirs`). Anything it can't read is left out. A `to` it doesn't know, or the start's own complex, gives the plain station board. A route board doesn't send a hub's stop to the hub's board. Its id is `r-<stop>-c<complex>`, its title "Kings Hwy to Grand Central–42 St", its tab title "… · your route", and its kicker "Your route · Brooklyn to Grand Central–42 St". It loads the timetable tables of the start and of each change.
- **"Your route" on top** (`#route`, where.js `renderRoute`): up to three ways there now from the start station, as Where to works them out (`wtTrips` with `HUB.startIds`), the fastest tagged. Each says live or timetable and has a "Show on map" button, which opens Where to on that way. It refreshes with the board (the `subwayAlso` hook in board/subway.js, so the load order holds), at most every 15 s.
- **The engine:** feeds.js `board()` gives a row at every board stop a trip calls at, not only the first (a route board's start and a change can be on one train's way). No hub has two stops on one line, so the hubs are unchanged. summary.js `nextByLine` (Home's cards) keeps a change's lines and way only.
- **Starred:** like a station board (`myStations`); its changes are kept and its page is made again from them (boards.js `swStationPage`, checked again on read).
- **Notifications** from a route board open the start station's board (`station.html?s=…`, push.js `PUSH_PAGE`): the Worker keeps only 30 characters of a watched train's page (40 of the subscription's), too few for a route's. Dec 22-24: worker.js keeps the whole page (`pushPage`, deployed Dec 24) and push.js `PUSH_PAGE` sends a route board's whole address.
- **Tests:**
  - smoke "A board made from a route …":
    - Make this a board on Kings Hwy's board to Grand Central (the link and its changes, against the ways listed);
    - the board from a fixed route (637.N.6, 635.N.5): its name, title and kicker, the cards and their one way each, the 5 only at Union Sq, the ways on top, and Show on map;
    - ★ with its changes; Home's card with only its lines;
    - an unknown `to` giving Kings Hwy's own board.
  - a11y "a board made from a route": phone, Where to with Make this a board, and a computer.
- **Done:** all four steps are built and live: addresses (step 2), the railroads, PATH and buses (step 4), each below. Addresses were tried against the real GeoSearch on Dec 16 (below).

### Where to: addresses (route me, step 2; owner, Dec 15: "I think having an address would be the best way to incorporate all train subway and bus options across the networks in one place")

- **Finding one** (`docs/board/where.js`, "addresses (route me, step 2)"): what's typed in To or From (3 letters or more) is also sent to NYC GeoSearch from the rider's browser (`WT_GEO`, `https://geosearch.planninglabs.nyc/v2/autocomplete?text=…`: the NYC Department of City Planning's, built on NYC's Property Address Directory; free, no key), 350 ms after the typing stops (`wtGeo`, `wtGeoAsk`; 8-s timeout). Up to five places come back, listed under "Addresses" below the stations that match, each with a pin, "Address" and its borough. GeoSearch writes addresses in capitals; they show in title case ("350 5 Avenue", `wtTitle`). Answers are kept per text (40 texts; a failure is asked again after a minute). Only places in the five boroughs are kept (`wtInCity`). While it's asked: "Looking for that address…"; nothing: "No station or address by that name…"; GeoSearch not answering: "Addresses can't be looked up right now (NYC GeoSearch didn't answer): stations only."
- **A place** is kept as its key, `a:<lat>,<lng>:<borough>:<name>` (`wtPlaceKey`), so Recent needs nothing else. `wtStation`/`wtPlace` turn a key back into a place: where it is, and its closest stations within a 20-minute walk (`WT_PLACE_WALK`; at most four complexes, each platform with its own walk from `walkMin`, city blocks from the distance).
- **The ways:**
  - From a place, each of those platforms is a start, at now + 1 min + its walk (`wtStarts`). The first train is live from the MTA's feeds for the lines there, as From a station (`wtReadFromLive` now keeps a row for each of the place's stations a train calls at).
  - To a place, any of its platforms can end the trip, plus the walk from there (`wtTrips`: an `out` label at the arrival plus the walk; the fastest wins).
  - The steps: "Walk to Eastern Pkwy-Brooklyn Museum (about 2 min), then the 2…" and, at the end, "Get off at 34 St-Herald Sq, then walk to 350 5 Avenue (about 4 min)", "Arrive at 350 5 Avenue (estimated)". The note under the ways adds "Walks to and from an address are worked out from the distance (about): allow longer."
  - "Or walk: about 11 min." when the whole trip is a 20-minute walk or less; 8 or less, "… is about a 6-min walk from …: no train needed." instead of ways. No station within 20 minutes: "No subway, Staten Island Railway, PATH or railroad station is within a 20-minute walk of Breezy Point." (A place's stations: the four closest subway complexes and, once their timetables are in, the three closest railroad or PATH stations.)
- **On the map:** the walks dashed; the place's own dot and label ("★ 200 Eastern Parkway · Start here: walk to the train"; "350 5 Avenue · Where you're going", dark); the station before it "Get off, walk about 4 min". In words: "…, then a walk to 350 5 Avenue."
- **Boards:** an address has no Board link. Make this a board from an address starts at the station the first way starts at ("Eastern Pkwy-Brooklyn Museum to 14 St-Union Sq: …"); there's none to an address (a route board's `to` is a station complex).
- **Labels on the Where to map** (every way; found with addresses): `wtLabelW` measures a label's two lines in their own fonts (canvas `measureText`). `textWidth`, the name's per-letter guess, made "Start here: walk to the train" half as wide again as drawn, so a label left of its stop sat well away from it. Labels also keep off the map's buttons and credits, score a spot by the pixels of line it covers (each short stretch of track counted one before, so a few pixels of a bend outweighed covering another label), and try spots a row up or down beside the stop, so an address and the station by it each get a label. The fit (`wtFit`) now goes out to zoom 9: at 10, Times Sq to Tottenville didn't fit and its end sat under the map's credits.
- **Privacy:** the About page lists NYC GeoSearch as the source for addresses and says what's typed in Where to is also sent to it from the browser.
- **Tried against the real GeoSearch (Dec 16, once the owner allowed geosearch.planninglabs.nyc in this build environment):**
  - It answers as the page reads it (features with `[lng, lat]` and `properties.name`, `label`, `borough`), with `access-control-allow-origin: *`, so riders' browsers can ask it from the boards' site.
  - Tried in Where to, from Times Sq's board: "350 5th ave" (350 5 Avenue, Manhattan and Brooklyn; the Q one stop, then a 4-min walk), "200 eastern parkway" (the Q and the 2, or the B41, live), "barclays center", "yankee stadium", "350 5" (five addresses); From "1 bay street staten island" (the ferry first, then the 4, the N, the 1 or the M55).
  - Found: GeoSearch can give one place under several names at the same spot ("barclays center": Barclay's Center, Barclays Center, Barclays Center Nets Arena and two more; "yankee stadium": Yankee Stadium and The Yankee Stadium). The list now keeps one per spot, GeoSearch's first (`wtGeoAsk`).
  - The tests still use a stand-in (`tests/geosearch-fake.js`: real places where they are, in that form), and every test page answers GeoSearch with nothing found (`tests/lib.js` `GEOSEARCH`) unless a test answers for it, so no test depends on the network.
- **Tests:**
  - where "addresses (route me, step 2) …":
    - To "350 5": the list; the To line; the ways to 34 St-Herald Sq and the walk; Or walk; no board; Recent; the map's labels and words; no label over another or the map's buttons.
    - From "eastern": the ways from 200 Eastern Parkway, the walk first, the note, the map.
    - Make this a board from an address; Breezy Point (too far); 1 Times Square to Times Sq-42 St (a walk); GeoSearch down; "barclays": two names at one spot, listed once; what GeoSearch was asked.
  - a11y "Where to with addresses"; smoke "About and data sources" checks the GeoSearch row and the privacy line.

### Where to: the railroads (route me, step 4; owner, Dec 15: "incorporate all train subway and bus options across the networks in one place")

- **Stations to search** (`docs/board/where.js`, "the railroads (route me, step 4)"):
  - The LIRR's, Metro-North's and NJ Transit's, from their timetables (`docs/lirr-timetable.json`, `mnr-timetable.json`, `njt-timetable.json`). They load when Where to opens (`wtRailLoad`, rail-help.js `loadTT`); Metro-North's is about 1.3 MB.
  - Each timetable now carries its stations' names, where they are (`ll`), TrainTime's codes (`codes`, LIRR and Metro-North) and which are step-free (`ada`: GTFS wheelchair_boarding 1; NJ Transit's GTFS doesn't say). Built by scripts/build-lirr-timetable.py (`stations()`) and build-njt-timetable.py; the old fields are unchanged.
  - A station is the stop `<railroad>:<id>` ("lirr:237" is Penn Station, "njt:NY" is New York Penn Station). Its search entry is `r:<railroad>:<id>` (`wtRailList`): one per station, with its railroad's pill, busier first by trains today, no yards.
  - The LIRR's Grand Central terminal is "Grand Central Madison" (`WT_RAIL_NAMES`; its timetable says "Grand Central"). "grand central" lists Metro-North's Grand Central, the subway's Grand Central-42 St and the LIRR's Grand Central Madison.
- **The ways** (`netRoute`):
  - A railroad station is boarded by its timetable's trains in the next two hours (`wtRailDeps`: an index per railroad per day, from yesterday's after-midnight trains to tomorrow's, binary-searched), and, for each line and way from there (its next stop) with no train then, its first train in the next day (`wtRailDepsFrom`; see Dec 16). A ride offers each later stop of that train.
  - A change between one railroad's trains takes its own time (rail-help.js `TT`: 3 min, NJ Transit 4).
  - A walk between a railroad station and the subway, or another railroad's station, is worked out from the distance (`walkMin` plus 2 min to find the train, at most 12: `wtRailWalks`) and marked about.
- **The board's own trains, live:**
  - From this board's railroad stations (`wtRailHere`: Penn's LIRR and NJ Transit, Grand Central's Metro-North and LIRR, Jamaica's, Elmont's…), the train on the board by its number (`wtRailLive`). It gets its live time (its later stops that much later), its track and its fare flag. A train gone or cancelled isn't offered.
  - These stations are starts too (`wtStarts`). From them the walk to the subway is left out where the board has subway stations, since the board's own stations start that.
  - Elmont, with no subway, now starts from its LIRR station. Until the LIRR timetable is in, it says "Loading the railroad's timetable…"; if the timetable can't load, the old "take the LIRR to Jamaica or Penn Station" message.
  - A New Jersey board, going to a railroad station, starts from its own NJ Transit station, beside its PATH ways into New York. Its NJ Transit ways in are dropped so the same train isn't listed twice.
- **From a railroad station:** the timetables, no live times ("From Penn Station: the timetables, no live times.").
- **The steps:**
  - "[LIRR] at Penn Station toward Ronkonkoma (Ronkonkoma Branch, train 1980), 13 stops to Ronkonkoma · live, track 19", or "· the LIRR timetable", marked ~.
  - "Walk to Penn Station (about 5 min), then the [LIRR] toward …"; "Change to the [LIRR] toward …".
  - The line's name comes from the railroad's map data (maps.js `railNet`: lirr-data.json, and mnr-data.json, loaded when Where to opens). Otherwise rail-help.js `MNR_ROUTE_NAMES` or bus-finder.js `NJT_LINE_NAMES`.
- **Fares** (`wtRailTickets`, `wtTrip`):
  - One ticket per railroad, from where you get on its trains to where you get off (changes within it on one ticket), plus the subway's $3.00 (no free transfer).
  - The LIRR's and Metro-North's come from TrainTime by its codes (airport.js `railFare`: asked once, and Where to is drawn again when it's in), CityTicket where TrainTime gives it.
  - Peak: the board's own train's flag; otherwise the MTA's rule (`wtRailPeak`):
    - weekday trains scheduled to reach a New York City terminal 6–10 AM or leave one 4–8 PM;
    - on Metro-North, also trains leaving Grand Central 6–9 AM;
    - holidays are off-peak.
    - The terminals (`WT_RR.terms`): Penn, Grand Central Madison, Atlantic Terminal, Hunterspoint Av and Long Island City; Grand Central and Harlem-125 St.
  - NJ Transit's fares aren't in its timetable: "the NJ Transit fare to Trenton", with no price.
  - Examples: "$18.25 one way: $15.25 LIRR, $3.00 for the subway"; "The NJ Transit fare to New York Penn Station, plus $5.25 LIRR CityTicket"; after a way into New York, "(PATH, LIRR, subway)".
- **Step-free mode:** only railroad stations their timetable marks step-free. NJ Transit's marks none, so its trains are left out, and the note at the top says so.
- **Messages:**
  - A railroad station 8 minutes' walk or less from the start: "… is about a 6-min walk from this board's station, …: no train needed." Further (up to 12): the ways, and "Or walk from …: about 11 min."
  - "No trip there found …" once the railroads are in (before that, "No subway trip there found …").
  - "an 8-min walk", "an 11-min walk" (`wtA`; addresses said "a 8-min walk").
- **The note under the ways:** "Railroad trains: the LIRR's timetable, this board's own trains live where marked; walks to and from a railroad station are worked out from the distance (about). The LIRR's fares from TrainTime." Metro-North's and NJ Transit's read the same way; NJ Transit's adds "NJ Transit's aren't shown".
- **On the map:**
  - A railroad's ride runs along its line's track, from lirr-data.json and mnr-data.json (`wtRidePts` with the line's paths; Times Sq to Ronkonkoma: 61 points for 14 stops). NJ Transit's tracks aren't in the data, so its rides are straight from stop to stop.
  - The ride is in its line's colour (`wtRailColor`), with its pill halfway along; "Penn Station · Walk here, then [LIRR]".
  - No entrances for railroad stations (the data has only the subway's).
- **Boards:** a railroad station's Board link goes to the hub whose railroad stop it is (Penn Station's LIRR → index.html), and there's none for this board's own. Make this a board uses only the subway's ways.
- **About page:**
  - LIRR and Metro-North: "Also trips by train in Where to, with their stations, step-free access and fares".
  - NJ Transit: "… (its fares aren't shown)".
- **Tests:**
  - where "the railroads (route me, step 4) …", at noon on the next weekday all three timetables cover (the page's clock set to it):
    - The search, and Times Sq to Ronkonkoma by the 1, a walk and the LIRR: its steps, and its fare with sample TrainTime fares.
    - Peak cases; step-free; to Trenton by NJ Transit (left out when step-free).
    - The map along the track in the branch's colour, its labels and its words.
    - To Penn Station: its pill and its board.
    - Penn's own LIRR train live, 2 min late on track 19 with its fare flag; cancelled, it isn't offered.
    - Secaucus to Jamaica by NJ Transit, a walk and the LIRR (once, not again by its way in), and its fare.
  - where "From reads …" and "New Jersey boards …": Elmont's ways from its own LIRR station; UBS Arena with the LIRR's timetable not loaded.
  - a11y "Where to with the railroads …": Ronkonkoma with its pill in the search, and a way there by the LIRR with its map, at the same noon (Playwright's `page.clock.setFixedTime`).
  - where "From reads …", Kings Hwy's live trains: any line of the two feeds read counts, not only the B and the Q. On the night of Dec 15 a D sent along the Brighton line stopped there, and the check (B or Q only) failed on a real train.
- **Not yet:**
  - PATH: built next (below); then buses (below that).
  - The railroads' own service notices: checked since Dec 16 (below, "express buses … notices").
  - ~~A walk's "about" minutes include 2 to find the train, also when getting off.~~ Done Dec 22: only on the way to a railroad's train.

### Where to: PATH (route me, step 4, after the railroads)

- **Its timetable** (`docs/path-timetable.json`):
  - Built by scripts/build-path-schedule.py, with path-schedule.json, from PATH's own schedule pages on panynj.gov. The weekly data rebuild runs it and commits `docs/*.json`.
  - Every train of the regular weekday, Saturday and Sunday timetables, with its time at each station. `trips`: service, where it's headed, '', day, then station and minutes in turn; after midnight is +1440.
  - Counts (the timetable effective Nov 16, 2026): 954 weekday trains, 519 on each weekend day.
  - The five services and their colours (`routes`): Newark–World Trade Center, Hoboken–World Trade Center, Journal Square–33 St, Hoboken–33 St, and Journal Square–33 St (via Hoboken), the late-night and weekend one.
  - The 13 stations, where they are (as maps.js `PATH_STATIONS`), and which are step-free (`ada`):
    - the elevator-accessible stations PATH's accessibility page lists: now 33 St, Exchange Place, Grove St, Harrison, Hoboken, Journal Square, Newport, Newark and World Trade Center;
    - if that sentence can't be read, the last file's list is kept.
  - Which day's timetable: the subway's holiday rule (subway.js `pathKey`), as for the board's PATH times.
- **Stations to search:** `r:path:<code>` ("r:path:HOB" is Hoboken), with the PATH pill, beside the railroads'. "hoboken" lists PATH's and NJ Transit's.
- **The ways:**
  - PATH's trains in the next two hours, as a railroad's (`wtRailDeps`, `wtRailSvc`).
  - A change between PATH trains takes 3 min (`AIR_MIN.change`, `wtRailChange`).
  - Walks to and from the subway are worked out from the distance (about), e.g. "Walk to World Trade Center (about 6 min), then the [PATH] toward Newark Penn Station (Newark–World Trade Center), 3 stops to Journal Square · the PATH timetable".
- **Live at the board's PATH station** (`wtPathLiveMap`):
  - Boards with PATH list its next trains by where they go and when, with no train numbers (board.path). The station is `HUB.pathStation`, or 33 St at Penn, a block away.
  - Each live train takes the timetable's train to the same end, and the same way (via Hoboken or not), nearest its time and within 15 min.
  - A matched train is live, and its later stops are that much later.
  - A timetable train before the last live one to the same end, with no live time, isn't offered (it's gone).
  - Boarded later along the line, a matched train is as late as at the board's station.
  - From a station picked under From (even the board's own PATH station), PATH's timetable only, as for the railroads (`wtCtx`).
- **Fares** (`wtRailTickets`):
  - $3.00 a ride (airport.js `FARES.path`); changes between PATH trains are free.
  - With the subway there's no free transfer: "$6.00 one way: $3.00 PATH, $3.00 for the subway".
- **Step-free mode:** only PATH's elevator-accessible stations. To another, the note says "9 St isn't one of PATH's elevator-accessible stations (PATH)."
- **New Jersey boards** (Hoboken, Newark Penn, Harrison):
  - PATH from the board's own PATH station is a start.
  - Once PATH's timetable is in, the board's ways into New York by PATH (airport-hubs.js `njIntoCity`) are dropped, so the same train isn't listed twice. Until it's in, they're used as before.
- **The note under the ways:** "PATH trains: PATH's timetable, live at its station by this board where marked; $3.00 a ride, changes between PATH trains free." The railroads' sentences stay for their own trains.
- **On the map:**
  - A ride is drawn in its service's colour, straight from stop to stop (the data has no PATH track), with its pill: "33 St · Walk here, then [PATH]".
  - A PATH station's Board link goes to its board: Newark Penn's to np.html (not the Prudential Center's), 14 St to av6.html, Harrison to sis.html. Stations without a board (Grove St…) have none.
- **Also:**
  - A walk between two stations of the same name, such as PATH's 23 St and the subway's 23 St, says "Walk to 23 St (about 3 min), then …", not "a 3-min walk to its platform".
  - The search's first line names PATH: "a LIRR, Metro-North, NJ Transit or PATH station".
- **Step lists (all of them, also the airport sheet's):**
  - The rule that dims a step's time (style.css `.legs li > span:first-child`) also caught a pill at the start of a step's text, and turned its white type ivory. PATH's red fell to 3.8:1, and Metro-North's, Amtrak's and the ferry's were also under 4.5. It now applies to the li's own spans only.
  - The Staten Island Ferry's pill in Where to (`.p-sif`) is now the app's ferry orange, #c4540f, for white type at 4.5:1. The map's line stays #c2571b.
- **About page:** PATH: "Also trips by PATH in Where to, with its stations, its step-free stations (PATH's accessibility page) and its fare".
- **Tests:**
  - where "PATH (route me, step 4) …", at noon on the next weekday:
    - the timetable: its services, its rides and its step-free stations;
    - the search;
    - Times Sq to Journal Square by the subway, a walk and PATH, with its fare and its step;
    - step-free mode and its note; the boards; the map;
    - Herald Sq: 33 St's live train a minute late, also at Journal Square, and the timetable's train before it not offered; from 33 St picked under From, the timetable;
    - Hoboken to Times Sq from PATH's Hoboken station (not again by its way in), and to 9 St (none when step-free).
  - where "New Jersey boards …" holds PATH's timetable back, to keep testing the ways into New York.
  - a11y "Where to with the railroads and PATH …": Journal Square with its pill in the search, and a way there by PATH with its map.
- **Not yet:**
  - PATH's live times are used only at the board's own station.
  - PATH's service notices: checked since Dec 16 (below, "express buses … notices").

### Where to: buses (route me, step 4, after PATH; the plan: "MTA Bus Time, live, for the first or last part of a trip")

- **The routes** (`docs/bus-routes.json`):
  - Built by scripts/build-bus-routes.py from the MTA's bus timetables (GTFS: gtfs_m, gtfs_bx, gtfs_b, gtfs_q, gtfs_si and gtfs_busco). The weekly data rebuild runs it ("Bus routes for Where to", continue-on-error, so a failure keeps last week's file) and commits `docs/*.json`.
  - Local, Select Bus Service and (since Dec 16) express routes (SIM, BxM, QM, BM, X); `express` lists the express ones. Where a stop lets people only on or only off (the GTFS `pickup_type`/`drop_off_type` 1), its pattern's `flags` say so, a digit a stop: 1 off only, 2 on only.
  - Dec 16: 268 routes, 1,205 patterns (a route, its direction and its stops in order), 12,789 stops; about 1.1 MB, 270 KB gzipped. The page loads it the first time a place is asked for in Where to (`wtLoadBus`), not before.
  - For each pattern and kind of day (a Wednesday, Saturday and Sunday the files cover; a holiday follows the subway's rule, `subSched`):
    - how many buses leave its first stop each hour, hours 0 to 27 (24 to 27: the next morning's early hours);
    - how long its trips take that hour against midday (`fac`, in twentieths).
  - The minutes between stops: the medians of midday weekday trips, else of up to 40 trips.
  - The script reads stop_times as grouped by trip (it stops if they aren't), so it needs little memory.
  - Names as the MTA's files give them, in title case, initials kept ("SI Mall", "LIJ Hospital"; `wtBusCase`). Where a bus goes leaves off "SELECT BUS", "LIMITED" or "RUSH" before it and "via …" after it (`wtBusHead`).
- **The ways** (where.js, `wtBus*`):
  - Buses only to or from a place (an address):
    - the last part, from a subway station to near the place (`wtBusOpts(dest, true)`);
    - the first part, from near the place to a subway station (`wtBusStarts`, starts for the router with the bus before them);
    - all the way between two places (`wtBusDirect`: the quickest, and the next quickest when it's another route at most 10 min later).
  - Bus stops within an 8-minute walk of the place (`WT_BUS_WALK`). A subway station within a 4-minute walk of a stop, and 2 min to or from its platform (`WT_BUS_STN`).
  - No bus where walking between that station and the place is about as quick.
  - A bus's time (`wtBusLeg`, as the subway's `netLeg`): the buses that hour on that route and direction that stop at both stops; half the time between them to wait, at most 30 min; the ride as long as that hour's trips take. None in the next two hours: no way by it.
  - Fares (`wtTrip`): $3.00 (FARES.subway), one free transfer between the bus and the subway (or another local bus). A bus, the subway and a bus again is two fares, and the fare says so ("$6.00 one way: the change from the bus to the subway is free, the bus after it isn't"). With the Staten Island Railway: "the bus and Staten Island Railway fares", not added up.
  - Which ways are shown, when a bus is in one of them (`wtTrips`, at the end):
    - not a way another beats with fewer changes, as quick and no dearer (a fare not known, such as a railroad's, counts as dearer);
    - not a way with a bus more than 15 min after the fastest.
  - E.g. York Avenue to Amsterdam Avenue: the M79-SBS, then the M72; not the Q to Times Sq and the 2 back up.
- **Live** (`wtBusAsk`, `wtBusLiveNext`):
  - Once the ways are shown, MTA Bus Time's next buses are asked for at the stops where they board a bus: at most four at a time, each again once a minute old, through the relay's `/mta-bus-stop?stop=`. The key stays on the Worker; no Worker change was needed. Then the ways again.
  - A bus of that route and direction due at the stop after you're there, read within the last 2 min: that one, "· live", and the way's tag is Live.
- **Too far from a station:** the ways by bus, if a stop within 8 min has a bus to (or from) one. Else: "No subway, Staten Island Railway, PATH or railroad station is within a 20-minute walk of Breezy Point, and no bus from one stops within an 8-minute walk." While the routes load: "Looking for buses near …".
- **Step-free mode:** the stations are checked as for the subway; the buses themselves aren't described. An address isn't said to be "not step-free".
- **The steps:**
  - "Walk to E 79 St/York Av (about 6 min), then the [M79 SBS] toward W Side Riverside Dr Crosstown, 9 stops to Columbus Av/W 80 St · about every 8 min" (or "· live");
  - "Get off at Columbus Av/W 80 St, then walk to Amsterdam Avenue (about 6 min)".
  - After the Staten Island Ferry, the walk to the bus is the bus's step.
- **The note under the ways:** "Buses: the MTA's bus timetable, the usual wait for how often each route runs at that hour, live from MTA Bus Time where marked live (and, since Dec 16, "; express buses take their own fare, not shown here" when a way has one). Walks to and from a bus stop are worked out from the distance (about)."
- **On the map:**
  - A bus ride is drawn straight from stop to stop, with its stops as dots, in the blue of the boards' bus badges (#0b5fa5) for every route. The colours the MTA's files give the routes aren't used.
  - "E 72 St/York Av · Walk here, then [M72]"; "Start here: walk to the bus".
- **Not on a route board:** "Make this a board" uses the ways without a bus.
- **About page:** MTA buses: "Also local and Select Bus Service buses in Where to, to and from an address: their routes and stops, how often each runs, the next bus live where marked".
- **Tests:**
  - where "buses (route me, step 4) …", at noon on the next weekday, the subway and buses only:
    - the routes: local, SBS and express, each hour of each kind of day, the M86-SBS across 86 St; names;
    - Times Sq to Fresh Meadows (no station within 20 min): the subway, then a bus, its steps and fare;
    - Fresh Meadows to Times Sq: a bus first;
    - York Avenue to Amsterdam Avenue: a bus all the way; Bus Time's next bus put in its place (`wtBusLive`): live;
    - on the screen, at the real hour, Bus Time's asks put aside: each way's bus, where Bus Time is asked, the blue line, no board made;
    - Breezy Point.
  - where "addresses …": Breezy Point's message names the buses; "Start here: walk to the train" or "the bus".
  - a11y "Where to with the railroads, PATH and buses …": a way to Fresh Meadows with a bus, and its map.
- **Not yet:** built Dec 16 (next section).

### Where to: express buses, a bus between two stations, service notices (owner, Dec 16)

The owner: "Build these: Express buses aren't in Where to … A bus can't be used between two stations, or to or from a railroad or PATH station … Bus detours and the railroads' and PATH's own service notices aren't checked when suggesting a way."

- **Express buses:**
  - In `docs/bus-routes.json` (Dec 16: 345 routes, 77 express, 1,424 patterns, 13,463 stops, about 1.3 MB). A bus is taken only where it lets people on and got off only where it lets them off (`wtBusOn`, `wtBusOff`): the BM1 toward Manhattan isn't boarded at E 23 St and 1 Av.
  - Fare: $7.25 (`FARES.expressBus`), from the owner's copy of the MTA's Passenger Tariff (below, "Fares from the MTA's tariff").
  - The note under the ways adds "; an express bus is $7.25, and from the subway or a local bus the difference (the MTA's fare tariff)" when a way has one.
- **A bus between two stations, and to or from a railroad or PATH station** (`wtBusHops`, `netRoute`):
  - From any station the router reaches (subway, Staten Island Railway, the railroads, PATH): the bus stops within 4 min of it (+2 to the platform), each pattern through them, and the stations within 4 min of its later stops; the quickest of each route to each station, rides up to 60 min. Not to the same station complex, a station joined by a walkway, or where walking is about as quick.
  - A bus in the middle of a way: one per way, and none where the way already has a bus from or to a place; the walk from its stop to the station is "about". A way with one is kept only if it beats the others by 3 min (`WT_BUS_EDGE`). Not offered last to a place (the bus to a place does that).
  - The fare counts each run of subway and each bus: two take one fare, three "the change from the X to the Y is free, the Z after it isn't", more "N fares, each with one free change".
  - E.g. Kings Hwy (B Q) to Kings Hwy (F): the B82 SBS, 21 min, $3.00. From Jamaica-179 St, the Q3 to Hollis (LIRR).
  - Stop names: "KINGS HWY/McDONALD AV" now "Kings Hwy/McDonald Av" (all capitals first, then title case, Mc kept).
- **Service notices** (`wtNotes`, `wtLoadNotes`, `wtNoteParse`, `wtTripNotes`):
  - Read when Where to shows ways, again after 5 min: the MTA's bus alerts (api-endpoint.mta.info, camsys bus-alerts), the LIRR's and Metro-North's (through the relay's `/alerts/lirr|mnr`, else api-endpoint), and PATH's (the relay's `/path-alerts`, `PennFeeds.parsePathAlerts`, urgent ones, not elevators). Only those in effect now; not ones that say the change is over or only add trains.
  - On each way's card: "Service notices for this way", each with its route's badge or the railroad's pill (`wtNotesHtml`, `.wt-notes`): a bus route's notices; PATH's; a railroad's about that train, or its line or stations (not timetable or elevator ones, unless about that train).
  - A train its railroad says is cancelled isn't used (`wtNoteCancels`: the LIRR's trip id ends in the train number; Metro-North's "train #1643").
  - A bus stop isn't used when a notice for that route names both its streets and says closed, skipped, bypassed, moved, detoured or no service (`wtBusShut`). A detour elsewhere on the route is shown, not worked out: Bus Time doesn't say where a detoured bus goes.
  - The note under the ways: "The MTA's bus, LIRR and Metro-North notices and PATH's are checked: a way shows those in effect for it; a cancelled train or a closed bus stop isn't used." Before they load: "The buses' and railroads' service notices haven't loaded yet."
- **About page:** MTA buses now names express buses and the notices.
- **Tests:** where "express buses, a bus between two stations …" (noon on the next weekday the railroads' timetables cover; the notices put in place): BM1 boarding; Hylan Blvd to Times Sq by the SIM1C, fare named; Kings Hwy to Kings Hwy by the B82 SBS, its steps and fare; a B82 notice shown, and a stop closed by one not used; Jamaica-179 St to an LIRR station by bus; an LIRR train cancelled, the next one taken; a notice about another train not shown; Metro-North's "train #1643"; PATH's notice; a feed parsed. Every other where test sets `wtNotes` empty first (`loadAll`).
- **Not yet** (in the plan doc, "For later review"): where a detoured bus goes.

### Fares from the MTA's tariff, the cheapest way (owner, Dec 16)

The owner sent the MTA's Passenger Tariff (mta.info/document/195636) and its Supplement, Special Transfer Rules (mta.info/document/195641), both effective Jan 4, 2026, with screenshots of mta.info's fares page ("Express buses cost $7.25"; "If you transfer from the subway or local bus to an express bus, you'll be charged the difference"). Then: "Please make sure all of this data is calculated in the cheapest option".

- **The fares** (airport.js `FARES`): `subway` $3.00 (also a local bus and the Staten Island Railway); `expressBus` $7.25.
- **Each way's MTA fare** (where.js `wtFareSegs`, `wtMtaFare`): the way's paid parts in order (a run of subway rides is one; the Staten Island Railway only where it takes a fare, at St. George and Tompkinsville), then the cheapest way to pay for them (worked out over every way of grouping them), by the tariff:
  - each fare carries one transfer within two hours of paying it (the parts' departure times): free between the subway, a local bus (not the same route), the railway; free from an express bus to any of them or to another express bus (not the same route); to an express bus from the subway, a local bus or the railway, the difference, $4.25;
  - the Supplement's Appendix IV: a Staten Island local bus, the railway to St. George, then the subway at Bowling Green, Wall St (both), Fulton St, South Ferry, Rector St (both), Broad St or Whitehall St, or the M55, M20 or M15 (SBS): one fare; the other way, the subway or a Manhattan local bus, the railway from St. George past Tompkinsville, then the S51/81, S53/93, S54, S55, S56, S57, S59, S74/84, S76/86, S78, S79 SBS or S89: one fare;
  - Appendix II's second transfers are between two buses in a row; no way here takes two buses in a row, so they never apply. Appendix I's walks are the subway's own changes.
  - Words: "$3.00 one way (the ferry is free): the change from the Staten Island Railway to the subway is free"; "$7.25 one way: the change from the subway to the express bus costs the difference, $4.25 more"; "…, and on to the subway free too (the MTA's special transfer from Staten Island)"; "$6.00 one way: the change from the bus to the subway is free, the bus after it isn't".
  - Before: the subway and the railway together had no total ("the subway and Staten Island Railway fares"); World Trade Center to Tottenville is now $3.00.
- **The cheapest way** (`wtTrips`, at the end): where the ways take an express bus, the search again without express buses (`ctx.noExp`, in `wtBusLeg`), and the cheapest of those when it costs less and is at most an hour slower. Hylan Blvd to Times Sq: the SIM1C ($7.25, 103 min) and the Staten Island Railway, the ferry and the 1 ($3.00, 107 min). Sort by Cheapest and its tag use each way's `fare`, as before.
- **Not counted:** reduced fares ($1.50; express $3.60 off-peak), the 7-day caps ($35; $67 with express buses), children, students, Single Ride Tickets, NICE, Bee-Line and the other non-MTA transfers: the ways are for one adult paying a full fare.
- **Tests:** where "express buses, a bus between two stations …": the Hylan Blvd ways both ways ($7.25; the $4.25 difference), the $3.00 way beside them, and 14 fares worked out from made-up ways (the railway, Appendix IV's listed stations and routes and others not listed, express to express, the same route twice, over two hours). where "the Staten Island Ferry …": World Trade Center to Tottenville, $3.00.

### Tests that depended on the hour or a busy machine (full runs, Dec 15 and 16; CI, Dec 16)

- (Dec 16) where "the railroads …", Penn's own LIRR train live: it checked the way's arrival against that train's own arrival at its last stop. CI's run at 10:19 PM on Dec 15 failed it: the quickest way took train 192 two stops to Jamaica, then changed to a faster train to Babylon (6 min sooner). The test now checks the 2 min at the stop where the way gets off that train.
- (Dec 16) smoke "A board made from a route …": near midnight in full run AM, the route board's card for the 6 at Bleecker St had no Uptown column: no uptown 6 was reported for a moment (a minute later: trains in 6, 9 and 16 min). A way with no train reported and no notice has no column, and a card with none says "No trains reported right now." (subway.js). The test now takes that, as long as each card shows only its own way and one card has a column.
- (Dec 16) a11y "Where to with the railroads, PATH and buses …": once in full run AJ, while other tests ran beside it on this machine, neither the LIRR way nor PATH's showed within 30 s; never on its own (7 and 9 runs). It now waits up to 60 s, and says what the sheet showed when a way is missing.
- smoke "Citi Bike (sample feed) …": from 1 to 5 AM Moynihan is closed, so Penn's ways out change (`HUB.boardFromClosed`) and the docks for each way out with them. The test now keeps Moynihan open for its checks.
- airport "Harrison: Newark Airport by PATH …": since the Q70 and M60 go by the timetable at night, the way to LaGuardia waits for `airport-bus-legs.json` (the sheet draws again when it's in). The test asked for the ways straight after the page opened and found none for LaGuardia; it now loads the timetable first. (Checked at 3:30, 4:25, 4:45 AM and noon: a way by the E and the Q70 each time.)

### Two tests that pinned sample trains, and a refresh (full runs, Dec 14 and 15)

- logic "Daytime service: a heads-up the hour before the first train …" and "Game day at Citi Field …" put sample trains on the board with a getter on `board.subway`. A refresh (every 20 s) swaps in a new `board` object (refresh.js), so the getter went with the old one and the real trains came back: the 3:50 AM read was empty in two full runs (G on Dec 14, X on Dec 15). Both tests now stop refreshes while their trains are pinned (`refresh = () => Promise.resolve()`, after any refresh still loading), and the Citi Field test puts `refresh` back after. Any new test that pins `board.subway` needs the same.
- smoke "Computer: the rail of boards …": once in the same run (X, Dec 15), "» opens it over the board" found the rail open but the focus not on its » button. It passed in the six full runs before and three runs on its own. It failed again in run AD (Dec 15, two of three runs on their own), and the cause was found: leave-by option B's countdown redrew every second (`setInterval(renderLeaveFor)`), and each timed redraw (scroll.js `quietRun`) let go of a focused button, so the rail's » lost the focus within a second. Now a timed redraw lets go of a focused button only on touch screens (`TAP_FOCUS`, `(hover: none)`), and the countdown ticks only while it shows.

### Home: your routes and the alerts on your boards (owner, Dec 16)

The owner: "Can we add the new custom boards based on navigation to the desktop home page?" and "I also want to be able to click on the 'alerts on your boards' to see the alerts".

- **Your routes** (boards.js `swRouteKeep`, `swRoutesRead`, `swStarRoute`; home.js `drawRoutes`):
  - A board made from a route (Where to's "Make this a board", `station.html?s=…&to=…`) is remembered on this device when its page opens (`myRoutes`, the eight latest).
  - Home lists those not on Home yet under "Your routes", below the cards: its tile and name (a link to the board), "+ Add to Home" (stars it, so it gets a live card like any board; disabled when Home has six), and × to forget it. Taken off Home, it's listed again.
  - On phones and computers alike; nothing is listed when there are none.
- **The alerts on your boards** (summary.js keeps every notice in effect, `notes`, up to 40; home.js `alertList`, `drawAlerts`):
  - The chip is a button now (`#home-al`, `aria-expanded`): it opens a list under it, each alert once (the same notice on two boards counts once, so the chip's number may be lower than before), the most pressing first, with "On Penn Station, Grand Central" as links to those boards. Tap again or Escape to close.
  - The chip and list are drawn again only when they change, so the chip keeps its focus through the 20-second refresh.
- **Notices' [S]:** the MTA writes the shuttle as [S]; Home's cards and list now draw it as the shuttle's grey S (summary.js `noticeHtml`).
- **Tests:** smoke "Home: your routes, added with a tap; the alerts on your boards …" (sample alerts put in place of `BoardSummary.get`).

## Dec 16: always a way (owner, W 4 St to Sloatsburg at 4:34 AM: "There should be a route always even if it is the following day we have all of the schedule data")
- The cause: a railroad station was boarded only by trains in the next two hours. Before dawn the Port Jervis line's first train (Hoboken 8:25, Secaucus 8:36) was past that, so no way.
- `wtRailDepsFrom(id, T)` (docs/board/where.js): the next two hours' trains as before, and for each line and way out of the station (route plus next stop) that has none then, its first train in the next 24 hours. So the first train toward anywhere is found, even the next day, and the planner's usual choice of the earliest arrival does the rest (PATH to Hoboken, then the 8:25: 9:19 at Sloatsburg).
- Still two-hour horizons: the subway (`netLeg`, which runs all night) and buses (`wtBusLeg`); a bus line not running for hours isn't used, the subway or a railroad is.
- **Test:** where "always a way, the first train hours later": W 4 St to Sloatsburg at 4:34 AM and 1:30 AM on a weekday the NJ Transit timetable covers.

## Dec 16: NJ Transit's fares (owner sent its rail rider guides, fares effective July 1, 2026)
- `NJT_FARE_ROWS` / `NJT_FARES` / `njtFare(a, b)` (docs/airport.js): one-way fares from the guides for the Pascack Valley, Main/Bergen County/Port Jervis, Montclair-Boonton, Morris & Essex (and Gladstone), Raritan Valley, Northeast Corridor and North Jersey Coast lines. The guides price a station to New York, Hoboken, Newark (Newark Penn; Newark Broad St on Montclair-Boonton and Morris & Essex) and Newark Airport (its $8.50 access fee and the AirTrain included); a "Newark/Hoboken" column is both. Any other pair (Secaucus to Sloatsburg, the Atlantic City Line, the Meadowlands) is not priced, and keeps the words "the NJ Transit fare to …". Kingsland and Monmouth Park are in the guides but not in the timetable.
- Where to: an NJ Transit ride (rides in a row with changes count as one ticket, as NJ Transit sells them) gets its price, "$11.00 NJ Transit (bought before boarding; $5 more on the train)".
- To the airport: Newark Airport is now $17.50 from New York and $12.40 from Newark Penn (it was $17.25 and $12.30). The New Jersey boards price their train to New York (Secaucus $5.05, Newark Penn $6.30) and to Newark Airport (Secaucus $17.50; Hoboken $12.40, by way of Secaucus).
- The owner's photos of the New York Penn–Newark–Newark Airport timetables (effective Dec 6, 2026, weekdays and weekends): 14 trains checked against docs/njt-timetable.json, all the same.
- **Tests:** where "always a way …" adds W 4 St to Sloatsburg's $14.00 and spot fares from each guide; where "the railroads …": Secaucus to Jamaica $10.30 ($5.05 NJ Transit and the LIRR's CityTicket).

## Dec 16: the bus companies in Where to (owner: "Ideally we want to incorporate any options we have in the where to. For example sloatsburg would make sense to include coach USA. We want this tool to be as diverse as possible. So yes incorporate the 62 and plan to integrate as many options as we have data on")
- **Data:** `scripts/build-coach-timetable.py` → `docs/coach-timetable.json` (about 220 KB), in the railroads' compact form plus `cos` (company names) and a company index on each trip. From the same GTFS files the Port Authority board uses: Coach USA (ShortLine, Rockland Coaches, Suburban Transit, Community Coach; Orange Westchester Link if it ever has a trip here), Academy, Lakeland, Trans-Bridge. It keeps trips with a stop in the New York area, and only their stops in the region. Stops with the same name within 300 m are one stop (Port Authority's gates are one). Dates: the next 60 days. Rebuilt weekly in rebuild-data.yml, in the Port Authority step.
- **Where to:** `WT_RR.coach`, ids `coach:<code>`, loaded like PATH (`wtLoadCoach`). A ride shows the company's pill (ShortLine…), its route, "the ShortLine timetable"; a change to one takes 5 minutes. Its fare isn't in the files: "the ShortLine fare to …", never a made-up price. Step-free mode leaves the buses out (their files don't say; no accessibility claimed). The stops can be searched, with the companies that stop there.
- **More than one kind of way:** at the end of `wtTrips`, where the ways take a company's bus, the best way without one is added too (`ctx.noCoach`); where they take a railroad's train and no company's bus, the best way by a company's bus (`ctx.noRail`). Each at most two hours after the first way. W 4 St to Sloatsburg at 7 AM: ShortLine from Port Authority, 8:53; PATH and the 8:25 from Hoboken, 9:19.
- **Tests:** where "the bus companies (ShortLine to Sloatsburg beside NJ Transit) …".
- **Next (the owner's list, in order):** NJ Transit's buses, the 62 first: its bus file only comes through the relay in GitHub Actions, so it'll be built there into the same form. Then the ferries (NYC Ferry, NY Waterway) and light rail (Hudson-Bergen, Newark) from the data the boards already build. The MTA's fare PDFs (LIRR, Metro-North, West of Hudson) as a stand-in when TrainTime's fares don't answer.
- **NJ Transit's buses and light rail (the 62 first):** the same script with `--out docs/njbus-timetable.json njt=<NJ Transit's bus GTFS>`, run daily in light-rail.yml (the only place the file can be fetched, through the relay). It keeps NJ Transit bus trips that stop within 400 m of a hub (`NJT_HUBS`: Port Authority, the GWB Bus Station, Newark Penn, Broad St, Newark Airport, Hoboken, Journal Square, Secaucus, Exchange Place, Port Imperial, Harrison), and all Hudson-Bergen and Newark Light Rail trips (not the River Line). In Where to it's `WT_RR.njbus` (`wtByCo`, the same as the companies': its line or "NJ Transit" on the pill, no fare, no step-free claim). Tried on a made-up file only (the real one can't be fetched here); **check the first file the workflow commits**: its size (printed in the log) and a way by the 62 from Newark Penn to the airport.
- **The ferries:** NYC Ferry's and NY Waterway's boats (route_type 4; their shuttle buses left out) by the same script, `--out docs/boat-timetable.json nycferry=… nyw=…` (about 230 KB, 36 piers), in the weekly rebuild's ferry step. In Where to `WT_RR.boat` (pill p-ferry, its company named; no fare: "the NY Waterway fare to …"; no step-free claim). The Staten Island Ferry stays its own (kind 'ferry', free).
- **More than one kind of way, again:** where the ways take only the subway, MTA buses or PATH, a way by a company's bus or a ferry is added when it's within half an hour of the first (W 4 St to Port Imperial: NY Waterway from W 39th St).
- **Tests:** where "the ferries (NY Waterway to Port Imperial, NYC Ferry to Governors Island)".

## Dec 16: the railroads' fares from the MTA's fare charts (owner sent mta.info/document/194866, 194931, 194936, 194941, 194946, 130961)
- **When:** only when TrainTime doesn't answer a fare (`railFare` in airport.js: no fare, an error, or no answer); TrainTime's own fare (CityTicket where it applies) always comes first. Where to's ways and the airport planner both go through `railFare`, so both get it.
- **Data (airport.js, `railChartFare`):** `RAIL_ZONE_ROWS` (each zone's stations by TrainTime's code; made from the timetables' names, every LIRR and Metro-North station but the yards), `LIRR_ZONE_FARE_ROWS` (194866, Jan 4, 2026: peak and off-peak between zones 1 3 4 7 9 10 12 14), `MNR_GCT_FARES` (194931 and 194941 to and from Grand Central / Harlem-125 St; the New Haven Line's Connecticut stations from July 1, 2026), `MNR_INTER_ROWS` (194936, Jan 4, 2026, the Hudson and Harlem lines' zones 2-10; 194946, July 1, 2026, the New Haven Line's 11-51). One-way adult. Checked against the PDFs' own text (194941 is pictures: read from them); one fare either way for every pair.
- **Rules:** Metro-North between two stations outside zone 1 only along one line (TrainTime's code: 0 the Hudson, 1 the Harlem, 2-5 the New Haven and its branches; Fordham is zone 2 on the Harlem, 11 on the New Haven); Hudson to Harlem, or the LIRR to Metro-North, isn't priced. The charts have no CityTicket.
- **Not used:** 130961 (Port Jervis and Pascack Valley, July 2025): NJ Transit's 2026 rider guides are newer and price those lines (`njtFare`).
- **Notes:** Where to's railroad note, the airport sheet's and About's LIRR and Metro-North row say "or the MTA's fare charts when it doesn't answer".
- **Tests:** where "the railroads' fares from the MTA's fare charts when TrainTime doesn't answer" (every station zoned, spot fares, one fare either way, Times Sq to Beacon $18.50 and to Ronkonkoma $16.00 off-peak with TrainTime refusing).

## Dec 16: NJ Transit's buses, small and quick (its first real file was 18.7 MB)
- **What happened:** the first `docs/njbus-timetable.json` light-rail.yml made from NJ Transit's bus file held 40,222 trips on 133 routes (nearly every route into Port Authority stops at a hub): 18.7 MB, about 4 MB sent, and each search in Where to took 2-4 s on a computer (0.25-0.5 s without it).
- **The file:** `--patterns` (light-rail.yml passes it): the stops and the minutes after the first stop that trips share are written once (`pats`, 8,300 of them); a trip is `[pattern, first minute]`. About 5.9 MB, 1.1 MB sent. `wtUnpack` (board/where.js) makes the trips whole when it comes in. Also `board`: the stops its buses are boarded at, its hubs (NJT_HUBS), Newark Airport's terminals and the light rail's stations (107).
- **The search:** an NJ Transit bus is boarded only at those stops or where the way starts (`wtRailBoardOk`); it's got off anywhere. The walks the search takes don't go to a stop where no bus is boarded; the walk at either end of a way can (`wtRailWalks(stop, true)`: wtNear, wtWalkFrom), so Times Sq to Montclair State is the 191 and a walk. The walks between stops are found in a grid (it was every pair). Searches: 0.3-0.6 s, the first of the day about 1.5 s (its index).
- **Names:** "Terminal A" at Newark Airport is "Newark Airport Terminal A" (`place`), so it's found by "newark airport"; NJ Transit's trailing "#" and "(raymond Blvd Side)" tidied.
- **The file committed with this change** was CI's, made over by the same rules (a one-off); light-rail.yml makes it from NJ Transit's file daily with the script.
- **Tests:** where "NJ Transit's buses (the 62 to and from Newark Airport's terminals), boarded at its hubs, quick".

## Dec 17: Home's "track posted" chip taken out (owner: "I think it should be removed from the homepage it serves no real purpose")
- It showed the next train with a posted track on any saved board within 30 minutes ("Secaucus · track B posted"), not one the rider follows: noise beside the board cards, which show the tracks. `updateSum` (home.js) now draws only the alerts chip; `.home-chip.ok` gone from style.css.
- **Tests:** smoke "Home: your routes … the alerts on your boards, opened from the chip" checks the alerts chip is the only one.

## Dec 17: live light rail, looked for and not found (asked: "look for live, real-time data for the light rail lines on the boards")
- **Checked with the owner's NJ Transit login** (a one-off locked relay route, `/njt-rt-probe`, and a probe workflow on a side branch; both taken out, the relay redeployed from `worker/worker.js`):
  - **Bus GTFS-realtime (GTFSG2 `getTripUpdates`):** 36-37 light rail trips (HBLR, NLR, River LINE) in three snapshots a minute apart, every one of their 510-517 stop updates `NO_DATA`, no times; NJ Transit's buses in the same feed had times (about 1,060 of 1,075 trips).
  - **Bus GTFS-realtime `getVehiclePositions`:** no light rail vehicles (827 buses).
  - **Rail GTFS-realtime (GTFSRT `getTripUpdates`, `getVehiclePositions`):** trains only, no light rail.
  - **BUSDV2 `getBusDV`** (relay `/njt-bus-stop`) at the light rail stops (Hoboken Terminal 30829, Exchange Place 30833, Newark Penn 30771/31061, Broad Street 30775): lists the trains, but only the timetable: status equals the scheduled time, no vehicle, "no data" load. A bus stop gives "in 11 mins", a vehicle and a load. Not worth switching to: it's the same timetable the board already shows.
- **So:** no source to integrate, and no key or licence would change it: the owner's login already reaches every feed, and NJ Transit sends the light rail with no predictions. What would: NJ Transit filling in light rail predictions in its GTFS-realtime (the trips are already there, empty). The board keeps "Scheduled times from NJ Transit's timetable, not live."
- **Left behind:** the branch `claude/lr-probe` (the environment's git proxy refuses branch deletes); its workflow runs only on a push to that branch and its route is gone. The owner can delete it on GitHub.
- **Light rail stop numbers** (NJ Transit's bus file): Hoboken Terminal 30829, Exchange Place 30833, Newark Penn departure 30771 and arrival 31061, Broad Street 30775, Park Avenue 30765.

## Dec 22: PATH's live times all along PATH in Where to (asked: "use PATH's live times in Where to trips beyond the board's own PATH station")
- **Data:** PATH's whole feed through the relay (`/path`, every station; airport-hubs.js `loadPathFeed`, now also called by `wtCtx`, at most every 20 s; `pathFeedGot` is when it came in). where.js `wtPathFeedLists`: station by station, each time from the message's `lastUpdated` plus `secondsToArrival` (the time it came in if `lastUpdated` is off by over 5 minutes); the board's own PATH station keeps the board's list (`board.path`). A feed over 3 minutes old isn't used.
- **Matching** (`wtPathLiveMap`, now a Map station -> { used, last }): as before, at each station: a live time to the timetable's train to the same end within 15 minutes; a timetable train before the last live one to that end, unmatched, isn't offered.
- **Search:** a PATH train boarded at any listed station, after a walk or a change too, is live there; at a station the feed doesn't list, as late as at the last listed station before it. From a station or address picked under From too (the railroads still go by their timetables there). The note says "PATH's live times where marked". Where to opened on a way redraws once when the feed first comes in.
- **Tests:** where "PATH (route me, step 4)…": from 33 St under From, live; a made-up feed for 33 St and Grove St matches the same train at both, and the way from 33 St is live from it.

## Dec 22: the map of the boards finds an address (asked: "Searching the map by address … using NYC GeoSearch")
- **map.js:** what's typed (3 letters or more) also goes to NYC GeoSearch (the same autocomplete Where to uses, from the rider's browser, 350 ms after the typing stops; answers kept per text, a failure asked again after a minute). Up to three places, one per spot, New York City only, under the boards found ("Addresses and places"), each with the board nearest it. ↵ with no board found picks the first.
- **Picked:** like Near me, from the address: "Nearest to 350 5 Avenue", by straight-line distance; a pin on the map (`.mp-place`); the map fits it and the three nearest boards; a board's card says "N mi from …"; "× Clear …" goes back to every board. Near me and an address replace each other. Nothing is saved.
- **GeoSearch down:** "Addresses can't be looked up right now (NYC GeoSearch didn't answer)."; the boards are still searched.
- **About:** the Addresses row and the privacy line name the map's search too.
- **Tests:** smoke "Map of the boards: an address in the search…" (GeoSearch faked, tests/geosearch-fake.js); About's check updated.

## Dec 22: detoured buses, their maps (asked: "show where a detoured bus goes, if a usable source exists")
- **Checked:** the MTA's bus notices (GTFS-realtime alerts, `camsys/bus-alerts.json`): 119 of 156 notices mention a detour; their text says where in words ("will detour via 5th Ave from 49th St to 55th St", the skipped stops), and their `en-html` text links the detour's own map, a picture on the MTA's alerts file server (`alerts.files.mta.info/…png`; 69 links there, 21 on `files.mta.info`). No route line: the notices carry no shape, and MTA Bus Time (SIRI) gives no detour path. GTFS-realtime's newer "trip modifications" (detour shapes) would be the source if the MTA published it; not checked here (the Bus Time key is a Worker secret, and the MTA documents no such feed). This environment can't reach `alerts.files.mta.info` (blocked by the network settings), so the pictures weren't opened here; riders' browsers open them.
- **Built:** `wtNoteMap` (in notices.js since Dec 25, for the boards' own bus alerts too): a notice's first link that is an image or PDF on `alerts.files.mta.info` or `files.mta.info`, over https, kept as `map`; under a way, its notice ends "Detour map (MTA)" (or "Map (MTA)"), opening it in a new tab. Where to already shows the notice and leaves out closed or skipped stops.
- **Tests:** where "express buses, a bus between two stations…, and the service notices checked": the map kept, a link over http, on another site or not a picture not; the way's notice links it.

## Dec 22: walks off a train, and route boards' notifications
- **Walks (asked: "Only add them when boarding"):** where.js `wtRailWalks`: a walk between a railroad (or PATH) station and the subway is its distance's minutes from the railroad station, and 2 more to it (to find the train). Between two railroads, still 2 more (you board the second). Which walks exist is unchanged (12 minutes with the 2). Test: where "the railroads…": Penn's LIRR to the 1 2 3 and back.
- **Route boards' notifications (asked: "Make the Worker change so these links work"):** worker.js `pushPage`: the page a phone signs up from, and a watched train's, kept whole (up to 300 characters) when it's one of the site's pages with a plain query (`station.html?s=…&to=…&via=…`), else `./`. Before: 40 and 30 characters, which cut a route board's address. sw.js: a route board's notification focuses an open tab only when it's the same route (`to`). Test: push "Relay: Web Push…": a route board's address kept; `javascript:` refused.
- **Deployed Dec 24** (the owner said yes; the environment's Cloudflare token had expired and was replaced first). Then shipped: change push.js `PUSH_PAGE` to `HUB.kind === 'station' && HUB.page ? HUB.page : (location.pathname.split('/').pop() || 'index.html')` (sends the route board's whole address; until then it sends `station.html?s=…`, so notifications open the start station's board, as before). (It was held back until the deploy so a cut address wasn't sent to the old relay.)

## Dec 22: one board for Newark Penn and Prudential Center (owner: "It's very confusing this is listed as 2 boards i think it would make more sense to merge them and when there is an event board Raymond plaza should be changed to prudential center")
- **hub.js:** the `pru` entry is gone. `np` carries the venue: `venue` (its games and shows, the crowd note "here at Prudential Center … Expect crowds at Newark Penn Station", "Coming up at Prudential Center", `#venue-sched` added to np.html), `venueAlias: 'Prudential Center'` (listed with the stadiums under that name, as Madison Square Garden on Penn's and Barclays Center on Atlantic Terminal's), `kickerEvent: 'New Jersey · Prudential Center'`. `HUB_MOVED = { pru: 'np' }`: a page with the old id reads as np.
- **The heading:** boards.js `swKicker`: the kicker is `kickerEvent` on a day with something on at the venue (`swOn(h).today`: today, on now or just ended), else "New Jersey · Raymond Plaza"; the board (notices.js `renderEvents`) and Home's card use it. A venue with an alias keeps the station's name as the board's name (`swName`, core.js `MAST_NAME`).
- **Old links:** pru.html now only sends to np.html (query and hash kept; `noindex`); manifest-pru's start is `home.html?app=1&from=np`, and Home maps `from=pru` too (`swMoved`). Saved stars: `swRead` reads `pru` as `np`, once. push.js lists the venue once. Old notification sign-ups with `pru.html` land on np.html by the redirect.
- **Board lists:** pru.html out of the tests' lists, docs/board/README.md and the stamp command; map.js areas.
- **Tests:** smoke "Newark Penn and Prudential Center: one board…" (event today: kicker and schedule; none today: Raymond Plaza; stars; Stadiums; pru.html; Home from the old app); "Changing boards on a phone": three venue aliases.

## Dec 25: Where to from where I am now (the owner's plan, "start from where I am now"; "Start both", Dec 24)
- **where.js `wtLocate`:** From's list has "Where I am now" under This board (only where the browser has location). One tap asks for a fresh position (`maximumAge: 0`). In New York City it becomes a place like an address (`wtPlaceKey(ll, '', 'Where you are')`, so the closest stations within a 20-minute walk, the walk "about"). Outside the city's box, the closest station listed (subway or a railroad's, PATH, buses) within that walk; none: "There's no station listed within a 20-minute walk…". Location off: how to turn it on. While it looks: "Finding where you are…".
- **Privacy:** the position isn't sent anywhere, isn't kept among the recent places (`wtRemember` isn't called) and isn't in "Make this a board"'s link (stations only). About's Privacy says so, with the map's Near me.
- **Ferries and light rail** were already in Where to (Dec 16-17: `boat`, `njbus`, the Staten Island Ferry), so the plan doc's "still left out" list was out of date for those two.
- **Test:** where "Where to: From where I am now…" (Brooklyn Museum: Eastern Pkwy, walk about 2 min; Princeton Junction; far from any station; location off).

## Dec 25: Amtrak in Where to (the owner's plan; "Start both", Dec 24)
- **Data:** `scripts/build-amtrak-timetable.py` makes `docs/amtrak-timetable.json` (about 210 KB) from Amtrak's own published GTFS (`content.amtrak.com/content/gtfs/GTFS.zip`, added to this environment's allowed hosts Dec 25 with the owner's OK; rebuild-data.yml downloads it weekly, `continue-on-error`). Amtrak's trains only (not its Thruway buses, nor MARC, Shore Line East or VIA Rail in the same file), their stops inside a box from Washington to Boston, Albany and Harrisburg (71 stations). Names fixed where the file's are bare ("Boston" ×3, "Newark" ×2: Newark Penn Station / Newark, DE).
- **Where you can't get on or off:** a trip's 7th field, `[[call index, 1 no boarding | 2 no getting off]]` from GTFS `pickup_type`/`drop_off_type` (the long-distance trains: on only at Newark going south, off only going north). where.js `wtRailDeps` skips boarding there and the ride loop skips getting off there (`trip.noOff`).
- **where.js:** `WT_RR.amtrak` (pill `p-amtrak`), `wtLoadAmtrak`, `wtRailChange` 10 min between Amtrak trains, `wtRailLine` the train's name (Acela, Northeast Regional…). Penn's own Amtrak trains live from the board (hub.js `amtrakStop: 'NYP'`, matched by train number). Fares: "An Amtrak ticket to X, reserved for this train (fares vary)", not priced; the note: every ticket is for one train, bought before boarding. No station claimed step-free.
- **About:** a sources row for it.
- **Test:** where "Where to: Amtrak…" (Penn to Philadelphia 30th Street by the Northeast Regional; the Palmetto, 89, not offered to get off at Newark).
- **A way without Amtrak too:** where every way listed takes Amtrak, the best way without it (`ctx.noAmtrak`), at most an hour after the first (Times Sq to Trenton: NJ Transit's train beside Amtrak's 45; the railroads test's Trenton check caught it).

## Dec 25: holiday warnings in Where to (owner: "Is the holiday schedule loaded in?", then yes to both)
- **Checked:** the subway, SIR, LIRR, Metro-North, NJ Transit, light rail, Amtrak, NYC Ferry, NY Waterway and the Staten Island Ferry all have Dec 25 and Jan 1 service. PATH uses its Sunday times on holidays (PATH publishes no holiday timetable; in 2023 it ran a Saturday schedule). MTA buses run as Sunday (confirmed by the MTA's notice 36981, "Buses operate on a Sunday schedule for Christmas Day", 362 routes).
- **Bus companies (`wtCoHolidayBlind`):** ShortLine, Rockland Coaches, Suburban Transit and Community Coach's files list an ordinary weekday's buses on holidays. Found from the file itself (the holiday's services the same as the nearest ordinary day of that weekday), so it stops by itself if a file adds holidays. The way says its bus may not run. (Port Authority's board says it too: next section.)
- **MTA buses on a reduced weekday schedule (Dec 28-31, from the MTA's notice, not dates here):** the notice on the way adds "Waits not marked live are a normal weekday's: allow longer."
- **Test:** where "Where to: holidays…".

## Dec 25: the holiday change-over and every reroute's map (owner: "Check to make sure the holiday transition and reroute notices are loaded with maps included")
Checked on the live boards from 11:43 PM on Dec 24 to 12:50 AM on Dec 25, and with the page's clock moved to Christmas Day (5:30 and 10 AM, 11:30 PM), Dec 26 (12:30 and 10 AM), Dec 27, New Year's Eve (6 PM) and New Year's Day, on the MTA's feed as saved that night. Every map linked from those boards was opened for Dec 25 and 26 (71 openings, all drew); the New Year's runs read the notices and tags only, no maps opened. On the live feed, all 41 on six boards were opened at 1:04 AM with the finished code. Found and fixed:
- **"Holiday service" hours too early.** At 11:48 PM trains due after midnight said "Holiday schedule"; at 12:01 AM Penn, Times Sq, Grand Central and St. George said "Holiday service". A holiday now runs from 4 AM to 4 AM (subway.js `serviceDate`, `holidayOn`, used by the pills, the heading's tag and PATH's pills), as weekends already started at 4 AM on Saturday. Its own late trains keep the pill after midnight (`subHolidayTrip`, as before).
- **The railroads' "Holiday schedule" pills** (rail-help.js `railServiceDay`). At 12:37 AM Metro-North's 596 and NJ Transit's 3888, 3292, 3892 and 6603, all on Thursday's timetable, had the pill. TrainTime dates Metro-North's trains by when they set out, though those after midnight are the day before's at 24:xx; NJ Transit's list has no date, and some of its lines (Northeast Corridor, Coast, Raritan Valley, Main/Bergen, Pascack Valley) change to the holiday's trains at midnight while Morris & Essex and Montclair-Boonton finish the day before's. Each day's timetable has its own train numbers, so the number tells (on both days' timetables: NJ Transit's is the new day's, Metro-North's the day before's). The LIRR's date is right. The timetable is loaded for this only on the nights into and out of a holiday. All rows of 11 railroad boards checked against the timetables, live. `railSpecial` ("Special train") uses it too: a Friday night's Metro-North train after midnight was looked up in Saturday's.
- **The MTA's own notice** (`scheduleNotice`, in place of `holidayNotice`, which looked for the word "holiday"; none of the notices has it): "Subways operate on a Sunday Schedule for Christmas Day", in effect now by its own dates, about the whole subway or the Staten Island Railway. It sets the switch times (`scheduleToday`) and covers a holiday `subwayHoliday` doesn't list. feeds.js: the railway's notice is typed "Saturday Schedule" and says Sunday; the label goes by its words.
- **Maps.** Some of the feed's changes had none, as the MTA sent no stations with them, one of them that whole weekend's (the Q via the R). maps.js `inferAffected` now reads reroutes (`inferVia`; `viaStops` for "Trains stop at …"), skipped stops (`inferSkipped`) and stretches (`lineStretch`; of two stations with one name, the pair closest together: the R's 36 St). `readVia` also reads "via Roosevelt Island [F]" and "via the [R] in both directions" (its map had "No trains" at stops the N makes). "No Scheduled Service" (the B, W and Z on a holiday): the line's usual track, all grey. A one-way change says so ("No Q trains, Coney Island-bound": `noticeBound`); a notice about two lines names both (`also`). A reroute that closes no station still puts its pill on the trains heading into it (`headsInto`). All 94 of the feed's reroutes, suspensions, skipped stops and lines not running have a map.
- **What the maps mark open and closed.** Every one of the 94 read against its own words: the MTA's station list alone was often wrong. In `readChange`: stations a headline names and the list leaves out are added (Fort Hamilton Pkwy for the F and G); a "via" in the text no longer cancels a stop the headline says is skipped (the E's Briarwood); "Cathedral Pkwy (110 St)" is read (`nameParts`). `saidStops` reads where trains do run ("two sections: 1. Between A and B", "between A and B, the last stop", "express from A to B", transfer stations) and where riders are told to go another way ("For A, B and C, take …"): the ends of a closed stretch said "No trains" (137 St and 168 St on the 1). `inferBetween`: "between Euclid Av and Lefferts Blvd/Howard Beach-JFK Airport", both branches. `isOn`: a station counts as on a track within about 30 m (the 2 had the 3's Nostrand Av). `changeWho`: each line's own direction ("some Coney Island-bound F and some Church Av-bound G"; the map says "One way only"). The list under the map says when "You are here" is itself closed.
- **How the maps look.** Labels no longer cover each other or sit under the buttons (`placeLabels`; the temporary route's "E via F" is placed with them). One closed station (no 2 at 241 St) shows the next open one too, not one street corner.
- **Where to's closures** (`netClosed`, by `changeLines`): "Downtown 1 skips 125 St" had closed it to uptown trains too, and a notice about two lines counted only for the first. A notice about "some" trains still counts as closed (the safer way).
- **Speed.** `changeModel` works a notice out once (`modelKept`; `noticeAs` keeps marked copies the same object): without it a redraw took longer with the new maps; with it, less than before them.
- **"This weekend"** opens on Thursday at 5 PM when Friday is a holiday (Christmas 2026, New Year's Day 2027), with the holiday's schedule first. A notice about every line is marked "Subway", not 1, 2, 3 and 4 (`noticeWho`).
- **Bus detours.** The boards' bus alerts left out the MTA's own map of a detour (that night 73 notices in effect mentioned a detour, 45 of them with a map; the M34-SBS and M34A-SBS outside Penn). `wtNoteMap` moved to notices.js and also takes the MTA site's page for a picture it calls a map (mta.info/image/219711); the link is in each alert and in the rows' "Service change" pills (`noteMapLink`).
- **Port Authority.** Buses of the companies `wtCoHolidayBlind` finds say "Holiday: may not run", with one note above the list naming them (notices.js `coHolidayBlind`, `coHolidayHtml`, `coHolidayNote`; 117 of 207 buses at 10 AM on Christmas). coach-timetable.json loads there only when a listed bus is on a holiday. Rows carry `co` and `svcDay` (feeds.js `busTerminalRows`).
- **NJ Transit's night trains, in Where to.** Its timetable file has the 7805 (Penn to Trenton, 1:22 AM on Saturdays and holidays) a night late, so at 1:05 AM on Dec 25 Where to went on to the 5:10 while the board listed the 1:22. Two fixes:
  - scripts/build-njt-timetable.py `fix_nights`: where two trains of a line leave one station for the same end in the same minute of a night (3805 and 7805 on Sunday nights), and moving one a day earlier clears it, it's moved. Applied to the current file; the weekly build says what it moved.
  - where.js `wtNjtLive`, on boards with NJ Transit trains: a train on the live list that the file hasn't is added with NJ Transit's own stops and times (feeds.js `calls`), and one it has under the other schedule's number (3803 for 7803) takes the live one, so its live time and track show.
  - Left: other weekend trains that start after midnight on lines that change at midnight look a night late in the file too, with nothing in the file to prove it: the Pascack Valley 2101 (Hoboken 12:45 AM). Hoboken and Secaucus have it right from the live list; other boards leave it out early on Saturdays and list it early on Mondays, when it may not run. To check: Hoboken's live list at 12:30 AM on a Monday.
  - rail-help.js `ttTripsNear` ("other options" on a delayed train) left out last night's trains after midnight.
- **No map of their own, by design:** express to local, boarding changes and reduced service (nothing closed to draw; an express-to-local notice opens the map of the line it stands in for, Dec 5).
- **Tests:** logic "Holidays: pills and the heading tag…", "Bus alerts on the boards…", "Port Authority: on a holiday…" and the weekend window; maps "Reroutes and skips the MTA sends without stations…" and "A change's map goes by the notice's own words…"; logic "Railroads on the night into a holiday…" and "NJ Transit's timetable: trains after midnight on the right night"; where "NJ Transit's live list…" and, for one-way closures, "the first train live from the board…". where "PATH (route me, step 4)": opens the PATH way's map when another way comes first (a late-night bus at 12:11 AM). A test that sets another date must empty `board.notices.subway` first: on a holiday the MTA's own schedule notice is read as that day's. GitHub's Tests runs failed on Dec 22, 24 and 25 on two of the tests only, not the site: where "the ferries …" and "PATH (route me, step 4)" expected the boat and PATH first, and NJ Transit's bus comes first once its file has loaded. Both now hold whichever loads first.

## Dec 25: NJ Transit's "Click HERE" opens its advisory (owner, on Home's Secaucus card: "Click here should open to a link to the advisory")
NJ Transit's messages carry their own page (`MSG_URL`, www.njtransit.com/node/…), which the app dropped. feeds.js `njtNotices` keeps it as `url` (`njtAdvisory`: only https on njtransit.com), and `clickHere` makes the words "Click HERE" the link, in a new tab: on Home's cards and alerts list and the map's cards (summary.js `noteHtml`), and on the boards (subway.js `noticeFull`). home.js: a tap on a link in a card doesn't open the board. Test: smoke "NJ Transit's "Click HERE" opens its advisory…".

## Dec 25: Leave-by from an address (owner: "To use the leave by feature you should need to input an address for where you are.")
In all three kinds of leave-by (the owner still picks B or C) the minutes to pick are gone; an address is asked for first and nothing shows without one.
- **The address** (leave.js `lvFrom`, `lvSetFrom`; localStorage `leaveFrom`, one per device): NYC GeoSearch, as Where to's (`wtGeo`; `lvResults` redraws its own list). "Where I am now" is offered beside it, one reading, not used after two hours: it's the only way in New Jersey, as GeoSearch covers New York City only, and there only within a 45-minute walk of the station. `awayMin`, `leaveForMin`, `tripAway` are removed from the device; a countdown from before isn't shown.
- **B** (`lvPlan`): the latest time to set out and still make the train, tried on Where to's trips (`wtTrips` from the address at a later time, `ctx.quick`: only the fastest, no Amtrak or bus companies) to within two minutes, or a walk (45 min at most) when that's later. 5 minutes to spare for railroads and buses, 2 for the subway and PATH. The sheet shows the time, the way and its steps; a train too soon says so, with the next one. The countdown's `min` (before departure) is worked out again every 3 minutes until 5 minutes before leaving (`lfAgain`), its reminder with it (none over 90 minutes, the relay's limit).
- **Under every train, and C** (`lvAwayState`, `lvAwaySync`): minutes away setting out now, with the same time to spare, kept 5 minutes. `awayMin` is that number, not saved. A watched train's reminder offers it beside its own choices, which stay ("5 min before").
- **Nothing loads until there's an address** (`lvReady`: subway, bus, LIRR, Metro-North, NJ Transit and PATH timetables, not NJ Transit's buses).
- **Checked** on four boards with real addresses (Astoria to Penn, Midtown to Grand Central, the Brooklyn Museum to Newark, Beaver St to Jamaica): setting out at the time given made each train, 3 minutes later missed it.
- **Tests:** logic "Leave-by times…", "option B…" (with a real way from the Brooklyn Museum), "option C…"; a11y "leave-by options B and C".

## Dec 25: Leave-by: B it is (owner, asked which should stay: "B")
"Under every train" (Dec 12) and C, on My usual trip, are gone, with the "trying out" choice at the foot, `?leave=`, `leaveStyle`, `awayMin`, `awayDim` (times sooner than the rider can get here were dimmed) and `lvAwayState`. Every board with a Departures list has B: the clock under each train's status, or a tap on the train.
- **The foot** has one row, "Leave-by times: from" with the address (core.js `addLeaveFrom`, leave.js `lvFoot`), only on boards with trains or Port Authority's buses. "Forget it" there also stops the countdowns on this device, with their reminders.
- **The bell's "Remind me to leave"** keeps its own minutes (push.js `PUSH_LEAVE`), and shows the countdown's when it set the reminder.
- What the others kept on a device (`awayMin`, `leaveForMin`, `tripAway`, `leaveStyle`) is removed when a board opens.
- **Tests:** logic "Leave-by times: tap a train…", a11y "leave-by times". Option C's and "Under every train"'s are gone.

## Dec 25: the holiday change-over seen live, and "See map" a little taller
At 7:13 AM the live boards said "Holiday service" (with "Late-night service" where some lines hadn't changed over; Jamaica's E and J hadn't), and the B, W and Z notices opened with their maps. GitHub's run on 117c51e had one failure: "See map" is 22.5 px tall on a computer, under WCAG's 24, when it isn't spaced from its neighbours; `.al-map` is now at least 24 px.
- Before a push that moves code between the board's files, also run `node tests/load-order.js` (needs acorn and acorn-walk): GitHub runs it first and stops there (e4c93b4).

## Dec 25: maps for advisories of other kinds (owner: "We're missing maps for advisories")
The map of a problem spot (maps.js `delayModel`) was only for notices filed as delays. Any subway notice with no map of its own now gets it when its words place the trouble (`troubleText`: not where to board, change or exit), or the MTA lists only one or two stations: the A's "Express to Local" and C's "Stops Skipped" ("track maintenance near Euclid Av"), the 2's "Reduced Service" ("single track at 3 Av-149 St"). `tag` is what the map calls it: Problem here, Track work here, Applies here. The LIRR's and Metro-North's boarding changes have one too (`lirrModel` kind 'board').
- "See map" is also in the Express to local, Reduced service, Stops skipped and Boarding change pills, and Weekend mode's rows.
- No map, as they name no place: holiday and weekend schedules, NJ Transit's cancelled trains, PATH's and the ferries' schedule notices. The A's and C's map marks the track work, not the stretch "in Brooklyn" that runs local or express (no stations named).
- Tests: maps "Notices of other kinds that name the spot get a map too".

## Dec 29: the key to the MTA's place names (owner: "Is there away to look up historical advisories to train it for the future?", then "go through them all to compile as much data as possible and then try to send over a master key of sorts to the website")
Every subway alert the MTA has published is on NY Open Data ("MTA Service Alerts: 2012 - 2020", 3h5b-5ktz; "Beginning April 2020", 7kct-peq7): 426,086 rows, 331,236 different, with their headline, details and lines but not the stations the live feed lists. `scripts/build-alert-key.py` reads them all (cached outside the repo; a few minutes) and writes `docs/alert-key.json` (17 KB), which maps.js loads with the board (`alertKey`).
- **How a place is read now** (maps.js `keyStation`, for `placeIds`, so for every map of a problem spot): words spelled one way (`canonName`: Avenue/Ave/Av, Heights/Hts, Pk/Park, 42nd/42, W4/W 4) in any order; then, in order, that very name on the notice's lines, the key's old names, a name with it in on the lines (the fewest words to spare), that very name within 1.2 km, that very name anywhere if only one place has it. As written first, then cut at " - ". A borough or part of town (`NOT_A_PLACE`), a line's letter or a bare number is no place: before, "Brooklyn" on a 4 5 alert put Brooklyn Bridge-City Hall on the map, "Queens" Queens Plaza.
- **The key:** 376 names (renamed stations: 149 St-Grand Concourse, Christopher St-Sheridan Sq, Central Park North (110 St), Jamaica Center-Parsons/Archer; names for two stations by line, "14 St-8 Av"; spellings a letter or two off a station on the alert's own lines, numbers exactly as written) and 16 bridges and tunnels as the stations at their ends (`keyPlaces`: the South Channel Bridge, Broad Channel to Beach 67 St / Beach 90 St, as the Rockaway shuttle is held by it; Manhattan and Williamsburg Bridges, the Canarsie, 53 St, 60 St, 63 St, Steinway, Cranberry, Clark St, Joralemon, Montague, Rutgers and Greenpoint tubes; the Broadway Bridge).
- **Measured on all of them** (each alert counted as often as the MTA sent it): alerts naming a place, 386,108 before and 394,026 now (the bridges and tunnels); placed 96.8% before (373,672), 99.5% now (392,084); not placed 12,436 before, 1,942 now. 3,566 names newly placed (13,177 alerts). 339 placements changed (921 alerts), checked by hand: "14 St-Union Square" on the 6 was 14 St, "Broadway Jct" Broadway, "Sutphin Blvd-JFK" on the J Sutphin Blvd. 353 names no longer placed (3,460 alerts): boroughs, a line's letter, a bare number ("at 125"), "St" alone.
- **Still not placed:** boroughs and parts of town, the LIRR's Penn Station / Grand Central Madison, train yards, a line's letter, two places run together ("Far Rockaway/Lefferts Blvd"), stations on lines that don't stop there.
- **Rebuild** when stations are renamed: add the old name to `RENAMES` and run `python3 scripts/build-alert-key.py`. The script prints what it still can't place.
- Tests: maps "The key to the MTA's place names".
- Full suite before the push: 1,677 passed, 3 failed. Two passed when run alone: maps "Q via the R" (the map's bearing) and the where address labels, both slow under four parts at once. The third failed on the old code too: where "service notices" read "No [L] between" before the track shapes had loaded. The board loads them only when a notice needs them, and on Dec 25 one did. The test now loads them first.

## Dec 29: yards and places run together (owner: "Add yards and splits")
- **Yards** (build-alert-key.py `YARDS`, into the key's names): a yard isn't a station, so its pin goes on the station its tracks join: Jamaica Yard Briarwood, Coney Island Yard Stillwell Av, 239 St Yard Nereid Av, 240 St Yard Van Cortlandt Park-242 St, Westchester Yard Westchester Sq, Concourse Yard Bedford Park Blvd, Canarsie Yard Rockaway Pkwy, Culver / Av X Yard Avenue X, Livonia Yard New Lots Av, 207 St Yard Inwood-207 St. These are the yards past alerts name.
- **Run together** (maps.js `placeSplit`, tried first in `placeIds`): "Far Rockaway/Lefferts Blvd", "Fulton St or Broadway Junction": a pin each, when every part is a station on the notice's lines. Cut at " or " first, then at "/" only in a part that isn't a station itself (Lexington Av/59 St stays whole). Not split: a street corner ("Myrtle Ave/Broadway": no pin, as which station is meant isn't said), the LIRR's "Penn Station/Grand Central" ticket notes, "Flushing" (the part of town). "Parsons/Archer" is Jamaica Center's old name (RENAMES).
- Measured on every past alert: not placed 1,942 before, 1,859 now (83 more get a map); 467 more show both stations they name instead of one. Placed 99.53%.
- Tests: maps "The key to the MTA's place names" (yards, splits); the full maps suite passed (85). Also fixed: where "express buses" expected the B82 SBS between the Kings Hwy stations, but after noon the local B82 comes first; it takes either now, with the notices on the route taken.

## Dec 29: a key for PATH (owner: "let's try to work out how we can do the same for path and NJT. Path is a small system it should be easy", then "Go ahead with the plan")
Neither PATH nor NJ Transit publishes past alerts. NY Open Data has only PATH ridership, and PATH's own feed (`/bin/portauthority/alerts?agency=PATH&hours=N`) answers up to about 24 hours; 48 or more come back empty. So these keys start from each system's own names and grow from the alerts the relay keeps from now on. The plan: PATH first, then NJ Transit rail, then NJ Transit buses.
- **The relay keeps alerts** (worker.js `logAlerts`, run every 10 minutes beside `recordDelays`; deployed Dec 29): each PATH alert it hasn't seen goes into KV `alog:path:<YYYY-MM>` by message id: the time, subject, text, template and state, but not who sent it. A write happens only when something is new (about 20 a day, well within the free plan's 1,000). `GET /alert-log?src=path&month=2026-12` reads them back. `ALOG_SRCS` lists the sources; NJ Transit is next.
- **The starting key** (maps.js `PATH_NAMES`, `PATH_TUBES`, `pathNotSpot`): "CHRS St" (seen Dec 28) and Pavonia are now read too, plus the Oculus, and "Newark" no longer matches Newark Av (Jersey City). The uptown tubes are read as Hoboken, Newport and Christopher St, the downtown tubes as Exchange Pl and the WTC. A direction ("WTC-bound track", "Newark-bound trains", "toward 33 St") is no longer a spot.
- **Growing it:** `python3 scripts/check-alert-log.py` reads every month kept and lists the places alerts name ("at X", "between X and Y") that PATH_NAMES misses, most often first. Add those to both lists. Check it every few weeks.
- Tests: maps "PATH alerts: the spot each names".

## Dec 29: NJ Transit rail advisories on the map, and their key
Step 2 of the plan above. NJ Transit's rail advisories (its API's station messages, `MSG_TEXT`) now get the LIRR / Metro-North rail map when they name a place.
- **The data** (`scripts/build-njt-data.py` -> `docs/njt-data.json`, 52 KB; run by the weekly rebuild right after `build-njt-timetable.py`, and it needs nothing else): built from `docs/njt-timetable.json`, so no GTFS is needed and it runs anywhere. It holds each line (NJ Transit's route ids: NEC, NJCL/NJCLL, MNE, MNEG, RARV, BNTN/BNTNM, MNBN, MNBNP, PASC, ATLC, PRIN, MRL) with its stations in the order of its longest run, the stations (two-letter codes, as the live board's), and the paths. The timetable has no track shapes, so each distinct run is drawn straight from station to station; the map credits "Lines: NJ Transit timetable, drawn station to station". Every line is the board's NJ Transit purple (no line colours of NJ Transit's own); on the map the lines not affected are grey.
- **The key** (`key` in the same file): every station's own name; other names (NY Penn, PSNY, Penn Station, Secaucus, Frank R. Lautenberg, Newark Airport/EWR, Broad Street, Hoboken Terminal, Meadowlands, Mountain Station…); line names (NEC, Northeast Corridor, NJCL, Coast Line, M&E, Morris & Essex, Gladstone, RVL, MOBO, Montclair-Boonton, Main/Bergen, MBPJ, Port Jervis, PVL, ACRL, Dinky…); places, as the stations either side: the North River / Hudson tunnels (NY Penn and Secaucus), Portal Bridge (Secaucus and Newark Penn on the NEC, NJCL and RVL; Secaucus and Newark Broad St on the Midtown Direct lines), Dock Bridge, the Kearny Connection, the Raritan River bridge, the Morgan drawbridge, County interlocking, Long Slip, the Meadows Maintenance Complex. Only places whose position is sure; Lower Hack and Swift were left out.
- **Reading an advisory** (maps.js `njtModel`, through `lirrModel` for carrier 'njt', so "See map" shows wherever rail notices have it): lines named in it (else any line); then "between X and Y" (the stretch on each line with both), a place from the key, or "at / near / outside / approaching X" (one station). The kind: buses replace trains -> Buses, suspended / no service -> No trains, will not stop / bypass -> Skipped, otherwise "Applies here". One train's news ("NJCL train #3297 … is cancelled", "will operate today") gets no map, as on the LIRR. You are here: the board's NJ Transit station (`HUB.njtStation`, Penn's NY).
- **Collecting** (worker.js `logNjt`, beside `logPath`, every 10 minutes; deployed Dec 29; a message several stations send is kept once, by its text): getStationMSG for every station (station '' if NJ Transit answers it, else NY, SE, NP, HB, TR, ND, LB, MP), each new message into KV `alog:njt:<YYYY-MM>`: text, type, dates, link, lines. `python3 scripts/check-alert-log.py njt` lists the places kept advisories name that the key misses: add them to build-njt-data.py's NAMES or PLACES and rebuild.
- Tests: maps "NJ Transit advisories: a stretch, a bridge or a station gets the rail map".
- Next (step 3): NJ Transit buses.

## Dec 29: NJ Transit bus alerts (step 3 of the plan)
- **Source:** NJ Transit's bus data API (GTFSG2, the owner's login) has `getAlerts`: GTFS-realtime alerts, no daily limit. The relay reads them (worker.js `njtBusAlerts`, `gtfsAlerts`, a small protobuf reader for the alert fields only) at `GET /njt-bus-alerts`, cached 60 s: `[{id, start, end, routes, stops, cause, effect, head, desc, url}]`. Seen Dec 29: the routes are filled in but stops aren't; the head is only the route number and the place is in the text ("Bus route 92, is on a detour on Scotland Rd between Tremont St and Laurel St in Orange…"). The River Line's alerts come in here too (route 343). The same alert can come twice.
- **Sign-in:** `gtfsBusToken` (shared with `/njt-bus-gtfs`; one sign-in a day, token in KV `gtfs-token-bus`). It signs in again only when the refusal is about the token, so an error from getAlerts can't use up the day's sign-ins (and break the nightly light-rail build).
- **Collecting:** `logNjtBus`, every 10 minutes beside PATH and NJT rail, into KV `alog:njtbus:<YYYY-MM>` by alert id. `/alert-log?src=njtbus`.
- **On the boards** (notices.js `loadNjtBusAlerts`, every 2 min, on boards with NJ Transit buses: `HUB.busTerminal` or `HUB.njtBusStops`): the alerts for the routes the board lists (its NJ Transit bus departures and hub stops), in a new "NJ Transit buses" group on the alerts tab, counted on the tab. Labelled "NJ Transit bus <route>".
- **The bus key** (`scripts/build-njt-bus-stops.py` -> `docs/njt-bus-stops.json`, 1.1 MB, loaded only when a board has an NJ Transit bus alert; built daily by light-rail.yml from the bus timetable it already fetches): each route's stops in order, each way (its longest trip), with names and places. NJ Transit names stops by their corner ("Scotland Rd at Tremont Ave").
- **Reading an alert** (maps.js `njtBusModel`, through `lirrModel` for carrier 'njtbus', so the rail map draws it): "on X between Y and Z" (also "from Y to Z") gives the route's stops on X from the Y corner to the Z corner, each way; one corner alone if the other isn't a stop; else the route's stops on X if eight or fewer. "Stop on X at Y" gives that stop. A street matches by its name without its kind (`streetCore`: "Tremont St" is a stop's "Tremont Ave"; N/S/E/W, Mt, St before a name as Saint, 1st as 1). The kind: detour -> "Detour" (legend "Detoured: buses leave the route here"), closed / relocated / not served -> "Skipped" ("Stop not served"), else "Applies here". The route is drawn stop to stop, credited "Route: NJ Transit timetable, drawn stop to stop". Seen Dec 29: route 92's detour "on Scotland Rd between Tremont St and Laurel St" maps the stop at Scotland Rd and Tremont Ave (each way); there's no stop at Laurel St.
- Not yet: the detour's own streets ("Buses will use Heywood Ave, Lincoln Ave…") aren't drawn; nothing gives them as a line. Alerts without a route (a general delay) aren't shown.
- Tests: maps "NJ Transit bus alerts: the route's stops at the streets named get the map".

## Dec 29: Amtrak notices on the map, and their key
- Owner, Dec 29 (relayed): "What about Amtrak? Perhaps we can add that to the queue of work too?" Done the same way as NJ Transit rail.
- **Sources:** Amtrak has no public alert feed, and www.amtrak.com is blocked here. Its notices come one train at a time in Amtraker (`alerts[].message`, sometimes `statusMsg` "SERVICE DISRUPTION"); the board already shows them (feeds.js `amtrakNotices`, type "Train 141, Northeast Regional"). Most say only "This train accumulated a delay due to rail traffic en route": no place, no map. Amtraker's trains starting with "v" are VIA Rail's: left out.
- **Collecting:** the relay's `logAmtrak` (every 10 minutes beside PATH and NJ Transit) keeps each Amtrak text once a month in KV `alog:amtrak:<YYYY-MM>`, with the trains that carried it (up to 40). `/alert-log?src=amtrak`; `python3 scripts/check-alert-log.py amtrak`.
- **The key:** `scripts/build-amtrak-data.py` -> `docs/amtrak-data.json` (18 KB), from docs/amtrak-timetable.json, rebuilt weekly right after it: 21 lines (each one's longest run of stations in the region as its order), 71 stations, drawn station to station in the board's Amtrak color. Names: the timetable's, without "Station", plus riders' names (Penn Station, Moynihan, 30th Street, Union Station, South Station…). "Newark" alone is no place (Newark Penn, Newark Airport, Newark DE). Lines: each name, plus NEC / Northeast Corridor, Keystone, Empire, Hartford Line. Places: North River/Hudson tunnels and Portal Bridge (NYP–NWK, or NYP–EWR), East River tunnels / Hell Gate (NYP–NRO, or NYP–STM), Spuyten Duyvil / Empire Connection (NYP–YNY or CRT), Susquehanna bridge (ABE–NRK, or WIL–BAL), Connecticut River bridge (OSB–NLC, or NHV–NLC), B&P / Frederick Douglass tunnel (BAL–BWI, or BAL–WAS).
- **Reading:** maps.js `railKeyModel(n, D)` is the NJ Transit reader made shared (`njtModel` and `amtrakModel` call it). For Amtrak the line comes from the heading ("Train 141, Northeast Regional") as well as the text, and one train's news isn't skipped (every Amtrak notice is one train's). The map's credit: "Lines: Amtrak timetable, drawn station to station". `njtCanon` now treats a comma as a space ("Newark, DE").
- Tests: maps "Amtrak notices: a stretch, a bridge or tunnel, or a station on the train's line gets the map…" (sample text).

## Dec 30: full suite (owner asked, after the NJ Transit bus and Amtrak keys)
- 1,703 passed, 4 failed. Three passed when run alone: where "service notices", where addresses (map labels), logic "Night hours" (LaGuardia at 4:25 AM), the same slow-under-load ones as Dec 29 (maps "Q via the R" also needed its retry).
- One fails alone too: where buses (route me, step 4) checks the MTA bus file has over 1,100 patterns; it has 1,098. Not a code fault: the Dec 28 weekly rebuild sampled the holiday week (Dec 30, Jan 2, Jan 3; scripts/build-bus-routes.py `sample_days`), when the MTA runs fewer variants (1,424 the week before; all 345 routes still there). The next rebuild (Jan 4) samples ordinary days. Left as is.
- (Running it: `node tests/run.js a b` takes several suites; a wrapper that passes only `$2` runs only the first.)
