(async () => { const G = ARP.game, S = G.S, F = G.factory, bad = [], J = JSON.stringify, frame = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))), tap = k => { G.press(k); G.release(k) };
  /* (Build 78) a FACTORY preset kept with a number from a dial's unheard half (LOW CLOUD's ATTACK 4 on BLACK HOLE, a sound that starts at once: the sound of 5): the dial reads 0
     there, and one click up and one back is no change: A SAVE is not offered, and A twice keeps his rating. Everything is put back */
  if (S.screen === 'boot') G.enterPlay(); if (S.playing) tap('select');
  const keep = G.capture(), ed0 = J(ARP.factoryEdits()), rt0 = (() => { try { return localStorage.getItem('arpcade.ratings') } catch (e) { return null } })(), ui = {screen: S.screen, menuIdx: S.menuIdx, mlv: S.mlv, ctl: S.ctl, bank: S.bank, facSel: S.facSel, recipe: S.recipe};
  const on = async i => { S.screen = 'menu'; S.menuIdx = G.menu.findIndex(m => m.k === 'SAVES'); S.mlv = 1; S.ctl = 0; S.bank = 1; S.recipe = false; S.facSel = i; S.saveMsgUntil = 0; S.toastUntil = 0; await frame(); return ARP.hints().map(h => h.s).join(' / ') };
  try { for (const nm of ['LOW CLOUD', 'MALLET WHEEL', 'LIQUID HOURS', 'STITCHWORK']) { const i = F.findIndex(f => f.name === nm); if (i < 0) { bad.push('no ' + nm); continue }
      S.screen = 'play'; G.loadFactory(i); const c = G.ctls('SOUND').find(x => x.n === 'ATTACK'); if (c.get() !== 0) bad.push(nm + ' ATTACK reads ' + c.get() + ', not 0'); c.step(1); c.step(-1);
      if (/A SAVE/.test(await on(i))) bad.push(nm + ': A SAVE offered after one click up and one back') }
    const nm = 'LOW CLOUD', i = F.findIndex(f => f.name === nm); S.screen = 'play'; G.loadFactory(i); ARP.ratingsMerge({dash74: true, factory: {[nm]: 8}});
    const c = G.ctls('SOUND').find(x => x.n === 'ATTACK'); c.step(1); c.step(-1); await on(i); tap('a'); await frame(); tap('a'); await frame();
    if (ARP.ratings().factory[nm] !== 8) bad.push(nm + ' rated 8: after a click up and back and A twice its rating is ' + ARP.ratings().factory[nm]);
  } finally { for (const k in ARP.factoryEdits()) if (!(k in JSON.parse(ed0))) ARP.factoryRevert(k); S.screen = 'play'; G.loadPatch(keep); try { if (rt0 === null) localStorage.removeItem('arpcade.ratings'); else localStorage.setItem('arpcade.ratings', rt0) } catch (e) {} Object.assign(S, ui); await frame() }
  if (J(ARP.factoryEdits()) !== ed0) bad.push('the edits did not come back as they were');
  return (bad.length ? 'FAIL ' + bad.join('; ') : 'ok') + ' A CLICK UP AND BACK IS NO CHANGE (Build 78): LOW CLOUD, MALLET WHEEL, LIQUID HOURS and STITCHWORK, kept with ATTACK in the half that makes no sound, read 0 and offer no A SAVE after a click up and back; the rating stays' })()
