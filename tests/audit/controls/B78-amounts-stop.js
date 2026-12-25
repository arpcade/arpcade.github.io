(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],seen=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const keep=G.capture(),t0=[S.toast,S.toastUntil];S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;if(S.playing){S.screen='play';tap('select')}
try{G.loadFactory(G.factory.findIndex(f=>f.name==='FULL CIRCLE'));S.user=false;S.pattern=ARP.arp.PATTERNS.findIndex(p=>p.id==='straight');S.rate=1;S.cx=4;S.gate=4;S.swing=3;S.chance=4;
 const page=async pg=>{S.screen='menu';S.menuIdx=M.findIndex(m=>m.k===pg);S.mlv=0;S.editing=false;tap('a');await fr(2)};
 /* (Build 78, Zac 12-25) GATE, SWING and CHANCE are amounts: one press past an end stays there and says so, as LIFE, LENGTH and COMPLEXITY do */
 await page('PATTERN');
 for(const [n,key,top,lo,hi] of [['GATE','gate',10,'SHORTEST','LONGEST'],['SWING','swing',7,'LOWEST','HIGHEST'],['CHANCE','chance',10,'LOWEST','HIGHEST']]){const cs=G.ctls('PATTERN'),i=cs.findIndex(q=>q.n===n);if(i<0){bad.push('set-up: no '+n);continue}
  for(const [v,k,w] of [[0,'left',lo],[top,'right',hi]]){S[key]=v;S.ctl=i;S.editing=false;S.toast='';S.toastUntil=0;tap('a');await fr(1);tap(k);await fr(1);const got=S[key],said=S.toast;tap('b');await fr(1);seen.push(n+' '+v+' '+k+' → '+got+' '+said);
   if(got!==v)bad.push(n+' at '+v+': one press '+k+' went to '+got+' (it stays at its end)');else if(said!==w)bad.push(n+' at '+v+': one press '+k+' said "'+said+'" ('+w+' is right)')}
  S[key]=0;S.ctl=i;S.editing=false;tap('a');await fr(1);tap('right');await fr(1);const one=S[key];tap('b');await fr(1);if(!(one>0))bad.push(n+' at its lowest: one press right did not turn it up (got '+one+')')}
 /* a list of kinds still goes round: DIRECTION from the first entry, one press left, is the last */
 await page('DIRECTION');{const cs=G.ctls('DIRECTION'),i=cs.findIndex(q=>q.n==='DIRECTION');S.dir=0;S.dirSimple=0;S.ctl=i;S.editing=false;tap('a');await fr(1);tap('left');await fr(1);const d=S.dir;tap('b');await fr(1);if(d!==ARP.arp.DIRECTIONS.length-1)bad.push('DIRECTION (a list) from the first, one press left, went to '+d+' (the last is '+(ARP.arp.DIRECTIONS.length-1)+')')}
}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{S.editing=false;G.loadPatch(keep);[S.toast,S.toastUntil]=t0;S.screen='play';S.mlv=0;await fr(2)}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' GATE, SWING AND CHANCE STOP AT THEIR ENDS (Build 78): one press past the shortest or longest GATE, the lowest or highest SWING and CHANCE stays there and says so (SHORTEST, LONGEST, LOWEST, HIGHEST), as LIFE, LENGTH and COMPLEXITY do; a list of kinds (DIRECTION) still goes round · '+seen.join(' · ')})()
