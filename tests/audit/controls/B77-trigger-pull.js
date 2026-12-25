(async()=>{const G=ARP.game,S=G.S,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)});
const keepG=navigator.getGamepads,pad={id:'check pad B77 triggers (STANDARD GAMEPAD Vendor: 045e Product: 0b79)',index:0,connected:true,mapping:'standard',timestamp:0,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]};
if(S.screen==='boot')G.enterPlay();const keep=G.capture();S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;S.screen='play';S.mlv=0;S.held=null;S.slots=[[57,60,64],[55,59,62],[53,57,60],[52,55,59],[50,53,57],[48,52,55]];S.orders=[[],[],[],[],[],[]];S.slot=0;
navigator.getGamepads=()=>[pad];await fr(4);
/* an analog trigger as a browser reports it: its value, and pressed from about an eighth of its travel */
let n=0,last=S.slot;const rt=async v=>{pad.buttons[7].value=v;pad.buttons[7].pressed=v>.12;await fr(2);if(S.slot!==last){n++;last=S.slot}};
/* (Build 77) a finger resting on RT, the value fluttering where the browser calls it pressed: no chord step */
for(let i=0;i<3;i++){await rt(.11);await rt(.13)}if(n!==0)bad.push('a trigger resting at an eighth of its travel stepped the chord '+n+' times');
/* one pull, held part way with a flutter around the middle: one step */
n=0;await rt(.7);for(let i=0;i<3;i++){await rt(.45);await rt(.55)}await rt(.35);await rt(.7);if(n!==1)bad.push('one pull of RT held part way (0.35 to 0.7) stepped the chord '+n+' times: once is right');
/* let go under 0.3, pulled again: the next step · a trigger that only says pressed or not works as before */
await rt(.2);await rt(.65);if(n!==2)bad.push('let go under 0.3 and pulled past 0.6 again: '+n+' steps in all (2 is right)');await rt(0);n=0;pad.buttons[7].value=1;pad.buttons[7].pressed=true;await fr(2);pad.buttons[7].value=0;pad.buttons[7].pressed=false;await fr(2);if(S.slot===last)bad.push('a trigger that is only on or off did not step the chord');
navigator.getGamepads=keepG;await fr(3);G.loadPatch(keep);await fr(2);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' ONE PRESS PER PULL OF A TRIGGER (Build 77): an analog LT or RT is pressed past 0.6 of its travel and let go under 0.3, the rule of the Android app, so a finger resting on it or a pull held part way is no row of presses (each was a chord step, and AUTO switched off); a trigger that is only on or off works as before'})()
