require('../js/arp.js'); const R=globalThis.ARP.arp;
for (const d of R.DIRECTIONS.slice(0,10)) console.log(d.name.padEnd(13), R.cycle(d.id,5).join(' '));
for (let p=0;p<R.PATTERNS.length;p++){ const row=[]; for(let l=1;l<=8;l++){const L=R.lanesFor(p,l); row.push(L.lanes[0].hits.reduce((a,b)=>a+b,0)+(L.lanes.length>1?'+'+(L.lanes.length-1):''))} console.log(R.PATTERNS[p].name.padEnd(10), row.join(' '), '| L1', R.lanesFor(p,1).lanes[0].hits.join(''), '| L8', R.lanesFor(p,8).lanes[0].hits.join('')) }
const pk=new R.Picker(), pool=R.spread([57,60,64],2); console.log('pool',pool.join(' ')); let s=[];for(let i=0;i<12;i++)s.push(pk.next('updown',pool,[]));console.log('updown',s.join(' '));

// verdicts: every direction stays inside the chord, and every groove only ever ADDS hits as complexity rises
let bad=0; for (const d of R.DIRECTIONS.slice(0,10)) for (const n of [1,2,3,5,8]) if (R.cycle(d.id,n).some(i=>i<0||i>=n)) { bad++; console.log('FAIL direction', d.id, n) }
for (let p=0;p<R.PATTERNS.length;p++) for (let l=2;l<=8;l++) { const a=R.lanesFor(p,l-1).lanes[0].hits, b=R.lanesFor(p,l).lanes[0].hits; if (a.some((h,i)=>h&&!b[i])) { bad++; console.log('FAIL groove', p, 'level', l, 'drops a hit') } }
const pk2=new R.Picker(); for (const d of R.DIRECTIONS) for (let i=0;i<40;i++) { const got=pk2.next(d.id,[60,64,67,72],[64,60,67,72]); if (!got.length||got.some(n=>![60,64,67,72].includes(n))) { bad++; console.log('FAIL picker', d.id) } }
// (Build 67 audit) METER's name is the figure's true length on every groove and RATE: a signature says exactly n steps, or the name is the steps themselves
for (let p=0;p<R.PATTERNS.length;p++) for (let poly=1;poly<=3;poly++) for (let r=0;r<3;r++) { const nm=R.meterName(p,poly,r), n=R.lanesFor(p,3,poly).lanes[0].n, g=R.PATTERNS[p].grid, mul=R.RATES[r].mul, whole=n*mul/(g===12?12:16), [a,b]=nm.split('/').map(Number), per=Math.round(g/mul);
  if (!((Math.abs(a/b-whole)<1e-9 && (b&(b-1))===0) || (a===n && b===per))) { bad++; console.log('FAIL meter', R.PATTERNS[p].id, poly, r, nm) } }
if ([R.meterName(0,0,1),R.meterName(0,1,1),R.meterName(0,2,1),R.meterName(0,3,1),R.meterName(0,2,0),R.meterName(7,3,1),R.meterName(7,1,1),R.meterName(3,1,1),R.meterName(3,2,1)].join(' ')!=='OFF 3/4 5/8 7/8 5/4 3/4 11/16 3/4 8/12') { bad++; console.log('FAIL meter names') }
// (Build 67 audit) each direction plays its notes in ITS order — until now the lines printed at the top were only ever read by eye. Three, four and five notes:
// (Build 72, Zac 12-21, approved: 16 directions → 9) the seven with a fixed order lead the list; DOWN UP, DIVERGE and CON DIVERGE are retired (DIR_ALIAS) but their cycles stay below for an old save
const ORDER = {up: ['012', '0123', '01234'], down: ['210', '3210', '43210'], updown: ['0121', '012321', '01234321'], updownin: ['012210', '01233210', '0123443210'],
  converge: ['021', '0312', '04132'], pinky: ['0212', '031323', '04142434'], thumb: ['0102', '010203', '01020304'], downup: ['2101', '321012', '43210123'], diverge: ['120', '2130', '23140'], condiv: ['0212', '031213', '04132314']};
for (const id in ORDER) [3, 4, 5].forEach((n, k) => { const got = R.cycle(id, n).join(''); if (got !== ORDER[id][k]) { bad++; console.log('FAIL order', id, 'on', n, 'notes plays', got, 'not', ORDER[id][k]) } });
if (Object.keys(ORDER).slice(0, 7).join() !== R.DIRECTIONS.slice(0, 7).map(d => d.id).join()) { bad++; console.log('FAIL the first seven directions are no longer the seven with a fixed order') }
// (Build 72) every retired direction plays a direction still in the list
for (const id in R.DIR_ALIAS) { const i = R.dirIndex(id); if (i < 0 || R.DIRECTIONS[i].id !== R.DIR_ALIAS[id]) { bad++; console.log('FAIL', id, 'does not resolve to', R.DIR_ALIAS[id]) } }
// (Build 72, approved) COMPLEXITY: STRAIGHT holds 2 4 6 8 10 12 14 16 notes a bar, steady 8ths at 4 and steady 16ths at 8, extra lanes only from 7
{ const n = [1, 2, 3, 4, 5, 6, 7, 8].map(l => R.lanesFor(0, l).lanes[0].hits.reduce((a, b) => a + b, 0)); if (n.join() !== '2,4,6,8,10,12,14,16') { bad++; console.log('FAIL STRAIGHT holds', n.join()) }
  if (R.lanesFor(0, 4).lanes[0].hits.join('') !== '1010101010101010' || R.lanesFor(0, 8).lanes[0].hits.some(h => !h)) { bad++; console.log('FAIL STRAIGHT 4 is not steady 8ths or 8 not steady 16ths') }
  for (let p = 0; p < R.PATTERNS.length; p++) for (let l = 1; l <= 8; l++) { const L = R.lanesFor(p, l); if ((L.lanes.length > 1) !== (l >= 7) || L.lanes[0].leap) { bad++; console.log('FAIL', R.PATTERNS[p].id, 'level', l, 'lanes', L.lanes.length) } } }
{ const p = new R.Picker(), got = []; for (let i = 0; i < 8; i++) got.push(p.next('order', [60, 64, 67, 72], [64, 60, 67, 72])[0]); if (got.join() !== '64,60,67,72,64,60,67,72') { bad++; console.log('FAIL AS DRAWN plays', got.join()) } }
{ const got = new R.Picker().next('chord', [60, 64, 67], []); if (got.join() !== '60,64,67') { bad++; console.log('FAIL CHORD plays', got.join()) } }
{ const p = new R.Picker(), pool = [60, 62, 64, 65, 67]; for (let pass = 0; pass < 6; pass++) { const got = []; for (let i = 0; i < pool.length; i++) got.push(p.next('shuffle', pool, [])[0]); if (new Set(got).size !== pool.length) { bad++; console.log('FAIL SHUFFLE did not play every note once in a pass:', got.join()) } } }
console.log(bad ? 'arp FAIL' : 'arp ok'); if (bad) process.exitCode = 1;
