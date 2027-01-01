(async()=>{const G=ARP.game,S=G.S,bad=[],w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};if(S.screen==="boot")G.enterPlay();
/* (Build 88) after SELECT the picture shows no step until the first one of the new run is heard: the first frames showed the last step of the run before (its number in STEP, the playhead on its place) */
const keep=G.capture(),was=S.playing,st0=localStorage.getItem('arpcade.v1'),W0=G.worlds[0],od=W0.draw;let fr=null;const said=[];
try{W0.draw=function(g,c){if(fr)fr.push(c.stepNow);return od.call(this,g,c)};S.screen='play';S.mlv=0;if(S.playing){tap('select');await w(200)}G.loadFactory(G.factory.findIndex(f=>f.name==='LOCKED ORBIT'));S.screen='play';await w(200);
 for(const gap of [2600,400]){tap('select');await w(1500);tap('select');await w(gap);fr=[];tap('select');await w(450);const a=fr.slice();fr=null;tap('select');await w(250);
  const first=a.findIndex(v=>v===0),old=a.slice(0,first<0?a.length:first).filter(v=>v>0).length;said.push('stopped '+gap/1000+' s: '+a.slice(0,8).join(' '));
  if(a.length<8)bad.push('only '+a.length+' frames after SELECT: nothing proven');else if(first<0)bad.push('step 0 was never shown after a stop of '+gap/1000+' s');else if(old)bad.push(old+' frames after SELECT showed a step of the run before (stopped '+gap/1000+' s: '+a.slice(0,8).join(' ')+')')}
}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{W0.draw=od;S.screen='play';S.mlv=0;if(S.playing!==was)tap('select');G.loadPatch(keep);S.screen='play';await w(60);if(st0===null)localStorage.removeItem('arpcade.v1');else localStorage.setItem('arpcade.v1',st0)}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' NO OLD STEP AFTER SELECT (Build 88): the frames after a restart show no step, then step 0 ('+said.join(' | ')+')'})()
