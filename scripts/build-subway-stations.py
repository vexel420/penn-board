#!/usr/bin/env python3
"""Build docs/subway-stations.js: every subway and Staten Island Railway
station, for the board of any station (docs/station.html; owner, Dec 15,
route me: "Im envisioning a system where non hub boards can exist if you are
seeking directions").

From the MTA's "Subway Stations" open data (data.ny.gov, 39hk-dx4f), as
build-subway-ada.py reads it: each GTFS stop's name, borough, place, the lines
that stop there in the daytime, the MTA's own words for each direction (as on
its signs: "Manhattan", "Coney Island"; some are only "Northbound"), its
station complex and the name of its line ("Brighton").

    window.SUBWAY_STATIONS = {source, stops: {GTFS stop id: [name, borough,
      lat, lon, "B Q", north words, south words, complex id, line]}}

A script, not JSON: docs/hub.js makes a station's board from it as the page
loads, before anything else runs. The open data calls every shuttle "S" and
the Staten Island Railway "SIR"; the boards call them GS (42 St), FS (Franklin
Av), H (Rockaway Park) and SI.

    python3 scripts/build-subway-stations.py            # from data.ny.gov
    python3 scripts/build-subway-stations.py rows.json  # a saved copy
"""
import json, re, sys, urllib.request
from pathlib import Path

URL = 'https://data.ny.gov/resource/39hk-dx4f.json?$limit=5000'
OUT = Path(__file__).resolve().parent.parent / 'docs' / 'subway-stations.js'
ORDER = ['1', '2', '3', '4', '5', '6', '7', 'A', 'C', 'E', 'B', 'D', 'F', 'M', 'G', 'J', 'Z', 'L', 'N', 'Q', 'R', 'W', 'GS', 'FS', 'H', 'SI']


def line_name(stop, r):
    if r == 'SIR':
        return 'SI'
    if r != 'S':
        return r
    # 42 St (901, 902), Rockaway Park (H04 to H15), Franklin Av (S01 to S04, D26).
    return 'GS' if stop.startswith('9') else 'H' if stop.startswith('H') else 'FS'


def text(v):
    # (The board writes these into its pages as they are: no markup.)
    return ''.join(c for c in str(v or '').strip() if c not in '<>' and c >= ' ')


def main():
    if len(sys.argv) > 1:
        rows = json.loads(Path(sys.argv[1]).read_text())
    else:
        with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'penn-board'}), timeout=60) as r:
            rows = json.load(r)
    out = {}
    for x in rows:
        sid = str(x.get('gtfs_stop_id') or '').strip().upper()
        name = text(x.get('stop_name'))
        try:
            lat, lon = round(float(x['gtfs_latitude']), 6), round(float(x['gtfs_longitude']), 6)
        except (KeyError, TypeError, ValueError):
            continue
        if not re.fullmatch(r'[A-Z0-9]{2,5}', sid) or not name:
            continue
        lines = sorted({line_name(sid, r) for r in str(x.get('daytime_routes') or '').split()} & set(ORDER), key=ORDER.index)
        if not lines:
            continue
        out[sid] = [name, text(x.get('borough')), lat, lon, ' '.join(lines),
                    text(x.get('north_direction_label')), text(x.get('south_direction_label')),
                    text(x.get('complex_id')), text(x.get('line'))]
    if len(out) < 400:
        raise SystemExit(f'Only {len(out)} stations: not writing')
    doc = {'source': 'MTA Subway Stations, data.ny.gov (39hk-dx4f)', 'stops': dict(sorted(out.items()))}
    OUT.write_text('// Every subway and Staten Island Railway station, for the board of any station\n'
                   '// (docs/station.html). Built by scripts/build-subway-stations.py: do not edit.\n'
                   f'window.SUBWAY_STATIONS = {json.dumps(doc, separators=(",", ":"), ensure_ascii=False)};\n')
    print(f'Wrote {OUT}: {len(out)} stations, {len({v[7] for v in out.values()})} complexes')


if __name__ == '__main__':
    main()
