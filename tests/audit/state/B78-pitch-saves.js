(() => { const G = ARP.game, S = G.S, R = ARP.arp; let keep = null; try {
  /* (Build 78) THE NEW WAYS ARE KEPT, THE OLD ONES TOO: VARIATION's turn on a machine of few patterns (var78: the number that plays as written), CHORD's one-note ways
     (one78), a lit step that sounds where the machine has no note (step78), COMPLEXITY over your own steps (ucx), the lit notes a machine leaves out (keys78) and the
     keyboards' turns (kb78) come back exactly from a save. A save kept before Build 78 (none of these fields) comes back exactly as it played with all of them off */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); const bad = []; let n = 0;
  const SL = [[57, 60, 64], [53, 57, 60]], base = {engine: 1, cx: 3, pattern: 0, rate: 1, poly: 0, chance: 0, ghost: 0, drift: 0, life: 0, swing: 0, gate: 5, slots: SL.map(c => c.slice()), orders: SL.map(() => []), slot: 0, auto: false, octs: [0, null, null], octLock: [null, null, null], src: 0, notes: [], key: 9, mode: 1, line: '', machSeed: 1, take: 1, plen: 1, evo: 0, user: false, ustep: null, was: 0, wasD: 0, wasE: 0, wasW: 0, accLock: false, chNew: true, pedal: 0, bass: 0, drums: 0, lab: -1, cbars: [], var78: 1, one78: true, keys78: true, step78: true, kb78: true};
  const sig = () => { G.mach.state().key = ''; return G.simNotes(16).notes.map(q => q.t + ':' + q.m + ':' + q.v.toFixed(4) + ':' + q.d.toFixed(4) + ':' + q.g).join(' ') };
  const cases = {bounce3: {dir: R.dirIndex('bounce'), machSeed: 3}, chord1: {dir: R.dirIndex('chord'), cx: 1, slots: [[57]], orders: [[]], take: 6}, munichKb: {engine: 0, dir: R.dirIndex('munich'), machSeed: 2, octs: [0, 1, null]},
    userTune: {engine: 0, dir: R.dirIndex('tune'), cx: 4, user: true, ubase: 0, ustep: [1,1,1,1,1,0,1,0,1,0,1,0,1,1,1,1]}, userUp: {dir: R.dirIndex('up'), cx: 6, ucx: 4, user: true, ubase: 0, ustep: [1,0,0,1,1,0,1,0,0,0,1,0,1,0,0,1]},
    notesLights: {engine: 2, dir: R.dirIndex('lights'), src: 1, notes: [62, 65, 69, 71, 74, 76, 79, 83]}};
  const OFF = {one78: false, keys78: false, step78: false, kb78: false};
  for (const k in cases) { Object.assign(S, base, cases[k]); const a = sig(), sv = G.capture(); G.loadPatch(JSON.parse(JSON.stringify(sv))); S.playing = false; n++; if (sig() !== a) bad.push(k + ' does not come back as saved');
    Object.assign(S, base, cases[k], OFF, {var78: S.machSeed, ucx: S.cx}); const was = sig(); if (k !== 'userUp' && was === a) bad.push(k + ': the new way is not heard');
    const old = JSON.parse(JSON.stringify(sv)); for (const f of ['ucx', 'var78', 'one78', 'keys78', 'step78', 'kb78']) delete old[f]; G.loadPatch(old); S.playing = false;
    if (sig() !== was) bad.push(k + ': kept before Build 78 it does not play as it did'); if (S.one78 || S.keys78 || S.step78 || S.kb78 || S.var78 !== S.machSeed || S.ucx !== S.cx) bad.push(k + ': an older save loads with a new way on') }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 the new ways of VARIATION, CHORD, STEPS, COMPLEXITY, NOTES and RANGE in a save: ' + n + ' saves' + (bad.length ? ' — ' + bad.join(' · ') : ', each comes back as kept, an older one as it always sounded')
} catch (e) { return 'FAIL B78-pitch-saves threw: ' + String(e && e.message || e).slice(0, 160) } finally { if (keep) G.loadPatch(keep) } })()
