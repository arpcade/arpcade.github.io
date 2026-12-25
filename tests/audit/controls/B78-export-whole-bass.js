(async () => { try { const G = ARP.game, S = G.S, keep = G.capture(), kx = S.exportBars, bad = [], seen = [], J = JSON.stringify; if (S.screen === 'boot') G.enterPlay();
  /* (Build 78) EXPORT BARS holds the whole bass: with BASS ARP the shortest file is its four-bar line, with a PAD the bars of its MOVES; a DRONE, CHORDS or the bass off leave the lengths as they were */
  const C = G.ctls('EXPORT'), ex = C.find(c => c.n === 'BARS'), bars = () => +(/_(\d+)bars?$/.exec(G.exportName()) || [])[1], files = () => { const o = []; for (let i = 0; i < 5; i++) if (!ex.skip(i)) { S.exportBars = i; o.push(bars()) } return o };
  try { G.applyFactory(G.factory.find(f => f.eng === 2 && !f.line)); Object.assign(S, {plen: 1, auto: false});
    for (const [bass, bmv, bln, want] of [[0, 0, 0, [1, 2, 4, 8, 16]], [3, 0, 0, [1, 2, 4, 8, 16]], [2, 0, 0, [4, 8, 16]], [2, 0, 2, [4, 8, 16]], [1, 0, 0, [1, 2, 4, 8, 16]], [1, 1, 0, [1, 2, 4, 8, 16]], [1, 2, 0, [2, 4, 8, 16]], [1, 3, 0, [4, 8, 16]], [1, 4, 0, [8, 16]], [1, 5, 0, [16]]]) {
      Object.assign(S, {bass, bmv, bln}); S.exportBars = 0; const got = files(), nm = ['OFF', 'PAD', 'ARP', 'DRONE'][bass] + (bass === 1 ? ' MOVES ' + [0, 1, 2, 4, 8, 16][bmv] : bass === 2 ? ' LINE ' + bln : ''); seen.push(nm + ' ' + got.join('/')); if (J(got) !== J(want)) bad.push(nm + ': the files offered are ' + got.join(', ') + ' bars (want ' + want.join(', ') + ')') }
    Object.assign(S, {bass: 2, plen: 3}); S.exportBars = 0; { const got = files(); if (J(got) !== J([12])) bad.push('LENGTH 3 with BASS ARP: ' + got.join(', ') + ' bars (want 12, whole phrases and the whole line)') }
  } finally { G.loadPatch(keep); S.exportBars = kx }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 EXPORT BARS holds the whole bass line and a PAD\'s move (' + seen.join(' · ') + ')' + (bad.length ? ': ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B78 export-whole-bass threw: ' + String(e && e.stack || e).slice(0, 260) } })()
