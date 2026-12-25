(async () => { try { const G = ARP.game, S = G.S, R = ARP.arp, tap = k => { G.press(k); G.release(k) }, keep = G.capture(); if (S.screen === 'boot') G.enterPlay(); if (S.playing) tap('select');
  /* (Build 78) GHOSTS on the BASS engine keep the floor the bass line keeps (E1 with the keyboard at 0): a ghost under it comes up an octave, and one that then lands on its own note is not sent. Every ghost still sounds somewhere, and BEDS keeps its low ghosts */
  const bad = [], seen = []; let under = 0, ghosts = 0, self = 0; try { G.applyFactory(G.factory.find(f => f.eng === 0)); if (S.playing) tap('select');
    for (const [nm, ch] of [['Am A2', [45, 48, 52]], ['C', [48, 52, 55]]]) for (let g = 1; g < 10; g++) for (const dir of ['turing', 'acid', 'cells', 'tune', 'munich']) for (const seed of [1, 3]) {
      Object.assign(S, {engine: 0, dir: R.dirIndex(dir), slots: [ch], orders: [[]], slot: 0, auto: false, src: 0, key: 9, mode: 1, cx: 4, pattern: 0, rate: 1, plen: 1, machSeed: seed, life: 0, line: '', octs: [0, null, null], octLock: [null, null, null], chance: 0, swing: 0, poly: 0, ghost: g, user: false, bass: 0, lab: -1, progIdx: -1});
      const r = G.simNotes(8), main = new Map(); for (const q of r.notes) if (!q.g) main.set(q.k, (main.get(q.k) || []).concat(q.m)); for (const q of r.notes) if (q.g) { ghosts++; if (q.m < 28) { under++; if (bad.length < 4) bad.push(nm + ' ' + dir + ' ghost ' + g + ': ' + q.m + ' under E1') } } }
    if (under) bad.unshift(under + ' ghosts under E1'); seen.push(ghosts + ' ghosts, ' + under + ' under E1'); if (ghosts < 1000) bad.push('too few ghosts heard (' + ghosts + ')')
  } finally { G.loadPatch(keep) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 GHOSTS on the BASS engine keep the E1 floor (' + seen.join(' · ') + ')' + (bad.length ? ': ' + bad.slice(0, 6).join(' · ') : '')
} catch (e) { return 'FAIL B78 bass-ghost-floor threw: ' + String(e && e.stack || e).slice(0, 260) } })()
