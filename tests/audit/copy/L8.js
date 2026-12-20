(async()=>{const G=ARP.game,S=G.S,P=ARP.gfx.Hi.prototype,ot=P.text,bad=[],fr=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));let seen=new Set();
if(S.screen==='boot')G.enterPlay();const keep=[S.screen,S.mlv,S.menuIdx],had=window.ArpNative;
P.text=function(s,x,y,o){seen.add(String(s));return ot.call(this,s,x,y,o)};
try{S.screen='menu';S.mlv=0;S.menuIdx=G.menu.findIndex(m=>m.k==='QUIT');await fr();
if(!had){if(!seen.has('BACK TO THE TITLE'))bad.push('in a browser QUIT should read BACK TO THE TITLE');if(seen.has('CLOSE ARPCADE'))bad.push('CLOSE ARPCADE shown outside the app');
window.ArpNative={quit(){}};seen=new Set();await fr();
if(!seen.has('CLOSE ARPCADE'))bad.push('inside the Android app QUIT should read CLOSE ARPCADE');if(seen.has('BACK TO THE TITLE'))bad.push('BACK TO THE TITLE shown where QUIT closes the app')}
else if(!seen.has('CLOSE ARPCADE'))bad.push('inside the Android app QUIT should read CLOSE ARPCADE')}
finally{P.text=ot;if(!had)delete window.ArpNative;S.screen=keep[0];S.mlv=keep[1];S.menuIdx=keep[2]}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' QUIT: BACK TO THE TITLE in a browser, CLOSE ARPCADE where QUIT closes the app'})()
