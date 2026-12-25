(async()=>{const G=ARP.game,S=G.S,R=ARP.arp,bad=[],J=JSON.stringify,frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying){tap('select');await w(300)}
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName};
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;Object.assign(S,ui);if(wasPlaying&&!S.playing)tap('select');await frame()};
/* a plain two-bar phrase of sixteenths, fast: LEAD, UP, one chord, LENGTH 2, on the steps given (the first ends on two weak ones, the second on two beats) */
const set=steps=>{Object.assign(S,{engine:2,dir:R.DIRECTIONS.findIndex(d=>d.id==='up'),pattern:0,rate:1,cx:1,poly:0,chance:0,ghost:0,life:0,drift:0,evo:0,take:1,was:0,swing:0,slots:[[55,59,62,66]],orders:[[]],slot:0,auto:false,octs:[0,1,null],src:0,bpm:240,drums:0,lab:-1,plen:2,bass:0,pedal:0,user:!!steps,ustep:steps?[...steps].map(Number):null,ubase:0});G.mach.state().key=''};
/* the first phrase as it is really played (each step's notes), against the same phrase from a fresh start (simNotes) */
const live=async()=>{const T0=G.au.now(),LIVE=new Map(),STEPS=[];const iv=setInterval(()=>{for(const e of G.played())if(e.lane===0&&e.t>T0)LIVE.set(e.t.toFixed(5)+':'+e.midi,{t:e.t,m:e.midi});for(const q of G.clock().steps)if(q.t>T0&&(!STEPS.length||q.t>STEPS[STEPS.length-1].t+1e-6))STEPS.push({n:q.n,t:q.t})},20);
tap('select');for(let k=0;k<160&&!(STEPS.length&&STEPS[STEPS.length-1].n>=36&&G.au.now()>(STEPS.find(s=>s.n>=33)||{t:1e9}).t);k++)await w(50);clearInterval(iv);tap('select');await w(300);
const o={};for(const s of STEPS)if(s.n<32){const ms=[...LIVE.values()].filter(e=>e.t>=s.t-.0005&&e.t<s.t+.0005).map(e=>e.m);if(ms.length)o[s.n]=ms.sort().join(',')}return o},
sim=()=>{const o={};for(const q of G.simNotes(2).notes)if(!q.g)(o[q.k]=o[q.k]||[]).push(q.m);for(const k in o)o[k]=o[k].sort().join(',');return o};
/* (Build 77) LENGTH's turnaround, played after another phrase that turned a weak note in the same bar: its last bar turns as on a fresh start (the mark of the last run was never cleared, and the first phrase lost its turn) */
set('1010101010101011');const a=await live(),sa=sim();if(Object.keys(a).length<16)bad.push('the first phrase did not play ('+Object.keys(a).length+' steps heard)');else if(J(a)!==J(sa))bad.push('the plain phrase itself is not the one simNotes gives (the check needs another look)');
set('1010101010001000');const b=await live(),sb=sim();if(Object.keys(b).length<12)bad.push('the second phrase did not play ('+Object.keys(b).length+' steps heard)');
else{const d=Object.keys(sb).filter(k=>b[k]!==sb[k]);if(d.length)bad.push('after another phrase, step '+d.join(' ')+' plays '+d.map(k=>b[k]).join(' ')+' where a fresh start plays '+d.map(k=>sb[k]).join(' '));if(sb[28]===sb[12])bad.push('the last beat of the phrase does not turn at all (the check proves nothing)')}
await back();
return (bad.length?'FAIL '+bad.join('; '):'ok')+' B77 LENGTH: a phrase played after another one turns its last bar exactly as on a fresh start'})()
