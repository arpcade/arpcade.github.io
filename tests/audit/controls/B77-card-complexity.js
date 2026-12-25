(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const keep=G.capture();S.naming=null;S.pickList=null;S.recipe=false;S.editing=false;if(S.playing){S.screen='play';tap('select')}
/* (Build 77) THE RECIPE of every FACTORY preset, read before anything is loaded: asking must leave the running game as it was */
const sig=()=>JSON.stringify(G.capture())+JSON.stringify(G.simNotes(2).notes),s0=sig(),said=G.factory.map((f,i)=>{const l=G.recipeLines(i).find(q=>/ · CX\d$/.test(q[1]));return l?+l[1].slice(-1):0});
if(sig()!==s0)bad.push('reading the recipes changed the running game');
/* and each names the COMPLEXITY the preset really loads at */
const off=[];G.factory.forEach((f,i)=>{G.loadFactory(i);if(said[i]!==S.cx)off.push(f.name+' says CX'+said[i]+', loads at CX'+S.cx)});if(off.length)bad.push(off.length+' of '+G.factory.length+' recipes name another COMPLEXITY than the preset loads at: '+off.slice(0,4).join(', '));
/* the PRESETS card of one of them (FULL CIRCLE: kept at 2, plays at its machine's HOME) */
const fi=G.factory.findIndex(f=>f.name==='FULL CIRCLE');G.loadFactory(fi);const cx=S.cx;S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='SAVES');S.mlv=0;tap('a');S.bank=1;S.facSel=fi;await fr(3);
{const P=ARP.gfx.Hi.prototype,ot=P.text,seen=[];P.text=function(s,...a){seen.push(String(s));return ot.call(this,s,...a)};await fr(3);P.text=ot;const c=seen.find(q=>/^CX\d /.test(q));if(!c)bad.push('set-up: the card shows no COMPLEXITY');else if(c.slice(0,4)!=='CX'+cx+' ')bad.push('the FULL CIRCLE card says '+c.slice(0,14)+', the preset plays at CX'+cx)}
S.bank=0;G.loadPatch(keep);S.screen='play';S.mlv=0;await fr(2);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE CARD AND THE RECIPE NAME THE COMPLEXITY THAT PLAYS (Build 77): for all '+G.factory.length+' FACTORY presets the recipe\'s CX is the one the preset loads at (a machine that writes its own rhythm comes back at its HOME), the PRESETS card says the same, and asking changes nothing of the running game'})()
