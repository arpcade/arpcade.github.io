(async () => { try { const G = ARP.game, S = G.S, au = G.au, w = ms => new Promise(r => setTimeout(r, ms)), tap = k => { G.press(k); G.release(k) }, keep = G.capture(), so = au.synthOn;
  /* (Build 77) a DRONE or PAD struck while the synth engine is away (a rebuilt sound system, a device without it) plays on the older voices: STOP must end it there too, and once the engine is back the note is struck again in its own sound */
  const ring = () => (au.voices || []).filter(v => v.eng === 0 && v.amp.gain.value > .002 && v.end > au.ac.currentTime + 5).length, bad = [];
  const setup = bm => { if (S.playing) tap('select'); G.applyFactory(G.factory.find(f => f.name === 'MIDNIGHT SEQUENCE')); if (S.playing) tap('select'); Object.assign(S, {engine: 2, auto: false, bpm: 120, bass: bm, bmv: 1, bassSnd: 11, pattern: 0, cx: 4, rate: 1, key: 9, mode: 1, slots: [[57, 60, 64]], orders: [[]], cbars: [1], slot: 0, src: 0, drums: 0}); G.enterPlay() };
  if (!so) return 'ok B77 held bass on the older voices: this page has no synth engine, nothing to compare (FAIL is told only where it can be switched away and back)';
  try { for (const [bm, nm] of [[3, 'DRONE'], [1, 'PAD']]) {
      setup(bm); tap('select'); await w(700); au.cutSynth(); au.synthOn = false; await w(450); const on = ring(); if (!on) bad.push(nm + ': the probe never got the held note onto the older voices');
      tap('select'); await w(900); if (ring()) bad.push(nm + ': STOP with the engine away leaves ' + ring() + ' held voice(s) ringing'); au.synthOn = true; au.cutSynth(); await w(150);
      setup(bm); tap('select'); await w(700); au.cutSynth(); au.synthOn = false; await w(450); const id0 = (G.bass.now() || {}).id; au.synthOn = true; await w(900); const st = G.bass.now() || {};
      if (ring()) bad.push(nm + ': the engine is back and ' + ring() + ' held voice(s) still ring on the older voices'); if (st.id === id0 || st.fb) bad.push(nm + ': the note was not struck again in its own sound');
      tap('select'); await w(300); au.cutSynth(); await w(150) }
  } finally { au.synthOn = so; if (S.playing) tap('select'); try { au.cutSynth() } catch (e) {} G.loadPatch(keep) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B77 a held bass struck while the synth engine is away: STOP ends it, and it comes back in its own sound (DRONE and PAD)' + (bad.length ? ': ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B77 held-fallback threw: ' + String(e && e.message || e).slice(0, 160) } })()
