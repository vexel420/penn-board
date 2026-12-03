#!/usr/bin/env python3
"""Build docs/subway-entrances.json: every subway entrance from the MTA's
"Subway Entrances and Exits" open data (data.ny.gov, i9wp-a4ja), for the
board's maps (owner, Nov 24: show where the entrances are, like Google Maps).

{stop id: [[lat, lon, type, way], ...]}, stop ids as in the MTA's GTFS.
type: S stairs, E elevator, X escalator, R ramp, D door/other; way: B entry
and exit, X exit only, N entry only.

The MTA files each entrance under one station of its complex (Times Sq's are
all under the 1 2 3, none under the 7; owner, Dec 3: "some stations do not show
entrances"). A station with none of its own gets its complex's (from the MTA's
"Subway Stations" open data, 39hk-dx4f, which gives each station's complex).

    python3 scripts/build-subway-entrances.py
"""
import json, urllib.request
from collections import defaultdict
from pathlib import Path

URL = 'https://data.ny.gov/resource/i9wp-a4ja.json?$limit=5000'
STATIONS = 'https://data.ny.gov/resource/39hk-dx4f.json?$limit=5000'
OUT = Path(__file__).resolve().parent.parent / 'docs' / 'subway-entrances.json'
TYPES = {'stair': 'S', 'elevator': 'E', 'escalator': 'X', 'ramp': 'R'}

rows = json.load(urllib.request.urlopen(URL, timeout=60))
out = defaultdict(list)
by_complex = defaultdict(list)
for r in rows:
    try:
        la, lo = round(float(r['entrance_latitude']), 6), round(float(r['entrance_longitude']), 6)
    except (KeyError, ValueError):
        continue
    t = TYPES.get(str(r.get('entrance_type', '')).lower(), 'D')
    entry, exit_ = r.get('entry_allowed') == 'YES', r.get('exit_allowed') == 'YES'
    way = 'B' if entry and exit_ else 'X' if exit_ else 'N'
    e = [la, lo, t, way]
    if e not in out[r['gtfs_stop_id']]:
        out[r['gtfs_stop_id']].append(e)
    if r.get('complex_id') and e not in by_complex[r['complex_id']]:
        by_complex[r['complex_id']].append(e)
stations = json.load(urllib.request.urlopen(STATIONS, timeout=60))
filled = []
for st in stations:
    sid, cx = st.get('gtfs_stop_id'), st.get('complex_id')
    if sid and not out.get(sid) and by_complex.get(cx):
        out[sid] = list(by_complex[cx])
        filled.append(sid)
missing = sorted(st['gtfs_stop_id'] for st in stations if st.get('gtfs_stop_id') and not out.get(st['gtfs_stop_id']))
print(f'From the complex: {len(filled)} stations ({" ".join(sorted(filled))}); still none: {len(missing)} {" ".join(missing)}')
OUT.write_text(json.dumps(out, separators=(',', ':')))
print(f'Wrote {OUT} ({OUT.stat().st_size // 1024} KB): {sum(map(len, out.values()))} entrances at {len(out)} stations')
