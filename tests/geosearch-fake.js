// A stand-in for NYC GeoSearch (geosearch.planninglabs.nyc, Where to's
// addresses), in its form: a GeoJSON FeatureCollection whose features carry
// [lng, lat] and properties name, label and borough, addresses in capitals.
// The places are real and where they are. The real GeoSearch was tried on
// Dec 16 (first not reachable from this build environment): it answers in
// this form, and can give one place under several names at the same spot
// ("barclays center": Barclay's Center, Barclays Center, Barclays Center Nets
// Arena and two more), so "barclays" here answers two names at one spot.
const { GEOSEARCH } = require('./lib');

const PLACES = {
  esb: { name: '350 5 AVENUE', borough: 'Manhattan', ll: [40.748441, -73.985664] },        // the Empire State Building
  ts1: { name: '1 TIMES SQUARE', borough: 'Manhattan', ll: [40.756480, -73.986520] },      // by Times Sq-42 St
  bkm: { name: '200 EASTERN PARKWAY', borough: 'Brooklyn', ll: [40.671206, -73.963631] },  // the Brooklyn Museum
  bzp: { name: 'BREEZY POINT', borough: 'Queens', ll: [40.556800, -73.926000] },          // far from any station
  bar: { name: "BARCLAY'S CENTER", borough: 'Brooklyn', ll: [40.682580, -73.975260] },     // the arena, as GeoSearch names it first
  bar2: { name: 'BARCLAYS CENTER NETS ARENA', borough: 'Brooklyn', ll: [40.682580, -73.975260] }, // the same spot, another name
};
const feature = (p) => ({
  type: 'Feature', geometry: { type: 'Point', coordinates: [p.ll[1], p.ll[0]] },
  properties: { layer: 'address', name: p.name, borough: p.borough, label: `${p.name}, ${p.borough}, New York, NY, USA` },
});
// What's typed -> the places found: "350 5" the Empire State Building, and so
// on; "fail" answers 500 (GeoSearch down); anything else, nothing.
function geoRoute(asked = []) {
  return [GEOSEARCH, (route) => {
    const text = new URL(route.request().url()).searchParams.get('text') || '';
    asked.push(text);
    const t = text.toLowerCase();
    if (/fail/.test(t)) return route.fulfill({ status: 500, headers: { 'access-control-allow-origin': '*' }, body: 'down' });
    const hits = [/^350 5/.test(t) && PLACES.esb, /times sq/.test(t) && PLACES.ts1, /eastern/.test(t) && PLACES.bkm, /breezy/.test(t) && PLACES.bzp, /barclays/.test(t) && PLACES.bar, /barclays/.test(t) && PLACES.bar2].filter(Boolean);
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ type: 'FeatureCollection', features: hits.map(feature) }) });
  }];
}

module.exports = { geoRoute, PLACES };
