/* ARPCADE · music theory: note names, the chord library, chord naming from any set of notes.
   Classic script (works from file:// and on the Nova); everything hangs off window.ARP. */
(function (A) {
'use strict';
/* Note names carry real ♯ and ♭ signs. A lone note has one everyday name; the root of a chord is spelled the way musicians write that chord:
   D♭ major but C♯ minor, A♭ major but G♯ minor. */
const NOTE = ['C','C♯','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const ROOT_MAJ = ['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'], ROOT_MIN = ['C','C♯','D','E♭','E','F','F♯','G','G♯','A','B♭','B'];
const SHARP = ['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'], FLAT = ['C','D♭','D','E♭','E','F','G♭','G','A♭','A','B♭','B'];
const BOTH = ['C','C♯ D♭','D','D♯ E♭','E','F','F♯ G♭','G','G♯ A♭','A','A♯ B♭','B'];   // the library's root column: a black key shows both of its names

/* The chord library. iv = semitones above the root (may pass 12 for 9ths/11ths/13ths). */
const QUALITIES = [
  {sym:'',        name:'Major',            iv:[0,4,7]},
  {sym:'m',       name:'Minor',            iv:[0,3,7]},
  {sym:'5',       name:'Power',            iv:[0,7]},
  {sym:'sus2',    name:'Suspended 2nd',    iv:[0,2,7]},
  {sym:'sus4',    name:'Suspended 4th',    iv:[0,5,7]},
  {sym:'dim',     name:'Diminished',       iv:[0,3,6]},
  {sym:'aug',     name:'Augmented',        iv:[0,4,8]},
  {sym:'6',       name:'Major 6th',        iv:[0,4,7,9]},
  {sym:'m6',      name:'Minor 6th',        iv:[0,3,7,9]},
  {sym:'7',       name:'Dominant 7th',     iv:[0,4,7,10]},
  {sym:'maj7',    name:'Major 7th',        iv:[0,4,7,11]},
  {sym:'m7',      name:'Minor 7th',        iv:[0,3,7,10]},
  {sym:'mMaj7',   name:'Minor major 7th',  iv:[0,3,7,11]},
  {sym:'m7♭5',    name:'Half diminished',  iv:[0,3,6,10]},
  {sym:'dim7',    name:'Diminished 7th',   iv:[0,3,6,9], deg:['1','♭3','♭5','♭♭7']},
  {sym:'7♯5',     name:'Augmented 7th',    iv:[0,4,8,10]},
  {sym:'maj7♯5',  name:'Augmented major 7th', iv:[0,4,8,11]},
  {sym:'7♭5',     name:'7th flat 5',       iv:[0,4,6,10]},
  {sym:'7sus2',   name:'7th suspended 2nd',iv:[0,2,7,10]},
  {sym:'7sus4',   name:'7th suspended 4th',iv:[0,5,7,10]},
  {sym:'add9',    name:'Add 9',            iv:[0,4,7,14]},
  {sym:'madd9',   name:'Minor add 9',      iv:[0,3,7,14]},
  {sym:'add11',   name:'Add 11',           iv:[0,4,7,17]},
  {sym:'6/9',     name:'6/9',              iv:[0,4,7,9,14]},
  {sym:'m6/9',    name:'Minor 6/9',        iv:[0,3,7,9,14]},
  {sym:'9',       name:'Dominant 9th',     iv:[0,4,7,10,14]},
  {sym:'maj9',    name:'Major 9th',        iv:[0,4,7,11,14]},
  {sym:'m9',      name:'Minor 9th',        iv:[0,3,7,10,14]},
  {sym:'mMaj9',   name:'Minor major 9th',  iv:[0,3,7,11,14]},
  {sym:'9sus4',   name:'9th suspended 4th',iv:[0,5,7,10,14]},
  {sym:'7♭9',     name:'7th flat 9',       iv:[0,4,7,10,13]},
  {sym:'7♯9',     name:'7th sharp 9',      iv:[0,4,7,10,15]},
  {sym:'7♯11',    name:'7th sharp 11',     iv:[0,4,7,10,18]},
  {sym:'maj7♯11', name:'Lydian major 7th', iv:[0,4,7,11,18]},
  {sym:'11',      name:'Dominant 11th',    iv:[0,4,7,10,14,17]},
  {sym:'m11',     name:'Minor 11th',       iv:[0,3,7,10,14,17]},
  {sym:'maj11',   name:'Major 11th',       iv:[0,4,7,11,14,17]},
  {sym:'13',      name:'Dominant 13th',    iv:[0,4,7,10,14,21]},
  {sym:'maj13',   name:'Major 13th',       iv:[0,4,7,11,14,21]},
  {sym:'m13',     name:'Minor 13th',       iv:[0,3,7,10,14,21]},
  {sym:'7♭13',    name:'7th flat 13',      iv:[0,4,7,10,20]},
  {sym:'quartal', name:'Quartal stack',    iv:[0,5,10,15], deg:['1','4','♭7','♭3']},
];
QUALITIES.forEach(q => { q.pcs = [...new Set(q.iv.map(i => i % 12))].sort((a,b)=>a-b) });
/* (Build 67 audit) a thirteenth chord in full has its eleventh too (1 3 5 ♭7 9 11 13); the library keeps the voicing players use, without it. By name
   they are the same chord, so the full stack on its root is recognised as that thirteenth */
QUALITIES.forEach(q => { if (/^(13|maj13|m13)$/.test(q.sym)) q.full = [...q.pcs, 5].sort((a, b) => a - b) });
/* every chord's formula: which degrees of the scale it is built from (a minor 7th is 1 ♭3 5 ♭7) */
const DEG = {0:'1',1:'♭2',2:'2',3:'♭3',4:'3',5:'4',6:'♭5',7:'5',8:'♯5',9:'6',10:'♭7',11:'7',13:'♭9',14:'9',15:'♯9',17:'11',18:'♯11',20:'♭13',21:'13'};
QUALITIES.forEach(q => { if (!q.deg) q.deg = q.iv.map(i => DEG[i]) });
/* The library is laid out the way chord books lay it out: by family, from the plainest chord to the richest, and inside each family major first,
   then dominant, then minor. */
const FAMILIES = [
  {name:'TRIADS',      q:['', 'm', 'dim', 'aug']},
  {name:'SUS · POWER', q:['sus2', 'sus4', '5', '7sus2', '7sus4', '9sus4', 'quartal']},
  {name:'SIXTHS · ADD', q:['6', 'm6', '6/9', 'm6/9', 'add9', 'madd9', 'add11']},
  {name:'SEVENTHS',    q:['maj7', '7', 'm7', 'mMaj7', 'm7♭5', 'dim7']},
  {name:'NINTHS',      q:['maj9', '9', 'm9', 'mMaj9']},
  {name:'ELEVENTHS',   q:['maj11', '11', 'm11']},
  {name:'THIRTEENTHS', q:['maj13', '13', 'm13']},
  {name:'ALTERED',     q:['7♭5', '7♯5', 'maj7♯5', '7♭9', '7♯9', '7♯11', 'maj7♯11', '7♭13']},
].map(f => ({name: f.name, q: f.q.map(sym => QUALITIES.findIndex(x => x.sym === sym))}));

const pc = n => ((n % 12) + 12) % 12;
const noteName = n => NOTE[pc(n)];
/* the root's name for a chord of quality q: chords with a minor third take the sharp-side names (C♯m, G♯m), the rest the flat-side ones (D♭, A♭) */
/* (Build 67 audit) three families take the root name that needs no double sign: a diminished chord is a leading-tone chord and sits on the sharp
   side (D♯dim7 = D♯ F♯ A C, where E♭ would need B♭♭ and D♭♭); an augmented chord on F♯ is written from G♭ (F♯ would need C×); a stack of fourths
   on D♭ or A♭ is written from C♯ or G♯ (the flat names would need C♭ and F♭) */
const ROOT_AUG = ROOT_MAJ.map(n => n === 'F♯' ? 'G♭' : n), ROOT_4TH = ROOT_MAJ.map(n => n === 'D♭' ? 'C♯' : n === 'A♭' ? 'G♯' : n);
const rootName = (r, q) => (!q ? ROOT_MAJ : /^(dim|dim7|m7♭5)$/.test(q.sym) ? SHARP : /^(aug|7♯5|maj7♯5)$/.test(q.sym) ? ROOT_AUG : q.sym === 'quartal' ? ROOT_4TH : q.iv.includes(3) ? ROOT_MIN : ROOT_MAJ)[pc(r)];
/* the chord's notes, spelled STRICTLY by the letter each degree lands on (A♭7 is A♭ C E♭ G♭, not G♯ C D♯ F♯) — Zac 12-16: "precise music theory …
   stand up against scrutiny": E♯, B♯, C♭, F♭, double sharps (×) and double flats (♭♭) wherever the theory puts them (F♯maj7 = F♯ A♯ C♯ E♯,
   Cdim7 = C E♭ G♭ B♭♭, B+ = B D♯ F×). rn: the root's own name when a key decides it (D♯m in B major, G♭ in D♭ major) */
const ACCS = {'-2': '♭♭', '-1': '♭', 0: '', 1: '♯', 2: '×'}, LETTERS = 'CDEFGAB', NATURAL = [0, 2, 4, 5, 7, 9, 11];
const onLetter = (l, t) => { const acc = ((pc(t) - NATURAL[l] + 18) % 12) - 6; return Math.abs(acc) <= 2 ? LETTERS[l] + ACCS[acc] : null };   // pitch class t written on letter l (null past a double sign)
function spell(r, q, rn) { const li = LETTERS.indexOf((rn || rootName(r, q))[0]);
  return q.iv.map((iv, k) => { const d = parseInt(q.deg[k].replace(/[♭♯]/g, ''), 10); return onLetter((li + d - 1) % 7, r + iv) || NOTE[pc(r + iv)] }) }
/* a spelled name with its octave, the octave going with the LETTER (scientific pitch: B♯4 sounds as C5, C♭5 as B4) */
const withOctave = (nm, n) => { let a = 0; for (const ch of nm.slice(1)) a += ch === '♯' ? 1 : ch === '×' ? 2 : ch === '♭' ? -1 : 0; return nm + (Math.floor((n - a) / 12) - 1) };
const fullName = n => NOTE[pc(n)] + (Math.floor(n / 12) - 1);
/* one pitch as a chord of root r and quality q would write it: a chord tone takes its spelled name (the G♯ of E, the A♭ of Fm); a note outside the
   chord keeps to the root's side of the keyboard (sharps with C♯m, flats with A♭) */
/* (Build 67 audit) a note outside the chord is written by its interval above the root, on that interval's own letter: ♭9 9 ♯9 (♭3 when the chord
   has no major third) 11 ♯11 ♭13 13 ♭7 7 — the A♯ over E, the B♯ over F♯. The name line and the spelled line now come from this one rule, so they
   always agree; the key (or, with no key, the everyday name) only decides when the letter would need more than a double sign */
const EXTRA_LETTER = [0, 1, 1, 2, 2, 3, 3, 4, 5, 5, 6, 6];
function toneName(r, q, p, rn, ctx) { const k = q.iv.findIndex(iv => pc(r + iv) === pc(p)); if (k >= 0) return spell(r, q, rn)[k];
  rn = rn || rootName(r, q); const d = pc(p - r), off = d === 3 && q.pcs.includes(4) ? 1 : EXTRA_LETTER[d];
  return onLetter((LETTERS.indexOf(rn[0]) + off) % 7, p) || (ctx ? rootInKey(pc(p), ctx.key, ctx.mode, null) : NOTE[pc(p)]) }
/* the notes of any chord, each named as that chord spells it (A♭7 = A♭ C E♭ G♭); a set of notes that is no known chord is written as the key writes
   it, and with no key keeps the everyday names — the same choice nameChord makes for the name (Build 67 audit) */
function spellNotes(notes, ctx) { const nm = nameChord(notes, ctx), q = nm.quality == null ? null : QUALITIES.find(x => x.sym === nm.quality);
  return q && nm.root != null ? notes.map(n => toneName(nm.root, q, n, nm.rootName, ctx)) : notes.map(n => ctx ? rootInKey(pc(n), ctx.key, ctx.mode, null) : noteName(n)) }
/* (Build 67 audit) ONE pitch where a chord and a key are known (the play screen's NOTE, the chord editor's cursor, a machine's staff): as that chord
   writes it — the G♯ of E, never A♭ — else as the key writes it; with neither, its everyday name */
function speller(chord, ctx) { const nm = chord && chord.length ? nameChord(chord, ctx) : null, q = nm && nm.quality != null ? QUALITIES.find(x => x.sym === nm.quality) : null;
  return n => q ? toneName(nm.root, q, n, nm.rootName, ctx) : ctx ? rootInKey(pc(n), ctx.key, ctx.mode, null) : noteName(n) }
const pitchName = (n, chord, ctx) => speller(chord, ctx)(n), pitchNames = (notes, chord, ctx) => notes.map(speller(chord, ctx));   // (pitchNames: several pitches against one chord)

/* Name any set of MIDI notes: exact match first (root in the bass wins), then slash chords, then the closest chord
   plus its extra notes. Returns {name, root, quality} — name is what the screen shows. */
/* a chord's root as a KEY writes it (12-16): the letter of its scale degree with the sign that letter needs — in B major the iii is D♯m (not E♭m),
   in F♯ major the V is C♯, in D♭ major the IV is G♭, in E♭ minor the VI is C♭ and the iv A♭m. A root outside the key takes the degree its Roman
   numeral names: major ♭II ♭III ♯IV ♭VI ♭VII, minor ♭II ♯III ♭V ♯VI ♯VII */
const DEGREE_OF = [[1, 2, 2, 3, 3, 4, 4, 5, 6, 6, 7, 7], [1, 2, 2, 3, 3, 4, 5, 5, 6, 6, 7, 7]];
/* (Build 66 audit) a DIMINISHED chord a semitone below a scale degree is that degree's leading-tone chord, so it is spelled from the raised degree
   below: in major ♯I° (C♯° → ii), ♯II° (D♯° → iii), ♯V° (G♯° → vi); in minor ♯IV° (F♯° → V) */
const RAISED_DIM = [{1: 1, 3: 2, 8: 5}, {6: 4}], isDim = q => !!q && /^(dim|dim7|m7♭5)$/.test(q.sym);
function rootInKey(r, key, mode, q) { const tonic = (mode ? ROOT_MIN : ROOT_MAJ)[pc(key)], s = pc(r - key), deg = isDim(q) && RAISED_DIM[mode ? 1 : 0][s] ? RAISED_DIM[mode ? 1 : 0][s] : DEGREE_OF[mode ? 1 : 0][s], l = (LETTERS.indexOf(tonic[0]) + deg - 1) % 7;
  const nm = onLetter(l, r); if (nm && (!q || spellsClean(nm, r, q))) return nm;
  /* (Build 67 audit) a root on whose letter one of the chord's notes would need three signs (B♯aug in F♯ major: B♯ D× F×♯) takes the same key's
     other name, so the whole chord is spelled on one set of letters (C E G♯) and never half one way, half the other */
  const alt = [(l + 1) % 7, (l + 6) % 7].map(a => onLetter(a, r)).filter(a => a && q && spellsClean(a, r, q)).sort((a, b) => a.length - b.length)[0];
  return alt || (nm && !q ? nm : rootName(r, q || QUALITIES[0])) }
const spellsClean = (rn, r, q) => { const li = LETTERS.indexOf(rn[0]); return q.iv.every((iv, k) => onLetter((li + parseInt(q.deg[k].replace(/[♭♯]/g, ''), 10) - 1) % 7, r + iv)) };
/* the key signature: sharps (+) or flats (-), for the MIDI file and anything that writes one */
const SIG_MAJ = {C: 0, G: 1, D: 2, A: 3, E: 4, B: 5, 'F♯': 6, F: -1, 'B♭': -2, 'E♭': -3, 'A♭': -4, 'D♭': -5}, SIG_MIN = {A: 0, E: 1, B: 2, 'F♯': 3, 'C♯': 4, 'G♯': 5, D: -1, G: -2, C: -3, F: -4, 'B♭': -5, 'E♭': -6};
const keySig = (key, mode) => (mode ? SIG_MIN[ROOT_MIN[pc(key)]] : SIG_MAJ[ROOT_MAJ[pc(key)]]);
/* ctx {key, mode}: the chord is named as that key spells it */
function nameChord(notes, ctx) {
  const ns = [...new Set(notes)].sort((a,b)=>a-b);
  if (!ns.length) return {name:'—', root:null, quality:null};
  if (ns.length === 1) return {name: ctx ? rootInKey(pc(ns[0]), ctx.key, ctx.mode, null) : noteName(ns[0]), root:pc(ns[0]), quality:null};   // (Build 66 audit) as the key writes it
  const bass = pc(ns[0]);
  const set = [...new Set(ns.map(pc))].sort((a,b)=>a-b);
  if (set.length === 1) return {name: ctx ? rootInKey(bass, ctx.key, ctx.mode, null) : noteName(ns[0]), root:bass, quality:null};
  const key = a => a.join(',');
  // exact matches, every root candidate
  let best = null;
  for (const r of set) {
    const rel = key(set.map(p => pc(p - r)).sort((a,b)=>a-b));
    QUALITIES.forEach((q, qi) => {
      if (key(q.pcs) !== rel && !(q.full && r === bass && key(q.full) === rel)) return;
      // prefer: root in the bass, then simpler chords (fewer intervals), then library order
      // (Build 67 audit) when the root is not the bass, the stack of thirds reads before the added sixth: A C E G over E is Am7/E, not C6/E
      const score = (r === bass ? 0 : 100 + (q.sym === '6' || q.sym === 'm6' ? .1 : 0)) + q.iv.length * 2 + qi * 0.01;
      if (!best || score < best.score) best = {score, r, q};
    });
  }
  if (best) {
    const rn = ctx ? rootInKey(best.r, ctx.key, ctx.mode, best.q) : rootName(best.r, best.q);
    const name = rn + best.q.sym + (best.r === bass ? '' : '/' + toneName(best.r, best.q, bass, rn));
    return {name, root:best.r, quality:best.q.sym, rootName:rn, base: rn + best.q.sym};   // base: the chord without its bass note (Build 67 audit)
  }
  /* (Build 67 audit) THE FIFTH LEFT OUT. A seventh chord is still that chord without its fifth — root, third and seventh carry it, the shell a
     keyboard player reaches for first — so before anything looser the notes are read with the fifth above the bass put back: C E B = Cmaj7(no5),
     G B F A♭ = G7♭9(no5). Only chords with a third and a seventh qualify, and only on the bass note */
  const f5 = pc(bass + 7), shell = q => q.pcs.includes(7) && (q.pcs.includes(3) || q.pcs.includes(4)) && (q.pcs.includes(10) || q.pcs.includes(11));
  const no5 = (q, extra) => { const rn = ctx ? rootInKey(bass, ctx.key, ctx.mode, q) : rootName(bass, q), base = rn + q.sym + '(no5)', add = extra.map(p => toneName(bass, q, bass + p, rn, ctx)).join(',');
    return {name: base + (add ? ' +' + add : ''), root: bass, quality: q.sym, rootName: rn, base, no5: true} };
  if (!set.includes(f5)) { const rel = key([...set, f5].map(p => pc(p - bass)).sort((a,b)=>a-b)), q = QUALITIES.find(x => shell(x) && key(x.pcs) === rel); if (q) return no5(q, []) }
  // nearest: the biggest library chord fully inside the set, extra notes listed
  let near = null;
  for (const r of set) {
    const rel = new Set(set.map(p => pc(p - r)));
    QUALITIES.forEach((q, qi) => {
      const less5 = r === bass && !set.includes(f5) && shell(q);   // on the bass, a shell may be read with its fifth left out here too: C B♭ E A = C7(no5) +A
      if (!q.pcs.every(p => rel.has(p) || (less5 && p === 7))) return;
      const extra = [...rel].filter(p => !q.pcs.includes(p));
      const score = extra.length * 10 - (q.pcs.length - (less5 ? 1 : 0)) * 3 + (r === bass ? 0 : 4 + (q.sym === '6' || q.sym === 'm6' ? .1 : 0)) + (less5 ? 1 : 0) + qi * 0.01;   // (off the bass, thirds before the added sixth here too)
      if (!near || score < near.score) near = {score, r, q, extra, less5};
    });
  }
  if (near && near.q.pcs.length >= 2) {
    if (near.less5) return no5(near.q, near.extra);
    /* (Build 67 audit) an added note is spelled from the chord (toneName), exactly as the spelled line writes it; and a bass note that is not in the
       chord is written once, after the slash — it used to be listed again as an added note (E5/C +C) */
    const rn = ctx ? rootInKey(near.r, ctx.key, ctx.mode, near.q) : rootName(near.r, near.q), add = near.extra.filter(p => near.r === bass || pc(near.r + p) !== bass).map(p => toneName(near.r, near.q, near.r + p, rn, ctx)).join(',');
    return {name: rn + near.q.sym + (near.r === bass ? '' : '/' + toneName(near.r, near.q, bass, rn, ctx)) + (add ? ' +' + add : ''), root:near.r, quality:near.q.sym, rootName:rn, base: rn + near.q.sym};
  }
  /* (Build 67 audit) no chord: the notes themselves, from the bass up (they used to be listed from C whatever the bass was) */
  const low = []; ns.forEach(n => { if (!low.includes(pc(n))) low.push(pc(n)) });
  return {name: low.map(p => ctx ? rootInKey(p, ctx.key, ctx.mode, null) : NOTE[p]).join(' '), root:bass, quality:null};
}

/* A library chord as playable notes around C3. */
function buildChord(rootPc, qualityIndex, base) {
  const r = (base == null ? 48 : base) + pc(rootPc);
  return QUALITIES[qualityIndex].iv.map(i => r + i);
}

/* ───────── KEYS AND PROGRESSIONS (Zac 12-16: "known, secured, understood, reliable — nobody goes 'these chords don't go together'") ─────────
   The progressions are the standard ones taught and used everywhere, written in Roman numerals so they work in any key. Every chord of every
   progression is checked (tests/progressions_test.js) to lie inside the scale it belongs to — the key's own major or natural minor, or, where a
   progression names it, the harmonic minor (its major V) or the dorian (its major IV). */
const SCALES = {major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], dorian: [0, 2, 3, 5, 7, 9, 10], minorV: [0, 2, 3, 5, 7, 8, 10, 11]};
const MODES = ['MAJOR', 'MINOR'];
const NUMERALS = [{I: [0, ''], ii: [2, 'm'], iii: [4, 'm'], IV: [5, ''], V: [7, ''], vi: [9, 'm'], Imaj7: [0, 'maj7'], ii7: [2, 'm7'], iii7: [4, 'm7'], IVmaj7: [5, 'maj7'], V7: [7, '7'], vi7: [9, 'm7']},
                  {i: [0, 'm'], i7: [0, 'm7'], iv: [5, 'm'], iv7: [5, 'm7'], v: [7, 'm'], V: [7, ''], V7: [7, '7'], III: [3, ''], VI: [8, ''], VII: [10, ''], IV7: [5, '7'], 'iiø7': [2, 'm7♭5']}];
const PROGRESSIONS = [
  /* (Build 66, Zac 12-18: "way more ... EDM, house, jazz, soul, neo soul ... collegiate level" · "incredibly deep and soulful and nuanced and artistic ... It's got
     to be hip") THE NEW CHANGES — researched and theory-checked; listed first. Each gives its chords exactly ([semitones above the tonic, quality]), so
     borrowed chords, secondary and substitute dominants and passing diminished chords are spelled and numbered as they are (tests/progressions_test.js
     checks every chord's name, numeral, range and spelling in all twelve keys). genre and why are the research notes behind each. */
  {name: "PORCH LIGHT", mode: 0, roman: "Imaj9 ♭VImaj7 iv9 ♭VII13", rate: 1, scale: "major", chords: [[0, "maj9"], [8, "maj7"], [5, "m9"], [10, "13"]], genre: "downtempo / neo-soul", why: "Modal mixture from the parallel minor: ♭VImaj7 sits entirely inside iv9 so only the bass moves, then the backdoor dominant ♭VII13 lets its 7th (♭6) fall to 5 while its 3rd becomes the tonic's 9th, so home arrives by whole step instead of by leading tone."},
  {name: "ALWAYS LEAVING", mode: 0, roman: "IVmaj9 IVmaj9 III7♭13 III7♭13 vi9 vi9 v9 I13", rate: 1, scale: "major", chords: [[5, "maj9"], [5, "maj9"], [4, "7♭13"], [4, "7♭13"], [9, "m9"], [9, "m9"], [7, "m9"], [0, "13"]], genre: "neo-soul", why: "III7♭13 is V7/vi with the tonic note held over from IVmaj9 as its ♭13, and the borrowed v9 to I13 is a ii–V into IV, so the loop resolves into its own first bar and the tonic chord only ever appears as a dominant."},
  {name: "SCENIC ROUTE", mode: 0, roman: "Imaj9 viiø7 III7♭9 vi9 ii9 V13 Imaj9 Imaj9", rate: 1, scale: "major", chords: [[0, "maj9"], [11, "m7♭5"], [4, "7♭9"], [9, "m9"], [2, "m9"], [7, "13"], [0, "maj9"], [0, "maj9"]], genre: "gospel / jazz ballad", why: "The gospel 7-3-6-2-5-1: the tonic steps down to viiø7, and from there the roots fall by fifths all the way home. viiø7–III7♭9–vi9 is a minor ii–V–i into the relative minor (the ♭9 of III7 is the key's own 4th) before ii9–V13 closes on I."},
  {name: "WET PAVEMENT", mode: 0, roman: "Imaj9 ♭III9 ii9 ♭II7♯11", rate: 1, scale: "major", chords: [[0, "maj9"], [3, "9"], [2, "m9"], [1, "7♯11"]], genre: "jazz-rap / lo-fi", why: "The I–VI–ii–V turnaround with both dominants tritone-substituted (♭III9 for V7/ii, ♭II7♯11 for V7): each substitute keeps the original tritone while the bass drips chromatically ♭3–2–♭2–1, and the ♯11 of ♭II7 is the old dominant's root."},
  {name: "STAINED LIGHT", mode: 0, roman: "Imaj9 ♭VImaj7♯11 Imaj9 ♭IIImaj7♯11", rate: 1, scale: "major", chords: [[0, "maj9"], [8, "maj7♯11"], [0, "maj9"], [3, "maj7♯11"]], genre: "ambient / art-pop", why: "Chromatic mediants a major third below and a minor third above the tonic, with scale degrees 2 and 5 sounding in all four chords (the tonic's 9th is ♭VI's ♯11 and ♭III's major 7th), so a held top note stays still while the light changes underneath."},
  {name: "LOW SUN", mode: 0, roman: "Imaj9 ♭VIImaj9 ♭VImaj9 ♭VII9sus4", rate: 1, scale: "major", chords: [[0, "maj9"], [10, "maj9"], [8, "maj9"], [10, "9sus4"]], genre: "deep house / Balearic", why: "Real planing: one major-ninth shape slides down by whole steps through the borrowed ♭VII and ♭VI with every voice moving the same distance, then ♭VII9sus4, a backdoor dominant with no tritone, leans home by whole step."},
  {name: "SALT AIR", mode: 0, roman: "Imaj7♯11 II6/9", rate: 2, scale: "major", chords: [[0, "maj7♯11"], [2, "6/9"]], genre: "Balearic / ambient", why: "Pure Lydian: the major II carries the raised 4th as a colour rather than acting as V/V, so with no dominant anywhere the two chords trade three common tones (3, ♯4, 7) and nothing ever resolves."},
  {name: "BLUE THIRD", mode: 0, roman: "I9 IV13", rate: 2, scale: "major", chords: [[0, "9"], [5, "13"]], genre: "funk / boogie", why: "Blues-funk tonality in which both I and IV are dominant-quality: IV13's 7th is the tonic's blue ♭3, and the 9th of I becomes the 13th of IV, so a held top note changes colour instead of moving."},
  {name: "UNSPOKEN", mode: 0, roman: "ii9 iii7 IVmaj9 V9sus4", rate: 1, scale: "major", chords: [[2, "m9"], [4, "m7"], [5, "maj9"], [7, "9sus4"]], genre: "R&B slow jam", why: "A diatonic staircase on degrees 2–3–4–5 in which iii stays a plain m7 (its diatonic 9th would be a ♭9) and V9sus4, a IV triad over the dominant root with no tritone, shares four notes with ii9 and relaxes back to it instead of resolving, so the tonic is only implied."},
  {name: "UP THE AISLE", mode: 0, roman: "Imaj9 ♯i°7 ii9 ♯ii°7 iii7 IVmaj9 ♯iv°7 V13", rate: 1, scale: "major", chords: [[0, "maj9"], [1, "dim7"], [2, "m9"], [3, "dim7"], [4, "m7"], [5, "maj9"], [6, "dim7"], [7, "13"]], genre: "gospel / soul", why: "The gospel walk-up: the bass climbs chromatically from 1 to 5, and each passing diminished seventh is the rootless V7♭9 of the chord above it (♯i°7 = vii°7/ii, ♯ii°7 = vii°7/iii, ♯iv°7 = vii°7/V). Every step leans into the next until V13 turns the loop home."},
  {name: "SOFT FOCUS", mode: 0, roman: "IVmaj9 iii7", rate: 2, scale: "major", chords: [[5, "maj9"], [4, "m7"]], genre: "deep house / city pop", why: "The two-chord deep-house sway that never lands on I: IVmaj9 and iii7 share scale degrees 3 and 5, so the bass steps down a half step (4 to 3) while the upper voices barely move and the loop stays open-ended."},
  {name: "SHIFTING ROOMS", mode: 0, roman: "Imaj7 ♭IIImaj7 ♭VImaj7 ♭IImaj7", rate: 1, scale: "major", chords: [[0, "maj7"], [3, "maj7"], [8, "maj7"], [1, "maj7"]], genre: "beat scene / fusion", why: "Constant structure, in the shape of the old chromatic jazz turnaround: one major-seventh shape jumps up a minor third to a chromatic mediant, falls by two fifths through the flat side, then side-slips home by half step. Common tones hold it together (5 through I, ♭III and ♭VI; 1 through ♭VI, ♭II and the return to I)."},
  {name: "HIGH MEADOW", mode: 0, roman: "Iadd9 ♭VIIadd9 IVmaj9 Iadd9", rate: 1, scale: "major", chords: [[0, "add9"], [10, "add9"], [5, "maj9"], [0, "add9"]], genre: "folktronica / art-pop", why: "The Mixolydian double plagal: ♭VII to IV to I are two falling-fourth plagal steps with no leading tone, and the 9th of ♭VII is the tonic itself, so home never quite leaves while the open add9 shapes keep their seconds ringing."},
  {name: "AMEN LINE", mode: 0, roman: "Imaj9 I9 IVmaj9 iv6 iii7 ♭III7 ii9 V9sus4", rate: 1, scale: "major", chords: [[0, "maj9"], [0, "9"], [5, "maj9"], [5, "m6"], [4, "m7"], [3, "7"], [2, "m9"], [7, "9sus4"]], genre: "gospel ballad / soul", why: "I9 acts as V7/IV and one inner voice falls chromatically 7–♭7–6–♭6–5 through the borrowed iv6 into iii7, then ♭III7 (tritone substitute of V7/ii) slides the bass 3–♭3–2 into ii9 and a suspended dominant."},
  {name: "STILL POINT", mode: 0, roman: "Imaj9 vi9 IVmaj7♯11 iii7", rate: 1, scale: "major", chords: [[0, "maj9"], [9, "m9"], [5, "maj7♯11"], [4, "m7"]], genre: "ambient pop / chillwave", why: "Fully diatonic with no dominant: scale degrees 3 and 7 sound in every chord (3rd and 7th of I, 5th and 9th of vi, 7th and ♯11 of IV, root and 5th of iii), so the bass falls in thirds and one step under a halo that never moves."},
  {name: "ENDLESS HALLWAY", mode: 0, roman: "ii9 V13 iii7 VI7♭13", rate: 1, scale: "major", chords: [[2, "m9"], [7, "13"], [4, "m7"], [9, "7♭13"]], genre: "jazz / lo-fi hip-hop", why: "The 2-5-3-6 turnaround: V13 resolves to iii7, which stands in for the tonic (it shares three notes with Imaj7), and VI7♭13 (V7/ii, its ♭13 the key's own 4th) sends it back to ii, so the loop keeps talking without ever arriving."},
  {name: "THREE MOONS", mode: 0, roman: "Iadd9 iadd9 ♭VIadd9 ♭viadd9 IIIadd9 iiiadd9", rate: 1, scale: "major", chords: [[0, "add9"], [0, "madd9"], [8, "add9"], [8, "madd9"], [4, "add9"], [4, "madd9"]], genre: "cinematic / art-pop", why: "A hexatonic cycle in which parallel (P) and leading-tone-exchange (L) transformations alternate, each keeping two common tones and moving one voice a half step, so the roots split the octave into major thirds (1, ♭6, 3) while each major/minor pair holds its added 9th (♭vi to III is the enharmonic seam)."},
  {name: "SLOW THAW", mode: 0, roman: "Imaj9 iii7 ♭iii7 ii9", rate: 1, scale: "major", chords: [[0, "maj9"], [4, "m7"], [3, "m7"], [2, "m9"]], genre: "liquid drum and bass / soulful house", why: "iii7 melts down through the passing ♭iii7 into ii9 by chromatic planing (every voice slides a half step in parallel), and ii9 eases home to Imaj9 by step with no dominant at all."},
  {name: "PALE HARBOR", mode: 1, roman: "i9 VImaj7♯11", rate: 2, scale: "minor", chords: [[0, "m9"], [8, "maj7♯11"]], genre: "cloud rap / ambient", why: "Aeolian and fully diatonic: the ♯11 of VI is the key's own 2nd, so i9 and VImaj7♯11 share four notes (1, 2, ♭3, 5) and only ♭7 sinks to ♭6 over the falling bass."},
  {name: "SULFUR", mode: 1, roman: "i7 ♭IImaj7♯11 vii7 ♭IImaj7♯11", rate: 1, scale: "minor", chords: [[0, "m7"], [1, "maj7♯11"], [10, "m7"], [1, "maj7♯11"]], genre: "acid / UK bass", why: "Entirely Phrygian: ♭IImaj7♯11 sits a half step above the tonic yet holds the tonic as its major 7th and the 5th as its ♯11, and the minor vii7 keeps ♭2 sounding, so the menace comes with no leading tone and no dominant."},
  {name: "ASSEMBLY LINE", mode: 1, roman: "i9 v9 vii9 iv9", rate: 1, scale: "minor", chords: [[0, "m9"], [7, "m9"], [10, "m9"], [5, "m9"]], genre: "Detroit techno / dub techno", why: "Chord-memory real planing: one minor-ninth shape moved intact over roots 1, 5, ♭7 and 4, so out-of-key colours (the Dorian ♮6 inside v9, the Phrygian ♭2 inside vii9) sound inevitable because the sonority never changes."},
  {name: "CAIRN", mode: 1, roman: "Iquartal IIquartal IVquartal Vquartal", rate: 1, scale: "minor", chords: [[0, "quartal"], [2, "quartal"], [5, "quartal"], [7, "quartal"]], genre: "modal jazz / beat scene", why: "Stacks of three perfect fourths stay inside natural minor only on degrees 1, 2, 4 and 5, so planing them keeps every note diatonic. Each stack's only third is the minor tenth from bottom to top, so the colour stays open instead of plainly minor, and scale degree 4 rings through all four."},
  {name: "NOIR THREAD", mode: 1, roman: "iadd9 iMaj9 i9 i6/9 iv9 iv9 V7♭13 V7♭13", rate: 1, scale: "minor", chords: [[0, "madd9"], [0, "mMaj9"], [0, "m9"], [0, "m6/9"], [5, "m9"], [5, "m9"], [7, "7♭13"], [7, "7♭13"]], genre: "noir soul / trip-hop", why: "Line cliché: over a held minor tonic one voice falls chromatically 8–7–♭7–6, continues as the ♭3 of iv9 (the key's ♭6) and lands on the root of V7♭13, one unbroken chromatic thread from tonic to dominant."},
  {name: "EMBER STEPS", mode: 1, roman: "i9 VII6/9 VImaj9 V7♯9", rate: 1, scale: "minor", chords: [[0, "m9"], [10, "6/9"], [8, "maj9"], [7, "7♯9"]], genre: "soul / boom-bap hip-hop", why: "The old lament bass, the descending minor tetrachord 1–♭7–♭6–5, in soul extensions, with 5 and ♭7 sounding in every chord. It ends on the major dominant, whose ♯9 is the key's ♭7 rubbing against the raised leading tone, so the return to i9 feels earned and nothing like a fanfare."},
  {name: "SEVEN DOORS", mode: 1, roman: "i9 iv9 VII13 IIImaj9 VImaj9 iiø7 V7♭13 i9", rate: 1, scale: "minor", chords: [[0, "m9"], [5, "m9"], [10, "13"], [3, "maj9"], [8, "maj9"], [2, "m7♭5"], [7, "7♭13"], [0, "m9"]], genre: "jazz / jazz-rap", why: "The complete diatonic descending-fifths circle through all seven degrees: iv9–VII13–IIImaj9 is a ii–V–I in the relative major, VI crosses the scale's one diatonic tritone to iiø7, and iiø7–V7♭13–i9 closes with the dominant's ♭13 already sounding the tonic's minor 3rd."},
  {name: "LONG BREATH", mode: 1, roman: "iadd9 VImaj7 iadd9 VImaj7 iv9 V7sus4 V7 iadd9", rate: 1, scale: "minor", chords: [[0, "madd9"], [8, "maj7"], [0, "madd9"], [8, "maj7"], [5, "m9"], [7, "7sus4"], [7, "7"], [0, "madd9"]], genre: "minimalism / Berlin school", why: "Minimalist stasis, then one event: i(add9) and VImaj7 oscillate on three common tones for four bars, then iv9 prepares a 4–3 suspension (V7sus4 to V7) that brings in the leading tone only in bar 7, the bar before home."},
  {name: "IRON VEIL", mode: 1, roman: "iadd9 VImaj7 ♭IImaj7 V7♭9", rate: 1, scale: "minor", chords: [[0, "madd9"], [8, "maj7"], [1, "maj7"], [7, "7♭9"]], genre: "trap / dark drum and bass", why: "VI falls a fifth into the Neapolitan ♭IImaj7, the classical predominant, whose root drops a diminished third to the leading tone while its 3rd and 5th hold over as the 7th and ♭9 of V7♭9."},
  {name: "COLD LANTERN", mode: 1, roman: "iMaj9 IIImaj7♯5 VImaj7 V7♭9", rate: 1, scale: "minor", chords: [[0, "mMaj9"], [3, "maj7♯5"], [8, "maj7"], [7, "7♭9"]], genre: "drill / cinematic", why: "Harmonic minor's two uncanny sonorities, the minor-major tonic and the augmented III (exactly the tonic's upper four notes), keep the leading tone sounding in three of the four chords, so even VImaj7 to V7♭9 comes out as a cold glow and never a fanfare."},
  {name: "LATE TWIST", mode: 1, roman: "i9 i9 v7 v7 i9 i9 v7 ♯iii7", rate: 1, scale: "minor", chords: [[0, "m9"], [0, "m9"], [7, "m7"], [7, "m7"], [0, "m9"], [0, "m9"], [7, "m7"], [4, "m7"]], genre: "deep house", why: "A sway between the tonic and the minor dominant (no leading tone), with scale degrees 2 and 5 in every bar, until bar 8 swaps in ♯iii7, borrowed from the parallel major. It is a chromatic mediant of v7 that keeps those two common tones, but it holds the major dominant triad inside it, so the leading tone finally appears and rises into i9 while its ♮3 sinks to ♭3."},
  {name: "HONEY DUSK", mode: 1, roman: "i9 IV9 VImaj9 V7♯9", rate: 1, scale: "minor", chords: [[0, "m9"], [5, "9"], [8, "maj9"], [7, "7♯9"]], genre: "neo-soul", why: "Three minors in one loop: IV9 borrows Dorian's raised 6th, VImaj9 restores the Aeolian ♭6 (an inner line ♮6–♭6–5), and V7♯9 takes harmonic minor's leading tone and sets the natural minor's ♭7 against it as the ♯9."},
  {name: "OUTWARD BLOOM", mode: 1, roman: "i9 i9 VI7♯11 V7♭13", rate: 1, scale: "minor", chords: [[0, "m9"], [0, "m9"], [8, "7♯11"], [7, "7♭13"]], genre: "soul / cinematic", why: "VI7♯11 is enharmonically the German augmented sixth (and the tritone substitute of V/V): its ♭6 and ♯4 expand outward to the octave on 5 while its ♯11 (the key's 2nd) and its 5th (the key's ♭3) hold into V7♭13 as that chord's 5th and ♭13."},
  {name: "SLIPPED GEAR", mode: 1, roman: "i11 i11 ♭ii11 i11", rate: 1, scale: "minor", chords: [[0, "m11"], [0, "m11"], [1, "m11"], [0, "m11"]], genre: "funk / modal jazz", why: "A static minor-eleventh vamp that side-slips the identical shape a half step up for one bar and returns: the modal side-slip, where deliberate outside tension resolves simply by coming back."},
  {name: "DRY SEASON", mode: 1, roman: "i7 IIImaj7 VII6 iv9", rate: 1, scale: "minor", chords: [[0, "m7"], [3, "maj7"], [10, "6"], [5, "m9"]], genre: "Afro house / space disco", why: "From III the roots fall by perfect fourths (III–VII–iv–i), the plagal direction, with no leading tone anywhere, and scale degree 5 sounds in every chord, so a pedal-tone figure never breaks while the bass sinks home."},
  {name: "NIGHT RIVER", mode: 1, roman: "iv9 VII9sus4 IIImaj9 VImaj9", rate: 1, scale: "minor", chords: [[5, "m9"], [10, "9sus4"], [3, "maj9"], [8, "maj9"]], genre: "liquid drum and bass", why: "A descending-fifths chain inside natural minor (a ii–V–I of the relative major with a suspended V, then on to VI) that never touches i and keeps ♭3 in every chord, so the loop floats in the relative major and never cadences on the tonic."},
  {name: "STEAM VENT", mode: 1, roman: "i9 vii9", rate: 2, scale: "minor", chords: [[0, "m9"], [10, "m9"]], genre: "dub techno", why: "One minor-ninth shape planed down a whole step: vii9 brings in the Phrygian ♭2 as its 3rd while 1 and ♭7 stay as common tones, a static, hypnotic shadow that the return to i9 lifts."},
  // MAJOR KEYS
  {name: 'POP', mode: 0, roman: 'I V vi IV', rate: 1, scale: 'major'},              // the most used progression in popular music
  {name: 'DOO-WOP', mode: 0, roman: 'I vi IV V', rate: 1, scale: 'major'},          // the 1950s progression
  {name: 'SENSITIVE', mode: 0, roman: 'vi IV I V', rate: 1, scale: 'major'},        // the same four chords, started on the minor
  {name: 'ANTHEM', mode: 0, roman: 'IV I V vi', rate: 1, scale: 'major'},
  {name: 'ROCK', mode: 0, roman: 'I IV V IV', rate: 1, scale: 'major'},
  {name: 'TURNAROUND', mode: 0, roman: 'I vi ii V', rate: 1, scale: 'major'},       // the circle of fifths home
  {name: 'TWO FIVE ONE', mode: 0, roman: 'ii7 V7 Imaj7 Imaj7', rate: 1, scale: 'major'},   // the jazz cadence
  {name: 'ROYAL ROAD', mode: 0, roman: 'IVmaj7 V7 iii7 vi7', rate: 1, scale: 'major'},     // the J-pop and city-pop progression
  {name: 'CANON', mode: 0, roman: 'I V vi iii IV I IV V', rate: 1, scale: 'major'},        // Pachelbel's
  {name: 'LUSH', mode: 0, roman: 'Imaj7 IVmaj7', rate: 2, scale: 'major'},          // two chords, deep house
  // MINOR KEYS
  {name: 'EPIC', mode: 1, roman: 'i VI III VII', rate: 1, scale: 'minor'},          // the minor pop and trance progression
  {name: 'AEOLIAN', mode: 1, roman: 'i VII VI VII', rate: 1, scale: 'minor'},
  {name: 'RISE', mode: 1, roman: 'VI VII i i', rate: 1, scale: 'minor'},            // the climb home
  {name: 'CADENCE', mode: 1, roman: 'i VI VII i', rate: 1, scale: 'minor'},
  {name: 'NATURAL', mode: 1, roman: 'i iv v i', rate: 1, scale: 'minor'},
  {name: 'ANDALUSIAN', mode: 1, roman: 'i VII VI V', rate: 1, scale: 'minorV'},     // the flamenco descent, ending on the major V
  {name: 'DRAMA', mode: 1, roman: 'i iv VI V', rate: 1, scale: 'harmonic'},
  {name: 'MINOR TWO FIVE', mode: 1, roman: 'iiø7 V7 i i', rate: 1, scale: 'harmonic'},
  {name: 'DEEP', mode: 1, roman: 'i7 iv7', rate: 2, scale: 'minor'},                // two minor sevenths: deep house, minimal, drum and bass
  {name: 'DORIAN', mode: 1, roman: 'i7 IV7', rate: 2, scale: 'dorian'},             // the dorian vamp
].map(p => Object.assign(p, {exact: !!p.chords, chords: p.chords ? p.chords.map(([s, q]) => [s, q === 'maj' ? '' : q]) : p.roman.split(' ').map(r => NUMERALS[p.mode][r])})).filter(p => {   // (Build 66 audit) checked at load
  const ok = typeof p.roman === 'string' && Array.isArray(p.chords) && p.chords.length > 0 && p.chords.every(c => Array.isArray(c) && Number.isInteger(c[0]) && QUALITIES.some(q => q.sym === c[1]));
  if (!ok && typeof console !== 'undefined') console.warn('ARPCADE: progression left out (unknown chord):', p.name); return ok });   // (Build 66) a progression may give its chords exactly: [semitones above the tonic, quality]
const progsFor = mode => PROGRESSIONS.filter(p => p.mode === mode);
/* a progression in a key, as playable notes: every chord in root position, its root between G2 and F♯3 (where the chord library puts them) */
function buildProgression(key, p) { return p.chords.map(([semi, sym]) => { const r = pc(key + semi); return buildChord(r, QUALITIES.findIndex(q => q.sym === sym), r > 6 ? 36 : 48) }) }
/* the name of a key: G♯ MINOR, A♭ MAJOR */
const keyName = (key, mode) => (mode ? ROOT_MIN : ROOT_MAJ)[pc(key)] + ' ' + MODES[mode];
/* any chord as a Roman numeral in a key: upper case major, lower case minor, ° diminished, ø half diminished */
const ROMAN = ['I', 'II', 'II', 'III', 'III', 'IV', 'IV', 'V', 'VI', 'VI', 'VII', 'VII'], ACC = [['', '♭', '', '♭', '', '', '♯', '', '♭', '', '♭', ''], ['', '♭', '', '', '♯', '', '♭', '', '', '♯', '', '♯']];
function romanOf(notes, key, mode) { const nm = nameChord(notes); if (nm.root == null || nm.quality == null) return '—'; const d = pc(nm.root - key), q = nm.quality, dim = /^(dim|dim7|m7♭5)$/.test(q), up = dim && RAISED_DIM[mode ? 1 : 0][d];
  const base = up ? ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][up - 1] : (mode && (d === 6) ? 'V' : ROMAN[d]), acc = up ? '♯' : dim && mode && d === 11 ? '' : dim && mode && d === 10 ? '♭' : ACC[mode][d];   // (Build 66 audit) raised-degree diminished chords · vii° in minor unmarked · (Build 67 audit) so the diminished chord on the lowered seventh wears its ♭: one numeral, one chord
  const minor = /^m(?!aj)/.test(q) || q === 'dim' || q === 'dim7', num = acc + (minor ? base.toLowerCase() : base);
  if (q === 'dim') return num + '°'; if (q === 'dim7') return num + '°7'; if (q === 'm7♭5') return num + 'ø7'; if (q === 'aug') return num + '+';
  return num + (minor ? q.replace(/^m/, '') : q) }
/* (Build 67 audit) what a chord card prints: the chord without its bass note or added notes, put together from its parts — never by cutting the
   name at a "/", which the 6/9 chord has one of its own. noBass does the same for a name that is already written out */
const chordBase = (notes, ctx) => { const nm = nameChord(notes, ctx); return nm.base || nm.name }, noBass = name => String(name).replace(/\/[A-G][♯♭×]*(?= \+|$)/, '');
A.theory = { NOTE, BOTH, QUALITIES, FAMILIES, SCALES, MODES, PROGRESSIONS, progsFor, buildProgression, keyName, keySig, romanOf, pc, noteName, fullName, rootName, rootInKey, spell, spellNotes, toneName, pitchName, pitchNames, chordBase, noBass, withOctave, nameChord, buildChord };
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
