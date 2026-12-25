(async () => { try { const G = ARP.game, S = G.S, T = ARP.theory, RA = ARP.arp, tap = k => { G.press(k); G.release(k) }, keep = G.capture(); if (S.screen === 'boot') G.enterPlay(); if (S.playing) tap('select');
  /* (Build 78) AUTO on: a DRONE, or a PAD slower than its chords, holds its note on under the chords that follow. Where that root sits a half step under a note of a chord it is held under, it holds the key's home note
     instead (ii V i: D under C minor for half the bars); a root that rubs under none of the chords it is held under is kept (i iv v i, ROYAL ROAD: as before), so PAD never becomes the DRONE where it was not,
     and a move the home note would leave on the note it holds still moves */
  const bad = [], pc = m => ((m % 12) + 12) % 12, NM = ['CHORDS', '1 BAR', '2 BARS', '4 BARS', '8 BARS', '16 BARS']; let rubs = 0, still = 0, home = 0, sets = 0;
  try { G.applyFactory(G.factory.find(f => f.eng === 2)); if (S.playing) tap('select'); Object.assign(S, {src: 0, user: false, pattern: 0, rate: 1, auto: true});
    const L = G.bass.lanes(), mul = RA.RATES[S.rate].mul, perBar = Math.round(L.grid / mul);
    const play = (bass, bmv, bars) => { Object.assign(S, {bass, bmv}); let st = null, cb = 0, held = -1; const o = []; S.slot = 0;
      for (let n = 0; n < bars * perBar; n++) { if (n && n % perBar === 0 && ++cb >= G.barsOf(S.slot)) { cb = 0; S.slot = (S.slot + 1) % S.slots.length } const was = st; st = G.bass.step(n, n * .1, L, mul, perBar, .1, st, () => true, m => { held = m }, G.barsOf(S.slot) - cb);
        if (bass === 1 && was && st.mb !== was.mb && st.m === was.m && (st.hs || was.hs)) still++;
        if (n % perBar === perBar - 1) { o.push(held); const cp = new Set(S.slots[S.slot].map(pc)); if (cp.has(pc(held + 1)) && !cp.has(pc(held))) { rubs++; if (bad.length < 3) bad.push((bass === 3 ? 'DRONE' : 'PAD ' + NM[bmv]) + ' bar ' + o.length + ' holds ' + held + ' under ' + S.slots[S.slot].join(' ')) } } }
      return o.join(' ') };
    const at = (mode, name, key, bars) => { const p = T.progsFor(mode).find(q => q.name === name); Object.assign(S, {mode, key, slot: 0}); S.slots = T.buildProgression(key, p); S.orders = S.slots.map(() => []); S.cbars = S.slots.map((_, i) => bars === 'own' ? (p.bars ? p.bars[i] : p.rate) : bars); return p };
    for (const mode of [0, 1]) for (const p0 of T.progsFor(mode)) for (const bars of ['own', 1, 2, 4]) for (const key of [0, 2, 5, 9]) { const p = at(mode, p0.name, key, bars), d = play(3, 0, 96);
      if (p.name === 'ii V i' && pc(+d.split(' ')[0]) === key) home++;
      const roots = new Set(S.slots.map((c, i) => { S.slot = i; return pc(G.bass.chord().root) })); S.slot = 0;
      for (const bmv of [0, 1, 2, 3, 4, 5]) { sets++; if (play(1, bmv, 96) === d && roots.size > 1 && bad.length < 6) bad.push(p.name + ' in ' + key + (mode ? 'm' : '') + ' at ' + bars + ' a chord: PAD ' + NM[bmv] + ' plays what DRONE plays') } }
    if (rubs) bad.unshift(rubs + ' bars hold a note a half step under the chord'); if (still) bad.push(still + ' moves the home note left on the note held'); if (home < 4) bad.push('ii V i: DRONE holds the home note in ' + home + ' of 4 keys');
    /* the reviewer's cases: nothing rubs there, so nothing changes (i iv v i PAD 2 BARS: C G, not the DRONE's C; ROYAL ROAD: F E, not F C; ii V i PAD 2 BARS: D C) */
    for (const [mode, name, bars, bmv, want] of [[1, 'i iv v i', 'own', 2, '36 36 31 31 36 36 31 31'], [0, 'ROYAL ROAD', 'own', 2, '41 41 40 40 41 41 40 40'], [1, 'ii V i', 'own', 2, '38 38 36 36 38 38 36 36']]) { at(mode, name, 0, bars); const got = play(1, bmv, 8); if (got !== want) bad.push(name + ' PAD ' + NM[bmv] + ' plays ' + got + ', not ' + want) }
  } finally { G.loadPatch(keep) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 a DRONE or a slow PAD holds the home note only where its root would rub under a chord it is held under (' + sets + ' PAD settings against DRONE)' + (bad.length ? ': ' + bad.slice(0, 6).join(' · ') : '')
} catch (e) { return 'FAIL B78 held-home-rub threw: ' + String(e && e.stack || e).slice(0, 260) } })()
