(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],w=ms=>new Promise(r=>setTimeout(r,ms)),keep=G.capture(),keepMap=JSON.stringify(S.punchMap),tap=k=>{G.press(k);G.release(k)},fr=()=>new Promise(r=>requestAnimationFrame(r));
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;S.mlv=0;if(S.playing){tap('select');await w(300)}
const ix=n=>G.factory.findIndex(f=>f.name===n),iA=ix('SUN ON WATER'),iL=G.factory.findIndex(f=>f.eng===2);if(iA<0||iL<0)return 'FAIL set-up: no SUN ON WATER or LEAD preset';G.loadFactory(iA);if(S.engine!==1)return 'FAIL set-up: SUN ON WATER is not on BEDS';
au.onLoad(.2);tap('select');await w(2700);if(!S.playing)return 'FAIL set-up: not playing';
const orig=au.onLoad;au.onLoad=()=>{};   /* the Mac's own readings are kept out: only the fed ones count */
let n=0;const W=G.worlds,d0=W.map(x=>x.draw);W.forEach((x,i)=>{x.draw=function(...a){n++;return d0[i].apply(this,a)}});
const rate=async ms=>{n=0;let f=0;const t0=performance.now();while(performance.now()-t0<ms){await fr();f++}return {n,f}};
let r0,r1,r2,r3,live=false;
try{
/* (Build 78) the BEDS world playing far from the limit draws on every frame */
orig(.4);r0=await rate(900);
/* near its limit (a reading over 0.62), every other frame: 30 a second */
orig(.66);r1=await rate(900);
/* a punch's picture stays at 60, near the limit too */
S.punchMap=Object.assign({},S.punchMap,{b:'echo'});orig(.66);G.press('b');await w(150);live=!!(ARP.punchArt&&ARP.punchArt.live(au,au.heard()));r2=await rate(600);G.release('b');await w(400);
/* the BASS and LEAD worlds are not slowed by it */
G.loadFactory(iL);await w(100);orig(.4);orig(.66);r3=await rate(600);
}finally{W.forEach((x,i)=>{x.draw=d0[i]});au.onLoad=orig}
if(!live)bad.push('set-up: B held (ECHO THROW) showed no punch picture');if(r0.n<r0.f*.85)bad.push('set-up: far from the limit the BEDS world was drawn '+r0.n+' times in '+r0.f+' frames (the picture is heavy on this computer)');
else{if(r1.n>r1.f*.62)bad.push('near the limit the BEDS world was drawn '+r1.n+' times in '+r1.f+' frames (every other frame is right)');
 if(r2.n<r2.f*.85)bad.push('with a punch held near the limit it was drawn '+r2.n+' times in '+r2.f+' frames (every frame is right)');
 if(r3.n<r3.f*.85)bad.push('near the limit the LEAD world was drawn '+r3.n+' times in '+r3.f+' frames (only the BEDS world slows)')}
tap('select');await w(300);au.onLoad(.2);S.punchMap=JSON.parse(keepMap);G.loadPatch(keep);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE BEDS WORLD SAVES THE PADS NEAR THE LIMIT (Build 78): while the sound reads over 0.62 it draws every other frame ('+(r1&&r1.n)+' of '+(r1&&r1.f)+'; '+(r0&&r0.n)+' of '+(r0&&r0.f)+' far from it), a held punch keeps it at 60 ('+(r2&&r2.n)+' of '+(r2&&r2.f)+'), and the BASS and LEAD worlds stay at 60'})()
