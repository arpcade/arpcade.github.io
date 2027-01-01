(async()=>{const G=ARP.game,S=G.S,F=G.factory,bad=[],J=JSON.stringify,frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName,editing:S.editing};
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
const sig=()=>J(G.simNotes(8).notes),flags=()=>J([S.octLock,!!S.accLock,S.chNew]);
/* (Build 77) a preset that plays by one of the hidden settle flags (a locked low keyboard, its older even accents, its older chord voicings): grab a box that would clear the flag, turn it one step, B — the flag and the notes are as before */
const T=[['LOCKED ORBIT','RANGE','KEYBOARD 1','up'],['LOCKED ORBIT','SOUND','SOUND','right'],['COPPER COIL','PATTERN','GROOVE','right'],['ROOFTOP PIANO','DIRECTION','DIRECTION','right'],['ROOFTOP PIANO','DIRECTION','LIFE','right'],['ROOFTOP PIANO','DIRECTION','VARIATION','right']];let n=0,set=0;
for(const [name,page,box,arrow] of T){const i=F.findIndex(f=>f.name===name);if(i<0){bad.push('no preset '+name);continue}S.screen='play';G.loadFactory(i);if(name==='LOCKED ORBIT')G.applyFactory(Object.assign({},F[i],{octs:[-1,0]}));/* (Build 88 audit) the row has one keyboard now; its old two, the lower one locked, are what a save kept before then still holds */const f0=flags(),s0=sig();if(f0!==J([[null,null,null],false,true]))set++;
S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k===page);S.mlv=1;S.editing=false;S.ctl=G.ctls(page).findIndex(c=>c.n===box);await frame();tap('a');await frame();if(!S.editing){bad.push(name+' '+page+' '+box+': A did not grab the box');continue}
tap(arrow);await frame();const turned=flags()!==f0||sig()!==s0;tap('b');await frame();if(S.editing){bad.push(name+' '+box+': B did not let go');S.editing=false}
if(!turned)bad.push(name+' '+box+': the arrow changed nothing (the check proves nothing)');if(flags()!==f0)bad.push(name+', '+box+' turned and cancelled: flags '+f0+' came back '+flags());if(sig()!==s0)bad.push(name+', '+box+' turned and cancelled: other notes');n++}
if(set<T.length)bad.push('only '+set+' of the '+T.length+' presets still carry a flag (the check needs new ones)');
await back();
return (bad.length?'FAIL '+bad.length+' '+bad.slice(0,5).join('; '):'ok')+' B77 B CANCEL puts back the locked keyboard, the older accents and the older chord voicings: '+n+' boxes turned and cancelled, the same notes'})()
