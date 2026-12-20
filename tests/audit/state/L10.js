(async()=>{const G=ARP.game,S=G.S,au=G.au,R=ARP.arp,T=ARP.theory,F=G.factory,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),mute0=!!S.drumMute,ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName},st0=localStorage.getItem('arpcade.saves.v1');
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.naming=null;S.test=null;S.recipe=false;S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;S.drumMute=mute0;Object.assign(S,ui);if(st0===null)localStorage.removeItem('arpcade.saves.v1');else localStorage.setItem('arpcade.saves.v1',st0);if(wasPlaying&&!S.playing)tap('select');await frame()};
const big=[];for(let q=0;q<5000;q++)for(let m=40;m<80;m++)big.push(m);const key=(S.key+5)%12,gate=S.gate===2?3:2;G.loadPatch({sv:2,slots:[big,[48,52,55]],key,mode:S.mode,gate,bpm:S.bpm});
if(S.key!==key||S.gate!==gate)bad.push('one chord of 200 000 notes threw away the settings after it (key '+S.key+', wanted '+key+')');
if(!Array.isArray(S.slots)||S.slots.some(c=>!c.length||c.length>8||c.some(n=>!Number.isInteger(n)||n<36||n>84)))bad.push('the chords were not made safe: '+JSON.stringify(S.slots).slice(0,80));
await back();
return (bad.length?'FAIL '+bad.slice(0,6).join('; '):'ok')+' L10 a damaged chord of 200 000 notes is cut down like any other and the settings after it still load'})()
