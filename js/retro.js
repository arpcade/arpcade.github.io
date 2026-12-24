/* RETRO LETTERING FOR THE PAGE (Zac 12-15: "I want retro text on all of this"). Every word around the handheld — the header, the shoulder
   names, the byline, CONTROLS and the whole controls sheet — is drawn with the game's OWN letters: the 5 × 7 design traced into single pen
   strokes (gfx.js strokesOf), as thin vector lines, no pixels. Each word becomes a small inline drawing, so lines still wrap like text; the real
   words stay in the page for screen readers and search. Sizes and spacing come from each element's own CSS (font-size, letter-spacing). */
(function (A) {
  const MAP = {'’': "'", '‘': "'", '›': '>', '–': '-', '—': '-', '←': '◀', '→': '▶', '↑': '▲', '↓': '▼', '✕': 'X', '…': '...'};
  const NS = 'http://www.w3.org/2000/svg', f = n => +n.toFixed(2);
  function word(w, u, tr) {
    const S = A.gfx.strokesOf, n = w.length, adv = 6 + tr, W = n * adv - 1 - tr, sw = Math.max(.92, 1.3 / u);   // (2.26, Zac 12-15 "wispy and hard to read") the in-game MENU weight: never thinner than 1.3 CSS pixels
    let d = '', fill = '';
    for (let k = 0; k < n; k++) { const st = S(w[k]), ox = k * adv + .5, oy = .5;
      for (let q = 0; q < st.s.length; q += 4) { const x0 = ox + st.s[q], y0 = oy + st.s[q + 1], x1 = ox + st.s[q + 2], y1 = oy + st.s[q + 3]; d += `M${f(x0)} ${f(y0)}L${f(x1 + (x0 === x1 && y0 === y1 ? .01 : 0))} ${f(y1)}` }
      if (st.ring) d += `M${f(ox + st.ring[0] + st.ring[2])} ${f(oy + st.ring[1])}a${st.ring[2]} ${st.ring[2]} 0 1 0 ${-2 * st.ring[2]} 0a${st.ring[2]} ${st.ring[2]} 0 1 0 ${2 * st.ring[2]} 0`;
      for (let q = 0; q < st.d.length; q += 3) { const r = st.d[q + 2], cx = ox + st.d[q], cy = oy + st.d[q + 1]; fill += `M${f(cx + r)} ${f(cy)}a${r} ${r} 0 1 0 ${-2 * r} 0a${r} ${r} 0 1 0 ${2 * r} 0` }
      if (st.poly) for (const P of st.poly) { fill += `M${f(ox - .5 + P[0])} ${f(oy - .5 + P[1])}`; for (let q = 2; q < P.length; q += 2) fill += `L${f(ox - .5 + P[q])} ${f(oy - .5 + P[q + 1])}`; fill += 'Z' } }
    const s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', `-.4 -.4 ${f(W + .8)} 7.8`); s.setAttribute('width', f((W + .8) * u)); s.setAttribute('height', f(7.8 * u)); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'rw');
    s.innerHTML = (d ? `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${f(sw)}" stroke-linecap="round" stroke-linejoin="round"/>` : '') + (fill ? `<path d="${fill}" fill="currentColor"/>` : '');
    return s;
  }
  function letter(el) {
    const text = el.dataset.text != null ? el.dataset.text : el.textContent; if (!text.trim()) return; el.dataset.text = text;
    const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize) || 12, ls = parseFloat(cs.letterSpacing) || 0, u = fs * .72 / 7, tr = Math.max(0, ls / u);
    el.textContent = ''; const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = text; el.append(sr);
    text.toUpperCase().replace(/[’‘›–—←→↑↓✕…]/g, c => MAP[c]).split(/\s+/).filter(Boolean).forEach((w, i) => { if (i) el.append(' '); el.append(word(w, /^[▲▼◀▶●]$/.test(w) && el.tagName === 'KBD' ? u * 1.7 : u, tr)) });   // a lone arrow or dot on a key is drawn bigger, so it reads like the key's own mark
  }
  const SEL = 'header .hook, .testbar, .lbl, .phfoot p, .ctlbtn, .help .title, .help .shead + .grp h2, .help h2, .help kbd, .help .row > span:last-child, .help .sfoot, .help .close, .help .lhint, .help .givewhy, .gvn, .gvh';
  // the header's ARPCADE uses the title screen's own blocky letters (2.24.8)
  const block = () => { const h = document.querySelector('header h1'); if (!h || !A.scenes || !A.scenes.blockSVG || h.dataset.block) return; h.dataset.block = 1; const txt = h.textContent;
    h.innerHTML = '<span class="sr">' + txt + '</span>' + A.scenes.blockSVG(txt.toUpperCase(), 'currentColor').replace('<svg ', '<svg aria-hidden="true" class="blk" ') };
  const all = () => { block(); document.querySelectorAll(SEL).forEach(letter) };
  A.retro = {all, letter};
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', all); else all();
  let t = 0; addEventListener('resize', () => { clearTimeout(t); t = setTimeout(all, 150) });   // sizes follow the layout (phone ↔ computer, turning the phone)
})(window.ARP = window.ARP || {});
