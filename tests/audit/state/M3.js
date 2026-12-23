(async()=>{const G=ARP.game,S=G.S,au=G.au,R=ARP.arp,T=ARP.theory,F=G.factory,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),mute0=!!S.drumMute,ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName},st0=localStorage.getItem('arpcade.saves.v1');
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.naming=null;S.test=null;S.recipe=false;S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;S.drumMute=mute0;Object.assign(S,ui);if(st0===null)localStorage.removeItem('arpcade.saves.v1');else localStorage.setItem('arpcade.saves.v1',st0);if(wasPlaying&&!S.playing)tap('select');await frame()};
const errs=()=>ARP.logText().split('\n').filter(l=>/ERROR/.test(l)).length,slots=[94,95].filter(i=>!G.saves()[i]);if(slots.length<2)return 'FAIL M3 needs slots 95-96 empty';
const page=i=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=0;S.bank=0;S.saveSel=i;S.replaceUntil=0;S.naming=null},save=async i=>{page(i);await frame();tap('a');await frame();if(S.naming)tap('b');await frame()},load=async i=>{page(i);await frame();tap('a');await frame();S.screen='play';await frame()};
const play=async ms=>{S.screen='play';const n0=G.clock().steps.length;tap('select');await w(ms);const n=G.clock().steps.length-n0;tap('select');await frame();return n};
/* a · a grown memory comes back exactly */
S.screen='play';G.loadFactory(F.findIndex(f=>f.dir==='turing'));S.dir=R.DIRECTIONS.findIndex(d=>d.id==='berlin');S.drift=0;await play(500);await save(slots[0]);const saved=G.saves()[slots[0]].patch.mach;if(!saved)bad.push('a played machine saved no memory');
G.loadFactory(F.findIndex(f=>f.dir==='turing'));await load(slots[0]);if(saved&&(G.mach.state().key!==saved.key||JSON.stringify(G.mach.state().r)!==JSON.stringify(saved.r)))bad.push('a good memory was not taken back as saved');
/* b · a memory without its fields starts fresh instead of failing every step */
if(saved){G.saves()[slots[0]].patch.mach.r={};const e0=errs();await load(slots[0]);if(G.mach.state().key!=='')bad.push('a memory with no fields was accepted');const n=await play(700);if(errs()>e0)bad.push('playing it logged '+(errs()-e0)+' errors');if(n<2)bad.push('it did not play')}
/* c · a machine saved before it ever played starts from its pattern number, not from what the machine holds now */
S.screen='play';G.loadFactory(F.findIndex(f=>f.dir==='turing'));await save(slots[1]);if(G.saves()[slots[1]].patch.mach)bad.push('an unplayed machine saved a memory');S.drift=10;await play(900);if(!G.mach.state().key)bad.push('the machine did not grow');await load(slots[1]);if(G.mach.state().key!=='')bad.push('a save with no memory went on with the memory the machine held ('+G.mach.state().key+')');
for(const i of slots)G.saves()[i]=null;
await back();
return (bad.length?'FAIL '+bad.slice(0,6).join('; '):'ok')+' M3 a save\'s machine memory: a good one comes back exactly, one that has lost its fields starts fresh and plays with no errors, a save with none starts from its pattern number'})()
