(async()=>{try{const G=ARP.game,S=G.S,T=ARP.theory,au=G.au,bad=[],J=JSON.stringify,tap=k=>{G.press(k);G.release(k)};if(S.screen==='boot')G.enterPlay();if(S.playing)tap('select');const keep=G.capture(),ke=Object.assign({},au.evo),kx=S.exportBars,kn=S.presetName,ks=S.screen,km=[S.menuIdx,S.mlv,S.ctl,S.editing],kw=Object.assign({},au.wets);
for(const id in au.wets)au.setWet(id,0);for(const u in au.evo)au.setEvo(u,0);
const ex=G.ctls('EXPORT').find(c=>c.n==='BARS'),bars=()=>+(/_(\d+)bars?$/.exec(G.exportName())||[])[1],offered=()=>{const o=[];for(let i=0;i<ex.count();i++)if(!ex.skip(i)){S.exportBars=i;o.push(bars())}return J(o)};
const blues=(o)=>{Object.assign(S,{presetName:'',engine:1,key:9,mode:0,src:0,notes:[],line:'',plen:1,bass:0,drums:0,lab:-1,dir:ARP.arp.dirIndex('up'),pattern:0,rate:1,cx:4,life:0,evo:0,take:1,chance:0,ghost:0,poly:0,swing:0,pedal:0,user:false,ustep:null,was:0,octs:[0,null,null],octLock:[null,null,null]},o||{});S.progIdx=T.progIndex(0,'12-BAR BLUES');const p=T.progsFor(0)[S.progIdx];S.slots=T.buildProgression(9,p);S.orders=S.slots.map(()=>[]);S.progSig=J(S.slots);S.cbars=p.bars.slice();S.prog=1;S.auto=true;S.slot=0};

/* (Build 78, Zac 12-25: "offer the chords' own round") 12-BAR BLUES in A with AUTO on: BARS offers 1, 2, 4, 8, 16 and then ROUND, twelve bars */
blues();{const o=offered();if(o!=='[1,2,4,8,16,12]')bad.push('12-BAR BLUES, AUTO on: BARS offers '+o+' (want 1,2,4,8,16 and ROUND 12)')}
/* the ROUND file: twelve bars, each bar on its chord of the form, from the top to the form's end */
if(ex.count()>5&&!ex.skip(5)){S.exportBars=5;S.slot=0;const want=[0,0,0,0,1,1,2,2,3,4,5,6],r=await ARP.testsApi.renderLoop(),bs=r.secs/12,pc=m=>((m%12)+12)%12,wrong=[];if(bars()!==12)bad.push('the ROUND file is '+bars()+' bars (want twelve)');
 for(const q of r.notes){const b=Math.floor((q.t+1e-6)/bs);if(b<0||b>11)continue;const ch=S.slots[want[b]].map(pc);if(!ch.includes(pc(q.m))&&wrong.length<3)wrong.push('bar '+(b+1)+' plays '+q.m)}if(wrong.length)bad.push('the ROUND file leaves the form: '+wrong.join(', '));
 const last=r.notes.filter(q=>q.t>=11*bs).map(q=>pc(q.m)),e7=S.slots[6].map(pc);if(!last.length||!last.every(m=>e7.includes(m)))bad.push('the ROUND file does not close on the form\'s last chord')}
/* LENGTH 4 with it: still twelve bars, three whole phrases; LENGTH 8: their common length is 24, past the 16 of the longest file, so no ROUND */
blues({plen:4});{const o=offered();if(o!=='[4,8,16,12]')bad.push('12-BAR BLUES, LENGTH 4: BARS offers '+o+' (want 4,8,16,12)')}
blues({plen:8});{const o=offered();if(o!=='[8,16]')bad.push('12-BAR BLUES, LENGTH 8: BARS offers '+o+' (want 8,16: a 24 bar ROUND is too long)')}
/* chords of 1, 3 and 2 bars: ROUND is 6, with LENGTH 4 it is 12 · four one-bar chords: ROUND would be BARS 4, the same file, so it is passed over · AUTO off: no ROUND */
const own=(cb,o)=>{blues(o);S.progIdx=-1;S.progSig='';S.slots=[[48,52,55],[50,53,57],[52,55,59],[53,57,60]].slice(0,cb.length);S.orders=S.slots.map(()=>[]);S.cbars=cb.slice();S.auto=true};
own([1,3,2]);{const o=offered();if(o!=='[1,2,4,8,16,6]')bad.push('chords of 1, 3, 2 bars: BARS offers '+o+' (want ROUND 6)')}
own([1,3,2],{plen:4});{const o=offered();if(o!=='[4,8,16,12]')bad.push('chords of 1, 3, 2 bars, LENGTH 4: BARS offers '+o+' (want ROUND 12)')}
own([1,1,1,1]);{const o=offered();if(o!=='[1,2,4,8,16]')bad.push('four one-bar chords: BARS offers '+o+' (ROUND is BARS 4: want it passed over)')}
blues();S.auto=false;{const o=offered();if(o!=='[1,2,4,8,16]')bad.push('AUTO off: BARS offers '+o)}
/* by the arrows: right from 16 is ROUND, the next right goes round to 1; held, it stops on ROUND. Chosen, it stays chosen: with AUTO off the file is 16 bars, back on it is ROUND again */
blues();S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='EXPORT');S.mlv=1;S.editing=false;S.ctl=G.ctls('EXPORT').findIndex(c=>c.n==='BARS');tap('a');
{S.exportBars=4;tap('right');const a=[S.exportBars,bars()];tap('right');const b=[S.exportBars,bars()];if(J(a)!=='[5,12]'||J(b)!=='[0,1]')bad.push('RIGHT from 16: '+J(a)+' then '+J(b)+' (want ROUND, 12 bars, then 1)')}
{S.exportBars=3;const o=[];for(let i=0;i<4;i++){G.press('right',true);o.push(S.exportBars)}G.release('right');if(J(o)!=='[4,5,5,5]')bad.push('RIGHT held from 8: '+J(o)+' (want 16, ROUND, and stop)')}
{S.exportBars=5;tap('left');if(S.exportBars!==4)bad.push('LEFT from ROUND went to '+S.exportBars+' (want 16)')}
tap('b');S.editing=false;
{S.exportBars=5;S.auto=false;const a=bars();S.auto=true;const b=bars();if(a!==16||b!==12||S.exportBars!==5)bad.push('ROUND chosen, AUTO off then on: '+a+' then '+b+' bars (want 16, then ROUND 12 again)')}
/* the file of the round is named by the key, as a file of several chords is */
{S.exportBars=5;const t=G.exportName().split('_')[2];if(t!=='A')bad.push('the ROUND file is named '+t+' (want the key, A)')}
G.loadPatch(keep);for(const id in kw)au.setWet(id,kw[id]);for(const u in ke)au.setEvo(u,ke[u]);S.exportBars=kx;S.presetName=kn;[S.menuIdx,S.mlv,S.ctl,S.editing]=km;S.screen=ks==='boot'?'play':ks;S.toast='';S.toastUntil=0;
return (bad.length?'FAIL '+bad.join('; '):'ok')+' EXPORT BARS with AUTO on (Build 78): after 16 comes ROUND, the chords once round at their BARS PER CHORD (12-BAR BLUES as twelve bars, from the top of the form to its end), with LENGTH their common length; past 16 bars, the same file as another length, or AUTO off: passed over'}catch(e){return 'FAIL B78-EXPORTROUND the check itself broke: '+(e&&e.stack||e)}})()
