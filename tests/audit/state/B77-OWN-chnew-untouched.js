(async()=>{const G=ARP.game,S=G.S,F=G.factory,bad=[],J=JSON.stringify,frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(!ARP.owner)return 'ok B77-OWN chNew untouched: the owner\'s build only (nothing to check in this one)';
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName},ed0=J(ARP.factoryEdits()),r0=J(ARP.ratings().factory);
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
const on=async i=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=0;S.bank=1;S.recipe=false;S.facSel=i;S.saveMsgUntil=0;S.toastUntil=0;await frame();return ARP.hints().map(h=>h.s).join(' / ')};
/* (Build 77) every FACTORY preset: A LOAD, Y HEAR on the next one, leave PRESETS (your own sound comes back), open PRESETS again: still A LOAD, never A SAVE */
let n=0;for(let i=0;i<F.length;i++){S.screen='play';G.loadFactory(i);await on((i+1)%F.length);tap('y');await frame();if(!S.hear)bad.push(F[i].name+': HEAR did not start');S.screen='play';await frame();await frame();if(S.hear)bad.push(F[i].name+': leaving PRESETS did not end the HEAR');if(S.playing)tap('select');
const h=await on(i);if(/A SAVE/.test(h))bad.push(F[i].name+' offers A SAVE after HEAR-and-back, untouched');else if(!/A LOAD/.test(h))bad.push(F[i].name+' reads '+h.slice(0,60));n++}
await back();
if(J(ARP.factoryEdits())!==ed0||J(ARP.ratings().factory)!==r0)bad.push('the check changed an edit or a rating');
return (bad.length?'FAIL '+bad.length+' '+bad.slice(0,5).join('; '):'ok')+' B77-OWN '+n+' FACTORY presets: loaded, another one heard and left, each still offers A LOAD (its rating is safe)'})()
