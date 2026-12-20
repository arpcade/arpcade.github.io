(async()=>{const G=ARP.game,S=G.S,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)});
const keepG=navigator.getGamepads,pad={id:'check pad M3 (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',index:0,connected:true,mapping:'standard',timestamp:0,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]};
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;navigator.getGamepads=()=>[pad];await fr(4);
const n0=[];const p0=G.press;let presses=[];const dirs=ARP.arp.DIRECTIONS.length;
S.cx=1;S.dir=0;S.dirSimple=0;for(let i=0;i<24;i++){pad.axes[0]=i%2?.72:.70;pad.axes[1]=i%2?-.70:-.72;await fr(1)}const moved=(S.cx-1)+((S.dir+dirs)%dirs);pad.axes[0]=0;pad.axes[1]=0;await fr(3);
if(moved!==1)bad.push('a stick held on the up-right diagonal with 0.02 of noise for 24 frames made '+moved+' presses (cx '+S.cx+', dir '+S.dir+'): one is right');
S.cx=1;S.dir=0;pad.axes[1]=-.8;await fr(3);if(S.cx!==2)bad.push('stick up did not press ▲');pad.axes[0]=.8;pad.axes[1]=-.2;await fr(3);if(S.dir!==1)bad.push('rolling the stick from up to right did not press ▶ (dir '+S.dir+')');pad.axes[0]=.8;pad.axes[1]=-.7;await fr(3);if(S.cx!==2||S.dir!==1)bad.push('right, then nearly diagonal: it flipped (cx '+S.cx+' dir '+S.dir+')');pad.axes[0]=0;pad.axes[1]=0;await fr(3);
S.cx=1;pad.axes[1]=-.55;await fr(3);const a=S.cx;pad.axes[1]=-.65;await fr(3);const b2=S.cx;pad.axes[1]=-.45;await fr(3);pad.axes[1]=-.65;await fr(3);const c=S.cx;pad.axes[1]=-.35;await fr(3);pad.axes[1]=-.65;await fr(3);const d=S.cx;pad.axes[1]=0;await fr(3);
if(a!==1||b2!==2||c!==2||d!==3)bad.push('press past .6 / let go under .4 changed: cx '+[a,b2,c,d].join(',')+' (want 1,2,2,3)');
S.cx=1;S.dir=0;navigator.getGamepads=keepG;await fr(3);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE LEFT STICK AS ARROWS: held near a diagonal it stays on the arrow it is on (one press, no flutter), a roll from up to right still changes arrow, pressed past 0.6 and let go under 0.4 as before'})()
