(async()=>{try{const G=ARP.game,S=G.S,au=G.au,a=ARP.arcade,X=ARP.arcadeRules,bad=[],tap=k=>{G.press(k);G.release(k)},w=ms=>new Promise(r=>setTimeout(r,ms));
const keep={armed:a.armed.slice(),all:JSON.stringify(a.all),ses:JSON.stringify(a.ses),cal:a.cal,cx:S.cx,bpm:S.bpm,pattern:S.pattern,dir:S.dir,rate:S.rate,playing:S.playing};
const arm=b=>a.armed.splice(0,8,...b.split('').map(Number)),now=()=>au.heard()-a.cal;
const stopped=()=>{if(S.screen==='boot')G.enterPlay();if(S.screen==='arcade')tap('start');S.screen='menu';S.mlv=0;if(S.playing)tap('select')};
const enter=()=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;tap('a')};
const leave=()=>{if(S.screen==='arcade')tap('start');arm(keep.armed.join(''));a.all=JSON.parse(keep.all);a.ses=JSON.parse(keep.ses);a.cal=keep.cal;a.calS.length=0;S.cx=keep.cx;S.bpm=keep.bpm;S.pattern=keep.pattern;S.dir=keep.dir;S.rate=keep.rate;S.screen='menu';S.mlv=0;if(S.playing!==keep.playing)tap('select');S.screen='play'};
const pin=(T,fn)=>{const h=au.heard;au.heard=()=>T+a.cal;try{return fn()}finally{au.heard=h}};
const pressAt=(L,T)=>{const t0=a.ses.total,f0=a.fx.length;pin(T,()=>tap(X.lanes[L]));const f=a.fx[a.fx.length-1];return {pts:a.ses.total-t0,streak:a.streak,j:a.fx.length>f0&&f?f.j:-1}};
const ahead=()=>Math.max(0,...G.clock().steps.map(s=>s.t))-au.now();
/* entered stopped: START leaves it stopped */
stopped();S.bpm=120;S.cx=4;S.pattern=0;arm('00111100');enter();await w(700);if(!S.playing)bad.push('ARCADE did not start the music');tap('start');if(S.playing)bad.push('entered stopped, quit: the music was left playing');
if(S.screen!=='menu'||G.menu[S.menuIdx].k!=='ARCADE')bad.push('START did not quit to the ARCADE row');
/* entered stopped, quit from SETTINGS: still stopped */
enter();await w(400);tap('select');tap('start');if(S.playing)bad.push('entered stopped, quit from SETTINGS: the music was started');
/* entered playing: START leaves it playing, also from SETTINGS */
tap('select');await w(500);if(!S.playing)bad.push('could not start the music in the menu');enter();await w(2300);tap('start');if(!S.playing)bad.push('entered playing, quit: the music stopped');
const a0=ahead();if(a0<1)bad.push('nothing was planned far ahead at the quit ('+a0.toFixed(2)+' s): the check cannot tell');
/* nothing changed: the plan is left alone */
await w(250);if(ahead()<a0-.6)bad.push('the far plan was taken back although nothing changed');
/* a change: taken back at once, and the arp answers */
S.cx=2;await w(160);const a1=ahead();if(a1>.5)bad.push('after a change of complexity the old plan still ran '+a1.toFixed(2)+' s ahead: the instrument is deaf to it');
await w(400);if(!S.playing||ahead()<.02)bad.push('the arp did not go on after the take-back');
S.cx=4;enter();await w(500);tap('select');tap('start');await w(60);if(!S.playing)bad.push('entered playing, quit from SETTINGS: the music was left stopped');
/* in again straight after a stop: nothing of the plan that was cut may come onto the road */
enter();await w(2300);tap('start');S.screen='menu';S.mlv=0;tap('select');tap('a');if(a.notes.length)bad.push(a.notes.length+' notes of a plan that was stopped and cut were put on the road');
leave();return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE quit (Build 67): START leaves the music as it was found (stopped stays stopped, playing goes on, also from SETTINGS); the notes already planned far ahead play out unless something changes — then they are taken back at once ('+a0.toFixed(2)+' s planned at the quit, '+a1.toFixed(2)+' s after a change)'

}catch(e){return "FAIL M6_L3 the check itself broke: "+(e&&e.stack||e)}})()