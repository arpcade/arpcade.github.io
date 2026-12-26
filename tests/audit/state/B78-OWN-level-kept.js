(async()=>{const G=ARP.game,S=G.S,F=G.factory,bad=[],J=JSON.stringify,FK='arpcade.factory.edits.v1',TK='arpcade.test.edits.v1';
if(!ARP.owner)return 'ok B78-OWN level kept: the owner\'s build only (the FACTORY and TEST edits live there alone)';
if(S.screen==='boot')G.enterPlay();if(S.playing){G.press('select');G.release('select')}
const keep=G.capture(),ls0=[FK,TK].map(k=>localStorage.getItem(k)),fe0=ARP.factoryEdits(),te0=ARP.testEdits();let nm='',tk='',e=2,s=0;
try{/* (Build 78, Zac 12-25: "they need to have some uniform strength and output") each FACTORY preset and TEST carries its own hidden level (lvl78, beside LEVEL): FACTORY SAVE and
   TEST SAVE write it with the rest and it comes back; an edit kept before Build 78 holds none and plays as loud as it was kept (its sound's trim and the BASS row's lift taken back off: a loudness
   already put right with LEVEL was put right twice); one that is damaged is refused */
 const kept=v=>Array.isArray(v)&&v.length===2&&v[1]===-5.3,off=()=>Math.abs(ARP.game.au.hidDb||0);
 const i=F.findIndex(f=>f.name==='EVENING STATION');nm=F[i].name;ARP.factoryRevert(nm);const code=F[i].lvl78;
 if(!Array.isArray(code)||code.length!==2)bad.push('EVENING STATION carries no hidden level ('+J(code)+')');
 G.applyFactory(F[i]);if(J(S.lvl78)!==J(code))bad.push('EVENING STATION loads its hidden level as '+J(S.lvl78)+', not '+J(code));
 const ed=JSON.parse(J(G.factory[i]));delete ed.name;delete ed.tech;delete ed.why;delete ed.lvl78;Object.assign(ed,{at:'9999-l1',sv:2,st:G.capture().st,gate:4});
 ARP.factoryEditsMerge({[nm]:ed});if(F[i].gate!==4)bad.push('the edit did not land');if(!kept(F[i].lvl78))bad.push('an edit kept before Build 78 holds '+J(F[i].lvl78)+', not its sound\'s trim taken back off');G.applyFactory(F[i]);await new Promise(r=>setTimeout(r,120));if(!(off()<.01))bad.push('an edit kept before Build 78 is '+off().toFixed(2)+' dB from as it was kept');
 ARP.factoryEditsMerge({[nm]:Object.assign({},ed,{at:'9999-l2',lvl78:[-1.25,0]})});if(J(F[i].lvl78)!=='[-1.25,0]')bad.push('FACTORY SAVE\'s hidden level does not come back ('+J(F[i].lvl78)+')');
 G.applyFactory(F[i]);const c=G.capture();if(J(c.lvl78)!=='[-1.25,0]')bad.push('the preset as heard keeps '+J(c.lvl78));
 ARP.factoryEditsMerge({[nm]:Object.assign({},ed,{at:'9999-l3',lvl78:[99,0]})});if(!kept(F[i].lvl78))bad.push('a damaged hidden level was taken ('+J(F[i].lvl78)+')');
 const TS=ARP.testsApi.tests(),t=TS[e][s];tk=ARP.audio.ENGINES[e].name+' · '+ARP.testsApi.slotName(e,s);ARP.testRevert(tk);const tc=TS[e][s].lvl78;
 if(!Array.isArray(tc))bad.push('the TEST '+t.name+' carries no hidden level');
 const x=JSON.parse(J(TS[e][s]));delete x.name;delete x.tech;delete x.why;delete x.lvl78;Object.assign(x,{test:t.name,at:'9999-t1',sv:2,st:G.capture().st,gate:4});
 ARP.testEditsMerge({[tk]:x});if(TS[e][s].gate!==4)bad.push('the TEST edit did not land');if(!kept(TS[e][s].lvl78))bad.push('a TEST edit kept before Build 78 holds '+J(TS[e][s].lvl78));ARP.testsApi.applyShowcase(TS[e][s]);await new Promise(r=>setTimeout(r,120));if(!(off()<.01))bad.push('a TEST edit kept before Build 78 is '+off().toFixed(2)+' dB from as it was kept');
 ARP.testEditsMerge({[tk]:Object.assign({},x,{at:'9999-t2',lvl78:[2.5,0]})});if(J(TS[e][s].lvl78)!=='[2.5,0]')bad.push('TEST SAVE\'s hidden level does not come back ('+J(TS[e][s].lvl78)+')')}
catch(er){bad.push('threw '+String(er&&er.message||er).slice(0,160))}
if(nm){ARP.factoryRevert(nm);if(fe0[nm])ARP.factoryEditsMerge({[nm]:fe0[nm]})}if(tk){ARP.testRevert(tk);if(te0[tk])ARP.testEditsMerge({[tk]:te0[tk]})}
[FK,TK].forEach((k,q)=>{if(ls0[q]===null)localStorage.removeItem(k);else localStorage.setItem(k,ls0[q])});G.loadPatch(keep);
const same=(a,b)=>{const ka=Object.keys(a).sort();return J(ka)===J(Object.keys(b).sort())&&ka.every(k=>J(a[k])===J(b[k]))};if(!same(ARP.factoryEdits(),fe0)||!same(ARP.testEdits(),te0))bad.push('the FACTORY or TEST edits did not come back as they were');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' B78-OWN each FACTORY preset and TEST keeps its own hidden level: it loads with it, FACTORY SAVE and TEST SAVE write it and it comes back, an edit kept before Build 78 plays as loud as it was kept, a damaged one is refused'})()
