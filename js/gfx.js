/* ARPCADE · the picture: a 320×240 (4:3) light buffer, painted by the scenes, then quantized to a 10-step gray ramp
   through an 8×8 ordered dither, then post-processed by the effect racks (so every effect also bends the image),
   then the UI is drawn on top in exact palette colors. On the Nova (1280×960) it scales ×4 with no blur. */
(function (A) {
'use strict';
const W = 320, H = 240;
const RAMP = [[6,6,8],[18,18,21],[32,32,36],[50,50,55],[74,74,79],[103,103,107],[137,136,138],[173,171,170],[209,206,201],[243,240,232]];
const EMBER = [251, 87, 1], EMBER_DIM = [148, 52, 4];   // the logo's orange
const B8 = (() => { const m = [[0,32,8,40,2,34,10,42],[48,16,56,24,50,18,58,26],[12,44,4,36,14,46,6,38],[60,28,52,20,62,30,54,22],[3,35,11,43,1,33,9,41],[51,19,59,27,49,17,57,25],[15,47,7,39,13,45,5,37],[63,31,55,23,61,29,53,21]];
  const o = new Float32Array(64); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) o[y * 8 + x] = (m[y][x] + .5) / 64; return o })();

/* ── fast sine: a 4096-step table (handhelds' web engines are slow at Math.sin in big loops) ── */
const SINT = new Float32Array(4096); for (let i = 0; i < 4096; i++) SINT[i] = Math.sin(i / 4096 * Math.PI * 2);
const SK = 4096 / (Math.PI * 2);
const fsin = x => SINT[((x * SK) | 0) & 4095], fcos = x => SINT[(((x * SK) | 0) + 1024) & 4095];
/* ── noise ── */
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295 }
function vnoise(x, y) { const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v }
function fbm(x, y, oct) { let s = 0, a = .5, f = 1; for (let i = 0; i < (oct || 5); i++) { s += a * vnoise(x * f, y * f); f *= 2.03; a *= .5 } return s }
/* a tileable-ish nebula texture, computed once */
function nebula(w, h, seed) {
  const t = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const nx = x / w * 6 + seed, ny = y / h * 3;
    const warp = fbm(nx * .7 + 3, ny * .7, 3) * 2.2;
    let v = fbm(nx + warp, ny + warp * .6, 6);
    v = Math.pow(Math.max(0, v - .32) / .68, 1.7);
    const fil = Math.pow(1 - Math.abs(fbm(nx * 2.1 + 9, ny * 2.1, 4) * 2 - 1), 6) * .5; // thin glowing filaments
    t[y * w + x] = Math.min(1, v * .9 + fil * v * 1.4);
  }
  return t;
}

function Gfx(canvas) {
  this.cv = canvas; this.ctx = canvas.getContext('2d', {alpha: false}); this.img = this.ctx.createImageData(W, H);
  this.L = new Float32Array(W * H); this.prev = new Float32Array(W * H); this.tmp = new Float32Array(W * H);
  this.neb = nebula(512, 256, 1.7); this.neb2 = nebula(256, 128, 8.3);
  this.stars = []; for (let i = 0; i < 420; i++) this.stars.push({x: hash(i, 7) * W, y: hash(i, 11) * H, z: .2 + hash(i, 13) * .8, p: hash(i, 17) * 6.28, b: hash(i, 19)});
  this.ember = new Uint8Array(W * H); // pixels that render in the ember accent
  this.C = new Uint8Array(W * H);     // which colour ramp each pixel uses (0..3)
  this.pal = GRAY; this.gray = false;
  this.u32 = new Uint32Array(this.img.data.buffer);
  this.post = {crush: 0, fold: 0, drive: 0, lp: 0, hp: 0, wah: 0, phase: 0, chor: 0, trem: 0, delay: 0, ping: 0, verb: 0, t: 0, beat: 0};
}
Gfx.prototype.W = W; Gfx.prototype.H = H;
Gfx.prototype.clear = function (v) { this.L.fill(v || 0); this.ember.fill(0); this.C.fill(0) };
Gfx.prototype.begin = function (pal) { this.ember.fill(0); this.C.fill(0); this.pal = pal || GRAY };   // start a frame without clearing light (sky fills cover it)
/* light a pixel in a given ramp (only if brighter): how coloured objects are drawn */
Gfx.prototype.plotC = function (x, y, v, c) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (v > this.L[i]) { this.L[i] = v; this.C[i] = c } };
Gfx.prototype.setC = function (x, y, v, c) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; this.L[i] = v; this.C[i] = c };
/* a line that paints over whatever is there (silhouettes) */
Gfx.prototype.lineSet = function (x0, y0, x1, y1, v, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0 || 1; for (let i = 0; i <= n; i++) { const t = i / n; this.setC(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, v, c) } };
Gfx.prototype.lineC = function (x0, y0, x1, y1, v, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0 || 1; for (let i = 0; i <= n; i++) { const t = i / n; this.plotC(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, typeof v === 'function' ? v(t) : v, c) } };
Gfx.prototype.add = function (x, y, v) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; this.L[i] = Math.min(1.4, this.L[i] + v) };
Gfx.prototype.max = function (x, y, v) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = y * W + x; if (v > this.L[i]) this.L[i] = v };
Gfx.prototype.set = function (x, y, v) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; this.L[y * W + x] = v };
Gfx.prototype.glow = function (x, y, r, v) { // soft round light
  const r2 = r * r; for (let oy = -r; oy <= r; oy++) for (let ox = -r; ox <= r; ox++) { const d = (ox * ox + oy * oy) / r2; if (d < 1) this.add(x + ox, y + oy, v * (1 - d) * (1 - d)) } };
Gfx.prototype.emberDot = function (x, y, r) { r = r || 1; for (let oy = -r + 1; oy < r; oy++) for (let ox = -r + 1; ox < r; ox++) { const X = (x | 0) + ox, Y = (y | 0) + oy; if (X >= 0 && Y >= 0 && X < W && Y < H) this.ember[Y * W + X] = 1 } };
Gfx.prototype.line = function (x0, y0, x1, y1, v, fn) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) | 0 || 1; for (let i = 0; i <= n; i++) { const t = i / n; (fn || this.max).call(this, x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, typeof v === 'function' ? v(t) : v) } };
/* fill the whole light buffer from a texture (mirrored so it never shows a seam): v = tex(x*sx+ox, y*sy+oy) * k */
Gfx.prototype.skyFill = function (tex, tw, th, ox, oy, sx, sy, k) {
  const L = this.L, mx = this.mirX || (this.mirX = {}), key = tw;
  if (!mx[key]) { const a = new Int32Array(tw * 2); for (let i = 0; i < tw * 2; i++) a[i] = i < tw ? i : 2 * tw - 1 - i; mx[key] = a }
  const MX = mx[key], P = tw * 2;
  for (let y = 0; y < H; y++) { let ty = ((y * sy + oy) | 0) % (2 * th); if (ty < 0) ty += 2 * th; if (ty >= th) ty = 2 * th - 1 - ty;
    const row = ty * tw, o = y * W; let fx = ox;
    for (let x = 0; x < W; x++, fx += sx) { let tx = (fx | 0) % P; if (tx < 0) tx += P; L[o + x] = tex[row + MX[tx]] * k } }
};
Gfx.prototype.nebulaAt = function (tex, tw, th, x, y) { // mirrored wrap: the texture never shows a seam
  x = ((x % (2 * tw)) + 2 * tw) % (2 * tw); if (x >= tw) x = 2 * tw - 1 - x; y = ((y % (2 * th)) + 2 * th) % (2 * th); if (y >= th) y = 2 * th - 1 - y; return tex[(y | 0) * tw + (x | 0)] };
Gfx.prototype.starfield = function (t, speed, bright, warp) {
  for (const s of this.stars) {
    const x = ((s.x - t * speed * s.z * 14) % W + W) % W, y = s.y;
    const tw = .5 + .5 * Math.sin(t * (1.2 + s.b * 2) + s.p);
    const v = (s.b > .93 ? .95 : .25 + s.z * .45) * (.55 + .45 * tw) * bright;
    if (warp > 0) this.line(x, y, x + warp * s.z * 10, y, k => v * (1 - k), this.add);
    else { this.max(x, y, v); if (s.b > .975) { this.add(x - 1, y, v * .35); this.add(x + 1, y, v * .35); this.add(x, y - 1, v * .35); this.add(x, y + 1, v * .35) } }
  }
};

/* ── post: the racks bend the picture ── */
const EMB32 = (255 << 24 | EMBER[2] << 16 | EMBER[1] << 8 | EMBER[0]) >>> 0, LV = 16;
const hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
/* a ramp = colour stops (dark → light), stretched to 16 levels */
function ramp(stops) { const c = stops.map(s => typeof s === 'string' ? hex(s) : s), out = [];
  for (let i = 0; i < LV; i++) { const f = i / (LV - 1) * (c.length - 1), k = Math.min(c.length - 2, Math.floor(f)), u = f - k;
    out.push([0, 1, 2].map(j => Math.round(c[k][j] + (c[k + 1][j] - c[k][j]) * u))) } return out }
/* a palette = up to 4 ramps, packed as 32-bit pixels: PAL[ramp * 16 + level] */
function palette(ramps) { const P = new Uint32Array(4 * LV); for (let r = 0; r < 4; r++) { const R = ramps[Math.min(r, ramps.length - 1)];
  for (let i = 0; i < LV; i++) { const c = R[i]; P[r * LV + i] = (255 << 24 | c[2] << 16 | c[1] << 8 | c[0]) >>> 0 } } return P }
const GRAY = palette([ramp(RAMP)]);
/* ease one palette into another (k 0..1), cached in 24 steps */
const blendCache = new Map();
function blendPal(a, b, k) { const q = Math.round(Math.max(0, Math.min(1, k)) * 24); if (q === 0) return a; if (q === 24) return b;
  let m = blendCache.get(a); if (!m) blendCache.set(a, m = new Map()); const key = q; if (m.has(key)) return m.get(key);
  const f = q / 24, o = new Uint32Array(a.length); for (let i = 0; i < a.length; i++) { const x = a[i], y = b[i];
    const r = (x & 255) + ((y & 255) - (x & 255)) * f, g2 = (x >> 8 & 255) + ((y >> 8 & 255) - (x >> 8 & 255)) * f, bl = (x >> 16 & 255) + ((y >> 16 & 255) - (x >> 16 & 255)) * f;
    o[i] = (255 << 24 | Math.round(bl) << 16 | Math.round(g2) << 8 | Math.round(r)) >>> 0 }
  m.set(key, o); return o }
Gfx.prototype.present = function (glitch) {
  const L = this.L, P = this.post, d = this.img.data, prev = this.prev, t = P.t;
  // SPACE: delay = trails, ping pong = mirrored echo, reverb = bloom
  const trail = Math.min(.86, P.delay * .8 + P.ping * .45 + P.verb * .3);
  if (trail > .01) for (let i = 0; i < L.length; i++) { const p = prev[i] * trail; if (p > L[i]) L[i] = p }
  if (P.ping > .01) { const k = P.ping * .45; for (let y = 0; y < H; y++) for (let x = 0; x < W / 2; x++) { const i = y * W + x, j = y * W + (W - 1 - x); const a = L[i], b = L[j]; L[i] = Math.max(a, b * k); L[j] = Math.max(b, a * k) } }
  prev.set(L);
  if (P.verb > .01) { const tmp = this.tmp, k = P.verb; // separable box blur added back as glow
    for (let y = 0; y < H; y++) { let acc = 0; for (let x = -4; x < W; x++) { if (x + 4 < W) acc += L[y * W + x + 4]; if (x - 5 >= 0) acc -= L[y * W + x - 5]; if (x >= 0) tmp[y * W + x] = acc / 9 } }
    for (let x = 0; x < W; x++) { let acc = 0; for (let y = -4; y < H; y++) { if (y + 4 < H) acc += tmp[(y + 4) * W + x]; if (y - 5 >= 0) acc -= tmp[(y - 5) * W + x]; if (y >= 0) L[y * W + x] += Math.max(0, acc / 9 - .12) * k * .9 } } }
  // fast path: nothing bends the picture this frame → straight light-to-pixel, one 32-bit write each
  if (!glitch && P.crush <= .04 && !P.phase && !P.chor && !P.trem && !P.lp && !P.hp && !P.wah && !P.drive && !P.fold) {
    const U = this.u32, E = this.ember, CC = this.C, PL = this.gray ? GRAY : this.pal, top = LV - 1, gray = this.gray;
    for (let y = 0, i = 0; y < H; y++) { const br = (y & 7) * 8;
      for (let x = 0; x < W; x++, i++) { let q = (L[i] * top + .2 + B8[br + (x & 7)] * .6) | 0; if (q < 0) q = 0; else if (q > top) q = top; U[i] = E[i] ? EMB32 : PL[(gray ? 0 : CC[i] * LV) + q] } }
    return;
  }
  const crushB = P.crush > .04 ? 1 + Math.round(P.crush * 2) : 1;
  const wob = P.phase * 6, chor = P.chor * 4, trem = P.trem > 0 ? 1 - P.trem * .45 * (Math.sin(t * Math.PI * 2 * P.beat * 2) > 0 ? 1 : 0) : 1;
  const lpDark = 1 - P.lp * .45, hpLift = P.hp * .25, wahPulse = P.wah * (.3 + .3 * Math.sin(t * Math.PI * P.beat));
  const top = LV - 1, gray = this.gray, PL = gray ? GRAY : this.pal, CC = this.C, U = this.u32, E = this.ember;
  const hasCr = crushB > 1, chorS = Math.round(chor), hasHp = hpLift > 0, dr = P.drive * .7, fo = P.fold, gain = lpDark * trem + wahPulse, hasG = glitch > 0, tf = (t * 60) | 0, foK = Math.PI * (1 + fo * 2.5);
  for (let y = 0; y < H; y++) {
    let shift = wob ? Math.round(Math.sin(y * .07 + t * 3.1) * wob) : 0;
    if (hasG) { const r = hash(y, (t * 30) | 0); shift += Math.round((Math.sin(y * .19 + t * 40) * 9 + (r > .82 ? (r - .82) * 260 : 0)) * glitch) }
    const sy = hasCr ? y - (y % crushB) : y, row = sy * W, br = (y & 7) * 8, out = y * W;
    for (let x = 0; x < W; x++) {
      let sx = x + shift; if (hasCr) sx -= ((sx % crushB) + crushB) % crushB;
      while (sx < 0) sx += W; while (sx >= W) sx -= W;
      let v = L[row + sx];
      if (chorS) { let s2 = sx + chorS; if (s2 >= W) s2 -= W; const v2 = L[row + s2] * .55; if (v2 > v) v = v2 }
      v *= gain;
      if (hasHp) { const n = L[row + (sx + 1 < W ? sx + 1 : 0)]; v += Math.abs(v - n) * hpLift * 6 }
      if (dr > 0) v = v * (1 - dr) + v / (.35 + v) * 1.3 * dr;   // soft-clip: shadows lift, highlights hold
      if (fo > 0) v = v * (1 - fo) + Math.abs(fsin(v * foK)) * fo;
      if (hasG && hash(x + tf, y) < .018 * glitch) v = hash(x, y + 9) * .8;
      let q = (v * top + .2 + B8[br + (x & 7)] * .6) | 0; if (q < 0) q = 0; else if (q > top) q = top;
      const si = row + sx;
      U[out + x] = (E[si] && glitch < .5) ? EMB32 : PL[(gray ? 0 : CC[si] * LV) + q];
    }
  }
};
Gfx.prototype.flush = function () { this.ctx.putImageData(this.img, 0, 0) };

/* ── crisp UI drawing straight into the image (after present) ── */
Gfx.prototype.px = function (x, y, c) { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4, d = this.img.data; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2] };
Gfx.prototype.rect = function (x, y, w, h, c) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c) };
Gfx.prototype.frame = function (x, y, w, h, c) { for (let i = 0; i < w; i++) { this.px(x + i, y, c); this.px(x + i, y + h - 1, c) } for (let j = 0; j < h; j++) { this.px(x, y + j, c); this.px(x + w - 1, y + j, c) } };
Gfx.prototype.shade = function (x, y, w, h, k) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); const d = this.img.data; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { if (i < 0 || j < 0 || i >= W || j >= H) continue; const o = (j * W + i) * 4; d[o] *= k; d[o + 1] *= k; d[o + 2] *= k } };
/* crisp UI shapes for the menu playgrounds */
Gfx.prototype.uline = function (x0, y0, x1, y1, c) { x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1; let e = dx + dy;
  for (;;) { this.px(x0, y0, c); if (x0 === x1 && y0 === y1) break; const e2 = 2 * e; if (e2 >= dy) { e += dy; x0 += sx } if (e2 <= dx) { e += dx; y0 += sy } } };
Gfx.prototype.udisc = function (cx, cy, r, c) { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * .8) this.px(cx + x, cy + y, c) };
Gfx.prototype.ucirc = function (cx, cy, r, c) { const n = Math.max(12, Math.round(r * 7)); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; this.px(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), c) } };
Gfx.prototype.uellipse = function (cx, cy, rx, ry, c, half) { const n = Math.max(16, Math.round(rx * 6)); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, y = Math.sin(a); if (half === 'front' && y < 0 || half === 'back' && y > 0) continue; this.px(Math.round(cx + Math.cos(a) * rx), Math.round(cy + y * ry), c) } };
/* checker-dither darken: a panel you can still see the world through */
Gfx.prototype.veil = function (x, y, w, h, dark) { x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h); const a = dark ? .1 : .18, b = dark ? .16 : .32; const d = this.img.data; for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) { if (i < 0 || j < 0 || i >= W || j >= H) continue; const o = (j * W + i) * 4, k = ((i + j) & 1) ? a : b; d[o] *= k; d[o + 1] *= k; d[o + 2] *= k } };

/* ── bitmap font: 5×7 caps, digits, symbols. Each glyph = 7 rows of 5 bits. ── */
const FONT = {
 '=':'00000,00000,11111,00000,11111,00000,00000',   // (2.25.1: the shortcut keys)
 'A':'01110,10001,10001,11111,10001,10001,10001','B':'11110,10001,10001,11110,10001,10001,11110','C':'01111,10000,10000,10000,10000,10000,01111',
 'D':'11110,10001,10001,10001,10001,10001,11110','E':'11111,10000,10000,11110,10000,10000,11111','F':'11111,10000,10000,11110,10000,10000,10000',
 'G':'01111,10000,10000,10011,10001,10001,01111','H':'10001,10001,10001,11111,10001,10001,10001','I':'11111,00100,00100,00100,00100,00100,11111',
 'J':'00111,00010,00010,00010,00010,10010,01100','K':'10001,10010,10100,11000,10100,10010,10001','L':'10000,10000,10000,10000,10000,10000,11111',
 'M':'10001,11011,10101,10101,10001,10001,10001','N':'10001,11001,10101,10011,10001,10001,10001','O':'01110,10001,10001,10001,10001,10001,01110',
 'P':'11110,10001,10001,11110,10000,10000,10000','Q':'01110,10001,10001,10001,10101,10010,01101','R':'11110,10001,10001,11110,10100,10010,10001',
 'S':'01111,10000,10000,01110,00001,00001,11110','T':'11111,00100,00100,00100,00100,00100,00100','U':'10001,10001,10001,10001,10001,10001,01110',
 'V':'10001,10001,10001,10001,10001,01010,00100','W':'10001,10001,10001,10101,10101,10101,01010','X':'10001,10001,01010,00100,01010,10001,10001',
 'Y':'10001,10001,01010,00100,00100,00100,00100','Z':'11111,00001,00010,00100,01000,10000,11111',
 'a':'00000,00000,01110,00001,01111,10001,01111','b':'10000,10000,10110,11001,10001,10001,11110','m':'00000,00000,11010,10101,10101,10101,10101',
 'j':'00010,00000,00110,00010,00010,10010,01100','s':'00000,00000,01111,10000,01110,00001,11110','u':'00000,00000,10001,10001,10001,10011,01101',
 'd':'00001,00001,01101,10011,10001,10001,01111','i':'00100,00000,01100,00100,00100,00100,01110','g':'00000,01111,10001,10001,01111,00001,01110',
 'e':'00000,00000,01110,10001,11111,10000,01110','o':'00000,00000,01110,10001,10001,10001,01110','n':'00000,00000,10110,11001,10001,10001,10001',
 'r':'00000,00000,10110,11001,10000,10000,10000','t':'01000,01000,11100,01000,01000,01001,00110','c':'00000,00000,01110,10000,10000,10001,01110',
 'l':'01100,00100,00100,00100,00100,00100,01110','h':'10000,10000,10110,11001,10001,10001,10001','k':'10000,10000,10010,10100,11000,10100,10010',
 'f':'00110,01001,01000,11100,01000,01000,01000','p':'00000,11110,10001,10001,11110,10000,10000','v':'00000,00000,10001,10001,10001,01010,00100',
 'w':'00000,00000,10001,10001,10101,10101,01010','x':'00000,00000,10001,01010,00100,01010,10001','y':'00000,10001,10001,01111,00001,10001,01110',
 'z':'00000,00000,11111,00010,00100,01000,11111','q':'00000,01101,10011,10001,01111,00001,00001',
 '0':'01110,10001,10011,10101,11001,10001,01110','1':'00100,01100,00100,00100,00100,00100,01110','2':'01110,10001,00001,00010,00100,01000,11111',
 '3':'11111,00010,00100,00010,00001,10001,01110','4':'00010,00110,01010,10010,11111,00010,00010','5':'11111,10000,11110,00001,00001,10001,01110',
 '6':'00110,01000,10000,11110,10001,10001,01110','7':'11111,00001,00010,00100,01000,01000,01000','8':'01110,10001,10001,01110,10001,10001,01110',
 '9':'01110,10001,10001,01111,00001,00010,01100',' ':'00000,00000,00000,00000,00000,00000,00000','.':'00000,00000,00000,00000,00000,01100,01100',
 ',':'00000,00000,00000,00000,01100,00100,01000',':':'00000,01100,01100,00000,01100,01100,00000','-':'00000,00000,00000,11111,00000,00000,00000',
 '+':'00000,00100,00100,11111,00100,00100,00000','/':'00001,00010,00010,00100,01000,01000,10000','%':'11001,11010,00010,00100,01000,01011,10011',
 '#':'01010,11111,01010,01010,01010,11111,01010','°':'01100,10010,10010,01100,00000,00000,00000','·':'00000,00000,00000,01100,01100,00000,00000',
 '>':'01000,00100,00010,00001,00010,00100,01000','<':'00010,00100,01000,10000,01000,00100,00010','!':'00100,00100,00100,00100,00100,00000,00100',
 '?':'01110,10001,00001,00010,00100,00000,00100','(':'00010,00100,01000,01000,01000,00100,00010',')':'01000,00100,00010,00010,00010,00100,01000',
 '▶':'10000,11000,11100,11110,11100,11000,10000','◀':'00001,00011,00111,01111,00111,00011,00001','▲':'00000,00100,01110,11111,00000,00000,00000',
 '▼':'00000,00000,11111,01110,00100,00000,00000','❚':'11011,11011,11011,11011,11011,11011,11011','♭':'10000,10000,10110,11001,10010,10100,11000',
 '♯':'01010,11111,01010,01010,11111,01010,00000','─':'00000,00000,00000,11111,00000,00000,00000','●':'00000,01110,11111,11111,11111,01110,00000','○':'00000,01110,10001,10001,10001,01110,00000','_':'00000,00000,00000,00000,00000,00000,11111','ø':'00000,00001,01110,10011,10101,11001,01110',
};
const GLYPH = {}; for (const k in FONT) GLYPH[k] = FONT[k].split(',').map(r => parseInt(r, 2));
Gfx.prototype.textW = function (s, sc) { return s.length * 6 * (sc || 1) - (sc || 1) };
/* draw text; opts: sc (scale), c (color), shadow, align ('l','c','r'), track (extra spacing) */
Gfx.prototype.text = function (s, x, y, o) {
  o = o || {}; const sc = o.sc || 1, c = o.c || RAMP[9], tr = o.track || 0;
  const w = s.length * (6 * sc + tr) - sc - tr; if (o.align === 'c') x -= w >> 1; else if (o.align === 'r') x -= w;
  for (let k = 0; k < s.length; k++) {
    const g = GLYPH[s[k]] || GLYPH['?'], ox = x + k * (6 * sc + tr);
    for (let r = 0; r < 7; r++) for (let b = 0; b < 5; b++) if (g[r] & (16 >> b)) {
      if (o.shadow) this.rect(ox + b * sc + sc, y + r * sc + sc, sc, sc, o.shadow);
      this.rect(ox + b * sc, y + r * sc, sc, sc, c);
    }
  }
  return w;
};

/* ───────── Hi: the fine layer (640×480, twice the art's resolution) for every line, menu and letter ─────────
   Like the Cosmic Creatures wheel, lines are drawn on the finer grid, so a hairline is a real hairline — still pixels, never blur.
   Coordinates are given in art units (0..320 × 0..240, fractions allowed); 1 art unit = 2 fine pixels. */
const HW = W * 2, HH = H * 2;
/* ───────── Hi: everything you read — menus, panels, the HUD, every letter — is drawn here as smooth vector lines at the screen's real
   resolution (Zac 12-15: "I don't want pixelation anywhere… all vector based, beautiful, crisp, clean lines"). It keeps the 320 × 240 units and
   the calls of the pixel layer it replaces, so every layout is exactly where it was. ───────── */
function Hi(canvas) { this.cv = canvas; this.ctx = canvas.getContext('2d'); this.k = 2; this.lw = .5; this.fit() }
Hi.prototype.fit = function () { const r = this.cv.getBoundingClientRect ? this.cv.getBoundingClientRect() : {width: 0}, d = (typeof window !== 'undefined' && window.devicePixelRatio) || 1, w = Math.max(320, Math.min(1920, Math.round((r.width || 320) * d))), h = Math.round(w * .75);
  if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h } this.k = w / W; this.css = (r.width || 320) / W; this.lw = Math.max((this.k >= 3.5 ? 1.5 : this.k >= 2.5 ? 1.25 : 1) / this.k, .7 / this.css) };   // (2.24.8) and never thinner than 0.7 of a CSS pixel, so a small screen stays readable   // a hairline: one and a half screen pixels on a sharp screen
/* the fine layer (the play screen's text and lines) is bent by BITCRUSH and DISTORT too, once they are past 40% — "the whole screen" */
Hi.prototype.bend = function (crush, drive, rms, t) { const c = this.cv, w = c.width, h = c.height, x = this.ctx;
  const cr = Math.max(0, (crush - .4) / .6), dr = Math.max(0, (drive - .4) / .6); if (cr <= 0 && dr <= 0) return;
  if (!this.tmp) { this.tmp = document.createElement('canvas'); this.tctx = this.tmp.getContext('2d') } const tm = this.tmp, tx = this.tctx; if (tm.width !== w || tm.height !== h) { tm.width = w; tm.height = h }
  tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, w, h); x.setTransform(1, 0, 0, 1, 0, 0);
  if (cr > 0) { const b = Math.max(1, Math.round(1 + cr * 5 * this.k / 2)), sw = Math.round(w / b), sh = Math.round(h / b); tx.imageSmoothingEnabled = false; tx.drawImage(c, 0, 0, sw, sh); x.clearRect(0, 0, w, h); x.imageSmoothingEnabled = false; x.drawImage(tm, 0, 0, sw, sh, 0, 0, w, h); x.imageSmoothingEnabled = true; tx.imageSmoothingEnabled = true; tx.clearRect(0, 0, w, h) }
  if (dr > 0) { tx.drawImage(c, 0, 0); x.clearRect(0, 0, w, h); const n = 10, bh = Math.ceil(h / n), amp = dr * (3 + 20 * rms) * this.k, seed = Math.floor(t * 24);
    for (let i = 0; i < n; i++) { const r = Math.sin(seed * 7.1 + i * 31.7) * 9341.13, dx = ((r - Math.floor(r)) - .5) * 2 * amp; x.drawImage(tm, 0, i * bh, w, bh, dx, i * bh, w, bh) } }
  x.setTransform(this.k, 0, 0, this.k, 0, 0) };
Hi.prototype.clear = function () { const x = this.ctx; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.cv.width, this.cv.height); x.setTransform(this.k, 0, 0, this.k, 0, 0); x.globalAlpha = 1; x.lineCap = 'round'; x.lineJoin = 'round'; x.setLineDash([]) };
Hi.prototype.flush = function () {};
Hi.prototype.textW = Gfx.prototype.textW;
const css = (c, a) => a == null || a >= 255 ? 'rgb(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ')' : 'rgba(' + (c[0] | 0) + ',' + (c[1] | 0) + ',' + (c[2] | 0) + ',' + (a / 255).toFixed(3) + ')';
Hi.prototype.edge = function (v) { return Math.round(v * this.k) / this.k };                       // the side of a filled shape, on the screen's own pixel grid
Hi.prototype.mid = function (v) { return (Math.floor((v + .25) * this.k) + .5) / this.k };         // the middle of a hairline, on the middle of a screen pixel: straight lines stay razor sharp
Hi.prototype.pen = function (c, a, w) { const g = this.ctx; g.strokeStyle = css(c, a); g.lineWidth = w || this.lw; return g };
Hi.prototype.px = function (x, y, c) { this.rect(x, y, .5, .5, c) };
Hi.prototype.rect = function (x, y, w, h, c, a) { const X = this.edge(x), Y = this.edge(y), X1 = Math.max(this.edge(x + w), X + 1 / this.k), Y1 = Math.max(this.edge(y + h), Y + 1 / this.k), g = this.ctx;
  if (a === 0) { g.clearRect(X, Y, X1 - X, Y1 - Y); return } g.fillStyle = css(c, a); g.fillRect(X, Y, X1 - X, Y1 - Y) };
Hi.prototype.frame = function (x, y, w, h, c, a) { const g = this.pen(c, a), X = this.mid(x), Y = this.mid(y), X1 = this.mid(x + w - .5), Y1 = this.mid(y + h - .5); g.lineJoin = 'miter'; g.strokeRect(X, Y, X1 - X, Y1 - Y); g.lineJoin = 'round' };
Hi.prototype.uline = function (x0, y0, x1, y1, c, a) { const g = this.pen(c, a); g.beginPath();
  if (x0 === x1) { const X = this.mid(x0); g.moveTo(X, y0 + .25); g.lineTo(X, y1 + .25) } else if (y0 === y1) { const Y = this.mid(y0); g.moveTo(x0 + .25, Y); g.lineTo(x1 + .25, Y) } else { g.moveTo(x0 + .25, y0 + .25); g.lineTo(x1 + .25, y1 + .25) } g.stroke() };
Hi.prototype.dash = function (x0, y0, x1, y1, c, a, on, off) { const g = this.pen(c, a); g.setLineDash([(on || 2) / 2, (off || 2) / 2]); g.lineCap = 'butt'; g.beginPath();
  if (y0 === y1) { const Y = this.mid(y0); g.moveTo(x0, Y); g.lineTo(x1 + .5, Y) } else if (x0 === x1) { const X = this.mid(x0); g.moveTo(X, y0); g.lineTo(X, y1 + .5) } else { g.moveTo(x0 + .25, y0 + .25); g.lineTo(x1 + .25, y1 + .25) } g.stroke(); g.setLineDash([]); g.lineCap = 'round' };
Hi.prototype.uellipse = function (cx, cy, rx, ry, c, half, a) { const g = this.pen(c, a); g.beginPath(); g.ellipse(cx + .25, cy + .25, Math.max(.2, rx), Math.max(.2, ry), 0, half === 'back' ? Math.PI : 0, half === 'front' ? Math.PI : Math.PI * 2); g.stroke() };
Hi.prototype.ucirc = function (cx, cy, r, c, a, a0, a1) { const g = this.pen(c, a); g.beginPath(); g.arc(cx + .25, cy + .25, Math.max(.2, r), a0 == null ? 0 : a0, a1 == null ? Math.PI * 2 : a1); g.stroke() };
Hi.prototype.udisc = function (cx, cy, r, c, a) { const g = this.ctx; g.fillStyle = css(c, a); g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill() };
/* a dark glass panel: what is behind it dims almost to black */
Hi.prototype.veil = function (x, y, w, h, dark) { const g = this.ctx, X = this.edge(x), Y = this.edge(y); g.fillStyle = dark ? 'rgba(0,0,0,.93)' : 'rgba(0,0,0,.67)'; g.fillRect(X, Y, this.edge(x + w) - X, this.edge(y + h) - Y) };
Hi.prototype.shade = function (x, y, w, h, k) { this.rect(x, y, w, h, [0, 0, 0], Math.round((1 - k) * 255)) };
/* THE LETTERING. Each letter of the 5 × 7 design is traced through the middles of its squares into single pen strokes: straight runs, and a 45°
   stroke wherever the design cuts a corner — the way a pen plotter or a vector arcade screen letters. The same letterforms and the same spacing as
   before, with no pixels. A 2 × 2 block of squares is a round dot; arrows, the play mark and the discs are solid shapes of their own. */
const SOLID = {'▶': [[.42, 1.1, 4.58, 3.5, .42, 5.9]], '◀': [[4.58, 1.1, .42, 3.5, 4.58, 5.9]], '▲': [[2.5, 1.42, 4.9, 5.58, .1, 5.58]], '▼': [[.1, 1.42, 4.9, 1.42, 2.5, 5.58]],   // one triangle, turned four ways: the same size and shape every way it points (Zac 12-15)
  '❚': [[.2, 0, 1.9, 0, 1.9, 7, .2, 7], [3.1, 0, 4.8, 0, 4.8, 7, 3.1, 7]]};
const STROKES = {};
function strokesOf(ch) { let st = STROKES[ch]; if (st) return st; const rows = GLYPH[ch] || GLYPH['?'], used = new Set(), s = [], d = [];
  if (SOLID[ch]) return STROKES[ch] = {s, d, poly: SOLID[ch]};
  if (ch === '●') return STROKES[ch] = {s, d: [2, 3, 2.4]}; if (ch === '○') return STROKES[ch] = {s, d, ring: [2, 3, 2.1]};
  const raw = (x, y) => x >= 0 && x < 5 && y >= 0 && y < 7 && (rows[y] & (16 >> x)) !== 0, on = (x, y) => raw(x, y) && !used.has(y * 5 + x);
  for (let y = 0; y < 6; y++) for (let x = 0; x < 4; x++) if (on(x, y) && on(x + 1, y) && on(x, y + 1) && on(x + 1, y + 1)) { d.push(x + .5, y + .5, .8); for (const q of [y * 5 + x, y * 5 + x + 1, y * 5 + x + 5, y * 5 + x + 6]) used.add(q) }
  for (let y = 0; y < 7; y++) for (let x = 0; x < 5; x++) { if (!on(x, y)) continue;
    if (!on(x - 1, y) && on(x + 1, y)) { let e = x + 1; while (on(e + 1, y)) e++; s.push(x, y, e, y) }
    if (!on(x, y - 1) && on(x, y + 1)) { let e = y + 1; while (on(x, e + 1)) e++; s.push(x, y, x, e) }
    if (on(x + 1, y + 1) && !on(x + 1, y) && !on(x, y + 1)) s.push(x, y, x + 1, y + 1);
    if (on(x - 1, y + 1) && !on(x - 1, y) && !on(x, y + 1)) s.push(x, y, x - 1, y + 1);
    let alone = true; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) if ((p || q) && on(x + p, y + q)) alone = false; if (alone) d.push(x, y, .55) }
  return STROKES[ch] = {s, d} }
/* text: sc = units per square of the letter design (1 = the usual size; .5 = fine captions; 2 and up = headlines). opts: c (colour), align
   ('l', 'c', 'r'), track (extra spacing), shadow (a dark edge all round, for text that sits over the art), weight (stroke, in squares) */
Hi.prototype.text = function (s, x, y, o) {
  o = o || {}; const sc = this.css && this.css < 1.4 ? Math.max(o.sc || 1, .74) : o.sc || 1, c = o.c || RAMP[9], tr = o.track || 0, adv = 6 * sc + tr, g = this.ctx;   // small screens: no caption smaller than readable (Zac 12-15)
  const w = s.length * adv - sc - tr; if (o.align === 'c') x -= w / 2; else if (o.align === 'r') x -= w;
  const wt = Math.max(1.15 / this.k, (o.weight || .64) * Math.pow(sc, .82), .8 / (this.css || 9)), h = sc / 2;   // letters at least 0.8 of a CSS pixel thick (Zac 12-15: the menu was hard to read on a computer)
  const lay = (grow) => { g.beginPath(); let fills = null;
    for (let k = 0; k < s.length; k++) { const st = strokesOf(s[k]), ox = x + k * adv + h, oy = y + h, a = st.s;
      for (let q = 0; q < a.length; q += 4) { g.moveTo(ox + a[q] * sc, oy + a[q + 1] * sc); g.lineTo(ox + a[q + 2] * sc + (a[q] === a[q + 2] && a[q + 1] === a[q + 3] ? .01 : 0), oy + a[q + 3] * sc) }
      if (st.ring) { g.moveTo(ox + (st.ring[0] + st.ring[2]) * sc, oy + st.ring[1] * sc); g.arc(ox + st.ring[0] * sc, oy + st.ring[1] * sc, st.ring[2] * sc, 0, Math.PI * 2) }
      if (st.d.length || st.poly) (fills || (fills = [])).push(st, ox - h, oy - h) }
    g.stroke();
    if (fills) { g.beginPath(); for (let f = 0; f < fills.length; f += 3) { const st = fills[f], fx = fills[f + 1], fy = fills[f + 2];
        for (let q = 0; q < st.d.length; q += 3) { const r = st.d[q + 2] * sc + grow; g.moveTo(fx + h + st.d[q] * sc + r, fy + h + st.d[q + 1] * sc); g.arc(fx + h + st.d[q] * sc, fy + h + st.d[q + 1] * sc, r, 0, Math.PI * 2) }
        if (st.poly) for (const P of st.poly) { g.moveTo(fx + P[0] * sc, fy + P[1] * sc); for (let q = 2; q < P.length; q += 2) g.lineTo(fx + P[q] * sc, fy + P[q + 1] * sc); g.closePath() } }
      g.fill(); if (grow) g.stroke() } };
  if (o.shadow) { const halo = Math.max(2.2 / this.k, .5 * sc); g.strokeStyle = g.fillStyle = css(o.shadow); g.lineWidth = wt + halo * 2; lay(halo) }
  g.strokeStyle = g.fillStyle = css(c); g.lineWidth = wt; lay(0);
  return w;
};
/* ───────── Vec: the worlds' own layer. Smooth, fine lines drawn at the screen's real resolution (no pixel grid), in the same
   320 × 240 units as everything else. ───────── */
/* 2.22: the world is drawn on an unseen canvas (cv) and put on the screen (out) by present(), which is where the effects bend it — so a
   bend never piles up inside the echo trails, and the bending keeps moving even on frames where the world itself is not redrawn. */
function Vec(canvas) { this.out = canvas; this.octx = canvas.getContext('2d'); const mk = () => document.createElement('canvas');
  this.cv = mk(); this.ctx = this.cv.getContext('2d'); this.tmp = mk(); this.tctx = this.tmp.getContext('2d'); this.k = 1; this.shown = false; this.fit() }
Vec.prototype.fit = function () { const r = this.out.getBoundingClientRect(), d = window.devicePixelRatio || 1, w = Math.max(320, Math.min(1920, Math.round(r.width * d))), h = Math.round(w * .75);
  for (const c of [this.cv, this.out]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h } this.k = w / W };
/* THE EFFECTS BEND THE WORLDS (Zac 12-15: "when you turn up bit crush, it should be distorting the whole screen ... I want the effects to create
   changes in the three artistic backgrounds"). P = every effect's level 0..1, m = the music's loudness, t = time, beat = beats a second.
   DRIVE: bitcrush breaks the picture into blocks that grow with the dial · distort tears it sideways in bands, harder on loud notes, with a
   ghost smear · wavefold folds it onto its own mirror. FILTER: low pass blurs and darkens · high pass hollows the middle, the edges carry it ·
   wah breathes it in and out. MOTION: phaser swings it slowly · tremolo gates it on the same eighth notes as the sound · repeat freezes it. */
Vec.prototype.present = function (P, m, t, beat, freeze) {
  P = Object.assign({crush: 0, drive: 0, fold: 0, lp: 0, hp: 0, wah: 0, phase: 0, trem: 0, tape: 0}, P); t = t || 0; beat = beat || 1;   // every effect defaults to 0 (2.24.3: the title passed none, the maths went NaN and the picture landed off-centre)
  const o = this.octx, src = this.cv, w = src.width, h = src.height, tm = this.tmp, tx = this.tctx, k = this.k; m = m || {rms: 0};
  if (tm.width !== w || tm.height !== h) { tm.width = w; tm.height = h }
  o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over'; o.filter = 'none';
  if (freeze && this.held) return;   // REPEAT: the picture holds while the sound stutters
  this.held = !!freeze;
  let img = src;
  // BITCRUSH: blocks, easing in (a hint at 10%, coarse at 100%)
  if (P.crush > .02) { const b = Math.max(1, Math.round((1.5 + Math.pow(P.crush, 1.6) * 22) * k / 2)), sw = Math.max(8, Math.round(w / b)), sh = Math.max(6, Math.round(h / b));
    tx.setTransform(1, 0, 0, 1, 0, 0); tx.imageSmoothingEnabled = false; tx.clearRect(0, 0, w, h); tx.drawImage(src, 0, 0, sw, sh); tx.drawImage(tm, 0, 0, sw, sh, 0, 0, w, h); tx.imageSmoothingEnabled = true; img = tm }
  // LOW PASS: a soft blur (drawn small and stretched back, smoothed)
  if (P.lp > .02) { const f = 1 + P.lp * 5, sw = Math.max(8, Math.round(w / f)), sh = Math.max(6, Math.round(h / f));
    if (img === src) { tx.setTransform(1, 0, 0, 1, 0, 0); tx.clearRect(0, 0, w, h); tx.drawImage(src, 0, 0, sw, sh); tx.drawImage(tm, 0, 0, sw, sh, 0, 0, w, h); img = tm }
    else { tx.drawImage(tm, 0, 0, w, h, 0, 0, sw, sh); tx.drawImage(tm, 0, 0, sw, sh, 0, 0, w, h) } }
  o.fillStyle = '#000'; o.fillRect(0, 0, w, h); o.save();
  // whole-picture motion: wah breathes (zoom on its own sweep), phaser swings, distort shakes
  const wz = 1, ang = 0;   // (2.25.1: no whole-picture zoom for WAH or swing for PHASER — cheesy; WAH moves elements inside the worlds instead)
  const tp = P.tape || 0, tsx = tp ? (Math.sin(t * Math.PI * 2 * .55) * 7 + Math.sin(t * Math.PI * 2 * 6.3) * 1.2) * tp * k * .5 : 0, tsy = tp ? Math.sin(t * Math.PI * 2 * 6.3 + 1) * .8 * tp * k * .5 : 0;   // TAPE: the picture wavers with the wow and flutter
  // (2.24.2: no whole-picture shake — Zac: "the whole screen is shaking a ton. that's wrong")
  o.translate(w / 2 + tsx, h / 2 + tsy); o.rotate(ang); o.scale(wz, wz); o.translate(-w / 2, -h / 2);
  if (P.drive > .02) {   // DISTORT: bands torn sideways, a ghost smear
    const n = 14, bh = Math.ceil(h / n), amp = Math.pow(P.drive, 1.6) * (1.5 + 9 * m.rms) * k, seed = Math.floor(t * 12);   // gentle: a few pixels at 50%, a clear tear only near 100% on loud notes
    for (let i = 0; i < n; i++) { const r = Math.sin(seed * 12.9898 + i * 78.233) * 43758.5453, dx = ((r - Math.floor(r)) - .5) * 2 * amp; o.drawImage(img, 0, i * bh, w, bh, dx, i * bh, w, bh) }
    o.globalAlpha = .12 * P.drive; o.globalCompositeOperation = 'lighter'; o.drawImage(img, amp * .6, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over' }
  else o.drawImage(img, 0, 0);
  if (P.fold > .02) { o.globalAlpha = .55 * P.fold; o.globalCompositeOperation = 'lighter'; o.translate(w, 0); o.scale(-1, 1); o.drawImage(img, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over' }   // WAVEFOLD: the world folded onto its mirror
  o.restore();
  // HIGH PASS: the middle hollows out
  if (P.hp > .02) { const g = o.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .55); g.addColorStop(0, 'rgba(0,0,0,' + (.75 * P.hp) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.fillRect(0, 0, w, h) }
  if (P.lp > .02) { o.fillStyle = 'rgba(0,0,0,' + (.35 * P.lp) + ')'; o.fillRect(0, 0, w, h) }   // and low pass darkens a little as it closes
  if (tp > .02) { const g = o.createRadialGradient(w / 2, h / 2, w * .25, w / 2, h / 2, w * .72); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + (.65 * tp) + ')'); o.fillStyle = g; o.fillRect(0, 0, w, h) }   // and its edges darken like an old screen
  // TREMOLO: the same eighth-note gate as the sound (loud on the beat, dipped in the second half)
  if (P.trem > .02) { const q = (t * beat * 2) % 1; if (q > .5) { o.fillStyle = 'rgba(0,0,0,' + (.7 * P.trem) + ')'; o.fillRect(0, 0, w, h) } }
};
/* start a frame: black, or (when an echo or reverb is on) the last frame left to fade, so everything that moves draws a trail */
Vec.prototype.begin = function (trail) { const x = this.ctx; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = trail > .01 && this.shown ? 1 - trail : 1; x.fillStyle = '#000'; x.fillRect(0, 0, this.cv.width, this.cv.height); x.globalAlpha = 1;
  x.setTransform(this.k, 0, 0, this.k, 0, 0); x.lineCap = 'round'; x.lineJoin = 'round'; x.setLineDash([]); this.shown = true };
Vec.prototype.hide = function () { if (!this.shown) return; for (const x of [this.ctx, this.octx]) { x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.cv.width, this.cv.height) } this.shown = false };   // the intro and title belong to the art layer beneath
Vec.prototype.pen = function (c, w) { const x = this.ctx; x.strokeStyle = c; x.lineWidth = (w || 1) / this.k * (this.k < 3 ? 1 : 1.25); return x };   // a hairline is about one real pixel wide, whatever the screen
Vec.prototype.line = function (x0, y0, x1, y1, c, w) { const x = this.pen(c, w); x.beginPath(); x.moveTo(x0, y0); x.lineTo(x1, y1); x.stroke() };
Vec.prototype.ell = function (cx, cy, rx, ry, c, w, a0, a1) { const x = this.pen(c, w); x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, a0 == null ? 0 : a0, a1 == null ? Math.PI * 2 : a1); x.stroke() };
Vec.prototype.disc = function (cx, cy, r, c) { const x = this.ctx; x.fillStyle = c; x.beginPath(); x.arc(cx, cy, r, 0, Math.PI * 2); x.fill() };
/* numerals as a draughtsman would letter them: single strokes on a 4 × 6 grid, h units tall */
const DIGITS = {0: [[0, 0, 4, 0, 4, 6, 0, 6, 0, 0]], 1: [[2, 0, 2, 6]], 2: [[0, 0, 4, 0, 4, 3, 0, 3, 0, 6, 4, 6]], 3: [[0, 0, 4, 0, 4, 6, 0, 6], [0, 3, 4, 3]], 4: [[0, 0, 0, 3, 4, 3], [4, 0, 4, 6]],
  5: [[4, 0, 0, 0, 0, 3, 4, 3, 4, 6, 0, 6]], 6: [[4, 0, 0, 0, 0, 6, 4, 6, 4, 3, 0, 3]], 7: [[0, 0, 4, 0, 4, 6]], 8: [[0, 0, 4, 0, 4, 6, 0, 6, 0, 0], [0, 3, 4, 3]], 9: [[4, 3, 0, 3, 0, 0, 4, 0, 4, 6, 0, 6]]};
Vec.prototype.num = function (s, x0, y0, h, c, align) { const x = this.pen(c, 1), u = h / 6, adv = u * 6.5, w = s.length * adv - u * 2.5; let ox = align === 'c' ? x0 - w / 2 : align === 'r' ? x0 - w : x0; x.beginPath();
  for (const ch of s) { for (const st of DIGITS[ch] || []) for (let i = 0; i < st.length; i += 2) { if (i) x.lineTo(ox + st[i] * u, y0 + st[i + 1] * u); else x.moveTo(ox + st[i] * u, y0 + st[i + 1] * u) } ox += adv } x.stroke() };
/* a chippy tear for the moments between screens: a few bands of the picture slip sideways */
/* THE VHS GLITCH (2.26.1, Zac 12-15: "all the glitches look cheesy ... REALLLLLLLY replicate a VHS glitch"). Modelled on how a tape deck fails, at
   tape's 30 frames a second:
     TRACKING   a band rolls down the picture; inside it the lines tear sideways, and above and below it the picture wobbles a little
     DROPOUTS   thin white streaks in the band, where the tape's oxide has flaked
     HEAD SWITCH the bottom few lines jitter, as on every VHS frame
     GHOST      a faint echo of the picture a few pixels to the right
     FLICKER    the level dips slightly
     ROLL       on a hard hit, the frame slips up for an instant over the black blanking bar
   The text layer (a see-through canvas over the art) gets the tearing and the streaks but never the black fills, so it never blacks out the art. */
Vec.prototype.glitch = function (amt, t) { if (!(amt > 0)) return;
  const x = this.ctx, w = this.cv.width, h = this.cv.height, K = this.k, fr = Math.floor(t * 30), R = n => hash(n, fr), opaque = !(this instanceof Hi);
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
  if (opaque && amt > .55 && R(1) < .3) { const dy = Math.round((.03 + .1 * R(2)) * h * (amt - .45)); x.drawImage(this.cv, 0, dy, w, h - dy, 0, 0, w, h - dy); x.fillStyle = '#000'; x.fillRect(0, h - dy, w, dy) }   // ROLL
  const yc = (((t * .8) % 1.3) - .15) * h, bw = h * (.06 + .09 * amt), row = Math.max(2, Math.round(2 * K));
  /* only the rows that move are copied — the band and the head-switch lines — two pixels at a time, so a glitch costs ~60 small copies a frame */
  const tear = y => { const d = (y - yc) / bw, band = Math.exp(-d * d), head = y > h * .965 ? 1 : 0;   // TRACKING + HEAD SWITCH
    const sh = Math.round(K * (Math.sin(y / K * .05 + t * 6) * (.6 + 1.2 * amt) * band + band * (hash(y, fr) - .5) * 18 * amt + head * (hash(y, fr + 7) - .25) * 10 * amt));
    if (!sh) return; x.drawImage(this.cv, 0, y, w, row, sh, y, w, row); if (opaque) { x.fillStyle = '#000'; x.fillRect(sh > 0 ? 0 : w + sh, y, Math.abs(sh), row) } };
  for (let y = Math.max(0, Math.floor((yc - 1.8 * bw) / row) * row); y < Math.min(h, yc + 1.8 * bw); y += row) tear(y);
  for (let y = Math.floor(h * .965 / row) * row; y < h; y += row) if (y < yc - 1.8 * bw || y >= yc + 1.8 * bw) tear(y);
  x.globalCompositeOperation = 'lighter';
  for (let i = 0, n = Math.round(34 * amt); i < n; i++) { const yy = yc + (R(10 + i) - .5) * bw * 2.2, xx = R(60 + i) * w, len = (3 + R(110 + i) * 46) * K;   // DROPOUTS
    x.fillStyle = 'rgba(255,255,255,' + ((.12 + .45 * R(160 + i)) * amt).toFixed(3) + ')'; x.fillRect(xx, yy, len, Math.max(1, K * .45)) }
  x.globalAlpha = .16 * amt; x.drawImage(this.cv, Math.round(3.5 * K), 0);   // GHOST
  if (opaque) { x.globalCompositeOperation = 'source-over'; x.globalAlpha = (.05 + .09 * R(5)) * amt; x.fillStyle = '#000'; x.fillRect(0, 0, w, h) }   // FLICKER
  x.restore() };
Hi.prototype.glitch = Vec.prototype.glitch;
// the same glitch on the picture as it is shown (REPEAT's stutter, 2.25.1)
Vec.prototype.glitchOut = function (amt, t) { const keep = [this.ctx, this.cv]; this.ctx = this.octx; this.cv = this.out; try { this.glitch(amt, t) } finally { this.ctx = keep[0]; this.cv = keep[1] } };
A.gfx = { strokesOf, Gfx, Hi, Vec, W, H, HW, HH, RAMP, EMBER, EMBER_DIM, hash, vnoise, fbm, fsin, fcos, ramp, palette, GRAY, blendPal };
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
