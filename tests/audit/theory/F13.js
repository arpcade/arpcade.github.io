(async () => { try { return await ((async () => { const G = ARP.game, S = G.S, T = ARP.theory, bad = [], W = G.worlds[2], Q = s => T.QUALITIES.findIndex(q => q.sym === s);
  const raf = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))));
  G.enterPlay(); if (S.playing) G.press('select'); const keep = G.capture(), scr = [S.screen, S.menuIdx, S.mlv, S.ctl];
  try { S.src = 0; S.engine = 2; S.screen = 'play'; S.progIdx = -1; S.auto = false; const fig = {};
    for (const sym of T.QUALITIES.map(q => q.sym)) { S.slots = [T.buildChord(0, Q(sym))]; S.orders = [[]]; S.slot = 0; await raf(); fig[sym] = (W.wn || []).join(':') }
    const by = {}; for (const k in fig) (by[fig[k]] = by[fig[k]] || []).push('C' + k); for (const f in by) if (by[f].length > 1) bad.push(by[f].join(' and ') + ' draw one figure (' + f + ')');
    for (const [sym, exp] of [['', '4:5:6'], ['m', '10:12:15'], ['7', '4:5:6:7'], ['m7', '10:12:15:18'], ['maj7', '8:10:12:15'], ['9', '8:9:10:12:14'], ['m9', '10:11:12:15:18'], ['7♭9', '16:17:20:24:28'], ['13', '8:9:10:12:13:14'], ['7sus4', '8:11:12:14']]) if (fig[sym] !== exp) bad.push('C' + sym + ' draws ' + fig[sym] + ', not ' + exp) }
  finally { G.loadPatch(keep); [S.screen, S.menuIdx, S.mlv, S.ctl] = scr }
  return (bad.length ? 'FAIL ' + bad.slice(0, 4).join('; ') : 'ok') + ' the LEAD world draws a different figure for each of the ' + T.QUALITIES.length + ' chords (a minor ninth no longer draws the dominant ninth’s)' })()) } catch (e) { return 'FAIL threw: ' + (e && e.message || e) } })()
