(() => { const G = ARP.game, S = G.S, R = ARP.arp, bad = []; if (S.screen === 'boot') G.enterPlay(); const keep = G.capture(); let n = 0;
  /* a CHANCE kept before Build 78 (no dial78rhythm) below a machine's HOME sounds as it was kept: the same rests are not yet the same notes there, so it keeps the old count unless a number plays the very notes */
  const sig = () => { G.mach.state().key = ''; return G.simNotes(8).notes.map(q => [q.k, q.m, Math.round(q.v * 1e3), Math.round(q.d * 1e3)].join()).join(' ') };
  try { for (const [id, e] of [['stages', 1], ['munich', 1], ['acid', 2], ['fugue', 0]]) for (const cx of [2, 5, 6, 7]) for (const ch of [1, 4, 7, 10]) for (const pat of [0, 5]) { const plen = 1, seed = 7;
      Object.assign(S, {engine: e, dir: R.dirIndex(id), cx, pattern: pat, rate: 1, poly: 0, chance: ch, ghost: 0, drift: 0, life: 0, gate: 5, swing: 0, slots: [[57, 60, 64]], orders: [[]], slot: 0, auto: false, octs: [0, null, null], src: 0, notes: [], machSeed: seed, var78: seed, plen, user: false, was: 0, pedal: 0, lnLock: false, gtLock: false, chLock: true});
      const p = JSON.parse(JSON.stringify(G.capture())); delete p.dial78rhythm; p.chLock = undefined; p.lnLock = undefined; S.lnLock = plen > 1; const old = sig(); G.loadPatch(p); n++; if (sig() !== old) bad.push(id + ' COMPLEXITY ' + cx + ' CHANCE ' + ch + ' ' + R.PATTERNS[pat].name) } }
  finally { G.loadPatch(keep) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 a CHANCE kept before Build 78 below HOME sounds as kept: ' + n + ' saves' + (bad.length ? ' — changed: ' + bad.slice(0, 6).join(', ') : '') })()
