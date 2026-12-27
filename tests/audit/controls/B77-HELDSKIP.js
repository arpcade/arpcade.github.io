(async()=>{try{const G=ARP.game,S=G.S,bad=[],J=JSON.stringify,tap=k=>{G.press(k);G.release(k)},keep=G.capture(),kx=S.exportBars,ks=S.screen,km=[S.menuIdx,S.mlv,S.ctl],kc={ownChords:S.ownChords?J(S.ownChords):null,progSig:S.progSig,slot:S.slot};if(S.screen==='boot')G.enterPlay();
const grab=(k,n)=>{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k===k);S.mlv=1;S.editing=false;S.ctl=G.ctls(k).findIndex(c=>c.n===n);tap('a');return S.editing},held=(k,n,get)=>{const o=[];for(let i=0;i<n;i++){G.press(k,true);o.push(get())}G.release(k);return o};
/* EXPORT BARS with LENGTH 4 (1 and 2 bars are passed over): a held arrow stops at the end of what is offered */
S.line='';S.plen=4;S.exportBars=2;if(!grab('EXPORT','BARS'))bad.push('could not grab EXPORT BARS');
{const o=held('left',6,()=>S.exportBars);if(J(o)!=='[2,2,2,2,2,2]')bad.push('EXPORT BARS, LENGTH 4, held LEFT from 4 BARS: '+o.map(i=>[1,2,4,8,16][i]).join(', ')+' (it must stay on 4)')}
{const o=held('right',5,()=>S.exportBars);if(J(o)!=='[3,4,4,4,4]')bad.push('EXPORT BARS held RIGHT from 4: '+o.map(i=>[1,2,4,8,16][i]).join(', ')+' (want 8, 16, 16 ...)')}
{const o=held('left',5,()=>S.exportBars);if(J(o)!=='[3,2,2,2,2]')bad.push('EXPORT BARS held LEFT from 16: '+o.map(i=>[1,2,4,8,16][i]).join(', ')+' (want 8, 4, 4 ...)')}
/* a single press still goes round, as every chooser does */
S.exportBars=2;tap('left');if(S.exportBars!==4)bad.push('a single LEFT from 4 BARS no longer goes round to 16 (index '+S.exportBars+')');tap('right');if(S.exportBars!==2)bad.push('a single RIGHT from 16 no longer goes round to 4');tap('b');S.editing=false;
/* (Build 80: ▲▼ turn BASS and BASS MOVES, ◀▶ walk along the row) BASS MOVES with one chord (CHORDS, its first value, is passed over) */
S.engine=2;S.src=0;S.progIdx=-1;S.progSig='';S.slots=[[57,60,64]];S.orders=[[]];S.slot=0;S.bass=1;S.bmv=2;if(!grab('RANGE','BASS MOVES'))bad.push('could not grab BASS MOVES');
{const o=held('down',6,()=>S.bmv);if(J(o)!=='[1,1,1,1,1,1]')bad.push('BASS MOVES with one chord, held DOWN from the third value: '+o.join(',')+' (want 1,1,1 ...: it stops at the first one offered)')}
{const o=held('up',7,()=>S.bmv);if(J(o)!=='[2,3,4,5,5,5,5]')bad.push('BASS MOVES held UP: '+o.join(','))}tap('b');S.editing=false;
G.loadPatch(keep);S.exportBars=kx;S.ownChords=kc.ownChords?JSON.parse(kc.ownChords):null;S.progSig=kc.progSig;S.slot=Math.min(kc.slot,S.slots.length-1);[S.menuIdx,S.mlv,S.ctl]=km;S.toast='';S.toastUntil=0;S.screen=ks==='boot'?'play':ks;
return (bad.length?'FAIL '+bad.join('; '):'ok')+' a held arrow on a chooser whose first values are passed over (Build 77): EXPORT BARS and BASS MOVES stop at the last value offered and never go round and round; a single press still goes round'}catch(e){return 'FAIL B77-HELDSKIP the check itself broke: '+(e&&e.stack||e)}})()
