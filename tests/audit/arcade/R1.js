(async()=>{try{const G=ARP.game,S=G.S,au=G.au,a=ARP.arcade,X=ARP.arcadeRules,bad=[],tap=k=>{G.press(k);G.release(k)},w=ms=>new Promise(r=>setTimeout(r,ms));
const keep={armed:a.armed.slice(),all:JSON.stringify(a.all),ses:JSON.stringify(a.ses),cal:a.cal,cx:S.cx,bpm:S.bpm,pattern:S.pattern,dir:S.dir,rate:S.rate,playing:S.playing};
const arm=b=>a.armed.splice(0,8,...b.split('').map(Number)),now=()=>au.heard()-a.cal;
const stopped=()=>{if(S.screen==='boot')G.enterPlay();if(S.screen==='arcade')tap('start');S.screen='menu';S.mlv=0;if(S.playing)tap('select')};
const enter=()=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;tap('a')};
const leave=()=>{if(S.screen==='arcade')tap('start');arm(keep.armed.join(''));a.all=JSON.parse(keep.all);a.ses=JSON.parse(keep.ses);a.cal=keep.cal;a.calS.length=0;S.cx=keep.cx;S.bpm=keep.bpm;S.pattern=keep.pattern;S.dir=keep.dir;S.rate=keep.rate;S.screen='menu';S.mlv=0;if(S.playing!==keep.playing)tap('select');S.screen='play'};
const pin=(T,fn)=>{const h=au.heard;au.heard=()=>T+a.cal;try{return fn()}finally{au.heard=h}};
const pressAt=(L,T)=>{const t0=a.ses.total,f0=a.fx.length;pin(T,()=>tap(X.lanes[L]));const f=a.fx[a.fx.length-1];return {pts:a.ses.total-t0,streak:a.streak,j:a.fx.length>f0&&f?f.j:-1}};
stopped();S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;
tap('start');if(S.screen!=='play'||a.on)bad.push('START on the ARCADE row did not close the menu (screen '+S.screen+', game '+a.on+')');
S.screen='menu';S.mlv=0;S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');tap('right');if(S.screen!=='menu')bad.push('right on the ARCADE row left the list');
tap('a');if(S.screen!=='arcade')bad.push('A on the ARCADE row did not start the game');
tap('home');if(S.screen!=='arcade')bad.push('the centre button left the game');
tap('start');if(S.screen!=='menu'||G.menu[S.menuIdx].k!=='ARCADE')bad.push('START in the game did not quit to the ARCADE row');
tap('start');if(S.screen!=='play'||a.on)bad.push('START after quitting went back into the game (screen '+S.screen+')');
leave();return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE entry (Build 67): only A on the ARCADE row starts the game; START closes the menu on every row, and after quitting a run START goes to the instrument, never back into the game'

}catch(e){return "FAIL R1 the check itself broke: "+(e&&e.stack||e)}})()