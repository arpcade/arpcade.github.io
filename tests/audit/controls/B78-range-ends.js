(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],seen=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const keep=G.capture(),t0=[S.toast,S.toastUntil];S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;if(S.playing){S.screen='play';tap('select')}
try{G.loadFactory(G.factory.findIndex(f=>f.name==='FULL CIRCLE'));
 const setup=(e,octs)=>{S.engine=e;S.slots=[[57,60,64]];S.orders=[[57,60,64]];S.slot=0;S.auto=false;S.cbars=[];S.progIdx=-1;S.src=0;S.octs=octs.slice();S.octLock=[null,null,null]};
 const page=async()=>{S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='RANGE');S.mlv=0;S.editing=false;tap('a');await fr(2)};
 /* (Build 78, Zac 12-25) on RANGE an arrow stops at -3 and +3 and says LOWEST or HIGHEST, on every engine: one more press used to turn the keyboard OFF without a word, and the next brought it back near 0 (down went up). A keyboard goes OFF with Y only */
 const one=async(e,octs,r,k,want,w)=>{setup(e,octs);await page();S.ctl=r;S.editing=false;S.toast='';S.toastUntil=0;tap('a');await fr(1);tap(k);await fr(1);const got=S.octs[r],said=S.toast;tap('a');await fr(1);
  const tag=['BASS','BEDS','LEAD'][e]+' ['+octs.join(',')+'] keyboard '+(r+1)+' '+k;seen.push(tag+' → '+got+' '+said);if(got!==want)bad.push(tag+': went to '+(got===null?'OFF':got)+' ('+want+' is right)');else if(w!==undefined&&said!==w)bad.push(tag+': said "'+said+'" ('+w+' is right)')};
 await one(1,[-3,null,null],0,'down',-3,'LOWEST');      // BEDS, one keyboard: said ONE KEYBOARD STAYS ON
 await one(1,[3,null,null],0,'up',3,'HIGHEST');
 await one(1,[0,3,null],1,'up',3,'HIGHEST');            // two on: went OFF without a word
 await one(1,[0,-3,null],1,'down',-3,'LOWEST');
 await one(2,[-3,0,null],0,'down',-3,'LOWEST');         // LEAD: -3, OFF, 0 ...
 await one(0,[3,null,null],0,'up',3,'HIGHEST');         // BASS at +3
 await one(1,[-2,0,null],0,'down',-3,'');               // inside the range: a step, no words
 /* from OFF an arrow still brings a keyboard in (at the free octave nearest 0), and Y still turns one OFF */
 setup(1,[0,null,null]);await page();S.ctl=1;S.editing=false;tap('a');await fr(1);tap('up');await fr(1);const on=S.octs[1];tap('a');await fr(1);if(on!==1)bad.push('BEDS keyboard 2 OFF, A then up: '+on+' (it comes in at 1, the free octave nearest 0)');
 S.ctl=1;S.editing=false;tap('y');await fr(1);if(S.octs[1]!==null)bad.push('Y on keyboard 2 did not turn it OFF ('+S.octs[1]+')');
}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{S.editing=false;G.loadPatch(keep);[S.toast,S.toastUntil]=t0;S.screen='play';S.mlv=0;await fr(2)}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' RANGE STOPS AT -3 AND +3 (Build 78): on BASS, BEDS and LEAD an arrow past -3 or +3 stays and says LOWEST or HIGHEST, with one keyboard on or more; OFF is Y alone, and an arrow on an OFF keyboard still brings it in · '+seen.join(' · ')})()
