(async()=>{const G=ARP.game,S=G.S,F=G.factory,M=G.menu,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),tap=k=>{G.press(k);G.release(k)},K='arpcade.ratings',J='arpcade.ratings.journal';
if(!ARP.owner)return 'ok B78-OWN ratings said and kept: the owner\'s build only (nothing to check in this one)';
if(S.screen==='boot')G.enterPlay();if(S.playing)tap('select');
const ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,recipe:S.recipe,editing:S.editing},st0=localStorage.getItem(K),j0=localStorage.getItem(J),dash=v=>v==null?'-':String(v),said=()=>performance.now()/1000<S.toastUntil?S.toast:'',hist=()=>{try{const a=JSON.parse(localStorage.getItem(J)||'[]');return Array.isArray(a)?a:[]}catch(e){return []}},back=n=>{if(typeof ARP.ratingsBack==='function')ARP.ratingsBack(n)};
try{/* (Build 78, Zac 12-25) FACTORY: a preset with no rating yet, one ▶ then one ◀: each change is said over the hint bar and kept in the history */
 const i=F.findIndex(f=>ARP.ratings().factory[f.name]==null),nm=(F[i<0?0:i]||{}).name;S.screen='menu';S.menuIdx=M.findIndex(m=>m.k==='SAVES');S.mlv=1;S.ctl=0;S.bank=1;S.recipe=false;S.editing=false;S.facSel=Math.max(0,i);S.toastUntil=0;await frame();
 const r0=ARP.ratings().factory[nm],h0=hist().length;tap('right');await frame();const r1=ARP.ratings().factory[nm],w1=nm+' '+dash(r0)+' > '+dash(r1);
 if(said()!==w1)bad.push('one ▶ changed '+nm+' from '+dash(r0)+' to '+dash(r1)+' and the hint bar says "'+said()+'" (wanted "'+w1+'")');
 const e1=hist()[hist().length-1];if(hist().length!==h0+1||!e1||e1[1]!=='fac'||e1[2]!==nm||e1[3]!==(r0==null?null:r0)||e1[4]!==r1)bad.push('the change is not in the history: '+JSON.stringify(e1||null));
 S.toastUntil=0;tap('left');await frame();const r2=ARP.ratings().factory[nm];if(said()!==nm+' '+dash(r1)+' > '+dash(r2))bad.push('◀ says "'+said()+'"');
 /* the history puts back the first of the two: the rating it had, a dash if it had none, and stored */
 if(typeof ARP.ratingsBack!=='function')bad.push('nothing can put a change back (ARP.ratingsBack)');else{ARP.ratingsBack(2);await frame();const r3=ARP.ratings().factory[nm];let st={};try{st=(JSON.parse(localStorage.getItem(K))||{}).fac||{}}catch(e){}
  if(r3!==r0)bad.push('putting the first change back left '+nm+' at '+dash(r3)+' (it was '+dash(r0)+')');if(st[nm]!==r0)bad.push('the rating put back is not stored ('+dash(st[nm])+')')}
 /* ENGINE: a sound is named as the list names it, without its engine */
 S.menuIdx=M.findIndex(m=>m.k==='ENGINE');S.mlv=1;S.editing=false;await frame();S.ctl=G.ctls('ENGINE').findIndex(c=>c.n==='SOUND');S.toastUntil=0;await frame();const sn0=ARP.ratings().sounds;tap('right');await frame();let sn1=ARP.ratings().sounds,ch=Object.keys(sn1).find(k=>sn1[k]!==sn0[k]);if(!ch){S.toastUntil=0;tap('left');await frame();sn1=ARP.ratings().sounds;ch=Object.keys(sn1).find(k=>sn1[k]!==sn0[k])}
 if(!ch)bad.push('▶ on an ENGINE sound changed no rating');else{const w=ch.split(' · ').pop()+' '+dash(sn0[ch])+' > '+dash(sn1[ch]);if(said()!==w)bad.push('an ENGINE sound rated: the hint bar says "'+said()+'" (wanted "'+w+'")');back(1);await frame();if(ARP.ratings().sounds[ch]!==sn0[ch])bad.push('the sound was not put back ('+dash(ARP.ratings().sounds[ch])+')')}}
catch(e){bad.push('threw '+String(e&&e.message||e).slice(0,120))}
if(st0===null)localStorage.removeItem(K);else localStorage.setItem(K,st0);if(j0===null)localStorage.removeItem(J);else localStorage.setItem(J,j0);S.toastUntil=0;Object.assign(S,ui);await frame();
return (bad.length?'FAIL '+bad.join('; '):'ok')+' B78-OWN every rating change is said over the hint bar (NAME 7 > 8, a dash as -) and kept in a history that can put it back, dashes included'})()
