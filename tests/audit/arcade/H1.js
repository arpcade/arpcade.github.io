(async()=>{try{const G=ARP.game,S=G.S,au=G.au,a=ARP.arcade,X=ARP.arcadeRules,bad=[],tap=k=>{G.press(k);G.release(k)},w=ms=>new Promise(r=>setTimeout(r,ms));
const keep={armed:a.armed.slice(),all:JSON.stringify(a.all),ses:JSON.stringify(a.ses),cal:a.cal,cx:S.cx,bpm:S.bpm,pattern:S.pattern,dir:S.dir,rate:S.rate,playing:S.playing};
const arm=b=>a.armed.splice(0,8,...b.split('').map(Number)),now=()=>au.heard()-a.cal;
const stopped=()=>{if(S.screen==='boot')G.enterPlay();if(S.screen==='arcade')tap('start');S.screen='menu';S.mlv=0;if(S.playing)tap('select')};
const enter=()=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;tap('a')};
const leave=()=>{if(S.screen==='arcade')tap('start');arm(keep.armed.join(''));a.all=JSON.parse(keep.all);a.ses=JSON.parse(keep.ses);a.cal=keep.cal;a.calS.length=0;S.cx=keep.cx;S.bpm=keep.bpm;S.pattern=keep.pattern;S.dir=keep.dir;S.rate=keep.rate;S.screen='menu';S.mlv=0;if(S.playing!==keep.playing)tap('select');S.screen='play'};
const pin=(T,fn)=>{const h=au.heard;au.heard=()=>T+a.cal;try{return fn()}finally{au.heard=h}};
const pressAt=(L,T)=>{const t0=a.ses.total,f0=a.fx.length;pin(T,()=>tap(X.lanes[L]));const f=a.fx[a.fx.length-1];return {pts:a.ses.total-t0,streak:a.streak,j:a.fx.length>f0&&f?f.j:-1}};
const fr=()=>new Promise(r=>requestAnimationFrame(r));
stopped();S.bpm=140;S.cx=4;S.pattern=0;arm('00111100');a.cal=0;a.calS.length=0;enter();await w(2000);
/* 1 · blind mashing teaches nothing */
{const end=performance.now()+2500;while(performance.now()<end){for(const k of ['l','left','up','right','y','x','a','r'])tap(k);await fr()}if(Math.abs(a.cal)>.001)bad.push('2.5 s of mashing moved the timing to '+Math.round(a.cal*1000)+' ms')}
/* 2 · a listener whose sound is 200 ms late is learned, and then hits */
{a.cal=0;a.calS.length=0;(a.lock&&a.lock.fill(-9));const seen=new Set(),end=performance.now()+9000;let late=0;while(performance.now()<end&&a.cal<.15){const n=au.heard();for(const q of a.notes.slice()){if(seen.has(q))continue;if(n>=q.t+.2){seen.add(q);const h=au.heard;au.heard=()=>q.t+.2;try{tap(X.lanes[q.lane])}finally{au.heard=h}late++}}await w(1)}
 if(a.cal<.15)bad.push('a steady 200 ms late player was not learned in 9 s ('+late+' presses, timing '+Math.round(a.cal*1000)+' ms)')}
/* 3 · the bounds: never below the miss line's own side */
{a.cal=-.09;a.calS.length=0;(a.lock&&a.lock.fill(-9));const seen=new Set(),end=performance.now()+3500;let hits=0;while(performance.now()<end){const n=au.heard();for(const q of a.notes.slice()){if(q.done||seen.has(q))continue;if(n>=q.t){seen.add(q);const s0=a.ses.total;const h=au.heard;au.heard=()=>q.t;try{tap(X.lanes[q.lane])}finally{au.heard=h}if(a.ses.total>s0)hits++}}await w(1)}
 if(!hits)bad.push('at the lowest timing (-90 ms) an on-time press hits nothing: it cannot heal');if(a.cal<-.0901)bad.push('the timing went below its floor: '+a.cal)}
/* 4 · a tap on the TIMING box in SETTINGS sets it back to 0 */
{a.cal=.05;tap('select');await w(250);const r=a.ui.cal,cv=document.getElementById('hi'),b=cv.getBoundingClientRect();if(!r)bad.push('SETTINGS has no TIMING box');else{cv.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:7,pointerType:'touch',isPrimary:true,clientX:b.left+(r[0]+r[2]/2)/320*b.width,clientY:b.top+(r[1]+r[3]/2)/240*b.height}));if(a.cal!==0)bad.push('a tap on the TIMING box did not zero the timing ('+a.cal+')')}tap('select')}
leave();return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE timing learner (Build 67): mashing teaches nothing; a player whose sound is 200 ms late is learned (late presses teach like early ones); at its lowest bound an on-time press still hits, so it heals by itself; a tap on the TIMING box zeroes it'

}catch(e){return "FAIL H1 the check itself broke: "+(e&&e.stack||e)}})()