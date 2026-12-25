(async () => { try { const AU = ARP.audio, sr = 48000, bad = [];
  /* (Build 77) EVERY held on a button turns REVERSE on and off by the beat, and its turns were only ever planned sixteen beats ahead, once: held longer, REVERSE fell
     silent with the button still down. The real graph at 240 BPM, the button held from the first bar for 30 beats, REVERSE's level read in the middle of every beat */
  const oc = new OfflineAudioContext(2, sr * 9, sr), a = new AU.Audio(); a.build(oc); if (!(await a.enableSynth())) return 'FAIL EVERY held: no synth here (' + a.synthError + ')'; a.setTempo(240);
  const at = (t, fn) => oc.suspend(Math.floor(t * sr / 128) * 128 / sr).then(() => { try { fn() } catch (e) { bad.push('threw: ' + String(e && e.message || e)) } oc.resume() });
  a.bar(0, 1, .0625, .25, false, .0625, 0); for (let b = 1; b < 9; b++) at(b - .2, () => a.bar(b, 1, .0625, .25, false, .0625, b));
  const lv = [], par = () => { const n = a.fx['stt+'].node; return n ? n.parameters.get('a0').value : -1 }; let t0 = 0, turn = 0;
  at(.3, () => { a.punchOn('every'); t0 = a.pkS.every.t0; turn = a.held.every.q.turn });
  for (let b = 0; b < 30; b++) at(.5 + (b + .5) * .25, () => lv.push(par() > .5 ? 1 : 0)); at(8.4, () => a.punchOff('every'));
  await oc.startRendering(); try { for (const n of a.wk || []) { n.port.postMessage({cmd: 'close'}); n.disconnect() } } catch (e) {}
  const early = lv.slice(0, 16).reduce((x, y) => x + y, 0), late = lv.slice(18).reduce((x, y) => x + y, 0);
  if (turn !== 2) bad.push('EVERY at rest should turn every 2 beats, said ' + turn); if (early < 6) bad.push('only ' + early + ' turns in the first 16 beats'); if (late < 5) bad.push(late + ' turns in beats 19 to 30, 6 expected: it stopped turning');
  return (bad.length ? 'FAIL ' : 'ok ') + 'EVERY HELD (Build 77): held for 30 beats it turns to the end (REVERSE on, beat by beat: ' + lv.join('') + ')' + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL EVERY held check threw: ' + String(e && e.message || e).slice(0, 200) } })()
