(async () => { const G = ARP.game, S = G.S, R = ARP.arp, k0 = {screen: S.screen === 'boot' ? 'play' : S.screen, mlv: S.mlv, menuIdx: S.menuIdx, ctl: S.ctl}; let keep = null; try { const bad = [];
  /* (Build 78) GATE LETS A NOTE COMPLEXITY HOLDS RING ON, NOT OVER THE NEXT CHORD: a note already held to the next one was held up to three times as long (1.9 bars past its own bar line). At GATE 10
     no note rings further past its bar than an ordinary note does on that engine */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); S.screen = 'play';
  const P = n => G.ctls('PATTERN').find(q => q.n === n), sim = b => { G.mach.state().key = ''; return G.simNotes(b) }, fresh = (e, di, cx, x) => { G.ctls('RESET')[0].act(); G.ctls('ENGINE')[0].put(e); G.ctls('DIRECTION')[0].put(di); P('COMPLEXITY').put(cx - 1); for (const k in x) P(k).put(x[k]) }, nap = () => new Promise(r => setTimeout(r)); let n = 0;
  const out = [], TOP = [.35, .6, .35];
  for (const e of [0, 1, 2]) { let w = -9, wn = ''; for (let di = 0; di < R.DIRECTIONS.length; di++) { await nap(); for (const cx of [1, 2, 3, 5]) { fresh(e, di, cx, {RATE: 1, GATE: 10}); const s = sim(8), pb = s.perBar; n++; for (const q of s.notes) { if (q.g) continue; const o = (q.k + q.d) / pb - Math.floor(q.k / pb) - 1; if (o > w) { w = o; wn = R.DIRECTIONS[di].id + ' CX' + cx } } } }
    out.push(ARP.audio.ENGINES[e].name + ' ' + w.toFixed(2) + ' (' + wn + ')'); if (w > TOP[e]) bad.push(ARP.audio.ENGINES[e].name + ' over ' + TOP[e]) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 GATE 10 rings no further than an ordinary note past the bar (bars, ' + n + ' figures): ' + out.join(' · ') + (bad.length ? ' — ' + bad.join(', ') : '')
} catch (e) { return 'FAIL B78 GATE ring threw: ' + String(e && e.message || e).slice(0, 200) } finally { if (keep) G.loadPatch(keep); Object.assign(S, k0) } })()
