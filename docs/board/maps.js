// Part of the board engine (was docs/app.js; split Dec 1, owner: "make changes safer").
// Maps: reroutes, service changes, entrances, LIRR changes, PATH.
// The parts load in order as classic scripts and share one global scope:
// see docs/board/README.md before moving code between them.

// ---------- reroute map ----------
const LEAFLET = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/';
let leafletLoading = null;
// Maps turned to Manhattan's street grid, like the MTA's subway map: the
// avenues run straight up the screen (owner, Nov 30). Manhattan's grid runs
// about 29° east of true north. leaflet-rotate (GPL-3.0) is loaded from the
// CDN at run time, like Leaflet, and isn't part of this site; if it doesn't
// load, maps are simply north-up as before.
const LEAFLET_ROTATE = 'https://cdn.jsdelivr.net/npm/leaflet-rotate@0.6.2/dist/leaflet-rotate.js';
const NYC_BEARING = -29;
// The plugin needs a view before it can turn, so start over Midtown; each map then fits its own bounds.
const nycMap = (opts) => ({ center: [40.754, -73.984], zoom: 12, ...opts, rotate: true, bearing: NYC_BEARING, rotateControl: false, touchRotate: false, shiftKeyRotate: false, pitchDrag: false, compassBearing: false });
function loadLeaflet() {
  if (window.L && window.L.__rotateTried) return Promise.resolve(window.L);
  if (!leafletLoading) {
    const script = (src) => new Promise((resolve, reject) => {
      const js = document.createElement('script');
      js.src = src; js.onload = resolve; js.onerror = () => reject(new Error(`${src} did not load`));
      document.head.append(js);
    });
    leafletLoading = new Promise((resolve, reject) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet'; css.href = LEAFLET + 'leaflet.min.css';
      document.head.append(css);
      (window.L ? Promise.resolve() : script(LEAFLET + 'leaflet.min.js'))
        .then(() => script(LEAFLET_ROTATE).catch((e) => console.warn('maps stay north-up:', e.message)))
        .then(() => { window.L.__rotateTried = true; resolve(window.L); })
        .catch((e) => { leafletLoading = null; reject(e); });
    });
  }
  return leafletLoading;
}

let rerouteMap = null;
// ---------- Tap a station to zoom in (owner, Dec 1) ----------
// "Click on the station names and have it zoom into the station so you can see
// the station clearly and the entrances and exits … standard on all maps."
// Anything carrying data-zoomll="lat,lon" in a map's dialog (a station's name
// on the map or in a list) flies that map in to street level; a subway station
// (data-stn) also gets its entrances drawn (MTA open data, docs/subway-entrances.json).
const STATION_ZOOM = 17.5;
const zoomAttr = (id) => (subwayData && subwayData.stops[id] ? ` data-zoomll="${subwayData.stops[id][1]},${subwayData.stops[id][2]}" data-stn="${esc(id)}"` : '');
const zoomAt = ([la, lo]) => ` data-zoomll="${la},${lo}"`;
// The stations of a map listed under it, tap one to zoom in (owner, Dec 3: "many
// maps do not have the list of stations under the map to zoom in"). items:
// { name, attr (zoomAttr/zoomAt), tag (small note), cls }; one per name.
function zoomListHtml(items, title = 'Tap a station to zoom in') {
  const seen = new Set();
  const list = items.filter((x) => x && x.attr && !seen.has(x.name) && seen.add(x.name));
  if (!list.length) return '';
  return `<h3 class="cm-h">${title}</h3><ul class="zlist">${list.map((x) => `<li><button type="button" class="zchip${x.cls ? ` ${x.cls}` : ''}"${x.attr}><span>${esc(x.name)}</span>${x.tagHtml ? `<small>${x.tagHtml}</small>` : x.tag ? `<small>${esc(x.tag)}</small>` : ''}</button></li>`).join('')}</ul>`;
}
document.addEventListener('click', (e) => {
  const z = e.target.closest('[data-zoomll]');
  const dlg = z && z.closest('dialog');
  if (!dlg) return;
  const map = dlg.id === 'reroute' ? rerouteMap : changeMap;
  if (!map) return;
  e.preventDefault();
  const [la, lo] = z.dataset.zoomll.split(',').map(Number);
  if (z.dataset.stn && map._entIds) map._entIds.add(z.dataset.stn);
  const box = map.getContainer();
  if (!z.closest('.leaflet-container')) box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  map.flyTo([la, lo], Math.max(map.getZoom(), STATION_ZOOM), { duration: 0.6 });
}, true);
// Entrances for a set of subway stations once zoomed in (ENT_MIN_ZOOM+); a
// station tapped joins the set (map._entIds).
function stationEntrances(map, ids) {
  map._entIds = new Set(ids);
  const layer = L.layerGroup().addTo(map);
  const draw = () => {
    layer.clearLayers();
    const z = map.getZoom();
    if (z < ENT_MIN_ZOOM || !subwayEntrances) return;
    const bnd = map.getBounds().pad(0.2);
    for (const id of map._entIds) for (const en of subwayEntrances[id] || []) if (bnd.contains([en[0], en[1]])) entMarker(en, z).addTo(layer);
  };
  loadSubwayEntrances().then(draw);
  map.on('zoomend moveend', draw);
}
async function openReroute({ route, svc, train }) {
  const l = lineInfo(route);
  const stops = train.stops.filter((id) => subwayData.stops[id]);
  const unusual = new Set(unusualStops(route, train));
  const dest = stationName(stops[stops.length - 1]);
  $('reroute-h').innerHTML = `${bulletHtml(route)}<span>${esc(l.label)} train to ${esc(dest)}</span>`;
  // (The list starts at this board's station, whichever page this is: the
  // heading said "Grand Central" on the Times Sq and Port Authority boards.)
  const listH = document.querySelector('#reroute .rr-list-h');
  if (listH) listH.textContent = `Stops from ${stationName(stops[0]) || HUB.name}`;
  // The line it's borrowing: the one that normally stops at most of the
  // unusual stations (the E to Inwood runs via the A), and where it joins and leaves it.
  const odd = stops.filter((id) => unusual.has(id));
  const via = Object.keys(subwayData.routes).filter((r) => r !== route)
    .map((r) => ({ r, n: odd.filter((id) => subwayData.routes[r].normalSet.has(id)).length }))
    .sort((a, b) => b.n - a.n)[0];
  const viaText = via && via.n >= Math.ceil(odd.length / 2)
    ? (odd.length === 1 || stationName(odd[0]) === stationName(odd[odd.length - 1])
      ? `running via the ${lineInfo(via.r).label} line at ${stationName(odd[0])}`
      : `running via the ${lineInfo(via.r).label} line from ${stationName(odd[0])} to ${stationName(odd[odd.length - 1])}`)
    : 'running on a different route from normal';
  $('reroute-note').textContent = `This ${l.label} train is ${viaText}, ${svc === 'express' ? 'express' : 'local'} from ${stationName(stops[0])}. ` +
    `${unusual.size === 1 ? 'The station in gold is one' : `The ${unusual.size} stations in gold are ones`} the ${l.label} doesn’t usually stop at.`;
  $('reroute-stops').innerHTML = stops.map((id) => unusual.has(id)
    ? `<li class="unusual"><button type="button" class="stn-zoom"${zoomAttr(id)}>${esc(stationName(id))}</button> <small>not usual for the ${esc(l.label)}</small></li>`
    : `<li><button type="button" class="stn-zoom"${zoomAttr(id)}>${esc(stationName(id))}</button></li>`).join('');
  const dialog = $('reroute');
  if (!dialog.open) dialog.showModal();

  const box = $('reroute-map');
  try {
    const L = await loadLeaflet();
    box.classList.remove('unavailable');
    if (rerouteMap) rerouteMap.remove();
    rerouteMap = L.map(box, nycMap({ scrollWheelZoom: false, attributionControl: true }));
    // OpenStreetMap's own tiles (free, with credit), darkened in CSS to suit the board.
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, className: 'rr-tiles',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(rerouteMap);
    const pts = stops.map((id) => [subwayData.stops[id][1], subwayData.stops[id][2]]);
    L.polyline(pts, { color: '#f2ead8', weight: 8, opacity: .35 }).addTo(rerouteMap);
    L.polyline(pts, { color: l.color, weight: 5 }).addTo(rerouteMap);
    stops.forEach((id, i) => {
      const odd = unusual.has(id), end = i === 0 || i === stops.length - 1;
      const m = L.circleMarker(pts[i], {
        radius: odd ? 7 : end ? 7 : 4, weight: odd ? 3 : 2,
        color: odd ? '#e6b751' : '#121d18', fillColor: odd ? '#e6b751' : '#f2ead8', fillOpacity: 1,
      }).addTo(rerouteMap);
      const label = i === 0 ? `${stationName(id)} (you are here)` : stationName(id);
      // Penn and the last stop are always named; the others once zoomed in.
      m.bindTooltip(`<span${zoomAttr(id)}>${esc(label)}</span>`, { permanent: true, interactive: true, direction: 'auto', className: `rr-label${end ? '' : ' rr-mid'}` });
      m.on('click', () => { rerouteMap._entIds.add(id); rerouteMap.flyTo(pts[i], STATION_ZOOM, { duration: 0.6 }); });
    });
    stationEntrances(rerouteMap, []);
    rerouteMap.fitBounds(L.latLngBounds(pts), { padding: [28, 28] });
    const names = () => box.classList.toggle('show-names', rerouteMap.getZoom() >= 14);
    rerouteMap.on('zoomend', names); names();
    setTimeout(() => rerouteMap && rerouteMap.invalidateSize(), 50);
  } catch {
    box.classList.add('unavailable'); // the list of stops still shows
  }
}
$('subway').addEventListener('click', (e) => {
  const b = e.target.closest('[data-reroute]');
  if (!b || !subwayShown[b.dataset.reroute]) return;
  const x = subwayShown[b.dataset.reroute], m = changeFor(x.route);
  if (m) openChange(m.n.id); else openReroute(x);
});
$('reroute-close').addEventListener('click', () => $('reroute').close());
$('reroute').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

// ---------- service-change map ----------
// For an MTA notice that closes or reroutes part of a line, a map in two views:
//   1. the whole line: where it runs (its colour), where it doesn't (grey,
//      dashed), and where it ends and starts again;
//   2. how to get around it, when the MTA's notice says: the lines it suggests
//      (drawn only near the closed part), its shuttle buses, its transfer
//      stations (tap one to zoom in), and the MTA's own wording underneath.
// Nothing is invented: the closed part comes from the stations the notice
// names, the alternatives from its text. What the board can't read from a
// notice simply isn't drawn; the MTA's text is always shown.
const CHANGE_TYPES = /suspend|reroute/i;
const PENN_LL = HUB.ll; // the hub (Penn Station on the Penn board)
const LIVE_DIRECTIONS = HUB.directions;
const directionsTo = ([lat, lon], name) => ({
  // No starting point: the maps app starts from where the person is.
  google: `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=transit`,
  apple: `https://maps.apple.com/?daddr=${lat},${lon}&q=${encodeURIComponent(name)}&dirflg=r`,
});

let subwayShapes = null, subwayShapesUse = null, subwayShapesLoading = null;
function loadSubwayShapes() {
  if (subwayShapes) return Promise.resolve(subwayShapes);
  if (!subwayShapesLoading) {
    subwayShapesLoading = fetch(`subway-shapes.json?v=${encodeURIComponent((subwayData && subwayData.version) || '')}`)
      .then((r) => { if (!r.ok) throw new Error('track shapes did not load'); return r.json(); })
      .then((d) => { subwayShapesUse = d.use || null; return (subwayShapes = d.lines); })
      .catch((e) => { subwayShapesLoading = null; throw e; });
  }
  return subwayShapesLoading;
}

// Which lines call at each station (by the timetable).
let stationLinesCache = null;
function stationLines(id) {
  if (!stationLinesCache) {
    stationLinesCache = new Map();
    for (const [r, info] of Object.entries(subwayData.routes)) for (const s of info.normal) {
      if (!stationLinesCache.has(s)) stationLinesCache.set(s, new Set());
      stationLinesCache.get(s).add(r);
    }
  }
  return stationLinesCache.get(id) || new Set();
}
const LL = (id) => [subwayData.stops[id][1], subwayData.stops[id][2]];
const bulletsIn = (t) => [...new Set([...String(t).matchAll(/\[([A-Z0-9]{1,2})\]/g)].map((m) => m[1].replace(/^([67F])X$/, '$1')))].filter((l) => subwayData.routes[l]); // ("[7X]": the 7's express run)

// A station name as the MTA writes it in a notice -> a station id. Names are
// compared loosely ("Hoyt-Schermerhorn Sts" = "Hoyt–Schermerhorn Sts", and a
// slash is a dash: notices write "3 Av/149 St" and "4 Av/9 St" for 3 Av-149 St
// and 4 Av-9 St; Dec 14 sweep, two delay maps missing their problem spot); when
// several stations share a name (14 St), the one served by the lines the
// notice mentions wins.
const normName = (s) => String(s).toLowerCase().replace(/[‐-―\/-]/g, ' ').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
function findStation(name, prefer = []) {
  const q = normName(name);
  if (!q) return null;
  const all = Object.entries(subwayData.stops);
  let hits = all.filter(([, s]) => normName(s[0]) === q);
  if (!hits.length) hits = all.filter(([, s]) => { const n = normName(s[0]); return n.startsWith(q + ' ') || q.startsWith(n + ' '); });
  if (!hits.length) return null;
  const score = ([id]) => prefer.filter((l) => stationLines(id).has(l)).length;
  hits.sort((a, b) => score(b) - score(a));
  return hits[0][0];
}
// "42 St-Port Authority/Times Sq-42 St" names a station complex: one id per part.
// But a slash can be part of one station's name ("Lexington Av/59 St", and
// "3 Av/149 St" for 3 Av-149 St): a whole name that is a station's is that
// station (Dec 14 sweep: "Lexington Av/59 St" read as Brooklyn's 59 St).
const findStations = (name, prefer) => {
  const q = normName(name);
  if (Object.values(subwayData.stops).some((s) => normName(s[0]) === q)) return [findStation(name, prefer)];
  return [...new Set(String(name).split('/').map((p) => findStation(p, prefer)).filter(Boolean))];
};

// Where a rerouted line runs instead, read from the notice: "[C] runs via the
// [F] from Jay St-MetroTech to 34 St-Herald Sq and via the [D] to 59 St-
// Columbus Circle." -> [{ line: 'F', from, to }, { line: 'D', from, to }]. Only
// the first sentence of each kind is used (the other direction is the same
// route in reverse).
function readVia(desc, route) {
  // "[4] trains run via the [2] from Nevins St to Flatbush Av", "Brooklyn-bound
  // [A][C] trains are running via the [F] from W 4 St to Jay St", "[Q] trains
  // run via the [R] between DeKalb Av and Canal St": headline or details, the
  // first sentence that names the stations.
  // (Also "[F] trains are rerouted in both directions via [C] between Jay
  // St-MetroTech and Euclid Av, the last stop", Dec 5: no "the".)
  const said = new RegExp(`\\[${route}\\][^.]*\\b(?:runs?|running|operates?|operating|travels?|go(?:es)?|(?:are |is )?rerouted(?: in both directions)?)\\s+via (?:the )?\\[`);
  for (const sentence of String(desc || '').split(/\n|(?<=\.)\s+(?=[A-Z\[])/).filter((x) => said.test(x))) {
    const out = [];
    let from = null;
    for (const m of sentence.matchAll(/via (?:the )?\[([A-Z0-9]{1,2})\](?: (?:from|between) (.+?))? (?:to|and) (.+?)(?= and via|,|\.|$)/g)) {
      const line = m[1];
      if (!subwayData.routes[line]) continue;
      const a = m[2] ? findStation(m[2], [line]) : from;
      const b = findStation(m[3], [line]);
      if (a && b) out.push({ line, from: a, to: b });
      from = b;
    }
    if (out.length) return out;
  }
  return [];
}

// The MTA's alternatives, read from the notice's text.
// A station a notice names, for a line: among the line's own stations and the
// notice's affected ones first, a name containing it too ("110 St" is "Cathedral
// Pkwy (110 St)" on the A, not the 6's 110 St in East Harlem: owner, Dec 1, a
// shuttle bus drawn across Manhattan). A match elsewhere only if it's within
// about a kilometre of the line; otherwise none (better no line than a wrong one).
function findStationOn(name, route, near = []) {
  const q = normName(name);
  if (!q) return null;
  const pool = [...new Set([...near, ...((subwayData.routes[route] || {}).normal || [])])].filter((id) => subwayData.stops[id]);
  const nm = (id) => normName(subwayData.stops[id][0]);
  const hit = pool.find((id) => nm(id) === q) || pool.find((id) => ` ${nm(id)} `.includes(` ${q} `));
  if (hit) return hit;
  const any = findStation(name, [route]);
  if (!any) return null;
  const [la, lo] = LL(any);
  return pool.some((id) => { const [a, b] = LL(id); return Math.hypot((a - la) * 111, (b - lo) * 84) < 1.2; }) ? any : null;
}
function readAlternatives(desc, route, near = []) {
  const text = String(desc || '').split(/what.?s happening\?/i)[0].trim();
  const lines = text.split('\n').map((x) => x.trim());
  const transfers = [], buses = [];
  let busList = false, transferList = false;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) { busList = false; transferList = false; continue; }
    if (/^transfer stations:?$|via transfer at:$/i.test(line)) { transferList = true; continue; }
    // Transfer stations: "Name [accessibility icon] (A) | [A][N][Q]", or the
    // name on one line and its lines alone on the next.
    let m = line.match(/^(?:transfer (?:at|between .+? at)\s+)?([^[|]+?)\s*(?:\[accessibility icon\])?\s*(?:\([^)]*\))?\s*\|\s*(.+)$/i);
    if (!m && !line.includes('[') && /^(\[[A-Z0-9]{1,2}\])+$/.test(lines[i + 1] || '')) m = [line, line, lines[++i]];
    // In a "Transfer stations:" list, also "Name [A][N][Q]" on one line.
    if (!m && transferList) m = line.match(/^([^[|]+?)\s*(?:\[accessibility icon\])?\s*((?:\[[A-Z0-9]{1,2}\])+)$/);
    if (m) {
      const ls = bulletsIn(m[2]);
      const ids = findStations(m[1], ls);
      if (ids.length) transfers.push({ name: m[1].trim(), lines: ls, ids, bus: /shuttle bus/i.test(m[2]) });
      continue;
    }
    // Shuttle buses: a list under "Free shuttle buses run on two routes:", or
    // one line saying where they run.
    if (/shuttle bus/i.test(line) && /:$/.test(line)) { busList = true; continue; }
    // (Not "For stations between X and Y, take a bus": that's advice, not a route.)
    if (busList || (/shuttle bus/i.test(line) && /\b(run|runs|make|makes|operate|operates)\b/i.test(line))) {
      const b = line.match(/between (.+?) and (.+?)(?:,\s*stopping at (.+?))?\.?$/i);
      if (b) {
        const via = b[3] ? b[3].split(/,\s*(?:and\s+)?|\s+and\s+/) : null;
        const names = [b[1], ...(via || []), b[2].replace(/,.*$/, '')];
        const ids = names.map((n) => findStationOn(n, route, near)).filter(Boolean);
        const same = (x) => x.ids[0] === ids[0] && x.ids[x.ids.length - 1] === ids[ids.length - 1];
        if (ids.length > 1 && !buses.some(same)) buses.push({ ids, along: !via });
      }
    }
  }
  // Lines the MTA suggests: named where it says take/consider/use, or at a
  // transfer station (not lines merely mentioned in a note).
  const advice = lines.filter((x) => /\b(take|consider|use|transfer)\b/i.test(x) && !/^notes?:/i.test(x)).join(' ');
  const detours = [...new Set(bulletsIn(advice))].filter((l) => l !== route);
  for (const t of transfers) for (const l of t.lines) if (l !== route && !detours.includes(l)) detours.push(l);
  return { text, transfers, buses, detours };
}

// The notice as a map: its main line, the stations closed on it, and the
// alternatives. Null for notices that don't close or reroute part of a line.
// Skipped stops and a local line running express get a map too (owner, Nov 24):
// the skipped stations grayed out, zoomed in on that stretch.
const SKIP_TYPES = /stops skipped|local to express/i;
// A closure the MTA sent without its list of stations (owner, Dec 7, at Jay
// St: "There is no [A] service in either direction between Far Rockaway-Mott
// Av and Euclid Av." had no map): the stretch read from the text, along the
// line's track (subway-shapes.json, so the right branch), the stations
// strictly between the two named, and a named end that is the end of the line
// (no trains reach Far Rockaway). Until the track has loaded: nothing, and the
// notices are redrawn once it has.
let inferShapesAsked = false;
function inferAffected(n) {
  const m = /\bbetween (.+?) and (.+?)(?:\.(?:\s|$)|[;,\n]|$)/i.exec(String(n.text || '').replace(/\[[^\]]*\]/g, ' '));
  if (!m) return {};
  if (!subwayShapes) {
    if (!inferShapesAsked) { inferShapesAsked = true; loadSubwayShapes().then(() => { if (board && board.notices) { renderNotices(); renderServiceNotices(); renderAlertsTab(); } }).catch(() => {}); }
    return {};
  }
  const same = (id, text) => { const a = nameParts(stationName(id)), b = nameParts(text); return a.length && a.every((x) => b.includes(x)) && b.every((x) => a.includes(x)); };
  const out = {};
  for (const r of new Set([...bulletsIn(n.text), ...(n.lines || [])])) {
    const info = subwayData.routes[r];
    if (!info) continue;
    const ids = info.normal.filter((id) => subwayData.stops[id]);
    const a = ids.find((id) => same(id, m[1])), b = ids.find((id) => same(id, m[2]));
    if (!a || !b || a === b) continue;
    const paths = subwayShapes[r] || [], use = subwayShapesUse && subwayShapesUse[r];
    const total = use && use.length === paths.length ? use.reduce((t, u) => t + u.n, 0) || 1 : 0;
    const on = (path, id) => along(path, LL(id)).d < 0.0015;
    for (const path of paths) {
      const pa = along(path, LL(a)), pb = along(path, LL(b));
      if (pa.d > 0.0015 || pb.d > 0.0015) continue;
      const lo = Math.min(pa.s, pb.s), hi = Math.max(pa.s, pb.s), last = path.length - 1;
      let closed = ids.filter((id) => { const x = along(path, LL(id)); return x.d < 0.0015 && x.s > lo + 1e-6 && x.s < hi - 1e-6; });
      for (const [id, x] of [[a, pa], [b, pb]]) if (x.s < 0.5 || x.s > last - 0.5) closed.push(id);
      // (Stations another regular branch still runs through stay open: the
      // Lefferts A at Grant Av to Rockaway Blvd. A branch that doesn't reach
      // both named ends, with a tenth of the line's trips or more.)
      paths.forEach((q, i) => {
        if (q === path || !total || use[i].n / total < 0.1 || (on(q, a) && on(q, b))) return;
        closed = closed.filter((id) => !on(q, id));
      });
      if (closed.length) { out[r] = closed; break; }
    }
  }
  return out;
}
function changeModel(n) {
  if (!n || n.carrier !== 'subway' || !subwayData) return null;
  const skip = !CHANGE_TYPES.test(n.type) && (SKIP_TYPES.test(n.type) || isSwitchNotice(n));
  if (!CHANGE_TYPES.test(n.type) && !skip) return null;
  if (!Object.keys(n.affected || {}).length && CHANGE_TYPES.test(n.type)) { const inf = inferAffected(n); if (Object.keys(inf).length) n.affected = inf; }
  const named = Object.keys(n.affected || {}).filter((r) => subwayData.routes[r]);
  if (!named.length) return null;
  const route = bulletsIn(n.text).find((r) => named.includes(r)) || named[0];
  const closed = new Set(n.affected[route].filter((id) => subwayData.stops[id]));
  // "Suspended" (not "Part Suspended"): no trains on the line at all while it
  // applies. The notice may list only the stations the line serves then (the
  // overnight 3: 34 St to 148 St), but the rest of the line isn't running
  // either, so the whole line is drawn as closed.
  const whole = /suspended/i.test(n.type) && !/part/i.test(n.type);
  if (whole) for (const id of subwayData.routes[route].normal) if (subwayData.stops[id]) closed.add(id);
  // Trains still stop at the ends of an express run and the stops named on the
  // way (owner, Dec 5: "express doesn't mean it stops running": the 6's
  // "runs express from Hunts Point Av to Pelham Bay Park … Trains stop at
  // Parkchester" had all three marked skipped; the MTA lists them as affected).
  // Where the headline lists the stops skipped ("[7] skips 52 St, 69 St and
  // 74 St-Broadway"), exactly those (the MTA's affected list also has stops
  // the trains make: Grand Central and 125 St on the 6, Woodside on the 7).
  // A rerouted line stops where its temporary route starts ("via [C] between Jay
  // St-MetroTech and Euclid Av": the MTA lists Jay St as affected).
  const via = readVia(`${n.text}\n${n.desc || ''}`, route);
  for (const v of via) { closed.delete(v.from); closed.delete(v.to); }
  if (skip) {
    const named = skipNamed(n, closed);
    if (named.size) { for (const id of [...closed]) if (!named.has(id)) closed.delete(id); }
    else for (const id of skipStillStops(n, route)) closed.delete(id);
  }
  if (!closed.size) return null;
  return { n, route, closed, whole, skip, stretchEnds: skip || whole ? new Set() : stretchEnds(n, route, closed), alt: readAlternatives(n.desc, route, n.affected[route] || []), via };
}
// The stations named as the ends of a closed stretch ("No [D] between 161 St-
// Yankee Stadium and 59 St-Columbus Circle"): trains still stop there, so the
// MTA leaves them off its list, but none run on the track from them to the
// first closed station (owner, Dec 4: the D's map showed it running from 59 St
// to 125 St, its express run with no stops between). Only stations next to a
// closed one on the line, named after "between". (Some notices list the end
// stations among the closed ones, "no [A] between Inwood-207 St and 59 St":
// then nothing is added.)
// A name as its parts ("Woodside-61 St" = "61 St-Woodside"; "103 St" is part of
// "103 St-Corona Plaza").
const nameParts = (x) => String(x).split(/\s*[-\u2013\u2014/]\s*/).map(normName).filter(Boolean);
function skipNamed(n, ids) {
  const m = /\bskips?\b([^.\n]*)/i.exec(String(n.text || ''));
  if (!m) return new Set();
  const items = m[1].replace(/\[[^\]]*\]/g, ' ').split(/,|\band\b/i).map(nameParts).filter((x) => x.length);
  return new Set([...ids].filter((id) => { const p = nameParts(stationName(id)); return items.some((it) => it.every((x) => p.includes(x))); }));
}
function skipStillStops(n, route) {
  const parts = [];
  const ex = /\bexpress from (.+?) to (.+?)(?:[.;\n]|$)/i.exec(String(n.text || ''));
  if (ex) parts.push(ex[1], ex[2]);
  for (const m of String(n.desc || '').matchAll(/\btrains? (?:also )?stops? (?:only )?at ([^.\n]+)/gi)) parts.push(m[1]);
  if (!parts.length) return new Set();
  const text = ` ${normName(parts.join(' , ').replace(/\[[^\]]*\]/g, ' '))} `;
  return new Set(subwayData.routes[route].normal.filter((id) => subwayData.stops[id] && text.includes(` ${normName(stationName(id))} `)));
}
function stretchEnds(n, route, closed) {
  const m = /\bbetween\b(.*)$/i.exec(String(n.text || ''));
  if (!m) return new Set();
  const text = ` ${normName(m[1].replace(/\[[^\]]*\]/g, ' '))} `;
  const ids = subwayData.routes[route].normal.filter((id) => subwayData.stops[id]);
  const out = new Set();
  ids.forEach((id, i) => {
    if (closed.has(id) || !(closed.has(ids[i - 1]) || closed.has(ids[i + 1]))) return;
    if (text.includes(` ${normName(stationName(id))} `)) out.add(id);
  });
  return out;
}
let wkExtras = []; // set by notices.js weekendItems
// A notice whose change stands in for another line's suspension opens that
// line's map (owner, Dec 5: "a map for the A going local … link it with the C
// advisory to reuse the same map": "[A] runs local … [C] service is suspended").
// Only when the suspended line's own notice names this notice's line too, and
// this notice's line stops at nearly all the suspended stretch.
function linkedChange(n) {
  if (!n || n.carrier !== 'subway' || !subwayData || changeModel(n)) return null;
  const t = `${n.text}\n${n.desc || ''}`;
  for (const m of changeModels()) {
    const L = m.route;
    if (m.n.id === n.id || !/suspend/i.test(m.n.type) || (n.lines || []).includes(L)) continue;
    if (!new RegExp(`\\[${L}\\][^.\\n]{0,30}\\bsuspended`, 'i').test(t)) continue;
    const other = `${m.n.text}\n${m.n.desc || ''}`;
    if (!(n.lines || []).some((l) => other.includes(`[${l}]`))) continue;
    if (standInCover(n, m) < 0.9) continue;
    return m;
  }
  return null;
}
// How much of the suspended line's stretch the stand-in line's notice covers.
function standInCover(n, m) {
  const ids = new Set(Object.values(n.affected || {}).flat());
  return m.closed.size ? [...m.closed].filter((id) => ids.has(id)).length / m.closed.size : 0;
}
const mapNotice = (n) => changeModel(n) || linkedChange(n);
// (With weekend mode's notices for later this weekend, notices.js wkExtras:
// they open maps, and happeningNow keeps them off the train rows.)
const changeModels = () => [...((board && board.notices && board.notices.subway) || []), ...wkExtras].map(changeModel).filter(Boolean);

// ---------- Delay map (owner, Dec 3: "there is no map for the service advisory for
// ABCD") ----------
// A delay notice names no closed stations, but often says where the trouble
// is ("We removed debris from the tracks … near 135 St") and live trains may
// be running off their usual stops ("Some [A][D] trains will make local
// stops"). The map: the notice's lines in their colours, the problem spot,
// live trains off their usual stops, and You are here. Null when there's
// neither a place nor a live detour to show.
const DELAY_MAP_TYPES = /delay/i;
function delayPlaces(n, lines) {
  const txt = `${n.text || ''}\n${n.desc || ''}`.replace(/\[[^\]]*\]/g, ' ');
  const names = [];
  for (const m of txt.matchAll(/\bbetween\s+([A-Z0-9][^.,;\n]*?)\s+and\s+([A-Z0-9][^.,;\n]*?)(?=[.,;\n]|$)/g)) names.push(m[1], m[2]);
  // (Not where trains end or turn, or a platform: "Some uptown [5] trains will
  // end at 149 St-Hostos", "… arrive on the downtown platform at 3 Av/149 St";
  // Dec 14 sweep: the [2][5]'s map put "Problem here" at both ends of its
  // short runs.)
  for (const m of txt.matchAll(/(?<!\b(?:end|ends|ending|terminate|terminates|terminating|turn|turns|platform)\s+)\b(?:near|at|approaching|outside|by)\s+(?:the\s+)?([A-Z0-9][^.,;\n]*?)(?=\s+(?:station|stop|in|on|and|due|because|while|after)\b|[.,;\n]|$)/g)) names.push(m[1]);
  const ids = [];
  for (const raw of names) {
    const name = raw.replace(/\s+station$/i, '').trim();
    if (!name || /\d:\d\d|\b(am|pm)\b/i.test(name) || name.length > 40) continue;
    // On one of the notice's lines first (135 St on the B C, not the 2 3's).
    let id = null;
    for (const l of lines) { const pool = subwayData.routes[l].normal.filter((x) => subwayData.stops[x]); id = pool.find((x) => normName(subwayData.stops[x][0]) === normName(name)); if (id) break; }
    if (!id) for (const l of lines) { id = findStationOn(name, l); if (id) break; }
    if (id && !ids.includes(id)) ids.push(id);
  }
  return ids;
}
function delayModel(n) {
  if (!n || n.carrier !== 'subway' || !subwayData || !DELAY_MAP_TYPES.test(n.type) || CHANGE_TYPES.test(n.type)) return null;
  const lines = [...new Set([...bulletsIn(n.text || ''), ...(n.lines || [])])].filter((r) => subwayData.routes[r] && (n.lines || []).includes(r));
  if (!lines.length) return null;
  const at = delayPlaces(n, lines);
  const live = typeof liveDetours === 'function' && board && board.subway ? lines.map((l) => ({ l, ...liveDetours(l) })).filter((x) => x.paths.length) : [];
  if (!at.length && !live.length) return null;
  return { n, delay: true, route: lines[0], lines, at, live };
}
const delayModels = () => ((board && board.notices && board.notices.subway) || []).map(delayModel).filter(Boolean);
const delayMapBtn = (ns) => { const m = ns.map(delayModel).find(Boolean); return m ? `<button type="button" class="al-map" data-change="${esc(m.n.id)}">See map</button>` : ''; };

// Geometry: where a station falls along a track path (the nearest point on
// any segment; straight stretches have few points), and the part of a path
// between two stations.
function along(path, p) {
  let best = { s: 0, d: Infinity };
  for (let i = 0; i < path.length - 1; i++) {
    const a = path[i], b = path[i + 1], dx = b[0] - a[0], dy = b[1] - a[1];
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1)));
    const d = Math.hypot(a[0] + t * dx - p[0], a[1] + t * dy - p[1]);
    if (d < best.d) best = { s: i + t, d };
  }
  return best;
}
function between(path, sa, sb, a, b) {
  if (sa > sb) return between(path, sb, sa, b, a).reverse();
  return [a, ...path.slice(Math.floor(sa) + 1, Math.floor(sb) + 1), b];
}
// A line's track cut into station-to-station pieces, each closed or open.
// `stretchEnds`: open stations at the ends of a closed stretch; the piece from
// one of them to a closed station is closed too.
// The paths of a line's track to draw: the routes its trains run around now
// (subway-shapes.json "use": how many trips take each path, by the hour they
// start), and a path through any station in `must` (a closure, the problem
// spot) that those don't pass. Owner, Dec 4 ("I also don't think this map is
// correct"): at 5:40 AM the N's map drew its late-night route through the
// Montague tunnel and its few rush-hour trips to 96 St with its usual route.
function linePaths(route, must = new Set()) {
  const paths = (subwayShapes && subwayShapes[route]) || [];
  const use = subwayShapesUse && subwayShapesUse[route];
  if (!use || use.length !== paths.length || paths.length < 2) return paths;
  const total = use.reduce((a, u) => a + u.n, 0) || 1;
  const h = Math.floor(nyNow().mins / 60);
  // Trips starting this hour and the hours either side; a path with under 3%
  // of the line's trips (a handful of rush-hour or short trips) never counts.
  const w = use.map((u) => (u.n / total >= 0.03 ? u.h[(h + 23) % 24] + u.h[h] + u.h[(h + 1) % 24] : 0));
  const top = Math.max(...w);
  let keep = paths.filter((p, i) => (top > 0 ? w[i] >= 0.25 * top : use[i].n / total >= 0.1));
  if (!keep.length) keep = paths.slice();
  for (const id of must) {
    if (!subwayData.stops[id]) continue;
    const on = (p) => along(p, LL(id)).d < 0.0015;
    if (keep.some(on)) continue;
    const best = paths.map((p, i) => [p, use[i].n]).filter(([p]) => on(p)).sort((a, b) => b[1] - a[1])[0];
    if (best) keep.push(best[0]);
  }
  return keep;
}
function lineSegments(route, closed, stretchEnds = new Set(), must = closed) {
  const ids = [...new Set([...subwayData.routes[route].normal, ...closed])].filter((id) => subwayData.stops[id]);
  const segs = [], ends = new Set();
  for (const path of linePaths(route, must)) {
    const on = ids.map((id) => ({ id, ...along(path, LL(id)) })).filter((x) => x.d < 0.0015).sort((a, b) => a.s - b.s);
    if (on.length) { ends.add(on[0].id); ends.add(on[on.length - 1].id); }
    for (let i = 0; i < on.length - 1; i++) {
      const a = on[i], b = on[i + 1];
      segs.push({ a: a.id, b: b.id, path, sa: a.s, sb: b.s, pts: between(path, a.s, b.s, LL(a.id), LL(b.id)), closed: closed.has(a.id) ? closed.has(b.id) || stretchEnds.has(b.id) : closed.has(b.id) && stretchEnds.has(a.id) });
    }
  }
  return { segs, ends };
}
// Where live trains on this line are running off their usual tracks right now
// (from the train feed): straight lines between the stations they call at.
function liveDetours(route) {
  const out = [], lastStops = new Set();
  for (const g of (board && board.subway) || []) {
    if (g.route !== route) continue;
    for (const t of g.trains) {
      const odd = new Set(unusualStops(route, t));
      if (!odd.size) continue;
      const st = t.stops.filter((id) => subwayData.stops[id]);
      for (let i = 0; i < st.length - 1; i++) if (odd.has(st[i]) || odd.has(st[i + 1])) out.push([LL(st[i]), LL(st[i + 1])]);
      lastStops.add(st[st.length - 1]);
    }
  }
  return { paths: out, lastStops };
}

// Labels placed so they don't cover each other: each tries the right, left,
// below and above its station, and is left off (if not essential) when all
// four are taken. Placed again after every zoom.
function placeLabels(map, layer, labels) {
  layer.clearLayers();
  const taken = [];
  const free = (r) => !taken.some((t) => r.x < t.x + t.w && t.x < r.x + r.w && r.y < t.y + t.h && t.y < r.y + r.h);
  const size = map.getSize();
  for (const lb of labels) {
    const p = map.latLngToContainerPoint(lb.at);
    const w = lb.w, h = lb.h || 26;
    const sides = [[10, -h / 2], [-w - 10, -h / 2], [-w / 2, 12], [-w / 2, -h - 12]];
    let spot = null;
    for (const [dx, dy] of sides) {
      const r = { x: p.x + dx, y: p.y + dy, w, h };
      if (r.x < 4 || r.x + w > size.x - 4 || r.y < 4 || r.y + h > size.y - 4) continue;
      if (free(r)) { spot = [dx, dy, r]; break; }
    }
    if (!spot && !lb.must) continue;
    if (!spot) { const dx = p.x + 10 + w > size.x ? -w - 10 : 10; spot = [dx, -h / 2, { x: p.x + dx, y: p.y - h / 2, w, h }]; }
    taken.push(spot[2]);
    const zoom = lb.stn ? zoomAttr(lb.stn) : zoomAt(lb.at);
    L.marker(lb.at, { interactive: true, zIndexOffset: 1000, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="cm-label tap ${lb.cls || ''}"${zoom} style="transform:translate(${spot[0]}px,${spot[1]}px)">${lb.html}</div>` }) }).addTo(layer);
  }
}
const textWidth = (s, bullets = 0) => Math.round(String(s).length * 7.4 + bullets * 21 + 18);

let changeMap = null, changeOpen = null;
function closeChange() { if ($('change').open) $('change').close(); }
// On phones the map fills the screen: the phone's Back button or gesture
// closes it (rather than leaving the board), as people expect. Not inside the
// side-by-side page: there Back belongs to that page, and going back from
// inside a board's frame on Close could take the iPad somewhere else (owner,
// Dec 4: Close on the airport sheet at 59 St went to a blank white screen).
// Only an entry this page itself added is ever undone: one left from before
// a reload (iPhone Safari reloads tabs it set aside) isn't.
const SHEET_IN_FRAME = window.self !== window.top;
const SHEET_ENTRY = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
function sheetEntry() { if (!SHEET_IN_FRAME) history.pushState({ changeMap: SHEET_ENTRY }, ''); }
try { if (history.state && history.state.changeMap) history.replaceState(null, ''); } catch {}
window.addEventListener('popstate', () => { if ($('change').open) $('change').close(); });
$('change').addEventListener('close', () => {
  changeOpen = null;
  if (!SHEET_IN_FRAME && history.state && history.state.changeMap === SHEET_ENTRY) history.back();
});

// Under the service-change map: You are here, the closed (or skipped) stations
// in line order, and the open stations either side, where trains end or start again.
function changeZoomList(model) {
  const { route } = model;
  const lineIds = subwayData.routes[route].normal.filter((id) => subwayData.stops[id]);
  const closed = [...model.closed].filter((id) => subwayData.stops[id]);
  const at = (id) => { const i = lineIds.indexOf(id); return i < 0 ? 1e6 : i; };
  const items = [];
  for (const id of HUB.stations.map((x) => x.id).filter((x) => lineIds.includes(x))) items.push({ name: stationName(id), attr: zoomAttr(id), tag: 'You are here', cls: 'here' });
  if (model.whole) {
    for (const id of [lineIds[0], lineIds[lineIds.length - 1]]) if (id) items.push({ name: stationName(id), attr: zoomAttr(id), tag: 'End of the line' });
    return zoomListHtml(items);
  }
  const closedSet = new Set(closed);
  const edges = new Set();
  for (const id of closed) { const i = lineIds.indexOf(id); for (const j of [i - 1, i + 1]) if (i >= 0 && lineIds[j] && !closedSet.has(lineIds[j])) edges.add(lineIds[j]); }
  const here = new Set(items.map((x) => x.name));
  const all = [...new Set([...closed, ...[...edges].filter((id) => !here.has(stationName(id)))])].sort((a, b) => at(a) - at(b));
  // The stations on its temporary route, where the signs still say the other
  // line (owner, Dec 5: "it should show up under the C even if the C is not
  // running since the signs in the station will be C still").
  const viaItems = [], viaSet = new Set();
  for (const v of model.via || []) {
    const ids = subwayData.routes[v.line].normal.filter((id) => subwayData.stops[id]);
    const a = ids.indexOf(v.from), b = ids.indexOf(v.to);
    if (a < 0 || b < 0) continue;
    const run = a <= b ? ids.slice(a, b + 1) : ids.slice(b, a + 1).reverse();
    run.forEach((id, i) => {
      if (viaSet.has(id)) return;
      viaSet.add(id);
      const last = i === run.length - 1 && !lineIds.includes(id);
      viaItems.push({ name: stationName(id), attr: zoomAttr(id), tagHtml: `${bulletHtml(route, 'tiny')} trains ${last ? 'end' : 'stop'} here · follow the ${bulletHtml(v.line, 'tiny')} signs` });
    });
  }
  let viaPlaced = !viaItems.length;
  for (const id of all) {
    if (viaSet.has(id)) { if (!viaPlaced) { items.push(...viaItems); viaPlaced = true; } continue; }
    items.push(closedSet.has(id)
    ? { name: stationName(id), attr: zoomAttr(id), tag: model.skip ? 'Skipped' : 'No trains', cls: 'off' }
    : { name: stationName(id), attr: zoomAttr(id), tag: model.skip ? '' : 'Trains run here' });
  }
  if (!viaPlaced) items.push(...viaItems);
  return zoomListHtml(items);
}
const subwayNoticesAll = () => [...((board && board.notices && board.notices.subway) || []), ...wkExtras]
  .filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i);
// Notices that share one map, as tabs across its top (owner, Dec 5: "maybe we
// could have options to select at the top to show each advisory since the map
// is shared"): the suspended line and the lines standing in for it (the C, the
// A running local), and every other mapped notice on those lines (no A north
// of 168 St). Each tab opens that notice's own map, zoomed to its part.
function mapGroup(id) {
  const all = subwayNoticesAll().filter((x) => x.carrier === 'subway' && mapNotice(x));
  const me = all.find((x) => x.id === id);
  if (!me) return [];
  const lines = new Set(me.lines || []);
  for (let grew = true; grew;) {
    grew = false;
    for (const x of all) {
      if (!(x.lines || []).some((l) => lines.has(l))) continue;
      const lk = linkedChange(x);
      const add = [...(lk ? [lk.route] : []), ...(changeModel(x) ? standIns(changeModel(x)).flatMap((y) => y.lines || []) : [])];
      for (const l of add) if (!lines.has(l)) { lines.add(l); grew = true; }
    }
  }
  const g = all.filter((x) => (x.lines || []).length && x.lines.every((l) => lines.has(l)));
  const rank = (x) => (/suspend/i.test(x.type) && !/part/i.test(x.type) ? 0 : /local/i.test(x.type) ? 1 : 2);
  return g.sort((a, b) => rank(a) - rank(b) || String(a.lines[0]).localeCompare(String(b.lines[0])));
}
const TAB_WORDS = [[/part suspended/i, 'Part closed'], [/suspend/i, 'No trains'], [/express to local/i, 'Running local'], [/reroute/i, 'Rerouted'], [/skip/i, 'Skipping stops']];
function mapTabsHtml(id) {
  const g = mapGroup(id);
  if (g.length < 2) return '';
  return `<div class="cm-tabs" role="tablist" aria-label="Notices on this map">${g.map((x) => {
    const w = (TAB_WORDS.find(([re]) => re.test(x.type)) || [null, friendlyType(x.type)])[1];
    return `<button type="button" role="tab" data-tab="${esc(x.id)}" aria-selected="${x.id === id}">${(x.lines || []).map((l) => bulletHtml(l, 'tiny')).join('')} ${esc(w)}</button>`;
  }).join('')}</div>`;
}
// Notices in effect now (or later this weekend) that stand in for this
// suspension by running local (the A for the C, Dec 5).
const standIns = (model) => subwayNoticesAll()
  .filter((x) => /express to local/i.test(x.type) && linkedChange(x) && linkedChange(x).n.id === model.n.id);
async function openChange(id, view = 1) {
  const pm = pathModels().find((m) => m.n.id === id);
  if (pm) return openPathIssue(pm);
  const lm = lirrModels().find((m) => m.n.id === id);
  if (lm) { changeOpen = { id, view }; return openLirrChange(lm, view); }
  const asked = id;
  let model = changeModels().find((m) => m.n.id === id), via = null;
  if (!model) { const ln = subwayNoticesAll().find((x) => x.id === id); model = ln && linkedChange(ln); if (model) { via = ln; id = model.n.id; } }
  if (!model) { const dm = delayModels().find((m) => m.n.id === id); if (dm) { changeOpen = { id, view: 1 }; return openDelay(dm); } return; }
  changeOpen = { id: asked, view };
  const { n, route, alt } = model;
  const label = lineName(route);
  $('chg-kind').textContent = friendlyType(n.type);
  const hasAlt = alt.text.length > 0;
  const canMapAlt = alt.transfers.length || alt.buses.length;
  if (view === 1) {
    $('chg-h').innerHTML = noticeText((via || n).text);
    if (via) $('chg-kind').textContent = friendlyType(via.type);
    $('chg-top').innerHTML = `${mapTabsHtml(asked)}<ul class="cm-key">
        ${model.whole ? '' : `<li><span class="sw" style="border-color:${esc(lineInfo(route).color)}"></span>${label} trains running</li>`}
        <li>${model.skip ? `<span class="sw-skip"></span>${label} trains skip these stations` : `<span class="sw off"></span>No ${label} trains`}</li>
        ${standIns(model).map((x) => `<li>${bulletHtml(x.lines.find((l) => l !== route) || x.lines[0], 'tiny')} runs local here, stopping at these stations</li>`).join('')}
        <li class="ent-li">Zoom in for entrances: <span class="ent">${ENT_STAIR}</span> stairs <span class="ent el">${ENT_ELEV}</span> elevator <span class="ent ex">${ENT_STAIR}</span> exit only</li>
        ${alt.buses.length ? '<li><span class="sw bus"></span>Free shuttle bus</li>' : ''}
        ${model.via && model.via.length ? `<li>${bulletHtml(route, 'tiny')} on its temporary route, via the ${[...new Set(model.via.map((v) => v.line))].map((l) => bulletHtml(l, 'tiny')).join(' and ')}</li>` : ''}
      </ul>
      ${hasAlt ? '<button type="button" class="cm-go" data-view="2">How to get around this <span aria-hidden="true">→</span></button>' : liveDirectionsHtml()}`;
    $('chg-below').innerHTML = (model.skip ? skipBusHtml(model) : '') + changeZoomList(model);
  } else {
    $('chg-h').innerHTML = `Getting around it`;
    $('chg-top').innerHTML = `<button type="button" class="cm-back" data-view="1">← Whole ${label} line</button>
      <p class="cm-sum">${noticeFull(n)}</p>`;
    const chips = alt.transfers.map((t, i) => {
      const d = directionsTo(LL(t.ids[0]), t.name);
      return `<li class="cm-stn"><button type="button" class="cm-zoom" data-zoom="t${i}"><b>${noticeText(t.name)}</b><span class="ls">${t.lines.map((l) => bulletHtml(l, 'tiny')).join('')}</span></button>
        <span class="cm-dir">Directions: <a href="${esc(d.google)}" target="_blank" rel="noopener">Google Maps</a> · <a href="${esc(d.apple)}" target="_blank" rel="noopener">Apple Maps</a></span></li>`;
    }).join('');
    $('chg-below').innerHTML = `${chips ? `<h3 class="cm-h">${canMapAlt ? 'Tap a station to zoom in' : 'Stations to change at'}</h3><ul class="cm-stns">${chips}</ul>` : ''}
      <h3 class="cm-h">From the MTA</h3>
      <div class="cm-mta">${mtaTextHtml(alt.text)}</div>
      ${liveDirectionsHtml()}`;
  }
  const dialog = $('change');
  if (!dialog.open) { dialog.showModal(); sheetEntry(); }
  dialog.querySelector('.cm-body').scrollTop = 0;

  const box = $('chg-map');
  // View 2 without anything to draw: the MTA's text is the help.
  box.hidden = view === 2 && !canMapAlt;
  if (box.hidden) return;
  try {
    const [Lf] = await Promise.all([loadLeaflet(), loadSubwayShapes()]);
    if (!changeOpen || changeOpen.id !== id || changeOpen.view !== view) return; // another view opened meanwhile
    if (changeMap) changeMap.remove();
    changeMap = Lf.map(box, nycMap({ zoomSnap: 0.25, scrollWheelZoom: false }));
    Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, className: 'cm-tiles',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Lines: MTA',
    }).addTo(changeMap);
    drawChange(changeMap, model, view);
  } catch (e) {
    console.warn('Service-change map:', e);
    box.hidden = true; // the text still helps
  }
}
const liveDirectionsHtml = () => `<p class="cm-live">Live directions from ${HUB.short}: <a href="${LIVE_DIRECTIONS.google}" target="_blank" rel="noopener">Google Maps</a> · <a href="${LIVE_DIRECTIONS.apple}" target="_blank" rel="noopener">Apple Maps</a></p>`;
// The MTA's text, line by line, with its symbols drawn; "Transfer stations:"
// and the like become small headings.
// The MTA numbers its sections ("1. Between Inwood-207 St and Canal St"),
// which reads like the 1 train beside the line badges: numbered lines become
// a plain bulleted list instead.
function mtaTextHtml(t) {
  let html = '', list = false;
  for (const x of t.split('\n').map((y) => y.trim()).filter(Boolean)) {
    const item = x.match(/^\d+[.)]\s+(.*)$/);
    if (item && !list) { html += '<ul class="cm-list">'; list = true; }
    if (!item && list) { html += '</ul>'; list = false; }
    if (item) html += `<li>${noticeText(item[1])}</li>`;
    else html += /:$/.test(x) && x.length < 60 ? `<h4>${noticeText(x)}</h4>` : `<p>${noticeText(x)}</p>`;
  }
  return html + (list ? '</ul>' : '');
}

// A line moved sideways by `px` screen pixels (left of its direction when
// negative), at the map's current zoom: for lines drawn side by side.
function offsetLine(map, pts, px) {
  const z = map.getZoom();
  const P = pts.map((p) => map.project(p, z));
  const out = P.map((p, i) => {
    const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
    let dx = b.x - a.x, dy = b.y - a.y; const len = Math.hypot(dx, dy) || 1;
    dx /= len; dy /= len;
    return map.unproject(L.point(p.x - dy * px, p.y + dx * px), z);
  });
  return out;
}

// ---------- subway entrances on the maps (docs/subway-entrances.json, MTA open data) ----------
const ENT_MIN_ZOOM = 16;
let subwayEntrances = null, entLoading = null;
const loadSubwayEntrances = () => entLoading || (entLoading = fetch('subway-entrances.json').then((r) => (r.ok ? r.json() : null)).catch(() => null).then((d) => { subwayEntrances = d; }));
const ENT_STAIR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20h5v-4h4v-4h4V8h5V4h-7v4h-4v4H6v4H3z"/></svg>';
const ENT_ELEV = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm3.5 7h7L12 5.5zm0 4L12 18.5l3.5-4.5z"/></svg>';
// Small at 16, a bit bigger closer in; elevator blue, exit-only gray.
function entMarker([la, lo, t, way], z) {
  const size = z >= 17.5 ? 18 : z >= 16.75 ? 15 : 12;
  const cls = t === 'E' ? 'ent el' : way === 'X' ? 'ent ex' : 'ent';
  const title = t === 'E' ? 'Elevator' : way === 'X' ? 'Exit only' : way === 'N' ? 'Entry only' : 'Entrance';
  return L.marker([la, lo], { interactive: false, zIndexOffset: 3000, title,
    icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="${cls}" style="width:${size}px;height:${size}px">${t === 'E' ? ENT_ELEV : ENT_STAIR}</div>` }) });
}

function drawChange(map, model, view) {
  const { route, alt } = model;
  const info = lineInfo(route);
  // A line on a temporary route ("[Q] trains run via the [R] from DeKalb Av to
  // Canal St"): the MTA lists the stations of the temporary route among the
  // affected ones, but those are where the trains DO run. The closed part is
  // the line's own track that's bypassed (the Q: the Manhattan Bridge), found
  // along its track between where it leaves and rejoins it (owner, Nov 30).
  const normal = new Set(subwayData.routes[route].normal);
  const via = model.via || [];
  const closed = via.length ? new Set([...model.closed].filter((id) => normal.has(id) || !via.some((v) => stationLines(id).has(v.line)))) : model.closed;
  const { segs, ends } = lineSegments(route, closed, model.stretchEnds);
  const bypass = [];
  for (const v of via) for (const s of segs) {
    const fa = along(s.path, LL(v.from)), fb = along(s.path, LL(v.to));
    if (fa.d > 0.003 || fb.d > 0.003) continue;
    const lo = Math.min(fa.s, fb.s) - 0.01, hi = Math.max(fa.s, fb.s) + 0.01;
    if (Math.min(s.sa, s.sb) >= lo && Math.max(s.sa, s.sb) <= hi) { s.closed = true; bypass.push(s); }
  }
  const live = liveDetours(route);
  const casing = (pts, w) => L.polyline(pts, { color: '#fff', weight: w + 4, interactive: false }).addTo(map);
  const bullets = (ls) => ls.map((l) => bulletHtml(l, 'tiny')).join('');

  // Area for view 2: around the closed part, the transfer stations and buses.
  let area = null;
  if (view === 2) {
    const pts = [...closed, ...alt.transfers.flatMap((t) => t.ids), ...alt.buses.flatMap((b) => b.ids), ...(model.via || []).flatMap((v) => [v.from, v.to])].map(LL);
    area = L.latLngBounds(pts).pad(0.25);
    if (subwayData.routes[route].normal.some((id) => HUB.stations.some((x) => x.id === id)) && area.pad(0.4).contains(PENN_LL)) area.extend(PENN_LL);
    // The suggested lines, only within that area, thinner and lighter.
    for (const l of alt.detours) {
      for (const path of linePaths(l)) {
        let cur = [];
        const flush = () => { if (cur.length > 1) { casing(cur, 3); L.polyline(cur, { color: lineInfo(l).color, weight: 4, opacity: 0.8, interactive: false }).addTo(map); } cur = []; };
        // Keep every stretch that touches the area, ends included: track data
        // can have long straight stretches with no points inside it (the 1
        // under Broadway, 157 St to Dyckman St).
        for (let i = 0; i < path.length - 1; i++) {
          const a = path[i], b = path[i + 1];
          if (area.intersects(L.latLngBounds([a, b]))) { if (!cur.length) cur.push(a); cur.push(b); } else flush();
        }
        flush();
      }
    }
  }
  // The line itself: open parts in its colour, the closed part grey and dashed.
  // (White edges first, then the colours, so no edge covers a line.)
  for (const s of segs) casing(s.pts, 6);
  for (const p of live.paths) casing(p, 6);
  for (const s of segs.filter((x) => x.closed)) L.polyline(s.pts, { color: '#8f8f8f', weight: 5, dashArray: '8 7', interactive: false }).addTo(map);
  for (const s of segs.filter((x) => !x.closed)) L.polyline(s.pts, { color: info.color, weight: 6, interactive: false }).addTo(map);
  for (const p of live.paths) L.polyline(p, { color: info.color, weight: 6, interactive: false }).addTo(map);
  // The line's temporary route over another line's tracks ("[C] runs via the
  // [F]"): drawn in its colour, with its badge beside each station it uses.
  const borrowed = new Set();
  const sideBySide = L.layerGroup().addTo(map), pairs = [];
  for (const v of model.via || []) {
    const path = (subwayShapes[v.line] || []).find((p) => along(p, LL(v.from)).d < 0.002 && along(p, LL(v.to)).d < 0.002);
    if (!path) continue;
    const sa = along(path, LL(v.from)).s, sb = along(path, LL(v.to)).s;
    const pts = between(path, sa, sb, LL(v.from), LL(v.to));
    // Side by side: the rerouted line and the line whose tracks it uses, like
    // two lines sharing a trunk on a subway map. Redrawn on zoom (offsets are
    // in screen pixels).
    pairs.push({ pts, a: info.color, b: lineInfo(v.line).color });
    for (const id of subwayData.routes[v.line].normal) {
      if (!subwayData.stops[id] || borrowed.has(id)) continue;
      const x = along(path, LL(id));
      if (x.d < 0.0015 && x.s >= Math.min(sa, sb) - 0.01 && x.s <= Math.max(sa, sb) + 0.01) borrowed.add(id);
    }
  }
  const drawPairs = () => {
    sideBySide.clearLayers();
    for (const pr of pairs) {
      L.polyline(pr.pts, { color: '#fff', weight: 15, interactive: false }).addTo(sideBySide);
      L.polyline(offsetLine(map, pr.pts, -3.2), { color: pr.a, weight: 6, interactive: false }).addTo(sideBySide);
      L.polyline(offsetLine(map, pr.pts, 3.2), { color: pr.b, weight: 6, interactive: false }).addTo(sideBySide);
    }
  };
  if (pairs.length) { map.on('zoomend', drawPairs); map.whenReady(drawPairs); }
  // Badges show once zoomed in enough to tell stations apart; further out, one
  // tag on the temporary route says what it is.
  const viaBadges = L.layerGroup(), viaTag = L.layerGroup();
  for (const id of borrowed) {
    L.circleMarker(LL(id), { radius: 4, weight: 2, color: '#1b1b1b', fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(map);
    L.marker(LL(id), { interactive: false, zIndexOffset: 800, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="via-badge">${bulletHtml(route, 'tiny')}</div>` }) }).addTo(viaBadges);
  }
  if (borrowed.size) {
    const ids = [...borrowed], mid = ids[Math.floor(ids.length / 2)];
    const lines = [...new Set((model.via || []).map((v) => v.line))];
    L.marker(LL(mid), { interactive: false, zIndexOffset: 900, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="cm-label" style="transform:translate(14px,-50%);flex-direction:row;align-items:center;gap:3px">${bulletHtml(route, 'tiny')} via ${lines.map((l) => bulletHtml(l, 'tiny')).join('')}</div>` }) }).addTo(viaTag);
    // Close in, station names list the line themselves, so the badges step aside.
    const showVia = () => { const z = map.getZoom(); viaTag.remove(); viaBadges.remove(); if (z < 13) viaTag.addTo(map); else if (z < 14) viaBadges.addTo(map); };
    map.on('zoomend', showVia); showVia();
  }
  // Shuttle buses, stop to stop (the MTA doesn't give the streets they use).
  for (const b of alt.buses) {
    let ids = b.ids;
    if (b.along) { // "make stops between X and Y": every station of the line between them
      const path = (subwayShapes[route] || []).find((p) => along(p, LL(ids[0])).d < 0.0015 && along(p, LL(ids[ids.length - 1])).d < 0.0015);
      if (path) {
        const [sa, sb] = [along(path, LL(ids[0])).s, along(path, LL(ids[ids.length - 1])).s];
        ids = [...new Set([...subwayData.routes[route].normal, ...closed])].filter((id) => subwayData.stops[id])
          .map((id) => ({ id, ...along(path, LL(id)) })).filter((x) => x.d < 0.0015 && x.s >= Math.min(sa, sb) - 0.01 && x.s <= Math.max(sa, sb) + 0.01)
          .sort((x, y) => (sa < sb ? x.s - y.s : y.s - x.s)).map((x) => x.id);
      }
    }
    const pts = ids.map(LL);
    L.polyline(pts, { color: '#fff', weight: 8, interactive: false }).addTo(map);
    L.polyline(pts, { color: '#222', weight: 4, dashArray: '2 7', lineCap: 'round', interactive: false }).addTo(map);
  }

  // Stations: dots on the line (grey where closed), and on suggested lines in view 2.
  // Station dots grow as you zoom in; zoomed right out they'd hide the line.
  const dots = [];
  const dotSize = (small) => { const z = map.getZoom(); return z < 11.5 ? (small ? 1.5 : 2.5) : z < 13 ? (small ? 2.5 : 3.5) : (small ? 3.5 : 4.5); };
  // A skipped station (the line keeps running past it) gets a red ring, so a
  // lone skipped stop stands out even though the line through it stays colored.
  const skipped = (id) => model.skip && closed.has(id);
  const dot = (id, off, small) => dots.push([small, L.circleMarker(LL(id), { radius: 3, weight: small ? 1.5 : skipped(id) ? 3 : 2, color: skipped(id) ? '#d4512b' : off ? '#8f8f8f' : '#1b1b1b', fillColor: skipped(id) ? '#d9d9d9' : '#fff', fillOpacity: 1, interactive: false }).addTo(map), skipped(id)]);
  // (The stations on the track drawn: not the N's late-night stops by day.)
  const onTrack = new Set(segs.flatMap((sg) => [sg.a, sg.b]));
  const lineIds = subwayData.routes[route].normal.filter((id) => subwayData.stops[id] && (!onTrack.size || onTrack.has(id)));
  for (const id of new Set([...lineIds, ...closed])) dot(id, closed.has(id));
  const names = L.layerGroup();
  const shownIds = new Set([...lineIds, ...closed, ...borrowed]);
  if (view === 2) {
    for (const l of alt.detours) for (const id of subwayData.routes[l].normal) {
      if (subwayData.stops[id] && !shownIds.has(id) && area.contains(LL(id))) { dot(id, false, true); shownIds.add(id); }
    }
  }
  // Zoomed in, every station shows its name and lines.
  const named = [];
  // (A station the line is borrowing lists the line too, with the line it belongs to.)
  const linesAt = (id) => {
    const ls = [...stationLines(id)].filter((l) => (view === 2 ? l === route || alt.detours.includes(l) : l === route) && !(l === route && closed.has(id)));
    if (borrowed.has(id)) { for (const v of model.via || []) if (stationLines(id).has(v.line) && !ls.includes(v.line)) ls.push(v.line); if (!ls.includes(route)) ls.unshift(route); }
    return ls;
  };
  // One name per station complex (Jay St-MetroTech has two stations): the one with lines running.
  const order = [...shownIds].sort((a, b) => linesAt(b).length - linesAt(a).length);
  for (const id of order) {
    const ls = linesAt(id);
    const [la, lo] = LL(id);
    if (named.some(([n, a, o]) => n === stationName(id) && Math.hypot(a - la, o - lo) < 0.004)) continue;
    named.push([stationName(id), la, lo]);
    L.marker(LL(id), { interactive: true, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="cm-name tap${closed.has(id) && !ls.length ? ' off' : ''}"${zoomAttr(id)}><span class="nm">${esc(stationName(id))}</span>${skipped(id) ? '<span class="skip-tag">skipped</span>' : ''}${bullets(ls)}</div>` }) }).addTo(names);
  }

  // Labels for the overall picture.
  const labels = [];
  const name = (id) => stationName(id).replace(/-/g, '–');
  const hereIds = HUB.stations.map((x) => x.id).filter((id) => lineIds.includes(id));
  if (hereIds.length) {
    const id = hereIds[hereIds.length - 1];
    labels.push({ at: LL(id), stn: id, must: true, cls: 'here', html: `★ ${esc(name(id))}<small>You are here</small>`, w: textWidth(name(id)) + 10, h: 36 });
  }
  const closedList = [...closed].filter((id) => subwayData.stops[id]);
  // On the bypassed track when there's one (it may have no stations of its
  // own); else the middle closed station.
  const bySeg = bypass[Math.floor(bypass.length / 2)];
  const mid = bySeg ? bySeg.pts[Math.floor(bySeg.pts.length / 2)] : closedList.length && LL(closedList[Math.floor(closedList.length / 2)]);
  if (mid) labels.push({ at: mid, must: true, cls: 'off', html: model.skip ? `${lineLabel(info)} trains skip` : `No ${lineLabel(info)} trains`, w: textWidth(model.skip ? `${info.label} trains skip` : `No ${info.label} trains`) });
  if (view === 1) {
    // Where the line ends and starts again around the closed part, and its far ends.
    const open = (id) => segs.some((s) => !s.closed && (s.a === id || s.b === id));
    const edges = [...closedList.filter((id) => open(id)), ...[...(model.stretchEnds || [])].filter((id) => !HUB.stations.some((x) => x.id === id))];
    for (const id of live.lastStops) labels.push({ at: LL(id), stn: id, must: true, html: `${esc(name(id))}<small>${lineLabel(info)} trains end here</small>`, w: textWidth(`${lineLabel(info)} trains end here`), h: 36 });
    for (const id of edges) if (!live.lastStops.has(id)) labels.push({ at: LL(id), stn: id, html: esc(name(id)), w: textWidth(name(id)) });
    for (const id of ends) if (!closed.has(id)) labels.push({ at: LL(id), stn: id, html: esc(name(id)), w: textWidth(name(id)) });
  } else {
    alt.transfers.forEach((t) => {
      // A complex ("42 St-Port Authority/Times Sq-42 St") is labelled by its shortest name.
      const short = t.ids.map((id) => name(id)).sort((a, b) => a.length - b.length)[0];
      labels.push({ at: LL(t.ids[0]), stn: t.ids[0], must: true, html: `${esc(short)}${bullets(t.lines)}`, w: textWidth(short, t.lines.length) });
    });
    const transferNames = new Set(alt.transfers.flatMap((t) => t.ids.map(stationName)));
    for (const b of alt.buses) for (const id of [b.ids[0], b.ids[b.ids.length - 1]]) if (!transferNames.has(stationName(id))) labels.push({ at: LL(id), stn: id, html: `${esc(name(id))}<small>Shuttle bus</small>`, w: textWidth(name(id)), h: 36 });
  }
  const labelLayer = L.layerGroup().addTo(map);
  const ring = L.layerGroup().addTo(map);
  // Entrances (owner, Nov 24): only at the stations the advisory sends you to
  // (where the closed or skipped stretch starts and ends, where trains end,
  // the MTA's transfer stations, and Penn), and only zoomed in close.
  const entLayer = L.layerGroup().addTo(map);
  const openEdge = (id) => !closed.has(id) && lineIds.includes(id);
  const entIds = new Set([...live.lastStops,
    ...[...closed].flatMap((id) => { const i = lineIds.indexOf(id); return [lineIds[i - 1], lineIds[i + 1]]; }).filter((id) => id && openEdge(id)),
    ...(view === 2 ? alt.transfers.flatMap((t) => t.ids) : []),
    ...HUB.stations.map((x) => x.id).filter((id) => lineIds.includes(id))]);
  map._entIds = entIds; // (a station tapped on the map joins them)
  const drawEntrances = () => {
    entLayer.clearLayers();
    const z = map.getZoom();
    if (z < ENT_MIN_ZOOM || !subwayEntrances) return;
    const bnd = map.getBounds().pad(0.2);
    for (const id of entIds) for (const e of subwayEntrances[id] || []) if (bnd.contains([e[0], e[1]])) entMarker(e, z).addTo(entLayer);
  };
  loadSubwayEntrances().then(drawEntrances);
  const sync = () => {
    drawEntrances();
    for (const [small, m, sk] of dots) { m.setRadius(dotSize(small) + (sk ? 2.5 : 0)); m.setStyle({ weight: sk ? 3 : map.getZoom() < 11.5 ? 1.2 : small ? 1.5 : 2 }); }
    if (map.getZoom() >= 14) { labelLayer.clearLayers(); names.addTo(map); }
    else { names.remove(); placeLabels(map, labelLayer, labels); }
  };
  // Skipped stops: zoomed in on them and the stations either side.
  const near = () => { const ids = new Set(closed); for (const id of closed) { const i = lineIds.indexOf(id); if (i > 0) ids.add(lineIds[i - 1]); if (i >= 0 && i < lineIds.length - 1) ids.add(lineIds[i + 1]); } return [...ids].filter((id) => subwayData.stops[id]); };
  // The whole line (and the "Whole line" button); the map opens on the part
  // that's affected (owner, Dec 1: "the default is showing you the entire line,
  // not the affected area"): the closed or bypassed stretch, the temporary
  // route, the shuttle buses, with some room around.
  const wholeLine = L.latLngBounds([...lineIds, ...closed].map(LL));
  const focus = [...closedList.map(LL), ...bypass.flatMap((x) => x.pts), ...[...borrowed].map(LL), ...alt.buses.flatMap((x) => x.ids.map(LL)), ...(model.via || []).flatMap((v) => [LL(v.from), LL(v.to)])];
  const fit = view === 2 ? area : model.skip ? L.latLngBounds(near().map(LL)).pad(0.3) : model.whole || !focus.length ? wholeLine : L.latLngBounds(focus).pad(0.25);
  if (view === 1 && !model.whole && focus.length) {
    const ctl = L.control({ position: 'topright' });
    ctl.onAdd = () => { const d = L.DomUtil.create('div'); d.innerHTML = '<button type="button" class="bus-all">Whole line</button>'; L.DomEvent.disableClickPropagation(d); d.firstChild.onclick = () => { const b = d.firstChild, all = b.textContent === 'Whole line'; map.flyToBounds(all ? wholeLine : fit, { duration: 0.6, padding: [24, 24] }); b.textContent = all ? 'Affected part' : 'Whole line'; }; return d; };
    ctl.addTo(map);
  }
  map.fitBounds(fit, { padding: [24, 24] });
  // (Only once the map has a view: dots and labels are sized from it.)
  map.on('zoomend moveend', sync);
  sync();
  // (Skipped if this map was closed or replaced by another view meanwhile.)
  setTimeout(() => { if (map !== changeMap || !map._loaded) return; map.invalidateSize(); map.fitBounds(fit, { padding: [24, 24] }); sync(); }, 60);

  // Tap a station under the map: zoom to it and circle it.
  $('chg-below').onclick = (e) => {
    const b = e.target.closest('[data-zoom]');
    if (!b) return;
    const t = alt.transfers[+b.dataset.zoom.slice(1)];
    const at = LL(t.ids[0]);
    $('chg-below').querySelectorAll('[data-zoom]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    ring.clearLayers();
    L.marker(at, { interactive: false, zIndexOffset: 2000, icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="cm-ring"></div>' }) }).addTo(ring);
    map.flyTo(at, 15.5, { duration: 0.8 });
    $('chg-map').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
}
const lineLabel = (info) => esc(info.label);

async function openDelay(model) {
  const { n, lines, at, live } = model;
  const id = n.id;
  const bl = (ls) => ls.map((l) => bulletHtml(l, 'tiny')).join('');
  $('chg-kind').textContent = friendlyType(n.type);
  $('chg-h').innerHTML = noticeText(n.text);
  $('chg-top').innerHTML = `<ul class="cm-key">
      <li>${bl(lines)} the lines in this notice</li>
      ${at.length ? '<li><span class="sw-skip"></span>Where the problem is</li>' : ''}
      ${live.length ? `<li>${bl(live.map((x) => x.l))} trains off their usual stops right now (live)</li>` : ''}
      <li class="ent-li">Zoom in for entrances: <span class="ent">${ENT_STAIR}</span> stairs <span class="ent el">${ENT_ELEV}</span> elevator <span class="ent ex">${ENT_STAIR}</span> exit only</li>
    </ul>`;
  const text = String(n.desc || '').trim();
  // Stations to zoom in on: the problem spot, the stations either side of it on
  // the notice's lines, and You are here.
  const zitems = [];
  for (const x of at) {
    zitems.push({ name: stationName(x), attr: zoomAttr(x), tag: 'Problem here', cls: 'off' });
    for (const l of lines) { const ids = subwayData.routes[l].normal.filter((y) => subwayData.stops[y]); const i = ids.indexOf(x); for (const j of [i - 1, i + 1]) if (i >= 0 && ids[j]) zitems.push({ name: stationName(ids[j]), attr: zoomAttr(ids[j]) }); }
  }
  for (const x of live) for (const s of x.lastStops) zitems.push({ name: stationName(s), attr: zoomAttr(s), tag: `${lineInfo(x.l).label} trains end here` });
  for (const x of HUB.stations.map((y) => y.id).filter((y) => lines.some((l) => subwayData.routes[l].normal.includes(y)))) zitems.unshift({ name: stationName(x), attr: zoomAttr(x), tag: 'You are here', cls: 'here' });
  $('chg-below').innerHTML = `${zoomListHtml(zitems)}${text ? `<h3 class="cm-h">From the MTA</h3><div class="cm-mta">${mtaTextHtml(text)}</div>` : ''}${liveDirectionsHtml()}`;
  const dialog = $('change');
  if (!dialog.open) { dialog.showModal(); sheetEntry(); }
  dialog.querySelector('.cm-body').scrollTop = 0;
  const box = $('chg-map');
  box.hidden = false;
  try {
    const [Lf] = await Promise.all([loadLeaflet(), loadSubwayShapes()]);
    if (!changeOpen || changeOpen.id !== id) return;
    if (changeMap) changeMap.remove();
    changeMap = Lf.map(box, nycMap({ zoomSnap: 0.25, scrollWheelZoom: false }));
    Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, className: 'cm-tiles',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Lines: MTA',
    }).addTo(changeMap);
    drawDelay(changeMap, model);
  } catch (e) {
    console.warn('Delay map:', e);
    box.hidden = true;
  }
}
function drawDelay(map, model) {
  const { lines, at, live } = model;
  const casing = (pts, w) => L.polyline(pts, { color: '#fff', weight: w + 4, interactive: false }).addTo(map);
  // One line per colour (A C share a colour and a trunk, as do B D), the colours
  // side by side where they run together, with one white edge under all of
  // them (owner, Dec 3: "this looks very rough": each line had its own edge
  // and offset, so they came out blotchy and jagged).
  const tracks = L.layerGroup().addTo(map);
  const groups = [];
  const onTrack = new Set(at); // stations on the drawn track (and the problem spot)
  for (const l of lines) {
    const color = lineInfo(l).color;
    let g = groups.find((x) => x.color === color);
    if (!g) groups.push(g = { color, lines: [], paths: [] });
    g.lines.push(l);
    // (Each piece runs north to south, so "to the side" is the same side for
    // every piece and every line; mixed directions put them on top of each other.)
    for (const sg of lineSegments(l, new Set(), new Set(), new Set(at)).segs) {
      const pts = sg.pts;
      g.paths.push(pts[0][0] < pts[pts.length - 1][0] ? [...pts].reverse() : pts);
      onTrack.add(sg.a).add(sg.b);
    }
  }
  const W = 5, GAP = 5;
  const drawTracks = () => {
    tracks.clearLayers();
    const off = (i) => (i - (groups.length - 1) / 2) * GAP;
    const edge = W + (groups.length - 1) * GAP + 5;
    for (const g of groups) for (const pts of g.paths) L.polyline(pts, { color: '#fff', weight: edge, opacity: 1, lineJoin: 'round', interactive: false }).addTo(tracks);
    groups.forEach((g, i) => { for (const pts of g.paths) L.polyline(groups.length > 1 ? offsetLine(map, pts, off(i)) : pts, { color: g.color, weight: W, lineJoin: 'round', smoothFactor: 1.5, interactive: false }).addTo(tracks); });
    for (const x of live) for (const p of x.paths) { L.polyline(p, { color: '#fff', weight: 10, interactive: false }).addTo(tracks); L.polyline(p, { color: lineInfo(x.l).color, weight: 5, dashArray: '9 6', interactive: false }).addTo(tracks); }
  };
  // Stations on the lines: dots, and names zoomed in.
  // (Only the stations on the track drawn: not the N's late-night stops by day.)
  const ids = [...new Set(lines.flatMap((l) => subwayData.routes[l].normal))].filter((x) => subwayData.stops[x] && onTrack.has(x));
  // Dots and the problem ring in their own pane, above the lines (redrawn on
  // every zoom); inside the rotating pane when the map is turned to the grid,
  // or they'd sit off the line.
  if (!map.getPane('delayRing')) map.createPane('delayRing', map.getPane('rotatePane') || map.getPane('mapPane')).style.zIndex = 450;
  const dots = ids.map((x) => L.circleMarker(LL(x), { pane: 'delayRing', radius: 3, weight: 2, color: '#1b1b1b', fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(map));
  const names = L.layerGroup(), seen = [];
  for (const x of ids) {
    const [la, lo] = LL(x);
    if (seen.some(([nm, a, o]) => nm === stationName(x) && Math.hypot(a - la, o - lo) < 0.004)) continue;
    seen.push([stationName(x), la, lo]);
    const ls = [...stationLines(x)].filter((l) => lines.includes(l));
    L.marker(LL(x), { interactive: true, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="cm-name tap"${zoomAttr(x)}><span class="nm">${esc(stationName(x))}</span>${ls.map((l) => bulletHtml(l, 'tiny')).join('')}</div>` }) }).addTo(names);
  }
  // The problem spot: a red ring and its label.
  const ring = L.layerGroup().addTo(map);
  for (const x of at) L.circleMarker(LL(x), { pane: 'delayRing', radius: 11, weight: 4, color: '#d4512b', fillColor: '#d9d9d9', fillOpacity: 0.85, interactive: false }).addTo(ring);
  const labels = [];
  const name = (x) => stationName(x).replace(/-/g, '–');
  for (const x of at) labels.push({ at: LL(x), stn: x, must: true, cls: 'off', html: `⚠ ${esc(name(x))}<small style="color:#ffd9d3">Problem here</small>`, w: textWidth(name(x)) + 14, h: 36 });
  const here = HUB.stations.map((x) => x.id).filter((x) => ids.includes(x));
  if (here.length) labels.push({ at: LL(here[0]), stn: here[0], must: true, cls: 'here', html: `★ ${esc(name(here[0]))}<small>You are here</small>`, w: textWidth(name(here[0])) + 10, h: 36 });
  for (const x of live) for (const s of x.lastStops) labels.push({ at: LL(s), stn: s, html: `${esc(name(s))}`, w: textWidth(name(s)) });
  const labelLayer = L.layerGroup().addTo(map);
  const entLayer = L.layerGroup().addTo(map);
  const entIds = new Set([...at, ...here]);
  map._entIds = entIds;
  const drawEntrances = () => {
    entLayer.clearLayers();
    const z = map.getZoom();
    if (z < ENT_MIN_ZOOM || !subwayEntrances) return;
    const bnd = map.getBounds().pad(0.2);
    for (const x of entIds) for (const e of subwayEntrances[x] || []) if (bnd.contains([e[0], e[1]])) entMarker(e, z).addTo(entLayer);
  };
  loadSubwayEntrances().then(drawEntrances);
  const sync = () => {
    drawTracks(); drawEntrances();
    const z = map.getZoom();
    for (const d of dots) { d.setRadius(z < 11.5 ? 1.5 : z < 13 ? 2.2 : z < 14 ? 3 : 4.5); d.setStyle({ weight: z < 13 ? 1.2 : 2 }); }
    if (z >= 14) { labelLayer.clearLayers(); names.addTo(map); } else { names.remove(); placeLabels(map, labelLayer, labels); }
  };
  // Opens on the problem spot and You are here (or the live detours); "Whole
  // lines" shows everything.
  const whole = L.latLngBounds(ids.map(LL));
  const focusPts = [...at.map(LL), ...live.flatMap((x) => x.paths.flat()), ...(at.length ? here.map(LL) : [])];
  const fit = focusPts.length ? L.latLngBounds(focusPts).pad(0.3) : whole;
  const ctl = L.control({ position: 'topright' });
  ctl.onAdd = () => { const d = L.DomUtil.create('div'); d.innerHTML = '<button type="button" class="bus-all">Whole lines</button>'; L.DomEvent.disableClickPropagation(d); d.firstChild.onclick = () => { const b = d.firstChild, all = b.textContent === 'Whole lines'; map.flyToBounds(all ? whole : fit, { duration: 0.6, padding: [24, 24] }); b.textContent = all ? 'Problem area' : 'Whole lines'; }; return d; };
  ctl.addTo(map);
  map.fitBounds(fit, { padding: [24, 24] });
  map.on('zoomend moveend', sync);
  sync();
  setTimeout(() => { if (map !== changeMap || !map._loaded) return; map.invalidateSize(); map.fitBounds(fit, { padding: [24, 24] }); sync(); }, 60);
  $('chg-below').onclick = null;
}

// ---------- LIRR and Metro-North service-change map ----------
// The same two views as the subway map, for LIRR and Metro-North notices
// that change where trains go: stops skipped, buses replacing trains,
// suspensions. The MTA's LIRR notices name the branch and the stations
// affected (ids match docs/lirr-data.json, built by scripts/build-lirr-data.py);
// Metro-North's often name only the line and a stretch ("Buses replace trains
// between Bridgeport and Waterbury"), read from docs/mnr-data.json
// (scripts/build-mnr-data.py), which has each line's stations in order:
//   view 1: the branch, with the affected stations crossed out (skipped) or
//           the stretch between them dashed (buses / no trains), and You are
//           here: the board's own station (HUB.lirrStop, HUB.mnrStop);
//   view 2: the MTA's own text (how to get around it), with the affected
//           stations listed (tap to zoom; directions in Google or Apple Maps).
const LIRR_CHANGE = /suspend|substitute bus|stops skipped|reroute|single track|service change|no service/i;
let lirrData = null, lirrDataLoading = null;
function loadLirrData() {
  if (lirrData) return Promise.resolve(lirrData);
  if (!lirrDataLoading) {
    const v = BOARD_V;
    lirrDataLoading = fetch(`lirr-data.json?v=${v}`).then((r) => { if (!r.ok) throw new Error('LIRR map data did not load'); return r.json(); })
      .then((d) => (lirrData = d)).catch((e) => { lirrDataLoading = null; throw e; });
  }
  return lirrDataLoading;
}
loadLirrData().then(() => renderServiceNotices()).catch(() => {});
// Metro-North's lines, on the boards that show its notices (owner, Dec 14:
// "Be sure to check if a map is justified for all advisories": "Buses replace
// trains between Bridgeport and Waterbury" had none).
let mnrData = null, mnrDataLoading = null;
function loadMnrData() {
  if (mnrData) return Promise.resolve(mnrData);
  if (!mnrDataLoading) {
    mnrDataLoading = fetch(`mnr-data.json?v=${BOARD_V}`).then((r) => { if (!r.ok) throw new Error('Metro-North map data did not load'); return r.json(); })
      .then((d) => (mnrData = d)).catch((e) => { mnrDataLoading = null; throw e; });
  }
  return mnrDataLoading;
}
if ((HUB.rails || []).includes('mnr')) loadMnrData().then(() => renderServiceNotices()).catch(() => {});
const railNet = (c) => (c === 'lirr' ? lirrData : c === 'mnr' ? mnrData : null);

// The stations a notice names a stretch by ("between Bridgeport and
// Waterbury"), on its lines (or any line, when it names none): each line
// with both, the stations from one to the other.
const railNm = (x) => String(x || '').toLowerCase().replace(/\bmount\b/g, 'mt').replace(/[^a-z0-9]+/g, ' ').trim();
function railStretch(n, D) {
  const m = /\bbetween\s+(.+?)\s+and\s+(.+?)(?=[.,;:\n]|\s+(?:on|from|until|through|during|due|because|while|for|as)\b|$)/i.exec(String(n.text || ''));
  const out = { routes: [], affected: new Set() };
  if (!m) return out;
  const named = (n.lines || []).filter((r) => D.routes[r]);
  for (const r of named.length ? named : Object.keys(D.routes)) {
    const order = D.routes[r].order || [];
    const a = order.findIndex((id) => railNm(D.stops[id][0]) === railNm(m[1])), b = order.findIndex((id) => railNm(D.stops[id][0]) === railNm(m[2]));
    if (a < 0 || b < 0 || a === b || !(D.shapes[r] || []).length) continue;
    out.routes.push(r);
    order.slice(Math.min(a, b), Math.max(a, b) + 1).forEach((id) => out.affected.add(id));
  }
  return out;
}

function lirrModel(n) {
  const D = n && railNet(n.carrier);
  if (!D || !LIRR_CHANGE.test(n.type)) return null;
  let routes = Object.keys(n.affected || {}).filter((r) => D.routes[r] && (D.shapes[r] || []).length);
  let affected = new Set(routes.flatMap((r) => n.affected[r]).filter((id) => D.stops[id]));
  if (!affected.size) ({ routes, affected } = railStretch(n, D));
  if (!routes.length || !affected.size) return null;
  const kind = /bus/i.test(n.type) ? 'bus' : /skipped/i.test(n.type) ? 'skip' : 'off';
  const text = String(n.desc || '').split(/what.?s happening\?/i)[0].trim();
  // You are here: the board's own station on this railroad, if it has one
  // (Dec 14 sweep: every LIRR map said Penn Station, even at Jamaica).
  const at = n.carrier === 'lirr' ? HUB.lirrStop : HUB.mnrStop;
  return { n, lirr: true, D, routes, affected, kind, text, here: at && D.stops[at] ? at : null };
}

// A station's place, on a railroad's data.
const railLL = (D, id) => [D.stops[id][1], D.stops[id][2]];
// The branches calling at a station, as small chips in their colours.
// (The LIRR's City Terminal Zone is left out: it's the shared stretch Penn-Jamaica.)
const lirrBranchesAt = (D, id) => Object.entries(D.routes).filter(([r, x]) => !(D === lirrData && r === '12') && x.stops.includes(id)).map(([, x]) => x);
const lirrChip = (x) => `<span class="lchip" style="background:${esc(x.color)};color:${esc(x.text)}">${esc(x.name.replace(/ Branch$| Service$| Line$/, ''))}</span>`;
// A branch's track cut into station-to-station pieces; a piece between two
// affected stations is part of the change (buses or no trains there).
function lirrSegments(D, route, affected) {
  const P = (id) => railLL(D, id);
  const ids = [...new Set([...D.routes[route].stops, ...affected])].filter((id) => D.stops[id]);
  const segs = [];
  for (const path of D.shapes[route] || []) {
    const on = ids.map((id) => ({ id, ...along(path, P(id)) })).filter((x) => x.d < 0.003).sort((a, b) => a.s - b.s);
    for (let i = 0; i < on.length - 1; i++) {
      const a = on[i], b = on[i + 1];
      segs.push({ pts: between(path, a.s, b.s, P(a.id), P(b.id)), hit: affected.has(a.id) && affected.has(b.id) });
    }
  }
  return segs;
}

async function openLirrChange(model, view) {
  const { n, D, routes, affected, kind, text } = model;
  const P = (id) => railLL(D, id), r0 = D.routes[routes[0]];
  $('chg-kind').textContent = friendlyType(n.type);
  const sw = kind === 'skip' ? '' : `<li><span class="sw ${kind === 'bus' ? 'bus' : 'off'}"></span>${kind === 'bus' ? 'Buses replace trains' : 'No trains'}</li>`;
  if (view === 1) {
    $('chg-h').innerHTML = `<span class="plate ${esc(n.carrier)}">${esc(CARRIERS[n.carrier] || '')}</span> ${esc(n.text)}`;
    $('chg-top').innerHTML = `<ul class="cm-key">
        <li><span class="sw" style="border-color:${esc(r0.color)}"></span>${esc(routes.map((r) => D.routes[r].name).join(', '))}</li>
        ${kind === 'skip' ? '<li><span class="sw off"></span>Station skipped</li>' : sw}
      </ul>
      ${text ? '<button type="button" class="cm-go" data-view="2">How to get around this <span aria-hidden="true">→</span></button>' : liveDirectionsHtml()}`;
    $('chg-below').innerHTML = zoomListHtml([...affected].filter((id) => D.stops[id]).map((id) => ({ name: D.stops[id][0], attr: zoomAt(P(id)), tag: kind === 'skip' ? 'Skipped' : kind === 'bus' ? 'Buses' : 'No trains', cls: 'off' })));
  } else {
    $('chg-h').innerHTML = 'Getting around it';
    $('chg-top').innerHTML = `<button type="button" class="cm-back" data-view="1">← Whole ${n.carrier === 'lirr' ? 'branch' : 'line'}</button><p class="cm-sum">${esc(n.text)}</p>`;
    const cards = [...affected].map((id, i) => {
      const d = directionsTo(P(id), D.stops[id][0]);
      return `<li class="cm-stn"><button type="button" class="cm-zoom" data-zoom="l${i}"><b>${esc(D.stops[id][0])}</b></button>
        <span class="lchips">${lirrBranchesAt(D, id).map(lirrChip).join('')}</span>
        <span class="cm-dir">Directions: <a href="${esc(d.google)}" target="_blank" rel="noopener">Google Maps</a> · <a href="${esc(d.apple)}" target="_blank" rel="noopener">Apple Maps</a></span></li>`;
    }).join('');
    $('chg-below').innerHTML = `<h3 class="cm-h">Stations affected · tap to zoom in</h3><ul class="cm-stns">${cards}</ul>
      <h3 class="cm-h">From the MTA</h3><div class="cm-mta">${mtaTextHtml(text)}</div>${liveDirectionsHtml()}`;
  }
  const dialog = $('change');
  if (!dialog.open) { dialog.showModal(); sheetEntry(); }
  dialog.querySelector('.cm-body').scrollTop = 0;
  const box = $('chg-map');
  box.hidden = false;
  try {
    const Lf = await loadLeaflet();
    if (!changeOpen || changeOpen.id !== n.id || changeOpen.view !== view) return;
    if (changeMap) changeMap.remove();
    changeMap = Lf.map(box, { zoomSnap: 0.25, scrollWheelZoom: false });
    Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, className: 'cm-tiles',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · Lines: MTA',
    }).addTo(changeMap);
    drawLirrChange(changeMap, model, view);
  } catch (e) {
    console.warn('Rail map:', e);
    box.hidden = true;
  }
}

function drawLirrChange(map, model, view) {
  const { D, routes, affected, kind, here } = model;
  const P = (id) => railLL(D, id);
  const casing = (pts, w) => L.polyline(pts, { color: '#fff', weight: w + 4, interactive: false }).addTo(map);
  // The rest of the railroad in each branch's own colour, thinner and
  // lighter, so the way from here to the affected branch shows.
  for (const [r, paths] of Object.entries(D.shapes)) {
    if (routes.includes(r)) continue;
    for (const path of paths) L.polyline(path, { color: D.routes[r].color, weight: 3, opacity: 0.55, interactive: false }).addTo(map);
  }
  const all = [];
  for (const r of routes) {
    const color = D.routes[r].color;
    const segs = lirrSegments(D, r, affected);
    for (const s of segs) casing(s.pts, 6);
    for (const s of segs) {
      all.push(...s.pts);
      if (s.hit && kind !== 'skip') {
        L.polyline(s.pts, kind === 'bus'
          ? { color: '#222', weight: 4, dashArray: '2 7', lineCap: 'round', interactive: false }
          : { color: '#8f8f8f', weight: 5, dashArray: '8 7', interactive: false }).addTo(map);
      } else L.polyline(s.pts, { color, weight: 6, interactive: false }).addTo(map);
    }
    for (const id of D.routes[r].stops) {
      if (!D.stops[id]) continue;
      const hit = affected.has(id);
      L.circleMarker(P(id), { radius: hit ? 5 : 3.5, weight: 2, color: hit ? '#c0392b' : '#1b1b1b', fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(map);
    }
  }
  // Labels: You are here, each affected station (here's own label says so
  // when it's one of them).
  const name = (id) => D.stops[id][0];
  const labels = [];
  const note = kind === 'skip' ? 'Skipped' : kind === 'bus' ? 'Buses' : 'No trains';
  if (here) labels.push({ at: P(here), must: true, cls: 'here', html: `★ ${esc(name(here))}<small>You are here${affected.has(here) ? ` · ${note}` : ''}</small>`, w: textWidth(name(here)) + 10, h: 36 });
  for (const id of affected) if (id !== here) labels.push({ at: P(id), must: view === 2 || affected.size <= 6, cls: 'off', html: `${esc(name(id))}<small style="color:#ffd9d3">${note}</small>`, w: textWidth(name(id)), h: 36 });
  const labelLayer = L.layerGroup().addTo(map), ring = L.layerGroup().addTo(map);
  let selected = null; // a station tapped in the list gets a fuller label instead
  const sync = () => placeLabels(map, labelLayer, labels.filter((x) => !selected || !L.latLng(x.at).equals(L.latLng(P(selected)))));
  const pts = view === 2 ? [...affected].map(P) : [...all, ...(here ? [P(here)] : [])];
  const fit = L.latLngBounds(pts).pad(view === 2 ? 0.4 : 0.05);
  map.fitBounds(fit, { padding: [24, 24], maxZoom: 14 });
  map.on('zoomend moveend', sync); sync();
  setTimeout(() => { map.invalidateSize(); map.fitBounds(fit, { padding: [24, 24], maxZoom: 14 }); sync(); }, 60);
  $('chg-below').onclick = (e) => {
    const b = e.target.closest('[data-zoom]');
    if (!b) return;
    const id = [...affected][+b.dataset.zoom.slice(1)];
    $('chg-below').querySelectorAll('[data-zoom]').forEach((x) => x.setAttribute('aria-pressed', x === b));
    ring.clearLayers();
    L.marker(P(id), { interactive: false, zIndexOffset: 2000, icon: L.divIcon({ className: '', iconSize: [0, 0], html: '<div class="cm-ring"></div>' }) }).addTo(ring);
    // The station's name and the branches that call there, beside it.
    L.marker(P(id), { interactive: false, zIndexOffset: 2100, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="cm-label lstation" style="transform:translate(-50%,24px)">${esc(D.stops[id][0])}${affected.has(id) ? `<small style="color:#c0392b">${kind === 'skip' ? 'Skipped' : kind === 'bus' ? 'Buses replace trains' : 'No trains'}</small>` : ''}<span class="lchips">${lirrBranchesAt(D, id).map(lirrChip).join('')}</span></div>` }) }).addTo(ring);
    selected = id; sync();
    map.flyTo(P(id), 14.5, { duration: 0.8 });
    $('chg-map').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };
}
const lirrModels = () => ((board && board.notices && board.notices.rail) || []).map(lirrModel).filter(Boolean);

// ---------- PATH maps, NJ Transit fallback guides, delay options ----------
// PATH's stations and lines (stations are fixed; lines drawn station to
// station, side by side where they share track, like PATH's own map).
const PATH_STATIONS = {
  NWK: ['Newark Penn Station', 40.7347, -74.1640], HAR: ['Harrison', 40.7390, -74.1558],
  JSQ: ['Journal Square', 40.7331, -74.0628], GRV: ['Grove St', 40.7197, -74.0430],
  EXP: ['Exchange Place', 40.7164, -74.0329], WTC: ['World Trade Center', 40.7118, -74.0110],
  NEW: ['Newport', 40.7268, -74.0340], HOB: ['Hoboken', 40.7352, -74.0291],
  CHR: ['Christopher St', 40.7330, -74.0071], '09S': ['9 St', 40.7342, -73.9989],
  '14S': ['14 St', 40.7374, -73.9969], '23S': ['23 St', 40.7429, -73.9929], '33S': ['33 St', 40.7489, -73.9883],
};
const PATH_LINES = [
  { id: 'NWK-WTC', name: 'Newark–WTC', color: '#D93A30', off: -3, stops: ['NWK', 'HAR', 'JSQ', 'GRV', 'EXP', 'WTC'] },
  { id: 'HOB-WTC', name: 'Hoboken–WTC', color: '#65C100', off: 3, stops: ['HOB', 'NEW', 'EXP', 'WTC'] },
  { id: 'JSQ-33', name: 'Journal Square–33 St', color: '#FF9900', off: 3, stops: ['JSQ', 'GRV', 'NEW', 'CHR', '09S', '14S', '23S', '33S'] },
  { id: 'HOB-33', name: 'Hoboken–33 St', color: '#4D92FB', off: -3, stops: ['HOB', 'CHR', '09S', '14S', '23S', '33S'] },
];
const PP = (c) => [PATH_STATIONS[c][1], PATH_STATIONS[c][2]];
const pathChip = (ln) => `<span class="lchip" style="background:${ln.color};color:${ln.id === 'JSQ-33' ? '#1b1b1b' : '#fff'}">${esc(ln.name)}</span>`;

// A shared map frame for these sheets.
function openSheet() {
  const d = $('change');
  if (!d.open) { d.showModal(); sheetEntry(); }
  d.querySelector('.cm-body').scrollTop = 0;
}
async function freshMap() {
  const Lf = await loadLeaflet();
  const box = $('chg-map');
  box.hidden = false;
  if (changeMap) changeMap.remove();
  changeMap = Lf.map(box, nycMap({ zoomSnap: 0.25, scrollWheelZoom: false }));
  Lf.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 18, className: 'cm-tiles',
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · PATH: Port Authority',
  }).addTo(changeMap);
  return changeMap;
}

// PATH's network with each line in a state: 'run' (normal), 'focus' (the
// route to take), 'delay', 'off' (no trains), 'faint' (not part of this).
// `marks`: station code -> label text; flagged stations get a red ring.
function drawPathMap(map, { state = {}, marks = {}, flagged = [], fit = null, near = false }) {
  // (The map needs its view before anything is drawn on it.)
  // `near`: zoomed to a problem spot (Penn only included when it's close by).
  const pts0 = (fit || Object.keys(PATH_STATIONS)).map(PP);
  const b = L.latLngBounds(near && !fit.some((c) => ['33S', '23S', '14S'].includes(c)) ? pts0 : [PENN_LL, ...pts0]);
  map.fitBounds(b, { padding: [28, 28] });
  const lines = L.layerGroup().addTo(map);
  const draw = () => {
    lines.clearLayers();
    for (const ln of PATH_LINES) {
      const s = state[ln.id] || 'run';
      const pts = offsetLine(map, ln.stops.map(PP), ln.off);
      if (s === 'faint') { L.polyline(pts, { color: ln.color, weight: 3, opacity: 0.35, interactive: false }).addTo(lines); continue; }
      L.polyline(pts, { color: '#fff', weight: s === 'focus' || s === 'delay' ? 11 : 9, interactive: false }).addTo(lines);
      if (s === 'off') L.polyline(pts, { color: '#8f8f8f', weight: 5, dashArray: '8 7', interactive: false }).addTo(lines);
      else L.polyline(pts, { color: ln.color, weight: s === 'focus' || s === 'delay' ? 7 : 5, interactive: false }).addTo(lines);
      if (s === 'delay') L.polyline(pts, { color: '#1b1b1b', weight: 2, dashArray: '1 9', lineCap: 'round', interactive: false }).addTo(lines);
    }
  };
  map.whenReady(draw); map.on('zoomend', draw);
  // The walk from the hub (Penn, Herald Sq) to PATH's 33 St station.
  L.polyline([PENN_LL, PP('33S')], { color: '#222', weight: 4, dashArray: '2 7', lineCap: 'round', interactive: false }).addTo(map);
  for (const c of Object.keys(PATH_STATIONS)) {
    const red = flagged.includes(c);
    L.circleMarker(PP(c), { radius: red ? 6 : 4, weight: 2, color: red ? '#c0392b' : '#1b1b1b', fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(map);
  }
  // Penn and PATH's 33 St are a block apart: one label for both.
  const at33 = flagged.includes('33S') ? `PATH 33 St: ${(marks['33S'] || '').toLowerCase()}` : `${HUB.pathWalk || 5} min walk to PATH 33 St`;
  const labels = [{ at: PENN_LL, must: true, cls: 'here', html: `★ ${esc(HUB.id === 'nyp' ? 'Penn Station' : HUB.name)}<small${flagged.includes('33S') ? ' style="color:#c0392b"' : ''}>${esc(at33)}</small>`, w: Math.round(at33.length * 6.2 + 20), h: 36 }];
  for (const [c, text] of Object.entries(marks)) if (c !== '33S') labels.push({ at: PP(c), must: true, cls: flagged.includes(c) ? 'off' : '', html: `${esc(PATH_STATIONS[c][0])}${text ? `<small${flagged.includes(c) ? ' style="color:#ffd9d3"' : ''}>${esc(text)}</small>` : ''}`, w: textWidth(Math.max(PATH_STATIONS[c][0].length, text.length) > 18 ? text : PATH_STATIONS[c][0]) + 10, h: text ? 36 : 26 });
  for (const ln of PATH_LINES) {
    const s = state[ln.id];
    if ((s === 'delay' || s === 'off') && !near) { const mid = ln.stops[Math.floor(ln.stops.length / 2)]; labels.push({ at: PP(mid), must: true, cls: 'off', html: `${esc(ln.name)}<small style="color:#ffd9d3">${s === 'off' ? 'No trains' : 'Delays'}</small>`, w: textWidth(ln.name), h: 36 }); }
  }
  // Every station named where there's room (owner, Nov 24), after the ones that must show.
  for (const c of Object.keys(PATH_STATIONS)) if (c !== '33S' && !(c in marks)) labels.push({ at: PP(c), html: esc(PATH_STATIONS[c][0]), w: textWidth(PATH_STATIONS[c][0]) + 10, h: 26 });
  const layer = L.layerGroup().addTo(map);
  const sync = () => placeLabels(map, layer, labels);
  map.on('zoomend moveend', sync); sync();
  setTimeout(() => { map.invalidateSize(); map.fitBounds(b, { padding: [28, 28] }); sync(); draw(); }, 60);
}

// ---------- PATH alerts as maps ----------
// PATH writes its lines as "JSQ-33", "NWK-WTC", "HOB-33", "HOB-WTC"; each
// sentence says what's happening to the lines it names ("JSQ-33 delayed",
// "NWK-WTC, HOB-WTC, HOB-33 running"). Station problems (an elevator out of
// service) name the station in the first sentence.
const PATH_PAIR = /\b(NWK|JSQ|HOB|33|WTC)\s*-\s*(NWK|JSQ|HOB|33|WTC)\b/g;
function pathLineFor(a, b) {
  const ln = PATH_LINES.find((x) => { const [p, q] = x.id.split('-'); return (a === p && b === q) || (a === q && b === p); });
  return ln ? ln.id : null;
}
// (With PATH's own short names too: "elevators at HOB & EX PL"; owner, Nov 26: an alert written that way was missed.)
const PATH_NAMES = [['33S', /\b33(rd)? St/i], ['23S', /\b23(rd)? St/i], ['14S', /\b14(th)? St/i], ['09S', /\b9(th)? St/i], ['CHR', /Christopher|\bCHR\b/i],
  ['HOB', /Hoboken|\bHOB\b/i], ['NEW', /Newport|\bNWPT\b/i], ['EXP', /Exchange P|\bEX\.? ?PL\b|\bEXP\b/i], ['GRV', /Grove|\bGRV\b/i], ['JSQ', /Journal Sq|\bJSQ\b/i], ['HAR', /Harrison|\bHAR\b/i], ['NWK', /Newark|\bNWK\b/i], ['WTC', /World Trade|\bWTC\b/i]];
function pathModel(n) {
  if (!n || n.carrier !== 'path') return null;
  const text = String(n.text || '');
  const state = {};
  for (const clause of text.split(/[.;]\s+/)) {
    const ids = [...clause.matchAll(PATH_PAIR)].map((m) => pathLineFor(m[1], m[2])).filter(Boolean);
    if (!ids.length) continue;
    const s = /suspend|no service|not running|no trains/i.test(clause) ? 'off' : /delay|slow|congest/i.test(clause) ? 'delay' : /running|resum|normal/i.test(clause) ? 'run' : 'delay';
    for (const id of ids) if (!state[id] || s !== 'run') state[id] = s;
  }
  // "JSQ-33 via HOB" (late nights, weekends) runs through Hoboken: both 33 St lines.
  if (/\bJSQ\s*-\s*33\b[^.]*\bvia\s+HOB\b/i.test(text) && state['JSQ-33'] && !state['HOB-33']) state['HOB-33'] = state['JSQ-33'];
  // A notice for every train, naming no line ("Overnight trains may leave up to
  // 10 minutes late"; owner, Nov 26: such alerts got no pill): all lines delayed.
  if (!Object.keys(state).length && /\b(overnight|all|PATH)\s+trains?\b|\bsystem-?wide\b/i.test(text) && /\b(late|delay|slow|wait)/i.test(text)) {
    for (const ln of PATH_LINES) state[ln.id] = /suspend|no service|not running/i.test(text) ? 'off' : 'delay';
  }
  // (Parentheses only say where trains go: "elevator … (trains to 33 St and WTC)".)
  const first = text.replace(PATH_PAIR, ' ').split(/\.\s/)[0].replace(/\([^)]*\)/g, ' ');
  const issue = /elevator|escalator/i.test(first) ? 'Elevator out of service' : /closed|bypass|skip/i.test(first) ? 'Closed or skipped' : '';
  const flagged = issue ? PATH_NAMES.filter(([, re]) => re.test(first)).map(([c]) => c) : [];
  // Where a delay comes from, in PATH's words: "Crew reported a track
  // condition at 14 St" -> 14 St, "Track condition" (owner, Nov 24: the map
  // should zoom to it and say so, like the MTA map).
  const rest = text.replace(PATH_PAIR, ' ');
  const spots = Object.keys(state).length ? PATH_NAMES.filter(([c, re]) => re.test(rest) && !flagged.includes(c)).map(([c]) => c) : [];
  const cm = rest.match(/\b(track condition|signal (?:problem|issue|trouble)s?|disabled train|switch (?:problem|issue)s?|power (?:problem|issue|outage)s?|police activity|medical emergency|sick passenger|equipment (?:problem|issue)s?|congestion|construction|maintenance|flooding|fire)\b/i);
  const cause = cm ? cm[1].charAt(0).toUpperCase() + cm[1].slice(1).toLowerCase() : 'Delays here';
  if (!Object.keys(state).length && !flagged.length) return null;
  return { n, state, flagged, issue, spots, cause };
}
// A pill for PATH trains from 33 St on a line an open PATH alert says is
// delayed or suspended (Journal Square via Hoboken uses both 33 St lines).
// A train leaving within 2 min of a scheduled departure to the same place
// is running on time.
function pathOnTime(dest, epoch) {
  if (!pathSchedule || !epoch) return false;
  for (const off of [-1, 0, 1]) {
    const day = pathKey(nyNow(off)); // PATH's own timetable by the real day (weekend on holidays)
    for (const d of pathSchedule.days[day] || []) if (d.to === dest && Math.abs(minsToEpoch(off * 1440 + d.t) - epoch) <= 120) return true;
  }
  return false;
}
function pathTrouble(dest, epoch) {
  const ids = /via/i.test(dest) ? ['JSQ-33', 'HOB-33'] : /journal/i.test(dest) ? ['JSQ-33'] : /hoboken/i.test(dest) ? ['HOB-33'] : [];
  let worst = '';
  for (const m of pathModels()) for (const id of ids) {
    if (m.state[id] === 'off') worst = 'off';
    else if (m.state[id] === 'delay' && !worst) worst = 'delay';
  }
  // PATH trains start at 33 St, so they leave on time even when the delay is
  // further along (Nov 24: "track condition at 14 St"): unlike the subway,
  // where Penn is mid-route, an on-time departure here doesn't mean an on-time
  // trip, so the pill stays while PATH's notice applies.
  const ns = pathModels().filter((m) => ids.some((id) => m.state[id] === 'off' || m.state[id] === 'delay')).map((m) => m.n);
  if (worst === 'off') return dropPill(`path|${dest}|off`, 'Suspended', 'warn', ns);
  if (worst === 'delay') return dropPill(`path|${dest}|delay`, 'Delays', 'warn', ns);
  // A station closed or skipped where this train stops. (Elevators get no
  // pill: owner, Nov 26. They stay in the PATH alerts.)
  const stops = new Set(PATH_LINES.filter((ln) => ids.includes(ln.id)).flatMap((ln) => ln.stops)); // (via Hoboken: both lines' stops)
  const at = pathModels().filter((m) => m.issue && /closed|skip/i.test(m.issue) && m.flagged.some((c) => stops.has(c)));
  if (at.length) return dropPill(`path|${dest}|closed`, 'Station closed', 'warn', at.map((m) => m.n));
  // "All late trains" (the subway panel's toggle): a train 5+ min behind.
  if (allLatePills && epoch) {
    const late = pathLateBy(dest, epoch);
    if (late != null && late >= LATE_PILL_MIN * 60) return warnPill(`${Math.round(late / 60)} min late`);
  }
  return '';
}
// How late a live PATH train from 33 St is, in seconds (null if unknown).
// 33 St is where the trains start, and they don't leave early, so a train
// due after a scheduled departure (and before the next) is that departure
// running late: measured from the latest scheduled time at or before it.
function pathLateBy(dest, epoch) {
  if (!pathSchedule || !epoch) return null;
  // Within 2 min of a scheduled departure (either side) is on time.
  if (pathOnTime(dest, epoch)) return 0;
  let best = null;
  for (const off of [-1, 0, 1]) {
    const day = pathKey(nyNow(off)); // PATH's own timetable by the real day (weekend on holidays)
    for (const d of pathSchedule.days[day] || []) {
      if (d.to !== dest) continue;
      const t = minsToEpoch(off * 1440 + d.t);
      if (t <= epoch + 60 && (best == null || t > best)) best = t;
    }
  }
  return best != null && epoch - best < 60 * 60 ? Math.max(0, epoch - best) : null;
}
const pathModels = () => ((board && board.notices && board.notices.path) || []).map(pathModel).filter(Boolean);

async function openPathIssue(m) {
  const { n, state, flagged, issue } = m;
  changeOpen = { id: n.id, view: 1 };
  $('chg-kind').textContent = `PATH · ${n.type}`;
  $('chg-h').innerHTML = esc(n.text.split(/\.\s/)[0]);
  const key = [];
  if (Object.values(state).includes('delay')) key.push('<li><span class="sw" style="border-color:#888;border-top-style:dotted"></span>Delays</li>');
  if (Object.values(state).includes('off')) key.push('<li><span class="sw off"></span>No trains</li>');
  if (flagged.length) key.push(`<li><span class="sw" style="border-color:#c0392b"></span>${esc(issue)}</li>`);
  if ((m.spots || []).length) key.push(`<li><span class="ring-key"></span>${esc(m.cause)}</li>`);
  $('chg-top').innerHTML = `<ul class="cm-key">${key.join('')}</ul>`;
  const running = PATH_LINES.filter((ln) => state[ln.id] === 'run');
  const cards = flagged.map((c) => {
    const d = directionsTo(PP(c), `PATH ${PATH_STATIONS[c][0]}`);
    return `<li class="cm-stn"><button type="button" class="cm-zoom" data-pzoom="${c}"><b>${esc(PATH_STATIONS[c][0])}</b></button><span class="cm-dir">Directions: <a href="${esc(d.google)}" target="_blank" rel="noopener">Google Maps</a> · <a href="${esc(d.apple)}" target="_blank" rel="noopener">Apple Maps</a></span></li>`;
  }).join('');
  $('chg-below').innerHTML = `${running.length ? `<h3 class="cm-h">Running normally</h3><p class="lchips">${running.map(pathChip).join('')}</p>` : ''}
    ${cards ? `<h3 class="cm-h">Station</h3><ul class="cm-stns">${cards}</ul>` : ''}
    <h3 class="cm-h">From PATH</h3><div class="cm-mta"><p>${esc(n.text)}</p></div>${liveDirectionsHtml()}`;
  openSheet();
  try {
    const map = await freshMap();
    const marks = {};
    for (const c of flagged) marks[c] = issue;
    for (const c of m.spots || []) marks[c] = m.cause;
    // Zoomed to where it's happening: the station(s) PATH names and the ones
    // either side on the affected lines (and 33 St, if those lines reach it).
    let fit = null;
    if ((m.spots || []).length || flagged.length) {
      const ids = new Set([...(m.spots || []), ...flagged]);
      for (const ln of PATH_LINES) if (state[ln.id] && state[ln.id] !== 'run') ln.stops.forEach((c, i) => { if (ids.has(c)) { if (ln.stops[i - 1]) ids.add(ln.stops[i - 1]); if (ln.stops[i + 1]) ids.add(ln.stops[i + 1]); } });
      fit = [...ids];
    }
    drawPathMap(map, { state, marks, flagged: [...flagged, ...(m.spots || [])], fit, near: !!fit });
    $('chg-below').onclick = (e) => { const b = e.target.closest('[data-pzoom]'); if (b) map.flyTo(PP(b.dataset.pzoom), 15, { duration: 0.8 }); };
  } catch (e) { console.warn('PATH map:', e); $('chg-map').hidden = true; }
}

