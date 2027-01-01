(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};if(S.screen==="boot")G.enterPlay();
/* (Build 88) stopped, the BASS world's globe goes to the full globe a fresh load shows (it kept the light of the moment of the stop: full after one stop, half dark after another) */
const keep=G.capture(),was=S.playing,st0=localStorage.getItem('arpcade.v1');let at=null,rest=null;const ph=()=>{const W0=G.worlds[0];return W0.ecN==null?null:((W0.ecN+(W0.ecR||0))%16+16)%16};
try{S.screen='play';S.mlv=0;if(S.playing){tap('select');await w(200)}G.loadFactory(G.factory.findIndex(f=>f.name==='LOCKED ORBIT'));S.screen='play';S.cx=6;S.bpm=200;au.setTempo(200);await w(200);tap('select');
 for(let i=0;i<40;i++){await w(150);const W0=G.worlds[0];if(W0.ecN!=null&&((W0.ecN%16)+16)%16!==8&&i>8)break}at=G.worlds[0].ecN;tap('select');await w(1500);rest=ph();
 if(at==null)bad.push('the globe was never drawn: nothing proven');else if(((at%16)+16)%16===8)bad.push('the light stood at full when the music stopped: nothing proven');else if(rest===null||Math.abs(rest-8)>.01)bad.push('a second and a half after the stop the light stands at '+(rest===null?'nothing':rest.toFixed(2))+' of 16, not at the full globe (8): it stopped at '+(((at%16)+16)%16));
}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{S.screen='play';S.mlv=0;if(S.playing!==was)tap('select');G.loadPatch(keep);S.screen='play';await w(60);if(st0===null)localStorage.removeItem('arpcade.v1');else localStorage.setItem('arpcade.v1',st0)}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' AT REST THE BASS GLOBE IS FULL (Build 88): stopped with the light at step '+(at==null?'?':((at%16)+16)%16)+' of 16, it rests at '+(rest==null?'?':rest.toFixed(2))+' (8 = the full globe)'})()
