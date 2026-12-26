(async () => { const G = ARP.game, S = G.S, AU = ARP.audio, sr = 48000, bad = [], keep = G.capture(), e0 = S.engine, so0 = S.sound.slice(), lab0 = S.lab, R0 = Math.random;
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") ATTACK on a sound designed with an
     instant start, SUSTAIN on a pluck (none) or on a sound held full, WIDTH on a bass that sits dead centre: half of each dial was one sound. Through the SOUND page's own
     dials, on all 99 sounds: every step of ATTACK and SUSTAIN gives the voice another attack or sustain level, from the first click; then four renders of a short
     phrase prove the first click is heard (ATTACK, SUSTAIN both ways, WIDTH on a centred bass), and the sound as designed is the one the dial rests on */
  const C = () => G.ctls('SOUND'), dialOf = n => C().find(c => c.n === n), args = (e, s) => ARP.slots.args(e, s), envOf = A => A.opt.lab && A.opt.lab.env;
  const def = [5, 5, 5, 5, 5, 5, 5, 0, 0, 5], walk = (c, d) => { for (let i = 0; i < 12; i++) c.step(d) };
  const at = (e, s) => { S.engine = e; S.lab = -1; S.sound[e] = s; S.shape[e][s] = def.slice() };
  try {
    for (let e = 0; e < 3; e++) for (let s = 0; s < 33; s++) { const A = args(e, s), nm = ARP.slots.name(e, s), E5 = AU.shaped(e, A.snd, def, envOf(A));
      for (const [n, q] of [['ATTACK', 'a'], ['SUSTAIN', 's']]) { at(e, s); const c = dialOf(n); walk(c, -1); const seen = [];
        for (let i = 0; i < 11; i++) { seen.push([c.get(), AU.shaped(e, A.snd, S.shape[e][s], envOf(A))[q]]); c.step(1) }
        const ps = seen.map(x => x[0]).join(','); if (ps !== '0,1,2,3,4,5,6,7,8,9,10') { bad.push(nm + ' ' + n + ' reads ' + ps); continue }
        const dead = []; for (let i = 1; i < 11; i++) if (seen[i][1] === seen[i - 1][1]) dead.push(i - 1 + '=' + i); if (dead.length) bad.push(nm + ' ' + n + ' ' + dead.join(' '));
        if (!seen.some(x => x[1] === E5[q])) bad.push(nm + ' ' + n + ': no step is the sound as designed') } }
    /* the first click heard: a short phrase rendered offline as the game hands it to the engine */
    let seed = 1; const prng = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296 };
    const render = async (e, s, sh) => { seed = 11; Math.random = prng; let oc; try { oc = new OfflineAudioContext(2, Math.round(2.8 * sr), sr); const a = new AU.Audio(); a.levelDb = 0; a.tapeSpeed = () => 1; a.build(oc); await a.enableSynth(); a.setTempo(120); a.groove(4, false);
      const A = args(e, s), m0 = [45, 57, 69][e] + 12 * ((A.rng && A.rng[0]) || 0); [[.05, 0, .9, .15, -.3], [.3, 7, .7, .15, .3], [.55, 12, .85, .9, 0], [1.7, 3, .8, .2, -.3]].forEach(([t, dm, v, d, pan], i) => a.note(t, m0 + dm, v, d, e, A.snd, Object.assign({}, A.opt, {shape: sh, pan, st: 2 * i, t0: 0, bar: 2}))) } finally { Math.random = R0 }
      const b = await oc.startRendering(); return [b.getChannelData(0), b.getChannelData(1)] };
    const diff = (a, b) => { let q = 0, t = 0; for (let c = 0; c < 2; c++) for (let i = 0; i < a[c].length; i++) { const d = a[c][i] - b[c][i]; q += d * d; t += a[c][i] * a[c][i] + b[c][i] * b[c][i] } return q === 0 ? -999 : 10 * Math.log10(2 * q / t) };
    const find = (e, nm) => [...ARP.slots.list[e].keys()].reverse().find(s => ARP.slots.name(e, s) === nm)   /* (Build 79) the older of two of a name */;
    for (const [e, nm, n, from, to] of [[0, 'PICKED BASS', 'ATTACK', 0, 1], [2, 'MUSIC BOX', 'SUSTAIN', 0, 1], [1, 'MUTED PIANO', 'SUSTAIN', 10, 9], [0, 'PICKED BASS', 'WIDTH', 0, 1], [0, 'DARK MATTER', 'WIDTH', 5, 4]]) { const s = find(e, nm); if (s === undefined) { bad.push('set-up: no ' + nm); continue }
      at(e, s); const c = dialOf(n), rest = c.get(); if (rest !== from) { bad.push(nm + ' ' + n + ' rests at ' + rest + ', not ' + from + ' (where the sound as designed stands)'); continue }
      const a = await render(e, s, S.shape[e][s].slice()); c.step(to - from); if (c.get() !== to) { bad.push(nm + ' ' + n + ' does not step to ' + to); continue } const b = await render(e, s, S.shape[e][s].slice()), d = diff(a, b);
      if (!(d > -60)) bad.push(nm + ' ' + n + ' ' + from + ' to ' + to + ' unheard (' + d.toFixed(1) + ' dB)'); c.step(from - to); if (S.shape[e][s][[0, 0, 2, 0, 0, 5, 6][['', '', 'ATTACK', '', '', 'SUSTAIN', 'WIDTH'].indexOf(n)]] !== 5) bad.push(nm + ' ' + n + ': back at its rest the number kept is not 5') }
    /* B on a grabbed dial puts back the number that was kept, even one from the half that is one sound (a save's SUSTAIN 3 on a pluck reads 0) */
    { const s = find(2, 'MUSIC BOX'), M = G.menu, tap = k => { G.press(k); G.release(k) }; at(2, s); S.shape[2][s][5] = 3; S.naming = null; S.pickList = null; S.screen = 'menu'; S.menuIdx = M.findIndex(m => m.k === 'SOUND'); S.mlv = 1; S.editing = false; S.ctl = C().findIndex(c => c.n === 'SUSTAIN');
      const p0 = dialOf('SUSTAIN').get(); tap('a'); tap('up'); const p1 = dialOf('SUSTAIN').get(); tap('b'); if (p0 !== 0 || p1 !== 1) bad.push('MUSIC BOX SUSTAIN kept at 3 reads ' + p0 + ', one up ' + p1); if (S.shape[2][s][5] !== 3) bad.push('B left MUSIC BOX SUSTAIN at ' + S.shape[2][s][5] + ', not the 3 kept'); S.editing = false; S.screen = 'play'; S.mlv = 0 }
  } finally { Math.random = R0; S.engine = e0; S.sound = so0; S.lab = lab0; G.loadPatch(keep) }
  return (bad.length ? 'FAIL ' + bad.slice(0, 12).join('; ') + (bad.length > 12 ? ' … (' + bad.length + ')' : '') : 'ok') + ' EVERY STEP OF ATTACK, SUSTAIN AND WIDTH IS HEARD FROM THE FIRST CLICK (Build 78): on all 99 sounds, each step of ATTACK and SUSTAIN moves the voice; the first click of ATTACK, SUSTAIN and WIDTH is heard where half the dial was one sound; the dial rests on the sound as designed' })()
