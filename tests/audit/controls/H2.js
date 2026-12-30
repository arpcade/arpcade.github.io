(async()=>{const G=ARP.game,S=G.S,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)});
const keepG=navigator.getGamepads,mk=(id,index)=>({id,index,connected:true,mapping:'standard',timestamp:0,buttons:Array.from({length:17},()=>({pressed:false,value:0})),axes:[0,0,0,0]}),b=(p,i,on)=>{p.buttons[i].pressed=on;p.buttons[i].value=on?1:0};
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;let pads=[];navigator.getGamepads=()=>pads;await fr(3);
const tag=Date.now(),A=mk('check pad H2-'+tag+' (STANDARD GAMEPAD Vendor: 045e Product: 0b13)',0),B=mk('check pad H2b-'+tag+' (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)',1);
S.cx=1;b(A,5,true);pads=[A];await fr(4);if(S.cx!==2)bad.push('a pad that appears with RB down (as a browser first shows one): the press was lost (cx '+S.cx+')');b(A,5,false);await fr(3);
b(A,5,true);await fr(3);if(S.cx!==3)bad.push('its second press did not count');
pads=[];await fr(3);pads=[A];await fr(4);if(S.cx!==3)bad.push('a known pad that drops out and comes back with RB still down pressed it again (cx '+S.cx+')');b(A,5,false);await fr(3);
b(A,5,true);await fr(3);if(S.cx!==4)bad.push('after it came back, a new press did not count');
dispatchEvent(new Event('blur'));await fr(4);if(S.cx!==4)bad.push('after the window lost focus the button still down was pressed again (cx '+S.cx+')');b(A,5,false);await fr(3);
const own=()=>new Promise(r=>setTimeout(r,500));/* (Build 83, Zac 12-29 on the Steam Deck) the controller in hand stays in hand until another is really used .4 s after it */pads=[A,B];await own();S.cx=1;b(B,5,true);await fr(4);if(S.cx!==2)bad.push('a second pad\'s first press was lost (cx '+S.cx+')');b(B,5,false);await fr(3);
await own();b(A,5,true);await fr(4);if(S.cx!==3)bad.push('taking over again with the first pad: the press was lost (cx '+S.cx+')');b(A,5,false);await fr(3);
/* a pad already holding a button when it takes over (the other went quiet) does not press it */
await own();b(B,4,true);await fr(4);b(A,5,true);await own();const c1=S.cx;b(A,5,false);await fr(4);if(S.cx!==c1)bad.push('a button already held on the pad that takes over was pressed (cx '+c1+'→'+S.cx+')');b(B,4,false);await fr(3);
pads=[];await fr(3);navigator.getGamepads=keepG;S.cx=1;await fr(2);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' A CONTROLLER\'S FIRST PRESS COUNTS (Build 70: counted on RB, which steps the complexity on the play screen): a pad the page sees for the first time with a button down presses it (also a second pad, and each change of hands); a pad that comes back or takes over with a button ALREADY down, and a button still down after the window lost focus, do not'})()
