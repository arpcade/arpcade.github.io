(async () => { try { const G = ARP.game, S = G.S, T = ARP.theory, P = ARP.gfx.Hi.prototype, ot = P.text, bad = [], fr = n => new Promise(r => { let i = 0; const f = () => ++i >= (n || 3) ? r() : requestAnimationFrame(f); requestAnimationFrame(f) });
  /* (Build 88 audit) THE NOTES WINDOW SAYS WHAT IT HOLDS. Its first box was labelled KEY and held the chord's ROOT (the key of the song is one tab to the right); both boxes went on naming the picker's last chord, in white,
     over keys lit by hand or brought over from CHANGES (A C E lit under "A"); and the play screen and the file name called a chord picked there CUSTOM. Now: the box is ROOT; the two words are white only
     while the lit keys are that chord, grey otherwise; a picked chord is named where it plays, keys lit by hand stay CUSTOM */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) G.press('select');
  const keep = G.capture(), scr = [S.screen, S.menuIdx, S.mlv, S.ctl, S.field, S.editing], nc = [S.ncRoot, S.ncType, S.ncur], WHITE = '242,242,242'; let seen = [];
  P.text = function (s, x, y, o) { seen.push([String(s), (o && o.c || []).join()]); return ot.call(this, s, x, y, o) };
  const look = async () => { await fr(2); seen = []; await fr(3); return seen.slice() }, N = G.ctls('NOTES'), by = n => N.find(c => c.n === n), put = (c, i) => { const old = c.get(); c.put(i); if (c.done) c.done(old) };
  try { S.screen = 'menu'; S.menuIdx = G.menu.findIndex(m => m.k === 'CHORDS'); S.mlv = 1; S.editing = false; S.ctl = 0; S.src = 1; S.auto = false;
    const R = by('ROOT'), C = by('CHORD'); if (!R || by('KEY')) bad.push('the NOTES window has no ROOT box: ' + N.map(c => c.n).join(' '));
    if (R && C) { put(R, 1); let k = 0; for (; k < C.count(); k++) { put(C, k); if (T.nameChord(S.notes).quality === 'm7') break } const word = T.nameChord(S.notes).name;   // C♯m7, lit by the picker
      let t = await look(); if (!t.some(q => q[0] === 'ROOT') || !t.some(q => q[0] === 'CHORD')) bad.push('the two boxes are not labelled ROOT and CHORD'); if (t.some(q => q[0] === 'KEY')) bad.push('a box on the NOTES window is still labelled KEY');
      const w1 = t.filter(q => q[0] === word); if (!w1.length || w1.some(q => q[1] !== WHITE)) bad.push('the picked chord ' + word + ' is not written in white (' + w1.map(q => q[1]).join(' / ') + ')');
      const f1 = G.exportName(); if (!f1.includes('_' + word.replace(/♯/g, '#').replace(/♭/g, 'b') + '_') || /CUSTOM/.test(f1)) bad.push('a picked chord is not named where it plays: ' + f1);
      const add = [60, 62, 64, 65, 67].map(m => m + 12).find(m => !S.notes.includes(m)); S.notes = S.notes.concat([add]);   // one more key, lit by hand
      t = await look(); const w2 = t.filter(q => q[0] === word); if (!w2.length || w2.some(q => q[1] === WHITE)) bad.push('with a key lit by hand the box still says ' + word + ' in white');
      const f2 = G.exportName(); if (!/_CUSTOM_/.test(f2)) bad.push('keys lit by hand are not CUSTOM where they play: ' + f2) } }
  finally { P.text = ot; G.loadPatch(keep); [S.screen, S.menuIdx, S.mlv, S.ctl, S.field, S.editing] = scr; [S.ncRoot, S.ncType, S.ncur] = nc }
  return (bad.length ? 'FAIL ' + bad.slice(0, 4).join('; ') : 'ok') + ' on NOTES the first box is ROOT, the two words are white only while the lit keys are that chord, and a picked chord is named where it plays (keys lit by hand: CUSTOM)' } catch (e) { return 'FAIL ' + e.message } })()
