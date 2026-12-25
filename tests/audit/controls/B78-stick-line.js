(async()=>{const G=ARP.game,S=G.S,M=G.menu,N=ARP.native,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)});
if(S.screen==='boot')G.enterPlay();const keep=[S.fxCat,S.ctl,S.screen,S.menuIdx,S.mlv,S.editing];S.naming=null;S.pickList=null;S.recipe=false;
/* (Build 78, Zac 12-25) the line under the punches names only what the device has: with no controller (a phone, a keyboard) it is empty; a controller with two sticks keeps its words */
const words=async()=>{const P=ARP.gfx.Hi.prototype,ot=P.text,seen=[];P.text=function(s,...a){seen.push(String(s));return ot.call(this,s,...a)};await fr(3);P.text=ot;return seen},stk=w=>w.filter(x=>/STICK/.test(x));
try{S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='EFFECTS');S.mlv=1;S.editing=false;S.fxCat=0;S.ctl=1;
 const w0=await words();if(stk(w0).length)bad.push('with no controller the page says '+stk(w0).join(' / '));
 N.pad('right','AIR X Controller');N.axes(0,0,0,0);await fr(3);const w1=await words();if(!w1.includes('R STICK · SWIRL   STICKS · SHAPE PUNCH'))bad.push('a controller with two sticks lost its line ('+(stk(w1).join(' / ')||'none')+')');
}catch(e){bad.push('threw '+String(e&&e.message||e).slice(0,160))}finally{N.pad('','');G.padView(false);N.reset();[S.fxCat,S.ctl,S.screen,S.menuIdx,S.mlv,S.editing]=keep;await fr(2)}
return (bad.length?'FAIL ':'ok ')+'B78 the line under the punches names sticks only where there are sticks'+(bad.length?' — '+bad.join(' · '):'')})()
