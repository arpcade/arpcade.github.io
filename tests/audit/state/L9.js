(async()=>{const G=ARP.game,S=G.S,au=G.au,R=ARP.arp,T=ARP.theory,F=G.factory,bad=[],frame=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))),w=ms=>new Promise(r=>setTimeout(r,ms)),tap=k=>{G.press(k);G.release(k)};
if(S.screen==='boot')G.enterPlay();const wasPlaying=S.playing;if(wasPlaying)tap('select');
const keep=G.capture(),own0=S.ownChords,last0=G.lastPreset(),mute0=!!S.drumMute,ui={screen:S.screen,menuIdx:S.menuIdx,mlv:S.mlv,ctl:S.ctl,bank:S.bank,facSel:S.facSel,saveSel:S.saveSel,presetName:S.presetName},st0=localStorage.getItem('arpcade.saves.v1');
/* everything back as it was found: the sound, the chords tucked away, the preset counted as loaded, the page */
const back=async()=>{if(S.playing)tap('select');S.naming=null;S.test=null;S.recipe=false;S.hear={p:keep,name:ui.presetName,playing:false,last:last0,own:own0};S.screen='play';await frame();if(S.hear){S.hear=null;G.loadPatch(keep)}S.ownChords=own0;S.drumMute=mute0;Object.assign(S,ui);if(st0===null)localStorage.removeItem('arpcade.saves.v1');else localStorage.setItem('arpcade.saves.v1',st0);if(wasPlaying&&!S.playing)tap('select');await frame()};
const e=1,s=2,key=ARP.audio.ENGINES[e].name+' · '+ARP.slots.name(e,s),k0=ARP.testEdits()[key],hint=async()=>{S.toastUntil=0;await frame();return ARP.hints().map(h=>h.s).join(' / ')};
S.screen='menu';S.menuIdx=G.menu.findIndex(m=>m.k==='ENGINE');S.mlv=1;S.engine=e;S.sound[e]=s;S.ctl=Math.max(0,G.ctls('ENGINE').findIndex(c=>c.n==='SOUND'));S.editing=false;await frame();
if(!ARP.owner){tap('x');await frame();if(S.test)bad.push('X started a TEST in the shipping build');if(/SAVE|TEST|KEEP/.test(await hint()))bad.push('the shipping ENGINE offers SAVE, TEST or KEEP');await back();return (bad.length?'FAIL '+bad.join('; '):'ok')+' (Build 69) L9 no TEST and no SAVE TEST in the shipping build'}
tap('x');await frame();if(!S.test)bad.push('TEST did not start');if(/X SAVE/.test(await hint()))bad.push('SAVE was offered with nothing changed');
S.cx=S.cx%8+1;const cxT=S.cx;if(!/X SAVE/.test(await hint()))bad.push('after a change the page did not offer X SAVE');
/* left unanswered, the ask lapses without saving, and the offer stays (Build 73: a TEST's changes cannot be lost): the next X asks again */
tap('x');const t1=S.toast;if(!/X AGAIN TO SAVE/.test(t1))bad.push('the first X did not ask ('+t1+')');await w(6400);const h2=await hint();if(!/X SAVE TEST/.test(h2))bad.push('6.4 s after an unanswered ask the offer was gone: '+h2);if(ARP.testsApi.tests()[e][s].cx===cxT)bad.push('the lapsed ask saved');tap('x');if(!/X AGAIN TO SAVE/.test(S.toast)||ARP.testsApi.tests()[e][s].cx===cxT)bad.push('after a lapsed ask one X did not ask again ('+S.toast+')');await w(6400);
S.cx=S.cx%8+1;const cxT2=S.cx;if(!/X SAVE/.test(await hint()))bad.push('a new change did not bring the offer back');
/* answered, it saves and the TEST plays on */
tap('x');tap('x');if(!/TEST SAVED|COULD NOT SAVE/.test(S.toast))bad.push('X twice did not save ('+S.toast+')');if(/TEST SAVED/.test(S.toast)&&ARP.testsApi.tests()[e][s].cx!==cxT2)bad.push('the saved TEST does not hold the change');if(!S.test)bad.push('saving ended the TEST');if(/X SAVE/.test(await hint()))bad.push('saved, the page still offers X SAVE');
tap('x');await frame();if(S.test)bad.push('X did not end the TEST');
ARP.testRevert(key);if(k0)ARP.testEditsMerge({[key]:k0});S.tsUntil=0;S.toastUntil=0;
await back();
return (bad.length?'FAIL '+bad.slice(0,6).join('; '):'ok')+' (Build 69) L9 SAVE A TEST: X SAVE is offered only after a change, saved by X twice while the TEST plays on; left unanswered the ask lapses, nothing is saved and the offer stays; X ends the TEST'})()
