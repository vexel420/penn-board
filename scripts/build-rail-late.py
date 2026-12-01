#!/usr/bin/env python3
"""Build docs/rail-late.json: how often each LIRR and Metro-North train
leaving Penn or Grand Central has arrived late lately (owner, Dec 1: history
now, not after a week of the relay's own recordings).

From the MTA's open data on data.ny.gov (updated daily, about a week behind):
  LIRR Delay Verification        https://data.ny.gov/d/wkbk-y3dt
  Metro-North Delay Verification https://data.ny.gov/d/crxu-7hda
Each lists every train that was late (6+ minutes at its destination),
cancelled, partly cancelled, terminated or replaced by buses, by date and
train number. On-time trains aren't listed, so a train's days are counted from
the calendar: every weekday (or Saturday, or Sunday) in the window it would
have run, holidays left out (they run other schedules).

{"built": "...", "through": {"lirr": "YYYY-MM-DD", "mnr": "..."}, "window": 28,
 "days": {"lirr": {"wk": 20, "sa": 4, "su": 4}, "mnr": {...}},
 "trains": {"nyp|lirr|1980|wk": [late days, cancelled days, median minutes late], ...}}

    python3 scripts/build-rail-late.py
"""
import datetime as dt
import json
import statistics
import urllib.parse
import urllib.request
from collections import defaultdict
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'docs' / 'rail-late.json'
WINDOW = 28
SOURCES = {
    'lirr': ('wkbk-y3dt', {'NY Penn Station': 'nyp', 'Grand Central': 'gct'}),
    'mnr': ('crxu-7hda', {'Grand Central Terminal': 'gct'}),
}
# Days the railroads run holiday (weekend-like) schedules: not counted.
HOLIDAYS = {'2026-01-01', '2026-05-25', '2026-07-03', '2026-07-04', '2026-09-07', '2026-11-26', '2026-12-25',
            '2027-01-01', '2027-05-31', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24', '2027-12-25'}


def soda(dataset, params):
    url = f'https://data.ny.gov/resource/{dataset}.json?' + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={'User-Agent': 'penn-board data build'})
    with urllib.request.urlopen(req, timeout=60) as r:
        return json.load(r)


def day_type(d):
    return 'sa' if d.weekday() == 5 else 'su' if d.weekday() == 6 else 'wk'


def main():
    out = {'built': dt.datetime.now(dt.timezone.utc).strftime('%Y-%m-%dT%H:%MZ'), 'window': WINDOW, 'through': {}, 'days': {}, 'trains': {},
           'source': 'MTA LIRR and Metro-North Delay Verification, data.ny.gov'}
    for rr, (dataset, hubs) in SOURCES.items():
        last = soda(dataset, {'$select': 'max(service_date) as last'})[0]['last'][:10]
        end = dt.date.fromisoformat(last)
        start = end - dt.timedelta(days=WINDOW - 1)
        stations = ', '.join(f"'{s}'" for s in hubs)
        rows = soda(dataset, {'$where': f"service_date >= '{start}' AND service_date <= '{end}' AND depart_station in ({stations})", '$limit': 50000})
        days = defaultdict(int)
        for k in range(WINDOW):
            d = start + dt.timedelta(days=k)
            if d.isoformat() not in HOLIDAYS:
                days[day_type(d)] += 1
        acc = defaultdict(lambda: {'late': [], 'cancel': set()})
        for r in rows:
            d = dt.date.fromisoformat(r['service_date'][:10])
            if d.isoformat() in HOLIDAYS:
                continue
            key = f"{hubs[r['depart_station']]}|{rr}|{str(r['train']).lstrip('0') or '0'}|{day_type(d)}"
            if r.get('status') == 'Late':
                acc[key]['late'].append(int(float(r.get('minutes_late') or 0)))
            else:
                acc[key]['cancel'].add(d)
        for key, a in acc.items():
            out['trains'][key] = [len(a['late']), len(a['cancel']), round(statistics.median(a['late'])) if a['late'] else 0]
        out['through'][rr] = str(end)
        out['days'][rr] = dict(days)
        print(f'{rr}: {len(rows)} rows from {start} to {end}, {len(acc)} trains, days {dict(days)}')
    OUT.write_text(json.dumps(out, separators=(',', ':'), sort_keys=True))
    print(f'Wrote {OUT} ({len(out["trains"])} trains)')


if __name__ == '__main__':
    main()
