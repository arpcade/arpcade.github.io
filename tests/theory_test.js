require('../js/theory.js'); const T=globalThis.ARP.theory;
const cases=[[[60,64,67],'C'],[[57,60,64],'Am'],[[64,67,72],'C/E'],[[60,64,67,70],'C7'],[[62,65,69,72],'Dm7'],[[53,57,60,64],'Fmaj7'],[[59,62,65],'Bdim'],[[60,62,67],'Csus2'],[[60,65,67],'Csus4'],
[[60,64,67,74],'Cadd9'],[[60,64,67,70,74],'C9'],[[60,63,66,69],'Cdim7'],[[60,67],'C5'],[[60],'C'],[[48,60,64,67,71,74],'Cmaj9'],[[60,64,67,69],'C6'],[[57,60,64,67],'Am7'],[[60,63,67,70,74,77],'Cm11'],[[60,64,67,66],'C +F#'],[[43,59,62,65],'G7']];
let fail=0; for(const [n,exp] of cases){const got=T.nameChord(n).name; const ok=got===exp||(exp==='C +F#'&&got.startsWith('C'))||(exp==='G7'&&got==='G7'); if(!ok){fail++;console.log('FAIL',n,'expected',exp,'got',got)}}
// slash chords name their bass as the chord spells it (E/G♯, never E/A♭), and a chord's notes are spelled by the chord (A♭7 has a G♭)
for (const [n,exp] of [[[56,59,64],'E/G♯'],[[51,59,66],'B/D♯'],[[56,61,64],'C♯m/G♯'],[[48,56,63],'A♭/C'],[[53,56,61],'D♭/F'],[[54,57,62],'D/F♯'],[[58,63,67],'E♭/B♭'],[[59,64,68],'E/B']]) { const got=T.nameChord(n).name; if (got!==exp) { fail++; console.log('FAIL',n,'expected',exp,'got',got) } }
for (const [n,exp] of [[[56,60,63,66],'A♭ C E♭ G♭'],[[61,64,68],'C♯ E G♯'],[[54,58,61],'F♯ A♯ C♯'],[[58,61,65],'B♭ D♭ F'],[[60,64,67],'C E G']]) { const got=T.spellNotes(n).join(' '); if (got!==exp) { fail++; console.log('FAIL spelling',n,'expected',exp,'got',got) } }
console.log('qualities',T.QUALITIES.length,'| cases',cases.length,'fails',fail);
console.log('C6 vs Am7 ambiguity:', T.nameChord([60,64,67,69]).name, T.nameChord([57,60,64,67]).name);
console.log('build F maj7:', T.buildChord(5,10).map(T.fullName).join(' '), '->', T.nameChord(T.buildChord(5,10)).name);
