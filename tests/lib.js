// Test helpers: a static server for docs/, the browser, and a tiny assert/report.
// The boards run against live data (relay, MTA, TrainTime), so tests check
// behaviour and errors, not exact times.
const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', 'docs');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

function serve(port) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(ROOT, p);
    if (!file.startsWith(ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(port, '127.0.0.1', () => resolve(server)));
}

// Safari has no scroll anchoring; Chromium does. Tests turn it off so they see
// what an iPhone sees (the board turns it off itself too).
const NO_ANCHOR = '*{overflow-anchor:none!important}';
const GEOSEARCH = /^https:\/\/geosearch\.planninglabs\.nyc\//;

function makeHelpers(browser, base, devices) {
  const phone = devices['iPhone 13'];
  // A board page, loaded and with its data in. Collects page errors and
  // failed loads of the site's own scripts and styles.
  async function open(page, opts = {}) {
    // (opts.viewport: { width, height } for a computer of another size.)
    // (opts.routes: [[url pattern, handler]], answers faked for those requests;
    // service workers blocked then, so none can answer them first.)
    const ctx = await browser.newContext({ ...(opts.viewport ? { viewport: opts.viewport } : opts.desktop ? { viewport: { width: 1440, height: 900 } } : { ...phone, deviceScaleFactor: 1 }), ...(opts.routes ? { serviceWorkers: 'block' } : {}) });
    const p = await ctx.newPage();
    // NYC GeoSearch (Where to's addresses): nothing found, unless a test
    // answers for it (opts.routes, which come after and so go first), so no
    // test depends on the network or on what GeoSearch knows today.
    await p.route(GEOSEARCH, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '{"type":"FeatureCollection","features":[]}' }));
    for (const [re, fn] of opts.routes || []) await p.route(re, fn);
    p.errors = [];
    p.on('pageerror', (e) => p.errors.push(e.message));
    p.on('response', (r) => { const u = r.url(); if (u.startsWith(base) && /\.(js|css)(\?|$)/.test(u) && r.status() >= 400) p.errors.push(`${r.status()} ${u}`); });
    // leaflet-rotate comes from jsDelivr; where that's blocked (some sandboxes)
    // a local copy can stand in: LEAFLET_ROTATE_FILE=/path/to/leaflet-rotate.js
    if (process.env.LEAFLET_ROTATE_FILE) await p.route(/leaflet-rotate/, (r) => r.fulfill({ path: process.env.LEAFLET_ROTATE_FILE, contentType: 'text/javascript' }));
    await p.goto(`${base}/${page}`);
    await p.waitForFunction(() => typeof board !== 'undefined' && board, null, { timeout: 60000 });
    await p.addStyleTag({ content: NO_ANCHOR });
    await p.waitForTimeout(opts.settle ?? 3000);
    p.close2 = () => ctx.close();
    return p;
  }
  // A real reader's touch, for scrolls the test makes with a script (the board
  // undoes moves nobody touched the screen for: see quietRun in app.js).
  const touch = (p) => p.evaluate(() => { dispatchEvent(new Event('touchstart')); dispatchEvent(new Event('touchend')); });
  return { open, touch };
}

class Report {
  constructor() { this.failed = []; this.passed = 0; this.current = ''; }
  check(ok, msg) {
    if (ok) this.passed += 1;
    else this.failed.push(`${this.current}: ${msg}`);
    console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${msg}`);
    return ok;
  }
}

module.exports = { serve, makeHelpers, Report, NO_ANCHOR, GEOSEARCH };
