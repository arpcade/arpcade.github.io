(async () => { try { const G = ARP.game, S = G.S, R = ARP.arp, au = G.au, w = ms => new Promise(r => setTimeout(r, ms)), tap = k => { G.press(k); G.release(k) }, keep = G.capture(); if (S.screen === 'boot') G.enterPlay(); S.screen = 'play'; if (S.playing) { tap('select'); await w(200) }
  /* (Build 78) the bars counted afresh (a new DIRECTION starts the figure on the next bar line, a new RATE counts from the bar it falls in): the PAD's note keeps its bars, may be held a little longer once, and no move is lost. One press in mid-bar, two quick
     presses just before a bar line, a RATE turned just before one: MOVES 1 BAR moves on every bar line, MOVES 4 BARS never holds a note under 4 bars nor 8 or more */
  const P = ARP.audio.Audio.prototype, n0 = P.note, d0 = P.dropFrom, c0 = P.cutSynth; let rec = []; const bad = [], seen = [], dirC = G.ctls('DIRECTION').find(c => c.n === 'DIRECTION'), turn = () => { const old = dirC.get(); dirC.put((S.dir + 1) % G.nSimple()); if (dirC.done) dirC.done(old) };
  P.note = function (t, m, v, d, e, s, o) { if (!this.offline && o && o.under) rec.push({t, m}); return n0.apply(this, arguments) }; P.dropFrom = function (t) { if (!this.offline) rec = rec.filter((q, i) => !i || q.t < t); return d0.apply(this, arguments) }; P.cutSynth = function (keep) { if (!this.offline && keep === undefined && this.ac) { const t = this.ac.currentTime; rec = rec.filter((q, i) => !i || q.t <= t) } return c0.apply(this, arguments) };
  try { for (const [mv, how, at, secs] of [[3, 'dir', 5.45, 12], [1, 'dir', 2.45, 6], [1, 'dir2', 2.2, 6.5], [3, 'dir2', 7.2, 13], [1, 'rate', 2.2, 6.5], [3, 'rate', 7.2, 13], [3, 'ratemid', 7.2, 13]]) {
      G.applyFactory(G.factory.find(f => f.eng === 1 && !f.auto && R.dirIndex(f.dir) < G.nSimple())); if (S.playing) tap('select'); Object.assign(S, {bass: 1, bmv: mv, bpm: 240, auto: false, drums: 0, rate: 1}); rec = []; await w(60);
      tap('select'); const done = []; let B = null; const tEnd = performance.now() + secs * 1000;
      while (performance.now() < tEnd) { if (rec.length && au.now() - rec[0].t > at) { const now = au.now();
          if (how === 'dir' || how === 'ratemid') { if (!done.length) { if (how === 'dir') turn(); else S.rate = 0; done.push(+(now - rec[0].t).toFixed(2)) } }
          else { if (!B) B = rec[0].t + Math.ceil(now - rec[0].t + .2); if (!done.length && B - now < (how === 'rate' ? .085 : .17) && B - now > .05) { if (how === 'rate') S.rate = 0; else turn(); done.push(+(now - rec[0].t).toFixed(2)) } else if (how === 'dir2' && done.length === 1 && B - now < .075 && B - now > .04) { turn(); done.push(+(now - rec[0].t).toFixed(2)) } } }
        await w(how === 'dir' || how === 'ratemid' ? 20 : 3) }
      tap('select'); await w(250);
      const t0 = rec.length ? rec[0].t : 0, ts = []; let last = null; for (const q of rec) { if (q.m !== last) ts.push(+(q.t - t0).toFixed(2)); last = q.m } const gaps = ts.slice(1).map((x, i) => +(x - ts[i]).toFixed(2)), N = [0, 1, 2, 4][mv], nm = ['', '1 BAR', '', '4 BARS'][mv] + ' ' + how;
      seen.push(nm + ' at ' + done.join('/') + ': ' + ts.join(' ')); const tail = secs - .3 - (ts[ts.length - 1] || 0);
      if (!done.length || ts.length < 3) bad.push(nm + ': the probe saw too little (' + ts.length + ' notes)');
      else { if (gaps.some(g => g < N - .2)) bad.push(nm + ': a note is left after ' + Math.min(...gaps) + ' bars'); if (Math.max(...gaps, tail) > 2 * N - 1 + .3) bad.push(nm + ': a note is held ' + Math.max(...gaps, tail).toFixed(2) + ' bars, a move was lost') } }
  } finally { P.note = n0; P.dropFrom = d0; P.cutSynth = c0; if (S.playing) tap('select'); G.loadPatch(keep) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 the PAD keeps its bars and loses no move when the bars are counted afresh (' + seen.join(' · ') + ')' + (bad.length ? ': ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B78 pad-restart threw: ' + String(e && e.stack || e).slice(0, 260) } })()
