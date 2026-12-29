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
// (And a line that doesn't run on a holiday, Dec 25: "[B] service is not operating
// because subways are running on a Sunday schedule", type "No Scheduled Service".)
const CHANGE_TYPES = /suspend|reroute|no scheduled service/i;
const NO_SCHEDULED = /no scheduled service/i;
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
  // (And "[R] runs via Roosevelt Island [F] from 57 St-7 Av to 36 St", Dec 25: a
  // place before the line; and "via the [R] in both directions between Canal St
  // and DeKalb Av": unread, its map had "No trains" at the stops it does make.)
  const said = new RegExp(`\\[${route}\\][^.]*\\b(?:runs?|running|operates?|operating|travels?|go(?:es)?|(?:are |is )?rerouted(?: in both directions)?)\\s+via (?:the )?(?:[A-Z][^.[\\]]{0,30} )?\\[`);
  for (const sentence of String(desc || '').split(/\n|(?<=\.)\s+(?=[A-Z\[])/).filter((x) => said.test(x))) {
    const out = [];
    let from = null;
    for (const m of sentence.matchAll(/via (?:the )?(?:[A-Z][^.[\]]{0,30} )?\[([A-Z0-9]{1,2})\](?: in both directions)?(?: (?:from|between) (.+?))? (?:to|and) (.+?)(?= and via|,|\.|$)/g)) {
      const line = m[1];
      if (!subwayData.routes[line]) continue;
      const a = m[2] ? findStation(m[2], [line]) : from;
      const b = findStation(m[3], [line]);
      if (a && b) out.push({ line, from: a, to: b });
      from = b;
    }
    if (out.length === 1) Object.assign(out[0], viaStops(desc, out[0]));
    if (out.length) return out;
  }
  return [];
}
// The stops of a temporary route, when the notice lists them ("Trains stop at
// Lexington Av/63 St, Roosevelt Island and 21 St-Queensbridge."), in the order
// they come. They say where it goes when one end isn't on the other line (the R
// via the F leaves its own track at 57 St-7 Av; the F's 57 St is another station).
// { stops: on the other line; at: every platform those names cover, so "62 St/New
// Utrecht Av" (the D via the N) is New Utrecht Av, and 62 St isn't closed }.
function viaStops(desc, { line, from }) {
  const m = /\btrains stop at ([^.\n]+)/i.exec(String(desc || ''));
  if (!m) return {};
  const at = m[1].split(/,\s*(?:and\s+)?|\s+and\s+/).flatMap((x) => findStations(x, [line]));
  const stops = [...new Set(at)].filter((id) => stationLines(id).has(line));
  const far = (id) => { const [a, b] = LL(id), [c, d] = LL(from); return Math.hypot(a - c, (b - d) * 0.76); };
  if (stops.length > 1 && far(stops[0]) > far(stops[stops.length - 1])) stops.reverse();
  return stops.length ? { stops, at } : {};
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
  // (The R has a 36 St in Queens and one in Brooklyn: the one nearer the change.)
  const off = (id) => Math.min(...near.filter((x) => subwayData.stops[x]).map((x) => Math.hypot(LL(x)[0] - LL(id)[0], LL(x)[1] - LL(id)[1])));
  const one = (hits) => (hits.length > 1 && near.length ? [...hits].sort((a, b) => off(a) - off(b))[0] : hits[0]);
  const hit = one(pool.filter((id) => nm(id) === q)) || one(pool.filter((id) => ` ${nm(id)} `.includes(` ${q} `)));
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
  const head = String(n.text || '');
  if (!subwayShapes) {
    if (!inferShapesAsked) { inferShapesAsked = true; loadSubwayShapes().then(() => { if (board && board.notices) { renderNotices(); renderServiceNotices(); renderAlertsTab(); } }).catch(() => {}); }
    return {};
  }
  const lines = [...new Set([...bulletsIn(head), ...(n.lines || [])])].filter((r) => subwayData.routes[r]);
  if (SKIP_TYPES.test(n.type)) return inferSkipped(n, lines);
  if (/reroute/i.test(n.type)) {
    const out = inferVia(n, lines);
    if (Object.keys(out).length) return out;
  }
  return inferBetween(head, lines);
}
// A line's stations in "between A and B", along its track.
function inferBetween(head, lines) {
  // (A name ends at a dash between spaces: "between 36 St and Bay Ridge-95 St -
  // Late night [R] service is suspended", Dec 25.)
  const m = /\bbetween (.+?) and (.+?)(?:\.(?:\s|$)|[;,\n]|\s+[-\u2013\u2014]\s|$)/i.exec(head.replace(/\[[^\]]*\]/g, ' '));
  if (!m) return {};
  const same = (id, text) => { const a = nameParts(stationName(id)), b = nameParts(text); return a.length && a.every((x) => b.includes(x)) && b.every((x) => a.includes(x)); };
  const part = (id, text) => { const a = nameParts(stationName(id)), b = nameParts(text); return b.length && b.every((x) => a.includes(x)); };
  const named = (ids, text) => { const x = ids.filter((id) => same(id, text)); return x.length ? x : ids.filter((id) => part(id, text)); };
  const from = m[1].replace(/,\s*(?:the )?(?:Brooklyn|Manhattan|Queens|Bronx|Staten Island)\s*$/i, '');
  const out = {};
  for (const r of lines) {
    const ids = lineStations(r);
    // (Two stations on one line can share a name, the R's 36 St in Queens and in
    // Brooklyn: the pair closest together along the line.)
    const stretch = (to, also = []) => {
      let best = null;
      for (const a of named(ids, from)) for (const b of to) {
        const x = a !== b && lineStretch(r, a, b, also);
        if (x && (x.ids.length || x.ends.length) && (!best || x.km < best.km)) best = x;
      }
      return best ? [...best.ids, ...best.ends] : [];
    };
    // ("Lefferts Blvd/Howard Beach-JFK Airport": the ends of two branches.)
    const two = named(ids, m[2]).length ? [] : m[2].split('/').map((x) => named(ids, x));
    const got = two.length > 1 && two.every((x) => x.length) ? two.flatMap((to) => stretch(to, two.flat())) : stretch(named(ids, m[2]));
    if (got.length) out[r] = [...new Set(got)];
  }
  return out;
}
const lineStations = (r) => subwayData.routes[r].normal.filter((id) => subwayData.stops[id]);
// A line's stations on the tracks a tenth of its trips or more take (none until
// the tracks have loaded).
function regularStations(r) {
  const paths = (subwayShapes && subwayShapes[r]) || [], use = subwayShapesUse && subwayShapesUse[r];
  const total = use && use.length === paths.length ? use.reduce((t, u) => t + u.n, 0) || 1 : 0;
  const keep = paths.filter((p, i) => !total || use[i].n / total >= 0.1);
  return lineStations(r).filter((id) => keep.some((p) => isOn(p, along(p, LL(id)))));
}
// A line's stations between the first and last of `listed` along each of its
// tracks (the MTA's list for the B leaves out Atlantic Av and 7 Av).
function withinListed(r, listed) {
  return ((subwayShapes && subwayShapes[r]) || []).flatMap((p) => {
    const at = lineStations(r).map((id) => ({ id, ...along(p, LL(id)) })).filter((x) => isOn(p, x));
    const on = at.filter((x) => listed.has(x.id)).map((x) => x.s);
    return on.length > 1 ? at.filter((x) => x.s >= Math.min(...on) && x.s <= Math.max(...on)).map((x) => x.id) : [];
  });
}
// The part of a line between two of its stations, along its track: { ids (the
// stations strictly between), ends (either end that is the end of the line: no
// trains reach it), km }, or null when no path of the line has both.
// (also: the ends of other branches closed with it.)
function lineStretch(r, a, b, also = []) {
  const paths = subwayShapes[r] || [], use = subwayShapesUse && subwayShapesUse[r];
  const total = use && use.length === paths.length ? use.reduce((t, u) => t + u.n, 0) || 1 : 0;
  const on = (path, id) => isOn(path, along(path, LL(id)));
  for (const path of paths) {
    const pa = along(path, LL(a)), pb = along(path, LL(b));
    if (!isOn(path, pa) || !isOn(path, pb)) continue;
    const lo = Math.min(pa.s, pb.s), hi = Math.max(pa.s, pb.s), last = path.length - 1;
    let ids = lineStations(r).filter((id) => { const x = along(path, LL(id)); return isOn(path, x) && x.s > lo + 1e-6 && x.s < hi - 1e-6; });
    let ends = [[a, pa], [b, pb]].filter(([, x]) => x.s < 0.5 || x.s > last - 0.5).map(([id]) => id);
    // (Stations another regular branch still runs through stay open: the
    // Lefferts A at Grant Av to Rockaway Blvd. A branch that doesn't reach
    // both named ends, with a tenth of the line's trips or more.)
    paths.forEach((q, i) => {
      if (q === path || !total || use[i].n / total < 0.1 || (on(q, a) && [b, ...also].some((x) => on(q, x)))) return;
      ids = ids.filter((id) => !on(q, id)); ends = ends.filter((id) => !on(q, id));
    });
    const pts = between(path, pa.s, pb.s, LL(a), LL(b));
    return { ids, ends, km: pts.slice(1).reduce((t, p, i) => t + Math.hypot((p[0] - pts[i][0]) * 111, (p[1] - pts[i][1]) * 84), 0) };
  }
  return null;
}
// A reroute with no stations listed ("Coney Island-bound [Q] runs via the [R] from
// Canal St to DeKalb Av", Dec 25: the whole weekend's change had no map): as the
// MTA lists them when it does, the stops of the temporary route, and the line's
// own stops between its two ends, which it misses.
function inferVia(n, lines) {
  const out = {};
  for (const r of lines) {
    const ids = new Set();
    for (const v of readVia(`${n.text}\n${n.desc || ''}`, r)) {
      const own = (id) => lineStations(r).find((x) => x === id) || lineStations(r).find((x) => normName(stationName(x)) === normName(stationName(id)));
      const a = own(v.from), b = own(v.to), mine = a && b && a !== b ? lineStretch(r, a, b) : null;
      const via = v.stops && v.stops.length ? { ids: v.stops } : lineStations(v.line).includes(v.from) && lineStations(v.line).includes(v.to) ? lineStretch(v.line, v.from, v.to) : null;
      for (const id of [...((mine && mine.ids) || []), ...((via && via.ids) || [])]) ids.add(id);
    }
    if (ids.size) out[r] = [...ids];
  }
  return out;
}
// Skipped stops with no stations listed ("Manhattan-bound [N] local skips 53 St,
// 45 St …"): the stations the headline names, on each of its lines. A name that is
// a station's whole name on one of the lines is that station ("Sutphin Blvd", the
// F's, not the E's Sutphin Blvd-Archer Av); of two with one name, the nearer to
// the others named.
function inferSkipped(n, lines) {
  const m = /\bskips?\b([^.\n]*)/i.exec(String(n.text || ''));
  if (!m) return {};
  const items = m[1].replace(/\[[^\]]*\]/g, ' ').split(/,|\band\b/i).map((x) => x.trim()).filter(Boolean);
  const out = {};
  for (const r of lines) {
    const ids = regularStations(r);
    const hits = items.map((it) => {
      const whole = lines.some((l) => lineStations(l).some((id) => normName(stationName(id)) === normName(it)));
      const want = nameParts(it);
      return ids.filter((id) => (whole ? normName(stationName(id)) === normName(it) : want.length && want.every((x) => nameParts(stationName(id)).includes(x))));
    });
    const sure = hits.filter((h) => h.length === 1).map((h) => LL(h[0]));
    const near = (id) => Math.min(...sure.map(([a, b]) => Math.hypot(LL(id)[0] - a, LL(id)[1] - b)));
    const pick = hits.flatMap((h) => (h.length < 2 ? h : sure.length ? [[...h].sort((x, y) => near(x) - near(y))[0]] : []));
    if (pick.length) out[r] = [...new Set(pick)];
  }
  return out;
}
// Where a part-closed or rerouted line does and doesn't stop, by the notice's own
// words: the MTA's list of stations alone gets it wrong both ways (Dec 25: "no [1]
// between 137 St-City College and 168 St" lists both ends, and 1 trains run to
// each; "[N] runs via the [D]" lists four of the eleven it says it misses).
// open: the ends of the parts that run ("[1] service operates in two sections: 1.
// Between South Ferry and 137 St-City College", "[J] runs between … and Chambers
// St, the last stop"), of an express run, and where it says to change to or from
// the line. shut: "For City Hall, Cortlandt St and Rector St, take …".
function saidStops(n, route) {
  const own = lineStations(route), open = new Set(), shut = new Set(), mine = `[${route}]`;
  const add = (to, name) => {
    const want = nameParts(name.replace(/\[[^\]]*\]/g, ' ')), full = normName(name.replace(/\[[^\]]*\]/g, ' '));
    if (!want.length) return;
    const same = own.filter((id) => normName(stationName(id)) === full), hits = same.length ? same : own.filter((x) => want.every((w) => nameParts(stationName(x)).includes(w)));
    // (Of two with one name, the nearer to the ones the MTA lists: the N's 86 St in Brooklyn, not on 2 Av.)
    for (const id of hits.length > 1 && near.length ? [[...hits].sort((x, y) => off(x) - off(y))[0]] : hits) to.add(id);
  };
  const near = ((n.affected || {})[route] || []).filter((id) => subwayData.stops[id]).map(LL);
  const off = (id) => Math.min(...near.map(([a, b]) => Math.hypot(LL(id)[0] - a, LL(id)[1] - b)));
  // (On a temporary route it can stop at another platform of a transfer station:
  // the E, down the F, at Bryant Park, not Port Authority.)
  const detoured = readVia(`${n.text}\n${n.desc || ''}`, route).length > 0;
  const ends = (t) => { const m = /\bbetween (.+?) and (.+?)(?=,|\.|;|\(|\s+(?:and |then )?via\b|\s+every\b|$)/i.exec(t); if (m) { add(open, m[1]); add(open, m[2]); } };
  const runs = new RegExp(`^\\s*\\[${route}\\]\\s*(?:service |trains? )?(?:will )?(?:run|runs|operate|operates)\\b`, 'i');
  let parts = false; // in a list of the parts this line runs in
  for (const l of String(n.desc || '').split('\n')) {
    if (/\bsections?\s*:?\s*$/i.test(l)) { parts = l.includes(mine); continue; }
    if (parts && /^\s*\d+\.\s*between\b/i.test(l)) { ends(l); continue; }
    parts = false;
    if (runs.test(l)) ends(l);
    const at = !detoured && /^\s*(?:or,\s*)?transfer between (.+?) at (.+)$/i.exec(l);
    if (at) for (const x of at[2].split(/\s+(?:and\/or|or|and)\s+|,\s*/)) { const ls = bulletsIn(x); if (ls.length ? ls.includes(route) : at[1].includes(mine)) add(open, x.split(/[[|]/)[0]); }
    const miss = /^\s*for (?:service (?:to|to\/from) )?(?!service\b|direct\b)([^[]+?)\s*,\s*(?:take|use|walk|consider)\b/i.exec(l);
    if (miss) for (const x of miss[1].split(/\s*,\s*(?:and\s+)?|\s+and\s+/)) add(shut, x);
  }
  if (!detoured) for (const t of readAlternatives(n.desc, route).transfers) if (t.lines.includes(route)) for (const id of t.ids) open.add(id);
  const ex = /\bexpress\b[^.]*?(?:\bfrom (.+?))? to (.+?)(?=,|\.|\s+(?:and|then)\s|$)/i.exec(String(n.text || ''));
  if (ex && !/\bto local\b/i.test(n.text)) { if (ex[1]) add(open, ex[1]); add(open, ex[2]); }
  for (const id of open) shut.delete(id);
  return { open, shut };
}
// (Worked out once for each notice, and again if its text changes or the lines or
// their tracks load: a redraw asks for it row by row, and a reroute's track or a
// whole line's stations take a few ms, more on a phone. Dec 25.)
const modelKept = new WeakMap();
function changeModel(n) {
  if (!n || n.carrier !== 'subway' || !subwayData) return null;
  const k = modelKept.get(n);
  if (k && k.data === subwayData && k.shapes === subwayShapes && k.type === n.type && k.text === n.text && k.desc === n.desc && k.affected === n.affected && k.on === n.activeNow) return k.model;
  const model = readChange(n);
  // (n.affected after reading: stations read from its words are kept on it.)
  modelKept.set(n, { data: subwayData, shapes: subwayShapes, type: n.type, text: n.text, desc: n.desc, affected: n.affected, on: n.activeNow, model });
  return model;
}
// What a change closes for each line its headline names, [[line, stations]]: the
// map is drawn for one of them, and another can miss other stations ("[E][F] skips
// Sutphin Blvd and Briarwood": the E doesn't run by Sutphin Blvd). For Where to.
function changeLines(n) {
  const m = changeModel(n);
  if (!m) return [];
  if (!m.lines) {
    const others = [...new Set(bulletsIn(n.text))].filter((r) => r !== m.route && subwayData.routes[r] && ((n.affected || {})[r] || []).length);
    m.lines = [[m.route, m.closed], ...others.map((r) => [r, (readChange(n, r) || { closed: new Set() }).closed])];
  }
  return m.lines;
}
function readChange(n, line = '') {
  const skip = !CHANGE_TYPES.test(n.type) && (SKIP_TYPES.test(n.type) || isSwitchNotice(n));
  if (!CHANGE_TYPES.test(n.type) && !skip) return null;
  if (!Object.keys(n.affected || {}).length && (CHANGE_TYPES.test(n.type) || SKIP_TYPES.test(n.type))) { const inf = inferAffected(n); if (Object.keys(inf).length) { n.affected = inf; n.inferred = true; } }
  const named = Object.keys(n.affected || {}).filter((r) => subwayData.routes[r]);
  if (!named.length) return null;
  // (Stations read from the text: the line with the most of them, the F for "[E][F]
  // skips Sutphin Blvd and Briarwood".)
  const told = bulletsIn(n.text).filter((r) => named.includes(r));
  // (With skipped stops, the ones the headline names and the MTA's list leaves
  // out: Fort Hamilton Pkwy, for the F and G on Dec 29.)
  // (With a reroute, the ones its text says the line misses; with "no [A] between
  // Euclid Av and Lefferts Blvd/Howard Beach", Grant Av and both Aqueducts.)
  const lists = { ...n.affected };
  if (subwayShapes) {
    const more = SKIP_TYPES.test(n.type) ? [n.inferred ? {} : inferSkipped(n, told)]
      : [/reroute/i.test(n.type) ? Object.fromEntries(told.map((r) => [r, [...(inferVia(n, [r])[r] || []), ...saidStops(n, r).shut]])) : {},
        !n.inferred && !NO_SCHEDULED.test(n.type) && /\b(?:no|suspended|not (?:run|running|stopping))\b[^.]*\bbetween\b/i.test(n.text) ? inferBetween(n.text, told) : {}];
    for (const x of more) for (const [r, ids] of Object.entries(x)) lists[r] = [...new Set([...lists[r], ...ids])];
  }
  const route = line || (n.inferred && [...told].sort((a, b) => lists[b].length - lists[a].length)[0]) || told[0] || named[0];
  const closed = new Set(lists[route].filter((id) => subwayData.stops[id]));
  // "Suspended" (not "Part Suspended"): no trains on the line at all while it
  // applies. The notice may list only the stations the line serves then (the
  // overnight 3: 34 St to 148 St), but the rest of the line isn't running
  // either, so the whole line is drawn as closed.
  // (A line not running on a holiday: the MTA lists all its stations. The W's few
  // rush-hour trips to Brooklyn aren't among them, and aren't drawn.)
  const off = NO_SCHEDULED.test(n.type);
  const whole = off || (/suspended/i.test(n.type) && !/part/i.test(n.type));
  if (whole && !off) for (const id of subwayData.routes[route].normal) if (subwayData.stops[id]) closed.add(id);
  if (off) for (const id of withinListed(route, closed)) closed.add(id);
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
  // (Its own platform there too, when that's another one: the E's W 4 St, for an E
  // coming down the F.)
  // Nor are the stops of its temporary route: trains do stop there (the MTA lists
  // them as affected; the N's list of regular stops has the R's, its late-night ones).
  // (Unless the headline says they're skipped: the E's Briarwood, where a night's
  // way to Jamaica-179 St starts.)
  const skipped = skip ? skipNamed(n, closed) : new Set();
  if (skipped.size) { for (const id of [...closed]) if (!skipped.has(id)) closed.delete(id); }
  else {
    for (const v of via) for (const end of [v.from, v.to]) for (const id of [...closed]) if (id === end || sameStation(id, end)) closed.delete(id);
    for (const v of via) for (const id of [...viaStations(v, route), ...(v.at || [])]) closed.delete(id);
    if (skip) for (const id of skipStillStops(n, route)) closed.delete(id);
  }
  // The ends of the closed part, where trains do stop; and a station of another
  // line in the same complex (World Trade Center, listed for the C).
  const served = new Set();
  if (!skip && !whole) {
    const { open } = saidStops(n, route), own = lineStations(route);
    for (const id of [...closed]) if (open.has(id)) { closed.delete(id); served.add(id); }
    if ([...closed].some((id) => own.includes(id))) for (const id of [...closed]) if (!own.includes(id)) closed.delete(id);
    // (With where a temporary route starts and ends: the D's 36 St, before the stops it skips.)
    const ends = new Set([...open, ...via.flatMap((v) => [v.from, v.to])]);
    own.forEach((id, i) => { if (ends.has(id) && (closed.has(own[i - 1]) || closed.has(own[i + 1]))) served.add(id); });
  }
  if (!closed.size && !via.length) return null;
  // (The notice's other lines that miss the same stations, "uptown [N][Q] skip
  // Prince St…": named beside it. Dec 25: a Q rider's map said only "N trains".)
  // (Of the ones it usually stops at: the E and the F's Sutphin Blvd.)
  const misses = (r) => { const list = lists[r] || [], own = new Set(subwayShapes ? regularStations(r) : lineStations(r)), at = [...closed].filter((id) => list.includes(id) || own.has(id)); return at.length > 0 && at.every((id) => list.includes(id)); };
  const also = told.filter((r) => r !== route && misses(r));
  return { n, route, also, closed, whole, skip, bound: noticeBound(n), stretchEnds: skip || whole ? new Set() : new Set([...stretchEnds(n, route, closed), ...served]), alt: readAlternatives(n.desc, route, n.affected[route] || []), via };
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
// "103 St-Corona Plaza"; the notices' "Cathedral Pkwy-110 St" is "Cathedral Pkwy
// (110 St)", which their maps showed as open: Dec 25).
const nameParts = (x) => String(x).split(/\s*[-\u2013\u2014/()]\s*/).map(normName).filter(Boolean);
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
// Two platforms of one station: the same name, a few steps apart.
const sameStation = (a, b) => normName(stationName(a)) === normName(stationName(b)) && Math.hypot((LL(a)[0] - LL(b)[0]) * 111, (LL(a)[1] - LL(b)[1]) * 84) < 0.4;
// The trains a change is about when it's one way only ("Coney Island-bound", "uptown"),
// as its headline says just before the line; '' for both ways (Dec 25: "No Q
// trains" on a map where only Coney Island-bound trains were rerouted).
const boundText = (x) => x.replace(/^no\s+/i, '').replace(/^(Uptown|Downtown|Northbound|Southbound)$/, (y) => y.toLowerCase());
function noticeBound(n) {
  const t = String(n.text || '');
  if (/\bboth directions\b/i.test(t)) return '';
  const m = /(?:^|,\s*)(?:no\s+)?([^,.[\]]*-bound|uptown|downtown|northbound|southbound)\s*\[/i.exec(t);
  return m ? boundText(m[1]) : '';
}
// The lines a change's map is about, as its headline lists them, each with which way
// ("some Coney Island-bound [F] and some Church Av-bound [G] trains will skip …").
function changeWho(m) {
  const t = String(m.n.text || ''), order = bulletsIn(t), own = new Map();
  if (m.bound) for (const x of t.matchAll(/(?:^|,\s*|\band\s+)(?:no\s+)?([^,.[\]]*?-bound|uptown|downtown|northbound|southbound)\s*((?:\[[A-Z0-9]{1,2}\]\s*)+)/gi)) for (const l of bulletsIn(x[2])) if (!own.has(l)) own.set(l, boundText(x[1]));
  let bound = m.bound;
  return [m.route, ...(m.also || [])].sort((a, b) => order.indexOf(a) - order.indexOf(b)).map((line) => { bound = own.get(line) || bound; return { line, bound }; });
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
// (Other kinds of notice too when they have no map of their own: owner, Dec 25,
// "We're missing maps for advisories": the A's "Express to Local" and the C's
// "Stops Skipped", with no stations listed, say "track maintenance near Euclid
// Av"; the 2's "Reduced Service", "a single track at 3 Av-149 St". Only from
// what they say of the trouble itself, not where to board, change or exit; or
// the one or two stations the MTA lists. `tag`: what the map calls the spot.)
const TROUBLE = /\b(track|tracks|maintenance|repairs?|construction|signals?|switch|power|debris|incident|investigation|mechanical|emergency|flood\w*|fire|brakes)\b/i;
const NOT_TROUBLE = /\b(transfer|take|board|exit|entrance|elevator|escalator|consider|shuttle|bus(?:es)?)\b/i;
const troubleText = (n) => `${n.text || ''}\n${n.desc || ''}`.split(/\n+|(?<=[a-z\d)])\.\s+/).filter((x) => TROUBLE.test(x) && !NOT_TROUBLE.test(x)).join('\n');
// ---------- The key to the MTA's place names (owner, Dec 29: "go through
// them all to compile as much data as possible and then try to send over a
// master key of sorts to the website") ----------
// Built from every subway alert the MTA has published since 2012 (NY Open
// Data, scripts/build-alert-key.py): how alerts write a station that the
// station list names otherwise. Names are compared word by word once each word
// is spelled one way ("Avenue"/"Ave"/"Av", "Heights"/"Hts", "Pk"/"Park",
// "42nd"/"42"), in any order ("Roosevelt Av-Jackson Heights"); the key adds
// the old names ("149 St-Grand Concourse" is 149 St-Hostos, "Christopher
// St-Sheridan Sq" Christopher St-Stonewall) and the bridges and tunnels
// alerts name ("the South Channel Bridge"), each as the stations at its ends.
let alertKey = null;
fetch(`alert-key.json?v=${BOARD_V}`).then((r) => (r.ok ? r.json() : null)).then((d) => {
  if (!d) return;
  alertKey = { names: d.names || {}, places: (d.places || []).map((x) => ({ ...x, re: new RegExp(`\\b(?:${x.re})\\b`, 'i') })) };
  if (typeof board !== 'undefined' && board && board.notices && typeof renderServiceNotices === 'function') { renderServiceNotices(); if (typeof renderNotices === 'function') renderNotices(); }
}).catch(() => {});
const CANON = [[/\b(?:avenues?|aves?|avs)\b/g, 'av'], [/\b(?:streets?|sts)\b/g, 'st'], [/\bsquare\b/g, 'sq'], [/\bparkway\b/g, 'pkwy'], [/\bpk\b/g, 'park'],
  [/\b(?:plz|plaza)\b/g, 'plaza'], [/\bboulevard\b/g, 'blvd'], [/\broad\b/g, 'rd'], [/\bhighway\b/g, 'hwy'], [/\bheights\b/g, 'hts'], [/\b(?:center|centre)\b/g, 'ctr'],
  [/\b(?:junction|jct)\b/g, 'jct'], [/\bplace\b/g, 'pl'], [/\beast\b/g, 'e'], [/\bwest\b/g, 'w'], [/\bnorth\b/g, 'n'], [/\bsouth\b/g, 's'], [/\bfort\b/g, 'ft'],
  [/\bmount\b/g, 'mt'], [/\blex\b/g, 'lexington'], [/\bb ?way\b/g, 'broadway'], [/\bwashington\b/g, 'wash'], [/\bturnpike\b/g, 'tpke'], [/\bdrive\b/g, 'dr'],
  [/\bpoint\b/g, 'pt'], [/\bmetro tech\b/g, 'metrotech'], [/\b(?:yds|yards)\b/g, 'yards'], [/\bterminal\b/g, 'term'], [/\bcollege\b/g, 'coll'], [/\buniversity\b/g, 'univ'],
  [/\b(?:station|stn|sta)\b/g, ' ']];
function canonName(s) {
  let t = ` ${String(s).toLowerCase().replace(/&/g, ' and ').replace(/['’`.]/g, '').replace(/[‐-―\/\-(),]/g, ' ')} `;
  t = t.replace(/\b(\d+)(?:st|nd|rd|th)\b/g, '$1').replace(/\b([nsew])(\d)/g, '$1 $2');
  for (const [re, to] of CANON) t = t.replace(re, to);
  return t.replace(/\s+/g, ' ').trim();
}
const canonWords = (s) => canonName(s).split(' ').filter(Boolean);
// Not a station: a borough or part of town ("delays in Manhattan", "Downtown
// Brooklyn"), which a name like Brooklyn Bridge-City Hall would otherwise take.
const NOT_A_PLACE = /^(?:the )?(?:(?:upper|lower|midtown|downtown|n|s|e|w|central|northern|southern)\s+)?(?:manhattan|brooklyn|queens|bronx|staten island|rockaways?|jamaica bay|harlem|midtown|downtown|uptown)(?:\s+and\s+.*)?$/;
// "W 4 St-Washington Sq in both directions", "Downtown Brooklyn - Take the instead": the place alone.
const placeTrim = (x) => String(x).replace(/\s+[-–—]\s+.*$/, '').replace(/(?:\s+(?!(?:st|sts|av|ave|avs|rd|blvd|sq|pl|pkwy)\b)[a-z][\w']*)+$/, '').replace(/\s+(?:in|on) (?:both|either) directions?$/i, '').replace(/\s+(?:in|on) (?:the )?(?:manhattan|brooklyn|queens|bronx|staten island)$/i, '').replace(/\(\s*(?:bklyn|brooklyn|qns|queens|bx|bronx|manh?|manhattan)\s*\)/i, ' ').replace(/(?<=\S)[\s-]+(?:bklyn|bkyln|bkln|qns|bx)$/i, '').trim();
// "(Bklyn)", "(Qns)": which of two stations with one name.
function placeBoro(x) {
  const m = /\(\s*(bklyn|brooklyn|qns|queens|bx|bronx|manh?|manhattan)\s*\)|(?<=\S)[\s-]+(bklyn|bkyln|bkln|qns|bx)$/i.exec(String(x));
  if (!m) return null;
  const b = (m[1] || m[2]).toLowerCase();
  return /^b(?:klyn|kyln|kln|rooklyn)$/.test(b) ? ([la, lo]) => la < 40.705 && lo > -74.05 : /^q/.test(b) ? ([la, lo]) => la > 40.7 && lo > -73.96 : /^bx|^bronx/.test(b) ? ([la]) => la > 40.8 : ([la, lo]) => lo < -73.93 && la < 40.88;
}
// A station a notice names, by the key. In order: that very name on one of
// the notice's lines (59 St on the N R, not Columbus Circle on the D); the
// key's old names; a name with that in it on the lines, with the fewest words
// to spare (Broadway Jct is Broadway Junction; Utica Av on the 3 4 is Crown
// Hts-Utica Av, not the A's); that very name near the lines; that very name
// anywhere, if only one place has it.
// The name as written first, then cut at a dash ("Astoria - Ditmars Blvd" is
// one name; "Downtown Brooklyn - Take the [R] instead" isn't). [] when it
// isn't a station.
function keyStation(raw, lines) {
  if (!subwayData) return [];
  const whole = String(raw).replace(/\s+(?:in|on) (?:both|either) directions?$/i, '').trim();
  for (const name of [...new Set([whole, placeTrim(raw)])]) {
    const got = keyStationOne(name, raw, lines);
    if (got.length) return got;
  }
  return [];
}
function keyStationOne(name, raw, lines) {
  const c = canonName(name.replace(/(?:\s+(?!(?:st|sts|av|ave|avs|rd|blvd|sq|pl|pkwy)\b)[a-z][\w']*)+$/, '').replace(/\(\s*(?:bklyn|bkyln|bkln|brooklyn|qns|queens|bx|bronx|manh?|manhattan)\s*\)/i, ' ').replace(/(?<=\S)[\s-]+(?:bklyn|bkyln|bkln|qns|bx)$/i, ''));
  // (Not a line's letter or number alone: "[A]" read as a place.)
  if (!c || NOT_A_PLACE.test(c) || /^[a-z0-9]{1,2}$/.test(c) || /^\d+$/.test(c)) return [];
  const words = c.split(' '), boro = placeBoro(raw), on = (id) => !boro || boro(LL(id));
  const own = lines.flatMap((l) => subwayData.routes[l].normal.filter((x) => subwayData.stops[x]));
  const same = (id) => canonName(subwayData.stops[id][0]) === c || [...canonWords(subwayData.stops[id][0])].sort().join(' ') === [...words].sort().join(' ');
  let id = own.find((x) => same(x) && on(x)) || own.find(same);
  if (id) return [id];
  const want = alertKey && alertKey.names[c];
  if (want) { const ids = (Array.isArray(want) ? want : lines.map((l) => want[l]).concat(want['*'] || [])).flat().filter((x) => x && subwayData.stops[x]); if (ids.length) return [ids[0]]; }
  if (!/^av [a-z]$/.test(c) && !words.some((w) => /[a-z]{3,}|\d/.test(w) && !['st', 'av', 'rd', 'blvd', 'sq', 'pl', 'pkwy', 'plaza', 'and'].includes(w))) return [];
  const fits = (x) => { const have = canonWords(subwayData.stops[x][0]); return words.every((w) => have.includes(w)) ? have.length - words.length : -1; };
  let best = null, extra = Infinity;
  for (const l of lines) for (const x of subwayData.routes[l].normal) { if (!subwayData.stops[x]) continue; const e = fits(x); if (e >= 0 && e + (on(x) ? 0 : 50) < extra) { best = x; extra = e + (on(x) ? 0 : 50); } }
  if (best) return [best];
  const near = (x) => own.some((y) => Math.hypot((LL(x)[0] - LL(y)[0]) * 111, (LL(x)[1] - LL(y)[1]) * 84) < 1.2);
  const exact = Object.keys(subwayData.stops).filter((x) => same(x) && on(x));
  id = exact.find(near);
  if (id) return [id];
  return exact.length && exact.every((x) => Math.hypot((LL(x)[0] - LL(exact[0])[0]) * 111, (LL(x)[1] - LL(exact[0])[1]) * 84) < 0.4) ? [exact[0]] : [];
}
// The bridges and tunnels a notice names ("while the South Channel Bridge
// opens"): the stations at its ends, on the notice's lines.
function keyPlaces(said, lines) {
  if (!alertKey) return [];
  const out = [];
  for (const p of alertKey.places) if (p.re.test(said)) for (const l of lines) for (const id of p.at[l] || []) if (subwayData.stops[id] && !out.includes(id)) out.push(id);
  return out;
}
// The places a notice's words name ("near 135 St", "between X and Y"), as written.
function placeNames(said) {
  const txt = String(said || '').replace(/\[[^\]]*\]/g, ' ');
  const names = [];
  for (const m of txt.matchAll(/\bbetween\s+([A-Z0-9][^.,;\n]*?)\s+and\s+([A-Z0-9][^.,;\n]*?)(?=[.,;\n]|$)/g)) names.push(m[1], m[2]);
  // (Not where trains end or turn, or a platform: "Some uptown [5] trains will
  // end at 149 St-Hostos", "… arrive on the downtown platform at 3 Av/149 St";
  // Dec 14 sweep: the [2][5]'s map put "Problem here" at both ends of its
  // short runs.)
  for (const m of txt.matchAll(/(?<!\b(?:end|ends|ending|terminate|terminates|terminating|turn|turns|platform)\s+)\b(?:near|at|approaching|outside|by)\s+(?:the\s+)?([A-Z0-9][^.,;\n]*?)(?=\s+(?:station|stop|in|on|and|due|because|while|after)\b|[.,;\n]|$)/g)) names.push(m[1]);
  return names.map((x) => x.replace(/\s+station$/i, '').trim()).filter((x) => x && !/\d:\d\d|\b(am|pm)\b/i.test(x) && x.length <= 40);
}
// A place as written -> its stations, for the notice's lines: on one of the
// lines first (135 St on the B C, not the 2 3's).
// Two places run together, "Far Rockaway/Lefferts Blvd" or "Main St or Jamaica
// Center" (owner, Dec 29: "Add yards and splits"): a pin on each, when every part
// is a station on the notice's lines. Not the LIRR's "Penn Station/Grand Central"
// ticket notes: no subway spot is meant.
// Not a street corner either, "Myrtle Ave/Broadway": one place, the station there.
// ("Parsons/Archer" is Jamaica Center's old name; "Flushing" the part of town.)
const SPLIT_STREET = /^[\w' .]*\b(?:av|ave|avs|avenue|st|sts|street|blvd|rd|road|pl|pkwy|broadway)\.?$/i;
function placeSplit(name, lines) {
  if (!subwayData || /grand central|\bgc\b/i.test(name) && /penn|atlantic|jamaica/i.test(name)) return [];
  const own = new Set(lines.flatMap((l) => subwayData.routes[l].normal));
  const at = (x) => (/^flushing$/i.test(x) ? [] : keyStation(x, lines).filter((id) => own.has(id)));
  const got = [];
  for (const one of String(name).replace(/\bparsons[\s/-]+archer(?:\s+av(?:e|enue)?)?\b/i, 'Jamaica Center').split(/\s+or\s+/i).map((x) => x.trim()).filter(Boolean)) {
    const whole = at(one);
    if (whole.length) { got.push(whole); continue; }
    const parts = one.split(/\s*\/\s*/).map((x) => x.trim()).filter(Boolean);
    if (parts.length < 2 || parts.length > 3 || (parts.length === 2 && parts.every((x) => SPLIT_STREET.test(x) && !/-/.test(x)))) return [];
    for (const x of parts) got.push(at(x));
  }
  return got.length > 1 && got.length <= 3 && got.every((x) => x.length) ? [...new Set(got.flat())] : [];
}
function placeIds(name, lines) {
  if (alertKey && /\/|\sor\s/i.test(name)) { const k = placeSplit(name, lines); if (k.length) return k; }
  if (alertKey) { const k = keyStation(name, lines), c = canonName(placeTrim(name)); if (k.length || NOT_A_PLACE.test(c) || /^[a-z0-9]{1,2}$|^\d+$/.test(c)) return k; }
  let id = null;
  for (const l of lines) { const pool = subwayData.routes[l].normal.filter((x) => subwayData.stops[x]); id = pool.find((x) => normName(subwayData.stops[x][0]) === normName(name)); if (id) break; }
  if (!id) for (const l of lines) { id = findStationOn(name, l); if (id) break; }
  return id ? [id] : [];
}
function delayPlaces(n, lines, said = `${n.text || ''}\n${n.desc || ''}`) {
  const ids = [];
  for (const name of placeNames(said)) for (const id of placeIds(name, lines)) if (!ids.includes(id)) ids.push(id);
  for (const id of keyPlaces(said.replace(/\[[^\]]*\]/g, ' '), lines)) if (!ids.includes(id)) ids.push(id);
  return ids;
}
function delayModel(n) {
  if (!n || n.carrier !== 'subway' || !subwayData) return null;
  const delay = DELAY_MAP_TYPES.test(n.type) && !CHANGE_TYPES.test(n.type);
  if (!delay && mapNotice(n)) return null;
  const lines = [...new Set([...bulletsIn(n.text || ''), ...(n.lines || [])])].filter((r) => subwayData.routes[r] && (n.lines || []).includes(r));
  if (!lines.length) return null;
  let at = delay ? delayPlaces(n, lines) : delayPlaces(n, lines, troubleText(n)), tag = 'Problem here';
  if (!delay) {
    if (at.length) { if (/maintenance|repair|construction|track work|single track/i.test(troubleText(n))) tag = 'Track work here'; }
    else { const ids = [...new Set(Object.values(n.affected || {}).flat())].filter((x) => subwayData.stops[x]); if (ids.length && ids.length < 3) { at = ids; tag = 'Applies here'; } }
  }
  // (Live trains off their usual stops: for a notice in effect that's about where they stop.)
  const moves = delay || (happeningNow(n) && /local|express|skip|reroute|suspend/i.test(n.type));
  const live = moves && typeof liveDetours === 'function' && board && board.subway ? lines.map((l) => ({ l, ...liveDetours(l) })).filter((x) => x.paths.length) : [];
  if (!at.length && !live.length) return null;
  return { n, delay: true, route: lines[0], lines, at, live, tag };
}
const delayModels = () => [...((board && board.notices && board.notices.subway) || []), ...wkExtras].map(delayModel).filter(Boolean);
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
// Whether a station is on a track (x: along() of it): within about 30 m (a line's
// own are within 20; the 3's Nostrand Av is 35 m from the 2's track, and was one of
// the 2's closed stations: Dec 25), or up to 160 m past the track's end (the Q's
// 96 St, whose track is drawn a little short).
const isOn = (path, x) => x.d < 0.0003 || (x.d < 0.0015 && (x.s < 1e-6 || x.s > path.length - 1 - 1e-6));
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
    const on = (p) => isOn(p, along(p, LL(id)));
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
    const on = ids.map((id) => ({ id, ...along(path, LL(id)) })).filter((x) => isOn(path, x)).sort((a, b) => a.s - b.s);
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
  const over = (r) => taken.reduce((n, t) => n + Math.max(0, Math.min(r.x + r.w, t.x + t.w) - Math.max(r.x, t.x)) * Math.max(0, Math.min(r.y + r.h, t.y + t.h) - Math.max(r.y, t.y)), 0);
  const size = map.getSize();
  // (The map's own buttons and credit are in the way too.)
  const box = map.getContainer().getBoundingClientRect();
  for (const e of map.getContainer().querySelectorAll('.leaflet-control')) { const r = e.getBoundingClientRect(); if (r.width) taken.push({ x: r.left - box.left - 2, y: r.top - box.top - 2, w: r.width + 4, h: r.height + 4 }); }
  for (const lb of labels) {
    const p = map.latLngToContainerPoint(lb.at);
    if (p.x < 0 || p.y < 0 || p.x > size.x || p.y > size.y) continue; // (its station isn't on the map)
    const w = lb.w, h = lb.h || 26;
    // (Above and below: moved along to stay on the map near its edges.)
    const cx = Math.max(4 - p.x, Math.min(-w / 2, size.x - 5 - w - p.x));
    const sides = [[10, -h / 2], [-w - 10, -h / 2], [cx, 12], [cx, -h - 12]];
    // (One that must show has the corners too, and a little further off, then
    // the least covered of them: "No E trains" sat on "E via F", Dec 25.)
    if (lb.must) sides.push([10, 8], [10, -h - 8], [-w - 10, 8], [-w - 10, -h - 8], [cx, 38], [cx, -h - 38]);
    const spots = sides.map(([dx, dy]) => [dx, dy, { x: p.x + dx, y: p.y + dy, w, h }]).filter(([, , r]) => r.x >= 4 && r.x + w <= size.x - 4 && r.y >= 4 && r.y + h <= size.y - 4);
    let spot = spots.find(([, , r]) => !over(r)) || null;
    if (!spot && !lb.must) continue;
    if (!spot && spots.length) spot = spots.reduce((a, b) => (over(b[2]) < over(a[2]) ? b : a));
    // (Wider than the map: below it, from the map's edge.)
    if (!spot) spot = [cx, 12, { x: p.x + cx, y: p.y + 12, w, h }];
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
  const offTag = model.skip ? 'Skipped' : `No ${model.bound ? `${model.bound} ` : ''}trains`;
  for (const id of HUB.stations.map((x) => x.id).filter((x) => lineIds.includes(x))) items.push({ name: stationName(id), attr: zoomAttr(id), tag: `You are here${model.closed.has(id) ? ` · ${offTag}` : ''}`, cls: 'here' });
  if (model.whole) {
    // (A line not running today: the ends of its usual route, the stations the MTA lists.)
    const usual = NO_SCHEDULED.test(model.n.type) ? lineIds.filter((id) => model.closed.has(id)) : lineIds;
    for (const id of [usual[0], usual[usual.length - 1]]) if (id) items.push({ name: stationName(id), attr: zoomAttr(id), tag: 'End of the line' });
    return zoomListHtml(items);
  }
  const closedSet = new Set(closed);
  const edges = new Set();
  // (Along the track once it has loaded: a line's list puts its branches one after
  // another, so Bay Ridge-95 St had 9 Av, on another branch, as its neighbour.)
  if (subwayShapes) { for (const x of lineSegments(route, closedSet).segs) if (closedSet.has(x.a) !== closedSet.has(x.b)) edges.add(closedSet.has(x.a) ? x.b : x.a); }
  else for (const id of closed) { const i = lineIds.indexOf(id); for (const j of [i - 1, i + 1]) if (i >= 0 && lineIds[j] && !closedSet.has(lineIds[j])) edges.add(lineIds[j]); }
  const here = new Set(items.map((x) => x.name));
  const all = [...new Set([...closed, ...[...edges].filter((id) => !here.has(stationName(id)))])].sort((a, b) => at(a) - at(b));
  // The stations on its temporary route, where the signs still say the other
  // line (owner, Dec 5: "it should show up under the C even if the C is not
  // running since the signs in the station will be C still").
  const viaItems = [], viaSet = new Set();
  for (const v of model.via || []) {
    const ids = subwayData.routes[v.line].normal.filter((id) => subwayData.stops[id]);
    const a = ids.indexOf(v.from), b = ids.indexOf(v.to);
    // (An end off the other line, the R via the F from 57 St-7 Av: the stops the notice lists.)
    if ((a < 0 || b < 0) && !(v.stops || []).length) continue;
    const made = v.stops && v.stops.length ? new Set([v.from, v.to, ...v.stops]) : null; // (the stops the notice lists)
    const run = a < 0 || b < 0 ? v.stops : (a <= b ? ids.slice(a, b + 1) : ids.slice(b, a + 1).reverse()).filter((id) => !made || made.has(id));
    run.forEach((id, i) => {
      if (viaSet.has(id)) return;
      viaSet.add(id);
      const last = i === run.length - 1 && id === v.to && !lineIds.some((x) => x === id || sameStation(x, id));
      viaItems.push({ name: stationName(id), attr: zoomAttr(id), tagHtml: `${esc(cap1(model.bound ? `${model.bound} ` : ''))}${bulletHtml(route, 'tiny')} trains ${last ? 'end' : 'stop'} here · follow the ${bulletHtml(v.line, 'tiny')} signs` });
    });
  }
  let viaPlaced = !viaItems.length;
  for (const id of all) {
    if (viaSet.has(id)) { if (!viaPlaced) { items.push(...viaItems); viaPlaced = true; } continue; }
    items.push(closedSet.has(id)
    ? { name: stationName(id), attr: zoomAttr(id), tag: offTag, cls: 'off' }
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
const cap1 = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const TAB_WORDS = [[/part suspended/i, 'Part closed'], [/suspend|no scheduled/i, 'No trains'], [/express to local/i, 'Running local'], [/reroute/i, 'Rerouted'], [/skip/i, 'Skipping stops']];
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
  const who = changeWho(model), oneBound = who.every((x) => x.bound === who[0].bound);
  const label = who.map((x) => lineName(x.line)).join(' ');
  // ("Manhattan-bound E F", or each line with its own way.)
  const labelBound = oneBound ? `${esc(who[0].bound)} ${label}` : who.map((x) => `${esc(x.bound)} ${lineName(x.line)}`).join(' and ');
  $('chg-kind').textContent = friendlyType(n.type);
  const hasAlt = alt.text.length > 0;
  const canMapAlt = alt.transfers.length || alt.buses.length;
  if (view === 1) {
    $('chg-h').innerHTML = noticeText((via || n).text);
    if (via) $('chg-kind').textContent = friendlyType(via.type);
    $('chg-top').innerHTML = `${mapTabsHtml(asked)}<ul class="cm-key">
        ${model.whole ? '' : `<li><span class="sw" style="border-color:${esc(lineInfo(route).color)}"></span>${label} trains running</li>`}
        <li>${model.skip ? `<span class="sw-skip"></span><span class="cm-kt">${model.bound ? cap1(labelBound) : label} trains skip these stations</span>` : `<span class="sw off"></span><span class="cm-kt">No ${model.bound ? labelBound : label} trains${NO_SCHEDULED.test(n.type) && happeningNow(n) ? ' today' : ''}</span>`}</li>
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

// A temporary route's track: { parts: [{ pts, line }] (the line whose track it is,
// '' where the rerouted line runs alone), stops: the stations on it }. Along the
// other line from end to end; when an end isn't on that line (the R via the F,
// from 57 St-7 Av), by the stops the notice lists, each stretch along a line that
// runs it (or straight, between neighbouring stops none does). Null with neither.
function viaTrack(v, route) {
  const near = 0.002;
  const lineOn = (a, b, lines) => {
    for (const l of lines) for (const p of subwayShapes[l] || []) {
      const x = along(p, LL(a)), y = along(p, LL(b));
      if (x.d < near && y.d < near) return { l, p, x, y, pts: between(p, x.s, y.s, LL(a), LL(b)) };
    }
    return null;
  };
  const direct = lineOn(v.from, v.to, [v.line]);
  if (direct) {
    const lo = Math.min(direct.x.s, direct.y.s) - 0.01, hi = Math.max(direct.x.s, direct.y.s) + 0.01;
    const stops = lineStations(v.line).filter((id) => { const x = along(direct.p, LL(id)); return isOn(direct.p, x) && x.s >= lo && x.s <= hi; });
    return { parts: [{ pts: direct.pts, line: v.line }], stops };
  }
  if (!v.stops || !v.stops.length) return null;
  const chain = [v.from, ...v.stops, v.to];
  const parts = chain.slice(1).map((id, i) => {
    const t = lineOn(chain[i], id, [v.line, route, ...Object.keys(subwayShapes)]);
    return t ? { pts: t.pts, line: t.l === route ? '' : t.l } : { pts: [LL(chain[i]), LL(id)], line: '' };
  });
  return { parts, stops: v.stops };
}

// The stations a rerouted line stops at on its temporary route: the ones the
// notice lists, else every station of the other line on the way.
const viaStations = (v, route) => (v.stops && v.stops.length ? v.stops : ((subwayShapes && viaTrack(v, route)) || { stops: [] }).stops);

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
  const drawn = lineSegments(route, closed, model.stretchEnds);
  let { segs } = drawn;
  const { ends } = drawn;
  // (A line off for the day: its regular track, all of it grey.)
  if (NO_SCHEDULED.test(model.n.type)) { segs = segs.filter((x) => closed.has(x.a) && closed.has(x.b)); for (const x of segs) x.closed = true; }
  const bypass = [];
  // (Not the track of the temporary route itself: the N's own late-night way.)
  const onVia = new Set(via.flatMap((v) => [v.from, v.to, ...viaStations(v, route)]));
  for (const v of via) for (const s of segs) {
    if (onVia.has(s.a) && onVia.has(s.b)) continue;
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
    const t = viaTrack(v, route);
    if (!t) continue;
    // Side by side: the rerouted line and the line whose tracks it uses, like
    // two lines sharing a trunk on a subway map. Redrawn on zoom (offsets are
    // in screen pixels).
    for (const x of t.parts) pairs.push({ pts: x.pts, a: info.color, b: x.line ? lineInfo(x.line).color : '' });
    [v.from, ...viaStations(v, route), v.to].forEach((id) => { if (stationLines(id).has(v.line)) borrowed.add(id); });
  }
  const drawPairs = () => {
    sideBySide.clearLayers();
    for (const pr of pairs) {
      L.polyline(pr.pts, { color: '#fff', weight: pr.b ? 15 : 10, interactive: false }).addTo(sideBySide);
      if (!pr.b) { L.polyline(pr.pts, { color: pr.a, weight: 6, interactive: false }).addTo(sideBySide); continue; }
      L.polyline(offsetLine(map, pr.pts, -3.2), { color: pr.a, weight: 6, interactive: false }).addTo(sideBySide);
      L.polyline(offsetLine(map, pr.pts, 3.2), { color: pr.b, weight: 6, interactive: false }).addTo(sideBySide);
    }
  };
  if (pairs.length) { map.on('zoomend', drawPairs); map.whenReady(drawPairs); }
  // Badges show once zoomed in enough to tell stations apart; further out, one
  // label on the temporary route says what it is (viaTag: placed with the others).
  const viaBadges = L.layerGroup();
  let viaTag = null;
  for (const id of borrowed) {
    L.circleMarker(LL(id), { radius: 4, weight: 2, color: '#1b1b1b', fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(map);
    L.marker(LL(id), { interactive: false, zIndexOffset: 800, icon: L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="via-badge">${bulletHtml(route, 'tiny')}</div>` }) }).addTo(viaBadges);
  }
  if (borrowed.size) {
    const ids = [...borrowed], mid = ids[Math.floor(ids.length / 2)];
    const lines = [...new Set((model.via || []).map((v) => v.line))];
    viaTag = { at: LL(mid), must: true, cls: 'via', html: `${bulletHtml(route, 'tiny')} via ${lines.map((l) => bulletHtml(l, 'tiny')).join('')}`, w: 50 + 20 * (1 + lines.length) };
    // Close in, station names list the line themselves, so the badges step aside.
    const showVia = () => { const z = map.getZoom(); viaBadges.remove(); if (z >= 13 && z < 14) viaBadges.addTo(map); };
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
          .map((id) => ({ id, ...along(path, LL(id)) })).filter((x) => isOn(path, x) && x.s >= Math.min(sa, sb) - 0.01 && x.s <= Math.max(sa, sb) + 0.01)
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
  const says = model.skip ? 'trains skip' : 'trains';
  const lines = changeWho(model), who = lines.map((x) => lineInfo(x.line).label).join(', ').replace(/, ([^,]+)$/, ' and $1');
  const way = lines.every((x) => x.bound === lines[0].bound) ? cap1(lines[0].bound) : 'One way only'; // (which way, for each: the key above)
  if (mid) labels.push({ at: mid, must: true, cls: 'off', html: `${model.skip ? '' : 'No '}${esc(who)} ${says}${way ? `<small>${esc(way)}</small>` : ''}`, w: Math.max(textWidth(`No ${who} ${says}`), way ? Math.round(way.length * 6.2 + 18) : 0), h: way ? 36 : 26 });
  if (viaTag) labels.push(viaTag);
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
    else { names.remove(); placeLabels(map, labelLayer, map.getZoom() < 13 ? labels : labels.filter((x) => x !== viaTag)); }
  };
  // Skipped stops: zoomed in on them and the stations either side.
  const near = () => { const ids = new Set(closed); for (const id of closed) { const i = lineIds.indexOf(id); if (i > 0) ids.add(lineIds[i - 1]); if (i >= 0 && i < lineIds.length - 1) ids.add(lineIds[i + 1]); } return [...ids].filter((id) => subwayData.stops[id]); };
  // The whole line (and the "Whole line" button); the map opens on the part
  // that's affected (owner, Dec 1: "the default is showing you the entire line,
  // not the affected area"): the closed or bypassed stretch, the temporary
  // route, the shuttle buses, with some room around.
  const wholeLine = L.latLngBounds([...lineIds, ...closed].map(LL));
  // (And the open stations next to it: a single closed station, no 2 at 241 St,
  // filled the screen with one street corner. Dec 25.)
  const beside = segs.filter((x) => closed.has(x.a) !== closed.has(x.b)).map((x) => LL(closed.has(x.a) ? x.b : x.a));
  const focus = [...closedList.map(LL), ...(closedList.length ? beside : []), ...bypass.flatMap((x) => x.pts), ...[...borrowed].map(LL), ...alt.buses.flatMap((x) => x.ids.map(LL)), ...(model.via || []).flatMap((v) => [LL(v.from), LL(v.to)])];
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
  const { n, lines, at, live, tag } = model;
  const id = n.id;
  const bl = (ls) => ls.map((l) => bulletHtml(l, 'tiny')).join('');
  $('chg-kind').textContent = friendlyType(n.type);
  $('chg-h').innerHTML = noticeText(n.text);
  $('chg-top').innerHTML = `<ul class="cm-key">
      <li>${bl(lines)} the lines in this notice</li>
      ${at.length ? `<li><span class="sw-skip"></span>${tag === 'Problem here' ? 'Where the problem is' : tag === 'Track work here' ? 'Where the track work is' : 'Where this applies'}</li>` : ''}
      ${live.length ? `<li>${bl(live.map((x) => x.l))} trains off their usual stops right now (live)</li>` : ''}
      <li class="ent-li">Zoom in for entrances: <span class="ent">${ENT_STAIR}</span> stairs <span class="ent el">${ENT_ELEV}</span> elevator <span class="ent ex">${ENT_STAIR}</span> exit only</li>
    </ul>`;
  const text = String(n.desc || '').trim();
  // Stations to zoom in on: the problem spot, the stations either side of it on
  // the notice's lines, and You are here.
  const zitems = [];
  for (const x of at) {
    zitems.push({ name: stationName(x), attr: zoomAttr(x), tag, cls: 'off' });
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
  const { lines, at, live, tag } = model;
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
  for (const x of at) labels.push({ at: LL(x), stn: x, must: true, cls: 'off', html: `⚠ ${esc(name(x))}<small style="color:#ffd9d3">${esc(tag)}</small>`, w: textWidth(name(x)) + 14, h: 36 });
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
const LIRR_CHANGE = /suspend|substitute bus|stops skipped|reroute|single track|service change|no service|boarding change/i;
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
// NJ Transit rail (owner, Dec 29: "let's try to work out how we can do the same for
// path and NJT", then "Go ahead with the plan"): docs/njt-data.json, built by
// scripts/build-njt-data.py from NJ Transit's timetable, with the key to the places
// its advisories name. Only for the advisory map (Where to keeps its own lines).
let njtData = null, njtDataLoading = null;
function loadNjtData() {
  if (njtData) return Promise.resolve(njtData);
  if (!njtDataLoading) {
    njtDataLoading = fetch(`njt-data.json?v=${BOARD_V}`).then((r) => { if (!r.ok) throw new Error('NJ Transit map data did not load'); return r.json(); })
      .then((d) => { d.placeRe = d.key.places.map((x) => ({ ...x, re: new RegExp(`\\b(?:${x.re})\\b`, 'i') })); return (njtData = d); })
      .catch((e) => { njtDataLoading = null; throw e; });
  }
  return njtDataLoading;
}
if ((HUB.rails || []).includes('njt')) loadNjtData().then(() => renderServiceNotices()).catch(() => {});
// A name as the key writes it (scripts/build-njt-data.py canon).
const njtCanon = (x) => String(x || '').toLowerCase().replace(/&/g, ' & ').replace(/[-/.,]/g, (c) => (c === '.' ? '' : ' '))
  .replace(/\bst\b/g, 'street').replace(/\bave?\b/g, 'avenue').replace(/\bjct\b|\bjunc\b/g, 'junction').replace(/\bmt\b/g, 'mount').replace(/\s+/g, ' ').trim();
// A station a notice names: by the key, as written, then without "Station", a
// trailing line name or "(…)".
function njtPlace(D, raw) {
  const k = D.key.names;
  for (const x of [raw, String(raw).replace(/\([^)]*\)/g, ' '), String(raw).replace(/\s+(?:station|stn|train station)$/i, ''), String(raw).replace(/\s+(?:on|of) the .*$/i, '')]) {
    const c = njtCanon(x);
    if (c && k[c]) return k[c];
  }
  return null;
}
// What an NJ Transit advisory names: its lines, then a stretch ("between Newark
// Penn and Trenton"), a bridge or tunnel ("Portal Bridge"), or a station ("at
// Secaucus"). Its kind from its words.
const njtModel = (n) => (n && n.carrier === 'njt' ? railKeyModel(n, njtData) : null);
// Amtrak (owner, Dec 29: "What about Amtrak? Perhaps we can add that to the queue
// of work too?"): docs/amtrak-data.json (scripts/build-amtrak-data.py, from Amtrak's
// timetable), the same form as njt-data.json. Its notices come a train at a time
// (Amtraker), "Train 141, Northeast Regional": the line is in the heading.
let amtrakData = null, amtrakDataLoading = null;
function loadAmtrakData() {
  if (amtrakData) return Promise.resolve(amtrakData);
  if (!amtrakDataLoading) {
    amtrakDataLoading = fetch(`amtrak-data.json?v=${BOARD_V}`).then((r) => { if (!r.ok) throw new Error('Amtrak map data did not load'); return r.json(); })
      .then((d) => { d.placeRe = d.key.places.map((x) => ({ ...x, re: new RegExp(`\\b(?:${x.re})\\b`, 'i') })); return (amtrakData = d); })
      .catch((e) => { amtrakDataLoading = null; throw e; });
  }
  return amtrakDataLoading;
}
if ((HUB.rails || []).includes('amtrak')) loadAmtrakData().then(() => renderServiceNotices()).catch(() => {});
const amtrakModel = (n) => (n && n.carrier === 'amtrak' ? railKeyModel(n, amtrakData) : null);
function railKeyModel(n, D) {
  if (!D) return null;
  const amtrak = n.carrier === 'amtrak';
  const text = String(n.text || '').replace(/https?:\/\/\S+/g, ' ').replace(/\bclick here\b[^.]*\.?/gi, ' ');
  // (One train's news isn't a place: "NJCL train #3297 … is cancelled", "will operate today".
  // Amtrak's notices are each about one train, so they are read for their place.)
  if (!amtrak && /\btrains?\s*#?\s*\d{3,4}\b/i.test(text) && !/\bbetween\b|\bbridge\b|\btunnel/i.test(text)) return null;
  const low = ` ${njtCanon(`${amtrak ? String(n.type || '').replace(/^Train \d+,\s*/, '') : ''} ${text}`)} `;
  const named = [...new Set(Object.entries(D.key.lines).filter(([k]) => low.includes(` ${k} `)).flatMap(([, v]) => v))].filter((r) => D.routes[r]);
  const pool = named.length ? named : Object.keys(D.routes);
  const routes = new Set(), affected = new Set();
  const addStretch = (a, b, lines) => {
    for (const r of lines) {
      const order = D.routes[r].order, i = order.indexOf(a), j = order.indexOf(b);
      if (i < 0 || j < 0 || i === j) continue;
      routes.add(r);
      order.slice(Math.min(i, j), Math.max(i, j) + 1).forEach((id) => affected.add(id));
    }
  };
  const bw = /\bbetween\s+(.+?)\s+(?:and|&)\s+(.+?)(?=[.,;:\n]|\s+(?:on|from|until|through|during|due|because|while|for|as|in both|in each|stations?)\b|$)/i.exec(text);
  if (bw) { const a = njtPlace(D, bw[1]), b = njtPlace(D, bw[2]); if (a && b) addStretch(a, b, pool); }
  if (!affected.size) for (const p of D.placeRe) if (p.re.test(text)) addStretch(p.at[0], p.at[1], named.length ? p.lines.filter((r) => named.includes(r)) : p.lines);
  if (!affected.size) {
    const at = /\b(?:at|near|outside|approaching)\s+([A-Z][\w.'/& -]{2,40}?)(?=[.,;:(\n]|\s+(?:station|due|for|in|on|while|with|is|are|and|after|until|because)\b|$)/g;
    for (const m of text.matchAll(at)) {
      const id = njtPlace(D, m[1]);
      if (!id) continue;
      const on = pool.filter((r) => D.routes[r].stops.includes(id));
      if (!on.length) continue;
      affected.add(id);
      on.forEach((r) => routes.add(r));
      break;
    }
  }
  if (!routes.size || !affected.size) return null;
  const t = text.toLowerCase();
  let kind = /\bbus(?:es)?\b[^.]*\b(?:replac|substitut|in place of|instead of trains)|\bsubstitute bus/.test(t) ? 'bus' : /\bsuspend|\bno (?:rail |train )?service\b|not (?:operating|running)|\bshut ?down/.test(t) ? 'off' : /\bwill not (?:stop|make)|\bbypass|\bskip/.test(t) ? 'skip' : 'board';
  if (affected.size < 2 && (kind === 'bus' || kind === 'off')) kind = 'board';
  // (Lines that share the stretch: one name each, "North Jersey Coast Line" once.)
  const one = [], seen = new Set();
  for (const r of routes) if (!seen.has(D.routes[r].name)) { seen.add(D.routes[r].name); one.push(r); }
  if (amtrak) return { n, lirr: true, amtrak: true, D, routes: one, affected, kind, text: '', here: (HUB.rails || []).includes('amtrak') && D.stops[HUB.amtrakStop || 'NYP'] ? HUB.amtrakStop || 'NYP' : null };
  return { n, lirr: true, njt: true, D, routes: one, affected, kind, text: '', here: (() => { const h = HUB.njtStation || ((HUB.rails || []).includes('njt') ? 'NY' : null); return h && D.stops[h] ? h : null; })() };
}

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

// NJ Transit's bus alerts (step 3 of the plan; the relay's /njt-bus-alerts): the
// route is given, the place is in the words, "detour on Scotland Rd between Tremont
// St and Laurel St". NJ Transit names its stops by their corner ("Scotland Rd at
// Tremont Ave"), so the stops of that route at those streets are found in
// docs/njt-bus-stops.json (scripts/build-njt-bus-stops.py, daily). A street is
// matched by its name without the kind of street: "Tremont St" is a stop's
// "Tremont Ave" too, as NJ Transit's alerts and stops don't always agree.
let njtBusStops = null, njtBusStopsLoading = null;
function loadNjtBusStops() {
  if (njtBusStops) return Promise.resolve(njtBusStops);
  if (!njtBusStopsLoading) {
    njtBusStopsLoading = fetch(`njt-bus-stops.json?v=${BOARD_V}`).then((r) => { if (!r.ok) throw new Error('NJ Transit bus stops did not load'); return r.json(); })
      .then((d) => (njtBusStops = d)).catch((e) => { njtBusStopsLoading = null; throw e; });
  }
  return njtBusStopsLoading;
}
const STREET_KIND = /\b(?:st|street|ave?|avenue|rd|road|blvd|boulevard|dr|drive|pl|place|ln|lane|ct|court|pkwy|parkway|hwy|highway|ter|terrace|way|tpke|turnpike|plaza|sq|square)\b\.?/g;
const streetCore = (x) => String(x || '').toLowerCase().replace(/\(.*?\)/g, ' ').replace(/\bn\.?\b/g, 'north').replace(/\bs\.?\b/g, 'south').replace(/\be\.?\b/g, 'east').replace(/\bw\.?\b/g, 'west')
  .replace(/\bmt\b/g, 'mount').replace(/\bst\b(?=\s+[a-z])/g, 'saint').replace(STREET_KIND, ' ').replace(/[^a-z0-9 ]+/g, ' ').replace(/\b(\d+)(?:st|nd|rd|th)\b/g, '$1').replace(/\s+/g, ' ').trim();
function njtBusModel(n) {
  const S = njtBusStops;
  const route = S && (n.lines || [])[0];
  const R = route && S.routes[route];
  if (!R) return null;
  const text = String(n.text || '');
  const corner = (id, on, cross) => { const [a, b] = String(S.stops[id][0]).split(/\s+at\s+/i).map(streetCore); return !!b && ((a === on && (!cross || b === cross)) || (b === on && (!cross || a === cross))); };
  const affected = new Set();
  const NAME = "[A-Z0-9][\\w.'& -]*?";
  const bw = new RegExp(`\\bon (${NAME}) (?:between|from) (${NAME}) (?:and|to|&) (${NAME})(?= in | due| because| for| until|[.,;(]|$)`).exec(text);
  const stop = new RegExp(`\\bstops? (?:on|at|located on) (${NAME}) (?:at|and|&|near) (${NAME})(?= will| is| has| are| in | due|[.,;(]|$)`).exec(text);
  if (bw) {
    const on = streetCore(bw[1]), a = streetCore(bw[2]), b = streetCore(bw[3]);
    for (const dir of R.dirs) {
      const i = dir.findIndex((id) => S.stops[id] && corner(id, on, a)), j = dir.findIndex((id) => S.stops[id] && corner(id, on, b));
      if (i >= 0 && j >= 0) dir.slice(Math.min(i, j), Math.max(i, j) + 1).forEach((id) => affected.add(id));
      else if (i >= 0 || j >= 0) affected.add(dir[i >= 0 ? i : j]);
    }
    // (Neither corner a stop: the route's stops on that street, if only a few.)
    if (!affected.size) { const on1 = [...new Set(R.dirs.flat())].filter((id) => S.stops[id] && corner(id, on, '')); if (on1.length && on1.length <= 8) on1.forEach((id) => affected.add(id)); }
  } else if (stop) {
    const on = streetCore(stop[1]), cross = streetCore(stop[2]);
    for (const id of new Set(R.dirs.flat())) if (S.stops[id] && corner(id, on, cross)) affected.add(id);
  }
  if (!affected.size) return null;
  const t = text.toLowerCase();
  const kind = /\bdetour/.test(t) ? 'detour' : /\bclosed\b|relocat|not (?:be )?(?:serv|stop)|\bskip|\bbypass/.test(t) ? 'skip' : 'board';
  const ids = [...new Set(R.dirs.flat())].filter((id) => S.stops[id]);
  const D = { routes: { [route]: { name: `Bus ${route}${R.name ? ` · ${R.name}` : ''}`, color: '#9A45C4', text: '#FFFFFF', stops: ids, order: R.dirs[0] } },
    stops: Object.fromEntries(ids.map((id) => [id, S.stops[id]])), shapes: { [route]: R.dirs.map((d) => d.filter((id) => S.stops[id]).map((id) => [S.stops[id][1], S.stops[id][2]])) } };
  return { n, lirr: true, njtbus: true, D, routes: [route], affected, kind, text: '', here: null };
}
function lirrModel(n) {
  if (n && n.carrier === 'njt') return njtModel(n);
  if (n && n.carrier === 'njtbus') return njtBusModel(n);
  if (n && n.carrier === 'amtrak') return amtrakModel(n);
  const D = n && railNet(n.carrier);
  if (!D || !LIRR_CHANGE.test(n.type)) return null;
  let routes = Object.keys(n.affected || {}).filter((r) => D.routes[r] && (D.shapes[r] || []).length);
  let affected = new Set(routes.flatMap((r) => n.affected[r]).filter((id) => D.stops[id]));
  if (!affected.size) ({ routes, affected } = railStretch(n, D));
  if (!routes.length || !affected.size) return null;
  const kind = /bus/i.test(n.type) ? 'bus' : /skipped/i.test(n.type) ? 'skip' : /boarding/i.test(n.type) ? 'board' : 'off';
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
  const sw = kind === 'skip' ? '' : kind === 'board' ? '<li><span class="sw-skip"></span>Where this applies</li>' : kind === 'detour' ? '<li><span class="sw off"></span>Detoured: buses leave the route here</li>' : `<li><span class="sw ${kind === 'bus' ? 'bus' : 'off'}"></span>${kind === 'bus' ? 'Buses replace trains' : 'No trains'}</li>`;
  if (view === 1) {
    $('chg-h').innerHTML = `<span class="plate ${esc(n.carrier)}">${esc(CARRIERS[n.carrier] || '')}</span> ${esc(n.text)}`;
    $('chg-top').innerHTML = `<ul class="cm-key">
        <li><span class="sw" style="border-color:${esc(r0.color)}"></span>${esc(routes.map((r) => D.routes[r].name).join(', '))}</li>
        ${kind === 'skip' ? `<li><span class="sw off"></span>${model.njtbus ? 'Stop not served' : 'Station skipped'}</li>` : sw}
      </ul>
      ${text ? '<button type="button" class="cm-go" data-view="2">How to get around this <span aria-hidden="true">→</span></button>' : liveDirectionsHtml()}`;
    $('chg-below').innerHTML = zoomListHtml([...affected].filter((id) => D.stops[id]).map((id) => ({ name: D.stops[id][0], attr: zoomAt(P(id)), tag: kind === 'board' ? 'Applies here' : kind === 'skip' ? 'Skipped' : kind === 'bus' ? 'Buses' : kind === 'detour' ? 'Detour' : 'No trains', cls: 'off' })));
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
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · ' + (model.njtbus ? 'Route: NJ Transit timetable, drawn stop to stop' : model.amtrak ? 'Lines: Amtrak timetable, drawn station to station' : model.njt ? 'Lines: NJ Transit timetable, drawn station to station' : 'Lines: MTA'),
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
    // (NJ Transit's are all one colour here: the rest in grey, so the line affected stands out.)
    for (const path of paths) L.polyline(path, { color: model.njt || model.njtbus || model.amtrak ? '#9a9a9a' : D.routes[r].color, weight: 3, opacity: 0.55, interactive: false }).addTo(map);
  }
  const all = [];
  for (const r of routes) {
    const color = D.routes[r].color;
    const segs = lirrSegments(D, r, affected);
    for (const s of segs) casing(s.pts, 6);
    for (const s of segs) {
      all.push(...s.pts);
      if (s.hit && kind !== 'skip' && kind !== 'board') {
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
  const note = kind === 'board' ? 'Applies here' : kind === 'skip' ? 'Skipped' : kind === 'bus' ? 'Buses' : kind === 'detour' ? 'Detour' : 'No trains';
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
const lirrModels = () => [...((board && board.notices && board.notices.rail) || []), ...(typeof njtBusNotices !== 'undefined' ? njtBusNotices : [])].map(lirrModel).filter(Boolean);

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
// (Dec 29, the PATH key: "CHRS St", Newport's old name Pavonia, "33rd Street",
// "Newark Penn", the WTC's Oculus.)
const PATH_NAMES = [['33S', /\b33(rd)? St/i], ['23S', /\b23(rd)? St/i], ['14S', /\b14(th)? St/i], ['09S', /\b9(th)? St/i], ['CHR', /Christopher|\bCHRS?\b/i],
  ['HOB', /Hoboken|\bHOB\b/i], ['NEW', /Newport|Pavonia|\bNWPT\b/i], ['EXP', /Exchange P|\bEX\.? ?PL\b|\bEXP\b/i], ['GRV', /Grove|\bGRV\b/i], ['JSQ', /Journal Sq|\bJSQ\b/i], ['HAR', /Harrison|\bHAR\b/i], ['NWK', /Newark(?! Av)|\bNWK\b/i], ['WTC', /World Trade|Oculus|\bWTC\b/i]];
// The tunnels under the Hudson, as the stations at their ends: the uptown tubes
// (Hoboken and Newport to Christopher St) and the downtown tubes (Exchange Pl to
// the WTC).
const PATH_TUBES = [[/\buptown (?:hudson )?(?:tubes?|tunnels?)\b|\b(?:tubes?|tunnels?) (?:between|from) (?:HOB|Hoboken|NWPT|Newport)\b[^.]*\b(?:CHRS?|Christopher)/i, ['HOB', 'NEW', 'CHR']],
  [/\bdowntown (?:hudson )?(?:tubes?|tunnels?)\b|\b(?:tubes?|tunnels?) (?:between|from) (?:EXP|EX\.? ?PL|Exchange P\w*)\b[^.]*\b(?:WTC|World Trade)/i, ['EXP', 'WTC']]];
// (A train's direction isn't a spot: "WTC-bound track", "Newark-bound trains",
// "trains toward 33 St".)
const pathNotSpot = (t) => t.replace(/\b[\w. ]{1,20}?-bound\b/gi, ' ').replace(/\btoward(?:s)?\s+[\w. ]{1,20}/gi, ' ');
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
  const where = pathNotSpot(rest);
  const tubes = PATH_TUBES.filter(([re]) => re.test(rest)).flatMap(([, ids]) => ids);
  const spots = Object.keys(state).length ? [...new Set([...PATH_NAMES.filter(([c, re]) => re.test(where)).map(([c]) => c), ...tubes])].filter((c) => !flagged.includes(c)) : [];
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

