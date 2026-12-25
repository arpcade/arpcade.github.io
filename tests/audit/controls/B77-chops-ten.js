(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const keep=G.capture();S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;
/* SOUND on a sampled LEAD sound (the first one that has CHOPS), CHOPS turned all the way up */
S.engine=2;S.lab=-1;S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='SOUND');S.mlv=0;tap('a');const P=ARP.gfx.Hi.prototype,ot=P.text,orc=P.rect;let k=-1,has=false;P.text=function(s,...a){if(String(s)==='CHOPS')has=true;return ot.call(this,s,...a)};for(let i=0;i<33&&!has;i++){S.sound[2]=k=i;await fr(2)}P.text=ot;
if(!has)return 'FAIL set-up: no LEAD sound shows CHOPS';S.shape[2][k]=[5,5,5,5,5,5,5,0,0,10];await fr(3);
/* (Build 77) the value 10 stands clear of its scale: the last tick used to touch it, and the two read as 110 */
let val=null;const ticks=[];P.text=function(s,x,y,o){if(String(s)==='10'&&o&&o.align==='r'&&o.sc===.6)val={l:x-this.textW('10',.6)-.2,y};return ot.call(this,s,x,y,o)};P.rect=function(x,y,w,h,...a){if(Math.abs(w-.8)<1e-6&&h<4)ticks.push({r:x+w,y:y+h/2});return orc.call(this,x,y,w,h,...a)};await fr(3);P.text=ot;P.rect=orc;
if(!val)bad.push('set-up: CHOPS does not read 10');else{const row=ticks.filter(t=>Math.abs(t.y-(val.y+1.6))<3),last=Math.max(...row.map(t=>t.r));if(row.length<11)bad.push('set-up: the scale of eleven ticks was not found ('+row.length+')');else if(!(val.l-last>=1.5))bad.push('the last tick of the scale ends '+(val.l-last).toFixed(1)+' from the 10 (it reads as 110)')}
S.editing=false;G.loadPatch(keep);S.screen='play';S.mlv=0;await fr(2);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' CHOPS AT 10 READS AS 10 (Build 77): on a sampled LEAD sound the scale of eleven ticks ends clear of the two-digit value beside it'})()
