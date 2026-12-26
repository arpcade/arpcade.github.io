(async () => { try { const AU = ARP.audio, sr = 48000, bad = [], rep = [];
  /* (Build 78, Zac 12-25: "EVOLUTION 10 on DRIVE becomes as plain as on FILTER or REVERB") EVOLUTION at 10 on DRIVE was some 15 dB fainter than on the other kinds (-33 dB against -18 for
     FILTER, through EXPORT), all but unheard until 32. The real graph, a phrase of four bars of plucked notes at 120: EVOLUTION 10 on DRIVE against none must be within 6 dB of
     EVOLUTION 10 on FILTER, and its first point must be heard */
  const run = async (u, e) => { const oc = new OfflineAudioContext(2, sr * 8, sr), a = new AU.Audio(); a.build(oc); if (!(await a.enableSynth())) throw new Error('no synth here (' + a.synthError + ')'); a.setTempo(120); a.evoLoop = 4; if (u) a.setEvo(u, e);
    const b = oc.createBuffer(1, sr * 8, sr), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) { const t = i / sr, f = [220, 261.63, 329.63, 392, 329.63, 261.63, 293.66, 246.94][Math.floor(t * 4) % 8], q = t % .25; let x = 0; for (let h = 1; h <= 8; h++) x += Math.sin(2 * Math.PI * f * h * t) / h; d[i] = .3 * x * Math.min(1, q / .004) * Math.exp(-q / .12) }
    const s = oc.createBufferSource(); s.buffer = b; s.connect(a.voiceBus); s.start(0); a.dest.disconnect(); a.chainOut.connect(oc.destination);
    a.bar(0, 2, .125, .5, false, .125, 0); for (let k = 1; k < 4; k++) oc.suspend(Math.floor((2 * k - .2) * sr / 128) * 128 / sr).then(() => { a.bar(2 * k, 2, .125, .5, false, .125, k); oc.resume() });
    const r = await oc.startRendering(); try { for (const n of a.wk || []) { n.port.postMessage({cmd: 'close'}); n.disconnect() } } catch (e) {} return r.getChannelData(0) };
  const dry = await run(null, 0), vs = x => { let q = 0, w = 0; for (let i = sr / 2; i < x.length; i++) { q += (x[i] - dry[i]) * (x[i] - dry[i]); w += dry[i] * dry[i] } return 10 * Math.log10(q / w + 1e-30) };
  /* (Build 78, EVOLUTION drawn again, Zac 12-25: "10 should be very subtle") its first point is now under the -30 dB DRIVE stood at: the floor is -34 dB, on every kind */
  const D = {}, NM = {drv: 'DRIVE', flt: 'FILTER', mot: 'MOTION', stt: 'STUTTER', dly: 'DELAY', rvb: 'REVERB'}; for (const [u, e] of [['drv', 10], ['flt', 10], ['rvb', 10], ...Object.keys(NM).map(u => [u, 1])]) { D[u + e] = vs(await run(u, e)); rep.push(NM[u] + ' ' + e + ' ' + D[u + e].toFixed(1) + ' dB') }
  if (D.drv10 < Math.min(D.flt10, D.rvb10) - 6) bad.push('EVOLUTION 10 on DRIVE is ' + (Math.min(D.flt10, D.rvb10) - D.drv10).toFixed(1) + ' dB fainter than on FILTER or REVERB');
  for (const u in NM) if (!(D[u + 1] > -34)) bad.push('EVOLUTION 1 on ' + NM[u] + ' is all but unheard (' + D[u + 1].toFixed(1) + ' dB)');
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 EVOLUTION is heard from its first point on every kind, DRIVE at 10 as plainly as the others, against the sound without it: ' + rep.join(' · ') + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B78 evo-drive threw: ' + String(e && e.message || e).slice(0, 200) } })()
