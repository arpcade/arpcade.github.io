(async()=>{const G=ARP.game,S=G.S,arc=ARP.arcade,P=ARP.gfx.Hi.prototype,ot=P.text,bad=[],fr=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));let seen=new Set();
if(S.screen==='boot')G.enterPlay();S.screen='play';S.mlv=0;const cal=arc.cal,playing=S.playing,line=()=>[...seen].find(s=>/^TIMING /.test(s))||'';
P.text=function(s,x,y,o){seen.add(String(s));return ot.call(this,s,x,y,o)};
try{G.press('start');G.release('start');S.menuIdx=G.menu.findIndex(m=>m.k==='ARCADE');S.mlv=0;G.press('a');G.release('a');await fr();G.press('select');G.release('select');
for(const [c,want] of [[0,'TIMING 0 MS'],[.0004,'TIMING 0 MS'],[-.0004,'TIMING 0 MS'],[.123,'TIMING +123 MS'],[-.05,'TIMING -50 MS']]){arc.cal=c;seen=new Set();await fr();const l=line();if(l.split(' · ')[0]!==want)bad.push('at '+c+' s: "'+l.split(' · ')[0]+'" (want "'+want+'")')}}
finally{P.text=ot;arc.cal=cal;if(S.screen==='arcade'){G.press('start');G.release('start')}if(S.playing!==playing){S.screen='play';G.press('select');G.release('select')}S.mlv=0;S.screen='play'}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' ARCADE SETTINGS: the timing line reads 0 MS at zero, +n and -n either side — never +0'})()
