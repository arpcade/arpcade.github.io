(async () => { try { const AU = ARP.audio, sr = 48000, bad = [], out = [];
  /* (Build 77) DELAY, PING PONG or DELAY's dials held on a button: on BASS the thrown echo is lifted (3.2 times, so it answers louder), and that lifted level also went
     into the sum that sets how much goes round: 1.04 to 1.26, every round louder than the last for as long as the button stayed down. The real graph, the button
     held from 1 s, its loop read at 2.6 s: no more goes round than with the dial at its top, and the throw's own level keeps its lift */
  const run = async (eng, k, x, y) => { const oc = new OfflineAudioContext(2, sr * 3, sr), a = new AU.Audio(); a.build(oc); a.setTempo(120); a.echoEng = eng; a.bar(0, 2, .125, .5, false, .125, 0); const r = {};
    const at = (t, fn) => oc.suspend(Math.floor(t * sr / 128) * 128 / sr).then(() => { try { fn() } catch (e) { r.err = String(e && e.message || e) } oc.resume() });
    at(1, () => { a.punchOn(k); a.punchShape(k, x, y) }); at(1.8, () => a.bar(2, 2, .125, .5, false, .125, 1));
    at(2.6, () => { const id = k === 'ping' ? 'ping' : 'delay', s = a.fx[id]; r.fb = id === 'ping' ? Math.max(s.fl.gain.value, s.fr.gain.value) : s.fb.gain.value; r.wet = s.wet.gain.value }); await oc.startRendering(); return r };
  for (const [nm, eng, k, x, y, top, lift] of [['BASS DELAY', 0, 'delay', 0, 0, .6, 1], ['BASS DELAY, stick right', 0, 'delay', 1, 0, .6, 1], ['BASS DELAY, stick up', 0, 'delay', 0, -1, .8, 1], ['BASS PING PONG, stick right', 0, 'ping', 1, 0, .65, 1], ['BASS DELAY TIME', 0, 'etime', 0, 0, .6, 0], ['BASS FEEDBACK, stick right', 0, 'efb', 1, 0, .8, 0], ['LEAD DELAY, stick right', 2, 'delay', 1, 0, .6, 1], ['BEDS DELAY', 1, 'delay', 0, 0, .6, 0]]) {
    const r = await run(eng, k, x, y); out.push(nm + ' ' + (r.fb === undefined ? '?' : r.fb.toFixed(3)) + ' (level ' + (r.wet === undefined ? '?' : r.wet.toFixed(2)) + ')');
    if (r.err || !(r.fb > .05)) bad.push(nm + ': the punch did not come on' + (r.err ? ' (' + r.err + ')' : ''));
    else if (r.fb > top + .004) bad.push(nm + ': ' + r.fb.toFixed(3) + ' goes round, the dial\'s own top there is ' + top);
    else if (lift && !(r.wet > .81)) bad.push(nm + ': the throw lost its lift (level ' + r.wet.toFixed(2) + ')') }
  return (bad.length ? 'FAIL ' : 'ok ') + 'A THROWN ECHO (Build 77): held on a button, no more goes round the old DELAY and PING PONG than the dial at its top allows, on BASS, BEDS and LEAD, and the throw still answers louder (what goes round, its level: ' + out.join(' · ') + ')' + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL thrown echo check threw: ' + String(e && e.message || e).slice(0, 200) } })()
