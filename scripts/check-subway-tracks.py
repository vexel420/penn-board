#!/usr/bin/env python3
"""Check the MTA's track numbers against the stops trains make (owner, Dec 4:
"I want to make sure express and local tracks are not being mixed up").

The board files each subway train under Express or Local by the track the MTA
sends it along (docs/feeds.js trackKind): lettered lines number their local
tracks 1 and 2 and express 3 and 4 (A1, D4), numbered lines 1 and 4 local,
2 and 3 express. This reads the MTA's live feeds and, at every station where
both kinds of track are in use, checks that the train on the local track
makes the stops the express skips and never the other way round, before
the two meet again. Run it when adding a hub; a station that breaks the
pattern goes in TRACKS_UNLIKE_THE_REST in docs/feeds.js.

    python3 scripts/check-subway-tracks.py

Dec 4, 7 AM: 19,908 pairs agree; one station doesn't (125 St on Lexington Av, 621).
Dec 4, noon: Flushing–Main St (701), the 7's last stop, added too: a local
left from the middle track (trains start from any track at a terminal).
"""
import collections, re, sys, urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from hubs import hub_stations  # noqa: E402

FEEDS = ['gtfs', 'gtfs-ace', 'gtfs-bdfm', 'gtfs-g', 'gtfs-jz', 'gtfs-nqrw', 'gtfs-l', 'gtfs-si']


def varint(b, i):
    r = s = 0
    while True:
        x = b[i]
        i += 1
        r |= (x & 0x7f) << s
        s += 7
        if x < 0x80:
            return r, i


def fields(b):
    i, out = 0, []
    while i < len(b):
        key, i = varint(b, i)
        f, w = key >> 3, key & 7
        if w == 0:
            v, i = varint(b, i)
        elif w == 2:
            n, i = varint(b, i)
            v, i = b[i:i + n], i + n
        elif w == 1:
            v, i = b[i:i + 8], i + 8
        elif w == 5:
            v, i = b[i:i + 4], i + 4
        else:
            raise ValueError(f'wire type {w}')
        out.append((f, v))
    return out


def trips(buf):
    """(route, [(stop id, track)]) for each trip in a GTFS-realtime feed."""
    for f, ent in fields(buf):
        for g, tu in (fields(ent) if f == 2 else []):
            if g != 3:
                continue
            route, stops = '', []
            for h, v in fields(tu):
                if h == 1:
                    route = next((x.decode() for k, x in fields(v) if k == 5), '')
                elif h == 2:
                    sid, track = '', {}
                    for k, x in fields(v):
                        if k == 4:
                            sid = x.decode()
                        elif k == 1001:  # NYCT extension: 1 scheduled track, 2 actual track
                            track = {a: y.decode() for a, y in fields(x)}
                    stops.append((sid, track.get(2) or track.get(1)))
            yield route, stops


def kind(track):
    m = re.fullmatch(r'([A-Z]?)([1-4])', track or '')
    if not m:
        return None
    n = int(m.group(2))
    return ('local' if n <= 2 else 'express') if m.group(1) else ('local' if n in (1, 4) else 'express')


def main():
    at = collections.defaultdict(list)  # stop id with direction -> [(track, route, stations after)]
    for name in FEEDS:
        url = f'https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2F{name}'
        with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'penn-board track check'}), timeout=60) as r:
            buf = r.read()
        for route, stops in trips(buf):
            ids = [s for s, _ in stops]
            for i, (sid, track) in enumerate(stops[:-1]):
                if track:
                    at[sid].append((track, route, [x[:-1] for x in ids[i + 1:]]))
    agree, disagree = 0, collections.Counter()
    for sid, rows in at.items():
        if {kind(t) for t, _, _ in rows} - {None} != {'local', 'express'}:
            continue
        for lt, lr, ls in rows:
            if kind(lt) != 'local':
                continue
            for et, er, es in rows:
                if kind(et) != 'express':
                    continue
                # The first station both reach, soon (not lines that part and meet far off).
                meet = next((c for c in es if c in ls), None)
                if not meet or es.index(meet) > 4 or ls.index(meet) > 8:
                    continue
                lb, eb = ls[:ls.index(meet)], es[:es.index(meet)]
                if any(x not in lb for x in eb):
                    disagree[sid[:-1]] += 1
                elif len(lb) > len(eb):
                    agree += 1
    print(f'Pairs where the local-track train makes the stops the express skips: {agree}')
    print(f'Stations where an express-track train stops where the local-track one doesn\'t: {dict(disagree) or "none"}')
    hubs = set(hub_stations())
    bad = sorted(s for s in disagree if s in hubs)
    print('Hub stations:', f'MIXED UP at {bad}' if bad else 'all follow the pattern')
    # What each hub platform's tracks carry right now.
    for sid in sorted(k for k in at if k[:-1] in hubs):
        c = collections.Counter((t, r) for t, r, _ in at[sid])
        print(f'  {sid}: ' + ', '.join(f'{t} {kind(t) or "?"} {r}x{n}' for (t, r), n in sorted(c.items())))
    sys.exit(1 if bad else 0)


if __name__ == '__main__':
    main()
