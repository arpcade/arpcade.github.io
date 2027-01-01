(async()=>{const G=ARP.game,S=G.S,R=ARP.arp,bad=[],w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};if(S.screen==="boot")G.enterPlay();
/* (Build 88) the BASS world's circles stand on the steps that sound. A written line places its own notes, and the orbit drew the groove's marks: circles that never lit, and the lit ones between
   them (TIDAL LOCK: marks on 0 4 8 12, notes on 1 5 9 13). The world is now handed the steps of the pass being heard; at rest those of the pass PLAY will start */
const keep=G.capture(),was=S.playing,st0=localStorage.getItem('arpcade.v1'),W0=G.worlds[0],od=W0.draw;let own,seen=0,dead=0,miss=0;const said=[];
try{W0.draw=function(g,c){own=c.own;return od.call(this,g,c)};S.screen='play';S.mlv=0;if(S.playing){tap('select');await w(200)}
 for(const f of G.factory.filter(f=>f.eng===0&&f.dir==='tune')){G.loadFactory(G.factory.indexOf(f));S.screen='play';own=undefined;await w(260);
  if(!Array.isArray(own)){bad.push(f.name+': the world was handed no steps of its own ('+own+')');continue}
  const n=own.length,mul=R.RATES[S.rate].mul,heard=new Array(n).fill(0);for(const e of G.simNotes(4).notes){const st=e.t/mul,k=Math.round(st);if(Math.abs(st-k)<.26&&k<n)heard[k]++}
  const d=own.filter((h,q)=>h&&!heard[q]).length,m=heard.filter((h,q)=>h&&!own[q]).length;seen++;dead+=d;miss+=m;if(f.name==='TIDAL LOCK')said.push('TIDAL LOCK '+own.map(h=>h?1:0).join(''));if(d||m)bad.push(f.name+': '+d+' circles on steps its first pass does not sound, '+m+' sounding steps without one')}
 if(seen<8)bad.push('only '+seen+' written BASS lines were looked at');
}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{W0.draw=od;S.screen='play';S.mlv=0;if(S.playing!==was)tap('select');G.loadPatch(keep);S.screen='play';await w(60);if(st0===null)localStorage.removeItem('arpcade.v1');else localStorage.setItem('arpcade.v1',st0)}
return (bad.length?'FAIL '+bad.slice(0,5).join('; '):'ok')+' THE BASS ORBIT MARKS THE STEPS THAT SOUND (Build 88): on '+seen+' written lines, '+dead+' circles on silent steps and '+miss+' sounding steps without a circle ('+said.join(' ')+')'})()
