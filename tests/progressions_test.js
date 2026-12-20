/* Every progression in every key: each chord is the chord its numeral names, inside the scale the progression belongs to, playable (in range),
   and named on screen as it should be. */
require('../js/theory.js'); const T = globalThis.ARP.theory; let fail = 0, n = 0;
const pc = x => ((x % 12) + 12) % 12, LET = 'CDEFGAB', NAT = [0, 2, 4, 5, 7, 9, 11], val = n => { let a = 0; for (const ch of n.slice(1)) a += ch === '♯' ? 1 : ch === '×' ? 2 : ch === '♭' ? -1 : 0; return pc(NAT[LET.indexOf(n[0])] + a) };
for (const p of T.PROGRESSIONS) for (let key = 0; key < 12; key++) {
  const chords = T.buildProgression(key, p), scale = T.SCALES[p.scale].map(x => pc(x + key));
  if (!p.chords.every(Boolean) || chords.length < 2 || chords.length > 8 || p.roman.split(' ').length !== chords.length) { fail++; console.log('FAIL bad numerals', p.name); continue }
  chords.forEach((notes, i) => { n++; const [semi, sym] = p.chords[i], nm = T.nameChord(notes), want = T.rootName(key + semi, T.QUALITIES.find(q => q.sym === sym)) + sym;
    if (!p.exact && !notes.every(m => scale.includes(pc(m)))) { fail++; console.log('FAIL out of scale', p.name, T.keyName(key, p.mode), nm.name) }   // (Build 66) a progression given chord by chord may borrow and alter on purpose: its numerals and spelling below still hold it to the key
    /* (Build 67 audit) the spelling is really checked now, for every progression in every key: the name as the key writes it has no triple or mixed
       sign, each note of the chord sits on its own degree's letter above the root and is the right pitch, and the card prints the whole chord name */
    { const ctx = {key, mode: p.mode}, kn = T.nameChord(notes, ctx), sp = T.spellNotes(notes, ctx), q = T.QUALITIES.find(x => x.sym === sym), l0 = LET.indexOf(kn.rootName[0]);
      if (/[♯♭×][♯♭×][♯♭×]|♯♭|♭♯|♯×|×♯/.test(kn.name + ' ' + sp.join(' '))) { fail++; console.log('FAIL spelled', p.name, T.keyName(key, p.mode), kn.name, sp.join(' ')) }
      sp.forEach((s, k) => { const d = parseInt(q.deg[k].replace(/[♭♯]/g, ''), 10); if (LET.indexOf(s[0]) !== (l0 + d - 1) % 7 || val(s) !== pc(notes[k])) { fail++; console.log('FAIL spelled notes', p.name, T.keyName(key, p.mode), kn.name, sp.join(' ')) } });
      if (kn.name !== kn.rootName + sym || T.chordBase(notes, ctx) !== kn.name) { fail++; console.log('FAIL name in key / card text', p.name, T.keyName(key, p.mode), kn.name, T.chordBase(notes, ctx)) } }
    if (nm.name !== want) { fail++; console.log('FAIL name', p.name, T.keyName(key, p.mode), nm.name, 'should be', want) }
    if (Math.min(...notes) < 36 || Math.max(...notes) > 84) { fail++; console.log('FAIL out of range', p.name, key) }
    const rn = T.romanOf(notes, key, p.mode), plain = p.roman.split(' ')[i];
    if (rn !== plain) { fail++; console.log('FAIL numeral', p.name, T.keyName(key, p.mode), rn, 'should be', plain) } }) }
const names = T.PROGRESSIONS.map(p => p.name); if (new Set(names).size !== names.length) { fail++; console.log('FAIL two progressions share a name') }
console.log(T.PROGRESSIONS.length + ' progressions × 12 keys, ' + n + ' chords checked · fails ' + fail + (fail ? '' : ' · progressions ok')); if (fail) process.exitCode = 1;   // (Build 67 audit) the exit code says what the line says
console.log('G♯ minor, EPIC:', T.buildProgression(8, T.PROGRESSIONS.find(p => p.name === 'EPIC')).map(c => T.nameChord(c).name).join(' '));
