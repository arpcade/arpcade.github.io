(async()=>{const G=ARP.game,S=G.S,M=G.menu,bad=[],tap=k=>{G.press(k);G.release(k)},KN=['DRIVE','FILTER','MOTION','STUTTER','DELAY','REVERB'];if(S.screen==="boot")G.enterPlay();if(S.playing){S.screen="play";tap("select")}
/* (Build 77) EFFECTS: the six kinds are walked as ONE line in every layout (two rows of three where the letters are drawn larger: this gate's own size). ▼ from each tab goes to the dials of the kind shown and never changes the kind; ▲ comes back to its own tab; every control can be reached with the arrows alone */
const keep=[S.fxCat,S.ctl],ei=M.findIndex(m=>m.k==='EFFECTS'),at=(cat,ctl)=>{S.naming=null;S.pickList=null;S.screen='menu';S.menuIdx=ei;S.mlv=1;S.editing=false;S.fxCat=cat;S.ctl=ctl},cs=()=>G.ctls('EFFECTS');
try{const two=cs()[0].box()[3]===25;
 for(let c=0;c<6;c++){at(c,0);tap('down');if(S.fxCat!==c)bad.push('▼ from '+KN[c]+' showed '+KN[S.fxCat]);else if(S.ctl===0||!cs()[S.ctl].fx)bad.push('▼ from '+KN[c]+' did not go to its dials');else{tap('up');if(S.ctl!==0||S.fxCat!==c)bad.push('▲ from '+KN[c]+"'s dial went to "+KN[S.fxCat]+' · '+cs()[S.ctl].n)}}
 at(0,0);const walk=[0];for(let i=0;i<6;i++){tap('right');walk.push(S.fxCat)}for(let i=0;i<5;i++){tap('left');walk.push(S.fxCat)}if(walk.join('')!=='012345543210'||S.ctl!==0||S.mlv!==1)bad.push('◀▶ walked the kinds '+walk.join(' '));
 tap('left');if(S.mlv!==0)bad.push('◀ from DRIVE did not go back to the list');
 /* every control of every kind, from the page as it opens, by the arrows alone (and A, arrow, A on the tabs) */
 const seen=new Set(['0:0']),q=[[0,0]],n=cs().length;while(q.length){const [cat,ctl]=q.shift(),note=()=>{const key=S.fxCat+':'+S.ctl;if(S.mlv===1&&S.screen==='menu'&&!seen.has(key)){seen.add(key);q.push([S.fxCat,S.ctl])}};
  for(const k of ['up','down','left','right']){at(cat,ctl);tap(k);note()}if(ctl===0)for(const k of ['left','right']){at(cat,ctl);tap('a');tap(k);tap('a');note()}}
 const miss=[];for(let c=0;c<6;c++){S.fxCat=c;const m=cs().filter((x,i)=>!seen.has(c+':'+i)).map(x=>x.n);if(m.length)miss.push(KN[c]+': '+m.join(', '))}
 if(seen.size!==6*n)bad.push('the arrows reach '+seen.size+' of '+6*n+' controls; never '+miss.join(' / ').slice(0,300));
 var said=(two?'two rows':'one row')+', '+seen.size+' of '+6*n+' reached'}catch(e){bad.push('threw '+(e&&e.message||e))}
finally{S.editing=false;[S.fxCat,S.ctl]=keep;S.mlv=0;S.screen='play'}
return (bad.length?'FAIL '+bad.slice(0,8).join('; '):'ok')+' EFFECTS TABS ARE ONE LINE (Build 77): ▼ from each of the six kinds goes to its own dials, ▲ comes back to its tab, ◀▶ walk DRIVE … REVERB and ◀ from DRIVE returns to the list; every control is reached by the arrows ('+said+')'})()
