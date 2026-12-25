(async()=>{const G=ARP.game,S=G.S,B=S.boot,bad=[],w=ms=>new Promise(r=>setTimeout(r,ms)),fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=n?r():requestAnimationFrame(f);requestAnimationFrame(f)}),keep={screen:S.screen,phase:B.phase,waitT0:B.waitT0},cv=document.getElementById('hi');
/* the first screen (PRESS ANY BUTTON) for a second and a half: how often it is drawn, and what */
const P=ARP.gfx.Hi.prototype,oc=P.clear,ot=P.text;let draws=0,frames=0;const said=[];P.clear=function(...a){draws++;said.push(false);return oc.apply(this,a)};P.text=function(s,...a){if(String(s)==='PRESS ANY BUTTON'&&said.length)said[said.length-1]=true;return ot.call(this,s,...a)};
S.screen='boot';B.phase='wait';B.waitT0=performance.now()/1000;const t0=performance.now();try{while(performance.now()-t0<1500){await fr(1);frames++}}finally{P.clear=oc;P.text=ot}
/* (Build 78) a still screen is not drawn sixty times a second: only when the words come or go, and once a second */
if(frames<20)bad.push('set-up: only '+frames+' frames in a second and a half');else if(draws>frames/4)bad.push('the waiting screen was drawn '+draws+' times in '+frames+' frames');
/* and the picture is the same: the words blink as before, on and off by turns (0.7 s each) */
const flips=said.filter((v,i)=>i&&v!==said[i-1]).length;if(!said.includes(true)||!said.includes(false))bad.push('the words no longer blink (drawn '+said.filter(Boolean).length+' of '+said.length+' times)');else if(flips<1||flips>3)bad.push('the words changed '+flips+' times in a second and a half (twice is right)');
/* a window resized (a phone turned) while the words show: they are back on the next frame, not at the next blink */
const lit=()=>{const c=document.createElement('canvas');c.width=cv.width;c.height=cv.height;const x=c.getContext('2d');x.drawImage(cv,0,0);const d=x.getImageData(0,0,c.width,c.height).data;let n=0;for(let i=0;i<d.length;i+=16)if(d[i+3]>40&&d[i]+d[i+1]+d[i+2]>90)n++;return n};
const on=()=>Math.floor((performance.now()/1000-B.waitT0)*1.4)%2===0,gone=[];
try{for(let r=0;r<3;r++){while(on())await w(5);while(!on())await w(5);await w(120);const w0=cv.offsetWidth;cv.style.width=(w0+(r%2?24:-24))+'px';dispatchEvent(new Event('resize'));await fr(3);if(on()&&!lit())gone.push(r)}}finally{cv.style.width='';dispatchEvent(new Event('resize'))}
if(gone.length)bad.push('after '+gone.length+' of 3 resizes made while the words showed, they were gone three frames later');
S.screen=keep.screen;B.phase=keep.phase;B.waitT0=keep.waitT0;await fr(2);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE WAITING SCREEN RESTS (Build 78): PRESS ANY BUTTON is drawn when its words come or go, after a resize and once a second ('+draws+' times in '+frames+' frames), and it blinks as it always did'})()
