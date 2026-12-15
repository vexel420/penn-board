// SAMPLE Citi Bike docks around Penn Station, for the tests: answered inside
// the browser (page.route), so nothing is asked of Citi Bike's servers.
// Seven within about 1,000 ft (one with no bikes, one full, one closed, one
// all e-bikes) and one farther off that the board leaves out.
const INFO = [
  ['a1', '8 Ave & W 31 St', 40.7497, -73.9950, 40],
  ['a2', '8 Ave & W 33 St', 40.7515, -73.9944, 35],
  ['a3', 'W 33 St & 7 Ave', 40.7503, -73.9912, 50],
  ['a4', 'W 31 St & 7 Ave', 40.7490, -73.9920, 31],
  ['a5', '7 Ave & W 34 St', 40.7510, -73.9905, 27],
  ['a6', 'W 30 St & 8 Ave', 40.7491, -73.9956, 19],
  ['a7', 'W 35 St & 8 Ave', 40.7530, -73.9933, 27],
  ['far', 'Broadway & W 41 St', 40.7550, -73.9865, 45],
];
// id: [bikes, e-bikes, open docks, renting, returning]
const STATUS = {
  a1: [12, 3, 26, 1, 1], a2: [0, 0, 35, 1, 1], a3: [21, 6, 27, 1, 1], a4: [31, 2, 0, 1, 1],
  a5: [4, 0, 20, 0, 0], a6: [5, 0, 14, 1, 1], a7: [7, 7, 20, 1, 1], far: [10, 1, 30, 1, 1],
};
const now = () => Math.round(Date.now() / 1000);
function gbfsJson(url) {
  if (/station_information\.json/.test(url)) return { last_updated: now(), ttl: 60, data: { stations: INFO.map(([id, name, lat, lon, capacity]) => ({ station_id: id, name, lat, lon, capacity })) } };
  if (/station_status\.json/.test(url)) return { last_updated: now() - 40, ttl: 60, data: { stations: Object.entries(STATUS).map(([id, [b, e, d, r, t]]) => ({ station_id: id, num_bikes_available: b, num_ebikes_available: e, num_docks_available: d, is_renting: r, is_returning: t, is_installed: 1 })) } };
  return null;
}
// A route for h.open: every request to the feed answered here (or refused);
// `seen` collects what was asked; `down` answers the counts with a 500.
function citiBikeRoute({ seen = [], down = false } = {}) {
  return [/gbfs\.citibikenyc\.com/, (r) => {
    const url = r.request().url();
    seen.push(url.split('/').pop());
    if (down && /station_status/.test(url)) return r.fulfill({ status: 500, body: 'down' });
    const j = gbfsJson(url);
    return j ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(j) }) : r.abort();
  }];
}
module.exports = { citiBikeRoute, INFO, STATUS };
