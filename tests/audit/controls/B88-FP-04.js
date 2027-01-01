/* (Build 88 audit, FP-04) THE BOTTOM LINE SAYS WHAT THE ARROWS DO: on RANGE the BASS, MOVES and LINE boxes are turned with ▲▼ only (◀▶ keep the value and go along the row), and the line under them
   promised ▲▼◀▶ CHANGE. It names the two pairs apart there, and reads as before on every other box */
(async () => { const G = ARP.game, S = G.S, F = G.factory, bad = []; if (S.screen === 'boot') G.enterPlay(); const tap = k => { G.press(k); G.release(k) }, raf = () => new Promise(r => requestAnimationFrame(() => r())), hint = async () => { S.toastUntil = 0; /* (a notice takes the bottom line's place while it shows) */ await raf(); await raf(); await raf(); return ARP.hints()[0] || {s: ''} };
  const keep = G.capture(true), kp = {screen: S.screen, menuIdx: S.menuIdx, mlv: S.mlv, ctl: S.ctl, undo: S.undo, userLoaded: S.userLoaded, presetName: S.presetName, editing: S.editing}, was = S.playing;
  const open = k => { S.editing = false; S.screen = 'menu'; S.menuIdx = G.menu.findIndex(m => m.k === k); S.mlv = 0; tap('a') };
  try { if (S.playing) { S.screen = 'play'; tap('select') } S.screen = 'play'; G.loadFactory(F.findIndex(f => f.eng === 1));
    open('RANGE'); const cs = G.pageCtls('RANGE'); let n = 0;
    for (let c = 3; c < cs.length; c++) { if (cs[c].bfx || cs[c].k === 'act') continue; S.editing = false; S.ctl = c; tap('a'); if (!S.editing) continue; n++; const b0 = S.bass, h = await hint(), nm = 'RANGE, box ' + (cs[c].n || c) + ': ';
      if (/◀▶ CHANGE|▲▼◀▶ CHANGE/.test(h.s)) bad.push(nm + 'the bottom line still says ◀▶ change it: "' + h.s + '"'); else if (!/▲▼ CHANGE/.test(h.s) || !/◀▶/.test(h.s)) bad.push(nm + 'the bottom line reads "' + h.s + '"'); if (h.cut) bad.push(nm + 'the bottom line is cut by ' + h.cut);
      if (c === 3) { tap('right'); if (S.bass !== b0) bad.push(nm + '▶ changed the value: the line is wrong again'); if (S.editing) bad.push(nm + '▶ did not leave the box') } }
    if (!n) bad.push('no bass box could be opened on RANGE: this check proves nothing');
    /* another box reads as it did */
    open('TEMPO'); S.ctl = 0; tap('a'); if (S.editing) { const h = await hint(); if (!/▲▼◀▶ CHANGE/.test(h.s)) bad.push('TEMPO: the bottom line of an ordinary box reads "' + h.s + '"') } else bad.push('TEMPO: its first box did not open');
  } catch (e) { bad.push('threw ' + String(e && e.message || e).slice(0, 160)) } finally { S.editing = false; G.loadPatch(keep); Object.assign(S, kp); if (S.screen === 'boot') S.screen = 'play'; if (S.playing !== was) { const x = S.screen; S.screen = 'play'; tap('select'); S.screen = x } }
  return (bad.length ? 'FAIL ' + bad.slice(0, 5).join(' · ') + ' ·' : 'ok') + ' FP-04 on the bass boxes of RANGE the bottom line gives ▲▼ to change and ◀▶ to move, uncut; an ordinary box still reads ▲▼◀▶ CHANGE' })()
