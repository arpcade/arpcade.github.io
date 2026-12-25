(() => { const G = ARP.game, S = G.S, R = ARP.arp; let keep = null; try {
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") COMPLEXITY WITH YOUR OWN STEPS:
     with steps lit by hand (USER) every level used to play exactly those steps, so on BASS 1 to 8 were one sound and on BEDS and LEAD 1 to 6. Now the level they
     were written at plays them as written, each level below rests the weakest of them, each level above adds the groove's next steps: every neighbour differs.
     A step turned while the level is away from its own takes what is heard as the new writing, so nothing else jumps */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); const bad = []; let n = 0;
  const SL = [[57, 60, 64], [53, 57, 60]], st = G.ctls('PATTERN').find(c => c.n === 'STEPS');
  const sig = () => { G.mach.state().key = ''; return G.simNotes(8).notes.map(q => q.t + ':' + q.m + ':' + q.v.toFixed(3) + ':' + q.d.toFixed(3) + ':' + q.g).join(' ') };
  for (const e of [0, 1, 2]) for (const dir of ['up', 'shuffle', 'tune', 'euclid']) for (const [cx0, flip] of [[3, 1], [5, 4], [2, 0]]) {
    Object.assign(S, {engine: e, dir: R.dirIndex(dir), cx: cx0, pattern: 0, rate: 1, poly: 0, chance: 0, ghost: 0, drift: 0, life: 0, swing: 0, gate: 5, slots: SL.map(c => c.slice()), orders: SL.map(() => []), slot: 0, auto: false, octs: [0, null, null], octLock: [null, null, null], src: 0, notes: [], key: 9, mode: 1, line: '', machSeed: 7, take: 1, plen: 1, evo: 0, user: false, ustep: null, was: 0, wasD: 0, wasE: 0, wasW: 0, accLock: false, chNew: true, pedal: 0, bass: 0, drums: 0, lab: -1, cbars: []});
    st.toggle(flip); if (!S.user) { bad.push('STEPS did not turn USER on'); break } const u = S.ustep.slice(), sg = []; n++;
    for (let c = 1; c <= 8; c++) { S.cx = c; sg.push(sig()) } S.cx = cx0;
    const same = []; for (let c = 1; c < 8; c++) if (sg[c] === sg[c - 1]) same.push(c + '=' + (c + 1)); if (same.length) bad.push(['BASS', 'BEDS', 'LEAD'][e] + ' ' + dir + ' written at ' + cx0 + ': ' + same.join(' '));
    const h = G.bass.lanes().lanes[0].hits; if (h.join('') !== u.slice(0, h.length).join('')) bad.push(['BASS', 'BEDS', 'LEAD'][e] + ' ' + dir + ': at the level they were written the steps are not as lit');
    if (e === 1 && dir === 'up' && cx0 === 3) { S.cx = 6; const a = G.bass.lanes().lanes[0].hits.slice(), j = a.indexOf(0) >= 0 ? a.indexOf(0) : 2; st.toggle(j); const b = G.bass.lanes().lanes[0].hits, diff = a.filter((v, i) => v !== b[i]).length;
      if (S.cx !== 6 || diff !== 1) bad.push('a step turned at level 6 changed ' + diff + ' steps (level ' + S.cx + ')') } }
  /* (Build 78) ...and where the steps run out: one or two lit high on the dial, a bar full or one short of full low on it (the reviewer's edges): each level is still heard */
  for (const e of [0, 1, 2]) for (const dir of ['up', 'euclid', 'tune']) for (const [lit, h] of [[[0], 6], [[0, 8], 5], [[0], 8], [[0, 4, 8, 12], 4], ['all', 3], ['all15', 2], ['all', 1]]) {
    Object.assign(S, {engine: e, dir: R.dirIndex(dir), cx: h, pattern: 0, rate: 1, poly: 0, chance: 0, ghost: 0, drift: 0, life: 0, swing: 0, gate: 5, slots: SL.map(c => c.slice()), orders: SL.map(() => []), slot: 0, auto: false, octs: [0, null, null], octLock: [null, null, null], src: 0, notes: [], key: 9, mode: 1, line: '', machSeed: 1, take: 1, plen: 1, evo: 0, was: 0, wasD: 0, wasE: 0, wasW: 0, accLock: false, chNew: true, pedal: 0, bass: 0, drums: 0, lab: -1, cbars: []});
    const u = Array.from({length: 16}, (_, i) => lit === 'all' || (lit === 'all15' && i < 15) || (Array.isArray(lit) && lit.includes(i)) ? 1 : 0); Object.assign(S, {user: true, ubase: 0, ustep: u, ucx: h, step78: true}); const sg = []; n++;
    for (let c = 1; c <= 8; c++) { S.cx = c; sg.push(sig()) } const same = []; for (let c = 1; c < 8; c++) if (sg[c] === sg[c - 1]) same.push(c + '=' + (c + 1));
    if (same.length) bad.push(['BASS', 'BEDS', 'LEAD'][e] + ' ' + dir + ' ' + (Array.isArray(lit) ? lit.length : lit) + ' lit at ' + h + ': ' + same.join(' ')) }
  /* ...and under a METER on TRIPLET, where two levels of the groove bring in the same steps */
  { const tp = R.PATTERNS.findIndex(p => p.id === 'triplet'); if (tp >= 0) for (const e of [0, 1]) { S.engine = e; S.dir = R.dirIndex('up'); S.pattern = tp; S.ubase = tp; S.poly = 1; S.ustep = Array(R.PATTERNS[tp].grid).fill(1); S.ucx = 1; S.user = true; const sg = []; n++;
    for (let c = 1; c <= 8; c++) { S.cx = c; sg.push(sig()) } for (let c = 1; c < 8; c++) if (sg[c] === sg[c - 1]) bad.push(['BASS', 'BEDS'][e] + ' TRIPLET under a METER, all lit at 1: ' + c + '=' + (c + 1)) } S.poly = 0 }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 COMPLEXITY with your own steps: ' + n + ' rows of steps (three engines, UP, SHUFFLE, TUNE, EUCLID), levels 1 to 8' + (bad.length ? ' — ' + bad.slice(0, 5).join(' · ') + (bad.length > 5 ? ' … ' + bad.length + ' in all' : '') : ', every neighbour heard, the written level as lit')
} catch (e) { return 'FAIL B78-user-complexity threw: ' + String(e && e.message || e).slice(0, 160) } finally { if (keep) G.loadPatch(keep) } })()
