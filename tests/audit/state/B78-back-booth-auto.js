(() => { const G = ARP.game, S = G.S, F = G.factory, bad = [], keep = G.capture(); try {
  /* (Build 78) BACK BOOTH IS BEST ON AUTO, 4 BARS A CHORD (Zac 12-23): loaded as a preset it steps its chords, and it is the only one that does; dealt by THE RANDOMIZER
     it holds one chord, as every roll does (Zac 12-16) */
  const i = F.findIndex(f => f.name === 'BACK BOOTH'); if (i < 0) return 'FAIL no BACK BOOTH';
  F.forEach(f => { G.applyFactory(f); if (S.auto !== (f.name === 'BACK BOOTH')) bad.push(f.name + (S.auto ? ' steps its chords' : ' holds one chord')) });
  G.applyFactory(F[i]); if (!S.auto || S.cbars.slice(0, S.slots.length).join() !== S.slots.map(() => 4).join()) bad.push('BACK BOOTH: ' + S.cbars.join() + ' bars a chord');
  G.roll(Math.random, i); if (S.auto || S.slot !== 0) bad.push('THE RANDOMIZER deals BACK BOOTH stepping its chords');
  return (bad.length ? 'FAIL ' + bad.join('; ') + ' ·' : 'ok') + ' B78 BACK BOOTH steps its chords 4 bars each as a preset, and holds one when THE RANDOMIZER deals it'
} catch (e) { return 'FAIL B78 back booth threw: ' + String(e && e.message || e).slice(0, 200) } finally { if (S.playing) { G.press('select'); G.release('select') } G.loadPatch(keep) } })()
