/* (Build 88 audit, FP-01) RESET THEN THE WAY BACK: RESET took every setting home with no way back. What you had is kept as before a deal: the row above slot 1 of PRESETS › USER brings back
   every value a save holds (the dials of every sound, the drums, the bass, both sections) and the same notes. A LOAD of a preset or of a save keeps it the same way */
(async () => { const G = ARP.game, S = G.S, F = G.factory, R0 = Math.random, bad = []; let sd = 1; if (S.screen === 'boot') G.enterPlay(); const tap = k => { G.press(k); G.release(k) }, J = o => JSON.stringify(o);
  const keep = G.capture(true), kp = {screen: S.screen, menuIdx: S.menuIdx, mlv: S.mlv, ctl: S.ctl, bank: S.bank, facSel: S.facSel, saveSel: S.saveSel, saveTop: S.saveTop, undo: S.undo, userLoaded: S.userLoaded, presetName: S.presetName}, was = S.playing, list = J(G.saves());
  const notes = () => { sd = 7; return J(G.simNotes(4).notes.map(n => [n.t, n.m, n.d])) }, whole = () => J(G.capture(true)), LIST = () => G.pageCtls('SAVES').findIndex(c => c.k === 'saves');
  const open = k => { S.screen = 'menu'; S.menuIdx = G.menu.findIndex(m => m.k === k); S.mlv = 0; tap('a') }, toRow = () => { open('SAVES'); S.bank = 0; S.ctl = LIST(); S.saveSel = 0; tap('up'); return S.saveSel === -1 && S.ctl === LIST() };
  Math.random = () => (sd = sd * 16807 % 2147483647) / 2147483647;
  try { if (S.playing) { S.screen = 'play'; tap('select') }
    let n = 0; for (const e of [0, 1, 2]) { const rows = F.map((f, i) => f.eng === e ? i : -1).filter(i => i >= 0), i = rows[rows.length >> 1], nm = ['BASS', 'PADS', 'LEAD'][e] + ' ' + F[i].name + ': ';
      S.screen = 'play'; G.loadFactory(i); S.bpm = Math.min(200, S.bpm + 7); tap('r'); tap('r2'); S.drums = 2; const oe = (e + 1) % 3, dial = S.shape[oe][S.sound[oe]]; dial[0] = dial[0] === 9 ? 8 : 9; if (e === 2) G.bridge.go();   // edited: the tempo, the drums, a dial of a sound on another engine (on LEAD: standing on its B section)
      const a = whole(), an = notes(), d0 = J(S.shape[oe][S.sound[oe]]);
      /* RESET, by its own page: A opens it, A does it */
      open('RESET'); tap('a'); const b = whole(); if (b === a) { bad.push(nm + 'RESET changed nothing: this check proves nothing'); continue } if (!S.undo) { bad.push(nm + 'nothing was kept before RESET'); continue }
      if (!toRow()) { bad.push(nm + 'no row above slot 1 of PRESETS › USER after RESET'); continue }
      tap('a'); if (whole() !== a) bad.push(nm + 'A on the row: the session is not the one from before RESET'); else if (notes() !== an) bad.push(nm + 'A on the row: every value is back and the notes differ');
      if (J(S.shape[oe][S.sound[oe]]) !== d0) bad.push(nm + 'the dials of another sound did not come back'); if (e === 2) { G.bridge.go(); G.bridge.go(); if (whole() !== a) bad.push(nm + 'the other section did not come back with it') }
      /* a LOAD keeps what you had the same way: a FACTORY preset loaded over it, then the row */
      S.screen = 'menu'; open('SAVES'); S.bank = 1; S.ctl = LIST(); S.facSel = (i + 1) % F.length; tap('a'); if (whole() === a) { bad.push(nm + 'A LOAD on FACTORY changed nothing'); continue }
      if (!toRow()) bad.push(nm + 'no row above slot 1 after a LOAD'); else { tap('a'); if (whole() !== a || notes() !== an) bad.push(nm + 'after a LOAD the row did not bring the session back') }
      if (J(G.saves()) !== list) bad.push(nm + 'a save changed'); n++ }
    if (n < 3 && !bad.length) bad.push('only ' + n + ' of 3 engines were tried')
  } catch (e) { bad.push('threw ' + String(e && e.message || e).slice(0, 160)) } finally { Math.random = R0; G.loadPatch(keep); Object.assign(S, kp); if (S.screen === 'boot') S.screen = 'play'; if (S.playing !== was) { const x = S.screen; S.screen = 'play'; tap('select'); S.screen = x } }
  return (bad.length ? 'FAIL ' + bad.slice(0, 5).join(' · ') + (bad.length > 5 ? ' … ' + bad.length + ' in all' : '') + ' ·' : 'ok') + ' FP-01 RESET then the way back, and a LOAD then the way back: the row above slot 1 of PRESETS › USER brings the session back whole (BASS, PADS, LEAD on its B section)' })()
