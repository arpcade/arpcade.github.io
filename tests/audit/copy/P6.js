(async()=>{const G=ARP.game,S=G.S,au=G.au,P=ARP.gfx.Hi.prototype,ot=P.text,bad=[],seen=[],fr=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
if(S.screen==='boot')G.enterPlay();S.screen='play';S.mlv=0;
P.text=function(s,x,y,o){seen.push(String(s));return ot.call(this,s,x,y,o)};
const km=JSON.stringify(S.punchMap);S.punchMap={a:'octave',b:'echo',x:'repeat',y:'filter',up:'freeze',down:'tape',left:'gate',right:'wash'};try{G.press('b');G.press('down');await fr()}finally{P.text=ot;G.release('b');G.release('down');await fr();S.punchMap=JSON.parse(km)}
const want=['B · ','ECHO THROW','▼ · ','TAPE STOP'];for(const s of want)if(!seen.includes(s))bad.push('the play screen does not write "'+s+'" while B and ▼ are held ('+seen.filter(t=>/·|THROW|STOP/.test(t)).slice(0,6).join(' | ')+')');
if(seen.some(s=>/STICK|SLIDER|SWIRL/.test(s)))bad.push('a rack\'s panel words are still drawn');
const col=seen.filter(s=>/[A-Z]: ?[A-Z]/.test(s));if(col.length)bad.push('a colon between words: "'+col[0]+'"');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' (Build 69; Build 70: the d-pad too) a punch is named on the play screen as a button and where it leads — B · ECHO THROW, ▼ · TAPE STOP — the way SELECT ▶ PLAY is written, with no colon and no panel'})()
