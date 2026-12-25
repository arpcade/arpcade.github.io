(async()=>{const G=ARP.game,S=G.S,F=G.factory,bad=[],J=JSON.stringify,frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName};
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
/* (Build 77) rackSel, a leftover of the old effect pages that nothing reads, is still kept in every save: a preset must leave it inside the 0 to 2 its loader allows, so a save and a load never change it. Every effect of every rack, one at a time on a preset row (as a FACTORY SAVE with one of the newer effects holds it), then every FACTORY preset */
const RK=ARP.audio.RACKS,ids=Object.keys(RK).flatMap(r=>RK[r].fx.map(f=>f.id)),base=JSON.parse(J(F[0])),rows=ids.map(id=>Object.assign({},base,{name:'B77 '+id,fx:[[id,id==='djf'?-30:30]]})).concat(F);let n=0;
for(const f of rows){S.screen='play';G.applyFactory(f);const r0=J(S.rackSel);if(Object.values(S.rackSel).some(v=>!(v>=0&&v<=2)))bad.push(f.name+' leaves '+r0);G.loadPatch(G.capture());if(J(S.rackSel)!==r0)bad.push(f.name+': kept and brought back, '+r0+' became '+J(S.rackSel));n++}
if(ids.length<30)bad.push('only '+ids.length+' effects found (the check proves little)');
await back();
return (bad.length?'FAIL '+bad.length+' '+bad.slice(0,4).join('; '):'ok')+' B77 no preset pushes the unused rackSel out of its range: '+ids.length+' effects one by one and '+F.length+' presets, a save and a load leave it as it was'})()
