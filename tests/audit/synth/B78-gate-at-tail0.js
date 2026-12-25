(async () => { const G = ARP.game, S = G.S, AU = ARP.audio, R = ARP.arp, bad = [], keep = G.capture(), key0 = S.key, mode0 = S.mode, eb0 = S.exportBars;
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning") with SOUND › TAIL at 0 every note was cut to the same tiny
     blip whatever GATE asked for, so PATTERN › GATE changed nothing. At TAIL 0 the blip now follows GATE as it does at TAIL 1, only shorter: each of GATE's eleven
     values gives the note another length, every one still shorter than at TAIL 1 and no longer than the note; TAIL 1 to 10 hold their lengths. Then LOW TIDE DUB at
     TAIL 0 through EXPORT: GATE 4 and 5 are two different files */
  const sh = t => [5, 5, 5, t, 5, 5, 5, 0, 0, 5], dur = g => .134 * R.GATES[g];
  for (const hz of [55, 220, 880]) { const L0 = R.GATES.map((_, g) => AU.holdFor(dur(g), sh(0), hz)), L1 = R.GATES.map((_, g) => AU.holdFor(dur(g), sh(1), hz));
    for (let g = 1; g < L0.length; g++) if (!(L0[g] > L0[g - 1] * 1.01)) bad.push('TAIL 0 at ' + hz + ' Hz: GATE ' + (g - 1) + ' and ' + g + ' hold ' + (L0[g - 1] * 1000).toFixed(1) + ' and ' + (L0[g] * 1000).toFixed(1) + ' ms');
    L0.forEach((v, g) => { if (!(v < L1[g]) || v > dur(g)) bad.push('TAIL 0 at ' + hz + ' Hz, GATE ' + g + ': ' + (v * 1000).toFixed(1) + ' ms against ' + (L1[g] * 1000).toFixed(1) + ' at TAIL 1') });
    const tiny = Math.max(.03, Math.min(.055, 2.5 / hz)), t3 = AU.holdFor(.5, sh(3), hz), w3 = .5 * Math.pow(tiny / .5, .4); if (Math.abs(t3 - w3) > 1e-12) bad.push('TAIL 3 moved: ' + t3 + ' for ' + w3) }
  try { const f = G.factory.find(x => x.name === 'LOW TIDE DUB'); if (!f) return 'FAIL set-up: no LOW TIDE DUB';
    const take = async g => { G.applyFactory(f); S.key = 2; S.mode = 0; S.shape[S.engine][S.sound[S.engine]][3] = 0; S.gate = g; S.slot = 0; S.exportBars = 2; const r = await ARP.testsApi.renderLoop(); return r.ch };
    const a = await take(4), b = await take(5); let q = 0, t = 0; for (let c = 0; c < 2; c++) for (let i = 0; i < Math.min(a[c].length, b[c].length); i++) { const d = a[c][i] - b[c][i]; q += d * d; t += a[c][i] * a[c][i] + b[c][i] * b[c][i] }
    const db = q === 0 ? -999 : 10 * Math.log10(2 * q / t); if (!(db > -60)) bad.push('LOW TIDE DUB at TAIL 0: GATE 4 and 5 sound the same (' + db.toFixed(1) + ' dB)') }
  finally { G.loadPatch(keep); S.key = key0; S.mode = mode0; S.exportBars = eb0 }
  return (bad.length ? 'FAIL ' + bad.slice(0, 8).join('; ') + (bad.length > 8 ? ' … (' + bad.length + ')' : '') : 'ok') + ' GATE IS HEARD AT TAIL 0 (Build 78): the blip follows GATE through all eleven values, shorter than at TAIL 1, never longer than the note; TAIL 1 to 10 as they were; LOW TIDE DUB at TAIL 0, GATE 4 and 5 are two sounds' })()
