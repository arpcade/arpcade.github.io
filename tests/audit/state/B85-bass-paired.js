(() => { const G = ARP.game, S = G.S, bad = [], keep = G.capture(), scr = S.screen; if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') }
  /* (Build 85, Zac 12-30: "if a certain bass sound is saved with a preset, that should permanently save it ... that bass sound paired with that preset sound") a preset kept with a bass brings that bass, its dials, its pace and its effects, whatever stood there before; the bass
     chosen for it is kept with the bass OFF too */
  try { const f = JSON.parse(JSON.stringify(G.factory.find(x => x.name === 'BOW AND WIRE'))), as = x => Object.assign(JSON.parse(JSON.stringify(f)), x);
    for (const [bass, snd, mv, fx] of [[4, 7, 3, [2, 4, 1, 7]], [3, 22, 2, [0, 6, 0, 5]], [4, 13, 1, [-3, 0, 2, 5]]]) { S.bassSnd = 3; S.bmv = 1; S.bfx = [0, 0, 0, 5]; G.applyFactory(as({bass, bsnd: snd, bmv: mv, bfx: fx, bdry: true})); if (S.bass !== bass || S.bassSnd !== snd || S.bmv !== mv || JSON.stringify(S.bfx) !== JSON.stringify(fx)) bad.push('kept ' + [bass, snd, mv, fx] + ', came back ' + [S.bass, S.bassSnd, S.bmv, S.bfx]) }
    S.bassSnd = 3; G.applyFactory(as({bass: 0, bsnd: 22})); if (S.bass !== 0 || S.bassSnd !== 22) bad.push('with the bass off, its own sound was not brought: ' + S.bassSnd);
    for (const snd of [7, 22]) { G.applyFactory(as({bass: 4, bsnd: snd, bmv: 2, bdry: true})); const c = G.capture(); S.bassSnd = 3; S.bmv = 1; G.loadPatch(c); if (S.bassSnd !== snd || S.bmv !== 2) bad.push('a USER save lost its bass: ' + S.bassSnd) }
  } catch (e) { bad.push('threw ' + String(e && e.stack || e).slice(0, 200)) } finally { G.loadPatch(keep); S.screen = scr }
  return (bad.length ? 'FAIL ' + bad.join(' · ') : 'ok') + ' B85 the bass a preset is kept with' })()
