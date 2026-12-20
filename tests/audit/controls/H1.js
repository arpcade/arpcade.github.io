(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)}),w=ms=>new Promise(r=>setTimeout(r,ms));
const keepG=navigator.getGamepads,pad={id:'check pad H1 (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',index:0,connected:true,mapping:'standard',timestamp:0,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]},b=(i,on)=>{pad.buttons[i].pressed=on;pad.buttons[i].value=on?1:0};
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;if(S.playing){G.press('select');G.release('select')}
navigator.getGamepads=()=>[pad];await fr(4);for(const id in au.wets)au.setWet(id,0);for(const k in S.swirl)S.swirl[k]=false;S.rackSel.a=1;
await w(600);b(0,true);await fr(3);pad.axes[0]=-.8;pad.axes[1]=-.5;await fr(3);const blend=JSON.stringify(au.wets);if(!S.swirl.a||!au.wets.crush)bad.push('the stick did not take rack A ('+blend+')');
b(0,false);await fr(3);pad.axes[0]=0;pad.axes[1]=0;await fr(3);if(JSON.stringify(au.wets)!==blend)bad.push('the blend did not stay when the rack was let go first');
await w(700);b(0,true);await fr(3);b(0,false);await fr(3);if(JSON.stringify(au.wets)!==blend)bad.push('ONE tap of the rack changed the latched blend → '+JSON.stringify(au.wets));
await w(700);b(0,true);await fr(4);if(JSON.stringify(au.wets)!==blend)bad.push('holding the rack with the stick at rest changed the blend → '+JSON.stringify(au.wets));
const c0=au.wets.crush,d0=au.wets.dist;b(12,true);await fr(2);b(12,false);await fr(2);if(S.swirl.a)bad.push('the d-pad did not take the rack back');if(au.wets.crush!==c0||au.wets.dist<=d0)bad.push('the d-pad did not carry on from the blend (crush '+c0+'→'+au.wets.crush+', dist '+d0+'→'+au.wets.dist+')');
b(0,false);await fr(3);
/* a blend left on, the rack held again and the stick pushed: the stick takes it once more; centre is zero only then */
await w(700);b(0,true);await fr(3);pad.axes[0]=.9;await fr(3);if(!S.swirl.a)bad.push('a pushed stick did not take the rack again');pad.axes[0]=0;await fr(3);if(Object.values(au.wets).some(v=>v))bad.push('stick back to centre while live did not zero the rack');b(0,false);await fr(3);
for(const id in au.wets)au.setWet(id,0);for(const k in S.swirl)S.swirl[k]=false;navigator.getGamepads=keepG;await fr(3);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' SWIRL: a blend left on by letting go of the rack first survives the next tap and the next hold of that rack, the d-pad carries on from it, and the stick takes it again only when pushed'})()
