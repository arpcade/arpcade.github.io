(async()=>{const G=ARP.game,S=G.S,F=G.factory,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)},K='arpcade.ratings',P=Storage.prototype,set0=P.setItem;
if(!ARP.owner)return 'ok B77-OWN rating not kept: the owner\'s build only (nothing to check in this one)';
if(S.screen==='boot')G.enterPlay();if(S.playing)tap('select');
const ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,recipe:S.recipe},st0=localStorage.getItem(K),said=()=>performance.now()/1000<S.toastUntil?S.toast:'',disk=n=>{try{return (JSON.parse(localStorage.getItem(K)||'{}').fac||{})[n]}catch(e){return 'unreadable'}};
try{const i=F.findIndex(f=>ARP.ratings().factory[f.name]==null),nm=(F[i<0?0:i]||{}).name;S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=0;S.bank=1;S.recipe=false;S.facSel=Math.max(0,i);S.toastUntil=0;await frame();
/* a rating the store takes: kept, and nothing is said */
tap('right');await frame();const r1=ARP.ratings().factory[nm];if(r1==null||disk(nm)!==r1)bad.push('a rating was not stored ('+r1+', stored '+disk(nm)+')');if(said()==='COULD NOT SAVE')bad.push('a stored rating says COULD NOT SAVE');
/* (Build 77) the store refuses the write (full, or blocked): the number on screen will be gone at the next start, and the page says so, as a save does */
P.setItem=function(){throw new DOMException('full','QuotaExceededError')};S.toastUntil=0;tap('right');await frame();P.setItem=set0;
if(disk(nm)!==r1)bad.push('the check itself changed the stored rating');if(said()!=='COULD NOT SAVE')bad.push('a rating the store refused: the page says "'+said()+'" ('+nm+' shows '+ARP.ratings().factory[nm]+', the store holds '+disk(nm)+')')}
catch(e){bad.push('threw '+String(e&&e.message||e).slice(0,100))}
P.setItem=set0;if(st0===null)localStorage.removeItem(K);else localStorage.setItem(K,st0);S.toastUntil=0;Object.assign(S,ui);await frame();
return (bad.length?'FAIL '+bad.join('; '):'ok')+' B77-OWN a rating the store refuses says COULD NOT SAVE (one it takes says nothing)'})()
