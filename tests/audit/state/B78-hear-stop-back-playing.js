(async()=>{const G=ARP.game,S=G.S,M=G.menu,F=G.factory,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName};
const back=async()=>{if(S.playing)tap('select');S.naming=null;S.recipe=false;S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
const pg=()=>{S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=G.ctls('SAVES').findIndex(c=>c.k==='saves');S.bank=1;S.recipe=false;S.facSel=(Math.max(0,last0)+3)%F.length};
try{/* (Build 78, Zac 12-25: "Start your music again") your own sound playing; PRESETS: Y HEARs a preset, Y STOPs it, then out */
 for(const out of ['b','start']){S.screen='play';await frame();if(!S.playing)tap('select');await frame();pg();await frame();tap('y');await frame();if(!S.hear)bad.push('Y on FACTORY did not HEAR the preset');tap('y');await frame();if(S.playing)bad.push('Y again did not stop the preset');
  tap(out);await frame();await frame();if(S.hear)bad.push('leaving with '+out.toUpperCase()+' did not end the HEAR');if(!S.playing)bad.push('out with '+out.toUpperCase()+' after HEAR and Y STOP: your own sound came back stopped (it was playing)');if(S.playing)tap('select');await frame()}
 /* and the other way, as before: stopped, Y HEAR (playing), out: back stopped */
 S.screen='play';await frame();pg();await frame();tap('y');await frame();tap('b');await frame();await frame();if(S.playing)bad.push('your sound was stopped and came back playing')}
catch(e){bad.push('threw '+String(e&&e.message||e).slice(0,120))}
await back();
return (bad.length?'FAIL '+bad.join('; '):'ok')+' B78 out of PRESETS after HEAR and Y STOP your own sound plays again, as it was; stopped before, it stays stopped'})()
