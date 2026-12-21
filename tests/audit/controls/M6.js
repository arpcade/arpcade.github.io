(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)}),w=ms=>new Promise(r=>setTimeout(r,ms));
const keepG=navigator.getGamepads,pad={id:'check pad M6 (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',index:0,connected:true,mapping:'standard',timestamp:0,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]},b=(i,on)=>{pad.buttons[i].pressed=on;pad.buttons[i].value=on?1:0};
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;if(!S.playing){G.press('select');G.release('select')}
navigator.getGamepads=()=>[pad];await fr(4);for(const id in au.wets)au.setWet(id,0);au.setWet('dist',40);au.setWet('fold',20);const keepMap=JSON.stringify(S.punchMap);S.punchMap={a:'octave',b:'echo',x:'repeat',y:'filter',up:'freeze',down:'tape',left:'gate',right:'wash'};
await w(600);b(2,true);await fr(3);const ri=()=>(au.pkS.repeat||{}).ri,mid=ARP.audio.RPT_LAD.indexOf(1);
/* (Build 71) REPEAT's subdivision is a ladder on y: inside the stick's dead zone nothing moves; the first rung is a fifth of the lean away (a worn stick at rest stays on the beat); a rung is held until the stick is a little past its edge */
for(const v of [.19,.3,-.3]){pad.axes=[0,v,0,0];await fr(3);if(ri()!==mid||au.wets.dist!==40||au.wets.fold!==20)bad.push('a stick resting at '+v+' moved the subdivision ('+ri()+') or an EFFECTS level')}
pad.axes=[0,.7,0,0];await fr(3);if(ri()!==mid+2)bad.push('pushed down past three quarters, REPEAT is not on its last rung ('+ri()+')');
pad.axes=[0,.62,0,0];await fr(3);if(ri()!==mid+2)bad.push('eased back just inside the edge, it dropped its rung (no flutter at the edge)');
pad.axes=[0,.5,0,0];await fr(3);if(ri()!==mid+1)bad.push('eased back to half, it is not on the rung before ('+ri()+')');
pad.axes=[0,.2,0,0];await fr(3);if(ri()!==mid)bad.push('back near the middle it kept a rung ('+ri()+')');if(au.wets.dist!==40||au.wets.fold!==20)bad.push('the stick moved an EFFECTS level');
pad.axes=[0,0,0,0];b(2,false);await fr(3);for(const id in au.wets)au.setWet(id,0);navigator.getGamepads=keepG;if(S.playing){G.press('select');G.release('select')}S.punchMap=JSON.parse(keepMap);await fr(3);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE STICK ON A PUNCH (Build 71: a ladder): inside the dead zone nothing moves, a worn stick at rest (30 %) stays on the beat, a rung is taken past its edge and held until the stick is a little back past it (no flutter); no EFFECTS level moves'})()
