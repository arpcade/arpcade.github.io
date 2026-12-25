(() => { const G = ARP.game, S = G.S, R = ARP.arp; let keep = null; try {
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") CHORD ON A CHORD OF ONE NOTE: four of
     the seven ways (the two halves, the inversions, outer and inner, the long note) all came down to the same single note, so VARIATION 5, 6 and 7 (and 12, 13, 14 …)
     played the same. Each way now has its own way with one note, so every VARIATION differs from its neighbour */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); const bad = []; let n = 0, same = 0;
  const sig = () => { G.mach.state().key = ''; return G.simNotes(4).notes.map(q => q.t + ':' + q.m + ':' + q.v.toFixed(3) + ':' + q.d.toFixed(3) + ':' + q.g).join(' ') };
  for (const e of [0, 1, 2]) for (const pat of [0, 4]) for (const rate of [0, 1]) for (const cx of [1, 3, 6]) {
    Object.assign(S, {engine: e, dir: R.dirIndex('chord'), cx, pattern: pat, rate, poly: 0, chance: 0, ghost: 0, drift: 0, life: 0, swing: 0, gate: 5, slots: [[57]], orders: [[]], slot: 0, auto: false, octs: [0, null, null], octLock: [null, null, null], src: 0, notes: [], key: 9, mode: 1, line: '', machSeed: 1, take: 1, plen: 1, evo: 0, user: false, ustep: null, was: 0, wasD: 0, wasE: 0, wasW: 0, accLock: false, chNew: true, pedal: 0, bass: 0, drums: 0, lab: -1, cbars: [], one78: true});
    let prev = null; const d = []; for (let take = 1; take <= 99; take++) { S.take = take; const s = sig(); n++; if (prev !== null && s === prev) d.push((take - 1) + '=' + take); prev = s }
    same += d.length; if (d.length) bad.push(['BASS', 'BEDS', 'LEAD'][e] + ' ' + R.PATTERNS[pat].id + ' ' + R.RATES[rate].name + ' cx' + cx + ': ' + d.slice(0, 4).join(' ') + (d.length > 4 ? ' …' + d.length : '')) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 CHORD on a chord of one note: ' + n + ' VARIATION steps over 36 set-ups, ' + same + ' alike to the one before' + (bad.length ? ' — ' + bad.slice(0, 4).join(' · ') : '')
} catch (e) { return 'FAIL B78-chord-one-note threw: ' + String(e && e.message || e).slice(0, 160) } finally { if (keep) G.loadPatch(keep) } })()
