(async()=>{try{const G=ARP.game,S=G.S,au=G.au,a=ARP.arcade,X=ARP.arcadeRules,bad=[],tap=k=>{G.press(k);G.release(k)},w=ms=>new Promise(r=>setTimeout(r,ms));
const keep={armed:a.armed.slice(),all:JSON.stringify(a.all),ses:JSON.stringify(a.ses),cal:a.cal,cx:S.cx,bpm:S.bpm,pattern:S.pattern,dir:S.dir,rate:S.rate,playing:S.playing};
const arm=b=>a.armed.splice(0,8,...b.split('').map(Number)),now=()=>au.heard()-a.cal;
const stopped=()=>{if(S.screen==='boot')G.enterPlay();if(S.screen==='arcade')tap('start');S.screen='menu';S.mlv=0;if(S.playing)tap('select')};
const enter=()=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;tap('a')};
const leave=()=>{if(S.screen==='arcade')tap('start');arm(keep.armed.join(''));a.all=JSON.parse(keep.all);a.ses=JSON.parse(keep.ses);a.cal=keep.cal;a.calS.length=0;S.cx=keep.cx;S.bpm=keep.bpm;S.pattern=keep.pattern;S.dir=keep.dir;S.rate=keep.rate;S.screen='menu';S.mlv=0;if(S.playing!==keep.playing)tap('select');S.screen='play'};
const pin=(T,fn)=>{const h=au.heard;au.heard=()=>T+a.cal;try{return fn()}finally{au.heard=h}};
const pressAt=(L,T)=>{const t0=a.ses.total,f0=a.fx.length;pin(T,()=>tap(X.lanes[L]));const f=a.fx[a.fx.length-1];return {pts:a.ses.total-t0,streak:a.streak,j:a.fx.length>f0&&f?f.j:-1}};
stopped();S.bpm=100;S.cx=2;S.pattern=0;S.dir=0;arm('00111100');a.cal=0;enter();await w(2300);
let q=null;for(let k=0;k<300&&!q;k++){const n=now();q=a.notes.find(x=>!x.done&&x.t-n>.7&&!a.notes.some(y=>y!==x&&y.lane===x.lane&&Math.abs(y.t-x.t)<.55)&&!a.ghosts.some(g=>g.lane===x.lane&&Math.abs(g.t-(x.t-.45))<.1));if(!q)await w(10)}
if(!q)bad.push('found no note to test with');else{const L=q.lane;(a.lock&&a.lock.fill(-9));a.streak=3;
  const e=pressAt(L,q.t-.45);if(e.j!==3)bad.push('a press with nothing to hit was not a MISS');if(a.streak!==0)bad.push('an empty press did not end the streak');
  const h1=pressAt(L,q.t);if(h1.j!==-1||q.done)bad.push('the button was not locked after an empty press: the next press hit');
  await w(230);const h2=pressAt(L,q.t);if(h2.j!==0)bad.push('0.23 s after an empty press the button still did not answer (the lock is about 0.15 s)');else if(h2.pts!==Math.round(X.base[0]*X.buttons[Math.min(4,q.r||8)]*X.cx[2]))bad.push('a PERFECT paid '+h2.pts)}
/* the perfect player is never locked: every note PERFECT for 4 s */
{(a.lock&&a.lock.fill(-9));const seen=new Set(),end=performance.now()+4000;let n=0,p=0;while(performance.now()<end){const t=now();for(const x of a.notes.slice()){if(x.done||seen.has(x))continue;if(t>=x.t){seen.add(x);n++;if(pressAt(x.lane,x.t).j===0)p++}}await w(1)}if(!n||p!==n)bad.push('the perfect player: '+p+' PERFECT of '+n)}
leave();return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE empty press (Build 67): a press with nothing to hit ends the streak and locks that button for about 0.15 s (a press inside the lock hits nothing and keeps it locked) — rolling every finger no longer collects the notes; a player who presses only notes is never locked'

}catch(e){return "FAIL H2 the check itself broke: "+(e&&e.stack||e)}})()