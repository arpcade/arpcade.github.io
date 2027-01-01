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
  {sym:'maj7♯11', name:'Major 7th sharp 11', iv:[0,4,7,11,18]},
  {sym:'11',      name:'Dominant 11th',    iv:[0,4,7,10,14,17]},
  {sym:'m11',     name:'Minor 11th',       iv:[0,3,7,10,14,17]},
  {sym:'maj11',   name:'Major 11th',       iv:[0,4,7,11,14,17]},
  {sym:'13',      name:'Dominant 13th',    iv:[0,4,7,10,14,21]},
  {sym:'maj13',   name:'Major 13th',       iv:[0,4,7,11,14,21]},
  {sym:'m13',     name:'Minor 13th',       iv:[0,3,7,10,14,21]},
  {sym:'7♭13',    name:'7th flat 13',      iv:[0,4,7,10,20]},
  // (Build 69) no quartal chord type: a stack of fourths is a voicing, named by the chord it spells (C F B♭ E♭ is F7sus4/C)
];
QUALITIES.forEach(q => { q.pcs = [...new Set(q.iv.map(i => i % 12))].sort((a,b)=>a-b) });
/* (Build 67 audit) a thirteenth chord in full has its eleventh too (1 3 5 ♭7 9 11 13); the library keeps the voicing players use, without it. By name
   they are the same chord, so the full stack on its root is recognised as that thirteenth */
QUALITIES.forEach(q => { if (/^(13|maj13|m13)$/.test(q.sym)) q.full = [...q.pcs, 5].sort((a, b) => a - b) });
/* (Build 88 audit) and a thirteenth is played without its ninth as often as with it (root, third, seventh and thirteenth carry it): by name the same chord again */
QUALITIES.forEach(q => { if (/^(13|m13)$/.test(q.sym)) q.lean = q.pcs.filter(p => p !== 2) });
/* every chord's formula: which degrees of the scale it is built from (a minor 7th is 1 ♭3 5 ♭7) */
const DEG = {0:'1',1:'♭2',2:'2',3:'♭3',4:'3',5:'4',6:'♭5',7:'5',8:'♯5',9:'6',10:'♭7',11:'7',13:'♭9',14:'9',15:'♯9',17:'11',18:'♯11',20:'♭13',21:'13'};
QUALITIES.forEach(q => { if (!q.deg) q.deg = q.iv.map(i => DEG[i]) });
/* The library is laid out the way chord books lay it out: by family, from the plainest chord to the richest, and inside each family major first,
   then dominant, then minor. */
const FAMILIES = [
  {name:'TRIADS',      q:['', 'm', 'dim', 'aug']},
  {name:'SUS · POWER', q:['sus2', 'sus4', '5', '7sus2', '7sus4', '9sus4']},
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
/* (Build 67 audit) two families take the root name that needs no double sign: a diminished chord is a leading-tone chord and sits on the sharp
   side (D♯dim7 = D♯ F♯ A C, where E♭ would need B♭♭ and D♭♭); an augmented chord on F♯ is written from G♭ (F♯ would need C×) */
const ROOT_AUG = ROOT_MAJ.map(n => n === 'F♯' ? 'G♭' : n);
const rootName = (r, q) => (!q ? ROOT_MAJ : /^(dim|dim7|m7♭5)$/.test(q.sym) ? SHARP : /^(aug|7♯5|maj7♯5)$/.test(q.sym) ? ROOT_AUG : q.iv.includes(3) ? ROOT_MIN : ROOT_MAJ)[pc(r)];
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
  /* (Build 88 audit) THE BASS IS THE NINTH. B♭ D F over C is B♭/C, and F A C E over G is Fmaj7/G: the bass was counted twice, as the chord's ninth and after the slash (B♭add9/C). The root stays */
  if (best && best.r !== bass && pc(bass - best.r) === 2 && best.q.iv.includes(14)) { const k2 = key(best.q.pcs.filter(p => p !== 2)), q2 = QUALITIES.find(q => !q.iv.includes(14) && key(q.pcs) === k2); if (q2) best = {r: best.r, q: q2} }
  /* (Build 88 audit) THE NINTH LEFT OUT. C E G B♭ A is C13 and C E♭ G B♭ A is Cm13 (they read C6 +B♭ and Cm6 +B♭): only on the bass note, and only where no chord fits exactly, so no chord changes its root */
  if (!best) { const rel = key(set.map(p => pc(p - bass)).sort((a,b)=>a-b)), q = QUALITIES.find(x => x.lean && key(x.lean) === rel); if (q) best = {r: bass, q} }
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
  if (!set.includes(f5)) { const rel = key([...set, f5].map(p => pc(p - bass)).sort((a,b)=>a-b)), q = QUALITIES.find(x => shell(x) && key(x.pcs) === rel) || QUALITIES.find(x => shell(x) && x.lean && key(x.lean) === rel) /* (Build 88 audit) C B♭ E A = C13(no5) */; if (q) return no5(q, []) }
  // nearest: the biggest library chord fully inside the set, extra notes listed
  let near = null;
  for (const r of set) {
    const rel = new Set(set.map(p => pc(p - r)));
    QUALITIES.forEach((q, qi) => {
      const less5 = r === bass && !set.includes(f5) && shell(q);   // on the bass, a shell may be read with its fifth left out here too: C B♭ E F = C7(no5) +F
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
/* (Build 69) the bones: nine to a scale, each called what musicians call it (its numerals where it has no other name); the two twelve-bar forms and the line cliché name the notes they add to the key */
const SCALES = {major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10], harmonic: [0, 2, 3, 5, 7, 8, 11], dorian: [0, 2, 3, 5, 7, 9, 10], minorV: [0, 2, 3, 5, 7, 8, 10, 11],
  twelveBar: [0, 2, 3, 4, 5, 7, 9, 10, 11], minorTwelveBar: [0, 2, 3, 5, 6, 7, 8, 10, 11], cliche: [0, 2, 3, 5, 7, 8, 9, 10, 11]};   // (Build 69) major + the ♭3 and ♭7 of IV7 and I7 · minor + the ♭5 of VI7 and the leading tone of V7 · minor + the falling 7, ♭7 and 6
const MODES = ['MAJOR', 'MINOR'];
const NUMERALS = [{I: [0, ''], ii: [2, 'm'], iii: [4, 'm'], IV: [5, ''], V: [7, ''], vi: [9, 'm'], Imaj7: [0, 'maj7'], ii7: [2, 'm7'], iii7: [4, 'm7'], IVmaj7: [5, 'maj7'], V7: [7, '7'], vi7: [9, 'm7'], I7: [0, '7'], IV7: [5, '7']},
                  {i: [0, 'm'], i7: [0, 'm7'], iv: [5, 'm'], iv7: [5, 'm7'], v: [7, 'm'], V: [7, ''], V7: [7, '7'], III: [3, ''], VI: [8, ''], VII: [10, ''], IV7: [5, '7'], 'iiø7': [2, 'm7♭5'], iMaj7: [0, 'mMaj7'], i6: [0, 'm6'], VI7: [8, '7']}];
const PROGRESSIONS = [
  // MAJOR KEYS (Build 69: the bones, each beside its minor partner below)
  {name: 'I V vi IV', mode: 0, roman: 'I V vi IV', rate: 1, scale: 'major'},                // the most used progression in popular music
  {name: 'I IV V IV', mode: 0, roman: 'I IV V IV', rate: 1, scale: 'major'},                // the three chords of rock and roll
  {name: 'DOO-WOP', mode: 0, roman: 'I vi IV V', rate: 1, scale: 'major'},                  // the 1950s progression
  {name: 'CANON', mode: 0, roman: 'I V vi iii IV I IV V', rate: 1, scale: 'major'},         // Pachelbel's
  {name: '12-BAR BLUES', mode: 0, roman: 'I7 IV7 I7 V7 IV7 I7 V7', bars: [4, 2, 2, 1, 1, 1, 1], rate: 1, scale: 'twelveBar'},   // (Build 69) the twelve bars: four on I, two on IV, two on I, then V IV I V
  {name: 'ii V I', mode: 0, roman: 'ii7 V7 Imaj7 Imaj7', rate: 1, scale: 'major'},          // the jazz cadence
  {name: 'ROYAL ROAD', mode: 0, roman: 'IVmaj7 V7 iii7 vi7', rate: 1, scale: 'major'},      // the J-pop and city-pop progression
  {name: 'Imaj7 IVmaj7', mode: 0, roman: 'Imaj7 IVmaj7', rate: 2, scale: 'major'},          // two chords, deep house
  {name: 'BLUES VAMP', mode: 0, roman: 'I7 IV7', rate: 4, scale: 'twelveBar'},               // (Build 76) the blues' first two chords, back and forth
  // MINOR KEYS (Build 69: each in the place of its major partner, so switching the scale keeps the place)
  {name: 'i VI III VII', mode: 1, roman: 'i VI III VII', rate: 1, scale: 'minor'},          // the same four chords as I V vi IV, from the relative minor
  {name: 'i iv v i', mode: 1, roman: 'i iv v i', rate: 1, scale: 'minor'},                  // natural minor's own tonic, subdominant and dominant
  {name: 'ANDALUSIAN', mode: 1, roman: 'i VII VI V', rate: 1, scale: 'minorV'},             // the flamenco descent, ending on the major V
  {name: 'LINE CLICHE', mode: 1, roman: 'i iMaj7 i7 i6', rate: 1, scale: 'cliche'},         // (Build 69) over a held minor chord one voice falls by half steps: 1, 7, ♭7, 6
  {name: 'MINOR BLUES', mode: 1, roman: 'i7 iv7 i7 VI7 V7 i7 V7', bars: [4, 2, 2, 1, 1, 1, 1], rate: 1, scale: 'minorTwelveBar'},   // (Build 69) the twelve bars in minor, VI7 falling to V7 in bars 9 and 10
  {name: 'ii V i', mode: 1, roman: 'iiø7 V7 i i', rate: 1, scale: 'harmonic'},              // the jazz cadence in minor
  {name: 'AEOLIAN CADENCE', mode: 1, roman: 'VI VII i i', rate: 1, scale: 'minor'},         // the climb home through VI and VII
  {name: 'DORIAN VAMP', mode: 1, roman: 'i7 IV7', rate: 2, scale: 'dorian'},                // the dorian vamp: minor i, major IV
  {name: 'MINOR VAMP', mode: 1, roman: 'i7 iv7', rate: 4, scale: 'minor'},                  // (Build 76, Zac 12-24, of the minor blues' first two chords: "that actually works ... I figure 2 is often a very good choice") back and forth, all in the key
].map(p => Object.assign(p, {chords: p.roman.split(' ').map(r => NUMERALS[p.mode][r])})).filter(p => {   // (Build 66 audit) checked at load
  const ok = typeof p.roman === 'string' && Array.isArray(p.chords) && p.chords.length > 0 && p.chords.every(c => Array.isArray(c) && Number.isInteger(c[0]) && QUALITIES.some(q => q.sym === c[1])) && (!p.bars || (p.bars.length === p.chords.length && p.bars.every(b => Number.isInteger(b) && b >= 1 && b <= 8)));
  if (!ok && typeof console !== 'undefined') console.warn('ARPCADE: progression left out (unknown chord):', p.name); return ok });   // (Build 69) bars: each chord's own bars, where the form sets them
const progsFor = mode => PROGRESSIONS.filter(p => p.mode === mode);
/* (Build 69) a progression saved under a name the list no longer has comes back as the kept one closest to it: the same first chord where one exists, then the closest in harmony */
const PROG_ALIAS = {'POP': 'I V vi IV', 'SENSITIVE': 'I V vi IV', 'THREE MOONS': 'I V vi IV', 'ROCK': 'I IV V IV', 'HIGH MEADOW': 'I IV V IV', 'TURNAROUND': 'DOO-WOP', 'WET PAVEMENT': 'DOO-WOP', 'STILL POINT': 'DOO-WOP',
  'SCENIC ROUTE': 'CANON', 'UP THE AISLE': 'CANON', 'BLUE THIRD': '12-BAR BLUES', 'TWO FIVE ONE': 'ii V I', 'UNSPOKEN': 'ii V I', 'ENDLESS HALLWAY': 'ii V I', 'ANTHEM': 'ROYAL ROAD', 'ALWAYS LEAVING': 'ROYAL ROAD', 'SOFT FOCUS': 'ROYAL ROAD',
  'LUSH': 'Imaj7 IVmaj7', 'PORCH LIGHT': 'Imaj7 IVmaj7', 'STAINED LIGHT': 'Imaj7 IVmaj7', 'LOW SUN': 'Imaj7 IVmaj7', 'SALT AIR': 'Imaj7 IVmaj7', 'SHIFTING ROOMS': 'Imaj7 IVmaj7', 'AMEN LINE': 'Imaj7 IVmaj7', 'SLOW THAW': 'Imaj7 IVmaj7',
  'EPIC': 'i VI III VII', 'CADENCE': 'i VI III VII', 'PALE HARBOR': 'i VI III VII', 'LONG BREATH': 'i VI III VII', 'DRY SEASON': 'i VI III VII', 'NIGHT RIVER': 'i VI III VII', 'NATURAL': 'i iv v i', 'ASSEMBLY LINE': 'i iv v i', 'LATE TWIST': 'i iv v i',
  'AEOLIAN': 'ANDALUSIAN', 'DRAMA': 'ANDALUSIAN', 'EMBER STEPS': 'ANDALUSIAN', 'IRON VEIL': 'ANDALUSIAN', 'COLD LANTERN': 'ANDALUSIAN', 'NOIR THREAD': 'LINE CLICHE', 'SEVEN DOORS': 'MINOR BLUES', 'OUTWARD BLOOM': 'MINOR BLUES',
  'MINOR TWO FIVE': 'ii V i', 'RISE': 'AEOLIAN CADENCE', 'DORIAN': 'DORIAN VAMP', 'DEEP': 'DORIAN VAMP', 'SULFUR': 'DORIAN VAMP', 'CAIRN': 'DORIAN VAMP', 'HONEY DUSK': 'DORIAN VAMP', 'SLIPPED GEAR': 'DORIAN VAMP', 'STEAM VENT': 'DORIAN VAMP'};
const progAlias = name => Object.prototype.hasOwnProperty.call(PROG_ALIAS, name) ? PROG_ALIAS[name] : name, progIndex = (mode, name) => { const nm = progAlias(name); return progsFor(mode).findIndex(p => p.name === nm) };   // (the place in its scale's list, -1 for none)
/* a progression in a key, as playable notes: every chord in root position, its root between G2 and F♯3 (where the chord library puts them).
   (Build 88 audit) A root one step from the chord before it sits in the octave next to it: a bass that walks by step is no longer broken by a leap of a seventh (ANDALUSIAN in A minor went A2 G2 F3 E3).
   Chord 1 never moves; where the walk would pass under E2 the whole progression stays as it was. old: every root in its own octave, as a song kept before this was built */
function buildProgression(key, p, old) { const at = p.chords.map(([semi]) => { const r = pc(key + semi); return (r > 6 ? 36 : 48) + r }), walk = []; at.forEach((m, i) => { const v = walk[i - 1]; walk.push(i && Math.abs(m - v) > 2 ? [m - 12, m + 12].find(x => Math.abs(x - v) <= 2) ?? m : m) });
  const roots = old || Math.min(...walk) < 40 ? at : walk; return p.chords.map(([semi, sym], i) => buildChord(key + semi, QUALITIES.findIndex(q => q.sym === sym), roots[i] - pc(key + semi))) }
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
A.theory = { NOTE, BOTH, QUALITIES, FAMILIES, SCALES, MODES, PROGRESSIONS, PROG_ALIAS, progsFor, progAlias, progIndex, buildProgression, keyName, keySig, romanOf, pc, noteName, fullName, rootName, rootInKey, spell, spellNotes, toneName, pitchName, pitchNames, chordBase, noBass, withOctave, nameChord, buildChord };
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
