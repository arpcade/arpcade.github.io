(async()=>{try{const G=ARP.game,S=G.S,au=G.au,a=ARP.arcade,X=ARP.arcadeRules,bad=[],tap=k=>{G.press(k);G.release(k)},w=ms=>new Promise(r=>setTimeout(r,ms));
const keep={armed:a.armed.slice(),all:JSON.stringify(a.all),ses:JSON.stringify(a.ses),cal:a.cal,cx:S.cx,bpm:S.bpm,pattern:S.pattern,dir:S.dir,rate:S.rate,playing:S.playing};
const arm=b=>a.armed.splice(0,8,...b.split('').map(Number)),now=()=>au.heard()-a.cal;
const stopped=()=>{if(S.screen==='boot')G.enterPlay();if(S.screen==='arcade')tap('start');S.screen='menu';S.mlv=0;if(S.playing)tap('select')};
const enter=()=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;tap('a')};
const leave=()=>{if(S.screen==='arcade')tap('start');arm(keep.armed.join(''));a.all=JSON.parse(keep.all);a.ses=JSON.parse(keep.ses);a.cal=keep.cal;a.calS.length=0;S.cx=keep.cx;S.bpm=keep.bpm;S.pattern=keep.pattern;S.dir=keep.dir;S.rate=keep.rate;S.screen='menu';S.mlv=0;if(S.playing!==keep.playing)tap('select');S.screen='play'};
const pin=(T,fn)=>{const h=au.heard;au.heard=()=>T+a.cal;try{return fn()}finally{au.heard=h}};
const pressAt=(L,T)=>{const t0=a.ses.total,f0=a.fx.length;pin(T,()=>tap(X.lanes[L]));const f=a.fx[a.fx.length-1];return {pts:a.ses.total-t0,streak:a.streak,j:a.fx.length>f0&&f?f.j:-1}};
stopped();S.bpm=120;S.cx=6;S.pattern=0;S.dir=0;S.rate=1;arm('11111111');a.cal=0;enter();await w(2200);
let f=null;const end=performance.now()+9000;while(performance.now()<end&&!f){const n=now(),ev=G.played().filter(e=>e.lane===0&&e.t>n+.45);for(let i=1;i<ev.length&&!f;i++){const d=ev[i].t-ev[i-1].t;if(d>.02&&d<.09&&ev[i].pos===ev[i-1].pos){const q=a.notes.find(x=>!x.done&&x.t>=ev[i-1].t-1e-4&&x.t-ev[i-1].t<.08);if(q)f={q,d}}}if(!f)await w(15)}
if(!f)bad.push('found no ratchet on the road (the check cannot tell)');else{if(!a.ghosts.some(g=>g.lane===f.q.lane&&Math.abs(g.t-(f.q.t+f.d))<.004))bad.push('the second stroke of a ratchet is neither on the road nor free to play along');while(now()<f.q.t-.2)await w(4);(a.lock&&a.lock.fill(-9));a.calS.length=0;a.streak=4;const r1=pressAt(f.q.lane,f.q.t),r2=pressAt(f.q.lane,f.q.t+f.d);
  if(r1.j!==0)bad.push('the first stroke was not a PERFECT');if(r2.j===3||r2.streak!==r1.streak)bad.push('the second stroke of a ratchet ('+Math.round(f.d*1000)+' ms later, heard, off the road) was a MISS: the streak went '+r1.streak+' → '+r2.streak);
  const T3=f.q.t+f.d+.004,other=a.ghosts.some(g=>!g.u&&g.lane===f.q.lane&&Math.abs(g.t-T3)<.07)||a.notes.some(x=>!x.done&&x.lane===f.q.lane&&Math.abs(x.t-T3)<=.11);if(!other){const r3=pressAt(f.q.lane,T3);if(r3.j!==3)bad.push('a third press in the same place was free too: a note off the chart forgives one press')}}
leave();return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE notes off the chart (Build 67): a ratchet’s second stroke is heard but not on the road — pressing it is free (the streak holds), once; a further press there is a MISS'

}catch(e){return "FAIL L2 the check itself broke: "+(e&&e.stack||e)}})()