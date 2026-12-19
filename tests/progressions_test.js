/* Every progression in every key: each chord is the chord its numeral names, inside the scale the progression belongs to, playable (in range),
   and named on screen as it should be. */
require('../js/theory.js'); const T = globalThis.ARP.theory; let fail = 0, n = 0;
const pc = x => ((x % 12) + 12) % 12;
for (const p of T.PROGRESSIONS) for (let key = 0; key < 12; key++) {
  const chords = T.buildProgression(key, p), scale = T.SCALES[p.scale].map(x => pc(x + key));
  if (!p.chords.every(Boolean) || chords.length < 2 || chords.length > 8) { fail++; console.log('FAIL bad numerals', p.name); continue }
  chords.forEach((notes, i) => { n++; const [semi, sym] = p.chords[i], nm = T.nameChord(notes), want = T.rootName(key + semi, T.QUALITIES.find(q => q.sym === sym)) + sym;
    if (!p.exact && !notes.every(m => scale.includes(pc(m)))) { fail++; console.log('FAIL out of scale', p.name, T.keyName(key, p.mode), nm.name) }   // (Build 66) a progression given chord by chord may borrow and alter on purpose: its numerals and spelling below still hold it to the key
    if (p.exact && /[♯♭×][♯♭×][♯♭×]|♯♭|♭♯/.test(T.nameChord(notes, {key, mode: p.mode}).name)) { fail++; console.log('FAIL spelled', p.name, T.keyName(key, p.mode), T.nameChord(notes, {key, mode: p.mode}).name) }
    if (nm.name !== want) { fail++; console.log('FAIL name', p.name, T.keyName(key, p.mode), nm.name, 'should be', want) }
    if (Math.min(...notes) < 36 || Math.max(...notes) > 84) { fail++; console.log('FAIL out of range', p.name, key) }
    const rn = T.romanOf(notes, key, p.mode).replace('maj7', 'maj7'); const plain = p.roman.split(' ')[i];
    if (rn !== plain && rn !== plain.replace(/7$/, '7')) { fail++; console.log('FAIL numeral', p.name, T.keyName(key, p.mode), rn, 'should be', plain) } }) }
const names = T.PROGRESSIONS.map(p => p.name); if (new Set(names).size !== names.length) { fail++; console.log('FAIL two progressions share a name') }
console.log(T.PROGRESSIONS.length + ' progressions × 12 keys, ' + n + ' chords checked · fails ' + fail + (fail ? '' : ' · progressions ok'));
console.log('G♯ minor, EPIC:', T.buildProgression(8, T.PROGRESSIONS.find(p => p.name === 'EPIC')).map(c => T.nameChord(c).name).join(' '));
