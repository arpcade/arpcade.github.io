(async () => { try { const AU = ARP.audio, sr = 48000, bad = [], out = [];
  /* (Build 78, Zac 12-25: "the slow-tempo fix should only ship if every rated DELAY preset stays identical") under 62 BPM DELAY's TIME x2, and under 46 x1.5, were cut to
     3.9 s: off the beat, and at 40 BPM the two were the same sound. A click into the real graph at 40 to 60 BPM: the first echo comes back on its half note times TIME
     (6 s at 40 BPM and x2); and a time the old line held is still heard on the very line it always was (the long pair stays at exactly 0) */
  const run = async (bpm, et, go) => { const oc = new OfflineAudioContext(2, sr * (go ? 8 : 7), sr), a = new AU.Audio(); a.build(oc); a.setTempo(go ? 120 : bpm); a.setFx('etime', et); a.setFx('efb', 2); a.setWet('delay', 100);
    if (go) { oc.suspend(Math.floor(.4 * sr / 128) * 128 / sr).then(() => { a.setTempo(bpm); oc.resume() }); oc.suspend(Math.floor(.7 * sr / 128) * 128 / sr).then(() => { a.setTempo(bpm + 2); a.setTempo(bpm); oc.resume() }) }   // (the music playing: into the long pair, and a nudge within it)
    const b = oc.createBuffer(1, sr / 50, sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = .5 * Math.sin(2 * Math.PI * 660 * i / sr) * Math.exp(-i / sr / .004);
    const s = oc.createBufferSource(); s.buffer = b; s.connect(a.voiceBus); s.start(go ? 1.05 : .05); a.dest.disconnect(); a.chainOut.connect(oc.destination);
    const r = await oc.startRendering(), L = r.getChannelData(0); let pk = 0, at = 0; for (let i = Math.floor((go ? 1.5 : .5) * sr); i < L.length; i++) if (Math.abs(L[i]) > pk) { pk = Math.abs(L[i]); at = i / sr }
    const D = a.fx.delay.d; return {at: at - (go ? 1.05 : .05), pk, far: D.g.slice(2).map(q => q.gain.value), n: D.d.length} };
  const ET = [.25, .5, 1, 1.5, 2]; let first = null;
  for (const [bpm, et] of [[40, 4], [40, 3], [50, 4], [60, 4], [45, 3]]) { const r = await run(bpm, et), want = Math.min(6, 60 / bpm * 2 * ET[et]); out.push(bpm + ' BPM x' + ET[et] + ' ' + r.at.toFixed(3) + ' s'); if (Math.abs(r.at - want) > .03) bad.push(bpm + ' BPM TIME x' + ET[et] + ': the echo came back at ' + r.at.toFixed(3) + ' s, on the beat is ' + want.toFixed(3)); if (bpm === 40) first = first === null ? r.at : first - r.at }
  if (!(Math.abs(first) > 1)) bad.push('40 BPM: TIME x1.5 and x2 are one sound (' + first + ' s apart)');
  { const r = await run(40, 4, true); out.push('120 > 40 BPM playing x2 ' + r.at.toFixed(3) + ' s'); if (Math.abs(r.at - 6) > .03) bad.push('a tempo turned down to 40 while playing: the echo came back at ' + r.at.toFixed(3) + ' s, on the beat is 6.000') }
  { const r = await run(120, 4); if (r.n < 4) bad.push('DELAY has no long pair of lines (' + r.n + ' lines)'); else if (r.far.some(x => x !== 0)) bad.push('a time the first pair holds (2 s at 120 BPM) leaks into the long pair (' + r.far.join(', ') + ')'); out.push('120 BPM x2 ' + r.at.toFixed(3) + ' s on the first pair') }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 DELAY at slow tempos stays on the beat: ' + out.join(' · ') + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B78 DELAY slow check threw: ' + String(e && e.message || e).slice(0, 200) } })()
