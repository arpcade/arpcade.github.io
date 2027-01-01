/* ARPCADE · the worlds, the home screen and the corner readings. Each world draws vector line art on the smooth layer (ctx.vx), every frame.
   ctx = {vx, t, beat (beats per second), phase (0..1 within the beat), bar (0..1 within the bar), bars (bars gone by, a smooth number), cx (complexity 1..8),
          I (smoothed intensity 0..1), tier (0,1,2), hits[lane] = {h 0..1 recency, idx, vel, fresh, pc}, lanes, stepNow, stepF, stepMem, poolN,
          m = {rms, low, mid, high}, pcs (the chord's pitch classes above its root), fx (every effect's level)} */
(function (A) {
'use strict';
const G = A.gfx, W = G.W, H = G.H, VIEW = G.VIEW, hash = G.hash;
const TAU = Math.PI * 2;
function Boot() {}
/* ───────── THE HOME SCREEN AND ITS INTRO: Zac's own design, made with Claude Design and handed over on 12-16 as one page (kept as it arrived in
   Arpcade-private/home-screen/arpcade-home.html). It is carried in here line for line — the constants, the lettering, the solid, the stars, the
   nebula and the drawing are his file's; only the plumbing differs: it draws on the game's own canvas and runs on the game's intro clock, which
   is locked to the sound (pull-in heard 0.37 s, strongest 1.2 s, silent from 1.9 s, hit 2.61 s, roar peak 4.77 s). ───────── */
const HOME = (() => {
  // ---------------------------------------------------------------- constants
  let OX = 0;   // (Build 84) a wider screen: how far the film runs past its 960 on each side
  const REF_W = 960, REF_H = 720;           // design reference; everything scales from here
  const C = {
    // (Build 65, Zac 12-18: the milky home background clashed with the flat worlds) bg: the worlds' own black
    bg: '#000000', cream: '#F2F2F2', orange: '#FB5701',
    tagline: '#9A9A9A', byline: '#8A8A8A', flash: '#FFFFFF',   // (Build 78, Zac 12-25: "make it the game's white and grey") the letters and the flash white, the tagline and byline neutral grey (they were warm cream: #EEEADC, #A19E92, #8E8B80, #FFF8EC)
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
  /* (Build 84) the sky past the film's own edges, as thick with stars: only those the screen can show are drawn */
  const FAR = (() => { let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, o = []; for (let i = 0; i < 60; i++) for (const side of [-1, 1]) { const d = Math.round(rnd() * 42) * 4, st = {y: Math.round(rnd() * 180) * 4, hot: rnd() < .07, lag: rnd() * .35, d}; st.x = side < 0 ? -4 - d : 960 + d; o.push(st) } return o })();
  let SKYS = STARS;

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
  let ctx = null, S = 1, DW = 0, DH = 0, tagCanvas = null, bylineCanvas = null, startCanvas = null, madeFor = 0;
  const tempo = 72, level = null, flow = FLOW_DEFAULT, useExternal = false, lastBeatAt = -1, extBeats = 0, beatInterval = 60 / 72;   // the title has no music under it: the arp dot walks on its own 72 BPM clock
  function makeTextCanvas(str, refPx, color, small) {
    let px = Math.max(1, Math.round(refPx * S));
    /* (Build 67 audit) the two small lines keep a readable size on a phone: letters at least about 4.5 points tall on its dense screen (they were 2.5), and never wider than the screen */
    if (small) px = Math.max(px, Math.min(Math.ceil(.9 * ((typeof window !== 'undefined' && window.devicePixelRatio) || 1) - .001), Math.floor((DW * .94 - 2) / textWidth(str, 2))));
    const w = textWidth(str, 2) * px + 2, h = 5 * px + 2;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    drawText(c.getContext('2d'), str, w / 2, h / 2, px, 2, () => color);
    return c;
  }


  function draw(t) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = C.bg; ctx.fillRect(0, 0, DW, DH);

    // (Build 65, Zac 12-18: "the more nebulous, milky background could be conflicting with the very flat backgrounds of our three engines") no nebula, no lift: flat black and the stars

    ctx.setTransform(S, 0, 0, S, OX * S, 0);         // from here: reference px (960×720)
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
            const x = CX + side * (HALO + u * (REF_W / 2 + OX - HALO));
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
      ctx.fillStyle = C.bg; ctx.strokeStyle = 'rgba(242,242,242,0.6)'; ctx.lineWidth = LW(1);   // (Build 78) the cream written out here too, now the white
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
      const SZ = Math.max(2, 1.4 / S); for (const s of SKYS) if (!s.hot) ctx.fillRect(s.x, s.y, SZ, SZ);
      ctx.fillStyle = C.orange; ctx.globalAlpha = 0.8;
      for (const s of SKYS) if (s.hot) ctx.fillRect(s.x, s.y, SZ, SZ);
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
      for (const s of SKYS) {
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
  return {T, blockSVG, draw(c, w, h, t, say) { ctx = c; DW = w; DH = h; S = DH / REF_H; { const o = Math.max(0, (DW / S - REF_W) / 2), n = o < .5 ? 0 : o; if (n !== OX) { OX = n; SKYS = n ? STARS.concat(FAR.filter(s => s.d < n)) : STARS } }
    if (madeFor !== DH + (say || '')) { madeFor = DH + (say || ''); /* (Build 88 audit) say: the line that tells how to begin, in the names of the keys when a keyboard is in use (made again when it changes) */ tagCanvas = makeTextCanvas('AN ARCADE INSPIRED SYNTHESIZER', 2, C.tagline, true); bylineCanvas = makeTextCanvas('A BAZOOKA ZAC PRODUCTION', 2, C.byline, true); startCanvas = makeTextCanvas(say || 'PRESS START', 4.5, C.orange) }   // the soft nebula and the small lettering are made once per screen size
    draw(t); ctx.globalAlpha = 1 }};
})();
/* before the first press the screen is black; from then on it is the home screen's own film */
Boot.prototype.draw = function (v, c) { if (c.wait) return; const x = v.ctx; HOME.draw(x, v.cv.width, v.cv.height, c.t, c.say); x.setTransform(v.k, 0, 0, v.k, v.ox, 0); x.lineCap = 'round'; x.lineJoin = 'round' };

/* ───────── THE BLUEPRINT LOOK: a black field with room to breathe, hairlines, a few flat shapes, one orange. Nothing is shaded,
   nothing is textured; what moves is a part of the machine, and every part is the music. ───────── */
const BP = {ink: [242, 242, 242], g1: [154, 154, 154], g2: [102, 102, 102], g3: [58, 58, 58], g4: [36, 36, 36], or: [251, 87, 1]};   // (Build 63, Zac 12-17: black, white, grey and orange — no warm tints)
/* ───────── BASS · ORBIT: an orrery. The planet's ring is the step sequencer — a mark for every step, a pin standing on each
   step that plays (its height is the note), and a moon riding the ring exactly where the music is. Every orbit starts on the centre line at the left
   and reaches the centre line at the right half-way through, so the orbits stack in line with each other. Each extra rhythm adds its
   own orbit and moon; the planet's phase grows from a thin crescent to full as the complexity rises. ───────── */
const ORB = {cx: W / 2, cy: 114, R: 30, tilt: .46, rings: [76, 102, 128]};   // (Build 64, Zac 12-18: "not overlapping each other in a weird way") tipped open enough that no orbit crosses the planet's face
const ORB_SC = 141, CORNERS = [[8, 24], [W - 8, 24], [8, 206], [W - 8, 206]];   // the outer scale ring's radius · the four corners the shooting stars come from
/* (Build 68) the corner stars' four paths: from a corner straight toward a world's centre. (Build 70, Zac 12-20: "even those ones are getting a
   little bit too close to the outer Saturn ring. I want it to have a little more space") each stops a quarter of the way short of the world's outer edge —
   a clear gap, never touching a ring. Mirror images, left to right and (to within 2 units) top to bottom. edge(dx, dy): how far toward the centre the edge is */
const cornerPaths = (ox, oy, edge) => { let at = -1, P = null; return () => { if (at !== VIEW.off) { at = VIEW.off; P = CORNERS.map(([qx, py]) => { const px = qx < W / 2 ? qx - at : qx + at; const dx = px - ox, dy = py - oy, s = 1 - .75 * (1 - edge(dx, dy)); return [px, py, ox + dx * s, oy + dy * s] }) } return P } };   // (Build 84) from the screen's true corners, however wide it is
const CORNER = cornerPaths(ORB.cx, ORB.cy, (dx, dy) => 1 / Math.hypot(dx / (ORB_SC + 5), dy / ((ORB_SC + 5) * ORB.tilt)));   // BASS: the outer scale ring's tick tips
/* (Build 76, Zac 12-24: "that outermost circle on our lead instrument artwork is now too crushed up against the boxes above and below it ... suck that box in just a bit,
   like 10% ... a little more breathing room on the outside") the whole of LEAD's figure, ring, wheel, spokes, solids and the punches drawn on it (js/punchart.js),
   at nine tenths of its size about its own centre: every proportion as it was, a clear gap to the sound's box above and the step box below */
const LEAD_K = A.LEAD_K = .9, leadIn = x => { x.save(); x.translate(W / 2, 115); x.scale(LEAD_K, LEAD_K); x.translate(-W / 2, -115) }; A.leadIn = leadIn;
const LEAD_CORNER = cornerPaths(W / 2, 115, (dx, dy) => 98 * LEAD_K / Math.hypot(dx, dy));   // LEAD: the ends of its dashed spokes, its outermost line
/* (Build 84) the stars past the 4:3 picture's edges, in mirrored pairs, spread evenly (each one clear of the last), as thick as those inside it; clear of the words in the corners */
function farStars(own, seed, y0, y1, per) { let at = -1, all = own; return () => { if (at === VIEW.off) return all; at = VIEW.off; if (at < 3) return all = own; const o = [], want = Math.round(at * (y1 - y0) / per);
    for (let k = 0; o.length < want && k < 500; k++) { const x = 6 - at + hash(k, seed) * (at + 4), y = y0 + hash(k, seed + 1) * (y1 - y0); if (o.every(q => Math.hypot(q[0] - x, q[1] - y) > 13) && own.every(q => Math.hypot(q[0] - x, q[1] - y) > 10)) o.push([x, y]) }
    return all = own.concat(o.flatMap(([x, y]) => [[x, y], [W - x, y]])) } }
function Saturn() { this.stars = []; for (let k = 0; this.stars.length < 28 && k < 400; k++) { const x = 8 + hash(k, 71) * 148, y = 27 + hash(k, 72) * 176, ex = (x - ORB.cx) / 151, ey = (y - ORB.cy) / (141 * ORB.tilt + 8);   // (Build 64, Zac 12-18: "twinkling stars should be outside of the orbit") only beyond the outer scale, clear of the two waves
    if (ex * ex + ey * ey > 1 && !(x > 92 && (Math.abs(y - 34) < 11 || Math.abs(y - 194) < 11))) this.stars.push([x, y], [W - x, y]) }   // mirrored pairs (symmetry everywhere), clear of the centre line's labels and the corner readings
  this.sky = farStars(this.stars, 471, 44, 200, 560);
  this.rip = []; this.flash = 0 }
/* ───────── THE SHARED BEAT (Build 62): each world keeps its own memory of what it heard — every beat while the music plays (the downbeat of
   the bar marked), every note of the arp (with its height in the chord) — so all the art below answers the same events, once per frame. ───────── */
const easeQ = u => 1 - Math.pow(1 - Math.max(0, Math.min(1, u)), 4);   // snap out of the hit, then hold: the "zip"
/* (Build 79, Zac 12-26: "that one boom impact white shockwave ... as complexity moves up, so should that ... level 4 is nice, but like level 6, 7, 8 probably need to be twice as many shockwaves, and level 1 maybe half as many")
   which beats send the planet's shockwave, and how strong (0 none): COMPLEXITY 1 every second bar's one, 2 to 5 every one, 6 to 8 the one and the three, the three a little lighter so the one still leads */
const pulseOn = (q, bar, cx) => q === 0 ? (cx <= 1 && bar % 2 === 0 ? 0 : 1) : q === 2 && cx >= 6 ? .8 : 0;
function beatMem(o, c) { const m = o.bm || (o.bm = {beat: null, kicks: [], notes: [], nCount: 0, kCount: 0, kT: -9, nT: -9, at: null}), t = c.t || 0; if (m.at === t) return m; m.at = t;
  const b = Math.floor((c.bars || 0) * 4 + 1e-6); if (m.beat === null) m.beat = b;
  if (c.stepNow >= 0 && b !== m.beat) { const q = ((b % 4) + 4) % 4, down = q === 0; if (down) m.ones = (m.ones || 0) + 1; m.kicks.push({t0: t, down, p: pulseOn(q, m.ones || 1, c.cx)}); m.kCount++; m.kT = t } else if (!(c.stepNow >= 0)) m.ones = 0;
  m.beat = b; const h = c.hits && c.hits[0];
  if (h && h.fresh) { m.notes.push({t0: t, u: Math.min(1, (h.idx || 0) / Math.max(1, (c.poolN || 6) - 1)), pc: h.pc, vel: Math.min(1, h.vel || .8)}); m.nCount++; m.nT = t }
  keep(m.kicks, t, 1.8); keep(m.notes, t, 2); return m }
function keep(a, t, age) { let w = 0; for (let i = 0; i < a.length; i++) if (t - a[i].t0 < age) a[w++] = a[i]; a.length = w }   // (Build 67 audit) what is too old is dropped in place: no new list every frame
/* THE STARS PING INTO BEING (Build 62, Zac 12-17: "see how they just ping into existence with the attack of the arpeggio"): every star owns one step of
   the bar; when a note lands on that step its stars flash and fade (on a beat a little longer); between, they are only faint points. A quarter of them
   flash orange. Mirrored twins flash together. REVERB lets them ring longer. */
/* (Build 68) gn: how strongly a note flashes them (1 = in full; BASS lets less through at the lower levels, and then the beats do not flash them) */
function glitter(v, c, o, stars, gn) { if (gn == null) gn = 1; const m = beatMem(o, c), t = c.t || 0, x = v.ctx, sl = o.slotT || (o.slotT = new Float64Array(16).fill(-9)), kk = o.slotK || (o.slotK = new Uint8Array(16)), h = c.hits && c.hits[0], vb = 1 + 2 * ((c.fx && c.fx.verb) || 0);
  if (h && h.fresh && c.stepNow >= 0) { const q = c.stepNow % 16; sl[q] = t; kk[q] = 0 }
  if (m.kT === t && gn > .5) { const q = ((m.beat % 4) + 4) % 4 * 4; sl[q] = t; kk[q] = 1 }
  const F = o.glF && o.glF.length === stars.length ? o.glF : (o.glF = new Float32Array(stars.length));
  for (let k = 0; k < stars.length; k++) { const slot = (hash(k >> 1, 501) * 16) | 0, a = t - sl[slot]; F[k] = a < 3 ? gn * Math.exp(-a / ((kk[slot] ? .45 : .28) * vb)) : 0 }
  /* (Build 68) at rest a star holds still (it used to twinkle on its own clock): two faint shades, drawn in two strokes */
  for (let sh = 0; sh < 2; sh++) { x.globalAlpha = sh ? .26 : .17; const pp = v.pen(C.g1, 1); pp.beginPath();
    for (let k = 0; k < stars.length; k++) { if (F[k] > .02 || (hash(k >> 1, 503) < .5 ? 0 : 1) !== sh) continue; const sx = stars[k][0], sy = stars[k][1]; pp.moveTo(sx - 1, sy); pp.lineTo(sx + 1, sy); pp.moveTo(sx, sy - 1); pp.lineTo(sx, sy + 1) } pp.stroke() }
  for (let k = 0; k < stars.length; k++) { const fl = F[k]; if (fl <= .02) continue; const p = k >> 1, sx = stars[k][0], sy = stars[k][1];
    const al = .22 + .7 * fl, arm = 1 + 2.2 * fl, col = fl > .08 && gn > .5 && hash(p, 502) < .25 ? C.or : C.ink;
    x.globalAlpha = Math.min(1, al); const pp = v.pen(fl > .08 ? col : C.g1, fl > .3 ? 1.2 : 1); pp.beginPath(); pp.moveTo(sx - arm, sy); pp.lineTo(sx + arm, sy); pp.moveTo(sx, sy - arm); pp.lineTo(sx, sy + arm); pp.stroke();
    if (fl > .15) v.disc(sx, sy, .5 + .8 * fl, col) } x.globalAlpha = 1 }
/* THE KALEIDOSCOPE (Build 62, Zac 12-17: "a super psychedelic kaleidoscope inner section ... inside the planet"): a Chladni plate — the figure sand makes
   on a vibrating plate — drawn inside each world's body while FILTER, WAVEFOLD or PHASER is up. Its figure is the note playing (a new note melts into a new
   figure in a tenth of a second), every beat shakes it, LOW PASS keeps it broad and HIGH PASS makes it fine, WAVEFOLD folds it into mirrors (3 to 8 of
   them, more with the fold), PHASER turns it in time with the bar. It fades in and out with the effect. */
const MODES = [[1, 2], [1, 3], [2, 3], [1, 4], [2, 5], [3, 4], [3, 5], [2, 4], [4, 5], [1, 5], [3, 6], [4, 6]];
const chl = (n, m, x, y) => Math.cos(n * Math.PI * x) * Math.cos(m * Math.PI * y) - Math.cos(m * Math.PI * x) * Math.cos(n * Math.PI * y);
function kaleido(o, c, m) { const f = c.fx || {}, want = Math.max(f.lp || 0, f.hp || 0, f.fold || 0, (f.phase || 0) * .9); o.kS = (o.kS || 0) + (want - (o.kS || 0)) * .15; if (o.kS < .015) return null;
  const t = c.t || 0, h = c.hits && c.hits[0]; if (h && h.fresh) { o.kA = o.kB || [1, 3]; o.kB = MODES[(((h.pc != null ? h.pc : h.idx || 0) % 12) + 12) % 12]; o.kT0 = t }
  const up = (f.hp || 0) > (f.lp || 0) ? 2 : 0, mix = 1 - Math.exp(-(t - (o.kT0 || 0)) / .09), A = o.kA || [1, 3], B = o.kB || [1, 3], folds = (f.fold || 0) > .02 ? 3 + Math.round(f.fold * 5) : 0, wedge = folds ? Math.PI / folds : 0;
  const rot = (c.bars || 0) * TAU / 8 * 2 * (f.phase || 0), kE = m && m.kT > -9 ? Math.exp(-(t - m.kT) / .2) : 0, shake = .3 * kE * Math.cos(TAU * 9 * t);
  return {s: o.kS, field: (x, y) => { let X = x, Y = y; if (folds || rot) { const r = Math.hypot(x, y); let a = Math.atan2(y, x) + rot; if (folds) { a = ((a % (2 * wedge)) + 2 * wedge) % (2 * wedge); if (a > wedge) a = 2 * wedge - a } X = r * Math.cos(a); Y = r * Math.sin(a) }
    return (1 - mix) * chl(A[0] + up, A[1] + up, X, Y) + mix * chl(B[0] + up, B[1] + up, X, Y) + shake * Math.cos(Math.PI * X * .5) * Math.cos(Math.PI * Y * .5) }} }
/* the plate's nodal lines by marching squares over the unit disc, as segments (unit coordinates) */
const PLATE = {g: {}, out: [], p: new Float64Array(8)};   // (Build 67 audit) the plate's grid, its list of segments and one square's crossings are kept between frames
function plateSegs(F, N) { const hh = 2 / N, Wd = N + 1, Gd = PLATE.g[N] || (PLATE.g[N] = new Float32Array(Wd * Wd)), out = PLATE.out, p = PLATE.p; out.length = 0;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) Gd[j * Wd + i] = F(-1 + i * hh, -1 + j * hh);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x0 = -1 + i * hh, y0 = -1 + j * hh, mx = x0 + hh / 2, my = y0 + hh / 2; if (mx * mx + my * my > 1.08) continue;
    const a = Gd[j * Wd + i], b = Gd[j * Wd + i + 1], cc = Gd[(j + 1) * Wd + i + 1], d = Gd[(j + 1) * Wd + i]; let pn = 0;
    if ((a < 0) !== (b < 0)) { p[pn++] = x0 + a / (a - b) * hh; p[pn++] = y0 } if ((b < 0) !== (cc < 0)) { p[pn++] = x0 + hh; p[pn++] = y0 + b / (b - cc) * hh }
    if ((d < 0) !== (cc < 0)) { p[pn++] = x0 + d / (d - cc) * hh; p[pn++] = y0 + hh } if ((a < 0) !== (d < 0)) { p[pn++] = x0; p[pn++] = y0 + a / (a - d) * hh }
    for (let q = 0; q + 3 < pn; q += 4) out.push(p[q], p[q + 1], p[q + 2], p[q + 3]) } return out }
function plateLines(p, sg, cx, cy, R) { for (let q = 0; q < sg.length; q += 4) { p.moveTo(cx + sg[q] * R, cy + sg[q + 1] * R); p.lineTo(cx + sg[q + 2] * R, cy + sg[q + 3] * R) } }
/* WAH, refined (2.25.1, Zac 12-15: "the whole planet pulsing on WAH is cheesy. I want that pulsing on some of the moons"): instead of the whole
   picture, a few elements breathe with the wah's own sweep — BASS the moons, BEDS the sun's fine rings, LEAD the hot corners of the solid */
const wahPulse = c => { const w = (c.fx && c.fx.wah) || 0; return w > .02 ? w * (.5 + .5 * Math.sin((c.t || 0) * Math.PI * (c.beat || 2))) : 0 };
/* the smooth layer's colours (the same palette as everywhere else) */
const C = {ink: '#f2f2f2', g1: '#9a9a9a', g2: '#666666', g3: '#3a3a3a', g4: '#242424', or: '#fb5701', blk: '#080808', fill: '#e8e8e8', emb: 'rgba(251,87,1,.42)', cream: '#f2f2f2', red: '#fb5701', hot: '#ffffff', edge: '#fb5701'};   // (Build 63, Zac 12-17: "It's all black, white, gray, and orange") one orange, fainter where it is further
/* THE CORNER STARS (Build 68 · Build 70): rare, and only when the music is genuinely intense. Four stars leave the four corners at once and streak straight
   in toward the world's centre, easing to a stop a clear gap short of its outer ring and fading there. (Build 70, Zac 12-20: "a little more rare ... once
   every 4, 8, 16, 32 bars") they are only ever thought of on an eight-bar line, never within sixteen bars of the last, and then with odds set by the bar just
   heard: none below level 7; at level 8 with nearly every step sounding loud, one line in two — about one every 24 bars. DELAY or PING PONG sends their
   echoes down the same paths. BASS and LEAD use it, each with its own four paths. */
function cornerStars(o, c, bm, v, paths) { const x = v.ctx, t = c.t, cs = o.cs || (o.cs = []), st = c.steps || 1; for (let li = 0; li < 3; li++) if (c.hits[li] && c.hits[li].fresh) o.nbC = (o.nbC || 0) + 1;
  o.lvA = (o.lvA || 0) + ((c.m && c.m.rms) || 0) * st; o.lvW = (o.lvW || 0) + st;
  if (bm.kT === t && ((bm.beat % 4) + 4) % 4 === 0) { const nb = o.nbC || 0, lv = o.lvA / Math.max(1e-6, o.lvW), bar = Math.floor(bm.beat / 4); o.nbC = 0; o.lvA = o.lvW = 0;
    if (((bar % 8) + 8) % 8 === 0 && !(bar - (o.csBar == null ? -99 : o.csBar) < 16 && bar >= o.csBar)) { const cw = smooth01((c.cx - 6) / 2), busy = cw * cw * smooth01((nb - 8) / 7) * smooth01((lv - .3) / .25);
      if (busy > 0 && hash(Math.floor(bar / 8), 347) < .5 * busy) { o.csBar = bar; const f = c.fx || {}, pg = (f.ping || 0) > (f.delay || 0), fe = Math.max(f.delay || 0, f.ping || 0), dT = (c.echo && c.echo[pg ? 1 : 0]) || .5, E = Math.round(3 * fe), fb = .3 + .3 * fe;
        for (let k = 0; k <= E; k++) cs.push({t0: t + k * dT, al: Math.pow(fb, k)}) } } }
  const DUR = .7; keep(cs, t, DUR);
  for (const s of cs) { const p = (t - s.t0) / DUR; if (p < 0) continue; const e = 1 - Math.pow(1 - p, 3), tl = .42 * Math.sin(Math.PI * p), lum = s.al * Math.sqrt(Math.sin(Math.PI * p));   // eased into its stop; the tail grows and draws back into the head as it stops
    for (let b = 0; b < 5; b++) { const u1 = e - tl * b / 5, u0 = Math.max(0, e - tl * (b + 1) / 5); if (u1 <= u0) break; x.globalAlpha = lum * (1 - b / 5) * .95; const pp = v.pen(b ? C.ink : C.hot, 1.15 - b * .1); pp.beginPath();
      for (const q of paths) { pp.moveTo(q[0] + (q[2] - q[0]) * u0, q[1] + (q[3] - q[1]) * u0); pp.lineTo(q[0] + (q[2] - q[0]) * u1, q[1] + (q[3] - q[1]) * u1) } pp.stroke() }   // the tail in five fading lengths, all four stars in each stroke
    x.globalAlpha = lum; for (const q of paths) v.disc(q[0] + (q[2] - q[0]) * e, q[1] + (q[3] - q[1]) * e, 1.1, C.hot) }
  x.globalAlpha = 1 }
Saturn.prototype.draw = function (g, c) {
  const v = c.vx; if (!v) return; const x = v.ctx, t = c.t, I = c.I, PI = Math.PI, {cx, cy, R, tilt, rings} = ORB, SC = ORB_SC;
  const lanes = c.lanes && c.lanes.length ? c.lanes : [{n: 16, hits: []}], h0 = c.hits[0];
  if (h0.fresh) this.flash = 1; this.flash *= Math.pow(.86, c.steps || 1);
  c.ownShots = CORNER();   // (Build 68) this world draws its own shooting stars, from the four corners (see cornerStars): the sky leaves its own out
  /* (Build 68) CALM: 0 up to level 5, 1 at level 8. The things that are not the notes themselves (the stars' flashes, the beat's moon, the planet's
     turning) come in with it, so at the lower levels the arp's moon and the pulse on the one lead the eye, and only at the top does everything fire */
  const calm = smooth01((c.cx - 5) / 3);
  /* (Build 68) an orbit's lane is drawn only while it is heard: a MONO line under a machine plays its first lane alone, so the extra orbits stayed
     empty of sound while their moons still rode them. A lane comes in when its first note sounds and goes out two of its cycles after its last */
  const sdur = c.stepDur || .125, lp = this.lp || (this.lp = new Float32Array([1, 0, 0])), lt = this.lt || (this.lt = new Float64Array(3).fill(-99));
  if (c.open) { this.openT = t; for (let li = 1; li < 3; li++) { const on = !!c.ahead && c.ahead.evs.some(e => e.lane === li); lp[li] = on ? 1 : 0; lt[li] = on ? t : -99 } }   // (Build 76) just opened: no moon of the sound before, and this one's are there whole on their first note, not faded in
  for (let li = 1; li < 3; li++) { const h = c.hits[li]; if (h && h.fresh) { lt[li] = t; if (t - this.openT < 2) lp[li] = 1 } if (c.stepNow >= 0) { const ln = lanes[li], on = !!ln && t - lt[li] < ln.n * sdur * 2 + .3; lp[li] += ((on ? 1 : 0) - lp[li]) * Math.min(1, .1 * (c.steps || 1)) } }
  // ── the chart it is all drawn on: stars as plus marks, the graticule of the orbital plane, a scale ring lettered by step, the axes ──   (Build 76, Zac 12-24: the four corner brackets are gone, "just remove them")
  glitter(v, c, this, this.sky(), .3 + .7 * calm);   // (Build 62) the chart's stars ping on the notes
  /* THE RINGS, OPENED UP (Build 63, Zac 12-17: "rings to have some space in between them"): three orbits, well apart, clear of the planet — the
     pattern's lanes (a second from level 4, a third from level 7); the beat rides the outer scale ring. (Build 64: the free-orbiting planets and their strings are gone —
     Zac 12-18: "all the visual elements in the orbital pathway should make sense and be deliberate, punctual".) */
  const bars = c.bars || 0, ORBS = rings, NL = Math.min(3, lanes.length);
  for (let o = 0; o < 3; o++) { const r = ORBS[o]; v.ell(cx, cy, r, r * tilt, o < NL && lp[o] > .5 ? C.g3 : C.g4) }   // an orbit carrying a lane that is heard is drawn; one waiting (for a higher level, or for its lane to sound) only just
  v.ell(cx, cy, SC, SC * tilt, C.g3);   // (Build 62, Zac 12-17: the outermost sound-wave ring is gone — the planet's own pulses are the sound now) a still, straight ellipse under its scale
  { const n0 = lanes[0].n, NT = n0 * 4, p = v.pen(C.g2); p.beginPath(); for (let k = 0; k < NT; k++) { const a = PI - k / NT * TAU, l = k % 4 ? 2.4 : 5; p.moveTo(cx + Math.cos(a) * SC, cy + Math.sin(a) * SC * tilt); p.lineTo(cx + Math.cos(a) * (SC + l), cy + Math.sin(a) * (SC + l) * tilt) } p.stroke();
    }   // (Build 64) the ticks only: the step numbers could never read the same from both sides
  /* THE PLANET PULSES THE SOUND OUT (Build 62, Zac 12-17: "I want to focus on the pulsing of the planet sending out sound waves"): on every beat a clear
     white wave front leaves the planet — round while it hugs the planet, flattening into the ring plane as it travels, a faint echo just behind it, the
     bar's downbeat drawn heavier — and every bass note sends a thin orange one after it. Far halves behind the planet, near halves in front; every orbit a
     wave crosses lights up as it passes. */
  const bm = beatMem(this, c), R0 = R + 2, flat = () => tilt, wv = [];   // (Build 64, Zac 12-18: "the sound wave pulses ... are in a circle, but the elliptical pattern is ... oblong ... should just perfectly match") every pulse is the orbits' own oval, from the planet's rim outward
  /* (Build 64, Zac 12-18: "the sound waves pulsing off the planet are noisy ... I want strong pulses coming off on the downbeat, on the one ... more
     important, more powerful") one pulse a bar, on the one: a heavy bright front with a softer band riding just behind it, out to the scale ring. The
     other beats send nothing — the inner orbit's moon already marks them. */
  /* (Build 65, Zac 12-18: "a little too slow, and then it's sloppy at the end ... it needs to stop perfectly at that outer ring ... hit a little faster
     ... more of a pulse feeling, like the energy pulsing from the planet. And that terminal ending needs to be more important") the pulse leaves the
     rim at full strength and races out, easing in, to land exactly on the outer scale ring 0.4 s later; its two softer bands close up behind it and
     land with it. The ring takes the hit: it flashes bright and heavy, its ticks with it, and settles. Nothing goes past it. */
  const TT = .4, pr = a => R0 + (SC - R0) * (1 - Math.pow(1 - Math.max(0, Math.min(1, a / TT)), 3));
  let land = 0;
  for (const k of bm.kicks) { if (!k.p) continue; const a = t - k.t0;
    if (a < TT) { const u = a / TT; wv.push({r: pr(a), ry: pr(a) * flat(), op: k.p, w: (3 - .9 * u) * k.p, col: C.ink});
      for (const [lag, op, w] of [[.035, .5, 1.6], [.07, .25, 1.1]]) if (a > lag) wv.push({r: pr(a - lag), ry: pr(a - lag) * flat(), op: op * k.p, w, col: C.ink}) }
    else land = Math.max(land, k.p * Math.exp(-(a - TT) / .22)) }
  // (Build 64, Zac 12-18: "no just extra noise") the thin orange note waves are gone — every note now lights its own circle on its orbit
  const waves = front => { if (front) { x.save(); x.beginPath(); x.rect(VIEW.L, 0, VIEW.w, H); x.arc(cx, cy, R + .6, 0, TAU); x.clip('evenodd') }   // the near half never crosses the planet's face: it comes out from behind its rim
    for (const q of wv) { x.globalAlpha = q.op; v.ell(cx, cy, q.r, q.ry, q.col, q.w, front ? 0 : PI, front ? PI : TAU) } x.globalAlpha = 1; if (front) x.restore() };
  for (let o = 0; o < 3; o++) { const R1 = ORBS[o]; let op = 0; for (const k of bm.kicks) { if (!k.p) continue; const a = t - k.t0; if (a >= TT) continue; const u = (R1 - pr(a)) / 6; op += .9 * k.p * Math.exp(-u * u) } if (op > .03) { x.globalAlpha = Math.min(1, op); v.ell(cx, cy, R1, R1 * tilt, C.g1); x.globalAlpha = 1 } }
  if (land > .02) { x.globalAlpha = land; v.ell(cx, cy, SC, SC * tilt, C.ink, 1 + 1.8 * land);   // the landing: the outer ring and its ticks flash and settle
    const NT = lanes[0].n * 4, p = v.pen(C.ink, .9); p.beginPath(); for (let k = 0; k < NT; k++) { const a = PI - k / NT * TAU, l = k % 4 ? 2.4 : 5; p.moveTo(cx + Math.cos(a) * SC, cy + Math.sin(a) * SC * tilt); p.lineTo(cx + Math.cos(a) * (SC + l), cy + Math.sin(a) * (SC + l) * tilt) } p.stroke(); x.globalAlpha = 1 }
  waves(false);
  // ── the far half of every orbit, then the planet over it ──
  /* THE ORBITS ARE THE SEQUENCER (Build 64, Zac 12-18: "white circles along the path of the moons ... open circles, white border, black interior. When
     they hit those, that should trigger a sound ... I want to see it coming"): each lane of the pattern rides its own orbit, and every step of it that
     sounds is an open white circle fixed on that orbit. The lane's moon is its playhead — it goes round once per cycle of the lane and reaches each circle
     exactly as that note is heard: the circle brightens as the moon comes, fills and throws a small ring as the note sounds. The arp's own moon is
     orange, the other lanes' white, and each flashes the other colour on its hits. The outer scale ring is the beat: four circles, one moon a bar. (Build 64:
     every cycle starts at the front, on the picture's centre line, so a pattern that reads the same both ways draws mirror-perfect.) Nothing
     else rides the orbits. */
  const at = (s0, n) => PI / 2 - s0 / n * TAU, bT = this.bT || (this.bT = new Float64Array(4).fill(-9)), mem = c.stepMem || [], sd = c.stepDur || .125;
  if (bm.kT === t) bT[((bm.beat % 4) + 4) % 4] = t;
  /* the beat: its moon flashes orange on the bar's downbeat — (Build 68) from level 6; below that it is a grey moon that only turns white on the one, and its
     circles light without throwing rings, so it keeps the time without pulling the eye from the notes */
  const loud = calm > .2, tracks = [{r: SC, n: 4, on: () => true, hitT: s0 => bT[s0], pos: bars % 1, mr: 1.8, cr: s0 => s0 ? 1.4 : 1.9, moon: loud ? C.ink : C.g1, flash: loud ? C.or : C.ink, acc: s0 => s0 === 0, al: 1, ring: loud}];
  for (let li = 0; li < NL; li++) { const ln = lanes[li], n = ln.n, m = mem[li] || [], cyc = n * sd * 1.5, hs = !li && c.own && c.own.length === n ? c.own : ln.hits;   // (Build 88 audit) own: the steps the line really sounds in the pass being heard, when a machine or a written line places them (the groove's marks stood as circles that never lit, and the lit ones sat between them)
    tracks.push({r: ORBS[li], n, on: s0 => !!hs[s0] || !!(m[s0] && t - m[s0].t < cyc), hitT: s0 => m[s0] && !m[s0].soon ? m[s0].t : -9 /* (Build 83) soon: a step of a new pattern, there before it has sounded: its circle, unlit */, pos: c.stepF >= 0 ? (c.stepF % n) / n : 0, mr: li ? 2.1 : 2.5, cr: () => li ? 1.6 : 1.9, moon: li ? C.ink : C.or, flash: li ? C.or : C.ink, acc: s0 => li > 0 || (m[s0] && m[s0].vel >= .85), al: lp[li], ring: true}) }   // the arp's moon flashes white on its accents; the sparse lanes' moons orange on every hit
  const side = far => { for (const k of tracks) { const n = k.n, rx = k.r, ry = rx * tilt, A0 = k.al; if (A0 < .02) continue; let lT = -9, lS = 0;   // (Build 68) A0: the lane's presence — a lane not heard is not drawn
      for (let s0 = 0; s0 < n; s0++) { if (!k.on(s0)) continue; const hT = k.hitT(s0), f = Math.max(0, 1 - (t - hT) / .45); if (hT > lT) { lT = hT; lS = s0 } const a = at(s0, n); if ((Math.sin(a) < 0) !== far) continue;
        const px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry, r = k.cr(s0), ahead = ((s0 - k.pos * n) % n + n) % n, near = ahead > 0 && ahead < 1 ? 1 - ahead : 0;
        x.globalAlpha = A0; v.disc(px, py, r + .5, '#000'); v.ell(px, py, r, r, near > .02 || f > .02 ? C.ink : C.g1, .8 + .4 * near);   // the circle, brightening as its moon comes
        if (f > .02) { x.globalAlpha = A0 * Math.min(1, f * 1.4); v.disc(px, py, r - .2, C.ink); if (k.ring) { x.globalAlpha = A0 * f; const rr = r + 1 + 6 * easeQ(1 - f); v.ell(px, py, rr, rr * .8, k.moon, .9) } } x.globalAlpha = 1 }   // the note: the circle lights white and throws a ring in its moon's colour
      const a = at(k.pos * n, n); if ((Math.sin(a) < 0) !== far) continue;
      const mf = Math.max(0, 1 - (t - lT) / .45), mx = cx + Math.cos(a) * rx, my = cy + Math.sin(a) * ry, col = mf > .55 && k.acc(lS) ? k.flash : k.moon, mr = k.mr + .9 * mf + 1.2 * wahPulse(c);   /* every hit swells the moon; an accent turns it the other colour for an instant; (Build 67 audit) WAH breathes them, as the note above the worlds says (nothing changes with WAH off) */
      x.globalAlpha = A0; v.disc(mx, my, mr + 1.4, '#000'); v.disc(mx, my, mr, col); x.globalAlpha = 1 } };
  side(true);
  // ── the planet: the night side hatched like an engraving, the lit side one solid shape whose phase is the complexity ──
  /* THE ECLIPSE TURNS WITH THE RHYTHM (Build 62, Zac 12-17: "it wasn't just a one-time change with the complexity. The eclipse continues to rotate with the
     rhythm"): one whole round of phases every four bars — new, crescent, half, full, and back down the other side — the shadow stepping on with every beat */
  /* (Build 68) it steps on the ONE up to level 5 (a round in sixteen bars, moving with the pulse that leaves the planet), on beats one and three at 6 and 7, on
     every beat at 8 — the meridians turn half their spacing with each step and hold between (they used to turn all the time) */
  const ek = c.cx >= 8 ? 1 : c.cx >= 6 ? 2 : 4; if (this.ecN == null) { this.ecN = 8; this.ecT = -99 }
  if (bm.kT === t && ((bm.beat % ek) + ek) % ek === 0) { this.ecN++; this.ecT = t }
  /* (Build 88 audit) AT REST THE GLOBE IS FULL, as a fresh load shows it: stopped, the light glides to the nearest full globe in about half a second, and the next start counts on
     from there. It kept the light of the moment of the stop: a full globe after one stop, half of it dark after another, so the resting picture was balanced or lopsided by chance */
  if (c.playingNow === false) { const g = 8 + 16 * Math.round((this.ecN - 8) / 16) - this.ecN, r = this.ecR || 0; this.ecR = Math.abs(g - r) < .02 ? g : r + (g - r) * (1 - Math.pow(.88, c.steps || 1)) } else if (this.ecR) { this.ecN = Math.round(this.ecN + this.ecR); this.ecR = 0 }
  const es = this.ecN - 1 + (this.ecR || 0) + easeQ((t - this.ecT) * (c.beat || 2) / .45), lun = (((es / 16) % 1) + 1) % 1, th = PI * Math.abs(1 - 2 * lun), cth = Math.cos(th), spin = es * PI / 8, o = lun >= .5 ? PI : 0;
  const lit = () => { x.beginPath(); x.arc(cx, cy, R, -PI / 2 + o, PI / 2 + o); x.ellipse(cx, cy, Math.max(.01, R * Math.abs(cth)), R, o, PI / 2, PI * 1.5, cth < 0) }, gb = this.gb || (this.gb = new Float64Array(2100)); let gn = 0;   // (Build 67 audit) the graticule's points are worked out once a frame into a kept buffer (it is drawn twice, dark side and lit side): no array per point
  {
    /* THE GRATICULE (Build 63, Zac 12-17: "can they be improved somehow to really get that longitude, latitude kind of feeling?"): a true globe — latitudes at
       ±60°, ±30° and the equator, eight meridians 45° apart — each line drawn only where it faces us. The globe is tipped toward us by the ring plane's own
       tilt, so its equator lies in the plane of the rings and the latitudes run parallel to the orbits; the meridians turn with the music. */
    const tb = Math.asin(tilt), cb = Math.cos(tb), sb = Math.sin(tb); let on = false;
    const put = (lx, ly, lz) => { if (ly * sb + lz * cb > .015) { gb[gn++] = cx + R * lx; gb[gn++] = cy - R * (ly * cb - lz * sb); gb[gn++] = on ? 1 : 0; on = true } else on = false };
    for (let a = 0; a < 5; a++) { const f = (a * 30 - 60) * PI / 180, cf = Math.cos(f), sf = Math.sin(f); on = false; for (let q = 0; q <= 72; q++) { const u = q / 72; put(cf * Math.cos(u * TAU), sf, cf * Math.sin(u * TAU)) } }
    for (let m = 0; m < 8; m++) { const lo = spin + m * PI / 4; on = false; for (let q = 0; q <= 40; q++) { const u = q / 40, f = -PI / 2 + u * PI, cf = Math.cos(f); put(cf * Math.sin(lo), Math.sin(f), cf * Math.cos(lo)) } } }
  const globe = col => { const p = v.pen(col, .9); p.beginPath(); for (let q = 0; q < gn; q += 3) if (gb[q + 2]) p.lineTo(gb[q], gb[q + 1]); else p.moveTo(gb[q], gb[q + 1]); p.stroke() };
  const kal = kaleido(this, c, bm), gA = kal ? 1 - Math.min(1, kal.s * 1.6) : 1;   // with the kaleidoscope up, the planet's own engraving gives way to it
  v.disc(cx, cy, R, '#000'); x.save(); x.beginPath(); x.arc(cx, cy, R, 0, TAU); x.clip();
  x.globalAlpha = gA; { const p = v.pen(C.g4); p.beginPath(); for (let y = cy - R; y <= cy + R; y += 1.5) { p.moveTo(cx - R, y); p.lineTo(cx + R, y) } p.stroke() } globe(C.g3); x.globalAlpha = 1;
  lit(); x.fillStyle = C.fill; x.fill(); x.save(); lit(); x.clip(); x.globalAlpha = gA; globe(C.blk); x.globalAlpha = 1; x.restore();
  if (kal) { const sg = plateSegs(kal.field, 26), al = Math.min(1, kal.s * 2); x.globalAlpha = al; { const p = v.pen(C.g1, .9); p.beginPath(); plateLines(p, sg, cx, cy, R); p.stroke() }   // light lines on the night side…
    x.save(); lit(); x.clip(); { const p = v.pen(C.blk, 1.1); p.beginPath(); plateLines(p, sg, cx, cy, R); p.stroke() } x.restore(); x.globalAlpha = 1 }   // …black on the lit side: one figure across both
  x.restore();
  v.ell(cx, cy, R, R, this.flash > .3 ? C.ink : C.g1, 1.2);
  waves(true);   // the near halves of the waves, in front of the planet
  // ── the near half of every orbit, then everything that is on the near side ──
  side(false);
  cornerStars(this, c, bm, v, CORNER());
};

/* the sign above the PADS sun (Build 66, Zac 12-18: "I want that shape on top of the sunset water image to be a 3-dimensional shape" · of LEAD's side
   pyramids: "that vibe is a little bit of what I'm trying to capture on the sunrise"): a wireframe solid with their feel — tetrahedron, octahedron, cube,
   dodecahedron, then the tetrahedron again with the four-bar phrase. It steps a quarter turn on every beat and rests mirror-true between (every one
   of these solids is still symmetric a quarter turn on); on the ONE the next solid grows in, lit orange as it lands; every note swells it and lights its
   near edges orange; the edges behind are a mid grey, and its outline is filled black so nothing shows through it. Stopped: the tetrahedron, at rest. */
/* [solid, turn at rest, size, tilt toward us] — the cube tips less: at the others' tilt its hidden corner sits right behind its near one, hiding its back edges */
const SIG_SOLIDS = () => SIG_SOLIDS.a || (SIG_SOLIDS.a = [[TETRA, Math.PI / 4, 1, .5], [OCTA, 0, 1, .5], [CUBE, Math.PI / 4, .86, .3], [DODECA, 0, 1, .5]]);   // (made once, on first use: the solids are defined further down)
function sigil(x, c, st, cx, cy, r) { const bars = c.bars || 0, b = Math.floor(bars), ph = bars - b, on = c.stepNow >= 0, k = on ? ((b % 4) + 4) % 4 : 0, [P, off, sc, tilt] = SIG_SOLIDS()[k];
  const bt = bars * 4, b4 = Math.floor(bt), turn = on ? Math.PI / 2 * (b4 - 1 + easeQ(Math.min(1, (bt - b4) / .45))) : 0;
  let pe = (st.sgE || 0) * Math.pow(.86, c.steps || 1); c.hits.forEach(h => { if (h.fresh) pe = Math.max(pe, .55 + .45 * Math.min(1, h.vel == null ? .8 : h.vel)) }); st.sgE = pe;
  const u = on ? easeQ(Math.min(1, ph / .12)) : 1, land = on ? Math.exp(-ph * 8) : 0, hot = Math.max(land, pe > .5 ? pe : 0), ay = off + turn, ax = tilt, R = r * sc * (.6 + .4 * u) * (1 + .16 * pe);
  const ca = Math.cos(ay), sa = Math.sin(ay), cb = Math.cos(ax), sb = Math.sin(ax), pts = P.V.map(([vx, vy, vz]) => { const x1 = vx * ca + vz * sa, z1 = -vx * sa + vz * ca, y2 = vy * cb - z1 * sb, z2 = vy * sb + z1 * cb; return [cx + x1 * R, cy - y2 * R, z2] });
  // the outline, filled black (the convex hull of what is drawn)
  const h = pts.map(p => [p[0], p[1]]).sort((a, b2) => a[0] - b2[0] || a[1] - b2[1]), cr = (o, a, b2) => (a[0] - o[0]) * (b2[1] - o[1]) - (a[1] - o[1]) * (b2[0] - o[0]), lo = [], up = [];
  for (const p of h) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p) }
  for (let q = h.length - 1; q >= 0; q--) { const p = h[q]; while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p) }
  const hull = lo.slice(0, -1).concat(up.slice(0, -1)); x.beginPath(); hull.forEach((p, q) => q ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); x.closePath(); x.fillStyle = '#000'; x.fill();
  x.lineCap = 'round'; for (const front of [false, true]) { x.beginPath(); for (const [i, j2] of P.E) { const zf = (pts[i][2] + pts[j2][2]) / 2 > -.02; if (zf !== front) continue; x.moveTo(pts[i][0], pts[i][1]); x.lineTo(pts[j2][0], pts[j2][1]) }
    x.strokeStyle = front ? (hot > .5 ? C.or : C.ink) : C.g1; x.lineWidth = front ? .85 + .6 * hot : .7; x.stroke() } }   // (Build 67 audit) kept bold on purpose: the sign is an emblem, the heaviest line in this world   // (Build 66, Zac 12-18) the back edges a little more visible
/* ───────── PADS · TIDE: the sun lifts out of a sea of hairline swells while a great flock wheels around it.
   The flock is the music. Every note runs through the birds as a wave of wingbeats (low notes at one end of the flock, high
   notes at the other); the way the arp travels turns the flock; a new chord, direction or level scatters them, and they
   settle into a new figure. Light tells the rest: complexity is the time of day. ───────── */
const TIDE_SKY = [32, 48];   // (Build 68) the band of sky above the flock: the only place the PADS world's stars are drawn — (Build 71) and no shooting star crosses it — (Build 78, Zac 12-25: "move the stars a touch lower") just under the punch list's row, where they sat among the names (REVERB read REVERB+); it was 22 to 38
/* THE TWINKLING STARS (Build 71, Zac 12-20: "I don't know if I'm loving the shooting stars on this setting sun one ... Maybe we just focus more on the twinkling
   stars"): twelve mirrored pairs in the band above the flock, one for each of the twelve notes counted from the chord's root — the root innermost, then
   outward a semitone at a time, in two loose rows — so a melody walks along them. Every note that sounds makes its pair glint and fade: as bright as it is
   played and as loud as the music is, swelling in slowly on a soft pad and flashing at once on a pluck, glowing longer with REVERB. Only the root's pair
   glints orange. Between notes they rest, faint and still: nothing twinkles on its own. Clear of the corner readings and, at level 8, of the sun's clockwork */
const TIDE_STARS = (() => { const o = new Float32Array(24); for (let k = 0; k < 12; k++) { o[2 * k] = 112 - k * 7 + (hash(k, 95) - .5) * 3; o[2 * k + 1] = TIDE_SKY[0] + 4 + (k % 2 ? 5 : 0) + hash(k, 96) * 4 } return o })();
const tideX = k => TIDE_STARS[2 * k] - (112 - TIDE_STARS[2 * k]) * VIEW.off / 85;   // (Build 84) spread to the edges of a wider sky
function tideStars(v, c, o) { const x = v.ctx, t = c.t || 0, T0 = o.tsT || (o.tsT = new Float64Array(12).fill(-99)), TA = o.tsA || (o.tsA = new Float32Array(12)), TB = o.tsB || (o.tsB = new Float32Array(12)), G = o.tsG || (o.tsG = new Float32Array(12));
  const tail = .3 + 1.8 * ((c.fx && c.fx.verb) || 0), att = .03 + .3 * Math.max(0, Math.min(1, (1 - (o.en == null ? 1 : o.en)) / .65)), loud = .5 + .5 * Math.min(1, ((c.m && c.m.rms) || 0) * 2);
  const glow = k => { const a = t - T0[k]; return a < 0 || a > 8 * tail ? 0 : Math.max(TB[k] * Math.exp(-a / tail), TA[k] * (1 - Math.exp(-a / att)) * Math.exp(-a / tail)) };
  if (c.stepNow >= 0) for (let li = 0; li < 3; li++) { const h = c.hits[li]; if (!h || !h.fresh) continue; const k = ((((h.pc != null ? h.pc : h.idx || 0) % 12) + 12) % 12), amp = Math.min(1, (h.vel == null ? .8 : h.vel) * (li ? .6 : 1) * loud), now = glow(k);
    if (amp >= now) { TB[k] = now; TA[k] = amp; T0[k] = t } }   // a note on a pair still glowing swells it again from where it is
  for (let k = 0; k < 12; k++) G[k] = glow(k);
  x.globalAlpha = .16; { const p = v.pen(C.g1, 1); p.beginPath(); for (let k = 0; k < 12; k++) { if (G[k] > .02) continue; for (let m = 0; m < 2; m++) { const sx = m ? W - tideX(k) : tideX(k), sy = TIDE_STARS[2 * k + 1]; p.moveTo(sx - 1, sy); p.lineTo(sx + 1, sy); p.moveTo(sx, sy - 1); p.lineTo(sx, sy + 1) } } p.stroke() }   // at rest: one faint stroke for all of them
  for (let k = 0; k < 12; k++) { const g = G[k]; if (g <= .02) continue; const arm = 1 + 2.4 * g, col = g > .1 ? (k === 0 ? C.or : C.ink) : C.g1; x.globalAlpha = Math.min(1, .18 + .82 * g); const p = v.pen(col, g > .4 ? 1.2 : 1); p.beginPath();
    for (let m = 0; m < 2; m++) { const sx = m ? W - tideX(k) : tideX(k), sy = TIDE_STARS[2 * k + 1]; p.moveTo(sx - arm, sy); p.lineTo(sx + arm, sy); p.moveTo(sx, sy - arm); p.lineTo(sx, sy + arm) } p.stroke();
    if (g > .15) for (let m = 0; m < 2; m++) v.disc(m ? W - tideX(k) : tideX(k), TIDE_STARS[2 * k + 1], .4 + .9 * g, col) }   // a glint: the pair and its mirror twin together
  x.globalAlpha = 1 }
const SEA_GREY = Array.from({length: 97}, (_, i) => `rgb(${58 + i},${58 + i},${58 + i})`);   // (Build 76) calm water, from the horizon's dim grey to the shore's
const NB = 96, FLOCK_BARS = 4, BIRD_S = [2.3, 3.7, 5.3];   // BIRD_S: a bird's span by its size (far, middle, near) · FLOCK_BARS: how many bars the quickest voice takes to circle the sun once (Zac 12-15: one bar was too fast). Whole numbers keep the bar-line symmetry; fours keep it on the phrase.
function Ocean() {
  this.x = new Float32Array(NB); this.y = new Float32Array(NB); this.vx = new Float32Array(NB); this.vy = new Float32Array(NB);
  this.ph = new Float32Array(NB); this.lit = new Float32Array(NB); this.j1 = new Float32Array(NB); this.j2 = new Float32Array(NB); this.sz = new Uint8Array(NB);
  for (let i = 0; i < NB; i++) { this.j1[i] = hash(i, 61) * 2 - 1; this.j2[i] = hash(i, 62) * 2 - 1; this.ph[i] = hash(i >> 1, 63) * TAU; const q = hash(i, 64); this.sz[i] = q < .5 ? 0 : q < .86 ? 1 : 2;
    { const d = 30 + hash(i >> 1, 66) * 80; this.x[i] = i & 1 ? -d : 640 + d } this.y[i] = 60 + hash(i >> 1, 67) * 160 }
  this.order = [...Array(NB).keys()].sort((a, b) => this.sz[a >> 1] - this.sz[b >> 1]);   // far birds first, near birds on top
  this.lines = []; this.lastStep = -1; this.hits = []; this.disorder = 0; this.key = ''; this.zz = new Float32Array(NB);
}
Ocean.prototype.draw = function (g, c) {
  const v = c.vx; if (!v) return; const x = v.ctx, t = c.t, I = c.I, PI = Math.PI, hz = 150, sx = W / 2, sR = 40, dawn = Math.max(0, Math.min(1, I * 1.1)), sy = hz + 28 - dawn * 80, st = c.steps || 1, sn = G.fsin;
  const X = sx * 2, Y = sy * 2, R = sR * 2, HZ = hz * 2, R2 = R * R, hit0 = c.hits[0], pulse = hit0.h || 0;
  c.skyBand = TIDE_SKY;   // (Build 68) the sky's own stars stay out of this world — (Build 71) and so do all its shooting stars and comets (see Sky.front)
  tideStars(v, c, this);   // (Build 71) the twinkling stars, on the notes
  // ── the horizon is a ruler, measured out from under the sun to both sides (drawn first: the sun's instrument stands in front of it) ──
  { const p = v.pen(C.g2); p.beginPath(); for (let d = 4; d <= 160 + VIEW.off; d += 4) { const l = d % 40 === 0 ? 5 : d % 20 === 0 ? 3 : 1.5; p.moveTo(sx + d, hz); p.lineTo(sx + d, hz - l); p.moveTo(sx - d, hz); p.lineTo(sx - d, hz - l) } p.stroke();
    for (let d = 40; d <= 152 + VIEW.off - 14; d += 40) { v.num(String(d / 10), sx + d, hz - 11, 3.2, C.g3, 'c'); v.num(String(d / 10), sx - d, hz - 11, 3.2, C.g3, 'c') } }
  // ── the sun: one solid orange disc climbing out of the sea, inside a fine ring that answers each note and a scale of altitude ──
  /* (Build 67 audit) the sign's place, worked out before the sun's instrument is drawn: never lower than y 95, so it stands clear of the stopped screen's prompt at
     the lowest level. At the high levels the top bar holds the sign down inside the clockwork: there a black ground 2 units wider than the sign is laid
     under it (see below), so no arc, arm or notch touches it */
  const sgR = 10, sgY = Math.min(95, Math.max(30 + sgR, sy - sR - [17, 17, 23, 23, 30, 30, 34, 34][Math.max(0, Math.min(7, (c.cx || 1) - 1))] - 6 - sgR));
  x.save(); x.beginPath(); x.rect(VIEW.L, 0, VIEW.w, hz); x.clip();
  const wp = wahPulse(c); v.disc(sx, sy, sR + 19, '#000'); v.disc(sx, sy, sR, C.or); v.ell(sx, sy, sR + 5 + 3 * wp, sR + 5 + 3 * wp, pulse > .45 || wp > .5 ? C.ink : C.g2); v.ell(sx, sy, sR + 10 + 5 * wp, sR + 10 + 5 * wp, C.g4);
  /* the ring of ticks is a CLOCK (Zac 12-15: "flowing, circling around like a clock, and bouncing with the beat"): it turns once every four bars, an
     (the orange hand is gone, Build 53) and on every beat it kicks outward and the long ticks stretch, then settle — a note kicks it harder */
  { const bars = c.bars || 0, spin = bars * TAU / 4, ph = c.phase || 0, bnc = Math.exp(-ph * 7) * (.6 + .8 * Math.min(1, pulse)), R0 = sR + 10 + 1.6 * bnc;
    const p = v.pen(C.g2); p.beginPath(); for (let k = 0; k < 72; k++) { const a = k / 72 * TAU + spin, l = k % 6 ? 1.6 : 4 + 3 * bnc; p.moveTo(sx + Math.cos(a) * R0, sy + Math.sin(a) * R0); p.lineTo(sx + Math.cos(a) * (R0 + l), sy + Math.sin(a) * (R0 + l)) } p.stroke();
  }   // (Build 53, Zac 12-16: "I dont like the one orange dial rotating around our PADS sun" — the hand is gone; the ring still turns and bounces)
  /* THE CLOCKWORK (Build 62, Zac 12-17: "the clockwork layers that can be added around the sun are a very cool idea"): a layer more with the level, every
     part stepping with the music — from 3 a ring of notches that steps on one notch with every note · from 5 three arcs that step back the other way on
     every beat · from 7 three arms that sweep round once a bar. (Still no orange hand: Zac 12-16.) And with FILTER, WAVEFOLD or PHASER up, the
     kaleidoscope plays on the sun's face in black. */
  { const bm = beatMem(this, c), r1 = sR + 20, r2 = sR + 26.5, r3 = sR + 31;
    /* (Build 64, Zac 12-18: "super symmetrical, mirrored, interlocking") every turning part is drawn with its mirror image: the right half turns one way,
       the left half the other, the two meeting on the centre line */
    const mir = (a0, n, f) => { for (let k = 0; k < n; k++) { const ph = (((a0 + k / n * TAU) % TAU) + TAU) % TAU; if (ph < PI) { f(-PI / 2 + ph, k); f(-PI / 2 - ph, k) } } };
    if (c.cx >= 3) { const a0 = (bm.nCount - 1 + easeQ((t - bm.nT) / .16)) * TAU / 48, p = v.pen(C.g3); p.beginPath(); mir(a0, 48, (a, k) => { const l = k % 4 ? 1.4 : 3; p.moveTo(sx + Math.cos(a) * r1, sy + Math.sin(a) * r1); p.lineTo(sx + Math.cos(a) * (r1 + l), sy + Math.sin(a) * (r1 + l)) }); p.stroke() }
    if (c.cx >= 5) { const a0 = -(bm.kCount - 1 + easeQ((t - bm.kT) / .16)) * TAU / 24, kE = Math.exp(-(t - bm.kT) / .2), cl = kE > .5 ? C.g1 : C.g2;
      for (let k = 0; k < 3; k++) { const ph = a0 + k * TAU / 3; v.ell(sx, sy, r2, r2, cl, 1.2, -PI / 2 + ph - .26, -PI / 2 + ph + .26); v.ell(sx, sy, r2, r2, cl, 1.2, -PI / 2 - ph - .26, -PI / 2 - ph + .26) } }   // three arcs and their three mirror images, stepping on the beats
    if (c.cx >= 7) { const ph0 = ((c.bars || 0) % 1) * PI, p = v.pen(C.g3); p.beginPath(); for (let k = 0; k < 2; k++) for (const sg of [1, -1]) { const a = -PI / 2 + sg * (ph0 + k * PI); p.moveTo(sx + Math.cos(a) * (sR + 13), sy + Math.sin(a) * (sR + 13)); p.lineTo(sx + Math.cos(a) * (r3 + 4), sy + Math.sin(a) * (r3 + 4)) } p.stroke() }   // two mirrored pairs of arms: they part at the top on the one and meet again at the bottom
    const kal = kaleido(this, c, bm); if (kal) { x.save(); x.beginPath(); x.arc(sx, sy, sR - .5, 0, TAU); x.clip(); x.globalAlpha = Math.min(1, kal.s * 2); const p = v.pen(C.blk, 1.1); p.beginPath(); plateLines(p, plateSegs(kal.field, 30), sx, sy, sR); p.stroke(); x.globalAlpha = 1; x.restore() } }
  x.restore();
  /* THE SIGN ABOVE THE SUN (Build 66, Zac 12-18: "how about a triangle or something above the sun? ... Changes shape on the 1 down beat"): one
     hairline figure on the sun's centre line, riding just above its outermost ring as the sun climbs. On the one of every bar it becomes the next —
     triangle, diamond, pentagon, hexagon, and the triangle again with each four-bar phrase — melting into it in a moment, lit orange as it lands. */
  /* (Build 75, Zac 12-24: "I wonder if you took the rotating geometry above the sun and like removed it until there's punch-in effects, and then you can express a
     lot of your ideas there") the sign and its thread are only out while a punch sounds (c.pres.stage, js/punchart.js), and there they turn on the punch's own clock:
     TAPE STOP slows the sign to a stop and revs it back, FREEZE holds it still, REPEAT loops its turn, OCTAVE shrinks or grows it, GATE shows it only while open */
  const pr = c.pres, stg = pr ? pr.stage * pr.open : 0;
  if (stg > .01) { x.save(); x.globalAlpha = stg;
    { const p = v.pen(C.g4), y0 = sgY + sgR + 3, y1 = Math.max(y0, sy - sR - 16), cut = c.playingNow === false && y0 < 120 && y1 > 107;   // (Build 67 audit) stopped, the sign's thread is not drawn through the line where the prompt blinks (y 107 to 120)
    p.setLineDash([1.4, 3]); p.beginPath(); if (!cut) { p.moveTo(sx, y0); p.lineTo(sx, y1) } else { if (y0 < 107) { p.moveTo(sx, y0); p.lineTo(sx, 107) } if (y1 > 120) { p.moveTo(sx, 120); p.lineTo(sx, y1) } } p.stroke(); p.setLineDash([]) }
  v.disc(sx, sgY, sgR + 2, '#000'); sigil(x, Object.assign({}, c, {bars: pr.warp(c.bars || 0)}), this, sx, sgY, sgR * pr.scale); x.restore() }   // (the black ground: it covers nothing at levels 1 to 5, where the sign rides above the instrument)
  v.line(VIEW.L, hz, VIEW.R, hz, C.g1);
  /* (Build 84) the water is worked out every 2 units: 80 to a side at 4:3, as many more as the screen is wide. X0 is where it starts, WR how much wider it is */
  const NQ = 80 + Math.ceil(VIEW.off / 2), X0 = W / 2 - 2 * NQ, WR = VIEW.w / W; if (this.nq !== NQ) { this.nq = NQ; if (this.lines.length) { this.lines.length = 0; this.ys = null } }
  // ── the sea is the rhythm: every step sends one ridge out from the horizon toward us, sixteen deep, so a whole bar lies on the water. A step that
  //    plays raises a pair of mirrored crests (low notes near the middle, high notes wide); a rest runs calm. Each nearer ridge hides what is behind it ──
  /* THE SEA RUNS ON ONE SMOOTH CLOCK (Build 76, Zac 12-24: "incoming waves on the pads graphic look a little bit stuttered or sluggish ... I want the incoming waves to be so
     smooth"): this.sea counts steps, moved on by the screen's own frame times at the tempo, and a ridge's age is how far that clock has gone since the very moment its
     step sounded (not since the frame that noticed it). So every ridge glides at one speed, a new tempo changes the speed and never the place, and the ridges lie evenly */
  const sd = c.stepDur || .134, pn = Math.max(2, c.poolN || 6), ROWS = 16, nowF = c.ft || t, dt = this.seaT == null ? 0 : nowF - this.seaT; this.seaT = nowF;
  if (dt < 0 || dt > Math.max(.4, sd * 3)) this.lines.length = 0; else this.sea = (this.sea || 0) + dt / sd;
  const sea = this.sea || 0, ridge = b => { const sd1 = (this.lineN = (this.lineN || 0) + 1) * 2.13, tx = new Float32Array(NQ + 1); for (let q = 0; q <= NQ; q++) { const px = X0 + q * 2; tx[q] = .5 * (Math.max(0, sn(px * .09 + sd1) * sn(px * .023 + sd1 * 1.7)) + Math.max(0, sn((W - px) * .09 + sd1) * sn((W - px) * .023 + sd1 * 1.7))) }   // a little living water on every ridge, its own from the day it is born — (Build 67 audit) each swell and its mirror image, so the sea is the same on both sides of the sun
    this.lines.push({b, bumps: [], tx}) };
  /* the sea is always whole: coming back to this world after a while (or seeing it for the first time) it is already ruled with a bar's worth of calm ridges */
  if (!this.lines.length) { const A0 = c.ahead, at = {}; if (A0) for (const e of A0.evs) (at[Math.floor(e.t)] = at[Math.floor(e.t)] || []).push(e);   // (Build 83) a preset just dealt: the bar on the water is its own, as if it had been playing
    for (let q = ROWS + 5; q > 0; q -= (c.stepNow >= 0 || A0 ? 1 : 2)) { ridge(sea - q); if (A0) for (const e of at[((A0.len - q) % A0.len + A0.len) % A0.len] || []) { const u = Math.min(1, e.idx / (pn - 1)); this.lines[this.lines.length - 1].bumps.push({u: e.lane ? 1.25 : u, v: e.vel * (e.lane ? .6 : 1), at: sea - q}); if (!e.lane) (this.mel || (this.mel = [])).push({t: t - q * sd, u}) } } }
  if (c.open) this.glint = 14 + 134 * Math.pow(Math.max(0, Math.min(1, (c.cx - 1) / 7)), 1.25);   // (Build 83) the light on the water opens at its level too, as the sun does
  if (c.stepNow >= 0) { if (c.stepNow !== this.lastStep) { const jump = this.lastStep < 0 || c.stepNow < this.lastStep ? 1 : Math.min(4, c.stepNow - this.lastStep), fr = Math.max(0, Math.min(.999, (c.stepF || 0) - c.stepNow)), lb = this.lines[this.lines.length - 1].b;
      for (let q = jump - 1; q >= 0; q--) ridge(Math.max(lb + .25 * (jump - q), sea - fr - q)); this.lastStep = c.stepNow } }
  else { this.lastStep = -1; const lb = this.lines[this.lines.length - 1].b; if (sea - lb >= 2) ridge(Math.max(lb + 2, sea - 2)) }   // stopped: calm ridges keep rolling in at the tempo
  c.hits.forEach((h, li) => { if (h.fresh && this.lines.length) this.lines[this.lines.length - 1].bumps.push({u: li === 0 ? Math.min(1, h.idx / (pn - 1)) : 1.25, v: h.vel * (li ? .6 : 1), at: sea}) });
  while (this.lines.length && sea - this.lines[0].b >= ROWS + 6) this.lines.shift();   // (Build 63, Zac 12-17: the front wave vanished abruptly) a ridge rolls on under the strip and is let go only once it is out of sight
  /* the sun's light on the water grows with every level the sun climbs: a sliver at first light; at 8 the whole sea burns orange, only its very
     edges black and white — and the swells grow with it, small at 1, big enough at 8 to fill the sea (Zac 12-15) */
  const glint = this.glint = (this.glint === undefined ? 14 : this.glint) + (14 + 134 * Math.pow(Math.max(0, Math.min(1, (c.cx - 1) / 7)), 1.25) - (this.glint === undefined ? 14 : this.glint)) * Math.min(1, .07 * st), KX = Math.max(0, Math.min(1, c.I || 0)), ys = this.ys || (this.ys = new Float32Array(2 * NQ + 1)), swell = this.sw = (this.sw == null ? .5 : this.sw) + (.5 + Math.min(1, c.m.rms * 1.6) - (this.sw == null ? .5 : this.sw)) * (1 - Math.pow(.93, st));   // (Build 76) the water rises and falls with the loudness over a quarter of a second: read raw, it shook with every frame's reading
  const calm = 1 - (c.pres ? c.pres.calm : 0);   // (Build 75, Zac 12-24: "when I see the little waves bubbling up over the freeze, it looks accidental") under FREEZE and TAPE STOP the swells lie down
  x.save(); x.beginPath(); x.rect(VIEW.L, 0, VIEW.w, 209.5); x.clip();   // the sea ends where the bottom strip begins (the layout law)
  /* ORANGE FROM THE HORIZON ON (Build 76, Zac 12-24: "I don't like that the tips of some of the distant waves are black and white when all the others are orange. When they first
     summon on the very back of the horizon, they should already be orange lines, not white lines"): a ridge that carries a note is born orange — the light runs out along the horizon
     from under the sun as the note sounds, the crests rising in it — and it stays orange from the sun to past its outermost crest all the way in. Only calm water beyond the light
     is grey, and one melts into the other: no hard edge, no white, no colour that switches */
  for (let li = this.lines.length - 1; li >= 0; li--) { const ln = this.lines[li], a = sea - ln.b, z = a / ROWS, y0 = hz + 2 + .9 * a + .165 * a * a; if (a < 0 || y0 > 236) continue;
    const gone = smooth01((ROWS + 1 - a) / 5) * smooth01(a / .7 + .15); if (gone < .01) continue;   // (Build 68) a ridge that has dissolved is skipped before its shape is worked out
    const ease = smooth01((ROWS + 5 - a) / 9), gap = 1 + .4 * a, B = ln.bumps, wide = .3 + .7 * z, sig = 5 + 12 * z, tex = (.2 + 1.7 * z) * swell * (.6 + 1.6 * KX) * (.3 + .7 * calm), big = .6 + 2.4 * Math.pow(KX, 1.5), soft = 10 + 16 * z, T = ln.tx;
    let half = (Math.min(glint, sR * .9 + glint * KX * KX) * (1 - z) + glint * z) * WR, top = 1e9, lit = 0; const h0 = half;
    for (let q = 0; q <= NQ; q++) ys[q] = y0 - tex * T[q];
    for (let k = 0; k < B.length; k++) { const rise = smooth01((sea - B[k].at) / Math.max(.8, .1 / sd) + .08), d = (10 + B[k].u * 104) * wide * WR, h = calm * ease * rise * Math.min(gap * (2.2 + 6 * KX * KX), B[k].v * (2 + 9 * z) * big);
      half = Math.max(half, h0 + (d + 1.6 * sig + soft - h0) * rise); lit = Math.max(lit, rise);
      for (let q = Math.max(0, Math.floor((sx - d - 3.4 * sig - X0) / 2)); q <= NQ; q++) { const X1 = X0 + q * 2, e1 = (X1 - sx - d) / sig, e2 = (X1 - sx + d) / sig; ys[q] -= h * (Math.exp(-e1 * e1) + Math.exp(-e2 * e2)) } }   // (the sea is mirrored: its left half is worked out, the right half is the same)
    for (let q = 0; q <= NQ; q++) { ys[2 * NQ - q] = ys[q]; if (ys[q] < top) top = ys[q] }
    if (top > 210.5) continue; x.globalAlpha = gone;   // (Build 68) a ridge wholly below the sea's edge would be clipped away entirely: not drawn · (Build 63, Zac 12-17: "when they hit the very end of the screen, the exit is way too abrupt") the last rows dissolve
    const fl = lit * (1 - smooth01((a - .5) / 2.5)); half += Math.max(0, VIEW.w / 2 + soft - half) * fl;   // the light of a new note runs the whole horizon, then draws in to its crests
    const trace = (q0, q1) => { x.beginPath(); x.moveTo(X0 + q0 * 2, ys[q0]); for (let q = q0 + 1; q <= q1; q++) x.lineTo(X0 + q * 2, ys[q]) };
    trace(0, 2 * NQ); x.lineTo(W - X0, y0 + gap * 5 + 8); x.lineTo(X0, y0 + gap * 5 + 8); x.closePath(); x.fillStyle = '#000'; x.fill();
    const full = half - soft >= VIEW.w / 2; if (!full) { v.pen(SEA_GREY[Math.round(96 * smooth01((a - 1) / 12))]); trace(0, 2 * NQ); x.stroke() }
    if (half + soft > 1.5) { const q0 = Math.max(0, Math.floor((sx - half - soft - X0) / 2)), wd = 1.3 + .5 * fl; if (full) v.pen(C.or, wd); else { const g = x.createLinearGradient(VIEW.L, 0, VIEW.R, 0), x0 = VIEW.w / 2 - half - soft, x1 = VIEW.w / 2 - half + soft, a0 = x0 < 0 ? -x0 / (x1 - x0) : 0, e0 = Math.max(0, x0) / VIEW.w, e1 = Math.min(.5, x1 / VIEW.w);
        g.addColorStop(e0, `rgba(251,87,1,${a0.toFixed(3)})`); g.addColorStop(e1, C.or); g.addColorStop(1 - e1, C.or); g.addColorStop(1 - e0, `rgba(251,87,1,${a0.toFixed(3)})`); v.pen(g, wd) }
      trace(q0, 2 * NQ - q0); x.stroke() } x.globalAlpha = 1 }   // where a ridge passes under the sun it carries the sun's light — (Build 68) traced only where the light can show it
  x.restore();
  /* (Build 68) the part of the sun under the sea is no longer outlined: below the horizon there is only water */
  /* THE FLOCK IS THE SOUND WAVE (Build 62, Zac 12-17: "I really want the sound waves and the birds to become one, to become liquid ribbons of flocking
     birds ... but I want you to first think these are birds"). The birds fly in ribbons out from the sun to either side, every bird with its mirror twin.
     A ribbon is the arp drawn in birds: its height is the melody — the birds near the sun on the note playing now, those further out on the notes before —
     each note sends a lift running out along it (the birds it reaches light up), the wings beat on the beat as a wave travelling outward, and the whole
     ribbon rolls slowly over two bars. One ribbon at level 1, two from 3, three from 6; a new chord, direction or level scatters them, and they gather again. */
  const n = Math.round(28 + I * 68) & ~1, bars = c.bars || 0, key = c.slot + ':' + c.dir + ':' + c.tier, bm = beatMem(this, c), rowsN = 1 + (c.cx >= 3) + (c.cx >= 6), perRow = Math.max(2, Math.ceil(n / 2 / rowsN));
  if (key !== this.key) { if (this.key !== '' && !c.open) this.disorder = 1; this.key = key } if (c.open) { this.disorder = 0; this.en = c.energy == null ? 1 : c.energy }   // (Build 76) an opening picture: the flock is already gathered
  this.disorder = Math.max(0, this.disorder - .014 * st);
  const mel = this.mel || (this.mel = []); if (hit0.fresh) { mel.push({t, u: Math.min(1, hit0.idx / (pn - 1))}); if (mel.length > 48) mel.shift() }
  /* (Build 66, Zac 12-18: the birds "really aggressive for how tame the actual tonal wave is") they fly as hard as the sound strikes: a slow pad swell lifts and
     sways them less and its wings beat every other beat; a pluck keeps the full flight */
  const en = this.en = (this.en == null ? 1 : this.en) + ((c.energy == null ? 1 : c.energy) - (this.en == null ? 1 : this.en)) * Math.min(1, .05 * st);
  const pitchAt = td => { for (let k = mel.length - 1; k >= 0; k--) if (mel[k].t <= td) return mel[k].u; return .5 }, flapPh = c.stepNow >= 0 ? TAU * bars * (en < .6 ? 2 : 4) : t * (en < .6 ? 3 : 6);
  /* (Build 68) CALM BUT FLUID: the ribbons keep their line, so they read as flocks, with uneven gaps along it; the melody is followed as a contour (smoothed
     over 0.4 s) rather than note by note, the lift is wider and gentler, the slow roll over two bars carries most of the movement, and every bird glides to its
     place on a spring — about half the movement of before, and none of the lurch on each note */
  const mel5 = td => (pitchAt(td - .2) + pitchAt(td - .1) + pitchAt(td) + pitchAt(td + .1) + pitchAt(td + .2)) / 5;
  for (let i = 0; i < NB; i++) { let tx, ty, u = 0;
    if (i < n) { const p = i >> 1, side = i & 1 ? -1 : 1, row = p % rowsN, k = (p / rowsN) | 0; u = Math.max(0, Math.min(1, (k + (k ? .25 * (hash(p, 68) * 2 - 1) : 0)) / (perRow - 1)));   // (Build 68) uneven gaps: each bird up to a quarter of a place off its even spot along the ribbon (its mirror twin the same)
      const td = t - u * 1.4, mv = mel5(td);
      let lift = 0; for (const q of bm.notes) { const a = t - q.t0, d = (u - a * .7) / .11; lift += 14 * en * q.vel * Math.exp(-d * d) * Math.exp(-a / .9) }   // (Build 68) a wider, gentler lift
      const off = 58 + u * (266 + 2 * VIEW.off) + row * 13 + this.disorder * 40 * (this.j1[p] * .5 + .5);
      tx = X + side * (off + this.j1[p] * 8 + sn(t * .7 + p * 2.1) * 6);   // (Build 68) each bird drifts and bobs slowly on its own, all the time: a flock is never frozen
      ty = HZ - 95 - 72 * Math.sin(PI * u * .9) - (mv - .5) * 90 * (.4 + .6 * en) + 24 * (.5 + .5 * en) * sn(TAU * (u * 1.6 - bars / 2)) + row * 18 - lift + this.j2[p] * (5 + row) + sn(t * 1 + p * 1.3) * 5 + this.disorder * this.j2[p] * 24 }
    else { tx = i & 1 ? -90 - 2 * VIEW.off : 730 + 2 * VIEW.off; ty = 90 + this.j2[i >> 1] * 60 }   // (Build 84) each bird waits on its own side, its twin opposite: a flock that grows comes in from both sides alike
        // not needed at this level: off beyond the edge of the sky
    if (ty > HZ - 12) ty = HZ - 12; if (ty < 112) ty = 84 + 28 * Math.exp((ty - 112) / 28);   // (Build 68) a soft ceiling: no bird flies above y 42 (the high sky is the stars'), and none is pressed flat against a line
    /* (Build 68) each bird glides to its place on a spring, easing into every move and out of it (a note or a new chord never jerks it), each pair at its
       own pace, so the flock trails and settles like a flock. Worked in steps of at most a sixtieth of a second, whatever the screen's rate */
    const w0 = .15 + .06 * hash(i >> 1, 69), ns = Math.ceil(st), dt = st / ns; let bx = this.x[i], by = this.y[i], ux = this.vx[i], uy = this.vy[i]; if (c.open) { bx = tx; by = ty; ux = uy = 0 }
    for (let q = 0; q < ns; q++) { ux += (w0 * w0 * (tx - bx) - 1.7 * w0 * ux) * dt; uy += (w0 * w0 * (ty - by) - 1.7 * w0 * uy) * dt; bx += ux * dt; by += uy * dt }
    this.vx[i] = ux; this.vy[i] = uy; this.x[i] = bx; this.y[i] = by;
    let lit = this.lit[i] * (1 - .13 * st); if (i < n) for (const q of bm.notes) { const a = t - q.t0; if (a > .5) continue; const d = (u - a * .7) / .08, w = Math.exp(-d * d) * Math.exp(-a / .35) * q.vel; if (w > lit) lit = w }
    this.lit[i] = lit; this.ph[i] = flapPh - u * 6 - ((i >> 1) % rowsN); this.zz[i] = 1;   // the wingbeat: on the beat, rippling outward along the ribbon
    if (i & 1) this.ph[i] = this.ph[i - 1] }   // mirror twins beat their wings together: the flock is symmetric in every frame, not only in its places
  // each bird is two fine curved strokes; against the sun it is a black cut-out, on its note it turns white there and orange in the open sky
  const batch = this.batch || (this.batch = {ink: [], g1: [], or: [], blk: []}); for (const k in batch) batch[k].length = 0;
  for (const i of this.order) { const bx = this.x[i], by = this.y[i]; if (bx < -10 - 2 * VIEW.off || bx > 650 + 2 * VIEW.off || by < 44 || by > HZ - 4) continue;
    const sz = this.sz[i >> 1], fx = bx - X, fy = by - Y, d2 = fx * fx + fy * fy, back = this.zz[i] < -.15; if (back && d2 < R2) continue;   // gone behind the sun
    const lit = this.lit[i], s = BIRD_S[this.sz[i >> 1]], glide = lit < .2 && this.vy[i] > 1.2, f = glide ? -s * .1 : Math.sin(this.ph[i]) * s * .55 * (.5 + .5 * (this.en == null ? 1 : this.en)), bank = Math.max(-.5, Math.min(.5, this.vx[i] * .14)), over = d2 < R2;   // (Build 68) the wings always beat, a little more gently than before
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
/* (Build 64) at a rest pose (turned ay0 about the upright) the picture's left–right mirror is the solid's own mirror plane: corner i's twin is the corner at
   its reflection. Worked out once per solid and pose. */
const MIRRORS = {};
function mirrorOf(P, lvl, ay0) { const q4 = ((Math.round(ay0 / (Math.PI / 4)) % 4) + 4) % 4, key = lvl + ':' + q4; if (MIRRORS[key]) return MIRRORS[key];
  const u = [Math.cos(ay0), 0, Math.sin(ay0)], V = P.V, out = V.map((p, i) => { const d = p[0] * u[0] + p[2] * u[2], r = [p[0] - 2 * d * u[0], p[1], p[2] - 2 * d * u[2]]; let best = i, bd = 1e9;
    for (let j = 0; j < V.length; j++) { const e = (V[j][0] - r[0]) ** 2 + (V[j][1] - r[1]) ** 2 + (V[j][2] - r[2]) ** 2; if (e < bd) { bd = e; best = j } } return best });
  return MIRRORS[key] = out }
/* the just ratio of each interval above the root, by semitones */
const INTERVAL = {0: [1, 1], 1: [16, 15], 2: [9, 8], 3: [6, 5], 4: [5, 4], 5: [4, 3], 6: [7, 5], 7: [3, 2], 8: [8, 5], 9: [5, 3], 10: [7, 4], 11: [15, 8]};
/* a chord (pitch classes above its root) as whole numbers of waves per turn: 0 4 7 → 4 5 6. Chords whose true numbers would be too fine to draw
   are rounded to the nearest whole waves on a root of eight — or (Build 67 audit) on a root that can hold the chord's own colour where eight
   cannot: ten when the third is minor (on eight a minor third lands on the major third's number, so a minor ninth drew the dominant ninth's
   figure), sixteen for a flat ninth (on eight it lands on the ninth's). */
function chordWaves(pcs) { const set = [...new Set([0, ...pcs.map(k => ((k % 12) + 12) % 12)])].sort((a, b) => a - b), gcd = (a, b) => b ? gcd(b, a % b) : a;
  const rat = set.map(k => (k === 10 && !set.includes(4) ? [9, 5] : INTERVAL[k])), L = rat.reduce((l, r) => l * r[1] / gcd(l, r[1]), 1);
  const out = L * rat[rat.length - 1][0] / rat[rat.length - 1][1] <= 40 ? rat.map(r => r[0] * L / r[1]) : rat.map(r => Math.round((set.includes(3) && !set.includes(4) ? 10 : set.includes(1) ? 16 : 8) * r[0] / r[1]));
  return [...new Set(out)].slice(0, 8) }
function Sculpture() {
  this.stars = []; for (let k = 0; k < 12; k++) { const x = 8 + hash(k, 41) * 56, y = 46 + hash(k, 43) * 150; this.stars.push([x, y], [W - x, y]) }   // mirrored pairs about the centre line, kept to the margins and clear of the corner readings
  this.sky = farStars(this.stars, 481, 44, 200, 640);
  this.out = []; this.node = new Float32Array(12); this.px = new Float32Array(64); this.py = new Float32Array(64); this.pz = new Float32Array(64); this.fl = new Float32Array(64);
}
Sculpture.prototype.draw = function (g, c) {
  const v = c.vx; if (!v) return; const x = v.ctx, t = c.t, I = c.I, PI = Math.PI, cx = W / 2, cy = 115, RR = 86, pcs = c.pcs || [0, 4, 7], at = k => -PI / 2 + k / 12 * TAU;
  glitter(v, c, this, this.sky());   // (Build 62) the stars ping on the notes
  const bm = beatMem(this, c), kE = bm.kT > -9 ? Math.exp(-(t - bm.kT) / .2) : 0;
  leadIn(x);
  c.ownShots = LEAD_CORNER();   // (Build 70, Zac 12-20: LEAD's shooting stars "need to copy the format ... for the Saturn shooting stars") its own corner stars, drawn last; the sky leaves its streaks out
  // the ring: one cream circle inside a fine scale. Its twelve ticks are the twelve notes, the chord's root at twelve o'clock, so the chord you are
  // playing sits on the ring as a set of nodes — change the chord and the nodes move.
  { const p = v.pen(C.g4); p.setLineDash([1, 2.8]); p.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * PI + PI / 12; p.moveTo(cx + Math.cos(a) * 98, cy + Math.sin(a) * 98); p.lineTo(cx - Math.cos(a) * 98, cy - Math.sin(a) * 98) } p.stroke(); p.setLineDash([]) }
  /* THE OUTER WHEEL breathes and explores (Zac 12-15): it kicks outward on every beat, turns slowly, grows denser and longer-ticked with the level and
     the music's top end, and from level 3 orbiting arcs reach out to either side — more of them, wider, the higher the level. (They stay in the
     side bands, never over the top bar or the bottom strip.) */
  { const bnc = Math.exp(-(c.phase || 0) * 7), WR = RR + 5, n = 60 + Math.round(I * 12) * 10, rot = (c.bars || 0) * Math.max(1, Math.round(n / 80)) * TAU * 5 / n + (n % 20 ? TAU * 2.5 / n : 0), hi = Math.min(1, (c.m.high || 0) * 3);   // (Build 67 audit) the wheel turns by whole half-spacings of its long ticks each bar (about a sixteenth of a turn, as before), so on every bar line it reads the same from both sides   // (Build 64, Zac 12-18: a touch larger, so the satellites' tips just touch it; the beat kicks only its ticks — the longest stays inside y 20 … 210)
    v.ell(cx, cy, WR, WR, C.g4);
    const p = v.pen(C.g3); p.beginPath(); for (let k = 0; k < n; k++) { const a = k / n * TAU + rot, l = k % 10 ? 1 + hi : 2 + hi + bnc; p.moveTo(cx + Math.cos(a) * WR, cy + Math.sin(a) * WR); p.lineTo(cx + Math.cos(a) * (WR + l), cy + Math.sin(a) * (WR + l)) } p.stroke();
    /* THE SIDE PYRAMIDS (Build 64, Zac 12-18: "another cool geometry shape on both sides? Mirrored? Still reflexive to the music" — wireframe pyramids,
       "Do it"): one either side, mirror images, so they turn opposite ways. They step round on the beats, a quarter of their own symmetry a beat, so every
       bar line finds them home; every note swells them (an accent more) and lights their near edges orange; the level adds faces — a pyramid, then a
       double pyramid (an octahedron), then six- and eight-sided double pyramids. Holding a rack turns them orange. */
    /* (Build 75, Zac 12-24: "maybe those two shapes on the outside ... are not present on the base graphic, but those just come in with effects if you need more of a
       canvas") only out while a punch sounds (c.pres.wings), on the punch's clock: TAPE STOP slows them and revs them back, FREEZE holds them, REPEAT loops them,
       OCTAVE shrinks or grows them, GATE shows them only while open */
    { const wP = c.pres, wg = wP ? wP.wings * wP.open : 0; if (wg > .01) { x.save(); x.globalAlpha = wg; const n = c.cx >= 7 ? 8 : c.cx >= 5 ? 6 : 4, dbl = c.cx >= 3, bt = wP.warp(c.bars || 0) * 4, b0 = Math.floor(bt), turn = TAU / n / 4 * (b0 + easeQ((bt - b0) / .45));
      let pe = (this.pyE || 0) * Math.pow(.86, c.steps || 1); c.hits.forEach(h => { if (h.fresh) pe = Math.max(pe, .55 + .45 * Math.min(1, h.vel == null ? .8 : h.vel)) }); this.pyE = pe;
      /* (Build 66, Zac 12-18: "those are a bit too big ... shrink those two side shapes down a good bit") two-thirds of their Build 64 size, same places */
      const sc = (1 + .16 * pe + .05 * bnc) * .66 * wP.scale, R = 21 * sc, HT = (dbl ? 33 : 37) * sc, ct = Math.cos(.38), st = Math.sin(.38), P = [], E = [];
      for (let k = 0; k < n; k++) { const a = turn + k / n * TAU; P.push([Math.cos(a) * R, dbl ? 0 : HT * .35, Math.sin(a) * R]) }   // the ring of corners (the base, or the waist once doubled)
      P.push([0, dbl ? -HT : -HT * .65, 0]); if (dbl) P.push([0, HT, 0]);   // the apex, and the second apex below
      for (let k = 0; k < n; k++) { E.push([k, (k + 1) % n], [k, n]); if (dbl) E.push([k, n + 1]) }
      for (const sd of [-1, 1]) { const ox = cx + sd * 124, pr = P.map(([px, py, pz]) => [ox + sd * px, cy + py * ct + pz * st, -py * st + pz * ct]);   // tipped toward us, mirrored left to right
        for (const [i0, i1] of E) { const a = pr[i0], b = pr[i1], near = (a[2] + b[2]) / 2 > -.5;
          v.line(a[0], a[1], b[0], b[1], near ? (c.held || pe > .5 ? C.or : C.ink) : c.held ? 'rgba(251,87,1,.6)' : C.g1, near ? .9 + .6 * pe : .75) }   // (Build 66, Zac 12-18) the back edges a little more visible
        const ap = pr[n]; v.disc(ap[0], ap[1], .9 + 1.1 * pe, pe > .5 || c.held ? C.or : C.ink) } x.restore() } } }
  v.ell(cx, cy, RR + 1.2 * kE, RR + 1.2 * kE, C.cream, 1.25);   // (Build 62) the ring pulses on every beat
  { const p = v.pen(C.cream); p.beginPath(); for (let k = 1; k < 12; k++) { const a = at(k); p.moveTo(cx + Math.cos(a) * (RR - 4), cy + Math.sin(a) * (RR - 4)); p.lineTo(cx + Math.cos(a) * RR, cy + Math.sin(a) * RR) } p.stroke() }
  /* (Build 68) no orange notch above twelve o'clock any more: it only marked where the chord's root sits, and the root's own node already stands there */
  // (Build 65, Zac 12-18: "please remove the watch hands from behind the lead shape") the pair of playhead hands is gone
  // each note that plays lights its own node; from level 4 an inner circle appears, from level 7 spokes tie every chord node to it
  c.hits.forEach(h => { if (h.fresh && h.pc != null) this.node[h.pc] = 1 }); for (let k = 0; k < 12; k++) this.node[k] *= Math.pow(.9, c.steps || 1);
  // (Build 63, Zac 12-17: "a static like white inner circle ... probably get rid of that") — the inner circle and its spokes are gone
  // the centrepiece: one orange solid — bright edges in front, ember edges seen through it — every corner a hot point that flares when a note lands on it
  /* THE CHORD DRAWS ITSELF. A chord is a set of whole-number ratios (a major triad is 4 : 5 : 6, a minor one 10 : 12 : 15, a dominant seventh
     4 : 5 : 6 : 7). Wrap one turn of the ring with that many waves for each note and add them up: the result is one closed curve that is the chord's
     own sound wave. Sweet chords make calm figures, tense ones dense figures. Each note's wave slides round at its own whole number of turns per
     bar. (Build 64: they breathe in place rather than slide, so the figure is mirror-perfect all the time.) */
  /* (Build 75, Zac 12-24: "if you're going to freeze it and draw that mandala, it should perhaps eliminate the central geometry for a bit") under FREEZE and TAPE STOP
     the chord's wave, the solid, its laser and its beat rings step back (c.pres.still): the crystal and the spring are drawn in their place, not over them */
  const kS = 1 - (c.pres ? c.pres.still : 0);
  const bars = c.bars || 0, ck = pcs.join(','); if (ck !== this.ck) { this.ck = ck; this.wn = chordWaves(pcs) }
  const wn = this.wn, wa = this.wa || (this.wa = new Float32Array(8)), ezw = Math.min(1, .12 * (c.steps || 1)), env = this.env = (this.env || 0) + (Math.min(1, c.m.rms * 2) - (this.env || 0)) * .1;
  if (c.barFresh) this.wfl = 1; this.wfl = (this.wfl || 0) * Math.pow(.9, c.steps || 1);
  if (wn !== this.wnOld) { if (this.wnOld) this.wFade = 0; this.wnOld = wn } if (c.open) this.wFade = 1; this.wFade = Math.min(1, (this.wFade === undefined ? 1 : this.wFade) + ezw);   // a new chord: the figure closes flat and opens into the new shape
  /* the wave answers the music (Zac 12-15: "is that wave reacting to the music properly?"): it swells with the loudness (3 → 13), and every note
     that sounds raises its own ripple on the wave at that note's place on the ring, fading over half a second */
  x.globalAlpha = kS; { const Rm = 73, A = wn.length < 2 ? 0 : (3 + 10 * env) * this.wFade / wn.length, p = v.pen(this.wfl > .5 ? C.ink : C.g1), M = 480, rip = this.rp || (this.rp = []); rip.length = 0; for (let k = 0; k < 12; k++) if (this.node[k] > .05) { const ra = at(k) + PI / 2; rip.push(ra, this.node[k]); if (k % 6) rip.push(-ra, this.node[k]) }   // (Build 64) every ripple has its mirror twin
    for (let i = 0; i < wn.length; i++) wa[i] = i * TAU * bars; p.beginPath();
    for (let m = 0; m <= M; m++) { const th = m / M * TAU; let w = 0; for (let i = 0; i < wn.length; i++) w += Math.cos(wn[i] * th) * Math.cos(wa[i]);   // (Build 64) standing waves: each note's wave breathes in place instead of sliding, so the figure is mirror-true at every moment
      let bump = 0; for (let q = 0; q < rip.length; q += 2) { let d = th - rip[q]; d = Math.atan2(Math.sin(d), Math.cos(d)); bump += rip[q + 1] * 6 * Math.exp(-d * d / .03) * Math.cos(Math.abs(d) * 30 - t * 20) }   // (Build 67 audit) a flat kept list: nothing is built per point of the curve
      const r = Rm + A * w + bump * this.wFade, px = cx + Math.sin(th) * r, py = cy - Math.cos(th) * r; if (m) p.lineTo(px, py); else p.moveTo(px, py) } p.closePath(); p.stroke() } x.globalAlpha = 1;
  /* ENERGY OFF THE SHAPE (Build 62, Zac 12-17: "the pulsing sound waves ... if all the impacts pulsed"): every beat a white ring leaves the centre (the bar's
     downbeat heavier). (Build 65, Zac 12-18: the kaleidoscope "in the back of the lead shape ... doesn't really work" — it stays in BASS and BEDS, gone here) */
  for (const k of bm.kicks) { const a = t - k.t0; if (!k.down || a > .8) continue; const r = 18 + (RR - 22) * easeQ(a / .8); x.globalAlpha = .4 * kS * (1 - a / .8); v.ell(cx, cy, r, r, C.ink, .8) } x.globalAlpha = 1;   // (Build 63, Zac: "too much line work in the pulsing in the center") one soft ring, on the bar's downbeat only
  // the solid (Build 64, Zac 12-18: "super symmetrical, mirrored") rests square-on — a mirror-true view — and snaps a quarter turn on the one of every bar
  const lvl = Math.max(0, Math.min(7, c.cx - 1)), P = SOLIDS[lvl], ay0 = PI / 2 * Math.floor(bars) + (lvl ? 0 : PI / 4), ay = ay0 - PI / 2 * (1 - easeQ((bars % 1) / .12)), ax = .5 + Math.sin(bars * TAU / 8) * .3, S = 53 * SOLID_SCALE[lvl] * (1 + (c.hits[0].h || 0) * .03 + .045 * kE) + c.m.low * 3;   // (Build 62) every beat's impact pulses it
  const cyA = Math.cos(ay), syA = Math.sin(ay), cxA = Math.cos(ax), sxA = Math.sin(ax), NV = P.V.length, PX = this.px, PY = this.py, PZ = this.pz, FL = this.fl, E = P.E; FL.fill(0, 0, NV);
  c.hits.forEach((h, li) => { if (h.fresh) this.out.push({v: (h.idx * 7 + li * 5) % NV, t0: t}) }); keep(this.out, t, .6);
  const MI = mirrorOf(P, lvl, easeQ((bars % 1) / .12) > .5 ? ay0 : ay0 - PI / 2);   // (Build 64) each corner's mirror twin across the centre line — (Build 67 audit) of the pose on the screen: until the bar's quarter turn is half done that is still the last pose
  for (const o of this.out) if (o.v < NV) { const f = 1 - (t - o.t0) / .6; FL[o.v] = Math.max(FL[o.v], f); FL[MI[o.v]] = Math.max(FL[MI[o.v]], f) }
  for (let i = 0; i < NV; i++) { const q = P.V[i], x1 = q[0] * cyA + q[2] * syA, z1 = -q[0] * syA + q[2] * cyA, y1 = q[1] * cxA - z1 * sxA, z2 = q[1] * sxA + z1 * cxA, k = 3.4 / (3.4 + z2); PX[i] = cx + x1 * S * k; PY[i] = cy + y1 * S * k; PZ[i] = z2 }
  /* (Build 66, Zac 12-18: "the front is so crystal clear and bright, and then the back is so much more distant and faded ... the back should be a little more visible") */
  x.globalAlpha = kS; for (const front of [false, true]) { const p = v.pen(front ? C.edge : (lvl > 5 ? 'rgba(251,87,1,.5)' : 'rgba(251,87,1,.62)'), front ? 1.2 : 1); p.beginPath(); for (let e = 0; e < E.length; e++) { const a = E[e][0], b = E[e][1]; if ((PZ[a] + PZ[b] <= .2) === front) { p.moveTo(PX[a], PY[a]); p.lineTo(PX[b], PY[b]) } } p.stroke() }
  for (let i = 0; i < NV; i++) { const fl = FL[i]; if (PZ[i] >= .1 && !fl) continue; if (fl > 0) { v.disc(PX[i], PY[i], 3.2 + fl * 2.4, 'rgba(251,87,1,.4)'); v.disc(PX[i], PY[i], 1.9 + fl * 1.4, C.edge) } v.disc(PX[i], PY[i], (1 + 1.4 * wahPulse(c)) * (fl > 0 ? 1.2 : NV > 32 ? .7 : 1), fl > 0 ? C.hot : C.ink) }
  /* THE LASER (Build 62, Zac 12-17: "I love how the orange dot zips and lasers around the dodecahedron"): every note of the arp lights its corner and the
     orange dot zips there from the last one in a sixth of a second, drawing a laser; the last four links stay, fading as they age; each note rings out
     from its corner */
  if (c.hits[0].fresh) { const pth = this.path || (this.path = []); pth.push({v: c.hits[0].idx * 7, t0: t}); if (pth.length > 5) pth.shift() }
  { const pth = this.path || []; for (let k = 1; k < pth.length; k++) for (const mm of [false, true]) { const A0 = pth[k - 1], B0 = pth[k], a = t - B0.t0, al = Math.max(0, .95 - (pth.length - 1 - k) * .22) * Math.exp(-a / 2.2); if (al < .02) continue;
      const ia = mm ? MI[A0.v % NV] : A0.v % NV, ib = mm ? MI[B0.v % NV] : B0.v % NV;   // the laser and its mirror twin
      if (mm && ia === A0.v % NV && ib === B0.v % NV) continue; const e = k === pth.length - 1 ? easeQ(a / .16) : 1, hx = PX[ia] + (PX[ib] - PX[ia]) * e, hy = PY[ia] + (PY[ib] - PY[ia]) * e;
      x.globalAlpha = al * .45 * kS; v.line(PX[ia], PY[ia], hx, hy, C.or, 4.2); x.globalAlpha = al * kS; v.line(PX[ia], PY[ia], hx, hy, C.hot, 1.4);   // a white-hot core in an orange glow, so it reads over the solid's own orange edges
      if (k === pth.length - 1) { x.globalAlpha = kS; v.disc(hx, hy, 2.8, 'rgba(251,87,1,.4)'); v.disc(hx, hy, 1.7, C.hot) } }
    for (const q of pth) { const a = t - q.t0; if (a < 0 || a > .6) continue; const r = 2 + 26 * a; x.globalAlpha = .8 * kS * Math.exp(-a / .3); for (const i of new Set([q.v % NV, MI[q.v % NV]])) v.ell(PX[i], PY[i], r, r, C.or, .9) } x.globalAlpha = 1 }
  x.globalAlpha = kS; v.disc(cx, cy, 1.2, C.edge); x.globalAlpha = 1;
  for (const k of pcs) { const a = at(k), nx = cx + Math.cos(a) * RR, ny = cy + Math.sin(a) * RR, lit = this.node[k] > .3; v.disc(nx, ny, 3.2, '#000'); v.ell(nx, ny, 3, 3, lit ? C.red : C.cream, 1.25); if (lit) v.disc(nx, ny, 1.6, C.red) }
  /* THE SATELLITES (Build 62, Zac 12-17: "the little orbiting orange triangles around it are awesome"): a mirrored pair of small orange triangles for each
     rhythm — the beat, the arp's own notes, and each extra lane the level adds — each pair snapping round its own orbit on its own hits (a short trail
     behind it), flaring orange and firing a short laser back to the ring as it lands */
  { const lc = this.lc || (this.lc = [0, 0, 0]), lt = this.lt || (this.lt = [-9, -9, -9]), lanes = c.lanes && c.lanes.length ? c.lanes : [{n: 16, hits: []}];
    c.hits.forEach((h, li) => { if (h.fresh && li < 3) { lc[li]++; lt[li] = t } });
    const per = li => Math.max(1, (lanes[li] && lanes[li].hits ? lanes[li].hits.filter(Boolean).length : 4)), SL = [{n: bm.kCount, t0: bm.kT, lap: 4, dir: 1, off: -PI / 2, rx: 104, ry: 86}, {n: lc[0], t0: lt[0], lap: per(0), dir: 1, off: PI / 6, rx: 114, ry: 89}];
    for (let li = 1; li < Math.min(3, lanes.length); li++) SL.push({n: lc[li], t0: lt[li], lap: per(li), dir: -1, off: PI / 2 + li, rx: 114 + li * 8, ry: 89 + li * 1.5});
    for (const q of SL) { if (q.t0 < -1) continue; const a = t - q.t0, e = easeQ(a / .16), th0 = q.off + q.dir * TAU * (q.n - 1) / q.lap, th = th0 + q.dir * TAU * e / q.lap, hit = Math.exp(-a / .22);
      for (const sd of [1, -1]) { const ang = sd > 0 ? th : PI - th, ang0 = sd > 0 ? th0 : PI - th0, ca = Math.cos(ang), sa = Math.sin(ang), R1 = RR + 5;   // (Build 83, Zac 12-29: "push out one layer onto" the clockwork ring, clear of the notes' open circles)
        if (e < 1 && Math.abs(ang - ang0) > .01) { x.globalAlpha = .9 * (1 - e * .5); v.ell(cx, cy, R1, R1, C.or, 1.6, Math.min(ang, ang0), Math.max(ang, ang0)); x.globalAlpha = 1 }   // it zips along the ring, a stroke of orange behind it
        const hw = 2.1 + 1.5 * hit, ht = 4.2; x.beginPath(); x.moveTo(cx + ca * R1 - sa * hw, cy + sa * R1 + ca * hw); x.lineTo(cx + ca * (R1 + ht), cy + sa * (R1 + ht)); x.lineTo(cx + ca * R1 + sa * hw, cy + sa * R1 - ca * hw); x.closePath();   // its base on the ring, its point outward, its tip just touching the notched ring (Build 64, Zac 12-18): a hit widens it, never lengthens it
        x.globalAlpha = .35 + .6 * hit; x.fillStyle = C.or; x.fill(); x.globalAlpha = 1; v.pen(C.or, 1); x.stroke() } } }
  x.restore();
  cornerStars(this, c, bm, v, LEAD_CORNER());
};

/* ───────── THE INSTRUMENTS: the same four in every world, one small reading in each corner and nothing more:
   how loud · the tempo (under the preset's name) · the step · the note sounding now (Build 52, Zac 12-16: NOTE where BAR was, BAR gone). ───────── */
function hudMini() {}   // (Build 62) the level, the tempo, the step and the note now live in the play screen's own corners (main.js drawPlay)

/* ───────── THE SKY (Build 53, Zac 12-16: "I like added features more than glitching out what we have. more colored planets. more shooting stars,
   twinkling stars, things of that nature please"). The effects no longer grain, blur, darken or double the picture: they ADD to the sky, crisp line
   art over every world, mirrored left and right, and every part of it in time:
     REVERB · TREMOLO   twinkling stars — more of them as the dial climbs; TREMOLO makes them blink on its own eighth notes
     DELAY              a mirrored pair of shooting stars thrown on a note, and their ECHOES follow the same path every half note, fainter each time
     PING PONG          one shooting star, and its echoes cross from side to side every quarter note
     FILTER · WAVEFOLD · PHASER   (Build 62, Zac 12-17: "if we're bringing things in with effects, they need to be dynamic musical moments" — no more
                        planets) the kaleidoscope inside BASS's planet and BEDS's sun (not LEAD: Build 65): see kaleido() · FLANGER a pair of comets sweeping across once a bar
     ALWAYS             (Build 62) one graceful shooting star on the first beat of every four-bar phrase, across the top of the sky, from the left or from the right
     DISTORT            (Build 65, Zac 12-18: the rising embers are gone from the game — DISTORT is heard, not drawn)
     REPEAT             rings pulse out from the middle while it stutters, one on every sixteenth (Build 56)
   Nothing is drawn in the corners where the readings live. ───────── */
const SKY = {amber: '#fb5701', deep: 'rgba(251,87,1,.5)', red: '#fb5701', or: '#fb5701', cream: '#f2f2f2', hot: '#ffffff'};   // (Build 63) the same one orange, white and grey
const skyFree = (x, y) => y > 16 && y < 188 && !(x < 114 && y < 46) && x < 150;
function Sky() { this.stars = []; this.shots = []; this.last = {delay: -9, ping: -9}; this.n = 0;
  for (let k = 0; k < 90 && this.stars.length < 26; k++) { const x = 8 + hash(k, 301) * 142, y = 18 + hash(k, 302) * 170; if (skyFree(x, y)) this.stars.push({x, y, ph: hash(k, 303) * TAU, sp: 1.1 + hash(k, 304) * 2.6, c: hash(k, 305)}) } }
const smooth01 = u => { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u) };
/* behind the world: the stars and the planets */
Sky.prototype.back = function (v, c) { const x = v.ctx, f = c.fx || {}, t = c.t || 0, beat = c.beat || 2, bars = c.bars || 0, PI = Math.PI;
  const st = Math.max(f.verb || 0, (f.trem || 0) * .9);
  /* (Build 68) a star no longer twinkles on its own clock: each note that sounds rings one of them (and its mirror twin), and it dies away as long as the
     reverb's tail does; between notes they rest, faint */
  const rt = this.rt || (this.rt = new Float64Array(this.stars.length).fill(-99)), h0 = c.hits && c.hits[0];
  if (st > .02 && !this.band) { const n = Math.max(2, Math.round(this.stars.length * Math.min(1, st * 1.25))), tg = c.grid || 16, gate = f.trem > .02 ? ((c.stepNow >= 0 ? (bars * (tg === 12 ? 12 : tg / 2)) % 1 : (t * beat * 2) % 1) < .5 ? 1 : 1 - .85 * f.trem) : 1, tail = .25 + 1.6 * (f.verb || 0);   // (Build 67 audit) while the music plays the blink is counted from the bar line, as the sound's own gate is
    if (h0 && h0.fresh && c.playing) { this.rn = (this.rn || 0) + 1; rt[Math.floor(hash(this.rn, 306) * n)] = t }
    for (let i = 0; i < n; i++) { const s = this.stars[i], sX = s.x - (W / 2 - s.x) * VIEW.off / (W / 2), ag = t - rt[i], tw = ag >= 0 && ag < 8 * tail ? Math.exp(-ag / tail) : 0, a = Math.min(1, st * 2.2) * (.3 + .7 * tw) * gate, arm = 1 + 1.9 * tw, col = s.c < .62 ? SKY.cream : s.c < .86 ? SKY.amber : SKY.or;
      x.globalAlpha = a; for (let sd = 0; sd < 2; sd++) { const X = sd ? W - sX : sX, p = v.pen(col, .9); p.beginPath(); p.moveTo(X - arm, s.y); p.lineTo(X + arm, s.y); p.moveTo(X, s.y - arm); p.lineTo(X, s.y + arm); p.stroke(); v.disc(X, s.y, .7 + .5 * tw, col) } }
    x.globalAlpha = 1 }
};
/* in front of the world: the shooting stars and the comets */
Sky.prototype.front = function (v, c) { const x = v.ctx, f = c.fx || {}, t = c.t || 0, beat = c.beat || 2, bl = 1 / beat, [dT, pT] = c.echo || [2 * bl, bl], h0 = c.hits && c.hits[0], own = c.ownShots || null;   // (Build 68) own: the world draws its own shooting stars (BASS, and LEAD from Build 70): its four corner paths
  if (own) { this.star = null; this.shots.length = 0 }
  /* (Build 68) band: a world that keeps a band of sky for its own stars (PADS: the sky above the flock); the next frame's back() leaves REVERB's scattered
     stars out. (Build 71, Zac 12-20: "I don't know if I'm loving the shooting stars on this setting sun one") there no shooting star or comet is drawn at all */
  const band = this.band = c.skyBand || null; if (band) { this.star = null; this.shots.length = 0 }
  /* THE PHRASE STAR (Build 62, Zac 12-17: "graceful shooting stars, but they're rare ... I love the timing on these"): on the first beat of every four-bar
     phrase one star streaks across the top of the sky in 1.3 s, its long tail growing and fading, from the left or from the right */
  { const ph = Math.floor((c.bars || 0) / 4 + 1e-6); if (this.phr === undefined) this.phr = ph;
    if (ph !== this.phr) { if (!own && !band && c.playing && c.stepNow >= 0 && ph > this.phr && hash(ph, 343) < .55) this.star = {t0: t, dir: hash(ph, 344) < .5 ? -1 : 1, r1: hash(ph, 341), r2: hash(ph, 342)}; this.phr = ph }   // (Build 63, Zac 12-17: "a lone random event once in a while, but to the music ... out in the black")
    const sr = this.star; if (sr) { const p = (t - sr.t0) / 1.3; if (p >= 1) this.star = null; else { const pe = p * p * (3 - 2 * p), x0 = sr.dir > 0 ? VIEW.L + 14 + 22 * sr.r1 : VIEW.R - 14 - 22 * sr.r1, y0 = 28 + 10 * sr.r2, L = 78, sl = .32, hx = x0 + sr.dir * L * pe, hy = y0 + L * sl * pe, tl = 34 * Math.sin(Math.PI * p), lum = Math.sqrt(Math.sin(Math.PI * p));
        for (let k = 0; k < 6; k++) { const u0 = k / 6 * tl, u1 = (k + 1) / 6 * tl; x.globalAlpha = (1 - k / 6) * .95 * lum; v.line(hx - sr.dir * u0, hy - u0 * sl, hx - sr.dir * u1, hy - u1 * sl, k ? SKY.cream : SKY.hot, 1.6 - k * .2) }
        x.globalAlpha = lum; v.disc(hx, hy, 1.1, SKY.hot); x.globalAlpha = 1 } } }
  if (!own && !band && h0 && h0.fresh && c.playing) { this.n++;
    if (f.delay > .02 && t - this.last.delay > dT * .95 && hash(this.n, 321) < .45 + .55 * f.delay) { this.last.delay = t; const s = {x0: 34 + hash(this.n, 322) * 52, y0: 22 + hash(this.n, 323) * 30, a: .42 + .3 * hash(this.n, 324), L: 30 + 22 * hash(this.n, 325)}, fb = .3 + .3 * f.delay, E = 2 + Math.round(4 * f.delay);
      for (let k = 0; k <= E; k++) this.shots.push(Object.assign({t0: t + k * dT, dur: .6, al: Math.pow(fb, k) * (.55 + .45 * f.delay), pair: true, side: 1}, s)) }   // the star, then its echoes on the same path every half note
    if (f.ping > .02 && t - this.last.ping > pT * .95 && hash(this.n, 331) < .45 + .55 * f.ping) { this.last.ping = t; const s = {x0: 30 + hash(this.n, 332) * 56, y0: 24 + hash(this.n, 333) * 34, a: .38 + .3 * hash(this.n, 334), L: 26 + 20 * hash(this.n, 335)}, fb = .4 + .25 * f.ping, E = 3 + Math.round(4 * f.ping), s0 = hash(this.n, 336) < .5 ? -1 : 1;
      for (let k = 0; k <= E; k++) this.shots.push(Object.assign({t0: t + k * pT, dur: .45, al: Math.pow(fb, k) * (.55 + .45 * f.ping), pair: false, side: k % 2 ? -s0 : s0}, s)) } }   // left, right, left… every quarter note
  if (this.shots.length > 80) this.shots.splice(0, this.shots.length - 80);
  { const a = this.shots; let w = 0; for (let i = 0; i < a.length; i++) if (t < a[i].t0 + a[i].dur) a[w++] = a[i]; a.length = w }
  const streak = (hx, hy, dx, dy, len, a, col) => { const g = x.createLinearGradient(hx, hy, hx - dx * len, hy - dy * len); g.addColorStop(0, col); g.addColorStop(1, 'rgba(251,87,1,0)'); x.globalAlpha = a; x.strokeStyle = g; x.lineWidth = 1.1; x.beginPath(); x.moveTo(hx, hy); x.lineTo(hx - dx * len, hy - dy * len); x.stroke(); v.disc(hx, hy, 1.1, SKY.hot) };
  for (const s of this.shots) { if (t < s.t0) continue; const u = (t - s.t0) / s.dur, e = 1 - Math.pow(1 - u, 2), fade = u < .7 ? 1 : 1 - (u - .7) / .3, dx = Math.cos(s.a), dy = Math.sin(s.a), len = s.L * .55 * Math.min(1, u * 4);
    for (const side of s.pair ? [-1, 1] : [s.side]) { const hx0 = s.x0 + dx * s.L * e, X = side < 0 ? hx0 - VIEW.off : W - hx0 + VIEW.off; if (!skyFree(side < 0 ? hx0 : hx0, s.y0 + dy * s.L * e) && s.y0 + dy * s.L * e > 188) continue; streak(X, s.y0 + dy * s.L * e, side < 0 ? dx : -dx, dy, len, s.al * fade, SKY.cream) } }
  x.globalAlpha = 1;
  // (Build 65, Zac 12-18: "the rising embers kind of visual element, I don't like that. I don't want that anywhere in the game") DISTORT's embers are gone
  /* RINGS (REPEAT): while it stutters, a ring leaves the middle on every sixteenth and fades as it grows */
  if (c.stutter) { const ph = c.stepNow >= 0 ? ((c.bars || 0) * (c.grid || 16)) % 1 : (t * beat * 4) % 1;   // (Build 67 audit) counted from the bar line while the music plays
    for (let k = 0; k < 3; k++) { const u = (ph + k) / 3, r = 14 + u * 118; x.globalAlpha = (1 - u) * .55; v.ell(W / 2, 114, r, r * .78, SKY.amber, 1) } x.globalAlpha = 1 }
  if (f.flang > .02 && !own && !band) { const ph = ((c.bars || 0) % 1), tri = ph < .5 ? ph * 2 : 2 - ph * 2, hx = 20 - VIEW.off + (118 + VIEW.off) * smooth01(ph), hy = 56 + 26 * Math.sin(ph * Math.PI);   // the jet you can see: two comets meet in the middle and part again, once a bar
    for (const side of [-1, 1]) streak(side < 0 ? hx : W - hx, hy, side < 0 ? 1 : -1, .18, 20 + 26 * f.flang, f.flang * (.45 + .55 * tri), SKY.amber) ; x.globalAlpha = 1 }
  /* (Build 68) in BASS (and LEAD, Build 70) the two comets ride the top two corner stars' paths instead: in from the corners to where the stars stop and back, once a bar,
     their tails kept on the path, so nothing streaks into the rings */
  if (f.flang > .02 && own) { const ph = ((c.bars || 0) % 1), tri = ph < .5 ? ph * 2 : 2 - ph * 2, u = smooth01(tri), a = f.flang * (.45 + .55 * tri);
    for (let k = 0; k < 2; k++) { const q = own[k], L = Math.hypot(q[2] - q[0], q[3] - q[1]), ux = (q[2] - q[0]) / L, uy = (q[3] - q[1]) / L, inw = ph < .5, len = Math.min(20 + 26 * f.flang, (inw ? u : 1 - u) * L);
      if (len > .5) streak(q[0] + ux * L * u, q[1] + uy * L * u, inw ? ux : -ux, inw ? uy : -uy, len, a, SKY.amber) } x.globalAlpha = 1 } };
A.scenes = { Boot, Saturn, Ocean, Sculpture, Sky, SOLIDS, hudMini, blockSVG: HOME.blockSVG, HOME_T: HOME.T };
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
