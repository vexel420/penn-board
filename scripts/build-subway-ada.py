#!/usr/bin/env python3
"""Build docs/subway-ada.json: which subway stations are step-free, from the
MTA's "Subway Stations" open data (data.ny.gov, 39hk-dx4f), for step-free
mode on the boards (owner, Dec 12: "step-free mode, using the MTA ENE data").

{"source": ..., "stations": {GTFS stop id: 0 | 1 | [2, northbound, southbound, notes]}}

0: not step-free; 1: step-free both ways; 2: one way only (the MTA's own
note, "Manhattan-bound only"), with 1/0 for each direction. Live elevator
outages come from the MTA's feed in the browser (board/notices.js).

The MTA lists each station of a complex on its own: at 14 St-Union Sq the
L and N Q R W are step-free and the 4 5 6 aren't (its elevator list agrees:
none reaches the 4 5 6), and Mets-Willets Point (ramps, open for events) is 0.

    python3 scripts/build-subway-ada.py
"""
import json, urllib.request
from pathlib import Path

URL = 'https://data.ny.gov/resource/39hk-dx4f.json?$limit=5000'
OUT = Path(__file__).resolve().parent.parent / 'docs' / 'subway-ada.json'


def main():
    with urllib.request.urlopen(urllib.request.Request(URL, headers={'User-Agent': 'penn-board'}), timeout=60) as r:
        rows = json.load(r)
    out = {}
    for x in rows:
        sid, ada = x.get('gtfs_stop_id'), str(x.get('ada', ''))
        if not sid or ada not in ('0', '1', '2'):
            continue
        if ada == '2':
            note = str(x.get('ada_notes') or '').strip()
            out[sid] = [2, int(x.get('ada_northbound') == '1'), int(x.get('ada_southbound') == '1'), '' if note.lower() == 'nan' else note]
        else:
            out[sid] = int(ada)
    if len(out) < 400:
        raise SystemExit(f'Only {len(out)} stations: not writing')
    doc = {'source': 'MTA Subway Stations, data.ny.gov (39hk-dx4f)', 'stations': dict(sorted(out.items()))}
    OUT.write_text(json.dumps(doc, separators=(',', ':')))
    n = sum(1 for v in out.values() if v == 1)
    print(f'Wrote {OUT}: {len(out)} stations, {n} step-free, {sum(1 for v in out.values() if isinstance(v, list))} one way only')


if __name__ == '__main__':
    main()
