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
/* every chord's formula: which degrees of the scale it is built from (a minor 7th is 1 ♭3 5 ♭7) */
const DEG = {0:'1',1:'♭2',2:'2',3:'♭3',4:'3',5:'4',6:'♭5',7:'5',8:'♯5',9:'6',10:'♭7',11:'7',13:'♭9',14:'9',15:'♯9',17:'11',18:'♯11',20:'♭13',21:'13'};
QUALITIES.forEach(q => { if (!q.deg) q.deg = q.iv.map(i => DEG[i]) });
/* The library is laid out the way chord books lay it out: by family, from the plainest chord to the richest, and inside each family major first,
   then dominant, then minor. */
const FAMILIES = [
  {name:'TRIADS',      q:['', 'm', 'dim', 'aug']},
  {name:'SUS · POWER', q:['sus2', 'sus4', '5', '7sus2', '7sus4', '9sus4', 'quartal']},
  {name:'SIXTH · ADD', q:['6', 'm6', '6/9', 'm6/9', 'add9', 'madd9', 'add11']},
  {name:'SEVENTHS',    q:['maj7', '7', 'm7', 'mMaj7', 'm7♭5', 'dim7']},
  {name:'NINTHS',      q:['maj9', '9', 'm9', 'mMaj9']},
  {name:'ELEVENTHS',   q:['maj11', '11', 'm11']},
  {name:'THIRTEENTHS', q:['maj13', '13', 'm13']},
  {name:'ALTERED',     q:['7♭5', '7♯5', 'maj7♯5', '7♭9', '7♯9', '7♯11', 'maj7♯11', '7♭13']},
].map(f => ({name: f.name, q: f.q.map(sym => QUALITIES.findIndex(x => x.sym === sym))}));

const pc = n => ((n % 12) + 12) % 12;
const noteName = n => NOTE[pc(n)];
/* the root's name for a chord of quality q: chords with a minor third take the sharp-side names (C♯m, G♯m), the rest the flat-side ones (D♭, A♭) */
const rootName = (r, q) => (q && q.iv.includes(3) ? ROOT_MIN : ROOT_MAJ)[pc(r)];
/* the chord's notes, spelled by the letter each degree lands on (A♭7 is A♭ C E♭ G♭, not G♯ C D♯ F♯). Where strict spelling would need a double
   sign or a rare name (E♯, C♭ …) the everyday name of that key is shown instead. */
function spell(r, q) { const L = 'CDEFGAB', NAT = [0, 2, 4, 5, 7, 9, 11], li = L.indexOf(rootName(r, q)[0]);
  return q.iv.map((iv, k) => { const d = parseInt(q.deg[k].replace(/[♭♯]/g, ''), 10), l = (li + d - 1) % 7, t = pc(r + iv), acc = ((t - NAT[l] + 18) % 12) - 6, nm = L[l] + (acc === 1 ? '♯' : acc === -1 ? '♭' : '');
    return acc === 0 || (Math.abs(acc) === 1 && !['E♯', 'B♯', 'C♭', 'F♭'].includes(nm)) ? nm : (acc > 0 ? SHARP : FLAT)[t] }) }
const fullName = n => NOTE[pc(n)] + (Math.floor(n / 12) - 1);
/* one pitch as a chord of root r and quality q would write it: a chord tone takes its spelled name (the G♯ of E, the A♭ of Fm); a note outside the
   chord keeps to the root's side of the keyboard (sharps with C♯m, flats with A♭) */
function toneName(r, q, p) { const k = q.iv.findIndex(iv => pc(r + iv) === pc(p)); if (k >= 0) return spell(r, q)[k];
  const rn = rootName(r, q); return (rn.includes('♯') ? SHARP : rn.includes('♭') ? FLAT : NOTE)[pc(p)] }
/* the notes of any chord, each named as that chord spells it (A♭7 = A♭ C E♭ G♭); a set of notes that is no known chord keeps the everyday names */
function spellNotes(notes) { const nm = nameChord(notes), q = nm.quality == null ? null : QUALITIES.find(x => x.sym === nm.quality);
  return q && nm.root != null ? notes.map(n => toneName(nm.root, q, n)) : notes.map(noteName) }

/* Name any set of MIDI notes: exact match first (root in the bass wins), then slash chords, then the closest chord
   plus its extra notes. Returns {name, root, quality} — name is what the screen shows. */
function nameChord(notes) {
  const ns = [...new Set(notes)].sort((a,b)=>a-b);
  if (!ns.length) return {name:'—', root:null, quality:null};
  if (ns.length === 1) return {name:noteName(ns[0]), root:pc(ns[0]), quality:null};
  const bass = pc(ns[0]);
  const set = [...new Set(ns.map(pc))].sort((a,b)=>a-b);
  if (set.length === 1) return {name:noteName(ns[0]), root:bass, quality:null};
  const key = a => a.join(',');
  // exact matches, every root candidate
  let best = null;
  for (const r of set) {
    const rel = key(set.map(p => pc(p - r)).sort((a,b)=>a-b));
    QUALITIES.forEach((q, qi) => {
      if (key(q.pcs) !== rel) return;
      // prefer: root in the bass, then simpler chords (fewer intervals), then library order
      const score = (r === bass ? 0 : 100) + q.iv.length * 2 + qi * 0.01;
      if (!best || score < best.score) best = {score, r, q};
    });
  }
  if (best) {
    const name = rootName(best.r, best.q) + best.q.sym + (best.r === bass ? '' : '/' + toneName(best.r, best.q, bass));
    return {name, root:best.r, quality:best.q.sym};
  }
  // nearest: the biggest library chord fully inside the set, extra notes listed
  let near = null;
  for (const r of set) {
    const rel = new Set(set.map(p => pc(p - r)));
    QUALITIES.forEach((q, qi) => {
      if (!q.pcs.every(p => rel.has(p))) return;
      const extra = [...rel].filter(p => !q.pcs.includes(p));
      const score = extra.length * 10 - q.pcs.length * 3 + (r === bass ? 0 : 4) + qi * 0.01;
      if (!near || score < near.score) near = {score, r, q, extra};
    });
  }
  if (near && near.q.pcs.length >= 2) {
    const add = near.extra.map(p => toneName(near.r, near.q, near.r + p)).join(',');
    return {name: rootName(near.r, near.q) + near.q.sym + (near.r === bass ? '' : '/' + toneName(near.r, near.q, bass)) + ' +' + add, root:near.r, quality:near.q.sym};
  }
  return {name: set.map(p => NOTE[p]).join(' '), root:bass, quality:null};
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
].map(p => Object.assign(p, {chords: p.roman.split(' ').map(r => NUMERALS[p.mode][r])}));
const progsFor = mode => PROGRESSIONS.filter(p => p.mode === mode);
/* a progression in a key, as playable notes: every chord in root position, its root between G2 and F♯3 (where the chord library puts them) */
function buildProgression(key, p) { return p.chords.map(([semi, sym]) => { const r = pc(key + semi); return buildChord(r, QUALITIES.findIndex(q => q.sym === sym), r > 6 ? 36 : 48) }) }
/* the name of a key: G♯ MINOR, A♭ MAJOR */
const keyName = (key, mode) => (mode ? ROOT_MIN : ROOT_MAJ)[pc(key)] + ' ' + MODES[mode];
/* any chord as a Roman numeral in a key: upper case major, lower case minor, ° diminished, ø half diminished */
const ROMAN = ['I', 'II', 'II', 'III', 'III', 'IV', 'V', 'V', 'VI', 'VI', 'VII', 'VII'], ACC = [['', '♭', '', '♭', '', '', '♯', '', '♭', '', '♭', ''], ['', '♭', '', '', '♯', '', '♭', '', '', '♯', '', '♯']];
function romanOf(notes, key, mode) { const nm = nameChord(notes); if (nm.root == null || nm.quality == null) return '—'; const d = pc(nm.root - key), q = nm.quality, base = (mode && (d === 6) ? 'V' : ROMAN[d]);
  const minor = /^m(?!aj)/.test(q) || q === 'dim' || q === 'dim7', num = ACC[mode][d] + (minor ? base.toLowerCase() : base);
  if (q === 'dim') return num + '°'; if (q === 'dim7') return num + '°7'; if (q === 'm7♭5') return num + 'ø7';
  return num + (minor ? q.replace(/^m/, '') : q) }
A.theory = { NOTE, BOTH, QUALITIES, FAMILIES, SCALES, MODES, PROGRESSIONS, progsFor, buildProgression, keyName, romanOf, pc, noteName, fullName, rootName, spell, spellNotes, toneName, nameChord, buildChord };
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
