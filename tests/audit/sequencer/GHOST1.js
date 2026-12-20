(() => { const G = ARP.game, S = G.S, R = ARP.arp; let keep = null; try {
  /* (Build 69) GHOSTS on a phrase: a note lifted, answered or hopped an octave or two out of the pool gets its own note's ghosts moved by the same octaves (CANON, HALO, MIRROR, RIPPLE, CHOIR), never a plain octave instead; every ghost a chord tone */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); const bad = []; let checked = 0, outside = 0;
  const pc = m => ((m % 12) + 12) % 12, N = {2: 1, 3: 3, 5: 1, 7: 3, 9: 2};
  for (const dir of ['up', 'converge', 'turing']) for (const plen of [4, 8]) for (const evo of [0, 6]) for (const gh of [2, 3, 5, 7, 9]) {
    Object.assign(S, {engine: 2, dir: R.DIRECTIONS.findIndex(d => d.id === dir), cx: 3, pattern: 0, rate: 1, poly: 0, chance: 0, ghost: gh, drift: 0, swing: 0, slots: [[57, 60, 64, 67]], orders: [[]], slot: 0, auto: false, octs: [0, 1, null], src: 0, lab: -1, machSeed: 3, plen, evo}); G.mach.state().key = '';
    const r = G.simNotes(2 * plen), P = r.P, pcs = new Set(P.map(pc)), by = {}, own = {}; r.notes.forEach(q => { const o = by[q.k] = by[q.k] || {line: [], gh: []}; if (q.g) o.gh.push(q.m); else if (!o.line.includes(q.m)) o.line.push(q.m) });
    const steps = Object.values(by).filter(o => o.line.length === 1 && o.gh.length === N[gh]);
    steps.forEach(o => { if (P.includes(o.line[0])) own[o.line[0]] = o.gh });   // the ghosts each pool note gets
    steps.forEach(o => { const m = o.line[0]; o.gh.forEach(x => { if (!pcs.has(pc(x))) bad.push(dir + ' L' + plen + ' E' + evo + ' ghost ' + gh + ': ' + m + ' → ' + x + ' off the chord') }); if (P.includes(m)) return; outside++;
      const d = [12, -12, 24, -24].find(d => own[m - d]); if (d === undefined) return; own[m - d].forEach((y, j) => { const want = y + d; if (want < 21 || want > 108) return; checked++; if (o.gh[j] !== want) bad.push(dir + ' L' + plen + ' E' + evo + ' ghost ' + gh + ': ' + m + ' → ' + o.gh[j] + ' (its own note ' + (m - d) + ' → ' + y + ')') }) }) }
  return (bad.length || checked < 50 ? 'FAIL ' : 'ok ') + 'GHOST1 GHOSTS on a phrase: ' + outside + ' line notes out of the pool (lifted, answered, hopped), ' + checked + ' of their ghosts checked — each its own note\'s ghost, moved by the same octaves; every ghost a chord tone' + (bad.length ? ' — ' + bad.length + ' wrong: ' + bad.slice(0, 5).join(' · ') : '')
} catch (e) { return 'FAIL GHOST1 threw: ' + String(e && e.message || e).slice(0, 160) } finally { S.evo = 0; S.plen = 1; if (keep) G.loadPatch(keep) } })()
