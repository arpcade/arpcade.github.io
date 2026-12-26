(async () => { const G = ARP.game, S = G.S, au = G.au, AU = ARP.audio; let keep = null, fxp0 = null, wets0 = null; const R0 = Math.random; try { const bad = [], out = [];
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") WAVEFOLD at 100 moved a sound less than DISTORT at 10, from 5 to 50
     hardly at all, 7 to 8 was not heard, and past 40 the sound came back toward the plain one. Rendered through EXPORT on a BASS, a BEDS and a LEAD preset, every click from 0 to 14 and the
     neighbours further up: every click is heard from the one before (under -58 dB is as good as not), the sound moves further from the plain one with every click until nothing of it is left
     (0 dB: from there the folds have no likeness to the plain sound left to lose), 100 is further from it than DISTORT 10, and it stays near the plain sound's loudness */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); fxp0 = Object.assign({}, au.fxp); wets0 = Object.assign({}, au.wets);
  const off = () => { for (const id in au.wets) if (au.wets[id]) au.setWet(id, 0); for (const k in AU.FXP_DEF) if (au.fxp[k] !== AU.FXP_DEF[k]) au.setFx(k, AU.FXP_DEF[k]); for (const u in au.evo) au.setEvo(u, 0) };
  const file = async () => { let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; try { return await G.exportLoop() } finally { Math.random = R0 } };
  const apart = (a, b) => { let d = 0, q = 0; for (let c = 0; c < 2; c++) { const x = a.ch[c], y = b.ch[c], n = Math.min(x.length, y.length); for (let i = 0; i < n; i++) { d += (x[i] - y[i]) * (x[i] - y[i]); q += x[i] * x[i] + y[i] * y[i] } } return d ? 10 * Math.log10(2 * d / q) : -999 };
  const rms = a => { let e = 0, n = 0; for (const x of a.ch) { for (let i = 0; i < x.length; i++) e += x[i] * x[i]; n += x.length } return 10 * Math.log10(e / n + 1e-30) };
  const V = [...Array(15).keys(), 20, 21, 30, 31, 50, 51, 70, 71, 90, 91, 99, 100];   // (0 to 14 holds the old curve, the first three clicks, and the start of the new: a page renders it all)
  for (const nm of ['STREET CANON']) /* (one preset a page: three filled a tab with 5 GB) */ { const f = G.factory.find(x => x.name === nm); if (!f) { bad.push('no preset ' + nm); continue } G.applyFactory(f); S.plen = 1; S.line = ''; S.auto = false; S.drums = 0; S.exportBars = 0; off();
    const dry = await file(); au.setWet('dist', AU.fxToWet('dist', 10)); const d10 = apart(dry, await file()); off();
    const FD = {}, LV = []; let prev = null, pv = 0, worst = 999, top = -999, wv = '';   // (one render kept at a time: the tab holds every other guard's too)
    for (const v of V) { au.setWet('fold', AU.fxToWet('fold', v)); const r = await file(); FD[v] = apart(dry, r); if (v) LV.push(rms(r) - rms(dry));
      if (prev) { const a = pv, b = v, d = apart(prev, r); if (d < worst) { worst = d; wv = a + '>' + b } if (!(d > -58)) bad.push(nm + ': WAVEFOLD ' + a + ' to ' + b + ' is not heard (' + d.toFixed(1) + ' dB)');
        if (top < 0 && FD[b] < top - .3) bad.push(nm + ': WAVEFOLD ' + b + ' (' + FD[b].toFixed(1) + ' dB from the plain sound) is nearer to it than ' + a + ' and below (' + top.toFixed(1) + ')'); top = Math.max(top, FD[b]) } prev = r; pv = v }
    const far = v => FD[v];
    if (!(far(100) > d10)) bad.push(nm + ': WAVEFOLD 100 (' + far(100).toFixed(1) + ' dB from the plain sound) moves it less than DISTORT 10 (' + d10.toFixed(1) + ')');
    const lo = Math.min(...LV), hi = Math.max(...LV); if (!(hi < 4 && lo > -6)) bad.push(nm + ': WAVEFOLD leaves the loudness of the plain sound (' + lo.toFixed(1) + ' to +' + hi.toFixed(1) + ' dB)');
    out.push(nm + ': 1 ' + far(1).toFixed(0) + ', 3 ' + far(3).toFixed(0) + ', 50 ' + far(50).toFixed(0) + ', 100 ' + far(100).toFixed(0) + ' dB from plain (DISTORT 10: ' + d10.toFixed(0) + '), the nearest click ' + wv + ' ' + worst.toFixed(0) + ' dB, loudness ' + lo.toFixed(1) + '/+' + hi.toFixed(1)) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 WAVEFOLD bites more on every click (' + out.join(' · ') + ')' + (bad.length ? ' — ' + bad.slice(0, 8).join(' · ') : '')
} catch (e) { return 'FAIL B78 fold-bite threw: ' + String(e && e.message || e).slice(0, 200) } finally { Math.random = R0; if (wets0) for (const id in au.wets) if (au.wets[id] !== wets0[id]) au.setWet(id, wets0[id]); if (fxp0) for (const k in fxp0) au.setFx(k, fxp0[k]); if (keep) G.loadPatch(keep) } })()
