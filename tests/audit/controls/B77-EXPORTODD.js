(async()=>{try{const G=ARP.game,S=G.S,bad=[],J=JSON.stringify,tap=k=>{G.press(k);G.release(k)},keep=G.capture(),kx=S.exportBars,ks=S.screen,km=[S.menuIdx,S.mlv,S.ctl];if(S.screen==='boot')G.enterPlay();
const seed=s=>{let h=2166136261;for(let i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619)>>>0;return 1000+h%1000000000},mk=n=>Array.from({length:n},(_,i)=>'0.'+(1+i%7)+'.4 8.'+(1+(i+2)%7)+'.4').join('|');
const C=G.ctls('EXPORT'),bi=C.findIndex(c=>c.n==='BARS'),ex=C[bi],f=G.factory.find(x=>x.name==='MIDNIGHT SEQUENCE')||G.factory.find(x=>x.dir==='tune');G.applyFactory(f);const base=G.capture();
const bars=()=>+(/_(\d+)bars?$/.exec(G.exportName())||[])[1],files=()=>{const o=[];for(let i=0;i<5;i++)if(!ex.skip(i)){S.exportBars=i;o.push(bars())}return o};
const load=(n,rate)=>{const line=mk(n),p=Object.assign({},base,{line,machSeed:seed(line),rate:rate===undefined?1:rate,plen:1,life:0,drift:0,evo:0,was:0,poly:0,auto:false});delete p.mach;G.loadPatch(p);S.exportBars=0;S.toast='';S.toastUntil=0};
/* a written line of any length up to 16 bars: the shortest file is the line once, every step is another file of whole lines, none longer than 16 bars */
for(const [n,want] of [[1,[1,2,4,8,16]],[2,[2,4,8,16]],[4,[4,8,16]],[8,[8,16]],[16,[16]],[3,[3,6,15]],[5,[5,15]],[6,[6,12]],[7,[7,14]],[9,[9]],[12,[12]],[15,[15]]]){load(n);if(!S.line){bad.push(n+' bars: the line did not load');continue}const got=files();if(J(got)!==J(want))bad.push('a line of '+n+' bars: the files offered are '+got.join(', ')+' bars (want '+want.join(', ')+')');
 for(let i=0;i<5;i++){S.exportBars=i;const b=bars();if(b%n||b<n)bad.push('a line of '+n+' bars, BARS kept at '+[1,2,4,8,16][i]+': the file is '+b+' bars')}}
/* sixteen written bars at HALF are 32: one file, the whole line */
load(16,0);{const got=files();if(J(got)!=='[32]')bad.push('16 written bars at HALF: the files offered are '+got.join(', ')+' (want 32)')}
/* one choice only: the arrows say why, and the choice stays */
for(const [n,rate,w] of [[12,1,12],[16,0,32]]){load(n,rate);S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='EXPORT');S.mlv=1;S.editing=false;S.ctl=bi;tap('a');const b0=bars();
 for(const k of ['right','left']){S.toast='';S.toastUntil=0;tap(k);if(bars()!==b0)bad.push(w+' bars: '+k+' changed the file to '+bars()+' bars');if(S.toast!=='ONE WHOLE PHRASE IS '+w+' BARS')bad.push(w+' bars, one choice: '+k+' says "'+S.toast+'"')}tap('b');S.editing=false}
/* where there is a choice the arrows step and say nothing */
load(4);S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='EXPORT');S.mlv=1;S.editing=false;S.ctl=bi;tap('a');S.toast='';S.toastUntil=0;tap('right');if(bars()!==8||S.toast)bad.push('a line of 4 bars: right gave '+bars()+' bars and said "'+S.toast+'"');tap('b');S.editing=false;
G.loadPatch(keep);S.exportBars=kx;S.toast='';S.toastUntil=0;[S.menuIdx,S.mlv,S.ctl]=km;S.screen=ks==='boot'?'play':ks;
return (bad.length?'FAIL '+bad.join('; '):'ok')+' EXPORT BARS with a written line of any length (Build 77): the shortest file is the line once (3, 5, 6, 12 bars ...), every step is another file of whole lines up to 16 bars, and where only one length is left the arrows say ONE WHOLE PHRASE IS n BARS'}catch(e){return 'FAIL B77-EXPORTODD the check itself broke: '+(e&&e.stack||e)}})()
