/* (Build 88 audit, FP-01) A DEAL THEN THE WAY BACK: what you had before the middle button dealt a new session is the row above slot 1 of PRESETS › USER. A on it brings every value a save holds, both sections,
   a machine's loop and the same notes back; A again goes forward; the row is no slot (slot 1 is still numbered 1 under it, no save changes), it only loads, and it is not there while there is nothing to bring back */
(async () => { const G = ARP.game, S = G.S, F = G.factory, P = ARP.gfx.Hi.prototype, t0 = P.text, c0 = P.clear, R0 = Math.random, bad = []; let cur = null, last = null, sd = 1;
  if (S.screen === 'boot') G.enterPlay(); const tap = k => { G.press(k); G.release(k) }, J = o => JSON.stringify(o), raf = () => new Promise(r => requestAnimationFrame(() => r())), frame = async () => { await raf(); await raf(); await raf(); return last || [] };
  const keep = G.capture(true), kp = {screen: S.screen, menuIdx: S.menuIdx, mlv: S.mlv, ctl: S.ctl, bank: S.bank, saveSel: S.saveSel, saveTop: S.saveTop, undo: S.undo, userLoaded: S.userLoaded, presetName: S.presetName}, was = S.playing, list = J(G.saves());
  const notes = () => { sd = 7; return J(G.simNotes(4).notes.map(n => [n.t, n.m, n.d])) }, whole = () => J(G.capture(true)), LIST = () => G.pageCtls('SAVES').findIndex(c => c.k === 'saves');
  const settle = async () => { let p = whole(); for (let q = 0; q < 30; q++) { await frame(); const n = whole(); if (n === p) return n; p = n } return p };   // a machine writes its loop in the frames after a load or a deal: the session is read once it stands still
  const toRow = () => { S.screen = 'menu'; S.menuIdx = G.menu.findIndex(m => m.k === 'SAVES'); S.mlv = 0; tap('a'); S.bank = 0; S.ctl = LIST(); S.saveSel = 0; tap('up'); return S.saveSel === -1 && S.ctl === LIST() };   // PRESETS › USER, slot 1, then ▲
  P.clear = function () { last = cur; cur = []; return c0.apply(this, arguments) }; P.text = function (s, x, y, o) { if (cur) cur.push({s: String(s), x, y}); return t0.apply(this, arguments) };
  Math.random = () => (sd = sd * 16807 % 2147483647) / 2147483647;   // the same deals and the same notes every run
  try { if (S.playing) { S.screen = 'play'; tap('select') }
    /* nothing to bring back: no row, ▲ from slot 1 goes to the titles as it always did */
    S.undo = null; if (toRow()) bad.push('a row stands above slot 1 with nothing to bring back');
    const mid = e => { const rows = F.map((f, i) => f.eng === e ? i : -1).filter(i => i >= 0); return rows[rows.length >> 1] }, tries = [[mid(0), 'BASS '], [mid(1), 'PADS, on its B section, '], [mid(2), 'LEAD ']]; let mach = -1;
    for (let i = 0; i < F.length && mach < 0; i++) { S.screen = 'play'; G.loadFactory(i); if (G.machOn()) mach = i } if (mach >= 0) tries.push([mach, 'a machine, ']); else bad.push('no FACTORY preset runs a machine: that part proves nothing now');
    let n = 0; for (const [i, kind] of tries) { const nm = kind + F[i].name + ': ';
      S.screen = 'play'; G.loadFactory(i); S.bpm = Math.min(200, S.bpm + 7); tap('r'); tap('r2'); if (/B section/.test(kind)) G.bridge.go();   // an edited session
      const a = await settle(), an = notes(); S.screen = 'play'; sd = 11 + n; tap('home'); const b = await settle(), bn = notes();
      if (b === a) { bad.push(nm + 'the deal changed nothing: this check proves nothing'); continue } if (!S.undo) { bad.push(nm + 'nothing was kept before the deal'); continue }
      if (!toRow()) { bad.push(nm + 'no row above slot 1 of PRESETS › USER after a deal'); continue }
      S.toastUntil = 0; const T = await frame(), y0 = 30 + 77.5, on = (t, y) => Math.abs(t.y - y) < 1 && t.x > 104 && t.x < 304;
      if (!T.some(t => on(t, y0) && !/^\d+$/.test(t.s))) bad.push(nm + 'the row is chosen and not drawn on the first line of the list'); if (T.some(t => on(t, y0) && /^\d+$/.test(t.s))) bad.push(nm + 'the row carries a slot number');
      if (!T.some(t => on(t, y0 + 10) && t.s === '1')) bad.push(nm + 'slot 1 is not numbered 1 on the line under the row');
      const h = ARP.hints()[0] || {s: ''}; if (/SAVE|DELETE|RENAME/.test(h.s) || !/ A /.test(h.s)) bad.push(nm + 'the bottom line on the row reads "' + h.s + '"'); if (h.cut) bad.push(nm + 'the bottom line on the row is cut');
      tap('x'); tap('x'); if (whole() !== b || S.naming || S.saveSel !== -1) bad.push(nm + 'X on the row changed something');
      tap('a'); if (whole() !== a) bad.push(nm + 'A on the row: the session is not the one from before the deal'); else if (notes() !== an) bad.push(nm + 'A on the row: every value is back and the notes differ'); else if (await settle() !== a) bad.push(nm + 'the session came back and did not stay as it was');
      if (/B section/.test(kind)) { G.bridge.go(); const k = S.key; G.bridge.go(); if (whole() !== a || S.key === k) bad.push(nm + 'the other section did not come back with it') }
      S.screen = 'menu'; tap('a'); if (whole() !== b || notes() !== bn) bad.push(nm + 'A again did not go forward to the dealt session'); tap('a'); if (whole() !== a) bad.push(nm + 'and A a third time did not come back');
      if (J(G.saves()) !== list) bad.push(nm + 'a save changed'); n++ }
    if (n < 3 && !bad.length) bad.push('only ' + n + ' sessions were tried')
  } catch (e) { bad.push('threw ' + String(e && e.message || e).slice(0, 160)) } finally { Math.random = R0; P.text = t0; P.clear = c0; G.loadPatch(keep); Object.assign(S, kp); if (S.screen === 'boot') S.screen = 'play'; if (S.playing !== was) { const x = S.screen; S.screen = 'play'; tap('select'); S.screen = x } }
  return (bad.length ? 'FAIL ' + bad.slice(0, 5).join(' · ') + (bad.length > 5 ? ' … ' + bad.length + ' in all' : '') + ' ·' : 'ok') + ' FP-01 a deal then the way back: the row above slot 1 of PRESETS › USER brings the session back whole (BASS, PADS on its B section, LEAD, a machine), A again goes forward, no slot number or save moves' })()
