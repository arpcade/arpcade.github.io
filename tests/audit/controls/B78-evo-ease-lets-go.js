(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],w=ms=>new Promise(r=>setTimeout(r,ms)),keep=G.capture(),tap=k=>{G.press(k);G.release(k)},feed=(v,n)=>{for(let k=0;k<n;k++)orig(v)};let orig=null;
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;if(S.playing){tap('select');await w(300)}
const ix=n=>G.factory.findIndex(f=>f.name===n),iA=ix('MIDNIGHT SEQUENCE'),iB=ix('DUST AND STRINGS');if(iA<0||iB<0)return 'FAIL set-up: no MIDNIGHT SEQUENCE or DUST AND STRINGS';G.loadFactory(iA);
au.onLoad(.2);tap('select');await w(2700);if(!S.playing)return 'FAIL set-up: not playing';
orig=au.onLoad;au.onLoad=()=>{};   /* the Mac's own readings are kept out: only the fed ones count (four readings are a second on the handheld) */
/* (Build 78) EVOLUTION eased at the limit plays in full again after eight calm seconds */
au.setEvo('dly',60);feed(.5,2);orig(.9);if(!au.ease)bad.push('EVOLUTION was not eased at .90');feed(.5,31);if(!au.ease)bad.push('the easing ended before eight calm seconds');feed(.5,2);if(au.ease)bad.push('EVOLUTION is still eased after eight calm seconds');
/* eased a second time on one sound it stays eased: it does not flap */
orig(.9);feed(.5,60);if(!au.ease)bad.push('eased a second time on one sound, EVOLUTION did not stay eased');
/* the next preset (another sound) starts with EVOLUTION in full */
G.loadFactory(iB);au.setEvo('dly',60);orig(.5);if(au.ease)bad.push('EVOLUTION is still eased on the next preset');
au.onLoad=orig;tap('select');await w(300);au.onLoad(.2);if(au.ease)bad.push('a stop did not let go');au.setEvo('dly',0);G.loadPatch(keep);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' EVOLUTION COMES BACK IN FULL (Build 78): eased at the limit, it plays in full again after eight calm seconds (eased a second time on one sound it stays eased, so it cannot flap), and the next preset starts with it in full'})()
