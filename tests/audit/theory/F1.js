(async () => { try { return await ((async () => { const G = ARP.game, S = G.S, T = ARP.theory, P = ARP.gfx.Hi.prototype, t0 = P.text, bad = []; let seen = [];
  P.text = function (s) { seen.push(String(s)); return t0.apply(this, arguments) };
  const frames = async () => { seen = []; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); return seen.slice() };
  G.enterPlay(); if (S.playing) G.press('select'); const keep = G.capture(), scr = [S.screen, S.menuIdx, S.mlv, S.ctl, S.bank, S.saveSel], K = 'arpcade.saves.v1', ls = localStorage.getItem(K);
  try { S.src = 0; S.key = 0; S.mode = 0; const ps = T.progsFor(0), i = ps.findIndex(p => p.name === 'SALT AIR'); S.progIdx = i; S.slots = T.buildProgression(0, ps[i]); S.orders = S.slots.map(() => []); S.progSig = JSON.stringify(S.slots); S.slot = 0;
    S.screen = 'menu'; S.menuIdx = G.menu.findIndex(m => m.k === 'CHORDS'); S.mlv = 1; S.ctl = 0; let tx = await frames();
    if (!tx.includes('D6/9')) bad.push('the CHANGES card of SALT AIR in C does not read D6/9'); if (tx.includes('D6')) bad.push('a CHANGES card reads D6 for the chord D6/9');
    S.key = 0; S.mode = 1; const pm = T.progsFor(1), j = pm.findIndex(p => p.name === 'NOIR THREAD'); S.progIdx = j; S.slots = T.buildProgression(0, pm[j]); S.orders = S.slots.map(() => []); S.progSig = JSON.stringify(S.slots); tx = await frames();
    if (!tx.includes('Cm6/9') || tx.includes('Cm6')) bad.push('the CHANGES card of NOIR THREAD in C minor does not read Cm6/9');
    for (const p of T.PROGRESSIONS) for (let k = 0; k < 12; k++) T.buildProgression(k, p).forEach((c, n) => { const ctx = {key: k, mode: p.mode}, nm = T.nameChord(c, ctx); if (T.chordBase(c, ctx) !== nm.rootName + p.chords[n][1]) bad.push(p.name + ' in ' + T.keyName(k, p.mode) + ': card ' + T.chordBase(c, ctx)) });
    if (T.noBass('D6/9') !== 'D6/9' || T.noBass('C6/9/E') !== 'C6/9' || T.noBass('E/G♯') !== 'E') bad.push('noBass');
    const sv = G.saves(), slot = sv.findIndex(x => !x); if (slot >= 0) { S.key = 0; S.mode = 0; S.progIdx = i; S.slots = T.buildProgression(0, ps[i]); S.orders = S.slots.map(() => []); S.progSig = JSON.stringify(S.slots);
      S.bank = 0; S.menuIdx = G.menu.findIndex(m => m.k === 'SAVES'); S.mlv = 2; S.ctl = 0; S.saveSel = slot; G.press('a'); G.release('a'); if (S.naming) { G.press('b'); G.release('b') } tx = await frames();
      if (!tx.some(s => s.includes('D6/9'))) bad.push('the USER preset card does not show D6/9 (' + tx.filter(s => /BPM/.test(s)).join(' | ') + ')'); sv[slot] = null; if (ls == null) localStorage.removeItem(K); else localStorage.setItem(K, ls) } }
  finally { P.text = t0; G.loadPatch(keep); [S.screen, S.menuIdx, S.mlv, S.ctl, S.bank, S.saveSel] = scr }
  return (bad.length ? 'FAIL ' + bad.slice(0, 4).join('; ') : 'ok') + ' a 6/9 chord is written whole on the CHANGES cards and the USER preset card (55 progressions × 12 keys)' })()) } catch (e) { return 'FAIL threw: ' + (e && e.message || e) } })()
