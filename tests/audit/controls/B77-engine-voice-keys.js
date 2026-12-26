(async()=>{ARP.keyNames(false);/* (Build 79) the letters: a computer shows its keys */const G=ARP.game,S=G.S,M=G.menu,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const keep=G.capture();S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;
/* (Build 77) ENGINE with the cursor in the list of 33 sounds: the page itself says which bumpers set MONO and POLY (each half of the box wears its key), since the arrows reach that row only past the last sound */
for(const e of [1,2]){S.engine=e;S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='ENGINE');S.mlv=0;tap('a');S.ctl=G.ctls('ENGINE').findIndex(c=>c.n==='SOUND');await fr(3);
 const P=ARP.gfx.Hi.prototype,ot=P.text,seen=[];P.text=function(s,x,y,...a){seen.push({s:String(s),x,y});return ot.call(this,s,x,y,...a)};await fr(3);P.text=ot;
 const at=s=>seen.find(q=>q.s===s),mo=at('MONO'),po=at('POLY'),rb=at('RB'),rt=at('RT'),en=['BASS','BEDS','LEAD'][e];
 if(!mo||!po){bad.push(en+': set-up: MONO | POLY is not drawn');continue}
 if(!rb||!(Math.abs(rb.y-mo.y)<3&&rb.x<mo.x&&rb.x>mo.x-32))bad.push(en+': no RB key on the MONO half');if(!rt||!(Math.abs(rt.y-po.y)<3&&rt.x<po.x&&rt.x>mo.x))bad.push(en+': no RT key on the POLY half');
 /* and they do what they say, from the list */
 const v=()=>S.mono[S.engine][S.sound[S.engine]];tap('r');await fr(2);if(v()!==1)bad.push(en+': RB did not set MONO from the list');tap('r2');await fr(2);if(v()!==0)bad.push(en+': RT did not set POLY from the list')}
G.loadPatch(keep);S.screen='play';S.mlv=0;await fr(2);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' ENGINE NAMES ITS BUMPERS (Build 77): the MONO half wears RB and the POLY half RT, the keys that pick them from anywhere on the page (the arrows reach the row only past the last of 33 sounds), and both do so from the list'})()
