(async()=>{const G=ARP.game,S=G.S,F=G.factory,bad=[],J=JSON.stringify,frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(!ARP.owner)return 'ok B77-OWN bass dials saved: the owner\'s build only (nothing to check in this one)';
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName},ed0=J(ARP.factoryEdits()),r0=localStorage.getItem('arpcade.ratings');
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
const on=async i=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=0;S.bank=1;S.recipe=false;S.facSel=i;S.saveMsgUntil=0;S.toastUntil=0;await frame();return ARP.hints().map(h=>h.s).join(' / ')};
/* (Build 77) a FACTORY preset on BEDS or LEAD, a bass put under it and that bass sound's dials turned, A twice: the edit holds the dials, and loading it brings them back whatever they stand at */
const i=F.findIndex(f=>f.eng>0&&!f.bass),nm=F[i].name,dials=()=>J(S.shape[0][17].slice(0,4));S.screen='play';G.loadFactory(i);S.bass=2;S.bln=1;S.bassSnd=17;S.shape[0][17]=[9,2,5,7];
if(!/A SAVE/.test(await on(i)))bad.push('a bass put under '+nm+' offers no A SAVE');tap('a');await frame();tap('a');await frame();const e=ARP.factoryEdits()[nm];
if(!e)bad.push('A twice did not save '+nm);else{if(J(e.bshape)!=='[9,2,5,7]')bad.push('the edit holds the bass dials '+J(e.bshape));if(/A SAVE/.test(await on(i)))bad.push(nm+' just saved still offers A SAVE');
S.shape[0][17]=[5,5,5,5];if(!/A SAVE/.test(await on(i)))bad.push('the bass dials turned after the save: no A SAVE offered');S.screen='play';G.loadFactory(i);if(dials()!=='[9,2,5,7]')bad.push('loaded again, the bass dials are '+dials());if(/A SAVE/.test(await on(i)))bad.push(nm+' loaded untouched offers A SAVE')}
ARP.factoryRevert(nm);if(r0===null)localStorage.removeItem('arpcade.ratings');else localStorage.setItem('arpcade.ratings',r0);await back();
if(J(ARP.factoryEdits())!==ed0)bad.push('the check left an edit behind');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' B77-OWN a FACTORY SAVE keeps the dials of the bass under it, and loading brings them back ('+nm+')'})()
