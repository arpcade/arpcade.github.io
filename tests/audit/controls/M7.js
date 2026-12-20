(async()=>{const G=ARP.game,S=G.S,P=ARP.game_pad,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)});
const keepG=navigator.getGamepads,keepP=JSON.stringify(S.padLay||{}),keepL=S.layout;S.padLay={};
for(const [id,pa,pb] of [['USB Gamepad (Vendor: 0079 Product: 0011)',1,2],['054c-09cc-Wireless Controller',1,2],['057e-2009-Pro Controller',1,0],['8Bitdo SN30 Pro (Vendor: 2dc8 Product: 6101)',0,1]]){const p={id,mapping:'',buttons:[],axes:[]},pr=P.padProfile(id,'',false),f0=P.faceOf(p,pr);
 if(f0.a!==pa||f0.b!==pb)bad.push(id.slice(0,24)+': the printed letters moved (A '+f0.a+' B '+f0.b+')');
 S.padLay={[id]:pr.print};const f1=P.faceOf(p,pr);if(f1.a!==pa)bad.push(id.slice(0,24)+': choosing what it prints swapped it');
 S.padLay={[id]:pr.print==='bottom'?'right':'bottom'};const f2=P.faceOf(p,pr);if(f2.a!==pb||f2.b!==pa||f2.x!==f0.y||f2.y!==f0.x)bad.push(id.slice(0,24)+': the player\'s LAYOUT did not swap a raw pad (A '+f2.a+' B '+f2.b+')');S.padLay={}}
if(P.hatDirs(-1).join()!=='up'||P.hatDirs(1.2857).length||P.hatDirs(.1428).join()!=='down'||P.hatDirs(1).join()!=='up,left'||P.hatDirs(-.4286).join()!=='right')bad.push('the hat decode is off');if(P.hatDirs(0).length||P.hatDirs(.3).length)bad.push('a value between the hat\'s steps (0, 0.3) reads as a direction');
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;
const pad={id:'Check Stick '+Date.now()+' (Vendor: 0810 Product: 0001)',index:0,connected:true,mapping:'',timestamp:0,buttons:Array.from({length:12},()=>({pressed:false,value:0})),axes:[0,0,0,0,0,0,0,0,0,1.2857]};
navigator.getGamepads=()=>[pad];await fr(4);pad.axes[9]=-1;await fr(3);if(!S.punch.up)bad.push('an unknown maker\'s raw pad: its hat (up) did not punch in ▲ (the d-pad punches on the play screen)');pad.axes[9]=1.2857;await fr(3);if(S.punch.up)bad.push('the hat back at rest did not let go of ▲');pad.axes[9]=.1428;await fr(3);if(!S.punch.down)bad.push('its hat (down) did nothing');pad.axes[9]=1.2857;await fr(3);
pad.axes[9]=0;await fr(3);if(S.punch.down||S.punch.up)bad.push('an axis resting at 0 read as a direction');pad.axes[9]=1.2857;await fr(2);
navigator.getGamepads=keepG;S.padLay=JSON.parse(keepP);S.layout=keepL;S.cx=1;await fr(3);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' RAW CONTROLLERS (mapping \'\'): the printed letters are found as before, the player\'s own LAYOUT swaps A/B and X/Y on them too, and a pad of an unknown maker gets its d-pad from the hat (Build 70: on the play screen that d-pad punches)'})()
