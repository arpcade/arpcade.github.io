(async()=>{const G=ARP.game,S=G.S,F=G.factory,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),J=JSON.stringify;
if(S.screen==='boot')G.enterPlay();if(S.playing){G.press('select');G.release('select')}
const keep=G.capture(),own0=S.ownChords,ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,presetName:S.presetName},ed0=J(ARP.factoryEdits()),K='arpcade.ratings';
const on=async i=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=0;S.bank=1;S.recipe=false;S.facSel=i;S.saveMsgUntil=0;S.toastUntil=0;await frame();return ARP.hints().map(h=>h.s).join(' / ')};
/* (Build 75) every FACTORY preset, just loaded and not touched, offers A LOAD, never A SAVE — one touch, and it offers A SAVE */
let n=0;for(let i=0;i<F.length;i++){S.screen='play';G.loadFactory(i);if(/A SAVE/.test(await on(i)))bad.push(F[i].name+' offers A SAVE untouched');S.bpm+=1;if(!/A SAVE/.test(await on(i)))bad.push(F[i].name+' changed, yet no A SAVE');S.bpm-=1;n++}
/* loaded again untouched, its rating stays; changed and saved with A twice, the rating goes back to a dash, and the saved preset is once more untouched */
const i=F.findIndex(f=>f.name==='FULL CIRCLE'),nm=F[i].name,tap=k=>{G.press(k);G.release(k)};S.screen='play';G.loadFactory(i);await on(i);ARP.ratingsMerge({dash74:true,factory:{[nm]:9}});
const had=ARP.ratings().factory[nm];if(had==null)bad.push('the check could not give '+nm+' a rating');else{tap('a');await frame();if(ARP.factoryEdits()[nm]&&!JSON.parse(ed0)[nm])bad.push('A on '+nm+' untouched saved it');if(ARP.ratings().factory[nm]!==had)bad.push(nm+' loaded untouched lost its rating');
S.bpm+=3;await on(i);tap('a');await frame();tap('a');await frame();if(!ARP.factoryEdits()[nm])bad.push(nm+' changed: A twice did not save it');if(ARP.ratings().factory[nm]!=null)bad.push(nm+' changed and saved kept its old rating');if(/A SAVE/.test(await on(i)))bad.push(nm+' just saved still offers A SAVE')}
ARP.factoryRevert(nm);S.screen='play';G.loadPatch(keep);S.ownChords=own0;Object.assign(S,ui);await frame();
if(J(ARP.factoryEdits())!==ed0)bad.push('the check left an edit behind');
return (bad.length?'FAIL '+bad.length+' '+bad.slice(0,6).join('; '):'ok')+' SAME75 '+n+' presets: untouched offers no SAVE, one touch does; saving one untouched keeps its rating'})()
