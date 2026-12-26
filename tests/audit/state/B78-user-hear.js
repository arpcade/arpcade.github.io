(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)},key=(type,code)=>dispatchEvent(new KeyboardEvent(type,{code,key:code,bubbles:true,cancelable:true})),SK='arpcade.saves.v1',hint=async()=>{S.toastUntil=0;await frame();return (ARP.hints().slice(-1)[0]||{}).s||''};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName},st0=localStorage.getItem(SK),slot=i=>{try{return (JSON.parse(localStorage.getItem(SK)||'[]')||[])[i]||null}catch(e){return null}};
const back=async()=>{if(S.playing)tap('select');S.naming=null;S.recipe=false;S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
const i=95,pg=()=>{S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=G.ctls('SAVES').findIndex(c=>c.k==='saves');S.bank=0;S.recipe=false;S.saveSel=i;S.replaceUntil=0;S.saveMsgUntil=0};
try{/* (Build 78, Zac 12-25: "Yes, Y HEARs USER presets too") a slot holding another sound at 97 BPM; your own sound at another tempo */
 if(slot(i))bad.push('slot '+(i+1)+' was not empty to start with');else{G.loadFactory(1);S.bpm=97;G.au.setTempo(97);pg();await frame();tap('x');await frame();if(S.naming)tap('a');await frame();
  const ownBpm=keep.bpm===97?101:keep.bpm;G.loadPatch(Object.assign({},keep,{bpm:ownBpm}));S.presetName='MY OWN SOUND';S.userLoaded=-1;pg();await frame();
  if(!slot(i))bad.push('the slot was not saved');else{let h=await hint();if(!/Y HEAR/.test(h)||!/A LOAD/.test(h))bad.push('on a kept slot the hint bar reads "'+h+'" (wanted Y HEAR and A LOAD)');
   tap('y');await frame();if(!S.hear)bad.push('Y on a kept USER slot did not HEAR it');if(S.bpm!==97)bad.push('Y did not play the slot (tempo '+S.bpm+')');if(!S.playing)bad.push('Y did not start the slot playing');
   h=await hint();if(!/Y STOP/.test(h)||!/A KEEP/.test(h))bad.push('hearing the slot the hint bar reads "'+h+'" (wanted Y STOP and A KEEP)');
   /* B: out of PRESETS your own sound is back exactly as it was, stopped as it was */
   tap('b');await frame();await frame();if(S.hear)bad.push('leaving PRESETS did not end the HEAR');if(S.bpm!==ownBpm)bad.push('your own sound did not come back (tempo '+S.bpm+', yours '+ownBpm+')');if(S.presetName!=='MY OWN SOUND')bad.push('your sound came back named '+S.presetName);if(S.playing)bad.push('your own sound was stopped and came back playing');
   /* Y then A keeps it, as on FACTORY */
   pg();await frame();tap('y');await frame();tap('a');await frame();if(S.hear)bad.push('A after HEAR did not keep it');if(S.bpm!==97)bad.push('A after HEAR did not keep the slot (tempo '+S.bpm+')');tap('b');await frame();if(S.bpm!==97)bad.push('the slot kept with A went away on leaving');
   /* an empty slot: Y plays or stops what you have, as before */
   if(S.playing)tap('select');pg();S.saveSel=i+1;await frame();if(!slot(i+1)){h=await hint();if(!/Y PLAY/.test(h))bad.push('on an empty slot the hint bar reads "'+h+'"')}
   /* the slot goes again (held X, then X) */
   pg();await frame();key('keydown','Digit6');await w(800);key('keyup','Digit6');await frame();tap('x');await frame()}}}
catch(e){bad.push('threw '+String(e&&e.message||e).slice(0,120))}
key('keyup','Digit6');S.userLoaded=-1;if(st0===null)localStorage.removeItem(SK);else localStorage.setItem(SK,st0);await back();
return (bad.length?'FAIL '+bad.join('; '):'ok')+' B78 Y on a kept USER slot HEARs it (Y STOP · A KEEP), B brings your own sound back as it was, A keeps the slot; an empty slot still says Y PLAY'})()
