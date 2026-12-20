(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)}),w=ms=>new Promise(r=>setTimeout(r,ms));
const keepG=navigator.getGamepads,pad={id:'check pad M6 (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',index:0,connected:true,mapping:'standard',timestamp:0,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]},b=(i,on)=>{pad.buttons[i].pressed=on;pad.buttons[i].value=on?1:0};
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;if(S.playing){G.press('select');G.release('select')}
navigator.getGamepads=()=>[pad];await fr(4);for(const id in au.wets)au.setWet(id,0);for(const k in S.swirl)S.swirl[k]=false;au.setWet('dist',40);au.setWet('fold',20);
await w(600);b(0,true);await fr(3);
for(const [ax,v] of [[0,.19],[0,.3],[2,.45],[1,-.49]]){pad.axes=[0,0,0,0];pad.axes[ax]=v;await fr(3);if(S.swirl.a||au.wets.dist!==40||au.wets.fold!==20)bad.push('a stick at '+v+' (axis '+ax+') took the rack: dist '+au.wets.dist+' fold '+au.wets.fold)}
pad.axes=[.55,0,0,0];await fr(3);if(!S.swirl.a)bad.push('a stick past half its travel (.55) did not take the rack');if(au.wets.dist===40)bad.push('the first real move did not wipe the rack');
pad.axes=[.25,0,0,0];await fr(3);if(!au.wets.fold)bad.push('once taken, the stick no longer blends from the small dead zone (fold '+au.wets.fold+' at .25)');
pad.axes=[0,0,0,0];b(0,false);await fr(3);for(const id in au.wets)au.setWet(id,0);for(const k in S.swirl)S.swirl[k]=false;navigator.getGamepads=keepG;await fr(3);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' SWIRL: the first move must pass half the stick\'s travel on either stick (a brush or a worn stick at 19–49 % wipes nothing); after it, the blend follows the stick from its small dead zone as before'})()
