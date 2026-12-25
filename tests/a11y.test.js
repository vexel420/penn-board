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
const { geoRoute } = require('./geosearch-fake');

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
      // From (route me, step 1): choosing where the ways start.
      await p.click('.wt-from [data-wt-from-edit]'); await p.waitForTimeout(400);
      await axeCheck(p, t, 'Where to, choosing where from');
      await p.fill('#wt-fq', 'kings hwy'); await p.waitForTimeout(400);
      await axeCheck(p, t, 'Where to, the stations to start from');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Leave-by options B and C (owner, Dec 15: "Can you build B and C for me
    // to test?"): the sheet, the countdown in each of its looks, and the
    // usual trip's card with its minutes.
    name: 'Accessibility: leave-by options B and C (When do I leave?, the address, the countdown, My usual trip)',
    async run(h, t) {
      if (!t.check(!!AXE, 'axe-core is installed (npm install axe-core)')) return;
      const p = await h.open('index.html?leave=b', { settle: 3000, routes: [geoRoute()] });
      await p.evaluate(() => { try { localStorage.removeItem('leaveFor'); localStorage.removeItem('usualTrip'); localStorage.removeItem('leaveFrom'); } catch {} });
      await axeCheck(p, t, 'Departures with a clock on each train');
      const id = await p.evaluate(() => { const b = [...document.querySelectorAll('#rows .lf-b')].find((x) => { const r = board.departures.find((o) => String(o.id) === x.dataset.leavefor); return r && (r.leaves ?? r.time) > Date.now() / 1000 + 12 * 60; }); return b ? b.dataset.leavefor : ''; });
      if (id) {
        await p.click(`#rows [data-leavefor="${id}"]`); await p.waitForTimeout(500);
        await axeCheck(p, t, '"When do I leave?", the address asked for');
        // (The way there made up: this is about how it looks.)
        await p.evaluate(() => { lvPlan = async (from, kind, dep) => ({ at: dep - 300, min: 5, walk: 3, pad: 2, target: null }); lvNowMin = async () => 10; });
        await p.fill('#lv-q', '350 5'); await p.waitForSelector('[data-lv-from]', { timeout: 8000 });
        await axeCheck(p, t, 'the addresses found');
        await p.click('[data-lv-from]'); await p.waitForSelector('[data-lf-start]', { timeout: 8000 });
        await axeCheck(p, t, '"When do I leave?"');
        await p.click('[data-lf-start]'); await p.waitForTimeout(600);
        await axeCheck(p, t, 'the countdown');
        // Time to go (gold), then too late.
        await p.evaluate(() => { const x = lfGet(), r = lfFind(x); x.min = Math.ceil(((r.leaves ?? r.time) - Date.now() / 1000) / 60); lfSet(x); renderLeaveFor(); });
        await p.waitForTimeout(1200);
        t.check(await p.evaluate(() => !!document.querySelector('#leave-for .lf-go')), 'the countdown turned gold');
        await axeCheck(p, t, 'the countdown, time to go');
        await p.evaluate(() => { const x = lfGet(), r = lfFind(x); x.min = Math.ceil(((r.leaves ?? r.time) - Date.now() / 1000) / 60) + 3; lfSet(x); renderLeaveFor(); });
        await p.waitForTimeout(1200);
        await axeCheck(p, t, 'the countdown, too late');
        await p.evaluate(() => lfStop());
      } else t.check(true, 'no train far enough off to pick right now (skipped)');
      // C: the usual trip's card, its address asked for and given.
      const pinned = await p.evaluate(() => {
        lvSetFrom(null); setLeaveStyle('c');
        const o = tripOptions().find((x) => x.group === 'Trains') || tripOptions()[0];
        if (!o) return false;
        tripSet({ k: o.k, label: o.label });
        renderUsualTrip();
        return true;
      });
      if (pinned) {
        await p.waitForTimeout(500);
        await p.click('#usual-trip [data-lv-edit]'); await p.waitForTimeout(300);
        await axeCheck(p, t, 'Your address, from My usual trip');
        await p.evaluate(() => { lvNowMin = async () => 10; });
        await p.fill('#lv-q', '350 5'); await p.waitForSelector('[data-lv-from]', { timeout: 8000 }); await p.click('[data-lv-from]'); await p.waitForTimeout(500);
        await axeCheck(p, t, 'My usual trip, leave-by times on its trains');
      } else t.check(true, 'nothing to pin right now (skipped)');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.evaluate(() => { try { localStorage.removeItem('usualTrip'); localStorage.removeItem('leaveFrom'); } catch {} setLeaveStyle('today'); });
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
    // Route me, step 3: a board for any station (station.html), in station signage colours.
    name: 'Accessibility: a board for any station (Kings Hwy), on a phone and a computer',
    async run(h, t) {
      if (!AXE) return;
      const p = await h.open('station.html?s=D35', { settle: 4000 });
      await axeCheck(p, t, 'Kings Hwy, a board for any station');
      if (await tab(p, 'alerts')) await axeCheck(p, t, 'Kings Hwy, the alerts tab');
      await p.evaluate(() => swOpenSheet('Change board')); await p.waitForTimeout(400);
      await axeCheck(p, t, 'Kings Hwy, Change board');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      const q = await h.open('station.html?s=D35', { desktop: true, settle: 4000 });
      await axeCheck(q, t, 'Kings Hwy on a computer, with the rail of boards');
      await q.close2();
    },
  },
  {
    // Route me, step 3: a board made from a route (its ways on top, each change's
    // line), and Where to's "Make this a board".
    name: 'Accessibility: a board made from a route (Kings Hwy to Grand Central), and Make this a board',
    async run(h, t) {
      if (!AXE) return;
      const url = 'station.html?s=D35&to=c610&via=637.N.6,635.N.5';
      const ways = (x) => x.waitForFunction(() => document.querySelector('#route .route-way') || /No subway trip|didn’t load/.test((document.getElementById('route') || {}).textContent || ''), null, { timeout: 60000 }).catch(() => {});
      const p = await h.open(url, { settle: 3000 });
      await ways(p);
      await axeCheck(p, t, 'Kings Hwy to Grand Central, a board made from a route');
      await p.evaluate(() => openWhere());
      await p.waitForFunction(() => typeof wtStationList === 'function' && wtStationList(), null, { timeout: 60000 }).catch(() => {});
      await p.evaluate(() => { whereKey = HUB.route.to; renderWhere(); });
      await p.waitForFunction(() => document.querySelector('.wt-make-a'), null, { timeout: 30000 }).catch(() => {});
      t.check(await p.evaluate(() => !!document.querySelector('.wt-make-a')), 'Where to: Make this a board, under the ways');
      await axeCheck(p, t, 'Where to on a board made from a route, with Make this a board');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
      const q = await h.open(url, { desktop: true, settle: 3000 });
      await ways(q);
      await axeCheck(q, t, 'a board made from a route, on a computer');
      await q.close2();
    },
  },
  {
    // Route me, step 2: addresses in Where to (a stand-in for NYC GeoSearch,
    // tests/geosearch-fake.js): found, the ways to one and from one, GeoSearch down.
    name: 'Accessibility: Where to with addresses (found, the ways to one and from one, GeoSearch down)',
    async run(h, t) {
      if (!AXE) return;
      const p = await h.open('tsq.html', { settle: 3000, routes: [geoRoute()] });
      await p.evaluate(() => openWhere());
      await p.waitForFunction(() => typeof wtStationList === 'function' && wtStationList() && document.getElementById('wt-q'), null, { timeout: 60000 });
      await p.fill('#wt-q', '350 5');
      await p.waitForFunction(() => document.querySelector('.wt-places [data-wt]'), null, { timeout: 10000 }).catch(() => {});
      await axeCheck(p, t, 'Where to, an address found');
      await p.click('.wt-places [data-wt]');
      await p.waitForFunction(() => document.querySelector('#chg-below .wt-card') && document.querySelector('#chg-map .cm-label.wt-l'), null, { timeout: 30000 }).catch(() => {});
      await p.waitForTimeout(800);
      await axeCheck(p, t, 'Where to, the ways to an address, and its map');
      await p.click('.wt-from [data-wt-from-edit]');
      await p.fill('#wt-fq', 'eastern');
      await p.waitForFunction(() => document.querySelector('.wt-places [data-wt-from]'), null, { timeout: 10000 }).catch(() => {});
      await p.evaluate(() => { const b = document.querySelector('.wt-places [data-wt-from]'); if (b) wtFromLiveData.set(b.dataset.wtFrom, { at: Date.now() + 3600e3, ok: true, by: new Map(), lines: new Set() }); });
      await p.click('.wt-places [data-wt-from]');
      await p.waitForFunction(() => [...document.querySelectorAll('#chg-map .cm-label')].some((x) => /Start here: walk to the train/.test(x.textContent)), null, { timeout: 30000 }).catch(() => {});
      await p.waitForTimeout(800);
      await axeCheck(p, t, 'Where to, the ways from an address, and its map');
      await p.click('.wt-to [data-wt-search]');
      await p.fill('#wt-q', 'fail here');
      await p.waitForFunction(() => document.querySelector('#chg-below .wt-geo-off'), null, { timeout: 10000 }).catch(() => {});
      await axeCheck(p, t, 'Where to, GeoSearch down');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  },
  {
    // Route me, step 4: the railroads in Where to, at noon on the next weekday
    // the three timetables cover (the same way whatever the hour of the run).
    name: 'Accessibility: Where to with the railroads, PATH and buses (a station with its pill in the search, a way by the LIRR, one by PATH, one by bus, their maps)',
    async run(h, t) {
      if (!AXE) return;
      const p = await h.open('tsq.html', { settle: 3000 });
      await p.evaluate(() => openWhere());
      await p.waitForFunction(() => typeof wtRailList === 'function' && ['lirr', 'mnr', 'njt'].every((rr) => ttOf(rr)) && wtRailList().length > 300 && document.getElementById('wt-q'), null, { timeout: 60000 });
      const noon = await p.evaluate(() => {
        const now = Math.floor(Date.now() / 1000), covered = (k) => ['lirr', 'mnr', 'njt'].every((rr) => (ttOf(rr).dates[nyNow(k).date.replace(/-/g, '')] || []).length);
        let k = 1;
        while (k < 8 && !(subSched(nyNow(k)) === 'weekday' && covered(k))) k++;
        let s = now - (now % 60) - nyNow().mins * 60 + k * 86400 + 720 * 60;
        s += (720 - nyDayAt(s).mins) * 60;
        return s;
      });
      await p.clock.setFixedTime(noon * 1000);
      await p.fill('#wt-q', 'ronkonkoma');
      await p.waitForFunction(() => document.querySelector('#wt-results [data-wt="r:lirr:179"] .wt-ln .pl'), null, { timeout: 10000 }).catch(() => {});
      await axeCheck(p, t, 'Where to, a railroad’s station found, with its pill');
      await p.click('#wt-results [data-wt="r:lirr:179"]');
      await p.waitForFunction(() => document.querySelector('#chg-below .wt-card .pl.p-lirr') && document.querySelector('#chg-map .cm-label.wt-l'), null, { timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(800);
      // (Not there: what the sheet says instead, to tell why.)
      const way = await p.evaluate(() => ({ lirr: !!document.querySelector('#chg-below .wt-card .pl.p-lirr'), labels: document.querySelectorAll('#chg-map .cm-label.wt-l').length, says: document.querySelector('#chg-below .wt-card .pl.p-lirr') ? '' : ($('chg-top').textContent + ' / ' + $('chg-below').textContent).replace(/\s+/g, ' ').slice(0, 300) }));
      t.check(way.lirr && way.labels > 0, `a way to Ronkonkoma by the LIRR, with its map (${JSON.stringify(way)})`);
      await axeCheck(p, t, 'Where to, a way by the LIRR, and its map');
      // PATH: its station in the search, with its pill; a way by PATH.
      await p.evaluate(() => { whereKey = null; renderWhere(); });
      await p.waitForFunction(() => wtRailTT('path') && document.getElementById('wt-q'), null, { timeout: 60000 });
      await p.fill('#wt-q', 'journal square');
      await p.waitForFunction(() => document.querySelector('#wt-results [data-wt="r:path:JSQ"] .wt-ln .pl.p-path'), null, { timeout: 10000 }).catch(() => {});
      await axeCheck(p, t, 'Where to, a PATH station found, with its pill');
      await p.click('#wt-results [data-wt="r:path:JSQ"]');
      await p.waitForFunction(() => document.querySelector('#chg-below .wt-card .pl.p-path') && document.querySelector('#chg-map .cm-label.wt-l'), null, { timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(800);
      const pw = await p.evaluate(() => ({ path: !!document.querySelector('#chg-below .wt-card .pl.p-path'), labels: document.querySelectorAll('#chg-map .cm-label.wt-l').length, says: document.querySelector('#chg-below .wt-card .pl.p-path') ? '' : ($('chg-top').textContent + ' / ' + $('chg-below').textContent).replace(/\s+/g, ' ').slice(0, 300) }));
      t.check(pw.path && pw.labels > 0, `a way to Journal Square by PATH, with its map (${JSON.stringify(pw)})`);
      await axeCheck(p, t, 'Where to, a way by PATH, and its map');
      // A bus: to Fresh Meadows, Queens (no station within a 20-minute walk).
      // (Bus Time's live times not asked for: the page's clock is at noon.)
      await p.evaluate(() => { wtBusAsk = () => {}; whereKey = 'a:40.73350,-73.78200:Queens:Fresh Meadows'; whereSel = null; renderWhere(); });
      await p.waitForFunction(() => document.querySelector('#chg-below .wt-card .legs .bus-pl') && document.querySelector('#chg-map .cm-label.wt-l .bus-pl'), null, { timeout: 60000 }).catch(() => {});
      await p.waitForTimeout(800);
      const bw = await p.evaluate(() => ({ bus: !!document.querySelector('#chg-below .wt-card .legs .bus-pl'), labels: document.querySelectorAll('#chg-map .cm-label.wt-l').length, says: document.querySelector('#chg-below .wt-card .legs .bus-pl') ? '' : ($('chg-top').textContent + ' / ' + $('chg-below').textContent).replace(/\s+/g, ' ').slice(0, 300) }));
      t.check(bw.bus && bw.labels > 0, `a way to Fresh Meadows with a bus, with its map (${JSON.stringify(bw)})`);
      await axeCheck(p, t, 'Where to, a way with a bus, and its map');
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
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
    // A row fades (.row.gone, 72%) as a cancelled train leaves the board and
    // once an arrival is past its time. Live data seldom has one on screen
    // when the check runs: CI met a cancelled train in its last 30 s on
    // Dec 15, its red at 4:1. So these rows are made here and checked on
    // every board's colours (each body.hub-… that sets --enamel, and Penn's).
    name: 'Accessibility: rows as they fade (a cancelled train, arrivals past their time), on every board\'s colours',
    async run(h, t) {
      if (!AXE) return;
      const p = await h.open('index.html', { settle: 2500 });
      await tab(p, 'arrivals');
      await p.addScriptTag({ content: AXE });
      const themes = await p.evaluate(async () => {
        // (No refreshes meanwhile: a full render could take the rows away.)
        refresh = () => Promise.resolve();
        try { await loading; } catch {}
        lastGood = Date.now(); // (not stale: a stale board greys a boarding train)
        const now = Date.now() / 1000;
        const ul = document.createElement('ul');
        ul.className = 'rows'; ul.id = 'a11y-fade';
        ul.innerHTML = [
          // Cancelled, in its last 30 s on the board.
          { id: 'fa1', carrier: 'njt', train: '3867', place: 'Trenton', time: now - CANCELLED_SHOWN_S + 10, track: '', status: 'Cancelled', tone: 'stop' },
          // Past its time, 5 min late ("Delayed", "Now …" in orange).
          { id: 'fa2', carrier: 'lirr', train: '1234', place: 'Babylon', time: now - 90, sched: now - 390, lateMin: 5, track: '19', status: 'Arrived', tone: 'late' },
          // Through train boarding after it arrived, late: the boarding highlight.
          { id: 'fa3', carrier: 'amtrak', train: '171', place: 'Washington', time: now - 60, sched: now - 360, lateMin: 5, track: '9', status: 'Boarding', tone: 'go', continuesTo: 'Boston', departsAt: now + 900 },
          // Past its time, on time.
          { id: 'fa4', carrier: 'njt', train: '3911', place: 'Long Branch', time: now - 45, track: '4', status: 'Arrived', tone: 'ok' },
        ].map(rowHtml).join('');
        document.getElementById('rows').after(ul);
        const hubs = [];
        for (const s of document.styleSheets) {
          let rules = [];
          try { rules = [...s.cssRules]; } catch {}
          for (const r of rules) {
            const m = /^body\.(hub-[\w-]+)$/.exec(r.selectorText || '');
            if (m && r.style.getPropertyValue('--enamel').trim()) hubs.push(m[1]);
          }
        }
        return ['', ...new Set(hubs)];
      });
      const faded = await p.evaluate(() => [...document.querySelectorAll('#a11y-fade > li')].map((li) => li.className));
      t.check(faded.length === 4 && faded.every((c) => / gone$/.test(c)) && /^row stop /.test(faded[0]) && /^row go /.test(faded[2]),
        `the four rows are faded, one cancelled and one boarding (${JSON.stringify(faded)})`);
      t.check(themes.length >= 40, `every board's colours (${themes.length})`);
      const bad = [];
      for (const hub of themes) {
        const v = await p.evaluate(async (hub) => {
          document.body.classList.remove(...[...document.body.classList].filter((c) => c.startsWith('hub-')));
          if (hub) document.body.classList.add(hub);
          const ul = document.getElementById('a11y-fade');
          if (!ul || !ul.getBoundingClientRect().height) return ['the rows are not on screen'];
          return (await axe.run('#a11y-fade', { runOnly: { type: 'rule', values: ['color-contrast'] }, resultTypes: ['violations'] })).violations
            .flatMap((x) => x.nodes.map((n) => `${n.target.join(' ').slice(0, 60)}${n.any[0] && n.any[0].data ? ` ${n.any[0].data.contrastRatio}:1` : ''}`));
        }, hub);
        if (v.length) bad.push(`${hub || 'Penn'}: ${v.slice(0, 2).join(', ')}`);
      }
      t.check(!bad.length, `faded rows keep 4.5:1 (3:1 for the big times) on every board's colours${bad.length ? `: ${bad.slice(0, 4).join('; ')}` : ''}`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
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
