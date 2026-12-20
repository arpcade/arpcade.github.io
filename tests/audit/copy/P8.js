(async()=>{const G=ARP.game,S=G.S,P=ARP.gfx.Hi.prototype,ot=P.text,bad=[],seen=new Set(),fr=()=>new Promise(r=>requestAnimationFrame(r));
if(S.screen==='boot')G.enterPlay();const keep=[S.screen,S.mlv,S.menuIdx,S.engine,S.sound.slice()];
P.text=function(s,x,y,o){seen.add(String(s));return ot.call(this,s,x,y,o)};
try{S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='SOUND');S.mlv=0;await fr();for(let e=0;e<3;e++){S.engine=e;for(let s=0;s<ARP.slots.list[e].length;s++){S.sound[e]=s;await fr()}}}
finally{P.text=ot;S.engine=keep[3];S.sound=keep[4];S.screen=keep[0];S.mlv=keep[1];S.menuIdx=keep[2]}
const t=[...seen].filter(s=>/^[AR] [\d.]/.test(s));if(t.length<6)bad.push('the envelope read-outs were not drawn ('+t.length+')');
for(const s of t){if(/^[AR] \./.test(s))bad.push('no leading zero: "'+s+'"');else if(!/^[AR] (\d+ MS|\d\.\d\d? S|\d\d\.\d S)$/.test(s))bad.push('odd time: "'+s+'"')}
return (bad.length?'FAIL '+bad.slice(0,6).join('; '):'ok')+' SOUND: times under a second keep their zero (R 0.12 S), like every other number on the instrument ('+t.length+' read-outs)'})()
