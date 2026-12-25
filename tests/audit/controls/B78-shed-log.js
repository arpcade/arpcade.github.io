(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],w=ms=>new Promise(r=>setTimeout(r,ms)),keep=G.capture(),tap=k=>{G.press(k);G.release(k)},lines=()=>ARP.logText().split('\n').filter(l=>/ shed /.test(l));
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;if(S.playing){tap('select');await w(300)}
const i=G.factory.findIndex(f=>f.name==='SKY CHAPEL');if(i<0)return 'FAIL set-up: no SKY CHAPEL';G.loadFactory(i);au.onLoad(.2);tap('select');await w(2700);if(!S.playing)return 'FAIL set-up: not playing';
const orig=au.onLoad;au.onLoad=()=>{};await w(5100);   /* the Mac's own readings are kept out: only the fed ones count (and five seconds go by first, so a line written by a guard before this one does not hold back the next) */
/* (Build 78) a busy spell of a second and a half (six readings over the limit) is one line of the game log, and the line says how many readings it stands for */
const L0=lines().length;for(let k=0;k<6;k++)orig(.8);const L=lines().slice(L0);if(L.length!==1)bad.push(L.length+' shed lines in the game log for one busy spell of six readings (1 is right)');
else if(!/"n":[1-9]\d*\}/.test(L[0]))bad.push('the shed line does not say how many readings it stands for: '+L[0].slice(-60));
/* a spell of a hundred readings (25 s of them, all at once here) still leaves the diary its history: one line */
for(let k=0;k<100;k++)orig(.8);const L2=lines().length-L0;if(L2!==1)bad.push(L2+' shed lines after a hundred more busy readings within the same five seconds (1 is right)');
au.onLoad=orig;tap('select');await w(300);au.onLoad(.2);G.loadPatch(keep);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' THE GAME LOG KEEPS ITS HISTORY (Build 78): the load guard writes at most one shed line in five seconds, with n = the readings it stands for, so a busy spell on a handheld no longer wipes the 400-line diary'})()
