(async () => { const G = ARP.game, S = G.S, au = G.au, w = ms => new Promise(r => setTimeout(r, ms)), tap = k => { G.press(k); G.release(k) }, real = {}, k0 = {screen: S.screen === 'boot' ? 'play' : S.screen, lab: S.lab, drumMute: S.drumMute}; let keep = null, iv = null; try {
  /* (Build 78) A REBUILT SOUND SYSTEM COMES BACK ON THE SAME GRID: a virtual sound clock that follows the wall (it runs on while the new sound system is built), the music playing at 120 rebuilt at
     three places in the bar (the runaway watch, the watchdog and a tap that did not wake the sound all rebuild it). The bar lines afterwards fall on the bar lines before, carried on (the music came
     back on a bar line of its own 0.1 s after the rebuild: 180 to 820 ms off the old ones) */
  if (S.screen === 'boot') G.enterPlay(); if (ARP.arcade && ARP.arcade.on) ARP.arcade.on = false; S.screen = 'play'; S.held = null; if (S.playing) { tap('select'); await w(300) } keep = G.capture();
  const T0 = au.now() + 500, W0 = performance.now(), V = {get t() { return T0 + (performance.now() - W0) / 1000 }, bars: []};   // (the virtual clock read off the wall itself, never a step behind it: a busy machine delays any timer)
  for (const k of ['now', 'heard', 'note', 'drum', 'bar', 'clockPair']) real[k] = au[k];
  au.now = () => V.t; au.heard = () => V.t; au.note = () => {}; au.drum = () => {}; au.bar = t0 => { if (!V.bars.some(b => Math.abs(b - t0) < 1e-6)) V.bars.push(t0) }; if (real.clockPair) au.clockPair = () => { const p = performance.now(); return [T0 + (p - W0) / 1000, p] };
  const bpm = G.ctls('TEMPO').find(c => c.n === 'BPM'), out = [], bad = [];
  for (const ph of [0, .23, .61]) { if (S.playing) { tap('select'); await w(300) } Object.assign(S, {engine: 2, dir: 0, cx: 6, pattern: 0, user: false, rate: 1, swing: 0, drums: 1, drumMute: false, lab: -1, bass: 0}); while (S.bpm !== 120) bpm.step(S.bpm < 120 ? 1 : -1, true);
    V.bars.length = 0; tap('select'); await w((3.1 + ph) * 1000); const b0 = V.bars.slice().sort((a, b) => a - b)[0], at = V.t; G.rebuild('B78 guard'); await w(3000);
    const after = V.bars.filter(b => b > at).sort((a, b) => a - b), off = after.map(b => { const k = (b - b0) / 2; return Math.abs(k - Math.round(k)) * 2 }), mx = Math.max(0, ...off);
    out.push('rebuilt ' + (1.1 + ph).toFixed(2) + ' s into a bar: ' + (after.length ? (mx * 1000).toFixed(1) + ' ms off the old bar lines' : 'no bar line after')); if (!after.length || mx > 1e-3) bad.push(ph) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 a rebuilt sound system keeps the grid — ' + out.join(' · ')
} catch (e) { return 'FAIL B78 rebuild grid threw: ' + String(e && e.message || e).slice(0, 160) } finally { if (iv) clearInterval(iv); for (const k in real) if (real[k]) au[k] = real[k]; S.screen = 'play'; if (!S.playing) tap('select'); tap('select'); if (keep) G.loadPatch(keep); Object.assign(S, k0) } })()
