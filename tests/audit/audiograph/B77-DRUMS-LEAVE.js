(async () => { try { const G = ARP.game, S = G.S, au = G.au, w = ms => new Promise(r => setTimeout(r, ms)), bad = [];
  /* (Build 77) BEAT OFF is a true bypass: the drums' chain (forty nodes: the filters, the oversampled drive, the compressor, the echo loop, the low cut) joined the sound
     at the first hit and never left, working silence for the rest of the session: the idle graph cost nearly as much again (a 120 s render: 1.4 s without it, 2.6 s with
     it). Twenty seconds after the last hit it now leaves at both ends, and the next hit brings it back. Heard at the chain's end: a test tone into its head and into
     its tail while it is out, a real hit when it is back */
  if (S.screen === 'boot') G.enterPlay(); au.resume && au.resume(); await w(300); const ac = au.ac, D = au.dk; if (!ac || !D) return 'FAIL drums leave: no sound engine here';
  const an = ac.createAnalyser(); an.fftSize = 2048; D.mix.connect(an); const buf = new Float32Array(2048), peak = async ms => { let m = 0; const e = performance.now() + ms; while (performance.now() < e) { an.getFloatTimeDomainData(buf); for (const v of buf) m = Math.max(m, Math.abs(v)); await w(20) } return m };
  const tone = async into => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 330; g.gain.value = .2; o.connect(g); g.connect(into); o.start(); await w(120); const p = await peak(200); o.stop(); g.disconnect(); await w(150); return p };
  const mute = au.drumsMuted; au.muteDrums(false); await w(60);
  au.drum(ac.currentTime + .05, 0, 1); const hit = await peak(400); if (!(hit > .01)) bad.push('a drum hit was not heard at the chain\'s end (' + hit.toFixed(4) + ')');
  if (typeof au.drumsRest !== 'function') bad.push('nothing ever takes the drums\' chain out again: after one hit it works silence for good');
  else { if (!D.tm) bad.push('no watch is set after a hit'); au.drumsRest(); if (D.lazy) bad.push('the chain left right after a hit: its tail would be cut');
    await w(900); const t0 = D.lastT; D.lastT = ac.currentTime - 20.5; au.drumsRest(); if (!D.lazy) bad.push('20 s after the last hit the chain is still joined');
    const head = await tone(au.drumBus), tail = await tone(D.vol); if (head > 1e-4 || tail > 1e-4) bad.push('out of the path it still carries sound: ' + head.toFixed(4) + ' from its head, ' + tail.toFixed(4) + ' from its tail');
    au.drum(ac.currentTime + .05, 0, 1); const back = await peak(400); if (!(back > .5 * hit)) bad.push('the next hit did not bring it back whole: ' + back.toFixed(3) + ' against ' + hit.toFixed(3)); if (D.lazy) bad.push('still marked out after a hit'); D.lastT = Math.max(t0 || 0, D.lastT) }
  await w(500); D.mix.disconnect(an); au.muteDrums(mute);
  return (bad.length ? 'FAIL ' : 'ok ') + 'DRUMS LEAVE (Build 77): twenty seconds after the last hit the drums\' chain is out of the sound at both ends, and the next hit is heard whole (a hit ' + hit.toFixed(3) + ')' + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL drums leave check threw: ' + String(e && e.message || e).slice(0, 200) } })()
