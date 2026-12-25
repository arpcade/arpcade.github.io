(async()=>{try{const G=ARP.game,S=G.S,T=ARP.theory,bad=[],J=JSON.stringify,keep=G.capture(),kc={ownChords:S.ownChords?J(S.ownChords):null,progSig:S.progSig,slot:S.slot,screen:S.screen};if(S.screen==='boot')G.enterPlay();
const C=G.ctls('CHORDS'),by=n=>C.find(c=>c.n===n),to=(c,v)=>{const old=c.get();c.put(v);if(c.done)c.done(old)},prog=i=>{S.key=0;S.mode=0;S.progIdx=-1;S.progSig='';S.ownChords=null;S.slots=[[48,52,55]];S.orders=[[]];S.slot=0;S.src=0;S.auto=false;S.cbars=[];to(by('PROGRESSION'),i+1)},name=()=>T.progsFor(S.mode)[S.progIdx].name;
/* I V vi IV, four bars a chord by your own hand, AUTO on, on the third chord: SCALE to MINOR keeps all of it, as KEY does */
prog(0);S.cbars=[4,4,4,4];S.prog=4;S.auto=true;S.slot=2;to(by('MODE'),1);
if(name()!=='i VI III VII')bad.push('MINOR did not bring the partner progression ('+name()+')');if(J(S.cbars)!=='[4,4,4,4]'||S.prog!==4)bad.push('four bars a chord became '+J(S.cbars)+' (pace '+S.prog+')');if(S.slot!==2)bad.push('the third chord became chord '+(S.slot+1));if(!S.auto)bad.push('AUTO went off');
to(by('KEY'),3);if(J(S.cbars)!=='[4,4,4,4]'||S.slot!==2||!S.auto)bad.push('KEY after it lost the bars or the chord');
/* bars set chord by chord, and back to MAJOR again */
prog(1);S.cbars=[4,2,3,1];S.auto=true;S.slot=3;to(by('MODE'),1);if(J(S.cbars)!=='[4,2,3,1]'||S.slot!==3)bad.push('4,2,3,1 on the fourth chord became '+J(S.cbars)+' on chord '+(S.slot+1));to(by('MODE'),0);if(J(S.cbars)!=='[4,2,3,1]'||S.slot!==3||!S.auto||name()!=='I IV V IV')bad.push('back to MAJOR: '+J(S.cbars)+' chord '+(S.slot+1)+' '+name());
/* AUTO off stays off, and the chord stays */
prog(0);S.slot=1;to(by('MODE'),1);if(S.auto||S.slot!==1)bad.push('AUTO off on the second chord: AUTO '+S.auto+', chord '+(S.slot+1));
/* a partner with another count of chords (CANON 8, LINE CLICHE 4): its own bars, and the nearest chord there is */
prog(3);S.cbars=[2,2,2,2,2,2,2,2];S.prog=2;S.auto=true;S.slot=6;to(by('MODE'),1);if(S.cbars.length!==S.slots.length||S.cbars.some(b=>!(b>=1)))bad.push('eight chords to four: the bars are '+J(S.cbars)+' for '+S.slots.length+' chords');if(S.slot!==S.slots.length-1)bad.push('eight chords to four from the seventh: on chord '+(S.slot+1));if(!S.auto)bad.push('eight to four: AUTO went off');
/* the progression's own pace, never touched: still its own after the flip */
prog(4);const own=J(S.cbars);to(by('MODE'),1);if(J(S.cbars)!==own)bad.push('the blues form '+own+' became '+J(S.cbars));
G.loadPatch(keep);S.ownChords=kc.ownChords?JSON.parse(kc.ownChords):null;S.progSig=kc.progSig;S.slot=Math.min(kc.slot,S.slots.length-1);S.screen=kc.screen==='boot'?'play':kc.screen;
return (bad.length?'FAIL '+bad.join('; '):'ok')+' SCALE on a progression (Build 77): the bars you set, the chord you are on and AUTO stay, as they do for KEY; a partner with another count of chords brings its own bars'}catch(e){return 'FAIL B77-MODEKEEPS the check itself broke: '+(e&&e.stack||e)}})()
