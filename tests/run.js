#!/usr/bin/env node
// The board's tests (owner, Dec 1: tests in the repo, run on every push).
//   node tests/run.js              every test
//   node tests/run.js scroll maps  only the files named
//   QUICK=1 node tests/run.js      shorter scroll soak
// Needs the `playwright` package and its Chromium, and `axe-core` for the
// accessibility checks (CI installs them; see .github/workflows/tests.yml).
// Uses HTTPS_PROXY when set.
const { chromium, devices } = require('playwright');
const { serve, makeHelpers, Report } = require('./lib');

const FILES = ['smoke', 'logic', 'scroll', 'airport', 'where', 'maps', 'push', 'a11y'];
const PORT = +process.env.TEST_PORT || 8099;

(async () => {
  const only = process.argv.slice(2);
  const server = await serve(PORT);
  const base = `http://127.0.0.1:${PORT}`;
  const launch = process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } } : {};
  const browser = await chromium.launch(launch);
  const h = makeHelpers(browser, base, devices);
  const rep = new Report();
  const t0 = Date.now();
  for (const f of FILES.filter((x) => !only.length || only.includes(x))) {
    for (const test of require(`./${f}.test.js`)) {
      rep.current = `${f} › ${test.name}`;
      console.log(`\n${rep.current}`);
      try { await test.run(h, rep); } catch (e) { rep.check(false, `threw: ${e.message.split('\n')[0]}`); }
    }
  }
  await browser.close();
  server.close();
  console.log(`\n${rep.passed} passed, ${rep.failed.length} failed (${Math.round((Date.now() - t0) / 1000)} s)`);
  for (const f of rep.failed) console.log(`  FAIL ${f}`);
  process.exit(rep.failed.length ? 1 : 0);
})();
