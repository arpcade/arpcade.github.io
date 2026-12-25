(async () => { try { const AU = ARP.audio, G = ARP.game, S = G.S, au = G.au, w = ms => new Promise(r => setTimeout(r, ms)), bad = [], rep = [];
  /* (Build 78, Zac 12-25: "always push past the dial") a punch raised its effect to a level of its own, 60 to 75 on the dial, and the larger of that and the dial was heard: with its dial at
     80, 21 of the 28 effects that can be held did nothing when their button was held, the HUD lit all the same. Every one of them, its own dial at 0, 30, 60, 80 and 95, held with the stick at
     rest, right and left: at rest it stands at least halfway from its dial to 100 (an echo a sound thins, that much less), and where its own level was more (a low dial) just as it always stood; then REVERB at 80 held on the real button, its send heard rising */
  const ids = Object.keys(AU.KINDS).flatMap(u => AU.KINDS[u].fx).filter(id => AU.canHold(id)), a = new AU.Audio(), lv = (id, D, x, E = 1) => { a.wets = {[id]: AU.fxToWet(id, D)}; a.held = {a: {a: 0, b: Infinity, q: AU.heldAsk(id, x, 0, a.fxp, E)}}; return AU.fxToDial(id, a.lvAt(id, 1, true)) };
  let dead = 0, n = 0; const low = [];
  for (const E of [0, 1, 2]) for (const id of ids) for (const D of [0, 30, 60, 80, 95]) { const r = lv(id, D, 0, E), q = AU.heldAsk(id, 0, 0, a.fxp, E), old = Math.max(D, AU.fxToDial(id, q.w)); n++;
    if (!(r > D)) { dead++; bad.push(id + ' (' + E + ') at ' + D + ': held, ' + r) } else if (r < D + (100 - D) * .5 * Math.min(1, q.l) - 1.5) bad.push(id + ' (' + E + ') at ' + D + ': held only to ' + r + ', halfway is ' + (D + (100 - D) / 2));
    if (old >= D + (100 - D) * .5 * Math.min(1, q.l) + 1.5 && Math.abs(r - old) > .5) low.push(id + ' (' + E + ') at ' + D + ' ' + old + ' > ' + r);
    if (D === 80) { const L = lv(id, D, -1, E), R = lv(id, D, 1, E); if (!(L > D && L <= r && r <= R && (L < R || r === 100))) bad.push(id + ' (' + E + ') at 80: the stick left / rest / right give ' + L + ' / ' + r + ' / ' + R) } }
  if (low.length) bad.push('a punch on a low dial moved: ' + low.slice(0, 4).join(', '));
  rep.push(ids.length + ' effects on BASS, BEDS and LEAD, ' + (n - dead) + ' of ' + n + ' held punches lift (REVERB at 80 held: ' + lv('verb', 80, 0) + ')');
  // the real button, playing
  const keep = G.capture(), map = Object.assign({}, S.punchMap); try { if (S.screen === 'boot') G.enterPlay(); au.resume && au.resume(); for (const q in au.wets) if (au.wets[q] && q !== 'verb') au.setWet(q, 0); au.setWet('verb', AU.fxToWet('verb', 80)); S.punchMap = Object.assign({}, map, {a: 'verb'});
    if (!S.playing) { G.press('select'); G.release('select') } await w(900); const hv = () => au.fx.verb.send.gain.value * au.fx.verb.wet.gain.value, s0 = hv(); G.press('a'); await w(1100); const s1 = hv(); G.release('a'); await w(900);
    rep.push('REVERB 80 on A: its send and wet ' + s0.toFixed(3) + ' > ' + s1.toFixed(3)); if (!(s1 > s0 * 1.05)) bad.push('REVERB at 80 held on A: its send stayed ' + s0.toFixed(3) + ' > ' + s1.toFixed(3)) }
  finally { if (S.playing) { G.press('select'); G.release('select') } S.punchMap = map; G.loadPatch(keep) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 a punch always lifts its effect past the dial: ' + rep.join(' · ') + (bad.length ? ' — ' + bad.slice(0, 8).join(' · ') + (bad.length > 8 ? ' … ' + bad.length + ' in all' : '') : '')
} catch (e) { return 'FAIL B78 punch-past-dial threw: ' + String(e && e.message || e).slice(0, 200) } })()
