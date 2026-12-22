(async () => { try { const G = ARP.game, S = G.S, au = G.au, w = ms => new Promise(r => setTimeout(r, ms)), bad = [];
  /* (Build 72) an echo's time changed twice at once, with the page held up in between (a handheld, a preset loading: TEMPO, TIME and the groove each ask): the
     fade began later than it was asked to, the second change stood inside it, the browser refused it with an error, and the load broke off with the echo at its old time */
  if (S.screen === 'boot') G.enterPlay(); au.resume && au.resume(); const wet = au.wets.delay || 0; au.setWet('delay', 50); await w(400);
  const ac = au.ac, L = au.fx.delay.d, was = L.delayTime.value, stall = ms => { const e = performance.now() + ms; while (performance.now() < e); };
  const stands = v => { const g = L.g.map(x => x.gain.value), a = g[0] > .5 ? 0 : 1; return Math.abs(L.d[a].delayTime.value - v) < 1e-4 && Math.abs(g[a] - 1) < 1e-3 && g[1 - a] < 1e-3 };
  let thrown = 0, off = 0;
  for (let k = 0; k < 16; k++) { const v = .25 + (k % 5) * .06, t = ac.currentTime; stall(6 + k % 12); try { L.set(.2 + (k % 7) * .05, t); L.set(v, ac.currentTime) } catch (e) { thrown++ } await w(190); if (!stands(v)) off++ }
  if (thrown || off) bad.push(thrown + ' of 16 changes refused with an error, the echo left wrong after ' + off);
  // even a fade the browser does refuse (its end forced to "long ago" here) ends on the new time, at full level, without an error
  let hard = 0; for (let k = 0; k < 4; k++) { const v = .3 + k * .05; try { L.set(.22 + k * .05, ac.currentTime); L.s = L.e = 0; L.set(v, ac.currentTime + .01) } catch (e) { hard++ } await w(190); if (!stands(v)) hard++ }
  if (hard) bad.push('a refused fade: ' + hard + ' of 4 went wrong');
  L.set(was, ac.currentTime); au.setWet('delay', wet);
  return (bad.length ? 'FAIL ' : 'ok ') + 'ECHOLINE an echo\'s time changed twice in one breath, 16 times with the page held up 6 to 17 ms: ' + thrown + ' errors, ' + off + ' left wrong · 4 refused fades: ' + hard + ' wrong' + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL ECHOLINE threw: ' + String(e && e.message || e).slice(0, 160) } })()
