(async()=>{const G=ARP.game,S=G.S,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),mute0=!!S.drumMute,ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName,resetFrom:S.resetFrom,resetFlash:S.resetFlash};
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;S.drumMute=mute0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
/* (Build 77) the hidden pedal lane (a preset's, no control turns it) is kept with the settings like every other part of the sound … */
S.pedal=1;S.accLock=true;await w(2300);const d=JSON.parse(localStorage.getItem('arpcade.v1')||'null');if(!d)bad.push('the settings were not stored (storage blocked?)');else if(d.pedal!==1)bad.push('the stored settings hold no pedal lane ('+d.pedal+')');
/* … and RESET takes it home, with the older-accents lock: an extra line at COMPLEXITY 4 to 6 went on sounding after RESET, and nothing could turn it off */
S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='RESET');S.mlv=1;S.ctl=0;S.editing=false;await frame();tap('a');await frame();
if(S.cx!==1)bad.push('A on RESET did not reset');if(S.pedal!==0)bad.push('after RESET the pedal lane is still on');if(S.accLock!==false)bad.push('after RESET the accent lock is still on');
await back();
return (bad.length?'FAIL '+bad.join('; '):'ok')+' B77 RESET takes the hidden pedal lane and the accent lock home too, and the settings keep the pedal lane'})()
