(async()=>{const G=ARP.game,S=G.S,F=G.factory,bad=[],J=JSON.stringify,frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName};
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
const i=F.findIndex(f=>f.eng>0&&f.dir==='tune');if(i<0)return 'FAIL B77 no FACTORY preset on TUNE above BASS to check with';
S.screen='play';G.loadFactory(i);const E=S.engine,EN=['BASS','BEDS','LEAD'][E],mst=G.mach.state(),pass=()=>{try{const v=G.mach.pass('tune');return J(v&&v.notes)}catch(e){return 'threw '+String(e).slice(0,60)}};
/* on(e): the machine with engine e's own tune in its memory, stopped (what it holds after that engine played) — its pass is the tune that engine starts by itself */
const on=e=>{S.engine=e;mst.key='';return pass()},say=(sd,what,g)=>{if(bad.length<40)bad.push('VARIATION '+sd+', '+what+(/threw/.test(g)?': '+g:': the other engine\'s tune'))};let n=0,took=0;
/* (Build 77) a kept loop belongs to the engine it played on. Every tune: kept and brought back (HEAR-and-back, TEST-and-back, a USER load) with ENGINE turned while stopped, after it or before it — the new engine starts its own tune; an older save names no engine for its loop: it is the save's own */
for(let sd=1;sd<=99;sd++){S.machSeed=sd;const refB=on(0),refE=on(E);if(/threw/.test(refB+refE)){bad.push('VARIATION '+sd+' '+(refB+refE).slice(0,80));continue}if(refB===refE)continue;n++;let g;
on(E);G.loadPatch(G.capture());if(!mst.key||!mst.r)bad.push('VARIATION '+sd+': kept and brought back on the same engine, the loop was not taken');S.engine=0;g=pass();if(g!==refB)say(sd,'kept on '+EN+', brought back, then to BASS',g);
on(0);G.loadPatch(G.capture());S.engine=E;g=pass();if(g!==refE)say(sd,'kept on BASS, brought back, then to '+EN,g);
on(E);S.engine=0;G.loadPatch(G.capture());if(mst.key)took++;g=pass();if(g!==refB)say(sd,'to BASS first, then kept and brought back',g);
on(0);S.engine=E;G.loadPatch(G.capture());if(mst.key)took++;g=pass();if(g!==refE)say(sd,'to '+EN+' first, then kept and brought back',g);
on(E);const p=G.capture();if(!p.mach){bad.push('VARIATION '+sd+': the save holds no loop');continue}delete p.mach.e;G.loadPatch(p);if(!mst.key||!mst.r)bad.push('VARIATION '+sd+': an older save\'s loop was not taken');S.engine=0;g=pass();if(g!==refB)say(sd,'an older save loaded, then to BASS',g)}
if(n<50)bad.push('only '+n+' tunes differ between BASS and '+EN+' (the check proves little)');if(!took)bad.push('no loop of one engine ever fitted the other (the second order was not tried)');
await back();
return (bad.length?'FAIL '+bad.length+' '+bad.slice(0,4).join('; '):'ok')+' B77 TUNE after a save, HEAR or TEST comes back: ENGINE turned while stopped, before it or after it, starts the new engine\'s own tune ('+n+' tunes, BASS and '+EN+')'})()
