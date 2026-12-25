(async()=>{const G=ARP.game,S=G.S,M=G.menu,N=ARP.native,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const keep=G.capture();S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;
const words=async()=>{const P=ARP.gfx.Hi.prototype,ot=P.text,seen=[];P.text=function(s,...a){seen.push(String(s));return ot.call(this,s,...a)};await fr(3);P.text=ot;return seen};
/* an app's controller, named by the app (as the Android and iOS shells do), in hand on BUTTONS */
N.pad('right','AIR X Controller');N.axes(0,0,0,0);await fr(2);S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='BUTTONS');S.mlv=0;tap('a');await fr(3);
/* (Build 77) the line under the layout box names it, not NATIVE */
const w1=await words();if(!w1.includes('AIR X CONTROLLER'))bad.push('BUTTONS does not name the app\'s controller (AIR X CONTROLLER)');if(w1.includes('NATIVE'))bad.push('BUTTONS names the app\'s controller NATIVE');
/* and once the app says the controller has left, no controller is in hand */
G.padView(false);await fr(3);const w2=await words();if(w2.includes('AIR X CONTROLLER')||w2.includes('NATIVE'))bad.push('BUTTONS still names a controller after it has left');
N.pad('','');N.reset();G.loadPatch(keep);S.screen='play';S.mlv=0;await fr(2);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' BUTTONS NAMES THE APP\'S CONTROLLER (Build 77): in the apps the line under the layout box reads the name the app gave (AIR X CONTROLLER), not NATIVE, and nothing once the app says the controller has left'})()
