(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)},till=async f=>{for(let i=0;i<400&&!f();i++)await w(25)};if(S.screen==="boot")G.enterPlay();
/* (Build 77) a rebuild of the sound system lets go of every punch and forgets OCTAVE JUMP's times on the old clock: nothing stays lit with no button down, and no note leaps an octave by itself when the new clock reaches the old press time */
const keep=G.capture(),map0=JSON.stringify(S.punchMap),was=S.playing,st0=localStorage.getItem('arpcade.v1'),notes=[];
try{S.screen='play';S.mlv=0;S.rate=2;S.punchMap=Object.assign({},S.punchMap,{a:'octave'});if(!S.playing)tap('select');
 G.rebuild('test');await till(()=>au.ac&&au.ac.currentTime>1);if(!(au.ac.currentTime>1))bad.push('the sound clock does not run here');
 /* a press that is long over before the rebuild */
 G.press('a');await w(1300);G.release('a');const p=au.pkS.octave;if(!p||!(p.end>p.t0))bad.push('OCTAVE JUMP did not take the press');else{const t0=p.t0,end=p.end;await till(()=>au.ac.currentTime>end+.15);
  G.rebuild('test');au.note=function(t,m,v,d,e){if(e===S.engine)notes.push([t,m]);return ARP.audio.Audio.prototype.note.apply(this,arguments)};await till(()=>au.ac.currentTime>end+.25);delete au.note;
  const ev=G.played(),inWin=notes.filter(q=>q[0]>t0-.05&&q[0]<end+.05),leap=inWin.filter(q=>{const e=ev.find(x=>Math.abs(x.t-q[0])<1e-3);return e&&q[1]!==e.midi});
  if(!inWin.length)bad.push('no note fell in the old window (nothing proven)');if(leap.length)bad.push(leap.length+' of '+inWin.length+' notes leapt by themselves when the new clock reached the old press ('+leap.map(q=>q[1]).join(' ')+')')}
 /* a press held through the rebuild */
 G.press('a');await w(150);G.rebuild('test');if(S.punch.a)bad.push('after the rebuild A still counts as held');if(au.pkS.octave)bad.push('after the rebuild OCTAVE JUMP is still marked as sounding');
 G.release('a');await w(60);if(au.pkS.octave)bad.push('letting go after the rebuild wrote the old clock into the punch (ends at '+(+au.pkS.octave.end).toFixed(2)+', the clock reads '+au.ac.currentTime.toFixed(2)+')');if(au.punchLive('octave'))bad.push('OCTAVE JUMP stays lit with no button down')
}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{delete au.note;G.release('a');S.punchMap=JSON.parse(map0);if(S.playing!==was){S.screen='play';tap('select')}G.loadPatch(keep);S.screen='play';S.mlv=0;await w(60);if(st0===null)localStorage.removeItem('arpcade.v1');else localStorage.setItem('arpcade.v1',st0)}
return (bad.length?'FAIL '+bad.slice(0,8).join('; '):'ok')+' A REBUILD LETS GO OF THE PUNCHES (Build 77): after the sound system is rebuilt no button counts as held, OCTAVE JUMP is not lit, and a press from the old clock never comes back as a leap ('+notes.length+' notes watched)'})()
