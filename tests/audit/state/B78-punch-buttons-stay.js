(async()=>{const G=ARP.game,S=G.S,bad=[],J=JSON.stringify,frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),map0=S.punchMap,ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName};
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;S.punchMap=map0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
try{/* (Build 78, Zac 12-25: "Buttons stay yours whatever you load") eight punch buttons of your own, then a save that carries the eight defaults (as all 27 songs do), a save from Build 69 (four), a FACTORY preset, HEAR and back */
 const mine={a:'wash',b:'tape',x:'gate',y:'freeze',up:'filter',down:'repeat',left:'echo',right:'octave'},M=J(mine),def={a:'octave',b:'echo',x:'repeat',y:'filter',up:'freeze',down:'tape',left:'gate',right:'wash'};S.punchMap=Object.assign({},mine);
 const cap=G.capture();if(cap.punchMap!==undefined)bad.push('a save still holds the punch buttons: '+J(cap.punchMap));
 G.loadPatch(Object.assign({},cap,{punchMap:def}));if(J(S.punchMap)!==M)bad.push('loading a save that carries the default buttons put them back: '+J(S.punchMap));
 S.punchMap=Object.assign({},mine);G.loadPatch(Object.assign({},cap,{punchMap:{a:'crush',b:'echo',x:'repeat',y:'sweep'}}));if(J(S.punchMap)!==M)bad.push('loading a save from Build 69 changed the buttons: '+J(S.punchMap));
 S.punchMap=Object.assign({},mine);G.loadFactory(0);if(J(S.punchMap)!==M)bad.push('a FACTORY preset changed the buttons');
 /* the settings still keep them across a restart */
 await new Promise(r=>setTimeout(r,2300));let o=null;try{o=JSON.parse(localStorage.getItem('arpcade.v1'))}catch(e){}if(!o||J(o.punchMap)!==M)bad.push('the kept settings no longer hold your buttons: '+J(o&&o.punchMap))}
catch(e){bad.push('threw '+String(e&&e.message||e).slice(0,120))}
await back();
return (bad.length?'FAIL '+bad.join('; '):'ok')+' B78 the eight punch buttons stay yours: no save holds them, loading a save (defaults, Build 69) or a FACTORY preset never moves them, the settings keep them'})()
