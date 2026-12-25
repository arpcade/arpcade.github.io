(async()=>{const G=ARP.game,S=G.S,F=G.factory,R=ARP.arp,bad=[],J=JSON.stringify,frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName,editing:S.editing};
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
const C=G.ctls('DIRECTION'),DIR=C.find(c=>c.n==='DIRECTION'),VAR=C.find(c=>c.n==='VARIATION'),di=id=>R.DIRECTIONS.findIndex(d=>d.id===id),sig=()=>J(G.simNotes(4).notes),TUNE=di('tune');
/* a preset on TUNE that carries a line of its own, VARIATION on YOURS (as the song presets are) */
S.screen='play';G.loadFactory(Math.max(0,F.findIndex(f=>f.eng>0&&f.dir==='tune')));S.line='0.1.3:0 3.10.3:0 6.5.2.5:0 8.9.3:0|0.3.3:0 4.5.3:0 8.8.3:0';VAR.put(99);
const yours=S.machSeed,s0=sig();if(VAR.get()!==99||!(yours>99))bad.push('the check could not put VARIATION on YOURS');
/* (Build 77) on every other machine VARIATION is a number 1 to 99, and the number shown is the one played: choosing it again changes nothing … */
for(const id of ['acid','tangle','munich']){DIR.put(di(id));if(!(S.machSeed>=1&&S.machSeed<=99))bad.push(id.toUpperCase()+' plays pattern number '+S.machSeed+' (the line\'s own)');const a=sig();VAR.put(VAR.get());if(sig()!==a)bad.push(id.toUpperCase()+': choosing the number VARIATION shows ('+(VAR.get()+1)+') changes the notes');
/* … and back on TUNE it is YOURS again, the same notes */
DIR.put(TUNE);if(VAR.get()!==99||S.machSeed!==yours)bad.push('back on TUNE from '+id.toUpperCase()+' VARIATION reads '+(VAR.get()+1)+', not YOURS');if(sig()!==s0)bad.push('back on TUNE from '+id.toUpperCase()+' the line plays other notes')}
/* the box grabbed, turned and cancelled with B: YOURS still */
S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='DIRECTION');S.mlv=1;S.editing=false;S.ctl=C.indexOf(DIR);await frame();tap('a');await frame();tap('right');await frame();if(S.dir===TUNE)bad.push('the arrow did not turn DIRECTION');tap('b');await frame();if(S.dir!==TUNE||S.machSeed!==yours||sig()!==s0)bad.push('DIRECTION turned and cancelled: VARIATION is no longer YOURS ('+S.machSeed+')');
/* a number picked by hand away from TUNE stays that number on TUNE, and YOURS is still offered there */
S.screen='play';DIR.put(di('acid'));VAR.put(S.machSeed%99);const n=S.machSeed;DIR.put(TUNE);if(S.machSeed!==n)bad.push('a number picked on ACID ('+n+') became '+S.machSeed+' on TUNE');if(VAR.count()!==100)bad.push('YOURS is no longer offered on TUNE');
await back();
return (bad.length?'FAIL '+bad.length+' '+bad.slice(0,5).join('; '):'ok')+' B77 a line of your own away from TUNE: VARIATION shows 1 to 99 and plays that number; back on TUNE, and after B, it is YOURS again'})()
