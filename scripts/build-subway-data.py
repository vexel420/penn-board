#!/usr/bin/env python3
"""Build docs/subway-data.json from the MTA's subway timetable (GTFS).

It holds what the board needs to draw any subway line correctly, including
one that turns up at Penn because of a service change:
  - every line's official colour and text colour,
  - every station's name and location,
  - the stations each line normally serves, so a train stopping somewhere its
    line doesn't usually go can be shown as rerouted;
  - for lines that run express through Penn by day and local late at night
    (the A and the 2), when that switch happens, per direction and day;
  - for lines that don't leave Penn at all late at night (the C, and the 3
    going downtown, which ends at Penn), the hours with no trains (the page
    suggests the station's other lines running that way).

It also builds docs/subway-times.json (each trip's scheduled time at Penn,
to tell on-time trains from late ones) and docs/subway-shapes.json: the path of every line's tracks
(simplified to about 100 KB), which the service-change map draws.

Rebuild it when the MTA publishes a new timetable (a few times a year):

    curl -o gtfs_subway.zip https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip
    python3 scripts/build-subway-data.py gtfs_subway.zip
"""
import csv, io, json, re, sys, zipfile
from collections import Counter, defaultdict
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'docs' / 'subway-data.json'
SHAPES_OUT = OUT.with_name('subway-shapes.json')
SIMPLIFY = 0.00004  # degrees, about 4 m: drops points that don't change the drawn line

# Every hub's subway stations (docs/hub.js, via scripts/hubs.py): Penn, Grand
# Central, and any hub added later get the same timetables and rules.
sys.path.insert(0, str(Path(__file__).resolve().parent))
from hubs import hub_stations, venue_stations  # noqa: E402
HUB_STATIONS = set(hub_stations())
VENUE_STATIONS = set(venue_stations())
RUN_STOPS = 10  # regularRuns: the next stops kept for each run (the 7's local reaches 61 St-Woodside in 8)
# Every line is checked for a break in service late at night (the C, the 3
# downtown from Penn, the 5 in Manhattan): a break longer than NIGHT_GAP_MIN.
NIGHT_GAP_MIN = 90  # a longer break than this in a line's trains is its night off
# Extra last stops that share the line's main row (owner's choice, Nov 2026):
# the weekday rush-hour A to Rockaway Park. (Euclid Av A trips stay separate.)
SHARE_ROW = {('A', 'S'): ['H15']}
NIGHT_HEADWAY = 15  # minutes: trains this far apart (or more) are late-night service
RUN = 3  # gaps in a row that start or end the night (owner, Dec 5 and 7)


def minutes(hms):
    h, m, _ = (int(x) for x in hms.split(':'))
    return h * 60 + m  # may pass 24:00 for trains after midnight


def switch_times(trips_at_penn):
    """From one line's trips at one Penn station, in one direction, on one
    service day, work out the late-night switch:
      nightStart        a late-night (local) train first sets off from its terminal
      lastExpress       the last express train leaves Penn
      firstExpressStart the first daytime express sets off from its terminal
      firstExpressPenn  that train reaches Penn (local "until" this time)
    All in minutes after the service day's midnight. None if the line doesn't switch."""
    evening = sorted(t for t in trips_at_penn if t[0] >= 18 * 60)
    morning = sorted(t for t in trips_at_penn if 3 * 60 <= t[0] < 12 * 60)
    night_local = [t for t in evening if not t[2]]
    express_eve = [t for t in evening if t[2]]
    express_morn = [t for t in morning if t[2]]
    if not night_local or not express_eve or not express_morn:
        return None
    first_local = min(night_local, key=lambda t: t[0])
    first_express = min(express_morn, key=lambda t: t[0])
    return {
        'nightStart': min(t[1] for t in night_local if t[0] >= first_local[0] - 5),
        'lastExpress': max(t[0] for t in express_eve),
        'firstExpressStart': first_express[1],
        'firstExpressPenn': first_express[0],
    }


def night_gap(trips_at_penn):
    """The longest break in a line's departures from Penn over the day (on a
    24-hour clock, wrapping past midnight), if it's long enough to be the
    line's night off: {'after': last train before it, 'until': first after it},
    in minutes after midnight."""
    times = sorted({t[0] % 1440 for t in trips_at_penn})
    if len(times) < 2:
        return None
    gaps = [((times[(i + 1) % len(times)] - t) % 1440, t, times[(i + 1) % len(times)]) for i, t in enumerate(times)]
    size, after, until = max(gaps)
    if size <= NIGHT_GAP_MIN:
        return None
    # When the first train after the break sets off from its terminal: the
    # board says "Daytime service has started" from then until it reaches Penn.
    first = min((t for t in trips_at_penn if t[0] % 1440 == until), key=lambda t: t[1])
    return {'after': after, 'until': until, 'firstStart': first[1] % 1440}


def after_venue(calls, trip_line):
    """afterVenue["<line>|<N or S>"]["<hub station>"]: the venue stations its
    trains that way have come from (owner, Dec 11: "Build the pass through for
    sure": the special expresses on the boards they run through, Woodside, Jackson
    Hts). From any timetable trip of the line that calls at both, the venue first.
    Not where the timetable's trips start (Coney Island, 34 St-Hudson Yards; the M
    and R at Forest Hills): every train there comes from the venue, so it tells
    nothing (those venues' own boards still get the pill)."""
    venue_lines = venue_stations()
    out = defaultdict(lambda: defaultdict(set))
    for tid, cs in calls.items():
        line = trip_line[tid]
        names = [c[1] for c in cs]
        for i, v in enumerate(names):
            if i > 0 and v in VENUE_STATIONS and line in venue_lines[v]:
                for c in cs[i + 1:]:
                    if c[1] in HUB_STATIONS and c[1] not in VENUE_STATIONS:
                        out[f'{line}|{c[2]}'][c[1]].add(v)
    return {k: {s: sorted(v) for s, v in sorted(d.items())} for k, d in sorted(out.items())}


def regular_runs(calls, trips, trip_line, day_of, after=None):
    """regularRuns["<station>|<N or S>|<line>"]: at the venue boards' stations
    (owner, Dec 11: "a pill to specify which trains are special express trains"
    after games), every run of stops the line's timetable trains make from
    there (their next RUN_STOPS stations, comma-joined), with the hours each
    runs by day type: {run: {"weekday": [[from, to], ...], ...}}, minutes after
    midnight of the service day (past 1440 after midnight), merged when within
    60 min. A live train on a run that isn't here at that hour, skipping a stop
    the timetable's trains make, is a special (feeds.js specialRun).
    Also the hub stations those trains run through (after: afterVenue), for
    the lines that come from a venue only."""
    passing = {(st, key.split('|')[1], key.split('|')[0]) for key, d in (after or {}).items() for st in d}
    times = defaultdict(lambda: defaultdict(lambda: defaultdict(list)))
    for tid, cs in calls.items():
        day = day_of.get(trips[tid]['service_id'])
        if not day:
            continue
        names = [c[1] for c in cs]
        for i, c in enumerate(cs):
            if (c[1] in VENUE_STATIONS or (c[1], c[2], trip_line[tid]) in passing) and i + 1 < len(cs):
                times[f'{c[1]}|{c[2]}|{trip_line[tid]}'][','.join(names[i + 1:i + 1 + RUN_STOPS])][day].append(minutes(c[3]))
    out = {}
    for key, runs in sorted(times.items()):
        out[key] = {}
        for run, days in sorted(runs.items()):
            out[key][run] = {}
            for day, ms in sorted(days.items()):
                merged = []
                for m in sorted(ms):
                    if merged and m <= merged[-1][1] + 60:
                        merged[-1][1] = m
                    else:
                        merged.append([m, m])
                out[key][run][day] = merged
    return out


def service_rules(calls, trips, trip_line, day_of):
    """Express or local, from the timetable alone, for any station (owner,
    Nov 26: the subway rules must work for any hub).

    localNext["<station>|<N or S>"]: the stations a train calls at within its
    next three stops only if it runs local from there: some trains from the
    station pass them by on the way to a stop the local reaches after them
    (34 St-Penn Station on 7 Av downtown: 28 St, which the 2 and 3 skip on
    the way to 14 St; Grand Central uptown: 51 St, which the 4 and 5 skip).
    No entry: every train from there makes the same stops (the 7, the shuttle).

    diamond["<line>"]: pairs "a|b" of stops the line's express variant (6X,
    7X, FX in the timetable) runs between without stopping while its local
    trains call in between. A live train going from a to b is a diamond train.
    """
    local_next = local_next_rules(calls, trips, day_of, set(HUB_STATIONS))
    return {'localNext': local_next, **line_rules(calls, trips, trip_line, day_of)}


def local_next_rules(calls, trips, day_of, stations):
    """localNext (service_rules) for these stations: the hubs' stations for
    docs/subway-rules.json, every other station for docs/stations/ (a board
    for any station, owner Dec 15). Each station's rule depends on its own
    trains only, so a hub station's is the same either way."""
    seen = defaultdict(lambda: defaultdict(int))     # station|dir -> next-stop window -> trips
    for tid, cs in calls.items():
        if day_of.get(trips[tid]['service_id']) != 'weekday':
            continue
        names = [c[1] for c in cs]
        for i, c in enumerate(cs):
            if c[1] in stations and i + 1 < len(cs):
                seen[f'{c[1]}|{c[2]}'][tuple(names[i + 1:])] += 1
    local_next = {}
    for key, paths in seen.items():
        found = set()
        common = {p: n for p, n in paths.items() if n >= 3}
        for p1, n1 in paths.items():
            # A train already past the locals' stops counts as express from here,
            # whatever it does further on (Jackson Hts uptown, Dec 4: the F skips
            # Elmhurst Av to Forest Hills, then stops at 75 Av, which the E skips;
            # the board called the F local). Its first stop that other trains reach
            # only after calling somewhere it doesn't: the point it ran express.
            ran_express = next((k for k, x in enumerate(p1[:3]) if any(
                x in p2 and any(y not in p1 for y in p2[:p2.index(x)]) for p2 in common)), 3)
            for x in p1[:ran_express]:
                after_x = set(p1[p1.index(x) + 1:])
                # Trips (at least 3) that reach a stop beyond x within their next
                # three stops without calling at x.
                skipping = sum(n for p2, n in paths.items() if x not in p2 and any(y in after_x for y in p2[:3]))
                if n1 >= 3 and skipping >= 3:
                    found.add(x)
        if found:
            local_next[key] = sorted(found)
    return local_next


def line_rules(calls, trips, trip_line, day_of):
    """The rest of service_rules: each line's diamond pairs, their hours and
    its express pairs (the same for every station)."""
    # Diamond pairs: consecutive stops of the express variant with local stops between.
    # Judged against the line's usual daytime trips (the F runs local in
    # Queens only overnight: its express run there is no diamond).
    route_of = {tid: t['route_id'] for tid, t in trips.items()}
    local_paths = defaultdict(list)  # line -> station sequences of its weekday daytime non-X trips
    for tid, cs in calls.items():
        r = route_of[tid]
        if (len(r) == 1 or r == trip_line[tid]) and day_of.get(trips[tid]['service_id']) == 'weekday' and 6 * 60 <= minutes(cs[0][3]) < 21 * 60:
            local_paths[trip_line[tid]].append([c[1] for c in cs])
    diamond = defaultdict(set)
    tried = set()
    for tid, cs in calls.items():
        r = route_of[tid]
        if not (len(r) == 2 and r.endswith('X')):
            continue
        line = trip_line[tid]
        names = [c[1] for c in cs]
        for a, b in zip(names, names[1:]):
            if (line, a, b) in tried:
                continue
            tried.add((line, a, b))
            between = direct = 0
            for lp in local_paths[line]:
                if a in lp and b in lp and lp.index(b) > lp.index(a):
                    if lp.index(b) - lp.index(a) > 1:
                        between += 1
                    else:
                        direct += 1
            if between > direct:
                diamond[line].add(f'{a}|{b}')
    # When the timetable runs them: a live train only counts as a diamond within
    # these hours, by day type (owner, Dec 4: at 3 AM the board called the F
    # "express in Brooklyn" while planned work had it skip 15 St and Fort
    # Hamilton Pkwy, the same gap the express F jumps). Minutes after midnight
    # of the service day (past 1440 after midnight), merged when within 30 min.
    spans = defaultdict(lambda: defaultdict(list))
    for tid, cs in calls.items():
        r = route_of[tid]
        day = day_of.get(trips[tid]['service_id'])
        if len(r) == 2 and r.endswith('X') and day and trip_line[tid] in diamond:
            spans[trip_line[tid]][day].append((minutes(cs[0][3]), minutes(cs[-1][3])))
    hours = {}
    for line, days in spans.items():
        hours[line] = {}
        for day, ss in days.items():
            merged = []
            for a, z in sorted(ss):
                if merged and a <= merged[-1][1] + 30:
                    merged[-1][1] = max(merged[-1][1], z)
                else:
                    merged.append([a, z])
            hours[line][day] = merged
    # expressPairs["<line>"]: consecutive stops "a|b" the line's weekday daytime
    # trains run between while other daytime trains call in between (the 4 from
    # Atlantic Av to Franklin Av; the 2 from Chambers St to 14 St). Where every
    # train makes the same stops for a while (Fulton St, Dec 5: the 4 to Brooklyn
    # stops at Wall St, Bowling Green, Borough Hall, Nevins St, Atlantic Av, then
    # runs express), a live train that soon runs one of its line's pairs is
    # express, as the MTA calls it at Atlantic Av. The line's own timetable
    # pairs only: planned work that has a 6 skip the stops the 4 skips doesn't
    # make the 6 express.
    day_trips = [(trip_line[tid], [c[1] for c in cs]) for tid, cs in calls.items()
                 if day_of.get(trips[tid]['service_id']) == 'weekday' and 6 * 60 <= minutes(cs[0][3]) < 21 * 60]
    hops = defaultdict(set)
    for line, p in day_trips:
        for i in range(len(p) - 1):
            hops[(p[i], p[i + 1])].add(line)
    express_pairs = defaultdict(set)
    for _, p in day_trips:
        for i in range(len(p)):
            for j in range(i + 2, min(len(p), i + 10)):
                for line in hops.get((p[i], p[j]), ()):
                    express_pairs[line].add(f'{p[i]}|{p[j]}')
    return {'diamond': {k: sorted(v) for k, v in diamond.items() if v}, 'diamondHours': hours,
            'expressPairs': {k: sorted(v) for k, v in sorted(express_pairs.items())}}


def simplify(p, eps):
    """Douglas-Peucker: keep only the points needed to draw the line within eps."""
    if len(p) < 3:
        return p
    (y1, x1), (y2, x2) = p[0], p[-1]
    dx, dy = x2 - x1, y2 - y1
    length = (dx * dx + dy * dy) ** .5 or 1e-12
    i, far = 0, 0
    for k in range(1, len(p) - 1):
        d = abs(dy * (p[k][1] - x1) - dx * (p[k][0] - y1)) / length
        if d > far:
            i, far = k, d
    if far > eps:
        return simplify(p[:i + 1], eps)[:-1] + simplify(p[i:], eps)
    return [p[0], p[-1]]


def line_shapes(z, shape_line, shape_hours=None):
    """Each line's track paths, simplified, leaving out paths that only repeat
    another one of the same line (short trips over part of the route).
    With shape_hours (shape id -> Counter of its trips' start hours): also,
    per kept path, how many trips use it and in which hours they start
    ({'n': trips, 'h': [24 counts]}), so a map can draw the routes running
    now: the N's late-night route via the Montague tunnel only at night, the
    rush-hour N to 96 St hardly ever (owner, Dec 4: "I also don't think this
    map is correct")."""
    pts = defaultdict(list)
    for r in rows(z, 'shapes.txt'):
        if r['shape_id'] in shape_line:
            pts[r['shape_id']].append((int(r['shape_pt_sequence']), float(r['shape_pt_lat']), float(r['shape_pt_lon'])))
    by_line = defaultdict(list)
    for sid, p in pts.items():
        p = [(a, b) for _, a, b in sorted(p)]
        by_line[shape_line[sid]].append((sid, [[round(a, 5), round(b, 5)] for a, b in simplify(p, SIMPLIFY)]))
    out, meta = {}, {}
    cells_of = lambda path: {(round(a, 3), round(b, 3)) for a, b in path}
    for line, paths in by_line.items():
        paths.sort(key=lambda x: len(x[1]), reverse=True)
        keep, seen = [], set()
        for sid, path in paths:
            cells = cells_of(path)
            if keep and len(cells - seen) <= 2:
                continue
            keep.append((path, cells))
            seen |= cells
        out[line] = [p for p, _ in keep]
        if shape_hours is not None:
            # Each trip's path: the kept one sharing the most of its track.
            m = [{'n': 0, 'h': [0] * 24} for _ in keep]
            for sid, path in paths:
                hrs = shape_hours.get(sid)
                if not hrs:
                    continue
                cells = cells_of(path)
                i = max(range(len(keep)), key=lambda k: len(cells & keep[k][1]))
                for h, c in hrs.items():
                    m[i]['n'] += c
                    m[i]['h'][h % 24] += c
            meta[line] = m
    return (out, meta) if shape_hours is not None else out


def night_window(trips_at_penn):
    """When a line runs its late-night timetable from Penn (trains NIGHT_HEADWAY
    minutes or more apart): 'from', the first evening train of that pattern,
    and 'to', the first morning train that comes sooner after the one before.
    Trains at or after 'from', or before 'to', are late-night trains. Each line
    has its own, so the pill drops off line by line as service ramps up."""
    times = sorted({t[0] for t in trips_at_penn})
    morning = [t for t in times if t < 12 * 60]
    # (Evening trips run past midnight as 24:xx, 25:xx...; stop at 4 AM so the
    # next morning's ramp-up doesn't count.)
    evening = [t for t in times if 12 * 60 <= t < 28 * 60]
    to = 12 * 60
    # The night ends with the first morning train after which trains stay
    # closer than NIGHT_HEADWAY for three gaps in a row (owner, Dec 5: one
    # close pair doesn't end the night).
    for i in range(1, len(morning)):
        gaps = [morning[j] - morning[j - 1] for j in range(i, min(i + RUN, len(morning)))]
        if morning[i] >= 3 * 60 and gaps and all(g < NIGHT_HEADWAY for g in gaps):
            to = morning[i]
            break
    # Late nights some lines also run a shorter route (the 3: trips start at
    # Penn, not New Lots Av). The first morning trip on the line's usual daytime
    # route ends the night there, even while trains are still 15+ min apart
    # (owner, Nov 26: the uptown 3 kept the late-night pill on its 9:05, which
    # runs the full route on a Sunday morning's spacing).
    routes = Counter((t[4], t[5]) for t in trips_at_penn if len(t) > 5 and 10 * 60 <= t[0] < 19 * 60)
    if routes:
        usual = routes.most_common(1)[0][0]
        # (Only where the night really runs another route: the first usual-route
        # trip that follows a trip on a different one. A line on its usual
        # route all night, like the 1, keeps the spacing rule.)
        seq = sorted((t[0], (t[4], t[5])) for t in trips_at_penn if len(t) > 5 and t[0] < 12 * 60)
        day_first = next((m for (pm, pr), (m, r) in zip(seq, seq[1:]) if m >= 3 * 60 and r == usual and pr != usual), None)
        if day_first is not None and day_first < to:
            to = day_first
    # The night runs on into the small hours, which the timetable may list as
    # early-morning times (01:29) rather than 25:29: join them on, up to 'to'.
    if not evening:
        return None
    night = evening + [t + 1440 for t in morning if evening[-1] < t + 1440 < to + 1440]
    # The night starts with the first evening train after the last run of
    # three gaps in a row closer than NIGHT_HEADWAY (the same rule as the
    # morning, mirrored; owner, Dec 7: "I want the morning and the night to
    # follow the same rules"): one close pair later on doesn't undo it.
    frm = None
    close = [i for i in range(1, len(night)) if night[i] - night[i - 1] < NIGHT_HEADWAY]
    run_end = next((i for i in reversed(close) if all(j in close for j in range(i - RUN + 1, i + 1)) and i - RUN + 1 >= 1), None)
    start = (run_end + 1) if run_end is not None else (close[-1] + 1 if close else 1)
    if start < len(night) and night[start] - night[start - 1] >= NIGHT_HEADWAY:
        frm = night[start] % 1440 if night[start] >= 1440 else night[start]
    if frm is None or 6 * 60 < frm < 19 * 60 or not morning:
        return None
    # Every scheduled late-night trip, by its live-feed id (the PATH method:
    # each live train is matched to its own scheduled trip, so a late-running
    # night train keeps its pill and an early day train never gets one).
    frm_x = frm if frm >= 12 * 60 else frm + 1440
    near = []
    for t in trips_at_penn:
        x = t[0] if t[0] >= 12 * 60 else t[0] + 1440   # evening-continuous minutes
        night_train = (x >= frm_x) and (t[0] >= 12 * 60 or t[0] < to)
        if night_train and t[3]:
            near.append(t[3])
    return {'from': frm, 'to': to, 'trips': sorted(set(near))}


def official_nights(at_penn, prefer=frozenset()):
    """One official first and last late-night train per line, direction and
    day (owner, Dec 5 and 7: "I want to have a train be the official end to
    the service on every line"; "the morning and the night to follow the same
    rules"). The rule runs once, at the line's reference station (the hub
    station most of its trips pass); every other station takes the same trips
    as late-night trains, so the pill turns on and off on the same train all
    along the line. A trip that doesn't pass the reference station (a branch,
    a short run) goes by that station's own rule.
    prefer: for every station's tables (docs/stations/), the hub stations
    still give the reference where the line has one, so a station's board
    and a hub's board turn the pill on and off on the same trains."""
    by_line = defaultdict(dict)
    for (station, line, d, day), ts in at_penn.items():
        if not night_gap(ts):
            by_line[(line, d, day)][station] = ts
    out = {}
    ev = lambda m: m if m >= 12 * 60 else m + 1440  # evening-continuous minutes
    for (line, d, day), st_ts in by_line.items():
        codes = {s: {t[3] for t in ts if t[3]} for s, ts in st_ts.items()}
        ref = max(st_ts, key=lambda s: (s in prefer, len(codes[s]), s))
        w_ref = night_window(st_ts[ref])
        if not w_ref:
            for s, ts in st_ts.items():
                w = night_window(ts)
                if w:
                    out[(s, line, d, day)] = w
            continue
        night_ref = set(w_ref['trips'])
        at_ref = {t[3]: t[0] for t in st_ts[ref] if t[3]}
        first = min((c for c in night_ref if c in at_ref), key=lambda c: ev(at_ref[c]), default=None)
        dawn = min((c for c, m in at_ref.items() if m == w_ref['to']), default=None)
        for s, ts in st_ts.items():
            own = night_window(ts) or {'from': w_ref['from'], 'to': w_ref['to'], 'trips': []}
            own_night = set(own['trips'])
            trips = sorted({t[3] for t in ts if t[3] and (t[3] in night_ref if t[3] in at_ref else t[3] in own_night)})
            if not trips:
                continue
            here = {t[3]: t[0] for t in ts if t[3]}
            frm = here[first] % 1440 if first in here else own['from']
            to = here[dawn] if dawn in here else own['to']
            out[(s, line, d, day)] = {'from': frm, 'to': to, 'trips': trips}
    return out


def trips_at(calls, trips, trip_line, day_of, local_next, stations):
    """Every timetable trip's call at these stations, by station, line,
    direction and day: [(minutes there, minutes it set off, express from
    there?, its live-feed code, first stop, last stop)], and the last stops of
    those trips: (line, direction) -> stop -> trips."""
    at = defaultdict(list)
    ends = defaultdict(lambda: defaultdict(int))
    for tid, cs in calls.items():
        names = [c[1] for c in cs]
        day = day_of.get(trips[tid]['service_id'])
        if not day:
            continue
        for i, c in enumerate(cs):
            # (Any trip with a stop left: the shuttle makes just one more.)
            if c[1] in stations and i + 1 < len(cs):
                ln = local_next.get(f'{c[1]}|{c[2]}', set())
                express = bool(ln) and not any(n in ln for n in names[i + 1:i + 4])
                # The trip's id in the MTA's live feed starts with its scheduled
                # start in hundredths of a minute ("033750_1..N03R"); the
                # timetable's trip id carries the same number.
                code = re.search(r'_(\d{6})_', tid)
                ends[(trip_line[tid], c[2])][names[-1]] += 1
                at[(c[1], trip_line[tid], c[2], day)].append((minutes(c[3]), minutes(cs[0][3]), express, code.group(1) if code else '', names[0], names[-1]))
    return at, ends


def station_tables(at, prefer=frozenset()):
    """From trips_at, by station: the late-night switches (switches), breaks
    (nightGaps) and official late-night trains (night), the days a line runs
    there at all or express (runDays, expressDays), each trip's time there
    (subway-times.json) and each line's usual section (usual)."""
    switches, gaps, nights = {}, {}, {}
    for (station, line, d, day), w in official_nights(at, prefer).items():
        nights.setdefault(station, {}).setdefault(line, {}).setdefault(d, {})[day] = w
    for (station, line, d, day), ts in at.items():
        sw = switch_times(ts)
        if sw:
            switches.setdefault(station, {}).setdefault(line, {}).setdefault(d, {})[day] = sw
        gap = night_gap(ts)
        if gap:
            # The section it's shown in: how the line usually runs from Penn.
            express = sum(t[2] for t in ts) * 2 > len(ts)
            gap.update(svc='express' if express else 'local')
            gaps.setdefault(station, {}).setdefault(line, {}).setdefault(d, {})[day] = gap
    # The days a line runs here at all (runDays) and runs express (expressDays),
    # for the lines above that skip a day: the W on weekends, the 5's Bronx
    # express. A day missing from nightGaps or switches can mean "no trains"
    # or "no break"; these say which, so a Friday night reads "No W trains
    # until Mon 7:42 AM" (Dec 12: it said "until 7:42 AM", Monday's time).
    all_days = {'weekday', 'saturday', 'sunday'}
    runs_on, express_on = defaultdict(set), defaultdict(set)
    for (station, line, d, day), ts in at.items():
        runs_on[(station, line, d)].add(day)
        if any(t[2] for t in ts):
            express_on[(station, line, d)].add(day)
    run_days, express_days = {}, {}
    for (station, line, d), days in runs_on.items():
        if days != all_days and d in gaps.get(station, {}).get(line, {}):
            run_days.setdefault(station, {}).setdefault(line, {})[d] = sorted(days)
        ex = express_on.get((station, line, d), set())
        if ex != all_days and d in switches.get(station, {}).get(line, {}):
            express_days.setdefault(station, {}).setdefault(line, {})[d] = sorted(ex)
    # Each scheduled trip's time at Penn, by its live-feed id, so the board
    # can tell a train running on time from a late one (a delay pill comes
    # off an on-time train). "code:minutes" pairs, minutes after the service
    # day's midnight (past 1440 after midnight).
    times = {}
    for (station, line, d, day), ts in at.items():
        pairs = sorted({(t[3], t[0]) for t in ts if t[3]})
        times.setdefault(station, {}).setdefault(line, {}).setdefault(d, {})[day] = ','.join(f'{c}:{m}' for c, m in pairs)
    # Each line's usual section (express or local), for when a live train
    # has too few stops left to tell.
    usual = defaultdict(lambda: [0, 0])
    for (station, line, d, day), ts in at.items():
        if day == 'weekday':
            u = usual[f'{station}|{line}|{d}']
            u[0] += sum(1 for t in ts if t[2])
            u[1] += len(ts)
    return {'switches': switches, 'nightGaps': gaps, 'night': nights, 'runDays': run_days, 'expressDays': express_days, 'times': times,
            'usual': {k: 'express' if e * 2 > n else 'local' for k, (e, n) in sorted(usual.items())}}


def write_station_tables(calls, trips, trip_line, day_of, version):
    """docs/stations/<station>.json for every station that isn't on a hub's
    board (owner, Dec 15: a board for any station, from Where to): the same
    tables the hubs' stations have in subway-data.json, subway-rules.json and
    subway-times.json, under the same keys, for station.html to add to them.
    A station's late-night trains follow the same reference station as the
    hubs' (official_nights prefer), so they match the boards along the line."""
    every = {c[1] for cs in calls.values() for c in cs}
    local_next = local_next_rules(calls, trips, day_of, every)
    at, _ = trips_at(calls, trips, trip_line, day_of, {k: set(v) for k, v in local_next.items()}, every)
    t = station_tables(at, HUB_STATIONS)
    out_dir = OUT.with_name('stations')
    out_dir.mkdir(exist_ok=True)
    for old in out_dir.glob('*.json'):
        old.unlink()
    served = {k[0] for k in at}
    own = lambda d, s: {s: d[s]} if s in d else {}
    for s in sorted(served - HUB_STATIONS):
        doc = {'version': version, 'station': s,
               'switches': own(t['switches'], s), 'nightGaps': own(t['nightGaps'], s), 'night': own(t['night'], s),
               'runDays': own(t['runDays'], s), 'expressDays': own(t['expressDays'], s), 'times': own(t['times'], s),
               'localNext': {k: v for k, v in local_next.items() if k.split('|')[0] == s},
               'usual': {k: v for k, v in t['usual'].items() if k.split('|')[0] == s}}
        (out_dir / f'{s}.json').write_text(json.dumps(doc, separators=(',', ':')))
    size = sum(f.stat().st_size for f in out_dir.glob('*.json'))
    print(f'Wrote {out_dir}: {len(served - HUB_STATIONS)} stations, {size // 1024} KB')


def rows(z, name):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))


def line_of(route_id):
    # Express variants (6X, 7X, FX) are drawn as their line (the realtime feed
    # reports them that way too); shuttles keep their own ids (GS, FS, H).
    return route_id[:-1] if len(route_id) == 2 and route_id.endswith('X') and route_id != 'SI' else route_id


def line_orders(calls, trip_line):
    """Each line's stations in running order: its busiest stopping pattern
    (southbound; northbound trips turned round), then each other pattern's
    stations slotted in beside their neighbours (branches, express stops,
    short turns)."""
    counts = defaultdict(lambda: defaultdict(int))  # line -> pattern -> trips
    for tid, cs in calls.items():
        line = trip_line.get(tid)
        if not line or not cs:
            continue
        seq = [c[1] for c in sorted(cs)]
        if cs[0][2] == 'N':
            seq.reverse()
        counts[line][tuple(seq)] += 1
    out = {}
    for line, pats in counts.items():
        ranked = sorted(pats.items(), key=lambda kv: (-kv[1], -len(kv[0])))
        order = list(ranked[0][0])
        total = sum(pats.values())
        rare = []
        for pat, n in ranked[1:]:
            known = [i for i, s in enumerate(pat) if s in order]
            # (A handful of trips on a one-off detour: their stations go at
            # the end, not between two stations the line always serves.)
            if n < total * 0.02:
                rare += [s for s in pat if s not in order and s not in rare]
                continue
            if not known:
                rare += [s for s in pat if s not in order and s not in rare]
                continue
            # Stations before the first known one go just before it; any
            # other new station goes just after the one before it.
            first = known[0]
            at = order.index(pat[first])
            for s in reversed(pat[:first]):
                if s not in order:
                    order.insert(at, s)
            for i in range(first + 1, len(pat)):
                if pat[i] not in order:
                    order.insert(order.index(pat[i - 1]) + 1, pat[i])
        out[line] = order + [s for s in rare if s not in order]
    return out


def main(zip_path):
    z = zipfile.ZipFile(zip_path)
    info = next(rows(z, 'feed_info.txt'))

    stops, parent = {}, {}
    for s in rows(z, 'stops.txt'):
        if s['location_type'] == '1':
            stops[s['stop_id']] = [s['stop_name'], round(float(s['stop_lat']), 6), round(float(s['stop_lon']), 6)]
        parent[s['stop_id']] = s['parent_station'] or s['stop_id']

    routes = {}
    for r in rows(z, 'routes.txt'):
        line = line_of(r['route_id'])
        if line in routes:
            continue
        routes[line] = {
            'label': r['route_short_name'] if r['route_short_name'] not in ('SIR',) else 'SIR',
            'color': '#' + (r['route_color'] or '808183').upper(),
            'text': '#' + (r['route_text_color'] or 'FFFFFF').upper(),
        }

    day_of = {}
    for c in rows(z, 'calendar.txt'):
        if c['saturday'] == '1' and c['monday'] == '0':
            day_of[c['service_id']] = 'saturday'
        elif c['sunday'] == '1' and c['monday'] == '0':
            day_of[c['service_id']] = 'sunday'
        elif c['monday'] == '1':
            day_of[c['service_id']] = 'weekday'
    trips = {t['trip_id']: t for t in rows(z, 'trips.txt')}
    trip_line = {tid: line_of(t['route_id']) for tid, t in trips.items()}
    normal = defaultdict(set)
    calls = defaultdict(list)  # trip -> [(seq, station, direction, departure)]
    for st in rows(z, 'stop_times.txt'):
        line = trip_line.get(st['trip_id'])
        if line:
            station = parent.get(st['stop_id'], st['stop_id'].rstrip('NS'))
            normal[line].add(station)
            calls[st['trip_id']].append((int(st['stop_sequence']), station, st['stop_id'][-1], st['departure_time']))

    for cs in calls.values():
        cs.sort()
    rules = service_rules(calls, trips, trip_line, day_of)
    rules['afterVenue'] = after_venue(calls, trip_line)
    rules['regularRuns'] = regular_runs(calls, trips, trip_line, day_of, rules['afterVenue'])
    local_next = {k: set(v) for k, v in rules['localNext'].items()}
    # Late-night switches at Penn, per station, line, direction and day.
    at_penn, ends = trips_at(calls, trips, trip_line, day_of, local_next, HUB_STATIONS)
    tables = station_tables(at_penn)
    switches, gaps, nights = tables['switches'], tables['nightGaps'], tables['night']
    run_days, express_days, times = tables['runDays'], tables['expressDays'], tables['times']
    # Each line's stations in the order its trains run, so "the station before"
    # and "the station after" mean what they say (owner, Dec 4: sorted by stop
    # id, the D's 125 St and 59 St came first, and its map lost the stretch
    # between them).
    order = line_orders(calls, trip_line)
    for line, r in routes.items():
        seq = [s for s in order.get(line, []) if s in normal[line]]
        r['normal'] = seq + sorted(normal[line] - set(seq))

    shape_line = {}
    for t in trips.values():
        shape_line.setdefault(t['shape_id'], line_of(t['route_id']))
    shape_hours = defaultdict(Counter)
    for tid, cs in calls.items():
        if cs:
            shape_hours[trips[tid]['shape_id']][int(cs[0][3].split(':')[0])] += 1
    shapes, use = line_shapes(z, shape_line, shape_hours)
    SHAPES_OUT.write_text(json.dumps({'version': info.get('feed_version', ''), 'lines': shapes, 'use': use}, separators=(',', ':')))
    print(f'Wrote {SHAPES_OUT}: {sum(len(v) for v in shapes.values())} track paths, {SHAPES_OUT.stat().st_size // 1024} KB')

    # Each line's main last stops from Penn, by direction: those at least 10%
    # of its trips from Penn end at (the A downtown: Far Rockaway and Lefferts
    # Blvd). The board shows a line's trains to these on one row, named by the
    # next train's last stop. Any other last stop (a short trip when the
    # schedule changes over, the weekday rush-hour A to Rockaway Park, or a
    # service change like A to Chambers St) gets a row of its own.
    terminals = {}
    for (line, d), counts in ends.items():
        total = sum(counts.values())
        main = {k for k, n in counts.items() if n >= 0.1 * total} | set(SHARE_ROW.get((line, d), []))
        terminals.setdefault(line, {})[d] = sorted(main & set(counts))
    rules['usual'] = tables['usual']
    RULES_OUT = OUT.with_name('subway-rules.json')
    RULES_OUT.write_text(json.dumps(rules, separators=(',', ':')))
    print(f'Wrote {RULES_OUT}: local-only next stops {rules["localNext"]}, diamond lines {sorted(rules["diamond"])}')
    TIMES_OUT = OUT.with_name('subway-times.json')
    TIMES_OUT.write_text(json.dumps({'version': info.get('feed_version', ''), 'penn': times}, separators=(',', ':')))
    print(f'Wrote {TIMES_OUT}: {TIMES_OUT.stat().st_size // 1024} KB')
    doc = {'version': info.get('feed_version', ''), 'routes': routes, 'stops': stops, 'switches': switches, 'nightGaps': gaps, 'night': nights, 'terminals': terminals,
           'runDays': run_days, 'expressDays': express_days}
    OUT.write_text(json.dumps(doc, separators=(',', ':')))
    print(f'Wrote {OUT}: {len(routes)} lines, {len(stops)} stations, {OUT.stat().st_size // 1024} KB')
    for station, ls in nights.items():
        for line, ds in sorted(ls.items()):
            for d, days in sorted(ds.items()):
                fmt = lambda m: f'{m // 60 % 24}:{m % 60:02}'
                print(f'Late-night {line} {d} at {station}:', ', '.join(f'{k} {fmt(w["from"])}-{fmt(w["to"])}' for k, w in sorted(days.items())))
    for station, ls in gaps.items():
        for line, ds in ls.items():
            for d, days in ds.items():
                print(f'No {line} {d} from {station} late nights:', {k: (v['after'], v['until']) for k, v in days.items()})
    print(f'Late-night switches: {sum(len(d) for ls in switches.values() for l in ls.values() for d in l.values())} line/direction/day combinations')
    write_station_tables(calls, trips, trip_line, day_of, info.get('feed_version', ''))


if __name__ == '__main__':
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
