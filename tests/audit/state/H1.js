(async()=>{const G=ARP.game,S=G.S,au=G.au,R=ARP.arp,T=ARP.theory,F=G.factory,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),mute0=!!S.drumMute,ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName},st0=localStorage.getItem('arpcade.saves.v1');
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.naming=null;S.test=null;S.recipe=false;S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;S.drumMute=mute0;Object.assign(S,ui);if(st0===null)localStorage.removeItem('arpcade.saves.v1');else localStorage.setItem('arpcade.saves.v1',st0);if(wasPlaying&&!S.playing)tap('select');await frame()};
const page=i=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=0;S.bank=0;S.saveSel=i;S.replaceUntil=0;S.naming=null};
let e=-1,s=-1;for(let q=0;q<3&&e<0;q++)for(let k=0;k<33;k++)if(ARP.slots.name(q,k).length>10){e=q;s=k;break}
const long=ARP.slots.name(e,s),slots=[96,97,98].filter(i=>!G.saves()[i]);if(slots.length<3)return 'FAIL H1 needs slots 97-99 empty';
S.engine=e;S.sound[e]=s;
page(slots[0]);await frame();tap('a');await frame();if(!S.naming)bad.push('no name entry after a save');tap('a');await frame();const a=G.saves()[slots[0]]&&G.saves()[slots[0]].name;if(a!==long)bad.push('A DONE on the untouched name gave "'+a+'" for '+long);if(S.presetName!==long)bad.push('the corner name is "'+S.presetName+'"');
page(slots[1]);await frame();tap('a');await frame();tap('start');await frame();const b=G.saves()[slots[1]]&&G.saves()[slots[1]].name;if(b!==long)bad.push('START on the untouched name gave "'+b+'"');
page(slots[2]);await frame();tap('a');await frame();for(let q=0;q<12;q++)tap('x');tap('up');tap('right');tap('up');tap('up');tap('a');await frame();const c=G.saves()[slots[2]]&&G.saves()[slots[2]].name;if(c!=='AB')bad.push('a typed name came out as "'+c+'"');
for(const i of slots)G.saves()[i]=null;
await back();
return (bad.length?'FAIL '+bad.slice(0,6).join('; '):'ok')+' H1 naming: accepting the name a new slot was given keeps it whole ('+long+', '+long.length+' letters), a typed name is taken as typed'})()
