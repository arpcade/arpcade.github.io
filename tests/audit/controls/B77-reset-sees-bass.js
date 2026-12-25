(async()=>{const G=ARP.game,S=G.S,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),mute0=!!S.drumMute,ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName,resetFrom:S.resetFrom,resetFlash:S.resetFlash};
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;S.drumMute=mute0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
/* A on RESET; what the map showed as away just before (S.resetFrom: one angle per ship, 0 = home) */
const reset=async()=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='RESET');S.mlv=1;S.ctl=0;S.editing=false;await frame();tap('a');await frame();return S.resetFrom||{}};
S.engine=1;await reset();const home=await reset(),away=Object.keys(home).filter(k=>home[k]);if(away.length)bad.push('right after RESET the map still shows '+away.join(' ')+' away');
/* (Build 77) the map counts everything RESET changes: the BASS under BEDS and LEAD, its sound, MOVES and LINE, each alone, show on the GROOVE + DIALS ship (it read 00, the button was not armed, and A still switched the bass off) */
for(const [what,set,is] of [['BASS on DRONE',()=>{S.bass=3},()=>S.bass===0],['BASS on PAD',()=>{S.bass=1},()=>S.bass===0],['another BASS sound',()=>{S.bassSnd=17},()=>S.bassSnd===11],['BASS MOVES',()=>{S.bmv=4},()=>S.bmv===2],['the BASS LINE',()=>{S.bln=2},()=>S.bln===0]]){
set();const m=await reset();if(!is())bad.push(what+': RESET did not take it home');if(!(m.gr>0))bad.push(what+' away alone: the map says nothing is away, and RESET changes it');const o=Object.keys(m).filter(k=>k!=='gr'&&m[k]);if(o.length)bad.push(what+' away alone moved '+o.join(' '))}
await back();
return (bad.length?'FAIL '+bad.length+' '+bad.slice(0,5).join('; '):'ok')+' B77 RESET\'s map sees the BASS under BEDS and LEAD: on, its sound, MOVES or LINE away alone arm the map, and A takes each home'})()
