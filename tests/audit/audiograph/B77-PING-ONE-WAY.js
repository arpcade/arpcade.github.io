(async () => { try { const AU = ARP.audio, sr = 48000, bad = [], N = 14, seen = {}; let gap = [];
  /* (Build 77) PING PONG's loop holds two lines in a row, and a loop costs the browser one block (128 samples, 2.7 ms). Which line paid it was settled by the order the
     browser happened to work the two sides in, and that changed from one build of the graph to the next: two EXPORTs of one preset were two different files, the right
     side 2.7 ms apart. The left side is always worked first now (the version every rated preset was measured in: the right line pays). One click into the real graph,
     fourteen graphs: every render the same to the sample, and the right echo a quarter note and one block after the left */
  for (let k = 0; k < N; k++) { const oc = new OfflineAudioContext(2, sr * 1.4, sr), a = new AU.Audio(); a.build(oc); a.setTempo(120); a.setWet('ping', 100); const b = oc.createBuffer(1, 64, sr); b.getChannelData(0)[0] = 1; const s = oc.createBufferSource(); s.buffer = b; s.connect(a.voiceBus); s.start(.1);
    a.dest.disconnect(); a.fx.ping.wetOut.connect(oc.destination); const r = await oc.startRendering(), L = r.getChannelData(0), R = r.getChannelData(1); let h = 2166136261, pl = 0, pr = 0;
    for (let i = 0; i < L.length; i++) { h = Math.imul(h ^ Math.round(L[i] * 1e7), 16777619); h = Math.imul(h ^ Math.round(R[i] * 1e7), 16777619); if (Math.abs(L[i]) > Math.abs(L[pl]) && i < sr * .8) pl = i; if (Math.abs(R[i]) > Math.abs(R[pr])) pr = i }
    seen[h >>> 0] = (seen[h >>> 0] || 0) + 1; gap.push(pr - pl); if (!(Math.abs(L[pl]) > .01 && Math.abs(R[pr]) > .01)) bad.push('render ' + k + ': no echo found') }
  const kinds = Object.keys(seen).length, off = gap.filter(g => Math.abs(g - 24128) > 40).length;
  if (kinds !== 1) bad.push(N + ' graphs gave ' + kinds + ' different renders (' + Object.values(seen).join(' and ') + ')'); if (off) bad.push(off + ' of ' + N + ' renders have the right echo ' + [...new Set(gap)].join(' / ') + ' samples after the left: the rated version is 24000 and one block of 128 (the right line pays the loop\'s block)');
  return (bad.length ? 'FAIL ' : 'ok ') + 'PING PONG (Build 77): one version from every build of the graph, ' + N + ' of ' + N + ' renders the same to the sample, the right echo ' + [...new Set(gap)].join(' / ') + ' samples after the left' + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL PING PONG one-way check threw: ' + String(e && e.message || e).slice(0, 200) } })()
