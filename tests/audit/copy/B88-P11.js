(() => { const G = ARP.game, S = G.S, T = ARP.theory, F = G.factory, bad = [], keep = G.capture(), scr = S.screen; if (S.screen === 'boot') G.enterPlay(); if (S.playing) { G.press('select'); G.release('select') }
  /* (Build 88 audit) each FACTORY preset carries two lines of text about itself (tech, why) that no screen shows today. They are kept true of what the preset plays, in the game's own words, so they can be shown again as they stand:
     a chord they name is a chord of the preset's own progression · a preset kept on one chord says "with AUTO on" when it talks of chords stepping · a number of three digits is the preset's own tempo ·
     a capitalised word inside a sentence is one of the game's own labels (all capitals), a chord or a mode, never the name of a place, a maker or a machine */
  const MODES = ['Ionian', 'Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Aeolian', 'Locrian'], chordish = w => /^[A-G][♭♯]?(?:maj|m)?\d*$/.test(w) || /^[IViv]+(?:maj)?\d*$/.test(w);
  let n = 0; try { for (const f of F) { n++; const tech = String(f.tech || ''), why = String(f.why || ''), both = tech + ' · ' + why;
      if (!tech || tech.length > 18) bad.push(f.name + ': its tag is missing or longer than 18 letters'); if (why.length <= 20) bad.push(f.name + ': no text');
      for (const m of both.matchAll(/(?<![\d.,\/])\d{3}(?![\d%\/])/g)) if (m[0] !== String(f.bpm)) bad.push(f.name + ': the number ' + m[0] + ' is not its tempo');
      for (const m of why.matchAll(/(?:(?<=[a-z0-9,;:%)] )|(?<=\())[A-Z][A-Za-z♭♯ø\d-]*/g)) { const w = m[0]; if (w !== w.toUpperCase() && !chordish(w) && !MODES.includes(w)) bad.push(f.name + ': "' + w + '" inside a sentence') }
      if (/\bAUTO\b/.test(why) && f.auto !== true && !/with AUTO on/i.test(why)) bad.push(f.name + ' is kept on one chord and its text speaks of AUTO as if it were on');
      const named = [...why.matchAll(/(?<![A-Za-z♭♯\/])[A-G][♭♯]?(?:maj|m|ø|dim|sus|add|aug)?\d*(?:[♭♯]\d+)*(?![A-Za-z♭♯\d])/g)].map(m => m[0]).filter(w => !/^[A-G][♭♯]?$/.test(w));
      if (named.length) { G.applyFactory(f); const own = S.slots.map(c => T.nameChord(c, {key: S.key, mode: S.mode}).name), off = [...new Set(named.filter(w => !own.includes(w)))]; if (off.length) bad.push(f.name + ' names ' + off.join(' ') + ', its chords are ' + [...new Set(own)].join(' ')) } }
  } catch (e) { bad.push('threw ' + String(e && e.message || e).slice(0, 160)) } finally { G.loadPatch(keep); S.screen = scr }
  return (bad.length ? 'FAIL ' + bad.slice(0, 8).join(' · ') + (bad.length > 8 ? ' … ' + bad.length + ' in all' : '') + ' ·' : 'ok') + ' P11 the text each FACTORY preset carries about itself is true of what it plays and in the game\'s own words (' + n + ' presets)' })()
