// The LEAD world's ladder of solids must be true polyhedra that only ever ADD faces as complexity rises (faces = 2 - corners + edges).
globalThis.window = undefined; require('../js/gfx.js'); require('../js/scenes.js'); require('../js/arp.js');
const A = globalThis.ARP, S = A.scenes.SOLIDS, R = A.arp;
const faces = S.map(p => 2 - p.V.length + p.E.length), want = [4, 6, 8, 12, 20, 30, 32, 62];
let bad = 0; faces.forEach((f, i) => { if (f !== want[i]) { bad++; console.log('FAIL solid', i + 1, 'has', f, 'faces, expected', want[i]) } });
// every corner of a solid must have the same number of edges within its own kind (no stray or missing lines)
S.forEach((p, i) => { const deg = p.V.map((_, v) => p.E.filter(e => e.includes(v)).length), kinds = [...new Set(deg)]; if (kinds.length > 2 || Math.min(...deg) < 3) { bad++; console.log('FAIL solid', i + 1, 'corner degrees', kinds) } });
// arp tables added in 2.0
if (R.RATES.length !== 3 || R.GATES.length !== 11 || R.SWINGS.length !== 8 || R.GATES[5] !== 1) { bad++; console.log('FAIL arp tables') }
for (const g of [16, 12, 14]) for (let p = 0; p < g; p++) { const a = R.accent(g, p); if (!(a > .5 && a <= 1) || (p === 0 && a !== 1)) { bad++; console.log('FAIL accent', g, p, a) } }
console.log('faces', faces.join(' '), '|', bad ? 'FAIL' : 'solids ok'); if (bad) process.exitCode = 1;   // (Build 67 audit) the exit code says what the line says
