(() => { try { const AU = ARP.audio, bad = [], rep = [], K = Object.keys(AU.KINDS);
  /* (Build 78, a ratchet) EVOLUTION is drawn from the bar's number and the step alone: at 90, 120 and 150 BPM every kind plays the same movement on the same steps of the same bars, and every
     shaping dial the same values on the same beats. The audio graph's own maths, no sound */
  const take = (bpm, e) => { const a = new AU.Audio(), len = 240 / bpm, o = []; for (const u of K) a.evo[u] = e; for (let b = 0; b < 16; b++) { const P = {t0: b * len, len, unit: len / 16, pulse: len / 8, swing: false, tick: len / 16, no: b}; a.plans = [P]; a.plan = P;
      for (let i = 0; i < 16; i++) { const t = P.t0 + i * len / 16 + 1e-4 * len; o.push(K.map(u => a.evoRow(u, P, t).join()).join(';')); o.push(Object.keys(AU.FXP_DEF).map(k => a.dlAt(k, t).toFixed(6)).join()) } } return o.join('|') };
  for (const e of [10, 40, 70, 100]) { const r = [90, 120, 150].map(b => take(b, e)); if (r[0] !== r[1] || r[1] !== r[2]) bad.push('at ' + e + ' the movement changes with the tempo'); else rep.push(e + ' the same at 90, 120 and 150') }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 EVOLUTION moves the same at every tempo: ' + rep.join(' · ') + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B78 EVO-TEMPO threw: ' + String(e && e.message || e).slice(0, 200) } })()
