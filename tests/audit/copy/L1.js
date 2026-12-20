(async()=>{const G=ARP.game,S=G.S,arc=ARP.arcade,P=ARP.gfx.Hi.prototype,ot=P.text,seen=new Set(),bad=[],w=ms=>new Promise(r=>setTimeout(r,ms));
if(S.screen==='boot')G.enterPlay();S.screen='play';S.mlv=0;
const keep={notes:S.notes.slice(),src:S.src,octs:S.octs.slice(),dir:S.dir,ghost:S.ghost,poly:S.poly,armed:arc.armed.slice(),playing:S.playing};
P.text=function(s,x,y,o){seen.add(String(s));return ot.call(this,s,x,y,o)};
try{S.notes=[60];S.src=1;S.octs=[0,null,null];S.dir=0;S.ghost=0;S.poly=0;arc.armed=[0,0,1,1,1,1,0,0];
G.press('start');G.release('start');S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;G.press('a');G.release('a');
for(let i=0;i<80&&arc.pool!==1;i++)await w(100);await w(250);
const L=[...seen].filter(s=>/\b\d+ NOTES?\b/.test(s));   /* (the worth line is now written in parts: '4 BUTTONS ×0.5', 'COMPLEXITY 1 ×1', '1 NOTE') */
if(arc.pool!==1)bad.push('the one-note sound never reached the chart (pool '+arc.pool+')');
if(L.some(s=>/\b1 NOTES\b/.test(s)))bad.push('drawn "'+L.find(s=>/\b1 NOTES\b/.test(s))+'"');
if(arc.pool===1&&!L.some(s=>/(^|· )1 NOTE$/.test(s)))bad.push('"· 1 NOTE" was not drawn ('+L.join(' | ')+')')}
finally{P.text=ot;if(S.screen==='arcade'){G.press('start');G.release('start')}S.notes=keep.notes;S.src=keep.src;S.octs=keep.octs;S.dir=keep.dir;S.ghost=keep.ghost;S.poly=keep.poly;arc.armed=keep.armed;
if(S.playing!==keep.playing){S.screen='play';G.press('select');G.release('select')}S.mlv=0;S.screen='play'}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE: a sound with one note reads "1 NOTE", never "1 NOTES"'})()
