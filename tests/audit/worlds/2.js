/* WORLDS 2 · at RATE HALF and DOUBLE the picture's bars keep pace with the music's bars of four beats (was 0.50 and 2.00) */
(async () => { const G = ARP.game, S = G.S, sl = ms => new Promise(r => setTimeout(r, ms)); if (S.screen === 'boot') { G.enterPlay(); await sl(1200) } if (S.screen !== 'play') return 'FAIL not on the play screen (' + S.screen + ')';
  const was = [S.rate, S.playing]; if (!S.playing) { G.press('select'); G.release('select'); await sl(600) } const out = [];
  for (const r of [0, 2, 1]) { S.rate = r; await sl(1300); const b0 = G.bars(), t0 = G.au.heard(); await sl(2200); const k = (G.bars() - b0) / ((G.au.heard() - t0) * S.bpm / 240); out.push(ARP.arp.RATES[r].name + ' ' + k.toFixed(2)) }
  S.rate = was[0]; if (!was[1]) { G.press('select'); G.release('select') }
  return out.every(s => Math.abs(+s.split(' ')[1] - 1) < .1) ? 'ok picture bars per music bar: ' + out.join(' · ') : 'FAIL picture bars per music bar: ' + out.join(' · ') })()
