(async () => { const G = ARP.game, S = G.S, F = G.factory, AU = ARP.audio, bad = [], J = JSON.stringify, keep = G.capture();
  /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") ATTACK, SUSTAIN and WIDTH on a sound
     designed at one end of the dial step in halves across the half that is heard. A half is kept wherever such a dial can stand on one: in a save read back (USER, your
     settings, the songs) and in a FACTORY or TEST edit read back from storage or the shared copy. On every other dial a number stays whole: a damaged TONE 5.5 is still
     refused (M5) and a save's TONE 5.5 reads as a whole number */
  const find = (e, nm) => [...ARP.slots.list[e].keys()].find(s => ARP.slots.name(e, s) === nm), pb = find(0, 'PICKED BASS'), mp = find(1, 'MUTED PIANO'), dm = find(0, 'DARK MATTER');
  if (pb === undefined || mp === undefined || dm === undefined) return 'FAIL set-up: a sound is missing';
  const i = F.findIndex(f => f.eng === 0), f = i >= 0 ? F[i] : null, was = J(f), k0 = f && ARP.factoryEdits()[f.name];
  try {
    /* a save read back */
    const p = JSON.parse(J(keep)); p.shape[0][pb] = [5.5, 5, 6.5, 5, 5, 5, 7.5]; p.shape[1][mp] = [5, 5, 5, 5, 5, 3.5, 5]; p.shape[0][dm] = [5, 5, 5.5, 5, 5, 5, 5.5]; G.loadPatch(p);
    if (J(S.shape[0][pb].slice(0, 7)) !== '[6,5,6.5,5,5,5,7.5]') bad.push('PICKED BASS read back as ' + J(S.shape[0][pb]) + ' (ATTACK 6.5 and WIDTH 7.5 kept, TONE a whole number)');
    if (S.shape[1][mp][5] !== 3.5) bad.push('MUTED PIANO SUSTAIN 3.5 read back as ' + S.shape[1][mp][5]);
    if (!(S.shape[0][dm][2] % 1 === 0 && S.shape[0][dm][6] % 1 === 0)) bad.push('DARK MATTER (turns both ways) kept a half: ' + J(S.shape[0][dm]));
    G.loadPatch(keep);
    /* an edit read back */
    if (!f) bad.push('set-up: no FACTORY preset on BASS');
    else { const tryEdit = (label, sh, take) => { ARP.factoryEditsMerge({[f.name]: {at: '9999-' + label, sv: 2, st: keep.st, eng: 0, snd: pb, shape: sh}}); const got = J(F[i].shape) === J(sh); if (got !== take) bad.push(label + (take ? ' was refused' : ' was let in')); ARP.factoryRevert(f.name) };
      tryEdit('ATTACK 6.5 on PICKED BASS', [5, 5, 6.5, 5], true); tryEdit('WIDTH 5.5 on PICKED BASS', [5, 5, 5, 5, 5, 5, 5.5], true); tryEdit('TONE 5.5', [5.5, 5, 5, 5], false); tryEdit('TAIL 5.5', [5, 5, 5, 5.5], false);
      if (k0) ARP.factoryEditsMerge({[f.name]: k0}); if (!k0 && J(F[i]) !== was) bad.push('the preset did not come back as designed') }
  } finally { G.loadPatch(keep) }
  return (bad.length ? 'FAIL ' + bad.join('; ') : 'ok') + ' A HALF IS KEPT ONLY WHERE A DIAL STEPS IN HALVES (Build 78): a save and an edit read back keep ATTACK, SUSTAIN or WIDTH halves on a sound designed at one end of the dial, and every other dial stays whole' })()
