(() => { const G = ARP.game, S = G.S, R = ARP.arp, TA = ARP.testsApi; let keep = null; try {
  /* (Build 69) EVOLUTION over 128 bars, on every FACTORY preset, every sixth TEST and TRIPLET / ODD METER at every RATE: as many bars vary as designed (Build 72, approved LIFE: 3: three in 8 · 6: four and a half in 8 · 10: seven in 8 — on the directions: a machine lives by its DRIFT), only the planned bars, every note a chord tone, every downbeat kept, the same 128 bars twice */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture();
  const pc = m => ((m % 12) + 12) % 12, run = (lv, plen) => { S.evo = lv; S.plen = plen; G.mach.state().key = ''; const r = G.simNotes(128), by = {}; r.notes.forEach(q => { const b = Math.floor(q.k / r.perBar); (by[b] = by[b] || []).push([q.k % r.perBar, q.m, Math.round(q.v * 1e4), Math.round(q.d * 1e4), q.g].join(',')) }); return {by, P: r.P, notes: r.notes} };
  const BAND = {3: [40, 48], 6: [64, 72], 10: [104, 112]}, bad = [], seen = {3: [], 6: [], 10: []}; let n = 0;
  const check = (name, plen) => { if (G.machOn()) return; const z = run(0, plen), pcs = new Set(z.P.map(pc)); n++;   /* (Build 72, approved: LIFE) EVOLUTION's touches are how a direction lives; a machine lives by its own DRIFT */
    for (const lv of [3, 6, 10]) { const e = run(lv, plen), plan = new Set(); for (let B = 0; B < 8; B++) { const o = G.evo.block(B); o.vary.concat(o.fill).forEach(b => plan.add(b)) }
      let dif = 0, home = 0, down = 0; for (let b = 0; b < 128; b++) { const A = (z.by[b] || []), E = (e.by[b] || []); if (A.join(';') !== E.join(';')) { dif++; if (!plan.has(b)) home++ }
        const d0 = A.filter(s => /^0,.*,0$/.test(s)).map(s => s.split(',')[1]), d1 = E.filter(s => /^0,.*,0$/.test(s)).map(s => s.split(',')[1]); if (d0.some(m => !d1.includes(m))) down++ }
      const off = e.notes.filter(q => !pcs.has(pc(q.m))).length; seen[lv].push(dif);
      if (dif < BAND[lv][0] || dif > BAND[lv][1]) bad.push(name + ' at ' + lv + ': ' + dif + ' bars varied'); if (home) bad.push(name + ' at ' + lv + ': ' + home + ' unplanned bars changed'); if (off) bad.push(name + ' at ' + lv + ': ' + off + ' notes off the chord'); if (down) bad.push(name + ' at ' + lv + ': ' + down + ' downbeats lost');
      if (lv === 6) { G.applyFactory(G.factory[(n * 7) % G.factory.length]); G.simNotes(8); load(); const again = run(6, plen); if (JSON.stringify(again.by) !== JSON.stringify(e.by)) bad.push(name + ': not the same 128 bars twice') } } };
  let load = () => {};
  G.factory.forEach(f => { load = () => { S.key = 9; S.mode = 1; G.applyFactory(f) }; load(); check(f.name, 1) });
  TA.tests().flat().filter((t, i) => i % 6 === 0).forEach(t => { load = () => { S.key = 9; S.mode = 1; TA.applyShowcase(t) }; load(); check('TEST ' + t.eng + ':' + t.snd, 1) });
  for (const pat of ['triplet', 'odd']) for (let rate = 0; rate < 3; rate++) for (const dir of ['up', 'acid', 'turing']) { load = () => { S.key = 9; S.mode = 1; G.applyFactory(G.factory[0]); Object.assign(S, {pattern: R.PATTERNS.findIndex(p => p.id === pat), rate, dir: R.DIRECTIONS.findIndex(d => d.id === dir), cx: 4, chance: 2, ghost: 1}) }; load(); check(pat + ' ' + R.RATES[rate].name + ' ' + dir, 1) }
  /* the same on a phrase: LENGTH 4, its home bars are the phrase's own */
  for (const i of [0, 9, 20]) { load = () => { S.key = 9; S.mode = 1; G.applyFactory(G.factory[i]) }; load(); check(G.factory[i].name + ' LENGTH 4', 4) }
  const avg = lv => (seen[lv].reduce((a, b) => a + b, 0) / Math.max(1, seen[lv].length)).toFixed(1);
  return (bad.length ? 'FAIL ' : 'ok ') + 'EVO2 EVOLUTION on ' + n + ' settings over 128 bars — bars varied on average: 3 → ' + avg(3) + ' · 6 → ' + avg(6) + ' · 10 → ' + avg(10) + ' (designed 48 · 72 · 112), only planned bars, chord tones, downbeats kept, repeatable' + (bad.length ? ' — ' + bad.slice(0, 6).join(' · ') : '')
} catch (e) { return 'FAIL EVO2 threw: ' + String(e && e.message || e).slice(0, 160) } finally { S.evo = 0; S.plen = 1; if (keep) G.loadPatch(keep) } })()
