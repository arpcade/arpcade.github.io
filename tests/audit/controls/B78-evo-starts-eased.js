(async()=>{const G=ARP.game,S=G.S,au=G.au,bad=[],w=ms=>new Promise(r=>setTimeout(r,ms)),keep=G.capture(),tap=k=>{G.press(k);G.release(k)},U=['drv','flt','mot','stt','dly','rvb'],all=v=>U.forEach(u=>au.setEvo(u,v));let orig=null;const feed=(v,n)=>{for(let k=0;k<n;k++)orig(v)};
if(S.screen==='boot')G.enterPlay();S.screen='play';S.held=null;if(S.playing){tap('select');await w(300)}
const ix=n=>G.factory.findIndex(f=>f.name===n),iA=ix('SUN ON WATER'),iB=ix('MIDNIGHT SEQUENCE');if(iA<0||iB<0)return 'FAIL set-up: no SUN ON WATER or MIDNIGHT SEQUENCE';G.loadFactory(iA);all(0);
au.onLoad(.2);tap('select');await w(2700);if(!S.playing)return 'FAIL set-up: not playing';
orig=au.onLoad;au.onLoad=()=>{};   /* the Mac's own readings are kept out: only the fed ones count (four readings are a second on the handheld) */
/* (Build 78) a heavy pad on the Mangmi (0.66, near the limit): all six EVOLUTIONs turned up start one effect at a time, before any overload */
feed(.66,8);if(au.ease){bad.push('set-up: eased with no EVOLUTION up')}all(50);orig(.66);if(!au.ease)bad.push('six EVOLUTIONs turned up on a pad at .66 did not start one effect at a time');
/* eased, the six take turns: never two kinds at once, and every one of them has its turn (they all kept playing, and the Mangmi's sound stopped) */
{const seen=new Set();let most=0;for(let no=0;no<24;no++){const P={no,t0:no*2,len:2,tick:.125};for(let i=0;i<16;i++){const on=U.filter(u=>au.evoRow(u,P,P.t0+(i+.5)*.125).some(v=>Math.abs(v)>.001));on.forEach(u=>seen.add(u));most=Math.max(most,on.length)}}if(most!==1)bad.push('eased, '+most+' kinds play at once (want 1)');if(seen.size!==6)bad.push('eased, only '+[...seen].join(' ')+' had a turn')}
/* and the six start eased where SUN ON WATER itself reads .58, before the reading climbs */
all(0);feed(.4,40);all(50);orig(.58);if(!au.ease)bad.push('six EVOLUTIONs turned up on a pad at .58 did not start eased');
/* and before any reading comes: a device already busy starts them in turns in the same moment they come up (six cold at once stopped the Mangmi's sound) */
{const ln=au.loadNow;try{all(0);au.evoEase(false);au.loadNow=()=>.58;all(50);if(!au.ease)bad.push('six EVOLUTIONs coming up at .58 waited for a reading');all(0);au.evoEase(false);au.loadNow=()=>.3;all(50);if(au.ease)bad.push('six EVOLUTIONs coming up at .30 were eased');all(0);au.evoEase(false);au.loadNow=()=>.6;au.setEvo('dly',50);if(au.ease)bad.push('one EVOLUTION alone was eased as it came up')}finally{delete au.loadNow;if(au.loadNow!==ln)au.loadNow=ln}}
/* a light preset (another sound, 0.40) keeps two hands: the easing is only for a device near its limit */
all(0);G.loadFactory(iB);all(0);feed(.4,4);all(50);feed(.45,8);if(au.ease)bad.push('six EVOLUTIONs on a light preset at .45 started eased');
/* the start counts: a load that climbs past LOAD_OK in the first seconds after EVOLUTION comes up eases it; the same reading long after it came up does not (that is the limit's own .84) */
let t=performance.now();Object.defineProperty(performance,'now',{configurable:true,value:()=>t});const rd=(v,n)=>{for(let k=0;k<n;k++){t+=250;orig(v)}};
try{all(0);rd(.4,2);all(50);rd(.5,4);rd(.66,1);const early=au.ease;all(0);rd(.4,40);const off=!au.ease;all(50);rd(.5,24);rd(.7,1);const late=au.ease;
 if(!early)bad.push('a load that reached .66 one second after EVOLUTION came up did not ease it');if(!off)bad.push('set-up: the easing did not end in ten calm seconds');if(late)bad.push('a reading of .70 six seconds after EVOLUTION came up eased it (only .84 does then)')}finally{delete performance.now}
/* PLAY with the six already up: a device busy at rest keeps them in turns for it, a light one does not */
tap('select');await w(300);all(50);orig(.59);if(!au.ease)bad.push('stopped at .59 with six up, the next play would start them all at once');orig(.2);if(au.ease)bad.push('stopped at .20 with six up they stay eased');tap('select');await w(300);
au.onLoad=orig;all(0);tap('select');await w(300);au.onLoad(.2);if(au.ease)bad.push('a stop did not let go');G.loadPatch(keep);
return (bad.length?'FAIL '+bad.join('; '):'ok')+' A HEAVY PRESET STARTS EVOLUTION ONE EFFECT AT A TIME (Build 78): on a device near its limit (over 0.62 in the first four seconds after EVOLUTION comes up) it starts eased, before any overload; a light preset keeps two hands'})()
