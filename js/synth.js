/* ARPCADE · THE SYNTH ENGINE (2.27, Zac 12-15: "start building everything in the most masterful, sophisticated way possible").
   One polyphonic instrument that runs on the audio thread itself (an AudioWorklet), the way a hardware synth or Serum is built — instead of a
   handful of the browser's stock parts wired up for every note. Everything is computed sample by sample:
     OSCILLATORS  saw, pulse and square with polyBLEP edges (no aliasing hiss on high notes), triangle, sine, and phase-modulation FM for
                  bells and tines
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

  /* THE THIRTEEN LEADS (nine until Build 65). o = oscillators [type, level, detune cents, extra], f = filter, n = noise layers, v = vibrato, d = drive.
     The four dials arrive as tone / punch (-1..1). Values follow the 2.26 designs, so every sound keeps its identity — now with real circuits. */
  function leadPatch(s, f, tone, punch) {
    const bright = Math.pow(2, tone * 1.5), env = 1 + punch * .5, fr = clamp(Math.round((tone + 1) * 2), 0, 4), up = Math.max(0, tone), dn = 1 + .7 * Math.min(0, tone);
    switch (s) {
      case 0: return {o: [['pulse', .24, 0, PW[fr]], ['pulse', .16, 9, PW[Math.max(0, fr - 1)]]], f: ['svf', 9000 * bright * env, 4200 * bright, .05, .3]};   // WINGBEAT
      case 1: { const hk = 1 - .08 * tone; return {tilt: .55, warm: .75, o: [['tri', .24 * hk, -2.4], ['tri', .2 * hk, 2.7], ['sine', .26 * hk, 0], {t: 'saw', lv: .09, det: .9, ae: [2, .22, .28]}, {t: 'sine', lv: .05, det: 1200, ae: [1.5, .25, .45]}],
                      f: ['ladder', 4600 * bright * env, 1000 * bright, .32, .1], kt: [523, .6], n: [[-2.4, 1.3, .12 * env, .001, .02, 1, 0]], v: [[.55, 4.5, 0], [6.4, 1, 0]]} }   // SEPIA PIANO (Build 55; hk holds its level as TONE opens the filter): a felt-hammered upright on old tape — two strings a hair apart (their slow beating is the piano's shimmer), the hammer's brightness fading faster than the note, a soft thump on the front, a slow wow and a little flutter
      case 2: { const vq = clamp(.6 + (tone + 1) * 1.3, 0, 3.999), vi = vq | 0, vu = vq - vi, F1 = VOWEL[vi][0] + (VOWEL[vi + 1][0] - VOWEL[vi][0]) * vu, F2 = VOWEL[vi][1] + (VOWEL[vi + 1][1] - VOWEL[vi][1]) * vu;   // PRISM (2.29, replaces STARBURST — Zac: no EDM)
        return {o: [['saw', .26, -7], ['saw', .26, 7], ['pulse', .1, 0, .38], {t: 'saw', lv: .07, det: 1200}, {t: 'sine', lv: .12, det: 0, raw: 1}], f: ['formant', F1, F2, 4, 6, .8], kt: [523, .7], fl: [.2, .1], n: [[3000, .7, .03, .05, 0, 1, 0]], v: [5.5, 10, .25]} }   // a voice: vowels that morph with TONE, an octave harmony above, breath
      case 3: return {o: [['pulse', .3, 0, tone < 0 ? .38 - .12 * tone : .38 - .255 * tone]], f: ['svf', 12000, 12000, 1, 0], v: [5.8, 12, .18]};   // SQUARE ROOT: TONE is the pulse's width, all the way — a full hollow square at 0, the arcade pulse at 5, a thin nasal reed at 10 (it used to reach only three of its five widths)
      case 4: return {o: [['fm', .4 / (1 + .45 * up), 0, 3.5, 2.4 * env * (1 + up), .2, .35], ['sine', .06, 1200]], f: ['svf', 9000 * bright, 9000 * bright, 1, 0]};   // CRYSTAL BELL (level held as TONE brightens it)
      case 5: return {o: [['saw', .16, -10.5], ['saw', .16, 10.5], ['pulse', .08, 1200, .38], ['fm', .1, 0, 4, .9 * env, 0, .06]], f: ['ladder', 9000 * bright * env, 1600 * bright, .12, .25], kt: [523, .6]};   // KALEIDOSCOPE
      case 6: return {tilt: .5 + .5 * (1 - dn), warm: .8, o: [['sine', .42, 0], ['sine', .025 * (1 + 3 * up) * dn * dn, 1200]], v: [5.2, 6, .3]};   // CIRCLE
      case 7: return {tilt: .7, o: [['tri', .3, 0], ['saw', .1, 0]], f: ['svf', f * 2.6 * bright + 400, f * 2.6 * bright + 400, 1, .1],
                      n: [[f * 2.1, 1.6, .05 * (1 + up), .08, 0, 1, 0], [f * 3, 2, .25 * env, .003, .025, 1, 0]], v: [5.4, 7, .22]};   // SPIRAL
      case 8: { const c = f * 5 * bright + 300; return {o: [['saw', .26, 0], ['sq', .16, 5]], f: ['ladder', c * 1.7 * env, c, .2, .5], v: [5, 5, .4], d: 1.4} }   // MOBIUS
      /* (Build 65, Zac 12-18: "subtle, nuanced, heavy, badass, understated ... sophisticated, like Bonobo ... a nylon guitar for the lead that has
         some artifacts and reversals in it") */
      case 9: { const bt = Math.pow(2, tone * .7); return {tilt: .55, o: [{t: 'ks', lv: .62 / (1 + .15 * up) /* (Build 67 audit) TONE above 5 no longer lifts the level past the 4 dB the dials are held to */, det: 0, ks: [.42 + .16 * up, 1.7, .4, .21, .3]}, {t: 'tri', lv: .07, det: 0, ae: [0, 1, .32]}, {t: 'sine', lv: .035, det: 1200, ae: [0, 1, .5]}],
                      f: ['svf', 5600 * bt, 3200 * bt, .18, .08], v: [[.45, 4, 0], [1.7, 1.6, 0]], grit: [3, 300, .2 + .15 * up], dust: .012, n: [[f * 2.2, 1.2, .1 * env, .001, .012, 1, 0]]} }   // (TONE reaches less far here: a plucked string's level follows its brightness) HELIX: a nylon string, plucked with a fingertip (a real plucked string, not an imitation), and its ghost — the same note swelling up BACKWARDS under it as the pluck dies — on a sampler with a little grit and a tape that wanders
      case 10: { const bt = Math.pow(2, tone * .6); return {tilt: .6, o: [['saw', .26, 0], ['saw', .14, 5], ['sine', .12, 0]], f: ['ladder', 620 * bt, 2300 * bt * env, .07, .12], kt: [523, .55], n: [[f * 2.5, 1.4, .035, .03, .25, 1, 0]], v: [[5.1, 9, .3]], d: 1.15} }   // (TONE reaches less far: the level holds) VERTEX: a muted flugelhorn — the tone blooms open as the breath arrives, a little air on top, a late, slow vibrato
      case 11: return {o: [['sine', .4, 0], {t: 'sine', lv: .11 * env, det: 0, mul: 3.92, ae: [1, .05, .35]}, {t: 'sine', lv: .04 * env, det: 0, mul: 9.8, ae: [1, 0, .08]}], f: ['svf', 6000 * bright, 6000 * bright, 1, 0], tr: [5.2, .35], n: [[2200, .9, .1 * env, .001, .006, 1, 0]]};   // SPHERE: a vibraphone with soft yarn mallets and its motor turning — a warm bar, its overtones fading fast, the slow pulse of the fans
      case 12: return {o: [['saw', .24, -4], ['saw', .24, 4], {t: 'pulse', lv: .06, det: 0, w: .25}], f: ['formant', 480, 1350, 3, 4, .7], kt: [262, .5], fl: [.15, .06], n: [[f * 3, 1.6, .025, .08, 0, 1, 0]], v: [[5.3, 13, .22]], d: 1.1};   // TORUS: a bowed string, a cello's solo voice — the body's two resonances, the rosin's whisper on the bow, vibrato that arrives after the note
      default: return leadPatch(8, f, tone, punch)
    }
  }

  /* THE THIRTEEN BASSES (2.27; thirteen from Build 65). pe = pitch envelope [start ratio, seconds] · d / b = drive and its lopsidedness (warmth a phone can hear) ·
     an oscillator's 5th value is a detune in Hz (PULSAR: two pulses 0.6 Hz apart, so the pulse seems to breathe). Mono, dead centre. */
  function bassPatch(s, f, tone, punch, tail, vel) {
    const bright = Math.pow(2, tone * 1.5), env = 1 + punch * .5, up = Math.max(0, tone), pp = Math.max(0, punch), ti = tone < 0 ? 1 + .6 * tone : 1 + tone;   // ti: an FM sound's brightness, both ways from the centre
    switch (s) {
      case 0: return {o: [['saw', .45, 0], ['sine', .45, 0]], f: ['ladder', (960 * vel + 300) * bright * env, 260 * bright, .09, .45], kt: [65, .8]};   // SUB ORBIT
      case 1: return {tilt: .6, o: [['sq', .4, 0], ['sine', .3, 0]], f: ['ladder', f * 14 * bright * env + 400, f * 2.5 * bright + 120, .09, .3], d: 1.2};   // COMET (2.29, replaces ACID RING — Zac: "no ACID noise"): the boogie square bass, a tight pluck
      case 2: { const c = (420 + 520 * vel) * bright; return {tilt: .5, o: [['saw', .3, -18], ['saw', .3, 18], ['sine', .4, 0]], f: ['svf', c * (1.9 + 1.2 * pp), c, .05, .5 + .2 * pp], kt: [65, .6]} }   // DARK MATTER
      case 3: { const dr = tone > -.4 ? 1.2 + 2.2 * (tone + .4) : 1.2 + .7 * (tone + .4); return {o: [['sine', .78 * Math.pow(1.2 / dr, .35), 0]], pe: [1.55 + .45 * Math.max(0, punch + .5), .055], d: dr, b: .12,
                      f: ['svf', 900 * bright + 200, 900 * bright + 200, 1, 0], n: [[1100, .8, .12 * env, .002, .006, 1, 0]]} }   // BLACK HOLE (the 808); its level held as TONE adds drive
      case 4: return {o: [['sine', .85, 0], ['sine', .12 + .1 * up, 1200], ['tri', .06, 3]], f: ['svf', 520 * bright, 520 * bright, 1, 0]};   // EVENT HORIZON
      case 5: return {tilt: .6, o: [['tri', .5, 0], ['saw', .22, 4]], pe: [Math.pow(2, 18 / 1200), .06], f: ['svf', 2600 * bright * env * (1 + .9 * pp), 520 * bright, .09, .45], kt: [65, .6],
                      n: [[200, .7, .14 * env, .002, .008, 0, 1]]};   // COSMIC STRING
      case 6: { const c = f * 6 * bright + 180; return {o: [['pulse', .3, 0, .38], ['pulse', .26, 0, .38, .6], ['sine', .16, 0]], f: ['svf', c * 1.8 * env, c, .12, .3]} }   // PULSAR
      case 7: return {o: [['fm', .34 * (1 + .27 * punch), 0, 1, 3.2 * env * ti, .35, .3 + .2 * Math.max(0, tail)], ['fm', .14, 12, 1, 1.2 * env * (tone < 0 ? ti : 1), .1, .5], ['sine', .26, 0]], f: ['svf', f * 14 * bright + 800, f * 14 * bright + 800, 1, 0]};   // NEBULA
      case 8: { const c = f * 3.4 * bright + 90; return {o: [['saw', .42, 0], ['sq', .22, 3]], f: ['ladder', c * 2.2 * env, c, .16, .25]} }   // QUASAR
      /* (Build 65, Zac 12-18: "for the bass, I love like subs and resynths ... think Charlesthefirst, super deep ... organic, evolving, beautiful sounds
         and like deep, nasty basses") — and every one of them only ever sounds its own note: their moving partials are octaves and fifths */
      case 9: { const c = (f * 4 + 140) * bright * env; return {o: [['saw', .3, -9], ['saw', .3, 9], ['sine', .42, 0]], f: ['ladder', c * 1.6, c, .25, .3], kt: [65, .4], fl: [.11, .45], d: 1.25, b: .06} }   // DARK FLOW: the reese — two saws a few cents apart, so the bass slowly rolls against itself, under a ladder filter that drifts on its own; a pure sub holds the floor
      case 10: return {warm: .6, o: [['sine', .5, 0], {t: 'sine', lv: .2, det: 0, mul: 2, am: [.13, .8]}, {t: 'sine', lv: .14, det: 0, mul: 3, am: [.07, .9]}, {t: 'sine', lv: .1, det: 0, mul: 4, am: [.19, .9]}, {t: 'sine', lv: .06, det: 0, mul: 6, am: [.05, 1]}, {t: 'saw', lv: .05, det: 4, am: [.09, .7]}],
                       f: ['svf', (f * 6 + 300) * bright, (f * 6 + 300) * bright, 1, .15], d: 1.15};   // SOLAR WIND: a resynthesised sub — the note rebuilt from its partials, each one breathing in and out on its own slow cycle, so the bass is never quite the same twice
      case 11: return {o: [['fm', .34, 0, 1, 1.4 * env * (1 + up), .5, .6], {t: 'fm', lv: .16, det: 3, ratio: 2, i0: .9, i1: .9, fall: 1, am: [.17, .7]}, ['sine', .36, 0]], f: ['ladder', (f * 9 + 300) * bright * env, (f * 5 + 200) * bright, .12, .3], kt: [65, .5], d: 1.5, b: .1};   // MAGNETAR: an FM bass with weight — a growl that bites then settles, a second voice an octave up that swells and recedes, a sub underneath, warmed by a lopsided drive
      case 12: return {tilt: .5, o: [{t: 'ks', lv: .62, det: 0, ks: [.28 + .14 * up, 1.3, .8, .22]}, ['sine', .22, 0]], f: ['svf', 1800 * bright * env, 900 * bright, .2, .2], n: [[140, 1.2, .25 * env, .002, .03, 1, 0]], pe: [Math.pow(2, 12 / 1200), .05]};   // ECLIPSE: an upright bass — a fingered string (really plucked), the thump of the fingertip on it, the body under it, the pitch settling as the string does
      default: return bassPatch(8, f, tone, punch, tail, vel)
    }
  }
  /* THE THIRTEEN BEDS (2.29; thirteen from Build 65). An oscillator can be an object with extras: ae = its own level envelope [start ×, end ×, seconds] (a ring settling, an
     organ's percussion click, a mallet's tick). f 'formant' = two vowel bands in parallel (CHOIR HAZE). tr = tremolo [Hz, depth]. v may hold
     several vibratos (FIREFLIES: tape wow + flutter). dust = vinyl crackle, made right here. Filters that OPEN (c0 < c1) rise to the note's tone. */
  function bedsPatch(s, f, tone, punch, E, midi, sh0) {
    const bright = Math.pow(2, tone * 1.5), env = 1 + punch * .5, up = Math.max(0, tone), fr = clamp(Math.round(sh0 / 10 * 4), 0, 4), dn = 1 + .7 * Math.min(0, tone), ti = tone < 0 ? 1 + .6 * tone : 1 + tone;
    switch (s) {
      case 0: { const c = 1900 * bright; return {o: [['saw', .13, -11], ['saw', .13, -4], ['saw', .13, 3], ['saw', .13, 10]], f: ['svf', c * .6, c, (.2 + E.a * 1.5) / 3, .1], kt: [220, .5], fl: [.13, .25]} }   // TIDAL PAD
      case 1: { const I = .8 + fr * .55; return {o: [{t: 'fm', lv: .3 * env, det: 3, ratio: 2, i0: I, i1: I, fall: 1, ae: [1, .035 / .3, .35]}, ['sine', .36, 0], {t: 'sine', lv: .07 * env, det: 0, mul: 4.07, ae: [1, .007, .05]}],
                       f: ['svf', 6000 * bright, 6000 * bright, 1, 0]} }   // SEA GLASS
      case 2: { const vq = clamp(sh0 / 10 * 4, 0, 3.999), vi = vq | 0, vu = vq - vi, F1 = VOWEL[vi][0] + (VOWEL[vi + 1][0] - VOWEL[vi][0]) * vu, F2 = VOWEL[vi][1] + (VOWEL[vi + 1][1] - VOWEL[vi][1]) * vu;
        return {o: [['saw', .14, -9], ['saw', .14, 0], ['saw', .14, 9], {t: 'sine', lv: .13, det: 0, raw: 1}], f: ['formant', F1 + (midi % 12) * 12, F2 + (midi % 12) * 18, 3.2, 5, .7], kt: [220, .25], fl: [.11, .08]} }   // CHOIR HAZE
      case 3: return {o: [['saw', .16, 0], ['saw', .08, 1200], ['pulse', .05, 0, .38]], f: ['svf', 4500 * bright, 4500 * bright, 1, 0], fl: [.09, .2], v: [5.8, 3, .2]};   // NORTHERN LIGHTS (2.29, rebuilt — no more supersaw): the string machine, in tune, made wide by the ensemble
      case 4: return {o: [['fm', .38, 0, 1, 1.6 * env * ti, .15, .25], {t: 'fm', lv: .05, det: 0, ratio: 14, i0: 1.2 * env, i1: 0, fall: .02}], f: ['svf', 4200 * bright, 4200 * bright, 1, 0], tr: [4.5, .25]};   // RAIN KEYS
      case 5: return {tilt: 1, o: [['sine', .22, 0], {t: 'sine', lv: .16, det: 0, mul: 2}, {t: 'sine', lv: .08, det: 0, mul: 3}, {t: 'sine', lv: .07, det: 0, mul: 4}, {t: 'sine', lv: .03, det: 0, mul: 8},
                       {t: 'sine', lv: .16 * env, det: 0, mul: 3, ae: [1, .0125, .045]}], f: ['svf', 5200 * bright, 5200 * bright, 1, 0], v: [[6.2, 8, 0]]};   // WIND ORGAN
      case 6: { const c = 1800 * bright; return {tilt: .7, o: [['tri', .2, -6], ['tri', .2, 6], ['sine', .1, 0]], f: ['svf', c * .5, c, (.6 + E.a * 2) / 3, 0], kt: [220, .4], fl: [.07, .3],
                       n: [[f, 3, .05, .4, 0, 0, 1], [5200, .6, .09 * (1 + up), .5, 0, 1, 0]]} }   // MORNING FOG
      case 7: return {tilt: .6 + .4 * (1 - dn), warm: 1, o: [['sine', .34, 0], {t: 'sine', lv: (.012 + .02 * up) * dn * dn, det: 0, mul: 2}, ['tri', .05 * dn * dn, 0]], f: ['svf', 2800 * bright, 2800 * bright, 1, 0], v: [[.6, 7, 0], [6.5, 2.5, 0]], tr: [8.5 + rnd(), .06], dust: .045 * dn};   // FIREFLIES (TONE below 5: a cleaner, older tape — its overtones and its dust fade out)
      case 8: return {tilt: .6 + .4 * (1 - dn), warm: 1, o: [['sine', .4, 0], {t: 'sine', lv: .07 * dn * dn, det: 0, mul: 2}, {t: 'sine', lv: .02 * dn * dn, det: 0, mul: 3.01}, {t: 'sine', lv: .09 * env * dn, det: 0, mul: 4.2, ae: [1, .0055, .012]}],
                       pe: [Math.pow(2, 70 * env / 1200), .05], f: ['svf', 5200 * bright, 5200 * bright, 1, 0], n: [[260, 1.1, .5 * env, .002, .018, 1, 0]]};   // DRIFTWOOD
      /* (Build 65, Zac 12-18: "sophisticated, like Bonobo sounds") */
      case 9: return {tilt: .6, warm: .5, o: [['saw', .12, -5], ['saw', .12, 5], ['tri', .18, 0], {t: 'sine', lv: .05, det: 1200}], f: ['svf', 2400 * bright, 2400 * bright, 1, .05], kt: [220, .35], v: [[.55, 9, 0], [7.2, 2.5, 0]], n: [[2800, .8, .025, .06, 0, 1, 0]], dust: .02};   // MOSS: the tape-loop strings and flute of an old Mellotron — each key its own tape, a little wow and flutter, the breath of the flute on top
      case 10: return {o: [['fm', .34, 0, 1, 1.1 * env * ti, .25, .3], {t: 'pulse', lv: .07 * env, det: 0, w: .32, ae: [1, .2, .25]}, {t: 'fm', lv: .04, det: 0, ratio: 7, i0: .8 * env, i1: 0, fall: .03}], f: ['svf', 3800 * bright, 3800 * bright, 1, 0], tr: [5.5, .22], d: 1.15};   // AMBER: a Wurlitzer — a struck reed that barks when hit hard and mellows as it rings, the amp's tremolo rocking it
      case 11: return {tilt: .6, o: [['sine', .26, -3], ['sine', .26, 3], {t: 'sine', lv: .12, det: 0, mul: 2, am: [.09, .8]}, {t: 'sine', lv: .09, det: 2, mul: 3, am: [.13, .9]}, {t: 'sine', lv: .06, det: -2, mul: 4, am: [.06, .9]}, {t: 'tri', lv: .05, det: 1200, am: [.11, 1]}], f: ['svf', 3200 * bright, 3200 * bright, 1, 0], fl: [.08, .2]};   // CANOPY: a resynthesised pad — pure partials, each breathing on its own slow cycle, so the chord keeps changing colour like light through leaves
      case 12: { const c = 2200 * bright; return {tilt: .6, o: [{t: 'saw', lv: .13, det: -7, ae: [0, 1, .45]}, {t: 'saw', lv: .13, det: 7, ae: [0, 1, .45]}, {t: 'tri', lv: .12, det: -1200, ae: [0, 1, .6]}], f: ['svf', c * .35, c, .5, .15], kt: [220, .4], v: [[.4, 6, 0]], n: [[4200, .7, .05, .6, 0, 1, 0]]} }   // UNDERTOW: every chord swells up BACKWARDS — it rises out of nothing, the filter opening with it, the air of a reversed cymbal over it, and cuts off as the next arrives
      default: return bedsPatch(8, f, tone, punch, E, midi, sh0)
    }
  }
  /* THE SOUND LAB (2.45): a patch handed over whole (js/lab.js), shaped by the dials the same way the engines' own are — TONE moves its filter,
     PUNCH its filter's bite, its short noise strikes and its FM attack */
  function labPatch(L, tone, punch, f) { const bright = Math.pow(2, tone * 1.5), env = 1 + punch * .5, P = JSON.parse(JSON.stringify(L));
    if (P.n) for (const n of P.n) if (n[0] < 0) n[0] = -n[0] * f;   // a noise band given as -k sits at k × the note (breath and air that follow the pitch)
    /* (Build 67 audit) TONE below 5 never closes the filter under the note itself (the top notes of some pads fell silent at TONE 0) · a patch with no filter for TONE to move gets the bright / dark tilt the engines' own sounds use — TONE did nothing at all on 22 of them. At 5 both are exactly as before */
    if (P.f && P.f[0] !== 'formant') { if (tone < 0) { const lo = 1.5 * f / (P.kt ? Math.pow(f / P.kt[0], P.kt[1]) : 1); P.f[1] = Math.max(P.f[1] * bright, Math.min(P.f[1], lo)) * env; P.f[2] = Math.max(P.f[2] * bright, Math.min(P.f[2], lo)) } else { P.f[1] *= bright * env; P.f[2] *= bright } }
    else if (tone && !P.tilt) P.tilt = .5;
    if (P.n) for (const n of P.n) if (n[4] > 0 && n[4] < .06) n[2] *= env;
    for (const o of P.o) { if (Array.isArray(o) && o[0] === 'fm') o[4] *= env; else if (!Array.isArray(o) && o.t === 'fm') o.i0 *= env }
    return P }
  const patchFor = (ev, tone, punch, tail) => ev.lab ? labPatch(ev.lab, tone, punch, ev.f) : ev.eng === 0 ? bassPatch(ev.snd, ev.f, tone, punch, tail, ev.vel || .8) : ev.eng === 1 ? bedsPatch(ev.snd, ev.f, tone, punch, ev.E, ev.midi || 60, ev.sh[0]) : leadPatch(ev.snd, ev.f, tone, punch);

  /* (Build 67 audit) ONE SHAPE FOR EVERY OSCILLATOR, VOICE AND PATCH: each is made with all of its fields at once, in one order, and none is added
     later — so the per-sample loop stays as fast after a hundred different sounds as it is on the first (measured: 3.7 times less work, the output
     the same sample for sample) */
  const mkO = (type, lv, det, w, hz, mul, ratio, i0, i1, fall, ae, am, ks, raw, ph, pl, pr) => ({type, lv, det, w, hz, mul, ratio, i0, i1, fall, ae, am, ks, raw, ph, mph: 0, pl, pr, inc: 0, lvNow: lv, minc: 0, ie: 1, ik: 0, amp: 0, kb: null, kw: 0, klp: 0, kd: 0, kt: 0, kg: 0, kc: 0, kpd: 0});
  /* (Build 67 audit) EVERY NOTE STARTS FROM THE SAME POINT: the oscillators used to start wherever a dice roll put them, so a wave and the pure tone
     under it added on one note and cancelled on the next (the same note, 6 to 18 dB apart on 24 of the 99 sounds). Now the waves start in step with
     each other and a quarter-turn from a pure tone — the two neither add nor cancel, which is the average of what the dice gave */
  const PH0 = (t, w) => t === 'saw' ? .25 : t === 'sq' ? .75 : t === 'pulse' ? (w / 2 + .5) % 1 : 0;
  const PATCH0 = {o: null, f: null, n: null, v: null, kt: null, fl: null, flT: null, pe: null, d: 0, b: 0, tr: null, tilt: 0, warm: 0, grit: null, dust: 0};
  class Voice {
    constructor(ev, sr) {
      this.at = 0; this.gNow = 1; this.fdt = 0; this.fm1 = null; this.fm2 = null; this.fnorm = 1; this.a1 = 0; this.a2 = 0; this.a3 = 0; this.sk = 0; this.lgFrom = 0; this.lgT = undefined; this.lgDur = 0; this.hkTo = undefined; this.hkx = 0; this.dk = undefined; this.da = 0;   // (Build 67 audit) every field a voice may ever carry, from the start
      this.ev = ev; this.sr = sr; this.t = 0; this.n = 0; this.lv = ev.lv; this.done = false; this.fade = 1; this.fading = 0; this.fw = 0;
      const sh = ev.sh, tone = (sh[0] - 5) / 5, punch = (sh[1] - 5) / 5, tail = (sh[3] - 5) / 5, P = Object.assign({}, PATCH0, patchFor(ev, tone, punch, tail));
      this.P = P; this.drift = ev.eng === 0 ? 0 : (ev.rnd - .5) * 6; this.wander = rnd() * 100; this.vv = P.v ? (Array.isArray(P.v[0]) ? P.v : [P.v]) : null;   // (the vibratos, listed once)
      /* (Build 66) VIBRATO (0 = none … 10 = ±40 cents, 5.4 Hz, easing in over a third of a second) and DRIVE (0 = none … 10: a warm saturation, level held) */
      { const vb = Number.isFinite(sh[7]) ? sh[7] / 10 : 0, dr = Number.isFinite(sh[8]) ? sh[8] / 10 : 0; this.vib = 40 * Math.pow(vb, 1.4); this.udr = dr > 0 ? 1 + 7 * Math.pow(dr, 1.3) : 0; this.dpi = 0; this.dpo = 0; this.dpc = 1 - Math.exp(-1 / (sr * .03)) }
      const p = clamp(ev.pan, -1, 1); this.pl = Math.cos((p + 1) * Math.PI / 4); this.pr = Math.sin((p + 1) * Math.PI / 4);
      this.osc = [];
      for (const o of P.o) {
        if (!Array.isArray(o)) this.osc.push(mkO(o.t, o.lv, o.det || 0, o.w, 0, o.mul || 1, o.ratio, o.i0, o.i1, o.fall, o.ae, o.am, o.ks, o.raw, 0, this.pl, this.pr));
        else this.osc.push(mkO(o[0], o[1], o[2], o[3], o[0] === 'fm' ? 0 : o[4] || 0, 1, o[3], o[4], o[5], o[6], undefined, undefined, undefined, undefined, PH0(o[0], o[3]), this.pl, this.pr));
      }
      // filter state: SVF (ic1, ic2) or ladder (s1..s4)
      for (const o of this.osc) if (o.type === 'fm') { o.ie = 1; o.ik = Math.exp(-1 / (Math.max(.001, o.fall) * sr)) }   // an FM index falls from i0 to i1: kept as a running value
      for (const o of this.osc) { if (o.am) o.amp = rnd() * TAU; if (o.type === 'ks') this.ksInit(o, ev.f, sr) }   // (Build 65) a breathing partial starts from its own point · a string is plucked
      this.gi = 0; this.gh = 0;   // (Build 65) grit: the held sample
      this.fs = [0, 0, 0, 0]; this.G = 0; this.k = 0; this.ft = P.f ? P.f[0] : '';
      this.noise = (P.n || []).map(n => ({hz: n[0], q: n[1], lv: n[2] * Math.sqrt(sr / 48000), a: n[3], d: n[4], post: n[5], pre: n[6], ic1: 0, ic2: 0, dv: 1, dk: n[4] ? Math.exp(-1 / (n[4] * sr)) : 1}));
      this.bv = 1; this.bk = Math.exp(-1 / (.012 * sr)); this.dcz = 0; this.dcz2 = 0; this.dcc = 1 - Math.exp(-TAU * 10 / sr);   // the bite's decay · a 10 Hz DC blocker for a lopsided drive
      this.pb = (ev.pb || 0) * .12; this.hph = 0; this.f0inc = ev.f / sr; this.hk = this.hkOf(ev.f); this.hkStep = 1 / (sr * .015);   // the four overtones start at the first one a small speaker plays (~260 Hz): 2–5 for an A2, 7–10 for an E1
      this.ch = ev.ch; this.gv = ev.ch && ev.ch[2] && !ev.ch[2][0] ? 0 : 1; this.gk = 1 - Math.exp(-1 / (sr * .004));   // CHOP (LAB): a gate in time with the tempo, its edges softened (4 ms)
      this.env = 0; this.stage = 0; this.E = ev.E; this.off = Math.max(1, Math.round((ev.off - ev.t) * sr)); this.hold = ev.hold;
      /* (Build 66, Zac 12-18: "a high popping click at every bar reset" — LOCKED ORBIT's accented A0 on a phone speaker) NO NOTE RISES FASTER THAN A
         QUARTER OF ITS OWN CYCLE: a 2 ms attack on a 27.5 Hz note is a step — a speaker that cannot play the note plays only its click. The floor is
         9 ms at A0, 4.5 ms at A1, 2.3 ms at A2 and nothing that matters above (capped at 12 ms) */
      const aMin = Math.min(.012, .25 / Math.max(20, ev.f)); this.aMin = aMin;
      this.aInc = 1 / Math.max(1, Math.max(aMin, ev.E.a) * sr); this.dK = Math.exp(-1 / Math.max(1, ev.E.d * sr)); this.rK = Math.exp(-1 / Math.max(1, ev.E.r / 3 * sr));
      this.mul = new Float32Array(this.osc.length).fill(1); this.ctl = 0; this.flr = .75 + rnd() * .5; this.flp = rnd() * TAU; if (P.fl && P.flT != null) { this.flr = 1; this.flp = TAU * P.fl[0] * P.flT - Math.PI / 2 }   // (a LAB wobble: in time with the bar)
      /* PUNCH, the same gesture on every sound (2.34): above 5 a short, tight transient at the start of the note (the bite); below 5 the start is
         softened. TONE's TILT (sounds marked tilt): the console-style bright/dark control — the top is lifted or lowered around 1.2 kHz, and the
         level is held (it changes the colour, not the volume). */
      this.bite = Math.max(0, punch) * .9; this.soft = Math.max(0, -punch) * .035; this.tk = Math.pow(2, tone * 1.4 * (P.tilt || 0)); this.tn = this.tk > 1 ? 1 / Math.pow(this.tk, .35) : 1; this.warm = P.warm ? 1 + 3 * Math.max(0, tone) * P.warm : 0; this.tl = 0; this.tc = 1 - Math.exp(-TAU * 1200 / sr);
      // (WARMTH, for pure tones: TONE above 5 grows real harmonics with a soft saturation, level held)
      if (this.soft) this.aInc = 1 / Math.max(1, Math.max(aMin, ev.E.a + this.soft) * sr);
      else if (punch > 0 && ev.E.a > .03) this.aInc = 1 / Math.max(1, Math.max(aMin, ev.E.a * (1 - .75 * punch)) * sr);   // a pad's punch: a snappier start
      /* A SLOW ATTACK NEVER MOVES OR STRETCHES A NOTE (Zac 12-16: "it should still keep intact the starting position of every note right? just slower
         onset?"). Every note starts on its step and ends when the pattern says. An attack longer than the note is fitted inside it: the rise takes the
         whole note and arrives exactly as it ends; and the further ATTACK is turned past that point, the later the rise blooms (aw bends the straight
         rise into a curve that hangs back). Notes used to be held on until a long attack had finished, which ran them into each other. */
      { const a = 1 / this.aInc / sr, hold = this.off / sr; this.au = 0; this.aw = 0; if (a > hold) { this.aInc = 1 / Math.max(this.off, Math.round(aMin * sr)) /* (Build 67 audit) a note shorter than the quarter-cycle floor still rises no faster than the floor */; this.aw = Math.min(1, (a / hold - 1) / 3) } }
    }
    /* THE PLUCKED STRING (Build 65, Zac 12-18: "a nylon guitar for the lead that has some artifacts and reversals in it" · an upright for the bass):
       Karplus–Strong. A burst of noise, softened like a fingertip (not a pick) and shaped by where along the string it is plucked, goes round a delay
       line one period long; each time round it is darkened a little (a one-pole low-pass: the damping) and loses a little (so it rings for its T60,
       shorter on higher strings). ks = [damping 0..1, T60 seconds at 110 Hz, softness 0..1, pluck position 0..0.5]. */
    ksInit(o, f, sr) { const [damp, t60, soft, pick] = o.ks, size = Math.ceil(sr / 18) + 4, b = new Float32Array(size), n = Math.max(4, Math.min(size - 2, Math.round(sr / f))), pk = Math.max(1, Math.round(n * pick));
      let lp = 0, mean = 0, mx = 1e-9; for (let i = 0; i < n; i++) { lp += (1 - soft) * ((rnd() * 2 - 1) - lp); b[i] = lp }
      for (let i = n - 1; i >= pk; i--) b[i] -= b[i - pk];
      for (let i = 0; i < n; i++) mean += b[i]; mean /= n; for (let i = 0; i < n; i++) { b[i] -= mean; mx = Math.max(mx, Math.abs(b[i])) } for (let i = 0; i < n; i++) b[i] /= mx;
      o.kb = b; o.kw = n % size; o.klp = 0; o.kd = clamp(damp, .05, 1); o.kt = t60; o.kg = .999; o.kc = o.ks[4] || 0 }   // (Build 67 audit) a fifth value: a soft ceiling on what the string sends out (the loop itself is untouched) — the first trips of a pluck stood 20 dB over its ring, so every note ran the whole instrument into the limiter
    /* LEGATO (Build 50, Zac 12-16: "long tails connecting into the next beat"): a MONO note that arrives while this one is still HELD does not
       strike again — this voice glides to the new pitch (the sound's own glide, or a 20 ms slur) and its envelope flows on, as on a real mono synth */
    legato(ev, at) { const sr = this.sr, dn = this.n > 0 ? at : Math.max(0, at - (this.at || 0));   // (Build 57) a voice that has played a block already: the new note lands exactly `at` samples into this one
      this.lgFrom = this.ev.f * (this.gNow || 1); this.lgT = (this.n + dn) / sr; this.lgDur = ev.gs > 0 ? ev.gs : .02;
      this.ev = Object.assign({}, this.ev, {f: ev.f, midi: ev.midi, t: ev.t, off: ev.off, gf: 0, gs: 0}); this.off = this.n + dn + Math.max(1, Math.round((ev.off - ev.t) * sr)); this.hold = ev.hold;
      this.hkTo = this.hkOf(ev.f); this.hkx = 0 }   // (Build 57) the phone-bass overtones change over by a crossfade, never a jump (a jump was the pop on MONO glides)
    /* THE PHONE-BASS OVERTONES ARE THE NOTE'S OWN OCTAVES (Build 65, Zac 12-18, LOW TIDE DUB: "I need an explanation for what's going on with this
       monophonic issue"). They were four harmonics in a row from the first a small speaker plays — 5, 6, 7 and 8 of a low A are C#, E, G and A: an A7
       chord, and on a phone speaker that chord was most of what you heard (measured: C# 36%, E 33%, G 21%, A 10%). Now they are three octaves of the
       note itself, from the first a small speaker plays: one note on a phone, only higher — the same energy as before, so the bass still carries.
       That is for a MONO sound. A POLY one keeps the old four in a row (Zac 12-18: "if I change it to polyphonic, then hey, I'm open to abstraction and
       harmonics and mud more because I've triggered it on"). */
    hkOf(f) { return Math.max(2, Math.pow(2, Math.ceil(Math.log2(260 / f)))) }   // (Build 66) octaves of the note only, MONO and POLY alike: the same note, never a chord or a second tone
    ot(k, q) { return 1.19 * Math.sin(k * q) + .71 * Math.sin(2 * k * q) + .36 * Math.sin(4 * k * q) }
    control() {   // every 16 samples: pitch (drift, vibrato, glide), filter coefficients
      const ev = this.ev, t = this.t, P = this.P, sr = this.sr;
      let cents = this.drift + (ev.eng === 0 ? 0 : Math.sin(TAU * .17 * t + this.wander) * 1.2);
      if (this.vv) for (const [hz, c, after] of this.vv) if (t > after) cents += Math.min(1, (t - after) / .25) * c * Math.sin(TAU * hz * (t - after));
      if (this.vib) cents += Math.min(1, t / .33) * this.vib * Math.sin(TAU * 5.4 * t + this.wander);
      let g = 1; if (this.lgT !== undefined) { const u = t - this.lgT; g = u <= 0 ? this.lgFrom / ev.f : u < this.lgDur ? Math.pow(this.lgFrom / ev.f, 1 - u / this.lgDur) : 1 }   // LEGATO: from the pitch it was sounding to the new note
      if (ev.gf && t < ev.gs) g = Math.pow(ev.gf / ev.f, 1 - t / ev.gs);   // (Build 66 audit: an `if (pb) … else` here switched the glide and the 808 drop off whenever the phone-bass overtones were on; f0inc follows g below)
      else if (!ev.gf && P.pe && t < P.pe[1]) g = Math.pow(P.pe[0], 1 - t / P.pe[1]);   // the pitch envelope (an 808 falling into its note); a glide replaces it
      this.gNow = g;
      for (let i = 0; i < this.osc.length; i++) { const o = this.osc[i]; o.inc = (ev.f * o.mul * g * Math.pow(2, (cents + o.det) / 1200) + (o.hz || 0)) / sr; o.lvNow = o.ae ? o.lv * (o.ae[1] + (o.ae[0] - o.ae[1]) * Math.exp(-t / o.ae[2])) : o.lv; if (o.type === 'fm') o.minc = o.inc * o.ratio;
        if (o.am) o.lvNow *= 1 - o.am[1] * (.5 + .5 * Math.sin(TAU * o.am[0] * t + o.amp));   // (Build 65) BREATHING: this partial swells and fades on its own slow cycle — a resynthesised sound that keeps evolving
        if (o.type === 'ks') { const hz = Math.max(20, o.inc * sr); o.kg = Math.pow(10, -3 / (o.kt * Math.pow(110 / hz, .4) * hz)); const w = TAU * o.inc, c = 1 - o.kd; o.kpd = Math.atan2(c * Math.sin(w), 1 - c * Math.cos(w)) / w /* (Build 67 audit) the damping filter's own delay AT THE NOTE, not at 0 Hz: the string ran up to 7 cents sharp at the top of its range */ } }
      this.fdt = this.osc.length ? this.osc[0].inc : ev.f / sr;
      this.f0inc = ev.f * g * Math.pow(2, cents / 1200) / sr;   // the note's own fundamental, for the phone-bass overtones (osc 0 may sit an octave off)
      /* the cutoff tops out at 16 kHz, and resonance eases off as it climbs past 8 kHz (as the circuit's does): no whine singing up near the top of
         hearing on bright, high notes */
      /* LIFE (2.36): a pad's filter (or a voice's vowels) drifts very slowly — each voice at its own speed and from its own point, so a held chord keeps
         breathing. fl = [Hz, depth in octaves]. */
      const kt = (P.kt ? Math.pow(ev.f / P.kt[0], P.kt[1]) : 1) * (P.fl ? Math.pow(2, P.fl[1] * Math.sin(TAU * P.fl[0] * this.flr * t + this.flp)) : 1);   // KEY TRACKING (2.34): the filter follows the note, so a sound keeps its character from the bottom of the range to the top
      if (P.f) { const [type, c0, c1, tau, res] = P.f, fc = clamp(c1 * Math.pow(c0 / c1, Math.exp(-t / tau)) * kt, 20, Math.min(16000, sr * .45)), w = Math.tan(Math.PI * fc / sr), ease = 1 - .75 * clamp((fc - 8000) / 8000, 0, 1);
        // (vowels follow high notes up, never down onto a low note's fundamental)
        if (type === 'formant') { const kv = Math.max(kt, P.fl ? .85 : 1), [, F1, F2, q1, q2, g2] = P.f, f1 = F1 * kv, f2 = F2 * kv; this.fm1 = this.bp(f1, q1); this.fm2 = this.bp(f2, q2);
          /* VOICE NORMALIZATION (2.36): how much of the note's harmonic energy (a saw: 1/n) the two vowel bands let through, worked out from their
             response — and evened out, so the voice is equally loud on every vowel and every note */
          let E = 0; const NH = Math.min(64, Math.max(16, Math.ceil(2.5 * Math.max(f1, f2) / ev.f))); /* (Build 67 audit) the sum runs as far as the vowel bands reach: on a low note they sit on harmonics 20 to 60, and stopping at 16 judged the voice quiet and turned it up 13 dB */ for (let n = 1; n <= NH; n++) { const fq = ev.f * n; if (fq > sr * .45) break; const h = this.bpMag(fq / f1, 1 / q1) + g2 * this.bpMag(fq / f2, 1 / q2); E += h * h / (n * n) * (1 + 1.5 * fq * fq / (fq * fq + 2.25e6)) }   // (weighted the way the ear hears: 1.5–5 kHz counts louder)
          this.fnorm = clamp(Math.sqrt(.6 / (E + 1e-6)), .06, 4) }
        else if (type === 'ladder') { this.G = w / (1 + w); this.k = res * 3.9 * ease } else { const k = 2 - 2 * res * .98 * ease; this.a1 = 1 / (1 + w * (w + k)); this.a2 = w * this.a1; this.a3 = w * this.a2; this.sk = k } }
      for (const n of this.noise) { const w = Math.tan(Math.PI * clamp(n.hz, 30, sr * .45) / sr), k = 1 / n.q; n.a1 = 1 / (1 + w * (w + k)); n.a2 = w * n.a1; n.a3 = w * n.a2; n.k = k }
    }
    /* one sample through the filter, with its own memory s. LADDER: four one-pole stages with the resonance fed back through a soft saturator,
       solved without the usual one-sample delay (zero-delay feedback), so it tunes and resonates like the circuit. SVF: the state-variable form. */
    flt(x, s) {
      if (this.ft === 'ladder') { const G = this.G, b1 = (1 - G) * s[0], b2 = (1 - G) * s[1], b3 = (1 - G) * s[2], b4 = (1 - G) * s[3], G2 = G * G, G4 = G2 * G2;
        const y4 = (G4 * x + G2 * G * b1 + G2 * b2 + G * b3 + b4) / (1 + this.k * G4), u = sat((x - this.k * y4) * (1 + this.k * .35));
        let v = G * (u - s[0]), y = v + s[0]; s[0] = y + v; v = G * (y - s[1]); y = v + s[1]; s[1] = y + v; v = G * (y - s[2]); y = v + s[2]; s[2] = y + v; v = G * (y - s[3]); y = v + s[3]; s[3] = y + v; return y }
      if (this.ft === 'formant') { const a = this.svfStep(x, this.fm1, s, 0), b = this.svfStep(x, this.fm2, s, 2); return (a + b * this.P.f[5]) * this.fnorm }
      if (this.ft === 'svf') { const v3 = x - s[1], v1 = this.a1 * s[0] + this.a2 * v3, v2 = s[1] + this.a2 * s[0] + this.a3 * v3; s[0] = 2 * v1 - s[0]; s[1] = 2 * v2 - s[1]; return v2 }
      return x }
    bpMag(x, k) { return x / Math.sqrt((1 - x * x) * (1 - x * x) + k * k * x * x) }   // a band-pass's gain at x = frequency ÷ its centre
    bp(hz, q) { const w = Math.tan(Math.PI * clamp(hz, 30, this.sr * .45) / this.sr), k = 1 / q, a1 = 1 / (1 + w * (w + k)); return [a1, w * a1, w * w * a1] }
    svfStep(x, c, s, o) { const v3 = x - s[o + 1], v1 = c[0] * s[o] + c[1] * v3, v2 = s[o + 1] + c[1] * s[o] + c[2] * v3; s[o] = 2 * v1 - s[o]; s[o + 1] = 2 * v2 - s[o + 1]; return v1 }
    render(L, R, from, to) {
      const P = this.P, sr = this.sr, drive = P.d || 0;
      for (let i = from; i < to; i++) {
        if ((this.ctl++ & 15) === 0) this.control();
        // amplitude envelope: a straight attack (bent late when it has been fitted inside a short note), exponential decay to sustain, exponential release from the note-off
        if (this.n === this.off) this.stage = 3;
        if (this.stage === 0) { this.au += this.aInc; if (this.au >= 1) { this.env = 1; this.stage = 1 } else this.env = this.aw ? this.au * (1 - this.aw + this.aw * this.au * this.au) : this.au }
        else if (this.stage === 1) this.env = this.E.s + (this.env - this.E.s) * this.dK;
        else if (this.stage === 3) { this.env *= this.rK; if (this.env < 1e-4) { this.done = true; return } }   // a voice is let go at -80 dB (it was held to -100: a fifth more work on long tails for nothing anyone hears)
        if (this.fading) { if (this.fw > 0) this.fw--; else { this.fade -= this.fading; if (this.fade <= 0) { this.done = true; return } } }
        let mono = 0, pre = 0, rawSum = 0;
        for (const o of this.osc) { let y; const dt = o.inc;
          if (o.type === 'saw') { y = 2 * o.ph - 1 - blep(o.ph, dt) }
          else if (o.type === 'pulse' || o.type === 'sq') { const w = o.type === 'sq' ? .5 : o.w; let q = o.ph - w; if (q < 0) q += 1; y = (o.ph < w ? 1 : -1) + blep(o.ph, dt) - blep(q, dt) - (2 * w - 1) }
          else if (o.type === 'tri') y = 1 - 4 * Math.abs(o.ph - .5);
          else if (o.type === 'ks') { const b = o.kb, sz = b.length; let r = o.kw - Math.max(2, 1 / dt - o.kpd); while (r < 0) r += sz; const ri = r | 0, i1 = ri + 1 === sz ? 0 : ri + 1;   // (the loop's own delay taken off, so it plays in tune)
            y = b[ri] + (b[i1] - b[ri]) * (r - ri); o.klp += o.kd * (y - o.klp); b[o.kw] = o.klp * o.kg; o.kw = o.kw + 1 === sz ? 0 : o.kw + 1; if (o.kc) y = o.kc * sat(y / o.kc) }
          else if (o.type === 'fm') { const I = o.i1 + (o.i0 - o.i1) * o.ie; o.ie *= o.ik; y = Math.sin(TAU * o.ph + I * Math.sin(TAU * o.mph)); o.mph += o.minc; if (o.mph >= 1) o.mph -= 1 }
          else y = Math.sin(TAU * o.ph);
          o.ph += dt; if (o.ph >= 1) o.ph -= 1;
          const ol = o.lvNow === undefined ? o.lv : o.lvNow; if (o.raw) rawSum += y * ol; else mono += y * ol }
        // noise layers: white noise through a band-pass; some go into the filter, some (air, chiff) sit on top of it
        let post = 0;
        for (const n of this.noise) { let lvT; if (this.t < n.a) lvT = this.t / n.a; else { lvT = n.dv; n.dv *= n.dk } const w = (rnd() * 2 - 1) * n.lv * lvT;
          const v3 = w - n.ic2, v1 = n.a1 * n.ic1 + n.a2 * v3, v2 = n.ic2 + n.a2 * n.ic1 + n.a3 * v3; n.ic1 = 2 * v1 - n.ic1; n.ic2 = 2 * v2 - n.ic2; if (n.pre) pre += v1; else post += v1 }
        // the filter runs on the middle signal; the fanned supersaw (already split left / right) runs through its own left and right copies of it
        let ym = this.flt(mono + pre, this.fs);
        if (drive) { const b = P.b || 0; ym = (sat(drive * (ym + b)) - sat(drive * b)) / sat(drive); if (b) { this.dcz += (ym - this.dcz) * this.dcc; ym -= this.dcz } }   // (a lopsided curve shifts the wave off centre: the offset is taken back out, so it costs no headroom)
        ym += rawSum;
        if (P.grit) { if (--this.gi <= 0) { this.gi = P.grit[0] * sr / 48000; this.gh = Math.round(ym * P.grit[1]) / P.grit[1] } ym += (this.gh - ym) * P.grit[2] }   // (Build 65) ARTIFACTS: a sampler's coarse steps — held every few samples, rounded to a few bits — mixed in under the clean voice
        if (this.ev.lab) { this.dcz2 += (ym - this.dcz2) * this.dcc; ym -= this.dcz2 }   // (2.45.1) a LAB voice never carries a DC offset (a narrow pulse sits off centre — the FLANGER's feedback would pile it up)
        if (P.dust) { if (rnd() < 9 / sr) { this.dk = 0; this.da = (rnd() * .8 + .2) * (rnd() < .5 ? -1 : 1) } if (this.dk !== undefined && this.dk < 60 * sr / 48000) { post += P.dust * this.da * Math.exp(-this.dk / (12 * sr / 48000)) * Math.sin(TAU * 2500 * this.dk / sr); this.dk++ }   /* (Build 67 audit) grit, dust and the noise layers are counted in time, not samples: the same sound at 44.1 and 96 kHz as at 48 */ }   // vinyl dust: a soft, rounded tick around 2.5 kHz, like a real record (not a hard digital edge)
        const trem = P.tr ? 1 - P.tr[1] * .5 * (1 - Math.sin(TAU * P.tr[0] * this.t)) : 1;
        if (this.warm > 1) ym = sat(ym * this.warm) / sat(this.warm * .35) * .35;
        if (this.udr) { const x0 = ym; ym = sat(ym * this.udr) / sat(this.udr * .35) * .35; this.dpi += (x0 * x0 - this.dpi) * this.dpc; this.dpo += (ym * ym - this.dpo) * this.dpc; ym *= Math.sqrt((this.dpi + 1e-9) / (this.dpo + 1e-9)) }   /* (Build 67 audit) the level really is held: the driven sound is brought back to the power it had going in (it moved from -6 to +8 dB, sound by sound) */   // (Build 66) DRIVE   // unity at the voice's working level (about 0.35), so warmth adds harmonics, not loss
        if (P.tilt) { const x = ym + post; this.tl += (x - this.tl) * this.tc; ym = (this.tl + (x - this.tl) * this.tk) * this.tn; post = 0 }
        if (this.pb) { this.hph += this.f0inc; if (this.hph >= 1) this.hph -= 1; const q = TAU * this.hph;   // PHONE BASS (2.41): four quiet overtones of the note (see js/audio.js)
          let o = this.ot(this.hk, q); if (this.hkTo !== undefined && this.hkTo !== this.hk && this.t >= this.lgT) { this.hkx = Math.min(1, this.hkx + this.hkStep); o += (this.ot(this.hkTo, q) - o) * this.hkx; if (this.hkx >= 1) { this.hk = this.hkTo; this.hkx = 0 } }
          ym += this.pb * o }
        if (this.ch) { const x = this.t * this.ch[0] + (this.ch[3] || 0), ph = x % 1, pat = this.ch[2], on = pat ? pat[Math.floor(x) % pat.length] && ph < this.ch[1] : ph < this.ch[1]; this.gv += ((on ? 1 : 0) - this.gv) * this.gk }   // a chop pattern: which sixteenths sound, each re-struck
        const a = this.env * this.lv * this.fade * trem * (this.ch ? this.gv : 1) * (this.bite ? 1 + this.bite * this.bv : 1); this.bv *= this.bk;
        L[i] += (ym + post) * this.pl * a; R[i] += (ym + post) * this.pr * a;
        this.n++; this.t = this.n / sr;
      }
    }
  }

  class ArpSynth extends AudioWorkletProcessor {
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.q = (po.events || []).slice().sort((a, b) => a.t - b.t); this.v = []; this.offline = !!po.offline; this.cap = po.cap || 24;
      this.port.onmessage = e => { const ev = e.data; if (ev.cmd === 'close') { this.closed = true; this.v.length = 0; this.q.length = 0; return }   /* (Build 67 audit) the sound system is being replaced: this engine stops for good and can be let go */
        /* a HELD note let go (Y TO HEAR): the notes that carry this hold end now — or a quarter of a second after they began, so a quick tap is still heard */
        /* A NEW SOUND AT ONCE (Build 49, Zac 12-16: "make the change instant, no hangover"): every voice still ringing fades in 12 ms and every note not yet begun is dropped (the main thread plays those steps again with the new sound) */
        if (ev.cmd === 'cap') { this.cap = Math.max(4, Math.min(24, ev.n | 0)); this.trim(); return }   // (Build 66) THE KEEP-UP GUARD (js/main.js): how many notes may ring at once — trimmed to it at once
        if (ev.cmd === 'cut') { const k = 1 / (sampleRate * .012); for (const x of this.v) if (!x.done && !(x.fading >= k)) { x.fading = k; x.fw = 0 } this.q.length = 0; return }
        if (ev.cmd === 'release') { const min = Math.round(.25 * sampleRate); for (const x of this.v) if (x.hold === ev.hold && x.stage !== 3 && x.off > Math.max(x.n, min)) x.off = Math.max(x.n, min);
          for (const q of this.q) if (q.hold === ev.hold) q.off = Math.min(q.off, q.t + .25); return }
        /* (Build 65, Zac 12-18: "there's certainly multiple notes hitting at one time. Is this monophonic?") MONO is one note at a time, always: of two
           MONO notes due at the same instant (the line and a ghost, or two lanes on one step) only the stronger is kept — the line's own note */
        if (ev.mono) { let keepNew = true; for (let j = this.q.length - 1; j >= 0; j--) { const q = this.q[j]; if (!q.mono || Math.abs(q.t - ev.t) >= .003) continue; if ((q.vel || 0) >= (ev.vel || 0)) { keepNew = false; break } this.q.splice(j, 1) } if (!keepNew) return }
        let i = this.q.length; while (i > 0 && this.q[i - 1].t > ev.t) i--; this.q.splice(i, 0, ev) } }
    /* THE VOICE LIMIT (Build 66 audit: it faded one voice per new note, so once over the cap — the keep-up guard lowering it — the count never came down
       while notes kept coming): past the cap (24, fewer while the device is falling behind) voices fade out over 10 ms, no click, until the cap holds —
       first the oldest already letting go (a tail), then the oldest not held by Y, a held one last */
    trim() { const cap = this.cap || 24, kf = 1 / (sampleRate * .01); let live = 0; for (const x of this.v) if (!x.fading && !x.done) live++;
      while (live > cap) { let pick = null; for (const x of this.v) if (!x.fading && !x.done && x.stage === 3) { pick = x; break }
        if (!pick) for (const x of this.v) if (!x.fading && !x.done && !x.hold) { pick = x; break }
        if (!pick) for (const x of this.v) if (!x.fading && !x.done) { pick = x; break }
        if (!pick) break; pick.fading = kf; live-- } }
    process(ins, outs) {
      const out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, f0 = currentFrame;
      while (this.q.length && Math.round(this.q[0].t * sampleRate) < f0 + N) { const ev = this.q.shift(), at = Math.max(0, Math.round(ev.t * sampleRate) - f0);
        if (ev.mono) { let won = false; const kq = 1 / (sampleRate * .004); for (const x of this.v) if (!x.done && !x.fading && x.ev.mono && Math.abs(x.ev.t - ev.t) < .003) { if ((x.ev.vel || 0) >= (ev.vel || 0)) won = true; else { x.fading = kq; x.fw = Math.max(0, at - (x.at || 0)) } } if (won) continue }   // (Build 65) the same instant: one note, the stronger
        if (ev.mono && !ev.strike && ev.E.s >= .1) { /* (Build 67 audit) a sound with no sustain has nothing to glide on: it strikes every note — tied notes used to fall silent after the first */ let lg = null; for (const x of this.v) if (!x.done && !x.fading && x.ev.eng === ev.eng && x.ev.snd === ev.snd && x.ev.lid === ev.lid && x.stage < 3 && x.n + Math.max(0, at - (x.at || 0)) < x.off && ev.t - x.ev.t >= .003 && (!lg || x.ev.t > lg.ev.t)) lg = x;   // LEGATO: the newest still-held voice of this sound
          if (lg) { lg.legato(ev, at); const k = 1 / (sampleRate * (ev.mf || .008)); for (const x of this.v) if (x !== lg && !x.fading && !x.done && Math.abs(x.ev.t - ev.t) >= .003) { x.fading = k; x.fw = Math.max(0, at - (x.at || 0)) } continue } }
        const v = new Voice(ev, sampleRate); v.at = at;
        /* MONO (Zac 12-16): one note at a time — a new note takes over from the one before it; POLY lets them ring over each other. The hand-over grows
           with TAIL (Zac 12-16, NEBULA at TAIL 10 "sounds clipped … it should connect all the way into the next START note"): 8 ms at TAIL 5 and below,
           ~80 ms at 10 — the old note's tail flows into the new note's start instead of being chopped */
        if (ev.mono) { const k = 1 / (sampleRate * (ev.mf || .008)); for (const x of this.v) if (!x.fading && !x.done && Math.abs(x.ev.t - ev.t) >= .003) { x.fading = k; x.fw = Math.max(0, at - (x.at || 0)) } }
        this.v.push(v);
        this.trim() }
      let keep = 0; for (let k = 0; k < this.v.length; k++) { const v = this.v[k]; v.render(L, R, v.at || 0, N); v.at = 0; if (!v.done) this.v[keep++] = v } this.v.length = keep;   // (kept in place: nothing is allocated on the audio thread while it plays)
      // live, the engine stays on for good; an offline render (EXPORT, the tests) lets it go once its last note has rung out, so its memory is freed
      return !this.closed && (!this.offline || this.q.length > 0 || this.v.length > 0);
    }
  }
  registerProcessor('arp-synth', ArpSynth);

  /* ── THE EFFECTS (2.30) ── each one returns only its wet signal; the slot around it mixes it with the dry sound.
     An offline render (EXPORT, the tests) passes its length, and the effect lets go of its memory once the render is past its end. */
  /* AN EFFECT AT REST COSTS NOTHING. Every effect processor is wrapped: once its input has been silent for longer than its own tail can ring
     (`tail` seconds), it stops computing and simply hands back silence, and wakes the moment sound reaches it again. (Measured: a silent
     instrument's share of the audio thread fell by half; an idle reverb alone used to cost as much as two playing voices.) */
  const sleepy = (C, tail) => { const run = C.prototype.process; C.prototype.process = function (ins, outs, P) { if (this.closed) return false; if (!this.pm) { this.pm = 1; this.port.onmessage = e => { if (e.data && e.data.cmd === 'close') this.closed = true } }   /* (Build 67 audit) a 'close' message ends an effect for good too */
    const a = ins[0], l = a && a[0]; let quiet = true;
    if (l) { const r = a[1] || l; for (let i = 0; i < l.length; i++) if (l[i] !== 0 || r[i] !== 0) { quiet = false; break } }
    if (quiet) { if (this.q0 > tail * sampleRate) return !this.end || currentFrame + 128 < this.end; this.q0 = (this.q0 || 0) + 128 } else this.q0 = 0;
    return run.call(this, ins, outs, P) } };
  const ring = n => ({b: new Float32Array(n), n, w: 0});
  const put = (r, v) => { r.b[r.w] = v; r.w = r.w + 1 === r.n ? 0 : r.w + 1 };
  const tap = (r, d) => { let p = r.w - 1 - d; while (p < 0) p += r.n; const i = p | 0, f = p - i, a = r.b[i], b = r.b[i + 1 === r.n ? 0 : i + 1]; return a + (b - a) * f };   // a fractional read, d samples back

  /* REVERB: a feedback delay network — eight delay lines of unrelated lengths feeding each other through a lossless mixing matrix, the design inside
     classic studio halls. Before it: a pre-delay, a few distinct early reflections and four all-pass diffusers that smear the attack into a smooth
     wash. Inside it: every line drifts slowly (a lush, never-metallic tail) and a damping filter per line lets the highs die first, as in a real
     room. 'size' is the decay time (RT60, seconds); 'damp' the frequency where the tail starts losing its top. */
  class ArpVerb extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{name: 'size', defaultValue: 2.6, minValue: .3, maxValue: 8, automationRate: 'k-rate'}, {name: 'damp', defaultValue: 5200, minValue: 800, maxValue: 16000, automationRate: 'k-rate'}] }
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}, k = sampleRate / 48000; this.end = po.endFrame || 0;
      this.len = [1531, 1847, 2087, 2341, 2633, 2903, 3209, 3541].map(v => Math.round(v * k)); this.line = this.len.map(n => ring(n + 64)); this.lp = new Float32Array(8);
      this.ph = this.len.map((_, i) => i * 1.7); this.rate = [.13, .21, .29, .37, .47, .61, .79, 1.03]; this.dep = 7 * k;
      this.pre = ring(Math.round(.09 * sampleRate)); this.preT = Math.round(.021 * sampleRate);
      this.ap = [142, 107, 379, 277].map(v => ({r: ring(Math.round(v * 1.6 * k)), g: v < 200 ? .75 : .625}));
      this.er = [[.007, .5, -.35], [.0131, -.4, .5], [.0193, .35, -.2], [.0291, -.3, .4], [.0373, .25, -.3], [.0467, -.2, .25]].map(([t, gL, gR]) => [Math.round(t * sampleRate), gL, gR]) }
    process(ins, outs, P) {
      const inp = ins[0], out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, iL = inp && inp[0], iR = inp && (inp[1] || inp[0]);
      const rt = P.size[0], dc = 1 - Math.exp(-TAU * P.damp[0] / sampleRate), sr = sampleRate; if (rt !== this.rt0) { this.rt0 = rt; this.g = this.len.map(n => Math.pow(10, -3 * n / (rt * sampleRate))) } const g = this.g;
      for (let i = 0; i < N; i++) {
        const x = iL ? (iL[i] + iR[i]) * .5 : 0; put(this.pre, x);
        let d = tap(this.pre, this.preT);
        for (const a of this.ap) { const b = tap(a.r, a.r.n - 2), y = b - a.g * d; put(a.r, d + a.g * y); d = y }   // the diffusers
        let el = 0, er = 0; for (const [t, gl, gr] of this.er) { const v = tap(this.pre, t); el += v * gl; er += v * gr }   // early reflections
        const v = this.v || (this.v = new Float32Array(8)); let sum = 0;
        for (let j = 0; j < 8; j++) { const m = this.dep * Math.sin(this.ph[j]); this.ph[j] += TAU * this.rate[j] / sr; const r = tap(this.line[j], this.len[j] + m);
          this.lp[j] += (r - this.lp[j]) * dc; v[j] = this.lp[j] * g[j]; sum += v[j] }
        sum *= .25;   // Householder (2/N): energy-preserving, every line feeds every other
        for (let j = 0; j < 8; j++) put(this.line[j], v[j] - sum + (j & 1 ? -d : d) * .35);
        L[i] = (v[0] - v[2] + v[4] - v[6]) * .5 + el * .25; R[i] = (v[1] - v[3] + v[5] - v[7]) * .5 + er * .25 }
      return !this.end || currentFrame + N < this.end }
  }
  sleepy(ArpVerb, 8); registerProcessor('arp-verb', ArpVerb);

  /* DELAY: a tape echo. The play head drifts (wow and flutter), each repeat goes through tape saturation and a filter that takes a little top and a
     little bottom away, so the echoes darken and thin as they fade. 'time' glides when the tempo changes, bending the echoes like a real machine.
     ping = the echoes cross from one side to the other. */
  class ArpDelay extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{name: 'time', defaultValue: .4, minValue: .01, maxValue: 3.5, automationRate: 'k-rate'}, {name: 'fb', defaultValue: .48, minValue: 0, maxValue: .95, automationRate: 'k-rate'}, {name: 'tone', defaultValue: 3200, minValue: 500, maxValue: 12000, automationRate: 'k-rate'}] }
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.ping = !!po.ping; this.end = po.endFrame || 0;
      this.L = ring(Math.round(3.8 * sampleRate)); this.R = ring(Math.round(3.8 * sampleRate)); this.t = 0; this.lpL = 0; this.lpR = 0; this.hpL = 0; this.hpR = 0; this.tm = -1 }
    process(ins, outs, P) {
      const inp = ins[0], out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, iL = inp && inp[0], iR = inp && (inp[1] || inp[0]), sr = sampleRate;
      const target = P.time[0] * sr, fb = P.fb[0], lc = 1 - Math.exp(-TAU * P.tone[0] / sr), hc = 1 - Math.exp(-TAU * 110 / sr);
      if (this.tm < 0) this.tm = target;
      for (let i = 0; i < N; i++) {
        this.tm += (target - this.tm) * .00012;   // the tape speed glides to a new tempo over about a fifth of a second
        this.t += 1 / sr; const wob = 1 + .0016 * Math.sin(TAU * .5 * this.t) + .0005 * Math.sin(TAU * 6.1 * this.t), dt = this.tm * wob;
        const dl = tap(this.L, dt), dq = tap(this.R, dt), dr = this.ping ? dq : tap(this.R, dt + .006 * sr);   // the right is HEARD 6 ms late (width), but both sides feed back from the same point, so they stay in step
        this.lpL += (dl - this.lpL) * lc; this.lpR += (dq - this.lpR) * lc; this.hpL += (this.lpL - this.hpL) * hc; this.hpR += (this.lpR - this.hpR) * hc;
        const fL = sat((this.lpL - this.hpL) * 1.2) / 1.2 * fb, fR = sat((this.lpR - this.hpR) * 1.2) / 1.2 * fb, xl = iL ? iL[i] : 0, xr = iL ? iR[i] : 0;
        if (this.ping) { put(this.L, (xl + xr) * .5 + fR); put(this.R, fL) } else { put(this.L, xl + fL); put(this.R, xr + fR) }
        if (this.ping) { L[i] = dl * .8; R[i] = dr * 1.25 } else { L[i] = dl; R[i] = dr } }   // (ping pong starts on the left and each bounce is quieter: the two sides are trimmed toward each other so the image sits in the middle)
      return !this.end || currentFrame + N < this.end }
  }
  sleepy(ArpDelay, 8); registerProcessor('arp-delay', ArpDelay);

  /* WAH (2.31): a resonant state-variable filter swept like a pedal — exponentially between 300 Hz and 2.6 kHz, once every two beats ('rate'),
     its band-pass voice blended with a little of its low-pass body, so it talks instead of honking. */
  class ArpWah extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{name: 'rate', defaultValue: 1, minValue: .05, maxValue: 8, automationRate: 'k-rate'}] }
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.end = po.endFrame || 0; this.s = [0, 0, 0, 0]; this.ph = 0 }
    process(ins, outs, P) {
      const inp = ins[0], out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, iL = inp && inp[0], iR = inp && (inp[1] || inp[0]), sr = sampleRate, s = this.s;
      let a1 = 0, a2 = 0, a3 = 0; const k = 1 / 4.2;
      for (let i = 0; i < N; i++) {
        if ((i & 15) === 0) { const sw = .5 - .5 * Math.cos(TAU * this.ph), fc = 300 * Math.pow(2600 / 300, sw), w = Math.tan(Math.PI * fc / sr); a1 = 1 / (1 + w * (w + k)); a2 = w * a1; a3 = w * a2 }
        this.ph += P.rate[0] / sr; if (this.ph >= 1) this.ph -= 1;
        const xl = iL ? iL[i] : 0, xr = iL ? iR[i] : 0;
        let v3 = xl - s[1], v1 = a1 * s[0] + a2 * v3, v2 = s[1] + a2 * s[0] + a3 * v3; s[0] = 2 * v1 - s[0]; s[1] = 2 * v2 - s[1]; L[i] = v1 * 1.6 + v2 * .35;
        v3 = xr - s[3]; v1 = a1 * s[2] + a2 * v3; v2 = s[3] + a2 * s[2] + a3 * v3; s[2] = 2 * v1 - s[2]; s[3] = 2 * v2 - s[3]; R[i] = v1 * 1.6 + v2 * .35 }
      return !this.end || currentFrame + N < this.end }
  }
  sleepy(ArpWah, 0.3); registerProcessor('arp-wah', ArpWah);

  /* THE ENSEMBLE (2.31): the classic analog chorus of the 80s polysynths. One short delay (about 3.5 ms) swept by a triangle wave; the left side reads
     it on the way up while the right reads it on the way down, so the sound spreads and shimmers without wobbling in pitch as a whole. The top is
     rolled off gently, as the bucket-brigade chips did. Returns only the moving part; the dry sound stays in the middle. */
  class ArpChorus extends AudioWorkletProcessor {
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.end = po.endFrame || 0; this.rate = po.rate || .5; this.r = ring(Math.round(.03 * sampleRate)); this.ph = po.phase || 0; this.lL = 0; this.lR = 0 }
    process(ins, outs) {
      const inp = ins[0], out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, iL = inp && inp[0], iR = inp && (inp[1] || inp[0]), sr = sampleRate;
      const c0 = .0035 * sr, dep = .00185 * sr, lc = 1 - Math.exp(-TAU * 8000 / sr);
      for (let i = 0; i < N; i++) { put(this.r, iL ? (iL[i] + iR[i]) * .5 : 0); this.ph += this.rate / sr; if (this.ph >= 1) this.ph -= 1;
        const tri = this.ph < .5 ? this.ph * 4 - 1 : 3 - this.ph * 4, dl = tap(this.r, c0 + dep * tri), dr = tap(this.r, c0 - dep * tri);
        this.lL += (dl - this.lL) * lc; this.lR += (dr - this.lR) * lc; L[i] = this.lL; R[i] = this.lR }
      return !this.end || currentFrame + N < this.end }
  }
  sleepy(ArpChorus, 0.2); registerProcessor('arp-chorus', ArpChorus);

  /* TREMOLO → AUTO-PAN (2.32, Zac 12-15: "tremolo sounds bad" / "a panning effect for different notes in the arpeggiated sequence"). Locked to the
     bar ('anchor' = the bar line, 'rate' = pulses a second). Up to half the dial it is a smooth tremolo, the level easing down and up once a pulse;
     past half it hands over to an auto-pan that carries the notes from side to side once every four pulses, so each note of the arp lands somewhere
     new across the stereo field. Never louder than the dry sound (equal-power panning, centre = unity). */
  class ArpTrem extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{name: 'rate', defaultValue: 4, minValue: .1, maxValue: 40, automationRate: 'k-rate'}, {name: 'anchor', defaultValue: 0, automationRate: 'k-rate'}, {name: 'depth', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate'}] }
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.end = po.endFrame || 0; this.d = 0; this.gl = 1; this.gr = 1 }
    process(ins, outs, P) {
      const inp = ins[0], out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, iL = inp && inp[0], iR = inp && (inp[1] || inp[0]), sr = sampleRate;
      const rate = P.rate[0], anc = P.anchor[0], target = P.depth[0];
      for (let i = 0; i < N; i++) { this.d += (target - this.d) * .0008 * (48000 / sr);   // the dial glides, so turning it never clicks
        const t = (currentFrame + i) / sr - anc, ph = t * rate, d = this.d, trem = Math.min(1, d * 2), pan = Math.max(0, d * 2 - 1);
        const amp = 1 - .75 * trem * (1 - pan * .7) * (.5 - .5 * Math.cos(TAU * ph)), pp = Math.sin(TAU * ph / 4) * pan;
        const gl = Math.cos((pp + 1) * Math.PI / 4) * Math.SQRT2, gr = Math.sin((pp + 1) * Math.PI / 4) * Math.SQRT2;
        this.gl += (amp * Math.min(1, gl) - this.gl) * .004 * (48000 / sr); this.gr += (amp * Math.min(1, gr) - this.gr) * .004 * (48000 / sr); L[i] = (iL ? iL[i] : 0) * this.gl; R[i] = (iL ? iR[i] : 0) * this.gr }
      return !this.end || currentFrame + N < this.end }
  }
  sleepy(ArpTrem, 0.1); registerProcessor('arp-trem', ArpTrem);

  /* PHASER (2.32): six first-order all-pass stages swept exponentially from 200 Hz to 3.5 kHz over two bars, with feedback for the classic swirl;
     the right side runs a quarter-cycle behind the left, so it turns in stereo. */
  class ArpPhaser extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{name: 'rate', defaultValue: .25, minValue: .01, maxValue: 4, automationRate: 'k-rate'}] }
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.end = po.endFrame || 0; this.zl = new Float32Array(6); this.zr = new Float32Array(6); this.fl = 0; this.fr = 0; this.ph = 0; this.ll = 0; this.lr = 0 }
    process(ins, outs, P) {
      const inp = ins[0], out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, iL = inp && inp[0], iR = inp && (inp[1] || inp[0]), sr = sampleRate;
      let al = 0, ar = 0; const lc = 1 - Math.exp(-TAU * 160 / sr);
      for (let i = 0; i < N; i++) { this.ph += P.rate[0] / sr; if (this.ph >= 1) this.ph -= 1; const il = iL ? iL[i] : 0, ir = iL ? iR[i] : 0; this.ll += (il - this.ll) * lc; this.lr += (ir - this.lr) * lc;
        if ((i & 15) === 0) { const c = ph => { const fc = 200 * Math.pow(3500 / 200, .5 - .5 * Math.cos(TAU * ph)), w = Math.tan(Math.PI * fc / sr); return (w - 1) / (w + 1) }; al = c(this.ph); ar = c(this.ph + .25) }
        let x = il - this.ll + this.fl * .55; for (let k = 0; k < 6; k++) { const y = al * x + this.zl[k]; this.zl[k] = x - al * y; x = y } this.fl = x; L[i] = x + this.ll * .35;   // (.35 of the lows in the wet + the slot's dry = the lows exactly as they came in, at every setting)
        x = ir - this.lr + this.fr * .55; for (let k = 0; k < 6; k++) { const y = ar * x + this.zr[k]; this.zr[k] = x - ar * y; x = y } this.fr = x; R[i] = x + this.lr * .35 }
      return !this.end || currentFrame + N < this.end }
  }
  sleepy(ArpPhaser, 0.5); registerProcessor('arp-phaser', ArpPhaser);

  /* GLUE (2.32): the master bus compressor, built like a studio bus unit. It listens through a low cut (150 Hz), so the bass and kick no longer
     pump everything else; a smooth RMS ear, stereo-linked, gentle 2.5 : 1 above the threshold with a soft knee, and a release that lengthens on
     sustained material (program-dependent). Make-up gain keeps the instrument exactly as loud as before. */
  class ArpGlue extends AudioWorkletProcessor {
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.end = po.endFrame || 0; this.th = po.threshold ?? -18; this.ratio = po.ratio || 2.5; this.make = Math.pow(10, (po.makeup ?? 6.5) / 20);
      this.hl = 0; this.hr = 0; this.rms = 0; this.gr = 0; this.slow = 0 }
    process(ins, outs) {
      const inp = ins[0], out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, iL = inp && inp[0], iR = inp && (inp[1] || inp[0]), sr = sampleRate;
      const hc = 1 - Math.exp(-TAU * 150 / sr), rc = 1 - Math.exp(-1 / (.01 * sr)), atk = 1 - Math.exp(-1 / (.012 * sr)), knee = 6, sc = 1 - Math.exp(-1 / (.6 * sr));
      const rel = 1 - Math.exp(-1 / ((.08 + .3 * Math.min(1, this.slow / 6)) * sr));   // release: 80 ms on short hits, up to ~0.4 s when it has been working a while (it moves slowly: once a block is plenty)
      for (let i = 0; i < N; i++) { const xl = iL ? iL[i] : 0, xr = iL ? iR[i] : 0;
        this.hl += (xl - this.hl) * hc; this.hr += (xr - this.hr) * hc; const sl = xl - this.hl, sr2 = xr - this.hr;   // the sidechain's low cut
        this.rms += ((sl * sl + sr2 * sr2) * .5 - this.rms) * rc; const lv = 10 * Math.log10(this.rms + 1e-12), over = lv - this.th;
        const want = over <= -knee / 2 ? 0 : over >= knee / 2 ? over * (1 - 1 / this.ratio) : (1 - 1 / this.ratio) * (over + knee / 2) * (over + knee / 2) / (2 * knee);
        this.slow += (this.gr - this.slow) * sc;
        this.gr += (want - this.gr) * (want > this.gr ? atk : rel);
        const g = Math.pow(10, -this.gr / 20) * this.make; L[i] = xl * g; R[i] = xr * g }
      if (!(this.rms >= 0) || !Number.isFinite(this.gr) || !Number.isFinite(this.hl + this.hr + this.slow)) { this.rms = 0; this.gr = 0; this.slow = 0; this.hl = 0; this.hr = 0; L.fill(0); R.fill(0) }   // (Build 66 audit) one bad sample never silences the instrument for good
      return !this.end || currentFrame + N < this.end }
  }
  sleepy(ArpGlue, 1); registerProcessor('arp-glue', ArpGlue);

  /* DRIVE (2.33): DISTORT and WAVEFOLD, alias-free. Each sample is shaped by the curve's ANTI-DERIVATIVE averaged across the step (first-order ADAA),
     which removes most of the harsh fold-back a plain curve makes on bright, high, hard-driven notes — the difference between a cheap pedal and an
     analog-modelled one. DISTORT: a slightly lopsided tube-like curve, rumble cut before it (no flub), its top easing down as it is pushed.
     WAVEFOLD: a smooth sine folder. 'drive' 0..1 glides, so turning the dial never clicks. */
  const lch = x => { const a = Math.abs(x); return a > 15 ? a - Math.LN2 : Math.log(Math.cosh(x)) };   // log cosh: the anti-derivative of tanh
  class ArpDrive extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{name: 'drive', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate'}] }
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.end = po.endFrame || 0; this.fold = !!po.fold; this.d = 0;
      this.st = [{x: 0, h: 0, l: 0, dc: 0, dx: 0}, {x: 0, h: 0, l: 0, dc: 0, dx: 0}] }
    shape(c, x) {   // one sample through the curve (ADAA): (F(x) - F(previous x)) / step, or the curve itself when the step is tiny
      const dx = x - c.x, p = c.x; c.x = x;
      if (this.fold) return Math.abs(dx) < 1e-5 ? Math.sin((x + p) * 1.2) : (Math.cos(p * 2.4) - Math.cos(x * 2.4)) / (2.4 * dx);
      const B = .18, TB = .17808;   // the lean, and tanh(lean)
      return Math.abs(dx) < 1e-5 ? Math.tanh((x + p) * .5 + B) - TB : (lch(x + B) - lch(p + B)) / dx - TB }
    process(ins, outs, P) {
      const inp = ins[0], out = outs[0], N = out[0].length, sr = sampleRate, hc = 1 - Math.exp(-TAU * 90 / sr), dcc = 1 - Math.exp(-TAU * 12 / sr);
      const lc = 1 - Math.exp(-TAU * (9000 - 4500 * this.d) / sr);   // the tone's corner follows the drive (which glides): once a block
      for (let ch = 0; ch < 2; ch++) { const o = out[ch] || out[0], x0 = inp && (inp[ch] || inp[0]), c = this.st[ch]; let d = this.d;
        for (let i = 0; i < N; i++) { d += (P.drive[0] - d) * .002 * (48000 / sr); const pre = this.fold ? .6 + d * 2.4 : 1 + d * 9;
          let x = x0 ? x0[i] : 0; if (!this.fold) { c.h += (x - c.h) * hc; x -= c.h }   // the rumble cut (DISTORT)
          let y = this.shape(c, x * pre); c.dc += (y - c.dc) * dcc; y -= c.dc; c.l += (y - c.l) * lc; o[i] = c.l / (this.fold ? 1 : 1 + d * .25) }
        if (ch === 1) this.d = d }
      return !this.end || currentFrame + N < this.end }
  }
  sleepy(ArpDrive, 0.3); registerProcessor('arp-drive', ArpDrive);
}
A.SYNTH_SRC = '(' + dsp.toString() + ')()';
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
