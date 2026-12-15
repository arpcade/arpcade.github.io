require('../js/arp.js'); const R=globalThis.ARP.arp;
for (const d of R.DIRECTIONS.slice(0,10)) console.log(d.name.padEnd(13), R.cycle(d.id,5).join(' '));
for (let p=0;p<R.PATTERNS.length;p++){ const row=[]; for(let l=1;l<=8;l++){const L=R.lanesFor(p,l); row.push(L.lanes[0].hits.reduce((a,b)=>a+b,0)+(L.lanes.length>1?'+'+(L.lanes.length-1):''))} console.log(R.PATTERNS[p].name.padEnd(10), row.join(' '), '| L1', R.lanesFor(p,1).lanes[0].hits.join(''), '| L8', R.lanesFor(p,8).lanes[0].hits.join('')) }
const pk=new R.Picker(), pool=R.spread([57,60,64],2); console.log('pool',pool.join(' ')); let s=[];for(let i=0;i<12;i++)s.push(pk.next('updown',pool,[]));console.log('updown',s.join(' '));

// verdicts: every direction stays inside the chord, and every groove only ever ADDS hits as complexity rises
let bad=0; for (const d of R.DIRECTIONS.slice(0,10)) for (const n of [1,2,3,5,8]) if (R.cycle(d.id,n).some(i=>i<0||i>=n)) { bad++; console.log('FAIL direction', d.id, n) }
for (let p=0;p<R.PATTERNS.length;p++) for (let l=2;l<=8;l++) { const a=R.lanesFor(p,l-1).lanes[0].hits, b=R.lanesFor(p,l).lanes[0].hits; if (a.some((h,i)=>h&&!b[i])) { bad++; console.log('FAIL groove', p, 'level', l, 'drops a hit') } }
const pk2=new R.Picker(); for (const d of R.DIRECTIONS) for (let i=0;i<40;i++) { const got=pk2.next(d.id,[60,64,67,72],[64,60,67,72]); if (!got.length||got.some(n=>![60,64,67,72].includes(n))) { bad++; console.log('FAIL picker', d.id) } }
console.log(bad ? 'arp FAIL' : 'arp ok');
