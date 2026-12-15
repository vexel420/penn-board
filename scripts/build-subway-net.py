#!/usr/bin/env python3
"""Build docs/subway-net.json: the subway and the Staten Island Railway as one
network, for Where to (owner, Dec 15, "Mockups to decide" item 7: "For 1 yes
let's build it the search can be next to the airport, show fastest and
cheapest, no airports should remain its own thing").

From the MTA's subway timetable (gtfs_subway.zip):
  - pats: each line's stopping patterns, one per line, direction and list of
    stops: [route, dir, "A02 A03 …", [minutes between stops …],
    {"weekday": [trains leaving the first stop in each hour, 0 to 27], …}].
    Hours 24 to 27 are the timetable's own after-midnight times (a weekday
    train at 25:10 runs at 1:10 AM the next day). The app adds the trains of
    all of a line's patterns that make the same trip, so a trunk served by two
    branches counts both.
  - chg: the MTA's minimum time to change trains within a station, where it
    isn't the usual 3 minutes; xfer: changes between stations of a complex
    (Times Sq to 42 St-Port Authority, 5 min), from transfers.txt.
From the MTA's station list (data.ny.gov 39hk-dx4f, as build-subway-ada.py):
  - st: each station's borough and complex, to tell apart the eight 86 Sts.
    If the list can't be read, the last copy's are kept.

Rebuilt weekly with the other timetables (.github/workflows/rebuild-data.yml).

    python3 scripts/build-subway-net.py gtfs_subway.zip
"""
import csv, datetime, io, json, statistics, sys, urllib.request, zipfile
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'docs' / 'subway-net.json'
STATIONS = 'https://data.ny.gov/resource/39hk-dx4f.json?$limit=5000'
HOURS = 28
BORO = {'M': 'M', 'Bx': 'Bx', 'Bk': 'Bk', 'Q': 'Q', 'SI': 'SI'}


def main(path):
    z = zipfile.ZipFile(path)
    rd = lambda n: csv.DictReader(io.TextIOWrapper(z.open(n), 'utf-8-sig'))
    days = {}
    for c in rd('calendar.txt'):
        if c['monday'] == '1':
            days[c['service_id']] = 'weekday'
        elif c['saturday'] == '1':
            days[c['service_id']] = 'saturday'
        elif c['sunday'] == '1':
            days[c['service_id']] = 'sunday'
    trips = {}
    for t in rd('trips.txt'):
        d = days.get(t['service_id'])
        if d:
            # The express runs (6X, 7X, FX) are the same line to a rider.
            trips[t['trip_id']] = (t['route_id'][:-1] if t['route_id'] in ('6X', '7X', 'FX') else t['route_id'], d)
    calls = defaultdict(list)
    for r in rd('stop_times.txt'):
        if r['trip_id'] not in trips:
            continue
        h, m, s = map(int, (r['departure_time'] or r['arrival_time']).split(':'))
        sid = r['stop_id']
        calls[r['trip_id']].append((int(r['stop_sequence']), sid[:-1] if sid[-1] in 'NS' else sid, sid[-1] if sid[-1] in 'NS' else '', h * 60 + m + s / 60))
    pats = {}
    for tid, cs in calls.items():
        cs.sort()
        if len(cs) < 2:
            continue
        route, day = trips[tid]
        key = (route, cs[0][2], tuple(c[1] for c in cs))
        p = pats.setdefault(key, {'runs': [], 'week': 0, 'count': {}})
        p['runs'].append([c[3] for c in cs])
        p['week'] += 5 if day == 'weekday' else 1
        hour = int(cs[0][3] // 60)
        if hour < HOURS:
            p['count'].setdefault(day, [0] * HOURS)[hour] += 1
    out = []
    for (route, d, stops), p in sorted(pats.items()):
        # Fewer than 10 trains a week (a weekday trip runs 5 times): yard moves
        # and one-off runs, nobody's way to go. Rush-hour patterns stay: the
        # J/Z skip-stop, the Staten Island Railway's expresses, the A from
        # Rockaway Park.
        if p['week'] < 10:
            continue
        segs = [round(max(0.5, statistics.median(r[i + 1] - r[i] for r in p['runs'])), 1) for i in range(len(stops) - 1)]
        out.append([route, d, ' '.join(stops), segs, {k: v for k, v in sorted(p['count'].items())}])
    chg, xfer = {}, defaultdict(list)
    for r in rd('transfers.txt'):
        a, b, m = r['from_stop_id'], r['to_stop_id'], round(int(r['min_transfer_time'] or 0) / 60, 1)
        if a == b:
            if m != 3:
                chg[a] = m
        else:
            xfer[a].append([b, m])
    st = stations()
    if st is None and OUT.exists():
        st = json.loads(OUT.read_text()).get('st', {})
        print('station list unreadable: kept the last copy', file=sys.stderr)
    net = {'v': 1, 'built': datetime.date.today().isoformat(), 'hours': HOURS, 'pats': out, 'chg': chg,
           'xfer': {k: sorted(v) for k, v in sorted(xfer.items())}, 'st': st or {}}
    s = json.dumps(net, separators=(',', ':'))
    old = OUT.read_text() if OUT.exists() else ''
    if old and json.loads(old).get('pats') == json.loads(s)['pats'] and json.loads(old).get('xfer') == net['xfer'] and json.loads(old).get('st') == net['st'] and json.loads(old).get('chg') == chg:
        print('No changes.')
        return
    OUT.write_text(s)
    print(f'Wrote {OUT}: {len(out)} patterns, {len(st or {})} stations, {len(s) // 1024} KB')


def stations():
    """{gtfs stop id: [borough, complex id]} from the MTA's station list, or None."""
    try:
        with urllib.request.urlopen(urllib.request.Request(STATIONS, headers={'User-Agent': 'penn-board data build'}), timeout=60) as r:
            rows = json.load(r)
    except Exception as e:
        print(f'stations: {e}', file=sys.stderr)
        return None
    out = {}
    for x in rows:
        sid, boro, cx = x.get('gtfs_stop_id'), BORO.get(x.get('borough', '')), x.get('complex_id')
        if sid and boro and cx:
            out[sid] = [boro, int(cx) if str(cx).isdigit() else cx]
    return out if len(out) > 400 else None


if __name__ == '__main__':
    main(sys.argv[1])
