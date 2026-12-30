(async () => { const G = ARP.game, S = G.S, au = G.au, a = ARP.arcade, w = ms => new Promise(r => setTimeout(r, ms)), tap = k => { G.press(k); G.release(k) }, k0 = {screen: S.screen === 'boot' ? 'play' : S.screen, mlv: S.mlv, menuIdx: S.menuIdx, bank: S.bank, facSel: S.facSel}; let keep = null, iv = null; const seen = new Map(), out = [], bad = [];
  /* (Build 78, the clock law) A RESUME KEEPS ITS PLACE: three chords of one bar each with AUTO, at 120 (a bar is 2 s), paused in the second bar and resumed: the page hidden 1.2 s and shown, ARCADE's SETTINGS
     opened and closed, and HEAR ended after Y STOP. The music goes on on its own chord (the bar after the one paused in: the third chord; HEAR: yours from where it was), never the first (each played the
     very top, AUTO's first chord, as SELECT does) */
  const C = [[55, 59, 62], [57, 60, 64], [53, 57, 60]], ck = i => C[i].join(), name = c => { const i = C.findIndex(x => x.join() === c); return i < 0 ? 'another chord' : 'chord ' + (i + 1) };
  const firstAfter = (t, pre) => { const st = [...seen.entries()].filter(([k, e]) => e.t > t && !(pre && pre.has(k))).map(([k, e]) => e).sort((x, y) => x.t - y.t); return st.length ? st[0].ck : '' };
  const set = () => { Object.assign(S, {engine: 2, dir: 0, pattern: 0, cx: 6, gate: 5, poly: 0, chance: 0, ghost: 0, swing: 0, rate: 1, bpm: 120, slots: C.map(c => c.slice()), orders: [[], [], []], slot: 0, auto: true, prog: 1, cbars: [1, 1, 1], octs: [0, null, null], src: 0, drums: 1, drumLv: 2, drumMute: false, plen: 1, life: 0, take: 1, was: 0, user: false, lab: -1, bass: 0}); au.setTempo(120) };
  try { if (S.screen === 'boot') G.enterPlay(); if (a.on) { tap('start') } S.screen = 'play'; S.held = null; if (S.playing) { tap('select'); await w(400) } keep = G.capture();
    iv = setInterval(() => { for (const e of G.clock().steps) seen.set(e.n + '|' + e.nt.toFixed(6), {t: e.t, ck: e.ck}) }, 15);
    // the page hidden and shown again
    set(); seen.clear(); tap('select'); await w(2700); let at = au.now();
    Object.defineProperty(document, 'hidden', {get: () => true, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); await w(60); seen.clear(); await w(1140);   // (the steps it had planned are taken back: only what is planned after counts)
    const pre = new Set(seen.keys()); Object.defineProperty(document, 'hidden', {get: () => false, configurable: true}); document.dispatchEvent(new Event('visibilitychange')); { let g = 0; while (!S.playing && g++ < 100) await w(50) } await w(2400);
    { const c = firstAfter(at, pre); out.push('woken: ' + name(c)); if (c !== ck(2)) bad.push('woken') }
    tap('select'); await w(500);
    // ARCADE's SETTINGS opened and closed
    set(); seen.clear(); S.screen = 'menu'; S.menuIdx = G.menu.findIndex(m => m.k === 'ARCADE'); S.mlv = 0; tap('select'); await w(300); tap('a'); await w(2400);
    if (S.screen !== 'arcade') bad.push('ARCADE did not open'); else { tap('select'); at = au.now(); await w(60); seen.clear(); await w(440); if (!a.settings) bad.push('SETTINGS did not open'); tap('select'); await w(2600);
      const c = firstAfter(at); out.push('SETTINGS closed: ' + name(c)); if (c !== ck(2)) bad.push('SETTINGS') }
    if (S.screen === 'arcade') tap('start'); S.screen = 'play'; if (S.playing) tap('select'); await w(500);
    // HEAR ended after Y STOP: your own chord comes back
    set(); seen.clear(); tap('select'); await w(2700); S.screen = 'menu'; S.menuIdx = G.menu.findIndex(m => m.k === 'SAVES'); S.mlv = 0; tap('a'); tap('down'); S.bank = 1; S.facSel = G.lastPreset() === 0 ? 1 : 0; tap('y');   /* (not the preset you are on: Y would stop it) */ await w(1500); tap('y'); await w(600); at = au.now(); tap('b'); S.screen = 'play'; S.mlv = 0; await w(1500);
    { const c = firstAfter(at); out.push('HEAR ended: ' + name(c) + (S.playing ? '' : ', stopped')); if (!c || c === ck(0) || name(c) === 'another chord' || !S.playing) bad.push('HEAR') }
  } catch (e) { bad.push('threw: ' + String(e && e.message || e).slice(0, 160)) } finally { if (iv) clearInterval(iv); try { delete document.hidden } catch (e) {} if (S.screen === 'arcade') tap('start'); S.screen = 'play'; S.hear = null; if (S.playing) tap('select'); if (keep) G.loadPatch(keep); Object.assign(S, k0) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 a resume goes on on its own chord, never the first — ' + out.join(' · ') + (bad.length ? ' (wrong: ' + bad.join(', ') + ')' : '') })()
