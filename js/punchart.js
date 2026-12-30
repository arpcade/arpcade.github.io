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
const PI = Math.PI, TAU = PI * 2, W = 320, VIEW = A.gfx.VIEW, INK = '#f2f2f2', OR = '#fb5701', G1 = '#9a9a9a', KEYS = ['wash', 'filter', 'freeze', 'gate', 'tape', 'octave', 'repeat', 'echo'];
const B = {cx: 160, cy: 114, R: 32, k: .46, out: 141}, HZ = 150, SEA = 209, L = {cx: 160, cy: 115, R: 86};   // BASS's ring plane · PADS's horizon and the foot of its sea · LEAD's ring
const cl = (v, a, b) => v < a ? a : v > b ? b : v, sm = u => { u = cl(u, 0, 1); return u * u * (3 - 2 * u) }, up = v => Math.max(0, -v), pos = v => Math.max(0, v), mod1 = u => u - Math.floor(u);
const st = {}, TAIL = {filter: .3, gate: .12, repeat: .12, octave: .25, freeze: .5, tape: .16, drive: .3, motion: .4};
/* ONE PICTURE FOR EACH OF THE SIX KINDS (Build 76, Zac 12-24: "All the new punch-in effects do not need like all new visual effects. It's probably just like a related one ... Maybe just
   make sure you have a good uniform effect for all 6 categories"). Every effect that can be put on a button draws the picture of its kind: FILTER the filter's, STUTTER the repeat's,
   DELAY the echo's, REVERB the hall's; only DRIVE and MOTION had none and are new, the same idea in all three worlds. The stick means the same for all of them: right is more, up is more open */
const FIG = {flt: 'filter', stt: 'repeat', dly: 'echo', rvb: 'wash', drv: 'drive', mot: 'motion'}, art = f => KEYS.includes(f) ? f : FIG[A.audio.KIND[f]];
const each = (au, fn) => { for (const f of KEYS) fn(f); for (const f in au.pkS) if (!KEYS.includes(f) && FIG[A.audio.KIND[f]]) fn(f) };
/* COLOURS NEVER SWITCH, THEY TURN (Build 73, Zac 12-22: "the coloration snapped white to orange. It should be gradient white to orange all over this joystick
   axis"): tint(0) is the orange, tint(1) the white, grey(0) white, grey(1) grey, and everything between them; heat = how far WASH has turned orange at p (0 its
   middle, 1 its edge): pulled down, the orange wells up in the middle and spreads outward. The same goes for lines: one that comes or goes, fades */
const OR3 = [251, 87, 1], mixC = i => OR3.map(v => Math.round(v + (242 - v) * i / 128)).join(','), RGB = Array.from({length: 129}, (_, i) => mixC(i)), TINT = RGB.map(c => `rgb(${c})`), GREY = Array.from({length: 89}, (_, i) => `rgb(${242 - i},${242 - i},${242 - i})`);
const tint = w => TINT[Math.round(cl(w, 0, 1) * 128)], grey = u => GREY[Math.round(cl(u, 0, 1) * 88)], heat = (d, p) => sm(1.5 * d - .5 * p), glow = (d, p, a) => `rgba(${RGB[Math.round((1 - heat(d, p)) * 128)]},${a})`;
let many = 0;   // two or more punches at once: 0 → 1, eased
const ST = f => st[f] || (st[f] = {t0: null, x: 0, y: 0, tx: 0, ty: 0, notes: []});
/* main.js hands over the stick as it hands it to the sound */
const stick = (f, x, y) => { const s = ST(f); s.tx = Number.isFinite(x) ? cl(x, -1, 1) : 0; s.ty = Number.isFinite(y) ? cl(y, -1, 1) : 0 };
const beatOf = au => 60 / (au.bpm > 0 ? au.bpm : 120);
const echoOf = au => { const s = au.pk && au.pk.echo, v = s && s.vs && s.vs[s.av]; return {D: v && v.D > .02 ? v.D : .75 * beatOf(au), fb: s && s.fb || .55} };
/* how long a figure outlives its punch: as long as the sound does — but ECHO THROW's (Build 76, Zac 12-24: "I was holding B for quite a while ... the art like stayed on screen for a
   very long time ... When I release an effect, it's okay for it to just start fading out right then"): it used to stand at full strength until the last repeat had died away, up to six
   seconds; now it starts to fade the moment B is let go, the first repeats still landing on it */
const tailOf = (au, f) => { f = art(f); return f === 'wash' ? 2.6 : f === 'echo' ? 1.8 : TAIL[f] };
const isLive = (au, f, at) => { const p = au.pkS && au.pkS[f]; return !!p && (p.held || at < p.end + tailOf(au, f)) };
const live = (au, at) => { let any = false; if (au.pkS) each(au, f => { any = any || isLive(au, f, at) }); return any };
/* the tape's speed and how far it has fallen behind (as audio.js tapeAt) */
const tape = (P, t) => { if (!P) return {v: 1, d: 0}; if (P.wob) return A.audio.tapeWob(P, t); if (P.rev && t < P.tE) { const L = P.tE - P.t0, u = Math.max(0, (t - P.t0) / L); return {v: P.v0 + (1 - P.v0) * u * u * (3 - 2 * u), d: Math.min(P.cap, P.d0 + L * (1 - P.v0) * (u - u * u * u + u * u * u * u / 2))} }
  if (t <= P.tE) { const u = Math.max(0, t - P.t0); return {v: P.v0 + P.sl * u, d: P.d0 + (1 - P.v0) * u - P.sl * u * u / 2} } const u = t - P.tE;
  if (!(P.vE > 0)) return {v: 0, d: P.dE}; const d = Math.min(P.cap, P.dE + (1 - P.vE) * u); return P.A ? {v: P.vE - P.A * Math.sin(P.w * u), d: d + P.A / P.w * (1 - Math.cos(P.w * u))} : {v: P.vE, d} };

/* how far the tape had slowed, from now (0) back over sp seconds (n), its corners rounded */
const slow = (q, sp, n) => { let V = []; for (let i = 0; i <= n; i++) V.push(1 - cl(tape(q.p.tp, Math.max(q.p.t0, q.at - i / n * sp)).v, 0, 1)); for (let k = 0; k < 4; k++) V = V.map((v, i) => (V[i ? i - 1 : 1] + 2 * v + V[i < n ? i + 1 : n]) / 4); return V };

/* the slice of REPEAT going round at this moment, and when it came round */
const cut = (au, p, s, beat, at) => { const R = au.rptRoll, sb = au.rptSubAt ? au.rptSubAt(p, at) : null; s.ls = sb ? sb.s : R && R.slice || s.ls || beat; s.la = sb ? sb.a : R ? R.seam : s.la || p.t0; return [s.ls, s.la] };
/* an effect on a button: what it is being asked for just now (audio.js heldAsk), a dial it leans on, and its own clock — the slice it cuts, the time it answers in, how fast it turns */
const ask = (au, f, s) => { const h = au.held && au.held[f]; if (h && h.q) s.ask = h.q; return s.ask || (s.ask = {id: f, c: 0, d: {}}) };
const dial = (au, Q, k) => Q.d && Q.d[k] != null ? Q.d[k] : au.fxp ? au.fxp[k] : 0;
const cutOf = (au, f, p, s, beat) => { const Q = ask(au, f, s), z = (A.audio.SLICE[dial(au, Q, 'slice')] / 4 || {rvrs: 1, half: 2}[Q.id] || .25) * (Q.c > .4 ? .5 : Q.c < -.4 && Q.id !== 'half' ? 2 : 1); s.ls = beat * cl(z, .125, 4); s.la = p.t0; return [s.ls, s.la] };
const throwOf = (au, f, s, beat) => { const Q = ask(au, f, s), T = A.audio.ETIME[dial(au, Q, 'etime')] || 1; return {D: Math.min(3.9, beat * T * ({delay: 2, techo: .5}[Q.id] || 1)), fb: cl(.3 + .05 * dial(au, Q, 'efb') + (f === 'efb' || !(Q.d && Q.d.efb != null) ? -.28 * s.y : 0), .15, .88)} };
const turnOf = (au, f, s) => { const Q = ask(au, f, s); return (A.audio.SPD[dial(au, Q, 'mspd')] || 1) * ({pump: 1, trem: .5, rotor: .5}[Q.id] || .25) };   // turns in a beat
/* a step taken softly: it sets off slowly and arrives slowly */
const soft = (s, k, to, e) => { const m = s.mid || (s.mid = {}); if (s[k] == null || m[k] == null) { m[k] = s[k] == null ? to : s[k] } if (s[k] == null) s[k] = to; m[k] += (to - m[k]) * e; s[k] += (m[k] - s[k]) * e };
/* once a frame, before anything is drawn: what each sounding punch is doing right now */
const now = [];
function read(au, c, at) { now.length = 0; if (!au.pkS) { many = 0; return now } const beat = beatOf(au), ez = 1 - Math.pow(.62, c.steps || 1), es = 1 - Math.pow(.72, c.steps || 1), h0 = c.hits && c.hits[0];
  each(au, id => { const p = au.pkS[id], s = ST(id), f = art(id), own = f === id; if (!isLive(au, id, at)) { if (s.t0 != null) { s.t0 = null; s.notes.length = 0 } return }
    if (s.t0 !== p.t0) { s.t0 = p.t0; s.notes.length = 0; s.x = s.y = s.ls = s.la = 0; if (p.held) s.tx = s.ty = 0; s.ri = null; s.sp = 0; s.dn = s.hv = s.eT = s.eF = s.mid = null; s.lay = []; s.rel = s.ask = null; s.ph = 0; s.pa = p.t0 }
    s.x += (s.tx - s.x) * ez; s.y += (s.ty - s.y) * ez; if (Math.abs(s.tx - s.x) < .002) s.x = s.tx; if (Math.abs(s.ty - s.y) < .002) s.y = s.ty;
    if (f === 'octave') { const ri = octRung(s), dn = ri === 3 ? 1 : 0, hv = ri === 2 ? 1 : 0; soft(s, 'sp', ri === 0 ? 2 : 1, es); soft(s, 'dn', dn, es); soft(s, 'hv', hv, es) }   // one octave melts into the next
    /* the speeds go in steps, on the grid, but the picture does not jump with them: GATE and REPEAT fade from the old pattern into the new one, ECHO's arcs grow and shrink */
    if (f === 'gate' || f === 'repeat') { const [a, b] = f === 'gate' ? [p.per > .01 ? p.per : beat / 4, p.sw != null ? p.sw : p.t0] : own ? cut(au, p, s, beat, at) : cutOf(au, id, p, s, beat), L = s.lay, top = L[L.length - 1]; if (top && Math.abs(top.a - a) < 1e-4) top.b = b; else L.push({a, b, m: top ? 0 : 1, w: top ? 0 : 1});
      for (let i = L.length - 1; i >= 0; i--) { const l = L[i], nw = i === L.length - 1; l.m += ((nw ? 1 : 0) - l.m) * es; l.w += (l.m - l.w) * es; if (!nw && l.m < .02 && l.w < .02) L.splice(i, 1) } }
    const E = f !== 'echo' ? null : own ? echoOf(au) : throwOf(au, id, s, beat); if (E) { soft(s, 'eT', E.D, es); soft(s, 'eF', E.fb, es) }
    if (f === 'motion') { soft(s, 'sp', turnOf(au, id, s), es); s.ph += cl((at - s.pa) / beat, 0, 1) * s.sp; s.pa = Math.max(at, p.t0) }
    if (p.held) s.rel = null; else if (s.rel == null) s.rel = at; const off = p.held ? 0 : Math.max(0, at - (f === 'echo' ? Math.min(s.rel, p.end) : p.end)), T = tailOf(au, id), age = at - p.t0, on = age <= 0 ? 0 : 1 - Math.pow(1 - cl(age / .12, 0, 1), 3), fade = f === 'wash' ? Math.pow(1 - cl(off / T, 0, 1), 2.4) : f === 'echo' ? Math.pow(1 - cl(off / T, 0, 1), 1.8) : 1 - sm(off / T);
    if (h0 && h0.fresh && off === 0 && age >= 0 && (f === 'echo' || f === 'octave')) { s.notes.push({t: at, pc: h0.pc, D: E ? E.D : 0}); if (s.notes.length > 48) s.notes.shift() }
    if (off > 0 && fade <= 0) return; now.push({f, id, p, s, k: on * fade * (own ? 1 : s.x < 0 ? .82 + .42 * s.x : .82 + .18 * s.x), x: own || f === 'drive' || f === 'motion' ? s.x : f === 'repeat' ? 0 : pos(s.x), y: s.y, at, beat, off, age}) });
  /* two of one kind at once share its picture: the newer one draws it, and it goes back to the older as the newer lets go */
  now.sort((a, b) => b.p.t0 - a.p.t0); const left = {}; for (const q of now) { const r = left[q.f] == null ? 1 : left[q.f]; left[q.f] = r * (1 - Math.min(1, q.k / .82)); q.k *= r }
  many = now.length ? many + ((now.length > 1 ? 1 : 0) - many) * ez : 0; return now }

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
const slice = q => { const s = q.lay.a, w = mod1((q.at - q.lay.b) / s + 1e-6); return {s, u: q.id === 'rvrs' || q.id === 'every' ? 1 - w : w, n: cl(Math.round(4 * q.beat / s), 1, 32)} };
const tone = (x, u) => cl(1 - 1.7 * Math.abs(x) * (x < 0 ? u : 1 - u), .05, 1);   // left keeps what is low (near), right what is high (far)
const octRung = s => { const AU = A.audio; s.ri = AU && AU.pkRung ? AU.pkRung(s.ty, AU.OCT_EDGES, s.ri) : 1; return s.ri };
/* thin lines every st inward from hi, the innermost fading out as it reaches lo */
const grooves = (v, one, hi, lo, st, al) => { const x = pen(v, OR, .9, al); x.beginPath(); let r = hi - st; for (; r > lo + st; r -= st) one(x, r); x.stroke(); if (r > lo) { x.globalAlpha = cl(al * (r - lo) / st, 0, 1); x.beginPath(); one(x, r); x.stroke() } };
const edge = (v, one, r, w, col, al) => { if (al < .004) return; pen(v, col, w, al); v.ctx.beginPath(); one(v.ctx, r); v.ctx.stroke() };
const chop = q => { const per = q.lay.a, sw = q.lay.b; return {per, sw, j: Math.floor((q.at - sw) / per), u: mod1((q.at - sw) / per)} };

/* DRIVE, in every world: the ring round its centre as a wave, pushed until its tops are cut off flat — that is what distortion is. Three lines, one inside the other: the sound going in, still
   round, and the sound coming out. Right pushes harder: round, then square, then white-hot; up makes it taller, and it stands as high as the music is loud. It keeps to its own gap
   between the lines already there */
const wave = (x, cx, cy, k, r, amp, n, g, gap) => { const N = n * 8; for (const sg of [1, -1]) for (let i = 0; i <= N; i++) { const a = gap + (PI - gap) * i / N, R = r + amp * cl(g * Math.cos(n * a), -1, 1), X = cx + sg * Math.sin(a) * R, Y = cy - Math.cos(a) * R * k; if (i) x.lineTo(X, Y); else x.moveTo(X, Y) } };
const drive = (v, q, c, cx, cy, k, rows, gap) => { const m = c.m ? Math.min(1, c.m.rms * 1.8) : 0, g = Math.pow(8, .45 + .55 * q.x), tall = cl((.62 + .38 * m) * (1 - .4 * q.y), .2, 1), hot = sm(1.1 * pos(q.x) + .5 * m - .35);
  rows.forEach(([r, amp, n], i) => { for (let j = 2; j >= 0; j--) { const x = pen(v, j ? OR : tint(hot), j ? 1 : 1.7 + .9 * pos(q.x), q.k * (1 - .2 * i) * [1, .6, .34][j]); x.beginPath(); wave(x, cx, cy, k, r - 3.4 * j, amp * tall * (1 - .22 * j), n, Math.max(1, g * (1 - .3 * j)), gap); x.stroke() } }) };
/* MOTION, in every world: the ring in two halves that swing apart and come back together, in time, one ring after the other. Right swings wider, up sends the rings further apart in time */
const motion = (v, q, cx, cy, k, rows, wide, gap) => { const x = v.ctx, D = wide * (.62 + .38 * q.x), lag = .1 - .08 * q.y;
  rows.forEach((r, i) => { const w = .5 - .5 * Math.cos(TAU * (q.s.ph - i * lag)), al = q.k * (1 - .16 * i); for (const [f, a] of [[1, .95], [.66, .5], [.33, .28]]) { const d = D * w * f; pen(v, f === 1 ? tint(sm(w * 1.2 - .25) * (.4 + .6 * pos(q.x))) : OR, f === 1 ? 1.7 : 1, al * a); x.beginPath(); for (const sg of [1, -1]) { const a0 = -PI / 2 + sg * gap, X = cx + sg * d; x.moveTo(X + Math.cos(a0) * r, cy + Math.sin(a0) * r * k); x.ellipse(X, cy, r, r * k, 0, a0, PI / 2, sg < 0) } x.stroke() } }) };

const back = [{}, {}, {}], front = [{}, {}, {}];

/* (Build 75, Zac 12-24: "every effect is adding layers. We're adding. But I think sometimes it's okay to replace or subtract" · "play within the lines")
   WHAT A PUNCH TAKES AWAY, AND THE WORLD'S SMALL TURNING THINGS. The worlds read c.pres (js/scenes.js) every frame:
     calm   PADS: the sea's swells lie down — FREEZE's ice and TAPE STOP's sinking surface are never crossed by a wave ("it looks accidental")
     stage  PADS: the sign over the sun is only out while a punch sounds (Zac: "removed it until there's punch-in effects, and then you can express a lot of
            your ideas there")
     still  LEAD: the solid and its figure step back while FREEZE cuts its crystal or TAPE STOP winds its spring ("eliminate the central geometry for a bit")
     wings  LEAD: the two small solids beside the ring are only out while a punch sounds (Zac: "those just come in with effects")
   and the stage and the wings TURN WITH THE MUSIC, so each punch does to them what it does to the sound: TAPE STOP slows them to a stop and revs them back
   in, FREEZE holds them dead still, REPEAT loops their motion (back to where the slice began, each time it comes round), OCTAVE makes them smaller an octave up
   (smaller again two up) and larger an octave down, GATE lets them be seen only while the gate is open. warp(bars) is their clock.
   Every value eases in and out; nothing snaps. */
const pres = {calm: 0, stage: 0, still: 0, wings: 0, scale: 1, open: 1, warp: b => b};
let wb = null, wbAt = null;
function presence(c, au, at, eng) { const e = c.open ? 1 /* (Build 77) a picture that opens is at rest from its first frame: back from the menu a punch long over showed again and faded for half a second (the values had stopped where the menu found them) */ : 1 - Math.pow(.86, c.steps || 1), bars = c.bars || 0, bs = 4 * beatOf(au); let calm = 0, any = 0, rate = 1, loop = null, sc = 1, open = 1;
  for (const q of now) { any = Math.max(any, q.k); if (q.f === 'freeze' || q.f === 'tape') calm = Math.max(calm, q.k);
    if (q.f === 'tape') rate = Math.min(rate, cl(tape(q.p.tp, at).v, 0, 1));
    if (q.f === 'freeze') rate = Math.min(rate, 1 - q.k);
    if (q.f === 'repeat' && q.p.held && q.s.ls > .01) loop = [q.s.ls, q.s.la];
    if (q.f === 'octave') { const sp = q.s.sp || 1, dn = q.s.dn || 0, to = (1 - dn) * (1 - .38 * Math.min(1, sp) - .2 * cl(sp - 1, 0, 1)) + dn * 1.45; sc *= 1 + (to - 1) * q.k }
    if (q.f === 'gate' && q.s.lay && q.s.lay.length) { const l = q.s.lay[q.s.lay.length - 1], u = mod1((at - l.b) / l.a); open = Math.min(open, 1 - q.k * (u < .5 ? 0 : .78)) } }
  /* the clock: real bars while nothing sounds; slower (or stopped) under TAPE STOP and FREEZE; looping under REPEAT; and once they let go, a quick spin forward
     into its place (no more than a bar of it) — the rev back into the beat */
  if (wb === null || wbAt === null || bars < wbAt - .01 || bars - wbAt > 2) wb = bars; else if (loop) { const [ls, la] = loop; wb = bars - Math.floor(Math.max(0, at - la) / ls) * ls / bs }
  else if (any) wb += (bars - wbAt) * rate; else { if (bars - wb > 1) wb = bars - 1; wb += (bars - wb) * Math.min(1, e * 1.5); if (Math.abs(bars - wb) < .002) wb = bars }
  wbAt = bars; const lag = wb - bars; pres.warp = b => b + lag;
  const T = {calm: eng === 1 ? calm : 0, stage: eng === 1 ? any : 0, still: eng === 2 ? calm : 0, wings: eng === 2 ? any : 0, scale: sc, open};
  for (const k in T) { pres[k] += (T[k] - pres[k]) * (k === 'open' ? Math.min(1, e * 3) : e); if (Math.abs(T[k] - pres[k]) < .003) pres[k] = T[k] }
  c.pres = pres }

/* ═════════ BASS · Saturn: the plane its orbits lie in ═════════ */
{ const D = back[0], F = front[0];
  D.filter = (v, q) => { const x = v.ctx, hi = B.R + 6 + cutoff(q.y) * (B.out - B.R - 6), lo = B.R + up(q.x) * (hi - B.R) * .82, rs = pos(q.x);   // the rings filled in, groove by groove, as far out as the filter lets through
    band(x, oval, lo, hi, OR, q.k * (.2 + .1 * rs)); grooves(v, oval, hi, lo, 4.4, q.k * .62);
    for (let n = 1; n <= 3 && rs > .005; n++) edge(v, oval, hi + n * 1.9, 1.1, OR, q.k * rs * (.8 - .2 * n));
    const col = tint(sm(rs)); edge(v, oval, hi, 2 + 1.6 * rs, col, q.k); edge(v, oval, lo, 2 + 1.6 * rs, col, q.k * cl((lo - B.R) / 9, 0, 1)) };
  F.filter = (v, q) => { const x = v.ctx, hi = B.R + 6 + cutoff(q.y) * (B.out - B.R - 6); band(x, oval, hi + 7, 153, '#000', q.k * .55 * cl((B.out - hi) / 14, 0, 1)) };   // what it takes away goes dark
  const ER = [50, 64, 89, 115, 134.5];
  D.echo = (v, q, c, au) => { const x = v.ctx, {eT: T, eF: fb} = q.s, w = PI * Math.sqrt(cl(T / (1.125 * q.beat), .16, 1));   // one oval per repeat, in the gaps between the orbits; the longer the echo, the further round
    for (let n = 0; n < 5; n++) { const e = echoHit(q, fb, n + 1), r = ER[n]; pen(v, OR, .9, q.k * .62 * Math.pow(fb, n)); x.beginPath(); x.ellipse(B.cx, B.cy, r, r * B.k, 0, PI / 2 - w, PI / 2 + w); x.stroke();
      if (e > .03) { pen(v, OR, 5.5, q.k * e * .32); x.beginPath(); x.ellipse(B.cx, B.cy, r, r * B.k, 0, PI / 2 - w, PI / 2 + w); x.stroke(); pen(v, tint(sm((e - .5) / .45)), 1.2 + 2 * e, q.k * e); x.stroke() } } };
  D.repeat = (v, q, c, au) => { const x = v.ctx, {u, n} = slice(q), g = 1 - Math.pow(1 - u, 2.2), half = PI / n * .84 * g;   // the bar cut into slices; every one fills again each time the slice goes round
    pen(v, '#666', .8, q.k * .7); x.beginPath(); for (let k = 0; k < n; k++) { const a = PI / 2 + (k + .5) / n * TAU, C = Math.cos(a), S = Math.sin(a) * B.k; x.moveTo(B.cx + C * 44, B.cy + S * 44); x.lineTo(B.cx + C * 139, B.cy + S * 139) } x.stroke();
    ER.forEach((r, i) => { if (!i) return; pen(v, OR, 3.2 + (i > 2 ? 1 : 0), q.k * tone(q.x, i / 4) * (1 - .5 * u)); x.beginPath(); for (let k = 0; k < n; k++) { const a = PI / 2 + k / n * TAU; x.moveTo(B.cx + Math.cos(a - half) * r, B.cy + Math.sin(a - half) * r * B.k); x.ellipse(B.cx, B.cy, r, r * B.k, 0, a - half, a + half) } x.stroke() }) };
  const lift = (v, q, far) => { const x = v.ctx, {sp, dn, hv} = q.s, e = q.s.notes.length ? Math.exp(-(q.at - q.s.notes[q.s.notes.length - 1].t) / .16) : 0, wh = sm(q.x), col = tint(wh), flash = tint(Math.max(wh, sm((e - .25) / .5)));
    const H = [[76, 0], [52, 29], [30, 50]], a0 = far ? PI : 0;   // the inner orbit lifted off the plane, smaller each octave: a dome over the planet (below it, going down)
    for (const sg of [-1, 1]) { const al = q.k * (q.x < 0 ? 1 + .5 * q.x : 1) * (sg > 0 ? dn : 1 - dn), lv = sg > 0 ? Math.min(1, sp) : sp; if (al < .01) continue;
     for (let i = 1; i <= 2; i++) { const g = cl(lv - i + 1, 0, 1); if (g < .02) continue; const [r0, h0] = H[i - 1], [r1, h1] = H[i], r = r0 + (r1 - r0) * g * q.k, h = sg * (h0 + (h1 - h0) * g * q.k);
      for (let odd = 0; odd < 2; odd++) { const sw = odd ? 1 - hv : 1; if (sw < .01) continue; pen(v, col, 1, al * g * (far ? .35 : .7) * sw); x.beginPath(); for (let k = odd; k < 16; k += 2) { const a = PI / 2 + k / 16 * TAU; if ((Math.sin(a) < -.001) !== far) continue; x.moveTo(B.cx + Math.cos(a) * r0, B.cy + sg * h0 + Math.sin(a) * r0 * B.k); x.lineTo(B.cx + Math.cos(a) * r, B.cy + h + Math.sin(a) * r * B.k) } x.stroke() }
      pen(v, flash, 1.4 + 2 * e, al * g * (far ? .6 : 1)); x.beginPath(); x.ellipse(B.cx, B.cy + h, r, r * B.k, 0, a0, a0 + PI); x.stroke() } } };
  D.octave = (v, q) => lift(v, q, true); F.octave = (v, q) => lift(v, q, false);
  D.gate = (v, q) => { const x = v.ctx, {per, sw, j} = chop(q), V = (B.out - B.R) / q.beat, l = up(q.x), thin = pos(q.x);   // the sound leaves the planet in pieces: every open half of the chop a band of light, racing out to the scale ring in a beat
    for (let n = j; n > j - 34; n--) { const t0 = sw + n * per; if (t0 + per * .5 < q.p.t0) break; const r1 = B.R + (q.at - t0) * V, r0 = r1 - per * .5 * V; if (r0 > B.out) break; const a = Math.max(B.R, r0), b = Math.min(B.out, r1), f = 1 - .55 * (a - B.R) / (B.out - B.R);
      band(x, oval, a, b, OR, q.k * f * .62 * (1 - .8 * thin)); if (r1 <= B.out) { pen(v, tint(sm((f - .68) / .28)), 1.5, q.k * f); x.beginPath(); oval(x, r1); x.stroke() } if (thin > .005 && r0 > B.R) { pen(v, OR, 1, q.k * f * thin); x.beginPath(); oval(x, r0); x.stroke() } }
    if (l > .02) band(x, oval, B.R, B.out, OR, q.k * .2 * l) };
  /* (Build 75, Zac 12-24: "You're currently washing out those effects in a circular outward pattern, but we need to copy that elliptical orbital outward pattern")
     the hall spreads through the plane the orbits lie in: a soft glow lying in it, and slow wide fronts travelling out along it, one oval after another */
  D.wash = (v, q, c) => { const x = v.ctx, u = up(q.y), d = pos(q.y), big = pos(q.x), R = 112 + 26 * big - 18 * d, m = c.m ? Math.min(1, c.m.rms * 1.6) : 0, a = q.k * (.3 + .25 * m);
    x.save(); x.translate(B.cx, B.cy); x.scale(1, B.k); const g = x.createRadialGradient(0, 0, 30, 0, 0, R); g.addColorStop(0, glow(d, 0, a * (1 - .75 * u))); g.addColorStop(.45, glow(d, .45, a * (.42 + .3 * u))); g.addColorStop(1, glow(d, 1, 0));
    x.globalAlpha = 1; x.fillStyle = g; x.beginPath(); x.arc(0, 0, R, 0, TAU); x.fill(); x.restore();
    const ph = mod1(q.at / (q.beat * 4)), more = sm(u); for (let n = 0; n < 10; n++) { const w = mod1(n / 10 + ph), r = 36 + w * (R - 36), al = q.k * .6 * Math.sin(PI * w) * (1 - .3 * d) * (n % 2 ? more : 1); if (al < .004) continue; pen(v, tint(1 - heat(d, w)), .9, al); x.beginPath(); oval(x, r); x.stroke() } };
  D.drive = (v, q, c) => drive(v, q, c, B.cx, B.cy, B.k, [[92, 7.5, 24], [118, 7.5, 32], [62, 7, 16]], 0);
  D.motion = (v, q) => motion(v, q, B.cx, B.cy, B.k, [50, 78, 104], 21, 0);
  const FR = [40, 76, 102, 128, 141];
  D.freeze = (v, q) => { const x = v.ctx, cap = q.p.capEnd ? cl((q.at - q.p.t0) / Math.max(.05, q.p.capEnd - q.p.t0), 0, 1) : 1, loose = pos(q.y), hard = up(q.y), br = q.x, lim = 1 + 3 * sm(cap), N = 12;   // the plane sets into facets while the beat is caught, then nothing moves
    const P = (i, k) => { const a = PI / 2 + (k + (i % 2 ? .5 : 0)) / N * TAU, r = FR[i]; return [B.cx + Math.cos(a) * r, B.cy + Math.sin(a) * r * B.k] };
    x.fillStyle = INK; for (let i = 0; i < 4; i++) { const g = cl(lim - i, 0, 1); if (g <= 0) break; const sh = tone(br, i / 3) * q.k * g; x.globalAlpha = sh * (.1 + .13 * hard) * (1 - .7 * loose); x.beginPath(); for (let k = 0; k < N; k++) if (k % 3 === 0 || i === 1) { const a = P(i, k), b = P(i + 1, k), e = P(i + 1, k + (i % 2 ? 1 : -1)); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(e[0], e[1]); x.closePath() } x.fill();
      const al = sh * (.8 - .45 * loose), tie = 1 - sm((loose - .15) / .6); pen(v, grey(sm(-br)), .9 + .5 * hard, al); x.beginPath(); for (let k = 0; k < N; k++) { const a = P(i, k), b = P(i + 1, k), e = P(i + 1, k + (i % 2 ? 1 : -1)); x.moveTo(b[0], b[1]); x.lineTo(a[0], a[1]); x.lineTo(e[0], e[1]) } x.stroke();
      if (tie > .01) { x.globalAlpha = cl(al * tie, 0, 1); x.beginPath(); for (let k = 0; k <= N; k++) { const a = P(i, k); if (k) x.lineTo(a[0], a[1]); else x.moveTo(a[0], a[1]) } x.stroke() } } };
  D.tape = (v, q) => { const x = v.ctx, V = slow(q, 1.3 * q.beat, 15);   // the plane is a well: its grooves sink as the tape slows, the inner ones first, and spring back with it
    for (let i = 15; i >= 0; i--) { const u = i / 15, r = 36 + u * 104, y = B.cy + V[i] * (52 - 40 * u); pen(v, i ? OR : INK, i ? 1.5 : 2, q.k * (i ? .95 - .5 * u : 1)); x.beginPath(); x.ellipse(B.cx, y, r, r * (B.k - .08 * V[i]), 0, 0, TAU); x.stroke() } };
}

/* ═════════ PADS · the sea, the sky over it, the sun between them ═════════ */
{ const D = back[1], F = front[1], sunY = c => HZ + 28 - cl((c.I || 0) * 1.1, 0, 1) * 80;
  const row = (x, y) => { x.moveTo(VIEW.L, y); x.lineTo(VIEW.R, y) };
  D.filter = (v, q) => { const x = v.ctx, top = 1.5 + cutoff(q.y) * 19.2, lo = up(q.x) * top * .8, rs = pos(q.x), y1 = HZ - ridge(top), y0 = HZ - ridge(lo);   // the sea's own ridges climb the sky, as high as the filter lets through
    x.globalAlpha = q.k * (.16 + .1 * rs); x.fillStyle = OR; x.fillRect(VIEW.L, y1, VIEW.w, y0 - y1); pen(v, OR, .9, q.k * .55); x.beginPath(); let a = lo + 1.4; for (; a < top - 1.4; a += 1.4) row(x, HZ - ridge(a)); x.stroke(); if (a < top) { x.globalAlpha = cl(q.k * .55 * (top - a) / 1.4, 0, 1); x.beginPath(); row(x, HZ - ridge(a)); x.stroke() }
    const col = tint(sm(rs)); pen(v, col, 2 + rs, q.k); x.beginPath(); const s0 = -Math.ceil(VIEW.off / 4); for (let s = s0; s <= 80 - s0; s++) { const X = s * 4, d = Math.abs(X - 160) - 100, y = y1 - 15 * rs * Math.exp(-d * d / 160); if (s > s0) x.lineTo(X, y); else x.moveTo(X, y) } x.stroke(); edge(v, row, y0, 2 + rs, col, q.k * cl(lo / 2, 0, 1)) };
  /* (Build 75, Zac 12-24: ECHO THROW "is okay, but again, it's like cutting through the wave patterns, which isn't great in the ocean") the sun's ring thrown out
     into the sky, once per repeat — further out and fainter each time — a pair of arcs either side, open at the top where the sign stands, never down into the
     water; the longer the echo, the further round. Each lands with its repeat */
  D.echo = (v, q, c, au) => { const x = v.ctx, {eT: T, eF: fb} = q.s, sy = sunY(c), w = (PI / 2 - .3) * Math.sqrt(cl(T / (1.125 * q.beat), .16, 1));
    x.save(); x.beginPath(); x.rect(VIEW.L, 22, VIEW.w, HZ - 23); x.clip();   // (Build 77) the stage: under the top bar as well as over the horizon. With the sun high (COMPLEXITY 5 to 8) the rings ran up behind the wave box and the names
    for (let n = 0; n < 5; n++) { const e = echoHit(q, fb, n + 1), r = 64 + n * 13, go = () => { x.beginPath(); for (const sg of [-1, 1]) { const a0 = -PI / 2 + sg * .3; x.moveTo(160 + Math.cos(a0) * r, sy + Math.sin(a0) * r); x.arc(160, sy, r, a0, a0 + sg * w, sg < 0) } x.stroke() };
      pen(v, OR, 1, q.k * .62 * Math.pow(fb, n)); go(); if (e > .03) { pen(v, OR, 5.5, q.k * e * .32); go(); pen(v, tint(sm((e - .5) / .45)), 1.2 + 2 * e, q.k * e); go() } } x.restore() };
  /* (Build 75, Zac 12-24: REPEAT "too noisy, it's cutting through the waves, it's not working for me") the sun's own clock — its band of ticks, the time of the bar —
     lit in the slices of the bar: every slice fills again each time it goes round, as the sound does. Nothing on the water */
  F.repeat = (v, q, c, au) => { const x = v.ctx, {u, n} = slice(q), g = 1 - Math.pow(1 - u, 2.2), sy = sunY(c), half = PI / n * .84 * g;
    x.save(); x.beginPath(); x.rect(VIEW.L, 22, VIEW.w, HZ - 23); x.clip();
    for (const [r, wd, f] of [[53.5, 3.4, 1], [61, 1, .5]]) { pen(v, OR, wd, q.k * f * tone(q.x, r > 55 ? 1 : 0) * (1 - .45 * u)); x.beginPath(); for (let k = 0; k < n; k++) { const a = -PI / 2 + k / n * TAU - half; x.moveTo(160 + Math.cos(a) * r, sy + Math.sin(a) * r); x.arc(160, sy, r, a, a + 2 * half) } x.stroke() }
    x.restore() };
  const sky = (v, go) => { const x = v.ctx; x.save(); x.beginPath(); x.rect(VIEW.L, 22, VIEW.w, HZ - 23); x.clip(); go(); x.restore() };
  D.drive = (v, q, c) => sky(v, () => drive(v, q, c, 160, sunY(c), 1, [[69, 7, 24], [90, 8, 32]], .3));
  D.motion = (v, q, c) => sky(v, () => motion(v, q, 160, sunY(c), 1, [58, 74, 90], 22, .3));
  /* THE HORIZON IS A STRING (Build 73, Zac 12-22: "we need a whole new rework of octave jump ... reimagine that"; the small suns beside the sun are gone). Half a
     string sounds an octave higher: held, the horizon swings in two bows, one either side of the sun; two octaves up in four; an octave down in one, shore to
     shore under the water. Every note is a light that leaves the sun and leaps along the bows, both ways at once. On the way from one octave to the next the
     string passes through the shapes between, as a real one does */
  const bow = (q, X) => { const u = (X - 160) / (VIEW.w / 2), m = cl(q.s.sp - 1, 0, 1); return Math.abs((1 - m) * 86 * Math.sin(PI * u) + m * 62 * Math.sin(TAU * u)) }, belly = X => 54 * Math.sin(PI * (X - VIEW.L) / VIEW.w);
  const strum = q => { let e = 0; for (const n of q.s.notes) { const d = q.at - n.t; if (d < 1.2) e = Math.max(e, (1 - Math.exp(-d / .02)) * Math.exp(-d / .22)) } return e };
  const line = (x, Y, f, a, b) => { const n = Math.max(2, Math.ceil((b - a) / 4)); for (let s = 0; s <= n; s++) { const X = a + (b - a) * s / n; if (s) x.lineTo(X, Y(X) * f + HZ); else x.moveTo(X, Y(X) * f + HZ) } };
  const string = (v, q, Y, wt, N) => { const x = v.ctx, e = strum(q), al = q.k * wt * (q.x < 0 ? 1 + .5 * q.x : 1), g = q.k * wt * (.86 + .14 * e), col = tint(sm(q.x)); if (al < .01) return;
    x.fillStyle = OR; x.globalAlpha = al * (.1 + .12 * e); x.beginPath(); line(x, Y, g, VIEW.L, VIEW.R); x.closePath(); x.fill();
    for (let i = 1; i < N; i++) { const f = Math.sin(PI / 2 * i / N); pen(v, col, .9, al * (.2 + .5 * f) * (i % 2 ? 1 - q.s.hv : 1)); x.beginPath(); line(x, Y, g * f, VIEW.L, VIEW.R); x.stroke() }
    pen(v, col, 2 + .8 * e, al); x.beginPath(); line(x, Y, g, VIEW.L, VIEW.R); x.stroke();
    const T = q.beat * 1.1; for (const n of q.s.notes) { const u = (q.at - n.t) / T; if (u <= 0 || u >= 1.25) continue; const a = VIEW.w / 2 * cl(u - .2, 0, 1), b = VIEW.w / 2 * cl(u, 0, 1), f = al * Math.min(1, u * 8) * (1 - sm((u - .7) / .55));
      for (let h = 0; h < 4; h++) { const c = a + (b - a) * h / 4; if (b - c < .5) continue; pen(v, INK, 1.4 + h * .7, f * (.25 + .25 * h)); x.beginPath(); line(x, Y, g, 160 + c, 160 + b); line(x, Y, g, 160 - b, 160 - c); x.stroke() } } };
  D.octave = (v, q) => string(v, q, X => -bow(q, X), 1 - q.s.dn, 8);
  F.octave = (v, q) => { const x = v.ctx, dn = q.s.dn; x.save(); x.beginPath(); x.rect(VIEW.L, HZ + 1, VIEW.w, SEA - HZ - 1); x.clip(); if (dn > .01) { x.globalAlpha = .8 * q.k * dn; x.fillStyle = '#000'; x.beginPath(); line(x, belly, q.k * dn, VIEW.L, VIEW.R); x.closePath(); x.fill() } string(v, q, belly, dn, 7); x.restore() };
  F.gate = (v, q) => { const x = v.ctx, {per, sw, j} = chop(q), V = 16 / q.beat, l = up(q.x), thin = pos(q.x), Y = a => Math.min(SEA, HZ + ridge(a) - 1);   // the light comes over the water in pieces: every open half of the chop one swell, rolling in from the horizon in a beat
    for (let n = j; n > j - 34; n--) { const t0 = sw + n * per; if (t0 + per * .5 < q.p.t0) break; const a1 = (q.at - t0) * V, a0 = a1 - per * .5 * V; if (a0 > 16) break; const y0 = Y(Math.max(0, a0)), y1 = Y(a1), f = 1 - .5 * cl(a0 / 16, 0, 1);
      x.globalAlpha = q.k * f * .6 * (1 - .8 * thin); x.fillStyle = OR; x.fillRect(VIEW.L, y0, VIEW.w, y1 - y0); if (y1 < SEA) edge(v, row, y1, 1.5, tint(sm((f - .72) / .26)), q.k * f); if (a0 > 0) edge(v, row, y0, 1.5, OR, q.k * f * thin) }
    if (l > .02) { x.globalAlpha = q.k * .22 * l; x.fillStyle = OR; x.fillRect(VIEW.L, HZ + 1, VIEW.w, SEA - HZ - 1) } };
  const mist = (v, q, c, sea) => { const x = v.ctx, u = up(q.y), d = pos(q.y), big = pos(q.x), m = c.m ? Math.min(1, c.m.rms * 1.6) : 0, h = sea ? 59 : 46 + 34 * u + 20 * big, a = q.k * (sea ? .2 + .3 * d : (.36 + .2 * big) * (1 - .8 * d)) * (.75 + .45 * m); if (a < .01) return;   // the hall: light lying along the horizon, up into the air or down into the water
    const g = x.createLinearGradient(0, HZ, 0, HZ + (sea ? h : -h)); g.addColorStop(0, glow(d, 0, a)); g.addColorStop(.4, glow(d, .4, a * .4)); g.addColorStop(1, glow(d, 1, 0)); x.globalAlpha = 1; x.fillStyle = g; x.fillRect(VIEW.L, sea ? HZ + 1 : HZ - h, VIEW.w, h - (sea ? 1 : 0));
    const N = sea ? 4 : 5, ph = mod1(q.at / (q.beat * 4)); for (let n = 0; n < N; n++) { const w = mod1(n / N + ph), y = sea ? HZ + 2 + w * 55 : HZ - w * h; pen(v, tint(1 - heat(d, w)), .9, q.k * .55 * Math.sin(PI * w) * (sea ? .4 + .6 * d : 1 - .8 * d)); x.beginPath(); const s0 = -Math.ceil(VIEW.off / 8); for (let s = s0; s <= 40 - s0; s++) { const X = s * 8, dd = (X - 160) / 90, Y = y + (sea ? 1 : -1) * 6 * w * Math.exp(-dd * dd); if (s > s0) x.lineTo(X, Y); else x.moveTo(X, Y) } x.stroke() } };
  D.wash = (v, q, c) => mist(v, q, c, false); F.wash = (v, q, c) => mist(v, q, c, true);
  F.freeze = (v, q) => { const x = v.ctx, cap = q.p.capEnd ? cl((q.at - q.p.t0) / Math.max(.05, q.p.capEnd - q.p.t0), 0, 1) : 1, loose = pos(q.y), hard = up(q.y), Y = [0, 5, 13, 25, 40, 59], C = 5 * sm(cap);   // the sea sets, from the horizon to the shore, while the beat is caught: ice, in facets, perfectly still
    x.save(); x.beginPath(); x.rect(VIEW.L, HZ + 1, VIEW.w, SEA - HZ - 1); x.clip(); x.globalAlpha = q.k * (.84 - .5 * loose); x.fillStyle = '#000'; x.fillRect(VIEW.L, HZ + 1, VIEW.w, 58 * sm(cap));
    const P = (i, k) => { const s = 17 + i * 11, jit = i && i < 5 ? 1.6 * Math.sin(Math.abs(k + (i % 2 ? .5 : 0)) * 2.4 + i * 1.7) * i * .5 : 0; return [160 + (k + (i % 2 ? .5 : 0)) * s, HZ + Y[i] + jit] };
    for (let i = 0; i < 5; i++) { const g = cl(C - i, 0, 1); if (g <= 0) break; const sh = q.k * g * tone(q.x, 1 - i / 4), N = Math.ceil((180 + VIEW.off) / (17 + i * 11)) + 1, od = i % 2;
      x.fillStyle = INK; x.globalAlpha = sh * (.14 + .16 * hard) * (1 - .7 * loose); x.beginPath(); for (let k = -N; k <= N; k++) { const kk = Math.abs(od ? k + .5 : k); if (Math.floor(kk) % 2) continue; const a = P(i, k), b = P(i + 1, od ? k : k - 1), e = P(i + 1, od ? k + 1 : k); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(e[0], e[1]); x.closePath() } x.fill();
      const al = sh * (.85 - .45 * loose), tie = 1 - sm((loose - .15) / .6); pen(v, grey(sm(-q.x)), .9 + .5 * hard, al); x.beginPath(); for (let k = -N; k <= N; k++) { const a = P(i, k), b = P(i + 1, od ? k : k - 1), e = P(i + 1, od ? k + 1 : k); x.moveTo(b[0], b[1]); x.lineTo(a[0], a[1]); x.lineTo(e[0], e[1]) } x.stroke();
      if (tie > .01) { x.globalAlpha = cl(al * tie, 0, 1); x.beginPath(); for (let k = -N; k <= N + 1; k++) { const b = P(i + 1, od ? k : k - 1); if (k > -N) x.lineTo(b[0], b[1]); else x.moveTo(b[0], b[1]) } x.stroke() } } x.restore() };
  F.tape = (v, q) => { const x = v.ctx, V = slow(q, 1.6 * q.beat, 40);   // the surface sinks as the tape slows: now at the middle, a beat and a half ago at the shores
    x.save(); x.beginPath(); x.rect(VIEW.L, HZ + 1, VIEW.w, SEA - HZ - 1); x.clip(); x.globalAlpha = q.k * .8; x.fillStyle = '#000'; x.fillRect(VIEW.L, HZ + 1, VIEW.w, 58);
    for (let n = 0; n < 7; n++) { const y0 = 3 + n * 2.3, dp = 14 + n * 4; pen(v, n < 6 ? OR : INK, n < 6 ? 1.3 : 2, q.k * (n < 6 ? .4 + n * .1 : 1)); x.beginPath(); for (let s = -40; s <= 40; s++) { const y = HZ + y0 + V[Math.abs(s)] * dp; const X = 160 + s * VIEW.w / 80; if (s > -40) x.lineTo(X, y); else x.moveTo(X, y) } x.stroke() } x.restore() };
}

/* ═════════ LEAD · the ring of twelve round the solid ═════════ */
{ const D = back[2], F = front[2], pt = (r, a) => [L.cx + Math.sin(a) * r, L.cy - Math.cos(a) * r];
  D.filter = (v, q) => { const x = v.ctx, hi = 16 + cutoff(q.y) * 68, lo = up(q.x) * hi * .82, rs = pos(q.x);   // the ring filled in from its centre, as far out as the filter lets through
    band(x, ringL, Math.max(.1, lo), hi, OR, q.k * (.2 + .1 * rs)); grooves(v, ringL, hi, Math.max(2, lo), 4, q.k * .55);
    const side = 2 * sm((86 - hi) / 9) - 1; for (let n = 1; n <= 3 && rs > .005; n++) edge(v, ringL, Math.min(85.5, hi + side * n * 1.9), 1.1, OR, q.k * rs * (.8 - .2 * n));
    const col = tint(sm(rs)); edge(v, ringL, hi, 2 + 1.6 * rs, col, q.k); if (lo > .2) edge(v, ringL, lo, 2 + 1.6 * rs, col, q.k * cl(lo / 8, 0, 1)) };
  F.filter = (v, q) => { const hi = 16 + cutoff(q.y) * 68; band(v.ctx, ringL, hi + 3, 85, '#000', q.k * .5 * cl((82 - hi) / 10, 0, 1)) };
  D.echo = (v, q, c, au) => { const x = v.ctx, {eT: T, eF: fb} = q.s, m = 6 * Math.sqrt(cl(T / (1.125 * q.beat), .16, 1));   // the twelve notes joined into one figure, and that figure again further in for every repeat
    for (let n = 0; n < 5; n++) { const e = echoHit(q, fb, n + 1), r = 82 - n * 10.5, go = () => { x.beginPath(); for (const sg of [1, -1]) for (let k = 0; k <= Math.ceil(m); k++) { const a = Math.min(k, m), i = Math.floor(a), f = a - i, p0 = pt(r, i * TAU / 12), p1 = pt(r, (i + 1) * TAU / 12), X = sg * (p0[0] + (p1[0] - p0[0]) * f - 160), Y = p0[1] + (p1[1] - p0[1]) * f; if (k) x.lineTo(160 + X, Y); else x.moveTo(160 + X, Y) } x.stroke() };
      pen(v, OR, 1, q.k * .65 * Math.pow(fb, n)); go(); if (e > .03) { pen(v, OR, 6, q.k * e * .3); go(); pen(v, tint(sm((e - .5) / .45)), 1.3 + 2 * e, q.k * e); go() } } };
  D.repeat = (v, q, c, au) => { const x = v.ctx, {u, n} = slice(q), g = 1 - Math.pow(1 - u, 2.2), wd = Math.min(4.5, 110 / n);   /* (Build 75, Zac 12-24: "just make sure nothing's overlapping in an ugly way") two tiers, slimmer, clear of the solid */   // a tooth for every slice of the bar, driven in from the ring each time the slice goes round
    for (let i = 0; i < 2; i++) { const r1 = 84 - i * 11, r0 = 84 - (i + 1) * 11 + 1.6, len = cl(g * 2 - i, 0, 1); if (len <= 0) continue; pen(v, OR, wd, q.k * tone(q.x, 1 - i / 2) * (1 - .5 * u)); x.beginPath(); for (let k = 0; k < n; k++) { const a = k / n * TAU, p = pt(r1, a), e = pt(r1 + (r0 - r1) * len, a); x.moveTo(p[0], p[1]); x.lineTo(e[0], e[1]) } x.stroke() }
    pen(v, OR, 1.6, q.k); x.beginPath(); ringL(x, 84 - 22 * g); x.stroke() };
  F.octave = (v, q) => { const x = v.ctx, {sp: lv, dn, hv} = q.s, al = q.k * (q.x < 0 ? 1 + .5 * q.x : 1), col = tint(sm(q.x)), last = q.s.notes.length ? Math.exp(-(q.at - q.s.notes[q.s.notes.length - 1].t) / .16) : 0;   // the same ring at half its size, a quarter two octaves up: every note leaps straight in to its own place on it (out to the wheel, an octave down)
    for (const [RR, wt, out] of [[[86, 43, 21.5], 1 - dn, 0], [[86, 94], dn, 1]]) if (wt > .01) for (let i = 1; i < RR.length; i++) { const g = out ? 1 : cl(lv - i + 1, 0, 1), ag = al * g * wt; if (g < .02) continue; const r = RR[i - 1] + (RR[i] - RR[i - 1]) * g * (out ? wt : 1) * q.k; if (!out) band(x, ringL, Math.max(.1, r - 5), r, col, ag * (.16 + .3 * last)); pen(v, col, 1.8 + 1.4 * last, ag); x.beginPath(); ringL(x, r); x.stroke();
      for (let odd = 0; odd < 2; odd++) { const sw = odd ? 1 - hv : 1; if (sw < .01) continue; pen(v, col, 1.2, ag * sw); x.beginPath(); for (let k = odd; k < 12; k += 2) { const a = k * TAU / 12, p = pt(r, a), e = pt(r + (out ? -4 : 4), a); x.moveTo(p[0], p[1]); x.lineTo(e[0], e[1]) } x.stroke() } }
    const up1 = 43 - 21.5 * cl(lv - 1, 0, 1), r1 = up1 + (94 - up1) * dn;
    for (const o of q.s.notes) { const a = q.at - o.t; if (a > .4 || o.pc == null) continue; const f = Math.exp(-a / .14) * (1 - sm((a - .28) / .12)); for (const sg of [1, -1]) { const p = pt(86, sg * o.pc * TAU / 12), e = pt(86 + (r1 - 86) * cl(a / .06, .2, 1), sg * o.pc * TAU / 12); pen(v, OR, 4.5, al * f * .4); x.beginPath(); x.moveTo(p[0], p[1]); x.lineTo(e[0], e[1]); x.stroke(); pen(v, INK, 1.4, al * f); x.stroke(); v.disc(e[0], e[1], 2.2, INK) } } };
  D.gate = (v, q) => { const x = v.ctx, {per, j, u} = chop(q), n = cl(Math.round(4 * q.beat / per), 4, 32), l = up(q.x), thin = pos(q.x), hw = PI / n * .5, i0 = 62 + 14 * thin;   /* (Build 75, Zac 12-24: "those innermost edges ... do overlap into the shape quite a bit") the doors stay in the ring's band */   // the bar round the ring, one door for every chop: the door that is open is lit, and shuts with the sound
    x.fillStyle = OR; x.globalAlpha = q.k * (.12 + .2 * l); x.beginPath(); for (let k = 0; k < n; k++) { const a = -PI / 2 + k / n * TAU; x.moveTo(L.cx + Math.cos(a - hw) * 86, L.cy + Math.sin(a - hw) * 86); x.arc(L.cx, L.cy, 86, a - hw, a + hw); x.arc(L.cx, L.cy, i0, a + hw, a - hw, true); x.closePath() } x.fill();
    for (let b = 0; b < 4; b++) { const f = b ? Math.pow(.45, b + (u > .5 ? .5 : 0)) : u < .5 ? 1 : .45; x.globalAlpha = q.k * f * .85; x.beginPath(); const ks = ((j - b) % n + n) % n; for (const k of [ks, -ks]) { const a = -PI / 2 + k / n * TAU; x.moveTo(L.cx + Math.cos(a - hw) * 86, L.cy + Math.sin(a - hw) * 86); x.arc(L.cx, L.cy, 86, a - hw, a + hw); x.arc(L.cx, L.cy, i0, a + hw, a - hw, true); x.closePath(); if (!ks || ks * 2 === n) break } x.fill(); if (!b && u < .5) { pen(v, INK, 1.4, q.k); x.stroke() } } };
  D.wash = (v, q, c, au, w) => { const x = v.ctx, u = up(q.y), d = pos(q.y), big = pos(q.x), m = c.m ? Math.min(1, c.m.rms * 1.6) : 0, R = 84, a = q.k * (.3 + .25 * m) * (1 + .4 * big), g = x.createRadialGradient(L.cx, L.cy, 8, L.cx, L.cy, R);   // the hall inside the ring: its glow, and the chord's own wave again and again, one behind the other
    g.addColorStop(0, glow(d, 0, a * (1 - .8 * u))); g.addColorStop(.6, glow(d, .6, a * (.4 + .4 * u))); g.addColorStop(1, glow(d, 1, 0)); x.globalAlpha = 1; x.fillStyle = g; x.beginPath(); x.arc(L.cx, L.cy, R, 0, TAU); x.fill();
    const wn = w && w.wn && w.wn.length > 1 ? w.wn : [3, 6], more = sm(big), ph = mod1(q.at / (q.beat * 4)); for (let n = 0; n < 8; n++) { const s = mod1(n / 8 + ph), r0 = 14 + s * 66, amp = r0 * .13, al = q.k * .75 * Math.sin(PI * s) * (n % 2 ? more : 1); if (al < .004) continue; pen(v, tint(1 - heat(d, s)), 1, al); x.beginPath(); for (let i = 0; i <= 120; i++) { const th = i / 120 * TAU; let y = 0; for (const f of wn) y += Math.cos(Math.min(f, 24) * th); const p = pt(r0 + amp * y / wn.length, th); if (i) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]) } x.stroke() } };
  D.drive = (v, q, c) => drive(v, q, c, L.cx, L.cy, 1, [[75.5, 8, 24]], 0);
  D.motion = (v, q) => motion(v, q, L.cx, L.cy, 1, [69, 57], 14, 0);
  const FL = [22, 44, 66, 86];
  D.freeze = (v, q) => { const x = v.ctx, cap = q.p.capEnd ? cl((q.at - q.p.t0) / Math.max(.05, q.p.capEnd - q.p.t0), 0, 1) : 1, loose = pos(q.y), hard = up(q.y), C = 3 * sm(cap), N = 12, P = (i, k) => pt(FL[3 - i], (k + (i % 2 ? .5 : 0)) * TAU / N);   // a crystal cut to the ring's twelve, setting inward while the beat is caught, then perfectly still
    for (let i = 0; i < 3; i++) { const g = cl(C - i, 0, 1); if (g <= 0) break; const sh = q.k * g * tone(q.x, 1 - i / 2), od = i % 2; x.fillStyle = INK; x.globalAlpha = sh * (.13 + .15 * hard) * (1 - .7 * loose); x.beginPath(); for (let k = 0; k < N; k++) { if (od ? 0 : k % 2) continue; const a = P(i, k), b = P(i + 1, od ? k : k - 1), e = P(i + 1, od ? k + 1 : k); x.moveTo(a[0], a[1]); x.lineTo(b[0], b[1]); x.lineTo(e[0], e[1]); x.closePath() } x.fill();
      const al = sh * (.85 - .45 * loose), tie = 1 - sm((loose - .15) / .6); pen(v, grey(sm(-q.x)), 1 + .5 * hard, al); x.beginPath(); for (let k = 0; k < N; k++) { const a = P(i, k), b = P(i + 1, od ? k : k - 1), e = P(i + 1, od ? k + 1 : k); x.moveTo(b[0], b[1]); x.lineTo(a[0], a[1]); x.lineTo(e[0], e[1]) } x.stroke();
      if (tie > .01) { x.globalAlpha = cl(al * tie, 0, 1); x.beginPath(); for (let k = 0; k <= N; k++) { const b = P(i + 1, k); if (k) x.lineTo(b[0], b[1]); else x.moveTo(b[0], b[1]) } x.stroke() } } };
  D.tape = (v, q) => { const x = v.ctx, T = tape(q.p.tp, q.at), tw = 1.5 * (1 - Math.exp(-T.d / q.beat * 1.1)) * (q.off > 0 ? 1 - sm(q.off / TAIL.tape) : 1), sp = cl(T.v, 0, 1);   // a spring round the solid: the outside is the music, the inside the tape, wound up between them as the tape falls behind
    for (const sg of [1, -1]) for (let odd = 0; odd < 2; odd++) { const sw = odd ? 1 - many : 1; if (sw < .01) continue; pen(v, OR, 1.5 + 1.1 * (1 - sp), q.k * .95 * sw); x.beginPath(); for (let k = odd; k < 12; k += 2) for (let i = 0; i <= 10; i++) { const u = i / 10, r = 84 - u * 62, a = k * TAU / 12 - tw * u * u, X = Math.sin(a) * r, Y = -Math.cos(a) * r; if (i) x.lineTo(L.cx + sg * X, L.cy + Y); else x.moveTo(L.cx + sg * X, L.cy + Y) } x.stroke() } };
}

const ONE = [{w: 1}], pass = (set, v, c, au, eng, w) => { if (!now.length) return; const x = v.ctx, two = 1 - .2 * many; for (const q of now) { const f = set[eng][q.f]; if (!f || q.k < .004) continue; const k = q.k, L = q.f === 'gate' || q.f === 'repeat' ? q.s.lay : ONE; for (const l of L) { q.lay = l; q.k = k * two * l.w; if (eng === 2) A.leadIn(x); else x.save(); try { f(v, q, c, au, w) } finally { x.restore(); q.k = k } } } };
/* WASH pushed left: the music itself sinks away into the hall */
const sink = v => { for (const q of now) if (q.f === 'wash' && q.x < 0) { const x = v.ctx; x.save(); x.globalAlpha = .5 * -q.x * q.k; x.fillStyle = '#000'; x.fillRect(VIEW.L, 0, VIEW.w, 240); x.restore() } };
A.punchArt = {stick, live, KEYS, state: now,
  back(v, c, au, at, eng, w) { read(au, c, at); presence(c, au, at, eng); if (!now.length) return; pass(back, v, c, au, eng, w) },
  front(v, c, au, at, eng, w) { if (!now.length) return; sink(v); pass(front, v, c, au, eng, w) } };   // (Build 76, Zac 12-24: "I see the black box where the effect name being played used to sit ... Remove that black box. I want to see my artwork") the black patch that made room for the punch's name is gone with the name
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
