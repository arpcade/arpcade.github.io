/* WORLDS 4c · a fresh sound system while the title shows: the title's film carries on (it fell back below zero: a black title, then the whole launch again). Run on the title (?skipintro is fine) */
(async () => { const G = ARP.game, sl = ms => new Promise(r => setTimeout(r, ms)); if (G.S.screen !== 'boot' || G.S.boot.phase !== 'title') return 'FAIL needs the title screen (screen ' + G.S.screen + ', phase ' + G.S.boot.phase + ')';
  await sl(300); const t1 = G.bootT(); G.rebuild('check'); await sl(400); const t2 = G.bootT();
  return t2 > t1 && t2 < t1 + 2 ? 'ok the title went on across a new sound system: ' + t1.toFixed(2) + ' s → ' + t2.toFixed(2) + ' s' : 'FAIL the title went from ' + t1.toFixed(2) + ' s to ' + t2.toFixed(2) + ' s' })()
