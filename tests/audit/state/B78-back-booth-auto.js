(() => { const G = ARP.game, S = G.S, F = G.factory, bad = [], keep = G.capture(); try {
  /* (Build 80) Zac's own saves of 12-26: MALLET WHEEL is kept with AUTO on (8 bars, 2 bars) and BACK BOOTH with it off. (Build 78) BACK BOOTH IS BEST ON AUTO, 4 BARS A CHORD (Zac 12-23): loaded as a preset it steps its chords, and it is the only one that does; dealt by THE RANDOMIZER
     it holds one chord, as every roll does (Zac 12-16) */
  const i = F.findIndex(f => f.name === 'MALLET WHEEL'); if (i < 0) return 'FAIL no MALLET WHEEL';
  /* (Build 88) SPIRAL STAIR is the second: a true arpeggio whose chords change under it, 2 bars each (Zac 12-31: his keep from the listening room) */
  const AUTO = {'MALLET WHEEL': [8, 2], 'SPIRAL STAIR': [2, 2]};
  F.forEach(f => { G.applyFactory(f); if (S.auto !== !!AUTO[f.name] || S.auto !== (f.auto === true)) bad.push(f.name + (S.auto ? ' steps its chords' : ' holds one chord')) });
  G.applyFactory(F[i]); if (!S.auto || S.cbars.slice(0, S.slots.length).join() !== [8, 2].slice(0, S.slots.length).join()) bad.push('MALLET WHEEL: ' + S.cbars.join() + ' bars a chord');
  G.roll(Math.random, i); if (S.auto || S.slot !== 0) bad.push('THE RANDOMIZER deals MALLET WHEEL stepping its chords');
  { const j = F.findIndex(f => f.name === 'SPIRAL STAIR'); if (j < 0) bad.push('no SPIRAL STAIR'); else { G.applyFactory(F[j]); if (!S.auto || S.cbars.slice(0, S.slots.length).join() !== AUTO['SPIRAL STAIR'].slice(0, S.slots.length).join()) bad.push('SPIRAL STAIR: ' + S.cbars.join() + ' bars a chord'); G.roll(Math.random, j); if (S.auto || S.slot !== 0) bad.push('THE RANDOMIZER deals SPIRAL STAIR stepping its chords') } }
  return (bad.length ? 'FAIL ' + bad.join('; ') + ' ·' : 'ok') + ' B80 MALLET WHEEL steps its chords 8 and 2 bars as a preset and SPIRAL STAIR 2 and 2, the only two that do, and each holds one when THE RANDOMIZER deals it'
} catch (e) { return 'FAIL B78 back booth threw: ' + String(e && e.message || e).slice(0, 200) } finally { if (S.playing) { G.press('select'); G.release('select') } G.loadPatch(keep) } })()
