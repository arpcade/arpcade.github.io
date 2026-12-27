(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],seen=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const keep=G.capture(),t0=[S.toast,S.toastUntil],sh0=JSON.stringify(S.shape);S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;if(S.playing){S.screen='play';tap('select')}
const slot=n=>ARP.slots.list[0].findIndex((_,s)=>ARP.slots.name(0,s)===n);
try{G.loadFactory(G.factory.findIndex(f=>f.name==='FULL CIRCLE'));S.lab=-1;
 /* (Build 78, Zac 12-25: "RANGE says HIGHEST where it fades") on BASS, DARK TECH fades out at the top of the piano (held notes silent from A6 up): RANGE stops at +2 with the ordinary chord and says HIGHEST. The sound itself is as it was; a bass that keeps speaking still reaches +3, and TONE turned up (the filter opened) brings +3 back */
 const up=async(name,tone,octs)=>{const s=slot(name);if(s<0){bad.push('set-up: no BASS sound '+name);return null}S.engine=0;S.sound[0]=s;const sh=(S.shape[0][s]||[]).slice();while(sh.length<10)sh.push([5,5,5,5,5,5,5,0,0,5][sh.length]);sh[0]=tone;S.shape[0][s]=sh;
  S.slots=[[57,60,64]];S.orders=[[57,60,64]];S.slot=0;S.auto=false;S.cbars=[];S.progIdx=-1;S.src=0;S.octs=octs.slice();S.octLock=[null,null,null];
  S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='RANGE');S.mlv=0;S.editing=false;tap('a');await fr(2);S.ctl=0;S.editing=false;S.toast='';S.toastUntil=0;tap('a');await fr(1);tap('up');await fr(1);const got=S.octs[0],said=S.toast;tap('a');await fr(1);seen.push(name+' TONE '+tone+' ['+octs.join(',')+'] up → '+got+' '+said);return [got,said]};
 let r=await up('DARK TECH',5,[2,null,null]);if(r&&(r[0]!==2||r[1]!=='ONE KEYBOARD STAYS ON'))bad.push('DARK TECH at +2, up: '+r[0]+' "'+r[1]+'" (stays at +2: at +3 it fades out, and past the top a keyboard goes off (Build 80), which the only one cannot)');
 r=await up('DARK TECH',5,[1,null,null]);if(r&&r[0]!==2)bad.push('DARK TECH at +1, up: '+r[0]+' (+2 is heard and offered)');
 r=await up('PICKED BASS',5,[2,null,null]);if(r&&r[0]!==3)bad.push('PICKED BASS at +2, up: '+r[0]+' (it speaks at the top: +3 is offered)');
 r=await up('DARK TECH',10,[2,null,null]);if(r&&r[0]!==3)bad.push('DARK TECH with TONE 10 at +2, up: '+r[0]+' (the filter is open: +3 is heard and offered)');
}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{S.editing=false;S.shape=JSON.parse(sh0);G.loadPatch(keep);[S.toast,S.toastUntil]=t0;S.screen='play';S.mlv=0;await fr(2)}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' RANGE NEVER OFFERS AN OCTAVE A BASS FADES OUT IN (Build 78): DARK TECH stops at +2 with the ordinary chord and never offers +3; PICKED BASS reaches +3; TONE turned up opens it again · '+seen.join(' · ')})()
