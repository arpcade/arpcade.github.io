(async()=>{const G=ARP.game,S=G.S,au=G.au,N=ARP.native,bad=[],out=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)});
if(S.screen==='boot')G.enterPlay();const keep=G.capture(),ks=S.screen,sw=au.swirlTo,calls=[];let pressed=false;
/* (Build 78, Zac 12-25) a punch shaped with the right stick and let go before the stick: SWIRL waits until that stick has been back to the middle (it jumped straight to the lean, a tone
   change nobody asked for). A stick then leaned again is SWIRL as ever */
try{S.screen='play';S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;N.pad('right','AIR X Controller');N.axes(0,0,0,0);await fr(3);au.swirlTo=function(x,y){calls.push([x,y]);return sw.apply(this,arguments)};
 G.press('a');pressed=true;await fr(2);if(!S.held)bad.push('A held no punch');N.axes(0,0,.8,0);await fr(4);G.release('a');pressed=false;await fr(4);out.push('let go leaning: '+JSON.stringify(S.swirlXY));if(S.swirlXY)bad.push('SWIRL jumped to '+S.swirlXY.map(v=>v.toFixed(2)).join(',')+' the moment the punch was let go');
 N.axes(0,0,0,0);await fr(3);if(S.swirlXY)bad.push('SWIRL did not go home with the stick in the middle');N.axes(0,0,.8,0);await fr(3);out.push('leaned again: '+JSON.stringify(S.swirlXY&&S.swirlXY.map(v=>+v.toFixed(2))));if(!S.swirlXY)bad.push('after the middle the stick is no longer SWIRL');
}catch(e){bad.push('threw '+String(e&&e.message||e).slice(0,160))}finally{au.swirlTo=sw;if(pressed)G.release('a');N.axes(0,0,0,0);await fr(3);N.pad('','');G.padView(false);N.reset();G.loadPatch(keep);S.screen=ks;await fr(2)}
return (bad.length?'FAIL ':'ok ')+'B78 SWIRL waits for the middle after a punch ('+out.join(' · ')+')'+(bad.length?' — '+bad.join(' · '):'')})()
