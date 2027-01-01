(async()=>{const G=ARP.game,S=G.S,au=G.au,N=ARP.native,bad=[],out=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)});
if(S.screen==='boot')G.enterPlay();const keep=G.capture(),ks=S.screen,ds=au.drumStick,calls=[],mdr0=S.mdr,mute0=S.drumMute;let pressed=false,began=false;
/* (Build 88, Zac 12-31: "if you're not touching any punch-in effects, currently the left joystick doesn't do anything. I think that the left joystick should be a really cool drum modulator stick") THE DRUM STICK, as the
   hands find it: with two sticks the left one plays the drums' effects, one each way, and only the drums'; straight up is the stutter alone, in three steps; a punch held takes the stick back, and gives it back once it
   has been to the middle; with no drums to hear it does nothing; the right stick stays SWIRL */
try{S.screen='play';S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;N.pad('right','AIR X Controller');N.axes(0,0,0,0);await fr(3);au.drumStick=function(f,d,r,z){calls.push([f,d,r,z]);return ds.apply(this,arguments)};
 const last=()=>calls[calls.length-1]||[0,0,0,0],lean=async(x,y)=>{N.axes(x,y,0,0);await fr(16);return last()},r2=v=>+v.toFixed(2),show=c=>c.map(r2).join(' ');
 /* no drums to hear: stopped, MANUAL DRUMS off */
 if(S.playing){G.press('select');G.release('select');await fr(3)}S.mdr=false;calls.length=0;await lean(0,-1);if(calls.some(c=>c[0]||c[1]||c[2]||c[3])||S.drumStick)bad.push('with no drums to hear the stick still plays them ('+show(last())+')');await lean(0,0);
 /* MANUAL DRUMS on: the four ways */
 S.mdr=true;S.drumMute=false;
 {const c=await lean(0,-.5);out.push('up half '+show(c));if(c[3]!==1||c[0]||c[1]||c[2])bad.push('half way up is not the stutter in eighths, alone ('+show(c)+')')}
 {const c=await lean(0,-.7);if(c[3]!==2)bad.push('further up is not sixteenths (step '+c[3]+')')}
 {const c=await lean(0,-1);out.push('up '+show(c));if(c[3]!==3||c[0]||c[1]||c[2])bad.push('all the way up is not thirty-seconds, alone ('+show(c)+')');if(!S.drumStick||S.drumStick.z!==3)bad.push('the screen is not told of the stutter')}
 {const c=await lean(0,1);out.push('down '+show(c));if(!(c[0]>.99)||c[1]||c[2]||c[3])bad.push('down is not the FILTER alone, all the way ('+show(c)+')')}
 {const c=await lean(-1,0);out.push('left '+show(c));if(!(c[1]>.99)||c[0]||c[2]||c[3])bad.push('left is not DRIVE alone ('+show(c)+')')}
 {const c=await lean(1,0);out.push('right '+show(c));if(!(c[2]>.99)||c[0]||c[1]||c[3])bad.push('right is not REVERB alone ('+show(c)+')')}
 {const c=await lean(.7,-.7);out.push('up and right '+show(c));if(!(c[2]>.3&&c[2]<.9)||c[3]!==2||c[0]||c[1])bad.push('up and right is not the stutter and the hall together ('+show(c)+')')}
 {const c=await lean(.15,-1);if(c[2]||c[1])bad.push('a thumb a little off straight up brings another effect in ('+show(c)+')')}
 {const c=await lean(0,0);if(c[0]||c[1]||c[2]||c[3]||S.drumStick)bad.push('let go, the stick still leans ('+show(c)+')')}
 /* the right stick is SWIRL, and no drum effect */
 calls.length=0;N.axes(0,0,.8,0);await fr(8);if(!S.swirlXY)bad.push('the right stick is no longer SWIRL');if(calls.some(c=>c[0]||c[1]||c[2]||c[3]))bad.push('the right stick plays the drums');N.axes(0,0,0,0);await fr(6);
 /* the beat playing, MANUAL DRUMS off: the same stick; a punch held takes it, and it waits for the middle after */
 S.mdr=false;if(!S.drums)S.drums=1;S.drumMute=false;if(!S.playing){G.press('select');G.release('select');began=true;await fr(4)}
 if(!S.playing)out.push('(the beat did not start here: the punch part was not run)');else{
  {const c=await lean(-1,0);if(!(c[1]>.99))bad.push('with the beat playing the stick does not play the drums ('+show(c)+')')}
  G.press('a');pressed=true;await fr(16);if(!S.held)bad.push('A held no punch');{const c=last();out.push('punch held '+show(c));if(c[0]||c[1]||c[2]||c[3]||S.drumStick)bad.push('a punch held, the left stick still plays the drums ('+show(c)+')')}
  G.release('a');pressed=false;await fr(16);{const c=last();if(c[0]||c[1]||c[2]||c[3])bad.push('the punch let go with the stick still leaning, the drums jumped to the lean ('+show(c)+')')}
  await lean(0,0);{const c=await lean(-1,0);if(!(c[1]>.99))bad.push('after the middle the stick does not play the drums again ('+show(c)+')')}
  S.drumMute=true;{const c=await lean(0,1);if(c[0]||c[1]||c[2]||c[3])bad.push('the drums muted, the stick still plays them ('+show(c)+')')}S.drumMute=false;await lean(0,0)}
}catch(e){bad.push('threw '+String(e&&e.message||e).slice(0,160))}finally{if(pressed)G.release('a');N.axes(0,0,0,0);await fr(20);au.drumStick=ds;if(began&&S.playing){G.press('select');G.release('select')}N.pad('','');G.padView(false);N.reset();G.loadPatch(keep);S.mdr=mdr0;S.drumMute=mute0;S.screen=ks;await fr(2)}
return (bad.length?'FAIL ':'ok ')+'B88 the drum stick in the hands ('+out.join(' · ')+')'+(bad.length?' — '+bad.join(' · '):'')})()
