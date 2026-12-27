(async()=>{const OCP=(window.OfflineAudioContext||window.webkitOfflineAudioContext).prototype,go=OCP.startRendering;try{const G=ARP.game,S=G.S,T=ARP.theory,bad=[],tap=k=>{G.press(k);G.release(k)},keep=G.capture(),kx=S.exportBars,ks=S.screen,kp=S.playing;if(S.screen==='boot')G.enterPlay();if(S.playing){S.screen='play';tap('select')}
G.applyFactory(G.factory.find(x=>x.name==='ROOFTOP PIANO')||G.factory.find(f => f.name === 'MIDNIGHT SEQUENCE'));S.plen=1;S.exportBars=1;S.src=0;S.auto=false;
const midi=m=>{let us=0,ksg=null;for(let i=22;i<m.length-6;i++){if(m[i]===0xFF&&m[i+1]===0x51&&m[i+2]===3&&!us)us=m[i+3]<<16|m[i+4]<<8|m[i+5];if(m[i]===0xFF&&m[i+1]===0x59&&m[i+2]===2&&!ksg)ksg=[m[i+3]<<24>>24,m[i+4]]}let p=22,t=0,run=0,b;while(p<m.length){let d=0;do{b=m[p++];d=d<<7|(b&127)}while(b&128);t+=d;let s=m[p];if(s&128){p++;run=s}else s=run;if(s===0xFF){const ty=m[p++];let ln=0;do{b=m[p++];ln=ln<<7|(b&127)}while(b&128);p+=ln;if(ty===0x2F)break}else if((s&0xF0)===0xC0||(s&0xF0)===0xD0)p+=1;else p+=2}return {us,ksg,ticks:t}};
/* A on EXPORT at 2 bars; then, while the file renders, BARS, the tempo, the key and the sound are all turned */
const want=G.exportName(),bpm0=S.bpm,ks0=[T.keySig(S.key,S.mode),S.mode?1:0],bars0=+(/_(\d+)bars?$/.exec(want)||[])[1];let turned=false;
OCP.startRendering=function(){turned=true;S.exportBars=4;S.bpm=bpm0===60?70:60;S.key=(S.key+5)%12;S.mode=1-S.mode;S.sound[S.engine]=(S.sound[S.engine]+5)%33;return go.apply(this,arguments)};
const x=await G.exportLoop();OCP.startRendering=go;const md=midi(x.mid);
if(!turned)bad.push('the check could not turn the dials during the render');
if(x.name!==want)bad.push('pressed on '+want+', the file is named '+x.name);
if(md.us!==Math.round(60e6/bpm0))bad.push('pressed at '+bpm0+' BPM, the MIDI says '+(60e6/md.us).toFixed(1)+' BPM');
if(md.ticks!==bars0*4*480)bad.push('a file of '+bars0+' bars: the MIDI ends at tick '+md.ticks+' (want '+bars0*4*480+')');
if(!md.ksg||md.ksg[0]!==ks0[0]||md.ksg[1]!==ks0[1])bad.push('the MIDI key signature is '+JSON.stringify(md.ksg)+', the key at the press was '+JSON.stringify(ks0));
if(Math.abs(x.secs-bars0*240/bpm0)>1e-6)bad.push('the audio is '+x.secs.toFixed(3)+' s, '+bars0+' bars at '+bpm0+' are '+(bars0*240/bpm0).toFixed(3));
G.loadPatch(keep);S.exportBars=kx;S.screen=ks==='boot'?'play':ks;if(S.playing!==kp){S.screen='play';tap('select');S.screen=ks==='boot'?'play':ks}
return (bad.length?'FAIL '+bad.join('; '):'ok')+' EXPORT describes the loop as it was at the press (Build 77): with BARS, TEMPO, KEY, SCALE and the sound turned while the file renders, its name, the MIDI tempo, key signature and length are still those of the audio'}catch(e){OCP.startRendering=go;return 'FAIL B77-EXPORTPRESS the check itself broke: '+(e&&e.stack||e)}})()
