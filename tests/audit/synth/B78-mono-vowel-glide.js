(async () => { const AU = ARP.audio, sr = 48000, bad = [], out = [];
  /* (Build 78, Zac 12-25: "cure it, but skip MONO-by-design sounds") a vowel sound turned to MONO: STONE CHAPEL, a note held and the next one arriving while it is held.
     The vowel bands' level was worked out from the new note at once, so the sound stepped in one sample where one note glides into the next: a tick on a dark choir pad.
     Raw synth output, three notes across its range, eight intervals each: at the hand-over no step may stand out against the steepest step of the 6 ms before it.
     PRISM is MONO as designed and stays exactly as it was (its TEST, CANDLE VOICES, is held by the sound identity check) */
  const find = (e, nm) => [...Array(33).keys()].find(s => ARP.slots.name(e, s) === nm), s = find(1, 'STONE CHAPEL'); if (s === undefined) return 'FAIL set-up: no STONE CHAPEL';
  const A = ARP.slots.args(1, s); if (A.opt.mono) return 'FAIL set-up: STONE CHAPEL is MONO as designed';
  const raw = async notes => { const oc = new OfflineAudioContext(2, Math.round(sr * .6), sr), a = new AU.Audio(); a.build(oc); if (!(await a.enableSynth())) throw new Error('no synth'); a.setTempo(120);
    for (const n of notes) a.note(n[0], n[1], .8, n[2], 1, A.snd, Object.assign({}, A.opt, {mono: true, pan: 0}));
    const evs = (a.synthPend[1] || []).slice(); a.synthPend = {}; const node = a.synthNodeFor(oc, evs, true, 1); node.disconnect(); node.connect(oc.destination); const b = await oc.startRendering(); return b.getChannelData(0) };
  let worst = 0, hits = 0, n = 0;
  for (const m of [56, 68, 80]) for (const iv of [-12, -7, -5, -2, 2, 3, 7, 12]) { const t2 = .31, x = await raw([[.05, m, .5], [t2, Math.max(21, Math.min(108, m + iv)), .4]]), a = Math.floor(t2 * sr / 128) * 128; n++;
    let pre = 0; for (let i = a - 288; i < a - 1; i++) pre = Math.max(pre, Math.abs(x[i] - x[i - 1])); let j = 0; for (let i = a; i < a + 3; i++) j = Math.max(j, Math.abs(x[i] - x[i - 1]));
    let pk = 0; for (let i = a - 240; i < a + 240; i++) pk = Math.max(pk, Math.abs(x[i])); const ratio = j / (pre + 1e-9), of = j / (pk + 1e-9);
    if (ratio > 2 && of > .03) { hits++; out.push(m + '>' + (m + iv) + ' ' + ratio.toFixed(1) + 'x, ' + of.toFixed(2) + ' of the peak') } worst = Math.max(worst, ratio) }
  if (hits) bad.push('STONE CHAPEL on MONO steps at ' + hits + ' of ' + n + ' hand-overs: ' + out.slice(0, 4).join('; '));
  return (bad.length ? 'FAIL ' + bad.join('; ') : 'ok') + ' A VOWEL SOUND TURNED TO MONO GLIDES WITHOUT A TICK (Build 78): STONE CHAPEL on MONO, ' + n + ' hand-overs, none steps (steepest ' + worst.toFixed(1) + 'x the 6 ms before)' })()
