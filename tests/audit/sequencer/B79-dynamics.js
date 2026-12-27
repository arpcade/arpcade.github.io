(() => { try { const G = ARP.game, S = G.S, R = ARP.arp, bad = [], seen = []; if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') } const keep = G.capture();
  /* (Build 79, Zac 12-26: "I really wish that there was like some velocity changes ... Every attack is hitting at 100, and I just think that's super boring and it's not musical") DYNAMICS, 0 to 10, over a spread of
     patterns (FACTORY and TEST; one note at a time and chords): 0 is the touch as it was; every click moves the strikes further apart, the first one too; never more than 18 dB under and 8 over the written touch; the
     phrase keeps the loudness it had (within 1 dB of energy); no note is added, lost or moved; and it comes round the same, phrase after phrase and roll after roll */
  const spread = a => { const s = a.slice().sort((x, y) => x - y); return s[Math.floor((s.length - 1) * .95)] - s[Math.floor((s.length - 1) * .05)] }, dB = x => 20 * Math.log10(x);
  const list = G.factory.concat(ARP.testsApi.tests().map(t => t.filter((_, i) => i % 3 === 0)).flat()); let n = 0, chords = 0, one = 0, lowest = 0, highest = 0;
  try { for (const f of list) { G.applyFactory(f); if (f.dyn) continue; const bars = S.plen > 1 ? S.plen : 4, run = d => { S.dyn = d; return G.simNotes(bars).notes }, base = run(0); if (base.length < 6) continue; n++;
      if (new Set(base.map(q => q.t)).size < base.length * .8) chords++; else one++;
      let was = 0, last = null; const say = t => { if (bad.length < 8) bad.push(f.name + ' ' + t) };
      for (let d = 1; d <= 10; d++) { const x = run(d); if (x.length !== base.length || x.some((q, i) => q.t !== base[i].t || q.m !== base[i].m || q.d !== base[i].d)) { say(d + ': a note was added, lost or moved'); break }
        const g = x.map((q, i) => dB(q.v / base[i].v)), s = spread(g); lowest = Math.min(lowest, ...g); highest = Math.max(highest, ...g);
        if (!(s > was + .1)) say(d + ': no wider than ' + (d - 1) + ' (' + s.toFixed(2) + ' dB)'); if (d === 1 && !(Math.max(...g) - Math.min(...g) > .7)) say('1 is not heard'); was = s;
        if (g.some(v => v < -18.01 || v > 8.01 || !Number.isFinite(v))) say(d + ': out of bounds'); last = x }
      const e = a => a.reduce((t, q) => t + q.v * q.v, 0), de = 10 * Math.log10(e(last) / e(base)); if (Math.abs(de) > 1) say('10 changes the energy by ' + de.toFixed(2) + ' dB');
      if (JSON.stringify(run(10)) !== JSON.stringify(last)) say('two runs differ') }
    if (n < 30 || !chords || !one) bad.push('set-up: ' + n + ' patterns, ' + chords + ' with chords, ' + one + ' one note at a time');
    /* round and round: UP on one chord, straight sixteenths: the second phrase is struck as the first, and it is not flat inside */
    G.applyFactory(G.factory.find(f => f.name === 'MIDNIGHT SEQUENCE')); Object.assign(S, {engine: 1, dir: R.dirIndex('up'), slots: [[60, 64, 67, 71]], orders: [[]], slot: 0, auto: false, src: 0, pattern: 0, rate: R.RATES.findIndex(r => r.mul === .5), plen: 1, life: 0, was: 0, chance: 0, swing: 0, poly: 0, ghost: 0, line: '', lab: -1, user: false, dyn: 6});
    { const x = G.simNotes(8).notes, h = x.length / 2, v = q => q.v.toFixed(6); if (!(x.length >= 64) || !x.slice(0, h).every((q, i) => q.m === x[h + i].m && v(q) === v(x[h + i]))) bad.push('the second phrase is not struck as the first (' + x.length + ' notes)');
      const by = k => x.filter(q => (q.t * .5) % 16 === k).reduce((a, q) => a + dB(q.v), 0); if (!(by(0) > by(8) && by(8) > by(2) && by(2) > by(1))) bad.push('the bar\'s one, its middle, the offbeat and what lies between do not step down') }
    seen.push(n + ' patterns, ' + chords + ' with chords; ' + lowest.toFixed(1) + ' to +' + highest.toFixed(1) + ' dB')
  } finally { G.loadPatch(keep) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B79 DYNAMICS: every click spreads the strikes further, bounded, even in loudness, the same every time round (' + seen.join('') + ')' + (bad.length ? ': ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B79 dynamics threw: ' + String(e && e.stack || e).slice(0, 260) } })()
