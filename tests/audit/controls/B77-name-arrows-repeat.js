(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],fr=n=>new Promise(r=>{let i=0;const f=()=>++i>=(n||2)?r():requestAnimationFrame(f);requestAnimationFrame(f)}),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const keep=G.capture(),sv=JSON.stringify(G.saves());S.pickList=null;S.recipe=false;S.editing=false;S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='SAVES');S.mlv=0;tap('a');tap('down');S.bank=0;await fr(2);
/* naming a preset (22 places), the cursor on the last place */
const ch=Array(22).fill(' ');S.naming={slot:98,ch,pos:21,was:'',ch0:ch.join('')};await fr(2);
/* (Build 77) ◀ held: its repeats move the place, as held ▲▼ turn the letter; both stop at the ends */
for(let i=0;i<10;i++)G.press('left',true);if(!S.naming)return 'FAIL set-up: the name closed';const p1=S.naming.pos;if(p1!==11)bad.push('ten repeats of a held ◀ moved the place from 22 to '+(p1+1)+' (12 is right)');
for(let i=0;i<30;i++)G.press('left',true);if(S.naming.pos!==0)bad.push('held ◀ did not stop on the first place');for(let i=0;i<40;i++)G.press('right',true);if(S.naming.pos!==21)bad.push('held ▶ did not stop on the last place');
tap('left');if(S.naming.pos!==20)bad.push('a tap of ◀ no longer moves one place');G.press('up',true);if(S.naming.ch[20]===' ')bad.push('a held ▲ no longer turns the letter');
tap('b');if(S.naming)bad.push('B did not leave the name');if(JSON.stringify(G.saves())!==sv)bad.push('the saves changed');G.loadPatch(keep);S.screen='play';S.mlv=0;await fr(2);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' NAMING: HELD ◀▶ REPEAT (Build 77): across the 22 places of a name a held ◀ or ▶ walks on, as held ▲▼ turn the letter, and stops at either end; a tap still moves one place; B leaves and nothing is kept'})()
