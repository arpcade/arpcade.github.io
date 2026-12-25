(async()=>{const G=ARP.game,S=G.S,F=G.factory,bad=[],J=JSON.stringify,frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName};
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
/* (Build 77) a preset row with a bass under it brings the bass sound's own dials, the ones it was kept with — never whatever they stood at; a row kept before names none and leaves them alone */
const base=F.find(f=>f.eng>0),row=x=>Object.assign(JSON.parse(J(base)),{name:'B77 CHECK',bass:2,bln:1,bsnd:17},x),dials=()=>J(S.shape[0][17].slice(0,4));
S.screen='play';S.shape[0][17]=[1,2,3,4];G.applyFactory(row({bshape:[10,9,5,8]}));if(dials()!=='[10,9,5,8]')bad.push('a row kept with the bass dials 10 9 5 8 loaded them as '+dials());
S.shape[0][17]=[1,2,3,4];G.applyFactory(row({}));if(dials()!=='[1,2,3,4]')bad.push('a row kept before Build 77 (no bass dials named) changed them to '+dials()+': it must play as it always did');
S.shape[0][17]=[1,2,3,4];G.applyFactory(row({bass:0,bshape:[10,9,5,8]}));if(dials()!=='[1,2,3,4]')bad.push('a row with the bass off changed the BASS engine\'s dials to '+dials());
/* on the BASS engine itself there is no bass under: the playing sound's dials are the row's own */
G.applyFactory(Object.assign(row({bshape:[10,9,5,8]}),{eng:0,snd:17,shape:[3,3,3,3]}));if(dials()!=='[3,3,3,3]')bad.push('a BASS row\'s own dials were replaced by its bass dials: '+dials());
await back();
return (bad.length?'FAIL '+bad.join('; '):'ok')+' B77 a preset with a bass under it loads the bass sound\'s dials it was kept with (a row kept before Build 77 leaves them as they stand)'})()
