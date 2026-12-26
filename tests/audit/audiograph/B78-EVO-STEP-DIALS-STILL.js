(() => { try { const AU = ARP.audio, bad = [], rep = [], BARS = 64, ST = ['wspd', 'mspd', 'slice', 'every', 'etime', 'vpre'];
  /* (Build 78, Zac 12-25: "10 should be very subtle") the stepped dials (WAH and MOTION SPEED, SLICE, EVERY, ECHO TIME, PRE-DELAY) jumped a step on one bar in seven even at 10. Now they keep
     still up to 20, move only on a phrase's last bar (the turnaround) up to 60 and on any bar above, and ECHO TIME only goes to its musical neighbours. The audio graph's own maths, no sound */
  const a = new AU.Audio(), tr = (k, e, v) => { for (const q in a.evo) a.evo[q] = 0; a.evo[AU.KIND[k]] = e; a.fxp[k] = v; const o = []; for (let b = 0; b < BARS; b++) { const P = {t0: b * 2, len: 2, unit: .125, pulse: .25, swing: false, tick: .125, no: b}; a.plans = [P]; a.plan = P; o.push(a.dlAt(k, b * 2 + .5)) } a.fxp[k] = AU.FXP_DEF[k]; return o };
  for (const k of ST) { const v = AU.FXP_DEF[k]; for (let e = 1; e <= 15; e++) { const t = tr(k, e, v); if (t.some(x => x !== v)) { bad.push(k + ' moves at ' + e); break } }
    for (const e of [30, 50]) { const t = tr(k, e, v), off = t.map((x, b) => x !== v && b % 4 !== 3 ? b : -1).filter(b => b >= 0); if (off.length) bad.push(k + ' at ' + e + ' moves on bar ' + off.slice(0, 3).join(', ') + ' (not a turnaround)'); if (e === 50 && !t.some(x => x !== v)) bad.push(k + ' at ' + e + ' never moves') }
    { const t = tr(k, 90, v); if (!t.some((x, b) => x !== v && b % 4 !== 3)) bad.push(k + ' at 90 moves on turnarounds alone') } }
  for (let v = 0; v <= 4; v++) { const t = tr('etime', 100, v), far = t.filter(x => Math.abs(x - v) > (v === 2 ? 1 : 1)); if (far.length) bad.push('ECHO TIME from ' + v + ' goes to ' + far[0]) }
  rep.push('every stepped dial still from 1 to 15, turnarounds only at 30 and 50, any bar at 90, ECHO TIME to its neighbours');
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 EVOLUTION keeps the stepped dials still at the bottom: ' + rep.join(' · ') + (bad.length ? ' — ' + bad.slice(0, 8).join(' · ') : '')
} catch (e) { return 'FAIL B78 EVO-STEP-DIALS-STILL threw: ' + String(e && e.message || e).slice(0, 200) } })()
