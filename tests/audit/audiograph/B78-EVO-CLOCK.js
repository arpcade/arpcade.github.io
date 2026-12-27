(async () => { const G = ARP.game, S = G.S, au = G.au, TA = ARP.testsApi, R0 = Math.random; let keep = null; try { const bad = [];
  /* (Build 78, a ratchet: the CLOCK LAW) EVOLUTION never moves a note: with all six knobs at 100 the file holds the very notes, at the very times, of the file without it, and is as long */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture();
  G.applyFactory(G.factory.find(f => f.name === 'STITCHWORK') || G.factory.find(f => f.name === 'MIDNIGHT SEQUENCE')); S.evo78 = []; S.drums = 0; S.auto = false; S.plen = 1; S.exportBars = 2;
  const file = async e => { for (const u in au.evo) au.setEvo(u, e); let s = 7; Math.random = () => (s = (s * 16807) % 2147483647) / 2147483647; try { return await TA.renderLoop() } finally { Math.random = R0 } };
  const a = await file(0), b = await file(100), na = JSON.stringify(a.notes), nb = JSON.stringify(b.notes);
  if (na !== nb) bad.push('the notes differ'); if (a.n !== b.n || a.secs !== b.secs) bad.push('the file is ' + b.secs + ' s, not ' + a.secs); if (!a.notes.length) bad.push('no notes to compare');
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 EVOLUTION keeps the clock: all six at 100 play the same ' + a.notes.length + ' notes in a file of ' + a.secs.toFixed(2) + ' s as none' + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B78 EVO-CLOCK threw: ' + String(e && e.message || e).slice(0, 200) } finally { Math.random = R0; for (const u in au.evo) au.setEvo(u, 0); if (keep) G.loadPatch(keep) } })()
