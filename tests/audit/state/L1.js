(async()=>{const G=ARP.game,S=G.S,au=G.au,R=ARP.arp,T=ARP.theory,F=G.factory,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),mute0=!!S.drumMute,ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName},st0=localStorage.getItem('arpcade.saves.v1');
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.naming=null;S.test=null;S.recipe=false;S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;S.drumMute=mute0;Object.assign(S,ui);if(st0===null)localStorage.removeItem('arpcade.saves.v1');else localStorage.setItem('arpcade.saves.v1',st0);if(wasPlaying&&!S.playing)tap('select');await frame()};
S.dir=R.DIRECTIONS.findIndex(d=>d.id==='down');S.pattern=R.PATTERNS.findIndex(p=>p.id==='swing');S.mode=0;S.progIdx=T.progsFor(0).findIndex(p=>p.name==='I V vi IV');for(const id in au.wets)au.setWet(id,0);au.setWet('delay',33);au.setWet('djf',-20);
/* (the settings are written every two seconds: wait for the next write — never a made-up 'pagehide', which shuts the sound system) */
const disk=async()=>{await w(2200);return JSON.parse(localStorage.getItem('arpcade.v1')||'null')},mine=o=>o&&o.dirId==='down'&&o.patId==='swing'&&o.progName==='I V vi IV'&&o.wets.delay===33&&o.wets.djf===-20&&!o.wets.verb;
if(!mine(await disk())){await back();return 'FAIL L1 could not store its own starting state (storage blocked?)'}
S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=0;S.bank=1;S.recipe=false;S.facSel=F.findIndex(f=>f.dir==='turing');await frame();tap('y');await frame();if(!S.hear)bad.push('HEAR did not start');
const d1=await disk();if(!mine(d1))bad.push('during HEAR the store held '+[d1.dirId,d1.patId,d1.progName,JSON.stringify(Object.fromEntries(Object.entries(d1.wets).filter(x=>x[1])))].join(' / '));tap('b');await frame();await frame();if(S.playing)tap('select');
S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ENGINE');S.mlv=1;S.ctl=Math.max(0,G.ctls('ENGINE').findIndex(c=>c.n==='SOUND'));S.editing=false;await frame();tap('x');await frame();if(!S.test)bad.push('TEST did not start');
const d2=await disk();if(!mine(d2))bad.push('during TEST the store held '+[d2.dirId,d2.patId,d2.progName].join(' / '));if(S.test){tap('x');await frame()}
await back();
return (bad.length?'FAIL '+bad.slice(0,6).join('; '):'ok')+' L1 while a preset is only heard or a TEST plays, what is stored is your own direction, groove, progression and effects (down / swing / I V vi IV / delay 33 + filter -20)'})()
