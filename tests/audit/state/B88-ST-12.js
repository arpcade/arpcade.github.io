/* (Build 88 audit, ST-12) A NUMBER PAST THE END OF A LIST IS THE LIST'S HOME, NOT ITS LAST ENTRY: a save from a later build with more sounds, beats or grooves (or a damaged one) opened on the last of each. Every number inside a list loads as it always did */
(()=>{const G=ARP.game,S=G.S,P=ARP.arp.PATTERNS,bad=[];if(S.screen==='boot')G.enterPlay();const keep=G.capture(),was=S.playing,brk=S.screen,J=o=>JSON.parse(JSON.stringify(o));
try{if(S.playing){G.press('select');G.release('select')}G.loadFactory(3);const p0=J(G.capture()),nS=S.shape[0].length,nB=G.beats.length,nP=P.length,load=f=>{const p=J(p0);f(p);G.loadFactory(9);G.loadPatch(p)};
 /* past the end (and before the start): the home of each list */
 for(const v of [3,9,-1,1e9]){load(p=>p.engine=v);if(S.engine!==0)bad.push('engine '+v+' opened engine '+S.engine)}
 for(const v of [nS,nS+13,999,-2]){load(p=>p.sound=[v,v,v]);if(S.sound.join()!=='0,0,0')bad.push('sound '+v+' opened seats '+S.sound.join())}
 for(const v of [nP,999,-1]){load(p=>{p.patId='no such groove';p.pattern=v});if(S.pattern!==0)bad.push('a groove unknown by name, number '+v+', opened '+P[S.pattern].id)}
 for(const v of [5,7,-1]){load(p=>p.bass=v);if(S.bass!==0)bad.push('bass '+v+' opened bass mode '+S.bass)}
 for(const v of [nS,500,-4]){load(p=>{p.bass=2;p.bassSnd=v});if(S.bassSnd!==11)bad.push('bass sound '+v+' opened seat '+S.bassSnd)}
 for(const v of [nB,40,400,-3]){load(p=>p.drums=v);if(S.drums!==0)bad.push('beat '+v+' opened '+(G.beats[S.drums]||{}).name);load(p=>{p.dial78swing=1;p.swLock=v});if(S.swLock!==0)bad.push('a swing kept with beat '+v+' reads as beat '+S.swLock)}
 /* inside the lists: every number is itself */
 for(let v=0;v<3;v++){load(p=>p.engine=v);if(S.engine!==v)bad.push('engine '+v+' loads as '+S.engine)}
 for(let v=0;v<nS;v++){load(p=>{p.engine=1;p.sound=[v,v,v]});if(S.sound.join()!==[v,v,v].join())bad.push('seat '+v+' loads as '+S.sound.join());load(p=>{p.bass=2;p.bassSnd=v});if(S.bassSnd!==v)bad.push('bass seat '+v+' loads as '+S.bassSnd)}
 for(let v=0;v<nP;v++){load(p=>{p.patId='no such groove';p.pattern=v});if(S.pattern!==v)bad.push('groove number '+v+' loads as '+S.pattern)}
 for(let v=0;v<5;v++){load(p=>p.bass=v);if(S.bass!==(window.ARP_OWNER===true&&v===1?4:v))bad.push('bass mode '+v+' loads as '+S.bass)}
 for(let v=0;v<nB;v++){load(p=>p.drums=v);if(S.drums!==v)bad.push('beat '+v+' loads as '+S.drums);load(p=>{p.dial78swing=1;p.swLock=v});if(S.swLock!==v)bad.push('swing lock '+v+' loads as '+S.swLock)}
}catch(e){bad.push('threw '+String(e&&e.message||e))}finally{G.loadPatch(keep);S.screen=brk==='boot'?'play':brk;if(S.playing!==was){const x=S.screen;S.screen='play';G.press('select');G.release('select');S.screen=x}}
return (bad.length?'FAIL '+bad.slice(0,8).join('; '):'ok')+' ST-12 a number past the end of a list (engine, sound, bass sound, bass mode, beat, groove) loads as the list\'s home, not its last entry; every number inside the lists loads as itself'})()
