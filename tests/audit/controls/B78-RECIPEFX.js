(async()=>{try{const G=ARP.game,bad=[],i=G.factory.findIndex(f=>f.name==='FULL CIRCLE'),f=G.factory[i],play=()=>G.recipeLines(i).filter(l=>l[0]==='PLAY').map(l=>l[1]);
if(!f)return 'FAIL set-up: no FULL CIRCLE';if(f.fxe||f.fxd)return 'FAIL set-up: FULL CIRCLE carries EVOLUTION or dials of its own';const p0=play(),fx0=f.fx;
/* a FACTORY preset as the owner's A SAVE keeps it since Build 76: EVOLUTION on DELAY and REVERB, FEEDBACK at 8, the DELAY TIME a step on, a dial left at home (not listed) */
f.fxe={dly:60,rvb:30};f.fxd={efb:8,etime:3,vsize:5};const p1=play();
/* the same TIME on a PING PONG preset reads as the EFFECTS page reads it: PING plays its echoes at half the time, with DELAY too both */
f.fx=fx0.filter(x=>x[0]!=='delay').concat([['ping',4]]);const p2=play();f.fx=fx0.filter(x=>x[0]!=='ping').concat(fx0.some(x=>x[0]==='delay')?[]:[['delay',4]],[['ping',4]]);const p3=play();f.fx=fx0;delete f.fxe;delete f.fxd;const p4=play();
for(const w of ['DELAY EVOLUTION 60%','REVERB EVOLUTION 30%','FEEDBACK 8','DELAY TIME 3/4'])if(!p1.includes(w))bad.push('the recipe does not say '+w);
if(!p2.includes('DELAY TIME 3/8'))bad.push('PING PONG alone: the recipe reads '+p2.filter(l=>/TIME/.test(l)).join(', ')+' (the EFFECTS page reads 3/8)');
if(!p3.includes('DELAY TIME 3/4+3/8'))bad.push('DELAY and PING PONG: the recipe reads '+p3.filter(l=>/TIME/.test(l)).join(', ')+' (the EFFECTS page reads 3/4+3/8)');
if(p1.some(l=>/SIZE/.test(l)))bad.push('a dial left at home is listed');if(p1[0]!==p0[0])bad.push('the effects line itself changed');if(p1.length!==p0.length+4)bad.push('the recipe has '+(p1.length-p0.length)+' more lines (4 is right)');
if(JSON.stringify(p4)!==JSON.stringify(p0))bad.push('set-up: the row was not put back');
const more=G.factory.filter((q,k)=>!q.fxe&&!q.fxd&&G.recipeLines(k).filter(l=>l[0]==='PLAY').length!==1).map(q=>q.name);if(more.length)bad.push('more than one effects line on '+more.slice(0,3).join(', '));
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE RECIPE lists EVOLUTION and the effect dials (Build 78): one line each under EFFECTS (DELAY EVOLUTION 60%, FEEDBACK 8, DELAY TIME 3/4), the TIME on a PING PONG preset as the EFFECTS page reads it (3/8, 3/4+3/8); a dial at home is not listed; every shipped preset reads as before'}catch(e){return 'FAIL B78-RECIPEFX the check itself broke: '+(e&&e.stack||e)}})()
