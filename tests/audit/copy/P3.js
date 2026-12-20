(async()=>{const G=ARP.game,S=G.S,P=ARP.gfx.Hi.prototype,ot=P.text,bad=[],seen=new Set(),fr=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const keep=[S.screen,S.mlv,S.menuIdx,S.cx,S.bank,S.saveSel,S.presetName],KEY='arpcade.saves.v1',raw=localStorage.getItem(KEY),sv=G.saves(),I=98,was=sv[I];
/* THE RECIPE: every preset's lines */
for(let i=0;i<G.factory.length;i++)for(const l of G.recipeLines(i))if(/\bCX \d/.test(l[1]))bad.push(G.factory[i].name+' recipe: "'+l[1]+'"');
/* everything drawn on the play screen at every level, and a USER card (slot 99 is saved for the check when it is empty, then emptied again) */
P.text=function(s,x,y,o){seen.add(String(s));return ot.call(this,s,x,y,o)};
try{S.screen='play';S.mlv=0;for(let c=1;c<=8;c++){S.cx=c;await fr()}S.cx=4;
S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='SAVES');S.mlv=0;await fr();tap('a');S.bank=0;S.ctl=G.ctls('SAVES').findIndex(c=>c.k==='saves');S.saveSel=I;await fr();
if(!was){tap('a');if(S.naming)tap('b');await fr()}
const lv=sv[I]&&sv[I].info&&sv[I].info.level;if(!lv)bad.push('slot 99 could not be saved for the check');else if(!/^CX[1-8]\b/.test(lv))bad.push('a USER card reads "'+lv+'"');await fr()}
finally{P.text=ot;S.naming=null;if(!was){sv[I]=null;if(raw===null)localStorage.removeItem(KEY);else localStorage.setItem(KEY,raw)}S.screen=keep[0];S.mlv=keep[1];S.menuIdx=keep[2];S.cx=keep[3];S.bank=keep[4];S.saveSel=keep[5];S.presetName=keep[6];S.saveMsgUntil=0}
for(const s of seen)if(/\bCX \d/.test(s))bad.push('drawn "'+s+'"');
if(!seen.has('CX8 · SUPERNOVA'))bad.push('the play screen no longer writes CX8 · SUPERNOVA');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' complexity, where it is abbreviated, is always CX and its number with no space between (CX3): the play screen, the cards and THE RECIPE'})()
