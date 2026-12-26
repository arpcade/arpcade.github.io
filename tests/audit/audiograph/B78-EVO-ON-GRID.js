(() => { try { const AU = ARP.audio, bad = [], rep = [], K = AU.KINDS, BARS = 64;
  /* (Build 78, Zac 12-25: "Make sure that it matches the rhythm of the arpeggio") EVOLUTION's shaping dials swung on waves of 3.2, 4.9 and 6.4 bars that never met a bar line or a phrase.
     Now every smooth dial goes round once every 8, 4, 2 or 1 bars (by the knob) on the master grid, starting where the round of 64 bars starts, and every gesture starts again on a
     phrase line: at 10 (the breath alone) each phrase begins with nothing added and peaks in its third bar. The audio graph's own maths, a bar of 16 steps, no sound */
  const a = new AU.Audio(), plan = (b, len) => { const P = {t0: b * len, len, unit: len / 16, pulse: len / 8, swing: false, tick: len / 16, no: b}; a.plans = [P]; a.plan = P; return P };
  const SMOOTH = Object.keys(AU.FXP_DEF).filter(k => !['wspd', 'mspd', 'slice', 'every', 'etime', 'vpre'].includes(k));
  for (const e of [10, 30, 60, 90]) { const per = Math.max([8, 4, 2, 1][Math.min(3, Math.floor(e / 25))], e > 75 ? 2 : 1), moved = [];   /* (from 75 an eighth-note wobble comes round every two bars) */ for (const k of SMOOTH) { const u = AU.KIND[k]; for (const q in a.evo) a.evo[q] = 0; a.evo[u] = e; const tr = [];
      for (let b = 0; b < BARS; b++) { plan(b, 2); for (let j = 0; j < 8; j++) tr.push(a.dlAt(k, b * 2 + j * .25 + 2e-4)) }
      let off = 0; for (let i = 0; i + per * 8 < tr.length; i++) if (Math.abs(tr[i] - tr[i + per * 8]) > 1e-9) off++; if (off) bad.push(k + ' at ' + e + ' does not come round every ' + per + (per > 1 ? ' bars' : ' bar') + ' (' + off + ' points)');
      if (Math.max(...tr) - Math.min(...tr) < .05) bad.push(k + ' at ' + e + ' does not move'); moved.push(k) } rep.push(e + ': ' + moved.length + ' dials every ' + per) }
  for (const u in K) { for (const q in a.evo) a.evo[q] = 0; a.evo[u] = 10; a.evoC = null; let worst = 0, late = 0;
    for (let p = 0; p < BARS / 4; p++) { const tr = []; for (let b = 0; b < 4; b++) { const P = plan(p * 4 + b, 2); for (let i = 0; i < 16; i++) tr.push(Math.max(...a.evoRow(u, P, P.t0 + i * P.len / 16 + 1e-3).map(Math.abs))) }
      const mx = Math.max(...tr), at = tr.indexOf(mx); if (mx > 0) { worst = Math.max(worst, tr[0] / mx); if (at < 28 || at > 36) late++ } }
    if (worst > .05) bad.push(u + ' at 10: a phrase begins with ' + (100 * worst).toFixed(0) + '% of its peak'); if (late) bad.push(u + ' at 10: ' + late + ' phrases peak away from bar 3\'s downbeat'); rep.push(u + ' phrase starts at ' + (100 * worst).toFixed(1) + '% of its peak') }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 EVOLUTION is on the grid (dials round every 8/4/2/1 bars, gestures start on phrase lines): ' + rep.join(' · ') + (bad.length ? ' — ' + bad.slice(0, 8).join(' · ') : '')
} catch (e) { return 'FAIL B78 EVO-ON-GRID threw: ' + String(e && e.message || e).slice(0, 200) } })()
