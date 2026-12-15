// Accessibility (the plan's item 16, "an accessibility pass"; owner, Dec 14:
// "do all of the ready to build tasks"): axe-core's WCAG 2.2 A and AA rules
// on the boards as people see them, phone and computer: the main tabs, the
// sheets (to the airport, change board, my usual trip, notify me), the
// computer's station menu and the About page.
//
// Needs the axe-core package (CI installs it beside Playwright; see
// .github/workflows/tests.yml). Live data changes what's on screen, so each
// check names the rule and the first element it found, to fix from there.
const fs = require('fs');

let AXE = null;
try { AXE = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8'); } catch {}
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

async function axeCheck(p, t, what) {
  if (!(await p.evaluate(() => !!window.axe))) await p.addScriptTag({ content: AXE });
  // (Not text in the middle of its half-second change animation, `.changing`.)
  const v = await p.evaluate(async (tags) => (await axe.run({ exclude: [['.changing']] }, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] })).violations
    .map((x) => `${x.id} ×${x.nodes.length} (${x.nodes[0].target.join(' ').slice(0, 90)})`), TAGS);
  t.check(!v.length, `${what}: no WCAG A/AA problems${v.length ? `: ${v.join('; ')}` : ''}`);
}

async function tab(p, view) {
  const b = await p.$(`.seg button[data-view="${view}"]`);
  if (!b || !(await b.isVisible())) return false;
  await b.click(); await p.waitForTimeout(900);
  return true;
}

module.exports = [
  {
    name: 'Accessibility: Penn on a phone, its tabs and its sheets',
    async run(h, t) {
      if (!t.check(!!AXE, 'axe-core is installed (npm install axe-core)')) return;
      const p = await h.open('index.html', { settle: 4000 });
      await axeCheck(p, t, 'Departures');
      for (const v of ['arrivals', 'subway', 'buses', 'alerts']) if (await tab(p, v)) await axeCheck(p, t, `the ${v} tab`);
      await tab(p, 'departures');
      // (Each sheet from a fresh board, so one left open can't hide the next.)
      for (const [sel, what] of [['#to-airport', 'the airport sheet'], ['.mast h1 .hub-dd', '"Change board"'], ['#trip-btn', '"My usual trip"'], ['#notify-btn', '"Notify me"']]) {
        const b = await p.$(sel);
        if (!b) { if (sel !== '#notify-btn') t.check(false, `${what}: its button is on the board (${sel})`); continue; }
        await b.click(); await p.waitForTimeout(1000);
        await axeCheck(p, t, what);
        await p.reload(); await p.waitForFunction(() => typeof board !== 'undefined' && board, null, { timeout: 60000 }); await p.waitForTimeout(2500);
      }
      // Where to (Dec 15): the search, the stations found, the ways to one.
      await p.click('#where-btn'); await p.waitForTimeout(1000);
      await axeCheck(p, t, 'the Where to sheet');
      await p.fill('#wt-q', 'bedford'); await p.waitForTimeout(600);
      await axeCheck(p, t, 'Where to, the stations found');
      await p.click('#wt-results .wt-res'); await p.waitForTimeout(2500);
      await axeCheck(p, t, 'Where to, the ways to a station');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    name: 'Accessibility: a board of each kind on a phone, and About',
    async run(h, t) {
      if (!AXE) return;
      // Metro-North and LIRR; subway first; New Jersey; the ferry; a venue; the newest board.
      for (const [page, tabs] of [['gct.html', ['arrivals', 'alerts']], ['tsq.html', ['buses', 'alerts']], ['se.html', []], ['stg.html', []], ['yst.html', []], ['pkc.html', ['alerts']]]) {
        const p = await h.open(page, { settle: 4000 });
        await axeCheck(p, t, page);
        for (const v of tabs) if (await tab(p, v)) await axeCheck(p, t, `${page}, the ${v} tab`);
        t.check(!p.errors.length, `${page}: no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
        await p.close2();
      }
      const ctx = await h.open('stg.html', { settle: 500 });
      await ctx.goto(ctx.url().replace(/[^/]*$/, 'about.html')); await ctx.waitForTimeout(800);
      await axeCheck(ctx, t, 'the About page');
      await ctx.goto(ctx.url().replace(/[^/]*$/, 'home.html'));
      await ctx.waitForFunction(() => document.querySelectorAll('.hc .hc-dep, .hc .hc-line, .hc .hc-wait').length >= 3, null, { timeout: 60000 }); await ctx.waitForTimeout(1500);
      await axeCheck(ctx, t, 'Home');
      await ctx.click('#home-edit'); await ctx.waitForTimeout(300);
      await axeCheck(ctx, t, 'Home, editing');
      await ctx.click('#home-done'); await ctx.click('[data-sw-open]'); await ctx.waitForTimeout(500);
      await axeCheck(ctx, t, 'Home, "Add a board"');
      await ctx.goto(ctx.url().replace(/[^/]*$/, 'map.html'));
      await ctx.waitForFunction(() => document.querySelectorAll('.mp-chip, .mp-clu').length > 3, null, { timeout: 60000 }); await ctx.waitForTimeout(1200);
      await axeCheck(ctx, t, 'the map of the boards');
      await ctx.click('.mp-row[data-key="gct"]'); await ctx.waitForTimeout(2500);
      await axeCheck(ctx, t, 'the map, a board tapped');
      await ctx.keyboard.press('Escape'); await ctx.click('[data-f="venue"]'); await ctx.waitForTimeout(800);
      await axeCheck(ctx, t, 'the map, Stadiums');
      await ctx.close2();
    },
  },
  {
    name: 'Accessibility: on a computer, the board, its rail and Find a board',
    async run(h, t) {
      if (!AXE) return;
      const p = await h.open('index.html', { desktop: true, settle: 4000 });
      await axeCheck(p, t, 'Penn on a computer, with the rail of boards');
      await p.click('#sw-rail details[data-grp="rail"] summary'); await p.waitForTimeout(300);
      await axeCheck(p, t, 'the rail with a group open');
      await p.keyboard.press('Control+k'); await p.waitForTimeout(500);
      await p.keyboard.type('34'); await p.waitForTimeout(300);
      await axeCheck(p, t, 'Find a board');
      await p.keyboard.press('Escape'); await p.waitForTimeout(200);
      await p.evaluate(() => { try { localStorage.removeItem('railGroup:rail'); } catch {} });
      await p.close2();
      const q = await h.open('jam.html', { desktop: true, settle: 4000 });
      await axeCheck(q, t, 'Jamaica on a computer');
      await q.close2();
    },
  },
  {
    name: 'Accessibility: Citi Bike (sample feed), the docks, a pill under an arriving train, the map',
    async run(h, t) {
      if (!AXE) return;
      const { citiBikeRoute } = require('./citibike-fake');
      const p = await h.open('index.html?citibike=1', { settle: 2500, routes: [citiBikeRoute()] });
      await p.waitForFunction(() => document.querySelectorAll('#cb-panel .cb-card').length, null, { timeout: 20000 });
      await tab(p, 'buses');
      await axeCheck(p, t, 'the Citi Bike docks above the buses');
      await tab(p, 'arrivals');
      await p.evaluate(() => { document.getElementById('rows').innerHTML = rowHtml({ id: 'x1', carrier: 'njt', train: '3867', place: 'Trenton', time: Date.now() / 1000 + 300, track: '7', status: 'On time', tone: 'ok' }); });
      await axeCheck(p, t, 'an arriving train with its Citi Bike pill');
      await p.evaluate(() => document.querySelector('#rows .cb-pill').click());
      await p.waitForFunction(() => document.querySelectorAll('#cb-map .cbm-pin').length === 7, null, { timeout: 30000 }); await p.waitForTimeout(800);
      await axeCheck(p, t, 'the map of the Citi Bike docks');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
];
