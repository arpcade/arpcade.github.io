/* (Build 88 audit, ST-1) THE GAME OPEN TWICE SHARES ONE LIST: a list written by another copy (a second tab, the installed page) is read in, and a SAVE here adds to it instead of erasing it */
(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],SK='arpcade.saves.v1',frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,saveSel:S.saveSel,presetName:S.presetName,userLoaded:S.userLoaded},st0=localStorage.getItem(SK),kp0=localStorage.getItem('arpcade.saves.kept'),mem0=G.saves().slice(),list=()=>{try{const a=JSON.parse(localStorage.getItem(SK)||'[]');return Array.isArray(a)?a:[]}catch(e){return []}};
/* what a browser does in every OTHER page of the site when one page writes the store */
const other=v=>{localStorage.setItem(SK,v);dispatchEvent(new StorageEvent('storage',{key:SK,newValue:v}))},count=()=>G.saves().filter(Boolean).length;
try{const a=93,b=94;if(G.saves()[a]||G.saves()[b])bad.push('slots '+(a+1)+' and '+(b+1)+' were not empty to start with');else{
 const L=list();while(L.length<99)L.push(null);L[a]={name:'ST1 OTHER COPY',patch:G.capture()};other(JSON.stringify(L));await frame();
 if(!G.saves()[a]||G.saves()[a].name!=='ST1 OTHER COPY')bad.push('a save written by another copy of the game is not seen here');
 S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=G.ctls('SAVES').findIndex(c=>c.k==='saves');S.bank=0;S.recipe=false;S.saveSel=b;S.replaceUntil=0;S.saveMsgUntil=0;S.userLoaded=-1;await frame();tap('x');await frame();if(S.naming)tap('a');await frame();
 const now=list();if(!now[b])bad.push('X on an empty slot did not save it');if(!now[a])bad.push('the SAVE here erased the save the other copy had made');
 /* the slot loaded here, written over there: it is no longer the one you have (X asks to REPLACE, and a new name) */
 if(now[b]){if(S.userLoaded!==b)bad.push('after the SAVE the slot is not the one you have');const L2=list();L2[b]={name:'ST1 REPLACED',patch:Object.assign({},L2[b].patch,{bpm:L2[b].patch.bpm===90?91:90})};other(JSON.stringify(L2));await frame();if(G.saves()[b]&&G.saves()[b].name==='ST1 REPLACED'&&S.userLoaded===b)bad.push('a slot the other copy wrote over still counts as the one you have')}
 /* another key, a key taken away, a list that cannot be read, a thing that is not a list: nothing here changes */
 const n0=count(),j0=JSON.stringify(G.saves().map(x=>x&&x.name));for(const [k,v] of [['arpcade.v1','[]'],[SK,null],[SK,''],[SK,'[{"name":"CUT SH'],[SK,'{"a":1}'],[SK,'7']]){try{dispatchEvent(new StorageEvent('storage',{key:k,newValue:v}))}catch(e){bad.push('threw on '+k+' = '+v)}}
 if(count()!==n0||JSON.stringify(G.saves().map(x=>x&&x.name))!==j0)bad.push('a store event that is not a readable list of saves changed the list here')}}
catch(e){bad.push('threw '+String(e&&e.message||e).slice(0,120))}
finally{S.naming=null;S.replaceUntil=0;S.saveMsgUntil=0;if(st0===null)localStorage.removeItem(SK);else localStorage.setItem(SK,st0);if(kp0===null)localStorage.removeItem('arpcade.saves.kept');else localStorage.setItem('arpcade.saves.kept',kp0);const m=G.saves();for(let i=0;i<m.length;i++)m[i]=mem0[i];Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' ST-1 the game open twice: a save made in another copy is seen here, and the next SAVE here keeps it'})()
