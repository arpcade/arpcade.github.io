/* ARPCADE · THE SYNTH ENGINE (2.27, Zac 12-15: "start building everything in the most masterful, sophisticated way possible").
   One polyphonic instrument that runs on the audio thread itself (an AudioWorklet), the way a hardware synth or Serum is built — instead of a
   handful of the browser's stock parts wired up for every note. Everything is computed sample by sample:
     OSCILLATORS  saw, pulse and square with polyBLEP edges (no aliasing hiss on high notes), triangle, sine, and phase-modulation FM for
                  bells and tines
     FILTERS      a 4-pole LADDER (the Moog circuit: four stages, resonance fed back through a soft saturator) and a zero-delay state-variable
                  filter (smooth and stable even when it sweeps fast)
     LIFE         envelopes are exact to the sample, glides are continuous; (Build 69) every note holds true pitch, the life is in the filters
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
  const SEED = new Uint32Array([22222]), rnd = () => { SEED[0] = Math.imul(SEED[0], 1664525) + 1013904223; return SEED[0] / 4294967296 };   // (Build 68) the same numbers in the same order, kept in a 32-bit slot: the old form made a new number object on every call, thousands a second
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const VOWEL = [[300, 870], [460, 850], [620, 1000], [730, 1250], [560, 1800]];   // oo → oh → ah → eh → ee: the vowel bands (CHOIR HAZE, PRISM)

  /* THE THIRTEEN LEADS (nine until Build 65). o = oscillators [type, level, detune cents, extra], f = filter, n = noise layers, v = vibrato, d = drive.
     The four dials arrive as tone / punch (-1..1). Values follow the 2.26 designs, so every sound keeps its identity — now with real circuits. */
  function leadPatch(s, f, tone, punch) {
    const bright = Math.pow(2, tone * 1.5), env = 1 + punch * .5, fr = clamp(Math.round((tone + 1) * 2), 0, 4), up = Math.max(0, tone), dn = 1 + .7 * Math.min(0, tone);
    switch (s) {
      case 0: return {o: [['pulse', .24, -3.2, PW[fr]], ['pulse', .16, 5.8, PW[Math.max(0, fr - 1)]]], f: ['svf', 9000 * bright * env, 4200 * bright, .05, .3]};   // WINGBEAT (Build 69: its two pulses sit either side of the note, still 9 cents apart, so it is heard on the note)
      case 1: { const hk = 1 - .08 * tone; return {tilt: .55, warm: .75, o: [['tri', .24 * hk, -2.4], ['tri', .2 * hk, 2.7], ['sine', .26 * hk, 0], {t: 'saw', lv: .09, det: .9, ae: [2, .22, .28]}, {t: 'sine', lv: .05, det: 1200, ae: [1.5, .25, .45]}],
                      f: ['ladder', 4600 * bright * env, 1000 * bright, .32, .1], kt: [523, .6], n: [[-2.4, 1.3, .12 * env, .001, .02, 1, 0]], v: [[.55, 4, 0], [6.4, 1, 0]]} }   // SEPIA PIANO (Build 55; hk holds its level as TONE opens the filter): a felt-hammered upright on old tape — two strings a hair apart (their slow beating is the piano's shimmer), the hammer's brightness fading faster than the note, a soft thump on the front, a slow wow and a little flutter (Build 69: together under 5 cents, never out of tune)
      case 2: { const vq = clamp(.6 + (tone + 1) * 1.3, 0, 3.999), vi = vq | 0, vu = vq - vi, F1 = VOWEL[vi][0] + (VOWEL[vi + 1][0] - VOWEL[vi][0]) * vu, F2 = VOWEL[vi][1] + (VOWEL[vi + 1][1] - VOWEL[vi][1]) * vu;   // PRISM (2.29, replaces STARBURST — Zac: no EDM)
        return {o: [['saw', .26, -7], ['saw', .26, 7], ['pulse', .1, 0, .38], {t: 'saw', lv: .07, det: 1200}, {t: 'sine', lv: .12, det: 0, raw: 1}], f: ['formant', F1, F2, 4, 6, .8], kt: [523, .7], fl: [.2, .1], n: [[3000, .7, .03, .05, 0, 1, 0]]} }   // a voice: vowels that morph with TONE, an octave harmony above, breath (Build 69: no vibrato of its own, it holds its pitch; the VIBRATO dial adds one)
      case 3: return {o: [['pulse', .3, 0, tone < 0 ? .38 - .12 * tone : .38 - .255 * tone]], f: ['svf', 6200 * bright * env, 2700 * bright, .3, .1], kt: [523, .6]};   // (Build 72: rated 3 — its top is rounded off, brightest at the strike) (Build 69: no vibrato of its own; the VIBRATO dial adds one) SQUARE ROOT: TONE is the pulse's width, all the way — a full hollow square at 0, the arcade pulse at 5, a thin nasal reed at 10 (it used to reach only three of its five widths)
      case 4: return {o: [['fm', .4 / (1 + .45 * up), 0, 3.5, 2.4 * env * (1 + up), .2, .35], ['sine', .06, 1200]], f: ['svf', 9000 * bright, 9000 * bright, 1, 0]};   // CRYSTAL BELL (level held as TONE brightens it)
      case 5: return {o: [['saw', .16, -10.5], ['saw', .16, 10.5], ['pulse', .08, 1200, .38], ['fm', .1, 0, 4, .9 * env, 0, .06]], f: ['ladder', 9000 * bright * env, 1600 * bright, .12, .25], kt: [523, .6]};   // KALEIDOSCOPE
      case 6: return {tilt: .5 + .5 * (1 - dn), warm: .8, o: [['sine', .42, 0], ['sine', .025 * (1 + 3 * up) * dn * dn, 1200]]};   // CIRCLE (Build 69: no sway of its own; the VIBRATO dial adds one)
      case 7: return {tilt: .7, o: [['tri', .3, 0], ['saw', .1, 0]], f: ['svf', f * 2.6 * bright + 400, f * 2.6 * bright + 400, 1, .1],
                      n: [[f * 2.1, 1.6, .05 * (1 + up), .08, 0, 1, 0], [f * 3, 2, .25 * env, .003, .025, 1, 0]]};   // SPIRAL (Build 69: no vibrato of its own; the VIBRATO dial adds one)
      case 8: { const c = f * 5 * bright + 300; return {o: [['saw', .26, 0], ['sq', .16, 5]], f: ['ladder', c * 1.7 * env, c, .2, .5], v: [5, 5, .4], d: 1.4} }   // MOBIUS
      /* (Build 65, Zac 12-18: "subtle, nuanced, heavy, badass, understated ... sophisticated, like Bonobo ... a nylon guitar for the lead that has
         some artifacts and reversals in it") */
      case 9: { const bt = Math.pow(2, tone * .7); return {tilt: .55, o: [{t: 'ks', lv: .62 / (1 + .15 * up) /* (Build 67 audit) TONE above 5 no longer lifts the level past the 4 dB the dials are held to */, det: 0, ks: [.42 + .16 * up, 1.7, .4, .21, .3]}, {t: 'tri', lv: .07, det: 0, ae: [0, 1, .32]}, {t: 'sine', lv: .035, det: 1200, ae: [0, 1, .5]}],
                      f: ['svf', 5600 * bt, 3200 * bt, .18, .08], v: [[.45, 3.5, 0], [1.7, 1.5, 0]], grit: [3, 300, .2 + .15 * up], dust: .012, n: [[f * 2.2, 1.2, .1 * env, .001, .012, 1, 0]]} }   // (TONE reaches less far here: a plucked string's level follows its brightness) HELIX: a nylon string, plucked with a fingertip (a real plucked string, not an imitation), and its ghost — the same note swelling up BACKWARDS under it as the pluck dies — on a sampler with a little grit and a tape that wanders (Build 69: under 5 cents, never out of tune)
      case 10: { const bt = Math.pow(2, tone * .6); return {tilt: .6, o: [['saw', .26, -1.1], ['saw', .14, 3.9], ['sine', .12, -1.1]], f: ['ladder', 620 * bt, 2300 * bt * env, .07, .12], kt: [523, .55], n: [[f * 2.5, 1.4, .035, .03, .25, 1, 0]], d: 1.15} }   // (TONE reaches less far: the level holds) VERTEX: a muted flugelhorn — the tone blooms open as the breath arrives, a little air on top (Build 69: no vibrato of its own; the VIBRATO dial adds one)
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
      case 6: { const c = f * 6 * bright + 180; return {o: [['pulse', .3, 0, .38, -.24], ['pulse', .26, 0, .38, .36], ['sine', .16, 0, 0, -.24]], f: ['svf', c * 1.8 * env, c, .12, .3]} }   // PULSAR (Build 69: the two pulses sit either side of the note, still 0.6 Hz apart)
      case 7: return {o: [['fm', .34 * (1 + .27 * punch), 0, 1, 3.2 * env * ti, .35, .3 + .2 * Math.max(0, tail)], ['fm', .14, 12, 1, 1.2 * env * (tone < 0 ? ti : 1), .1, .5], ['sine', .26, 0]], f: ['svf', f * 14 * bright + 800, f * 14 * bright + 800, 1, 0]};   // NEBULA
      case 8: { const c = f * 3.4 * bright + 90; return {o: [['saw', .42, -1], ['sq', .22, 2]], f: ['ladder', c * 2.2 * env, c, .16, .25]} }   // QUASAR (Build 69: saw and square either side of the note)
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
      case 0: { const c = 1900 * bright; return {o: [['saw', .13, -10.5], ['saw', .13, -3.5], ['saw', .13, 3.5], ['saw', .13, 10.5]], f: ['svf', c * .6, c, (.2 + E.a * 1.5) / 3, .1], kt: [220, .5], fl: [.13, .25]} }   // TIDAL PAD (Build 69: its four saws spread evenly around the note)
      case 1: { const I = .8 + fr * .55; return {o: [{t: 'fm', lv: .3 * env, det: 3, ratio: 2, i0: I, i1: I, fall: 1, ae: [1, .035 / .3, .35]}, ['sine', .36, 0], {t: 'sine', lv: .07 * env, det: 0, mul: 4.07, ae: [1, .007, .05]}],
                       f: ['svf', 6000 * bright, 6000 * bright, 1, 0]} }   // SEA GLASS
      case 2: { const vq = clamp(sh0 / 10 * 4, 0, 3.999), vi = vq | 0, vu = vq - vi, F1 = VOWEL[vi][0] + (VOWEL[vi + 1][0] - VOWEL[vi][0]) * vu, F2 = VOWEL[vi][1] + (VOWEL[vi + 1][1] - VOWEL[vi][1]) * vu;
        return {o: [['saw', .14, -9], ['saw', .14, 0], ['saw', .14, 9], {t: 'sine', lv: .13, det: 0, raw: 1}], f: ['formant', F1 + (midi % 12) * 12, F2 + (midi % 12) * 18, 3.2, 5, .7], kt: [220, .25], fl: [.11, .08]} }   // CHOIR HAZE
      case 3: return {o: [['saw', .16, 0], ['saw', .08, 1200], ['pulse', .05, 0, .38]], f: ['svf', 4500 * bright, 4500 * bright, 1, 0], fl: [.09, .2]};   // NORTHERN LIGHTS (2.29, rebuilt — no more supersaw): the string machine, in tune, made wide by the ensemble (Build 69: no vibrato of its own)
      case 4: return {o: [['fm', .38, 0, 1, 1.6 * env * ti, .15, .25], {t: 'fm', lv: .05, det: 0, ratio: 14, i0: 1.2 * env, i1: 0, fall: .02}], f: ['svf', 4200 * bright, 4200 * bright, 1, 0], tr: [4.5, .25]};   // RAIN KEYS
      case 5: return {o: [['saw', .3 * bright ** -.02, -.8], ['saw', .13 * bright ** -.02, 1.8]], f: ['ladder', 2400 * bright ** .7 * env, 720 * bright ** .7, .1, .3], kt: [262, .8], fl: [.07, .12], d: 1.1};   // LANTERN KEYS (Build 72, in WIND ORGAN's place): a five-voice analog polysynth played like an electric piano — one plain saw, as if played twice (the second take quieter, a hair away), a dark four-pole filter that blinks open at each strike and follows the keys
      case 6: { const c = 1800 * bright; return {tilt: .7, o: [['tri', .2, -6], ['tri', .2, 6], ['sine', .1, 0]], f: ['svf', c * .5, c, (.6 + E.a * 2) / 3, 0], kt: [220, .4], fl: [.07, .3],
                       n: [[f, 3, .05, .4, 0, 0, 1], [5200, .6, .09 * (1 + up), .5, 0, 1, 0]]} }   // MORNING FOG
      case 7: return {tilt: .6 + .4 * (1 - dn), warm: 1, o: [['sine', .34, 0], {t: 'sine', lv: (.012 + .02 * up) * dn * dn, det: 0, mul: 2}, ['tri', .05 * dn * dn, 0]], f: ['svf', 2800 * bright, 2800 * bright, 1, 0], v: [[.6, 4, 0], [6.5, 1, 0]], tr: [8.5 + rnd(), .06], dust: .045 * dn};   // FIREFLIES (Build 69: its tape wow and flutter held under 5 cents) (TONE below 5: a cleaner, older tape — its overtones and its dust fade out)
      case 8: return {tilt: .6 + .4 * (1 - dn), warm: 1, o: [['sine', .4, 0], {t: 'sine', lv: .07 * dn * dn, det: 0, mul: 2}, {t: 'sine', lv: .02 * dn * dn, det: 0, mul: 3.01}, {t: 'sine', lv: .09 * env * dn, det: 0, mul: 4.2, ae: [1, .0055, .012]}],
                       pe: [Math.pow(2, 70 * env / 1200), .05], f: ['svf', 5200 * bright, 5200 * bright, 1, 0], n: [[260, 1.1, .5 * env, .002, .018, 1, 0]]};   // DRIFTWOOD
      /* (Build 65, Zac 12-18: "sophisticated, like Bonobo sounds") */
      case 9: return {tilt: .6, warm: .5, o: [['saw', .12, -5], ['saw', .12, 5], ['tri', .18, 0], {t: 'sine', lv: .05, det: 1200}], f: ['svf', 2400 * bright, 2400 * bright, 1, .05], kt: [220, .35], v: [[.55, 4, 0], [7.2, 1, 0]], n: [[2800, .8, .025, .06, 0, 1, 0]], dust: .02};   // MOSS: the tape-loop strings and flute of an old Mellotron — each key its own tape, a little wow and flutter (Build 69: under 5 cents), the breath of the flute on top
      case 10: return {o: [['fm', .34, 0, 1, 1.1 * env * ti, .25, .3], {t: 'pulse', lv: .07 * env, det: 0, w: .32, ae: [1, .2, .25]}, {t: 'fm', lv: .04, det: 0, ratio: 7, i0: .8 * env, i1: 0, fall: .03}], f: ['svf', 3800 * bright, 3800 * bright, 1, 0], tr: [5.5, .22], d: 1.15};   // AMBER: a Wurlitzer — a struck reed that barks when hit hard and mellows as it rings, the amp's tremolo rocking it
      case 11: return {tilt: .6, o: [['sine', .26, -3], ['sine', .26, 3], {t: 'sine', lv: .12, det: 0, mul: 2, am: [.09, .8]}, {t: 'sine', lv: .09, det: 2, mul: 3, am: [.13, .9]}, {t: 'sine', lv: .06, det: -2, mul: 4, am: [.06, .9]}, {t: 'tri', lv: .05, det: 1200, am: [.11, 1]}], f: ['svf', 3200 * bright, 3200 * bright, 1, 0], fl: [.08, .2]};   // CANOPY: a resynthesised pad — pure partials, each breathing on its own slow cycle, so the chord keeps changing colour like light through leaves
      case 12: { const c = 2200 * bright; return {tilt: .6, o: [{t: 'saw', lv: .13, det: -7, ae: [0, 1, .45]}, {t: 'saw', lv: .13, det: 7, ae: [0, 1, .45]}, {t: 'tri', lv: .12, det: -1200, ae: [0, 1, .6]}], f: ['svf', c * .35, c, .5, .15], kt: [220, .4], n: [[4200, .7, .05, .6, 0, 1, 0]]} }   // UNDERTOW (Build 69: no slow pitch sway): every chord swells up BACKWARDS — it rises out of nothing, the filter opening with it, the air of a reversed cymbal over it, and cuts off as the next arrives
      default: return bedsPatch(8, f, tone, punch, E, midi, sh0)
    }
  }
  /* THE SOUND LAB (2.45): a patch handed over whole (js/lab.js), shaped by the dials the same way the engines' own are — TONE moves its filter,
     PUNCH its filter's bite, its short noise strikes and its FM attack */
  function labPatch(L, tone, punch, f) { const bright = Math.pow(2, tone * 1.5), env = 1 + punch * .5, P = JSON.parse(JSON.stringify(L)); if (P.tl) for (const o of P.o) { const g = Math.pow(10, -tone * P.tl / 20); if (Array.isArray(o)) o[1] *= g; else o.lv *= g }   /* (Build 81) tl: TONE opens the colour, not the volume (dB taken back at either end) */
   
    if (P.n) for (const n of P.n) if (n[0] < 0) n[0] = -n[0] * f;   // a noise band given as -k sits at k × the note (breath and air that follow the pitch)
    /* (Build 67 audit) TONE below 5 never closes the filter under the note itself (the top notes of some pads fell silent at TONE 0) · a patch with no filter for TONE to move gets the bright / dark tilt the engines' own sounds use — TONE did nothing at all on 22 of them. At 5 both are exactly as before */
    if (P.f && P.f[0] !== 'formant') { if (tone < 0) { const lo = 1.5 * f / (P.kt ? Math.pow(f / P.kt[0], P.kt[1]) : 1); P.f[1] = Math.max(P.f[1] * bright, Math.min(P.f[1], lo)) * env; P.f[2] = Math.max(P.f[2] * bright, Math.min(P.f[2], lo)) } else { P.f[1] *= bright * env; P.f[2] *= bright } }
    else if (tone && !P.tilt) P.tilt = .5;
    if (P.n) for (const n of P.n) if (n[4] > 0 && n[4] < .06) n[2] *= env;
    for (const o of P.o) if (o.t === 'pno') { o.ks = o.ks.slice(); o.ks[0] *= Math.pow(2, tone * 1.3) * (1 + punch * .3); P.tilt = 0 } else if (o.t === 'bank') { o.ks = [o.ks[0], (o.ks[1] || 0) + tone]; P.tilt = 0 } else if (o.t === 'smp') o.lv *= Math.pow(2, -tone * .24)   // (a bank: TONE leans its overtones) · a recording's level follows its brightness, so TONE gives part of it back · a piano: TONE and PUNCH are the hammer, soft felt to bare wood
    for (const o of P.o) { if (Array.isArray(o) && o[0] === 'fm') o[4] *= env; else if (!Array.isArray(o) && (o.t === 'fm' || o.t === 'fold' || o.t === 'fb')) o.i0 *= env }
    return P }
  /* (Build 83) what the dials turned since Build 83 (sh[10], js/audio.js shaped) do to a patch besides: DECAY and SUSTAIN reach the filter and the FM as well as the level, as one envelope does on any synth;
     TONE gives a pure tone overtones to open, and tilts a sound that had next to nothing for it to move */
  const patchFor = (ev, tone, punch, tail) => { const P = patchFor0(ev, tone, punch, tail), sh = ev.sh, m = sh[10] | 0; if (!m) return P; const dk = m & 16 ? (sh[4] - 5) / 5 : 0, su = m & 32 ? (sh[5] - 5) / 5 : 0;
    if (dk || su) { const k = Math.pow(dk < 0 ? 10 : 8, dk); if (P.f && P.f[0] !== 'formant') { P.f = P.f.slice(); if (P.f[1] > P.f[2] * 1.02) { P.f[3] = Math.max(.008, P.f[3] * k); P.f[2] = su < 0 ? P.f[2] * Math.pow(2, su) : P.f[2] + (P.f[1] - P.f[2]) * .7 * su } else if (P.f[1] >= P.f[2] * .98) { const c = P.f[2]; P.f[1] = c * Math.pow(2, 1.2 * Math.max(0, dk) + .6 * Math.max(0, su)); P.f[2] = Math.max(1.5 * ev.f, c * Math.pow(2, .9 * Math.min(0, dk) + 1.2 * Math.min(0, su) + .6 * Math.max(0, su))); P.f[3] = dk < 0 ? .12 : .35 } }
      for (const o of P.o) if (Array.isArray(o)) { if (o[0] === 'fm') o[6] = Math.max(.004, (o[6] || .1) * k) } else if (o.fall) o.fall = Math.max(.004, o.fall * k) }
    if (m & 1 && tone) { P.tilt = P.o.some(o => o.t === 'pno' || o.t === 'bank') ? .35 : Math.max(P.tilt || 0, .55); if (tone > 0) P.warm = Math.max(P.warm || 0, .5) } return P };
  const patchFor0 = (ev, tone, punch, tail) => ev.lab ? labPatch(ev.lab, tone, punch, ev.f) : ev.eng === 0 ? bassPatch(ev.snd, ev.f, tone, punch, tail, ev.vel || .8) : ev.eng === 1 || ev.snd > 12 ? bedsPatch(ev.eng === 1 ? ev.snd : [1, 5, 8, 10][ev.snd - 13] /* (Build 82) FROM_BEDS, js/audio.js */, ev.f, tone, punch, ev.E, ev.midi || 60, ev.sh[0]) : leadPatch(ev.snd, ev.f, tone, punch);

  /* (Build 67 audit) ONE SHAPE FOR EVERY OSCILLATOR, VOICE AND PATCH: each is made with all of its fields at once, in one order, and none is added
     later — so the per-sample loop stays as fast after a hundred different sounds as it is on the first (measured: 3.7 times less work, the output
     the same sample for sample) */
  const mkO = (type, lv, det, w, hz, mul, ratio, i0, i1, fall, ae, am, ks, raw, ph, pl, pr) => ({type, lv, det, w, hz, mul, ratio, i0, i1, fall, ae, am, ks, raw, ph, mph: 0, pl, pr, inc: 0, lvNow: lv, lvT: undefined, minc: 0, ie: 1, ik: 0, amp: 0, kb: null, kw: 0, klp: 0, kd: 0, kt: 0, kg: 0, kc: 0, kpd: 0, pa: null, pi: 0, pk: 0, sm: null, si: null, sw: null, gc: null, gcN: undefined, ig: 1, wv: 0, bk: null, br: 0, zb: null, zs: 0, zp: 0, z0: 0, z1: 0, zl: 0, zr: 0, zd: 1, zo: 0, zg: 1, rh: 0, r1: 0, r2: 0, d0: NaN, mW: NaN, mC: 1, mS: 0, mx: NaN, my: NaN, sW: NaN, sC: 1, sS: 0, sx: NaN, sy: NaN});
  /* (Build 67 audit) EVERY NOTE STARTS FROM THE SAME POINT: the oscillators used to start wherever a dice roll put them, so a wave and the pure tone
     under it added on one note and cancelled on the next (the same note, 6 to 18 dB apart on 24 of the 99 sounds). Now the waves start in step with
     each other and a quarter-turn from a pure tone — the two neither add nor cancel, which is the average of what the dice gave */
  const PH0 = (t, w) => t === 'saw' ? .25 : t === 'sq' ? .75 : t === 'pulse' ? (w / 2 + .5) % 1 : 0;
  /* (Build 76, Zac 12-24 on the Mangmi: "it's been stuttering a bunch, so do whatever you can to improve the smoothness of our systems") measured there: half of what a
     pad costs was the library's sine, asked for once a sample by every sine and twice by every bell. A steady sine is now a pointer that is turned (its length set right again every
     16 samples), and a bell's outer sine is worked out in place: a quarter-turn folded, then the sine's own series to its 13th power, within 2 parts in 10 billion (-190 dB) */
  const sinT = u => { u -= Math.floor(u + .5); if (u > .25) u = .5 - u; else if (u < -.25) u = -.5 - u; const x = u * 6.283185307179586, z = x * x;
    return x * (1 + z * (-.16666666666666666 + z * (.008333333333333333 + z * (-.0001984126984126984 + z * (2.7557319223985893e-6 + z * (-2.505210838544172e-8 + z * 1.6059043836821613e-10)))))) };
  const PR = new Float64Array(16), PO = new Float64Array(16), AE = new Float64Array(16), YM = new Float64Array(16);   // (Build 76) and of a note's own passes (see render): its noise, its envelope, its filtered wave
  const MO = new Float64Array(16), RA = new Float64Array(16), SI = new Float64Array(16);   // (Build 68) one stretch of the oscillators' sums (see render): shared by every voice, made once
  const PATCH0 = {o: null, f: null, n: null, v: null, kt: null, fl: null, flT: null, pe: null, d: 0, b: 0, tr: null, tilt: 0, warm: 0, grit: null, dust: 0, sl: null, fr: 0, nt: null, vw: null};
  /* THE SLOW LIFE (Zac 12-21: "deep, swelling, modular, ambient, meditative beds that you could play for 20 minutes ... little variations and evolutions
     that keep it fresh, but it's subtle, it's slow, it's deep"). A bed can carry several very slow cycles, tens of seconds to minutes long, whose lengths
     share no common measure, so together they never come round the same way twice. They run on ONE CLOCK, the sound engine's own time, not the note's:
     a note struck again, or a step to another chord, picks the evolution up exactly where it is and never starts it over. Each pitch sits at its own
     point of the cycles, so the inner voices of one held chord rise and sink in turn. Pitch is never touched. A cycle is [seconds, depth, phase 0..1]
       an oscillator:  sm its level (depth 0..1) · si its FM index (0..1) · sw its pulse width (± depth)
       a noise band:   an eighth value, its level
       the patch, sl:  f = a list of filter cycles (depth in octaves) · w = its place left to right (± depth) · v = the whole note's level (0..1) ·
                       h: 1 = the layers' levels are evened out as they cross, so the sound changes colour, not volume */
  const slow = (c, T, at) => .5 - .5 * Math.cos(TAU * (T / c[0] + (c[2] || 0) + at));   // 0..1
  /* THE OVERTONE BANK (Build 73, Zac 12-22, of the slow beds: "these are all sounding crazy similar … way more interesting synth pads. Super advanced, evolving,
     interesting, different ones … take some big psychedelic shots"). A pad made of a dozen or so pure tones, every one a true overtone of its note, and each with a
     level and a place left to right of its own, worked out afresh 750 times a second. What moves is only which overtones sound, how loud and where: the pitch never does.
     All of it runs on the one clock (see THE SLOW LIFE), so a chord struck again, or changed, carries on where it was. h = the overtones (1 the note, .5 the octave under it),
     w = how loud each may get, ev = how far the whole is kept level while they cross, a = the motion: it fills A (levels) and Q (places, -1 left … 1 right) from T (the clock), t
     (since the note began), sp (the note's own point) and v (the voice). Overtones a listener would hear as notes of their own keep to octaves, fifths and the ninth, so
     they agree with a minor chord as with a major one. */
  const hsh = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x) }, frac = x => x - Math.floor(x), swell = (T, s, at) => .5 - .5 * Math.cos(TAU * (T / s + at));
  const GATHER4 = [[24, 8], [40, 4], [48, 2], [56, 1], [62, .5], [64, .25]], GATHER3 = [[18, 6], [30, 3], [36, 1.5], [45, .5], [48, .25]];   // [until this sixteenth of the four bars, one cut lasts this many]; the second for a triplet grid
  const BANKS = {
    /* a chord that sprays its own overtones downward for ever: nine copies of the note a few hundredths of a hertz apart, as Jean-Claude Risset found in 1969 — overtone h
       meets itself h times as often as the first, so they chime one after another. Written here as what the nine add up to, not as nine oscillators. The notes of a chord run
       together, a breath apart, so the whole chord cascades as one */
    casc: {h: [.5, 1, 2, 3, 4, 6, 8, 9, 12, 16, 18, 24], w: [.42, .55, .5, .8, .8, .84, .76, .5, .62, .44, .26, .24], soft: 1400, ev: .3, a(B, T, t, sp) { const p = T * .037 + sp * .035, wide = .5 * Math.pow(swell(T, 83, 0), 2);
      for (let i = 0; i < B.n; i++) { const c = Math.cos(TAU * frac(B.h[i] * p)), c2 = 2 * c * c - 1, c3 = 2 * c * c2 - c, D = (1 + 2 * (c + c2 + c3 + 2 * c2 * c2 - 1)) / 9; B.A[i] = i === 0 ? .75 : i === 1 ? .45 + .55 * D : D * (1 - wide) + wide * .3 * (1 + c); B.Q[i] = i < 2 ? 0 : .95 * Math.sin(TAU * (i * .382 + T / 41)) } }},
    /* the stair with no top: a bright band climbs through everything the chord has, sweeping from left to right, and as it fades out above, the next is already rising below */
    rise: {h: [.5, 1, 2, 3, 4, 6, 8, 9, 12, 16, 18, 24, 32], w: [.5, .5, .6, .7, .7, .66, .6, .4, .46, .34, .2, .2, .14], ev: .3, a(B, T, t, sp, v) { const u = T / 9.5 + .35 * Math.sin(TAU * T / 97), f0 = Math.log2(v.ev.f / 110) + sp * .12;
      for (let i = 0; i < B.n; i++) { const f = frac((B.l[i] + f0) / 1.9 - u), z = (f - .5) / .125; B.A[i] = (i < 2 ? .55 : .03) + 1.25 * Math.exp(-z * z); B.Q[i] = i < 2 ? 0 : Math.sin(Math.PI * (f - .5)) * (Math.floor(T / 9.5) & 1 ? .95 : -.95) } }},
    /* a throat singer on every note: a low drone, and over it one overtone at a time made to whistle — it steps, holds, slides on, and leaves gaps for the next singer. The tune is never the same twice */
    throat: {h: [.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18], w: [.35, .5, .46, .4, .36, .3, .36, .26, .4, .4, .32, .3, .4, .26, .26, .26, .34, .26], ev: 0, a(B, T, t, sp, v) {
      if (!B.c) { const f = v.ev.f; B.c = [2, 3, 4, 6, 8, 9, 12, 16].filter(h => f * h > 620 && f * h < 2150).map(h => Math.log2(h)); if (!B.c.length) B.c = [f > 1500 ? 0 : 4] }
      const x = T / (2.1 + 2.3 * sp) + sp * 9, k = Math.floor(x), u = Math.min(1, (x - k) / .16), n = B.c.length, at = q => B.c[clamp(Math.round((n - 1) * (.5 + .34 * Math.sin(q * 1.9 + sp * 6) + .26 * Math.sin(q * .73 + sp * 11))), 0, n - 1)], q = u * u * (3 - 2 * u), c = at(k - 1) + (at(k) - at(k - 1)) * q, on = j => hsh(Math.floor(j / 2), Math.round(sp * 97)) < .5 ? .05 : 1, lv = on(k - 1) + (on(k) - on(k - 1)) * q, mouth = swell(T, 23, sp * .2);
      for (let i = 0; i < B.n; i++) { const z = (B.l[i] - c) / .08, h = B.h[i]; B.A[i] = (h < 4.5 ? .62 : h < 7.5 ? .06 + .5 * mouth : .02 + .08 * mouth) + 2.9 * lv * Math.exp(-z * z); B.Q[i] = i < 2 ? 0 : z * z < 3 ? .8 * (2 * sp - 1) : (i & 1 ? .4 : -.4) } }},
    /* a wide pad that is cut to pieces and heals: for a while it stands whole; then slices of it, on the beat, each a different colour and place, sixteen to a phrase; then whole again */
    shred: {h: [.5, 1, 2, 3, 4, 5, 6, 8, 9, 10, 12, 16, 20, 24], w: [.5, .66, .5, .42, .38, .22, .32, .32, .2, .14, .26, .2, .08, .12], ev: .3, a(B, T, t, sp, v, lo) { const r = v.ev.bt || 4, k = Math.floor(t * r + 1e-4), ph = t * r - k, K = lo ? k : Math.round(v.t0 * r) + k, s = K & 15, bar = lo ? 0 : Math.floor(K / 64);
      const c = swell(T, 57, 0), d0 = clamp((c - .22) / .36, 0, 1), dep = lo || d0 * d0 * (3 - 2 * d0), open = swell(T, 37, sp * .2), col = Math.floor(hsh(s, bar) * 6), hole = s % 4 !== 0 && hsh(s + 31, bar) < .26, len = [1, .5, .8, 1][Math.floor(hsh(s + 63, bar) * 4)], gate = hole || ph > len * .94 ? 0 : 1, side = (hsh(s + 7, bar) * 2 - 1) * .9;
      for (let i = 0; i < B.n; i++) { const h = B.h[i], z = (B.l[i] - 2.4) / .55, m = col === 0 ? 1.15 : col === 1 ? (h < 3 ? 1.5 : .1) : col === 2 ? (h >= 8 ? 2.8 : h < 2 ? .3 : .15) : col === 3 ? (h === 1 || h === 3 || h === 5 || h === 9 ? 1.7 : .04) : col === 4 ? .3 + 2.2 * Math.exp(-z * z) : (h === 2 || h === 4 || h === 8 || h === 16 ? 2 : .06);
        B.A[i] = (1 - dep) * (h < 5 ? .8 : .12 + 1.3 * open) + dep * gate * m; B.Q[i] = i < 2 ? 0 : (1 - dep) * .8 * Math.sin(TAU * (i * .29 + T / 53)) + dep * side } }},
    /* bronze bowls: every tone is two, a fraction of a hertz apart, so it throbs slowly; struck as the note begins, then again each in its own time, with a rim rubbed under them */
    bowl: {h: [1, 1, 2, 2, 3, 3, 6.02, 9.05, 5.43, 8.9], o: [-1, 1, -1.8, 1.8, -2.9, 2.9, 0, 0, 0, 0], w: [.7, .7, .48, .48, .46, .46, .44, .22, .26, .14], ev: 0, a(B, T, t, sp, v) { const P = 5.2 + 5.6 * sp, n = Math.floor(t / P), u = t - n * P, id = Math.round(v.t0 * 8) % 9973, st = j => j < 0 ? 0 : j === 0 ? 1 : .4 + .6 * hsh(j, id + sp * 50), a = st(n), b = st(n - 1), rub = .5 * swell(T, 17 + 9 * sp, sp);
      for (let i = 0; i < 10; i++) { const D = B.d[i], hit = i < 6 ? 1 : .55 + .9 * hsh(n * 3 + i, id); B.A[i] = Math.max(a * hit * Math.exp(-u / D), b * Math.exp(-(u + P) / D)) + (i < 6 ? rub * (i < 4 ? 1 : .6) : 0); B.Q[i] = (i & 1 ? 1 : -1) * (i < 2 ? .25 : .75) } }, d: [11, 11, 8, 8, 5.5, 5.5, 3, 1.8, .45, .28]},
    /* strings over a curved bridge: each pluck opens into a buzz of high overtones that pours down the string as it rings. They are plucked round and round, one after another, never quite together */
    /* every chord played backwards: it draws in out of nothing, the overtones arriving last and all at once at the very end — and what bursts out of that end is a spray of high ones, thrown wide */
    bloom: {h: [.5, 1, 2, 3, 4, 6, 8, 9, 12, 16, 18, 24], w: [.5, .72, .62, .6, .6, .58, .52, .38, .44, .34, .24, .22], ev: 0, a(B, T, t, sp, v) { const len = v.off / v.sr, P = len < 60 ? len / Math.max(1, Math.round(len / 6.4)) : 6.4, x = t + sp * .22 * (t > P * .5 ? 1 : 0), u = x % P, f = Math.min(1, t < len ? u / P : 1);
      for (let i = 0; i < B.n; i++) { const g = u - i * .09, b = i > 3 && t < len && g > 0 ? Math.exp(-g / (.55 + .07 * i)) : 0; B.A[i] = (i < 2 ? .2 : 0) + 1.2 * Math.exp(-(1 - f) * (1.8 + 1.25 * Math.max(0, B.l[i]))) + b; B.Q[i] = i < 2 ? 0 : (i & 1 ? 1 : -1) * (.2 + .75 * (b > .02 ? 1 : f)) } }},
    /* the chord flying round your head: four rings of overtones, two each way, slowing almost to a stop and spinning up again, each on a course of its own */
    orbit: {h: [.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 16], w: [.4, .56, .56, .52, .5, .3, .46, .16, .44, .36, .2, .34, .24], ev: 0, a(B, T, t, sp) {
      for (let g = 0; g < 4; g++) { const s = [37, 47, 59, 71][g], th = TAU * ((g & 1 ? -1 : 1) * (.9 * T + .86 * s / TAU * Math.sin(TAU * T / s)) + g * .25 + sp * .12), c = Math.cos(th), q = Math.sin(th); for (let i = g; i < B.n; i += 4) { const far = B.h[i] < 1.5 ? .12 : B.h[i] < 3.5 ? .45 : .8, r = far * (.5 + .5 * c); B.A[i] = 1 - far + r * r / far; B.Q[i] = (B.h[i] < 1.5 ? .3 : 1) * q } } }},
    /* FLOODGATE: the chord gathers itself over four bars. Whole at first; then cut in halves, in quarters, in eighths, faster and higher until it is almost a tone of its own; and on
       the first beat of the next four bars everything opens at once (ev.bx: how far into the four bars the note began, so the opening always falls on bar one) */
    gather: {h: [.5, 1, 2, 3, 4, 6, 8, 9, 12, 16, 18, 24, 32], w: [.5, .7, .58, .56, .56, .52, .46, .32, .38, .28, .18, .16, .1], ev: .15, a(B, T, t, sp, v) { const e3 = v.ev.bl === 12, C = e3 ? 48 : 64, X = t * (v.ev.bt || 4) + (v.ev.bx || 0) + 1e-4, x = X - Math.floor(X / C) * C, D = e3 ? GATHER3 : GATHER4; let j = 0; while (j < D.length - 1 && x >= D[j][0]) j++; const s0 = j ? D[j - 1][0] : 0, d = D[j][1], n = Math.floor((x - s0) / d), u = (x - s0) / d - n, z0 = clamp((x / C - .375) / .625, 0, 1), c = .8 + 3.6 * z0 * z0, wide = Math.exp(-x / C * 5.8), gate = j === 0 ? 1 : u < (d < 1 ? .55 : .7) ? 1 : 0, sd = n & 1 ? 1 : -1;
      for (let i = 0; i < B.n; i++) { const z = (B.l[i] - c) / .8; B.A[i] = j === 0 ? (i < 2 ? .95 : .35 + 1.5 * wide * (1 + .3 * Math.sin(TAU * (T / 3.1 + i * .37)))) : gate * (i < 2 ? .9 * (1 - z0) : 2 * Math.exp(-z * z)); B.Q[i] = i < 2 ? 0 : j === 0 ? .9 * Math.sin(TAU * (i * .382 + T / 21)) : sd * (.35 + .6 * z0) } }},
  };
  /* (Build 79) a struck chord that rains: the strike rings away, and on the beat one overtone at a time drips from each of its notes, each drop in a place of its own. Sixteen steps, then the
     same shower again with a drop or two changed */
  BANKS.drops = {h: [1, 2, 3, 4, 6, 8, 9, 12, 16], w: [.62, .4, .26, .32, .24, .24, .13, .15, .1], soft: 1800, ev: 0, a(B, T, t, sp, v) { const r = v.ev.bt || 4, x = t * r, k = Math.floor(x + 1e-4), K = Math.round(v.t0 * r), id = Math.round(sp * 97);
    for (let i = 0; i < B.n; i++) { const D = [2.6, 1.3, .8, .55, .36, .28, .24, .2, .15][i]; let a = Math.exp(-t / D) * (i ? 1 : 1.1); if (i === 0) a = Math.max(a, .16); B.A[i] = a; B.Q[i] = i < 2 ? 0 : .5 * Math.sin(TAU * (i * .382 + sp)) }
    for (let j = 0; j < 8 && k - j > 0; j++) { const q = K + k - j, s = q & 15, bar = s % 5 === 3 ? q >> 4 : 0, z = hsh(s + id, bar + 3); if (z > (s % 4 ? .32 : .5)) continue; const i = 1 + Math.floor(hsh(s * 7 + id, bar + 11) * (B.n - 1)), g = (.75 + .35 * hsh(s, id)) * Math.exp(-(x - k + j) / r / (.36 / (1 + i * .16)));
      if (g > B.A[i]) { B.A[i] = g; B.Q[i] = (hsh(s + 5, id) * 2 - 1) * .9 } } }};
  /* (Build 79) a pad that comes in as a wave does, in time with the song: every two bars the front runs up through the chord's overtones and across from one side to the other, breaks, and draws back low and dark */
  BANKS.tide = {h: [.5, 1, 1, 2, 2, 3, 4, 6, 8, 9, 12, 16], w: [.4, .52, .42, .44, .4, .36, .42, .34, .32, .2, .2, .15], o: [0, -.8, .8, -1, 1, 0, 0, 0, 0, 0, 0, 0], soft: 1500, ev: .25, a(B, T, t, sp, v) { const r = v.ev.bt || 4, P = 32 / r, u = frac((v.t0 + t) / P - sp * .04), up = u < .56 ? Math.sin(Math.PI / 2 * u / .56) : 0, back = u < .56 ? 0 : (u - .56) / .44, f = u < .56 ? 5.2 * up * up - 1.2 : 4 * (1 - back) * (1 - back) - 1.2, side = Math.floor((v.t0 + t) / P) & 1 ? -1 : 1;
    for (let i = 0; i < B.n; i++) { const z = B.l[i] - f, a = 1 / (1 + Math.exp(z * 3.2)), crest = Math.exp(-z * z * 2.2); B.A[i] = i < 3 ? .5 + .45 * a : .05 + .75 * a + .8 * crest * (u < .56 ? 1 : .3); B.Q[i] = i < 1 ? 0 : i < 5 ? (i & 1 ? .5 : -.5) : side * .85 * Math.cos(Math.PI * clamp(u / .56, 0, 1)) } }};
  /* (Build 79, Zac 12-26: "the test starts with a glitchy pattern, awesome, then it turns into sustained notes with big volume bumps") the same, never healed: the slices go on and on */
  BANKS.torn = {...BANKS.shred, a: (B, T, t, sp, v) => BANKS.shred.a(B, T, t, sp, v, .9 + .08 * swell(T, 37, .3))};
  /* (12-26, the 33 for the listening lounge) five new motions, every one written, none random: each is the same every time round */
  const stepOf = (v, t, m) => { const x = (v.t0 + t) * (v.ev.bt || 4) * (m || 1); return x + 2e-3 };
  /* two players share the overtones of a held chord, one counting sixteen, the other twelve, each sounding only in the other's gaps */
  BANKS.loom = {h: [.5, 1, 2, 3, 4, 4, 8, 8, 16, 2], w: [.4, .58, .42, .16, .42, .36, .3, .24, .14, .3], soft: 1700, ev: 0, a(B, T, t, sp, v) { const x = stepOf(v, t), k = Math.floor(x), r = v.ev.bt || 4;
    for (let i = 0; i < B.n; i++) { B.A[i] = i < 2 ? .62 : .05; B.Q[i] = 0 }
    for (let j = 0; j < 9; j++) { const q = k - j, a = LOOMA[(q % 16 + 16) % 16], b = LOOMB[(q % 12 + 12) % 12], u = (x - q) / r; for (const [i, side, d] of [[a, -.7, .55], [b, .7, .45]]) if (i) { const g = .85 * (1 - Math.exp(-u / .07)) * Math.exp(-u / d);  /* (Build 81, Zac 12-26: "weird volume spikes in here") each thread swells in and is no louder than the chord it is woven into */ if (g > B.A[i]) { B.A[i] = g; B.Q[i] = side } } } }};
  const LOOMA = [4, 0, 0, 5, 0, 0, 3, 0, 6, 0, 0, 4, 0, 0, 5, 0], LOOMB = [0, 2, 8, 0, 6, 0, 0, 9, 0, 4, 0, 7];
  /* a held chord as snow: a grain every thirty-second, each one overtone, softly shaped, falling side to side in a figure of sixteen */
  BANKS.snow = {h: [.5, 1, 2, 3, 4, 6, 8, 9, 12, 16, 18], w: [.42, .6, .46, .36, .4, .36, .34, .2, .26, .2, .14], soft: 1700, ev: .2, a(B, T, t, sp, v) { const x = stepOf(v, t, 2), k = Math.floor(x), deep = .5 + .5 * swell(T, 23, sp * .2);
    for (let i = 0; i < B.n; i++) { B.A[i] = i < 2 ? .6 : i < 4 ? .22 : .04; B.Q[i] = i < 2 ? 0 : (i & 1 ? .3 : -.3) }
    for (let j = 0; j < 3; j++) { const q = k - j, s = (q % 16 + 16) % 16, i = SNOW[s], u = (x - q) / 2.6; if (!i || u >= 1) continue; const g = 1.7 * deep * Math.pow(Math.sin(Math.PI * u), 2) * (s % 4 ? .8 : 1); if (g > B.A[i]) { B.A[i] = g; B.Q[i] = s & 1 ? .85 : -.85 } } }};
  const SNOW = [4, 8, 6, 3, 9, 5, 8, 2, 6, 10, 4, 7, 5, 9, 3, 8];
  /* a wide chord that breathes with the beat: it ducks on every beat and opens in the space after it, a little brighter every bar until the eighth */
  BANKS.pump = {h: [.5, 1, 1, 2, 2, 3, 4, 5, 6, 8, 9, 12, 16], o: [0, -.9, .9, -1.2, 1.2, 0, 0, 0, 0, 0, 0, 0, 0], w: [.42, .5, .5, .4, .4, .36, .34, .14, .28, .26, .18, .18, .13], soft: 2000, ev: 0, a(B, T, t, sp, v) { const x = stepOf(v, t) / 4, p = x - Math.floor(x), z = Math.min(1, p / .62), g = .1 + .9 * z * z * (3 - 2 * z), bar = (x / 32) % 1, c = 1.5 + 2.1 * (.5 - .5 * Math.cos(TAU * bar)) + .9 * z;
    for (let i = 0; i < B.n; i++) { B.A[i] = g * (i < 3 ? 1 : 1 / (1 + Math.exp((B.l[i] - c) * 3))); B.Q[i] = i < 1 ? 0 : i < 5 ? (i & 1 ? -.75 : .75) : (i & 1 ? -.55 : .55) } }};
  /* the odd overtones (hollow, a clarinet) and the even ones (open, an organ) trade places, left and right, over two bars */
  BANKS.odd = {h: [.5, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 16], w: [.42, .62, .5, .46, .42, .22, .34, .1, .32, .28, .14, .24, .16], soft: 1500, ev: .5, a(B, T, t, sp, v) { const x = stepOf(v, t) / 32, m = .5 - .5 * Math.cos(TAU * x), far = .75 * Math.sin(TAU * x / 2), up = swell(T, 41, sp * .2);
    for (let i = 0; i < B.n; i++) { const h = B.h[i], odd = h % 2 === 1; B.A[i] = h < 1.5 ? .85 : (odd ? 1 - m : m) * (h < 5 ? 1.2 : .35 + 1.1 * up); B.Q[i] = h < 1.5 ? 0 : odd ? -far : far } }};
  /* one key plays its own arpeggio: the note, and over it eight steps of its own overtones, the same eight every time */
  BANKS.spark = {h: [1, 2, 3, 4, 6, 8, 9, 12, 16], w: [.62, .42, .32, .34, .28, .26, .16, .17, .12], soft: 1800, ev: 0, a(B, T, t, sp, v) { const r = v.ev.bt || 4, x = t * r + 2e-3, k = Math.floor(x); for (let i = 0; i < B.n; i++) { B.A[i] = i ? .02 : .3 + .8 * Math.exp(-t / .5); B.Q[i] = 0 }
    for (let j = 0; j < 6 && k - j >= 0; j++) { const q = k - j, s = q & 7, i = SPARK[s]; if (!i) continue; const g = (s === 0 ? 1.25 : 1) * Math.exp(-(x - q) / r / .2); if (g > B.A[i]) { B.A[i] = g; B.Q[i] = [0, -.5, .5, -.25, .6, -.6, .3, -.3][s] } } }};
  const SPARK = [1, 3, 2, 5, 4, 7, 3, 4];
  for (const k in BANKS) BANKS[k].l = BANKS[k].h.map(Math.log2);
  /* THE SAMPLER (Build 73, Zac 12-22: "a vocal that is like chopped into pieces and the arpeggiator is sampling from different sections of the sample … something with
     grit and texture and character"). SMP holds the recordings (js/samples.js: our own, worked out by our own models · js/recordings.js: real instruments), each at a handful of pitches: the nearest one is
     played, a little faster or slower, so it lands exactly on the note. A recording cut into pieces (a sung line) has a row of pieces at every pitch, and the note says which it wants:
     ev.cut = [piece, backwards 0/1, where in it to begin 0..1, octaves up or down]. Backwards, a piece is timed to arrive at its own beginning just as the note ends. */
  const SMP = {};
  /* (Build 79) RECORDINGS BY LOUDNESS, as a sampled piano has them: a zone is [the note, its takes, and if it has any softer layers [[the hardest velocity it answers, its takes], … softest first]]. The takes are for
     everything harder than those. Layers are cut level with each other: the velocity sets how loud, the layer only which strike. A zone without layers plays its takes at any velocity, as it always did */
  /* what opening a family's tone adds to its loudness, in dB from the middle to the hardest strike (measured on the 99 sounds: tone only, one level), taken back in the voice, so a strike is as loud as its velocity says */
  const hardQ = (P, eng) => { const t = P.o.map(o => Array.isArray(o) ? o[0] : o.t); return t.includes('ks') ? 3.5 : t.includes('smp') ? 2.6 : t.includes('bank') || t.includes('pno') ? 2 : eng === 0 ? .3 /* a bass is loud by its fundamental */ : t.some(k => k === 'saw' || k === 'pulse' || k === 'sq' || k === 'fm') ? 1.3 : .7 };
  let RRC = 0;   // which take a printed sound plays next: the same note twice is never the same recording twice
  const takesOf = (z, v) => { if (z[2]) for (const q of z[2]) if (v <= q[0]) return q[1]; return z[1] };
  const UQ = [1.93185, 1.41421, .51764];   // six poles, flat up to the corner (the bass under an arp)
  /* (Build 80) ONE FORM FOR EVERY NOTE: every note carries every field, so no kind of note is new to the audio thread's fast code */
  const NOTE = e => ({t: e.t, off: e.off, f: e.f, vel: e.vel, midi: e.midi, lid: e.lid, lv: e.lv, eng: e.eng, snd: e.snd, sh: e.sh, E: e.E, pan: e.pan, hold: e.hold, mono: e.mono, strike: e.strike, mf: e.mf, gf: e.gf, gs: e.gs, lab: e.lab, bt: e.bt, ch: e.ch, cut: e.cut, under: e.under, tie: e.tie, rh: e.rh, gl: e.gl, hd: e.hd, va: e.va, msw: e.msw, rnd: e.rnd, pb: e.pb, bx: e.bx, bl: e.bl});
  class Voice {
    constructor(ev, sr) {
      this.at = 0; this.gNow = 1; this.vnw = 0; this.vg = 1; this.vgP = 1; this.sw = 0; this.swK = 0; this.fdt = 0; this.fm1 = null; this.fm2 = null; this.fnorm = 1; this.a1 = 0; this.a2 = 0; this.a3 = 0; this.sk = 0; this.bank = 0; this.lgFrom = 0; this.lgT = undefined; this.lgDur = 0; this.hkTo = undefined; this.hkx = 0; this.dk = undefined; this.da = 0; this.tkT = undefined; this.tnT = 1; this.warmT = 0; this.vibT = 0; this.fcG = 1; this.un = ev.under ? 1 : 0; this.us = [0, 0, 0, 0, 0, 0]; this.uc = [0, 0, 0, 0, 0, 0, 0, 0, 0]; this.c0 = NaN; this.g0 = NaN; this.f9 = NaN; this.f8 = NaN; this.kt0 = null; this.ktV = 1; this.kt1 = NaN; this.pf1 = null; this.fnK = 0; this.fnE = 1; this.hd = 0; this.hdT = undefined; this.hdL = 0; this.hc = 1; this.ht = 1; this.hn = 1; this.hl = 0; this.hx = 0; this.hw = 0; this.kg = ev.tie ? 1 : 0; this.h0 = 0; this.h1 = 0; this.fnk = null; this.nz = null; this.nc = null; this.hdk = 0; this.htP = 1; this.lvP = 0; this.lv0 = undefined; this.hq = undefined; this.vx = 0; this.vy = 0;   /* (Build 80, Zac 12-26: "I just changed dynamics … it totally crashed the game") a voice with DYNAMICS gained this one field half-way through being made, so it was a new kind of object: the audio thread threw away its fast code and ran the slow one, about 15 times the work for a moment, and the handheld fell behind and rebuilt its sound (tests/audit/perf/B80-voice-one-form.js) */   // (Build 67 audit) every field a voice may ever carry, from the start
      this.ev = ev; this.sr = sr; this.t = 0; this.n = 0; this.lv = ev.lv; this.done = false; this.fade = 1; this.fading = 0; this.fw = 0;
      const sh = ev.sh, tone = (sh[0] - 5) / 5, punch = (sh[1] - 5) / 5, tail = (sh[3] - 5) / 5, P = Object.assign({}, PATCH0, patchFor(ev, tone, punch, tail));
      this.P = P; this.drift = 0; this.wander = rnd() * 100; this.vv = P.v ? (Array.isArray(P.v[0]) ? P.v : [P.v]) : null;   // (the vibratos, listed once)
      /* (Build 66) VIBRATO (0 = none … 10 = ±40 cents, 5.4 Hz, easing in over a third of a second) and DRIVE (0 = none … 10: a warm saturation, level held) */
      { const vb = Number.isFinite(sh[7]) ? sh[7] / 10 : 0, dr = Number.isFinite(sh[8]) ? sh[8] / 10 : 0; const nw = sh[10] | 0; this.vnw = nw & 128 ? 1 : 0; this.vib = (this.vnw ? 60 : 40) * Math.pow(vb, this.vnw ? .85 : 1.4); this.udr = dr > 0 ? 1 + 7 * Math.pow(dr, nw & 256 ? .8 : 1.3) : 0; this.dpi = 0; this.dpo = 0; this.dpc = 1 - Math.exp(-1 / (sr * .03)) }
      /* (Build 79, Zac 12-26: "every attack is hitting at 100") HOW HARD A NOTE IS STRUCK REACHES ITS TONE (ev.hd, -1 soft … 1 hard; none: the voice exactly as it was). As on the greats: the TB-303's
         accent opens the filter with the level and works on a slid note too; a Nord's and an Elektron's velocity goes to amp and filter; a piano's felt is stiffer the faster it lands (Askenfelt, KTH), so the
         high overtones come up. Each family takes it where it is played: a filter opens, a bell's FM bites, felt hardens, a fingertip turns into a nail, a pure tone warms; the pick and hammer noise and a soft
         note's onset follow; and one gentle tilt above the note itself for the sounds with nothing else to open. */
      if (ev.hd !== undefined) { this.hd = clamp(ev.hd, -1, 1); this.hw = 1 - Math.exp(-TAU * clamp(3 * ev.f, 400, 3200) / sr); this.hardOf(); this.hardFm(P, this.hd); this.hq = hardQ(P, ev.eng); this.lv *= Math.pow(10, -this.hq * this.hd / 20) }
      this.t0 = ev.t; this.sp = (ev.midi || 60) * .618034 % 1; this.sg = 1; this.sq = 0;   // (THE SLOW LIFE) the note's place on the one clock, and its own point in the cycles
      const p = clamp(ev.pan, -1, 1); this.pl = Math.cos((p + 1) * Math.PI / 4); this.pr = Math.sin((p + 1) * Math.PI / 4);
      this.osc = [];
      this.kd = null; this.kp = 0; this.kn = 0; this.ks = 0; this.kv = 0;   // (Build 79) THE KEY COMING BACK UP: its recording, where it begins, its length, its speed, its level
      for (const o of P.o) {
        if (!Array.isArray(o)) this.osc.push(mkO(o.t, o.lv, o.det || 0, o.w, 0, o.mul || 1, o.ratio, o.i0, o.i1, o.fall, o.ae, o.am, o.ks, o.raw, 0, this.pl, this.pr));
        if (!Array.isArray(o)) { const q = this.osc[this.osc.length - 1]; q.sm = o.sm || null; q.si = o.si || null; q.sw = o.sw || null; q.gc = o.gc || null; this.sq += q.lv * q.lv }
        else { this.osc.push(mkO(o[0], o[1], o[2], o[3], o[0] === 'fm' ? 0 : o[4] || 0, 1, o[3], o[4], o[5], o[6], undefined, undefined, undefined, undefined, PH0(o[0], o[3]), this.pl, this.pr)); this.sq += o[1] * o[1] }
      }
      /* THE BASS UNDER AN ARP KEEPS OUT OF ITS CHORD (Build 73, Zac 12-22, FAT ANALOG under SEA GLASS: "this one actually sounds bad and out of tune"). The notes were in tune: it was the
         overtones. The fifth overtone of a low A is a C sharp and the seventh a G a third of a semitone flat, and a bright bass lays both right beside the arp's own C and G. So a bass that plays
         UNDER BEDS or LEAD keeps its first three overtones (itself, its octave, its fifth) and lets the rest go (six poles, just above the third), and a layer an octave below is a pure tone, as its
         own fifth and seventh overtones fall there too. Played on its own on the BASS engine, every sound is exactly as it was. */
      if (this.un) for (const o of this.osc) { const c = 1200 * Math.round(o.det / 1200), x = o.det - c; if (x > 7 && x < 50) o.det = c + 7; else if (x < -7 && x > -50) o.det = c - 7;   // (two layers spread wide apart are drawn in to a gentle seven cents)
        if (o.mul * Math.pow(2, o.det / 1200) < .6 && (o.type === 'sq' || o.type === 'saw' || o.type === 'pulse')) { o.lv *= o.type === 'saw' ? .64 : 1.2; o.type = 'sine' } }
      // filter state: SVF (ic1, ic2) or ladder (s1..s4)
      for (const o of this.osc) if (o.type === 'fm' || o.type === 'fold' || o.type === 'fb' || o.type === 'sync') { o.ie = 1; o.ik = Math.exp(-1 / (Math.max(.001, o.fall) * sr)) }   // an FM index falls from i0 to i1: kept as a running value
      for (const o of this.osc) { if (o.am) o.amp = rnd() * TAU; if (o.type === 'ks') this.ksInit(o, ev.f, sr); if (o.type === 'pno') this.pnInit(o, ev.f, (ev.vel || .8) * Math.pow(2, 1.5 * this.hd), sr); if (o.type === 'smp') this.smpInit(o, ev, sr); if (o.type === 'bank') { this.bankInit(o); this.bank = 1 } }   // (Build 65) a breathing partial starts from its own point · a string is plucked
      this.gi = 0; this.gh = 0;   // (Build 65) grit: the held sample
      for (const o of this.osc) if (o.type === 'smp' && o.zb && SMP[o.ks].u) { const u = SMP[o.ks].u; this.kd = o.zb; this.kp = u[0]; this.kn = u[1] - 2; this.ks = SMP[o.ks].sr / sr; this.kv = u[2] * o.lv / 32768 }
      this.fs = [0, 0, 0, 0]; this.G = 0; this.k = 0; this.ft = P.f ? P.f[0] : '';
      this.noise = (P.n || []).map(n => { const w = Math.tan(Math.PI * clamp(n[0], 30, sr * .45) / sr), k = 1 / n[1], a1 = 1 / (1 + w * (w + k)), a2 = w * a1;   // (Build 68) a noise band never moves: its filter is worked out once here (it was worked out again every 16 samples, to the same numbers)
        return {hz: n[0], q: n[1], lv: n[2] * Math.sqrt(sr / 48000), a: n[3], d: n[4], post: n[5], pre: n[6], ic1: 0, ic2: 0, dv: 1, dk: n[4] ? Math.exp(-1 / (n[4] * sr)) : 1, a1, a2, a3: w * a2, k, sm: n[7] || null, g: 1, out: false} });
      if (this.hd) for (let k = 0; k < this.noise.length; k++) if (P.n[k][4] > 0 && P.n[k][4] < .06) this.noise[k].lv *= Math.pow(2, 1.2 * this.hd);   // (Build 79) the hammer, the pick, the finger
      this.bv = 1; this.bk = Math.exp(-1 / (.012 * sr)); this.dcz = 0; this.dcz2 = 0; this.dcc = 1 - Math.exp(-TAU * 10 / sr);   // the bite's decay · a 10 Hz DC blocker for a lopsided drive
      this.pb = (ev.pb || 0) * .12; this.hph = 0; this.f0inc = ev.f / sr; this.hk = this.hkOf(ev.f); this.hkStep = 1 / (sr * .015);   // the four overtones start at the first one a small speaker plays (~260 Hz): 2–5 for an A2, 7–10 for an E1
      this.gl = ev.gl || null; this.glc = null; this.gz = ev.eng === 0 ? 0 : 1; this.gz1 = 0;   // (Build 79) A WRITTEN CUT (gl, js/audio.js)
      this.ch = ev.ch; this.gv = ev.ch && ev.ch[2] && !ev.ch[2][0] ? 0 : 1; this.gk = 1 - Math.exp(-1 / (sr * .004));   // CHOP (LAB): a gate in time with the tempo, its edges softened (4 ms)
      this.env = 0; this.stage = 0; this.E = ev.E; this.off = Math.max(1, Math.round((ev.off - ev.t) * sr)); this.hold = ev.hold;
      /* (Build 66, Zac 12-18: "a high popping click at every bar reset" — LOCKED ORBIT's accented A0 on a phone speaker) NO NOTE RISES FASTER THAN A
         QUARTER OF ITS OWN CYCLE: a 2 ms attack on a 27.5 Hz note is a step — a speaker that cannot play the note plays only its click. The floor is
         9 ms at A0, 4.5 ms at A1, 2.3 ms at A2 and nothing that matters above (capped at 12 ms) */
      this.settle(sh);
      const aMin = Math.min(.012, .25 / Math.max(20, ev.f)); this.aMin = aMin;
      this.aInc = 1 / Math.max(1, Math.max(aMin, ev.E.a) * sr); this.dK = Math.exp(-1 / Math.max(1, ev.E.d * sr)); this.rK = Math.exp(-1 / Math.max(1, ev.E.r / 3 * sr));
      this.mul = new Float32Array(this.osc.length).fill(1); this.ctl = 0; this.flr = .75 + rnd() * .5; this.flp = rnd() * TAU; if (P.fl && P.flT != null) { this.flr = 1; this.flp = TAU * P.fl[0] * P.flT - Math.PI / 2 }   // (a LAB wobble: in time with the bar)
      /* PUNCH, the same gesture on every sound (2.34): above 5 a short, tight transient at the start of the note (the bite); below 5 the start is
         softened. TONE's TILT (sounds marked tilt): the console-style bright/dark control — the top is lifted or lowered around 1.2 kHz, and the
         level is held (it changes the colour, not the volume). */
      this.bite = Math.max(0, punch) * .9; this.soft = Math.max(0, -punch) * .035; this.tk = Math.pow(2, tone * 1.4 * (P.tilt || 0)); this.tn = this.tk > 1 ? 1 / Math.pow(this.tk, .35) : 1; this.warm = P.warm ? 1 + 3 * Math.max(0, tone) * P.warm + this.hl : this.hl ? 1 + this.hl : 0; this.tl = 0; this.tc = 1 - Math.exp(-TAU * 1200 / sr);
      if (sh[10] & 2 && punch) { this.bite = punch > 0 ? 1.5 * punch : .75 * punch; this.bk = Math.exp(-1 / (((punch > 0 ? .03 : .06) + Math.min(.4, ev.E.a)) * sr)) }   // (Build 83) PUNCH turned since: the strike stands out longer and on every sound; below 5 it steps back behind the note
      // (WARMTH, for pure tones: TONE above 5 grows real harmonics with a soft saturation, level held)
      if (this.soft) this.aInc = 1 / Math.max(1, Math.max(aMin, ev.E.a + this.soft) * sr);
      else if (punch > 0 && ev.E.a > .03) this.aInc = 1 / Math.max(1, Math.max(aMin, ev.E.a * (1 - .75 * punch)) * sr);   // a pad's punch: a snappier start
      if (this.hd < 0) this.aInc = 1 / (1 / this.aInc + .006 * this.hd * this.hd * sr); else if (this.hd > 0) this.bite += .3 * this.hd;   // (Build 79) a soft touch speaks up to 6 ms more gently, from the same instant; a hard one bites
      /* A SLOW ATTACK NEVER MOVES OR STRETCHES A NOTE (Zac 12-16: "it should still keep intact the starting position of every note right? just slower
         onset?"). Every note starts on its step and ends when the pattern says. An attack longer than the note is fitted inside it: the rise takes the
         whole note and arrives exactly as it ends; and the further ATTACK is turned past that point, the later the rise blooms (aw bends the straight
         rise into a curve that hangs back). Notes used to be held on until a long attack had finished, which ran them into each other. */
      { const a = 1 / this.aInc / sr, hold = this.off / sr; this.au = 0; this.aw = 0; this.ap = 1; if (a > hold) { this.aInc = 1 / Math.max(this.off, Math.round(aMin * sr)) /* (Build 67 audit) a note shorter than the quarter-cycle floor still rises no faster than the floor */; this.aw = Math.min(1, (a / hold - 1) / 3); if (ev.E.b) this.ap = Math.min(1, Math.max(4 * hold, ev.E.b) / a) } }
      /* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") ATTACK turned above as designed (E.b, the
         sound's own attack: js/audio.js shaped) on a note too short for it: as on any ADSR, the rise never gets to the top before the note ends, and the slower the attack the
         lower it gets (ap). Its curve hung back as far as it goes from four times the note on, so the top steps of the dial were one sound */
    }
    /* THE PLUCKED STRING (Build 65, Zac 12-18: "a nylon guitar for the lead that has some artifacts and reversals in it" · an upright for the bass):
       Karplus–Strong. A burst of noise, softened like a fingertip (not a pick) and shaped by where along the string it is plucked, goes round a delay
       line one period long; each time round it is darkened a little (a one-pole low-pass: the damping) and loses a little (so it rings for its T60,
       shorter on higher strings). ks = [damping 0..1, T60 seconds at 110 Hz, softness 0..1, pluck position 0..0.5]. */
    ksInit(o, f, sr) { const [damp, t60, soft0, pick] = o.ks, soft = this.hd ? 1 - clamp((1 - soft0) * Math.pow(2, 1.6 * this.hd), .03, 1) : soft0, size = Math.ceil(sr / 18) + 4, b = new Float32Array(size), n = Math.max(4, Math.min(size - 2, Math.round(sr / f))), pk = Math.max(1, Math.round(n * pick));
      let lp = 0, mean = 0, mx = 1e-9; for (let i = 0; i < n; i++) { lp += (1 - soft) * ((rnd() * 2 - 1) - lp); b[i] = lp }
      for (let i = n - 1; i >= pk; i--) b[i] -= b[i - pk];
      for (let i = 0; i < n; i++) mean += b[i]; mean /= n; for (let i = 0; i < n; i++) { b[i] -= mean; mx = Math.max(mx, Math.abs(b[i])) } for (let i = 0; i < n; i++) b[i] /= mx;
      o.kb = b; o.kw = n % size; o.klp = 0; o.kd = clamp(damp, .05, 1); o.kt = t60; o.kg = .999; o.kc = o.ks[4] || 0 }   // (Build 67 audit) a fifth value: a soft ceiling on what the string sends out (the loop itself is untouched) — the first trips of a pluck stood 20 dB over its ring, so every note ran the whole instrument into the limiter
    /* THE STRUCK STRING (Build 72, Zac 12-21: "a real vintage muted piano" for BEDS, "really vintage but a little more punch" for LEAD): a piano
       note, overtone by overtone, as a real string gives them. The overtones sit a hair wider apart than whole numbers (a stiff string; the first one
       is exactly the note); the felt of the hammer takes the high ones, less so when it strikes harder, and the ones with a still point where it
       strikes are missing; the high ones die first; and each is two strings nearly in tune: one loud and quick to fade, one quiet and long. That
       is the piano's fast fall and its long singing tail. pn (kept in ks) = [felt: Hz where the hammer goes soft, ring: seconds to -60 dB at 220 Hz, how
       fast the highs die, cents between the strings, where it strikes 0..0.5]. Each overtone is a turning pointer: x, y, turned and shrunk a little per sample. */
    pnInit(o, f, vel, sr) { const [felt, ring, dull, beat, at] = o.ks, B = 2.2e-4 * Math.pow(2, (69 + 12 * Math.log2(f / 440) - 45) / 13), fh = felt * Math.pow(vel / .75, .9) * Math.pow(f / 220, .35), A = [], N = 26;
      const sb = Math.sqrt(1 + B), am = []; let E = 0;
      for (let k = 1; k <= N; k++) { const m = k * Math.sqrt(1 + B * k * k) / sb, hz = f * m; if (hz > Math.min(9000, sr * .42)) break; const a = Math.abs(Math.sin(Math.PI * k * at)) / Math.pow(k, .55) / Math.pow(1 + (hz / fh) * (hz / fh), 1.15); am.push([m, a, hz]); E += a * a }
      const g = 1 / Math.sqrt(E + 1e-12), t1 = ring * Math.pow(220 / f, .5); let top = 0; for (const q of am) top = Math.max(top, q[1]);
      for (const [m, a, hz] of am) { if (a < top * .0012) continue; const T = t1 / (1 + dull * Math.pow(Math.max(0, hz - f) / 1000, 1.2)), c = Math.pow(2, beat / 1200);
        A.push([m / Math.sqrt(c), Math.exp(-6.9 / (T * .42 * sr)), 0, a * g * .74, 0, 0]); A.push([m * Math.sqrt(c), Math.exp(-6.9 / (T * 1.5 * sr)), 0, a * g * .3, 0, 0]) }
      o.pa = A; o.pi = 0; o.pk = 0 }
    smpInit(o, ev, sr) { const S = SMP[o.ks]; o.zb = null; o.zs = S && S.st || 0; if (o.zs) this.bank = 1; /* a PRINTED sound carries its sides in a second half, S.st samples on */ o.rh = ev.rh && ev.cut && ev.cut[1] ? 1 - Math.exp(-TAU * ev.rh / sr) : 0; o.r1 = 0; o.r2 = 0; if (!S) return; const c = ev.cut || null, up = c && c[3] ? Math.pow(2, c[3]) : 1, m = 69 + 12 * Math.log2(ev.f * o.mul / 440); let z = S.z[0]; for (const q of S.z) if (Math.abs(q[0] - m) < Math.abs(z[0] - m)) z = q;
      const tk = takesOf(z, ev.va === undefined ? ev.vel : ev.va), n = tk.length, r = tk[(((c ? c[0] : S.rr ? RRC++ : 0) + (o.w || 0)) % n + n) % n], len = r[1]; o.zb = S.d; o.z0 = r[0]; o.z1 = r[0] + (r[2] || len - 1); o.zl = r[3] || 0; o.zg = r[4] || 1; o.zr = S.sr / (440 * Math.pow(2, (z[0] - 69) / 12)) * up; o.zo = 0;
      const skip = (c ? c[2] || 0 : 0) * len; if (c && c[1]) { o.zd = -1; o.zp = Math.min(o.z0 + len - 2, o.z0 + Math.max(.06 * S.sr, (ev.off - ev.t) * ev.f * o.mul * o.zr)) } else { o.zd = 1; o.zp = o.z0 + skip;
        /* a string is loudest where it is plucked: a cut begun further in, or an octave up, came 4 to 9 dB under the others. What its first .2 s has lost is measured on the recording and three quarters of it given back (never more than 9 dB) */
        if (skip || up !== 1) { const w = ev.f * o.mul * o.zr * .2, e = (at, n) => { const h = Math.max(1, n / 256); let q = 0, k = 0; for (let x = at; x < at + n && x < o.z1; x += h) { const v = S.d[x | 0]; q += v * v; k++ } return k ? q / k : 0 }, e0 = e(o.z0, w / up), e1 = e(o.zp, w); if (e1 > 0 && e0 > e1) o.zg *= Math.min(2.8, Math.pow(e0 / e1, .375)) } }
      if (o.zd < 0 || skip) o.zo = 1 }   // (zo: begun in the middle of a wave, so it fades in over 3 ms)
    hardOf() { const h = this.hd; this.hc = Math.pow(2, (h > 0 ? .8 : 1.1) * h); this.ht = Math.pow(2, (h > 0 ? .7 : 1) * h) }   // the filter's reach and the tilt's
    hardFm(P, h) { const k = Math.pow(2, .8 * h); for (const o of P.o) if (Array.isArray(o)) { if (o[0] === 'fm') { o[4] *= k; o[5] *= k } } else if (o.t === 'fm' || o.t === 'fold') { o.i0 *= k; o.i1 *= k } else if (o.t === 'fb') { o.i0 = Math.min(1.25, o.i0 * k); o.i1 = Math.min(1.25, o.i1 * k) } this.hl = h <= 0 ? 0 : P.warm ? 2 * h * P.warm : this.ev.eng && P.o.every(o => /^(sine|tri)$/.test(Array.isArray(o) ? o[0] : o.t)) ? 1.5 * h : 0 }   // a bell's bite, a pure tone's warmth
    pnTurn(o) { for (const q of o.pa) { const w = TAU * o.inc * q[0]; q[4] = Math.cos(w) * q[1]; q[5] = Math.sin(w) * q[1] } o.pi = o.inc }
    bankInit(o) { const M = BANKS[o.ks[0]] || BANKS.casc, n = M.h.length, z = () => new Float64Array(n); o.bk = {M, n, h: M.h, l: M.l, d: M.d || null, o: M.o || null, c: null, W: z(), A: z(), Q: z(), S: z(), P: z(), x: z(), y: z(), cs: z(), sn: z(), a: z(), da: z(), s: z(), ds: z(), on: new Uint8Array(n), inc: 0, br: 0, e0: 0, k: 0}; o.br = o.ks[1] || 0 }
    /* the bank's levels and places, once every 64 samples: the motion asked, evened out, eased (4 ms, so a strike or a cut never clicks), and handed to the loop as straight ramps */
    bankTick(o) { const B = o.bk, n = B.n, sr = this.sr, T = this.t + this.t0, first = !B.k++;
      if (B.inc !== o.inc || B.br !== o.br) { B.inc = o.inc; B.br = o.br; B.e0 = 0; const f = o.inc * sr, ow = Math.min(f, 240) * .0018; let u0 = 0, u1 = 0; for (let i = 0; i < n; i++) { const hz = f * B.h[i] + (B.o ? B.o[i] * ow : 0), w = TAU * hz / sr; B.cs[i] = Math.cos(w); B.sn[i] = Math.sin(w); B.W[i] = B.M.w[i] * (B.M.soft && hz > B.M.soft ? Math.sqrt(B.M.soft / hz) : 1) /* (soft: the hertz above which the bank lies back) */ * clamp((9500 - hz) / 3000, 0, 1) * clamp((hz - 24) / 14, 0, 1) * Math.pow(Math.max(1, B.h[i]), .6 * B.br);
          const q = B.M.w[i] * clamp((9500 - hz) / 3000, 0, 1), ear = hz < 1200 ? hz * hz / (hz * hz + 3600) : 1 + 1.4 * Math.min(1, (hz - 1200) / 900), on = B.h[i] < 5 ? 1 : .45; u0 += q * q * ear * on; q && (u1 += B.W[i] * B.W[i] * ear * on) }
        if (B.br) { const k = Math.sqrt((u0 + 1e-9) / (u1 + 1e-9)); for (let i = 0; i < n; i++) B.W[i] *= k } for (let i = 0; i < n; i++) B.e0 += B.W[i] * B.W[i] }   // (TONE leans the overtones and the ear hears the high ones louder: the whole is brought back to the loudness it has at TONE 5)
      B.M.a(B, T, this.t, this.sp, this); let e = 0; for (let i = 0; i < n; i++) { const q = B.A[i] * B.W[i]; B.A[i] = q; e += q * q }
      const g = B.M.ev ? Math.pow(.3 * (B.e0 + 1e-9) / (e + .05 * B.e0 + 1e-9), B.M.ev * .5) : 1, ea = first ? 1 : .3, ep = first ? 1 : .12;
      for (let i = 0; i < n; i++) { B.S[i] += (B.A[i] * g - B.S[i]) * ea; B.P[i] += (B.Q[i] - B.P[i]) * ep; let v = B.S[i]; if (v < 3e-5 && v > -3e-5) v = 0; const q = B.P[i], l = Math.sqrt(.5 - .5 * q), r = Math.sqrt(.5 + .5 * q), m = v * (l + r) * Math.SQRT1_2, s = v * (l - r) * Math.SQRT1_2;
        if (v && !B.on[i]) { const f = B.inc * sr * B.h[i] + (B.o ? B.o[i] * Math.min(B.inc * sr, 240) * .0018 : 0), a = TAU * frac(f * T); B.x[i] = Math.sin(a); B.y[i] = Math.cos(a); B.on[i] = 1 }   // every tone keeps the one clock's own phase: the same note struck again joins the one still fading without a seam
        else if (B.on[i]) { const k = 1.5 - .5 * (B.x[i] * B.x[i] + B.y[i] * B.y[i]); B.x[i] *= k; B.y[i] *= k; if (!v && !B.a[i] && !B.s[i]) B.on[i] = 0 }
        if (first) { B.a[i] = m; B.s[i] = s; B.da[i] = B.ds[i] = 0 } else { B.da[i] = (m - B.a[i]) / 64; B.ds[i] = (s - B.s[i]) / 64 } } }
    /* LEGATO (Build 50, Zac 12-16: "long tails connecting into the next beat"): a MONO note that arrives while this one is still HELD does not
       strike again — this voice glides to the new pitch (the sound's own glide, or a 20 ms slur) and its envelope flows on, as on a real mono synth */
    legato(ev, at) { const sr = this.sr, dn = this.n > 0 ? at : Math.max(0, at - (this.at || 0));   // (Build 57) a voice that has played a block already: the new note lands exactly `at` samples into this one
      this.lgFrom = this.ev.f * (this.gNow || 1); this.lgT = (this.n + dn) / sr; this.lgDur = ev.gs > 0 ? ev.gs : .02;
      this.ev = Object.assign({}, this.ev, {f: ev.f, midi: ev.midi, t: ev.t, off: ev.off, gf: 0, gs: 0}); this.off = this.n + dn + Math.max(1, Math.round((ev.off - ev.t) * sr)); this.hold = ev.hold;
      if (ev.hd !== undefined) { const o = this.ev, k = o.hd === undefined ? 1 : o.va / o.vel; if (this.lv0 === undefined) this.lv0 = this.lv * Math.pow(10, (this.hq || 0) * this.hd / 20) / k; if (this.hq === undefined) this.hq = hardQ(this.P, ev.eng); const h = clamp(ev.hd, -1, 1); this.hdk = 0; this.hdT = [h, this.lv0 * ev.va / ev.vel * Math.pow(10, -this.hq * h / 20)]; if (!this.hw) this.hw = 1 - Math.exp(-TAU * clamp(3 * ev.f, 400, 3200) / sr) }   // (Build 79) DYNAMICS on a slid note, as the TB-303's accent: the level the tie began with, times this note's own touch
      this.hkTo = this.hkOf(ev.f); this.hkx = 0; if (this.ft === 'formant' && ev.msw) this.fnK = this.fnorm }   // (Build 57) the phone-bass overtones change over by a crossfade, never a jump (a jump was the pop on MONO glides) · (Build 78) and on a vowel sound turned to MONO the vowel bands' level glides too (see control)
    /* THE PHONE-BASS OVERTONES ARE THE NOTE'S OWN OCTAVES (Build 65, Zac 12-18, LOW TIDE DUB: "I need an explanation for what's going on with this
       monophonic issue"). They were four harmonics in a row from the first a small speaker plays — 5, 6, 7 and 8 of a low A are C#, E, G and A: an A7
       chord, and on a phone speaker that chord was most of what you heard (measured: C# 36%, E 33%, G 21%, A 10%). Now they are three octaves of the
       note itself, from the first a small speaker plays: one note on a phone, only higher — the same energy as before, so the bass still carries.
       That is for a MONO sound. A POLY one keeps the old four in a row (Zac 12-18: "if I change it to polyphonic, then hey, I'm open to abstraction and
       harmonics and mud more because I've triggered it on"). */
    /* (Build 83) DECAY and SUSTAIN turned, on a sound its envelope cannot reach: a string, a piano or a recording dies away by itself, so turned up it is held up against its own fall; a pad that is still
       rising when the note ends never comes to its decay, so it sinks (or swells) as it goes. sw = how much, swK = how soon */
    settle(sh) { const m = sh[10] | 0, dk = m & 16 ? (sh[4] - 5) / 5 : 0, su = m & 32 ? (sh[5] - 5) / 5 : 0; this.sw = 0; if (!dk && !su) return; const own = this.P.o.some(o => o.t === 'ks' || o.t === 'pno' || o.t === 'smp' || o.t === 'bank'), slow = this.ev.E.a > .2;
      if (dk > 0) this.sw += (own ? 1.1 : slow ? .8 : 0) * dk; if (su > 0) this.sw += (own ? 1.1 : .6) * su; if (slow) this.sw += .75 * Math.min(0, dk) + .85 * Math.min(0, su); this.sw = Math.max(-.92, this.sw); this.swK = 1 / ((dk < 0 || su < 0 ? .25 : .45) * this.sr) }
    reshape(sh, E) { this.settle(sh);  const sr = this.sr, s0 = SEED[0], tone = (sh[0] - 5) / 5, punch = (sh[1] - 5) / 5, tail = (sh[3] - 5) / 5, P = this.P;   // (Build 68) a dial turned while it sounds: the voice takes the new shape at once, levels gliding (control) — the attack and PUNCH belong to the next note
      const P2 = Object.assign({}, PATCH0, patchFor(Object.assign({}, this.ev, {sh: sh.slice(), E}), tone, punch, tail)); if (this.hw) this.hardFm(P2, this.hd); SEED[0] = s0;   // (the noise numbers are put back: no later note is changed by it)
      { const a = P.f, b = P2.f, t = this.t; if (a && b && a[0] !== 'formant' && b[0] === a[0]) { const cOf = f => f[2] * Math.pow(f[1] / f[2], Math.exp(-t / f[3])); this.fcG = clamp(this.fcG * cOf(a) / cOf(b), .05, 20) } }
      P.f = P2.f; P.kt = P2.kt; P.fl = P2.fl; P.d = P2.d; P.b = P2.b; P.grit = P2.grit; P.dust = P2.dust; P.tilt = P2.tilt; P.warm = P2.warm; P.sl = P2.sl; if (P.f) this.ft = P.f[0];
      for (let i = 0; i < this.osc.length && i < P2.o.length; i++) { const o = this.osc[i], q = P2.o[i], arr = Array.isArray(q), ty = arr ? q[0] : q.t; if (ty !== o.type) continue;
        o.lvT = arr ? q[1] : q.lv; if (ty === 'pulse') o.w = arr ? q[3] : q.w; if (ty === 'fm') { o.i0 = arr ? q[4] : q.i0; o.i1 = arr ? q[5] : q.i1 } if (ty === 'bank' && q.ks) o.br = q.ks[1]; if (ty === 'ks' && !arr && q.ks) { o.kd = clamp(q.ks[0], .05, 1); o.kt = q.ks[1] } }
      if (P2.n) for (let k = 0; k < this.noise.length && k < P2.n.length; k++) this.noise[k].lv = P2.n[k][2] * Math.sqrt(sr / 48000) * (this.hd && P2.n[k][4] > 0 && P2.n[k][4] < .06 ? Math.pow(2, 1.2 * this.hd) : 1);
      this.tkT = Math.pow(2, tone * 1.4 * (P2.tilt || 0)); this.tnT = this.tkT > 1 ? 1 / Math.pow(this.tkT, .35) : 1; this.warmT = P2.warm ? 1 + 3 * Math.max(0, tone) * P2.warm + this.hl : this.hl ? 1 + this.hl : 0;
      { const vb = Number.isFinite(sh[7]) ? sh[7] / 10 : 0, dr = Number.isFinite(sh[8]) ? sh[8] / 10 : 0; const nw = sh[10] | 0; this.vnw = nw & 128 ? 1 : 0; this.vibT = (this.vnw ? 60 : 40) * Math.pow(vb, this.vnw ? .85 : 1.4); this.udr = dr > 0 ? 1 + 7 * Math.pow(dr, nw & 256 ? .8 : 1.3) : 0 }
      this.E = E; this.dK = Math.exp(-1 / Math.max(1, E.d * sr)); this.rK = Math.exp(-1 / Math.max(1, E.r / 3 * sr)) }
    hkOf(f) { return Math.max(2, Math.pow(2, Math.ceil(Math.log2(260 / f)))) }   // (Build 66) octaves of the note only, MONO and POLY alike: the same note, never a chord or a second tone
    ot(k, q) { return 1.19 * sinT(k * q) + .71 * sinT(2 * k * q) + .36 * sinT(4 * k * q) }   // (Build 76: q in turns)
    control() {   // every 16 samples: pitch (drift, vibrato, glide), filter coefficients
      const ev = this.ev, t = this.t, P = this.P, sr = this.sr, vv = this.vv;
      this.lvP = 0; this.htP = this.ht; if (this.hdT !== undefined && t >= this.lgT) { const a = this.hdT[0] - this.hd, b = this.hdT[1] - this.lv; this.lvP = this.lv; const hk = this.hdk = Math.min(.15, (this.hdk || 0) + .02) /* it leans into the slide, no corner where it starts */; this.hd += a * hk; this.lv += b * hk; if (Math.abs(a) < 1e-3 && Math.abs(b) < 1e-5) { this.hd = this.hdT[0]; this.lv = this.hdT[1]; this.hdT = undefined } this.hardOf() }   // (Build 79) a tied note takes its own touch, over about 10 ms
      let cents = this.drift;   // (Build 69) TRUE PITCH: no random offset per note and no slow drift; a sound wobbles only where it is built as tape, or when the VIBRATO dial asks
      if (vv) for (let q = 0; q < vv.length; q++) { const x = vv[q], hz = x[0], c = x[1], after = x[2]; if (t > after) cents += (after ? Math.min(1, (t - after) / .25) : 1) * c * Math.sin(TAU * hz * (after ? t - after : t + ev.t)) /* (Build 69) a tape's wow (one that starts with the note) runs on one clock for every voice, at its full depth from the start, as one tape does: notes played together stay in tune with each other, and no note is pulled sharp by its wow starting upward */ }
      this.vgP = this.vg; if (this.vib) { const vs = Math.sin(TAU * 5.4 * t + this.wander), ve = Math.min(1, t / (this.vnw ? .1 : .33)); cents += ve * this.vib * vs; if (this.vnw) this.vg = 1 + .0065 * ve * this.vib * vs } else this.vg = 1;   /* (Build 83) turned since: it swells with the pitch, as a voice, a flute and strings do, and comes in sooner */
      let g = 1; if (this.lgT !== undefined) { const u = t - this.lgT; g = u <= 0 ? this.lgFrom / ev.f : u < this.lgDur ? Math.pow(this.lgFrom / ev.f, 1 - u / this.lgDur) : 1 }   // LEGATO: from the pitch it was sounding to the new note
      if (ev.gf && t < ev.gs) g = Math.pow(ev.gf / ev.f, 1 - t / ev.gs);   // (Build 66 audit: an `if (pb) … else` here switched the glide and the 808 drop off whenever the phone-bass overtones were on; f0inc follows g below)
      else if (!ev.gf && P.pe && t < P.pe[1]) g = Math.pow(P.pe[0], 1 - t / P.pe[1]);   // the pitch envelope (an 808 falling into its note); a glide replaces it
      /* (Build 79, Zac 12-26: "if they glitch they should have a very clear pattern, no randomization … clear and memorable") A WRITTEN CUT: sixteen cells, one a sixteenth from the strike of the
         note, the same every time. A cell = [its shape, its cutoff in octaves, its side -1..1, its octave] */
      let glq = 0; if (this.gl) { const c = this.glc = this.gl[1][Math.floor(t * this.gl[0] + (this.gl[2] || 0) + 2e-3) & 15]; g *= c[3]; glq = c[1]; const x = c[2]; this.pl = Math.cos((x + 1) * Math.PI / 4); this.pr = Math.sin((x + 1) * Math.PI / 4) }
      this.gNow = g;
      if (this.tkT !== undefined) { this.tk += (this.tkT - this.tk) * .15; this.tn += (this.tnT - this.tn) * .15; this.warm += (this.warmT - this.warm) * .15; this.vib += (this.vibT - this.vib) * .15;   // (Build 68) a dial just turned: tilt, warmth and vibrato glide to it (about 10 ms), never a step
        if (Math.abs(this.tkT - this.tk) + Math.abs(this.tnT - this.tn) + Math.abs(this.warmT - this.warm) + Math.abs(this.vibT - this.vib) < 1e-6) { this.tk = this.tkT; this.tn = this.tnT; this.warm = this.warmT; this.vib = this.vibT; this.tkT = undefined } }
      const moved = cents !== this.c0 || g !== this.g0 || ev.f !== this.f9; this.c0 = cents; this.g0 = g; this.f9 = ev.f;   // (Build 76) a pitch that stands still is worked out once, not 3000 times a second
      for (let i = 0; i < this.osc.length; i++) { const o = this.osc[i]; if (o.lvT !== undefined) { o.lv += (o.lvT - o.lv) * .15; if (Math.abs(o.lvT - o.lv) < 1e-7) { o.lv = o.lvT; o.lvT = undefined } } if (moved || o.det !== o.d0) { o.d0 = o.det; o.inc = (ev.f * o.mul * g * Math.pow(2, (cents + o.det) / 1200) + (o.hz || 0)) / sr } o.lvNow = o.ae ? o.lv * (o.ae[1] + (o.ae[0] - o.ae[1]) * Math.exp(-t / o.ae[2])) : o.lv; if (o.type === 'fm') o.minc = o.inc * o.ratio;
        if (o.am) o.lvNow *= 1 - o.am[1] * (.5 + .5 * Math.sin(TAU * o.am[0] * t + o.amp));   // (Build 65) BREATHING: this partial swells and fades on its own slow cycle — a resynthesised sound that keeps evolving
        if (o.gc && this.glc) { const w = o.gc[this.glc[4]]; o.gcN = o.gcN === undefined ? w : o.gcN + (w - o.gcN) * .05; o.lvNow *= o.gcN }   // (Build 79) a written cut's colour
        if (o.sm) o.lvNow *= 1 - o.sm[1] * slow(o.sm, t + this.t0, this.sp); if (o.si) o.ig = 1 - o.si[1] * slow(o.si, t + this.t0, this.sp); if (o.sw) o.wv = o.sw[1] * (2 * slow(o.sw, t + this.t0, this.sp) - 1);   // (THE SLOW LIFE)
        if (o.type === 'pno' && o.pi !== o.inc && (!o.pi || !(o.pk++ & 3))) this.pnTurn(o);   // (a bend, a wow: the pointers' speeds are worked out again every 64 samples, and only while the pitch moves)
        if (o.type === 'bank' && !(o.pk++ & 3)) this.bankTick(o);
        if (o.type === 'ks') { const hz = Math.max(20, o.inc * sr); o.kg = Math.pow(10, -3 / (o.kt * Math.pow(110 / hz, .4) * hz)); const w = TAU * o.inc, c = 1 - o.kd; o.kpd = Math.atan2(c * Math.sin(w), 1 - c * Math.cos(w)) / w /* (Build 67 audit) the damping filter's own delay AT THE NOTE, not at 0 Hz: the string ran up to 7 cents sharp at the top of its range */ } }
      let slf = 1; if (P.sl) { const S = P.sl, T = t + this.t0; let g = 1;   // (THE SLOW LIFE) the note as a whole
        if (S.h) { let e = 0; for (let i = 0; i < this.osc.length; i++) { const x = this.osc[i].lvNow; e += x * x } g = Math.min(3, Math.sqrt(this.sq / (e + 1e-9))) }
        if (S.v) g *= 1 - S.v[1] * slow(S.v, T, this.sp);
        this.sg = g; for (let i = 0; i < this.noise.length; i++) { const z = this.noise[i]; if (z.sm) z.g = 1 - z.sm[1] * slow(z.sm, T, this.sp) }
        if (S.w) { const x = clamp(ev.pan + S.w[1] * (2 * slow(S.w, T, this.sp) - 1), -1, 1); this.pl = Math.cos((x + 1) * Math.PI / 4); this.pr = Math.sin((x + 1) * Math.PI / 4) }
        if (S.f) { let c = 0; for (let i = 0; i < S.f.length; i++) c += S.f[i][1] * (2 * slow(S.f[i], T, this.sp * .25) - 1); slf = Math.pow(2, c) } }
      if (glq) slf *= Math.pow(2, glq);
      this.fdt = this.osc.length ? this.osc[0].inc : ev.f / sr;
      if (this.un && moved) for (let q = 0; q < 3; q++) { const w = Math.tan(Math.PI * Math.min(3.15 * ev.f * g, sr * .4) / sr), a1 = 1 / (1 + w * (w + UQ[q])); this.uc[3 * q] = a1; this.uc[3 * q + 1] = w * a1; this.uc[3 * q + 2] = w * w * a1 }
      if (moved) this.f0inc = ev.f * g * Math.pow(2, cents / 1200) / sr;   // the note's own fundamental, for the phone-bass overtones (osc 0 may sit an octave off)
      /* the cutoff tops out at 16 kHz, and resonance eases off as it climbs past 8 kHz (as the circuit's does): no whine singing up near the top of
         hearing on bright, high notes */
      /* LIFE (2.36): a pad's filter (or a voice's vowels) drifts very slowly — each voice at its own speed and from its own point, so a held chord keeps
         breathing. fl = [Hz, depth in octaves]. */
      const fk = this.kg ? ev.f * g : ev.f;   // (Build 79) a sound that slides on tied notes only (GLIDE's third value, js/audio.js): its filter slides with the pitch, as a Minimoog's key tracking does
      if (P.kt !== this.kt0 || fk !== this.f8) { this.kt0 = P.kt; this.f8 = fk; this.ktV = P.kt ? Math.pow(fk / P.kt[0], P.kt[1]) : 1 } const kt = this.ktV * (P.fl ? Math.pow(2, P.fl[1] * Math.sin(TAU * P.fl[0] * this.flr * t + this.flp)) : 1) * slf * (this.hw && this.ft !== 'formant' ? this.hc : 1); if (P.nt) this.notch(P.nt, t + this.t0); if (P.fr && (moved || !this.fnk)) this.fnk = this.svk(ev.f * g, P.fr, this.fnk);   // KEY TRACKING (2.34): the filter follows the note, so a sound keeps its character from the bottom of the range to the top
      if (P.f) { const pf = P.f, type = pf[0];
        // (vowels follow high notes up, never down onto a low note's fundamental)
        if (type === 'formant') { if (P.vw) this.vowel(P.vw, t); const kv = Math.max(kt, P.fl ? .85 : 1), F1 = P.vw ? this.vx : pf[1], F2 = P.vw ? this.vy : pf[2], q1 = pf[3], q2 = pf[4], g2 = pf[5], f1 = F1 * kv, f2 = F2 * kv; this.fm1 = this.bp(f1, q1, this.fm1); this.fm2 = this.bp(f2, q2, this.fm2);   // (Build 68) the two bands' numbers are written into the same small lists every time: nothing new is made on the audio thread
          /* VOICE NORMALIZATION (2.36): how much of the note's harmonic energy (a saw: 1/n) the two vowel bands let through, worked out from their
             response — and evened out, so the voice is equally loud on every vowel and every note */
          let E = 0; const NH = Math.min(64, Math.max(16, Math.ceil(2.5 * Math.max(f1, f2) / ev.f))); /* (Build 67 audit) the sum runs as far as the vowel bands reach: on a low note they sit on harmonics 20 to 60, and stopping at 16 judged the voice quiet and turned it up 13 dB */ for (let n = 1; n <= NH; n++) { const fq = ev.f * n; if (fq > sr * .45) break; const h = this.bpMag(fq / f1, 1 / q1) + g2 * this.bpMag(fq / f2, 1 / q2); E += h * h / (n * n) * (1 + 1.5 * fq * fq / (fq * fq + 2.25e6)) }   // (weighted the way the ear hears: 1.5–5 kHz counts louder)
          this.fnorm = clamp(Math.sqrt(.6 / (E + 1e-6)), .06, 4); if (this.fnK) { this.fnE = this.fnK / this.fnorm; this.fnK = 0 } if (this.fnE !== 1) { this.fnorm *= this.fnE; this.fnE = 1 + (this.fnE - 1) * .93; if (Math.abs(this.fnE - 1) < 1e-4) this.fnE = 1 } }   // (Build 78, Zac 12-25) a hand-over on a vowel sound turned to MONO (STONE CHAPEL): the level eases to the new note's as the cutoff does after a dial (fcG), no step in one sample — a sound MONO as designed (PRISM) is left as it was
        else { const lowest = this.hd < 0 ? 1.3 * ev.f * g : 0; const c0 = pf[1], c1 = pf[2], tau = pf[3], res = pf[4], fe = Math.exp(-t / tau); if (fe < 1e-7 && kt === this.kt1 && pf === this.pf1 && this.fcG === 1) return; this.kt1 = fe < 1e-7 && this.fcG === 1 ? kt : NaN; this.pf1 = pf; let fc = clamp(c1 * Math.pow(c0 / c1, fe) * kt, 20, Math.min(16000, sr * .45)); if (fc < lowest) fc = Math.max(fc, Math.min(lowest, fc / this.hc));   /* (Build 79) a soft touch never closes the filter under the note */
          if (this.fcG !== 1) { fc = clamp(fc * this.fcG, 20, Math.min(16000, sr * .45)); this.fcG = 1 + (this.fcG - 1) * .93; if (Math.abs(this.fcG - 1) < 1e-4) this.fcG = 1 }   // (Build 68) after a dial: the cutoff eases from where it was (about 20 ms)
          const w = Math.tan(Math.PI * fc / sr), ease = 1 - .75 * clamp((fc - 8000) / 8000, 0, 1);
          if (type === 'ladder') { this.G = w / (1 + w); this.k = res * 3.9 * ease } else { const k = 2 - 2 * res * .98 * ease; this.a1 = 1 / (1 + w * (w + k)); this.a2 = w * this.a1; this.a3 = w * this.a2; this.sk = k } } }
    }
    /* (Build 82) THE MOUTH: a patch's two vowel bands move from vowel to vowel. vw = {v: [[F1, F2], …], t: [seconds of each from the start of the note]} says the same word on every note;
       c: 1 = each cell of the written cut names its vowel (its colour), so the word is spoken in time; it closes on the next one over about lag seconds, as lips do */
    vowel(W, t) { let a, b; if (W.c) { const v = W.v[(this.glc ? this.glc[4] : 0) % W.v.length]; if (!this.vx) { this.vx = v[0]; this.vy = v[1]; return } const k = 1 - Math.exp(-16 / this.sr / (W.lag || .02)); this.vx *= Math.pow(v[0] / this.vx, k); this.vy *= Math.pow(v[1] / this.vy, k); return }
      let i = 0; while (i < W.t.length - 1 && t >= W.t[i + 1]) i++; a = W.v[i]; b = W.v[Math.min(i + 1, W.v.length - 1)]; const u = i < W.t.length - 1 ? .5 - .5 * Math.cos(Math.PI * (t - W.t[i]) / (W.t[i + 1] - W.t[i])) : 0; this.vx = a[0] * Math.pow(b[0] / a[0], u); this.vy = a[1] * Math.pow(b[1] / a[1], u) }
    bpMag(x, k) { return x / Math.sqrt((1 - x * x) * (1 - x * x) + k * k * x * x) }   // a band-pass's gain at x = frequency ÷ its centre
    bp(hz, q, c) { const w = Math.tan(Math.PI * clamp(hz, 30, this.sr * .45) / this.sr), k = 1 / q, a1 = 1 / (1 + w * (w + k)); c = c || [0, 0, 0]; c[0] = a1; c[1] = w * a1; c[2] = w * w * a1; return c }
    /* (Build 79, Zac 12-26: "deeper, more powerful, more evolving basses … little changes in their sound wave through time") two small stages a patch may ask for, both on the filtered
       layers only, after the drive, so a pure sub beside them (raw) is never touched:
         fr  = FUNDAMENTAL REMOVAL, as makers of reese basses do it: a notch exactly on the note (fr = its Q), so detuned saws keep their octave and everything over it but cannot beat
               against the sub, which alone holds the floor. (A high-pass there was tried: it turns the phase of what is left, and the bottom swung more, not less)
         nt  = [Hz at the note kt names, Q, a second notch's place × the first (0 = none), cycles as in sl.f]: one or two notches that wander slowly, the moving hollow of a reese */
    svk(hz, q, c) { const w = Math.tan(Math.PI * clamp(hz, 20, this.sr * .45) / this.sr), k = 1 / q, a1 = 1 / (1 + w * (w + k)); c = c || [0, 0, 0, 0]; c[0] = a1; c[1] = w * a1; c[2] = w * w * a1; c[3] = k; return c }
    notch(N, T) { let c = 0; for (let i = 0; i < N[3].length; i++) c += N[3][i][1] * (2 * slow(N[3][i], T, this.sp * .25) - 1);
      if (!this.nc) { this.nc = [null, null]; this.nz = [0, 0, 0, 0] } const hz = N[0] * this.ktV * Math.pow(2, c); this.nc[0] = this.svk(hz, N[1], this.nc[0]); if (N[2]) this.nc[1] = this.svk(hz * N[2], N[1], this.nc[1]) }
    // (Build 68) a budget handheld needed more than a core for one LEAD preset: each oscillator now runs its 16 samples in one pass, summed in the same order — the same output, sample for sample, at about half the work
    render(L, R, from, to) {
      const P = this.P, sr = this.sr, drive = P.d || 0, osc = this.osc, no = osc.length, noise = this.noise, nn = noise.length, fs = this.fs;
      const ft = this.ft === 'ladder' ? 1 : this.ft === 'formant' ? 2 : this.ft === 'svf' ? 3 : 0, Es = this.E.s, dK = this.dK, rK = this.rK, aInc = this.aInc, aw = this.aw, ap = this.ap, off = this.off;
      const b0 = P.b || 0, sdb = drive ? sat(drive * b0) : 0, sd = drive ? sat(drive) : 0, grit = P.grit, lab = !!this.ev.lab, dust = P.dust, tr = P.tr, trh = tr ? tr[1] * .5 : 0, trw = tr ? TAU * tr[0] : 0;
      const warm = this.warm, wD = warm > 1 ? sat(warm * .35) : 0, udr = this.udr, uD = udr ? sat(udr * .35) : 0, dpc = this.dpc, tilt = P.tilt, tc = this.tc, tk = this.tk, tn = this.tn, pb = this.pb, un = this.un, us = this.us, uc = this.uc;
      const ch = this.ch, ch0 = ch ? ch[0] : 0, ch1 = ch ? ch[1] : 0, ch2 = ch ? ch[2] : null, ch3 = ch ? (ch[3] || 0) : 0, gk = this.gk, bite = this.bite, bk = this.bk, dcc = this.dcc, f5 = ft === 2 ? P.f[5] : 0;
      const d9 = 9 / sr, dkMax = 60 * sr / 48000, dkTau = 12 * sr / 48000, T2500 = TAU * 2500;
      let n = this.n, stage = this.stage, env = this.env, au = this.au, fade = this.fade, fw = this.fw, bv = this.bv, gv = this.gv, tl = this.tl, dpi = this.dpi, dpo = this.dpo, dcz = this.dcz, dcz2 = this.dcz2;
      for (let i = from; i < to;) {
        const c0 = this.ctl & 15; if (c0 === 0) { this.n = n; this.t = n / sr; this.control() }
        const pl = this.pl, pr = this.pr, lv = this.lv * this.sg;
        const seg = Math.min(to - i, 16 - c0); this.ctl += seg;
        // the oscillators, one at a time across this stretch: each sample's value is added into MO (the filtered sum) or RA (the part that skips the filter)
        for (let j = 0; j < seg; j++) { MO[j] = 0; RA[j] = 0; SI[j] = 0 }
        for (let k = 0; k < no; k++) { const o = osc[k], dt = o.inc, ol = o.lvNow === undefined ? o.lv : o.lvNow, A = o.raw ? RA : MO, ty = o.type; let ph = o.ph;
          if (ty === 'saw') for (let j = 0; j < seg; j++) { const y = 2 * ph - 1 - blep(ph, dt); ph += dt; if (ph >= 1) ph -= 1; A[j] += y * ol }
          else if (ty === 'pulse' || ty === 'sq') { const w = ty === 'sq' ? .5 : o.w + o.wv, wc = 2 * w - 1; for (let j = 0; j < seg; j++) { let q = ph - w; if (q < 0) q += 1; const y = (ph < w ? 1 : -1) + blep(ph, dt) - blep(q, dt) - wc; ph += dt; if (ph >= 1) ph -= 1; A[j] += y * ol } }
          else if (ty === 'tri') for (let j = 0; j < seg; j++) { const y = 1 - 4 * Math.abs(ph - .5); ph += dt; if (ph >= 1) ph -= 1; A[j] += y * ol }
          else if (ty === 'ks') { const b = o.kb, sz = b.length, back = Math.max(2, 1 / dt - o.kpd), kd = o.kd, kg = o.kg, kc = o.kc; let kw = o.kw, klp = o.klp;   // (the loop's own delay taken off, so it plays in tune)
            for (let j = 0; j < seg; j++) { let r = kw - back; while (r < 0) r += sz; const ri = r | 0, i1 = ri + 1 === sz ? 0 : ri + 1;
              let y = b[ri] + (b[i1] - b[ri]) * (r - ri); klp += kd * (y - klp); b[kw] = klp * kg; kw = kw + 1 === sz ? 0 : kw + 1; if (kc) y = kc * sat(y / kc); ph += dt; if (ph >= 1) ph -= 1; A[j] += y * ol }
            o.kw = kw; o.klp = klp }
          else if (ty === 'pno') { const pa = o.pa; let u = 0, c = 0;   // (x: what is heard; it starts at rest, so the strike never clicks; an overtone that has died, 106 dB down, is let go) (Build 76) two overtones a pass
            for (; u < pa.length; u++) { const q = pa[u]; if (q[3] < 5e-6 && q[3] > -5e-6 && q[2] < 5e-6 && q[2] > -5e-6) continue; if (c !== u) pa[c] = q; c++ } pa.length = c;
            for (u = 0; u < c; u += 2) { const q = pa[u], z = u + 1 < c ? pa[u + 1] : null, cs = q[4], sn = q[5]; let x = q[2], y = q[3];
              if (z) { const c2 = z[4], n2 = z[5]; let x2 = z[2], y2 = z[3]; for (let j = 0; j < seg; j++) { A[j] += (x + x2) * ol; const t = x * cs + y * sn, t2 = x2 * c2 + y2 * n2; y = y * cs - x * sn; y2 = y2 * c2 - x2 * n2; x = t; x2 = t2 } z[2] = x2; z[3] = y2 }
              else for (let j = 0; j < seg; j++) { A[j] += x * ol; const t = x * cs + y * sn; y = y * cs - x * sn; x = t }
              q[2] = x; q[3] = y } }
          else if (ty === 'smp' && o.rh && o.zb) { const b = o.zb, st = dt * o.zr * o.zd, z0 = o.z0, z1 = o.z1, k = o.rh, sl = ol * o.zg / 32768; let p = o.zp, zo = o.zo, r1 = o.r1, r2 = o.r2; const zk = 1 / (sr * .003);   // (Build 79, Zac 12-26: "the mids and lows should be EQ'd out") a backwards piece, only its high end: two gentle high passes at rh
            for (let j = 0; j < seg; j++) { if (p < z0 || p >= z1) break; const i0 = p | 0, u = p - i0; let y = b[i0] + (b[i0 + 1] - b[i0]) * u; if (zo > 0) { y *= 1 - zo; zo -= zk } if (st < 0 && p - z0 < 48) y *= (p - z0) / 48; r1 += (y - r1) * k; y -= r1; r2 += (y - r2) * k; y -= r2; A[j] += y * sl; p += st } o.zp = p; o.zo = zo; o.r1 = r1; o.r2 = r2 }
          else if (ty === 'smp') { const b = o.zb; if (!b) continue; const st = dt * o.zr * o.zd, z0 = o.z0, z1 = o.z1, zl = o.zl; let p = o.zp, zo = o.zo; const zk = 1 / (sr * .003), sl = ol * o.zg / 32768;
            for (let j = 0; j < seg; j++) { if (p < z0) break; if (p >= z1) { if (zl) p -= zl; else break } const i0 = p | 0, u = p - i0, ya = b[i0 - 1], yb = b[i0], yc = b[i0 + 1], yd = b[i0 + 2], c1 = .5 * (yc - ya), c2 = ya - 2.5 * yb + 2 * yc - .5 * yd, c3 = .5 * (yd - ya) + 1.5 * (yb - yc);
              let y = ((c3 * u + c2) * u + c1) * u + yb; if (zo > 0) { y *= 1 - zo; zo -= zk } if (st < 0 && p - z0 < 48) y *= (p - z0) / 48; A[j] += y * sl; if (o.zs) { const e = i0 + o.zs; let w = b[e] + (b[e + 1] - b[e]) * u; if (zo > 0) w *= 1 - zo; SI[j] += w * sl * Math.SQRT2 } p += st } o.zp = p; o.zo = zo }
          else if (ty === 'bank') { const B = o.bk; for (let u = 0; u < B.n; u++) { if (!B.on[u]) continue; const cs = B.cs[u], sn = B.sn[u], da = B.da[u] * ol, ds = B.ds[u] * ol; let x = B.x[u], y = B.y[u], a = B.a[u] * ol, s = B.s[u] * ol;
              for (let j = 0; j < seg; j++) { a += da; s += ds; A[j] += x * a; SI[j] += x * s; const z = x * cs + y * sn; y = y * cs - x * sn; x = z } B.x[u] = x; B.y[u] = y; B.a[u] += B.da[u] * seg; B.s[u] += B.ds[u] * seg } }   // (THE OVERTONE BANK: the middle and the sides apart, so every tone has its own place)
          else if (ty === 'fm') { const i0 = o.i0 * o.ig, i1 = o.i1 * o.ig, ik = o.ik, minc = o.minc; let ie = o.ie, mph = o.mph;
            if (minc !== o.mW) { o.mW = minc; o.mC = Math.cos(TAU * minc); o.mS = Math.sin(TAU * minc) } const mC = o.mC, mS = o.mS, di = i0 - i1; let ms = o.mx, mc = o.my; if (ms !== ms) { ms = Math.sin(TAU * mph); mc = Math.cos(TAU * mph) } else { const r = 1.5 - .5 * (ms * ms + mc * mc); ms *= r; mc *= r }
            for (let j = 0; j < seg; j++) { const I = i1 + di * ie; ie *= ik; A[j] += sinT(ph + I * ms * .15915494309189535) * ol; const q = ms * mC + mc * mS; mc = mc * mC - ms * mS; ms = q; ph += dt; if (ph >= 1) ph -= 1 }
            o.mx = ms; o.my = mc; o.ie = ie }
          /* THE CLASSICS (Build 82): four waves the great synths are known by, each at the note's own true pitch.
             sync = hard sync (Prophet-5, Mini): a saw run i times faster, thrown back to its start by the note's own wave every cycle; i falls from i0 to i1, so the overtones tear while the pitch stands still (both edges smoothed, its offset taken out)
             fold = the west coast (Buchla 259): a sine driven into a mirror that folds it back i times · fb = one FM operator that modulates itself (Yamaha's Lately Bass): i 0 a sine, 1.2 a hard, warm saw
             ens  = the string machine (Solina, 1974): one saw heard through three taps 120 degrees apart, moved by a slow and a fast cycle; the taps move, their average never does */
          else if (ty === 'sync') { const i0 = o.i0, i1 = o.i1, ik = o.ik; let ie = o.ie; for (let j = 0; j < seg; j++) { const q = (i1 + (i0 - i1) * ie) * o.ig, R = Math.floor(q), f = q - R, sp = ph * q, w = Math.floor(sp), u = sp - w, ds = dt * q; ie *= ik;
              let y = 2 * u - 1 - ((R + f * f) / q - 1); if (ph < dt || ph > 1 - dt) y -= (f || 1) * blep(ph, dt); else if (w > 0 || u > .5) { if (w < R || u < .5) y -= blep(u, ds) } ph += dt; if (ph >= 1) ph -= 1; A[j] += y * ol } o.ie = ie }
          else if (ty === 'fold') { const i0 = o.i0 * o.ig, i1 = o.i1 * o.ig, ik = o.ik, bi = o.w || 0; let ie = o.ie; for (let j = 0; j < seg; j++) { const I = i1 + (i0 - i1) * ie; ie *= ik; A[j] += sinT((I * sinT(ph) + bi) * .15915494309189535) * ol; ph += dt; if (ph >= 1) ph -= 1 } o.ie = ie }
          else if (ty === 'fb') { const i0 = o.i0 * o.ig, i1 = o.i1 * o.ig, ik = o.ik; let ie = o.ie, y1 = o.r1, y2 = o.r2; for (let j = 0; j < seg; j++) { const y = sinT(ph + (i1 + (i0 - i1) * ie) * (y1 + y2) * .07957747154594767); ie *= ik; y2 = y1; y1 = y; A[j] += y * ol; ph += dt; if (ph >= 1) ph -= 1 } o.ie = ie; o.r1 = y1; o.r2 = y2 }
          else if (ty === 'ens') { const K = o.ks, T = this.t + this.t0, hz = dt * sr, h = seg / sr; for (let u = 0; u < 3; u++) { const at = z => hz * (K[1] * Math.sin(TAU * (K[0] * z + u / 3)) + K[3] * Math.sin(TAU * (K[2] * z + u / 3))), a = at(T), d = (at(T + h) - a) / seg; let q = ph + a; q -= Math.floor(q); const dq = dt + d; for (let j = 0; j < seg; j++) { A[j] += (2 * q - 1 - blep(q, dq)) * ol * .62; q += dq; if (q >= 1) q -= 1 } } ph += dt * seg; ph -= Math.floor(ph) }
          else { if (dt !== o.sW) { o.sW = dt; o.sC = Math.cos(TAU * dt); o.sS = Math.sin(TAU * dt) } const sC = o.sC, sS = o.sS; let x = o.sx, y = o.sy; if (x !== x) { x = Math.sin(TAU * ph); y = Math.cos(TAU * ph) } else { const r = 1.5 - .5 * (x * x + y * y); x *= r; y *= r }   // (Build 76) a pointer turned, its length set right every stretch
            for (let j = 0; j < seg; j++) { A[j] += x * ol; const q = x * sC + y * sS; y = y * sC - x * sS; x = q } o.sx = x; o.sy = y; ph += dt * seg; ph -= Math.floor(ph) }
          o.ph = ph }
        const G = this.G, kq = this.k, a1 = this.a1, a2 = this.a2, a3 = this.a3, fm1 = this.fm1, fm2 = this.fm2, fnorm = this.fnorm;
        let s0 = fs[0], s1 = fs[1], s2 = fs[2], s3 = fs[3];
        /* (Build 76) the rest of the note in short passes over the stretch, one thing at a time, each loop with only what it needs: the same sums in the same order */
        // amplitude envelope: a straight attack (bent late when it has been fitted inside a short note), exponential decay to sustain, exponential release from the note-off
        let m = seg, dead = false; const fading = this.fading || 0;
        if (stage === 1 && !fading && (off < n || off >= n + seg)) { const w = env - Es; let q = w; for (let j = 0; j < seg; j++) { q *= dK; AE[j] = (Es + q) * lv * fade } env = Es + q }
        else for (let j = 0; j < seg; j++) {
          if (n + j === off) stage = 3;
          if (stage === 0) { au += aInc; if (au >= 1) { env = ap; stage = 1 } else env = (aw ? au * (1 - aw + aw * au * au) : au) * ap }
          else if (stage === 1) env = Es + (env - Es) * dK;
          else if (stage === 3) { env *= rK; if (env < 1e-4) { m = j; dead = true; break } }   // a voice is let go at -80 dB (it was held to -100: a fifth more work on long tails for nothing anyone hears)
          if (fading) { if (fw > 0) fw--; else { fade -= fading; if (fade <= 0) { m = j; dead = true; break } } }
          AE[j] = env * lv * fade }
        // noise layers: white noise through a band-pass; some go into the filter, some (air, chiff) sit on top of it
        let post = 0;
        if (nn || dust) { post = 1; for (let j = 0; j < m; j++) { const t = (n + j) / sr; let pre = 0, pst = 0;
          for (let k = 0; k < nn; k++) { const z = noise[k]; let lvT; if (t < z.a) lvT = t / z.a; else { lvT = z.dv; if (lvT < 1e-7) { if (!z.out) { z.out = true; z.ic1 = z.ic2 = 0 } rnd(); continue } /* (Build 80) a tick long died away (140 dB down) is not worked on any more: its numbers ran on into the smallest a processor knows, which it handles many times slower, for as long as the note rang (63 % of all the sound's work on MALLET WHEEL) */ z.dv *= z.dk } const w = (rnd() * 2 - 1) * z.lv * lvT * z.g;
            const v3 = w - z.ic2, v1 = z.a1 * z.ic1 + z.a2 * v3, v2 = z.ic2 + z.a2 * z.ic1 + z.a3 * v3; z.ic1 = 2 * v1 - z.ic1; z.ic2 = 2 * v2 - z.ic2; if (z.pre) pre += v1; else pst += v1 }
          if (dust) { if (rnd() < d9) { this.dk = 0; this.da = (rnd() * .8 + .2) * (rnd() < .5 ? -1 : 1) } if (this.dk !== undefined && this.dk < dkMax) { pst += dust * this.da * Math.exp(-this.dk / dkTau) * Math.sin(T2500 * this.dk / sr); this.dk++ }   /* (Build 67 audit) grit, dust and the noise layers are counted in time, not samples: the same sound at 44.1 and 96 kHz as at 48 */ }   // vinyl dust: a soft, rounded tick around 2.5 kHz, like a real record (not a hard digital edge)
          MO[j] += pre; PO[j] = pst } }
        /* through the filter. LADDER: four one-pole stages with the resonance fed back through a soft saturator, solved without the usual
           one-sample delay (zero-delay feedback), so it tunes and resonates like the circuit. SVF: the state-variable form. FORMANT: two vowel bands */
        if (ft === 1) { const G1 = 1 - G, G2 = G * G, G3 = G2 * G, G4 = G2 * G2, den = 1 / (1 + kq * G4), kd = 1 + kq * .35;
          for (let j = 0; j < m; j++) { const x = MO[j], y4 = (G4 * x + G1 * (G3 * s0 + G2 * s1 + G * s2 + s3)) * den; let u = (x - kq * y4) * kd; u = u > 3 ? 1 : u < -3 ? -1 : u * (27 + u * u) / (27 + 9 * u * u);
            let v = G * (u - s0), y = v + s0; s0 = y + v; v = G * (y - s1); y = v + s1; s1 = y + v; v = G * (y - s2); y = v + s2; s2 = y + v; v = G * (y - s3); y = v + s3; s3 = y + v; YM[j] = y } }
        else if (ft === 2) { const p0 = fm1[0], p1 = fm1[1], p2 = fm1[2], q0 = fm2[0], q1 = fm2[1], q2 = fm2[2];
          for (let j = 0; j < m; j++) { const x = MO[j]; let v3 = x - s1, v1 = p0 * s0 + p1 * v3, v2 = s1 + p1 * s0 + p2 * v3; s0 = 2 * v1 - s0; s1 = 2 * v2 - s1; const fa = v1;
            v3 = x - s3; v1 = q0 * s2 + q1 * v3; v2 = s3 + q1 * s2 + q2 * v3; s2 = 2 * v1 - s2; s3 = 2 * v2 - s3; YM[j] = (fa + v1 * f5) * fnorm } }
        else if (ft === 3) for (let j = 0; j < m; j++) { const v3 = MO[j] - s1, v1 = a1 * s0 + a2 * v3, v2 = s1 + a2 * s0 + a3 * v3; s0 = 2 * v1 - s0; s1 = 2 * v2 - s1; YM[j] = v2 }
        else for (let j = 0; j < m; j++) YM[j] = MO[j];
        if (drive) { const isd = 1 / sd; for (let j = 0; j < m; j++) { const u = drive * (YM[j] + b0); let ym = ((u > 3 ? 1 : u < -3 ? -1 : u * (27 + u * u) / (27 + 9 * u * u)) - sdb) * isd; if (b0) { dcz += (ym - dcz) * dcc; ym -= dcz } YM[j] = ym } }   // (a lopsided curve shifts the wave off centre: the offset is taken back out, so it costs no headroom)
        if (P.nt) { const z = this.nz; for (let q = 0; q < 2; q++) { const c = this.nc[q]; if (!c) break; const c0 = c[0], c1 = c[1], c2 = c[2], c3 = c[3]; let i1 = z[2 * q], i2 = z[2 * q + 1];
          for (let j = 0; j < m; j++) { const x = YM[j], v3 = x - i2, v1 = c0 * i1 + c1 * v3, v2 = i2 + c1 * i1 + c2 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2; YM[j] = x - c3 * v1 } z[2 * q] = i1; z[2 * q + 1] = i2 } }
        if (P.fr) { const c = this.fnk, c0 = c[0], c1 = c[1], c2 = c[2], c3 = c[3]; let i1 = this.h0, i2 = this.h1;
          for (let j = 0; j < m; j++) { const x = YM[j], v3 = x - i2, v1 = c0 * i1 + c1 * v3, v2 = i2 + c1 * i1 + c2 * v3; i1 = 2 * v1 - i1; i2 = 2 * v2 - i2; YM[j] = x - c3 * v1 } this.h0 = i1; this.h1 = i2 }
        for (let j = 0; j < m; j++) YM[j] += RA[j];
        if (grit) for (let j = 0; j < m; j++) { let ym = YM[j]; if (--this.gi <= 0) { this.gi = grit[0] * sr / 48000; this.gh = Math.round(ym * grit[1]) / grit[1] } YM[j] = ym + (this.gh - ym) * grit[2] }   // (Build 65) ARTIFACTS: a sampler's coarse steps — held every few samples, rounded to a few bits — mixed in under the clean voice
        if (lab) for (let j = 0; j < m; j++) { const ym = YM[j]; dcz2 += (ym - dcz2) * dcc; YM[j] = ym - dcz2 }   // (2.45.1) a LAB voice never carries a DC offset (a narrow pulse sits off centre — the FLANGER's feedback would pile it up)
        if (warm > 1) for (let j = 0; j < m; j++) YM[j] = sat(YM[j] * warm) / wD * .35;
        if (udr) for (let j = 0; j < m; j++) { const x0 = YM[j]; let ym = sat(x0 * udr) / uD * .35; dpi += (x0 * x0 - dpi) * dpc; dpo += (ym * ym - dpo) * dpc; YM[j] = ym * Math.sqrt((dpi + 1e-9) / (dpo + 1e-9)) }   /* (Build 67 audit) the level really is held: the driven sound is brought back to the power it had going in (it moved from -6 to +8 dB, sound by sound) */   // (Build 66) DRIVE   // unity at the voice's working level (about 0.35), so warmth adds harmonics, not loss
        if (post) for (let j = 0; j < m; j++) YM[j] += PO[j];
        if (tilt) for (let j = 0; j < m; j++) { const xt = YM[j]; tl += (xt - tl) * tc; YM[j] = (tl + (xt - tl) * tk) * tn }
        if (this.hw) { const hw = this.hw, h1 = this.ht, h0 = this.htP === undefined ? h1 : this.htP, dh = (h1 - h0) / 16; let hx = this.hx;
          if (h0 === 1 && h1 === 1) for (let j = 0; j < m; j++) hx += (YM[j] - hx) * hw;   // (level: it only keeps up with the sound, so the next touch starts from where it is)
          else for (let j = 0; j < m; j++) { const xt = YM[j]; hx += (xt - hx) * hw; YM[j] = hx + (xt - hx) * (h0 + dh * (c0 + j + 1)) } this.hx = hx }   // (Build 79) the touch's tilt
        if (un) for (let j = 0; j < m; j++) { let ym = YM[j]; for (let q = 0; q < 6; q += 2) { const c = q * 1.5, v3 = ym - us[q + 1], v1 = uc[c] * us[q] + uc[c + 1] * v3, v2 = us[q + 1] + uc[c + 1] * us[q] + uc[c + 2] * v3; us[q] = 2 * v1 - us[q]; us[q + 1] = 2 * v2 - us[q + 1]; ym = v2 } YM[j] = ym }
        if (pb) for (let j = 0; j < m; j++) { this.hph += this.f0inc; if (this.hph >= 1) this.hph -= 1; const q = this.hph;   // PHONE BASS (2.41): four quiet overtones of the note (see js/audio.js)
          let o = this.ot(this.hk, q); if (this.hkTo !== undefined && this.hkTo !== this.hk && (n + j) / sr >= this.lgT) { this.hkx = Math.min(1, this.hkx + this.hkStep); o += (this.ot(this.hkTo, q) - o) * this.hkx; if (this.hkx >= 1) { this.hk = this.hkTo; this.hkx = 0 } }
          YM[j] += pb * o }
        if (tr) for (let j = 0; j < m; j++) AE[j] *= 1 - trh * (1 - Math.sin(trw * ((n + j) / sr)));
        if (ch) for (let j = 0; j < m; j++) { const xc = (n + j) / sr * ch0 + ch3, ph = xc % 1, on = ch2 ? ch2[Math.floor(xc) % ch2.length] && ph < ch1 : ph < ch1; gv += ((on ? 1 : 0) - gv) * gk; AE[j] *= gv }   // a chop pattern: which sixteenths sound, each re-struck
        if (this.sw) { const k = this.swK, w = this.sw; let e = Math.exp(-n * k); const r = Math.exp(-k); for (let j = 0; j < m; j++) { AE[j] *= 1 + w * (1 - e); e *= r } }
        if (this.vg !== 1 || this.vgP !== 1) { const a = this.vgP, b = this.vg - a; for (let j = 0; j < m; j++) AE[j] *= a + b * (c0 + j + 1) / 16 }
        if (this.lvP > 0 && this.lv > 0) { const q = this.lvP / this.lv; for (let j = 0; j < m; j++) AE[j] *= q + (1 - q) * (c0 + j + 1) / 16 }   // (Build 79) a tied note's level slides sample by sample: moved once every 16 samples it ticked at each note of COLD MAGMA
        if (this.gl) { const hz = this.gl[0], cs = this.gl[1], g2 = this.gl[2] || 0, low = this.ev.eng === 0, gk2 = low ? this.gk * 2 : this.gk * 1.6, gk3 = this.gk * 1.1; let z = this.gz, z1 = this.gz1 || 0; for (let j = 0; j < m; j++) { const x = (n + j) / sr * hz + g2 + 2e-3, p = x - Math.floor(x), k = cs[Math.floor(x) & 15][0];   // shapes: 0 rest · 1 full, a breath before the next · 2 short · 3 held into the next · 4 two halves · 5 backwards: it swells and is cut · 6 struck, falling · 7 backwards, softly
          const v = k === 0 ? 0 : k === 1 ? (p < .86 ? 1 : 0) : k === 2 ? (p < .38 ? 1 : 0) : k === 3 ? 1 : k === 4 ? (p < .3 || (p > .5 && p < .8) ? 1 : 0) : k === 5 ? (p < .94 ? p * p * 1.3 : 0) : k === 7 ? (p < .94 ? p * p * .78 : 0) : Math.exp(-4.5 * p); if (low) { const kq = v > z1 ? gk2 : gk3; z1 += (v - z1) * kq; z += (z1 - z) * kq } /* (Zac 12-26: "theres a little tick/pop sound throughout, dont want that") a low note cut in 3 ms ticks: a bass's pieces come and go on a rounder edge */ else z += (v - z) * gk2; AE[j] *= z } this.gz = z; this.gz1 = z1 }
        if (bite && bv > 1e-9) for (let j = 0; j < m; j++) { AE[j] *= 1 + bite * bv; bv *= bk }
        if (this.bank) for (let j = 0; j < m; j++) { const sd = SI[j] * Math.SQRT1_2, a = AE[j], y = YM[j]; L[i + j] += (y * pl + sd) * a; R[i + j] += (y * pr - sd) * a }
        else for (let j = 0; j < m; j++) { const y = YM[j] * AE[j]; L[i + j] += y * pl; R[i + j] += y * pr }
        /* (Build 79) a recorded piano's key coming back up, once, from the moment the note is let go (u in js/recordings.js): under the note, past its filter and envelope, and never louder than a
           note already gone allows (a tail cut to nothing ends with it, no click) */
        if (this.kd && n + m > off) for (let j = Math.max(0, off - n); j < m; j++) { const q = (n + j - off) * this.ks; if (q >= this.kn) { this.kd = null; break } const p = this.kp + (q | 0), u = q - (q | 0), b = this.kd, y = (b[p] + (b[p + 1] - b[p]) * u) * this.kv * Math.min(lv * fade, 40 * AE[j]); L[i + j] += y * pl; R[i + j] += y * pr }
        if (dead) { this.done = true; return }
        i += seg; n += seg;
        fs[0] = s0; fs[1] = s1; fs[2] = s2; fs[3] = s3;
        this.n = n; this.t = n / sr; this.stage = stage; this.env = env; this.au = au; this.fade = fade; this.fw = fw; this.bv = bv; this.gv = gv; this.tl = tl; this.dpi = dpi; this.dpo = dpo; this.dcz = dcz; this.dcz2 = dcz2;
      }
    }
  }

  class ArpSynth extends AudioWorkletProcessor {
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.q = (po.events || []).map(NOTE).sort((a, b) => a.t - b.t); this.v = []; this.offline = !!po.offline; this.cap = po.cap || 24; if (po.smp) Object.assign(SMP, po.smp); this.nvq = 0; this.nvMax = 0; this.gotN = 0; this.idle = 0;
      this.port.onmessage = e => { const ev = e.data; if (ev.cmd === 'smp') { SMP[ev.id] = ev.s; return }   // (Build 73) a recording, handed over once before its first note
        if (ev.cmd === 'close') { this.closed = true; this.v.length = 0; this.q.length = 0; return }   /* (Build 67 audit) the sound system is being replaced: this engine stops for good and can be let go */
        /* a HELD note let go (Y TO HEAR): the notes that carry this hold end now — or a quarter of a second after they began, so a quick tap is still heard */
        /* A NEW SOUND AT ONCE (Build 49, Zac 12-16: "make the change instant, no hangover"): every voice still ringing fades in 12 ms and every note not yet begun is dropped (the main thread plays those steps again with the new sound) */
        if (ev.cmd === 'shape') { for (const x of this.v) if (!x.done && x.ev.eng === ev.eng && x.ev.snd === ev.snd && x.ev.lid === ev.lid) x.reshape(ev.sh, ev.E);   // (Build 68) a SOUND-page dial: every voice of this sound now, and every note already waiting
          for (const q of this.q) if (q.eng === ev.eng && q.snd === ev.snd && q.lid === ev.lid) { q.sh = ev.sh.slice(); q.E = Object.assign({}, ev.E) } return }
        if (ev.cmd === 'cap') { this.cap = Math.max(4, Math.min(24, ev.n | 0)); this.trim(); return }
        if (ev.cmd === 'soft') { this.soft = Math.max(2, Math.min(24, ev.n | 0)); this.trim(); return }   // (Build 71) THE LOAD GUARD (js/main.js): past this many, only tails fade (see trim)
        if (ev.cmd === 'peek') { this.port.postMessage({cmd: 'peek', v: this.v.filter(x => !x.done).map(x => ({t: x.ev.t, s: x.stage, f: !!x.fading}))}); return }   // (Build 71) for the tests: every voice ringing, its note's time, its stage (3: letting go), fading or not   // (Build 66) THE KEEP-UP GUARD (js/main.js): how many notes may ring at once — trimmed to it at once
        if (ev.cmd === 'drop') { for (let j = this.q.length - 1; j >= 0; j--) if (this.q[j].t >= ev.from) this.q.splice(j, 1); return }   // (Build 70) notes not yet begun, from a time on, taken back (OCTAVE JUMP plans them again)
        if (ev.cmd === 'cut') { const k = 1 / (sampleRate * (ev.s || .012)); for (const x of this.v) if (!x.done && !(x.fading >= k)) { x.fading = k; x.fw = 0 } this.q.length = 0; return }
        if (ev.cmd === 'release') { const min = Math.round(.25 * sampleRate); for (const x of this.v) if (x.hold === ev.hold && x.stage !== 3 && x.off > Math.max(x.n, min)) x.off = Math.max(x.n, min);
          for (const q of this.q) if (q.hold === ev.hold) q.off = Math.min(q.off, q.t + .25); return }
        this.gotN++;   // (Build 68) every note handed over is counted: the game takes this engine out of the graph only when it has sent none since (see process)
        /* (Build 65, Zac 12-18: "there's certainly multiple notes hitting at one time. Is this monophonic?") MONO is one note at a time, always: of two
           MONO notes due at the same instant (the line and a ghost, or two lanes on one step) only the stronger is kept — the line's own note */
        if (ev.mono) { let keepNew = true; for (let j = this.q.length - 1; j >= 0; j--) { const q = this.q[j]; if (!q.mono || Math.abs(q.t - ev.t) >= .003) continue; if ((q.vel || 0) >= (ev.vel || 0)) { keepNew = false; break } this.q.splice(j, 1) } if (!keepNew) return }
        let i = this.q.length; while (i > 0 && this.q[i - 1].t > ev.t) i--; this.q.splice(i, 0, NOTE(ev)) }
      if (!learnt && !this.offline) learn(sampleRate) }
    /* THE VOICE LIMIT (Build 66 audit: it faded one voice per new note, so once over the cap — the keep-up guard lowering it — the count never came down
       while notes kept coming): past the cap (24, fewer while the device is falling behind) voices fade out over 10 ms, no click, until the cap holds —
       first the oldest already letting go (a tail), then the oldest not held by Y, a held one last */
    /* (Build 71) and a SOFT limit (the load guard: the audio thread itself near full): past it, only notes already letting go fade — the quietest first —
       never a note still sounding, so never the newest, never a held or a MONO note */
    trim() { const cap = this.cap || 24, sc = Math.min(cap, this.soft || 24), kf = 1 / (sampleRate * .01); let live = 0; for (const x of this.v) if (!x.fading && !x.done) live++;
      while (live > sc) { let pick = null;
        if (sc < 24) { let q = Infinity; for (const x of this.v) if (!x.fading && !x.done && x.stage === 3) { const lv = x.env * x.lv * x.fade; if (lv < q) { q = lv; pick = x } } }   // (Build 68) once the device has fallen behind (the cap lowered): the QUIETEST fading tail goes first, never a note still held
        if (!pick && live > cap) { for (const x of this.v) if (!x.fading && !x.done && x.stage === 3) { pick = x; break }
          if (!pick) for (const x of this.v) if (!x.fading && !x.done && !x.hold) { pick = x; break }
          if (!pick) for (const x of this.v) if (!x.fading && !x.done) { pick = x; break } }
        if (!pick) break; pick.fading = kf; live-- } }
    process(ins, outs) {
      const out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, f0 = currentFrame;
      while (this.q.length && Math.round(this.q[0].t * sampleRate) < f0 + N) { const ev = this.q.shift(), at = Math.max(0, Math.round(ev.t * sampleRate) - f0);
        if (ev.mono) { let won = false; const kq = 1 / (sampleRate * .004); for (const x of this.v) if (!x.done && !x.fading && x.ev.mono && Math.abs(x.ev.t - ev.t) < .003) { if ((x.ev.vel || 0) >= (ev.vel || 0)) won = true; else { x.fading = kq; x.fw = Math.max(0, at - (x.at || 0)) } } if (won) continue }   // (Build 65) the same instant: one note, the stronger
        if (ev.mono && !ev.strike && ev.E.s >= .1 && !(ev.lab && ev.lab.o && ev.lab.o.some(o => o.t === 'smp'))) { /* (Build 82) a recording is struck again for every note: slid, the old take ran on under the new note and each repeat came quieter */ /* (Build 67 audit) a sound with no sustain has nothing to glide on: it strikes every note — tied notes used to fall silent after the first */ let lg = null; for (const x of this.v) if (!x.done && !x.fading && x.ev.eng === ev.eng && x.ev.snd === ev.snd && x.ev.lid === ev.lid && x.stage < 3 && x.n + Math.max(0, at - (x.at || 0)) < x.off && ev.t - x.ev.t >= .003 && (!lg || x.ev.t > lg.ev.t)) lg = x;   // LEGATO: the newest still-held voice of this sound
          if (lg) { lg.legato(ev, at); const k = 1 / (sampleRate * (ev.mf || .008)); for (const x of this.v) if (x !== lg && !x.fading && !x.done && Math.abs(x.ev.t - ev.t) >= .003) { x.fading = k; x.fw = Math.max(0, at - (x.at || 0)) } continue } }
        const v = new Voice(ev, sampleRate); v.at = at;
        /* (Build 69) A NOTE OF A PITCH THAT IS STILL RINGING STARTS A QUARTER-TURN FROM IT: with every note exactly on its pitch, a POLY note met the tail of the same
           note at a fixed phase, and the two added or cancelled by up to 4 dB depending only on the pitch and the tempo (the few random cents each note used to get
           blurred it). Now a BEDS or LEAD note of one wave (or of waves in unison) starts a quarter of a cycle on from what is still ringing of its pitch (a note still rising counted at its peak, the new note's own fall into its pitch allowed for), the whole voice shifted in time so its own
           waves stay in step: they add by their power, every time, however many overlap; a stack of detuned waves starts from a random point instead. Worked out once per note, never per sample */
        if (!ev.mono && ev.eng !== 0) { const fq = o => (o.mul || 1) * Math.pow(2, (o.det || 0) / 1200), on1 = o => o.type !== 'ks' && o.type !== 'pno' && o.type !== 'bank' && o.type !== 'smp' && Math.abs(fq(o) - 1) < .03; let sx = 0, sy = 0, mx = 0, my = 0, q0 = 0, stack = false;
          for (const o of v.osc) if (on1(o)) { if (o.hz || (q0 && Math.abs(fq(o) - q0) > 1e-9)) stack = true; q0 = q0 || fq(o) }
          if (stack) { const d = ev.rnd || 0; for (const o of v.osc) { const q = fq(o); o.ph = (o.ph + d * q) % 1; if (o.type === 'fm') o.mph = (o.mph + d * q * o.ratio) % 1 } }   // a stack of detuned waves already beats against itself: a random point in the cycle is enough, as the random cents were
          else {
          for (const o of v.osc) if (on1(o)) { mx += o.lv * Math.cos(TAU * o.ph); my += o.lv * Math.sin(TAU * o.ph) }
          for (const x of this.v) if (!x.done && !x.fading && x.ev.f === ev.f && x.ev.eng === ev.eng && x.ev.snd === ev.snd && x.ev.lid === ev.lid) { const g = (x.stage === 0 ? 1 : x.env) * x.lv * x.fade, el = Math.max(0, at - (x.at || 0)) * ev.f / sampleRate;
            for (const o of x.osc) if (on1(o)) { const a = TAU * (o.ph + el * fq(o)), l = g * (o.lvNow === undefined ? o.lv : o.lvNow); sx += l * Math.cos(a); sy += l * Math.sin(a) } }
          if ((sx || sy) && (mx || my)) { const pe = v.P.pe, d = (Math.atan2(sy, sx) - Math.atan2(my, mx)) / TAU + .25 - (pe && !ev.gf && pe[0] !== 1 ? ev.f * pe[1] * ((pe[0] - 1) / Math.log(pe[0]) - 1) : 0); for (const o of v.osc) { const q = fq(o); o.ph = (((o.ph + d * q) % 1) + 1) % 1; if (o.type === 'fm') o.mph = (((o.mph + d * q * o.ratio) % 1) + 1) % 1 } } } }
        /* MONO (Zac 12-16): one note at a time — a new note takes over from the one before it; POLY lets them ring over each other. The hand-over grows
           with TAIL (Zac 12-16, NEBULA at TAIL 10 "sounds clipped … it should connect all the way into the next START note"): 8 ms at TAIL 5 and below,
           ~80 ms at 10 — the old note's tail flows into the new note's start instead of being chopped */
        if (ev.mono) { const k = 1 / (sampleRate * (ev.mf || .008)); for (const x of this.v) if (!x.fading && !x.done && Math.abs(x.ev.t - ev.t) >= .003) { x.fading = k; x.fw = Math.max(0, at - (x.at || 0)) } }
        this.v.push(v);
        this.trim() }
      let keep = 0; for (let k = 0; k < this.v.length; k++) { const v = this.v[k]; v.render(L, R, v.at || 0, N); v.at = 0; if (!v.done) this.v[keep++] = v } this.v.length = keep;   // (kept in place: nothing is allocated on the audio thread while it plays)
      if (!this.offline) { if (keep || this.q.length) this.idle = 0; else if (!this.idle) { this.idle = 1; this.port.postMessage({cmd: 'idle', n: this.gotN}) }   // (Build 68) the last note has rung out and none is waiting: said once, with how many notes it has been handed
        if (keep > (this.nvMax || 0)) this.nvMax = keep; if (++this.nvq >= 375) { this.port.postMessage({cmd: 'nv', n: this.nvMax || 0}); this.nvMax = 0; this.nvq = 0 } }   // (Build 68) once a second, live only: the most notes that rang (the device's diagnostics line)
      // live, the engine stays on for good; an offline render (EXPORT, the tests) lets it go once its last note has rung out, so its memory is freed
      return !this.closed && (!this.offline || this.q.length > 0 || this.v.length > 0);
    }
  }
  /* (Build 80) THE FIRST HARD NOTE IS NOT THE FIRST ONE THE ENGINE HAS MET: a few voices, soft, hard and plain, are played into nothing as the sound starts up, so the fast code made
     for the voices knows DYNAMICS and the bass under an arp from the beginning. Nothing is heard and the noise numbers are put back */
  /* a number that has only ever been whole is stored another way, and the first fraction in it (WARM, the bite, a level: a hard note's) also threw the fast code away: every
     number that can be a fraction is one from the start. The counters stay whole */
  const WHOLE = new Set(['at', 'un', 'kg', 'n', 'fw', 'sr', 'kp', 'kn', 'stage', 'off', 'ctl', 'hold', 'hkTo', 'midi', 'lid', 'eng', 'snd', 'tie', 'bl', 'msw', 'pi', 'pk', 'kd', 'kt']);
  const settle = o => { for (const k in o) if (typeof o[k] === 'number' && !WHOLE.has(k)) { o[k] = .37; o[k] = 1.61 } else if (typeof o[k] === 'boolean') { o[k] = !o[k]; o[k] = !o[k] } };
  let learnt = null;   // (the voices are kept: a form nothing uses any more is forgotten)
  const learn = sr => { learnt = []; const s0 = SEED[0], L = new Float32Array(128), R = new Float32Array(128);
    for (const [eng, snd] of [[0, 2], [0, 11], [0, 12], [1, 1], [1, 7], [1, 9], [2, 5], [2, 9], [2, 10], [2, 11], [2, 12]] /* between them every kind of wave, filter and noise */) for (const hd of [undefined, .55, -.55]) for (const under of eng ? [false] : [false, true]) {
      const v = new Voice(NOTE({t: 0, off: .012, f: 220.5, vel: .8, midi: 57, lid: -1, lv: .3, eng, snd, sh: [5, 5, 5, 5, 5, 5, 5], E: {a: .004, d: .2, s: .5, r: .006, b: 0}, pan: .1, mf: .008, bt: 0, gf: 0, gs: 0, tie: 0, rnd: .3, bx: 0, bl: 16, pb: .3, cut: null, mono: false, strike: false, under, hd, va: hd === undefined ? undefined : .77}), sr);
      for (let k = 0; k < 24 && !v.done; k++) { if (k === 2) for (const z of v.noise) z.dv = 1e-8; /* a tick died away: met here too */ v.render(L, R, 0, 128) }   // until it has rung out: the first note to end was new to the engine too
      settle(v); settle(v.ev); v.osc.forEach(settle); v.noise.forEach(settle); learnt.push(v) }
    SEED[0] = s0 };
  registerProcessor('arp-synth', ArpSynth);

  /* ── THE EFFECTS (2.30) ── each one returns only its wet signal; the slot around it mixes it with the dry sound.
     An offline render (EXPORT, the tests) passes its length, and the effect lets go of its memory once the render is past its end. */
  /* AN EFFECT AT REST COSTS NOTHING. Every effect processor is wrapped: once its input has been silent for longer than its own tail can ring
     (`tail` seconds), it stops computing and simply hands back silence, and wakes the moment sound reaches it again. (Measured: a silent
     instrument's share of the audio thread fell by half; an idle reverb alone used to cost as much as two playing voices.) */
  const sleepy = (C, tail) => { const run = C.prototype.process; C.prototype.process = function (ins, outs, P) { if (this.closed) return false; if (!this.pm) { this.pm = 1; this.port.onmessage = e => { const m = e.data; if (!m) return; if (m.cmd === 'close') this.closed = true; else if (m.cmd === 'empty' && this.wipe) this.mt = m.at } } if (this.mt && currentTime >= this.mt) { this.mt = 0; this.wipe() }   /* (Build 83) emptied at that moment: a hard cut (js/audio.js, hardCut) */   /* (Build 67 audit) a 'close' message ends an effect for good too */
    const a = ins[0], l = a && a[0]; let quiet = true;
    if (l) { const r = a[1] || l; for (let i = 0; i < l.length; i++) if (l[i] !== 0 || r[i] !== 0) { quiet = false; break } }
    if (quiet) { if (this.q0 > (typeof tail === 'function' ? tail(this) : tail) * sampleRate) {   /* (Build 72) a tail may follow the processor's own setting (the hall: its size) */ if (!this.zz && !this.end) { this.zz = 1; this.port.postMessage({cmd: 'zz', t: currentTime}) } return !this.end || currentFrame + 128 < this.end } this.q0 = (this.q0 || 0) + 128 } else { if (this.zz) { this.zz = 0; this.port.postMessage({cmd: 'up'}) } this.q0 = 0 }
    return run.call(this, ins, outs, P) } };   // (Build 68) live, it says when it falls asleep and wakes, so the game can park it while nothing can reach it (js/audio.js, parkNode)
  const ring = n => ({b: new Float32Array(n), n, w: 0});
  const pool = n => { let z = 256; while (z < n) z *= 2; return {b: new Float32Array(z), m: z - 1} };   // (Build 76) a ring whose length is a power of two: a place in it is one AND
  const put = (r, v) => { r.b[r.w] = v; r.w = r.w + 1 === r.n ? 0 : r.w + 1 };
  const tap = (r, d) => { let p = r.w - 1 - d; while (p < 0) p += r.n; const i = p | 0, f = p - i, a = r.b[i], b = r.b[i + 1 === r.n ? 0 : i + 1]; return a + (b - a) * f };   // a fractional read, d samples back

  /* REVERB: a feedback delay network — eight delay lines of unrelated lengths feeding each other through a lossless mixing matrix, the design inside
     classic studio halls. Before it: a pre-delay, a few distinct early reflections and four all-pass diffusers that smear the attack into a smooth
     wash. Inside it: every line drifts slowly (a lush, never-metallic tail) and a damping filter per line lets the highs die first, as in a real
     room. 'size' is the decay time (RT60, seconds); 'damp' the frequency where the tail starts losing its top. */
  class ArpVerb extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{name: 'size', defaultValue: 2.6, minValue: .3, maxValue: 12, automationRate: 'k-rate'}, {name: 'damp', defaultValue: 5200, minValue: 800, maxValue: 20800, automationRate: 'k-rate'} /* (Build 78) TONE 10 */, {name: 'pre', defaultValue: .021, minValue: 0, maxValue: .085, automationRate: 'k-rate'}] }   // (Build 69) pre: REVERB's PRE-DELAY, in seconds
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}, k = sampleRate / 48000; this.end = po.endFrame || 0;
      this.len = [1531, 1847, 2087, 2341, 2633, 2903, 3209, 3541].map(v => Math.round(v * k)); this.line = this.len.map(n => pool(n + 200)); this.w = 0; this.lp = new Float32Array(8);
      this.ph = this.len.map((_, i) => i * 1.7); this.rate = [.13, .21, .29, .37, .47, .61, .79, 1.03]; this.dep = 7 * k;
      this.pre = pool(Math.round(.13 * sampleRate) + 160); this.preT = this.p0 = Math.round(.021 * sampleRate); this.xf = -1;   // (Build 72) room for the early reflections to move with the PRE-DELAY (see process)
      this.ap = [142, 107, 379, 277].map(v => ({r: pool(Math.round(v * 1.6 * k) + 160), d: Math.round(v * 1.6 * k) - 1, g: v < 200 ? .75 : .625})); this.D = new Float64Array(128); this.EL = new Float64Array(128); this.ER = new Float64Array(128); this.S = new Float64Array(128); this.V = this.len.map(() => new Float64Array(128));
      this.er = [[.007, .5, -.35], [.0131, -.4, .5], [.0193, .35, -.2], [.0291, -.3, .4], [.0373, .25, -.3], [.0467, -.2, .25]].map(([t, gL, gR]) => [Math.round(t * sampleRate), gL, gR]) }
    wipe() { for (const r of [this.pre, ...this.line, ...this.ap.map(a => a.r)]) r.b.fill(0); this.lp.fill(0) }   // (Build 83) nothing left in the hall
    erAt(p) { const p0 = this.p0; return this.er.map(e => Math.max(1, Math.round(p >= p0 ? e[0] + p - p0 : e[0] * (.5 + .5 * p / p0)))) }   // (Build 72) the reflections' times for a PRE-DELAY of p samples: as designed at 21 ms, shifted with it above, drawn in toward half below
    process(ins, outs, P) {
      const inp = ins[0], out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, iL = inp && inp[0], iR = inp && (inp[1] || inp[0]);
      const rt = P.size[0], dc = 1 - Math.exp(-TAU * P.damp[0] / sampleRate), sr = sampleRate; if (rt !== this.rt0) { this.rt0 = rt; this.g = this.len.map(n => Math.pow(10, -3 * n / (rt * sampleRate))) } const g = this.g;
      // (Build 68) what does not change between samples (each line's drift step, the reflections' times and levels) is read once per block: the same numbers, less work
      if (!this.dph) { this.dph = this.rate.map(r => TAU * r / sr); this.erT = this.er.map(e => e[0]); this.erL = this.er.map(e => e[1]); this.erR = this.er.map(e => e[2]); }
      /* (Build 72, Zac 12-19 "every sound holds true pitch" · 12-21 "I'm not necessarily hearing the changes") A NEW PRE-DELAY NO LONGER SLIDES THERE: the
         slide read the hall's way in slower or faster than it was written — its pitch bent, up to 0.9 of a semitone for as long as 1.3 s. Now the old delay
         and the new one crossfade over 40 ms, each read at its own fixed point (a move asked for mid-fade waits for it to finish). The early reflections move
         with it: later as it grows, closer as it shrinks (they stood still, so its lower half was hardly heard). At 21 ms, as designed, both are as they were */
      const want = Math.round(P.pre[0] * sr); if (this.xf < 0 && want !== this.preT) { this.preB = want; this.xf = 0; this.erB = this.erAt(want) }
      let erT = this.erA || this.erT; const pre = this.pre, ap = this.ap, na = ap.length, erL = this.erL, erR = this.erR, ne = erT.length, ph = this.ph, dph = this.dph, lp = this.lp, line = this.line, len = this.len, dep = this.dep, xs = 1 / (.04 * sr);
      /* (Build 76, for the Mangmi) the same hall, a block at a time: every way through it is longer than a block, so each part can run on its own from start to end (and the slow
         drifts are pointers turned, not sines asked for: eight a sample before). The same sums: the difference is below -140 dB */
      const D = this.D, EL = this.EL, ER = this.ER, S = this.S, V = this.V, w0 = this.w, pb = pre.b, pm = pre.m; this.w = (w0 + N) & 0x3fffffff;   // (Build 77) the count starts again at 2^30, as every pointer in js/effects.js does (each line's length is a power of two, so nothing is heard): counted on without end, it passed 2^31 after 12.4 hours awake, the whole-number reads below turned negative, and the hall put out enormous numbers and then none at all, for good
      for (let i = 0; i < N; i++) { pb[w0 + i & pm] = iL ? (iL[i] + iR[i]) * .5 : 0; EL[i] = ER[i] = S[i] = 0 }
      const d0 = w0 - this.preT; for (let i = 0; i < N; i++) D[i] = pb[d0 + i & pm];
      for (let k = 0; k < ne; k++) { const e0 = w0 - erT[k], gl = erL[k], gr = erR[k]; for (let i = 0; i < N; i++) { const q = pb[e0 + i & pm]; EL[i] += q * gl; ER[i] += q * gr } }   // early reflections
      if (this.xf >= 0) { const eB = this.erB; let q = this.xf; for (let i = 0; i < N; i++) { const u = q < 1 ? q : 1; D[i] += (pb[w0 + i - this.preB & pm] - D[i]) * u; let bl = 0, br = 0; for (let k = 0; k < ne; k++) { const z = pb[w0 + i - eB[k] & pm]; bl += z * erL[k]; br += z * erR[k] } EL[i] += (bl - EL[i]) * u; ER[i] += (br - ER[i]) * u; q += xs }   // the crossfade, old into new
        if ((this.xf = q) >= 1) { this.preT = this.preB; this.erA = eB; this.xf = -1 } }
      for (let k = 0; k < na; k++) { const a = ap[k], b = a.r.b, m = a.r.m, ag = a.g, a0 = w0 - a.d; for (let i = 0; i < N; i++) { const d = D[i], y = b[a0 + i & m] - ag * d; b[w0 + i & m] = d + ag * y; D[i] = y } }   // the diffusers
      for (let j = 0; j < 8; j++) { const b = line[j].b, m = line[j].m, vj = V[j], gj = g[j], cs = Math.cos(dph[j]), sn = Math.sin(dph[j]), base = w0 - 1 - len[j] + 65536; let x = Math.sin(ph[j]) * dep, y = Math.cos(ph[j]) * dep, lq = lp[j];
        for (let i = 0; i < N; i++) { const p = base + i - x, u = p | 0, f = p - u, ra = b[u & m], r = ra + (b[u + 1 & m] - ra) * f; lq += (r - lq) * dc; S[i] += vj[i] = lq * gj; const t = x * cs + y * sn; y = y * cs - x * sn; x = t }
        lp[j] = lq; ph[j] = (ph[j] + dph[j] * N) % TAU }
      for (let j = 0; j < 8; j++) { const b = line[j].b, m = line[j].m, vj = V[j], sg = j & 1 ? -.35 : .35; for (let i = 0; i < N; i++) b[w0 + i & m] = vj[i] - S[i] * .25 + D[i] * sg }   // Householder (2/N): energy-preserving, every line feeds every other
      const v0 = V[0], v1 = V[1], v2 = V[2], v3 = V[3], v4 = V[4], v5 = V[5], v6 = V[6], v7 = V[7];
      for (let i = 0; i < N; i++) { L[i] = (v0[i] - v2[i] + v4[i] - v6[i]) * .5 + EL[i] * .25; R[i] = (v1[i] - v3[i] + v5[i] - v7[i]) * .5 + ER[i] * .25 }
      return !this.end || currentFrame + N < this.end }
  }
  sleepy(ArpVerb, p => Math.max(8, (p.rt0 || 0) * 1.1)); registerProcessor('arp-verb', ArpVerb);   // (Build 72) a hall longer than 7 s rings out whole before it rests (SIZE now reaches 12 s)

  /* DELAY: a tape echo. The play head drifts (wow and flutter), each repeat goes through tape saturation and a filter that takes a little top and a
     little bottom away, so the echoes darken and thin as they fade. 'time' glides when the tempo changes, bending the echoes like a real machine.
     ping = the echoes cross from one side to the other. */
  class ArpDelay extends AudioWorkletProcessor {
    static get parameterDescriptors() { return [{name: 'time', defaultValue: .4, minValue: .01, maxValue: 3.5, automationRate: 'k-rate'}, {name: 'fb', defaultValue: .48, minValue: 0, maxValue: .95, automationRate: 'k-rate'}, {name: 'tone', defaultValue: 3200, minValue: 500, maxValue: 12000, automationRate: 'k-rate'}] }
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.ping = !!po.ping; this.end = po.endFrame || 0;
      this.L = ring(Math.round(3.8 * sampleRate)); this.R = ring(Math.round(3.8 * sampleRate)); this.t = 0; this.x5 = 0; this.y5 = 1; this.x6 = 0; this.y6 = 1; this.lpL = 0; this.lpR = 0; this.hpL = 0; this.hpR = 0; this.tm = -1 }
    process(ins, outs, P) {
      const inp = ins[0], out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, iL = inp && inp[0], iR = inp && (inp[1] || inp[0]), sr = sampleRate;
      const target = P.time[0] * sr, fb = P.fb[0], lc = 1 - Math.exp(-TAU * P.tone[0] / sr), hc = 1 - Math.exp(-TAU * 110 / sr);
      if (this.tm < 0) this.tm = target;
      const c5 = Math.cos(TAU * .5 / sr), s5 = Math.sin(TAU * .5 / sr), c6 = Math.cos(TAU * 6.1 / sr), s6 = Math.sin(TAU * 6.1 / sr); { this.t += N / sr; const a = this.t - N / sr; this.x5 = Math.sin(TAU * .5 * a); this.y5 = Math.cos(TAU * .5 * a); this.x6 = Math.sin(TAU * 6.1 * a); this.y6 = Math.cos(TAU * 6.1 * a) }
      for (let i = 0; i < N; i++) {
        this.tm += (target - this.tm) * .00012;   // the tape speed glides to a new tempo over about a fifth of a second
        { const a = this.x5 * c5 + this.y5 * s5, b = this.x6 * c6 + this.y6 * s6; this.y5 = this.y5 * c5 - this.x5 * s5; this.x5 = a; this.y6 = this.y6 * c6 - this.x6 * s6; this.x6 = b }   // (Build 76) wow and flutter: two pointers turned, not two sines a sample
        const wob = 1 + .0016 * this.x5 + .0005 * this.x6, dt = this.tm * wob;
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
    static get parameterDescriptors() { return [{name: 'rate', defaultValue: 4, minValue: .1, maxValue: 40, automationRate: 'k-rate'}, {name: 'anchor', defaultValue: 0, automationRate: 'k-rate'}, {name: 'depth', defaultValue: 0, minValue: 0, maxValue: 1, automationRate: 'k-rate'}, {name: 'old', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate'}] }
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.end = po.endFrame || 0; this.d = 0; this.gl = 1; this.gr = 1; this.r0 = 0; this.xf = 1 }
    process(ins, outs, P) {
      const inp = ins[0], out = outs[0], L = out[0], R = out[1] || out[0], N = L.length, iL = inp && inp[0], iR = inp && (inp[1] || inp[0]), sr = sampleRate;
      const rate = P.rate[0], anc = P.anchor[0], target = P.depth[0], xs = 1 / (.04 * sr), nu = P.old[0] < .5;
      if (rate !== this.r1) { if (this.r1 && this.d > 1e-4) { this.r0 = this.r1; this.xf = 0 } this.r1 = rate }   // (Build 72) a new SPEED: the old chop and the new one, both on the grid, crossfade over 40 ms
      for (let i = 0; i < N; i++) { this.d += (target - this.d) * .0008 * (48000 / sr);   // the dial glides, so turning it never clicks
        const t = (currentFrame + i) / sr - anc, ph = t * rate, d = this.d, trem = Math.min(1, d * 2), pan = Math.max(0, d * 2 - 1);
        let amp = 1 - .75 * trem * (.5 - .5 * Math.cos(TAU * ph)), pp = Math.sin(TAU * ph / 4) * pan; if (this.xf < 1) { const p0 = t * this.r0, q = this.xf; amp = amp * q + (1 - .75 * trem * (.5 - .5 * Math.cos(TAU * p0))) * (1 - q); pp = pp * q + Math.sin(TAU * p0 / 4) * pan * (1 - q); this.xf += xs }   // (Build 72, Zac 12-21: "I'm not necessarily hearing the changes") past half the chop stays whole and the pan comes on top (it eased to a third: on one speaker 70 % chopped less than 50 %; eased to 4/5, measured, it still did)
        if (nu) { const a = 1 - .375 * trem, b = .375 * trem; amp *= Math.pow(a * a + b * b / 2, -.4) }   // (Build 83) most of the loudness the chop takes is given back: at 100 it stood 7 dB under the plain sound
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
      /* (Build 76) the level is still followed on every sample; the decibels — a logarithm and a power, the dear part — are worked every eighth and the gain moves in a
         straight line between (it is smoothed over twelve milliseconds anyway): the same glue, a third of the work */
      const Q = 8, up = a => 1 - Math.pow(1 - a, Q), scQ = up(sc), aQ = up(atk), rQ = up(rel), R1 = 1 - 1 / this.ratio, dB = Math.LN10 / 20; let hl = this.hl, hr = this.hr, rms = this.rms, gr = this.gr, slow = this.slow, g = Math.exp(-gr * dB) * this.make;
      for (let q = 0; q < N; q += Q) { const e = Math.min(N, q + Q);
        if (iL) for (let i = q; i < e; i++) { const xl = iL[i], xr = iR[i]; hl += (xl - hl) * hc; hr += (xr - hr) * hc; const a = xl - hl, b = xr - hr; rms += ((a * a + b * b) * .5 - rms) * rc }
        else { hl *= Math.pow(1 - hc, e - q); hr *= Math.pow(1 - hc, e - q); for (let i = q; i < e; i++) rms += ((hl * hl + hr * hr) * .5 - rms) * rc }
        const over = 10 / Math.LN10 * Math.log(rms + 1e-12) - this.th, want = over <= -knee / 2 ? 0 : over >= knee / 2 ? over * R1 : R1 * (over + knee / 2) * (over + knee / 2) / (2 * knee);
        slow += (gr - slow) * scQ; gr += (want - gr) * (want > gr ? aQ : rQ); const g1 = Math.exp(-gr * dB) * this.make, dg = (g1 - g) / (e - q);
        if (iL) for (let i = q; i < e; i++) { g += dg; L[i] = iL[i] * g; R[i] = iR[i] * g } else { L.fill(0, q, e); R.fill(0, q, e) } g = g1 }
      this.hl = hl; this.hr = hr; this.rms = rms; this.gr = gr; this.slow = slow;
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
    static get parameterDescriptors() { return [{name: 'drive', defaultValue: 0, minValue: 0, maxValue: 5, automationRate: 'k-rate'} /* (Build 78) past 1: WAVEFOLD only */, {name: 'tone', defaultValue: 1, minValue: .1, maxValue: 4, automationRate: 'k-rate'}, {name: 'old', defaultValue: 1, minValue: 0, maxValue: 1, automationRate: 'k-rate'}] }   // (Build 69) tone: DRIVE's TONE, x the corner (1 = as designed)
    constructor(opt) { super(); const po = (opt && opt.processorOptions) || {}; this.end = po.endFrame || 0; this.fold = !!po.fold; this.d = 0;
      this.st = [{x: 0, h: 0, l: 0, dc: 0, dx: 0, t: 0, pi: 0, po: 0}, {x: 0, h: 0, l: 0, dc: 0, dx: 0, t: 0, pi: 0, po: 0}] }   // (Build 72) t: TONE's split, the body under 600 Hz
    shape(c, x) {   // one sample through the curve (ADAA): (F(x) - F(previous x)) / step, or the curve itself when the step is tiny
      const dx = x - c.x, p = c.x; c.x = x;
      if (this.fold) return Math.abs(dx) < 1e-5 ? Math.sin((x + p) * 1.2) : (Math.cos(p * 2.4) - Math.cos(x * 2.4)) / (2.4 * dx);
      const B = .18, TB = .17808;   // the lean, and tanh(lean)
      return Math.abs(dx) < 1e-5 ? Math.tanh((x + p) * .5 + B) - TB : (lch(x + B) - lch(p + B)) / dx - TB }
    /* DISTORTION FROM BUILD 83 ON (Zac 12-29: it "must bite from the first clicks"). An amp turned up: it listens to how loud the sound is, so a quiet pad is driven as hard as a hot bass; the lows go in thin (a tight bottom, no
       flub) and come back clean underneath; two clipping stages with an edge at 2 kHz between them; the top rounded by a speaker. It comes out as loud as it went in. FUZZ has its hollow middle and TUBE its warmth: this is the one with teeth.
       TONE tilts what comes out. drive: the dial, 0..1 */
    hard(ins, outs, P) { const inp = ins[0], out = outs[0], N = out[0].length, sr = sampleRate, L = inp && inp[0], R = inp && (inp[1] || inp[0]), one = hz => 1 - Math.exp(-TAU * hz / sr), rt = v => Math.sqrt(1 + v * v), Q = this.q || (this.q = {pk: 0, i: 0, o: 0, n: 0, g: .5, s: [0, 1].map(() => ({a: 0, b: 0, c: 0, z: .15, r: 1.0111874, e: .1483405, y: .3263491, t: 1.0519042, l: 0, m: 0, d: .3102460, k: 0}) /* (Build 84) it starts at rest on its lean of .15: from 0 the first moment of DISTORT was a soft bump under a clean bass */)});
      const tn = P.tone[0], h1 = one(230), lb = one(120), e1 = one(1900), sp = one(5200 * Math.pow(tn, .5)), dc = one(15), tl = one(900), up = Math.pow(tn, .8), at = 1 - Math.exp(-1 / (.003 * sr)), rl = 1 - Math.exp(-1 / (1.3 * sr)), gl = .002 * (48000 / sr), G = this.gn || (this.gn = new Float64Array(128)); let d = this.d, ei = 0, eo = 0; const g0 = Q.g;
      for (let i = 0; i < N; i++) { const v = L ? Math.max(Math.abs(L[i]), Math.abs(R[i])) : 0; Q.pk += (v - Q.pk) * (v > Q.pk ? at : rl); d += (P.drive[0] - d) * gl; G[i] = 1.3 * Math.pow(60, d) / (Q.pk + .006) } this.d = d;
      for (let ch = 0; ch < 2; ch++) { const s = Q.s[ch], x = ch ? R : L, o = out[ch] || out[0]; for (let i = 0; i < N; i++) { const q = x ? x[i] : 0; s.a += (q - s.a) * h1; s.b += (q - s.b) * lb; const v = (q - s.a * .8) * G[i] + .15, r = rt(v), y = (v + s.z) / (r + s.r); s.z = v; s.r = r; s.e += (y - s.e) * e1;
          const u = (y + (y - s.e) * 1.4) * 2.2, r2 = rt(u), w = (u + s.y) / (r2 + s.t); s.y = u; s.t = r2; s.d += (w - s.d) * dc; s.l += (w - s.d - s.l) * sp; s.m += (s.l - s.m) * sp; s.k += (s.m - s.k) * tl; const z = s.k / Math.sqrt(up) + (s.m - s.k) * up + s.b / (Q.pk + .006) * .55; o[i] = z; ei += q * q; eo += z * z } }
      if (ei > 1e-7 * N && eo > 1e-12) { Q.n += N / sr; const k = Math.min(1, N / sr / Math.min(1.5, Q.n)); Q.i += (ei - Q.i) * k; Q.o += (eo - Q.o) * k; Q.g = Math.max(.0, Math.min(4, Math.sqrt(Q.i / (Q.o + 1e-12)))) } for (let ch = 0; ch < out.length; ch++) { const o = out[ch]; for (let i = 0; i < N; i++) o[i] *= g0 + (Q.g - g0) * (i + 1) / N }
      return !this.end || currentFrame + N < this.end }
    process(ins, outs, P) {
      if (!this.fold && P.old[0] < .5) return this.hard(ins, outs, P);
      const inp = ins[0], out = outs[0], N = out[0].length, sr = sampleRate, hc = 1 - Math.exp(-TAU * 90 / sr), dcc = 1 - Math.exp(-TAU * 12 / sr);
      /* (Build 72, Zac 12-21: "I'm not necessarily hearing the changes") TONE TILTS THE SOUND ON ITS WAY INTO THE CURVE (split at 600 Hz: brighter up to +9 dB above and
         -3 dB below, darker up to -9 dB above and +4.5 dB below): brighter, the top drives the grit and it buzzes; darker, the body does and it growls — heard on a bass too, where
         the corner after the curve (all TONE did before) sits above almost everything it plays. Above 5 that corner now opens only half again (it went past
         hearing, so 8, 9 and 10 sounded the same). At 5 nothing is tilted: the sound as it was */
      const tn = P.tone[0], tau = Math.log2(tn) / 2, gH = Math.pow(2, 1.5 * tau), gL = Math.pow(2, (tau < 0 ? -.75 : -.5) * tau), tc = 1 - Math.exp(-TAU * 600 / sr), ag = 1 - Math.exp(-1 / (.03 * sr));
      const lc = 1 - Math.exp(-TAU * Math.min(.45 * sr, (9000 - 4500 * Math.min(1, this.d)) * (tau > 0 ? Math.pow(tn, .3) : tn)) / sr);   // the tone's corner follows the drive (which glides): once a block
      for (let ch = 0; ch < 2; ch++) { const o = out[ch] || out[0], x0 = inp && (inp[ch] || inp[0]), c = this.st[ch]; let d = this.d;
        for (let i = 0; i < N; i++) { d += (P.drive[0] - d) * .002 * (48000 / sr); const pre = this.fold ? .6 + d * 2.4 : 1 + d * 9;
          let x = x0 ? x0[i] : 0; if (!this.fold) { c.h += (x - c.h) * hc; x -= c.h }   // the rumble cut (DISTORT)
          c.t += (x - c.t) * tc; if (tau !== 0) { const y = c.t * gL + (x - c.t) * gH; c.pi += (x * x - c.pi) * ag; c.po += (y * y - c.po) * ag; x = y * Math.pow((c.pi + 1e-12) / (c.po + 1e-12), .25) }   // (Build 72) TONE's tilt (its split kept running, so a turn never starts from a jump), half its loudness change taken back (followed over 30 ms): it changes the grit more than how hard it is driven
          let y = this.shape(c, x * pre); c.dc += (y - c.dc) * dcc; y -= c.dc; c.l += (y - c.l) * lc; o[i] = c.l / (this.fold ? 1 : 1 + d * .25) }
        if (ch === 1) this.d = d }
      return !this.end || currentFrame + N < this.end }
  }
  sleepy(ArpDrive, 0.3); registerProcessor('arp-drive', ArpDrive);
}
A.SYNTH_SRC = '(' + dsp.toString() + ')()';
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
