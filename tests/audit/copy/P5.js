(async()=>{const G=ARP.game,S=G.S,P=ARP.gfx.Hi.prototype,ot=P.text,bad=[],seen=[],fr=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
if(S.screen==='boot')G.enterPlay();const keep=[S.screen,S.mlv,S.menuIdx];
P.text=function(s,x,y,o){seen.push(String(s));return ot.call(this,s,x,y,o)};
try{S.screen='menu';S.mlv=0;S.menuIdx=G.menu.findIndex(m=>m.k==='ABOUT');await fr()}finally{P.text=ot;S.screen=keep[0];S.mlv=keep[1];S.menuIdx=keep[2]}
const want=['ARPCADE IS AN INSTRUMENT.','WHAT YOU MAKE WITH IT IS YOURS.','PLAY IT AND USE IT HOWEVER YOU WANT.'];
for(const l of want)if(!seen.includes(l))bad.push('ABOUT does not draw "'+l+'"');
const sent=seen.filter(s=>/ (IS|YOU|IT|TO|WITH|AND|A|AN|THE)$/.test(s)&&/^[A-Z .,]+$/.test(s)&&s.length>12);if(sent.length)bad.push('a line breaks inside a sentence: "'+sent[0]+'"');
for(const l of want)if(l.length*(6*.74+.35)>187)bad.push('too wide for the panel: '+l);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' ABOUT: the ownership statement is three whole sentences, one to a line'})()
