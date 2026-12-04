#!/usr/bin/env python3
"""Build docs/bus-hours.json: when each bus on the boards runs, from the MTA's
bus timetables (owner, Dec 4: "Do we have late nite bus services that should
be treated differently like the subway?").

Live MTA Bus Time only lists buses that are coming. At 3 AM a route that
stops for the night just shows nothing, the same as a route with a gap in
the live data. The timetable tells them apart: the board says "No buses
until 5:12 AM" (and puts the row at the bottom) when the next scheduled bus
at that stop is an hour or more away.

    python3 scripts/build-bus-hours.py gtfs_m.zip [gtfs_bx.zip gtfs_q.zip gtfs_b.zip gtfs_busco.zip ...]

Every bus stop in docs/hub.js (scripts/hubs.py), each route at it, for a
weekday, a Saturday and a Sunday (the next of each from today): the first and
last departure and every gap of half an hour or more between two departures
(so the board knows the next bus exactly whenever the wait could be long), in
minutes after that day's midnight (past 1440 for buses after midnight that
belong to that day's schedule, as in the MTA's files).
"""
import csv, io, json, sys, zipfile
from collections import defaultdict
from datetime import datetime, timedelta, timezone
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / 'docs'
OUT = DOCS / 'bus-hours.json'
sys.path.insert(0, str(Path(__file__).resolve().parent))
from hubs import hubs  # noqa: E402

GAP = 30  # gaps this long are kept: the board then knows the next bus exactly


def rows(z, name):
    with z.open(name) as f:
        yield from csv.DictReader(io.TextIOWrapper(f, encoding='utf-8-sig'))


def mins(t):
    h, m, s = map(int, t.strip().split(':'))
    return h * 60 + m + (1 if s >= 30 else 0)


def sample_days():
    """The next Wednesday, Saturday and Sunday (New York, roughly), as
    YYYYMMDD: a plain weekday rather than a Monday or Friday holiday."""
    today = (datetime.now(timezone.utc) - timedelta(hours=5)).date()
    out = {}
    for name, wd in (('weekday', 2), ('saturday', 5), ('sunday', 6)):
        d = today + timedelta(days=1)
        while d.weekday() != wd:
            d += timedelta(days=1)
        out[name] = d.strftime('%Y%m%d')
    return out


def active(z, days):
    """service_id -> the day types (of `days`) it runs on."""
    wd = {'weekday': 'wednesday', 'saturday': 'saturday', 'sunday': 'sunday'}
    on = defaultdict(set)
    for c in rows(z, 'calendar.txt'):
        for name, date in days.items():
            if c[wd[name]] == '1' and c['start_date'] <= date <= c['end_date']:
                on[c['service_id']].add(name)
    if 'calendar_dates.txt' in z.namelist():
        for c in rows(z, 'calendar_dates.txt'):
            for name, date in days.items():
                if c['date'] == date:
                    (on[c['service_id']].add if c['exception_type'] == '1' else on[c['service_id']].discard)(name)
    return on


def main(zips):
    want = defaultdict(set)  # stop -> routes (upper case)
    for h in hubs().values():
        for stop, lines in h['busStops'].items():
            want[stop].update(l.upper() for l in lines)
    days = sample_days()
    deps = defaultdict(lambda: defaultdict(list))  # 'stop|route' -> day -> [minutes]
    seen = set()
    for path in zips:
        z = zipfile.ZipFile(path)
        on = active(z, days)
        route = {r['route_id']: r['route_short_name'].upper() for r in rows(z, 'routes.txt')}
        trips = {}
        for t in rows(z, 'trips.txt'):
            r = route.get(t['route_id'], '')
            if on.get(t['service_id']) and any(r in ls for ls in want.values()):
                trips[t['trip_id']] = (r, on[t['service_id']])
        if not trips:
            continue
        for st in rows(z, 'stop_times.txt'):
            stop = st['stop_id']
            if stop not in want:
                continue
            tr = trips.get(st['trip_id'])
            if not tr or tr[0] not in want[stop] or st.get('pickup_type') == '1':
                continue
            seen.add(f'{stop}|{tr[0]}')
            for d in tr[1]:
                deps[f'{stop}|{tr[0]}'][d].append(mins(st['departure_time']))
    out = {}
    for stop, lines in sorted(want.items()):
        for line in sorted(lines):
            k = f'{stop}|{line}'
            if k not in seen:
                print(f'  {k}: not in the timetables given', file=sys.stderr)
                continue
            out[k] = {}
            for d in days:
                ts = sorted(set(deps[k].get(d, [])))
                if not ts:
                    out[k][d] = None  # no buses that day
                    continue
                gaps = [[a, b] for a, b in zip(ts, ts[1:]) if b - a >= GAP]
                out[k][d] = {'f': ts[0], 'l': ts[-1], 'g': gaps}
    OUT.write_text(json.dumps({'built': datetime.now(timezone.utc).strftime('%Y-%m-%d'), 'days': days, 'gap': GAP, 'stops': out}, separators=(',', ':')))
    print(f'Wrote {OUT}: {len(out)} stop/route pairs, {OUT.stat().st_size // 1024 + 1} KB')
    fmt = lambda m: f'{(m // 60) % 24}:{m % 60:02d}'
    for k, v in out.items():
        w = v.get('weekday')
        if not w:
            print(f'  {k}: no weekday buses')
            continue
        night = w['l'] < 1440 + w['f'] - GAP or any(a % 1440 < 360 or b % 1440 < 360 for a, b in w['g'])
        gaps = ', '.join(f'{fmt(a)}-{fmt(b)}' for a, b in w['g'])
        print(f'  {k}: weekday {fmt(w["f"])} to {fmt(w["l"])}{" (no buses " + gaps + ")" if gaps else ""}{"" if night else " (all night)"}')


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    main(sys.argv[1:])
