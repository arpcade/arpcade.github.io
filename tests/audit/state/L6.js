(async()=>{const G=ARP.game,S=G.S,au=G.au,R=ARP.arp,T=ARP.theory,F=G.factory,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),mute0=!!S.drumMute,ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName},st0=localStorage.getItem('arpcade.saves.v1');
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.naming=null;S.test=null;S.recipe=false;S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;S.drumMute=mute0;Object.assign(S,ui);if(st0===null)localStorage.removeItem('arpcade.saves.v1');else localStorage.setItem('arpcade.saves.v1',st0);if(wasPlaying&&!S.playing)tap('select');await frame()};
S.presetName='MINE';ARP.dealReset();S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=0;S.bank=1;S.recipe=false;S.facSel=3;await frame();tap('y');await frame();if(!S.hear)bad.push('HEAR did not start');
tap('start');tap('home');const dealt=S.presetName;await frame();await frame();
if(S.hear)bad.push('the preview was still on');if(S.presetName!==dealt||dealt==='MINE')bad.push('the deal ('+dealt+') was taken back: now on '+S.presetName);if(S.playing)bad.push('it was left playing though you were stopped before HEAR');
S.presetName='MINE';S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ENGINE');S.mlv=1;S.ctl=Math.max(0,G.ctls('ENGINE').findIndex(c=>c.n==='SOUND'));S.editing=false;await frame();tap('x');await frame();if(!S.test)bad.push('TEST did not start');tap('start');tap('home');const d2=S.presetName;await frame();await frame();if(S.test||S.presetName!==d2||d2==='MINE')bad.push('after TEST the deal ('+d2+') was taken back: now on '+S.presetName);
ARP.dealReset();
await back();
return (bad.length?'FAIL '+bad.slice(0,6).join('; '):'ok')+' L6 START and the centre button inside one frame while a preset is heard or a TEST plays: the preview ends and the deal stands'})()
