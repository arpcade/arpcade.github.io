(() => { const G = ARP.game, S = G.S, R = ARP.arp, bad = []; if (S.screen === 'boot') G.enterPlay(); const keep = G.capture(); let n = 0;
  /* VARIATION at RATE HALF with LENGTH 2, COMPLEXITY 1: a note a bar, and LENGTH turns the second, so two numbers must be told apart by what is left (varSig) */
  const sig = () => { G.mach.state().key = ''; return G.simNotes(8).notes.map(q => q.k + ':' + q.m + ':' + Math.round(q.d * 1e3)).join(' ') }, V = G.ctls('DIRECTION').find(c => c.n === 'VARIATION');
  try { for (const id of ['bounce', 'climb', 'munich', 'fugue', 'infinity', 'tonnetz', 'glass', 'cells', 'phase', 'euclid']) for (const e of [0, 1, 2]) {
      Object.assign(S, {engine: e, dir: R.dirIndex(id), cx: 1, pattern: 0, rate: 0, poly: 0, chance: 0, ghost: 0, drift: 0, life: 0, gate: 5, swing: 0, slots: [[57, 60, 64]], orders: [[]], slot: 0, auto: false, octs: [0, null, null], octLock: [null, null, null], src: 0, notes: [], lab: -1, line: '', evo: 0, pedal: 0, accLock: false, chLock: false, gtLock: false, lnLock: false, machSeed: 1, var78: 1, plen: 2, user: false, was: 0});
      const all = []; for (let i = 0; i < 99; i++) { V.put(i); all.push(sig()); n++ } const same = all.map((s, i) => s === all[(i + 1) % 99] ? (i + 1) + '=' + ((i + 1) % 99 + 1) : '').filter(x => x); if (same.length) bad.push(id + ' ' + ['BASS', 'BEDS', 'LEAD'][e] + ' ' + same.slice(0, 4).join(' ')) } }
  finally { G.loadPatch(keep) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 VARIATION at HALF with LENGTH 2: ' + n + ' numbers, ' + (bad.length ? 'alike: ' + bad.join(' · ') : 'every click heard') })()
