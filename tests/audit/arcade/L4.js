(async()=>{try{const G=ARP.game,S=G.S,au=G.au,a=ARP.arcade,X=ARP.arcadeRules,bad=[],tap=k=>{G.press(k);G.release(k)},w=ms=>new Promise(r=>setTimeout(r,ms));
const keep={armed:a.armed.slice(),all:JSON.stringify(a.all),ses:JSON.stringify(a.ses),cal:a.cal,cx:S.cx,bpm:S.bpm,pattern:S.pattern,dir:S.dir,rate:S.rate,playing:S.playing};
const arm=b=>a.armed.splice(0,8,...b.split('').map(Number)),now=()=>au.heard()-a.cal;
const stopped=()=>{if(S.screen==='boot')G.enterPlay();if(S.screen==='arcade')tap('start');S.screen='menu';S.mlv=0;if(S.playing)tap('select')};
const enter=()=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;tap('a')};
const leave=()=>{if(S.screen==='arcade')tap('start');arm(keep.armed.join(''));a.all=JSON.parse(keep.all);a.ses=JSON.parse(keep.ses);a.cal=keep.cal;a.calS.length=0;S.cx=keep.cx;S.bpm=keep.bpm;S.pattern=keep.pattern;S.dir=keep.dir;S.rate=keep.rate;S.screen='menu';S.mlv=0;if(S.playing!==keep.playing)tap('select');S.screen='play'};
const pin=(T,fn)=>{const h=au.heard;au.heard=()=>T+a.cal;try{return fn()}finally{au.heard=h}};
const pressAt=(L,T)=>{const t0=a.ses.total,f0=a.fx.length;pin(T,()=>tap(X.lanes[L]));const f=a.fx[a.fx.length-1];return {pts:a.ses.total-t0,streak:a.streak,j:a.fx.length>f0&&f?f.j:-1}};
const cl=document.body.classList,had=cl.contains('phone');
stopped();S.bpm=120;S.cx=4;S.pattern=0;arm('00111100');enter();await w(900);cl.add('phone');dispatchEvent(new Event('blur'));await w(120);
if(!a.settings||S.playing)bad.push('a phone that lost the focus mid-run did not pause into SETTINGS (settings '+a.settings+', playing '+S.playing+')');if(a.notes.length)bad.push('the chart was not cleared');
dispatchEvent(new Event('focus'));await w(120);if(!had)cl.remove('phone');if(!a.settings)bad.push('the run started again by itself when the focus came back');
tap('select');await w(300);if(!S.playing||a.settings)bad.push('SELECT did not resume');
/* the app leaving the screen */
if(ARP.native&&ARP.native.away){ARP.native.away();await w(60);if(!a.settings)bad.push('the app leaving the screen did not pause the run');if(ARP.native.back)ARP.native.back();dispatchEvent(new Event('focus'))}
leave();return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE and a lost focus (Build 67): on a phone, or when the app leaves the screen, the run waits in SETTINGS instead of missing notes in silence; SELECT resumes it'

}catch(e){return "FAIL L4 the check itself broke: "+(e&&e.stack||e)}})()