(async()=>{try{const G=ARP.game,S=G.S,au=G.au,a=ARP.arcade,X=ARP.arcadeRules,bad=[],tap=k=>{G.press(k);G.release(k)},w=ms=>new Promise(r=>setTimeout(r,ms));
const keep={armed:a.armed.slice(),all:JSON.stringify(a.all),ses:JSON.stringify(a.ses),cal:a.cal,cx:S.cx,bpm:S.bpm,pattern:S.pattern,dir:S.dir,rate:S.rate,playing:S.playing};
const arm=b=>a.armed.splice(0,8,...b.split('').map(Number)),now=()=>au.heard()-a.cal;
const stopped=()=>{if(S.screen==='boot')G.enterPlay();if(S.screen==='arcade')tap('start');S.screen='menu';S.mlv=0;if(S.playing)tap('select')};
const enter=()=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;tap('a')};
const leave=()=>{if(S.screen==='arcade')tap('start');arm(keep.armed.join(''));a.all=JSON.parse(keep.all);a.ses=JSON.parse(keep.ses);a.cal=keep.cal;a.calS.length=0;S.cx=keep.cx;S.bpm=keep.bpm;S.pattern=keep.pattern;S.dir=keep.dir;S.rate=keep.rate;S.screen='menu';S.mlv=0;if(S.playing!==keep.playing)tap('select');S.screen='play'};
const pin=(T,fn)=>{const h=au.heard;au.heard=()=>T+a.cal;try{return fn()}finally{au.heard=h}};
const pressAt=(L,T)=>{const t0=a.ses.total,f0=a.fx.length;pin(T,()=>tap(X.lanes[L]));const f=a.fx[a.fx.length-1];return {pts:a.ses.total-t0,streak:a.streak,j:a.fx.length>f0&&f?f.j:-1}};
stopped();S.bpm=120;S.cx=4;S.pattern=0;arm('00111100');enter();await w(2700);
const vb=au.voiceBus?au.voiceBus.gain.value:1,seen=a.notes.length+a.ghosts.length;
if(!seen)bad.push('no notes came at all (the check cannot tell)');if(a.min.on)bad.push('the minute started without a press');
if(a.judged)bad.push(a.judged+' notes were counted as missed before the first press');if(a.duck||vb<.9)bad.push('the instrument was ducked before the first press (voice bus '+vb.toFixed(2)+')');
if(a.fx.some(f=>f.j===3))bad.push('MISS was shown before the first press');
const L=a.armed.findIndex(Boolean);pin(now()+9,()=>tap(X.lanes[L]));await w(1300);
if(!a.min.on)bad.push('the first press did not start the minute');if(!a.judged)bad.push('after the first press a note let past was not counted');
leave();return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE before the first press (Build 67): nothing is counted, nothing is shown as missed and the instrument is not ducked until the first press starts the run; from then on a note let past counts'

}catch(e){return "FAIL M2 the check itself broke: "+(e&&e.stack||e)}})()