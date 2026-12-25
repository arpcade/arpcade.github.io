(async()=>{const G=ARP.game,S=G.S,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)}),w=ms=>new Promise(r=>setTimeout(r,ms));
const keepG=navigator.getGamepads,mk=id=>({id,index:0,connected:true,mapping:'standard',timestamp:0,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]}),b=(p,i,on)=>{p.buttons[i].pressed=on;p.buttons[i].value=on?1:0};
if(S.screen==='boot')G.enterPlay();const keep=G.capture();S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;S.screen='play';S.mlv=0;S.held=null;const sig=()=>JSON.stringify([S.engine,S.sound,S.pattern,S.dir,S.bpm,S.slots]);
/* (Build 77) a controller the page has never seen arrives with its middle button already down (switched on with it): the randomizer does not roll */
const p=mk('check pad B77 first (STANDARD GAMEPAD Vendor: 045e Product: 0b77)'),s0=sig();b(p,16,true);navigator.getGamepads=()=>[p];await fr(4);if(sig()!==s0)bad.push('a new controller that arrived with its middle button down rolled the randomizer');
/* let go and pressed again, it rolls as always */
b(p,16,false);await fr(3);const s1=sig();b(p,16,true);await fr(3);b(p,16,false);await fr(3);if(sig()===s1)bad.push('the middle button, let go and pressed again, did not roll');
/* and any other first press of a new controller still counts (a browser shows a controller at its first press) */
navigator.getGamepads=()=>[];await fr(3);G.loadPatch(keep);S.screen='play';S.mlv=0;S.held=null;await w(500);const q=mk('check pad B77 second (STANDARD GAMEPAD Vendor: 045e Product: 0b78)');b(q,0,true);navigator.getGamepads=()=>[q];await fr(4);if(!Object.values(S.punch).some(v=>v))bad.push('the first press of a new controller (a face button) no longer counts');b(q,0,false);await fr(3);
navigator.getGamepads=keepG;await fr(3);G.loadPatch(keep);await fr(2);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' A NEW CONTROLLER\'S FIRST SIGHT (Build 77): one that arrives with its middle button already down does not roll the randomizer (the patch stays), the button rolls once it has been let go and pressed again, and every other first press still counts'})()
