(async () => { try { const G = ARP.game, S = G.S, au = G.au, AU = ARP.audio, w = ms => new Promise(r => setTimeout(r, ms)), bad = [], rep = [], sr = 48000;
  /* (Build 78, Zac 12-25: "clap a bit softer on the kick") on HOUSE the clap lands on the kick on 2 and 4, and together they pulled everything to about half as loud there (the mix's
     ceiling squeezing 9 to 10 dB) against a light dip on 1 and 3. HOUSE played: the clap struck on a kick, and how hard; then the real graph, a 19 kHz pilot under the music: how far a
     kick alone pulls it down, and a kick with the clap as the game now strikes it, and as it struck it before */
  const keep = G.capture(), was = au.drum, calls = []; try { if (S.screen === 'boot') G.enterPlay(); au.resume && au.resume(); if (S.playing) { G.press('select'); G.release('select') } S.drums = G.beats.findIndex(b => b.name === 'HOUSE'); S.drumLv = 0; S.bpm = 120;
    au.drum = function (t, kind, vel) { calls.push([+t.toFixed(4), kind, vel]); return was.apply(this, arguments) }; G.press('select'); G.release('select'); await w(1600) }
  finally { au.drum = was; if (S.playing) { G.press('select'); G.release('select') } G.loadPatch(keep) }
  const kicks = new Set(calls.filter(c => c[1] === 0).map(c => c[0])), on = calls.filter(c => c[1] === 12 && kicks.has(c[0])), v = on.length ? on[0][2] : null;
  if (v === null) return 'FAIL B78 clap on the kick: HOUSE struck no clap on a kick (' + calls.length + ' hits heard)';
  const dip = async clap => { const oc = new OfflineAudioContext(2, sr * 1.5, sr), a = new AU.Audio(); a.build(oc); a.setTempo(120); const o = oc.createOscillator(), g = oc.createGain(); o.frequency.value = 19000; g.gain.value = .1; o.connect(g); g.connect(a.voiceBus); o.start(0);
    a.drum(.6, 0, 1); if (clap) a.drum(.6, 12, clap); const L = (await oc.startRendering()).getChannelData(0), N = 480, amp = i0 => { let c = 0, s = 0; for (let i = 0; i < N; i++) { const p = 2 * Math.PI * 19000 * (i0 + i) / sr; c += L[i0 + i] * Math.cos(p); s += L[i0 + i] * Math.sin(p) } return Math.hypot(c, s) };
    const ref = amp(Math.round(.45 * sr)); let lo = ref; for (let i = Math.round(.6 * sr); i < Math.round(1.1 * sr); i += 240) lo = Math.min(lo, amp(i)); return 20 * Math.log10(lo / ref) };
  const k = await dip(0), now = await dip(v), old = await dip(1); rep.push('the clap on a kick at ' + v + ' · the music dips ' + k.toFixed(1) + ' dB under a kick alone, ' + now.toFixed(1) + ' with the clap now, ' + old.toFixed(1) + ' as it was');
  if (now < k - 3) bad.push('a kick with the clap pulls the music ' + (k - now).toFixed(1) + ' dB further down than a kick alone');
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 the clap on the kick dips about like the kick alone: ' + rep.join(' · ') + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B78 clap-on-kick threw: ' + String(e && e.message || e).slice(0, 200) } })()
