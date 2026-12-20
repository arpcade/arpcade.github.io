(async()=>{try{const G=ARP.game,S=G.S,au=G.au,a=ARP.arcade,X=ARP.arcadeRules,bad=[],tap=k=>{G.press(k);G.release(k)},w=ms=>new Promise(r=>setTimeout(r,ms));
const keep={armed:a.armed.slice(),all:JSON.stringify(a.all),ses:JSON.stringify(a.ses),cal:a.cal,cx:S.cx,bpm:S.bpm,pattern:S.pattern,dir:S.dir,rate:S.rate,playing:S.playing};
const arm=b=>a.armed.splice(0,8,...b.split('').map(Number)),now=()=>au.heard()-a.cal;
const stopped=()=>{if(S.screen==='boot')G.enterPlay();if(S.screen==='arcade')tap('start');S.screen='menu';S.mlv=0;if(S.playing)tap('select')};
const enter=()=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;tap('a')};
const leave=()=>{if(S.screen==='arcade')tap('start');arm(keep.armed.join(''));a.all=JSON.parse(keep.all);a.ses=JSON.parse(keep.ses);a.cal=keep.cal;a.calS.length=0;S.cx=keep.cx;S.bpm=keep.bpm;S.pattern=keep.pattern;S.dir=keep.dir;S.rate=keep.rate;S.screen='menu';S.mlv=0;if(S.playing!==keep.playing)tap('select');S.screen='play'};
const pin=(T,fn)=>{const h=au.heard;au.heard=()=>T+a.cal;try{return fn()}finally{au.heard=h}};
const pressAt=(L,T)=>{const t0=a.ses.total,f0=a.fx.length;pin(T,()=>tap(X.lanes[L]));const f=a.fx[a.fx.length-1];return {pts:a.ses.total-t0,streak:a.streak,j:a.fx.length>f0&&f?f.j:-1}};
stopped();S.bpm=120;S.cx=4;S.pattern=0;arm('00111100');enter();await w(2600);if(!a.notes.length)bad.push('no notes before the rebuild (the check cannot tell)');
G.rebuild('check');await w(250);const s=new Set(),end=performance.now()+3600;while(performance.now()<end){for(const q of a.notes)s.add(q);await w(5)}
if(!au.ready())bad.push('the sound did not come back after the rebuild (the check cannot tell)');else{if(s.size<3)bad.push('after a rebuild mid-run only '+s.size+' notes came onto the road in 3.6 s');if(a.ghosts.length>60)bad.push('the list of notes off the chart grew to '+a.ghosts.length);if(a.lastT>au.now()+3)bad.push('the last charted note is still on the old clock')}
leave();return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE after a sound rebuild (Build 67): the chart forgets everything it knew on the old clock, so notes come onto the road again at once ('+s.size+' in 3.6 s)'

}catch(e){return "FAIL M3 the check itself broke: "+(e&&e.stack||e)}})()