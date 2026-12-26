(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],P=ARP.gfx.Hi.prototype,ot=P.text,oc=P.clear,frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)},key=(type,code)=>dispatchEvent(new KeyboardEvent(type,{code,key:code,bubbles:true,cancelable:true})),SK='arpcade.saves.v1';
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,saveSel:S.saveSel,presetName:S.presetName},st0=localStorage.getItem(SK),slot=i=>{try{return (JSON.parse(localStorage.getItem(SK)||'[]')||[])[i]||null}catch(e){return null}};
let seen=[];P.clear=function(){seen=[];return oc.apply(this,arguments)};P.text=function(s){seen.push(String(s));return ot.apply(this,arguments)};const says=x=>seen.includes(x);
const holdX=async ms=>{key('keydown','Digit6');await w(ms);await frame();const s=seen.slice();key('keyup','Digit6');await frame();return s};
try{/* (Build 78, Zac 12-25: "Delete with hold X; rename freely") an empty slot near the end, saved and named as it stands */
 const i=96;S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=G.ctls('SAVES').findIndex(c=>c.k==='saves');S.bank=0;S.recipe=false;S.saveSel=i;S.replaceUntil=0;S.saveMsgUntil=0;S.userLoaded=-1;await frame();
 if(slot(i))bad.push('slot '+(i+1)+' was not empty to start with');else{tap('x');await frame();if(S.naming)tap('a');await frame();const s0=slot(i);if(!s0)bad.push('X on an empty slot did not save it');else{
  /* a short X asks to replace, as before; held, it asks to delete or rename */
  S.saveMsgUntil=0;S.userLoaded=-1;S.presetName='MY OWN SOUND';const pn=S.presetName;tap('x');await frame();if(!says('X AGAIN TO REPLACE'))bad.push('one X on a kept slot no longer asks to replace');S.replaceUntil=0;await frame();
  const h1=await holdX(800);if(!h1.includes('X AGAIN TO DELETE · A RENAME'))bad.push('X held on a kept slot: the header says '+JSON.stringify(h1.filter(x=>/AGAIN|DELETE|RENAME/.test(x))));
  const hb=(ARP.hints().slice(-1)[0]||{}).s||'';if(!/X DELETE/.test(hb)||!/A RENAME/.test(hb))bad.push('while it asks, the hint bar reads "'+hb+'"');
  /* A: the name opens on its own; the sound kept there stays as it was */
  tap('a');await frame();if(!S.naming||S.naming.slot!==i)bad.push('A after the held X did not open the name');else{S.naming.ch='B78 RENAMED'.padEnd(22,' ').split('');tap('a');await frame();const s1=slot(i);
   if(!s1||s1.name!=='B78 RENAMED')bad.push('the new name was not kept ('+(s1&&s1.name)+')');if(s1&&JSON.stringify(s1.patch)!==JSON.stringify(s0.patch))bad.push('renaming saved over the sound in the slot');if(S.presetName!==pn)bad.push('renaming a slot you are not on renamed your own sound ('+S.presetName+')')}
  /* held X, then X: the slot is empty again, and says so */
  S.saveMsgUntil=0;S.replaceUntil=0;await frame();await holdX(800);tap('x');await frame();if(slot(i))bad.push('held X, then X again, did not delete the slot');if(!says('DELETED'))bad.push('the header does not say DELETED');
  /* held X, then nothing: the question goes and nothing is deleted */
  if(!slot(i)){tap('x');await frame();if(S.naming)tap('a');await frame();S.saveMsgUntil=0;S.replaceUntil=0;await frame();await holdX(800);await w(2700);await frame();tap('x');await frame();if(!slot(i))bad.push('X long after the question had gone deleted the slot');S.replaceUntil=0;await frame();await holdX(800);tap('x');await frame()}}}}
catch(e){bad.push('threw '+String(e&&e.message||e).slice(0,120))}
finally{P.text=ot;P.clear=oc;key('keyup','Digit6');S.naming=null;S.replaceUntil=0;S.saveMsgUntil=0;S.userLoaded=-1;if(st0===null)localStorage.removeItem(SK);else localStorage.setItem(SK,st0);Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' B78 a USER save: X held asks X AGAIN TO DELETE · A RENAME; X again empties the slot, A renames it without saving over its sound; one X still asks to replace'})()
