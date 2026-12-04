// "To the airport" on every board (owner, Nov 30: built in for every hub).
const BOARDS = ['index.html', 'gct.html', 'pabt.html', 'tsq.html', 'hsq.html', 'col.html'];

module.exports = [
  ...BOARDS.map((page) => ({
    name: `${page}: options to JFK, LaGuardia and Newark`,
    async run(h, t) {
      const p = await h.open(page, { settle: 5000 });
      await p.evaluate(() => openAirport());
      for (const code of ['JFK', 'LGA', 'EWR', 'ISP', 'SWF']) {
        await p.evaluate((c) => document.querySelector(`[data-airport="${c}"]`).click(), code);
        await p.waitForTimeout(code === 'JFK' ? 5000 : 2500);
        const n = await p.evaluate(() => document.querySelectorAll('#chg-below .opt-card').length);
        // Islip and Stewart can have nothing in the next day; the big three always have something.
        if (['JFK', 'LGA', 'EWR'].includes(code)) t.check(n >= 1, `${code}: ${n} option(s)`);
        else console.log(`  (${code}: ${n} option(s))`);
      }
      // Every subway bullet in the cards is in its line's colour (Dec 1: grey 1 2 3).
      const grey = await p.evaluate(() => [...document.querySelectorAll('#chg-below .bullet')].filter((b) => /107, 122, 112/.test(b.style.background)).map((b) => b.textContent));
      t.check(!grey.length, `line bullets coloured${grey.length ? ` (grey: ${grey.join(' ')})` : ''}`);
      t.check(!p.errors.length, `no errors${p.errors.length ? `: ${p.errors[0]}` : ''}`);
      await p.close2();
    },
  })),
  {
    name: 'Newark Airport Express: where to board',
    async run(h, t) {
      const p = await h.open('tsq.html', { settle: 4000 });
      await p.evaluate(() => openEwrMap('days'));
      await p.waitForTimeout(4000);
      const r = await p.evaluate(() => ({ stops: document.querySelectorAll('#chg-below [data-ewrstop]').length, pins: document.querySelectorAll('#chg-map .ewr-dot').length, side: document.querySelector('#chg-below [data-ewrstop="days"]')?.textContent || '' }));
      t.check(r.stops >= 3, `${r.stops} pickups listed`);
      t.check(r.pins >= 3, `${r.pins} pins on the map`);
      t.check(/W 41 St/.test(r.side), 'Port Authority pickup says the W 41 St side');
      const rows = await p.evaluate(() => document.querySelectorAll('#hub-buses .ewr-line').length);
      t.check(rows >= 1, `bus panel lists the express (${rows} row(s))`);
      t.check(!p.errors.length, 'no errors');
      await p.close2();
    },
  },
];
