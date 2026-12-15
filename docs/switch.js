// Changing boards: the split-flap (owner, Dec 15, "Mockups to decide" item 6:
// "I like C"). Opening a board from Home, All boards, the map or the rail of
// boards, the screen turns over in 16 strips, top to bottom, like a departure
// board (about 0.6 s). Going back (to Home, or with the back button) it turns
// over bottom to top. On a computer the rail of boards stays put (style.css).
// Reduce Motion: a quick cross-fade instead (style.css). A browser without view
// transitions between pages (Firefox, Safari before 18.2) opens the board at once.
//
// In the <head> of every board, Home and the map, so its `pagereveal` listener
// is in before the page's first frame. Only pages with this file take part, so
// About and Side by side change as before. Nothing else on the page uses it.
(() => {
  try {
    const opt = document.createElement('style');
    opt.textContent = '@view-transition { navigation: auto; }';
    document.head.appendChild(opt);
  } catch { return; }
  const N = 16, STAGGER = 24, FLIP = 220, STEP = 20;
  const TOTAL = (N - 1) * STAGGER + FLIP;
  const page = (u) => { try { return new URL(u, location.href).pathname.replace(/\/$/, '/index.html'); } catch { return ''; } };
  // One frame: each strip's visible part, a band about its middle line that
  // closes (the old screen) and then opens (the new one), as a turning flap
  // looks from the front. 16 mask layers, one per strip (style.css).
  const frame = (t, side, back) => {
    const size = [], pos = [], b = 1 / N;
    for (let i = 0; i < N; i++) {
      const k = Math.max(0, Math.min(1, (t - (back ? N - 1 - i : i) * STAGGER) / FLIP));
      const open = side === 'old' ? (k < 0.5 ? Math.cos(Math.PI * k) : 0) : (k > 0.5 ? -Math.cos(Math.PI * k) : 0);
      // (A hair taller than its strip when open, so no line shows between strips.)
      const v = open > 0 ? Math.min(1, b * open + 0.0015) : 0;
      const top = (i + 0.5) * b - v / 2;
      size.push(`100% ${(v * 100).toFixed(3)}%`);
      pos.push(`0 ${(v < 1 ? (top / (1 - v)) * 100 : 0).toFixed(3)}%`);
    }
    return { offset: t / TOTAL, maskSize: size.join(', '), maskPosition: pos.join(', ') };
  };
  const frames = (side, back) => {
    const out = [];
    for (let t = 0; t < TOTAL; t += STEP) out.push(frame(t, side, back));
    out.push(frame(TOTAL, side, back));
    return out;
  };
  // Leaving for a page without the change (About, Side by side): Chrome starts
  // the change here and then drops it there, rejecting `ready` as an uncaught
  // error (Dec 15, the About test). Skipped here instead, and caught.
  window.addEventListener('pageswap', (e) => {
    const vt = e.viewTransition;
    if (!vt) return;
    vt.ready.catch(() => {});
    vt.finished.catch(() => {});
    if (vt.updateCallbackDone) vt.updateCallbackDone.catch(() => {});
    try {
      const to = e.activation && e.activation.entry && e.activation.entry.url;
      if (to && /\/(about|split)\.html$/.test(page(to))) vt.skipTransition();
    } catch {}
  });
  window.addEventListener('pagereveal', (e) => {
    const vt = e.viewTransition;
    if (!vt) return;
    // (A skipped change rejects `ready`: caught, so it isn't reported as an error.)
    vt.ready.catch(() => {});
    try {
      // Where from, and which way: the Navigation API where there is one,
      // else the page that linked here.
      const act = window.navigation && navigation.activation;
      const nav = (performance.getEntriesByType('navigation')[0] || {}).type;
      const type = act ? act.navigationType : nav === 'back_forward' ? 'traverse' : nav === 'reload' ? 'reload' : 'push';
      const from = act && act.from ? act.from.url : type === 'traverse' ? '' : document.referrer;
      const to = location.href;
      // Not a change of board: a reload, the root sending you on to Home, or
      // the same board again with something added to its address.
      if (type === 'reload' || type === 'replace' || (from && page(from) === page(to))) {
        vt.skipTransition();
        window.flapLast = { dir: 'none', type, from: page(from), to: page(to) };
        return;
      }
      const back = (type === 'traverse' && (!act || !act.from || act.entry.index < act.from.index)) || page(to).endsWith('/home.html');
      if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        window.flapLast = { dir: 'fade', type, from: page(from), to: page(to) };
        return;
      }
      const root = document.documentElement;
      root.classList.add('flap');
      window.flapLast = { dir: back ? 'back' : 'forward', type, from: page(from), to: page(to), ms: TOTAL };
      vt.ready.then(() => {
        for (const side of ['old', 'new']) root.animate(frames(side, back), { duration: TOTAL, easing: 'linear', fill: 'both', pseudoElement: `::view-transition-${side}(root)` });
        window.flapLast.played = true;
      }).catch(() => {});
      vt.finished.finally(() => { root.classList.remove('flap'); window.flapLast.done = true; });
    } catch {}
  });
})();
