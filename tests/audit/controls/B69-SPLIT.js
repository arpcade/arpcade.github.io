(async()=>{const G=ARP.game,S=G.S,M=G.menu,R=ARP.arp,bad=[],P=ARP.gfx.Hi.prototype,ot=P.text,fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),tap=k=>{G.press(k);G.release(k)},idx=k=>M.findIndex(m=>m.k===k);if(S.screen==="boot")G.enterPlay();if(S.playing){S.screen="play";tap("select")}
/* (Build 69) PATTERN = WHEN NOTES PLAY, DIRECTION = WHICH NOTE NEXT: every control on exactly one of the two, and each page draws only its own */
const WHEN=['GROOVE','STEPS','RATE','GATE','SWING','POLYMETER','CHANCE','GHOSTS','COMPLEXITY'],LATER=['LENGTH','DYNAMICS'],WHICH=['DIRECTION','LIFE','VARIATION'];
const pn=G.ctls('PATTERN').map(c=>c.n),dn=G.ctls('DIRECTION').map(c=>c.n),all=pn.concat(dn);
for(const n of new Set(all))if(all.filter(q=>q===n).length!==1)bad.push(n+' is on '+all.filter(q=>q===n).length+' boxes');
for(const n of WHEN)if(!pn.includes(n))bad.push('PATTERN has no '+n);for(const n of pn)if(!WHEN.includes(n)&&!LATER.includes(n))bad.push('PATTERN holds '+n+', not a WHEN');
if(dn.join()!==WHICH.join())bad.push('DIRECTION holds '+dn.join(' · ')+' (want '+WHICH.join(' · ')+')');
let seen=[];P.text=function(s,x,y,o){seen.push(String(s));return ot.call(this,s,x,y,o)};const keep=[S.dir,S.dirSimple,S.drift,S.pattern];
try{const look=async(k,mlv)=>{S.screen='menu';S.menuIdx=idx(k);S.mlv=mlv;S.ctl=0;S.editing=false;S.pickList=null;seen=[];await fr(3);return seen.slice()};
 S.dir=R.DIRECTIONS.findIndex(d=>d.id==='turing');S.drift=3;S.pattern=0;
 for(const mlv of [0,1]){const p=await look('PATTERN',mlv),d=await look('DIRECTION',mlv);
  if(!p.includes('WHEN NOTES PLAY'))bad.push('PATTERN does not say WHEN NOTES PLAY');if(!d.includes('WHICH NOTE NEXT'))bad.push('DIRECTION does not say WHICH NOTE NEXT');
  for(const s of ['TURING','VARIATION','LIFE 3','WHICH NOTE NEXT'])if(p.includes(s))bad.push('PATTERN draws '+s);
  for(const s of ['RATE','GATE','SWING','METER','CHANCE','GHOSTS','COMPLEXITY','WHEN NOTES PLAY',R.PATTERNS[0].name])if(d.includes(s))bad.push('DIRECTION draws '+s);
  if(!d.includes('TURING')||!d.includes('LIFE 3')||!d.includes('VARIATION'))bad.push('DIRECTION does not draw its machine, LIFE and VARIATION');   /* (Build 72, approved: DRIFT is LIFE) */
  for(const s of ['RATE','GATE','SWING','METER','CHANCE','GHOSTS','COMPLEXITY',R.PATTERNS[0].name])if(!p.includes(s))bad.push('PATTERN does not draw '+s)}
 /* X: the whole list of 40 belongs to DIRECTION */
 await look('PATTERN',1);tap('x');if(S.pickList)bad.push('X on PATTERN opened the list of directions');S.pickList=null;
 await look('DIRECTION',1);tap('x');if(!S.pickList)bad.push('X on DIRECTION did not open the whole list');tap('b');
 /* THE RECIPE files each line under the page that now holds it */
 for(let i=0;i<G.factory.length;i++)for(const [pg,txt] of G.recipeLines(i)){if(/^METER |^GHOSTS /.test(txt)&&pg!=='PATTERN')bad.push(G.factory[i].name+': "'+txt+'" under '+pg);if(/VARIATION \d|^DRIFT \d|^LOCKED$/.test(txt)&&pg!=='DIRECTION')bad.push(G.factory[i].name+': "'+txt+'" under '+pg);if(txt==='NO MACHINE')bad.push(G.factory[i].name+': a NO MACHINE line')}
}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{P.text=ot;[S.dir,S.dirSimple,S.drift,S.pattern]=keep;S.pickList=null;S.mlv=0;S.screen='play'}
return (bad.length?'FAIL '+bad.slice(0,8).join('; '):'ok')+' PATTERN · DIRECTION (Build 69): every control on exactly one page — PATTERN the WHEN (groove, its steps (Build 72), rate, gate, swing, meter, chance, ghosts, complexity), DIRECTION the WHICH (the 40, DRIFT, VARIATION); each page says its rule and draws nothing of the other; X LIST and THE RECIPE follow'})()
