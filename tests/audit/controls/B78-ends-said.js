(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],seen=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const keep=G.capture(),t0=[S.toast,S.toastUntil],bpm0=S.bpm;S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;if(S.playing){S.screen='play';tap('select')}
try{G.loadFactory(G.factory.findIndex(f=>f.name==='FULL CIRCLE'));
 const page=async pg=>{S.screen='menu';S.menuIdx=M.findIndex(m=>m.k===pg);S.mlv=0;S.editing=false;tap('a');await fr(2)};
 /* (Build 78, Zac 12-25) one press past the end of LENGTH, COMPLEXITY, LIFE or TEMPO says the end in a word on the bottom line (it said nothing, both arrows lit) */
 const end=async(pg,n,set,get,k,w,grab)=>{const cs=G.ctls(pg),i=cs.findIndex(q=>q.n===n);if(i<0){bad.push('set-up: no '+n+' on '+pg);return}set();const v=get();S.ctl=i;S.editing=false;S.toast='';S.toastUntil=0;
  if(grab){tap('a');await fr(1)}tap(k);await fr(1);const got=get(),said=S.toast;if(grab){tap('b');await fr(1)}seen.push(n+(grab?'':' (not grabbed)')+' '+v+' '+k+' → '+got+' '+said);
  if(got!==v)bad.push(n+' at '+v+': one press '+k+' went to '+got);else if(said!==w)bad.push(n+' at '+v+(grab?'':' (not grabbed)')+': one press '+k+' said "'+said+'" ('+w+' is right)')};
 await page('PATTERN');
 await end('PATTERN','LENGTH',()=>{S.plen=8},()=>S.plen,'right','LONGEST',true);await end('PATTERN','LENGTH',()=>{S.plen=1},()=>S.plen,'left','SHORTEST',true);
 await end('PATTERN','COMPLEXITY',()=>{S.cx=8},()=>S.cx,'right','HIGHEST',true);await end('PATTERN','COMPLEXITY',()=>{S.cx=1},()=>S.cx,'left','LOWEST',true);
 await end('PATTERN','COMPLEXITY',()=>{S.cx=8},()=>S.cx,'right','HIGHEST',false);   // its row of eight bars: ◀▶ turn it without a grab
 await page('DIRECTION');
 await end('DIRECTION','LIFE',()=>{S.life=10},()=>S.life,'right','HIGHEST',true);await end('DIRECTION','LIFE',()=>{S.life=0},()=>S.life,'left','LOWEST',true);
 await page('TEMPO');
 await end('TEMPO','BPM',()=>{S.bpm=240},()=>S.bpm,'right','FASTEST',true);await end('TEMPO','BPM',()=>{S.bpm=40},()=>S.bpm,'left','SLOWEST',true);
 /* a step inside the range says nothing */
 {const cs=G.ctls('PATTERN');await page('PATTERN');const i=cs.findIndex(q=>q.n==='LENGTH');S.plen=2;S.ctl=i;S.editing=false;S.toast='';S.toastUntil=0;tap('a');await fr(1);tap('right');await fr(1);const p=S.plen,said=S.toast;tap('b');await fr(1);if(p!==4||said)bad.push('LENGTH 2, one press right: '+p+' "'+said+'" (4, no words)')}
}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{S.editing=false;G.loadPatch(keep);S.bpm=bpm0;G.au.setTempo&&G.au.setTempo(bpm0);[S.toast,S.toastUntil]=t0;S.screen='play';S.mlv=0;await fr(2)}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE ENDS ARE SAID (Build 78): one press past the end of LENGTH says LONGEST or SHORTEST, of COMPLEXITY and LIFE HIGHEST or LOWEST, of TEMPO FASTEST or SLOWEST, as RANGE says LOWEST and HIGHEST; a press inside the range says nothing · '+seen.join(' · ')})()
