(async () => { try { const AU = ARP.audio, sr = 48000, bad = [], out = [];
  /* (Build 77) TAPE STOP tapped while the tape was still spinning back up from a hold: the tap was taken for a wobble although the tape stood nearly half a second
     behind, and the wobble brought all of that home in .3 s: the music at up to 3.5 times its speed (+21 semitones), at full level. A steady 437 Hz tone through the
     real graph; the fastest it is ever played, read from its zero crossings. A plain tap is still the wobble it was */
  const run = async steps => { const oc = new OfflineAudioContext(2, sr * 6, sr), a = new AU.Audio(); a.build(oc); a.setTempo(120); const o = oc.createOscillator(), g = oc.createGain(); o.frequency.value = 437; g.gain.value = .1; o.connect(g); g.connect(a.voiceBus); o.start(0);
    a.bar(0, 2, .125, .25, false, .125, 0); for (let b = 1; b < 3; b++) oc.suspend(Math.floor((b * 2 - .2) * sr / 128) * 128 / sr).then(() => { a.bar(b * 2, 2, .125, .25, false, .125, b); oc.resume() });
    let err = ''; for (const [t, on] of steps) oc.suspend(Math.round(t * sr / 128) * 128 / sr).then(() => { try { on ? a.punchOn('tape') : a.punchOff('tape') } catch (e) { err = String(e && e.message || e) } oc.resume() });
    const x = (await oc.startRendering()).getChannelData(0); let last = -1, f = 0, lo = 1e9; for (let i = sr; i < x.length - 4; i++) if (x[i] <= 0 && x[i + 1] > 0) { const z = i + x[i] / (x[i] - x[i + 1]); if (last > 0 && Math.max(Math.abs(x[i - 3]), Math.abs(x[i + 4])) > .01) { f = Math.max(f, sr / (z - last)); lo = Math.min(lo, sr / (z - last)) } last = z }
    return {up: f / 437, down: lo / 437, err} };
  const train = (n, gap) => { const r = []; for (let i = 0; i < n; i++) r.push([1.03 + i * gap, 1], [1.03 + i * gap + .04, 0]); return r };
  for (const [nm, steps, plain] of [['a plain tap', [[1.03, 1], [1.1, 0]], 1], ['a slow click', [[1.03, 1], [1.18, 0]], 1], ['the quickest click', [[1.03, 1], [1.06, 0]], 1], ['held a beat, let go, tapped 150 ms into the rev', [[1.03, 1], [2, 0], [2.15, 1], [2.2, 0]]], ['held 3 s, let go, tapped 300 ms into the rev', [[1.03, 1], [4, 0], [4.3, 1], [4.36, 0]]],
    ['held half a beat, let go, tapped at once', [[1.03, 1], [1.3, 0], [1.36, 1], [1.42, 0]]], ['ten taps 90 ms apart', train(10, .09)]]) { const r = await run(steps); out.push(nm + ' ' + r.down.toFixed(3) + '–' + r.up.toFixed(3) + 'x');
    if (r.err) bad.push(nm + ' threw: ' + r.err); if (r.up > 1.25) bad.push(nm + ': the music at ' + r.up.toFixed(2) + ' times its speed (+' + (12 * Math.log2(r.up)).toFixed(1) + ' semitones)');
    if (plain && !(r.up > 1.008 && r.up < 1.05 && r.down < .99 && r.down > .94)) bad.push('a plain tap is no longer a tiny wobble (' + r.down.toFixed(2) + ' to ' + r.up.toFixed(2) + ' times)') }
  return (bad.length ? 'FAIL ' : 'ok ') + 'TAPE STOP (Build 77): a tap on a tape that is still far behind lets go as a hold does, back in on the beat; never faster than a wobble (the fastest the tone is played: ' + out.join(' · ') + ')' + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL tape tap check threw: ' + String(e && e.message || e).slice(0, 200) } })()
