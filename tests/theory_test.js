require('../js/theory.js'); const T=globalThis.ARP.theory;
const cases=[[[60,64,67],'C'],[[57,60,64],'Am'],[[64,67,72],'C/E'],[[60,64,67,70],'C7'],[[62,65,69,72],'Dm7'],[[53,57,60,64],'Fmaj7'],[[59,62,65],'Bdim'],[[60,62,67],'Csus2'],[[60,65,67],'Csus4'],
[[60,64,67,74],'Cadd9'],[[60,64,67,70,74],'C9'],[[60,63,66,69],'Cdim7'],[[60,67],'C5'],[[60],'C'],[[48,60,64,67,71,74],'Cmaj9'],[[60,64,67,69],'C6'],[[57,60,64,67],'Am7'],[[60,63,67,70,74,77],'Cm11'],[[60,64,67,66],'C +F#'],[[43,59,62,65],'G7']];
let fail=0; for(const [n,exp] of cases){const got=T.nameChord(n).name; const ok=got===exp||(exp==='C +F#'&&got.startsWith('C'))||(exp==='G7'&&got==='G7'); if(!ok){fail++;console.log('FAIL',n,'expected',exp,'got',got)}}
console.log('qualities',T.QUALITIES.length,'| cases',cases.length,'fails',fail);
console.log('C6 vs Am7 ambiguity:', T.nameChord([60,64,67,69]).name, T.nameChord([57,60,64,67]).name);
console.log('build F maj7:', T.buildChord(5,10).map(T.fullName).join(' '), '->', T.nameChord(T.buildChord(5,10)).name);
