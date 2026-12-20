/* WORLDS 3 · the beat clock handed to the worlds is the music's own: on every frame while the music plays, its phase is the bar clock's place
   in the beat — (bars × 4) mod 1 — so a beat-driven motion lands on the beat (it ran on a free clock: any offset, new on every start).
   (Build 67: measured as equality on every frame, not as the phase seen on the first frame after a beat — that read a late frame as an off beat) */
(async () => { const G = ARP.game, S = G.S, sl = ms => new Promise(r => setTimeout(r, ms)); if (S.screen === 'boot') { G.enterPlay(); await sl(1200) } if (S.screen !== 'play') return 'FAIL not on the play screen';
  let n = 0, worst = 0; const undo = []; for (const w of G.worlds) { const d = w.draw; w.draw = function (g, c) { if (c.stepNow >= 0) { const f = ((c.bars * 4) % 1 + 1) % 1, e = Math.abs(c.phase - f); worst = Math.max(worst, Math.min(e, 1 - e)); n++ } return d.call(this, g, c) }; undo.push(() => { w.draw = d }) }
  for (let k = 0; k < 3; k++) { if (S.playing) { G.press('select'); G.release('select'); await sl(250 + 137 * k) } G.press('select'); G.release('select'); await sl(1500) }
  if (S.playing) { G.press('select'); G.release('select') } undo.forEach(f => f());
  return n > 20 && worst < 1e-6 ? 'ok the worlds\' beat phase is the bar clock\'s on every frame (' + n + ' frames, three starts)' : 'FAIL the worlds\' beat phase is not the music\'s: worst ' + worst.toFixed(4) + ' of a beat over ' + n + ' frames' })()
