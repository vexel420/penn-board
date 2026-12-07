// Part of the board engine (was docs/app.js; split Dec 1, owner: "make changes safer").
// Buses near the hub, the bus map, crowding polls.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// ---------- buses at the hub (owner, Nov 25: every board lists its nearby buses) ----------
// Live MTA Bus Time at the stops around the station (stop codes from the MTA's
// Manhattan bus timetable), through the relay.
const HUB_BUS_STOPS = HUB.busStops; // docs/hub.js
const hubBuses = new Map();
function loadHubBuses() {
  if (!window.PENN_RELAY) return;
  // (Once per stop: an express pickup can share a pole with local buses.)
  Promise.all([...new Set(HUB_BUS_STOPS.map((b) => b.stop))].map((stop) => fetch(`${window.PENN_RELAY}/mta-bus-stop?stop=${stop}`, { cache: 'no-store' })
    .then((r) => (r.ok ? r.json() : null)).then((d) => { if (d) hubBuses.set(stop, d.buses || []); }).catch(() => {}))).then(() => renderHubBuses()); // (called by name: the scroll gate wraps it later, in boot.js)
}
// When each route runs at each stop (owner, Dec 4: "Do we have late nite bus
// services that should be treated differently like the subway?"): the MTA's
// timetable, docs/bus-hours.json (scripts/build-bus-hours.py). Bus Time only
// lists buses already on the road, so a route stopped for the night shows
// nothing, like one with a gap in the live data; the timetable tells them apart.
let busHours = null;
fetch('bus-hours.json').then((r) => (r.ok ? r.json() : null)).then((d) => { busHours = d; if (hubBuses.size) renderHubBuses(); }).catch(() => {});
// The next scheduled bus of a route at a stop, in minutes after today's
// midnight (New York), when it may be a long wait: { at }. { soon: true }
// when one is due within the half hour; null when there's no timetable.
function busNextScheduled(stop, ln) {
  const h = busHours && busHours.stops[`${stop}|${String(ln).toUpperCase()}`];
  if (!h) return null;
  const now = nyNow();
  let at = Infinity;
  // Yesterday's buses after midnight, today's, then the next day with any
  // (express buses that run weekdays only: Monday's first, on a Saturday).
  for (let off = -1; off <= 7; off++) {
    const s = h[subSched(nyNow(off))];
    if (!s) continue;
    const x = now.mins - off * 1440; // now, in that day's timetable minutes
    if (x > s.l) continue;
    if (x < s.f) { at = Math.min(at, s.f + off * 1440); if (off >= 1) break; continue; }
    const g = s.g.find(([a, b]) => x >= a && x < b);
    if (!g) return { soon: true };
    at = Math.min(at, g[1] + off * 1440);
  }
  return isFinite(at) ? { at } : null;
}
// "5:38 AM"; "tomorrow 2:10 PM" or "Mon 2:10 PM" when it's half a day or more away.
const NY_WD = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'short' });
function busUntilText(at, nowMins) {
  if (at - nowMins < 12 * 60) return fmtClock(at);
  if (at < 2 * 1440) return `tomorrow ${fmtClock(at)}`;
  return `${NY_WD.format(new Date(Date.now() + (at - nowMins) * 60000))} ${fmtClock(at)}`;
}
// Rows stay in hub.js order, stop by stop (owner, Nov 25: buses stay put
// rather than reorder by which comes next), except that routes with nothing
// coming go to the bottom (owner, Dec 4: "move them to the bottom of the list
// so arriving bus info is at the top"). Each row has its next times, or the
// timetable's next bus, or "none due soon". The route badge opens the MTA's
// page for that route (schedule and route map) in a new tab; "Map of the stops"
// shows where each stop is.
const busRouteUrl = (ln) => `https://www.mta.info/schedules/bus/${encodeURIComponent(String(ln).toLowerCase())}`;
const EXPRESS_BUS = /^(SIM|BXM|QM|BM|X)\d/i;
const busBadge = (ln) => `<a class="bus-pl${EXPRESS_BUS.test(ln) ? ' exp' : ''}" href="${busRouteUrl(ln)}" target="_blank" rel="noopener" title="${esc(ln)} route map and schedule (MTA, opens in a new tab)">${esc(ln.replace('-SBS', ''))}${/SBS/.test(ln) ? '<small>SBS</small>' : ''}</a>`;
function renderHubBuses() {
  const el = $('hub-buses');
  if (!el) return;
  if (!hubBuses.size) { setHTML(el, `<p class="empty">${window.PENN_RELAY ? 'Loading buses…' : 'Bus times aren’t available here.'}</p>`); return; }
  const t = Date.now();
  const mins = (times) => times.map((x, i) => { const m = Math.max(0, Math.round((x - t / 1000) / 60)); return i === 0 ? (m < 1 ? '<b class="now">now</b>' : `<b>${m}</b> min`) : String(m); }).join(', ');
  const nowMins = nyNow().mins;
  // (Bus Time writes "BXM2" or "BxM2"; an express stop counts only buses
  // going the way that picks up there.)
  const mine = (b, ln) => (x) => String(x.line).toUpperCase() === ln.toUpperCase() && (!b.dir || x.dir == null || String(x.dir) === b.dir);
  const rows = HUB_BUS_STOPS.flatMap((b) => b.lines.map((ln) => {
    const times = (hubBuses.get(b.stop) || []).filter((x) => mine(b, ln)(x) && x.at && Date.parse(x.at) >= t - 30000 && Date.parse(x.at) <= t + 90 * 60000)
      .map((x) => Date.parse(x.at) / 1000).sort((a, c) => a - c).slice(0, 3);
    // Nothing live: the timetable's next bus. An hour or more away, the route
    // isn't running ("No buses until 5:38 AM", as the subway says late nights).
    const sched = times.length ? null : busNextScheduled(b.stop, ln);
    const wait = sched && sched.at != null ? sched.at - nowMins : null;
    const rank = times.length ? 0 : wait != null && wait >= 60 ? 2 : 1;
    const when = times.length ? mins(times)
      : wait != null && wait >= 60 ? `<span class="sb-dim bus-off">No buses until ${busUntilText(sched.at, nowMins)}</span>`
      : wait != null ? `<span class="sb-dim">next ${fmtClock(sched.at)}<small>timetable</small></span>`
      : `<span class="sb-dim">${hubBuses.has(b.stop) ? 'none due soon' : 'no live times'}</span>`;
    // The MTA's alerts for this route in effect now: a pill that opens to them, like the subway's (owner, Nov 26).
    const nowS = t / 1000;
    const ns = busAlerts.filter((a) => a.start <= nowS && a.mine.includes(ln)).map((a) => ({ id: `bus-${a.id}`, text: a.head, desc: a.desc, periods: [[a.start, a.end]] }));
    const chg = ns.length ? pills(dropPill(`bus|${b.stop}|${ln}`, 'Service change', 'warn', ns)) : '';
    // How full the next bus is, when Bus Time says it's filling up (owner, Nov 30).
    const nextBus = (hubBuses.get(b.stop) || []).filter((x) => mine(b, ln)(x) && x.at && Date.parse(x.at) >= t - 30000).sort((x, y) => Date.parse(x.at) - Date.parse(y.at))[0];
    const cr = nextBus && Date.parse(nextBus.at) - t <= 20 * 60000 ? mtaBusCrowd(nextBus) : null;
    const crowd = cr ? `<div class="pills">${crowdPill(cr)}</div>` : '';
    // Express buses: where the route goes (the Staten Island routes share a stop).
    const name = (b.to && b.to[ln]) || b.label;
    return { rank, express: !!b.express, wait: times.length ? 0 : wait ?? 1e9, html: `<div class="sline${rank ? ' bus-quiet' : ''}">${busBadge(ln)}<span class="sdest"><span class="dname">${esc(name)}</span> <small>${esc(b.where)}</small>${chg}${crowd}</span><span class="smins">${when}</span></div>` };
  }));
  // The Newark Airport Express from a pickup within a walk (owner, Nov 30):
  // Coach USA's scheduled times, and where to board. Only the nearest pickup:
  // it's one bus calling at Grand Central, Bryant Park and Port Authority in
  // turn, so three rows were the same bus three times (owner, Dec 4: "Why is
  // this listed 3 times?"). The map of the stops still shows every pickup.
  if (typeof ewrNearHub === 'function') {
    if (typeof loadEwrExpress === 'function') loadEwrExpress();
    const midnight = t / 1000 - nyNow().mins * 60 - ((t / 1000) % 60);
    for (const [k, x] of ewrNearHub().slice(0, 1)) {
      const next = ewrTimes(k, nyNow().mins, 3);
      const when = next.length ? next.map(({ m }, i) => { const mm = Math.max(0, Math.round(m - nyNow().mins)); return i === 0 && mm < 60 ? (mm < 1 ? '<b class="now">now</b>' : `<b>${mm}</b> min`) : clock(midnight + m * 60).hm; }).join(', ') : '<span class="sb-dim">none today</span>';
      // (Next one an hour or more away: with the routes not running, at the bottom.)
      const rank = !next.length || next[0].m - nyNow().mins >= 60 ? 2 : 0;
      rows.push({ rank, html: `<div class="sline ewr-line${rank ? ' bus-quiet' : ''}"><span class="bus-pl ewr-pl" title="Newark Airport Express (Coach USA)">EWR</span><span class="sdest"><span class="dname">Newark Airport Express</span> <small>${esc(x.name)}${x.side ? `, ${esc(x.side)} side` : ''} · scheduled</small>${ewrWhereBtn(k)}</span><span class="smins">${when}</span></div>` });
    }
  }
  // Coming now at the top, nothing due next, not running at the bottom (a stable sort: hub.js order within each).
  rows.sort((a, c) => a.rank - c.rank);
  // Express buses under their own heading, after the local ones (owner, Dec 4:
  // "basically the same as NJT busses": commuter buses, a fare of their own).
  // (The express routes that aren't running: the one that starts soonest first.)
  const exp = rows.filter((r) => r.express).sort((a, c) => a.rank - c.rank || (a.rank === 2 ? a.wait - c.wait : 0)), local = rows.filter((r) => !r.express);
  const expHtml = exp.length ? `<h3 class="bus-sub-h">Express buses</h3><section class="stn exp-buses">${exp.map((r) => r.html).join('')}</section>` : '';
  // The MTA's alerts for these routes, folded under one line; the rows they touch say "Service change".
  const al = busAlerts.length ? `<details class="bus-al-all" data-k="bal-all"><summary>${busAlerts.length} MTA alert${busAlerts.length > 1 ? 's' : ''} for these buses</summary>${busAlertsHtml()}</details>` : '';
  setKeepOpen(el, `${al}<section class="stn">${local.map((r) => r.html).join('')}</section>${expHtml}<button type="button" class="al-map bus-map-btn" data-busmap>Map of the stops</button>`);
}
// The stops on a map, each labeled with its routes and direction.
async function openBusMap() {
  changeOpen = { id: 'busmap', view: 1 };
  $('chg-kind').textContent = `Buses at ${HUB.short}`;
  $('chg-h').textContent = 'Where the bus stops are';
  $('chg-top').innerHTML = '<p class="cm-sum">Tap a stop below to zoom in to it on the map. Tap a route for the MTA’s route map and schedule (opens in a new tab).</p>';
  if (typeof loadEwrExpress === 'function') await loadEwrExpress();
  const ewrLis = (typeof ewrNearHub === 'function' ? ewrNearHub() : []).map(([k, x]) => `<li class="cm-stn"><div class="opt-h"><span class="bus-num ewr-num">✈</span><b>Newark Airport Express</b></div><span class="cm-dir">${esc(x.name)}${x.side ? `, ${esc(x.side)} side` : ''} (Coach USA)${ewrWhereBtn(k)}</span></li>`).join('');
  $('chg-below').innerHTML = `<ul class="cm-stns">${ewrLis}${HUB_BUS_STOPS.map((b, i) => `<li class="cm-stn bus-stop-li" data-busstop="${i}" tabindex="0" role="button" aria-label="Show stop ${i + 1} on the map"><div class="opt-h"><span class="bus-num">${i + 1}</span>${b.lines.map(busBadge).join(' ')}</div><span class="cm-dir">${esc(b.label)}, ${esc(b.where)}</span></li>`).join('')}</ul>`;
  openSheet();
  const box = $('chg-map');
  box.hidden = false;
  try {
    const Lf = await loadLeaflet();
    if (!changeOpen || changeOpen.id !== 'busmap') return;
    if (changeMap) changeMap.remove();
    changeMap = Lf.map(box, nycMap({ zoomSnap: 0.25, scrollWheelZoom: false }));
    Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, className: 'cm-tiles', attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Stops: MTA' }).addTo(changeMap);
    Lf.marker(HUB.ll, { interactive: false, icon: Lf.divIcon({ className: '', iconSize: [0, 0], html: '<div class="hub-star" aria-label="This station">★</div>' }) }).addTo(changeMap);
    // Numbered dots (the routes are in the list below); stops on the same
    // corner are nudged apart so every number shows.
    const placed = [];
    busMarkers = [];
    HUB_BUS_STOPS.forEach((b, i) => {
      let [la, lo] = b.ll;
      while (placed.some(([a, c]) => Math.abs(a - la) < 0.00012 && Math.abs(c - lo) < 0.00016)) lo += 0.00018;
      placed.push([la, lo]);
      busMarkers[i] = Lf.marker([la, lo], { title: `${i + 1}: ${b.lines.join(', ')}, ${b.label}`, icon: Lf.divIcon({ className: '', iconSize: [0, 0], html: `<div class="bus-dot">${i + 1}</div>` }) })
        .bindPopup(`<b>${i + 1}. ${b.lines.map(esc).join(', ')}</b><br>${esc(b.label)}<br>${esc(b.where)}`).addTo(changeMap);
      busMarkers[i].on('click', () => markBusStop(i));
    });
    // The Newark Airport Express pickups within a walk (owner, Nov 30).
    const ewr = typeof ewrNearHub === 'function' ? ewrNearHub() : [];
    for (const [k, x] of ewr) {
      Lf.marker(x.ll, { title: `Newark Airport Express: ${x.name}`, icon: Lf.divIcon({ className: '', iconSize: [0, 0], html: '<div class="bus-dot ewr-dot">✈</div>' }) })
        .bindPopup(`<b>Newark Airport Express</b><br>${esc(x.name)}${x.side ? `, ${esc(x.side)} side` : ''}<br><button type="button" class="al-map" data-ewrmap="${esc(k)}">Times and directions</button>`).addTo(changeMap);
    }
    const ctl = Lf.control({ position: 'topright' });
    ctl.onAdd = () => { const d = Lf.DomUtil.create('div'); d.innerHTML = '<button type="button" class="bus-all" data-busall hidden>Show all stops</button>'; Lf.DomEvent.disableClickPropagation(d); return d; };
    ctl.addTo(changeMap);
    busAllBounds = Lf.latLngBounds([HUB.ll, ...HUB_BUS_STOPS.map((b) => b.ll), ...ewr.map(([, x]) => x.ll)]).pad(0.2);
    changeMap.fitBounds(busAllBounds);
  } catch { box.hidden = true; }
}
// Tapping a stop in the list (owner, Nov 25) zooms the map in to it.
let busMarkers = [], busAllBounds = null;
function markBusStop(i) {
  document.querySelectorAll('#chg-below [data-busstop]').forEach((li) => li.classList.toggle('on', +li.dataset.busstop === i));
  document.querySelectorAll('#chg-map .bus-dot').forEach((d) => d.classList.toggle('on', d.textContent === String(i + 1)));
  busMarkers.forEach((m, j) => m && m.setZIndexOffset(j === i ? 1000 : 0));
  const all = document.querySelector('[data-busall]'); if (all) all.hidden = i < 0;
}
function zoomBusStop(i) {
  const m = busMarkers[i];
  if (!changeMap || !m) return;
  markBusStop(i);
  $('chg-map').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  changeMap.flyTo(m.getLatLng(), 18.5, { duration: 0.6 });
  changeMap.once('moveend', () => m.openPopup());
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-busmap]')) openBusMap();
  if (e.target.closest('[data-busall]')) { changeMap && changeMap.closePopup(); markBusStop(-1); if (changeMap && busAllBounds) changeMap.flyToBounds(busAllBounds, { duration: 0.6 }); }
  const li = e.target.closest('[data-busstop]');
  if (li && !e.target.closest('a')) zoomBusStop(+li.dataset.busstop);
});
document.addEventListener('keydown', (e) => { const li = e.target.closest && e.target.closest('[data-busstop]'); if (li && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); zoomBusStop(+li.dataset.busstop); } });
loadHubBuses();
setInterval(loadHubBuses, 60000);
loadTrainLoads();
setInterval(loadTrainLoads, 60000);
// ?debug=crowd (owner, Nov 30: "see what data we get"): every crowding reading
// the board has right now, raw, source by source, refreshed every 15 s. Tap
// the panel's header to fold it.
(function crowdDebug() {
  if (!/debug=crowd/.test(location.search)) return;
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:6px;right:6px;bottom:6px;z-index:9999;max-height:45vh;overflow:auto;background:rgba(0,0,0,.9);color:#9f9;font:11px/1.35 monospace;padding:6px 8px;border-radius:6px;white-space:pre-wrap';
  document.body.appendChild(box);
  let folded = false;
  box.addEventListener('click', () => { folded = !folded; draw(); });
  const cnt = (arr) => { const m = {}; for (const x of arr) m[x] = (m[x] || 0) + 1; return Object.entries(m).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'; };
  const hm2 = (s) => clock(s).hm;
  function draw() {
    const out = [`crowd debug (tap to ${folded ? 'open' : 'fold'}) ${new Date().toLocaleTimeString('en-US', { timeZone: 'America/New_York' })}`];
    if (!folded) {
      const rows = (board && board.departures) || [];
      const nb = rows.filter((r) => r.carrier === 'njtbus');
      if (nb.length) {
        out.push(`\nNJ TRANSIT BUSES (${nb.length}): ${cnt(nb.map((r) => r.load || 'none'))}`);
        for (const r of nb.filter((x) => x.load && !/no data|N\/A/i.test(x.load)).slice(0, 12)) out.push(`  ${r.plate} ${hm2(r.leaves ?? r.time)} ${r.status} load ${r.load} -> ${rowCrowd(r) ? rowCrowd(r).level : 'no pill'}`);
      }
      const tr = rows.filter((r) => r.carrier === 'lirr' || r.carrier === 'mnr');
      if (tr.length) {
        out.push(`\nLIRR / METRO-NORTH (${trainLoads.size} trains running in TrainTime)`);
        for (const r of tr.slice(0, 14)) { const t = trainLoads.get(`${r.carrier}|${trainNo(r.train)}`); out.push(`  ${r.carrier} ${r.train} ${hm2(r.leaves ?? r.time)} trk ${r.track || '-'} ${t ? `occ ${t.occ} here ${t.hubStatus || '-'} cars ${t.cars.map((x) => String(x).replace('_SEATS', '').slice(0, 5)).join(' ')}` : 'not in the train list yet'} -> ${rowCrowd(r) ? rowCrowd(r).level : 'no pill'}`); }
      }
      const nj = rows.filter((r) => r.carrier === 'njt');
      if (nj.length) {
        out.push(`\nNJ TRANSIT TRAINS (${nj.length}): ${nj.filter((r) => r.capacity).length} with capacity data`);
        for (const r of nj.filter((x) => x.capacity).slice(0, 6)) out.push(`  ${r.train} ${JSON.stringify(r.capacity).slice(0, 300)}`);
      }
      const mb = [...hubBuses.entries()].flatMap(([stop, list]) => list.map((b) => ({ stop, ...b })));
      if (mb.length) {
        out.push(`\nMTA BUSES (${mb.length} arrivals): ${cnt(mb.map((b) => (b.cap && b.cap.EstimatedPassengerLoadFactor) || b.occ || 'none'))}`);
        for (const b of mb.filter((x) => x.occ || x.cap).slice(0, 14)) out.push(`  ${b.line} @${b.stop} ${b.at ? hm2(Date.parse(b.at) / 1000) : ''} ${b.occ || '-'}${b.cap ? ` ${b.cap.EstimatedPassengerCount ?? '?'}/${b.cap.EstimatedPassengerCapacity ?? '?'} ${b.cap.EstimatedPassengerLoadFactor || ''}` : ''} -> ${mtaBusCrowd(b) ? mtaBusCrowd(b).level : 'no pill'}`);
      }
    }
    box.textContent = out.join('\n');
  }
  draw(); setInterval(draw, 15000);
})();
setInterval(() => renderHubBuses(), 10000);

