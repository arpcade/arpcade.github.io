/* Every progression in every key: each chord is the chord its numeral names, inside the scale the progression belongs to, playable (in range),
   and named on screen as it should be. */
require('../js/theory.js'); const T = globalThis.ARP.theory; let fail = 0, n = 0;
const pc = x => ((x % 12) + 12) % 12, LET = 'CDEFGAB', NAT = [0, 2, 4, 5, 7, 9, 11], val = n => { let a = 0; for (const ch of n.slice(1)) a += ch === '♯' ? 1 : ch === '×' ? 2 : ch === '♭' ? -1 : 0; return pc(NAT[LET.indexOf(n[0])] + a) };
for (const p of T.PROGRESSIONS) for (let key = 0; key < 12; key++) {
  const chords = T.buildProgression(key, p), scale = T.SCALES[p.scale].map(x => pc(x + key));
  if (!p.chords.every(Boolean) || chords.length < 2 || chords.length > 8 || p.roman.split(' ').length !== chords.length) { fail++; console.log('FAIL bad numerals', p.name); continue }
  chords.forEach((notes, i) => { n++; const [semi, sym] = p.chords[i], nm = T.nameChord(notes), want = T.rootName(key + semi, T.QUALITIES.find(q => q.sym === sym)) + sym;
    if (!notes.every(m => scale.includes(pc(m)))) { fail++; console.log('FAIL out of scale', p.name, T.keyName(key, p.mode), nm.name) }   // (Build 69) every progression is written in numerals, and every chord lies in its scale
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
/* (Build 69) THE BONES: the list, in pairs; a chord of each in far keys, spelled note by note; the twelve-bar forms twelve bars long */
{ const want = [['I V vi IV', 'I IV V IV', 'DOO-WOP', 'CANON', '12-BAR BLUES', 'ii V I', 'ROYAL ROAD', 'Imaj7 IVmaj7', 'BLUES VAMP'], ['i VI III VII', 'i iv v i', 'ANDALUSIAN', 'LINE CLICHE', 'MINOR BLUES', 'ii V i', 'AEOLIAN CADENCE', 'DORIAN VAMP', 'MINOR VAMP']];
  want.forEach((w, m) => { const got = T.progsFor(m).map(p => p.name); if (got.join('|') !== w.join('|')) { fail++; console.log('FAIL the', T.MODES[m], 'list is', got.join(' · ')) } });
  for (const p of T.PROGRESSIONS) if (p.bars && (p.bars.length !== p.chords.length || p.bars.reduce((a, b) => a + b, 0) !== 12)) { fail++; console.log('FAIL bars', p.name, p.bars) }
  for (const nm of ['12-BAR BLUES', 'MINOR BLUES']) { const p = T.PROGRESSIONS.find(x => x.name === nm); if (!p || !p.bars || p.bars.join() !== '4,2,2,1,1,1,1') { fail++; console.log('FAIL', nm, 'is not four bars on the tonic, two on IV, two on the tonic, then one each') } }
  const at = (name, mode, key, i) => { const p = T.PROGRESSIONS.find(x => x.name === name && x.mode === mode), c = p && T.buildProgression(key, p)[i], ctx = {key, mode}; return c ? T.nameChord(c, ctx).name + ' = ' + T.spellNotes(c, ctx).join(' ') + ' (' + T.romanOf(c, key, mode) + ')' : 'none' };
  for (const [name, mode, key, i, exp] of [['12-BAR BLUES', 0, 4, 1, 'A7 = A C♯ E G (IV7)'], ['12-BAR BLUES', 0, 10, 1, 'E♭7 = E♭ G B♭ D♭ (IV7)'], ['12-BAR BLUES', 0, 6, 3, 'C♯7 = C♯ E♯ G♯ B (V7)'],
    ['MINOR BLUES', 1, 8, 3, 'E7 = E G♯ B D (VI7)'], ['MINOR BLUES', 1, 8, 4, 'D♯7 = D♯ F× A♯ C♯ (V7)'], ['MINOR BLUES', 1, 3, 3, 'C♭7 = C♭ E♭ G♭ B♭♭ (VI7)'], ['MINOR BLUES', 1, 1, 1, 'F♯m7 = F♯ A C♯ E (iv7)'],
    ['LINE CLICHE', 1, 8, 1, 'G♯mMaj7 = G♯ B D♯ F× (iMaj7)'], ['LINE CLICHE', 1, 8, 3, 'G♯m6 = G♯ B D♯ E♯ (i6)'], ['LINE CLICHE', 1, 3, 1, 'E♭mMaj7 = E♭ G♭ B♭ D (iMaj7)'], ['LINE CLICHE', 1, 3, 2, 'E♭m7 = E♭ G♭ B♭ D♭ (i7)'],
    ['AEOLIAN CADENCE', 1, 3, 0, 'C♭ = C♭ E♭ G♭ (VI)'], ['AEOLIAN CADENCE', 1, 3, 1, 'D♭ = D♭ F A♭ (VII)'], ['ANDALUSIAN', 1, 3, 3, 'B♭ = B♭ D F (V)'], ['ii V i', 1, 8, 0, 'A♯m7♭5 = A♯ C♯ E G♯ (iiø7)'], ['ii V i', 1, 8, 1, 'D♯7 = D♯ F× A♯ C♯ (V7)'],
    ['DORIAN VAMP', 1, 8, 1, 'C♯7 = C♯ E♯ G♯ B (IV7)'], ['MINOR VAMP', 1, 5, 1, 'B♭m7 = B♭ D♭ F A♭ (iv7)'], ['BLUES VAMP', 0, 5, 1, 'B♭7 = B♭ D F A♭ (IV7)'], ['ROYAL ROAD', 0, 6, 2, 'A♯m7 = A♯ C♯ E♯ G♯ (iii7)'], ['ii V I', 0, 1, 0, 'E♭m7 = E♭ G♭ B♭ D♭ (ii7)'], ['I V vi IV', 0, 1, 3, 'G♭ = G♭ B♭ D♭ (IV)'], ['CANON', 0, 11, 3, 'D♯m = D♯ F♯ A♯ (iii)'],
    ['i VI III VII', 1, 3, 1, 'C♭ = C♭ E♭ G♭ (VI)'], ['i iv v i', 1, 8, 2, 'D♯m = D♯ F♯ A♯ (v)'], ['DOO-WOP', 0, 6, 1, 'D♯m = D♯ F♯ A♯ (vi)'], ['I IV V IV', 0, 6, 2, 'C♯ = C♯ E♯ G♯ (V)'], ['Imaj7 IVmaj7', 0, 6, 1, 'Bmaj7 = B D♯ F♯ A♯ (IVmaj7)']]) {
    const got = at(name, mode, key, i); if (got !== exp) { fail++; console.log('FAIL spelled', name, 'in', T.keyName(key, mode), got, 'should be', exp) } } }
/* (Build 69) every name the list has had finds a progression (a kept name itself, a removed one the kept one it maps to), and no old name hides a kept one */
{ const had = [['POP', 'DOO-WOP', 'SENSITIVE', 'ANTHEM', 'ROCK', 'TURNAROUND', 'TWO FIVE ONE', 'ROYAL ROAD', 'CANON', 'LUSH', 'PORCH LIGHT', 'ALWAYS LEAVING', 'SCENIC ROUTE', 'WET PAVEMENT', 'STAINED LIGHT', 'LOW SUN', 'SALT AIR', 'BLUE THIRD', 'UNSPOKEN', 'UP THE AISLE', 'SOFT FOCUS', 'SHIFTING ROOMS', 'HIGH MEADOW', 'AMEN LINE', 'STILL POINT', 'ENDLESS HALLWAY', 'THREE MOONS', 'SLOW THAW'],
    ['EPIC', 'AEOLIAN', 'RISE', 'CADENCE', 'NATURAL', 'ANDALUSIAN', 'DRAMA', 'MINOR TWO FIVE', 'DEEP', 'DORIAN', 'PALE HARBOR', 'SULFUR', 'ASSEMBLY LINE', 'CAIRN', 'NOIR THREAD', 'EMBER STEPS', 'SEVEN DOORS', 'LONG BREATH', 'IRON VEIL', 'COLD LANTERN', 'LATE TWIST', 'HONEY DUSK', 'OUTWARD BLOOM', 'SLIPPED GEAR', 'DRY SEASON', 'NIGHT RIVER', 'STEAM VENT']];
  had.forEach((l, m) => l.forEach(nm => { if (T.progIndex(m, nm) < 0) { fail++; console.log('FAIL an old', T.MODES[m], 'save naming', nm, 'finds no progression') } }));
  for (const k in T.PROG_ALIAS) if (names.includes(k)) { fail++; console.log('FAIL the old name', k, 'hides a kept progression') }
  T.progsFor(0).concat(T.progsFor(1)).forEach(p => { if (T.progIndex(p.mode, p.name) !== T.progsFor(p.mode).indexOf(p)) { fail++; console.log('FAIL', p.name, 'is not found by its own name') } }) }
/* (Build 69) every FACTORY preset, TEST, LAB showcase and old recipe names progressions the list has, by their own names */
{ const src = require('fs').readFileSync(__dirname + '/../js/main.js', 'utf8'), has = (m, n) => T.progsFor(m).some(p => p.name === n); let seen = 0;
  for (const x of src.matchAll(/\bmaj: (['"])([^'"]+)\1, min: (['"])([^'"]+)\3/g)) { seen++; if (!has(0, x[2]) || !has(1, x[4])) { fail++; console.log('FAIL a preset names a progression the list does not have:', x[2], '/', x[4]) } }
  for (const x of src.matchAll(/\bmaj: \[([^\]]*)\], min: \[([^\]]*)\]/g)) { seen++; [x[1], x[2]].forEach((l, m) => l.split(',').map(s => s.trim().replace(/^'|'$/g, '')).forEach(n => { if (!has(m, n)) { fail++; console.log('FAIL a recipe names', n) } })) }
  if (seen < 39 + 99 + 39 + 19) { fail++; console.log('FAIL only', seen, 'presets read: the check no longer finds them') } }
console.log(T.PROGRESSIONS.length + ' progressions × 12 keys, ' + n + ' chords checked · fails ' + fail + (fail ? '' : ' · progressions ok')); if (fail) process.exitCode = 1;   // (Build 67 audit) the exit code says what the line says
console.log('G♯ minor, i VI III VII:', T.buildProgression(8, T.PROGRESSIONS.find(p => p.name === 'i VI III VII')).map(c => T.nameChord(c).name).join(' '));
