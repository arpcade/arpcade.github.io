(async () => { try { const AU = ARP.audio, sr = 48000, bad = [], SPD = [.25, .5, 1, 2, 4];
  /* (Build 78, Zac 12-25: "make every tempo step keep the effects standing") EVOLUTION up, the music playing, and the tempo moved: every lifted effect fell to its dial at once and
     only swelled back after the next bar line, a hole on every TAP. Build 77's try kept them up for the first step only: a second TAP, or the next step of a held glide, in the
     same bar still let them fall. The real graph at 240 BPM: two TAPs and then a glide of six steps, all inside one bar. The levels stand where they stood through every step,
     the speeds that follow the tempo take the last one at once, and stopping still lets go. Then a second render: FEEDBACK held as a punch between a TAP and the next one in
     the same bar keeps its punch through that next step (round one's try put the dial back to the place EVOLUTION had given it, the button still held) */
  const oc = new OfflineAudioContext(2, sr * 7, sr), a = new AU.Audio(); a.build(oc); if (!(await a.enableSynth())) return 'FAIL tempo under EVOLUTION: no synth here (' + a.synthError + ')'; a.setTempo(240);
  const at = (t, fn) => oc.suspend(Math.floor(t * sr / 128) * 128 / sr).then(() => { try { fn() } catch (e) { bad.push('threw at ' + t + ': ' + String(e && e.message || e)) } oc.resume() });
  a.setWet('verb', 20); a.setWet('delay', 25); a.setWet('wah', 30); a.setEvo('rvb', 100); a.setEvo('dly', 100); a.setEvo('flt', 100);
  a.bar(0, 1, .0625, .25, false, .0625, 0); for (let b = 1; b < 6; b++) at(b - .2, () => a.bar(b, 1, .0625, .25, false, .0625, b));
  const snap = () => ({vw: a.fx.verb.wet.gain.value, dw: a.fx.delay.wet.gain.value, lv: Object.keys(a.lv).sort().join(' '), dl: Object.keys(a.dl).sort().join(' '), hz: (a.fx.wah.wahNode ? a.fx.wah.wahNode.parameters.get('rate') : a.fx.wah.lfo.frequency).value}), R = {}, low = {vw: 9, dw: 9};
  const look = () => { const s = snap(); low.vw = Math.min(low.vw, s.vw); low.dw = Math.min(low.dw, s.dw); if (s.lv !== R.was.lv || s.dl !== R.was.dl) low.lost = s.lv + ' / ' + s.dl };
  at(3.3, () => { R.was = snap(); R.spd = a.dlAt('wspd', oc.currentTime); a.setTempo(244) }); at(3.36, () => { look(); a.setTempo(248) });
  [250, 252, 254, 256, 258, 260].forEach((b, i) => at(3.42 + .04 * i, () => { look(); a.setTempo(b) })); at(3.7, () => { look(); R.now = snap() }); at(4.5, () => { R.on = snap() });
  at(5.4, () => { a.plan = null; a.fxDrop(); a.repeatOff(); a.trem() }); at(5.8, () => { R.off = snap() });
  await oc.startRendering(); try { for (const n of a.wk || []) { n.port.postMessage({cmd: 'close'}); n.disconnect() } } catch (e) {}
  const P = {}; { const oc = new OfflineAudioContext(2, sr * 5, sr), a = new AU.Audio(); a.build(oc); if (!(await a.enableSynth())) return 'FAIL tempo under EVOLUTION: no synth for the punch render'; a.setTempo(240);
    const at = (t, fn) => oc.suspend(Math.floor(t * sr / 128) * 128 / sr).then(() => { try { fn() } catch (e) { bad.push('threw at ' + t + ': ' + String(e && e.message || e)) } oc.resume() });
    a.setWet('delay', 40); a.setEvo('dly', 100); a.bar(0, 1, .0625, .25, false, .0625, 0); for (let b = 1; b < 5; b++) at(b - .2, () => a.bar(b, 1, .0625, .25, false, .0625, b));
    const fb = () => a.fx.delay.fb.gain.value;
    at(3.3, () => { P.was = fb(); a.setTempo(244) }); at(3.32, () => { a.held.efb = {a: oc.currentTime, b: Infinity, x: 0, y: 0, q: AU.heldAsk('efb', 0, 0, a.fxp, 1)}; a.heldRun('efb') });
    at(3.5, () => { P.held = fb(); a.setTempo(248) }); at(3.7, () => { P.next = fb() });
    await oc.startRendering(); try { for (const n of a.wk || []) { n.port.postMessage({cmd: 'close'}); n.disconnect() } } catch (e) {} }
  const f = x => x.toFixed(3);
  if (!(P.held - P.was > .03)) bad.push('the FEEDBACK punch was not heard after the first TAP (' + f(P.was) + ' to ' + f(P.held) + ')');
  if (Math.abs(P.next - P.held) > .01) bad.push('the FEEDBACK punch, still held, went from ' + f(P.held) + ' to ' + f(P.next) + ' on the next TAP');
  if (!(R.was.vw > .3 && R.was.dw > .3)) bad.push('EVOLUTION did not lift the hall or the echo before the test (' + f(R.was.vw) + ', ' + f(R.was.dw) + ')');
  if (R.was.vw - low.vw > .03) bad.push('REVERB fell from ' + f(R.was.vw) + ' to ' + f(low.vw) + ' over the TAPs and the glide (' + (20 * Math.log10(low.vw / R.was.vw)).toFixed(1) + ' dB)');
  if (R.was.dw - low.dw > .03) bad.push('DELAY fell from ' + f(R.was.dw) + ' to ' + f(low.dw) + ' over the TAPs and the glide');
  if (low.lost) bad.push('the evolving effects were let go: ' + low.lost + ', were ' + R.was.lv + ' / ' + R.was.dl);
  const want = 260 / 60 / 2 * SPD[R.spd]; if (!(Math.abs(R.now.hz - want) < want * .03)) bad.push('WAH at ' + f(R.now.hz) + ' Hz after the glide, in time is ' + f(want));
  if (R.on.lv !== R.was.lv) bad.push('after the next bar line: ' + (R.on.lv || 'none') + ' evolving, were ' + R.was.lv);
  if (R.off.lv || Math.abs(R.off.vw - .18) > .01) bad.push('stopped, EVOLUTION should let go: ' + (R.off.lv || 'none') + ' still held, REVERB at ' + f(R.off.vw) + ' (its dial: 0.180)');
  return (bad.length ? 'FAIL ' : 'ok ') + 'TEMPO UNDER EVOLUTION (Build 78): two TAPs and a held glide in one bar leave every lifted effect standing until the next bar line plans on (REVERB ' + f(R.was.vw) + ', lowest ' + f(low.vw) + ' · DELAY ' + f(R.was.dw) + ', lowest ' + f(low.dw) + ' · WAH in time at ' + f(R.now.hz) + ' Hz · FEEDBACK held between two TAPs ' + f(P.held) + ' > ' + f(P.next) + '; stopped: ' + f(R.off.vw) + ')' + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL tempo under EVOLUTION check threw: ' + String(e && e.message || e).slice(0, 200) } })()
