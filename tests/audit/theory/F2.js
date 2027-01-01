(async () => { try { return await ((async () => { const G = ARP.game, S = G.S, T = ARP.theory, R = ARP.arp, au = G.au, P = ARP.gfx.Hi.prototype, t0 = P.text, bad = []; let seen = [];
  P.text = function (s) { seen.push(String(s)); return t0.apply(this, arguments) };
  const wait = ms => new Promise(r => setTimeout(r, ms)), frames = async () => { seen = []; await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))); return seen.slice() };
  G.enterPlay(); if (S.playing) G.press('select'); const keep = G.capture(), scr = [S.screen, S.menuIdx, S.mlv, S.ctl, S.cursor];
  try { for (const id in au.wets) au.setWet(id, 0); S.src = 0; S.key = 4; S.mode = 0; S.progIdx = -1; S.slots = [[52, 56, 59]]; S.orders = [[]]; S.slot = 0; S.auto = false; S.octs = [0, null, null]; S.pattern = 0; S.rate = 1; S.poly = 0; S.chance = 0; S.swing = 0;
    /* the chord editor's cursor, on the G♯ of E in E major */
    S.screen = 'chords'; S.cursor = 56; let tx = await frames(); const oe = 2 + S.engine;   /* (Build 88 audit) the octave printed is the one this engine sounds (one keyboard on here): BASS 2, PADS 3, LEAD 4, in the editor and on NOTES alike */ if (!tx.includes('G♯' + oe) || tx.includes('A♭' + oe)) bad.push('editor cursor reads ' + tx.filter(s => /^[A-G][♯♭×]*\d$/.test(s)).join(' ') + ', not G♯' + oe);
    /* the DIRECTION staff under machines: no flat may label a note of E major's own chord */
    S.screen = 'menu'; S.menuIdx = G.menu.findIndex(m => m.k === 'DIRECTION'); S.mlv = 1; S.ctl = 0; let sharp = 0;
    for (const id of ['turing', 'lights', 'glass', 'rule', 'dejavu', 'berlin']) { S.dir = R.DIRECTIONS.findIndex(d => d.id === id); for (const [cx, seed] of [[1, 1], [1, 2], [3, 3]]) { S.cx = cx; S.machSeed = seed; G.mach.state().key = ''; tx = (await frames()).filter(s => /^[A-G][♯♭×]*-?\d$/.test(s));
      if (tx.some(s => s.includes('♭'))) bad.push('DIRECTION staff under ' + id + ' reads ' + [...new Set(tx)].join(' ')); if (tx.some(s => s.includes('G♯'))) sharp++ } }
    if (!sharp) bad.push('no machine staff showed the G♯ at all (the check saw nothing)');
    /* NOTES mode: your own notes are not spelled by the CHANGES key (B major here) */
    S.dir = 0; S.cx = 2; S.key = 11; S.src = 1; S.notes = [63, 66, 70]; tx = (await frames()).filter(s => /^[A-G][♯♭×]*-?\d$/.test(s)); if (!tx.some(s => /^E♭/.test(s)) || tx.some(s => /^D♯|^A♯/.test(s))) bad.push('NOTES mode on DIRECTION reads ' + [...new Set(tx)].join(' '));
    /* the NOTES page, notes lit by hand */
    S.notes = [64, 68, 71]; S.menuIdx = G.menu.findIndex(m => m.k === 'CHORDS');   /* (Build 69) NOTES is the NOTES · CHANGES page with NOTES chosen (S.src 1) */ tx = await frames(); if (!tx.some(s => new RegExp('E' + oe + '\\s+G♯' + oe + '\\s+B' + oe).test(s)) || tx.some(s => /A♭\d/.test(s))) bad.push('NOTES page reads ' + tx.filter(s => /\d\s+[A-G]/.test(s)).join(' | '));
    /* the play screen's NOTE: the G♯ of E, and no blank between two notes more than 0.6 s apart */
    S.src = 0; S.key = 4; S.dir = 0; S.cx = 1; S.bpm = 96; au.setTempo(96); S.screen = 'play'; seen = []; G.press('select'); await wait(3400); G.press('select');
    const notes = seen.filter(s => /^NOTE /.test(s)), first = notes.findIndex(s => s !== 'NOTE --'), after = first < 0 ? [] : notes.slice(first);
    if (first < 0) bad.push('NOTE never showed a note'); if (after.some(s => /♭/.test(s))) bad.push('NOTE read ' + [...new Set(after)].join(' ')); if (!after.some(s => /^NOTE G♯/.test(s))) bad.push('NOTE never read G♯ (' + [...new Set(after)].join(' ') + ')');
    if (after.includes('NOTE --')) bad.push('NOTE went blank between notes (' + after.filter(s => s === 'NOTE --').length + ' of ' + after.length + ' frames)');
    for (const [n, chord, ctx, exp] of [[56, [52, 56, 59], {key: 4, mode: 0}, 'G♯'], [56, null, {key: 4, mode: 0}, 'G♯'], [56, null, null, 'A♭'], [63, [47, 51, 54, 58], {key: 11, mode: 0}, 'D♯'], [68, [52, 56, 59], {key: 9, mode: 1}, 'G♯']]) if (T.pitchName(n, chord, ctx || undefined) !== exp) bad.push('pitchName ' + n + ' = ' + T.pitchName(n, chord, ctx || undefined)) }
  finally { P.text = t0; if (S.playing) G.press('select'); G.loadPatch(keep); [S.screen, S.menuIdx, S.mlv, S.ctl, S.cursor] = scr }
  return (bad.length ? 'FAIL ' + bad.slice(0, 4).join('; ') : 'ok') + ' a note is named by its chord and key on the play screen, the chord editor, the NOTES page and a machine’s staff; NOTE stays lit until the next note' })()) } catch (e) { return 'FAIL threw: ' + (e && e.message || e) } })()
