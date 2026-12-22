/* ARPCADE · THE PUNCHES, DRAWN (Zac 12-21: "map a visual representation of every punch-in effect. I want things to be minimal, sleek, sophisticated,
   powerful. Nothing cluttered. Study the geometry around it. Fill in gaps. Change colors. Increase the intensity. Find a way to represent the thing that
   you are hearing visually"). One figure per punch per world, grown out of what that world already draws: BASS its ring plane, PADS its sea, sky and sun,
   LEAD its ring of twelve. Each reads the punch's own clock (audio.js: au.pkS, rptRoll, the gate's grid, the echo's time, the tape's speed), so it lands
   with the sound, follows the stick on both axes, and is gone when the sound has let go. Mirrored left and right; black, white, grey and the one orange.
     FILTER  the pass band filled in, its edge the cutoff · ECHO  one line per repeat, each landing with its repeat · REPEAT  the slice, going round again
     OCTAVE  the same figure at half its size · GATE  the open half of every chop · WASH  the hall's glow, spreading · FREEZE  facets, perfectly still
     TAPE    trails as long as the tape is fast
   back(): behind the world (fills) · front(): over it (what must be seen on top). With no punch sounding neither touches the canvas. */
(function (A) {
'use strict';
const PI = Math.PI, TAU = PI * 2, W = 320, INK = '#f2f2f2', OR = '#fb5701', G1 = '#9a9a9a', KEYS = ['wash', 'filter', 'freeze', 'gate', 'tape', 'octave', 'repeat', 'echo'];
const B = {cx: 160, cy: 114, R: 32, k: .46, out: 141}, HZ = 150, SEA = 209, L = {cx: 160, cy: 115, R: 86};   // BASS's ring plane · PADS's horizon and the foot of its sea · LEAD's ring
const cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = u => { u = cl(u, 0, 1); return u * u * (3 - 2 * u) }, up = v => Math.max(0, -v), pos = v => Math.max(0, v), mod1 = u => u - Math.floor(u);
const st = {}, TAIL = {filter: .3, gate: .12, repeat: .12, octave: .25, freeze: .5, tape: .16};
const ST = f => st[f] || (st[f] = {t0: null, x: 0, y: 0, tx: 0, ty: 0, notes: []});
/* main.js hands over the stick as it hands it to the sound */
const stick = (f, x, y) => { const s = ST(f); s.tx = Number.isFinite(x) ? cl(x, -1, 1) : 0; s.ty = Number.isFinite(y) ? cl(y, -1, 1) : 0 };
const beatOf = au => 60 / (au.bpm > 0 ? au.bpm : 120);
const echoOf = au => { const s = au.pk && au.pk.echo, v = s && s.vs && s.vs[s.av]; return {D: v && v.D > .02 ? v.D : .75 * beatOf(au), fb: s && s.fb || .55} };
/* how long a figure outlives its punch: as long as the sound does */
const tailOf = (au, f) => f === 'wash' ? 2.6 : f === 'echo' ? Math.min(6, echoOf(au).D * 6 + .3) : TAIL[f];
const isLive = (au, f, at) => { const p = au.pkS && au.pkS[f]; return !!p && (p.held || at < p.end + tailOf(au, f)) };
const live = (au, at) => { if (!au.pkS) return false; for (const f of KEYS) if (isLive(au, f, at)) return true; return false };
/* the tape's speed and how far it has fallen behind (as audio.js tapeAt) */
const tape = (P, t) => { if (!P) return {v: 1, d: 0}; if (t <= P.tE) { const u = Math.max(0, t - P.t0); return {v: P.v0 + P.sl * u, d: P.d0 + (1 - P.v0) * u - P.sl * u * u / 2} } const u = t - P.tE;
  if (!(P.vE > 0)) return {v: 0, d: P.dE}; const d = Math.min(P.cap, P.dE + (1 - P.vE) * u); return P.A ? {v: P.vE - P.A * Math.sin(P.w * u), d: d + P.A / P.w * (1 - Math.cos(P.w * u))} : {v: P.vE, d} };

/* how far the tape had slowed, from now (0) back over sp seconds (n), its corners rounded */
const slow = (q, sp, n) => { let V = []; for (let i = 0; i <= n; i++) V.push(1 - cl(tape(q.p.tp, Math.max(q.p.t0, q.at - i / n * sp)).v, 0, 1)); for (let k = 0; k < 4; k++) V = V.map((v, i) => (V[i ? i - 1 : 1] + 2 * v + V[i < n ? i + 1 : n]) / 4); return V };

/* once a frame, before anything is drawn: what each sounding punch is doing right now */
const now = [];
function read(au, c, at) { now.length = 0; if (!au.pkS) return now; const beat = beatOf(au), ez = 1 - Math.pow(.62, c.steps || 1), h0 = c.hits && c.hits[0];
  for (const f of KEYS) { const p = au.pkS[f], s = ST(f); if (!isLive(au, f, at)) { if (s.t0 != null) { s.t0 = null; s.notes.length = 0 } continue }
    if (s.t0 !== p.t0) { s.t0 = p.t0; s.notes.length = 0; s.x = s.y = 0; if (p.held) s.tx = s.ty = 0; s.ri = null; s.sp = 0 }
    s.x += (s.tx - s.x) * ez; s.y += (s.ty - s.y) * ez; if (Math.abs(s.tx - s.x) < .002) s.x = s.tx; if (Math.abs(s.ty - s.y) < .002) s.y = s.ty;
    const off = p.held ? 0 : Math.max(0, at - p.end), T = tailOf(au, f), age = at - p.t0, on = age <= 0 ? 0 : 1 - Math.pow(1 - cl(age / .12, 0, 1), 3), fade = f === 'wash' ? Math.pow(1 - cl(off / T, 0, 1), 2.4) : f === 'echo' ? 1 - sm((off - T + .3) / .3) : 1 - sm(off / T);
    if (h0 && h0.fresh && off === 0 && age >= 0 && (f === 'echo' || f === 'octave')) { s.notes.push({t: at, pc: h0.pc, D: f === 'echo' ? echoOf(au).D : 0}); if (s.notes.length > 48) s.notes.shift() }
    now.push({f, p, s, k: on * fade, x: s.x, y: s.y, at, beat, off, age}) }
  return now }

/* ── shared strokes ── */
const pen = (v, c, w, a) => { const x = v.pen(c, w); x.globalAlpha = a == null ? 1 : cl(a, 0, 1); return x };
const oval = (x, r) => { x.moveTo(B.cx + r, B.cy); x.ellipse(B.cx, B.cy, r, r * B.k, 0, 0, TAU) };
const circ = (x, cx, cy, r) => { x.moveTo(cx + r, cy); x.arc(cx, cy, r, 0, TAU) };
const band = (x, one, a, b, col, al) => { if (b <= a) return; x.globalAlpha = al; x.fillStyle = col; x.beginPath(); one(x, b); one(x, a); x.fill('evenodd') };
const ringL = (x, r) => circ(x, L.cx, L.cy, r);
const ridge = a => 2 + .9 * a + .165 * a * a;   // PADS: how far from the horizon a wave of age a lies (as the sea itself is drawn)
/* the cutoff's place on the pitch scale, 0 to 1 (as pkFilt sets it: up to 9 kHz, the middle 420 Hz, down to 85 Hz) */
const cutoff = y => cl(Math.log(420 * Math.pow(2, y < 0 ? -4.4 * y : -2.3 * y) / 60) / Math.log(9000 / 60), 0, 1);
/* the echoes' strength on line n (1 = the first repeat) at this moment */
const echoHit = (q, fb, n) => { let e = 0; for (const o of q.s.notes) { const a = q.at - o.t - n * o.D; if (a >= 0 && a < .9) e = Math.max(e, Math.exp(-a / .15)) } return e * Math.pow(fb, (n - 1) * .8) };
const slice = (au, q) => { const R = au.rptRoll, p = q.p, sb = au.rptSubAt ? au.rptSubAt(p, q.at) : null, s = sb ? sb.s : R && R.slice || q.s.ls || q.beat, a = sb ? sb.a : R ? R.seam : q.s.la || p.t0; q.s.ls = s; q.s.la = a; return {s, u: mod1((q.at - a) / s + 1e-6), n: cl(Math.round(4 * q.beat / s), 1, 32)} };
const tone = (x, u) => cl(1 - 1.7 * Math.abs(x) * (x < 0 ? u : 1 - u), .05, 1);   // left keeps what is low (near), right what is high (far)
const octRung = (q) => { const AU = A.audio; q.s.ri = AU && AU.pkRung ? AU.pkRung(q.s.ty, AU.OCT_EDGES, q.s.ri) : 1; return q.s.ri };
const chop = (q) => { const p = q.p, per = p.per > .01 ? p.per : q.beat / 4, sw = p.sw != null ? p.sw : p.t0; return {per, sw, j: Math.floor((q.at - sw) / per), u: mod1((q.at - sw) / per)} };

const back = [{}, {}, {}], front = [{}, {}, {}];

/* ═════════ BASS · Saturn: the plane its orbits lie in ═════════ */
{ const D = back[0], F = front[0];
  D.filter = (v, q) => { const x = v.ctx, hi = B.R + 6 + cutoff(q.y) * (B.out - B.R - 6), lo = B.R + up(q.x) * (hi - B.R) * .82, rs = pos(q.x);   // the rings filled in, groove by groove, as far out as the filter lets through
    band(x, oval, lo, hi, OR, q.k * (.2 + .1 * rs)); pen(v, OR, .9, q.k * .62); x.beginPath(); for (let r = hi - 4.4; r > lo; r -= 4.4) oval(x, r); x.stroke();
    for (let n = 1; n <= 3 && rs > .03; n++) { pen(v, OR, 1.1, q.k * rs * (.8 - .2 * n)); x.beginPath(); oval(x, hi + n * 1.9); x.stroke() }
    pen(v, rs > .5 ? INK : OR, 2 + 1.6 * rs, q.k); x.beginPath(); oval(x, hi); if (lo > B.R + 2) oval(x, lo); x.stroke() };
  F.filter = (v, q) => { const x = v.ctx, hi = B.R + 6 + cutoff(q.y) * (B.out - B.R - 6); if (hi < B.out) band(x, oval, hi + 7, 153, '#000', q.k * .55) };   // what it takes away goes dark
  const ER = [50, 64, 89, 115, 134.5];
  D.echo = (v, q, c, au) => { const x = v.ctx, {D: T, fb} = echoOf(au), w = PI * Math.sqrt(cl(T / (1.125 * q.beat), .16, 1));   // one oval per repeat, in the gaps between the orbits; the longer the echo, the further round
    for (let n = 0; n < 5; n++) { const e = echoHit(q, fb, n + 1), r = ER[n]; pen(v, OR, .9, q.k * .62 * Math.pow(fb, n)); x.beginPath(); x.ellipse(B.cx, B.cy, r, r * B.k, 0, PI / 2 - w, PI / 2 + w); x.stroke();
      if (e > .03) { pen(v, OR, 5.5, q.k * e * .32); x.beginPath(); x.ellipse(B.cx, B.cy, r, r * B.k, 0, PI / 2 - w, PI / 2 + w); x.stroke(); pen(v, e > .8 ? INK : OR, 1.2 + 2 * e, q.k * e); x.stroke() } } };
  D.repeat = (v, q, c, au) => { const x = v.ctx, {u, n} = slice(au, q), g = 1 - Math.pow(1 - u, 2.2), half = PI / n * .84 * g;   // the bar cut into slices; every one fills again each time the slice goes round
    pen(v, '#666', .8, q.k * .7); x.beginPath(); for (let k = 0; k < n; k++) { const a = PI / 2 + (k + .5) / n * TAU, C = Math.cos(a), S = Math.sin(a) * B.k; x.moveTo(B.cx + C * 44, B.cy + S * 44); x.lineTo(B.cx + C * 139, B.cy + S * 139) } x.stroke();
    ER.forEach((r, i) => { if (!i) return; pen(v, OR, 3.2 + (i > 2 ? 1 : 0), q.k * tone(q.x, i / 4) * (1 - .5 * u)); x.beginPath(); for (let k = 0; k < n; k++) { const a = PI / 2 + k / n * TAU; x.moveTo(B.cx + Math.cos(a - half) * r, B.cy + Math.sin(a - half) * r * B.k); x.ellipse(B.cx, B.cy, r, r * B.k, 0, a - half, a + half) } x.stroke() }) };
  const lift = (v, q, far) => { const x = v.ctx, ri = octRung(q), dn = ri === 3, two = ri === 0, sg = dn ? 1 : -1, e = q.s.notes.length ? Math.exp(-(q.at - q.s.notes[q.s.notes.length - 1].t) / .16) : 0, col = q.x > .35 ? INK : OR, al = q.k * (q.x < 0 ? 1 + .5 * q.x : 1);
    const lv = q.s.sp += ((two ? 2 : 1) - q.s.sp) * .3, H = [[76, 0], [52, 29], [30, 50]], a0 = far ? PI : 0, sk = ri === 2 ? 2 : 1;   // the inner orbit lifted off the plane, smaller each octave: a dome over the planet (below it, going down)
    for (let i = 1; i <= 2; i++) { const g = cl(lv - i + 1, 0, 1); if (g < .02) continue; const [r0, h0] = H[i - 1], [r1, h1] = H[i], r = r0 + (r1 - r0) * g * q.k, h = sg * (h0 + (h1 - h0) * g * q.k);
      pen(v, col, 1, al * g * (far ? .35 : .7)); x.beginPath(); for (let k = 0; k < 16; k += sk) { const a = PI / 2 + k / 16 * TAU; if ((Math.sin(a) < -.001) !== far) continue; x.moveTo(B.cx + Math.cos(a) * r0, B.cy + sg * h0 + Math.sin(a) * r0 * B.k); x.lineTo(B.cx + Math.cos(a) * r, B.cy + h + Math.sin(a) * r * B.k) } x.stroke();
      pen(v, e > .5 ? INK : col, 1.4 + 2 * e, al * g * (far ? .6 : 1)); x.beginPath(); x.ellipse(B.cx, B.cy + h, r, r * B.k, 0, a0, a0 + PI); x.stroke() } };
  D.octave = (v, q) => lift(v, q, true); F.octave = (v, q) => lift(v, q, false);
  D.gate = (v, q) => { const x = v.ctx, {per, sw, j} = chop(q), V = (B.out - B.R) / q.beat, l = up(q.x), thin = pos(q.x);   // the sound leaves the planet in pieces: every open half of the chop a band of light, racing out to the scale ring in a beat
    for (let n = j; n > j - 34; n--) { const t0 = sw + n * per; if (t0 + per * .5 < q.p.t0) break; const r1 = B.R + (q.at - t0) * V, r0 = r1 - per * .5 * V; if (r0 > B.out) break; const a = Math.max(B.R, r0), b = Math.min(B.out, r1), f = 1 - .55 * (a - B.R) / (B.out - B.R);
      band(x, oval, a, b, OR, q.k * f * .62 * (1 - .8 * thin)); if (r1 <= B.out) { pen(v, f > .85 ? INK : OR, 1.5, q.k * f); x.beginPath(); oval(x, r1); x.stroke() } if (thin > .05 && r0 > B.R) { pen(v, OR, 1, q.k * f * thin); x.beginPath(); oval(x, r0); x.stroke() } }
    if (l > .02) band(x, oval, B.R, B.out, OR, q.k * .2 * l) };
  D.wash = (v, q, c) => { const x = v.ctx, u = up(q.y), d = pos(q.y), big = pos(q.x), R = 74 + 20 * big - 12 * d, m = c.m ? Math.min(1, c.m.rms * 1.6) : 0, g = x.createRadialGradient(B.cx, B.cy, 26, B.cx, B.cy, R);   // the hall round the planet: a soft glow and slow wide fronts, the only true circles in this world
    const a = q.k * (.3 + .25 * m), hue = d > .4 ? '251,87,1' : '242,242,242'; g.addColorStop(0, `rgba(${hue},${a * (1 - .75 * u)})`); g.addColorStop(.45, `rgba(${hue},${a * (.42 + .3 * u)})`); g.addColorStop(1, `rgba(${hue},0)`); x.globalAlpha = 1; x.fillStyle = g; x.beginPath(); x.arc(B.cx, B.cy, R, 0, TAU); x.fill();
    const N = 5 + Math.round(4 * u), ph = mod1(q.at / (q.beat * 4)); for (let n = 0; n < N; n++) { const w = mod1((n / N) + ph), r = 34 + w * (R - 34); pen(v, d > .4 ? OR : INK, .9, q.k * .6 * Math.sin(PI * w) * (1 - .3 * d)); x.beginPath(); circ(x, B.cx, B.cy, r); x.stroke() } };
  const FR = [40, 76, 102, 128, 141];
  D.freeze = (v, q) => { const x = v.ctx, cap = q.p.capEnd ? cl((q.at - q.p.t0) / Math.max(.05, q.p.capEnd - q.p.t0), 0, 1) : 1, loose = pos(q.y), hard = up(q.y), br = q.x, lim = 1 + 3 * sm(cap), N = 12;   // the plane sets into facets while the beat is caught, then nothing moves
    const P = (i, k) => { const a = PI / 2 + (k + (i % 2 ? .5 : 0)) / N * TAU, r = FR[i]; return [B.cx + Math.cos(a) * r, B.cy + Math.sin(a) * r * B.k] };
    x.fillStyle = INK; for (let i = 0; i < 4; i++) { const g = cl(lim - i, 0, 1); if (g <= 0) break; const sh = tone(br, i / 3) * q.k * g; x.globalAlpha = sh * (.1 + .13 * hard) * (1 - .7 * loose); x.beginPath(); for (let k = 0; k < N; k++) if (k % 3 === 0 || i === 1) { const a = P(i, k), b = P(i + 1, k), e = P(i + 1, k + (i % 2 ? 1 : -1)); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(e[0], e[1]); x.closePath() } x.fill();
      pen(v, br < -.4 ? G1 : INK, .9 + .5 * hard, sh * (.8 - .45 * loose)); x.beginPath(); for (let k = 0; k < N; k++) { const a = P(i, k), a2 = P(i, k + 1), b = P(i + 1, k), e = P(i + 1, k + (i % 2 ? 1 : -1)); x.moveTo(b[0], b[1]); x.lineTo(a[0], a[1]); x.lineTo(e[0], e[1]); if (loose < .5) { x.moveTo(a[0], a[1]); x.lineTo(a2[0], a2[1]) } } x.stroke() } };
  D.tape = (v, q) => { const x = v.ctx, V = slow(q, 1.3 * q.beat, 15);   // the plane is a well: its grooves sink as the tape slows, the inner ones first, and spring back with it
    for (let i = 15; i >= 0; i--) { const u = i / 15, r = 36 + u * 104, y = B.cy + V[i] * (52 - 40 * u); pen(v, i ? OR : INK, i ? 1.5 : 2, q.k * (i ? .95 - .5 * u : 1)); x.beginPath(); x.ellipse(B.cx, y, r, r * (B.k - .08 * V[i]), 0, 0, TAU); x.stroke() } };
}

/* ═════════ PADS · the sea, the sky over it, the sun between them ═════════ */
{ const D = back[1], F = front[1], sunY = c => HZ + 28 - cl((c.I || 0) * 1.1, 0, 1) * 80;
  const row = (x, y) => { x.moveTo(0, y); x.lineTo(W, y) };
  D.filter = (v, q) => { const x = v.ctx, top = 1.5 + cutoff(q.y) * 19.2, lo = up(q.x) * top * .8, rs = pos(q.x), y1 = HZ - ridge(top), y0 = HZ - ridge(lo);   // the sea's own ridges climb the sky, as high as the filter lets through
    x.globalAlpha = q.k * (.16 + .1 * rs); x.fillStyle = OR; x.fillRect(0, y1, W, y0 - y1); pen(v, OR, .9, q.k * .55); x.beginPath(); for (let a = lo + 1.4; a < top - .6; a += 1.4) row(x, HZ - ridge(a)); x.stroke();
    pen(v, rs > .5 ? INK : OR, 2 + rs, q.k); x.beginPath(); for (let s = 0; s <= 80; s++) { const X = s * 4, d = Math.abs(X - 160) - 100, y = y1 - 15 * rs * Math.exp(-d * d / 160); if (s) x.lineTo(X, y); else x.moveTo(X, y) } if (lo > .3) row(x, y0); x.stroke() };
  F.echo = (v, q, c, au) => { const x = v.ctx, {D: T, fb} = echoOf(au), w = PI / 2 * Math.sqrt(cl(T / (1.125 * q.beat), .16, 1));   // the sun's echo on the water: one ripple per repeat, further out and fainter
    x.save(); x.beginPath(); x.rect(0, HZ + 1, W, SEA - HZ - 1); x.clip(); for (let n = 0; n < 5; n++) { const e = echoHit(q, fb, n + 1), r = 48 + n * 25, ry = 14 + n * 10.6, go = () => { x.beginPath(); x.ellipse(160, HZ, r, ry, 0, PI / 2 - w, PI / 2 + w); x.stroke() };
      pen(v, OR, 1.3, q.k * .75 * Math.pow(fb, n)); go(); if (e > .03) { pen(v, OR, 8, q.k * e * .4); go(); pen(v, e > .8 ? INK : OR, 1.8 + 2.4 * e, q.k * e); go() } } x.restore() };
  F.repeat = (v, q, c, au) => { const x = v.ctx, {u, n} = slice(au, q), g = 1 - Math.pow(1 - u, 2.2);   // light on the water, cut into the slices of the bar: every glint opens again each time the slice goes round
    for (let i = 0; i < 6; i++) { const y = HZ + 5 + i * 5.2 + i * i * .92, wd = 92 + i * 42, sl = wd / n, half = sl * .42 * g; pen(v, OR, 1.6 + i * .42, q.k * tone(q.x, i / 5) * (1 - .5 * u)); x.beginPath(); for (let k = 0; k < n; k++) { const X = 160 + (k - (n - 1) / 2) * sl; x.moveTo(X - half, y); x.lineTo(X + half, y) } x.stroke() } };
  D.octave = (v, q, c) => { const x = v.ctx, ri = octRung(q), sy = sunY(c), e = q.s.notes.length ? Math.exp(-(q.at - q.s.notes[q.s.notes.length - 1].t) / .2) : 0, lv = q.s.sp += ((ri === 0 ? 2 : 1) - q.s.sp) * .3; if (ri === 3) return;   // sun dogs: the sun again at half its size either side, and at a quarter two octaves up
    const al = q.k * (q.x < 0 ? 1 + .5 * q.x : 1), S = [[84, 20, HZ - 30], [124, 10, HZ - 74]];
    for (let i = 0; i < 2; i++) { const g = cl(lv - i, 0, 1) * q.k; if (g < .03) continue; const [dx, r, y] = S[i], r1 = r * g; for (const sg of [-1, 1]) { const X = 160 + sg * dx * (.75 + .25 * g); x.save(); x.beginPath(); x.rect(0, 0, W, HZ); x.clip(); x.globalAlpha = 1; v.disc(X, y, r1 + 5, '#000'); x.globalAlpha = al * g * (ri === 2 ? .35 + .65 * e : .55 + .45 * e); v.disc(X, y, r1, q.x > .35 ? INK : OR); pen(v, e > .4 ? INK : G1, 1 + e, al * g); x.beginPath(); circ(x, X, y, r1 + 3 + 2 * e); x.stroke(); x.restore() } } };
  F.octave = (v, q) => { if (octRung(q) !== 3) return; const x = v.ctx, e = q.s.notes.length ? Math.exp(-(q.at - q.s.notes[q.s.notes.length - 1].t) / .2) : 0;   // an octave down: the sun at twice its size, under the water
    x.save(); x.beginPath(); x.rect(0, HZ + 1, W, SEA - HZ - 1); x.clip(); x.fillStyle = OR; x.globalAlpha = q.k * (.3 + .35 * e); x.beginPath(); x.ellipse(160, HZ, 80 * q.k, 46 * q.k, 0, 0, TAU); x.fill(); pen(v, e > .4 ? INK : OR, 1.6 + e, q.k); x.stroke(); x.restore() };
  F.gate = (v, q) => { const x = v.ctx, {per, sw, j} = chop(q), V = 16 / q.beat, l = up(q.x), thin = pos(q.x), Y = a => Math.min(SEA, HZ + ridge(a) - 1);   // the light comes over the water in pieces: every open half of the chop one swell, rolling in from the horizon in a beat
    for (let n = j; n > j - 34; n--) { const t0 = sw + n * per; if (t0 + per * .5 < q.p.t0) break; const a1 = (q.at - t0) * V, a0 = a1 - per * .5 * V; if (a0 > 16) break; const y0 = Y(Math.max(0, a0)), y1 = Y(a1), f = 1 - .5 * cl(a0 / 16, 0, 1);
      x.globalAlpha = q.k * f * .6 * (1 - .8 * thin); x.fillStyle = OR; x.fillRect(0, y0, W, y1 - y0); pen(v, f > .9 ? INK : OR, 1.5, q.k * f); x.beginPath(); if (y1 < SEA) row(x, y1); if (thin > .05 && a0 > 0) row(x, y0); x.stroke() }
    if (l > .02) { x.globalAlpha = q.k * .22 * l; x.fillStyle = OR; x.fillRect(0, HZ + 1, W, SEA - HZ - 1) } };
  const mist = (v, q, c, sea) => { const x = v.ctx, u = up(q.y), d = pos(q.y), big = pos(q.x), m = c.m ? Math.min(1, c.m.rms * 1.6) : 0, h = sea ? 59 : 46 + 34 * u + 20 * big, a = q.k * (sea ? .2 + .3 * d : (.36 + .2 * big) * (1 - .8 * d)) * (.75 + .45 * m); if (a < .01) return;   // the hall: light lying along the horizon, up into the air or down into the water
    const g = x.createLinearGradient(0, HZ, 0, HZ + (sea ? h : -h)), hue = d > .4 ? '251,87,1' : '242,242,242'; g.addColorStop(0, `rgba(${hue},${a})`); g.addColorStop(.4, `rgba(${hue},${a * .4})`); g.addColorStop(1, `rgba(${hue},0)`); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(0, sea ? HZ + 1 : HZ - h, W, h - (sea ? 1 : 0));
    const N = sea ? 4 : 5, ph = mod1(q.at / (q.beat * 4)); for (let n = 0; n < N; n++) { const w = mod1(n / N + ph), y = sea ? HZ + 2 + w * 55 : HZ - w * h; pen(v, d > .4 ? OR : INK, .9, q.k * .55 * Math.sin(PI * w) * (sea ? .4 + .6 * d : 1 - .8 * d)); x.beginPath(); for (let s = 0; s <= 40; s++) { const X = s * 8, dd = (X - 160) / 90, Y = y + (sea ? 1 : -1) * 6 * w * Math.exp(-dd * dd); if (s) x.lineTo(X, Y); else x.moveTo(X, Y) } x.stroke() } };
  D.wash = (v, q, c) => mist(v, q, c, false); F.wash = (v, q, c) => mist(v, q, c, true);
  F.freeze = (v, q) => { const x = v.ctx, cap = q.p.capEnd ? cl((q.at - q.p.t0) / Math.max(.05, q.p.capEnd - q.p.t0), 0, 1) : 1, loose = pos(q.y), hard = up(q.y), Y = [0, 5, 13, 25, 40, 59], C = 5 * sm(cap);   // the sea sets, from the horizon to the shore, while the beat is caught: ice, in facets, perfectly still
    x.save(); x.beginPath(); x.rect(0, HZ + 1, W, SEA - HZ - 1); x.clip(); x.globalAlpha = q.k * (.84 - .5 * loose); x.fillStyle = '#000'; x.fillRect(0, HZ + 1, W, 58 * sm(cap));
    const P = (i, k) => { const s = 17 + i * 11, jit = i && i < 5 ? 1.6 * Math.sin(Math.abs(k + (i % 2 ? .5 : 0)) * 2.4 + i * 1.7) * i * .5 : 0; return [160 + (k + (i % 2 ? .5 : 0)) * s, HZ + Y[i] + jit] };
    for (let i = 0; i < 5; i++) { const g = cl(C - i, 0, 1); if (g <= 0) break; const sh = q.k * g * tone(q.x, 1 - i / 4), N = Math.ceil(180 / (17 + i * 11)) + 1, od = i % 2;
      x.fillStyle = INK; x.globalAlpha = sh * (.14 + .16 * hard) * (1 - .7 * loose); x.beginPath(); for (let k = -N; k <= N; k++) { const kk = Math.abs(od ? k + .5 : k); if (Math.floor(kk) % 2) continue; const a = P(i, k), b = P(i + 1, od ? k : k - 1), e = P(i + 1, od ? k + 1 : k); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(e[0], e[1]); x.closePath() } x.fill();
      pen(v, q.x < -.4 ? G1 : INK, .9 + .5 * hard, sh * (.85 - .45 * loose)); x.beginPath(); for (let k = -N; k <= N; k++) { const a = P(i, k), b = P(i + 1, od ? k : k - 1), e = P(i + 1, od ? k + 1 : k); x.moveTo(b[0], b[1]); x.lineTo(a[0], a[1]); x.lineTo(e[0], e[1]); if (loose < .5) x.lineTo(b[0], b[1]) } x.stroke() } x.restore() };
  F.tape = (v, q) => { const x = v.ctx, V = slow(q, 1.6 * q.beat, 40);   // the surface sinks as the tape slows: now at the middle, a beat and a half ago at the shores
    x.save(); x.beginPath(); x.rect(0, HZ + 1, W, SEA - HZ - 1); x.clip(); x.globalAlpha = q.k * .8; x.fillStyle = '#000'; x.fillRect(0, HZ + 1, W, 58);
    for (let n = 0; n < 7; n++) { const y0 = 3 + n * 2.3, dp = 14 + n * 4; pen(v, n < 6 ? OR : INK, n < 6 ? 1.3 : 2, q.k * (n < 6 ? .4 + n * .1 : 1)); x.beginPath(); for (let s = -40; s <= 40; s++) { const y = HZ + y0 + V[Math.abs(s)] * dp; if (s > -40) x.lineTo(160 + s * 4, y); else x.moveTo(160 + s * 4, y) } x.stroke() } x.restore() };
}

/* ═════════ LEAD · the ring of twelve round the solid ═════════ */
{ const D = back[2], F = front[2], pt = (r, a) => [L.cx + Math.sin(a) * r, L.cy - Math.cos(a) * r];
  D.filter = (v, q) => { const x = v.ctx, hi = 16 + cutoff(q.y) * 68, lo = up(q.x) * hi * .82, rs = pos(q.x);   // the ring filled in from its centre, as far out as the filter lets through
    band(x, ringL, Math.max(.1, lo), hi, OR, q.k * (.2 + .1 * rs)); pen(v, OR, .9, q.k * .55); x.beginPath(); for (let r = hi - 4; r > Math.max(2, lo); r -= 4) ringL(x, r); x.stroke();
    for (let n = 1; n <= 3 && rs > .03; n++) { pen(v, OR, 1.1, q.k * rs * (.8 - .2 * n)); x.beginPath(); ringL(x, hi + n * 1.9 > 85 ? hi - n * 1.9 : hi + n * 1.9); x.stroke() }
    pen(v, rs > .5 ? INK : OR, 2 + 1.6 * rs, q.k); x.beginPath(); ringL(x, hi); if (lo > 3) ringL(x, lo); x.stroke() };
  F.filter = (v, q) => { const hi = 16 + cutoff(q.y) * 68; if (hi < 80) band(v.ctx, ringL, hi + 3, 85, '#000', q.k * .5) };
  D.echo = (v, q, c, au) => { const x = v.ctx, {D: T, fb} = echoOf(au), m = 6 * Math.sqrt(cl(T / (1.125 * q.beat), .16, 1));   // the twelve notes joined into one figure, and that figure again further in for every repeat
    for (let n = 0; n < 5; n++) { const e = echoHit(q, fb, n + 1), r = 82 - n * 10.5, go = () => { x.beginPath(); for (const sg of [1, -1]) for (let k = 0; k <= Math.ceil(m); k++) { const a = Math.min(k, m), i = Math.floor(a), f = a - i, p0 = pt(r, i * TAU / 12), p1 = pt(r, (i + 1) * TAU / 12), X = sg * (p0[0] + (p1[0] - p0[0]) * f - 160), Y = p0[1] + (p1[1] - p0[1]) * f; if (k) x.lineTo(160 + X, Y); else x.moveTo(160 + X, Y) } x.stroke() };
      pen(v, OR, 1, q.k * .65 * Math.pow(fb, n)); go(); if (e > .03) { pen(v, OR, 6, q.k * e * .3); go(); pen(v, e > .8 ? INK : OR, 1.3 + 2 * e, q.k * e); go() } } };
  D.repeat = (v, q, c, au) => { const x = v.ctx, {u, n} = slice(au, q), g = 1 - Math.pow(1 - u, 2.2), wd = Math.min(7, 150 / n);   // a tooth for every slice of the bar, driven in from the ring each time the slice goes round
    for (let i = 0; i < 3; i++) { const r1 = 84 - i * 11, r0 = 84 - (i + 1) * 11 + 1.6, len = cl(g * 3 - i, 0, 1); if (len <= 0) continue; pen(v, OR, wd, q.k * tone(q.x, 1 - i / 2) * (1 - .5 * u)); x.beginPath(); for (let k = 0; k < n; k++) { const a = k / n * TAU, p = pt(r1, a), e = pt(r1 + (r0 - r1) * len, a); x.moveTo(p[0], p[1]); x.lineTo(e[0], e[1]) } x.stroke() }
    pen(v, OR, 1.6, q.k); x.beginPath(); ringL(x, 84 - 33 * g); x.stroke() };
  F.octave = (v, q) => { const x = v.ctx, ri = octRung(q), dn = ri === 3, lv = q.s.sp += ((ri === 0 ? 2 : 1) - q.s.sp) * .3, al = q.k * (q.x < 0 ? 1 + .5 * q.x : 1), col = q.x > .35 ? INK : OR, last = q.s.notes.length ? Math.exp(-(q.at - q.s.notes[q.s.notes.length - 1].t) / .16) : 0;   // the same ring at half its size, a quarter two octaves up: every note leaps straight in to its own place on it (out to the wheel, an octave down)
    const RR = dn ? [86, 94] : [86, 43, 21.5];
    for (let i = 1; i < RR.length; i++) { const g = dn ? 1 : cl(lv - i + 1, 0, 1); if (g < .02) continue; const r = RR[i - 1] + (RR[i] - RR[i - 1]) * g * q.k; if (!dn) band(x, ringL, Math.max(.1, r - 5), r, col, al * g * (.16 + .3 * last)); pen(v, col, 1.8 + 1.4 * last, al * g); x.beginPath(); ringL(x, r); x.stroke(); pen(v, col, 1.2, al * g); x.beginPath(); for (let k = 0; k < 12; k += ri === 2 ? 2 : 1) { const a = k * TAU / 12, p = pt(r, a), e = pt(r + (dn ? -4 : 4), a); x.moveTo(p[0], p[1]); x.lineTo(e[0], e[1]) } x.stroke() }
    for (const o of q.s.notes) { const a = q.at - o.t; if (a > .4 || o.pc == null) continue; const f = Math.exp(-a / .14), r1 = dn ? 94 : lv > 1.5 ? 21.5 : 43; for (const sg of [1, -1]) { const p = pt(86, sg * o.pc * TAU / 12), e = pt(86 + (r1 - 86) * cl(a / .06, .2, 1), sg * o.pc * TAU / 12); pen(v, OR, 4.5, al * f * .4); x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(e[0], e[1]); x.stroke(); pen(v, INK, 1.4, al * f); x.stroke(); v.disc(e[0], e[1], 2.2, INK) } } };
  D.gate = (v, q) => { const x = v.ctx, {per, j, u} = chop(q), n = cl(Math.round(4 * q.beat / per), 4, 32), l = up(q.x), thin = pos(q.x), hw = PI / n * .5, i0 = 47 + 22 * thin;   // the bar round the ring, one door for every chop: the door that is open is lit, and shuts with the sound
    x.fillStyle = OR; x.globalAlpha = q.k * (.12 + .2 * l); x.beginPath(); for (let k = 0; k < n; k++) { const a = -PI / 2 + k / n * TAU; x.moveTo(L.cx + Math.cos(a - hw) * 86, L.cy + Math.sin(a - hw) * 86); x.arc(L.cx, L.cy, 86, a - hw, a + hw); x.arc(L.cx, L.cy, i0, a + hw, a - hw, true); x.closePath() } x.fill();
    for (let b = 0; b < 4; b++) { const f = b ? Math.pow(.45, b + (u > .5 ? .5 : 0)) : u < .5 ? 1 : .45; x.globalAlpha = q.k * f * .85; x.beginPath(); const ks = ((j - b) % n + n) % n; for (const k of [ks, -ks]) { const a = -PI / 2 + k / n * TAU; x.moveTo(L.cx + Math.cos(a - hw) * 86, L.cy + Math.sin(a - hw) * 86); x.arc(L.cx, L.cy, 86, a - hw, a + hw); x.arc(L.cx, L.cy, i0, a + hw, a - hw, true); x.closePath(); if (!ks || ks * 2 === n) break } x.fill(); if (!b && u < .5) { pen(v, INK, 1.4, q.k); x.stroke() } } };
  D.wash = (v, q, c, au, w) => { const x = v.ctx, u = up(q.y), d = pos(q.y), big = pos(q.x), m = c.m ? Math.min(1, c.m.rms * 1.6) : 0, R = 84, hue = d > .4 ? '251,87,1' : '242,242,242', a = q.k * (.3 + .25 * m) * (1 + .4 * big), g = x.createRadialGradient(L.cx, L.cy, 8, L.cx, L.cy, R);   // the hall inside the ring: its glow, and the chord's own wave again and again, one behind the other
    g.addColorStop(0, `rgba(${hue},${a * (1 - .8 * u)})`); g.addColorStop(.6, `rgba(${hue},${a * (.4 + .4 * u)})`); g.addColorStop(1, `rgba(${hue},0)`); x.globalAlpha = 1; x.fillStyle = g; x.beginPath(); x.arc(L.cx, L.cy, R, 0, TAU); x.fill();
    const wn = w && w.wn && w.wn.length > 1 ? w.wn : [3, 6], N = 4 + Math.round(3 * big), ph = mod1(q.at / (q.beat * 4)); for (let n = 0; n < N; n++) { const s = mod1(n / N + ph), r0 = 14 + s * 66, amp = r0 * .13; pen(v, d > .4 ? OR : INK, 1, q.k * .75 * Math.sin(PI * s)); x.beginPath(); for (let i = 0; i <= 120; i++) { const th = i / 120 * TAU; let y = 0; for (const f of wn) y += Math.cos(Math.min(f, 24) * th); const p = pt(r0 + amp * y / wn.length, th); if (i) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]) } x.stroke() } };
  const FL = [22, 44, 66, 86];
  D.freeze = (v, q) => { const x = v.ctx, cap = q.p.capEnd ? cl((q.at - q.p.t0) / Math.max(.05, q.p.capEnd - q.p.t0), 0, 1) : 1, loose = pos(q.y), hard = up(q.y), C = 3 * sm(cap), N = 12, P = (i, k) => pt(FL[3 - i], (k + (i % 2 ? .5 : 0)) * TAU / N);   // a crystal cut to the ring's twelve, setting inward while the beat is caught, then perfectly still
    for (let i = 0; i < 3; i++) { const g = cl(C - i, 0, 1); if (g <= 0) break; const sh = q.k * g * tone(q.x, 1 - i / 2), od = i % 2; x.fillStyle = INK; x.globalAlpha = sh * (.13 + .15 * hard) * (1 - .7 * loose); x.beginPath(); for (let k = 0; k < N; k++) { if (od ? 0 : k % 2) continue; const a = P(i, k), b = P(i + 1, od ? k : k - 1), e = P(i + 1, od ? k + 1 : k); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(e[0], e[1]); x.closePath() } x.fill();
      pen(v, q.x < -.4 ? G1 : INK, 1 + .5 * hard, sh * (.85 - .45 * loose)); x.beginPath(); for (let k = 0; k < N; k++) { const a = P(i, k), b = P(i + 1, od ? k : k - 1), e = P(i + 1, od ? k + 1 : k); x.moveTo(b[0], b[1]); x.lineTo(a[0], a[1]); x.lineTo(e[0], e[1]); if (loose < .5) x.lineTo(b[0], b[1]) } x.stroke() } };
  D.tape = (v, q) => { const x = v.ctx, T = tape(q.p.tp, q.at), tw = 1.5 * (1 - Math.exp(-T.d / q.beat * 1.1)) * (q.off > 0 ? 1 - sm(q.off / TAIL.tape) : 1), sp = cl(T.v, 0, 1);   // a spring round the solid: the outside is the music, the inside the tape, wound up between them as the tape falls behind
    for (const sg of [1, -1]) { pen(v, OR, 1.5 + 1.1 * (1 - sp), q.k * .95); x.beginPath(); for (let k = 0; k < 12; k += now.length > 1 ? 2 : 1) for (let i = 0; i <= 10; i++) { const u = i / 10, r = 84 - u * 62, a = k * TAU / 12 - tw * u * u, X = Math.sin(a) * r, Y = -Math.cos(a) * r; if (i) x.lineTo(L.cx + sg * X, L.cy + Y); else x.moveTo(L.cx + sg * X, L.cy + Y) } x.stroke() } };
}

const pass = (set, v, c, au, eng, w) => { if (!now.length) return; const x = v.ctx, two = now.length > 1 ? .8 : 1; for (const q of now) { const f = set[eng][q.f]; if (!f || q.k < .004) continue; const k = q.k; q.k = k * two; x.save(); try { f(v, q, c, au, w) } finally { x.restore(); q.k = k } } };
/* the punch's name stands at the top of the picture: the figure thins out to nothing around it */
let hushG = null;
const hush = v => { let k = 0; for (const q of now) k = Math.max(k, q.k); const x = v.ctx, w = now.length > 1 ? 82 : 52; if (!hushG) { hushG = x.createRadialGradient(0, 0, 0, 0, 0, 1); hushG.addColorStop(0, '#000'); hushG.addColorStop(.62, '#000'); hushG.addColorStop(1, 'rgba(0,0,0,0)') }
  x.save(); x.globalAlpha = k; x.translate(160, 43); x.scale(w, 9.5); x.fillStyle = hushG; x.fillRect(-1, -1, 2, 2); x.restore() };
/* WASH pushed left: the music itself sinks away into the hall */
const sink = v => { for (const q of now) if (q.f === 'wash' && q.x < -.02) { const x = v.ctx; x.save(); x.globalAlpha = .5 * -q.x * q.k; x.fillStyle = '#000'; x.fillRect(0, 0, W, 240); x.restore() } };
A.punchArt = {stick, live, KEYS, state: now,
  back(v, c, au, at, eng, w) { read(au, c, at); if (!now.length) return; pass(back, v, c, au, eng, w); hush(v) },
  front(v, c, au, at, eng, w) { if (!now.length) return; sink(v); pass(front, v, c, au, eng, w); if (eng === 2) hush(v) } };
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
