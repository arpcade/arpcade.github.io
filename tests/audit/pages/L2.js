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
    const bad = [], keep = [S.engine, JSON.stringify(S.octs), S.src, S.slot];
    for (const [eng, octs] of [[2, [3, null, null]], [2, [2, 3, null]], [0, [-3, null, null]], [1, [3, 3, 3]], [0, [0, null, null]]]) { S.engine = eng; S.octs = octs; S.src = 0; S.slot = 0; page('RANGE', -1); const F = await frame(), sy = 180.7, lines = F.l.filter(l => l[0] === l[2] && Math.abs(l[3] - sy) < .01 && (l[4] === '242,242,242' || l[4] === '251,87,1') && sy - l[1] > 6).length, n = +(F.t.filter(t => /^[0-9]+$/.test(t.s) && t.sc > 1.5).pop() || {}).s;
      if (lines !== n) bad.push(['BASS', 'BEDS', 'LEAD'][eng] + ' at ' + octs.filter(o => o !== null).join(' ') + ': ' + n + ' IN PLAY, ' + lines + ' lines on the strip') }
    S.engine = keep[0]; S.octs = JSON.parse(keep[1]); S.src = keep[2]; S.slot = keep[3];
    return (bad.length ? 'FAIL ' + bad.join(' | ') : 'ok') + ' RANGE: the piano strip shows a line for every note IN PLAY, with keyboards at +3 and -3';
  })() } catch (e) { res = 'FAIL the check itself threw: ' + (e && e.message) } done(); return res })()