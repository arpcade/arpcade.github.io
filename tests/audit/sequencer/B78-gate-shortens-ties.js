(() => { const G = ARP.game, S = G.S; let keep = null; try {
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning") below a machine's HOME, COMPLEXITY keeps the bar's strongest notes and
     rings each on to the next one kept; GATE now sets the length of those held notes as of every other note, so every notch from 0 to 10 plays other note lengths (the whole dial
     was one sound on FULL CIRCLE at COMPLEXITY 2, STREET CANON at 1, MIDNIGHT SEQUENCE at 2, COPPER COIL at 1, LOCKED ORBIT at 1: the tie was longer than any GATE). A save kept
     before Build 78 off GATE 5 keeps its full ties until GATE is turned, and the first turn away from 5 is heard (toward 5, a bar of held notes alone already rang as at 5);
     one kept since keeps what it had */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); const bad = []; let n = 0;
  const sig = () => { G.mach.state().key = ''; return G.simNotes(8).notes.filter(q => !q.g).map(q => q.k + ':' + q.m + ':' + Math.round(q.d * 1000)).join(',') }, gc = G.ctls('PATTERN').find(q => q.n === 'GATE');
  for (const [name, cx] of [['FULL CIRCLE', 2], ['STREET CANON', 1], ['MIDNIGHT SEQUENCE', 2], ['COPPER COIL', 1], ['LOCKED ORBIT', 1]]) { const f = G.factory.find(x => x.name === name); if (!f) return 'FAIL B78 GATE: no preset ' + name; G.applyFactory(f); S.cx = cx;
    const g0 = S.gate, sg = []; for (let g = 0; g <= 10; g++) { gc.put(g); sg.push(sig()) } n++; const same = []; for (let g = 0; g < 10; g++) if (sg[g] === sg[g + 1]) same.push(g + '=' + (g + 1)); if (same.length) bad.push(name + ' CX' + cx + ' ' + same.join(' '));
    if (g0 !== 5) { G.applyFactory(f); S.cx = cx; const p = G.capture(); delete p.dial78rhythm; delete p.gtLock; G.loadPatch(p); const kept = S.gtLock === true && S.gate === g0, s0 = sig(); const g1 = g0 < 5 ? (g0 ? g0 - 1 : 1) : g0 < 10 ? g0 + 1 : 9; gc.put(g1); const s1 = sig(), q = G.capture(); G.loadPatch(q);
      if (!kept || s1 === s0 || S.gtLock || S.gate !== g1) bad.push(name + ' kept at GATE ' + g0 + ': ' + (!kept ? 'not kept on its full ties' : s1 === s0 ? 'the first turn is not heard' : 'saved again as ' + S.gate + (S.gtLock ? ' with full ties' : ''))) } }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 GATE sets the length of the notes COMPLEXITY holds below HOME: ' + n + ' presets, GATE 0 to 10' + (bad.length ? ' — ' + bad.join(' · ') : ', every notch other note lengths, a kept save on its full ties until turned')
} catch (e) { return 'FAIL B78 GATE threw: ' + String(e && e.message || e).slice(0, 160) } finally { if (keep) G.loadPatch(keep) } })()
