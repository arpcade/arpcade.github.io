(async()=>{const G=ARP.game,S=G.S,P=ARP.gfx.Hi.prototype,ot=P.text,bad=[],seen=new Set(),fr=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
if(S.screen==='boot')G.enterPlay();S.screen='play';S.mlv=0;const sw=S.swirl.a;
P.text=function(s,x,y,o){seen.add(String(s));return ot.call(this,s,x,y,o)};
try{G.press('a');S.swirl.a=true;await fr()}finally{P.text=ot;S.swirl.a=sw;S.heldUsed=true;G.release('a');await fr()}
if(!seen.has('STICK BLENDS · D-PAD ▶ BUTTONS'))bad.push('the blend panel does not read STICK BLENDS · D-PAD ▶ BUTTONS ('+[...seen].filter(s=>/STICK|D-PAD/.test(s)).join(' | ')+')');
const col=[...seen].filter(s=>/[A-Z]: ?[A-Z]/.test(s));if(col.length)bad.push('a colon between words: "'+col[0]+'"');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' the blend panel: STICK BLENDS · D-PAD ▶ BUTTONS — a key and where it leads, written as SELECT ▶ PLAY is, with no colon'})()
