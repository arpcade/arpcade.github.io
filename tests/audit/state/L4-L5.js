(async()=>{const G=ARP.game,S=G.S,au=G.au,R=ARP.arp,T=ARP.theory,F=G.factory,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),mute0=!!S.drumMute,ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName},st0=localStorage.getItem('arpcade.saves.v1');
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.naming=null;S.test=null;S.recipe=false;S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;S.drumMute=mute0;Object.assign(S,ui);if(st0===null)localStorage.removeItem('arpcade.saves.v1');else localStorage.setItem('arpcade.saves.v1',st0);if(wasPlaying&&!S.playing)tap('select');await frame()};
S.screen='play';
/* L4 · the PRESETS cursor follows the deal (by name: BACK BOOTH, kept with AUTO, is dealt on one chord and so counts as no preset loaded) */
ARP.dealReset();let off=0;for(let q=0;q<10;q++){const r=G.roll();if(F[S.facSel].name!==r.recipe)off++}if(off)bad.push(off+' of 10 deals left the PRESETS cursor on another preset');
/* L5 · never the preset you are on, however it got there; and still every preset once per deck */
let same=0,n=0;for(let rep=0;rep<12;rep++)for(let i=0;i<F.length;i++){ARP.dealReset();G.loadFactory(i);const r=G.roll();n++;if(r.recipe===F[i].name)same++}if(same)bad.push(same+' of '+n+' first deals after a LOAD dealt the preset already on');
let midSame=0;for(let i=0;i<F.length;i++){ARP.dealReset();for(let q=0;q<20;q++)G.roll();G.loadFactory(i);/* (Build 88) by name: the two presets kept with AUTO (MALLET WHEEL, SPIRAL STAIR) both count as no preset loaded once dealt, so one dealt right after the other read as the same preset */let on=F[i].name;for(let q=0;q<16;q++){const r=G.roll();if(r.recipe===on)midSame++;on=r.recipe}}if(midSame)bad.push(midSame+' deals later in a deck dealt the preset already on');
ARP.dealReset();const seq=[];for(let q=0;q<F.length*4;q++)seq.push(G.roll().recipe);for(let d=0;d<4;d++)if(new Set(seq.slice(d*F.length,(d+1)*F.length)).size!==F.length)bad.push('deck '+(d+1)+' did not deal every preset once');if(seq.some((x,q)=>q&&x===seq[q-1]))bad.push('the same preset twice running');
ARP.dealReset();
await back();
return (bad.length?'FAIL '+bad.slice(0,6).join('; '):'ok')+' L4 L5 RANDOM: PRESETS opens on the dealt preset; '+n+' first deals after a LOAD and '+F.length*16+' later ones never dealt the preset already on; four decks each dealt all '+F.length+' once'})()
