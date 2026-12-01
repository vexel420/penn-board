// Every board loads, draws its main parts, and nothing throws.
const BOARDS = [
  { page: 'index.html', name: 'Penn', main: '#rows' },
  { page: 'gct.html', name: 'Grand Central', main: '#rows' },
  { page: 'pabt.html', name: 'Port Authority', main: '#rows' },
  { page: 'tsq.html', name: 'Times Square', main: '#subway' },
];
// Timed redraws must go through the scroll gate (app.js "Hold still"): if a
// file split or a rename leaves one unwrapped, the page jumps on iPhones again.
const GATED = ['renderRail', 'renderSubway', 'renderPath', 'renderNotices', 'renderServiceNotices', 'renderBuses', 'renderHubBuses', 'renderEvents', 'renderElevators', 'renderAlertsTab'];

module.exports = [
  ...BOARDS.map((b) => ({
    name: `${b.name} loads on a phone`,
    async run(h, t) {
      const p = await h.open(b.page, { settle: 6000 });
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      t.check(await p.evaluate((s) => !!document.querySelector(s) && document.querySelector(s).children.length > 0, b.main), `${b.main} has content`);
      t.check(await p.evaluate(() => /\d/.test(document.querySelector('.mast .clock')?.textContent || '')), 'clock shows the time');
      t.check(await p.evaluate(() => { const x = document.getElementById('to-airport'); return !!x && !x.hidden && getComputedStyle(x).display !== 'none'; }), '"To the airport" button shows');
      const unwrapped = await p.evaluate((names) => names.filter((n) => typeof window[n] === 'function' && !/gate\.running/.test(String(window[n]))), GATED);
      t.check(!unwrapped.length, `timed redraws go through the scroll gate${unwrapped.length ? ` (not: ${unwrapped.join(', ')})` : ''}`);
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
      await p.close2();
    },
  })),
  {
    name: 'Penn and Times Square load on a computer',
    async run(h, t) {
      for (const page of ['index.html', 'tsq.html']) {
        const p = await h.open(page, { desktop: true, settle: 5000 });
        t.check(!p.errors.length, `${page}: no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
        await p.close2();
      }
    },
  },
  {
    name: 'Side by side loads two boards',
    async run(h, t) {
      // (A computer page: on a phone it shows the board alone.)
      const p = await h.open('index.html', { settle: 500, desktop: true });
      await p.goto(p.url().replace('index.html', 'split.html?from=tsq'));
      await p.waitForTimeout(8000);
      const frames = p.frames().filter((f) => /\/(index|gct|pabt|tsq)\.html/.test(f.url()));
      t.check(frames.length >= 2, `${frames.length} boards in frames`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      await p.close2();
    },
  },
];
