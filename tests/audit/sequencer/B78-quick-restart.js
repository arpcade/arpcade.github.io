(async () => { const G = ARP.game, S = G.S, au = G.au, w = ms => new Promise(r => setTimeout(r, ms)), tap = k => { G.press(k); G.release(k) }; let keep = null; const n0 = au.note, d0 = au.dropFrom; try {
  /* (Build 78) SELECT to stop and SELECT again within half a second: the first note comes right on the press, the notes the stopped run had left taken back (it waited for the old beat: up to half a second late at 60 BPM, RATE HALF) · a plain stop still rings out (nothing taken back) */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) { tap('select'); await w(400) } keep = G.capture(); let rec = [], drops = 0;
  au.note = function (t) { rec.push(t); return n0.apply(this, arguments) }; au.dropFrom = function () { drops++; return d0.apply(this, arguments) };
  const out = [], bad = [];
  for (const [name, o] of [['60 BPM HALF', {bpm: 60, rate: 0}], ['90 BPM HALF', {bpm: 90, rate: 0}], ['120 BPM', {bpm: 120, rate: 1}]]) {
    Object.assign(S, {engine: 2, dir: 0, pattern: 0, cx: 8, gate: 5, poly: 0, chance: 0, ghost: 0, swing: 0, slots: [[55, 59, 62]], orders: [[]], slot: 0, auto: false, octs: [0, null, null], src: 0, drums: 0, plen: 1, life: 0, take: 1, was: 0, user: false, bass: 0, lab: -1}, o); au.setTempo(S.bpm);
    tap('select'); await w(1150); drops = 0; tap('select'); const plain = drops; await w(80); rec = []; drops = 0; const press = au.now(); tap('select'); await w(900);
    const first = rec.filter(t => t >= press - .001).sort((a, b) => a - b)[0], ms = first === undefined ? -1 : Math.round((first - press) * 1000); tap('select'); await w(300);
    out.push(name + ' ' + ms + ' ms'); if (ms < 0 || ms > 100 || plain || !drops) bad.push(name + ': first note ' + ms + ' ms after the press, ' + plain + ' taken back on the stop, ' + drops + ' on the start') }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 a quick stop and start comes in on the press: ' + out.join(' · ') + (bad.length ? ' (' + bad.join(' · ') + ')' : '')
} catch (e) { return 'FAIL B78 quick restart threw: ' + String(e && e.message || e).slice(0, 160) } finally { au.note = n0; au.dropFrom = d0; if (S.playing) { tap('select') } if (keep) G.loadPatch(keep) } })()
