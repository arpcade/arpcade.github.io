(() => { const G = ARP.game, S = G.S; let keep = null; try {
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") STEPS ON A MACHINE: a step lit where
     the machine's phrase writes no note used to stay silent (95 of 612 toggles changed nothing, on 12 of the 39 FACTORY presets: every odd step on MIDNIGHT
     SEQUENCE). Now such a step plays a soft chord tone, so every toggle of every step is heard, on and off */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } keep = G.capture(); const bad = []; let n = 0, dead = 0;
  const st = G.ctls('PATTERN').find(c => c.n === 'STEPS'), sig = () => { G.mach.state().key = ''; return G.simNotes(4).notes.map(q => q.t + ':' + q.m + ':' + q.v.toFixed(3) + ':' + q.d.toFixed(3) + ':' + q.g).join(' ') };
  for (const name of ['MIDNIGHT SEQUENCE', 'SOLAR NOON', 'NOIR STAIRCASE', 'EVENING STATION', 'BACK BOOTH', 'FALLING GONG', 'RUBBER MOON', 'COPPER COIL', 'HARMATTAN', 'SATIN SKY', 'PLAIN HUNT', 'SEARCHLIGHT']) {
    const f = G.factory.find(x => x.name === name); if (!f) { bad.push('no preset ' + name); continue } G.applyFactory(f); S.playing = false; st.toggle(0); st.toggle(0); if (!S.user) { bad.push(name + ': USER did not come on'); continue }
    const L = G.bass.lanes().lanes[0].n, s0 = sig(), d = []; for (let i = 0; i < L; i++) { st.toggle(i); n++; if (sig() === s0) d.push(i + 1); st.toggle(i) } dead += d.length; if (d.length) bad.push(name + ' steps ' + d.join(',')) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 STEPS heard on machines: ' + n + ' toggles on 12 FACTORY presets, ' + dead + ' changed nothing' + (bad.length ? ' — ' + bad.slice(0, 5).join(' · ') : '')
} catch (e) { return 'FAIL B78-steps-heard threw: ' + String(e && e.message || e).slice(0, 160) } finally { if (keep) G.loadPatch(keep) } })()
