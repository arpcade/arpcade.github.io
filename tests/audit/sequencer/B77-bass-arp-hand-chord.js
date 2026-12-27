(async () => { try { const G = ARP.game, S = G.S, tap = k => { G.press(k); G.release(k) }, keep = G.capture(); if (S.screen === 'boot') G.enterPlay(); if (S.playing) tap('select');
  /* (Build 77) BASS ARP, a chord changed by hand in the middle of a bar: the bass answers on that very step with the new root (the old chord's note rang on under the new chord for up to nearly half a bar) */
  const bad = [], seen = []; try { G.applyFactory(G.factory.find(f => f.name === 'MIDNIGHT SEQUENCE')); if (S.playing) tap('select'); Object.assign(S, {engine: 2, auto: false, src: 0, plen: 1, chance: 0, poly: 0, swing: 0, user: false, pattern: 0, cx: 1, rate: 1, bpm: 120, key: 9, mode: 1, bassSnd: 11, drums: 0, bass: 2, slots: [[57, 60, 64], [52, 56, 59]], orders: [[], []], slot: 0, cbars: [1, 1]});
    for (const bl of [0, 1, 2, 3, 4]) { S.bln = bl; let worst = 0;
      for (let cs = 1; cs < 16; cs++) { S.slot = 0; const L = G.bass.lanes(), mul = ARP.arp.RATES[S.rate].mul, perBar = Math.round(L.grid / mul), tick = 60 / S.bpm / (L.grid === 12 ? 3 : 4), step = tick * mul, o = []; let st = null;
        for (let n = 0; n < 3 * perBar; n++) { if (n === perBar + cs) S.slot = 1; st = G.bass.step(n, n * step, L, mul, perBar, tick, st, () => true, (m, v, d) => o.push({n, m, d})) }
        let old = null, nw = null; for (const q of o) { if (q.n < perBar + cs) old = q; else if (!nw) nw = q } const chT = (perBar + cs) * step, over = Math.max(0, Math.min(old.n * step + old.d, nw ? nw.n * step : 1e9) - chT) / tick; worst = Math.max(worst, over);
        if (nw && nw.n === perBar + cs && nw.m % 12 !== 4) bad.push(['FIFTHS', 'OCTAVES', 'WALK', 'DUB', 'PULSE'][bl] + ' answers step ' + cs + ' with ' + nw.m + ', not the new root E') }
      seen.push(worst.toFixed(2)); if (worst > .01) bad.push(['FIFTHS', 'OCTAVES', 'WALK', 'DUB', 'PULSE'][bl] + ': the old note rings ' + worst.toFixed(2) + ' sixteenths under the new chord') }
  } finally { G.loadPatch(keep) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B77 BASS ARP meets a chord changed by hand at once: the old note under the new chord, in sixteenths, FIFTHS OCTAVES WALK DUB PULSE ' + seen.join(' ') + (bad.length ? ': ' + bad.slice(0, 6).join(' · ') : '')
} catch (e) { return 'FAIL B77 bass-arp-hand-chord threw: ' + String(e && e.message || e).slice(0, 160) } })()
