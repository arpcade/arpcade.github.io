(() => { const G = ARP.game, S = G.S; let keep = null; try {
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning") LENGTH turns round the phrase's last bar; a bar of one note on
     the bar line had nothing to turn, so on EVENING STATION (TUNE, RATE HALF) LENGTH 1, 2, 4 and 8 were one sound, and BACK BOOTH at RATE HALF likewise. That one note
     now turns: each LENGTH is heard over 16 bars. A save kept before Build 78 with LENGTH on keeps the old turn until LENGTH is turned */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); const bad = []; let n = 0;
  const sig = () => { G.mach.state().key = ''; return G.simNotes(16).notes.filter(q => !q.g).map(q => q.k + ':' + q.m).join(',') }, lc = G.ctls('PATTERN').find(q => q.n === 'LENGTH');
  for (const [name, rate] of [['EVENING STATION', null], ['BACK BOOTH', 0]]) { const f = G.factory.find(x => x.name === name); if (!f) return 'FAIL B78 LENGTH: no preset ' + name; G.applyFactory(f); if (rate !== null) S.rate = rate;
    const sg = []; for (let i = 0; i < 4; i++) { lc.put(i); sg.push(sig()) } n++; const same = []; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (sg[i] === sg[j]) same.push([1, 2, 4, 8][i] + '=' + [1, 2, 4, 8][j]); if (same.length) bad.push(name + (rate !== null ? ' RATE HALF' : '') + ' ' + same.join(' ')) }
  const f = G.factory.find(x => x.name === 'EVENING STATION'); G.applyFactory(f); lc.put(2); const s4 = sig(), p = G.capture(); delete p.dial78rhythm; delete p.lnLock; G.loadPatch(p); const kept = S.lnLock === true && S.plen === 4; lc.put(0); const s1 = sig(); G.loadPatch(p); const sk = sig();
  if (!kept || sk !== s1 || sk === s4) bad.push('EVENING STATION kept at LENGTH 4: ' + (!kept ? 'not kept' : sk !== s1 ? 'not as it was (as LENGTH 1)' : 'plays the new turn'));
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 LENGTH on a bar of one note: ' + n + ' figures, LENGTH 1 2 4 8 over 16 bars' + (bad.length ? ' — ' + bad.join(' · ') : ', each heard, a kept save on its old turn until turned')
} catch (e) { return 'FAIL B78 LENGTH threw: ' + String(e && e.message || e).slice(0, 160) } finally { if (keep) G.loadPatch(keep) } })()
