(async () => { try { const G = ARP.game, S = G.S, T = ARP.theory, P = ARP.gfx.Hi.prototype, ot = P.text, bad = [], fr = n => new Promise(r => { let i = 0; const f = () => ++i >= (n || 3) ? r() : requestAnimationFrame(f); requestAnimationFrame(f) });
  /* (Build 88 audit) A PRINTED OCTAVE IS THE OCTAVE THAT SOUNDS. NOTES printed C4 E4 G4 whatever the engine (PADS sounds C3, BASS C2) and the chord editor printed C3 for the same sound (LEAD sounds C4):
     true on one engine each, and the two pages disagreed. Both now print the octave the engine sounds, the one the play screen's NOTE and the MIDI file write */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) G.press('select');
  const keep = G.capture(), scr = [S.screen, S.menuIdx, S.mlv, S.ctl, S.field, S.editing, S.edRow, S.cursor], nc = [S.ncRoot, S.ncType, S.ncur]; let seen = [];
  P.text = function (s, x, y, o) { seen.push(String(s)); return ot.call(this, s, x, y, o) };
  const look = async () => { await fr(2); seen = []; await fr(3); return seen.slice() }, plain = e => { G.applyFactory(G.factory.find(f => f.name === 'COIN OP CHORDS')); Object.assign(S, {engine: e, octs: [0, null, null], auto: false, bass: 0, slot: 0}) }, low = () => Math.min(...G.simNotes(2).notes.filter(q => !q.g).map(q => q.m));
  try { for (const e of [0, 1, 2]) { const nm = ['BASS', 'PADS', 'LEAD'][e];
      plain(e); Object.assign(S, {screen: 'menu', menuIdx: G.menu.findIndex(m => m.k === 'CHORDS'), mlv: 1, editing: false, ctl: 0, src: 1, ncRoot: 0, ncType: 0, notes: [60, 67, 76]});   // C E G, lit by hand in an open shape
      const s1 = low(), o1 = Math.floor(s1 / 12) - 1; let t = await look(); const want = 'C' + o1 + '  G' + o1 + '  E' + (o1 + 1);
      if (s1 % 12) bad.push(nm + ': NOTES with C lit lowest sounds ' + s1); if (!t.includes(want)) bad.push(nm + ' NOTES: C sounds as C' + o1 + ', the page prints ' + (t.find(q => /^C\d  G\d  E\d$/.test(q)) || 'no such line'));
      for (const lab of ['C' + o1, 'C' + (o1 + 1), 'C' + (o1 + 2)]) if (!t.includes(lab)) bad.push(nm + ' NOTES: the keyboard is not marked ' + lab);
      plain(e); S.slots = [[48, 52, 55]]; S.orders = [[]]; S.progIdx = -1; const s2 = low(), o2 = Math.floor(s2 / 12) - 1; Object.assign(S, {screen: 'chords', edRow: 1, cursor: 48}); t = await look();
      if (s2 % 12) bad.push(nm + ': the chord C E G sounds ' + s2 + ' lowest'); if (!t.includes('C' + o2)) bad.push(nm + ' editor: C sounds as C' + o2 + ', the cursor and the keyboard print ' + t.filter(q => /^C\d$/.test(q)).join(' '));
      if (s1 !== s2) bad.push(nm + ': the first key of NOTES and the editor\'s middle C are no longer one sound (' + s1 + ', ' + s2 + ')') } }
  finally { P.text = ot; G.loadPatch(keep); [S.screen, S.menuIdx, S.mlv, S.ctl, S.field, S.editing, S.edRow, S.cursor] = scr; [S.ncRoot, S.ncType, S.ncur] = nc }
  return (bad.length ? 'FAIL ' + bad.slice(0, 4).join('; ') : 'ok') + ' NOTES and the chord editor print the octave each engine sounds (BASS, PADS, LEAD): the lit keys, the cursor and the keyboard\'s C marks' } catch (e) { return 'FAIL ' + e.message } })()
