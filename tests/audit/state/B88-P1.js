(() => { const G = ARP.game, S = G.S, F = G.factory, bad = [], keep = G.capture(), scr = S.screen; if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') }
  /* (Build 88 audit) a FACTORY preset that brings a bass brings that bass sound's dials too: dealt after any other preset, or after the player turned that bass sound's dials, its bass is the same sound.
     STITCHWORK's bass shares its seat with FALLING GONG's sound and took that preset's dials (attack 0.16 s for 0.08 s) from the first deck on */
  let n = 0; try { for (const f of F) { if (!f.bass || !f.eng) continue; n++;
      if (!Array.isArray(f.bshape)) { bad.push(f.name + ' brings a bass and not its dials'); continue }
      const seat = f.bsnd, want = JSON.stringify(f.bshape), was = S.shape[0][seat].slice();
      S.shape[0][seat] = [1, 9, 2, 8]; G.applyFactory(f); if (S.bassSnd !== seat || JSON.stringify(S.shape[0][S.bassSnd].slice(0, f.bshape.length)) !== want) bad.push(f.name + ' after other dials on its bass: ' + S.shape[0][S.bassSnd]);
      S.shape[0][seat] = was }
    const gong = F.find(f => f.name === 'FALLING GONG'), st = F.find(f => f.name === 'STITCHWORK'); if (gong && st) { G.applyFactory(gong); G.applyFactory(st); if (JSON.stringify(S.shape[0][S.bassSnd].slice(0, 4)) !== '[5,5,5,5]') bad.push('STITCHWORK after FALLING GONG: bass dials ' + S.shape[0][S.bassSnd]) }
    if (n < 4) bad.push('only ' + n + ' presets with a bass were found')
  } catch (e) { bad.push('threw ' + String(e && e.message || e).slice(0, 160)) } finally { G.loadPatch(keep); S.screen = scr }
  return (bad.length ? 'FAIL ' + bad.join(' · ') + ' ·' : 'ok') + ' P1 the bass a FACTORY preset brings comes with its own dials (' + n + ' presets): the same deal after any other preset' })()
