(async()=>{const G=ARP.game,S=G.S,bad=[],P=ARP.gfx.Hi.prototype,ot=P.text,B=ARP.scenes&&ARP.scenes.Boot,w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};if(S.screen==="boot")G.enterPlay();
/* (Build 88) with a keyboard in use the stopped play screen names the key that starts the music, and the title the key that begins (they said SELECT and START, buttons a keyboard
   does not have, while every other line had changed to the keys' names); with a controller both read as before */
const was=S.playing,kn0=document.body.classList.contains('keysOn');let k1='',k0='',dif=-1;
const read=async()=>{let got='';P.text=function(s,x,y,o){if(S.screen==='play'&&/ PLAY$/.test(String(s)))got=String(s);return ot.call(this,s,x,y,o)};for(let i=0;i<30&&!got;i++)await w(50);P.text=ot;return got};
try{if(!ARP.keyNames)bad.push('set-up: ARP.keyNames is gone');else{S.screen='play';S.mlv=0;if(S.playing){tap('select');await w(150)}
 ARP.keyNames(false);k0=await read();if(k0!=='SELECT ▶ PLAY')bad.push('with a controller the stopped play screen reads "'+k0+'", not SELECT ▶ PLAY');
 ARP.keyNames(true);if(document.body.classList.contains('keysOn')){k1=await read();if(!k1)bad.push('with a keyboard the stopped play screen showed no line ending in PLAY: nothing proven');else if(/SELECT/.test(k1)||!/^\S+ ▶ PLAY$/.test(k1))bad.push('with a keyboard in use the line still reads "'+k1+'"')}else k1='(this page never names keys)';
 if(!B)bad.push('set-up: no title scene (ARP.scenes.Boot)');else{const pic=say=>{const cv=document.createElement('canvas');cv.width=480;cv.height=360;const x=cv.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,480,360);B.prototype.draw.call({},{ctx:x,cv,k:1},say?{t:7.5,say}:{t:7.5});return x.getImageData(0,0,480,360).data};
  const a=pic(''),b=pic('PRESS S'),c=pic('');dif=0;let back=0,lit=0;for(let i=0;i<a.length;i+=4){if(a[i]+a[i+1]+a[i+2]>60)lit++;if(Math.abs(a[i]-b[i])>40)dif++;if(Math.abs(a[i]-c[i])>40)back++}
  if(lit<200)bad.push('the title drew only '+lit+' lit points (set-up)');else if(dif<40)bad.push('the title draws the same line whatever name it is given ('+dif+' points differ): it cannot name a key');if(back>dif/4)bad.push('given no name again, the title did not return to PRESS START ('+back+' points differ)')}}
}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{P.text=ot;if(ARP.keyNames)ARP.keyNames(kn0);S.screen='play';S.mlv=0;if(S.playing!==was)tap('select');await w(40)}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE PLAY LINE AND THE TITLE NAME THE KEY (Build 88): stopped, the play screen reads "'+k0+'" with a controller and "'+k1+'" with a keyboard; the title draws the name it is given ('+dif+' points differ between PRESS START and PRESS S)'})()
