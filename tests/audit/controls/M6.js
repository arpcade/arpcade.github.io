(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)}),w=ms=>new Promise(r=>setTimeout(r,ms));
const keepG=navigator.getGamepads,pad={id:'check pad M6 (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',index:0,connected:true,mapping:'standard',timestamp:0,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]},b=(i,on)=>{pad.buttons[i].pressed=on;pad.buttons[i].value=on?1:0};
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;if(!S.playing){G.press('select');G.release('select')}
navigator.getGamepads=()=>[pad];await fr(4);for(const id in au.wets)au.setWet(id,0);au.setWet('dist',40);au.setWet('fold',20);const keepMap=JSON.stringify(S.punchMap);S.punchMap={a:'octave',b:'echo',x:'repeat',y:'filter',up:'jet',down:'tape',left:'gate',right:'wash'};
await w(600);b(2,true);await fr(3);const dir=()=>(au.pkS.repeat||{}).dir;
for(const [ax,v] of [[0,.19],[0,.3],[1,.45],[1,-.49]]){pad.axes=[0,0,0,0];pad.axes[ax]=v;await fr(3);if(dir()!=='c'||au.wets.dist!==40||au.wets.fold!==20)bad.push('a stick at '+v+' (axis '+ax+') picked a way: '+dir()+', dist '+au.wets.dist+' fold '+au.wets.fold)}
pad.axes=[.95,0,0,0];await fr(3);if(dir()!=='r')bad.push('a stick pushed all the way did not pick its way ('+dir()+')');
pad.axes=[.5,0,0,0];await fr(3);if(dir()!=='r')bad.push('eased back to half its travel, the stick dropped its way (it is given back only under a third of its lean)');
pad.axes=[.3,0,0,0];await fr(3);if(dir()!=='c')bad.push('back near the middle it kept its way ('+dir()+')');if(au.wets.dist!==40||au.wets.fold!==20)bad.push('the stick moved an EFFECTS level');
pad.axes=[0,0,0,0];b(2,false);await fr(3);for(const id in au.wets)au.setWet(id,0);navigator.getGamepads=keepG;if(S.playing){G.press('select');G.release('select')}S.punchMap=JSON.parse(keepMap);await fr(3);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE STICK ON A PUNCH (Build 70): a way is picked only past half the stick\'s lean (a brush or a worn stick at 19–49 % picks none) and given back only under a third (no flutter at the edge); no EFFECTS level moves'})()
