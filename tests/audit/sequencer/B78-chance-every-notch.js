(() => { const G = ARP.game, S = G.S, R = ARP.arp; let keep = null; try {
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning") every CHANCE notch rests one more note than the one before it: on a fresh
     STRAIGHT UP at every COMPLEXITY (at 1 and 2 notches 1 to 7 rested nothing: the beats waited for 8) and on the five TUNE presets at their saved settings (no notch rested a
     note of the written melody), on the was: 71 rows (their coin per place: LOW CLOUD rested the same at 1 to 10), on a phrase of an odd number of passes, on machines away from their HOME (from RESET, through the real controls) and on one step lit off step 1. A CHANCE kept before Build 78 loads at the number that rests the same notes: at COMPLEXITY 1 an old 5 rested
     nothing (OFF), an old 8 the second beat every other bar; an old 9 keeps its old count until turned; a save kept since keeps its number */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); const bad = []; let n = 0;
  const sig = () => { G.mach.state().key = ''; return G.simNotes(16).notes.filter(q => !q.g).map(q => q.k + ':' + q.m + ':' + Math.round(q.v * 100)).join(',') };
  const dc = G.ctls('PATTERN').find(q => q.n === 'CHANCE'), dial = what => { const c0 = S.chance, sg = []; for (let c = 0; c <= 10; c++) { dc.put(c); sg.push(sig()) } S.chance = c0; n++; const same = []; for (let c = 0; c < 10; c++) if (sg[c] === sg[c + 1]) same.push(c + '=' + (c + 1)); if (same.length) bad.push(what + ' ' + same.join(' ')) };
  const plain = cx => { G.applyFactory(G.factory.find(f => f.name === 'MIDNIGHT SEQUENCE')); Object.assign(S, {dir: 0, pattern: R.PATTERNS.findIndex(p => p.id === 'straight'), cx, rate: 1, poly: 0, plen: 1, life: 0, was: 0, user: false, chance: 0}) };
  for (let cx = 1; cx <= 8; cx++) { plain(cx); dial('STRAIGHT UP CX' + cx) }
  plain(3); S.poly = 3; S.plen = 8; dial('STRAIGHT UP 7/8 LENGTH 8');   // (a phrase of nine passes and a bit: its count was held to two passes, and 9 = 10)
  for (const name of ['MIDNIGHT SEQUENCE', 'SOLAR NOON', 'EVENING STATION', 'BACK BOOTH', 'GLITTER ENGINE', 'LOW CLOUD', 'SEARCHLIGHT', 'SHIFTING SAND']) { const f = G.factory.find(x => x.name === name); if (!f) return 'FAIL B78 CHANCE: no preset ' + name; G.applyFactory(f); dial(name) }
  const load = (ch, marked) => { plain(1); S.chance = ch; const p = G.capture(); if (!marked) delete p.dial78rhythm; G.loadPatch(p); return S.chance };
  const a = load(5, false), b = load(8, false), c = load(5, true); if (a !== 0 || b !== 8 || c !== 5) bad.push('kept CHANCE at COMPLEXITY 1: old 5 loads at ' + a + ' (want OFF), old 8 at ' + b + ' (want 8), a new 5 at ' + c + ' (want 5)');
  /* (Build 78) an old 9 there rested the second note of every bar, and no new number does: it keeps that count until CHANCE is turned, and its first turn is heard */
  const rested = () => { G.mach.state().key = ''; const k = new Set(G.simNotes(4).notes.filter(q => !q.g).map(q => q.k)); return [0, 8, 16, 24, 32, 40, 48, 56].filter(x => !k.has(x)).join(' ') };
  const d = load(9, false), r9 = rested(), lk = S.chLock === true, cc = G.ctls('PATTERN').find(q => q.n === 'CHANCE'), s9 = sig(); cc.put(10); const s10 = sig(), lk2 = S.chLock, p2 = G.capture(); G.loadPatch(p2);
  if (d !== 9 || r9 !== '8 24 40 56' || !lk) bad.push('old CHANCE 9 at COMPLEXITY 1 loads at ' + d + (lk ? ' kept' : ' not kept') + ', resting steps ' + r9 + ' (want 9, steps 8 24 40 56)');
  if (lk2 !== false || s10 === s9 || S.chance !== 10 || S.chLock) bad.push('turning the kept 9 to 10: ' + (lk2 ? 'still the old count' : s10 === s9 ? 'nothing heard' : 'saved again as ' + S.chance + (S.chLock ? ' kept' : '')));
  /* (Build 78) from RESET through the real controls, machines away from their HOME: CHANCE rests the notes of the bar COMPLEXITY really plays (BOUNCE at COMPLEXITY 2
     rested a note it leaves out, and its first notch went silent on every engine; MUNICH, GRID, FUGUE, EUCLID, TRIGS below HOME played every notch alike) */
  const rc = G.ctls('RESET')[0], ec = G.ctls('ENGINE')[0], drc = G.ctls('DIRECTION')[0], xc = G.ctls('PATTERN').find(q => q.n === 'COMPLEXITY');
  const fresh = (e, d, cx) => { rc.act(); ec.put(e); drc.put(R.DIRECTIONS.findIndex(x => x.id === d)); xc.put(cx - 1); return R.DIRECTIONS[S.dir].id === d && S.cx === cx && S.engine === e };
  for (let e = 0; e < 3; e++) { if (!fresh(e, 'bounce', 2)) return 'FAIL B78 CHANCE: could not reach BOUNCE at COMPLEXITY 2 on engine ' + e; dial('BOUNCE CX2 engine ' + e) }
  for (const [d, cx] of [['munich', 1], ['munich', 3], ['grid', 2], ['fugue', 3], ['euclid', 1], ['trigs', 4], ['lights', 2], ['tune', 1]]) { if (!fresh(1, d, cx)) return 'FAIL B78 CHANCE: could not reach ' + d + ' CX' + cx; dial(d.toUpperCase() + ' CX' + cx) }
  /* (Build 78) a CHANCE kept before Build 78 plays exactly its old notes over 64 bars: at a new number where one plays them (a rest the old count put where nothing sounds
     was never heard, so it is no reason to keep the old count), else on the old count until turned, and then no new number plays them */
  const s64 = () => { G.mach.state().key = ''; return G.simNotes(64).notes.map(q => q.k + ':' + q.m + ':' + Math.round(q.v * 100) + ':' + Math.round(q.d * 1000)).join(',') };
  for (const [d, cx] of [['bounce', 2], ['munich', 1], ['up', 1]]) for (let c = 1; c <= 10; c++) { fresh(1, d, cx); S.chance = c; const p = G.capture(); delete p.dial78rhythm; delete p.chLock; S.chLock = true; const old = s64(); S.chLock = false;
    G.loadPatch(p); const now = s64(), v = S.chance, lk = S.chLock; if (now !== old) { bad.push(d + ' CX' + cx + ' kept at ' + c + ' loads at ' + v + (lk ? ' kept' : '') + ' on other notes'); continue }
    if (lk) for (let x = 0; x <= 10; x++) { S.chLock = false; S.chance = x; if (s64() === old) { bad.push(d + ' CX' + cx + ' kept at ' + c + ' keeps the old count, but ' + x + ' plays its notes'); break } } }
  /* (Build 78) one step lit off step 1 (it never rested at any notch: a pass never rests all its hits) */
  plain(3); S.ubase = S.pattern; S.ustep = [0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]; S.user = true; dial('STEPS 0001000000000000');
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 every CHANCE notch rests one more note: ' + n + ' figures x 10 notches over 16 bars' + (bad.length ? ' — the same: ' + bad.slice(0, 5).join(' · ') : ', none alike, and a kept number loads where it sounds the same')
} catch (e) { return 'FAIL B78 CHANCE threw: ' + String(e && e.message || e).slice(0, 160) } finally { if (keep) G.loadPatch(keep) } })()
