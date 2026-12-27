(async () => { try { return await ((async () => { const G = ARP.game, S = G.S, T = ARP.theory, P = ARP.gfx.Hi.prototype, t0 = P.text, bad = [], J = JSON.stringify; let seen = [];
  /* (Build 69) the progressions trimmed to the bones: every preset names a kept one; anything saved under a removed name loads the kept one it maps to; CHANGES draws the shorter lists whole */
  P.text = function (s) { seen.push(String(s)); return t0.apply(this, arguments) };
  const frames = async () => { seen = []; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); return seen.slice() };
  G.enterPlay(); if (S.playing) G.press('select'); const keep = G.capture(), own0 = S.ownChords, scr = [S.screen, S.menuIdx, S.mlv, S.ctl], kept = (m, n) => T.progsFor(m).some(p => p.name === n), at = (m, n) => T.progsFor(m).findIndex(p => p.name === n);
  try {
    for (const f of G.factory) for (const [m, n] of [[0, f.maj], [1, f.min]]) if (!kept(m, n)) bad.push('FACTORY ' + f.name + ' names ' + n);
    for (const row of ARP.testsApi.tests()) for (const t of row) for (const [m, n] of [[0, t.maj], [1, t.min]]) if (!kept(m, n)) bad.push('TEST ' + t.name + ' names ' + n);
    /* a save made on a removed progression, its chords as that progression wrote them (F minor, i9 and VImaj7♯11): the kept one it maps to, in F minor */
    const QI = s => T.QUALITIES.findIndex(q => q.sym === s), old = [T.buildChord(5, QI('m9')), T.buildChord(1, QI('maj7♯11'))], lv = T.progsFor(1)[at(1, 'i VI III VII')];
    G.loadPatch(Object.assign({}, keep, {key: 5, mode: 1, progName: 'PALE HARBOR', slots: old, orders: [[], []], progSig: J(old), slot: 1, cbars: [2, 2], auto: true, src: 0}));
    if (S.progIdx !== at(1, 'i VI III VII') || J(S.slots) !== J(T.buildProgression(5, lv)) || S.progSig !== J(S.slots)) bad.push('a save on PALE HARBOR loaded ' + S.progIdx + ': ' + S.slots.map(c => T.nameChord(c, {key: 5, mode: 1}).name).join(' '));
    if (S.cbars.join() !== '1,1,1,1' || S.slot !== 1 || !S.auto) bad.push('a save on PALE HARBOR came back with bars ' + S.cbars + ', chord ' + S.slot + ', AUTO ' + S.auto);
    /* a renamed one (the same chords): nothing rebuilt, the save's own bars stay */
    const pop = T.progsFor(0)[at(0, 'I V vi IV')], pc = T.buildProgression(2, pop);
    G.loadPatch(Object.assign({}, keep, {key: 2, mode: 0, progName: 'POP', slots: pc, orders: pc.map(() => []), progSig: J(pc), cbars: [2, 1, 1, 4], auto: true, slot: 0, src: 0}));
    if (S.progIdx !== at(0, 'I V vi IV') || S.cbars.join() !== '2,1,1,4') bad.push('a save on POP loaded ' + S.progIdx + ' with bars ' + S.cbars);
    /* a save from before progressions were kept by name: its place in the list of the time (the ninth minor one was DEEP) */
    G.loadPatch(Object.assign({}, keep, {key: 9, mode: 1, progName: undefined, progIdx: 8}));
    if (S.progIdx !== at(1, 'DORIAN VAMP')) bad.push('a save at the old place of DEEP loaded ' + S.progIdx);
    /* a FACTORY edit kept under removed names reads the kept ones, and its recipe says so */
    const f0 = G.factory.find(f => f.name === 'MIDNIGHT SEQUENCE'), n0 = f0.name, w0 = [f0.maj, f0.min];
    ARP.factoryEditsMerge({[n0]: Object.assign(JSON.parse(J(f0)), {maj: 'SALT AIR', min: 'PALE HARBOR', at: '2999-01-01T00:00:00.000Z', sv: 2})});
    if (f0.maj !== 'Imaj7 IVmaj7' || f0.min !== 'i VI III VII') bad.push('a FACTORY edit naming SALT AIR / PALE HARBOR reads ' + f0.maj + ' / ' + f0.min);
    { const ls = G.recipeLines(G.factory.indexOf(f0)).filter(l => l[0] === 'CHORDS').map(l => l[1]);   /* (Build 72) two lines: the preset's own key, then its progression */
      if (ls.length !== 2 || ls[0] !== T.keyName(f0.key, f0.mode) || ls[1] !== (f0.mode ? f0.min : f0.maj) || !kept(f0.mode, ls[1])) bad.push('the recipe lines read ' + ls.join(' / ')) }
    ARP.factoryRevert(n0); if (f0.maj !== w0[0] || f0.min !== w0[1]) bad.push('the FACTORY edit did not revert');
    /* CHANGES: each progression of each list drawn by name with every chord's card; the twelve-bar forms set each chord's bars */
    S.screen = 'menu'; S.menuIdx = G.menu.findIndex(m => m.k === 'CHORDS'); S.mlv = 1; S.ctl = 0; S.src = 0; S.key = 0;
    const pick = G.ctls('CHORDS').find(c => c.n === 'PROGRESSION');
    for (const mode of [0, 1]) { S.mode = mode; const ps = T.progsFor(mode); if (!pick || pick.count() !== ps.length + 1) { bad.push('the PROGRESSION list counts ' + (pick && pick.count())); break }
      for (let i = 0; i < ps.length; i++) { pick.put(i + 1); const tx = await frames(), p = ps[i], cards = S.slots.map(c => T.chordBase(c, {key: 0, mode}));
        if (!tx.includes(p.name)) bad.push(p.name + ' is not drawn on CHANGES'); const miss = cards.filter(c => !tx.includes(c)); if (miss.length) bad.push(p.name + ': no card for ' + miss.join(' '));
        if (S.slots.length !== p.chords.length || S.cbars.join() !== (p.bars || p.chords.map(() => p.rate)).join()) bad.push(p.name + ' put ' + S.slots.length + ' chords, bars ' + S.cbars) } } }
  finally { P.text = t0; G.loadPatch(keep); S.ownChords = own0; [S.screen, S.menuIdx, S.mlv, S.ctl] = scr }
  return (bad.length ? 'FAIL ' + bad.slice(0, 6).join('; ') : 'ok') + ' the ' + T.PROGRESSIONS.length + ' progressions: every FACTORY preset and TEST names a kept one; a save, an old place and a FACTORY edit under a removed name load the kept one it maps to (a renamed one keeps its bars); CHANGES draws each whole, the twelve-bar forms set their bars' })()) } catch (e) { return 'FAIL threw: ' + (e && e.message || e) } })()
