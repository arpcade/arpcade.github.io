(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),tap=k=>{G.press(k);G.release(k)},cv=document.getElementById('hi'),PX=104,PY=30;
const wheel=(gx,gy,up)=>{const r=cv.getBoundingClientRect();cv._w=0;cv.dispatchEvent(new WheelEvent('wheel',{deltaY:up?-100:100,clientX:r.left+gx/320*r.width,clientY:r.top+gy/240*r.height,bubbles:true,cancelable:true}))};
if(S.screen==='boot')G.enterPlay();const keep=G.capture();S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;if(S.playing){S.screen='play';tap('select')}
G.loadFactory(G.factory.findIndex(f=>f.name==='FULL CIRCLE'));S.user=false;S.pattern=ARP.arp.PATTERNS.findIndex(p=>p.id==='straight');S.rate=1;S.cx=4;S.gate=4;S.swing=3;S.chance=4;S.plen=2;S.life=3;
/* (Build 77) the wheel rolled up over an amount turns it up, rolled down turns it down: the play screen's COMPLEXITY first, then the seven that went the other way */
S.screen='play';S.mlv=0;await fr(2);wheel(160,120,true);if(S.cx!==5)bad.push('play screen: wheel up took COMPLEXITY from 4 to '+S.cx);S.cx=4;
for(const [pg,names] of [['PATTERN',['GATE','SWING','CHANCE','LENGTH','COMPLEXITY']],['DIRECTION',['LIFE','VARIATION']]]){S.screen='menu';S.menuIdx=M.findIndex(m=>m.k===pg);S.mlv=0;tap('a');await fr(2);
 for(const n of names){const cs=G.ctls(pg),c=cs.find(q=>q.n===n);if(!c){bad.push('set-up: no '+n+' on '+pg);continue}const b=c.box(),gx=PX+b[0]+b[2]/2,gy=PY+b[1]+b[3]*.7,v0=c.get();
  wheel(gx,gy,true);await fr(1);const v1=c.get();wheel(gx,gy,false);await fr(1);const v2=c.get();if(!(v1===v0+1&&v2===v0))bad.push(n+': wheel up, then down, went '+v0+', '+v1+', '+v2+' (up is one more, down is back)')}}
/* a list keeps its order: GROOVE as before (up = the one above) */
{S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='PATTERN');S.mlv=0;tap('a');await fr(2);const c=G.ctls('PATTERN').find(q=>q.n==='GROOVE'),b=c.box();S.pattern=3;S.user=false;wheel(PX+b[0]+b[2]/2,PY+b[1]+b[3]/2,true);await fr(1);if(c.get()>=3)bad.push('GROOVE (a list): wheel up no longer goes to the one before')}
S.editing=false;G.loadPatch(keep);S.screen='play';S.mlv=0;await fr(2);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE WHEEL: UP IS MORE (Build 77): rolled up over GATE, SWING, CHANCE, LENGTH, COMPLEXITY, LIFE and VARIATION the amount goes up, rolled down it comes back, as on the play screen, the dials, RANGE and the tempo; a list (GROOVE) keeps its order'})()
