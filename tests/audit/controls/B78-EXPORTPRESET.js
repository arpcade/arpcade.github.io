(async()=>{try{const G=ARP.game,S=G.S,bad=[],J=JSON.stringify,w=ms=>new Promise(r=>setTimeout(r,ms)),keep=G.capture(),kn=S.presetName,kx=S.exportBars;if(S.screen==='boot')G.enterPlay();
const safe=x=>x.replace(/×/g,'x').replace(/♯/g,'#').replace(/♭/g,'b').replace(/[^A-Za-z0-9#]+/g,'-').replace(/^-|-$/g,''),snd=()=>safe(G.slotName?G.slotName(S.engine,S.sound[S.engine]):ARP.testsApi.slotName(S.engine,S.sound[S.engine])),part=()=>G.exportName().split('_')[1];
/* two FACTORY presets on one sound: each file is named after its preset while it is untouched */
const by={};G.factory.forEach(f=>{const k=f.eng+'.'+f.snd;(by[k]=by[k]||[]).push(f)});const pair=Object.values(by).find(a=>a.length>1);if(!pair)bad.push('no two presets share a sound');
const names=[];if(pair)for(const f of pair.slice(0,2)){G.applyFactory(f);await w(300);const p=part();names.push(p);if(p!==safe(f.name))bad.push(f.name+' untouched: the file is named '+G.exportName()+' (want '+safe(f.name)+')')}
if(names.length===2&&names[0]===names[1])bad.push('two presets on one sound give one file name: '+names[0]);
/* any change: the sound's name, as before */
if(pair){G.applyFactory(pair[0]);await w(300);S.bpm=S.bpm+1;await w(200);if(part()!==snd())bad.push('after a change of tempo the file is named '+part()+' (want the sound, '+snd()+')');S.bpm=S.bpm-1;await w(200);if(part()!==safe(pair[0].name))bad.push('the tempo put back: '+part()+' (want '+safe(pair[0].name)+')')}
/* a name with the signs a name may hold reaches the file safely; a name of signs only falls back to the sound */
if(pair){G.applyFactory(pair[0]);await w(300);S.presetName="AEGON'S DREAM LEAD";await w(300);if(part()!=='AEGON-S-DREAM-LEAD')bad.push("AEGON'S DREAM LEAD: the file is named "+G.exportName());S.presetName='!?';await w(300);if(part()!==snd())bad.push('a name of signs only: the file is named '+G.exportName())}
/* no preset: the sound */
S.presetName='';await w(200);if(part()!==snd())bad.push('no preset: '+G.exportName());
G.loadPatch(keep);S.presetName=kn;S.exportBars=kx;
return (bad.length?'FAIL '+bad.join('; '):'ok')+' EXPORT names the file after the preset (Build 78) while it is loaded and untouched (ARPCADE_AEGON-S-DREAM-LEAD_...), two presets on one sound no longer share a name; after any change, or with no preset, the sound names it as before'}catch(e){return 'FAIL B78-EXPORTPRESET the check itself broke: '+(e&&e.stack||e)}})()
