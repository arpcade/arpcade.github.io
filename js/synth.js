/* ARPCADE · THE SYNTH ENGINE (2.27, Zac 12-15: "start building everything in the most masterful, sophisticated way possible").
   One polyphonic instrument that runs on the audio thread itself (an AudioWorklet), the way a hardware synth or Serum is built — instead of a
   handful of the browser's stock parts wired up for every note. Everything is computed sample by sample:
     OSCILLATORS  saw, pulse and square with polyBLEP edges (no aliasing hiss on high notes), triangle, sine, a 7-voice supersaw fanned across
                  the stereo field, and phase-modulation FM for bells and tines
     FILTERS      a 4-pole LADDER (the Moog circuit: four stages, resonance fed back through a soft saturator) and a zero-delay state-variable
                  filter (smooth and stable even when it sweeps fast)
     LIFE         every voice drifts a few cents like analog, envelopes are exact to the sample, glides and vibrato are continuous
   Each sound is a PATCH below: its oscillators, filter, envelopes and character, shaped by the four dials (TONE, PUNCH, ATTACK, TAIL).
   The code runs inside the audio thread, so it is written as one function and handed to the browser as text (A.SYNTH_SRC).
   Written from scratch for ARPCADE: standard published DSP methods (polyBLEP, the TPT / zero-delay filter form), no code or presets copied. */
(function (A) {
function dsp() {
  const TAU = Math.PI * 2, PW = [.5, .38, .25, .18, .125];
  // a fast, smooth tanh (Padé): the saturation inside the ladder and the drive stage
  const sat = x => x > 3 ? 1 : x < -3 ? -1 : x * (27 + x * x) / (27 + 9 * x * x);
  // polyBLEP: the correction that rounds off a waveform's jump so it does not fold back as aliasing
  const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1 } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1 } return 0 };
  let seed = 22222; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const VOWEL = [[300, 870], [460, 850], [620, 1000], [730, 1250], [560, 1800]];   // oo → oh → ah → eh → ee: the vowel bands (CHOIR HAZE, PRISM)

  /* THE NINE LEADS. o = oscillators [type, level, detune cents, extra], f = filter, n = noise layers, v = vibrato, d = drive.
     The four dials arrive as tone / punch (-1..1). Values follow the 2.26 designs, so every sound keeps its identity — now with real circuits. */
  function leadPatch(s, f, tone, punch) {
    const bright = Math.pow(2, tone * 1.5), env = 1 + punch * .5, fr = clamp(Math.round((tone + 1) * 2), 0, 4), up = Math.max(0, tone);
    switch (s) {
      case 0: return {o: [['pulse', .24, 0, PW[fr]], ['pulse', .16, 9, PW[Math.max(0, fr - 1)]]], f: ['svf', 9000 * bright * env, 4200 * bright, .05, .3]};   // WINGBEAT
      case 1: return {o: [['saw', .3, 0], ['saw', .1, 1205]], f: ['ladder', 7800 * bright * env, 700 * bright, .06, .55], n: [[4200, 1.1, .5 * env, .001, .011, 0, 1]]};   // STAR PLUCK
      case 2: { const vq = clamp((tone + 1) * 2, 0, 3.999), vi = vq | 0, vu = vq - vi, F1 = VOWEL[vi][0] + (VOWEL[vi + 1][0] - VOWEL[vi][0]) * vu, F2 = VOWEL[vi][1] + (VOWEL[vi + 1][1] - VOWEL[vi][1]) * vu;   // PRISM (2.29, replaces STARBURST — Zac: no EDM)
        return {o: [['saw', .26, -7], ['saw', .26, 7], ['pulse', .1, 0, .38], {t: 'saw', lv: .07, det: 1200}], f: ['formant', F1, F2, 4, 6, .8], n: [[3000, .7, .03, .05, 0, 1, 0]], v: [5.5, 10, .25]} }   // a voice: vowels that morph with TONE, an octave harmony above, breath
      case 3: return {o: [['pulse', .3, 0, PW[clamp(Math.round((tone + 1) * 1.2), 0, 4)]]], f: ['svf', 12000, 12000, 1, 0], v: [5.8, 12, .18]};   // SQUARE ROOT
      case 4: return {o: [['fm', .4, 0, 3.5, 2.4 * env * (1 + up), .2, .35], ['sine', .06, 1200]], f: ['svf', 9000 * bright, 9000 * bright, 1, 0]};   // CRYSTAL BELL
      case 5: return {o: [['saw', .16, -10.5], ['saw', .16, 10.5], ['pulse', .08, 1200, .38], ['fm', .1, 0, 4, .9 * env, 0, .06]], f: ['ladder', 9000 * bright * env, 1600 * bright, .12, .25]};   // KALEIDOSCOPE
      case 6: return {o: [['sine', .42, 0], ['sine', .025 * (1 + 3 * up), 1200]], v: [5.2, 6, .3]};   // CIRCLE
      case 7: return {o: [['tri', .3, 0], ['saw', .1, 0]], f: ['svf', f * 2.6 * bright + 400, f * 2.6 * bright + 400, 1, .1],
                      n: [[f * 2.1, 1.6, .05 * (1 + up), .08, 0, 1, 0], [f * 3, 2, .25 * env, .003, .025, 1, 0]], v: [5.4, 7, .22]};   // SPIRAL
      default: { const c = f * 5 * bright + 300; return {o: [['saw', .26, 0], ['sq', .16, 5]], f: ['ladder', c * 1.7 * env, c, .2, .5], v: [5, 5, .4], d: 1.4} }   // MOBIUS
    }
  }

  /* THE NINE BASSES (2.27). pe = pitch envelope [start ratio, seconds] · d / b = drive and its lopsidedness (warmth a phone can hear) ·
     an oscillator's 5th value is a detune in Hz (PULSAR: two pulses 0.6 Hz apart, so the pulse seems to breathe). Mono, dead centre. */
  function bassPatch(s, f, tone, punch, tail, vel) {
    const bright = Math.pow(2, tone * 1.5), env = 1 + punch * .5, up = Math.max(0, tone), pp = Math.max(0, punch);
    switch (s) {
      case 0: return {o: [['saw', .45, 0], ['sine', .45, 0]], f: ['ladder', (960 * vel + 300) * bright * env, 260 * bright, .09, .45]};   // SUB ORBIT
      case 1: return {o: [['sq', .4, 0], ['sine', .3, 0]], f: ['ladder', f * 14 * bright * env + 400, f * 2.5 * bright + 120, .09, .3], d: 1.2};   // COMET (2.29, replaces ACID RING — Zac: "no ACID noise"): the boogie square bass, a tight pluck
      case 2: { const c = (420 + 520 * vel) * bright; return {o: [['saw', .3, -18], ['saw', .3, 18], ['sine', .4, 0]], f: ['svf', c * (1.9 + 1.2 * pp), c, .05, .5 + .2 * pp]} }   // DARK MATTER
      case 3: return {o: [['sine', .78, 0]], pe: [1.55 + .45 * Math.max(0, punch + .5), .055], d: 1.2 + 2.2 * Math.max(0, tone + .4), b: .12,
                      f: ['svf', 900 * bright + 200, 900 * bright + 200, 1, 0], n: [[1100, .8, .12 * env, .002, .006, 1, 0]]};   // BLACK HOLE (the 808)
      case 4: return {o: [['sine', .85, 0], ['sine', .12 + .1 * up, 1200], ['tri', .06, 3]], f: ['svf', 520 * bright, 520 * bright, 1, 0]};   // EVENT HORIZON
      case 5: return {o: [['tri', .5, 0], ['saw', .22, 4]], pe: [Math.pow(2, 18 / 1200), .06], f: ['svf', 2600 * bright * env * (1 + .9 * pp), 520 * bright, .09, .45],
                      n: [[200, .7, .14 * env, .002, .008, 0, 1]]};   // COSMIC STRING
      case 6: { const c = f * 6 * bright + 180; return {o: [['pulse', .3, 0, .38], ['pulse', .26, 0, .38, .6], ['sine', .16, 0]], f: ['svf', c * 1.8 * env, c, .12, .3]} }   // PULSAR
      case 7: return {o: [['fm', .34, 0, 1, 3.2 * env * (1 + up), .35, .3 + .2 * Math.max(0, tail)], ['fm', .14, 12, 1, 1.2 * env, .1, .5], ['sine', .26, 0]], f: ['svf', f * 14 * bright + 800, f * 14 * bright + 800, 1, 0]};   // NEBULA
      default: { const c = f * 3.4 * bright + 90; return {o: [['saw', .42, 0], ['sq', .22, 3]], f: ['ladder', c * 2.2 * env, c, .16, .25]} }   // QUASAR
    }
  }
  /* THE NINE BEDS (2.29). An oscillator can be an object with extras: ae = its own level envelope [start ×, end ×, seconds] (a ring settling, an
     organ's percussion click, a mallet's tick). f 'formant' = two vowel bands in parallel (CHOIR HAZE). tr = tremolo [Hz, depth]. v may hold
     several vibratos (FIREFLIES: tape wow + flutter). dust = vinyl crackle, made right here. Filters that OPEN (c0 < c1) rise to the note's tone. */
  function bedsPatch(s, f, tone, punch, E, midi, sh0) {
    const bright = Math.pow(2, tone * 1.5), env = 1 + punch * .5, up = Math.max(0, tone), fr = clamp(Math.round(sh0 / 10 * 4), 0, 4);
    switch (s) {
      case 0: { const c = 1900 * bright; return {o: [['saw', .13, -11], ['saw', .13, -4], ['saw', .13, 3], ['saw', .13, 10]], f: ['svf', c * .6, c, (.2 + E.a * 1.5) / 3, .1]} }   // TIDAL PAD
      case 1: { const I = .8 + fr * .55; return {o: [{t: 'fm', lv: .3 * env, det: 3, ratio: 2, i0: I, i1: I, fall: 1, ae: [1, .035 / .3, .35]}, ['sine', .36, 0], {t: 'sine', lv: .07 * env, det: 0, mul: 4.07, ae: [1, .007, .05]}],
                       f: ['svf', 6000 * bright, 6000 * bright, 1, 0]} }   // SEA GLASS
      case 2: { const vq = clamp(sh0 / 10 * 4, 0, 3.999), vi = vq | 0, vu = vq - vi, F1 = VOWEL[vi][0] + (VOWEL[vi + 1][0] - VOWEL[vi][0]) * vu, F2 = VOWEL[vi][1] + (VOWEL[vi + 1][1] - VOWEL[vi][1]) * vu;
        return {o: [['saw', .14, -9], ['saw', .14, 0], ['saw', .14, 9], {t: 'sine', lv: .13, det: 0, raw: 1}], f: ['formant', F1 + (midi % 12) * 12, F2 + (midi % 12) * 18, 3.2, 5, .7]} }   // CHOIR HAZE
      case 3: return {o: [['saw', .16, 0], ['saw', .08, 1200], ['pulse', .05, 0, .38]], f: ['svf', 4500 * bright, 4500 * bright, 1, 0], v: [5.8, 3, .2]};   // NORTHERN LIGHTS (2.29, rebuilt — no more supersaw): the string machine, in tune, made wide by the ensemble
      case 4: return {o: [['fm', .38, 0, 1, 1.6 * env * (1 + up), .15, .25], {t: 'fm', lv: .05, det: 0, ratio: 14, i0: 1.2 * env, i1: 0, fall: .02}], f: ['svf', 4200 * bright, 4200 * bright, 1, 0], tr: [4.5, .25]};   // RAIN KEYS
      case 5: return {o: [['sine', .22, 0], {t: 'sine', lv: .16, det: 0, mul: 2}, {t: 'sine', lv: .08, det: 0, mul: 3}, {t: 'sine', lv: .07, det: 0, mul: 4}, {t: 'sine', lv: .03, det: 0, mul: 8},
                       {t: 'sine', lv: .16 * env, det: 0, mul: 3, ae: [1, .0125, .045]}], f: ['svf', 5200 * bright, 5200 * bright, 1, 0], v: [[6.2, 8, 0]]};   // WIND ORGAN
      case 6: { const c = 1800 * bright; return {o: [['tri', .2, -6], ['tri', .2, 6], ['sine', .1, 0]], f: ['svf', c * .5, c, (.6 + E.a * 2) / 3, 0],
                       n: [[f, 3, .05, .4, 0, 0, 1], [5200, .6, .09 * (1 + up), .5, 0, 1, 0]]} }   // MORNING FOG
      case 7: return {o: [['sine', .34, 0], {t: 'sine', lv: .012 + .02 * up, det: 0, mul: 2}, ['tri', .05, 0]], f: ['svf', 2800 * bright, 2800 * bright, 1, 0], v: [[.6, 7, 0], [6.5, 2.5, 0]], tr: [8.5 + rnd(), .06], dust: .045};   // FIREFLIES
      default: return {o: [['sine', .4, 0], {t: 'sine', lv: .07, det: 0, mul: 2}, {t: 'sine', lv: .02, det: 0, mul: 3.01}, {t: 'sine', lv: .09 * env, det: 0, mul: 4.2, ae: [1, .0055, .012]}],
                       pe: [Math.pow(2, 70 * env / 1200), .05], f: ['svf', 5200 * bright, 5200 * bright, 1, 0], n: [[260, 1.1, .5 * env, .002, .018, 1, 0]]};   // DRIFTWOOD
    }
  }
  const patchFor = (ev, tone, punch, tail) => ev.eng === 0 ? bassPatch(ev.snd, ev.f, tone, punch, tail, ev.vel || .8) : ev.eng === 1 ? bedsPatch(ev.snd, ev.f, tone, punch, ev.E, ev.midi || 60, ev.sh[0]) : leadPatch(ev.snd, ev.f, tone, punch);

  class Voice {
    constructor(ev, sr) {
      this.ev = ev; this.sr = sr; this.t = 0; this.n = 0; this.lv = ev.lv; this.done = false; this.fade = 1; this.fading = 0;
      const sh = ev.sh, tone = (sh[0] - 5) / 5, punch = (sh[1] - 5) / 5, tail = (sh[3] - 5) / 5, P = patchFor(ev, tone, punch, tail);
      this.P = P; this.drift = ev.eng === 0 ? 0 : (ev.rnd - .5) * 6; this.wander = rnd() * 100;
      const p = clamp(ev.pan, -1, 1); this.pl = Math.cos((p + 1) * Math.PI / 4); this.pr = Math.sin((p + 1) * Math.PI / 4);
      this.osc = [];
      for (const o of P.o) {
        if (o[0] === 'super') { const n = 7, spread = o[2], width = o[3];   // seven saws fanned across the stereo field, the middle one loudest
          for (let i = 0; i < n; i++) { const u = i / (n - 1) * 2 - 1, pan = clamp(p + u * width, -1, 1);
            this.osc.push({type: 'saw', lv: o[1] * (i === 3 ? 1.25 : .9), det: u * spread + (rnd() - .5) * 2, ph: rnd(), pl: Math.cos((pan + 1) * Math.PI / 4), pr: Math.sin((pan + 1) * Math.PI / 4)}) } }
        else if (!Array.isArray(o)) this.osc.push({type: o.t, lv: o.lv, det: o.det || 0, w: o.w, hz: 0, mul: o.mul || 1, ratio: o.ratio, i0: o.i0, i1: o.i1, fall: o.fall, ae: o.ae, raw: o.raw, ph: 0, mph: 0, pl: this.pl, pr: this.pr});
        else this.osc.push({type: o[0], lv: o[1], det: o[2], w: o[3], hz: o[0] === 'fm' ? 0 : o[4] || 0, mul: 1, ratio: o[3], i0: o[4], i1: o[5], fall: o[6], ph: o[0] === 'sine' || o[0] === 'fm' ? 0 : rnd(), mph: 0, pl: this.pl, pr: this.pr});
      }
      // filter state: SVF (ic1, ic2) or ladder (s1..s4)
      this.fs = [0, 0, 0, 0]; this.fsl = [0, 0, 0, 0]; this.fsr = [0, 0, 0, 0]; this.G = 0; this.k = 0; this.ft = P.f ? P.f[0] : '';
      this.noise = (P.n || []).map(n => ({hz: n[0], q: n[1], lv: n[2], a: n[3], d: n[4], post: n[5], pre: n[6], ic1: 0, ic2: 0}));
      this.env = 0; this.stage = 0; this.E = ev.E; this.off = Math.max(1, Math.round((ev.off - ev.t) * sr));
      this.aInc = 1 / Math.max(1, ev.E.a * sr); this.dK = Math.exp(-1 / Math.max(1, ev.E.d * sr)); this.rK = Math.exp(-1 / Math.max(1, ev.E.r / 3 * sr));
      this.mul = new Float32Array(this.osc.length).fill(1); this.ctl = 0;
    }
    control() {   // every 16 samples: pitch (drift, vibrato, glide), filter coefficients
      const ev = this.ev, t = this.t, P = this.P, sr = this.sr;
      let cents = this.drift + (ev.eng === 0 ? 0 : Math.sin(TAU * .17 * t + this.wander) * 1.2);
      if (P.v) for (const [hz, c, after] of (Array.isArray(P.v[0]) ? P.v : [P.v])) if (t > after) cents += Math.min(1, (t - after) / .25) * c * Math.sin(TAU * hz * (t - after));
      let g = 1; if (ev.gf && t < ev.gs) g = Math.pow(ev.gf / ev.f, 1 - t / ev.gs);
      else if (!ev.gf && P.pe && t < P.pe[1]) g = Math.pow(P.pe[0], 1 - t / P.pe[1]);   // the pitch envelope (an 808 falling into its note); a glide replaces it
      for (let i = 0; i < this.osc.length; i++) { const o = this.osc[i]; o.inc = (ev.f * o.mul * g * Math.pow(2, (cents + o.det) / 1200) + (o.hz || 0)) / sr; o.lvNow = o.ae ? o.lv * (o.ae[1] + (o.ae[0] - o.ae[1]) * Math.exp(-t / o.ae[2])) : o.lv; if (o.type === 'fm') o.minc = o.inc * o.ratio }
      this.fdt = this.osc.length ? this.osc[0].inc : ev.f / sr;
      /* the cutoff tops out at 16 kHz, and resonance eases off as it climbs past 8 kHz (as the circuit's does): no whine singing up near the top of
         hearing on bright, high notes */
      if (P.f) { const [type, c0, c1, tau, res] = P.f, fc = clamp(c1 * Math.pow(c0 / c1, Math.exp(-t / tau)), 20, Math.min(16000, sr * .45)), w = Math.tan(Math.PI * fc / sr), ease = 1 - .75 * clamp((fc - 8000) / 8000, 0, 1);
        if (type === 'formant') { const [, F1, F2, q1, q2] = P.f; this.fm1 = this.bp(F1, q1); this.fm2 = this.bp(F2, q2) }
        else if (type === 'ladder') { this.G = w / (1 + w); this.k = res * 3.9 * ease } else { const k = 2 - 2 * res * .98 * ease; this.a1 = 1 / (1 + w * (w + k)); this.a2 = w * this.a1; this.a3 = w * this.a2; this.sk = k } }
      for (const n of this.noise) { const w = Math.tan(Math.PI * clamp(n.hz, 30, sr * .45) / sr), k = 1 / n.q; n.a1 = 1 / (1 + w * (w + k)); n.a2 = w * n.a1; n.a3 = w * n.a2; n.k = k }
    }
    /* one sample through the filter, with its own memory s. LADDER: four one-pole stages with the resonance fed back through a soft saturator,
       solved without the usual one-sample delay (zero-delay feedback), so it tunes and resonates like the circuit. SVF: the state-variable form. */
    flt(x, s) {
      if (this.ft === 'ladder') { const G = this.G, b1 = (1 - G) * s[0], b2 = (1 - G) * s[1], b3 = (1 - G) * s[2], b4 = (1 - G) * s[3], G2 = G * G, G4 = G2 * G2;
        const y4 = (G4 * x + G2 * G * b1 + G2 * b2 + G * b3 + b4) / (1 + this.k * G4), u = sat((x - this.k * y4) * (1 + this.k * .35));
        let v = G * (u - s[0]), y = v + s[0]; s[0] = y + v; v = G * (y - s[1]); y = v + s[1]; s[1] = y + v; v = G * (y - s[2]); y = v + s[2]; s[2] = y + v; v = G * (y - s[3]); y = v + s[3]; s[3] = y + v; return y }
      if (this.ft === 'formant') { const a = this.svfStep(x, this.fm1, s, 0), b = this.svfStep(x, this.fm2, s, 2); return a + b * this.P.f[5] }
      if (this.ft === 'svf') { const v3 = x - s[1], v1 = this.a1 * s[0] + this.a2 * v3, v2 = s[1] + this.a2 * s[0] + this.a3 * v3; s[0] = 2 * v1 - s[0]; s[1] = 2 * v2 - s[1]; return v2 }
      return x }
    bp(hz, q) { const w = Math.tan(Math.PI * clamp(hz, 30, this.sr * .45) / this.sr), k = 1 / q, a1 = 1 / (1 + w * (w + k)); return [a1, w * a1, w * w * a1] }
    svfStep(x, c, s, o) { const v3 = x - s[o + 1], v1 = c[0] * s[o] + c[1] * v3, v2 = s[o + 1] + c[1] * s[o] + c[2] * v3; s[o] = 2 * v1 - s[o]; s[o + 1] = 2 * v2 - s[o + 1]; return v1 }
    render(L, R, from, to) {
      const P = this.P, sr = this.sr, svf = P.f && P.f[0] === 'svf', drive = P.d || 0;
      for (let i = from; i < to; i++) {
        if ((this.ctl++ & 15) === 0) this.control();
        // amplitude envelope: linear attack, exponential decay to sustain, exponential release from the note-off
        if (this.n === this.off) this.stage = 3;
        if (this.stage === 0) { this.env += this.aInc; if (this.env >= 1) { this.env = 1; this.stage = 1 } }
        else if (this.stage === 1) this.env = this.E.s + (this.env - this.E.s) * this.dK;
        else if (this.stage === 3) { this.env *= this.rK; if (this.env < 1e-5) { this.done = true; return } }
        if (this.fading) { this.fade -= this.fading; if (this.fade <= 0) { this.done = true; return } }
        let mono = 0, sl = 0, sr2 = 0, pre = 0, rawSum = 0;
        for (const o of this.osc) { let y; const dt = o.inc;
          if (o.type === 'saw') { y = 2 * o.ph - 1 - blep(o.ph, dt) }
          else if (o.type === 'pulse' || o.type === 'sq') { const w = o.type === 'sq' ? .5 : o.w; let q = o.ph - w; if (q < 0) q += 1; y = (o.ph < w ? 1 : -1) + blep(o.ph, dt) - blep(q, dt) - (2 * w - 1) }
          else if (o.type === 'tri') y = 1 - 4 * Math.abs(o.ph - .5);
          else if (o.type === 'fm') { const I = o.i1 + (o.i0 - o.i1) * Math.exp(-this.t / Math.max(.001, o.fall)); y = Math.sin(TAU * o.ph + I * Math.sin(TAU * o.mph)); o.mph += o.minc; if (o.mph >= 1) o.mph -= 1 }
          else y = Math.sin(TAU * o.ph);
          o.ph += dt; if (o.ph >= 1) o.ph -= 1;
          const ol = o.lvNow === undefined ? o.lv : o.lvNow; if (o.raw) rawSum += y * ol; else if (o.pl === this.pl) mono += y * ol; else { sl += y * ol * o.pl; sr2 += y * ol * o.pr } }
        // noise layers: white noise through a band-pass; some go into the filter, some (air, chiff) sit on top of it
        let post = 0;
        for (const n of this.noise) { const lvT = this.t < n.a ? this.t / n.a : n.d ? Math.exp(-(this.t - n.a) / n.d) : 1, w = (rnd() * 2 - 1) * n.lv * lvT;
          const v3 = w - n.ic2, v1 = n.a1 * n.ic1 + n.a2 * v3, v2 = n.ic2 + n.a2 * n.ic1 + n.a3 * v3; n.ic1 = 2 * v1 - n.ic1; n.ic2 = 2 * v2 - n.ic2; if (n.pre) pre += v1; else post += v1 }
        // the filter runs on the middle signal; the fanned supersaw (already split left / right) runs through its own left and right copies of it
        let ym = this.flt(mono + pre, this.fs), yl = sl, yr = sr2;
        if ((sl || sr2) && svf) { yl = this.flt(sl, this.fsl); yr = this.flt(sr2, this.fsr) }
        if (drive) { const b = P.b || 0; ym = (sat(drive * (ym + b)) - sat(drive * b)) / sat(drive) }
        ym += rawSum;
        if (P.dust) { if (rnd() < 9 / sr) { this.dk = 0; this.da = (rnd() * .8 + .2) * (rnd() < .5 ? -1 : 1) } if (this.dk !== undefined && this.dk < 60) { post += P.dust * this.da * Math.exp(-this.dk / 12) * Math.sin(TAU * 2500 * this.dk / sr); this.dk++ } }   // vinyl dust: a soft, rounded tick around 2.5 kHz, like a real record (not a hard digital edge)
        const trem = P.tr ? 1 - P.tr[1] * .5 * (1 - Math.sin(TAU * P.tr[0] * this.t)) : 1;
        const a = this.env * this.lv * this.fade * trem;
        L[i] += ((ym + post) * this.pl + yl) * a; R[i] += ((ym + post) * this.pr + yr) * a;
        this.n++; this.t = this.n / sr;
      }
    }
  }

  class ArpSynth extends AudioWorkletProcessor {
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.q = (po.events || []).slice().sort((a, b) => a.t - b.t); this.v = []; this.offline = !!po.offline;
      this.port.onmessage = e => { const ev = e.data; if (ev.cmd === 'stop') { this.v.forEach(x => { x.fading = 1 / (sampleRate * .03) }); this.q.length = 0; return } let i = this.q.length; while (i > 0 && this.q[i - 1].t > ev.t) i--; this.q.splice(i, 0, ev) } }
    process(ins, outs) {
      const out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, f0 = currentFrame;
      while (this.q.length && Math.round(this.q[0].t * sampleRate) < f0 + N) { const ev = this.q.shift(), at = Math.max(0, Math.round(ev.t * sampleRate) - f0), v = new Voice(ev, sampleRate); v.at = at; this.v.push(v);
        // voice limit: past 24 the oldest fades out over 10 ms (no click)
        const live = this.v.filter(x => !x.fading); if (live.length > 24) live[0].fading = 1 / (sampleRate * .01) }
      for (const v of this.v) { v.render(L, R, v.at || 0, N); v.at = 0 }
      this.v = this.v.filter(x => !x.done);
      // live, the engine stays on for good; an offline render (EXPORT, the tests) lets it go once its last note has rung out, so its memory is freed
      return !this.offline || this.q.length > 0 || this.v.length > 0;
    }
  }
  registerProcessor('arp-synth', ArpSynth);
}
A.SYNTH_SRC = '(' + dsp.toString() + ')()';
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
