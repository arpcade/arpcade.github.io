(() => { const G = ARP.game, S = G.S; let keep = null; const t0 = {toast: S.toast, toastUntil: S.toastUntil}; try {
  /* (Build 78) MONO | POLY where the line's notes never overlap (FULL CIRCLE: short sixteenths, MONO has nothing to cut; COLD MAGMA and GLITTER ENGINE only faintly) used to flip with nothing heard and
     nothing said. The flip now says NOTES NEVER OVERLAP: SAME SOUND, and only there: on a line whose notes ring into each other it says nothing. The voice
     itself flips as before */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); const bad = [], V = G.ctls('ENGINE').find(c => c.n === 'VOICE'), W = 'NOTES NEVER OVERLAP: SAME SOUND';
  if (!V) return 'FAIL B78 VOICE: no VOICE control on ENGINE'; const said = {};
  for (const name of G.factory.map(x => x.name)) { const f = G.factory.find(x => x.name === name); if (!f) { bad.push('no preset ' + name); continue } G.applyFactory(f); S.playing = false;
    const v0 = V.get(); S.toast = ''; V.put(1 - v0); if (V.get() !== 1 - v0) bad.push(name + ': the voice did not flip'); said[name] = S.toast === W; S.toast = ''; V.put(v0); if (said[name] !== (S.toast === W)) bad.push(name + ': flipping back says otherwise') }
  const got = Object.keys(said).filter(k => said[k]).sort().join(', '), want = 'TIDAL LOCK, FULL CIRCLE, WET PAINT'.split(', ').sort().join(', '); if (got !== want) bad.push('the words come on ' + (got || 'none') + ', not on ' + want + ' (the one whose flip is unheard; COLD MAGMA and GLITTER ENGINE were rewritten in Build 79 and their flip is heard)');
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 VOICE flip on a line whose notes never overlap: ' + Object.keys(said).length + ' FACTORY presets, the words on ' + (got || 'none') + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B78-voice-no-overlap threw: ' + String(e && e.message || e).slice(0, 160) } finally { if (keep) G.loadPatch(keep); Object.assign(S, t0) } })()
