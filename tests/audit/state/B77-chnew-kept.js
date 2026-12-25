(async()=>{const G=ARP.game,S=G.S,F=G.factory,bad=[],J=JSON.stringify,frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName};
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
const sig=()=>J(G.simNotes(4).notes);
/* (Build 77) every FACTORY preset, loaded, then kept and brought back the way HEAR-and-back, TEST-and-back and a USER save do it: the same chNew, the same notes */
let n=0;for(let i=0;i<F.length;i++){S.screen='play';G.loadFactory(i);const c0=S.chNew,s0=sig();G.loadPatch(G.capture());if(S.chNew!==c0)bad.push(F[i].name+': chNew '+c0+' came back '+S.chNew);if(sig()!==s0)bad.push(F[i].name+' plays other notes once kept and brought back');n++}
/* a CHORD save from before Build 76 (no chNew at all) with VARIATION 5: off as it loads, still off once kept again; with nothing turned: on; a value that is no yes or no is read as none */
G.loadFactory(Math.max(0,F.findIndex(f=>f.dir==='chord')));const old=G.capture();delete old.chNew;old.take=5;old.life=0;old.evo=0;G.loadPatch(old);if(S.chNew!==false)bad.push('an older CHORD save with VARIATION 5 loaded chNew '+S.chNew);
G.loadPatch(G.capture());if(S.chNew!==false)bad.push('that save kept again came back chNew '+S.chNew);
old.take=1;G.loadPatch(old);if(S.chNew!==true)bad.push('an older save with nothing turned loaded chNew '+S.chNew);
old.take=5;old.chNew='x';G.loadPatch(old);if(S.chNew!==false)bad.push('a chNew that is neither yes nor no was believed: '+S.chNew);
await back();
return (bad.length?'FAIL '+bad.length+' '+bad.slice(0,5).join('; '):'ok')+' B77 chNew off stays off: '+n+' FACTORY presets kept and brought back play the same notes; an older CHORD save keeps its voicings when saved again'})()
