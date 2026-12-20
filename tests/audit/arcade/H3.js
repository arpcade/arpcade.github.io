(async()=>{try{const G=ARP.game,S=G.S,au=G.au,a=ARP.arcade,X=ARP.arcadeRules,bad=[],tap=k=>{G.press(k);G.release(k)},w=ms=>new Promise(r=>setTimeout(r,ms));
const keep={armed:a.armed.slice(),all:JSON.stringify(a.all),ses:JSON.stringify(a.ses),cal:a.cal,cx:S.cx,bpm:S.bpm,pattern:S.pattern,dir:S.dir,rate:S.rate,playing:S.playing};
const arm=b=>a.armed.splice(0,8,...b.split('').map(Number)),now=()=>au.heard()-a.cal;
const stopped=()=>{if(S.screen==='boot')G.enterPlay();if(S.screen==='arcade')tap('start');S.screen='menu';S.mlv=0;if(S.playing)tap('select')};
const enter=()=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;tap('a')};
const leave=()=>{if(S.screen==='arcade')tap('start');arm(keep.armed.join(''));a.all=JSON.parse(keep.all);a.ses=JSON.parse(keep.ses);a.cal=keep.cal;a.calS.length=0;S.cx=keep.cx;S.bpm=keep.bpm;S.pattern=keep.pattern;S.dir=keep.dir;S.rate=keep.rate;S.screen='menu';S.mlv=0;if(S.playing!==keep.playing)tap('select');S.screen='play'};
const pin=(T,fn)=>{const h=au.heard;au.heard=()=>T+a.cal;try{return fn()}finally{au.heard=h}};
const pressAt=(L,T)=>{const t0=a.ses.total,f0=a.fx.length;pin(T,()=>tap(X.lanes[L]));const f=a.fx[a.fx.length-1];return {pts:a.ses.total-t0,streak:a.streak,j:a.fx.length>f0&&f?f.j:-1}};
const warn=async ms=>{const m=new Map(),end=performance.now()+ms;while(performance.now()<end){for(const q of a.notes)if(!m.has(q))m.set(q,q.t-q.born);await w(3)}return [...m.values()]};
stopped();S.bpm=120;S.cx=6;S.pattern=0;arm('00111100');enter();let v=await warn(2600);
if(!v.length)bad.push('no notes on the road after opening');else if(Math.min(...v)<.55)bad.push('opened: a note came with '+Math.min(...v).toFixed(2)+' s of warning');
tap('select');await w(2300);tap('select');v=await warn(2400);
if(!v.length)bad.push('no notes on the road after resuming');else if(Math.min(...v)<.55)bad.push('resumed: a note came with '+Math.min(...v).toFixed(2)+' s of warning');
tap('start');await w(1300);tap('a');v=await warn(2000);
if(!v.length)bad.push('no notes on the road when opened while playing');else if(Math.min(...v)<.55)bad.push('opened while playing: a note came with '+Math.min(...v).toFixed(2)+' s of warning');
leave();return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE warning (Build 67): no note is put on the road with less than about 0.6 s of warning — on opening (stopped or playing) and on resuming from SETTINGS — so the first note is never a certain MISS and pause / resume cannot be farmed'

}catch(e){return "FAIL H3 the check itself broke: "+(e&&e.stack||e)}})()