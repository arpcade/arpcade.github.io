(async()=>{try{const G=ARP.game,S=G.S,au=G.au,a=ARP.arcade,X=ARP.arcadeRules,bad=[],tap=k=>{G.press(k);G.release(k)},w=ms=>new Promise(r=>setTimeout(r,ms)),nowS=()=>performance.now()/1000;
const keep={armed:a.armed.slice(),all:JSON.stringify(a.all),ses:JSON.stringify(a.ses),cal:a.cal,cx:S.cx,bpm:S.bpm,pattern:S.pattern,dir:S.dir,rate:S.rate,playing:S.playing,screen:S.screen};
const arm=b=>a.armed.splice(0,8,...b.split('').map(Number)),now=()=>au.heard()-a.cal,pin=(T,fn)=>{const h=au.heard;au.heard=()=>T+a.cal;try{return fn()}finally{au.heard=h}};
if(S.screen==='boot')G.enterPlay();if(S.screen==='arcade')tap('start');S.screen='menu';S.mlv=0;if(S.playing)tap('select');
S.bpm=100;S.cx=2;S.pattern=0;S.dir=0;arm('00111100');a.cal=0;S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;tap('a');await w(2300);
/* the next note still ahead of the gates (waits for the road to fill) */
const next=async()=>{let q=null;for(let k=0;k<500&&!q;k++){q=a.notes.filter(x=>!x.done).sort((x,y)=>x.t-y.t)[0];if(q&&q.t-now()<.2)q=null;if(!q)await w(10)}return q};
/* SELECT pressed `gap` seconds before the next note, `since` seconds after the last pause ended, on a streak of 7: the streak that is left */
const pause=async(gap,since)=>{if(a.settings){tap('select');await w(60)}const q=await next();if(!q){bad.push('found no note to test with');return -1}a.backT=nowS()-since;a.streak=7;pin(q.t-gap,()=>tap('select'));if(!a.settings){bad.push('SELECT did not pause the game');return -1}return a.streak};
{const q=await next();if(q){pin(q.t,()=>tap(X.lanes[q.lane]))}if(!a.min.on)bad.push('the first press did not start the minute')}
if(!bad.length){const free=await pause(.5,60),soon=await pause(.5,5),close=await pause(.1,60),again=await pause(.5,60);
 if(free!==7||again!==7)bad.push('a pause with the next note half a second away, a minute after the last one, cost the streak ('+free+', '+again+' left of 7)');
 if(soon!==0)bad.push('a second pause 5 s after the last one kept the streak ('+soon+' of 7): SELECT is a way round every hard note');
 if(close!==0)bad.push('a pause 0.1 s before a note kept the streak ('+close+' of 7): the note was dodged for nothing');
 /* a pause the device forces costs nothing, even with a note at the gates */
 if(ARP.native&&ARP.native.away){if(a.settings){tap('select');await w(60)}const q=await next();if(q){a.backT=nowS()-1;a.streak=7;pin(q.t-.1,()=>ARP.native.away());await w(60);
  if(!a.settings)bad.push('the app leaving the screen did not pause the game');else if(a.streak!==7)bad.push('a pause forced by the app leaving the screen cost the streak ('+a.streak+' of 7)');if(ARP.native.back)ARP.native.back();dispatchEvent(new Event('focus'))}}}
if(S.screen==='arcade')tap('start');arm(keep.armed.join(''));a.all=JSON.parse(keep.all);a.ses=JSON.parse(keep.ses);a.cal=keep.cal;a.calS.length=0;a.backT=-99;S.cx=keep.cx;S.bpm=keep.bpm;S.pattern=keep.pattern;S.dir=keep.dir;S.rate=keep.rate;S.screen='menu';S.mlv=0;if(S.playing!==keep.playing)tap('select');S.screen=keep.screen==='boot'?'play':keep.screen;
return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE, a pause and the streak (Build 88 audit): SELECT 0.1 s before a note, or within 20 s of the last pause, ends the streak; a pause with the road clear, a minute after the last one, keeps it, and so does a pause the device forces'}catch(e){return 'FAIL AR-6 the check itself broke: '+(e&&e.stack||e)}})()
