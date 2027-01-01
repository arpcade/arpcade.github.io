/* (Build 88 audit, FP-08) PRESS START TAKES ANY FACE BUTTON: only START, A and the middle button answered there, one screen after any button did. B, X, Y and SELECT (the space bar) open the game too
   and start no music; the arrows and the shoulders still do nothing, and the launch animation still plays whole */
(() => { const G = ARP.game, S = G.S, bad = [], B = S.boot, kp = {screen: S.screen, phase: B && B.phase, playing: S.playing}; if (!B) return 'FAIL FP-08 no title state to test';
  const at = ph => { S.screen = 'boot'; B.phase = ph }, tap = k => { G.press(k); G.release(k) };
  try { if (S.playing) return 'ok FP-08 not run while the music plays (the title is behind it)';
    const title = kp.screen === 'boot' && kp.phase !== 'wait' && kp.phase !== 'intro' && kp.phase !== 'loading' ? kp.phase : 'title';
    for (const k of ['up', 'down', 'left', 'right', 'l', 'r', 'l2', 'r2']) { at(title); tap(k); if (S.screen !== 'boot') bad.push(k + ' left the title') }
    for (const k of ['a', 'b', 'x', 'y', 'select', 'start', 'home']) { at(title); tap(k); if (S.screen !== 'play') bad.push(k + ' does not open the game from PRESS START'); if (S.playing) { bad.push(k + ' started the music from the title'); S.screen = 'play'; tap('select') } }
    for (const ph of ['intro', 'loading']) for (const k of ['a', 'b', 'select', 'start']) { at(ph); tap(k); if (S.screen !== 'boot' || B.phase !== ph) bad.push(k + ' cut the launch short (' + ph + ')') }
  } catch (e) { bad.push('threw ' + String(e && e.message || e).slice(0, 160)) } finally { S.screen = kp.screen === 'boot' ? 'play' : kp.screen; B.phase = kp.phase }
  return (bad.length ? 'FAIL ' + bad.slice(0, 6).join(' · ') + ' ·' : 'ok') + ' FP-08 PRESS START: A, B, X, Y, SELECT, START and the middle button open the game, no music starts, arrows and shoulders do nothing, the launch is never cut short' })()
