# The board engine, in parts

`docs/app.js` was split into these files on Dec 1, 2026, without changing what
they do. Every board page (index, gct, pabt, tsq, hsq, col, usq, jh, atl, can, w4, av8, av6, st23, fl, wtc, rock, lex53, lex59, e86, jay, bwj, jam, hlm, fdm, wds, stg, se, np, hb, jav, ci, yst, cf, fhs, ubs, mls, sis, csq, hub149, bhl, bed, fbc, kew, pkc, and station, the board for any station: `station.html?s=<stop id>`, which loads `subway-stations.js` before `hub.js`) loads them in this order,
after `config.js`, `hub.js`, `feeds.js`, `summary.js`, `boards.js` and `flip.js` and before `airport.js`.
(`summary.js` and `boards.js` are shared with Home, `home.html`: a board's
next departures and alerts, `BoardSummary`; and going between the boards,
the ▾ and "Change board" on a phone, the rail and Find a board on a computer.)

| File | What's in it |
|---|---|
| `core.js` | helpers (`esc`, `$`, `clock`), departure rows, arrivals, crowding, `setPressed`, `BOARD_V` |
| `subway.js` | subway lines and stations, service patterns (late nights, weekends, holidays, weather), suspensions, buses to skipped stops, subway rows |
| `maps.js` | the maps: reroutes, service changes, entrances, LIRR changes, PATH (all turned to Manhattan's grid) |
| `rail-help.js` | other ways when trains are disrupted or late, NJ Transit's last trains, the LIRR / NJ Transit / PATH timetables |
| `notices.js` | service notices, elevators, events, city events, MTA bus alerts, the bus terminal |
| `refresh.js` | trains that won't run, loading the data (`refresh`), the last times kept for no signal (`saveLastBoard`, `restoreLastBoard`), tabs and filters, the clock tick |
| `scroll.js` | holding still while the reader scrolls (`gate`, `gated`, `quietRun`), `?debug=scroll`, keeping the place on reload |
| `buses.js` | buses near the hub (live first; the timetable's hours from bus-hours.json when nothing is live), the bus map, crowding polls, `?debug=crowd` |
| `citibike.js` | Citi Bike (off until `CITIBIKE_GBFS` in config.js, or `?citibike=1`): the docks within about 1,000 ft above the buses, the dock by the way out under an arriving train (`cbLineHtml`, core.js's rows), and the map of the docks |
| `airport-hubs.js` | each hub's part of the airport helper (the shared part is `docs/airport.js`) |
| `bus-finder.js` | the Buses tab (NJ Transit bus finder) |
| `push.js` | notifications: the 🔔 on departures, "Notify me" and its sheet, the phone's push sign-up (the relay's `/push/*`) |
| `trip.js` | My usual trip: a line and direction pinned to the top of the board (`renderUsualTrip`, a timed redraw), "My usual trip" and its sheet; rows say what can be pinned with `pinAttr` (core.js) |
| `where.js` | Where to: a trip to any subway or Staten Island Railway station ("Where to?" before "To the airport", `openWhere`); the search (`wtSearch`), the router on docs/subway-net.json (`netRoute`, `wtTrips`: the first train live from the board, later ones by the timetable, up to three changes (a third only when it saves 5 min), the walkways between stations, the ferry) and the sheet (`renderWhere`) |
| `leave.js` | Leave-by from an address (`lvFrom`, one per device; `lvBoxHtml`/`lvOpen` ask for it; `lvPlan` finds the latest time to set out for a train, `lvAwayState` the minutes away now, for core.js's "Under every train" and trip.js). Leave-by option B, leave for one train (core.js `leaveStyle` 'b'): a tap on a train (or its clock, `leaveForRowHtml` under the status) opens "When do I leave?" (`lfOpen`, the shared sheet), Start puts a countdown for it at the top of the board (`renderLeaveFor`, a timed redraw), with an optional reminder through push.js. Option C is in trip.js (`tripAway`) |
| `boot.js` | start-up, last: wraps the timed redraws in the scroll gate, then the page setup and the first refresh |

## Rules (they share one global scope)

These are classic scripts, not modules: a top-level `function`, `const` or
`let` in one file is visible in all the others. Two things follow:

1. **Code that runs at load must only use what earlier files define.** A
   function declared in a later file doesn't exist yet while an earlier file is
   still running. Code inside functions, event handlers and timers is fine: by
   the time it runs, every file has loaded. `node tests/load-order.js` checks
   this (CI runs it on every push).
2. **Call redraw functions by name; don't pass them by value at load.** `boot.js`
   replaces `renderRail`, `renderSubway`, `renderHubBuses` and the other timed
   redraws with versions that wait while the reader scrolls. Something like
   `setInterval(renderHubBuses, 10000)` or `.then(renderHubBuses)` written at
   load keeps the unwrapped one and brings back the iPhone jumping; write
   `() => renderHubBuses()` instead. The smoke tests check every redraw is wrapped.

A name can only be declared once across all the files (and `airport.js`,
`feeds.js`, `flip.js`, `hub.js`, `config.js`, `summary.js` and `boards.js`,
whose names start `sw`/`SW_`, plus the events `allEvents`, `eventTrains` and
`EVENT_MIN`, which `notices.js` keeps up to date).

## Deploying

Bump the `?v=` on every script tag in the four pages so phones load the new
files (the command in `HANDOFF.md` covers `board/*.js`).
