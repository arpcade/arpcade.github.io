(async () => { try { const sr = 48000, AU = ARP.audio, bad = [], out = [];
  /* (Build 77) DRUMS RANDOM: anything that plans the arp again within a fifth of a second before a bar line (the octave punch, a new sound, COMPLEXITY) hands that same
     bar line to the engine a second time, and the dice were thrown again: two variations written over one another, a gain stepping from 1 to 0 in one sample (a click
     in the drums). One throw per bar line now, and a bar line counts as one bar for EVERY. A steady tone through the drums' chain; a hard step reads in the hundreds */
  const mk = secs => { const oc = new OfflineAudioContext(1, Math.round(sr * secs), sr), a = new AU.Audio(); a.dfx = [0, 0, 0, 10, 0, 0, 0, 0]; a.build(oc); a.dk.end.disconnect(); a.dk.end.connect(oc.destination); const o = oc.createOscillator(), g = oc.createGain(); o.frequency.value = 173; g.gain.value = .25; o.connect(g); g.connect(a.drumBus); o.start(0);
    let n = 0; const dr = a.drumRepeat; a.drumRepeat = function () { const was = this.lastDrumVar; this.lastDrumVar = null; dr.call(this); if (this.lastDrumVar) n++; else this.lastDrumVar = was }; return {oc, a, got: () => n} };
  const dice = (seq, fn) => { const R0 = Math.random; let k = 0; Math.random = () => seq[Math.min(k++, seq.length - 1)]; try { fn() } finally { Math.random = R0 } }, B = (a, t0) => a.bar(t0, 2, .125, .25, false, .125);
  // the same bar line twice, two unlike variations on the dice: one is made, and the wave has no step
  for (const [nm, seq] of [['stutter then half', [0, .05, 0, .55]], ['dropout then roll', [0, .4, .9, 0, .6875]], ['half then stutter', [0, .55, 0, .05]]]) { const E = mk(2.3); E.a.setTempo(120); dice(seq, () => { B(E.a, .25); B(E.a, .25) });
    const d = (await E.oc.startRendering()).getChannelData(0); let c = 0, m = 0; for (let i = Math.round(.5 * sr); i < Math.round(.9 * sr); i++) c = Math.max(c, Math.abs(d[i] - 2 * d[i - 1] + d[i - 2])); for (let i = Math.round(.95 * sr); i < d.length; i++) m = Math.max(m, Math.abs(d[i] - 2 * d[i - 1] + d[i - 2]));
    out.push(nm + ': ' + E.got() + ' made, ' + (m / c).toFixed(0) + 'x'); if (E.got() !== 1) bad.push(nm + ': ' + E.got() + ' variations for one bar line'); if (m / c > 40) bad.push(nm + ': the wave steps ' + (m / c).toFixed(0) + 'x') }
  // every bar line still gets its throw: three lines · the same line again after RANDOM went to 0 and back, and after a new tempo (the first throw was taken back) · a line at 0
  { const E = mk(.1), a = E.a; a.setTempo(120); dice([0, .05], () => { B(a, .25); B(a, 2.25); B(a, 4.25) }); if (E.got() !== 3) bad.push('three bar lines: ' + E.got() + ' variations') }
  { const E = mk(.1), a = E.a; a.setTempo(120); dice([0, .05], () => { B(a, .25); a.setDrumFx(3, 0); a.setDrumFx(3, 10); B(a, .25) }); if (E.got() !== 2) bad.push('RANDOM to 0 and back: the bar line got ' + E.got() + ' throws, 2 expected') }
  { const E = mk(.1), a = E.a; a.setTempo(120); dice([0, .05], () => { B(a, .25); a.setTempo(121); B(a, .25) }); if (E.got() !== 2) bad.push('a new tempo: the bar line got ' + E.got() + ' throws, 2 expected') }
  { const E = mk(.1), a = E.a; a.setTempo(120); dice([0, .05], () => B(a, 0)); if (E.got() !== 1) bad.push('a bar line at 0: ' + E.got() + ' variations') }
  // STUTTER's EVERY counts a bar line once
  { const E = mk(.1), a = E.a; a.setTempo(120); dice([.99], () => { B(a, .25); B(a, 2.25); B(a, 2.25); B(a, 4.25) }); out.push('3 bar lines, one planned twice: ' + a.barK + ' bars counted'); if (a.barK !== 3 || a.barN !== 3) bad.push('three bar lines, one planned twice, counted as ' + a.barK + ' / ' + a.barN + ' bars') }
  return (bad.length ? 'FAIL ' : 'ok ') + 'DRUMS RANDOM (Build 77): a bar line planned twice gets one throw of the dice and counts as one bar; no gain steps (' + out.join(' · ') + ')' + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL RANDOM once check threw: ' + String(e && e.message || e).slice(0, 200) } })()
