(async()=>{const G=ARP.game,S=G.S,F=G.factory,bad=[],J=JSON.stringify,frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName};
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
const C=G.ctls('CHORDS'),PR=C.find(c=>c.n==='PROGRESSION'),KEY=C.find(c=>c.n==='KEY'),bars=()=>J(S.slots.map((_,i)=>G.barsOf(i))),SL=[[60,64,67],[65,69,72],[67,71,74]];
/* YOUR OWN CHORDS: C, F and G for 4, 2 and 3 bars, AUTO on */
const mine=()=>{S.screen='play';S.key=0;S.mode=0;S.slots=SL.map(c=>c.slice());S.orders=SL.map(()=>[]);S.slot=0;S.progIdx=-1;S.progSig='';S.ownChords=null;S.prog=4;S.cbars=[4,2,3];S.auto=true},
is=(what,sl)=>{if(J(S.slots)!==J(sl||SL))bad.push(what+': the chords are '+J(S.slots));if(bars()!=='[4,2,3]')bad.push(what+': the bars per chord are '+bars()+', were [4,2,3]');if(S.auto!==true)bad.push(what+': AUTO came back off');if(S.prog!==4)bad.push(what+': the pace for a new chord is '+S.prog+', was 4');if(S.ownChords)bad.push(what+': chords are still tucked away')};
/* (Build 77) the first entry of PROGRESSION brings your own chords back exactly — their bars and AUTO too — after browsing a progression … */
mine();PR.put(2);if(!S.ownChords)bad.push('turning to a progression did not tuck the chords away');PR.put(4);PR.put(0);is('a progression browsed and back');
/* … after a preset was loaded … */
mine();G.loadFactory(Math.max(0,F.findIndex(f=>f.eng===1)));PR.put(0);is('a preset loaded and back');
/* … with the KEY turned while they were away (they move with it, bars and all) … */
mine();PR.put(2);S.key=2;KEY.done(0);PR.put(0);is('KEY turned up a tone while away',SL.map(c=>c.map(n=>n+2)));
/* … and through the stored settings, each value checked on the way in */
mine();PR.put(2);{const p=G.capture();p.ownChords=JSON.parse(J(S.ownChords));G.loadPatch(p);PR.put(0);is('tucked away, stored and read back');
mine();PR.put(2);const q=G.capture();q.ownChords=JSON.parse(J(S.ownChords));q.ownChords.bars=['x',99,-3];q.ownChords.auto='yes';G.loadPatch(q);PR.put(0);if(bars()!=='[1,16,1]'||S.auto!==false)bad.push('damaged bars read back as '+bars()+', AUTO '+S.auto+' (want [1,16,1], off)');
mine();PR.put(2);const r=G.capture();r.ownChords=JSON.parse(J(S.ownChords));r.ownChords.bars=[4,2];G.loadPatch(r);PR.put(0);if(J(S.slots)!==J(SL))bad.push('a bars list of the wrong length lost the chords')}
await back();
return (bad.length?'FAIL '+bad.length+' '+bad.slice(0,5).join('; '):'ok')+' B77 YOUR OWN CHORDS come back with their BARS PER CHORD and AUTO after a progression, a preset, a new KEY and a restart'})()
