(() => { try { const G = ARP.game, S = G.S, bad = []; if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } const keep = G.capture();
  /* (Build 79) DYNAMICS belongs to the patch: a save, a song and UNDO carry it; what was kept before Build 79 has none and plays as it did (0); no FACTORY preset or TEST brings one it does not name; the recipe says it only when it is on; and it stays a whole number from 0 to 10 */
  try { S.dyn = 7; const c = JSON.parse(JSON.stringify(G.capture())); if (c.dyn !== 7) bad.push('a save holds ' + c.dyn); S.dyn = 0; G.loadPatch(c); if (S.dyn !== 7) bad.push('a save brings back ' + S.dyn);
    const old = JSON.parse(JSON.stringify(c)); delete old.dyn; G.loadPatch(old); if (S.dyn !== 0) bad.push('a save from before plays at ' + S.dyn);
    for (const [v, w] of [[99, 10], [-3, 0], ['x', 0], [null, 0]]) { G.loadPatch(Object.assign({}, c, {dyn: v})); if (S.dyn !== w) bad.push(JSON.stringify(v) + ' reads as ' + S.dyn) }
    for (const f of G.factory.concat(ARP.testsApi.tests().flat())) { S.dyn = 5; G.applyFactory(f); if (S.dyn !== (f.dyn || 0)) { bad.push(f.name + ' plays at ' + S.dyn); break } }
    const f = G.factory.find(f => f.name === 'MIDNIGHT SEQUENCE'), had = f.dyn, has = v => { f.dyn = v; return G.recipeLines(G.factory.indexOf(f)).some(l => l[0] === 'PATTERN' && l[1] === 'DYNAMICS ' + v) }; try { if (has(0)) bad.push('the recipe names DYNAMICS at 0'); if (!has(4)) bad.push('the recipe leaves DYNAMICS 4 out') } finally { if (had === undefined) delete f.dyn; else f.dyn = had }
    S.dyn = 6; G.ctls('RESET')[0].act(); if (S.dyn !== 0) bad.push('RESET leaves ' + S.dyn);
    { const c = G.ctls('PATTERN').find(q => q.n === 'DYNAMICS'); if (!c) bad.push('no DYNAMICS on PATTERN') }
  } finally { G.loadPatch(keep) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B79 DYNAMICS is kept, brought back, and 0 for everything made before it' + (bad.length ? ': ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B79 dynamics-kept threw: ' + String(e && e.stack || e).slice(0, 260) } })()
