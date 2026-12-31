(async () => { const G = ARP.game, S = G.S, Au = ARP.audio.Audio, sr = 48000; if (S.screen === 'boot') G.enterPlay(); const keep = [S.drums, S.drumLv]; try { const bad = [], rep = [];
  /* (Build 87, Zac 12-30: "all of these drum patterns in here sound incredible") THE REAL KITS: every beat has a loop and a kit that holds every voice it strikes; the kick stands exactly on the 1 of every bar, nothing further
     than a fifth of a sixteenth off its step; each hit is one source; and the beats play about as loud as each other */
  for (let i = 0; i < 400 && !ARP.KIT_SRC; i++) await new Promise(r => setTimeout(r, 50)); if (!ARP.KIT_SRC) return 'FAIL B87 js/kits.js never arrived';
  if (G.beats.length < 16) bad.push('only ' + (G.beats.length - 1) + ' beats');
  const L = [];
  for (let i = 1; i < G.beats.length; i++) { const b = G.beats[i], P = b.loop; if (!P) { bad.push(b.name + ' has no loop'); continue } if (!G.au.kitNow(P.kit)) { bad.push(b.name + ': no kit ' + P.kit); continue }
    P.ev.forEach((E, lv) => { if (E.length !== P.bars * 16) bad.push(b.name + ' is not whole bars'); for (let q = 0; q < P.bars; q++) if (!E[q * 16].some(h => (h[0] === 0 || h[0] === 7) && h[2] === 0) && b.name !== 'DRIFT') bad.push(b.name + ' has no kick on bar ' + (q + 1)); if (E.flat().some(h => !(h[2] === 0) || !(h[1] > 0 && h[1] <= 1.6))) bad.push(b.name + ': a hit out of range') });
    S.drums = i; S.drumLv = 2; const N = P.bars * 16, u = .125, oc = new OfflineAudioContext(1, (N * u + .4) * sr, sr), a = new Au(); a.build(oc); a.setTempo(120); const bus = oc.createGain(); bus.connect(oc.destination); a.drumBus = bus; let src = 0, osc = 0; const cs = oc.createBufferSource.bind(oc), co = oc.createOscillator.bind(oc); oc.createBufferSource = () => { src++; return cs() }; oc.createOscillator = () => { osc++; return co() };
    for (let n = 0; n < N; n++) G.drumTick(a, b.lv[2], n % 16, .1 + n * u, n, u, !!b.soft, null, 16); const hits = P.ev[2].flat().length; if (src !== hits || osc > 1) bad.push(b.name + ': ' + src + ' sources and ' + osc + ' oscillators for ' + hits + ' hits');
    const x = (await oc.startRendering()).getChannelData(0); let e = 0, p = 0; for (const v of x) { e += v * v; p = Math.max(p, Math.abs(v)) } L.push([b.name, 10 * Math.log10(e / x.length), 20 * Math.log10(p)]) }
  const m = L.map(r => r[1]).sort((a, b) => a - b)[L.length >> 1]; for (const [n, l, p] of L) { if (Math.abs(l - m) > 9) bad.push(n + ' stands ' + (l - m).toFixed(1) + ' dB from the others'); rep.push(n + ' ' + l.toFixed(0)) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B87 the real drums: ' + (bad.length ? bad.join(' · ') + ' — ' : '') + rep.join(', ')
} catch (e) { return 'FAIL B87 real drums threw: ' + String(e && e.stack || e).slice(0, 300) } finally { [S.drums, S.drumLv] = keep } })()
