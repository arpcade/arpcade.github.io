(async () => { const AU = ARP.audio, sr = 48000, bad = [], R0 = Math.random, args = (e, s) => ARP.slots.args(e, s);
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") ATTACK's top steps on short notes: an
     attack longer than four times the note was one sound, whatever the dial said (the rise was fitted inside the note as far as it bends). Now, as on any ADSR, a rise too
     slow for the note stops short of the top, lower the slower it is: each of ATTACK 8, 9, 10 is heard on eighth notes, on a sound that starts at once and on a slow pad.
     ATTACK 5 and below are as they were (the identity check holds them) */
  let seed = 1; const prng = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 };
  const render = async (e, s, sh) => { seed = 7; Math.random = prng; let oc; try { oc = new OfflineAudioContext(2, Math.round(1.4 * sr), sr); const a = new AU.Audio(); a.levelDb = 0; a.tapeSpeed = () => 1; a.build(oc); await a.enableSynth(); a.setTempo(120); a.groove(4, false);
    const A = args(e, s), m0 = [45, 57, 69][e]; [0, 4, 7, 12, 7, 4].forEach((dm, i) => a.note(.05 + i * .2, m0 + dm, .85, .14, e, A.snd, Object.assign({}, A.opt, {shape: sh, st: 2 * i, t0: 0, bar: 2}))) } finally { Math.random = R0 }
    const b = await oc.startRendering(); return [b.getChannelData(0), b.getChannelData(1)] };
  const diff = (a, b) => { let q = 0, t = 0; for (let c = 0; c < 2; c++) for (let i = 0; i < a[c].length; i++) { const d = a[c][i] - b[c][i]; q += d * d; t += a[c][i] * a[c][i] + b[c][i] * b[c][i] } return q === 0 ? -999 : 10 * Math.log10(2 * q / t) };
  const find = (e, nm) => [...Array(33).keys()].find(s => ARP.slots.name(e, s) === nm);
  try { for (const [e, nm] of [[2, 'MUSIC BOX'], [2, 'SLEEK PING'], [1, 'OCEAN FLOOR']]) { const s = find(e, nm); if (s === undefined) { bad.push('set-up: no ' + nm); continue }
      const R = []; for (const v of [8, 9, 10]) R.push(await render(e, s, [5, 5, v, 5]));
      for (let i = 1; i < R.length; i++) { const d = diff(R[i - 1], R[i]); if (!(d > -45)) bad.push(nm + ' ATTACK ' + (7 + i) + ' to ' + (8 + i) + ' on eighth notes ' + d.toFixed(1) + ' dB') } }
  } finally { Math.random = R0 }
  return (bad.length ? 'FAIL ' + bad.join('; ') : 'ok') + ' ATTACK\'S TOP STEPS ARE HEARD ON SHORT NOTES (Build 78): a rise too slow for the note stops short of the top, lower the slower it is, as on any ADSR' })()
