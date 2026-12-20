(async()=>{try{const G=ARP.game,S=G.S,au=G.au,a=ARP.arcade,X=ARP.arcadeRules,bad=[],tap=k=>{G.press(k);G.release(k)},w=ms=>new Promise(r=>setTimeout(r,ms));
const keep={armed:a.armed.slice(),all:JSON.stringify(a.all),ses:JSON.stringify(a.ses),cal:a.cal,cx:S.cx,bpm:S.bpm,pattern:S.pattern,dir:S.dir,rate:S.rate,playing:S.playing};
const arm=b=>a.armed.splice(0,8,...b.split('').map(Number)),now=()=>au.heard()-a.cal;
const stopped=()=>{if(S.screen==='boot')G.enterPlay();if(S.screen==='arcade')tap('start');S.screen='menu';S.mlv=0;if(S.playing)tap('select')};
const enter=()=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;tap('a')};
const leave=()=>{if(S.screen==='arcade')tap('start');arm(keep.armed.join(''));a.all=JSON.parse(keep.all);a.ses=JSON.parse(keep.ses);a.cal=keep.cal;a.calS.length=0;S.cx=keep.cx;S.bpm=keep.bpm;S.pattern=keep.pattern;S.dir=keep.dir;S.rate=keep.rate;S.screen='menu';S.mlv=0;if(S.playing!==keep.playing)tap('select');S.screen='play'};
const pin=(T,fn)=>{const h=au.heard;au.heard=()=>T+a.cal;try{return fn()}finally{au.heard=h}};
const pressAt=(L,T)=>{const t0=a.ses.total,f0=a.fx.length;pin(T,()=>tap(X.lanes[L]));const f=a.fx[a.fx.length-1];return {pts:a.ses.total-t0,streak:a.streak,j:a.fx.length>f0&&f?f.j:-1}};
const sync=ARP.arp.PATTERNS.findIndex(p=>p.id==='sync'),res=[];
for(const [bits,cx] of [['00010000',1],['00111100',2],['01111110',3]]){stopped();S.bpm=122;S.pattern=sync;S.dir=0;S.rate=1;S.cx=cx;arm(bits);enter();const s=new Set(),end=performance.now()+3800;while(performance.now()<end){for(const q of a.notes)s.add(q);await w(5)}
  res.push(s.size);if(!s.size)bad.push('SYNCOPATE, complexity '+cx+', '+(bits.split('1').length-1)+' button(s): the road stayed empty for 3.8 s');else if([...s].some(q=>!a.armed[q.lane]))bad.push('a note on an unarmed button')}
leave();return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE never an empty road (Build 67): SYNCOPATE at complexity 1, 2 and 3 on 1, 4 and 6 buttons puts notes on the road ('+res.join(', ')+' in 3.8 s each) — the chart follows the groove’s own steps, and after two beats of nothing the next note is kept'

}catch(e){return "FAIL H4 the check itself broke: "+(e&&e.stack||e)}})()