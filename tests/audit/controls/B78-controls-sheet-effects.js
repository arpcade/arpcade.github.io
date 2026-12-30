(async()=>{const G=ARP.game,S=G.S,bad=[],w=['ZERO','ONE','TWO','THREE','FOUR','FIVE','SIX','SEVEN','EIGHT','NINE','TEN'];
const keep={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,field:S.field,fxCat:S.fxCat};if(S.screen==='boot')G.enterPlay();
S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='EFFECTS');S.mlv=1;S.ctl=S.field=0;S.fxCat=0;
/* what the game holds: the kinds of effect, each one's EVOLUTION and its dials, and the choices on each punch button */
const c0=G.ctls('EFFECTS'),kinds=c0.find(x=>x.n==='KIND').count(),dials=new Set(),picks=new Set();
for(let k=0;k<kinds;k++){S.fxCat=k;const c=G.ctls('EFFECTS'),v=c.filter(x=>x.k==='value');if(!v.length||v[v.length-1].n!=='EVOLUTION')bad.push('kind '+k+' does not end with EVOLUTION');dials.add(v.length-1);c.filter(x=>/^PUNCH/.test(x.n)).forEach(x=>picks.add(x.count()))}
Object.assign(S,keep);
const rows=[...document.querySelectorAll('#help .row, .grp .row')].map(r=>r.textContent.replace(/\s+/g,' ').trim()),row=rows.find(t=>/EFFECTS:/.test(t))||'',all=rows.join(' // ');
if(dials.size!==1||picks.size!==1)bad.push('the kinds differ: dials '+[...dials]+' choices '+[...picks]);
const want=['any of '+[...picks][0]+' on any button'];   // (Build 84, Zac 12-29: "super minimal and sleek ... you don't need to overly describe things here") the sheet says how many there are and where, nothing more
for(const p of want)if(!row.includes(p))bad.push('the CONTROLS sheet\'s EFFECTS row does not say "'+p.trim()+'": '+row.slice(0,160));
if(/lights on the game screen open EFFECTS/i.test(all))bad.push('the CONTROLS sheet still says the A B X Y lights on the game screen open EFFECTS (a click there plays or stops the music)');
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE CONTROLS SHEET SAYS WHAT EFFECTS HOLDS (Build 78): '+kinds+' kinds of effect, each with EVOLUTION and '+[...dials][0]+' dials, any of '+[...picks][0]+' on any button, counted from the game; and no line says the lights on the game screen open EFFECTS'})()
