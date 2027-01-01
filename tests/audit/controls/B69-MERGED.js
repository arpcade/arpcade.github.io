(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],P=ARP.gfx.Hi.prototype,ot=P.text,fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)},idx=k=>M.findIndex(m=>m.k===k),cv=document.getElementById("hi"),pt=(gx,gy)=>{const r=cv.getBoundingClientRect();return {clientX:r.left+gx/320*r.width,clientY:r.top+gy/240*r.height}},tapAt=(gx,gy,type)=>{const o=Object.assign({pointerId:7,pointerType:type||"touch",isPrimary:true,bubbles:true,cancelable:true,button:0,buttons:1},pt(gx,gy));cv.dispatchEvent(new PointerEvent("pointerdown",o));dispatchEvent(new PointerEvent("pointerup",Object.assign({},o,{buttons:0})))},hint=async()=>{S.toastUntil=0;await fr(3);const h=ARP.hints();return h.length?h[h.length-1]:{s:"",cut:0}},PX=104,PY=30;if(S.screen==="boot")G.enterPlay();if(S.playing){S.screen="play";tap("select")}
/* (Build 69) NOTES · CHANGES is ONE page: two titles on top, the one chosen is what the arp plays and its window is the only one drawn */
const keep=G.capture(),kn=S.notes.slice(),ks=S.src;let seen=[];P.text=function(s,x,y,o){seen.push(String(s));if(typeof tc!=='undefined')tc.push([String(s),y,(o&&o.c||[]).join()]);return ot.call(this,s,x,y,o)};
const EMB=ARP.gfx.EMBER.join(),oc=P.clear,of=P.frame;let tc=[],fx=[];P.clear=function(){tc=[];fx=[];return oc.apply(this,arguments)};P.frame=function(x,y,w,h){fx.push([x,y,w,h]);return of.apply(this,arguments)};const look=async()=>{seen=[];await fr(3);return seen.slice()},NOTESW=t=>t.includes('CLEAR')&&t.some(s=>/^C\d$/.test(s)),CHANGESW=t=>t.includes('PROGRESSION')&&t.includes('BARS PER CHORD');
try{
if(M.some(m=>m.k==='NOTES'))bad.push('NOTES is still a row of its own');const ci=idx('CHORDS');if(ci<0)bad.push('no NOTES · CHANGES row');
S.notes=[60,64,67];S.src=0;S.screen='menu';S.menuIdx=ci;S.mlv=0;tap('a');if(S.mlv!==1||S.ctl!==0)bad.push('A did not open the page on its titles');
let t=await look();if(!t.includes('NOTES')||!t.includes('CHANGES'))bad.push('the two titles are not drawn');if(!CHANGESW(t)||NOTESW(t))bad.push('CHANGES chosen: the window is not key / progression alone');
await fr(3);{const t=tc.find(q=>q[0]==='CHANGES'&&q[1]<PY+8),n=tc.find(q=>q[0]==='NOTES'&&q[1]<PY+8);if(!t||t[2]!==EMB||!n||n[2]===EMB)bad.push('in focus, the chosen title is not the orange one ('+(t&&t[2])+' / '+(n&&n[2])+')');if(fx.some(f=>f[1]<PY+10&&f[1]+f[3]>PY-3&&f[3]<20))bad.push('a frame is drawn round the titles (they stay titles)')}let h=await hint();if(!/NOTES/.test(h.s)||!/CHANGES/.test(h.s))bad.push('the titles\' line does not say NOTES · CHANGES ("'+h.s+'")');
tap('left');if(S.src!==1||S.mlv!==1||S.ctl!==0)bad.push('◀ on the titles did not choose NOTES (src '+S.src+')');t=await look();if(!NOTESW(t)||CHANGESW(t))bad.push('NOTES chosen: the window is not the keyboard alone');
tap('left');if(S.mlv!==0)bad.push('◀ from NOTES did not go back to the list');S.mlv=1;S.ctl=0;
tap('right');if(S.src!==0)bad.push('▶ on the titles did not choose CHANGES');tap('right');if(S.src!==0||S.mlv!==1)bad.push('▶ past CHANGES moved on');
tap('a');if(!S.editing)bad.push('A did not grab the titles');tap('left');if(S.src!==1)bad.push('grabbed, ◀ did not choose NOTES');tap('b');if(S.src!==0||S.editing)bad.push('B did not put CHANGES back');
/* a finger or the mouse on a title chooses it */
await fr(2);tapAt(PX+57,PY+5);if(S.src!==1)bad.push('a touch on NOTES did not choose it');await fr(2);tapAt(PX+142,PY+5,'mouse');if(S.src!==0)bad.push('a click on CHANGES did not choose it');
/* in the NOTES window: darkening the last key and CLEAR keep NOTES chosen (the window never flips under you) */
S.src=1;S.notes=[60];S.ctl=G.ctls('NOTES').findIndex(c=>c.k==='keys');S.ncur=0;tap('a');tap('a');tap('b');if(S.notes.length||S.src!==1)bad.push('darkening the last key flipped the source to CHANGES');
S.notes=[60,64];S.ctl=G.ctls('NOTES').findIndex(c=>c.n==='CLEAR');tap('a');if(S.notes.length||S.src!==1||S.mlv!==1)bad.push('CLEAR left NOTES (src '+S.src+')');
/* nothing lit: choosing NOTES lights the tones of the chord sounding now; clearing them all says LIGHT SOME NOTES */
S.src=0;S.notes=[];S.slots=[[57,60,64]];S.orders=[[]];S.slot=0;S.ctl=0;S.editing=false;tap('left');if(S.src!==1||S.notes.join()!=='69,72,76')bad.push('choosing NOTES with nothing lit lit '+S.notes.join()+' (want the chord sounding: 69,72,76)');
S.toastUntil=0;S.ctl=G.ctls('NOTES').findIndex(c=>c.n==='CLEAR');tap('a');if(S.notes.length||S.src!==1||!(performance.now()/1000<S.toastUntil&&S.toast==='LIGHT SOME NOTES'))bad.push('CLEAR did not empty NOTES and say LIGHT SOME NOTES');
/* the bumpers belong to the CHANGES window (key, scale); on NOTES they rest */
{const k0=S.key,r0=S.ncRoot;S.ctl=0;tap('l');if(S.key!==k0||S.ncRoot!==r0)bad.push('LB on the NOTES window changed the key');S.src=0;S.ctl=G.ctls('CHORDS').findIndex(c=>c.n==='KEY');tap('r');if((G.ctls('CHORDS')[S.ctl]||{}).n!=='MODE'||S.key!==k0)bad.push('RB on CHANGES did not go right from KEY to MODE, or changed the key (Build 80)');S.key=k0}
/* what plays: NOTES with nothing lit rests; lit, only its notes; CHANGES, the chords */
const on=G.au.note,heard=[];G.au.note=function(tm,m){heard.push(m);return on.apply(this,arguments)};
const play=async ms=>{heard.length=0;S.screen='play';tap('select');await w(ms);tap('select');S.screen='menu';return [...new Set(heard.map(m=>m%12))]};
const k2={pattern:S.pattern,dir:S.dir,cx:S.cx,octs:S.octs.slice(),bpm:S.bpm,chance:S.chance,ghost:S.ghost,poly:S.poly};S.pattern=0;S.dir=0;S.cx=1;S.chance=0;S.ghost=0;S.poly=0;S.octs=[0,null,null];S.bpm=200;G.au.setTempo(200);
S.src=1;S.notes=[];let pc=await play(900);if(pc.length)bad.push('NOTES with nothing lit still played ('+pc+')');
S.notes=[61,66];pc=await play(1200);if(!pc.length||pc.some(c=>c!==1&&c!==6))bad.push('NOTES lit C♯ F♯ played '+pc);
S.src=0;S.slots=[[57,60,64]];S.orders=[[]];S.slot=0;S.auto=false;pc=await play(1200);if(!pc.length||pc.some(c=>![9,0,4].includes(c)))bad.push('CHANGES (Am) played '+pc);
G.au.note=on;Object.assign(S,k2);G.au.setTempo(S.bpm);
}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{P.text=ot;P.clear=oc;P.frame=of;if(S.playing){S.screen='play';tap('select')}G.loadPatch(keep);S.notes=kn;S.src=ks;S.editing=false;S.mlv=0;S.screen='play'}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' NOTES · CHANGES (Build 69): one row, two titles; ◀▶ or a touch on a title chooses it, and the chosen one is the window shown and what the arp plays (never both); the titles in focus wear no frame (the chosen one orange); NOTES with nothing lit takes the chord sounding, stays chosen when cleared and then rests; the bumpers change no note (Build 80: they walk left and right)'})()
