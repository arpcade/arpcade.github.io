(async () => { const G = ARP.game, S = G.S, R = ARP.arp, w = ms => new Promise(r => setTimeout(r, ms)), tap = k => { G.press(k); G.release(k) }; let keep = null; try {
  /* (Build 69) the pictures tell the truth: the pass PATTERN's steps and DIRECTION's figure draw (with EVOLUTION or LENGTH on) is the pass heard, step for step and note for note */
  if (S.screen === 'boot') G.enterPlay(); if (ARP.arcade && ARP.arcade.on) ARP.arcade.on = false; S.screen = 'play'; S.held = null; await w(200); if (S.playing) { tap('select'); await w(300) } keep = G.capture();
  const sec = 60 / 240 / 4, out = [], dirOf = id => R.DIRECTIONS.findIndex(d => d.id === id);
  for (const [o, label] of [[{dir: dirOf('updown'), cx: 4, evo: 10, plen: 4}, 'UP DOWN · LENGTH 4 · EVOLUTION 10'], [{dir: dirOf('turing'), cx: 3, evo: 9, plen: 1}, 'TURING · EVOLUTION 9'], [{dir: dirOf('euclid'), cx: 3, evo: 8, plen: 2}, 'EUCLID · LENGTH 2 · EVOLUTION 8'], [{dir: dirOf('turing'), cx: 4, evo: 6, plen: 4, drift: 4}, 'TURING · DRIFT 4 · LENGTH 4 · EVOLUTION 6']]) {
    Object.assign(S, {engine: 2, pattern: 0, rate: 1, poly: 0, chance: 0, ghost: 0, drift: 0, swing: 0, slots: [[55, 59, 62]], orders: [[]], slot: 0, auto: false, octs: [0, 1, null], src: 0, bpm: 240, drums: 0, lab: -1, machSeed: 5}, o); G.mach.state().key = '';
    const LIVE = new Map(), STEPS = [], PASS = new Map(), T0 = G.au.now(), id = R.DIRECTIONS[S.dir].id, mach = !!G.machOn();
    const iv = setInterval(() => { for (const e of G.played()) if (e.lane === 0 && e.t > T0) LIVE.set(e.t.toFixed(5) + ':' + e.midi, {t: e.t, m: e.midi}); for (const q of G.clock().steps) if (q.t > T0 && (!STEPS.length || q.t > STEPS[STEPS.length - 1].t + 1e-6)) STEPS.push({n: q.n, t: q.t});
      const v = mach ? G.mach.pass(id) : G.evo.heard(); if (v && v.n0 !== undefined && !PASS.has(v.n0)) PASS.set(v.n0, JSON.parse(JSON.stringify(v))) }, 20);
    tap('select'); await w(4200); clearInterval(iv); tap('select'); await w(250);
    let steps = 0, wrong = []; for (const [n0, v] of PASS) { if (n0 === 0) continue; for (let k = 0; k < v.len; k++) { const st = STEPS.find(s => s.n === n0 + k); if (!st) continue; steps++;
        const ms = [...LIVE.values()].filter(e => e.t >= st.t - .0005 && e.t < st.t + .0005).map(e => e.m); if (!!v.hits[k] !== ms.length > 0 || (v.hits[k] && !ms.includes(v.notes[k]))) wrong.push((n0 + k) + ':' + (v.hits[k] ? v.notes[k] : '-') + '/' + (ms.join(',') || '-')) } }
    out.push([label, PASS.size, steps, wrong]) }
  const bad = out.filter(([, p, s, wr]) => p < 3 || s < 30 || wr.length);
  return (bad.length ? 'FAIL ' : 'ok ') + 'EVO5 the steps and the figure drawn are the ones heard — ' + out.map(([l, p, s, wr]) => l + ': ' + p + ' passes, ' + s + ' steps' + (wr.length ? ', WRONG ' + wr.slice(0, 5).join(' ') : ' all true')).join(' · ')
} catch (e) { return 'FAIL EVO5 threw: ' + String(e && e.message || e).slice(0, 160) } finally { if (S.playing) tap('select'); S.evo = 0; S.plen = 1; if (keep) G.loadPatch(keep) } })()
