(async () => { const G = ARP.game, S = G.S, F = G.factory, bad = [], J = JSON.stringify, keep = G.capture(), key0 = S.key, mode0 = S.mode, eb0 = S.exportBars, R0 = Math.random;
  /* (Build 78, Zac 12-25: "Saves move onto the new scale and sound exactly as now") ATTACK turned high on a note too short for it now stops short of the top, as on any
     ADSR, so each of its top clicks is heard. Anything kept before Build 78 (no dial78sound) still rises the whole note to the top, as it was heard then: a USER save or
     your settings and a FACTORY edit alike (STITCHWORK at ATTACK 9 played 9.8 dB quieter), until an ATTACK is turned. A save of either kind comes back as it was kept */
  let seed = 1; const prng = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 };
  const f = F.find(x => x.name === 'STITCHWORK'); if (!f) return 'FAIL set-up: no STITCHWORK';
  const take = async () => { S.key = 2; S.mode = 0; S.slot = 0; S.exportBars = 2; seed = 7; Math.random = prng; try { return (await ARP.testsApi.renderLoop()).ch } finally { Math.random = R0 } };
  const diff = (a, b) => { let q = 0, t = 0; for (let c = 0; c < 2; c++) for (let i = 0; i < Math.min(a[c].length, b[c].length); i++) { const d = a[c][i] - b[c][i]; q += d * d; t += a[c][i] * a[c][i] + b[c][i] * b[c][i] } return q === 0 ? -999 : 10 * Math.log10(2 * q / t) };
  const rms = a => { let q = 0; for (let c = 0; c < 2; c++) for (let i = 0; i < a[c].length; i++) q += a[c][i] * a[c][i]; return 10 * Math.log10(q / (2 * a[0].length) + 1e-12) };
  const at = (v, mark) => { G.applyFactory(f); const p = JSON.parse(J(G.capture())); p.shape[p.engine][p.sound[p.engine]][2] = v; p.bass = 0; /* (Build 79) STITCHWORK has a bass under it: its line alone is compared */ if (mark) p.dial78sound = true; else delete p.dial78sound; return p };
  const k0 = ARP.factoryEdits()[f.name], st0 = (() => { try { return localStorage.getItem('arpcade.factory.edits.v1') } catch (e) { return null } })();
  try {
    /* a save kept before Build 78, and the same one kept by Build 78 */
    G.loadPatch(at(9, false)); const old9 = await take(); const back = JSON.parse(J(G.capture())); G.loadPatch(back); const old9b = await take();
    G.loadPatch(at(9, true)); const new9 = await take();
    if (!(rms(old9) - rms(new9) > 3)) bad.push('a save kept before Build 78 at ATTACK 9 plays as the new rise (' + (rms(old9) - rms(new9)).toFixed(1) + ' dB louder, it rises to the top)');
    if (diff(old9, old9b) !== -999) bad.push('kept again and read back, it changed (' + diff(old9, old9b).toFixed(1) + ' dB)');
    /* a FACTORY edit kept before Build 78 (at the preset's own level, so that ATTACK alone is compared) */
    { const sh = (f.shape || [5, 5, 5, 5]).slice(); sh[2] = 9; ARP.factoryEditsMerge({[f.name]: {at: '9999-guard', sv: 2, st: keep.st, eng: f.eng, snd: f.snd, lvl78: f.lvl78, bass: 0, shape: sh}}) }
    G.applyFactory(F.find(x => x.name === f.name)); const ed9 = await take();
    if (diff(ed9, old9) > -60) bad.push('a FACTORY edit kept before Build 78 at ATTACK 9 does not play as kept (' + diff(ed9, old9).toFixed(1) + ' dB from the old save)');
    { const c = G.ctls('SOUND').find(x => x.n === 'ATTACK'); c.step(1); c.step(-1); const tb = await take(); if (!(diff(tb, new9) === -999)) bad.push('ATTACK turned there and back on it is not on the new rise (' + diff(tb, new9).toFixed(1) + ' dB from it)') }
    ARP.factoryRevert(f.name); if (k0) ARP.factoryEditsMerge({[f.name]: k0});
    /* the new rise: every click heard at the top of the dial */
    const R = []; for (const v of [8, 8.5, 9, 9.5, 10]) { G.loadPatch(at(v, true)); R.push(await take()) }
    for (let i = 1; i < R.length; i++) { const d = diff(R[i - 1], R[i]); if (!(d > -45)) bad.push('kept by Build 78, ATTACK ' + (7.5 + i / 2) + ' to ' + (8 + i / 2) + ' on STITCHWORK ' + d.toFixed(1) + ' dB') }
  } finally { Math.random = R0; G.loadPatch(keep); S.key = key0; S.mode = mode0; S.exportBars = eb0; try { if (st0 === null) localStorage.removeItem('arpcade.factory.edits.v1'); else localStorage.setItem('arpcade.factory.edits.v1', st0) } catch (e) {} }
  return (bad.length ? 'FAIL ' + bad.join('; ') : 'ok') + ' A SAVE KEPT BEFORE BUILD 78 RISES AS IT DID (Build 78): its ATTACK reaches the top of a short note as then, a USER save and a FACTORY edit alike, until ATTACK is turned; kept by Build 78 a rise too slow for its note stops short, every top click heard' })()
