// Every board loads, draws its main parts, and nothing throws.
const BOARDS = [
  { page: 'index.html', name: 'Penn', main: '#rows' },
  { page: 'gct.html', name: 'Grand Central', main: '#rows' },
  { page: 'pabt.html', name: 'Port Authority', main: '#rows' },
  { page: 'tsq.html', name: 'Times Square', main: '#subway' },
  { page: 'hsq.html', name: 'Herald Square', main: '#subway' },
  { page: 'col.html', name: 'Columbus Circle', main: '#subway' },
  { page: 'usq.html', name: 'Union Square', main: '#subway' },
  { page: 'jh.html', name: 'Jackson Heights', main: '#subway' },
  { page: 'atl.html', name: 'Atlantic Terminal', main: '#rows' },
  { page: 'jam.html', name: 'Jamaica', main: '#rows' },
  { page: 'hlm.html', name: 'Harlem', main: '#rows' },
  { page: 'fdm.html', name: 'Fordham', main: '#rows' },
  { page: 'wds.html', name: 'Woodside', main: '#rows' },
  { page: 'stg.html', name: 'St. George', main: '#subway' },
  { page: 'se.html', name: 'Secaucus', main: '#rows' },
  { page: 'np.html', name: 'Newark Penn', main: '#rows' },
  { page: 'hb.html', name: 'Hoboken', main: '#rows' },
  { page: 'can.html', name: 'Canal St', main: '#subway' },
  { page: 'w4.html', name: 'W 4 St', main: '#subway' },
  { page: 'av8.html', name: '14 St–8 Av', main: '#subway' },
  { page: 'av6.html', name: '14 St–6 Av', main: '#subway' },
  { page: 'st23.html', name: '23 St', main: '#subway' },
  { page: 'fl.html', name: 'Flushing', main: '#rows' },
  { page: 'wtc.html', name: 'World Trade Center', main: '#subway' },
  { page: 'rock.html', name: '47–50 Sts–Rockefeller Ctr', main: '#subway' },
  { page: 'lex53.html', name: 'Lexington Av–53 St', main: '#subway' },
  { page: 'lex59.html', name: 'Lexington Av–59 St', main: '#subway' },
  { page: 'e86.html', name: '86 St', main: '#subway' },
  { page: 'jay.html', name: 'Jay St–MetroTech', main: '#subway' },
  { page: 'bwj.html', name: 'Broadway Junction', main: '#subway' },
  { page: 'jav.html', name: 'Javits Center', main: '#subway' },
  { page: 'ci.html', name: 'Coney Island', main: '#subway' },
  { page: 'yst.html', name: 'Yankee Stadium', main: '#rows' },
  { page: 'cf.html', name: 'Citi Field', main: '#rows' },
  { page: 'fhs.html', name: 'Forest Hills', main: '#rows' },
  { page: 'ubs.html', name: 'UBS Arena', main: '#rows' },
  { page: 'mls.html', name: 'MetLife Stadium', main: '#rows' },
  { page: 'pru.html', name: 'Prudential Center', main: '#rows' },
  { page: 'sis.html', name: 'Harrison', main: '#path' },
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
    name: 'Penn and the subway boards load on a computer',
    async run(h, t) {
      for (const page of ['index.html', 'tsq.html', 'hsq.html', 'col.html', 'usq.html', 'jh.html', 'atl.html', 'can.html', 'w4.html', 'av8.html', 'av6.html', 'st23.html', 'fl.html', 'wtc.html', 'rock.html', 'lex53.html', 'lex59.html', 'e86.html', 'jay.html', 'bwj.html', 'jam.html', 'hlm.html', 'fdm.html', 'wds.html', 'stg.html', 'se.html', 'np.html', 'hb.html', 'jav.html', 'ci.html', 'yst.html', 'cf.html', 'fhs.html', 'ubs.html', 'mls.html', 'pru.html', 'sis.html']) {
        const p = await h.open(page, { desktop: true, settle: 5000 });
        t.check(!p.errors.length, `${page}: no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
        await p.close2();
      }
    },
  },
  {
    // (Owner, Dec 7: "I want to be able to try all of these board switchers".)
    name: 'Board switchers: Classic, A, B and C on a phone',
    async run(h, t) {
      const p = await h.open('jay.html', { settle: 800 });
      const go = async (m) => { await p.goto(p.url().replace(/\?.*$/, '') + `?switcher=${m}`); await p.waitForTimeout(1200); };
      await go('classic');
      t.check(await p.evaluate(() => document.querySelectorAll('.station-bar a').length === SWITCH_HUBS.length), 'Classic: the bar of every board');
      await go('a');
      const a = await p.evaluate(() => ({ seg: document.querySelectorAll('.sw-a [data-swgroup]').length, on: !!document.querySelector('.sw-a .sw-t.on[data-hub="jay"]') }));
      // (Dec 8: a Venues group, so Rail | Subway | Venues | Mine.)
      t.check(a.seg === 4 && a.on, `A: Rail | Subway | Venues | Mine, this board's group showing (${JSON.stringify(a)})`);
      await go('b');
      await p.tap('.sw-b-btn'); await p.waitForTimeout(400);
      // (Every board once, plus Penn and Atlantic Terminal again under
      // Stadiums and arenas as Madison Square Garden and Barclays Center.)
      const bSheet = await p.evaluate(() => {
        const tiles = [...document.querySelectorAll('#sw-sheet .sw-list .sw-sec:not([data-top]) .sw-t')];
        return { open: !document.getElementById('sw-sheet').hidden, boards: new Set(tiles.filter((x) => !x.classList.contains('sw-alias')).map((x) => x.dataset.hub)).size, alias: tiles.filter((x) => x.classList.contains('sw-alias')).length, all: SWITCH_HUBS.length };
      });
      t.check(bSheet.open && bSheet.boards === bSheet.all && bSheet.alias === 2, `B: the button opens every board (${JSON.stringify(bSheet)})`);
      await p.fill('#sw-sheet .sw-search', 'L'); await p.waitForTimeout(200);
      const l = await p.evaluate(() => [...document.querySelectorAll('#sw-sheet .sw-t')].filter((x) => x.offsetParent).map((x) => x.dataset.hub).sort().join());
      t.check(l === 'av6,av8,bwj,usq', `searching "L": the boards with the L (${l})`);
      await p.tap('#sw-sheet .sw-done'); await p.waitForTimeout(200);
      t.check(await p.evaluate(() => document.getElementById('sw-sheet').hidden), 'Done closes it');
      await go('c');
      t.check(await p.evaluate(() => [...document.querySelectorAll('.sw-c .sw-t[data-hub]')].map((x) => x.dataset.hub).join()) === 'nyp,gct,tsq,jay', 'C: Penn, Grand Central, Times Sq and this board');
      await p.tap('.sw-all'); await p.waitForTimeout(300);
      await p.tap('#sw-sheet .sw-sec:not([data-top]) .sw-t[data-hub="tsq"] .sw-star'); await p.waitForTimeout(300);
      t.check(await p.evaluate(() => [...document.querySelectorAll('.sw-c .sw-t[data-hub]')].map((x) => x.dataset.hub).join()) === 'nyp,gct,jay', 'unstarring Times Sq takes it off the dock');
      t.check(await p.evaluate(() => localStorage.getItem('switcher')) === 'c', 'the switcher is remembered');
      t.check(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no sideways scrolling');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.evaluate(() => { try { localStorage.removeItem('switcher'); localStorage.removeItem('myBoards'); } catch {} });
      await p.close2();
    },
  },
  {
    // PATH's 33 St station is in the Herald Square complex (owner, Dec 4).
    name: 'Herald Square shows PATH',
    async run(h, t) {
      const p = await h.open('hsq.html', { settle: 6000 });
      // (Phones: PATH has its own tab, the buses another: owner, Dec 7.)
      t.check(await p.evaluate(() => /PATH/.test(document.querySelector('.seg button[data-view="path"]').textContent)), 'a PATH tab');
      await p.tap('.seg button[data-view="path"]'); await p.waitForTimeout(800);
      t.check(await p.evaluate(() => document.getElementById('bus-panel')?.offsetParent === null), 'no buses on the PATH tab');
      t.check(await p.evaluate(() => { const x = document.getElementById('path-h'); return !!x && x.offsetParent !== null && /33 St/.test(x.textContent); }), 'PATH heading shows, naming 33 St');
      t.check(await p.evaluate(() => (document.getElementById('path')?.children.length || 0) > 0), 'PATH times (live or timetable) show');
      t.check(await p.evaluate(() => !document.getElementById('sub-h')?.textContent.includes('Times Sq')), 'subway heading names Herald Sq');
      await p.tap('.seg button[data-view="buses"]'); await p.waitForTimeout(800);
      t.check(await p.evaluate(() => document.getElementById('path-h')?.offsetParent === null && document.getElementById('bus-panel')?.offsetParent !== null), 'the Buses tab: buses, no PATH');
      await p.close2();
    },
  },
  {
    name: 'Side by side loads two boards',
    async run(h, t) {
      // (A computer page: on a phone it shows the board alone.)
      const p = await h.open('index.html', { settle: 500, desktop: true });
      await p.goto(p.url().replace('index.html', 'split.html?from=tsq'));
      await p.waitForTimeout(8000);
      const frames = p.frames().filter((f) => /\/(index|gct|pabt|tsq|hsq|col|usq|jh|atl|can|w4|av8|av6|st23|fl|wtc|rock|lex53|lex59|e86|jay|bwj|jam|hlm|fdm|wds|stg|se|np|hb|jav|ci|yst|cf|fhs|ubs|mls|pru|sis)\.html/.test(f.url()));
      t.check(frames.length >= 2, `${frames.length} boards in frames`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Side by side: the four boards are chosen and kept',
    async run(h, t) {
      // (Owner, Dec 4: "I need to be able to customize the 4 boards layout.")
      const p = await h.open('index.html', { settle: 500, desktop: true });
      await p.goto(p.url().replace('index.html', 'split.html'));
      await p.click('[data-count="4"]');
      await p.waitForTimeout(500);
      const shownIds = () => p.evaluate(() => [...document.querySelectorAll('#panes .pane')].map((x) => x.dataset.hub));
      const before = await shownIds();
      t.check(before.length === 4, `4 boards shown (${before.join(', ')})`);
      const pickersShown = await p.evaluate(() => [0, 1, 2, 3].every((i) => document.getElementById(`four${i}`).offsetParent !== null));
      t.check(pickersShown, 'a picker for each of the four');
      // A board not shown yet into the third place; then the first board's
      // into the fourth place, which swaps the two.
      const spare = await p.evaluate((ids) => Object.values(HUBS).filter((x) => x.page && !ids.includes(x.id))[0].id, before);
      await p.selectOption('#four2', spare);
      await p.waitForTimeout(300);
      const mid = await shownIds();
      t.check(mid[2] === spare && mid.filter((x) => x === spare).length === 1, `third board is now ${spare} (${mid.join(', ')})`);
      await p.selectOption('#four3', mid[0]);
      await p.waitForTimeout(300);
      const swapped = await shownIds();
      t.check(swapped[3] === mid[0] && swapped[0] === mid[3] && new Set(swapped).size === 4, `picking a board already shown swaps them (${swapped.join(', ')})`);
      await p.reload();
      await p.waitForTimeout(800);
      const kept = await shownIds();
      t.check(kept.join() === swapped.join(), `kept after a reload (${kept.join(', ')})`);
      await p.click('[data-count="2"]');
      await p.waitForTimeout(300);
      t.check((await shownIds()).length === 2, 'back to two boards');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors.slice(0, 3).join(' | ')}` : ''}`);
      await p.close2();
    },
  },
];
