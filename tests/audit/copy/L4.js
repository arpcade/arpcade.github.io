(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],dead=au.dead,tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();S.screen='play';S.mlv=0;if(S.playing)tap('select');let t1='',t2='';
try{au.ready=()=>false;au.dead=false;S.toast='';tap('select');t1=S.toast;tap('select');
au.dead=true;S.toast='';tap('select');t2=S.toast;tap('select')}
finally{delete au.ready;au.dead=dead;S.toast='';S.toastUntil=0;if(S.playing)tap('select')}
if(t1!=='PRESS ANY BUTTON FOR SOUND')bad.push('sound asleep: "'+t1+'"');
if(t2!=='COULD NOT START THE SOUND')bad.push('no sound at all: "'+t2+'"');
if(/\bTAP\b/.test(t1+' '+t2))bad.push('the line still says TAP');
for(const s of [t1,t2])for(const ch of s)if(!ARP.gfx.GLYPH[ch])bad.push('no glyph for "'+ch+'"');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' no sound yet: one line, true with buttons (PRESS ANY BUTTON FOR SOUND), and a different true line when the sound could not be started at all'})()
