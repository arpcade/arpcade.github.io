/* ARPCADE · the picture. Everything on the screen is vector line art, drawn at the screen's real resolution in 320 × 240 units (4:3):
     Hi   everything you read — menus, panels, the corner readings, every letter (the lettering is a 5 × 7 design traced into pen strokes)
     Vec  the worlds — drawn on an unseen canvas, then put on the screen by present(), which is where the effect racks bend the picture
   (The pixel light-buffer this file began with — dither, palettes, nebula textures — is gone: nothing has been drawn in pixels since 2.4.) */
(function (A) {
'use strict';
const W = 320, H = 240;
/* THE FULL WIDTH (Build 84, Zac 12-29: "build it for the Steam Deck size and not 4x3 ... push the corner text into the corners, scatter that star field"): the units stay 320 x 240 with
   0 to 320 in the middle; on a wider screen the picture runs from VIEW.L (below 0) to VIEW.R (above 320). off: how much more there is on each side, 0 at 4:3, where nothing changes by a pixel */
const VIEW = {off: 0, L: 0, R: W, w: W};
function fitView(cv, r) { const d = (typeof window !== 'undefined' && window.devicePixelRatio) || 1, rh = cv.offsetHeight || 0, wide = rh > 0 && r.width / rh > 4 / 3 + .004; let w = Math.max(320, Math.min(1920, Math.round((r.width || 320) * d))), h = Math.round(w * .75), k = w / W, ox = 0, css = (r.width || 320) / W;
  if (wide) { h = Math.round(w * rh / r.width); k = h / H; ox = Math.round((w - W * k) / 2); css = rh / H }
  const off = ox / k; if (Math.abs(off - VIEW.off) > 1e-9) { VIEW.off = off; VIEW.L = -off; VIEW.R = W + off; VIEW.w = W + 2 * off } return {w, h, k, ox, css} }
const RAMP = [[7,6,6],[19,18,17],[33,31,30],[53,50,47],[77,73,70],[106,101,97],[139,134,130],[174,170,166],[209,206,201],[243,240,232]];   // warm neutrals: never a trace of blue (the heat-map law — no cold colour anywhere)
const EMBER = [251, 87, 1], EMBER_DIM = [148, 52, 4];   // the logo's orange
/* ── fast sine: a 4096-step table (handhelds' web engines are slow at Math.sin in big loops) ── */
const SINT = new Float32Array(4096); for (let i = 0; i < 4096; i++) SINT[i] = Math.sin(i / 4096 * Math.PI * 2);
const SK = 4096 / (Math.PI * 2);
const fsin = x => SINT[((x * SK) | 0) & 4095], fcos = x => SINT[(((x * SK) | 0) + 1024) & 4095];
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967295 }

/* ── the lettering's design: 5 × 7 caps, digits, symbols. Each glyph = 7 rows of 5 bits (strokesOf() traces them into pen strokes). ── */
const FONT = {
 '=':'00000,00000,11111,00000,11111,00000,00000',   // (2.25.1: the shortcut keys)
 '×':'00000,10001,01010,00100,01010,10001,00000',   // (Build 66: ARCADE's multipliers)
 '@':'01110,10001,10111,10101,10110,10000,01111',"'":'00100,00100,01000,00000,00000,00000,00000',   // (Build 62: the contact line on ABOUT)
 '$':'00100,01111,10100,01110,00101,11110,00100','A':'01110,10001,10001,11111,10001,10001,10001','B':'11110,10001,10001,11110,10001,10001,11110','C':'01111,10000,10000,10000,10000,10000,01111',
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
 ',':'00000,00000,00000,00000,01100,00100,01000',':':'00000,01100,01100,00000,01100,01100,00000',';':'00000,01100,01100,00000,01100,00100,01000','-':'00000,00000,00000,11111,00000,00000,00000',
 '+':'00000,00100,00100,11111,00100,00100,00000','/':'00001,00010,00010,00100,01000,01000,10000','%':'11001,11010,00010,00100,01000,01011,10011',
 '&':'01100,10010,10100,01000,10101,10010,01101','*':'00000,00100,10101,01110,10101,00100,00000',
 '#':'01010,11111,01010,01010,01010,11111,01010','°':'01100,10010,10010,01100,00000,00000,00000','·':'00000,00000,00000,01100,01100,00000,00000',
 '>':'01000,00100,00010,00001,00010,00100,01000','<':'00010,00100,01000,10000,01000,00100,00010','!':'00100,00100,00100,00100,00100,00000,00100',
 '?':'01110,10001,00001,00010,00100,00000,00100','(':'00010,00100,01000,01000,01000,00100,00010',')':'01000,00100,00010,00010,00010,00100,01000',
 '[':'01110,01000,01000,01000,01000,01000,01110',']':'01110,00010,00010,00010,00010,00010,01110',   // (Build 79: the tempo keys)
  '▶':'10000,11000,11100,11110,11100,11000,10000','◀':'00001,00011,00111,01111,00111,00011,00001','▲':'00000,00100,01110,11111,00000,00000,00000',
 '▼':'00000,00000,11111,01110,00100,00000,00000','❚':'11011,11011,11011,11011,11011,11011,11011','♭':'10000,10000,10110,11001,10010,10100,11000',
 '♯':'01010,11111,01010,01010,11111,01010,00000','×':'00000,10001,01010,00100,01010,10001,00000','─':'00000,00000,00000,11111,00000,00000,00000','●':'00000,01110,11111,11111,11111,01110,00000','○':'00000,01110,10001,10001,10001,01110,00000','_':'00000,00000,00000,00000,00000,00000,11111','ø':'00000,00001,01110,10011,10101,11001,01110',
};
const GLYPH = {}; for (const k in FONT) GLYPH[k] = FONT[k].split(',').map(r => parseInt(r, 2));
const textW = (s, sc) => s.length * 6 * (sc || 1) - (sc || 1);

/* ───────── Hi: everything you read — menus, panels, the HUD, every letter — is drawn here as smooth vector lines at the screen's real
   resolution (Zac 12-15: "I don't want pixelation anywhere… all vector based, beautiful, crisp, clean lines"). It keeps the 320 × 240 units and
   the calls of the pixel layer it replaces, so every layout is exactly where it was. ───────── */
/* (Build 71) THE TEXT LAYER IS PAINTED ONLY WHEN IT CHANGES (the handheld's fan): a frame's lettering is written down, not drawn, and at the end of the
   frame (commit) compared with the last frame's. Only when the two differ is the canvas cleared and the list played onto it; an unchanged frame costs no
   painting at all, and the screen simply keeps the picture it has. Rec stands in for the canvas's own 2D context, with the same calls and settings. */
const REC_FN = ['beginPath', 'moveTo', 'lineTo', 'closePath', 'arc', 'arcTo', 'ellipse', 'rect', 'roundRect', 'quadraticCurveTo', 'bezierCurveTo', 'stroke', 'fill', 'fillRect', 'strokeRect', 'clearRect',
  'setTransform', 'transform', 'translate', 'scale', 'rotate', 'resetTransform', 'clip', 'fillText', 'strokeText'];
const REC_SRC = ['drawImage', 'putImageData'];   // these copy another picture in: a frame that uses one is always painted
const REC_ASK = ['createLinearGradient', 'createRadialGradient', 'createConicGradient', 'createPattern', 'createImageData', 'measureText', 'isPointInPath', 'isPointInStroke', 'getTransform'];   // asked of the canvas itself (a frame that asks is always painted)
const REC_PROP = ['strokeStyle', 'fillStyle', 'lineWidth', 'globalAlpha', 'lineCap', 'lineJoin', 'miterLimit', 'lineDashOffset', 'font', 'textAlign', 'textBaseline', 'direction', 'globalCompositeOperation', 'filter', 'imageSmoothingEnabled', 'shadowBlur', 'shadowColor', 'shadowOffsetX', 'shadowOffsetY'];
function Rec(real) { this.real = real; this.canvas = real.canvas; this.ops = []; this.prev = []; this.n = 0; this.pn = -1; this.vol = true; this.st = {}; this.stk = []; this.sp = 0; this.dash = []; this.dashes = []; this.sync() }
Rec.prototype.sync = function () { for (const p of REC_PROP) this.st[p] = this.real[p]; this.sp = 0; this.vol = true };   // (after the canvas is resized, its settings are the defaults again)
const REC_NONE = [];
for (const f of REC_FN) Rec.prototype[f] = function () { const o = this.ops; let n = this.n; o[n++] = f; o[n++] = arguments.length; for (let i = 0; i < arguments.length; i++) o[n++] = arguments[i]; this.n = n };
for (const f of REC_SRC) Rec.prototype[f] = function () { this.vol = true; const o = this.ops; let n = this.n; o[n++] = f; o[n++] = arguments.length; for (let i = 0; i < arguments.length; i++) o[n++] = arguments[i]; this.n = n };
for (const f of REC_ASK) Rec.prototype[f] = function () { this.vol = true; return this.real[f].apply(this.real, arguments) };
for (const p of REC_PROP) Object.defineProperty(Rec.prototype, p, {get() { return this.st[p] }, set(v) { this.st[p] = v; const o = this.ops; let n = this.n; o[n++] = '='; o[n++] = p; o[n++] = v; this.n = n }});
Rec.prototype.getImageData = function () { if (this.n) this.play(); this.vol = true; return this.real.getImageData.apply(this.real, arguments) };   // reading the pixels: what is written so far is painted first
Rec.prototype.setLineDash = function (a) { const o = this.ops; let n = this.n; o[n++] = '-'; o[n++] = a.length; for (let i = 0; i < a.length; i++) o[n++] = a[i]; this.n = n; this.dash = a };
Rec.prototype.getLineDash = function () { return this.dash.slice() };
Rec.prototype.save = function () { const o = this.ops; o[this.n++] = 'save'; o[this.n++] = 0; const k = this.stk[this.sp] || (this.stk[this.sp] = {}); for (const p of REC_PROP) k[p] = this.st[p]; this.sp++ };
Rec.prototype.restore = function () { const o = this.ops; o[this.n++] = 'restore'; o[this.n++] = 0; if (this.sp > 0) { const k = this.stk[--this.sp]; for (const p of REC_PROP) this.st[p] = k[p] } };
/* end of the frame: paint it only if it differs from the last one */
Rec.prototype.commit = function () { const a = this.ops, b = this.prev, N = this.n; let same = !this.vol && N === this.pn; for (let i = 0; same && i < N; i++) if (a[i] !== b[i]) same = false;
  if (!same) this.play();
  this.ops = b; this.prev = a; this.pn = N; this.n = 0; this.vol = false; return !same };
Rec.prototype.play = function () { const a = this.ops, N = this.n, x = this.real; { for (let i = 0; i < N;) { const f = a[i++], k = a[i++];
      if (f === '=') { x[k] = a[i++]; continue }
      if (f === '-') { const d = this.dashes[k] || (this.dashes[k] = new Array(k)); for (let j = 0; j < k; j++) d[j] = a[i++]; x.setLineDash(d); continue }
      switch (k) { case 0: x[f](); break; case 1: x[f](a[i]); break; case 2: x[f](a[i], a[i + 1]); break; case 3: x[f](a[i], a[i + 1], a[i + 2]); break; case 4: x[f](a[i], a[i + 1], a[i + 2], a[i + 3]); break;
        case 5: x[f](a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4]); break; case 6: x[f](a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5]); break; case 7: x[f](a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5], a[i + 6]); break;
        case 8: x[f](a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5], a[i + 6], a[i + 7]); break; default: x[f](a[i], a[i + 1], a[i + 2], a[i + 3], a[i + 4], a[i + 5], a[i + 6], a[i + 7], a[i + 8]) }
      i += k } } };
function Hi(canvas) { this.cv = canvas; this.ctx = new Rec(canvas.getContext('2d')); this.k = 2; this.lw = .5; this.fit() }
Hi.prototype.fit = function () { const r = {width: this.cv.offsetWidth || (this.cv.getBoundingClientRect ? this.cv.getBoundingClientRect().width : 0)}, {w, h, k, ox, css} = fitView(this.cv, r);
  if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; this.ctx.sync() } this.k = k; this.ox = ox; this.css = css; this.lw = Math.max((this.k >= 3.5 ? 1.5 : this.k >= 2.5 ? 1.25 : 1) / this.k, .7 / this.css) };   // (2.24.8) and never thinner than 0.7 of a CSS pixel, so a small screen stays readable   // a hairline: one and a half screen pixels on a sharp screen
Hi.prototype.clear = function () { const x = this.ctx; if (x.n) { x.play(); x.vol = true } x.n = 0; for (let n = 0; n < 6; n++) x.restore();   // (Build 71) a new frame's list begins (one left unfinished, by a frame that threw, is painted first, so the canvas and the list agree)   // (Build 67 audit) as Vec.begin: a clip left by a frame that threw is unwound
  x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, this.cv.width, this.cv.height); x.setTransform(this.k, 0, 0, this.k, this.ox, 0); x.globalAlpha = 1; x.lineCap = 'round'; x.lineJoin = 'round'; x.setLineDash(REC_NONE) };
Hi.prototype.flush = function () {};
Hi.prototype.commit = function () { return this.ctx.commit() };   // (Build 71) the end of a frame: painted only if it changed (see Rec)
/* (Build 64, Zac 12-18 "make sure these button texts are centered") on a small screen a caption is drawn bigger than asked so it stays readable;
   scOf is that size, textW measures what is really drawn, and text() grows a boosted caption about its middle, so it stays centred in its button */
/* (Build 88 audit) the handheld apps open the page with ?nova: a screen held in the hand is small whatever its pixel count (the play screen's captions stood a millimetre tall), so the play screen (hud, set by the frame loop) takes the same floor there; the menu's pages stay as they were */
const HAND = typeof location !== 'undefined' && /[?&]nova(&|=|$)/.test(location.search || '');
Hi.prototype.scOf = function (sc) { sc = sc || 1; return this.css && (this.css < 1.4 || HAND && this.hud) ? Math.max(sc, .74) : sc };
Hi.prototype.textW = function (s, sc) { return textW(s, this.scOf(sc)) };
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
Hi.prototype.udisc = function (cx, cy, r, c, a) { const g = this.ctx; g.fillStyle = css(c, a); g.beginPath(); g.arc(cx + .25, cy + .25, r, 0, Math.PI * 2); g.fill() };   // (set in a quarter unit, exactly like ucirc and uline: a hub dot sits on its needle, a disc inside its ring)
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
  o = o || {}; const sc = this.scOf(o.sc), c = o.c || RAMP[9], tr = o.track || 0, adv = 6 * sc + tr, g = this.ctx;   // small screens: no caption smaller than readable (Zac 12-15)
  const w = s.length * adv - sc - tr; if (o.align === 'c') x -= w / 2; else if (o.align === 'r') x -= w; y -= 3.5 * (sc - (o.sc || 1));   // a boosted caption keeps its middle
  const wt = Math.max(1.15 / this.k, (o.weight || .42) * Math.pow(sc, .82), .8 / (this.css || 9)), h = sc / 2;   // letters at least 0.8 of a CSS pixel thick (Zac 12-15: the menu was hard to read on a computer)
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
  this.cv0 = mk(); this.cx0 = this.cv0.getContext('2d'); this.cv = canvas; this.ctx = this.octx; this.direct = true; this.fresh = false; this.tmp = mk(); this.tctx = this.tmp.getContext('2d'); this.k = 1; this.shown = false; this.fit() }
Vec.prototype.fit = function () { const r = {width: this.out.offsetWidth || this.out.getBoundingClientRect().width}, {w, h, k, ox} = fitView(this.out, r);
  for (const c of [this.cv0, this.out]) if (c.width !== w || c.height !== h) { c.width = w; c.height = h } this.k = k; this.ox = ox };
/* THE EFFECTS BEND THE WORLDS (Zac 12-15: "when you turn up bit crush, it should be distorting the whole screen ... I want the effects to create
   changes in the three artistic backgrounds"). P = every effect's level 0..1, m = the music's loudness, t = time, beat = beats a second.
   DRIVE: bitcrush breaks the picture into blocks that grow with the dial · distort tears it sideways in bands, harder on loud notes, with a
   ghost smear · wavefold folds it onto its own mirror. FILTER: low pass blurs and darkens · high pass hollows the middle, the edges carry it ·
   wah breathes it in and out. MOTION: phaser swings it slowly · tremolo gates it on the same eighth notes as the sound · repeat freezes it. */
Vec.prototype.present = function (P, m, t, beat, freeze) {
  const cr = (P && P.crush) || 0; t = t || 0; beat = beat || 1;   // (Build 67 audit) only BITCRUSH is read here now, so no object is built every frame; a missing or broken level counts as 0   // every effect defaults to 0 (2.24.3: the title passed none, the maths went NaN and the picture landed off-centre)
  const o = this.octx, src = this.cv, w = src.width, h = src.height, tm = this.tmp, tx = this.tctx, k = this.k; m = m || {rms: 0};
  if (tm.width !== w || tm.height !== h) { tm.width = w; tm.height = h }
  o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over'; o.filter = 'none';
  if (freeze && this.held) return;   // REPEAT: the picture holds while the sound stutters
  this.held = !!freeze;
  /* (Build 71) drawn straight onto the screen (see begin): there is nothing to copy. BITCRUSH turned on since: it waits for the next drawn frame (the screen holds
     the plain picture until then, never a crush of a crush) */
  if (this.direct) { const f = this.fresh; this.fresh = false; if (cr <= .004 || !f) return }
  let img = src;
  // BITCRUSH: the world shown on a PIXEL DISPLAY (see mosaic below) — all pixels from the first percent
  if (cr > .004) img = this.mosaic(src, cr, P || {}, m, t, beat);
  /* (Build 53, Zac 12-16: "when it just grits and grains up the design it looks sloppy and unintentional" · "I like added features more than glitching
     out what we have"): FILTER, FLANGER, WAVEFOLD and TREMOLO no longer blur, darken, hollow, double or black out the picture — they ADD to the sky
     (js/scenes.js Sky). BITCRUSH and DISTORT, designed to his notes, still bend it here. */
  o.save();   // (Build 67 audit) no black fill first: the picture copied next is opaque from edge to edge
  // whole-picture motion: wah breathes (zoom on its own sweep), phaser swings, distort shakes
  const wz = 1, ang = 0;   // (2.25.1: no whole-picture zoom for WAH or swing for PHASER — cheesy; WAH moves elements inside the worlds instead)
  // (2.24.2: no whole-picture shake — Zac: "the whole screen is shaking a ton. that's wrong")
  o.translate(w / 2, h / 2); o.rotate(ang); o.scale(wz, wz); o.translate(-w / 2, -h / 2);
  /* (Build 56, Zac 12-17: "I like bitcrush - but please change everything you found") DISTORT no longer bends the picture: it adds embers to the
     sky (js/scenes.js Sky). BITCRUSH is the one effect that still reshapes the picture. */
  o.drawImage(img, 0, 0);
  if (false) { o.globalAlpha = .55 * P.fold; o.globalCompositeOperation = 'lighter'; o.translate(w, 0); o.scale(-1, 1); o.drawImage(img, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over' }   // WAVEFOLD: the world folded onto its mirror
  o.restore();
  // HIGH PASS: the middle hollows out
  if (false) { const g = o.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * .55); g.addColorStop(0, 'rgba(0,0,0,' + (.75 * P.hp) + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); o.fillStyle = g; o.fillRect(0, 0, w, h) }
  /* (the low pass no longer darkens the picture) */   // and low pass darkens a little as it closes
  // TREMOLO: the same eighth-note gate as the sound (loud on the beat, dipped in the second half)
  if (false) { const q = (t * beat * 2) % 1; if (q > .5) { o.fillStyle = 'rgba(0,0,0,' + (.7 * P.trem) + ')'; o.fillRect(0, 0, w, h) } }
};
/* BITCRUSH = THE WORLD ON A PIXEL DISPLAY (Zac 12-16: "its gotta be all pixels even on 1%" · "way more color movement ... tons of movement on
   screen"). From the first percent the whole picture is shown on a grid of square pixels — fine at 1% (160 across), huge at 100% (14 across) —
   always whole squares, the grid centred so both halves of the glass match. Each square takes the light that falls in it, lifted so that even a
   hairline lights its square, and is held to a few levels of brightness (ten at the bottom of the dial, three at the top: that is the crush).
   Then the display comes alive, all of it mirrored left and right and all of it in time:
     · HEAT RINGS leave the centre on every beat and travel out to the corners as diamonds. As a ring passes, the picture's pixels flare from
       maroon through red and orange to white-hot and cool again behind it; a second, slower tide drifts across so no two bars look alike
     · higher on the dial the rings light the EMPTY squares too, so the whole glass pulses, not only where the world is drawn
     · every sixteenth note each pixel settles on a slightly new level (a shimmer in time) and SPARKS are thrown into the dark — more of them the
       louder the music plays
   Low on the dial the picture keeps its own colours and the movement is a gentle ripple. (2.41.1, Zac 12-16: "i dont think colors on the full BIT should
   be all red. mostly B&W with some colors") — turned up, the display goes BLACK AND WHITE: every square shows its brightness in grey, and only the
   crest of each ring carries a heat colour — a new one every beat (deep red, orange, yellow, red) — and the sparks thrown into the dark wear it too. */
/* (Build 67 audit) the display's colours: every square is a grey of its own brightness or one of three bright shades of the one orange. The picture's own
   orange stays orange, a ring's crest and the sparks burn orange, and nothing is ever a brown, a red, a yellow or a pink — at any dial position */
const OR3 = [[201, 70, 1], [226, 78, 1], [251, 87, 1]];
const HEATLUT = (() => { const st = [[0, 0, 0, 0], [.14, 58, 6, 10], [.34, 168, 22, 14], [.55, 251, 87, 1], [.78, 255, 176, 56], [1, 255, 246, 220]], o = new Uint8Array(256 * 3);
  for (let i = 0; i < 256; i++) { const u = i / 255; let q = 1; while (q < st.length - 1 && u > st[q][0]) q++; const a = st[q - 1], b = st[q], f = (u - a[0]) / (b[0] - a[0]); for (let c = 0; c < 3; c++) o[i * 3 + c] = Math.round(a[c + 1] + (b[c + 1] - a[c + 1]) * Math.max(0, Math.min(1, f))) } return o })();
Vec.prototype.mosaic = function (src, c, P, m, t, beat) { const w = src.width, h = src.height, k = this.k, tm = this.tmp, tx = this.tctx;
  const cell = Math.max(3, Math.round(2 * Math.pow(11.5, c) * k)), gw = Math.ceil(w / cell), gh = Math.ceil(h / cell), ox = Math.round((w - gw * cell) / 2), oy = Math.round((h - gh * cell) / 2);
  const sm = this.sm || (this.sm = document.createElement('canvas')), sx = this.smx || (this.smx = sm.getContext('2d', {willReadFrequently: true}));
  /* the rings' clock: it runs at the tempo all the time, and while the music plays it is pulled onto the beat itself, so a ring leaves the centre on each one */
  { const dt = Math.min(.1, Math.max(0, t - (this.mzT === undefined ? t : this.mzT))); this.mzT = t; const rk = beat > 3 ? .25 : beat > 1.5 ? .5 : 1; this.rg = (this.rg || 0) + dt * beat * rk;   // (Build 88 audit) a ring leaves the centre at most one and a half times a second: on every beat up to 90 BPM, on every second beat up to 180, on every fourth above (a ring on every beat of a fast tempo made over a quarter of the screen flash)
    if (P.play && P.bars !== undefined) { let e = (P.bars * 4 * rk - this.rg) % 1; if (e > .5) e -= 1; else if (e < -.5) e += 1; this.rg += e * .15 } }
  this.mzN = (this.mzN || 0) + 1;
  if (sm.width !== gw || sm.height !== gh || (this.mzN & 1)) {   // every other frame (and whenever the grid changes) the display is worked out afresh: 30 times a second
    if (sm.width !== gw || sm.height !== gh) { sm.width = gw; sm.height = gh }
    /* the light under each square: the picture is halved (each step a true 2 × 2 average) until it is near the grid's size, then laid onto the grid */
    let cur = src, cw = w, ch = h; const ha = this.hA || (this.hA = document.createElement('canvas')), hb = this.hB || (this.hB = document.createElement('canvas')); let flip = false;
    while (cw / 2 >= gw * 1.5 && ch / 2 >= gh * 1.5) { const nx = flip ? hb : ha, nw = Math.ceil(cw / 2), nh = Math.ceil(ch / 2); if (nx.width !== nw || nx.height !== nh) { nx.width = nw; nx.height = nh }
      const g = nx.getContext('2d'); g.imageSmoothingEnabled = true; g.globalCompositeOperation = 'copy'; g.drawImage(cur, 0, 0, cw, ch, 0, 0, nw, nh); cur = nx; cw = nw; ch = nh; flip = !flip }
    sx.imageSmoothingEnabled = true; sx.globalCompositeOperation = 'source-over'; sx.fillStyle = '#000'; sx.fillRect(0, 0, gw, gh); sx.drawImage(cur, 0, 0, cw, ch, -ox / cell, -oy / cell, w / cell, h / cell);
    const id = sx.getImageData(0, 0, gw, gh), d = id.data, tick = Math.floor(t * beat * 4), lift = 7 + 9 * c, lv = Math.round(10 - 7 * c), heat = .18 + .82 * Math.pow(c, .8), shim = .08 + .3 * c, rms = Math.min(1, (m.rms || 0) * 1.6);
    const cxg = (gw - 1) / 2, cyg = (gh - 1) / 2, RN = 3, rg = this.rg, bgA = Math.pow(Math.max(0, (c - .06) / .94), 1.2) * .55 * (.55 + .9 * rms), spark = Math.pow(c, 1.5) * .05 * (.3 + 1.6 * rms), off = 1 / (2 * lv), tide = t * .9, hudA = 1 - 2 * 44 / 240;
    /* (Build 67 audit) three passes, so that a shape drawn in fine orange lines can never break into the light and dark patches of a face. Low on the dial only
       the squares a full orange line crosses burn (the shape stays a fine lattice); from the middle of the dial every square with any orange in it burns and
       the holes left inside an orange shape are closed, so it stands as one plain mass, like the sun */
    const N = gw * gh, mv = this.mv && this.mv.length >= N ? this.mv : (this.mv = new Float32Array(N)), mp = this.mp && this.mp.length >= N ? this.mp : (this.mp = new Float32Array(N));
    let mh = this.mh && this.mh.length >= N ? this.mh : (this.mh = new Uint8Array(N)), m2 = this.m2 && this.m2.length >= N ? this.m2 : (this.m2 = new Uint8Array(N));
    const TH = c < .3 ? .5 : c < .45 ? .5 - (c - .3) * 2.2 : c < .6 ? .17 : .17 + (c - .6) * .325, barRow = y => oy + (y + .5) * cell < 20 * k || oy + (y + 1) * cell > 210 * k + 1;   // barRow: a row under the top bar, or one that reaches into the bottom strip — never orange (the strip's dark glass would turn it brown)
    /* (Build 88 audit) THE DISPLAY KEEPS CLEAR OF THE CORNER LETTERING on the play screen: a square that reaches under the two names (130 units in from either side) or under
       the line below them (the engine and its level, the tempo: 66 units in) stays dark. Lit, an orange square swallowed the level's orange cells and a grey one the grey words */
    const hud = !!P.hud, zRow = y => { const a = (oy + y * cell) / k, b = a + cell / k; return (a < 13.5 && b > 5.5 ? 1 : 0) | (a < 22 && b > 16.5 ? 2 : 0) }, zSq = (z, x) => { const e = Math.min(ox + x * cell, w - ox - (x + 1) * cell) / k; return !!(z & 1 && e < 130 || z & 2 && e < 66) };
    // 1 · each square's brightness, and whether it burns orange (1 the picture's own orange · 2 a spark · 3 lit by a ring's crest); + 4 = part of the picture, 8 = dark
    for (let y = 0, i = 0, j = 0; y < gh; y++) { const ay = Math.abs(y - cyg) / (gh / 2), bar = barRow(y), zy = hud ? zRow(y) : 0;
      for (let x = 0; x < gw; x++, i += 4, j++) { const r = d[i], g2 = d[i + 1], b = d[i + 2], mx = r > g2 ? (r > b ? r : b) : (g2 > b ? g2 : b);
      const ax = Math.abs(x - cxg) / (gw / 2), hx = x < cxg ? x : gw - 1 - x, ph = rg - (ax + ay) * .5 * RN, f = ph - Math.floor(ph), q = 1 - f, pulse = q * q, tk = (tick + ((hash(hx, y + 977) * 4) | 0)) >> 2, h1 = hash(hx + tk * 57, y + tk * 131);   // (Build 88 audit) a square keeps its shimmer for four sixteenths and a quarter of the squares change on each one (every square changed on every sixteenth: up to sixteen changes a second)
      let v = 0, own = 0, hot = 0; mp[j] = pulse; if (zy && zSq(zy, x)) { mh[j] = 24; mv[j] = 0; continue }   // (16: kept clear, see above)
      if (mx > 2) { const mn = r < g2 ? (r < b ? r : b) : (g2 < b ? g2 : b); if (1 - Math.exp(-(mx - mn) / 255 * lift) >= TH) hot = 1; v = (1 - Math.exp(-mx / 255 * lift)) * (1 - shim + 2 * shim * h1) * (.8 + .42 * pulse); own = 4 }
      else { v = bgA * pulse * q; if (h1 < spark) { v = .4 + .6 * hash(hx + tick * 13, y + 7 + tick * 29); hot = 2 } }
      if (v <= off && hot !== 1) { mh[j] = 8; mv[j] = 0; continue }
      v = Math.min(1, Math.max(1 / lv, Math.round(v * lv) / lv));
      if (!own && ay > hudA) { v = Math.min(v, 1 / lv, .34); hot = 0 }   // (behind the lettering, top and bottom, an empty square never rises above its dimmest grey: every word still reads)
      if (!hot && pulse > .55 && hash(hx + tick * 91, y + 3 + tick * 17) < 2.5 * heat * heat * Math.pow((pulse - .55) / .45, 1.4) * (own ? 1 : .8 * Math.min(1, v * 2))) hot = 3;   // a few sparks along the crest low on the dial, the whole crest alight at the top
      mv[j] = v; mh[j] = (bar ? 0 : hot) | own } }
    // 2 · close the holes inside an orange shape: a square with five or more orange neighbours burns too (from the middle of the dial up)
    if (c >= .38) for (let n = 0; n < 3; n++) { m2.set(mh.subarray(0, N)); for (let y = 0, j = 0; y < gh; y++) { const bar = barRow(y); for (let x = 0; x < gw; x++, j++) { if (bar || mh[j] & 16 || (mh[j] & 3) === 1) continue; let o = 0;
          for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const X = x + p, Y = y + q; if ((p || q) && X >= 0 && X < gw && Y >= 0 && Y < gh && (mh[Y * gw + X] & 3) === 1) o++ }
          if (o >= 5) m2[j] = 5 } } const sw = mh; mh = m2; m2 = sw } this.mh = mh; this.m2 = m2;
    // 3 · its colour — a grey or an orange, never a mix: an orange shape's shade follows the ring (travelling bands, not blotches); the rest show their brightness in grey
    for (let y = 0, i = 0, j = 0; y < gh; y++) { const ay = Math.abs(y - cyg) / (gh / 2); for (let x = 0; x < gw; x++, i += 4, j++) { const s = mh[j], hot = s & 3, v = mv[j], pulse = mp[j];
      if (s & 8) { d[i] = d[i + 1] = d[i + 2] = 0; continue }
      if (hot) { const u = hot === 1 ? 1 - .2 * Math.min(1, heat * 1.5) * (1 - pulse) : hot === 2 ? v : .8 + .2 * Math.pow((pulse - .55) / .45, 1.4), o3 = OR3[u >= .95 ? 2 : u >= .85 ? 1 : 0]; d[i] = o3[0]; d[i + 1] = o3[1]; d[i + 2] = o3[2] }
      else { const ax = Math.abs(x - cxg) / (gw / 2), gy = Math.min(255, Math.round(255 * v * Math.min(1.15, .62 + .38 * pulse + .18 * fsin((ax * 2.2 - ay * 1.3) * 6.283 + tide))));   // the grey of its brightness (the slow tide still moves it)
        d[i] = d[i + 1] = d[i + 2] = s & 4 ? Math.min(255, Math.round(255 * v * (1 - heat) + gy * heat)) : gy } } }
    sx.putImageData(id, 0, 0) }
  if (tm.width !== w || tm.height !== h) { tm.width = w; tm.height = h }
  tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalAlpha = 1; tx.globalCompositeOperation = 'source-over'; tx.imageSmoothingEnabled = false; tx.fillStyle = '#000'; tx.fillRect(0, 0, w, h); tx.drawImage(sm, 0, 0, gw, gh, ox, oy, gw * cell, gh * cell); tx.imageSmoothingEnabled = true;
  /* the display's own grid: a hairline of dark between the squares, once they are big enough to carry one */
  if (cell >= 6) { const gp = Math.max(1, Math.round(cell * .07)); if (!this.grid || this.grid.cell !== cell) { const pc = document.createElement('canvas'); pc.width = pc.height = cell; const px = pc.getContext('2d'); px.fillStyle = '#000'; px.fillRect(cell - gp, 0, gp, cell); px.fillRect(0, cell - gp, cell, gp); this.grid = {cell, pat: tx.createPattern(pc, 'repeat')} }
    tx.save(); tx.translate(ox, oy); tx.fillStyle = this.grid.pat; tx.fillRect(-ox, -oy, w, h); tx.restore() }
  return tm };
/* start a frame: black, or (when an echo or reverb is on) the last frame left to fade, so everything that moves draws a trail */
/* (Build 71, the handheld's fan) the world is drawn straight onto the screen, with no full-screen copy each frame, unless BITCRUSH is on: its pixel display is
   worked out from a finished picture, so then the world is drawn on the unseen canvas and present() lays the display over the screen. off: BITCRUSH is on */
Vec.prototype.begin = function (trail, off) { if (!off !== this.direct) { this.direct = !off; this.cv = off ? this.cv0 : this.out; this.ctx = off ? this.cx0 : this.octx } this.fresh = true; const x = this.ctx; for (let n = 0; n < 6; n++) x.restore();   // (Build 67 audit) a frame that threw inside a clipped section leaves its clip behind: unwind it (nothing happens when the stack is empty)
  x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = trail > .01 && this.shown ? 1 - trail : 1; x.fillStyle = '#000'; x.fillRect(0, 0, this.cv.width, this.cv.height); x.globalAlpha = 1;
  x.setTransform(this.k, 0, 0, this.k, this.ox, 0); x.lineCap = 'round'; x.lineJoin = 'round'; x.setLineDash([]); this.shown = true };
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
A.gfx = {VIEW,  strokesOf, GLYPH, Hi, Vec, W, H, RAMP, EMBER, EMBER_DIM, hash, fsin, fcos };
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
