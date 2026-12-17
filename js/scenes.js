/* ARPCADE · the worlds, the home screen and the corner readings. Each world draws vector line art on the smooth layer (ctx.vx), every frame.
   ctx = {vx, t, beat (beats per second), phase (0..1 within the beat), bar (0..1 within the bar), bars (bars gone by, a smooth number), cx (complexity 1..8),
          I (smoothed intensity 0..1), tier (0,1,2), hits[lane] = {h 0..1 recency, idx, vel, fresh, pc}, lanes, stepNow, stepF, stepMem, poolN,
          m = {rms, low, mid, high}, pcs (the chord's pitch classes above its root), fx (every effect's level)} */
(function (A) {
'use strict';
const G = A.gfx, W = G.W, H = G.H, hash = G.hash;
const TAU = Math.PI * 2;
function Boot() {}
/* ───────── THE HOME SCREEN AND ITS INTRO: Zac's own design, made with Claude Design and handed over on 12-16 as one page (kept as it arrived in
   Arpcade-private/home-screen/arpcade-home.html). It is carried in here line for line — the constants, the lettering, the solid, the stars, the
   nebula and the drawing are his file's; only the plumbing differs: it draws on the game's own canvas and runs on the game's intro clock, which
   is locked to the sound (pull-in heard 0.37 s, strongest 1.2 s, silent from 1.9 s, hit 2.61 s, roar peak 4.77 s). ───────── */
const HOME = (() => {
  // ---------------------------------------------------------------- constants
  const REF_W = 960, REF_H = 720;           // design reference; everything scales from here
  const C = {
    bg: '#0A0A09', cream: '#EEEADC', orange: '#FF5A00',
    tagline: '#A19E92', byline: '#8E8B80', flash: '#FFF8EC',
  };
  const CX = 0.5 * REF_W, CY = 0.5 * REF_H;
  const HALO = 184, K = 138, TICK_IN = HALO + 6;
  const TITLE_Y = 0.0833 * REF_H, TAG_Y = 0.1472 * REF_H, START_Y = 0.8528 * REF_H, BYLINE_Y = 0.9042 * REF_H;

  // Intro timing (s). Sound cues: pull-in 0.37 / peak 1.2 / silent 1.9 / hit 2.61 / roar peak 4.77 / gone 8.3
  const T = {
    pullIn: 0.23, pullPeak: 1.04, silent: 1.33, hit: 2.60,   /* measured to 5 ms on the mix as it plays (with Cosmic Creatures' own nudges), Zac 12-16 */ cruise: 2.95, dropOut: 2.95, land: 3.35,   /* (Zac 12-16: the hyperspace cruise lingered — the burst now flies straight out and lands as stars) */
    roarPeak: 4.22, full: 4.8, roarEnd: 8.3,
    solid: 2.9, halo: 3.1, nebula: 3.0, waves: 3.6, title: 4.95, tagline: 5.7, byline: 6.0, start: 6.25,   // (handed over as 3.7 / 4.2 / 4.4 / 4.5. Zac 12-16, watching it on his phone: the lettering came in while the big bang was still flying. Now nothing is written until the streaks have landed as stars at 4.77 s — then the title types on, and the rest follows one at a time.)
    shimmer: 9.2,
  };

  // -------------------------------------------------------------- pixel font
  // 5×5 caps (Silkscreen-like). '#' = on. Width varies (I is 3 wide).
  const GLYPHS = {
    A: ['.###.', '#...#', '#####', '#...#', '#...#'],
    B: ['####.', '#...#', '####.', '#...#', '####.'],
    C: ['.####', '#....', '#....', '#....', '.####'],
    D: ['####.', '#...#', '#...#', '#...#', '####.'],
    E: ['#####', '#....', '####.', '#....', '#####'],
    G: ['.####', '#....', '#..##', '#...#', '.####'],
    H: ['#...#', '#...#', '#####', '#...#', '#...#'],
    I: ['###', '.#.', '.#.', '.#.', '###'],
    K: ['#...#', '#..#.', '###..', '#..#.', '#...#'],
    L: ['#....', '#....', '#....', '#....', '#####'],
    N: ['#...#', '##..#', '#.#.#', '#..##', '#...#'],
    O: ['.###.', '#...#', '#...#', '#...#', '.###.'],
    P: ['####.', '#...#', '####.', '#....', '#....'],
    R: ['####.', '#...#', '####.', '#..#.', '#...#'],
    S: ['.####', '#....', '.###.', '....#', '####.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..'],
    U: ['#...#', '#...#', '#...#', '#...#', '.###.'],
    Y: ['#...#', '.#.#.', '..#..', '..#..', '..#..'],
    Z: ['#####', '...#.', '..#..', '.#...', '#####'],
  };
  const SPACE_W = 3;   // in font pixels
  const textWidth = (str, gap) => {
    let w = 0;
    for (let i = 0; i < str.length; i++) {
      const g = GLYPHS[str[i]];
      w += g ? g[0].length : SPACE_W;
      if (i < str.length - 1) w += gap;
    }
    return w;
  };
  // Draw in DEVICE pixels with an integer pixel size, so text stays crisp.
  function drawText(ctx, str, cx, cy, px, gap, colorAt) {
    const w = textWidth(str, gap) * px;
    let x = Math.round(cx - w / 2);
    const y = Math.round(cy - 2.5 * px);
    for (let i = 0; i < str.length; i++) {
      const g = GLYPHS[str[i]];
      if (!g) { x += (SPACE_W + gap) * px; continue; }
      const col = colorAt(i);
      if (col) {
        ctx.fillStyle = col;
        for (let r = 0; r < 5; r++) for (let c = 0; c < g[r].length; c++) if (g[r][c] === '#') ctx.fillRect(x + c * px, y + r * px, px, px);
      }
      x += (g[0].length + gap) * px;
    }
  }

  // --------------------------------------------------------------- geometry
  const PHI = (1 + Math.sqrt(5)) / 2, NRM = Math.sqrt(1 + PHI * PHI);
  const ICO = [[0,1,PHI],[0,1,-PHI],[0,-1,PHI],[0,-1,-PHI],[1,PHI,0],[1,-PHI,0],[-1,PHI,0],[-1,-PHI,0],[PHI,0,1],[PHI,0,-1],[-PHI,0,1],[-PHI,0,-1]]
    .map(v => v.map(c => c / NRM));
  const EDGES = [];
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) {
    const d = ICO[i].reduce((s, c, k) => s + (c - ICO[j][k]) ** 2, 0);
    if (Math.abs(d - 4 / (NRM * NRM)) < 0.01) EDGES.push([i, j]);
  }
  const ADJ = ICO.map((_, i) => EDGES.filter(e => e.includes(i)).map(e => (e[0] === i ? e[1] : e[0])));
  const WALK = (() => {   // path along edges through all 12 corners, then back down
    const w = [0], seen = new Set([0]);
    const go = () => {
      if (w.length === 12) return true;
      for (const n of ADJ[w[w.length - 1]]) {
        if (seen.has(n)) continue;
        w.push(n); seen.add(n);
        if (go()) return true;
        w.pop(); seen.delete(n);
      }
      return false;
    };
    go();
    return w.concat(w.slice(1, -1).reverse());
  })();

  // ------------------------------------------------------------------ stars
  const STARS = (() => {
    let s = 5; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    const o = [];
    for (let i = 0; i < 170; i++) o.push({ x: Math.round(rnd() * 240) * 4, y: Math.round(rnd() * 180) * 4, hot: rnd() < 0.07, lag: rnd() * 0.35 });
    return o;
  })();

  const FLOW_DEFAULT = [[0.62, 1.2, 0.16, 0], [0.28, 2.3, 0.23, 1.3], [0.12, 3.7, 0.31, 2.2]];

  // ------------------------------------------------------------------ helpers
  const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
  const ease = p => 1 - Math.pow(1 - p, 3);
  const easeIn = p => p * p * p;
  const back = p => { const c = 1.7; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); };
  function rot(v, a, b) {
    let [x, y, z] = v;
    const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    [x, z] = [x * ca + z * sa, -x * sa + z * ca];
    [y, z] = [y * cb - z * sb, y * sb + z * cb];
    return [x, y, z];
  }

  const LW = w => Math.max(w, 1.1 / S);   // (on a small screen no line is drawn thinner than about one real pixel, so nothing goes faint)
  let ctx = null, S = 1, DW = 0, DH = 0, nebula = null, tagCanvas = null, bylineCanvas = null, startCanvas = null, madeFor = 0;
  const tempo = 72, level = null, flow = FLOW_DEFAULT, useExternal = false, lastBeatAt = -1, extBeats = 0, beatInterval = 60 / 72;   // the title has no music under it: the arp dot walks on its own 72 BPM clock
  function makeTextCanvas(str, refPx, color) {
    const px = Math.max(1, Math.round(refPx * S));
    const w = textWidth(str, 2) * px + 2, h = 5 * px + 2;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    drawText(c.getContext('2d'), str, w / 2, h / 2, px, 2, () => color);
    return c;
  }

  // Nebula: fractal value noise in a −24° diagonal band, made once at 240×180.
  function makeNebula() {
    const NW = 240, NH = 180;
    const c = document.createElement('canvas'); c.width = NW; c.height = NH;
    const g = c.getContext('2d'), img = g.createImageData(NW, NH), d = img.data;
    const hash = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
    const vnoise = (x, y, s) => {
      const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), cc = hash(xi, yi + 1, s), dd = hash(xi + 1, yi + 1, s);
      return a + (b - a) * u + (cc - a) * v + (a - b - cc + dd) * u * v;
    };
    const fbm = (x, y, s, oct) => { let sum = 0, amp = 0.5, f = 1, norm = 0; for (let o = 0; o < oct; o++) { sum += vnoise(x * f, y * f, s + o) * amp; norm += amp; amp *= 0.5; f *= 2; } return sum / norm; };
    const ang = -24 * Math.PI / 180, ca = Math.cos(ang), sa = Math.sin(ang);
    for (let y = 0; y < NH; y++) for (let x = 0; x < NW; x++) {
      const rx = x * 4, ry = y * 4;                     // reference px
      const dx = rx - CX, dy = ry - CY;
      const bx = (dx * ca + dy * sa) / (REF_W * 0.625), by = (-dx * sa + dy * ca) / (REF_H * 0.21);
      const r = Math.sqrt(bx * bx + by * by);
      const band = r < 0.6 ? 1 - (r / 0.6) * 0.55 : Math.max(0, 0.45 * (1 - (r - 0.6) / 0.4));
      const cool = Math.max(0, Math.min(1, 2.2 * fbm(rx * 0.0032, ry * 0.0055, 7, 5) - 1.0)) * 0.32 * band;
      const warm = Math.max(0, Math.min(1, 2.4 * fbm(rx * 0.006, ry * 0.009, 3, 4) - 1.25)) * 0.14 * band;
      // composite over the 3% lift, premultiplied into straight RGBA
      const lift = 0.03;
      const aC = cool, aW = warm;
      let R = 238 * lift, G = 234 * lift, B = 220 * lift, A = lift;
      R = 237 * aC + R * (1 - aC); G = 232 * aC + G * (1 - aC); B = 219 * aC + B * (1 - aC); A = aC + A * (1 - aC);
      R = 255 * aW + R * (1 - aW); G = 89 * aW + G * (1 - aW); B = 0 * aW + B * (1 - aW); A = aW + A * (1 - aW);
      const i = (y * NW + x) * 4;
      d[i] = R / A; d[i + 1] = G / A; d[i + 2] = B / A; d[i + 3] = A * 255;
    }
    g.putImageData(img, 0, 0);
    return c;
  }

  function draw(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, DW, DH);

    // nebula + 3% lift
    const nebO = ease(seg(t, T.nebula, T.full));
    if (nebO > 0) { ctx.globalAlpha = nebO; ctx.imageSmoothingEnabled = true; ctx.drawImage(nebula, 0, 0, DW, DH); ctx.globalAlpha = 1; }

    ctx.setTransform(S, 0, 0, S, 0, 0);         // from here: reference px (960×720)
    ctx.lineCap = 'butt'; ctx.lineJoin = 'round';

    drawStars(t);

    // ------------------------------ sound waves
    const live = ease(seg(t, T.waves, T.waves + 0.9));
    const lv = level == null ? 1 : 0.4 + 0.9 * level;
    if (live > 0) {
      const AMP = live * 50 * lv * (0.85 + 0.15 * Math.sin(t * 0.35));
      const trace = (sign, lag) => {
        const tt = t - lag;
        for (let side = -1; side <= 1; side += 2) {
          for (let i = 0; i <= 46; i++) {
            const u = i / 46;
            const env = Math.pow(Math.sin(Math.PI * u), 1.1);
            let y = 0;
            for (let n = 0; n < flow.length; n++) { const f = flow[n]; y += f[0] * Math.sin(2 * Math.PI * (f[1] * u + f[2] * tt) + f[3]); }
            const x = CX + side * (HALO + u * (REF_W / 2 - HALO));
            const py = CY + sign * AMP * env * y;
            if (i === 0) ctx.moveTo(x, py); else ctx.lineTo(x, py);
          }
        }
      };
      ctx.lineWidth = LW(1);
      ctx.strokeStyle = C.cream;
      ctx.globalAlpha = 0.10; ctx.beginPath(); for (const l of [0.26, 0.42, 0.6]) { trace(1, l); trace(-1, l); } ctx.stroke();
      ctx.globalAlpha = 0.24; ctx.beginPath(); trace(1, 0.12); trace(-1, 0.12); ctx.stroke();
      ctx.globalAlpha = 0.70; ctx.beginPath(); trace(1, 0); ctx.stroke();
      ctx.globalAlpha = 1; ctx.strokeStyle = C.orange; ctx.beginPath(); trace(-1, 0); ctx.stroke();
    }

    // ------------------------------ beat clock
    let stepF;
    if (useExternal) {
      const since = (performance.now() - lastBeatAt) / 1000;
      stepF = extBeats - 1 + Math.min(0.999, since / beatInterval);
    } else {
      stepF = (t - T.full) * tempo / 60;
    }
    const step = Math.floor(stepF), frac = stepF - step;
    const arpOn = t >= T.full && step >= 0;
    const kick = arpOn ? Math.exp(-frac * 2.2) * Math.min(1, frac * 12) : 0;

    // ------------------------------ halo, ports, ticks
    const haloR = HALO * ease(seg(t, T.halo, T.halo + 1.0));
    if (haloR > 0) {
      ctx.globalAlpha = 0.22; ctx.strokeStyle = C.cream; ctx.lineWidth = LW(1);
      ctx.beginPath(); ctx.arc(CX, CY, haloR, 0, Math.PI * 2); ctx.stroke();
    }
    if (live > 0) {
      ctx.globalAlpha = live;
      ctx.fillStyle = C.bg; ctx.strokeStyle = 'rgba(238,234,220,0.6)'; ctx.lineWidth = LW(1);
      ctx.beginPath(); ctx.arc(CX - HALO, CY, 6, 0, Math.PI * 2); ctx.moveTo(CX + HALO + 6, CY); ctx.arc(CX + HALO, CY, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = C.cream;
      ctx.beginPath(); ctx.arc(CX - HALO, CY, 2, 0, Math.PI * 2); ctx.moveTo(CX + HALO + 2, CY); ctx.arc(CX + HALO, CY, 2, 0, Math.PI * 2); ctx.fill();

      const after = 1 + 0.6 * (1 - ease(seg(t, T.roarPeak, T.roarEnd))) * (t >= T.roarPeak ? 1 : 0);
      ctx.globalAlpha = 0.55; ctx.strokeStyle = C.cream; ctx.lineWidth = LW(1.5);
      ctx.beginPath();
      for (let i = 0; i < 96; i++) {
        const ang = i / 96 * Math.PI * 2;
        const side = Math.abs(Math.sin(ang));
        if (side < 0.2) continue;
        const n = Math.abs(Math.sin(i * 1.7 + t * 1.1) * Math.sin(i * 0.53 - t * 0.8));
        const h = live * lv * after * (2 + n * 10 + kick * n * 12) * Math.min(1, (side - 0.2) * 4);
        const c = Math.cos(ang), s = Math.sin(ang);
        ctx.moveTo(CX + c * TICK_IN, CY + s * TICK_IN); ctx.lineTo(CX + c * (TICK_IN + h), CY + s * (TICK_IN + h));
      }
      ctx.stroke();
    }

    // ------------------------------ solid
    const grow = back(seg(t, T.solid, T.solid + 1.1));
    const k = K * grow;
    if (k > 0.5) {
      const a = t * 0.3 + 0.4, b = 0.45 + Math.sin(t * 0.21) * 0.25;
      const P = ICO.map(v => { const r = rot(v, a, b); const f = 4 / (4 - r[2]); return [CX + r[0] * k * f, CY + r[1] * k * f, r[2], f]; });
      ctx.lineWidth = LW(1); ctx.strokeStyle = C.cream;
      ctx.globalAlpha = 0.4; ctx.beginPath();
      for (const [i, j] of EDGES) if (P[i][2] + P[j][2] < -0.05) { ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(P[j][0], P[j][1]); }
      ctx.stroke();
      ctx.globalAlpha = 0.85; ctx.beginPath();
      for (const [i, j] of EDGES) if (P[i][2] + P[j][2] >= -0.05) { ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(P[j][0], P[j][1]); }
      ctx.stroke();

      if (arpOn) {
        const at = n => WALK[((step - n) % WALK.length + WALK.length) % WALK.length];
        const Cn = [0, 1, 2, 3].map(n => P[at(n)]);
        ctx.globalAlpha = 1; ctx.strokeStyle = C.orange; ctx.lineWidth = LW(1.5); ctx.lineCap = 'square';
        ctx.beginPath(); ctx.moveTo(Cn[3][0], Cn[3][1]); for (let n = 2; n >= 0; n--) ctx.lineTo(Cn[n][0], Cn[n][1]); ctx.stroke();
        ctx.lineCap = 'butt';
      }

      ctx.globalAlpha = 1; ctx.fillStyle = C.cream;
      for (const p of P) if (p[2] > -0.2) ctx.fillRect(p[0] - 1.5, p[1] - 1.5, 3, 3);

      if (arpOn) {
        const at = n => WALK[((step - n) % WALK.length + WALK.length) % WALK.length];
        const rad = (c, base) => base * c[3] * c[3] * (c[2] < -0.2 ? 0.6 : 1);
        const swell = 1 + 0.35 * Math.sin(Math.min(1, frac * 2.5) * Math.PI);
        const dots = [[3, 2.6, 0.15], [2, 3.2, 0.32], [1, 4, 0.6], [0, 5 * swell, 1]];
        ctx.fillStyle = C.orange;
        for (const [n, base, op] of dots) { const c = P[at(n)]; ctx.globalAlpha = op; ctx.beginPath(); ctx.arc(c[0], c[1], rad(c, base), 0, Math.PI * 2); ctx.fill(); }
        const c0 = P[at(0)], f0 = c0[3];
        ctx.strokeStyle = C.orange; ctx.lineWidth = LW(1);
        ctx.globalAlpha = Math.pow(1 - frac, 1.6) * 0.9;
        ctx.beginPath(); ctx.arc(c0[0], c0[1], (6 + ease(frac) * 34) * f0, 0, Math.PI * 2); ctx.stroke();
        const f2 = seg(frac, 0.25, 1);
        if (f2 > 0) { ctx.globalAlpha = Math.pow(1 - f2, 1.6) * 0.45; ctx.beginPath(); ctx.arc(c0[0], c0[1], (6 + ease(f2) * 52) * f0, 0, Math.PI * 2); ctx.stroke(); }
      }
    }

    // ------------------------------ hit: shockwave + singularity
    const rp1 = seg(t, T.hit, T.hit + 1.5), rp2 = seg(t, T.hit + 0.15, T.hit + 2.0);
    if (rp1 > 0 && rp1 < 1) { ctx.globalAlpha = (1 - rp1) * 0.8; ctx.strokeStyle = C.cream; ctx.lineWidth = LW(1.5); ctx.beginPath(); ctx.arc(CX, CY, 4 + ease(rp1) * 760, 0, Math.PI * 2); ctx.stroke(); }
    if (rp2 > 0 && rp2 < 1) { ctx.globalAlpha = 1 - rp2; ctx.strokeStyle = C.orange; ctx.lineWidth = LW(1); ctx.beginPath(); ctx.arc(CX, CY, 4 + ease(rp2) * 620, 0, Math.PI * 2); ctx.stroke(); }
    if (t >= T.pullPeak && t < T.hit) {
      const breathe = 0.5 + 0.5 * Math.sin((t - T.silent) * 9);
      const glow = t < T.silent ? 0.5 + 0.5 * seg(t, T.pullPeak, T.silent) : 0.55 + 0.45 * breathe;
      const sz = t < T.hit - 0.2 ? 2 + breathe : 2 + 4 * seg(t, T.hit - 0.2, T.hit);
      ctx.globalAlpha = glow; ctx.fillStyle = '#FFFFFF'; ctx.fillRect(CX - sz / 2, CY - sz / 2, sz, sz);
    }

    // ------------------------------ text (device pixels, crisp)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const titlePx = Math.max(1, Math.round(8 * S));
    drawText(ctx, 'ARPCADE', DW / 2, TITLE_Y * S, titlePx, 2, i => {
      const s = T.title + i * 0.09;
      if (t <= s) return null;
      let hot = t <= s + 0.3;
      if (t > T.shimmer) { const ph = (t - T.shimmer) % 3.5 - i * 0.09; hot = hot || (ph > 0 && ph < 0.3); }
      ctx.globalAlpha = 1;
      return hot ? C.orange : C.cream;
    });
    const blit = (c, y, o) => { if (o <= 0) return; ctx.globalAlpha = o; ctx.drawImage(c, Math.round(DW / 2 - c.width / 2), Math.round(y * S - c.height / 2)); };
    blit(tagCanvas, TAG_Y, ease(seg(t, T.tagline, T.tagline + 0.4)));
    const startO = seg(t, T.start, T.start + 0.2);
    /* the byline shows only where the page itself does not (full screen: the Nova, a controller). On the website, phones and the iPhone app it
       already sits under the handheld, so the title does not say it twice — and PRESS START, bigger, takes the room (Zac 12-15) */
    const pageBy = typeof document !== 'undefined' && !document.body.classList.contains('full');
    blit(startCanvas, pageBy ? (START_Y + BYLINE_Y) / 2 : START_Y, startO * (0.45 + 0.55 * (0.5 + 0.5 * Math.cos(Math.max(0, t - T.start) * Math.PI * 0.9))));
    if (!pageBy) blit(bylineCanvas, BYLINE_Y, ease(seg(t, T.byline, T.byline + 0.4)));

    // ------------------------------ flashes
    let flash = 0;
    if (t >= T.hit) flash = Math.max(flash, (1 - ease(seg(t, T.hit, T.hit + 0.5))) * 0.7);
    if (t >= T.roarPeak) flash = Math.max(flash, (1 - ease(seg(t, T.roarPeak, T.roarPeak + 0.4))) * 0.25);
    if (flash > 0.002) { ctx.globalAlpha = flash; ctx.fillStyle = C.flash; ctx.fillRect(0, 0, DW, DH); }
    ctx.globalAlpha = 1;
  }

  function drawStars(t) {
    // Before the pull-in: nothing. After landing: still 2 px squares.
    if (t < T.pullIn) return;
    if (t >= T.land) {
      ctx.fillStyle = C.cream; ctx.globalAlpha = 0.45;
      const SZ = Math.max(2, 1.4 / S); for (const s of STARS) if (!s.hot) ctx.fillRect(s.x, s.y, SZ, SZ);
      ctx.fillStyle = C.orange; ctx.globalAlpha = 0.8;
      for (const s of STARS) if (s.hot) ctx.fillRect(s.x, s.y, SZ, SZ);
      ctx.globalAlpha = 1;
      return;
    }
    // Streak phases. head/tail are fractions of each star's distance from the centre.
    let alpha, segFor;
    if (t < T.silent) {
      // PULL-IN: streaks slide toward the centre, loudest at 1.2 s, gone by 1.9 s.
      alpha = t < T.pullPeak ? 0.15 + 0.85 * seg(t, T.pullIn, T.pullPeak) : 1 - seg(t, T.pullPeak, T.silent);
      segFor = s => {
        const p = easeIn(seg(t, T.pullIn + s.lag * 0.5, T.silent - 0.05));
        const head = 1.35 * (1 - p);
        const len = 0.05 + 0.5 * Math.sin(Math.PI * p);
        return [head, Math.min(1.6, head + len)];
      };
    } else if (t < T.hit) {
      return;                                   // silence: only the centre point
    } else if (t < T.cruise) {
      // BURST: streaks fly out from the hit.
      alpha = 1;
      segFor = s => { const p = ease(seg(t, T.hit, T.cruise - 0.1 + s.lag * 0.3)); return [p * 0.15, p]; };
    } else if (t < T.dropOut) {
      // CRUISE: long, shimmering hyperspace streaks.
      alpha = 0.9;
      segFor = s => [0.04, 1 + Math.sin(t * 90 + s.x) * 0.02];
    } else {
      // DROP-OUT: streaks shrink into still stars, landing exactly at the roar peak.
      alpha = 0.9;
      segFor = s => { const p = ease(seg(t, T.dropOut + s.lag * 0.25, T.land)); return [0.04 + 0.96 * p, 1]; };
    }
    ctx.lineWidth = LW(1.2); ctx.lineCap = 'square';
    for (const hot of [false, true]) {
      ctx.strokeStyle = hot ? C.orange : C.cream; ctx.globalAlpha = alpha;
      ctx.beginPath();
      for (const s of STARS) {
        if (s.hot !== hot) continue;
        const [a, b] = segFor(s);
        const dx = s.x - CX, dy = s.y - CY;
        ctx.moveTo(CX + dx * a, CY + dy * a); ctx.lineTo(CX + dx * b, CY + dy * b);
      }
      ctx.stroke();
    }
    ctx.lineCap = 'butt'; ctx.globalAlpha = 1;
  }

  /* the title's own blocky lettering as a drawing, for the website's header (Zac 12-15: "I want that ARPCADE text to match. I like the blocky
     one in the game screen") — the same 5 × 5 letters, as squares */
  const blockSVG = (str, color, gap = 2) => { let x = 0, rects = ''; for (const ch of str) { const g = GLYPHS[ch]; if (!g) { x += SPACE_W + gap; continue }
      for (let r = 0; r < 5; r++) for (let c = 0; c < g[r].length; c++) if (g[r][c] === '#') rects += `<rect x="${x + c}" y="${r}" width="1.02" height="1.02"/>`; x += g[0].length + gap }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x - gap} 5" fill="${color}" shape-rendering="crispEdges">${rects}</svg>` };
  return {T, blockSVG, draw(c, w, h, t) { ctx = c; DW = w; DH = h; S = DH / REF_H;
    if (madeFor !== DH) { madeFor = DH; nebula = makeNebula(); tagCanvas = makeTextCanvas('AN ARCADE INSPIRED SYNTHESIZER', 2, C.tagline); bylineCanvas = makeTextCanvas('A BAZOOKA ZAC PRODUCTION', 2, C.byline); startCanvas = makeTextCanvas('PRESS START', 4.5, C.orange) }   // the soft nebula and the small lettering are made once per screen size
    draw(t); ctx.globalAlpha = 1 }};
})();
/* before the first press the screen is black; from then on it is the home screen's own film */
Boot.prototype.draw = function (v, c) { if (c.wait) return; const x = v.ctx; HOME.draw(x, v.cv.width, v.cv.height, c.t); x.setTransform(v.k, 0, 0, v.k, 0, 0); x.lineCap = 'round'; x.lineJoin = 'round' };

/* ───────── THE BLUEPRINT LOOK: a black field with room to breathe, hairlines, a few flat shapes, one orange. Nothing is shaded,
   nothing is textured; what moves is a part of the machine, and every part is the music. ───────── */
const BP = {ink: [240, 236, 228], g1: [168, 162, 154], g2: [104, 99, 94], g3: [60, 56, 53], g4: [36, 33, 31], or: [251, 87, 1]};
/* ───────── BASS · ORBIT: an orrery. The planet's ring is the step sequencer — a mark for every step, a pin standing on each
   step that plays (its height is the note), and a moon riding the ring exactly where the music is. Every orbit starts on the centre line at the left
   and reaches the centre line at the right half-way through, so the orbits stack in line with each other. Each extra rhythm adds its
   own orbit and moon; the planet's phase grows from a thin crescent to full as the complexity rises. ───────── */
const ORB = {cx: W / 2, cy: 114, R: 30, tilt: .32, rings: [76, 102, 128]};
function Saturn() { this.stars = []; for (let k = 0; k < 16; k++) { const x = 6 + hash(k, 71) * 150, y = 26 + hash(k, 72) * 176; if (Math.hypot(x - ORB.cx, (y - ORB.cy) * 2) > 60 && Math.abs(y - ORB.cy) > 8 && !(y < 44 && x < 100)) this.stars.push([x, y], [W - x, y]) }   // mirrored pairs (symmetry everywhere), clear of the centre line's labels and the corner readings
  this.rip = []; this.flash = 0 }
/* WAH, refined (2.25.1, Zac 12-15: "the whole planet pulsing on WAH is cheesy. I want that pulsing on some of the moons"): instead of the whole
   picture, a few elements breathe with the wah's own sweep — BASS the moons, BEDS the sun's fine rings, LEAD the hot corners of the solid */
const wahPulse = c => { const w = (c.fx && c.fx.wah) || 0; return w > .02 ? w * (.5 + .5 * Math.sin((c.t || 0) * Math.PI * (c.beat || 2))) : 0 };
/* the smooth layer's colours (the same palette as everywhere else) */
const C = {ink: '#f0ece4', g1: '#a8a29a', g2: '#68635e', g3: '#3c3835', g4: '#242120', or: '#fb5701', blk: '#080707', fill: '#e6e2da', emb: '#782c0e', cream: '#ece2c4', red: '#d6261e', hot: '#fff0d2', edge: '#ff8828'};
Saturn.prototype.draw = function (g, c) {
  const v = c.vx; if (!v) return; const x = v.ctx, t = c.t, I = c.I, PI = Math.PI, {cx, cy, R, tilt, rings} = ORB, SC = 141;
  const lanes = c.lanes && c.lanes.length ? c.lanes : [{n: 16, hits: []}], h0 = c.hits[0];
  if (h0.fresh) { this.rip.push({t0: t, v: h0.vel}); this.flash = 1 } this.flash *= Math.pow(.86, c.steps || 1); this.rip = this.rip.filter(q => t - q.t0 < .7).slice(-3);
  // ── the chart it is all drawn on: stars as plus marks, the graticule of the orbital plane, a scale ring lettered by step, the axes, crop marks ──
  { const p = v.pen(C.g3); p.beginPath(); for (const s of this.stars) { p.moveTo(s[0] - 1.3, s[1]); p.lineTo(s[0] + 1.3, s[1]); p.moveTo(s[0], s[1] - 1.3); p.lineTo(s[0], s[1] + 1.3) } p.stroke() }
  /* THE HARMONIC MOONS. The plane is ruled with evenly spaced orbits — more of them as the level climbs (Zac 12-16: stripped back a bit — 4·7·10·10·13·16·16·19, was 4…25; always 3k+1 so the sequencer rings stay on the grid), the three sequencer rings always among them —
     and each orbit carries one moon and its twin on the far side. The outermost moon goes round once in eight bars, the next one in twice, the next
     three times… the innermost fastest, as real moons do. Strings join neighbours. From that one rule the strings wind into spirals and open into
     stars, every bar line lands on a symmetric figure, and every eighth bar all of them lie along the centre line. */
  const bars = c.bars || 0, HN = 3 * Math.ceil(.7 * Math.max(1, Math.min(8, c.cx))) + 1, hr = this.hr || (this.hr = new Float32Array(26).fill(R + 6)), hm = this.hm || (this.hm = new Float32Array(78)), ez = Math.min(1, .14 * (c.steps || 1));
  for (let i = 0; i < 25; i++) { if (i < HN) { hr[i] += (128 - i * 78 / (HN - 1) - hr[i]) * ez; const a = PI - (i + 1) * TAU * bars / 8; hm[i * 3] = Math.cos(a) * hr[i]; hm[i * 3 + 1] = Math.sin(a) * hr[i] * tilt; hm[i * 3 + 2] = Math.sin(a) } else hr[i] = R + 6 }   // a new orbit opens out from the planet
  { const p = v.pen(C.g4); p.beginPath(); for (let i = 0; i < HN; i++) { p.moveTo(cx + hr[i], cy); p.ellipse(cx, cy, hr[i], hr[i] * tilt, 0, 0, TAU) } p.stroke() }
  { const p = v.pen(C.g4); p.setLineDash([.7, 2.6]); p.beginPath();
    p.moveTo(cx, cy - 78); p.lineTo(cx, cy - R - 5); p.moveTo(cx, cy + R + 5); p.lineTo(cx, cy + 78); p.stroke(); p.setLineDash([]) }
  /* THE OUTERMOST RING IS THE SOUND (Build 53; Build 61, Zac 12-17: "The sound wave pattern surrounding our geometric lead artwork is amazing. It's much
     more explosive and reactive and liquid. I want ours on the Saturn ring to be more like that"): the LEAD world's living wave, laid on the orbit — the
     chord's own wave (each note's whole-number ratio wrapped round one turn, the waves added), sliding round with the bar and meeting again at step 1
     on every bar line; it swells with the loudness, flashes white on the bar, and every note that plays throws a ripple out of the ring where the moon is */
  { const pcs = c.pcs || [0, 4, 7], ck = pcs.join(','); if (ck !== this.sck) { this.sck = ck; this.swn = chordWaves(pcs); this.sFade = 0 }   // a new chord: the ring closes flat and opens into the new shape
    const wn = this.swn; this.sFade = Math.min(1, (this.sFade || 0) + Math.min(1, .12 * (c.steps || 1)));
    this.senv = (this.senv || 0) + (Math.min(1, ((c.m && c.m.rms) || 0) * 2) - (this.senv || 0)) * .1;
    if (c.barFresh) this.sfl = 1; this.sfl = (this.sfl || 0) * Math.pow(.9, c.steps || 1);
    const n0 = lanes[0].n, aNow = c.stepF >= 0 ? PI - (c.stepF % n0) / n0 * TAU : PI, rip = (this.srip || []).filter(q => t - q.t0 < .7);
    c.hits.forEach(h => { if (h.fresh) rip.push({a: aNow, v: Math.min(1, .55 + (h.vel || .8) * .5), t0: t}) }); this.srip = rip.slice(-8);
    const bars = c.bars || 0, A = wn.length < 2 ? 0 : (3 + 11 * this.senv) * this.sFade / wn.length, M = 420, p = v.pen(this.sfl > .5 ? C.ink : this.senv > .03 ? C.g1 : C.g2, this.sfl > .5 ? 1.2 : 1); p.beginPath();
    for (let m = 0; m <= M; m++) { const u = m / M * TAU, a = PI - u; let w = 0; for (let i = 0; i < wn.length; i++) w += Math.cos(wn[i] * u - i * TAU * bars);
      let bump = 0; for (const q of this.srip) { let d = a - q.a; d = Math.atan2(Math.sin(d), Math.cos(d)); const age = t - q.t0; bump += q.v * (1 - age / .7) * 7 * Math.exp(-d * d / .03) * Math.cos(d * 30 - age * 20) }
      const dr = A * w + bump, X = cx + Math.cos(a) * (SC + dr), Y = cy + Math.sin(a) * (SC * tilt + dr * .55); if (m) p.lineTo(X, Y); else p.moveTo(X, Y) }
    p.closePath(); p.stroke() }
  { const n0 = lanes[0].n, NT = n0 * 4, p = v.pen(C.g2); p.beginPath(); for (let k = 0; k < NT; k++) { const a = PI - k / NT * TAU, l = k % 4 ? 2.4 : 5; p.moveTo(cx + Math.cos(a) * SC, cy + Math.sin(a) * SC * tilt); p.lineTo(cx + Math.cos(a) * (SC + l), cy + Math.sin(a) * (SC + l) * tilt) } p.stroke();
    for (let q = 0; q <= 4; q++) { const st = q * n0 / 8, a = PI - q / 8 * TAU; if (st % 1 === 0) v.num(String(st + 1), cx + Math.cos(a) * (SC + 11), cy + Math.sin(a) * (SC + 11) * tilt - 1.6, 3.4, C.g2, 'c') } }   // the scale is ruled for the groove's own bar: 16 steps read 1 · 3 · 5 · 7 · 9 from the left end round the front to the right, 12 read 1 · 4 · 7, 14 read 1 · 8
  { const p = v.pen(C.g2); p.beginPath(); for (const [px, py, dx, dy] of [[8, 24, 1, 1], [W - 8, 24, -1, 1], [8, 206, 1, -1], [W - 8, 206, -1, -1]]) { p.moveTo(px + dx * 7, py); p.lineTo(px, py); p.lineTo(px, py + dy * 7) } p.stroke() }
  // ── the far half of every orbit, then the planet over it ──
  const pn = Math.max(2, c.poolN || 6), mem = (c.stepMem || [])[0] || [], at = (s, n) => PI - s / n * TAU, pos0 = c.stepF >= 0 ? (c.stepF % lanes[0].n) / lanes[0].n : 0, am0 = PI - pos0 * TAU, amp = 3 * this.flash;
  /* the sequencer ring carries the sound: a short ripple travels with the moon each time a note plays, and the rest of the ring stays a clean line */
  const ring = (rx, a0, a1, col, w, wave) => { if (!wave || amp < .08) { v.ell(cx, cy, rx, rx * tilt, col, w, a0, a1); return } const p = v.pen(col, w); p.beginPath();
    for (let q = 0; q <= 90; q++) { const a = a0 + (a1 - a0) * q / 90; let d = a - am0; d = Math.atan2(Math.sin(d), Math.cos(d)); const r = rx + amp * Math.exp(-d * d / .09) * Math.sin(d * 24 - t * 28), X = cx + Math.cos(a) * r, Y = cy + Math.sin(a) * r * tilt; if (q) p.lineTo(X, Y); else p.moveTo(X, Y) } p.stroke() };
  lanes.forEach((ln, li) => { if (li < 3) ring(rings[li], PI, TAU, li ? C.g3 : C.g2, 1, li === 0) });
  /* the strings: between beats the moons are free points. As a bar line comes they fall into arms — eight, four, two, then one — and a string joins the
     moons of each arm: curved like a pinwheel just before the bar line, dead straight on it, gone just after. */
  { const dA = TAU * bars / 8; let bm = 0, bw = 0; for (const m of [1, 2, 4, 8]) { if (m * 2 >= HN) break; let d = (m * dA) % TAU; if (d > PI) d -= TAU; const w = 1 - Math.abs(d) / .6; if (w > bw) { bw = w; bm = m } }
    if (bm) { x.globalAlpha = Math.min(1, bw * 1.6); for (const side of [-1, 1]) { const p = v.pen(side > 0 ? C.g1 : C.g2); p.beginPath();
        for (let i = 0; i + bm < HN; i++) { p.moveTo(cx + side * hm[i * 3], cy + side * hm[i * 3 + 1]); p.lineTo(cx + side * hm[(i + bm) * 3], cy + side * hm[(i + bm) * 3 + 1]) } p.stroke() } x.globalAlpha = 1 } }
  for (const q of this.rip) { const a = (t - q.t0) / .7, rr = R + 4 + a * 40; x.globalAlpha = Math.max(0, (1 - a) * q.v); v.ell(cx, cy, rr, rr * tilt, C.g1); x.globalAlpha = 1 }   // each bass note sends one ring out across the plane
  /* The step marks, pins and moons of every orbit, and the harmonic moons, are drawn in two passes: those on the far side of the plane before the
     planet, those on the near side after it. So it is the planet itself that hides a moon — it slides behind the limb and out the other side —
     and nothing is ever switched off and on. */
  const dB = Math.max(0, Math.min(.03, (bars - (this.pb === undefined ? bars : this.pb)) * 2)); this.pb = bars;
  const marks = far => lanes.forEach((ln, li) => { if (li > 2) return; const rx = rings[li], ry = rx * tilt, n = ln.n, now = c.stepNow >= 0 ? c.stepNow % n : -1;
    for (let s = 0; s < n; s++) { const a = at(s, n); if ((Math.sin(a) < 0) !== far) continue; const px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry;
      if (!ln.hits[s]) { v.disc(px, py, .55, li ? C.g3 : C.g2); continue }
      const col = s === now ? C.or : li ? C.g1 : C.ink;
      if (li === 0) { const m = mem[s], ht = m ? 5 + Math.min(1, m.idx / (pn - 1)) * 24 : 5, pc = s === now ? C.or : m && t - m.t < 2.5 ? C.ink : C.g2; v.line(px, py, px, py - ht, pc); v.line(px - 1.6, py - ht, px + 1.6, py - ht, pc) }   // a pin per step that plays: its height is the note it last played
      v.line(cx + Math.cos(a) * (rx - 3), cy + Math.sin(a) * (rx - 3) * tilt, cx + Math.cos(a) * (rx + 3), cy + Math.sin(a) * (rx + 3) * tilt, col, 1.5) }   // the notch the moon passes as the note sounds
    const pos = c.stepF >= 0 ? (c.stepF % n) / n : 0, a = at(pos * n, n); if ((Math.sin(a) < 0) !== far) return;   // the moon is the playhead of its own orbit
    const mx = cx + Math.cos(a) * rx, my = cy + Math.sin(a) * ry; v.disc(mx, my, 4, '#000'); v.disc(mx, my, li ? 1.9 : 2.5, li ? C.ink : C.or); v.ell(mx, my, 4.2, 4.2, li ? C.g2 : C.or); });
  /* each harmonic moon trails a hairline over the arc it has just travelled: a slow moon is a point, a quick one a fine comet. Without that the
     quick inner moons would flicker from place to place instead of gliding. */
  const moons = far => { for (const side of [-1, 1]) { const mine = i => (side * hm[i * 3 + 2] < 0) === far;
      if (dB > .0005) { const p = v.pen(side > 0 ? C.g1 : C.g2); p.beginPath(); for (let i = 0; i < HN; i++) if (mine(i)) { const a = PI - (i + 1) * TAU * bars / 8 + (side < 0 ? PI : 0); p.moveTo(cx + side * hm[i * 3], cy + side * hm[i * 3 + 1]); p.ellipse(cx, cy, hr[i], hr[i] * tilt, 0, a, a + (i + 1) * TAU * dB / 8) } p.stroke() }
      const p = v.pen(side > 0 ? C.ink : C.g1); x.lineWidth = (side > 0 ? 2.5 : 1.8) * (1 + 1.6 * wahPulse(c)); p.beginPath(); for (let i = 0; i < HN; i++) if (mine(i)) { const px = cx + side * hm[i * 3], py = cy + side * hm[i * 3 + 1]; p.moveTo(px, py); p.lineTo(px + .01, py) } p.stroke() } };
  marks(true); moons(true);
  // ── the planet: the night side hatched like an engraving, the lit side one solid shape whose phase is the complexity ──
  const th = (150 - 132 * Math.max(0, Math.min(1, I * 1.05))) * PI / 180, cth = Math.cos(th), spin = bars * PI / 2;
  const lit = () => { x.beginPath(); x.arc(cx, cy, R, -PI / 2, PI / 2); x.ellipse(cx, cy, Math.max(.01, R * Math.abs(cth)), R, 0, PI / 2, PI * 1.5, cth < 0) }, globe = col => { const p = v.pen(col); p.beginPath();
    for (const k of [-.62, -.31, 0, .31, .62]) { const wk = R * Math.sqrt(1 - k * k), y = cy + k * R * .94; p.moveTo(cx - wk, y); p.quadraticCurveTo(cx, y + R * .2, cx + wk, y) }   // lines of latitude, bowed because we look down on it a little
    for (const off of [0, PI / 2, PI, PI * 1.5]) { const sl = Math.sin(spin + off); if (Math.cos(spin + off) < 0) continue; p.moveTo(cx, cy - R); p.ellipse(cx, cy, Math.max(.01, R * Math.abs(sl)), R, 0, -PI / 2, PI / 2, sl < 0) } p.stroke() };   // meridians turning with the tempo
  v.disc(cx, cy, R, '#000'); x.save(); x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.clip();
  { const p = v.pen(C.g4); p.beginPath(); for (let y = cy - R; y <= cy + R; y += 1.5) { p.moveTo(cx - R, y); p.lineTo(cx + R, y) } p.stroke() } globe(C.g3);
  lit(); x.fillStyle = C.fill; x.fill(); x.save(); lit(); x.clip(); globe(C.blk); x.restore(); x.restore();
  v.ell(cx, cy, R, R, this.flash > .3 ? C.ink : C.g1, 1.2);
  // ── the near half of every orbit, then everything that is on the near side ──
  lanes.forEach((ln, li) => { if (li > 2) return; ring(rings[li], 0, PI, li ? C.g3 : C.g1, 1, li === 0); v.num(String(ln.n), cx + rings[li] + 5, cy - 4.4, 3, C.g3) });
  marks(false); moons(false);
};

/* ───────── PADS · TIDE: the sun lifts out of a sea of hairline swells while a great flock wheels around it.
   The flock is the music. Every note runs through the birds as a wave of wingbeats (low notes at one end of the flock, high
   notes at the other); the way the arp travels turns the flock; a new chord, direction or level scatters them, and they
   settle into a new figure. Light tells the rest: complexity is the time of day. ───────── */
const NB = 96, FLOCK_BARS = 4;   // FLOCK_BARS: how many bars the quickest voice takes to circle the sun once (Zac 12-15: one bar was too fast). Whole numbers keep the bar-line symmetry; fours keep it on the phrase.
function Ocean() {
  this.x = new Float32Array(NB); this.y = new Float32Array(NB); this.vx = new Float32Array(NB); this.vy = new Float32Array(NB);
  this.ph = new Float32Array(NB); this.lit = new Float32Array(NB); this.j1 = new Float32Array(NB); this.j2 = new Float32Array(NB); this.sz = new Uint8Array(NB);
  this.stars = []; for (let k = 0; k < 16; k++) { const x = 6 + hash(k, 91) * 88, y = 46 + hash(k, 92) * 56; this.stars.push([x, y], [W - x, y]) }   // mirrored pairs in the open sky either side of the sun, clear of the corner readings
  for (let i = 0; i < NB; i++) { this.j1[i] = hash(i, 61) * 2 - 1; this.j2[i] = hash(i, 62) * 2 - 1; this.ph[i] = hash(i >> 1, 63) * TAU; const q = hash(i, 64); this.sz[i] = q < .5 ? 0 : q < .86 ? 1 : 2;
    this.x[i] = hash(i, 65) < .5 ? -30 - hash(i, 66) * 80 : 670 + hash(i, 66) * 80; this.y[i] = 60 + hash(i, 67) * 160 }
  this.order = [...Array(NB).keys()].sort((a, b) => this.sz[a >> 1] - this.sz[b >> 1]);   // far birds first, near birds on top
  this.lines = []; this.lastStep = -1; this.hits = []; this.disorder = 0; this.key = ''; this.zz = new Float32Array(NB);
}
Ocean.prototype.draw = function (g, c) {
  const v = c.vx; if (!v) return; const x = v.ctx, t = c.t, I = c.I, PI = Math.PI, hz = 150, sx = W / 2, sR = 40, dawn = Math.max(0, Math.min(1, I * 1.1)), sy = hz + 28 - dawn * 80, st = c.steps || 1, sn = G.fsin;
  const X = sx * 2, Y = sy * 2, R = sR * 2, HZ = hz * 2, R2 = R * R, hit0 = c.hits[0], pulse = hit0.h || 0;
  { const p = v.pen(C.g3); p.beginPath(); for (const [px, py] of this.stars) { p.moveTo(px - 1, py); p.lineTo(px + 1, py); p.moveTo(px, py - 1); p.lineTo(px, py + 1) } p.stroke() }
  // ── the horizon is a ruler, measured out from under the sun to both sides (drawn first: the sun's instrument stands in front of it) ──
  { const p = v.pen(C.g2); p.beginPath(); for (let d = 4; d <= 160; d += 4) { const l = d % 40 === 0 ? 5 : d % 20 === 0 ? 3 : 1.5; p.moveTo(sx + d, hz); p.lineTo(sx + d, hz - l); p.moveTo(sx - d, hz); p.lineTo(sx - d, hz - l) } p.stroke();
    for (let d = 40; d <= 120; d += 40) { v.num(String(d / 10), sx + d, hz - 11, 3.2, C.g3, 'c'); v.num(String(d / 10), sx - d, hz - 11, 3.2, C.g3, 'c') } }
  // ── the sun: one solid orange disc climbing out of the sea, inside a fine ring that answers each note and a scale of altitude ──
  x.save(); x.beginPath(); x.rect(0, 0, W, hz); x.clip();
  const wp = wahPulse(c); v.disc(sx, sy, sR + 19, '#000'); v.disc(sx, sy, sR, C.or); v.ell(sx, sy, sR + 5 + 3 * wp, sR + 5 + 3 * wp, pulse > .45 || wp > .5 ? C.ink : C.g2); v.ell(sx, sy, sR + 10 + 5 * wp, sR + 10 + 5 * wp, C.g4);
  /* the ring of ticks is a CLOCK (Zac 12-15: "flowing, circling around like a clock, and bouncing with the beat"): it turns once every four bars, an
     (the orange hand is gone, Build 53) and on every beat it kicks outward and the long ticks stretch, then settle — a note kicks it harder */
  { const bars = c.bars || 0, spin = bars * TAU / 4, ph = c.phase || 0, bnc = Math.exp(-ph * 7) * (.6 + .8 * Math.min(1, pulse)), R0 = sR + 10 + 1.6 * bnc;
    const p = v.pen(C.g2); p.beginPath(); for (let k = 0; k < 72; k++) { const a = k / 72 * TAU + spin, l = k % 6 ? 1.6 : 4 + 3 * bnc; p.moveTo(sx + Math.cos(a) * R0, sy + Math.sin(a) * R0); p.lineTo(sx + Math.cos(a) * (R0 + l), sy + Math.sin(a) * (R0 + l)) } p.stroke();
  }   // (Build 53, Zac 12-16: "I dont like the one orange dial rotating around our PADS sun" — the hand is gone; the ring still turns and bounces)
  x.restore();
  { const p = v.pen(C.g4); p.setLineDash([1.4, 3]); p.beginPath(); p.moveTo(sx, 26); p.lineTo(sx, Math.max(26, sy - sR - 16)); p.stroke(); p.setLineDash([]) }
  v.line(0, hz, W, hz, C.g1);
  // ── the sea is the rhythm: every step sends one ridge out from the horizon toward us, sixteen deep, so a whole bar lies on the water. A step that
  //    plays raises a pair of mirrored crests (low notes near the middle, high notes wide); a rest runs calm. Each nearer ridge hides what is behind it ──
  const sd = c.stepDur || .134, pn = Math.max(2, c.poolN || 6), ROWS = 16;
  /* the sea is always whole: coming back to this world after a while (or seeing it for the first time) it is already ruled with a bar's worth of calm ridges */
  if (this.lines.length && t - this.lines[this.lines.length - 1].born > sd * 3) this.lines.length = 0;
  if (!this.lines.length) for (let q = ROWS; q > 0; q -= (c.stepNow >= 0 ? 1 : 2)) this.lines.push({born: t - q * sd, bumps: [], seed: (this.lineN = (this.lineN || 0) + 1) * 2.13});
  if (c.stepNow >= 0) { if (c.stepNow !== this.lastStep) { const jump = this.lastStep < 0 || c.stepNow < this.lastStep ? 1 : Math.min(4, c.stepNow - this.lastStep);
      for (let q = jump - 1; q >= 0; q--) this.lines.push({born: t - q * sd, bumps: [], seed: (this.lineN = (this.lineN || 0) + 1) * 2.13}); this.lastStep = c.stepNow } }
  else { this.lastStep = -1; if (!this.lines.length || t - this.lines[this.lines.length - 1].born >= sd * 2) this.lines.push({born: t, bumps: [], seed: (this.lineN = (this.lineN || 0) + 1) * 2.13}) }   // stopped: calm ridges keep rolling in at the tempo
  c.hits.forEach((h, li) => { if (h.fresh && this.lines.length) this.lines[this.lines.length - 1].bumps.push({u: li === 0 ? Math.min(1, h.idx / (pn - 1)) : 1.25, v: h.vel * (li ? .6 : 1)}) });
  while (this.lines.length && (t - this.lines[0].born) / sd >= ROWS + 1) this.lines.shift();
  /* the sun's light on the water grows with every level the sun climbs: a sliver at first light; at 8 the whole sea burns orange, only its very
     edges black and white — and the swells grow with it, small at 1, big enough at 8 to fill the sea (Zac 12-15) */
  const glint = this.glint = (this.glint === undefined ? 14 : this.glint) + (14 + 134 * Math.pow(Math.max(0, Math.min(1, (c.cx - 1) / 7)), 1.25) - (this.glint === undefined ? 14 : this.glint)) * Math.min(1, .07 * st), KX = Math.max(0, Math.min(1, c.I || 0)), ys = this.ys || (this.ys = new Float32Array(161)), swell = .5 + Math.min(1, c.m.rms * 1.6);
  x.save(); x.beginPath(); x.rect(0, 0, W, 209.5); x.clip();   // the sea ends where the bottom strip begins (the layout law)
  for (let li = this.lines.length - 1; li >= 0; li--) { const ln = this.lines[li], a = (t - ln.born) / sd, z = a / ROWS, y0 = hz + 2 + .9 * a + .165 * a * a; if (y0 > 214) continue;
    const gap = 1 + .4 * a, half = Math.min(glint, sR * .9 + glint * KX * KX) * (1 - z) + glint * z, B = ln.bumps, wide = .3 + .7 * z, sig = 5 + 12 * z, tex = (.2 + 1.7 * z) * swell * (.6 + 1.6 * KX), big = .6 + 2.4 * Math.pow(KX, 1.5), sd1 = ln.seed, hot = B.length && a < 1.2, col = hot ? C.ink : a < 4 ? C.g3 : a < 10 ? C.g2 : C.g1;
    for (let q = 0; q <= 160; q++) { const px = q * 2; let up = tex * Math.max(0, sn(px * .09 + sd1) * sn(px * .023 + sd1 * 1.7));   // a little living water on every ridge
      for (let k = 0; k < B.length; k++) { const d = (10 + B[k].u * 104) * wide, h = Math.min(gap * (2.2 + 6 * KX * KX), B[k].v * (2 + 9 * z) * big), e1 = (px - sx - d) / sig, e2 = (px - sx + d) / sig; up += h * (Math.exp(-e1 * e1) + Math.exp(-e2 * e2)) } ys[q] = y0 - up }
    const trace = () => { x.beginPath(); x.moveTo(0, ys[0]); for (let q = 1; q <= 160; q++) x.lineTo(q * 2, ys[q]) };
    trace(); x.lineTo(W, y0 + gap * 5 + 8); x.lineTo(0, y0 + gap * 5 + 8); x.closePath(); x.fillStyle = '#000'; x.fill();
    v.pen(col); trace(); x.stroke();
    if (half > 1.5) { x.save(); x.beginPath(); x.rect(sx - half, hz, half * 2, H - hz); x.clip(); v.pen(C.or, 1.3); trace(); x.stroke(); x.restore() } }   // where a ridge passes under the sun it carries the sun's light
  x.restore();
  x.save(); x.beginPath(); x.rect(0, hz + .5, W, 209 - hz); x.clip(); { const p = v.pen(C.g3); p.setLineDash([1.6, 2.4]); p.beginPath(); p.arc(sx, sy, sR, 0, TAU); p.stroke(); p.setLineDash([]) } x.restore();   // the part of the sun still under the sea, dashed as a drawing shows what is hidden
  /* THE FLOCK, IN VOICES. Each pair of birds belongs to one of up to twelve voices. The quickest voice circles the sun once in four bars, and
     the others at whole-number fractions of that, so the flock drifts and braids like a slow murmuration; every bird has a mirror twin across the
     sun, so it is symmetric at every moment, and on each four-bar phrase it gathers into arms. A new chord, direction or tier throws it wide
     before it gathers again. */
  const n = Math.round(28 + I * 68) & ~1, K = Math.min(12, 3 + c.cx + (c.cx > 4 ? c.cx - 4 : 0)), bars = c.bars || 0, Yc = Math.min(Y, HZ - 100), RB = R + 34, rows = Math.ceil(n / 2 / K), key = c.slot + ':' + c.dir + ':' + c.tier;
  const squash = Math.min(.52, (HZ - 18 - Yc) / (RB * 2.26));   // the flock's ring is tilted just enough that the whole of it stays in the sky
  if (key !== this.key) { if (this.key !== '') this.disorder = 1; this.key = key }
  this.disorder = Math.max(0, this.disorder - .014 * st);
  c.hits.forEach((h, li) => { if (h.fresh) this.hits.push({u: li === 0 ? Math.min(1, h.idx / (pn - 1)) : li === 1 ? 1 : 0, t0: t, v: h.vel * (li ? .6 : 1)}) });   // each note lights the voice at its own pitch: low notes the slow inner voices, high notes the fast outer ones
  this.hits = this.hits.filter(q => t - q.t0 < .45).slice(-10);
  for (let i = 0; i < NB; i++) { let tx, ty, tz = 1;
    if (i < n) { const p = i >> 1, side = i & 1 ? -1 : 1, vv = p % K, jr = (p / K) | 0, ang = TAU * (vv + 1) * bars / (K * FLOCK_BARS) + jr * .09, rad = RB * (.95 + (jr + vv / K) * (1.25 / rows)) * (1 + c.m.rms * .05) + this.disorder * (20 + 30 * (this.j1[p] * .5 + .5));
      tx = X + side * (Math.cos(ang) * rad * 1.22 + sn(t * 1.3 + p * 2.1) * 3); ty = Yc + Math.sin(ang) * rad * squash + sn(t * 1.7 + p * 1.3) * 2.4 + this.disorder * this.j2[p] * 18; tz = Math.sin(ang) }
    else { tx = this.j1[i] < 0 ? -90 : 730; ty = 90 + this.j2[i] * 60 }   // not needed at this level: off beyond the edge of the sky
    if (ty > HZ - 12) ty = HZ - 12; if (ty < 48) ty = 48;
    const f = Math.min(1, .3 * st), bx = this.x[i] + (tx - this.x[i]) * f, by = this.y[i] + (ty - this.y[i]) * f;   // a bird follows its place with a little lag: that lag is what makes it look alive
    this.vx[i] = bx - this.x[i]; this.vy[i] = by - this.y[i]; this.x[i] = bx; this.y[i] = by;
    let lit = this.lit[i] * (1 - .13 * st); if (i < n) { const u = ((i >> 1) % K) / Math.max(1, K - 1); for (const q of this.hits) { const du = Math.abs(u - q.u), w = Math.exp(-du * du / .006) * q.v; if (w > .08 && t - q.t0 < .07 * st) lit = Math.max(lit, w) } }
    this.lit[i] = lit; this.ph[i] += (.14 + Math.min(.2, Math.hypot(this.vx[i], this.vy[i]) * .03) + lit * .32 + c.m.rms * .06) * st; this.zz[i] = tz;
    if (i & 1) this.ph[i] = this.ph[i - 1] }   // mirror twins beat their wings together: the flock is symmetric in every frame, not only in its places
  // each bird is two fine curved strokes; against the sun it is a black cut-out, on its note it turns white there and orange in the open sky
  const batch = this.batch || (this.batch = {ink: [], g1: [], or: [], blk: []}); for (const k in batch) batch[k].length = 0;
  for (const i of this.order) { const bx = this.x[i], by = this.y[i]; if (bx < -10 || bx > 650 || by < 44 || by > HZ - 4) continue;
    const sz = this.sz[i >> 1], fx = bx - X, fy = by - Y, d2 = fx * fx + fy * fy, back = this.zz[i] < -.15; if (back && d2 < R2) continue;   // gone behind the sun
    const lit = this.lit[i], s = [2.3, 3.7, 5.3][this.sz[i >> 1]], glide = lit < .2 && this.vy[i] > 1.2, f = glide ? -s * .1 : Math.sin(this.ph[i]) * s * .6, bank = Math.max(-.5, Math.min(.5, this.vx[i] * .14)), over = d2 < R2;
    batch[over ? (lit > .3 ? 'ink' : 'blk') : lit > .3 ? 'or' : (back || sz === 0) ? 'g1' : 'ink'].push(bx / 2, by / 2, s, f, bank) }
  for (const k in batch) { const b = batch[k]; if (!b.length) continue; const p = v.pen(C[k], k === 'blk' ? 1.7 : 1.15); p.beginPath();
    for (let q = 0; q < b.length; q += 5) { const ax = b[q], ay = b[q + 1], s = b[q + 2], f = b[q + 3], tl = b[q + 4] * s * .5; p.moveTo(ax - s, ay - f + tl); p.quadraticCurveTo(ax - s * .45, ay - f * .25 - s * .3, ax, ay); p.quadraticCurveTo(ax + s * .45, ay - f * .25 - s * .3, ax + s, ay - f - tl) } p.stroke() }
};

/* ───────── LEAD · GEOMETRY: an orange solid turning inside a ring that carries the chord; the chord's own wave drawn round it ───────── */
const PHI = (1 + Math.sqrt(5)) / 2, IP = 1 / PHI;
/* a solid from its corners: every pair at the shortest distance is an edge */
function solid(verts) {
  const r = Math.max(...verts.map(v => Math.hypot(...v))), V = verts.map(v => v.map(c => c / r)), E = []; let dm = 9;
  const dist = (a, b) => Math.hypot(V[a][0] - V[b][0], V[a][1] - V[b][1], V[a][2] - V[b][2]);
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) dm = Math.min(dm, dist(i, j));
  for (let i = 0; i < V.length; i++) for (let j = i + 1; j < V.length; j++) if (dist(i, j) < dm * 1.01) E.push([i, j]);
  return {V, E};
}
const cyc = v => [v, [v[2], v[0], v[1]], [v[1], v[2], v[0]]];   // the three cyclic turns of a corner
const signs = v => { let o = [[]]; for (const c of v) o = c === 0 ? o.map(x => [...x, 0]) : o.flatMap(x => [[...x, c], [...x, -c]]); return o };
const ICO_V = cyc([0, 1, PHI]).flatMap(signs), DOD_V = signs([1, 1, 1]).concat(cyc([0, PHI, IP]).flatMap(signs));
const TETRA = solid([[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]), CUBE = solid(signs([1, 1, 1])), OCTA = solid(cyc([1, 0, 0]).flatMap(signs));
const DODECA = solid(DOD_V), ICOSA = solid(ICO_V);
const TRIACON = solid(ICO_V.concat(DOD_V));   // 30 diamonds: the icosahedron and the dodecahedron joined into one
const ICOSIDO = solid(ICOSA.E.map(([a, b]) => [0, 1, 2].map(k => ICO_V[a][k] + ICO_V[b][k])));   // 32 faces: triangles and pentagons
const RHOMBI = solid([[1, 1, PHI ** 3], [PHI * PHI, PHI, 2 * PHI], [2 + PHI, 0, PHI * PHI]].flatMap(cyc).flatMap(signs));   // 62 faces: the full jewel
/* every complexity step adds sides: 4 → 6 → 8 → 12 → 20 → 30 → 32 → 62 faces. One clean solid at a time, never a tangle. */
const SOLIDS = [TETRA, CUBE, OCTA, DODECA, ICOSA, TRIACON, ICOSIDO, RHOMBI], SOLID_SCALE = [1, .86, 1, 1, 1, 1, 1, 1];
/* the just ratio of each interval above the root, by semitones */
const INTERVAL = {0: [1, 1], 1: [16, 15], 2: [9, 8], 3: [6, 5], 4: [5, 4], 5: [4, 3], 6: [7, 5], 7: [3, 2], 8: [8, 5], 9: [5, 3], 10: [7, 4], 11: [15, 8]};
/* a chord (pitch classes above its root) as whole numbers of waves per turn: 0 4 7 → 4 5 6. Chords whose true numbers would be too fine to draw
   are rounded to the nearest whole waves on a root of eight. */
function chordWaves(pcs) { const set = [...new Set([0, ...pcs.map(k => ((k % 12) + 12) % 12)])].sort((a, b) => a - b), gcd = (a, b) => b ? gcd(b, a % b) : a;
  const rat = set.map(k => (k === 10 && !set.includes(4) ? [9, 5] : INTERVAL[k])), L = rat.reduce((l, r) => l * r[1] / gcd(l, r[1]), 1);
  const out = L * rat[rat.length - 1][0] / rat[rat.length - 1][1] <= 40 ? rat.map(r => r[0] * L / r[1]) : rat.map(r => Math.round(8 * r[0] / r[1]));
  return [...new Set(out)].slice(0, 8) }
function Sculpture() {
  this.stars = []; for (let k = 0; k < 12; k++) { const x = 8 + hash(k, 41) * 56, y = 46 + hash(k, 43) * 150; this.stars.push([x, y], [W - x, y]) }   // mirrored pairs about the centre line, kept to the margins and clear of the corner readings
  this.out = []; this.node = new Float32Array(12); this.px = new Float32Array(64); this.py = new Float32Array(64); this.pz = new Float32Array(64); this.fl = new Float32Array(64);
}
Sculpture.prototype.draw = function (g, c) {
  const v = c.vx; if (!v) return; const x = v.ctx, t = c.t, I = c.I, PI = Math.PI, cx = W / 2, cy = 115, RR = 86, pcs = c.pcs || [0, 4, 7], at = k => -PI / 2 + k / 12 * TAU;
  { const p = v.pen(C.g3); p.beginPath(); for (const [sx, sy] of this.stars) { p.moveTo(sx - 1.3, sy); p.lineTo(sx + 1.3, sy); p.moveTo(sx, sy - 1.3); p.lineTo(sx, sy + 1.3) } p.stroke() }
  // the ring: one cream circle inside a fine scale. Its twelve ticks are the twelve notes, the chord's root at twelve o'clock, so the chord you are
  // playing sits on the ring as a set of nodes — change the chord and the nodes move.
  { const p = v.pen(C.g4); p.setLineDash([1, 2.8]); p.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * PI + PI / 12; p.moveTo(cx + Math.cos(a) * 98, cy + Math.sin(a) * 98); p.lineTo(cx - Math.cos(a) * 98, cy - Math.sin(a) * 98) } p.stroke(); p.setLineDash([]) }
  /* THE OUTER WHEEL breathes and explores (Zac 12-15): it kicks outward on every beat, turns slowly, grows denser and longer-ticked with the level and
     the music's top end, and from level 3 orbiting arcs reach out to either side — more of them, wider, the higher the level. (They stay in the
     side bands, never over the top bar or the bottom strip.) */
  { const bnc = Math.exp(-(c.phase || 0) * 7), WR = RR + 3 + 1.5 * bnc, rot = (c.bars || 0) * TAU / 16, n = 60 + Math.round(I * 12) * 10, hi = Math.min(1, (c.m.high || 0) * 3);   // (sized so its longest tick on the hardest kick stays inside y 20.5 … 209.5)
    v.ell(cx, cy, WR, WR, C.g4);
    const p = v.pen(C.g3); p.beginPath(); for (let k = 0; k < n; k++) { const a = k / n * TAU + rot, l = k % 10 ? 1 + hi : 2 + hi + bnc; p.moveTo(cx + Math.cos(a) * WR, cy + Math.sin(a) * WR); p.lineTo(cx + Math.cos(a) * (WR + l), cy + Math.sin(a) * (WR + l)) } p.stroke();
    if (c.cx >= 3) { const arms = Math.min(6, c.cx - 2), q = v.pen(C.g2); q.beginPath();
      for (let i = 0; i < arms; i++) { const r = WR + 10 + i * 7 + 2 * bnc, sw = .32 + .1 * i, ph = Math.sin((c.bars || 0) * PI / 4 + i) * .28, a0 = ph - sw / 2;   // each arc swings in its own side band, and its twin on the left is its mirror image (both rise together, both fall together)
        q.moveTo(cx + Math.cos(a0) * r, cy + Math.sin(a0) * r); q.arc(cx, cy, r, a0, a0 + sw); q.moveTo(cx - Math.cos(a0) * r, cy + Math.sin(a0) * r); q.arc(cx, cy, r, PI - a0, PI - a0 - sw, true) }
      q.stroke() } }
  v.ell(cx, cy, RR, RR, C.cream, 1.25);
  { const p = v.pen(C.cream); p.beginPath(); for (let k = 1; k < 12; k++) { const a = at(k); p.moveTo(cx + Math.cos(a) * (RR - 4), cy + Math.sin(a) * (RR - 4)); p.lineTo(cx + Math.cos(a) * RR, cy + Math.sin(a) * RR) } p.stroke() }
  v.line(cx, cy - RR - 8, cx, cy - RR - 1, C.or, 1.8);
  // the playhead: an orange hand sweeping once per bar, fading toward the centre
  { const ba = -PI / 2 + (c.bar || 0) * TAU, hx = cx + Math.cos(ba) * (RR - 22), hy = cy + Math.sin(ba) * (RR - 22), gr = x.createLinearGradient(cx, cy, hx, hy); gr.addColorStop(0, C.g4); gr.addColorStop(1, C.or); v.pen(gr, 1.2); x.beginPath(); x.moveTo(cx, cy); x.lineTo(hx, hy); x.stroke() }
  // each note that plays lights its own node; from level 4 an inner circle appears, from level 7 spokes tie every chord node to it
  c.hits.forEach(h => { if (h.fresh && h.pc != null) this.node[h.pc] = 1 }); for (let k = 0; k < 12; k++) this.node[k] *= Math.pow(.9, c.steps || 1);
  if (c.cx >= 4) v.ell(cx, cy, 30, 30, C.g3);
  if (c.cx >= 7) for (const k of pcs) { const a = at(k); v.line(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30, cx + Math.cos(a) * (RR - 4), cy + Math.sin(a) * (RR - 4), this.node[k] > .3 ? C.emb : C.g3) }
  // the centrepiece: one orange solid — bright edges in front, ember edges seen through it — every corner a hot point that flares when a note lands on it
  /* THE CHORD DRAWS ITSELF. A chord is a set of whole-number ratios (a major triad is 4 : 5 : 6, a minor one 10 : 12 : 15, a dominant seventh
     4 : 5 : 6 : 7). Wrap one turn of the ring with that many waves for each note and add them up: the result is one closed curve that is the chord's
     own sound wave. Sweet chords make calm figures, tense ones dense figures. Each note's wave slides round at its own whole number of turns per
     bar, so between beats the figure flows, and on every bar line every wave meets at twelve o'clock and the figure is mirror-perfect again. */
  const bars = c.bars || 0, ck = pcs.join(','); if (ck !== this.ck) { this.ck = ck; this.wn = chordWaves(pcs) }
  const wn = this.wn, wa = this.wa || (this.wa = new Float32Array(8)), ezw = Math.min(1, .12 * (c.steps || 1)), env = this.env = (this.env || 0) + (Math.min(1, c.m.rms * 2) - (this.env || 0)) * .1;
  if (c.barFresh) this.wfl = 1; this.wfl = (this.wfl || 0) * Math.pow(.9, c.steps || 1);
  if (wn !== this.wnOld) { if (this.wnOld) this.wFade = 0; this.wnOld = wn } this.wFade = Math.min(1, (this.wFade === undefined ? 1 : this.wFade) + ezw);   // a new chord: the figure closes flat and opens into the new shape
  /* the wave answers the music (Zac 12-15: "is that wave reacting to the music properly?"): it swells with the loudness (3 → 13), and every note
     that sounds raises its own ripple on the wave at that note's place on the ring, fading over half a second */
  { const Rm = 73, A = wn.length < 2 ? 0 : (3 + 10 * env) * this.wFade / wn.length, p = v.pen(this.wfl > .5 ? C.ink : C.g1), M = 480, rip = []; for (let k = 0; k < 12; k++) if (this.node[k] > .05) rip.push([at(k) + PI / 2, this.node[k]]);
    for (let i = 0; i < wn.length; i++) wa[i] = i * TAU * bars; p.beginPath();
    for (let m = 0; m <= M; m++) { const th = m / M * TAU; let w = 0; for (let i = 0; i < wn.length; i++) w += Math.cos(wn[i] * th - wa[i]);
      let bump = 0; for (const [ra, rv] of rip) { let d = th - ra; d = Math.atan2(Math.sin(d), Math.cos(d)); bump += rv * 6 * Math.exp(-d * d / .03) * Math.cos(d * 30 - t * 20) }
      const r = Rm + A * w + bump * this.wFade, px = cx + Math.sin(th) * r, py = cy - Math.cos(th) * r; if (m) p.lineTo(px, py); else p.moveTo(px, py) } p.closePath(); p.stroke() }
  // the solid turns a quarter with every bar, so it comes back to a square-on, symmetric view on the bar line
  const lvl = Math.max(0, Math.min(7, c.cx - 1)), P = SOLIDS[lvl], ay = bars * PI / 2, ax = .5 + Math.sin(bars * TAU / 8) * .3, S = 53 * SOLID_SCALE[lvl] * (1 + (c.hits[0].h || 0) * .03) + c.m.low * 3;
  const cyA = Math.cos(ay), syA = Math.sin(ay), cxA = Math.cos(ax), sxA = Math.sin(ax), NV = P.V.length, PX = this.px, PY = this.py, PZ = this.pz, FL = this.fl, E = P.E; FL.fill(0, 0, NV);
  c.hits.forEach((h, li) => { if (h.fresh) this.out.push({v: (h.idx * 7 + li * 5) % NV, t0: t}) }); this.out = this.out.filter(o => t - o.t0 < .6);
  for (const o of this.out) if (o.v < NV) FL[o.v] = Math.max(FL[o.v], 1 - (t - o.t0) / .6);
  for (let i = 0; i < NV; i++) { const q = P.V[i], x1 = q[0] * cyA + q[2] * syA, z1 = -q[0] * syA + q[2] * cyA, y1 = q[1] * cxA - z1 * sxA, z2 = q[1] * sxA + z1 * cxA, k = 3.4 / (3.4 + z2); PX[i] = cx + x1 * S * k; PY[i] = cy + y1 * S * k; PZ[i] = z2 }
  for (const front of [false, true]) { const p = v.pen(front ? C.edge : (lvl > 5 ? '#5c220c' : C.emb), front ? 1.2 : 1); p.beginPath(); for (let e = 0; e < E.length; e++) { const a = E[e][0], b = E[e][1]; if ((PZ[a] + PZ[b] <= .2) === front) { p.moveTo(PX[a], PY[a]); p.lineTo(PX[b], PY[b]) } } p.stroke() }
  for (let i = 0; i < NV; i++) { const fl = FL[i]; if (PZ[i] >= .1 && !fl) continue; if (fl > 0) { v.disc(PX[i], PY[i], 3.2 + fl * 2.4, '#781e06'); v.disc(PX[i], PY[i], 1.9 + fl * 1.4, C.edge) } v.disc(PX[i], PY[i], (1 + 1.4 * wahPulse(c)) * (fl > 0 ? 1.2 : NV > 32 ? .7 : 1), fl > 0 ? C.hot : '#ffc478') }
  v.disc(cx, cy, 1.2, C.edge);
  for (const k of pcs) { const a = at(k), nx = cx + Math.cos(a) * RR, ny = cy + Math.sin(a) * RR, lit = this.node[k] > .3; v.disc(nx, ny, 3.2, '#000'); v.ell(nx, ny, 3, 3, lit ? C.red : C.cream, 1.25); if (lit) v.disc(nx, ny, 1.6, C.red) }
};

/* ───────── THE INSTRUMENTS: the same four in every world, one small reading in each corner and nothing more:
   how loud · the tempo (under the preset's name) · the step · the note sounding now (Build 52, Zac 12-16: NOTE where BAR was, BAR gone). ───────── */
function hudMini(hi, c) { const ln = (c.lanes || [])[0] || {n: 16}, grid = ln.n, on = c.stepNow >= 0, rms = Math.min(1, c.m.rms * 1.6), lit = Math.round(rms * 20);
  for (let i = 0; i < 20; i++) hi.rect(10 + i * 2, 29.5, 1.5, 2, i < lit ? (i < 16 ? BP.g1 : BP.or) : BP.g4);
  hi.text('LEVEL', 10, 36.5, {c: BP.g3, sc: .5});
  hi.text(c.bpmTxt || '', W - 8, 16, {c: c.playingNow ? BP.ink : BP.g1, align: 'r'}); hi.text('BPM', W - 8, 25, {c: BP.g3, sc: .5, align: 'r'});   // (Build 57, Zac 12-17: "bpm should be closer to that COPPER COIL TEXT") right under the preset's name, as the sound sits under the engine on the left
  const st = 'STEP ' + String(on ? c.stepNow % grid + 1 : 0).padStart(2, '0') + '/' + grid, br = 'NOTE ' + (c.note || '--');
  const cs = hi.css && hi.css < 1.4 ? .74 : .5; hi.rect(8, 198, hi.textW(st, cs) + 4, 7 * cs + 4, [0, 0, 0]); hi.rect(W - 12 - hi.textW(br, cs), 198, hi.textW(br, cs) + 4, 7 * cs + 4, [0, 0, 0]);   // a clear patch behind each, so a line of the world never runs through a reading
  hi.text(st, 10, 200, {c: on ? BP.g1 : BP.g3, sc: .5}); hi.text(br, W - 10, 200, {c: c.note ? BP.g1 : BP.g3, sc: .5, align: 'r'}) }

/* ───────── THE SKY (Build 53, Zac 12-16: "I like added features more than glitching out what we have. more colored planets. more shooting stars,
   twinkling stars, things of that nature please"). The effects no longer grain, blur, darken or double the picture: they ADD to the sky, crisp line
   art over every world, mirrored left and right, and every part of it in time:
     REVERB · TREMOLO   twinkling stars — more of them as the dial climbs; TREMOLO makes them blink on its own eighth notes
     DELAY              a mirrored pair of shooting stars thrown on a note, and their ECHOES follow the same path every half note, fainter each time
     PING PONG          one shooting star, and its echoes cross from side to side every quarter note
     FILTER             coloured planets: low pass brings big deep-red and orange planets up low in the sky, high pass small bright amber ones high up
     WAVEFOLD           the planets wear rings · PHASER sets them drifting round slow orbits · FLANGER a pair of comets sweeping across once a bar
     DISTORT            embers: sparks rise from the foot of the sky, glowing white-hot to orange to deep red as they climb — more with the drive and
                        the louder the music (Build 56)
     REPEAT             rings pulse out from the middle while it stutters, one on every sixteenth (Build 56)
   Nothing is drawn in the corners where the readings live. ───────── */
const SKY = {amber: '#ffb038', deep: '#a8160e', red: '#d6261e', or: '#fb5701', cream: '#ece2c4', hot: '#fff0d2'};
const skyFree = (x, y) => y > 16 && y < 188 && !(x < 114 && y < 46) && x < 150;
function Sky() { this.stars = []; this.shots = []; this.last = {delay: -9, ping: -9}; this.n = 0;
  for (let k = 0; k < 90 && this.stars.length < 26; k++) { const x = 8 + hash(k, 301) * 142, y = 18 + hash(k, 302) * 170; if (skyFree(x, y)) this.stars.push({x, y, ph: hash(k, 303) * TAU, sp: 1.1 + hash(k, 304) * 2.6, c: hash(k, 305)}) } }
const smooth01 = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u) };
/* behind the world: the stars and the planets */
Sky.prototype.back = function (v, c) { const x = v.ctx, f = c.fx || {}, t = c.t || 0, beat = c.beat || 2, bars = c.bars || 0, PI = Math.PI;
  const st = Math.max(f.verb || 0, (f.trem || 0) * .9);
  if (st > .02) { const n = Math.max(2, Math.round(this.stars.length * Math.min(1, st * 1.25))), gate = f.trem > .02 ? ((t * beat * 2) % 1 < .5 ? 1 : 1 - .85 * f.trem) : 1;
    for (let i = 0; i < n; i++) { const s = this.stars[i], tw = .5 + .5 * Math.sin(t * s.sp + s.ph), a = Math.min(1, st * 2.2) * (.35 + .65 * tw) * gate, arm = 1 + 1.9 * tw, col = s.c < .62 ? SKY.cream : s.c < .86 ? SKY.amber : SKY.or;
      x.globalAlpha = a; for (const X of [s.x, W - s.x]) { const p = v.pen(col, .9); p.beginPath(); p.moveTo(X - arm, s.y); p.lineTo(X + arm, s.y); p.moveTo(X, s.y - arm); p.lineTo(X, s.y + arm); p.stroke(); v.disc(X, s.y, .7 + .5 * tw, col) } }
    x.globalAlpha = 1 }
  const lp = f.lp || 0, hp = f.hp || 0, fold = f.fold || 0, pl = Math.max(lp, hp, fold * .8);
  if (pl > .02) { const low = lp >= hp, pairs = 1 + Math.min(2, Math.floor(pl * 3)), cols = low ? [SKY.deep, SKY.or, SKY.red] : hp > .02 ? [SKY.amber, SKY.cream, SKY.or] : [SKY.or, SKY.amber, SKY.red];
    for (let j = 0; j < pairs; j++) { const rise = smooth01((pl - j / 3) * 3), r = (low ? 7.5 + 3.5 * hash(j, 311) : 3.2 + 2.6 * hash(j, 311)) * (.4 + .6 * rise), orb = (f.phase || 0) * 6,
        oa = t * beat / 8 * TAU + j * 2.1, px = (low ? 26 : 30) + j * 15 + hash(j, 312) * 10 + Math.cos(oa) * orb, py = (low ? 150 - j * 17 : 60 + j * 14) + Math.sin(bars * PI / 2 + j) * 1.5 + Math.sin(oa) * orb * .5;
      if (!skyFree(px - r, py) && !skyFree(px + r, py)) continue; x.globalAlpha = Math.min(1, rise * 1.5);
      for (const side of [-1, 1]) { const X = side < 0 ? px : W - px, col = cols[j % cols.length];
        if (fold > .02) v.ell(X, py, r * 2, r * .55, col, .9, PI, TAU);   // its ring: the far half behind it…
        v.disc(X, py, r + 1.2, '#000'); v.disc(X, py, r, col); x.save(); x.beginPath(); x.arc(X, py, r, 0, TAU); x.clip(); v.disc(X - side * r * .55, py - r * .2, r * 1.02, 'rgba(8,7,7,.62)'); x.restore();   // lit from the middle of the sky
        if (fold > .02) v.ell(X, py, r * 2, r * .55, col, .9, 0, PI) } }   // …and the near half in front
    x.globalAlpha = 1 } };
/* in front of the world: the shooting stars and the comets */
Sky.prototype.front = function (v, c) { const x = v.ctx, f = c.fx || {}, t = c.t || 0, beat = c.beat || 2, bl = 1 / beat, [dT, pT] = c.echo || [2 * bl, bl], h0 = c.hits && c.hits[0];
  if (h0 && h0.fresh && c.playing) { this.n++;
    if (f.delay > .02 && t - this.last.delay > dT * .95 && hash(this.n, 321) < .45 + .55 * f.delay) { this.last.delay = t; const s = {x0: 34 + hash(this.n, 322) * 52, y0: 22 + hash(this.n, 323) * 30, a: .42 + .3 * hash(this.n, 324), L: 30 + 22 * hash(this.n, 325)}, fb = .3 + .3 * f.delay, E = 2 + Math.round(4 * f.delay);
      for (let k = 0; k <= E; k++) this.shots.push(Object.assign({t0: t + k * dT, dur: .6, al: Math.pow(fb, k) * (.55 + .45 * f.delay), pair: true, side: 1}, s)) }   // the star, then its echoes on the same path every half note
    if (f.ping > .02 && t - this.last.ping > pT * .95 && hash(this.n, 331) < .45 + .55 * f.ping) { this.last.ping = t; const s = {x0: 30 + hash(this.n, 332) * 56, y0: 24 + hash(this.n, 333) * 34, a: .38 + .3 * hash(this.n, 334), L: 26 + 20 * hash(this.n, 335)}, fb = .4 + .25 * f.ping, E = 3 + Math.round(4 * f.ping), s0 = hash(this.n, 336) < .5 ? -1 : 1;
      for (let k = 0; k <= E; k++) this.shots.push(Object.assign({t0: t + k * pT, dur: .45, al: Math.pow(fb, k) * (.55 + .45 * f.ping), pair: false, side: k % 2 ? -s0 : s0}, s)) } }   // left, right, left… every quarter note
  if (this.shots.length > 80) this.shots.splice(0, this.shots.length - 80);
  this.shots = this.shots.filter(s => t < s.t0 + s.dur);
  const streak = (hx, hy, dx, dy, len, a, col) => { const g = x.createLinearGradient(hx, hy, hx - dx * len, hy - dy * len); g.addColorStop(0, col); g.addColorStop(1, 'rgba(251,87,1,0)'); x.globalAlpha = a; x.strokeStyle = g; x.lineWidth = 1.1; x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx - dx * len, hy - dy * len); x.stroke(); v.disc(hx, hy, 1.1, SKY.hot) };
  for (const s of this.shots) { if (t < s.t0) continue; const u = (t - s.t0) / s.dur, e = 1 - Math.pow(1 - u, 2), fade = u < .7 ? 1 : 1 - (u - .7) / .3, dx = Math.cos(s.a), dy = Math.sin(s.a), len = s.L * .55 * Math.min(1, u * 4);
    for (const side of s.pair ? [-1, 1] : [s.side]) { const hx0 = s.x0 + dx * s.L * e, X = side < 0 ? hx0 : W - hx0; if (!skyFree(side < 0 ? hx0 : hx0, s.y0 + dy * s.L * e) && s.y0 + dy * s.L * e > 188) continue; streak(X, s.y0 + dy * s.L * e, side < 0 ? dx : -dx, dy, len, s.al * fade, SKY.cream) } }
  x.globalAlpha = 1;
  /* EMBERS (DISTORT): mirrored pairs, born at the foot of the sky, rising and swaying, cooling as they climb */
  { const dt = Math.min(.1, Math.max(0, t - (this.et === undefined ? t : this.et))), em = this.em || (this.em = []), dr = f.drive || 0, rms = Math.min(1, ((c.m && c.m.rms) || 0) * 1.6); this.et = t;
    if (dr > .02) { this.ea = (this.ea || 0) + dt * dr * (5 + 22 * rms); while (this.ea >= 1 && em.length < 44) { this.ea -= 1; em.push({x: 14 + Math.random() * 128, y: 186, vy: 16 + 26 * Math.random() * (.5 + dr), ph: Math.random() * TAU, age: 0, life: 1.1 + 1.4 * Math.random(), r: .6 + .7 * Math.random()}) } if (this.ea > 1) this.ea = 1 }
    const EMB_COL = [[255, 240, 210], [255, 176, 56], [251, 87, 1], [168, 22, 14]];
    for (let k = em.length - 1; k >= 0; k--) { const e = em[k]; e.age += dt; e.y -= e.vy * dt; if (e.age > e.life || e.y < 20) { em.splice(k, 1); continue } const u = e.age / e.life, ci = Math.min(2.999, u * 3), c0 = EMB_COL[ci | 0], c1 = EMB_COL[(ci | 0) + 1], q = ci - (ci | 0), col = 'rgb(' + c0.map((v, n) => Math.round(v + (c1[n] - v) * q)).join(',') + ')', sx = Math.sin(t * 2.3 + e.ph) * 2.2;
      x.globalAlpha = Math.min(1, (1 - u) * 1.4) * Math.min(1, dr * 2.5 + .25); for (const X of [e.x + sx, W - e.x - sx]) if (skyFree(Math.min(X, W - X), e.y)) v.disc(X, e.y, e.r * (1 - .4 * u), col) }
    x.globalAlpha = 1 }
  /* RINGS (REPEAT): while it stutters, a ring leaves the middle on every sixteenth and fades as it grows */
  if (c.stutter) { const ph = (t * beat * 4) % 1; for (let k = 0; k < 3; k++) { const u = (ph + k) / 3, r = 14 + u * 118; x.globalAlpha = (1 - u) * .55; v.ell(W / 2, 114, r, r * .78, SKY.amber, 1) } x.globalAlpha = 1 }
  if (f.flang > .02) { const ph = ((c.bars || 0) % 1), tri = ph < .5 ? ph * 2 : 2 - ph * 2, hx = 20 + 118 * smooth01(ph), hy = 56 + 26 * Math.sin(ph * Math.PI);   // the jet you can see: two comets meet in the middle and part again, once a bar
    for (const side of [-1, 1]) streak(side < 0 ? hx : W - hx, hy, side < 0 ? 1 : -1, .18, 20 + 26 * f.flang, f.flang * (.45 + .55 * tri), SKY.amber) ; x.globalAlpha = 1 } };
A.scenes = { Boot, Saturn, Ocean, Sculpture, Sky, SOLIDS, hudMini, blockSVG: HOME.blockSVG, HOME_T: HOME.T };
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
