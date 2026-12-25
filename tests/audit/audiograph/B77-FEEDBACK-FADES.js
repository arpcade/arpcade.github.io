(async () => { try { const AU = ARP.audio, sr = 48000, bad = [], out = [], db = v => 20 * Math.log10(Math.max(v, 1e-9));
  /* (Build 77) DELAY and PING PONG at FEEDBACK 9 and 10: each round of the loop passes two filters that lift a little at their corners (1.2 times), and with a feedback
     of .9 a round came back louder than it left: the echoes never died, and at 10 they grew by themselves. Half a second of a bright pluck into the real graph, then
     nothing for 26 s: the echoes must fall, 8, 9 and 10 must be three different lengths, and 5 to 7 must stand where they stood */
  const run = async (id, v, secs) => { const oc = new OfflineAudioContext(2, sr * secs, sr), a = new AU.Audio(); a.build(oc); a.setTempo(240); a.setFx('efb', v); a.setWet(id, 100);
    const b = oc.createBuffer(1, sr / 2, sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const t = i / sr, u = t % .125; let x = 0; for (let h = 1; h <= 16; h++) x += Math.sin(2 * Math.PI * 330 * h * t) / h; d[i] = .3 * x * Math.min(1, u / .003) * Math.exp(-u / .05) }
    const s = oc.createBufferSource(); s.buffer = b; s.connect(a.voiceBus); s.start(0); a.dest.disconnect(); a.chainOut.connect(oc.destination);
    const r = await oc.startRendering(), L = r.getChannelData(0), R = r.getChannelData(1), rms = (t0, t1) => { let q = 0, n = 0; for (let i = Math.floor(t0 * sr); i < Math.floor(t1 * sr); i++) { q += L[i] * L[i] + R[i] * R[i]; n++ } return db(Math.sqrt(q / n / 2)) };
    let nan = 0; for (let i = 0; i < L.length; i++) if (!(L[i] === L[i]) || !(R[i] === R[i])) nan++;
    return {a: secs > 10 ? rms(6, 10) : 0, z: secs > 10 ? rms(secs - 4, secs) : 0, fb: id === 'delay' ? a.fx.delay.fb.gain.value : a.fx.ping.fl.gain.value, nan} };
  for (const [id, nm, f5, f7] of [['delay', 'DELAY', .6, .72], ['ping', 'PING PONG', .65, .75]]) { const tail = [];
    for (const v of [8, 9, 10]) { const r = await run(id, v, 26); tail.push(r.z); out.push(nm + ' ' + v + ': ' + r.a.toFixed(1) + ' > ' + r.z.toFixed(1) + ' dB (' + r.fb.toFixed(3) + ')'); if (r.nan) bad.push(nm + ' at ' + v + ': ' + r.nan + ' bad samples'); if (!(r.z < r.a - 3)) bad.push(nm + ' at FEEDBACK ' + v + ' does not fade: ' + r.a.toFixed(1) + ' dB at 6-10 s, ' + r.z.toFixed(1) + ' at 22-26 s') }
    if (!(tail[0] < tail[1] - 1 && tail[1] < tail[2] - 1)) bad.push(nm + ': FEEDBACK 8, 9 and 10 are not three lengths (' + tail.map(x => x.toFixed(1)).join(', ') + ' dB at 22-26 s)');
    for (const [v, want] of [[5, f5], [7, f7]]) { const r = await run(id, v, 1); if (Math.abs(r.fb - want) > .002) bad.push(nm + ' at FEEDBACK ' + v + ' moved: its feedback ' + r.fb.toFixed(4) + ', was ' + want) } }
  // the new echoes (TAPE ECHO, BACKWARD, CLOUDS) have no such filters in their loop: their FEEDBACK keeps its whole range
  const m = new AU.Audio().fxm(), top = m.efb(.5, 10), mid = m.efb(.5, 8); if (Math.abs(top - .9) > 1e-9 || Math.abs(mid - .74) > 1e-9) bad.push('the new echoes\' FEEDBACK moved: ' + mid + ' at 8 and ' + top + ' at 10, were .74 and .9');
  return (bad.length ? 'FAIL ' : 'ok ') + 'FEEDBACK (Build 77): DELAY and PING PONG fade at 8, 9 and 10, each longer than the one before; 5 and 7 as they were; the new echoes untouched (level at 6-10 s > at 22-26 s, its feedback: ' + out.join(' · ') + ')' + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL FEEDBACK check threw: ' + String(e && e.message || e).slice(0, 200) } })()
