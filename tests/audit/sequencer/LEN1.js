(async () => { const G = ARP.game, S = G.S, R = ARP.arp, TA = ARP.testsApi; let keep = null; try {
  /* (Build 69) LENGTH 2, 4 and 8: with DRIFT LOCKED the phrase comes round exactly every L bars and its bars differ, every note a chord tone — on every FACTORY preset, every TEST, and TRIPLET / ODD METER at every RATE under directions and machines; EXPORT writes a whole phrase; a 4-bar phrase over chords of 2 bars keeps its own count */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); const bad = []; let n = 0;
  const pc = m => ((m % 12) + 12) % 12, run = nb => { G.mach.state().key = ''; const r = G.simNotes(nb), by = {}; r.notes.forEach(q => { const b = Math.floor(q.k / r.perBar); (by[b] = by[b] || []).push([q.k % r.perBar, q.m, Math.round(q.v * 1e4), Math.round(q.d * 1e4), q.g].join(',')) }); return {by, P: r.P, notes: r.notes} };
  const check = name => { S.drift = 0; for (const L of [2, 4, 8]) { S.plen = L; S.evo = 0; const z = run(3 * L), pcs = new Set(z.P.map(pc)), bar = b => (z.by[b] || []).join(';'); n++;
      for (let b = 0; b < 2 * L; b++) if (bar(b) !== bar(b + L)) { bad.push(name + ' LENGTH ' + L + ': bar ' + (b + L + 1) + ' is not bar ' + (b + 1)); break }
      let same = true; for (let b = 1; b < L; b++) if (bar(b) !== bar(0)) same = false; if (same) bad.push(name + ' LENGTH ' + L + ': every bar of the phrase is the same');
      const off = z.notes.filter(q => !pcs.has(pc(q.m))).length; if (off) bad.push(name + ' LENGTH ' + L + ': ' + off + ' notes off the chord') } S.plen = 1 };
  G.factory.forEach(f => { S.key = 9; S.mode = 1; G.applyFactory(f); check(f.name) });
  TA.tests().forEach((row, e) => row.forEach((t, s) => { S.key = 9; S.mode = 1; TA.applyShowcase(t); check('TEST ' + e + ':' + s) }));
  for (const pat of ['triplet', 'odd']) for (let rate = 0; rate < 3; rate++) for (const dir of ['up', 'converge', 'shuffle', 'thumb', 'chord', 'turing', 'acid', 'loops', 'phase', 'glass']) { S.key = 9; S.mode = 1; G.applyFactory(G.factory[0]);
    Object.assign(S, {pattern: R.PATTERNS.findIndex(p => p.id === pat), rate, dir: R.DIRECTIONS.findIndex(d => d.id === dir), cx: 5, poly: rate === 1 ? 2 : 0, chance: 2, ghost: 1}); check(pat + ' ' + R.RATES[rate].name + ' ' + dir) }
  /* EXPORT: a 1-bar choice writes the whole 4-bar phrase */
  S.key = 9; S.mode = 1; G.applyFactory(G.factory[3]); S.plen = 4; S.exportBars = 0; const sec0 = 60 / S.bpm / 4 * R.RATES[S.rate].mul, bar0 = Math.round(R.lanesFor(S.pattern, S.cx, S.poly).grid / R.RATES[S.rate].mul) * sec0, x0 = await G.exportLoop();
  if (Math.abs(x0.secs - 4 * bar0) > 1e-6 || !/_4bars$/.test(x0.name)) bad.push('EXPORT at 1 bar on LENGTH 4: ' + x0.secs.toFixed(3) + ' s (a bar is ' + bar0.toFixed(3) + ') · ' + x0.name);
  /* chords of 2 bars (C, D, E major) under a 4-bar phrase: bar 5 is bar 1 a major third up, bar 7 is bar 3 a tone down — the phrase counts bars, not chords */
  Object.assign(S, {engine: 2, dir: R.DIRECTIONS.findIndex(d => d.id === 'up'), cx: 4, pattern: 0, rate: 1, poly: 0, chance: 0, ghost: 0, drift: 0, swing: 0, octs: [0, null, null], src: 0, lab: -1, slots: [[60, 64, 67], [62, 66, 69], [64, 68, 71]], orders: [[], [], []], slot: 0, auto: true, prog: 2, cbars: [2, 2, 2], bpm: 240, drums: 0, plen: 4, exportBars: 3, machSeed: 1}); G.mach.state().key = '';
  const x = await G.exportLoop(), sec = 60 / 240 / 4, bs = 16 * sec, by = {}; x.notes.filter(q => q.t < x.secs - 1e-6).forEach(q => { const b = Math.floor(q.t / bs + 1e-6); (by[b] = by[b] || []).push([Math.round((q.t - b * bs) / sec * 1000), q.m, Math.round(q.v * 1e4), Math.round(q.d * 1e4)]) });
  const shift = (b, d) => (by[b] || []).map(a => [a[0], a[1] + d, a[2], a[3]].join()).sort().join(';'), own = b => shift(b, 0);
  for (const [a, b, d] of [[0, 4, 4], [1, 5, 4], [2, 6, -2], [3, 7, -2]]) if (shift(a, d) !== own(b) || !own(a)) bad.push('chords of 2 bars: bar ' + (b + 1) + ' is not bar ' + (a + 1) + ' moved ' + d);
  if (shift(0, 0) === own(1)) bad.push('chords of 2 bars: bar 2 does not answer bar 1');
  return (bad.length ? 'FAIL ' : 'ok ') + 'LEN1 LENGTH: ' + n + ' phrases (FACTORY, TESTS, TRIPLET and ODD METER at every RATE) come round exactly and move inside, all chord tones · EXPORT writes the phrase · a 4-bar phrase over 2-bar chords keeps its count' + (bad.length ? ' — ' + bad.slice(0, 6).join(' · ') : '')
} catch (e) { return 'FAIL LEN1 threw: ' + String(e && e.message || e).slice(0, 160) } finally { S.plen = 1; S.evo = 0; if (keep) G.loadPatch(keep) } })()
