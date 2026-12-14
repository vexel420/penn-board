#!/usr/bin/env python3
"""Health check for everything the boards depend on (owner, Dec 1: hear about
a broken source before riders do).

Checks the live sources (the relay's NJ Transit, PATH, MTA Bus Time and
alerts endpoints, MTA TrainTime, Amtraker, the MTA subway feeds), how far
ahead each timetable file in docs/ reaches, and when the weekly data rebuild
last succeeded. Writes a Markdown report and prints the number of problems.

    python3 scripts/health-check.py [report.md]

The GitHub workflow (.github/workflows/health-check.yml) runs it four times a
day and opens, updates or closes the "health-check" issue.
"""
import datetime as dt
import json
import os
import sys
import urllib.request
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / 'docs'
UA = {'User-Agent': 'penn-board health check'}
NY = dt.timezone(dt.timedelta(hours=-5))  # close enough for "days ahead"


def relay():
    text = (DOCS / 'config.js').read_text()
    return text.split("PENN_RELAY = '")[1].split("'")[0]


def get(url, headers=None, timeout=30):
    req = urllib.request.Request(url, headers={**UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.status, r.read()


def get_json(url, headers=None):
    status, body = get(url, headers)
    return json.loads(body)


TT = {'accept-version': '3.0'}


def live_checks():
    R = relay()
    checks = [
        ('NJ Transit trains at Penn (relay /njt)', lambda: 'ITEMS' in get_json(f'{R}/njt') or 'no ITEMS in the answer'),
        ('PATH live times (relay /path)', lambda: any(x.get('consideredStation') == '33S' for x in get_json(f'{R}/path').get('results', [])) or '33 St missing from PATH\'s answer'),
        ('NJ Transit buses at Port Authority (relay /njt-bus-pabt)', lambda: 'DVTrip' in get_json(f'{R}/njt-bus-pabt') or 'no DVTrip in the answer'),
        ('MTA Bus Time (relay /mta-bus-stop)', lambda: 'buses' in get_json(f'{R}/mta-bus-stop?stop=401851') or 'no buses list in the answer'),
        ('Subway alerts (relay /alerts/subway)', lambda: get(f'{R}/alerts/subway')[0] == 200 or 'not 200'),
        ('LIRR and Metro-North alerts (relay /alerts/lirr, /alerts/mnr)', lambda: get(f'{R}/alerts/lirr')[0] == 200 and get(f'{R}/alerts/mnr')[0] == 200 or 'not 200'),
        ('Event warnings (relay /events)', lambda: get(f'{R}/events')[0] == 200 or 'not 200'),
        ('LIRR at Penn (TrainTime /arrivals/NYK)', lambda: isinstance(get_json('https://backend-unified.mylirr.org/arrivals/NYK', TT).get('arrivals'), list) or 'no arrivals list'),
        ('Metro-North at Grand Central (TrainTime /arrivals/0NY)', lambda: isinstance(get_json('https://backend-unified.mylirr.org/arrivals/0NY', TT).get('arrivals'), list) or 'no arrivals list'),
        ('Amtrak (Amtraker)', lambda: len(get_json('https://api-v3.amtraker.com/v3/trains')) > 0 or 'empty answer'),
        # The sports schedules behind the event warnings (scripts/build-events.py,
        # daily). A source that fails keeps its last copy there, so the workflow
        # still succeeds: these say when one has stopped answering (owner, Dec 6).
        ('Sports schedules: MLB (Mets, Yankees)', lambda: 'dates' in get_json('https://statsapi.mlb.com/api/v1/schedule?sportId=1&teamId=121') or 'no dates in the answer'),
        ('Sports schedules: ESPN (Knicks, Nets, Liberty, St. John\'s, Giants, Jets)', lambda: 'events' in get_json('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/ny/schedule?seasontype=2') or 'no events in the answer'),
        ('Sports schedules: NHL (Rangers, Islanders)', lambda: 'games' in get_json('https://api-web.nhle.com/v1/club-schedule-season/NYR/now') or 'no games in the answer'),
        ('Subway times (MTA feed, 1 2 3 4 5 6 7 S)', lambda: len(get('https://api-endpoint.mta.info/Dataservice/mtagtfsfeeds/nyct%2Fgtfs')[1]) > 1000 or 'feed nearly empty'),
    ]
    problems, ok = [], []
    for name, fn in checks:
        try:
            r = fn()
            (ok if r is True else problems).append(name if r is True else f'{name}: {r}')
        except Exception as e:  # noqa: BLE001 - any failure is the finding
            problems.append(f'{name}: {type(e).__name__}: {str(e)[:160]}')
    return problems, ok


def data_checks(today):
    """Each timetable file must reach far enough ahead (the weekly rebuild extends them)."""
    problems, ok = [], []

    def ahead(name, last, need_days):
        if not last:
            problems.append(f'{name}: no dates in the file')
            return
        d = dt.datetime.strptime(last, '%Y%m%d').date()
        left = (d - today).days
        if left < need_days:
            problems.append(f'{name}: runs out {d:%a %b %-d} ({left} day(s) left; wanted {need_days}+)')
        else:
            ok.append(f'{name}: through {d:%b %-d}')

    def last_key(f, key):
        data = json.loads((DOCS / f).read_text())
        ks = sorted((data.get(key) or {}).keys())
        return ks[-1] if ks else None

    ahead('LIRR timetable (lirr-timetable.json)', last_key('lirr-timetable.json', 'dates'), 7)
    ahead('Metro-North timetable (mnr-timetable.json)', last_key('mnr-timetable.json', 'dates'), 7)
    ahead('NJ Transit timetable (njt-timetable.json)', last_key('njt-timetable.json', 'dates'), 7)
    ahead('Port Authority bus departures (pabt-departures.json)', last_key('pabt-departures.json', 'days'), 5)
    ahead('Ferries at WTC (ferry-data.json)', (last_key('ferry-data.json', 'days') or '').replace('-', '') or None, 7)
    # The Staten Island Ferry (NYC DOT's timetable, a whole feed at a time): a month's warning.
    sif = json.loads((DOCS / 'siferry-data.json').read_text())
    ahead('Staten Island Ferry (siferry-data.json)', ((sif.get('source') or {}).get('validUntil') or '').replace('-', '') or None, 30)
    # Light rail (built daily by light-rail.yml): NJ Transit's file reaches only a
    # few days ahead, so two days left is the warning.
    lr = DOCS / 'lightrail-data.json'
    ahead('Light rail times (lightrail-data.json)', json.loads(lr.read_text()).get('to') if lr.exists() else None, 2)
    swf = json.loads((DOCS / 'swf.json').read_text())
    ahead('Stewart trains (swf.json)', sorted(((swf.get('mnr') or {}).get('dates') or {}).keys())[-1:][0] if (swf.get('mnr') or {}).get('dates') else None, 7)
    # Rebuilt by hand (not public): warn a month ahead.
    ahead('Newark Airport Express (ewr-express.json, rebuilt by hand)', json.loads((DOCS / 'ewr-express.json').read_text()).get('until'), 30)
    return problems, ok


def workflow_check(file, name, days):
    """A scheduled workflow last succeeded within `days` days."""
    token, repo = os.environ.get('GITHUB_TOKEN'), os.environ.get('GITHUB_REPOSITORY')
    if not token or not repo:
        return [], [f'{name}: not checked (no GitHub token here)']
    try:
        runs = get_json(f'https://api.github.com/repos/{repo}/actions/workflows/{file}/runs?status=success&per_page=1',
                        {'Authorization': f'Bearer {token}', 'Accept': 'application/vnd.github+json'}).get('workflow_runs', [])
    except Exception as e:  # noqa: BLE001
        return [f'{name}: could not ask GitHub ({type(e).__name__})'], []
    if not runs:
        return [f'{name}: no successful run found'], []
    when = dt.datetime.fromisoformat(runs[0]['updated_at'].replace('Z', '+00:00'))
    age = (dt.datetime.now(dt.timezone.utc) - when).days
    if age > days:
        return [f'{name}: last success {age} days ago ({when:%b %-d})'], []
    return [], [f'{name}: last success {when:%b %-d}']


def rebuild_check():
    """The weekly data rebuild (rebuild-data.yml) succeeded in the last 9 days,
    and the daily events refresh (events.yml) and light rail times
    (light-rail.yml) in the last 2."""
    p1, o1 = workflow_check('rebuild-data.yml', 'Weekly rebuild', 9)
    p2, o2 = workflow_check('events.yml', 'Daily events refresh', 2)
    p3, o3 = workflow_check('light-rail.yml', 'Daily light rail times', 2)
    return p1 + p2 + p3, o1 + o2 + o3


def main(out):
    today = dt.datetime.now(NY).date()
    p1, o1 = live_checks()
    p2, o2 = data_checks(today)
    p3, o3 = rebuild_check()
    problems, ok = p1 + p2 + p3, o1 + o2 + o3
    stamp = dt.datetime.now(NY).strftime('%a %b %-d, %-I:%M %p')
    lines = [f'Health check, {stamp} (New York, approx.)', '']
    if problems:
        lines += ['**Problems**', ''] + [f'- {p}' for p in problems] + ['']
    lines += ['<details><summary>Working</summary>', ''] + [f'- {o}' for o in ok] + ['', '</details>', '',
              'Not checked here: the Cloudflare API token on the cloud environment (it expires; see HANDOFF.md) and the NJ Transit login (a Worker secret; the NJ Transit checks above fail if it stops working).']
    Path(out).write_text('\n'.join(lines) + '\n')
    print('\n'.join(lines))
    gh_out = os.environ.get('GITHUB_OUTPUT')
    if gh_out:
        with open(gh_out, 'a') as f:
            f.write(f'problems={len(problems)}\n')
    return len(problems)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else 'health-report.md')
