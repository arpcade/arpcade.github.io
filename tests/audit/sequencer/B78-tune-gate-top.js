(() => { const G = ARP.game, S = G.S; let keep = null; try {
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning") TUNE's notes took GATE as a share of their written length that
     stopped at 110%, so GATE 7 to 10 were one sound on the five TUNE presets (MIDNIGHT SEQUENCE 7=8=9, SOLAR NOON, NOIR STAIRCASE, EVENING STATION 7=8=9=10); now every
     notch from 0 to 10 plays other note lengths. A save kept before Build 78 at GATE 9 keeps the old stop until GATE is turned, and the turn is heard */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); const bad = []; let n = 0;
  const sig = () => { G.mach.state().key = ''; return G.simNotes(8).notes.filter(q => !q.g).map(q => q.k + ':' + q.m + ':' + Math.round(q.d * 1000)).join(',') }, gc = G.ctls('PATTERN').find(q => q.n === 'GATE');
  for (const name of ['MIDNIGHT SEQUENCE', 'SOLAR NOON', 'NOIR STAIRCASE', 'EVENING STATION', 'BACK BOOTH']) { const f = G.factory.find(x => x.name === name); if (!f || f.dir !== 'tune') return 'FAIL B78 TUNE GATE: no TUNE preset ' + name; G.applyFactory(f);
    const sg = []; for (let g = 0; g <= 10; g++) { gc.put(g); sg.push(sig()) } n++; const same = []; for (let g = 0; g < 10; g++) if (sg[g] === sg[g + 1]) same.push(g + '=' + (g + 1)); if (same.length) bad.push(name + ' ' + same.join(' ')) }
  const f = G.factory.find(x => x.name === 'SOLAR NOON'); G.applyFactory(f); gc.put(9); const p = G.capture(); delete p.dial78rhythm; delete p.gtLock; G.loadPatch(p); const kept = S.gtLock === true, s9 = sig(); S.gate = 7; const s7 = sig(); S.gate = 9;
  gc.put(10); const s10 = sig(); if (!kept || s9 !== s7 || s10 === s9 || S.gtLock) bad.push('SOLAR NOON kept at GATE 9: ' + (!kept ? 'not kept' : s9 !== s7 ? 'not on the old stop (its 9 not as its 7)' : s10 === s9 ? 'the turn to 10 is not heard' : 'still kept after the turn'));
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 TUNE GATE: ' + n + ' TUNE presets, GATE 0 to 10' + (bad.length ? ' — the same: ' + bad.join(' · ') : ', every notch other note lengths, a kept 9 on the old stop until turned')
} catch (e) { return 'FAIL B78 TUNE GATE threw: ' + String(e && e.message || e).slice(0, 160) } finally { if (keep) G.loadPatch(keep) } })()
