(async()=>{const G=ARP.game,S=G.S,bad=[],fr=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const was=S.screen==='chords'||S.screen==='lib'?'play':S.screen,slot=S.slot,cur=S.cursor;
S.screen='chords';S.cursor=60;await fr();const h=ARP.hints().map(x=>x.s),all=h.join(' // ');
if(!/◀▶ KEY\b/.test(all))bad.push('◀▶ (the cursor) is not named');if(!/▲▼ TRANSPOSE\b/.test(all))bad.push('▲▼ is not named TRANSPOSE');
if(/▲▼ KEY\b/.test(all))bad.push('▲▼ is still called KEY');if(!/LB RB CHORD\b/.test(all))bad.push('LB RB (previous / next chord) are not named');
for(const s of h){if(s.length*6-1>304)bad.push('a line is wider than the screen: '+s);for(const ch of s)if(!ARP.gfx.GLYPH[ch])bad.push('no glyph for "'+ch+'"')}
/* the words must be true: ◀▶ moves the cursor a key, ▲▼ moves the whole chord a semitone, RB / LB step the chord */
const n0=S.slots[S.slot].slice();tap('right');if(S.cursor!==61)bad.push('▶ did not move the cursor a key');tap('left');
tap('up');const n1=S.slots[S.slot].slice();if(!(n1.length===n0.length&&n1.every((m,i)=>m===n0[i]+1)))bad.push('▲ did not move the whole chord up a semitone');tap('down');
if(S.slots[S.slot].some((m,i)=>m!==n0[i]))bad.push('▼ did not bring the chord back');
if(S.slots.length>1){const s0=S.slot;tap('r');if(S.slot===s0)bad.push('RB did not step to the next chord');tap('l');if(S.slot!==s0)bad.push('LB did not step back')}
S.slot=slot;S.cursor=cur;S.screen=was;await fr();
return (bad.length?'FAIL '+bad.join('; '):'ok')+' chord editor: the two bottom lines name ◀▶ KEY, ▲▼ TRANSPOSE and LB RB CHORD, and each does what it says'})()
