(async () => { const G = ARP.game, S = G.S, au = G.au, AU = ARP.audio; let keep = null, fxp0 = null, wets0 = null; const R0 = Math.random; try { const bad = [], out = [];
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning") the top half of the two TONE dials on the new effects: DRIVE's TONE did nothing from
     6 to 10 on TUBE, REVERB's TONE stopped at 7 on SPRING and at 9 on SHIMMER and BLOOM. Each step above 5, rendered through EXPORT with only that effect up: a step under -58 dB is
     as good as not heard. Below 5 nothing moved, and at 5 (where every preset sits) the sound is as it was */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); fxp0 = Object.assign({}, au.fxp); wets0 = Object.assign({}, au.wets);
  G.applyFactory(G.factory.find(f => f.name === 'ROOFTOP PIANO') || G.factory.find(f => f.name === 'MIDNIGHT SEQUENCE')); S.plen = 1; S.line = ''; S.auto = false; S.drums = 0; S.exportBars = 0;
  const off = () => { for (const id in au.wets) if (au.wets[id]) au.setWet(id, 0); for (const k in AU.FXP_DEF) if (au.fxp[k] !== AU.FXP_DEF[k]) au.setFx(k, AU.FXP_DEF[k]); for (const u in au.evo) au.setEvo(u, 0) };
  const file = async () => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; try { return await G.exportLoop() } finally { Math.random = R0 } };
  const apart = (a, b) => { let d = 0, q = 0; for (let c = 0; c < 2; c++) { const x = a.ch[c], y = b.ch[c], n = Math.min(x.length, y.length); for (let i = 0; i < n; i++) { d += (x[i] - y[i]) * (x[i] - y[i]); q += x[i] * x[i] + y[i] * y[i] } } return d ? 10 * Math.log10(2 * d / q) : -999 };
  for (const [nm, id, dial, k] of [['TUBE 14', 'tube', 14, 'dtone'], ['TUBE 50', 'tube', 50, 'dtone'], ['SPRING 50', 'sprng', 50, 'vtone'], ['SHIMMER 50', 'shim', 50, 'vtone'], ['BLOOM 50', 'bloom', 50, 'vtone'], ['REVERB 50', 'verb', 50, 'vtone']]) {
    off(); au.setWet(id, AU.fxToWet(id, dial)); const R = []; for (let v = 5; v <= 10; v++) { au.setFx(k, v); R.push(await file()) } const st = [];
    for (let v = 5; v < 10; v++) { const d = apart(R[v - 5], R[v - 4]); st.push(d.toFixed(0)); if (!(d > -58)) bad.push(nm + ': TONE ' + v + ' to ' + (v + 1) + ' is not heard (' + d.toFixed(1) + ' dB)') }
    out.push(nm + ' ' + st.join('/')) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 every TONE step above 5 is heard on the new effects (dB a step, 5>6 … 9>10: ' + out.join(' · ') + ')' + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B78 tone-top threw: ' + String(e && e.message || e).slice(0, 200) } finally { Math.random = R0; if (wets0) for (const id in au.wets) if (au.wets[id] !== wets0[id]) au.setWet(id, wets0[id]); if (fxp0) for (const k in fxp0) au.setFx(k, fxp0[k]); if (keep) G.loadPatch(keep) } })()
