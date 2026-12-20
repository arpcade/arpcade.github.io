(async()=>{try{const G=ARP.game,S=G.S,au=G.au,a=ARP.arcade,X=ARP.arcadeRules,bad=[],tap=k=>{G.press(k);G.release(k)},w=ms=>new Promise(r=>setTimeout(r,ms));
const keep={armed:a.armed.slice(),all:JSON.stringify(a.all),ses:JSON.stringify(a.ses),cal:a.cal,cx:S.cx,bpm:S.bpm,pattern:S.pattern,dir:S.dir,rate:S.rate,playing:S.playing};
const arm=b=>a.armed.splice(0,8,...b.split('').map(Number)),now=()=>au.heard()-a.cal;
const stopped=()=>{if(S.screen==='boot')G.enterPlay();if(S.screen==='arcade')tap('start');S.screen='menu';S.mlv=0;if(S.playing)tap('select')};
const enter=()=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;tap('a')};
const leave=()=>{if(S.screen==='arcade')tap('start');arm(keep.armed.join(''));a.all=JSON.parse(keep.all);a.ses=JSON.parse(keep.ses);a.cal=keep.cal;a.calS.length=0;S.cx=keep.cx;S.bpm=keep.bpm;S.pattern=keep.pattern;S.dir=keep.dir;S.rate=keep.rate;S.screen='menu';S.mlv=0;if(S.playing!==keep.playing)tap('select');S.screen='play'};
const pin=(T,fn)=>{const h=au.heard;au.heard=()=>T+a.cal;try{return fn()}finally{au.heard=h}};
const pressAt=(L,T)=>{const t0=a.ses.total,f0=a.fx.length;pin(T,()=>tap(X.lanes[L]));const f=a.fx[a.fx.length-1];return {pts:a.ses.total-t0,streak:a.streak,j:a.fx.length>f0&&f?f.j:-1}};
const counts={},lv=[2,3,4,6,8];
for(const cx of lv){stopped();S.bpm=116;S.pattern=0;S.dir=0;S.rate=1;S.cx=cx;arm('00111100');enter();const bar=16*60/116/4,s=new Set(),end=performance.now()+1700;while(performance.now()<end){for(const q of a.notes)s.add(q);await w(4)}
  const t1=Math.min(...[...s].map(q=>q.t))-.01;counts[cx]=[...s].filter(q=>q.t>=t1&&q.t<t1+bar).length;   /* one whole bar, counted from the first note on the road */if([...s].some(q=>q.c!==cx))bad.push('a note was not stamped with its complexity')}
for(let i=1;i<lv.length;i++)if(!(counts[lv[i]]>counts[lv[i-1]]))bad.push('complexity '+lv[i]+' charts '+counts[lv[i]]+' notes a bar, complexity '+lv[i-1]+' charts '+counts[lv[i-1]]+': not harder');
if(!(X.cx&&X.cx[1]===1&&X.cx.slice(1).every((v,i,z)=>!i||v>z[i-1])&&X.cx[8]<=4))bad.push('the complexity multipliers are not 1 at level 1 and rising: '+JSON.stringify(X.cx));
if(!(X.floor&&X.floor.slice(1).every((v,i,z)=>v>=.108&&(!i||v<=z[i-1]))))bad.push('the gap floors do not shrink with the level or go under 110 ms: '+JSON.stringify(X.floor));
/* the perfect player at complexity 6, four and eight buttons: every note PERFECT, every hit paid base × buttons × complexity × streak, and no two notes closer than the floor */
for(const bits of ['00111100','11111111']){stopped();S.cx=6;arm(bits);a.cal=0;enter();const N=bits.split('1').length-1,seen=new Set(),ts=[],end=performance.now()+4500;let n=0,p=0,wrong=0;
  while(performance.now()<end){const t=now();for(const q of a.notes.slice()){if(q.done||seen.has(q))continue;if(t>=q.t){seen.add(q);ts.push(q.t);n++;a.calS.length=0;const r=pressAt(q.lane,q.t);if(r.j===0)p++;if(r.pts!==Math.round(X.base[0]*X.buttons[Math.min(N,q.r||8)]*(X.cx||[])[6]*X.streak(r.streak)))wrong++}}await w(1)}
  ts.sort((x,y)=>x-y);let gap=9;for(let i=1;i<ts.length;i++)if(ts[i]-ts[i-1]>.004)gap=Math.min(gap,ts[i]-ts[i-1]);
  if(n<8||p!==n)bad.push(N+' buttons: the perfect player got '+p+' PERFECT of '+n);if(wrong)bad.push(N+' buttons: '+wrong+' hits paid something other than base × buttons × complexity × streak');if(a.judged!==n||Math.abs(a.acc/a.judged-1)>1e-9)bad.push(N+' buttons: accuracy '+(a.acc/a.judged*100).toFixed(1)+' %');if(gap<X.floor[6]-.003)bad.push(N+' buttons: two notes '+Math.round(gap*1000)+' ms apart')}
leave();return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE difficulty = complexity (Build 67): on four buttons at 116 BPM the chart has '+lv.map(c=>counts[c]).join(' < ')+' notes a bar at complexity '+lv.join(', ')+'; every hit is paid base × buttons × the complexity’s multiplier ('+X.cx.slice(1).join(' ')+') × streak; the perfect player scores 100 % on four and eight buttons'

}catch(e){return "FAIL R2 the check itself broke: "+(e&&e.stack||e)}})()