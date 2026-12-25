(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],w=ms=>new Promise(r=>setTimeout(r,ms)),keep=G.capture(),tap=k=>{G.press(k);G.release(k)},U=['drv','flt','mot','stt','dly','rvb'],all=v=>U.forEach(u=>au.setEvo(u,v));let orig=null;const feed=(v,n)=>{for(let k=0;k<n;k++)orig(v)};
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;if(S.playing){tap('select');await w(300)}
const ix=n=>G.factory.findIndex(f=>f.name===n),iA=ix('SUN ON WATER'),iB=ix('MIDNIGHT SEQUENCE');if(iA<0||iB<0)return 'FAIL set-up: no SUN ON WATER or MIDNIGHT SEQUENCE';G.loadFactory(iA);all(0);
au.onLoad(.2);tap('select');await w(2700);if(!S.playing)return 'FAIL set-up: not playing';
orig=au.onLoad;au.onLoad=()=>{};   /* the Mac's own readings are kept out: only the fed ones count (four readings are a second on the handheld) */
/* (Build 78) a heavy pad on the Mangmi (0.66, near the limit): all six EVOLUTIONs turned up start one effect at a time, before any overload */
feed(.66,8);if(au.ease){bad.push('set-up: eased with no EVOLUTION up')}all(50);orig(.66);if(!au.ease)bad.push('six EVOLUTIONs turned up on a pad at .66 did not start one effect at a time');
/* a light preset (another sound, 0.40) keeps two hands: the easing is only for a device near its limit */
all(0);G.loadFactory(iB);all(0);feed(.4,4);all(50);feed(.45,8);if(au.ease)bad.push('six EVOLUTIONs on a light preset at .45 started eased');
/* the start counts: a load that climbs past LOAD_OK in the first seconds after EVOLUTION comes up eases it; the same reading long after it came up does not (that is the limit's own .84) */
let t=performance.now();Object.defineProperty(performance,'now',{configurable:true,value:()=>t});const rd=(v,n)=>{for(let k=0;k<n;k++){t+=250;orig(v)}};
try{all(0);rd(.4,2);all(50);rd(.5,4);rd(.66,1);const early=au.ease;all(0);rd(.4,40);const off=!au.ease;all(50);rd(.5,24);rd(.7,1);const late=au.ease;
 if(!early)bad.push('a load that reached .66 one second after EVOLUTION came up did not ease it');if(!off)bad.push('set-up: the easing did not end in ten calm seconds');if(late)bad.push('a reading of .70 six seconds after EVOLUTION came up eased it (only .84 does then)')}finally{delete performance.now}
au.onLoad=orig;all(0);tap('select');await w(300);au.onLoad(.2);if(au.ease)bad.push('a stop did not let go');G.loadPatch(keep);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' A HEAVY PRESET STARTS EVOLUTION ONE EFFECT AT A TIME (Build 78): on a device near its limit (over 0.62 in the first four seconds after EVOLUTION comes up) it starts eased, before any overload; a light preset keeps two hands'})()
