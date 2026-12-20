(async()=>{const G=ARP.game,S=G.S,au=G.au,R=ARP.arp,T=ARP.theory,F=G.factory,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),mute0=!!S.drumMute,ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName},st0=localStorage.getItem('arpcade.saves.v1');
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.naming=null;S.test=null;S.recipe=false;S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;S.drumMute=mute0;Object.assign(S,ui);if(st0===null)localStorage.removeItem('arpcade.saves.v1');else localStorage.setItem('arpcade.saves.v1',st0);if(wasPlaying&&!S.playing)tap('select');await frame()};
const e=1,s=2,key=ARP.audio.ENGINES[e].name+' · '+ARP.slots.name(e,s),k0=ARP.testEdits()[key],hint=async()=>{S.toastUntil=0;await frame();return ARP.hints().map(h=>h.s).join(' / ')};
S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ENGINE');S.mlv=1;S.engine=e;S.sound[e]=s;S.ctl=Math.max(0,G.ctls('ENGINE').findIndex(c=>c.n==='SOUND'));S.editing=false;S.testKept=null;await frame();
tap('x');await frame();if(!S.test)bad.push('TEST did not start');tap('y');await frame();if(S.test)bad.push('Y KEEP did not keep');if(/SAVE TEST/.test(await hint()))bad.push('SAVE TEST was offered with nothing changed');
S.cx=S.cx%8+1;if(!/X SAVE TEST/.test(await hint()))bad.push('after a change the page did not offer X SAVE TEST');
/* left unanswered, the offer lapses and X is TEST again */
tap('x');const t1=S.toast;if(!/X AGAIN TO SAVE TEST/.test(t1))bad.push('the first X did not ask again ('+t1+')');await w(2800);const h2=await hint();if(!/X TEST/.test(h2))bad.push('2.8 s after an unanswered offer the page still read: '+h2);
const cxMine=S.cx;tap('x');await frame();if(!S.test)bad.push('X after the lapsed offer did not play the TEST');tap('x');await frame();if(S.test)bad.push('X did not end the TEST');if(S.cx!==cxMine)bad.push('your setup did not come back after the TEST');
if(!/X SAVE TEST/.test(await hint()))bad.push('after hearing the TEST the offer to save your setup did not return');
/* answered, it saves as before */
tap('x');tap('x');if(!/TEST SAVED|COULD NOT SAVE/.test(S.toast))bad.push('X twice did not save ('+S.toast+')');if(/TEST SAVED/.test(S.toast)&&ARP.testsApi.tests()[e][s].cx!==cxMine)bad.push('the saved TEST does not hold your setup');
ARP.testRevert(key);if(k0)ARP.testEditsMerge({[key]:k0});S.testKept=null;S.tsSkip=null;S.tsUntil=0;S.toastUntil=0;
await back();
return (bad.length?'FAIL '+bad.slice(0,6).join('; '):'ok')+' L9 SAVE TEST: offered after KEEP and a change, saved by X twice; left unanswered it lapses, X plays the TEST with your setup held, and the offer returns after'})()
