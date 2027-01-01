(async () => { const G = ARP.game, S = G.S, au = G.au, R = ARP.arp, P = ARP.gfx.Hi.prototype, o0 = {text: P.text, frame: P.frame, rect: P.rect, uline: P.uline, udisc: P.udisc, clear: P.clear}; let cur = null, last = null;
  const col = c => (c || []).map(v => Math.round(v)).join(',');
  P.clear = function () { last = cur; cur = {t: [], f: [], r: [], l: [], d: []}; return o0.clear.apply(this, arguments) };
  P.text = function (s, x, y, o) { const w = o0.text.call(this, s, x, y, o); if (cur) { o = o || {}; const sc = this.scOf(o.sc); let x0 = x; if (o.align === 'c') x0 -= w / 2; else if (o.align === 'r') x0 -= w; const y0 = y - 3.5 * (sc - (o.sc || 1)); cur.t.push({s: String(s), x0, y0, x1: x0 + w, y1: y0 + 7 * sc, sc, c: col(o.c)}) } return w };
  P.frame = function (x, y, w, h, c) { if (cur) cur.f.push([x, y, w, h, col(c)]); return o0.frame.apply(this, arguments) };
  P.rect = function (x, y, w, h, c) { if (cur) cur.r.push([x, y, w, h, col(c)]); return o0.rect.apply(this, arguments) };
  P.uline = function (x0, y0, x1, y1, c) { if (cur) cur.l.push([x0, y0, x1, y1, col(c)]); return o0.uline.apply(this, arguments) };
  P.udisc = function (x, y, r, c) { if (cur) cur.d.push([x, y, r, col(c)]); return o0.udisc.apply(this, arguments) };
  const raf = () => new Promise(r => requestAnimationFrame(() => r())), frame = async () => { await raf(); await raf(); await raf(); return last }, wait = ms => new Promise(r => setTimeout(r, ms)), tap = (...ks) => { for (const k of ks) { G.press(k); G.release(k) } };
  const page = (k, ctl, edit) => { S.naming = null; S.pickList = null; S.recipe = false; S.editing = false; S.screen = 'menu'; S.menuIdx = G.menu.findIndex(m => m.k === k); S.mlv = 0; if (ctl == null) return; tap('a'); if (ctl >= 0) S.ctl = ctl; if (edit) tap('a') };
  const done = () => { Object.assign(P, o0); if (S.playing) tap('select'); S.naming = null; S.pickList = null; S.recipe = false; S.editing = false; S.mlv = 0; S.screen = 'play' };
  const web = document.getElementById('hi').getBoundingClientRect().width / 320 < 1.4, size = web ? 'letters drawn larger (a small screen)' : 'letters as designed';
  /* text that leaves the screen or the panel, or lies over other text */
  const clash = F => { const out = [], T = F.t.filter(t => t.s.trim()); for (const t of T) { if (t.x0 < -.3 || t.x1 > 320.3 || t.y0 < -.3 || t.y1 > 240.3) out.push('"' + t.s + '" leaves the screen'); else if (S.screen === 'menu' && t.y0 >= 20 && t.y1 <= 221 && (t.x0 < 96 ? t.x1 > 92.3 : t.x0 < 100.4 || t.x1 > 307.6)) out.push('"' + t.s + '" leaves its panel (' + t.x0.toFixed(0) + '–' + t.x1.toFixed(0) + ')') }
    for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) { const a = T[i], b = T[j]; if (a.s === b.s && Math.abs(a.x0 - b.x0) < 3 && Math.abs(a.y0 - b.y0) < 3) continue; if (Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > .8 && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > .8) out.push('"' + a.s + '" over "' + b.s + '"') } return out };
  let res; try { res = await (async () => {
    const bad = [], keep = [S.rate, S.pattern, S.bpm, S.drums]; S.pattern = 0; S.drums = 0; S.bpm = 120; au.setTempo(120); const bars = [];
    for (const rate of [0, 1, 2]) { S.rate = rate; page('TEMPO', -1); const F = await frame(), t = F.t.filter(q => /^[0-9]+\.[0-9][0-9]$/.test(q.s)).pop(); bars.push(t ? t.s : '?') }
    if (bars.some(b => b !== '2.00')) bad.push('ONE BAR at 120 BPM reads ' + bars.join(' / ') + ' on HALF / NORMAL / DOUBLE (2.00 each)');
    /* (Build 88) the sound system's own repair (on a starved test machine the clock watch builds a new one) sets the heard clock back to zero in the middle of a measurement: "beat lights" of -11.30 s.
       Such a run is thrown away and measured again, three times at most; the measurement itself is as strict as it was */
    const lights = []; let redo = 0; for (const rate of [0, 2]) { let m = [], whole = false; for (let go = 0; go < 3 && !whole; go++) { S.rate = rate; page('TEMPO', -1); const ac0 = au.ac; tap('select'); await wait(400); const seq = []; let b0 = -1, t0 = 0; const end = performance.now() + 2300;
      while (performance.now() < end) { const F = await frame(), lit = F.r.filter(r => Math.abs(r[1] - 8.75) < .01 && Math.abs(r[2] - 2.5) < .01), b = lit.length ? Math.round((lit[0][0] - 149.75) / 6) : -1, t = au.heard(); if (b !== b0) { if (b0 >= 0 && t0) seq.push(t - t0); b0 = b; t0 = t } }
      tap('select'); await wait(120); m = seq.slice(1); whole = au.ac === ac0; if (!whole) { redo++; await wait(2500) } }
      if (!whole) { bad.push('RATE ' + R.RATES[rate].name + ': the sound system was rebuilt during each of three measurements'); lights.push(0); continue }
      lights.push(m.length ? m.reduce((a, v) => a + v, 0) / m.length : 0); if (!m.length || m.some(v => Math.abs(v - .5) > .12)) bad.push('RATE ' + R.RATES[rate].name + ': a beat light stays ' + m.map(v => v.toFixed(2)).join(' ') + ' s (a beat is 0.50 s)') }
    [S.rate, S.pattern, S.bpm, S.drums] = keep; au.setTempo(S.bpm);
    return (bad.length ? 'FAIL ' + bad.join(' | ') : 'ok') + ' TEMPO follows the tempo, not RATE: ONE BAR ' + bars.join(' / ') + ' s on HALF / NORMAL / DOUBLE at 120 BPM, and a beat light lasts ' + lights.map(v => v.toFixed(2)).join(' / ') + ' s on HALF / DOUBLE' + (redo ? ' (measured again ' + redo + ' time' + (redo > 1 ? 's' : '') + ': the sound system rebuilt itself meanwhile)' : '');
  })() } catch (e) { res = 'FAIL the check itself threw: ' + (e && e.message) } done(); return res })()