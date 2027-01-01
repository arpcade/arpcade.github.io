/* ARPCADE · sound: 3 engines × 9 sounds, 4 effect racks × 3 effects, one master.
   Signal: voices → A DRIVE → Y FILTER → X MOTION → B SPACE → glue compressor → limiter → out (+ analyser for the visuals). */
(function (A) {
'use strict';

/* THIRTEEN SOUNDS PER ENGINE (nine from 2.26, thirteen from Build 65 — Zac 12-18: "the 9 sounds there does seem like it's not a ton ... let's do
   13 for every engine ... subtle, nuanced, heavy, badass, understated ... sophisticated, like Bonobo"). (2.26; Zac 12-15: "the most hip and cool ... serious subs, a bass guitar too" · "cool, hip, very useful ... a sound building
   block" · names: basses = space, pads = nature, leads = geometric / psychedelic). The voices themselves live in js/synth.js. */
const ENGINES = [
  {id:'bass', name:'BASS', sounds:[
    {name:'SUB ORBIT',  mono:true},
    {name:'COMET',      mono:true},      // (2.29, replaces ACID RING) the boogie square bass
    {name:'DARK MATTER',mono:true},
    {name:'BLACK HOLE',mono:true},       // the 808 (2.26, rebuilt): a sine that falls into its note, a long round boom, warm enough for a phone
    {name:'EVENT HORIZON',mono:true},    // the serious sub: a pure sine with just enough of its octave to be heard on a phone
    {name:'COSMIC STRING',mono:true},    // (Zac 12-15 names: basses = space) a bass guitar: a plucked string, the thumb's thump, the pitch settling as the string does
    {name:'PULSAR',mono:true},           // (2.26, from Zac's references) two square pulses a hair apart, so the pulse seems to breathe: the deep-house organ bass
    {name:'NEBULA',mono:true},           // the wide, resonant pluck that rolls: a filter that closes over a second, not a blink — the desert-dawn house bass
    {name:'QUASAR',mono:true},           // the soul bass: a warm saw through a steep filter that glides from note to note, like a Minimoog under a Rhodes
    {name:'DARK FLOW',mono:true},        // (Build 65) the reese: two saws rolling slowly against each other over a pure sub
    {name:'SOLAR WIND',mono:true},       // (Build 65) a resynthesised sub whose partials breathe, never the same twice
    {name:'MAGNETAR',mono:true},         // (Build 65) an FM bass with weight: a growl that bites and settles
    {name:'ECLIPSE',mono:true}]},        // (Build 65) an upright bass: a really plucked string, the fingertip's thump
  {id:'beds', name:'BEDS', label:'PADS', sounds:[
    {name:'TIDAL PAD'},
    {name:'SEA GLASS'},                  // (pads = nature) struck glass
    {name:'CHOIR HAZE'},
    {name:'NORTHERN LIGHTS'},            // (2.29) the string machine: in-tune saws made wide by the ensemble
    {name:'RAIN KEYS'},                  // the electric piano: a tine that barks when struck hard, then sings
    {name:'LANTERN KEYS'},               // (Build 72, in WIND ORGAN's place) an analog polysynth played like an electric piano: one dark saw, a soft click at the strike
    {name:'MORNING FOG'},                // (2.26) a slow, breathy pad: soft saws under a layer of air, very wide
    {name:'FIREFLIES'},                  // the lo-fi pad: near-pure tones on old tape — wow, flutter, a faint crackle
    {name:'DRIFTWOOD'},                  // a wooden kalimba / marimba: struck, a little sharp then settling, a soft knock in the body
    {name:'MOSS'},                       // (Build 65) the Mellotron's tape strings and flute, wow and flutter
    {name:'AMBER'},                      // (Build 65) a Wurlitzer: a reed that barks, the amp's tremolo
    {name:'CANOPY'},                     // (Build 65) a resynthesised pad: pure partials breathing, light through leaves
    {name:'UNDERTOW'}]},                 // (Build 65) every chord swells up backwards and cuts off
  {id:'lead', name:'LEAD', sounds:[
    {name:'WINGBEAT'},
    {name:'SEPIA PIANO'},                // (Build 55, Zac 12-16: "delete star pluck and make like a retro vintage aged classical piano soft") a soft felt piano on old tape
    {name:'PRISM',mono:true},                      // (2.29, replaces STARBURST) a voice made of vowels, with an octave harmony
    {name:'SQUARE ROOT'},                // (leads = geometric, psychedelic, universal) the arcade's own voice: a pure square wave with a late vibrato
    {name:'CRYSTAL BELL'},               // a struck bell: bright metal at the strike, a pure ring after
    {name:'KALEIDOSCOPE'},               // the 90s house piano stab
    {name:'CIRCLE'},                     // (2.26) a pure sine that eases in and sways: the whistle lead
    {name:'SPIRAL',mono:true},                     // the breath lead: a soft, flute-like tone, its chiff, air, a slow vibrato, sliding between notes
    {name:'MOBIUS',mono:true},                     // the soul lead: a round saw that always glides into the next note
    {name:'HELIX'},                                // (Build 65) a nylon guitar, really plucked, its ghost swelling backwards under it, on a gritty sampler
    {name:'VERTEX',mono:true},                     // (Build 65) a muted flugelhorn that blooms as the breath arrives
    {name:'SPHERE'},                               // (Build 65) a vibraphone: soft yarn mallets, the motor turning
    {name:'TORUS',mono:true}]},                    // (Build 65) a bowed string, a cello's solo voice
];

/* rack letter → its three effects, in the order the panel shows them: the MIDDLE one is the rack's main effect, the one the panel opens on
   (Zac 12-15). Each effect: wet 0..100, 0 = bypassed. `wire` is the order the sound runs through them, which is not the order on the panel. */
const RACKS = {
  a: {name:'DRIVE',  fx:[{id:'crush', name:'BITCRUSH', short:'BIT'}, {id:'dist', name:'DISTORT', short:'DST'}, {id:'fold', name:'WAVEFOLD', short:'FLD'},
    {id:'fuzz', name:'FUZZ', short:'FZZ'}, {id:'tube', name:'TUBE', short:'TUB'}, {id:'smpl', name:'SAMPLER', short:'SMP'}], wire:['dist', 'crush', 'fold', 'drv+']},
  b: {name:'SPACE',  fx:[{id:'ping',  name:'PING PONG',short:'PNG'}, {id:'delay',name:'DELAY',   short:'DLY'}, {id:'verb', name:'REVERB',   short:'VRB'},
    {id:'techo', name:'TAPE ECHO', short:'TPE'}, {id:'back', name:'BACKWARD', short:'BCK'}, {id:'cloud', name:'CLOUDS', short:'CLD'}, {id:'shim', name:'SHIMMER', short:'SHM'}, {id:'sprng', name:'SPRING', short:'SPR'}, {id:'bloom', name:'BLOOM', short:'BLM'}], wire:['delay', 'ping', 'dly+', 'verb', 'rvb+']},
  x: {name:'MOTION', fx:[{id:'phase',name:'PHASER',  short:'PHS'}, {id:'rpt',   name:'REPEAT',   short:'RPT'}, {id:'trem', name:'TREMOLO',  short:'TRM'},
    {id:'chor', name:'CHORUS', short:'CHO'}, {id:'rotor', name:'ROTARY', short:'ROT'}, {id:'pump', name:'PUMP', short:'PMP'}, {id:'rvrs', name:'REVERSE', short:'REV'}, {id:'half', name:'HALF TIME', short:'HLF'}, {id:'glit', name:'GLITCH', short:'GLT'}], wire:['phase', 'mot+', 'rpt', 'stt+', 'trem']},
  // 2.22 (Zac 12-15): LOW PASS + HIGH PASS became ONE centre-zero FILTER in the middle (0 = off, down = low pass, up = high pass; its level runs
  // -100..100, bi:true), and the freed left slot was TAPE — since 2.41.1 (Zac 12-16: "the tape effect isnt working, add another there instead that
  // works well with the SWIRL on that rack") the FLANGER: a sweeping comb filter, so the whole rack is filters and any stick blend of it sings
  y: {name:'FILTER', fx:[{id:'flang', name:'FLANGER', short:'FLG'}, {id:'djf',   name:'FILTER',   short:'FLT', bi:true}, {id:'wah',  name:'WAH',      short:'WAH'},
    {id:'vowel', name:'VOWEL', short:'VWL'}, {id:'touch', name:'ACID', short:'ACD'}, {id:'strng', name:'COMB', short:'CMB'}], wire:['flang', 'djf', 'wah', 'flt+']},
};
const CHAIN = ['a', 'y', 'x', 'b'];
/* (Build 76) THE EIGHTEEN NEW EFFECTS (js/effects.js): three to a processor, one processor a kind. Which one each lives in, and its place there. A kind with
   none of its three turned up is cut out of the graph, like every effect here */
const PLUS = {fuzz: ['drv', 0], tube: ['drv', 1], smpl: ['drv', 2], vowel: ['flt', 0], touch: ['flt', 1], strng: ['flt', 2], chor: ['mot', 0], rotor: ['mot', 1], pump: ['mot', 2], rvrs: ['stt', 0], half: ['stt', 1], glit: ['stt', 2],
  techo: ['dly', 0], back: ['dly', 1], cloud: ['dly', 2], shim: ['rvb', 0], sprng: ['rvb', 1], bloom: ['rvb', 2]}, PLUS_ALL = ['drv', 'flt', 'mot', 'stt', 'dly', 'rvb'], PLUS_SEND = {dly: 1, rvb: 1}, plusOf = u => Object.keys(PLUS).filter(id => PLUS[id][0] === u);
/* (Build 69) THE EFFECTS PAGE'S OTHER DIALS: how each effect plays, beside its level; every default is the sound exactly as it was before them */
const FXP_DEF = {dtone: 5, fres: 5, wspd: 2, mspd: 2, slice: 0, fade: 0, every: 0, etime: 2, efb: 5, vsize: 5, vtone: 5, vpre: 5}, FXP_MAX = {wspd: 4, mspd: 4, slice: 3, every: 3, etime: 4};
const SPD = [.25, .5, 1, 2, 4], ETIME = [.25, .5, 1, 1.5, 2], EVERY = [1, 2, 4, 8], SLICE = [0, 1, 2, 4];   // (Build 69) speeds · echo times · bars between stutters · slice in steps (0 = by the level)

function Audio() {
  this.ac = null; this.bpm = 112; this.fx = {}; this.pkS = {}; this.fxp = Object.assign({}, FXP_DEF); this.o82 = {drv: 0, flt: 0, mot: 0, stt: 0}; this.level = 0; this.wets = {}; this.dead = false; this.evo = {drv: 0, flt: 0, mot: 0, stt: 0, dly: 0, rvb: 0}; this.lv = {}; this.dl = {}; this.held = {}; this.plans = []; this.dfx = [0, 0, 0, 0, 0, 0, 0, 0];   // evo: EVOLUTION a kind · lv, dl, held, plans: see EVERY EFFECT, MOVING · dfx: the eight drum knobs (see setDrumFx)
  for (const r in RACKS) RACKS[r].fx.forEach(f => this.wets[f.id] = 0);
}
Audio.prototype.ready = function () { return !!this.ac && this.ac.state === 'running' };
/* safe everywhere: a device with no sound support simply plays silently (the picture and the controls still work) */
Audio.prototype.unlock = function () {
  if (this.dead) return null;
  if (this.refused && !this.ac && this.retry) { if (performance.now() - this.refused > 400) this.retry(); if (!this.ac) return null }   // (Build 67 audit) refused once: asked for again here, through the game's own rebuild (levels, tempo and clocks come back with it)
  try { if (!this.ac) this.build(); if (this.ac.state !== 'running') { const p = this.ac.resume(); if (p && p.catch) p.catch(() => {}) } }
  catch (e) { this.ac = null; this.dead = true }
  return this.ac;
};
/* the moment that's coming out of the speaker right now (scheduled time minus the output delay): what the visuals follow.
   The audio clock itself only ticks once per sound buffer — every 20 ms or so on a handheld — which is far too coarse to move a picture
   by: anything riding it would lurch. So it is tied to the screen's own fine clock: the gap between the two is tracked (it rides the top of
   the audio clock's staircase and follows slow drift), and the picture reads the fine clock plus that gap. Smooth, and still in step. */
/* (Build 83) A DELAY NO DEVICE HAS. The Anbernic RG 47G1 reports 516 ms on its own speaker, a flat half second on top of the true 16, and every picture would wait for it.
   Bluetooth stays under .45 s: anything above is taken as a wrong figure, and the buffer plus a usual 25 ms stands in */
Audio.prototype.outLat = function (ac = this.ac) { const o = ac.outputLatency || 0, b = ac.baseLatency || 0; return o > .45 ? b + .025 : o || b };
Audio.prototype.heard = function () { const ac = this.ac; if (!ac) return this.now(); const lat = this.outLat() + this.pathDelay();
  if (ac.state !== 'running') { this.gap = undefined; return ac.currentTime - lat }
  const wall = performance.now() / 1000, gap = ac.currentTime - wall;
  if (this.gap === undefined || Math.abs(gap - this.gap) > .08) this.gap = gap; else if (gap > this.gap) this.gap = gap; else this.gap += (gap - this.gap) * .002;
  return wall + this.gap - lat };
/* how long the sound takes through our own chain, voice to output: the look-ahead limiter's 2 ms; where the browser's own compressors are still in the
   path (a device without worklets) they hold 6 ms each. EXPORT cuts its loop this much later, so the file starts exactly on its first note. */
/* (Build 66) ARCADE's miss: the instrument's voices drop to a whisper (15 ms) and come back (10 ms); echoes, reverb and the drums are not touched */
Audio.prototype.arcDuck = function (on) { const ac = this.ac, b = this.voiceBus; if (!ac || !b) return; const t = ac.currentTime, p = b.gain; holdAt(p, t); p.setTargetAtTime(on ? .1 : 1, t, on ? .004 : .003); if (this.bw) { const q = this.bw.duck.gain; holdAt(q, t); q.setTargetAtTime(on ? .1 : 1, t, on ? .004 : .003) } };   // (Build 67 audit) held the house way, at the audio thread's own value, and eased from there (95 % of the way in 12 ms down, 9 ms back): taken back in the middle of the duck it cannot step
Audio.prototype.pathDelay = function () { const sr = this.ac ? this.ac.sampleRate : 48000; return (this.glueNode ? 0 : .006) + (this.limOn ? Math.max(16, Math.round(sr * .002)) / sr : .006) };
/* (Build 78) the sound clock and the wall at one moment: from what is coming out of the speaker when the browser can say (exact to a sample), else the clock as it stands */
Audio.prototype.clockPair = function () { const ac = this.ac; try { const ts = ac && ac.state === 'running' && ac.getOutputTimestamp ? ac.getOutputTimestamp() : null; if (ts && ts.contextTime > 0 && ts.performanceTime > 0) return [ts.contextTime, ts.performanceTime] } catch (e) {} return [this.now(), performance.now()] };
Audio.prototype.now = function () { return this.ac ? this.ac.currentTime : performance.now() / 1000 };

/* (Build 72, Zac 12-21: in and out of every effect "no crunch, stutter or awkward phase in between") AN ECHO'S LINE THAT CHANGES ITS TIME WITHOUT BENDING. A line's
   time used to be glided to a new one, so what was in it was read faster or slower: every echo swooped in pitch on a turn of TIME or a new tempo. Now two
   lines are fed the same; the one not heard takes the new time at once and the two crossfade over 40 ms, each read at its own fixed point: true pitch, and
   the echoes stand on the new grid right away. A change asked for during a fade waits for its end (only the latest is kept). While nothing changes the
   second line is multiplied by exactly 0: the sound is the one it always was */
const LINE_X = .04, EQP = [0, 1].map(up => Float32Array.from({length: 65}, (_, i) => { const u = i / 64, k = u * u * (3 - 2 * u) * Math.PI / 2; return up ? Math.sin(k) : i === 64 ? 0 : Math.cos(k) }));
/* (Build 78, Zac 12-25) long: a second pair of lines that long, fed the same all along, for a time the first pair cannot hold (DELAY's TIME x1.5 and x2 under 62 BPM).
   The first pair is the very one it was, so every time it can hold is heard sample for sample as before; the pair not heard is multiplied by exactly 0 */
function echoLine(ac, max, v, long) { const i = ac.createGain(), o = ac.createGain(), d = [0, 1].map(() => ac.createDelay(max)).concat(long ? [0, 1].map(() => ac.createDelay(long)) : []), g = d.map((n, k) => { const q = ac.createGain(); q.gain.value = k ? 0 : 1; n.delayTime.value = v; i.connect(n); n.connect(q); q.connect(o); return q });
  const L = {i, o, d, g, cur: 0, s: 0, e: 0, delayTime: {value: v},
    set(v, t) { const far = !!long && v > max - .1, w = far ? (L.cur > 1 ? L.cur : 2) : L.cur > 1 ? 0 : L.cur;   // (Build 78) far: only the long pair holds it
      if (t < .05) { for (const n of d) { n.delayTime.cancelScheduledValues(0); n.delayTime.value = v } L.delayTime.value = v; if (w !== L.cur) { for (const [q, x] of [[L.cur, 0], [w, 1]]) { g[q].gain.cancelScheduledValues(0); g[q].gain.value = x } L.cur = w } return }   // (the very start of a render: simply set)
      if (Math.abs(v - L.delayTime.value) < 1e-7) return; L.delayTime.value = v;
      if (t + .006 < L.s && (L.cur > 1) === far) { const p = d[L.cur].delayTime; p.cancelScheduledValues(L.s); p.setValueAtTime(v, L.s); return }   // its fade has not begun: only where it goes changes
      const s = Math.max(t, L.e), a = L.cur, b = far ? (a === 2 ? 3 : 2) : a === 0 ? 1 : 0; d[b].delayTime.setValueAtTime(v, s);
      /* the audio clock runs on while this is being asked (on a handheld in jumps of a whole buffer), and a fade asked for in the past begins at the clock's own
         "now": later than s. A next one planned 3 ms after s + 40 then stood inside it, and the browser refuses that with an error, which stopped a preset half-way
         through loading. So the end is counted from the clock as it reads AFTER the asking, plus a buffer; refused all the same: straight to the new line */
      try { g[a].gain.setValueCurveAtTime(EQP[0], s, LINE_X); g[b].gain.setValueCurveAtTime(EQP[1], s, LINE_X) } catch (e) { for (const [q, w] of [[a, 0], [b, 1]]) { const p = g[q].gain; p.cancelScheduledValues(0); p.setValueAtTime(w, ac.currentTime) } }
      L.cur = b; L.s = s; L.e = Math.max(s, ac.currentTime + .022) + LINE_X + .003 },
    /* (Build 83) EMPTIED (a browser's delay line cannot be told to forget): new lines take the old ones' places at the same time, their door in shut until `at`, when the last of the old sound has gone */
    fresh(at) { const t = ac.currentTime; if (L.till && t + .01 <= L.till) return; /* (emptied a moment ago, its door still shut: a second press needs no more, and lines are the heaviest thing here to make) */ L.till = at; for (let k = 0; k < d.length; k++) { const n = ac.createDelay(k > 1 ? long : max), q = g[k].gain, e = L.door[k] || i; n.delayTime.value = L.delayTime.value;
        const w = ac.createGain(); w.gain.setValueAtTime(0, 0); w.gain.setValueAtTime(1, at); try { e.disconnect(d[k]); d[k].disconnect() } catch (x) {} if (L.door[k]) { try { i.disconnect(L.door[k]) } catch (x) {} } i.connect(w); w.connect(n); n.connect(g[k]); L.door[k] = w; d[k] = n;
        q.cancelScheduledValues(0); q.setValueAtTime(k === L.cur ? 1 : 0, t) } L.s = L.e = 0 }, door: []};
  return L }
/* (Build 72) BITCRUSH's steps: a new number of bits swapped the curve under the sound (a tick at each one on the way up or down). Two crushers now, the new curve
   into the silent one, then a 12 ms crossfade; silent = the first press from 0, or the start of a render: put straight in */
function crushTo(s, c, silent) { if (s.swT && !silent) { s.next = c; return } if (silent) { clearTimeout(s.swT); s.swT = 0; s.next = null; s.ws[s.wi].curve = c; return }
  const t = s.wet.context.currentTime, a = s.wi, b = 1 - a; s.ws[b].curve = c; s.wi = b; for (const [k, v] of [[a, 0], [b, 1]]) { const p = s.wg[k].gain; p.cancelScheduledValues(t); p.setValueAtTime(1 - v, t + .003); p.linearRampToValueAtTime(v, t + .015) }
  s.swT = setTimeout(() => { s.swT = 0; const n = s.next; s.next = null; if (n) crushTo(s, n) }, 25) }
/* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") BITCRUSH'S DEPTH GLIDES: above level 50 (10 on the dial)
   its bits went down in half steps, so the sound moved once every 7 to 12 values and stood still between. Up there the depth is now continuous, 7 bits at 50 to 3 at 100: every value
   is a little more crushed than the one before. At 50 and below it is exactly as it was (half steps), where every preset sits */
const crushBits = (x, old) => !old && x > 0 ? Math.max(2.7, 10 - 7.3 * Math.pow(x <= .5 ? x * .2 : .1 + (x - .5) * 1.8, .34)) /* (Build 83) coarse enough to be heard from the first click */ : x <= .5 ? Math.round((16 - 13 * Math.pow(x, .55)) * 2) / 2 : 7 - 4 * (Math.pow(x, .55) - Math.pow(.5, .55)) / (1 - Math.pow(.5, .55));
const crushCurve = bits => { const q = Math.pow(2, bits - 1), MU = 255, L = Math.log(1 + MU); return curve(v => { const c = Math.sign(v) * Math.log(1 + MU * Math.min(1, Math.abs(v))) / L, r = Math.round(c * q) / q; return Math.sign(r) * (Math.pow(1 + MU, Math.abs(r)) - 1) / MU }, 16384) };
function curve(fn, n) { const c = new Float32Array(n || 2048); for (let i = 0; i < c.length; i++) { const x = i / (c.length - 1) * 2 - 1; c[i] = fn(x) } return c }

/* ── wave shapes: five frames per family, dark → bright. A sound's TONE dial picks the frame, so turning it
   re-shapes the wave itself (the wavetable idea), not just a filter. The browser band-limits them per pitch. ── */
function makeWaves(ac) {
  const mk = (N, amp) => { const re = new Float32Array(N + 1), im = new Float32Array(N + 1); for (let n = 1; n <= N; n++) im[n] = amp(n); return ac.createPeriodicWave(re, im) };
  const five = fn => [0, 1, 2, 3, 4].map(fn);
  return {
    saw: five(k => mk(10 + k * 9, n => Math.pow(n, -(1.9 - k * .22)))),                       // a soft, round saw → a full bright one
    sq:  five(k => mk(11 + k * 9, n => n % 2 ? Math.pow(n, -(1.8 - k * .2)) : 0)),            // hollow → buzzy square
    pulse: five(k => { const d = [.5, .38, .25, .18, .125][k]; return mk(40, n => Math.sin(n * Math.PI * d) / n) }),   // the arcade's own wave: a square narrowing to a thin, nasal pulse
    /* struck glass: the exact spectrum of one tone bending another (FM, 1 : 2), worked out once and kept as a wave, so every note
       gets that bell-like ring from a plain oscillator instead of paying for the bending sample by sample */
    glass: five(k => { const I = .8 + k * .55, N = 256, re = new Float32Array(25), im = new Float32Array(25);
      for (let h = 1; h < 25; h++) { let a = 0, b = 0; for (let i = 0; i < N; i++) { const th = i / N * Math.PI * 2, v = Math.sin(th + I * Math.sin(2 * th)); a += v * Math.cos(h * th); b += v * Math.sin(h * th) } re[h] = a * 2 / N; im[h] = b * 2 / N }
      return ac.createPeriodicWave(re, im) }),
  };
}

/* build() either finishes or leaves no trace: a browser missing one piece (say, stereo panners) gets a silent game, not half a sound engine */
Audio.prototype.build = function (offline) { this.rptRoll = null; this.offline = !!offline; this.rendering = false; try { this.wire(offline); if (!offline) { this.enableLimiter(); this.enableSynth() } else { const go = offline.startRendering.bind(offline); offline.startRendering = () => { this.flushSynth(); this.rptFlush(); return go() } } } catch (e) { try { if (!offline && this.ac && this.ac.close) this.ac.close() } catch (x) {} this.ac = null; this.voiceBus = null; this.dead = true; throw e } };   // (Build 72) rptFlush: a render's REPEAT windows are decided as it starts, every note known
/* A FRESH SOUND ENGINE (2.20, Zac 12-15: on his iPhone the sound stopped and the steps froze — "stuck ... even reset kept glitching"). Phones can
   hand back a sound system that says it is running while its clock stands still, and no tap wakes it. The cure is a new one: the old
   context is closed and everything is built again — the same effects at the same levels, the same tempo, the same decoded sounds. */
Audio.prototype.rebuild = function () { const wets = Object.assign({}, this.wets), bpm = this.bpm, sfx = this.sfx, sfxL = this.sfxLoading, intro = this.introBuf, old = this.ac;
  /* (Build 71) and every one of its audio-thread nodes is told to end for good, and worked once more so it can (silent: its output is shut at once), and their message ports closed, before the
     old system is closed: closed with them still running and listening, each kept the old system alive, and with it an audio thread of its own — on the Mangmi one more
     thread after every rebuild, never ended (they stood idle). The old graph is let go a moment later (Build 67 audit: its audio-thread nodes would
     otherwise hold every node after them for good) */
  const wk = this.wk || [], dest = this.dest;
  if (old && dest) { try { const p = dest.gain; p.cancelScheduledValues(0); p.setValueAtTime(0, old.currentTime); p.value = 0 } catch (e) {} }
  for (const n of wk) { try { n.port.postMessage({cmd: 'close'}); if (dest) n.connect(dest) } catch (e) {} }
  setTimeout(() => { for (const n of wk) { try { n.disconnect(); n.port.onmessage = null; n.port.close() } catch (e) {} } try { if (old && old.close) old.close().catch(() => {}) } catch (e) {} }, 150);   // (a port left listening holds its node, and its whole system, for good)
  this.ac = null; this.limOn = false; this.synthOn = false; this.synthNodes = {}; this.synthPend = {}; this.plan = null; this.gap = undefined; this.dead = false; this.refused = 0;
  this.echoHp = this.duckMode = undefined; this.glueNode = null;   // (Build 67 audit) a new graph starts from its defaults: the next note sets the bass's echo cut and duck again, and the path delay is counted afresh
  for (const id in this.wets) this.wets[id] = 0;
  try { this.build() } catch (e) { Object.assign(this.wets, wets); this.dead = false; this.refused = performance.now(); throw e }   // (Build 67 audit) a refused sound system keeps every level and is asked for again on a later press (see unlock)
  this.sfx = sfx; this.sfxLoading = sfxL; this.introBuf = intro; this.setTempo(bpm); for (const id in wets) if (wets[id]) this.setWet(id, wets[id]); this.fxAll();   // (every level that is not zero: the FILTER's low-pass half is below zero, and used to be dropped here)
  return this.ac };
Audio.prototype.wire = function (offline) { this.lv = {}; this.dl = {}; this.held = {}; this.plans = [];   // offline: an OfflineAudioContext, for measuring in tests
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback' } catch (e) {}   // iPhone: play even with the silent switch on
  // 'balanced': measured on the Nova — 'interactive' = a 4 ms buffer (crackles), 'playback' = 232 ms delay (laggy), 'balanced' = 20 ms buffer, 48 ms total
  const ac = this.ac = offline || new (window.AudioContext || window.webkitAudioContext)({latencyHint: this.latency || 'balanced'});   // (Build 68) a device whose sound has broken up is given a longer output buffer (see the runaway watch in js/main.js): more delay, the same sound
  this.voices = []; this.fx = {}; this.last = [null, null, null]; this.lastH = [[], [], []]; this.wk = []; this.nH = []; this.rptJobs = [];   // (Build 72) nH: when the notes handed over sound, for REPEAT (rptQuiet)   // (Build 67 audit) wk: every audio-thread node of this graph, so a rebuild can let go of them
  const g = v => { const n = ac.createGain(); n.gain.value = v; return n };
  this.W = makeWaves(ac);
  if (!offline) metalReady();   // (Build 83) the hats' metal, drawn once
  { const n = ac.sampleRate, b = ac.createBuffer(1, n, n), d = b.getChannelData(0); let seed = 22222;   // one second of noise, shared by every pluck
    for (let i = 0; i < n; i++) { seed = (seed * 16807) % 2147483647; d[i] = seed / 1073741823.5 - 1 } this.noise = b; if (!offline) takesReady(b, ac.sampleRate) /* (Build 83) */ }
  { const n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let seed = 777; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;   // two seconds of vinyl dust (FIREFLIES): a few soft clicks a second
    for (let i = 0; i < n; i++) if (r() < 9 / ac.sampleRate) { const a = (r() * .8 + .2) * (r() < .5 ? -1 : 1); for (let k = 0; k < 24 && i + k < n; k++) d[i + k] += a * Math.exp(-k / 4) * (k % 2 ? -1 : 1) } this.dust = b }
  this.voiceBus = g(1); this.sink = g(1);   // (Build 68) sink: a dead end for parked processors (parkNode) — connected to nothing, never worked
  /* the pads' own width: two short, slowly drifting echoes far left and right. One fixed, tiny cost for the whole engine
     instead of a stack of extra oscillators on every note. */
  /* WIDTH (2.26, from the study of Zac's Serum + OP-XY references: those patches sit 0–12 dB of SIDE under their middle — ours sat dead
     centre). Each engine has an ensemble: two short echoes that drift slowly, far left and far right, like a classic chorus unit. How much
     of it each sound gets is set per sound (WIDTH). The bass's ensemble only hears above 240 Hz, so its low end stays solid in the middle. */
  const ensemble = (bus, hp, rate) => { const wide = g(0), lfo = ac.createOscillator(); lfo.frequency.value = rate; lfo.start(); let src = bus;
    if (hp) { const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp; f.Q.value = .6; bus.connect(f); src = f }
    const olds = []; [[.011, -.85, .0016], [.017, .85, -.0016]].forEach(([t, pan, dep]) => { const d = ac.createDelay(.05), p = ac.createStereoPanner(), m = g(dep);
      d.delayTime.value = t; p.pan.value = pan; lfo.connect(m); m.connect(d.delayTime); src.connect(d); d.connect(p); p.connect(wide); olds.push(p) });
    wide.src = src; wide.olds = olds; return wide };
  this.bassBus = g(1); this.bedsBus = g(1); this.leadBus = g(1);
  this.wide = [ensemble(this.bassBus, 240, .23), ensemble(this.bedsBus, 180, .31), ensemble(this.leadBus, 180, .43)]; this.wide[1].gain.value = .26;
  /* (Build 66) THE SOUND PAGE'S WIDTH: each engine's notes and its ensemble meet, then pass a mid/side stage — L' = a·L + b·R, R' = b·L + a·R with
     a = (1 + w) / 2, b = (1 − w) / 2: w = 0 folds the engine to the middle (true mono), 1 leaves it as designed, 2 doubles its sides */
  /* (Build 82, Zac 12-27: "if I have the bass on, that should be immune to like ghost effects") THE CLEAN BASS: the bass held under PADS or LEAD goes round the four effect racks and joins the arp after them, just before
     ECHO THROW, WASH, FREEZE and TAPE STOP, so those take the whole song. full: the way every sound goes (the BASS engine itself, and a song kept before) · mid: in after DRIVE and FILTER, while FILTER, SWIRL, GATE
     or REPEAT is played by hand (bassMix) · clean: after the racks. Until a clean bass first sounds the two new ways are not even wired */
  /* (Build 88, Zac 12-31: "all of the punch-in effects should not affect the added base layer ... What should also affect base is the swirl knob") the clean bass now joins the song after the last punch, TAPE STOP, so no punch
     and no effect held on a button reaches it; SWIRL alone takes it, through three filters of its own that follow the stick as the arp's do (pk.swirl.bass). The way in between (mid) is gone */
  const bw = this.bw = {out: g(1), full: g(1), duck: g(1), clean: g(0), way: 'full', wired: false}; this.bDry = false; bw.tail = g(1); bw.out.connect(bw.tail); bw.tail.connect(bw.full); bw.full.connect(this.voiceBus);   // (Build 83) tail: where the bass's own effects come out (bassFx)
 
  this.ms = [this.bassBus, this.bedsBus, this.leadBus].map((b, e) => { const sum = g(1), sp = ac.createChannelSplitter(2), mg = ac.createChannelMerger(2), k = [g(1), g(0), g(0), g(1)]; sum.channelCount = 2; sum.channelCountMode = 'explicit'; sum.channelInterpretation = 'speakers';   // (a mono source is spread to both sides, never lost on the right)
   
    b.connect(sum); this.wide[e].connect(sum); sum.connect(sp); sp.connect(k[0], 0); sp.connect(k[1], 1); sp.connect(k[2], 0); sp.connect(k[3], 1);
    k[0].connect(mg, 0, 0); k[1].connect(mg, 0, 0); k[2].connect(mg, 0, 1); k[3].connect(mg, 0, 1); mg.connect(e ? this.voiceBus : bw.out); return {k, w: 1, sum, mg, sp: null} });
  /* five fixed seats from left to right for each of the two stereo engines: a note just plugs into its seat, so placing it costs nothing */
  const seats = dest => [-.6, -.3, 0, .3, .6].map(p => { const n = ac.createStereoPanner(); n.pan.value = p; n.connect(dest); return n });
  this.seats = [null, seats(this.bedsBus), seats(this.leadBus)];
  // ── an effect slot = dry + wet paths summed; wet path built per effect ──
  const slot = (wetIn, wetOut, opts) => {
    const inp = g(1), out = g(1), dry = g(1), wet = g(0), fed = !!(opts && opts.fed);
    inp.connect(dry); dry.connect(out); wetOut.connect(wet); if (fed) wet.connect(out);   // the wet branch is only fed while the effect is on (see route) · (Build 71) and only reaches the output then: an effect that is off is not worked at all
    return Object.assign({inp, out, dry, wet, wetIn, wetOut, on: false, off: 0, hooked: fed, drain: .1}, opts || {});
  };
  const fx = this.fx;
  // DRIVE
  { const ws = ac.createWaveShaper(); ws.curve = curve(x => Math.tanh(x * 6) * .8); ws.oversample = '2x';
    const pre = g(1), post = g(.7); pre.connect(ws); ws.connect(post); fx.dist = slot(pre, post, {pre}); }
  { const c0 = curve(x => Math.round(x * 6) / 6, 4096), wg = [g(1), g(0)], ws = wg.map(q => { const n = ac.createWaveShaper(); n.curve = c0; n.connect(q); return n });
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000; wg.forEach(q => q.connect(lp));
    /* (Build 72, Zac 12-21: "I'm not necessarily hearing the changes") DRIVE's TONE also tilts the sound on its way INTO the crusher (a shelf at 1.5 kHz, up to
       ±9 dB): brighter, more of the top is ground up; darker, the grit sits in the body. Its corner after the crusher only went past hearing above 5 (9 and 10
       came out the same). At 5 the shelf is flat */
    const tl = ac.createBiquadFilter(); tl.type = 'highshelf'; tl.frequency.value = 1500; tl.gain.value = 0; ws.forEach(n => tl.connect(n)); fx.crush = slot(tl, lp, {ws, wg, wi: 0, lp, tl, bits: 0}); }
  { const ws = ac.createWaveShaper(); ws.curve = curve(x => Math.sin(x * Math.PI * 2.4) * .75); ws.oversample = '2x';
    const pre = g(1); pre.connect(ws); fx.fold = slot(pre, ws, {pre}); }
  // FILTER: one centre-zero DJ filter — a low pass and a high pass in series, only one of them ever closing (wet < 0 = low pass, > 0 = high pass)
  { const lp = ac.createBiquadFilter(), hp = ac.createBiquadFilter(); lp.type = 'lowpass'; hp.type = 'highpass'; lp.Q.value = 3; hp.Q.value = 3; lp.frequency.value = 20000; hp.frequency.value = 20;
    lp.connect(hp); fx.djf = slot(lp, hp, {lp, hp, hold: .15}); }   // (hold: kept in the graph a little longer when switched off, see setWet)
  /* FLANGER (2.41.1): the sound plus a copy of itself a few milliseconds late, the delay sweeping up and back once a bar (in time, a triangle) — the
     two combine into a comb of notches that glide through the sound, the classic jet. Turned up: a deeper sweep and more of the copy fed back
     into itself, so the notches sharpen and the jet sings. It sits beside the FILTER and the WAH, so a SWIRL can blend all three. */
  { const inp = g(0), dl = ac.createDelay(.03), fb = g(0), lfo = ac.createOscillator(), dep = g(0);   // (Build 67 audit) inp is its door in, ramped by route like the echoes' send: switched on, the copy fades in from silence instead of starting mid-wave (a tick)
    lfo.type = 'triangle'; lfo.frequency.value = this.bpm / 240; dl.delayTime.value = .0042; lfo.connect(dep); dep.connect(dl.delayTime); lfo.start();
    inp.connect(dl); dl.connect(fb); fx.flang = slot(inp, dl, {dl, fb, dep, lfo, loop: fb, loopTo: dl, send: inp}); fx.flang.tail = () => .12 }   // (its feedback loop is closed only while it is on, see route)
  { const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 7; f.frequency.value = 900;
    const lfo = ac.createOscillator(), dep = g(700); lfo.frequency.value = this.bpm / 60 / 2; lfo.connect(dep); dep.connect(f.frequency); lfo.start();
    const up = g(2.2); f.connect(up); fx.wah = slot(f, up, {f, lfo}); }
  // MOTION
  { const inp = g(1); let prev = inp; const lfo = ac.createOscillator(), dep = g(900); lfo.frequency.value = this.bpm / 60 / 8; lfo.connect(dep); lfo.start();
    for (let i = 0; i < 8; i++) { const ap = ac.createBiquadFilter(); ap.type = 'allpass'; ap.frequency.value = 500 + i * 220; ap.Q.value = .7; dep.connect(ap.frequency); prev.connect(ap); prev = ap }
    // the feedback loop goes through a one-block delay: every browser requires a delay inside a loop (without it some play the phaser silent)
    const fb = g(.35), loop = ac.createDelay(.05); loop.delayTime.value = 128 / ac.sampleRate; prev.connect(fb); fb.connect(loop); fx.phase = slot(inp, prev, {lfo, loop, loopTo: inp}); }   // the loop is closed only while the phaser is on (see route): a loop left closed keeps the processor busy for ever
  /* REPEAT (beat repeat): a delay line that always holds the last moments of what you hear. At the end of each bar the door in front of it shuts
     and its feedback opens, so that last slice goes round and round in time — a stutter — until the bar line, when everything opens again.
     The windows are planned bar by bar by repeat() below. The loop is only closed while the effect is on (see route). */
  { const gate = g(1), dl = ac.createDelay(2), fbk = g(0); gate.connect(dl); dl.connect(fbk); const tap = ac.createDelay(.02); tap.delayTime.value = LOOP_EXTRA / ac.sampleRate; dl.connect(tap); fx.rpt = slot(gate, tap, {gate, dl, tap, fbk, loop: fbk, loopTo: dl, fed: true}); fx.rpt.inp.connect(gate); }   /* (Build 72) tap: the line is set LOOP_EXTRA short so that its loop goes round in time; heard through as much again, the stutter is on the grid too (it came 2.7 ms early) */   // (Build 67 audit) the line is fed all the time (fed: route never cuts it off), so a stutter asked for from 0 repeats the slice just heard, not a silence; only its loop opens and closes
  { const vca = g(1); fx.trem = slot(vca, vca, {vca}); }   // the chop is drawn on the gain bar by bar (trem below), always on the beat
  // SPACE
  /* THE ECHOES, rebuilt (Build 53, Zac 12-16: "PNG is better than DLY but we gotta make them better - start from scratch ... quarter and half note
     repeats"): PING PONG = QUARTER NOTES bouncing hard left and right · DELAY = HALF NOTES in the middle, a little wide. Whole beats land in time on
     every groove — straight, swung, triplet, odd. Each repeat goes round a warm loop: the lows thin (250 Hz), the highs darken, a soft saturation
     rounds the peaks — so the echoes sit behind the arp and fade like a real machine, with no wobble in their timing. And they DUCK: while you play
     they step back (up to 6 dB) and they bloom in the gaps, so a busy arp never turns to mush. (Built from the browser's own nodes: sample-exact,
     and the same in an EXPORT.) */
  const SOFT = new Float32Array(2049).map((_, i) => Math.tanh(1.4 * (i / 1024 - 1)) / 1.4), ABS = new Float32Array([1, 0, 1]), DUCK = new Float32Array(1025).map((_, i) => -.5 * Math.tanh(8 * Math.max(0, i / 512 - 1))),
    DUCK_MONO = new Float32Array(1025).map((_, i) => -.96 * Math.tanh(14 * Math.max(0, i / 512 - 1)));   // (Build 64, Zac 12-18 on LOW TIDE DUB: "it says mono, but ... when I hear multiple octaves hit at the same time, it is mud") a mono bass: the echoes all but vanish while a note sounds and bloom in the gaps — one note at a time, the echo answering between
  const warm = hz => { const hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), sh = ac.createWaveShaper(); hp.type = 'highpass'; hp.frequency.value = 250; hp.Q.value = .5; lp.type = 'lowpass'; lp.frequency.value = hz; lp.Q.value = .5; sh.curve = SOFT; hp.connect(lp); lp.connect(sh); return {i: hp, o: sh, lp} };
  const duck = () => { const ab = ac.createWaveShaper(), env = ac.createBiquadFilter(), dk = ac.createWaveShaper(), gn = g(1); ab.curve = ABS; env.type = 'lowpass'; env.frequency.value = 6; env.Q.value = .5; dk.curve = DUCK; ab.connect(env); env.connect(dk); dk.connect(gn.gain); return {key: ab, gn, dk} };   // the dry sound's level, smoothed, pulls the echoes' gain down
  { const inp = g(1), d = echoLine(ac, 4, this.step() * 8, 6.1 /* (Build 78) room for a half note times TIME's 2 at 40 BPM, 6 s */), w = warm(3400), fb = g(.45), du = duck(), wide = ac.createDelay(.05), pl = ac.createStereoPanner(), pr = ac.createStereoPanner(), out = g(1);
    inp.connect(d.i); d.o.connect(w.i); w.o.connect(fb); if (offline) fb.connect(d.i);
    w.o.connect(du.gn); du.gn.connect(pl); du.gn.connect(wide); wide.delayTime.value = .011; wide.connect(pr); pl.pan.value = -.35; pr.pan.value = .35; pl.connect(out); pr.connect(out);
    fx.delay = slot(inp, out, {d, fb, du, close: offline ? null : () => fb.connect(d.i)}); fx.delay.inp.connect(du.key) }   // (Build 68) close: live, the echo's loop is closed the first time it is switched on (route) — until then it held only silence, going round and round
  { const inp = g(1), out = g(1), dl = echoLine(ac, 4, this.step() * 4), dr = echoLine(ac, 4, this.step() * 4), wl = warm(4200), wr = warm(4200), fl = g(.55), fr = g(.55), du = duck(), pl = ac.createStereoPanner(), pr = ac.createStereoPanner();
    pl.pan.value = -1; pr.pan.value = -1; const lr = ac.createChannelMerger(2); lr.channelInterpretation = 'discrete';
    /* (Build 77) each line is summed to one channel and the two are laid side by side (left line left, right line right: the same sound). Both used to meet in one
       node, and the browser works what meets in one node in no fixed order: whichever side it reached first decided which of the loop's two lines pays the one block
       (128 samples) that every loop costs, so PING PONG came out in one of two versions, the right side 2.7 ms apart, from one build of the graph to the next, and two
       EXPORTs of one preset were two files. Side by side the left is always worked first: the right line pays, the version every rated preset was heard in */
    inp.connect(dl.i); dl.o.connect(wl.i); wl.o.connect(fl); fl.connect(dr.i); dr.o.connect(wr.i); wr.o.connect(fr); if (offline) fr.connect(dl.i);   // left on the beat after, right on the next, left again…
    wl.o.connect(pl); wr.o.connect(pr); pl.connect(lr, 0, 0); pr.connect(lr, 0, 1); lr.connect(du.gn); du.gn.connect(out);
    fx.ping = slot(inp, out, {dl, dr, fl, fr, du, close: offline ? null : () => fr.connect(dl.i)}); fx.ping.inp.connect(du.key); fx.duckCurves = [DUCK, DUCK_MONO] }
  /* the reverb: a hall drawn by hand — a few early reflections, then a tail that grows darker as it fades (highs die first,
     as they do in a real room), different in each ear so it sits wide */
  { const conv = ac.createConvolver(), sr = ac.sampleRate, len = Math.floor(sr * 2.4), ir = ac.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) { const dd = ir.getChannelData(c); let seed = 7919 + c * 104729, lp = 0;
      const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1 };
      for (let i = 0; i < len; i++) { const t = i / len, k = .08 + .82 * Math.pow(1 - t, 2.2);   // the one-pole lowpass closes as the tail decays
        lp += (rnd() - lp) * k; dd[i] = lp * Math.pow(1 - t, 3.2) * (i < sr * .012 ? i / (sr * .012) : 1) * (1.6 - .6 * k) }
      for (const [ms, a] of c ? [[19, .5], [31, -.38], [47, .3], [71, -.2]] : [[17, .5], [29, -.4], [43, .3], [67, -.22]]) dd[Math.floor(sr * ms / 1000)] += a }
    conv.buffer = ir; const out = g(1.4); conv.connect(out); fx.verb = slot(conv, out); }
  // a clean low end: delay, ping-pong and reverb hear nothing below ~150 Hz, so the bass never turns to mud
  for (const id of ['delay', 'ping', 'verb']) { const sl = fx[id], hp = ac.createBiquadFilter(), send = g(0); hp.type = 'highpass'; hp.frequency.value = 150; hp.Q.value = .6; hp.connect(sl.wetIn); send.connect(hp); sl.wetIn = send; sl.send = send; sl.hp = hp }
  /* THE TAILS (Zac 12-16 "sound effects tail could be better"): switching an echo or the reverb off shuts only the door INTO it; what is already
     in it rings out at the level it had, then the return closes. How long each one rings (to about -60 dB): */
  fx.delay.tail = () => Math.min(8, fx.delay.d.delayTime.value * 10);
  fx.ping.tail = () => Math.min(8, fx.ping.dl.delayTime.value * 12);
  fx.verb.tail = () => fx.verb.node ? Math.min(12, fx.verb.node.parameters.get('size').value * 1.1) : 2.5;   // (2.30) the hall rings as long as its size (RT60) · (Build 72) up to 12 s, as SIZE now reaches past 8 (js/synth.js, ArpVerb)
  fx.delay.drain = 4.05; fx.ping.drain = 8.05;   // (Build 71) how long an echo that is off keeps being worked, so its lines are empty when it next comes on (its two lines in a row, for PING PONG)
  // (Build 69) the punch-in stages: a plain path at exactly 1, and an effect path joined only while its button punches in
  /* (Build 71, Zac 12-20 on the Mangmi: "glitched and failed" under a mash of punch-ins) its return reaches the output only while it is joined: left
     hooked up, every idle effect path (FREEZE's lines, ECHO THROW's two voices, the hall…) was pulled through, silence and all, on every block — on
     the Mangmi that idle graph was a third of the audio thread's time. Unhooked, the browser does not touch it */
  const pk = this.pk = {}, stage = (head, tail, more) => { const inp = g(1), out = g(1), dry = g(1), wet = g(0); inp.connect(dry); dry.connect(out); tail.connect(wet); return Object.assign({inp, out, dry, wet, head, joined: false, hooked: false, drain: .05}, more) };
  { const send = g(0), hp = ac.createBiquadFilter(), sum = g(1); hp.type = 'highpass'; hp.frequency.value = 220; hp.Q.value = -3; send.connect(hp);   // ECHO THROW: left, right, left · (Build 71) two voices: a new time goes to the other one, so the echoes already ringing keep their own time and pitch
    const vs = [0, 1].map(() => { const sv = g(0), dl = ac.createDelay(2), dr = ac.createDelay(2), wl = ac.createBiquadFilter(), wr = ac.createBiquadFilter(), fl = g(PK_FB), fr = g(PK_FB), pl = ac.createStereoPanner(), pr = ac.createStereoPanner(), gl = g(1), gr = g(1), tap = ac.createDelay(.02); tap.delayTime.value = LOOP_EXTRA / ac.sampleRate;   // (Build 72) tap: the right line is set LOOP_EXTRA short so that the echoes go round in time (each trip came 2.7 ms later than the one before: 14 ms by the fifth), and heard through as much again · gl, gr: a door after each line, shut while a line still holds echoes of its old time
      for (const w of [wl, wr]) { w.type = 'lowpass'; w.frequency.value = 3200; w.Q.value = -3 } pl.pan.value = -.7; pr.pan.value = .7;
      hp.connect(sv); sv.connect(dl); dl.connect(gl); gl.connect(wl); wl.connect(pl); wl.connect(fl); fl.connect(dr); dr.connect(gr); gr.connect(wr); wr.connect(tap); tap.connect(pr); wr.connect(fr); pl.connect(sum); pr.connect(sum); return {sv, dl, dr, gl, gr, D: 0, wl, wr, fl, fr, pl, pr, tap, quiet: 0} });
    pk.echo = stage(send, sum, {send, vs, av: 0, loop: vs.map(v => v.fr), loopTo: vs.map(v => v.dl), drain: 2.05}) }
  { const bq = ty => { const f = ac.createBiquadFilter(); f.type = ty; f.Q.value = -3; return f }, hp = bq('highpass'), lp = bq('lowpass'), probe = [bq('highpass'), bq('lowpass')]; hp.frequency.value = 20; lp.frequency.value = Math.min(20000, ac.sampleRate * .45); hp.connect(lp); pk.filter = stage(hp, lp, {hp, lp, probe}) }   // (Build 70) FILTER, after the FILTER rack: a high pass and a low pass the stick roams (probe: the same two, never connected, to weigh its loudness)
  { const vca = g(GATE_MEAN), dg = g(1), hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 20; hp.Q.value = -3; vca.connect(hp); dg.connect(vca.gain); pk.gate = stage(vca, hp, {vca, dg, hp}) }   // GATE, after MOTION: the sound chopped on the grid (its beat drawn by an oscillator started on a step) · (Build 71) dg: how deep it chops · hp: how thin
  { const bq = ty => { const f = ac.createBiquadFilter(); f.type = ty; return f }, hp = bq('highpass'), lp = bq('lowpass'), pf = bq('peaking'), probe = [bq('highpass'), bq('lowpass'), bq('peaking')];   // SWIRL, after FILTER (probe: the same three, never connected, to weigh its loudness)
    hp.connect(lp); lp.connect(pf); pk.swirl = stage(hp, pf, {f: [hp, lp, pf], probe});
    { const h2 = bq('highpass'), l2 = bq('lowpass'), p2 = bq('peaking'); h2.connect(l2); l2.connect(p2); pk.swirl.bass = stage(h2, p2, {f: [h2, l2, p2]}) }   // (Build 88) the clean bass's own SWIRL: joined to nothing until a clean bass first sounds (bassMix)
    this.swirlTo(0, 0, true) }
  { const send = g(0), hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), pre = ac.createDelay(1.6), conv = ac.createConvolver(), sum = g(1); hp.type = 'highpass'; hp.frequency.value = 250; hp.Q.value = -3; lp.type = 'lowpass'; lp.frequency.value = Math.min(20000, ac.sampleRate * .45); lp.Q.value = -3; pre.delayTime.value = 0;
    conv.channelCount = 1; conv.channelCountMode = 'explicit'; const wide = ac.createDelay(.1), ears = ac.createChannelMerger(2); wide.delayTime.value = WASH_WIDE;   // (Build 71) the hall worked once: as it is in one ear, turned and later in the other (see washRoom)
    let turn = conv; for (const f of [270, 430, 690, 1100, 1800, 2900]) { const ap = ac.createBiquadFilter(); ap.type = 'allpass'; ap.frequency.value = f; ap.Q.value = 2.5; turn.connect(ap); turn = ap }   // (measured on a render: the two ears about as unalike as the two halls were, the level and the colour of each within a decibel)
    send.connect(hp); hp.connect(lp); lp.connect(pre); const pg = g(1); pre.connect(pg); pg.connect(conv); conv.connect(ears, 0, 0); turn.connect(wide); wide.connect(ears, 0, 1); ears.connect(sum); pk.wash = stage(send, sum, {send, conv, hp, lp, pre, pg, wide, drain: .1}) }   // WASH: a long hall (its room is drawn the first time it is needed) · (Build 70) its send's tone and a pre-delay, for the stick
  { const lp = ac.createBiquadFilter(), hp = ac.createBiquadFilter(); lp.type = 'lowpass'; hp.type = 'highpass'; lp.frequency.value = Math.min(20000, ac.sampleRate * .45); hp.frequency.value = 20; lp.Q.value = hp.Q.value = -3; lp.connect(hp); pk.rtone = stage(lp, hp, {lp, hp}) }   // (Build 71) REPEAT's tone, after its second loop: the stick darkens or thins the stutter
  { const gate = g(1), dl = ac.createDelay(2), fbk = g(0); const tap = ac.createDelay(.02); tap.delayTime.value = LOOP_EXTRA / ac.sampleRate; dl.delayTime.value = .5; gate.connect(dl); dl.connect(fbk); dl.connect(tap); pk.sub = stage(gate, tap, {gate, dl, tap, fbk, loop: fbk, loopTo: dl, drain: 2.05}) }   // (Build 70) REPEAT's second loop, after MOTION: a piece of the stutter going round, looped shorter (the stick's subdivisions) · (it rests at half a second: a line set to 0 keeps no past to loop)
  { const fin = g(0), sum = g(FR_OUT), hp = ac.createBiquadFilter(), dls = [], lps = [], fbs = [], mix = []; hp.type = 'highpass'; hp.frequency.value = 20; hp.Q.value = -3; sum.connect(hp);   // (Build 71) FREEZE, after the hall: four lines that feed one another (a Householder mix), so what goes in rings on as a cloud — held, it holds
    FR_T.forEach(d => { const dl = ac.createDelay(.25), lp = ac.createBiquadFilter(), fb = g(FR_FB); dl.delayTime.value = d; lp.type = 'lowpass'; lp.frequency.value = FR_LP; lp.Q.value = -3; fin.connect(dl); dl.connect(lp); lp.connect(sum); lp.connect(fb); dls.push(dl); lps.push(lp); fbs.push(fb) });
    const hh = g(-2 / FR_T.length); fbs.forEach((fb, i) => { fb.connect(hh); mix.push([fb, dls[i]]) }); dls.forEach(dl => mix.push([hh, dl]));   // (Build 71) the Householder mix, I - 2/N: each line takes its own feedback and -2/N of all four, summed once (one gain in place of sixteen)
    pk.freeze = stage(fin, hp, {fin, sum, hp, dls, lps, fbs, hh, loop: mix.map(x => x[0]), loopTo: mix.map(x => x[1]), drain: .25}) }
  { const dl = ac.createDelay(TAPE_MAX), amp = g(1); dl.delayTime.value = 0; dl.connect(amp); pk.tape = stage(dl, amp, {dl, amp}) }   // (Build 70) TAPE STOP, last: the sound read ever later, so it slows to a stop
  /* (Build 76) the new effects' places in the chain. DRIVE, FILTER, MOTION and STUTTER take the whole sound (their processors pass it untouched at 0); the echoes and
     the halls add to it, and ring out by themselves when they are turned down */
  for (const u of PLUS_ALL) fx[u + '+'] = slot(g(1), g(1), PLUS_SEND[u] ? {tail: () => plusTail(this, u), rings: true} : {hold: u === 'flt' ? .5 : .3});   // (Build 77) the echoes' and halls' place is kept as long as their dials say (it was 6 and 9 s)
  this.pkS = {};
  // chain the racks in order; inside a rack its three effects run in series
  let node = this.voiceBus;
  CHAIN.forEach(r => { RACKS[r].wire.forEach(id => { node.connect(fx[id].inp); node = fx[id].out }); for (const f of PK_AT[r]) { node.connect(pk[f].inp); node = pk[f].out } });   // (Build 69) each rack's punches right after it
  this.chainOut = node;
  const glue = ac.createDynamicsCompressor(); glue.threshold.value = -18; glue.ratio.value = 2.5; glue.attack.value = .01; glue.release.value = .18;
  // a true limiter (no soft knee): it holds the peaks itself, so the clipper after it is only a safety net that normal playing never reaches
  const lim = ac.createDynamicsCompressor(); lim.threshold.value = -3; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = .001; lim.release.value = .08;
  const clip = ac.createWaveShaper(); clip.curve = curve(x => Math.abs(x) < .7 ? x : Math.sign(x) * (.7 + .28 * Math.tanh((Math.abs(x) - .7) / .28)), 4096);   // no oversampling: with the limiter in front it almost never bends anything, and oversampling would cost on every sample
  const post = g(Math.pow(10, -1.71 / 20));   // the browser's limiter adds 1.71 dB of make-up gain at these settings: taken back out, so every level sits exactly where it was tuned.
  /* LOUDNESS: the +4 dB lift comes from the look-ahead limiter (enableLimiter, 2.6); this browser limiter is the stage it replaces, kept for devices without worklets. */
  this.dest = ac.createGain(); this.dest.connect(ac.destination);   // (Build 59) THE LAST VOLUME: every sound leaves through it, so a hidden or closed page fades out instead of being cut
  this.master = g(MASTER * Math.pow(10, ((this.levelDb || 0) + (this.hidDb || 0)) / 20)); this.glue = glue; node.connect(glue); glue.connect(this.master); this.cutG = g(1); this.master.connect(this.cutG); this.cutG.connect(lim); lim.connect(post); post.connect(clip); clip.connect(this.dest);   // (Build 60) master × LEVEL: the preset's own volume
  this.analyser = ac.createAnalyser(); this.analyser.fftSize = 1024; clip.connect(this.analyser);
  this.tail = {lim, clip};   // (enableLimiter swaps this stage for the look-ahead limiter)
  /* THE DRUM BUS (2.23, Zac 12-15: "4 knobs underneath to twist ... FILTER. DISTORTION ... the master compression I hear in the OP-XY for drums
     ... a beat repeater ... stutters, glitches"). The drums skip the instrument's racks and get their own short chain:
     FILTER (centre-zero: − low pass, + high pass) → DRIVE (saturation, level-matched) → SMASH (parallel compression: a copy of the drums slammed
     hard — slow enough to keep the stick's front edge, quick to let go so it pumps — and blended under the clean drums) → REPEAT (stutters,
     fills and glitches on the drums' own sixteenths, planned bar by bar) → the glue compressor. */
  { const D = this.dk = {}; this.drumBus = g(1);
    D.lp = ac.createBiquadFilter(); D.hp = ac.createBiquadFilter(); D.lp.type = 'lowpass'; D.hp.type = 'highpass'; D.lp.frequency.value = 20000; D.hp.frequency.value = 20; D.lp.Q.value = 1.6; D.hp.Q.value = 1.6;
    D.dry = g(1); D.pre = g(1); D.ws = ac.createWaveShaper(); D.ws.curve = curve(v => Math.tanh(v * 1.6) / Math.tanh(1.6)); D.ws.oversample = '4x'; D.wTone = ac.createBiquadFilter(); D.wTone.type = 'lowpass'; D.wTone.frequency.value = 7000; D.wTone.Q.value = .5; D.wet = g(0); D.sum = g(1);
    D.sub = ac.createBiquadFilter(); D.sub.type = 'highpass'; D.sub.frequency.value = 38; D.sub.Q.value = .6; D.deep = ac.createBiquadFilter(); D.deep.type = 'lowshelf'; D.deep.frequency.value = 85; D.deep.gain.value = 2; D.silk = ac.createBiquadFilter(); D.silk.type = 'highshelf'; D.silk.frequency.value = 9000; D.silk.gain.value = -2.5;   // every kit: deep and smooth (Zac 12-15)   // (2.25.1) the rumble under the kick goes; the kick's body (50–60 Hz) stays
    D.cDry = g(1); D.comp = ac.createDynamicsCompressor(); D.comp.threshold.value = -42; D.comp.knee.value = 4; D.comp.ratio.value = 20; D.comp.attack.value = .012; D.comp.release.value = .07;
    D.cMake = g(Math.pow(10, 12 / 20)); D.cWet = g(0); D.cSum = g(1);
    D.gate = g(1); D.dl = ac.createDelay(2); D.dl.delayTime.value = .5; /* (Build 88) it rests at half a second, as REPEAT's second loop does: the stick's stutter turns round what was just heard, so the line must hold it */ D.fbk = g(0); D.rWet = g(0); D.rDry = g(1); D.out = g(1);
    D.pad = ac.createDelay(.1); this.drumBus.connect(D.pad); D.pad.connect(D.sub); D.sub.connect(D.deep); D.deep.connect(D.silk); D.silk.connect(D.lp); D.lp.connect(D.hp); D.dDl = ac.createDelay(.1); D.cDl = ac.createDelay(.1); D.hp.connect(D.dDl); D.dDl.connect(D.dry); D.hp.connect(D.pre); D.pre.connect(D.ws); D.ws.connect(D.wTone); D.wTone.connect(D.wet); D.dry.connect(D.sum); D.wet.connect(D.sum);
    D.sum.connect(D.cDl); D.cDl.connect(D.cDry); D.sum.connect(D.comp); D.comp.connect(D.cMake); D.cMake.connect(D.cWet); D.cDry.connect(D.cSum); D.cWet.connect(D.cSum);
    { const sr = ac.sampleRate, lag = L => { const pad = (128 - (L[0] + L[1]) % 128) % 128; D.dDl.delayTime.value = L[0] / sr; D.cDl.delayTime.value = L[1] / sr; D.pad.delayTime.value = pad / sr; this.dLag = (L[0] + L[1] + pad) / sr };   // (Build 67 audit) the clean legs wait for DRIVE's and SMASH's copies (see LAG); pad rounds the whole wait up to full render blocks (128 samples), so a hit struck early starts at the same place in its block as before and is the same hit; dLag: the whole wait, taken off every drum's time
      lag(LAG[sr] || lagGuess(sr)); if (!LAG[sr]) probeLag(sr).then(L => { if (!offline && this.ac === ac) lag(L) }) }
    D.cSum.connect(D.rDry); D.cSum.connect(D.gate); D.gate.connect(D.dl); D.dl.connect(D.fbk); D.fbk.connect(D.dl); D.dl.connect(D.rWet); D.rDry.connect(D.out); D.rWet.connect(D.out);
    /* THE DRUMS' LOW CUT (Zac 12-16: "make sure drums have like a 50hz lop off AFTER the effects racks, i dont want sub tones building up on them
       with FX"): the very last thing on the drums, after FILTER, DRIVE, SMASH and the REPEAT echoes, a steep 50 Hz high-pass (48 dB / octave,
       Butterworth: the kick's own 36 Hz tail goes too, ~25 dB down) — whatever the effects stir up below 50 Hz never reaches the mix; the kick's body (50–105 Hz) stays */
    D.cut = [.5098, .6013, .9, 2.5629].map(q => { const f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 50; f.Q.value = 20 * Math.log10(q); return f });   // (Web Audio reads a high-pass's Q in dB: 2.45.1 — the plain numbers made it ring, +8 dB at 64 Hz)
    D.out.connect(D.cut[0]); for (let k = 1; k < D.cut.length; k++) D.cut[k - 1].connect(D.cut[k]);
    /* (Build 66, Zac 12-18: "room for 4 more effects on the drum page. reverb. delay. volume") after the low cut: VOLUME (±12 dB, centre = as it was);
       then two sends — REVERB into its own hall (the game's reverb processor, a smaller room; it costs nothing while nothing reaches it) and DELAY, a
       dotted-eighth echo in time with the tempo, each repeat darker and thinner — summed back in with the dry drums. TUNE pitches the whole kit. */
    D.vol = g(1); D.mix = g(Math.pow(10, -(this.hidDb || 0) / 20)); if (offline) D.cut[D.cut.length - 1].connect(D.vol); else D.lazy = true; D.vol.connect(D.mix);   // (Build 68) live, the drums' own chain joins the mix at its first hit (drum): until then every one of its forty-odd nodes would only work silence, all the while
    D.vSend = g(0); D.vRet = g(1); D.vol.connect(D.vSend); D.vRet.connect(D.mix);
    D.eSend = g(0); D.eDl = echoLine(ac, 2, .75 * 60 / this.bpm); D.eFb = g(.36); D.eHp = ac.createBiquadFilter(); D.eHp.type = 'highpass'; D.eHp.frequency.value = 320; D.eLp = ac.createBiquadFilter(); D.eLp.type = 'lowpass'; D.eLp.frequency.value = 4200; D.eRet = g(.8);
    D.vol.connect(D.eSend); D.eSend.connect(D.eDl.i); D.eDl.o.connect(D.eHp); D.eHp.connect(D.eLp); D.eLp.connect(D.eFb); D.eFb.connect(D.eDl.i); D.eLp.connect(D.eRet); D.eRet.connect(D.mix);
    D.end = D.mix; D.end.connect(glue); this.dTune = 1;
    for (let i = 4; i < 8; i++) if (this.dfx[i]) this.setDrumFx(i, this.dfx[i]) }
  /* Zac's sound effects get Cosmic Creatures' own chain, not the synth's: the -3 dB master trim, then a hard limiter at -0.5 dB
     (Godot's AudioEffectHardLimiter, release 0.12 s). A knee-less, instant compressor with the browser's look-ahead is the
     closest match — it catches the +13.7 dB sub boom cleanly instead of letting it slam the synth's soft-clipper. */
  this.sfxBus = g(Math.pow(10, -3 / 20));
  const hard = ac.createDynamicsCompressor(); hard.threshold.value = -0.5; hard.knee.value = 0; hard.ratio.value = 20; hard.attack.value = 0; hard.release.value = .12;
  this.sfxBus.connect(hard); this.sfxLimiter = hard; this.sfxIn = 0; this.sfxTill = 0; if (offline) this.sfxOpen(1e9);   // (Build 76) live, this limiter joins the path with the first sound effect and leaves once they have rung out: idle it was worked on every block
  this.abuf = new Float32Array(this.analyser.fftSize); this.fbuf = new Uint8Array(this.analyser.frequencyBinCount);
  for (const id in this.wets) this.setWet(id, this.wets[id]);
  this.fxAll();
  this.dfx.forEach((v, i) => this.setDrumFx(i, v));
};
Audio.prototype.step = function () { return 60 / this.bpm / 4 };
/* REPEAT's plan for one bar. For every 10 % of the dial: how many sixteenths at the end of the bar the stutter takes over, and how long the slice
   it repeats is (in sixteenths). Low = a quick flick before the bar line; high = half the bar and more, chopped fine. */
const RPT = [[2, 1], [3, 1], [4, 1], [4, 2], [6, 2], [8, 2], [8, 1], [12, 2], [12, 1], [16, 1]];   // (2.25.1: no half-step slices — they cut notes mid-sound and popped)
/* (Build 72, Zac 12-21: "I'm not necessarily hearing the changes") every 10 % of the dial is its own stutter now: 20 % and 30 % were the same row, and
   so were 70 % and 80 % (the renders came out sample for sample alike), and 10 % only ever touched the bar's last sixteenth — now two. 60 %, 70 %, 90 %
   and 100 % are as they were */
/* THE BAR PLAN (2.19, Zac 12-15: "the beat repeater is always in sync with the BPM" · "tremolo sounds bad"). At every bar line the scheduler
   hands over the bar exactly: where it starts, how long it is, its grid step and its pulse. REPEAT and TREMOLO are both planned from it, so
   both always sit on the beat — and when the tempo changes, both stop at once and start again on the next bar line at the new tempo. */
Audio.prototype.bar = function (t0, len, unit, pulse, swing, tick, no) { if (!(this.plan && Math.abs(this.plan.t0 - t0) < 1e-4)) { /* (Build 77) a bar line that is planned again (see below) is still one bar */ this.barN = this.plan ? (this.barN || 0) + 1 : 1; /* (Build 69) bars counted for STUTTER's EVERY */ this.barK = (this.barK || 0) + 1 } /* (Build 72) and every bar played, never counted back to one (see evOn) */ this.plan = {t0, len, unit, pulse, swing, tick: tick || unit, no: no || 0}; this.plans = [this.plans[this.plans.length - 1], this.plan].filter(Boolean); if (this.ac) this.pkBack(t0); this.fxBar(t0); if (!(this.rptRoll && this.ac && this.ac.currentTime < this.rptRoll.until)) this.repeat(this.rptBar(this.plan)); this.trem(t0); if (!(Math.abs(this.dvT0 - t0) < 1e-4)) { this.dvT0 = t0; this.drumRepeat() } };   // (a REPEAT played by hand rolls on across the bar line)
/* (Build 77) the drums' dice are thrown once per bar line. Anything that plans the arp again shortly before a bar line (the octave punch, a new sound, COMPLEXITY,
   CHANCE) hands that same line over a second time; a second variation was then written over the first, and where the two were unlike a gain stepped from 1 to 0
   in one sample: a click in the drums. A throw that was taken back (a new tempo, RANDOM at 0: drumRepeatOff) may be made again */
/* (2.37, measured) A delay line inside a feedback loop runs one render block (128 samples) LONGER than it is set, in Chromium and WebKit: a
   stutter set to a sixteenth came round 2.7 ms later on every pass and had drifted 19 ms by the bar's end. LOOP_EXTRA is that surplus, measured once
   on this very browser (so one that loops exactly gets 0), and every repeat is set that much short. The delay time is set 8 ms BEFORE the door
   shuts (a jump inside the crossfade recorded a splice into the loop), a window never starts on the bar line itself (it would collide with the last
   bar's close: each bar hears its first slice fresh, then repeats it), and the door's own 4 ms crossfade is the loop's seam. */
let LOOP_EXTRA = 128;
const whole = (ac, x) => Math.round(x * ac.sampleRate) / ac.sampleRate;   // (Build 72) a loop's length in whole samples: between two samples the line blends them, so every pass came round a little duller, and the seam mixed in a sample from outside the piece (a hard click, once a pass)
(function probeLoop() { try { const OC = (typeof window !== 'undefined') && (window.OfflineAudioContext || window.webkitOfflineAudioContext); if (!OC) return; const sr = 48000, oc = new OC(1, 4096, sr), b = oc.createBuffer(1, 8, sr); b.getChannelData(0)[0] = 1;
    const src = oc.createBufferSource(), d = oc.createDelay(.1), fb = oc.createGain(); src.buffer = b; d.delayTime.value = 512 / sr; fb.gain.value = 1; src.connect(d); d.connect(fb); fb.connect(d); d.connect(oc.destination); src.start(0);
    const done = buf => { const x = buf.getChannelData(0), pk = []; for (let i = 0; i < x.length && pk.length < 2; i++) if (Math.abs(x[i]) > .5) pk.push(i); if (pk.length === 2 && pk[1] - pk[0] >= 512 && pk[1] - pk[0] <= 1024) LOOP_EXTRA = pk[1] - pk[0] - 512 };
    const p = oc.startRendering(); if (p && p.then) p.then(done, () => {}); else oc.oncomplete = e => done(e.renderedBuffer) } catch (e) {} })();
/* (Build 67 audit) THE DRUMS' TWO LATE COPIES. DRIVE's shaper (4× oversampled) and SMASH's compressor (the browser's own, with its look-ahead) each
   hand their sound back late — 192 samples and 6 ms where this was measured — while the clean drums beside them were on time: added together they
   made a comb filter, a hole at the kick's own pitch (the kick 8 dB down at SMASH 10). Each clean leg now waits exactly as long as its processed
   copy — measured once per sample rate on this very browser, as LOOP_EXTRA is — and every drum is struck that much early (see drum), so the drums
   still land on the grid. LAG: sample rate → [the shaper's delay, the compressor's], in samples. */
const LAG = {}, lagGuess = sr => [192, Math.floor(.006 * sr)];
function probeLag(sr) { if (LAG[sr]) return Promise.resolve(LAG[sr]); return new Promise(ok => { const no = () => ok(lagGuess(sr));
  try { const OC = (typeof window !== 'undefined') && (window.OfflineAudioContext || window.webkitOfflineAudioContext); if (!OC) return no(); const oc = new OC(2, 4096, sr), b = oc.createBuffer(1, 8, sr); b.getChannelData(0)[0] = .5;
    const src = oc.createBufferSource(), ws = oc.createWaveShaper(), cp = oc.createDynamicsCompressor(), mg = oc.createChannelMerger(2); src.buffer = b; ws.curve = new Float32Array([-1, 0, 1]); ws.oversample = '4x';
    src.connect(ws); ws.connect(mg, 0, 0); src.connect(cp); cp.connect(mg, 0, 1); mg.connect(oc.destination); src.start(0);
    const done = buf => { const at = c => { const x = buf.getChannelData(c); let m = 0, k = -1; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > m) { m = Math.abs(x[i]); k = i } return k }, a = at(0), c = at(1), g = lagGuess(sr);
      ok(LAG[sr] = [a >= 0 && a < 2048 ? a : g[0], c >= 0 && c < 2048 ? c : g[1]]) };
    const p = oc.startRendering(); if (p && p.then) p.then(done, no); else oc.oncomplete = e => done(e.renderedBuffer) } catch (e) { no() } }) }
probeLag(48000);   // (Build 67 audit) the rate of an EXPORT: known before the first one is built
Audio.prototype.repeat = function (w, after) { const s = this.fx.rpt, P = this.plan; if (!this.ac || !s || !P || !(w > 0)) return; const ev = EVERY[this.dlNow('every')] || 1; if (ev > 1 && !this.evOn(ev)) return;   // (Build 69) EVERY: only the last bar of each group stutters
  const W = RPT[Math.max(0, Math.min(9, Math.round(w / 10) - 1))][0], u = P.tick || P.unit, b = P.t0 + P.len, r = .004, Q = LOOP_EXTRA / this.ac.sampleRate, fade = this.dlNow('fade') || 0;
  const ov = SLICE[this.dlNow('slice')] || 0, slice = this.rptSlice(w, P, ov), grid = P.swing ? 2 * u : u;   // the slice: whole steps of the groove (with swing on, whole swung pairs) · (Build 69) or SLICE's own
  const at = () => { let a = Math.max(P.t0 + slice, b - (ov ? Math.max(W * u, slice) : W * u)); a = P.t0 + Math.ceil((a - P.t0) / grid - 1e-6) * grid; const now = Math.max(this.ac.currentTime + .02, after || 0);   // (Build 72) after: not before the stutter the dial has just played (setWet)
    if (a < now) a = P.t0 + Math.ceil((now - P.t0) / grid - 1e-6) * grid;   // planned late (the dial moved mid-bar): start on the next grid step, never between steps
    return b - a < slice * .99 ? null : a };
  const a0 = at(); if (a0 === null) return;
  this.rptPlan({a: a0, b, slice, at, go: a => { s.dl.delayTime.setValueAtTime(Math.max(.003, whole(this.ac, slice) - Q), Math.max(0, a - r - .008));
    for (const [p, on, off] of [[s.gate.gain, 0, 1], [s.fbk.gain, this.o82.stt ? 1 - .06 * fade : Math.pow(.83, fade), 0], [s.wet.gain, 1, 0], [s.dry.gain, 0, 1]]) { p.setValueAtTime(off, Math.max(0, a - r)); p.linearRampToValueAtTime(on, a); p.setValueAtTime(on, b - r); p.linearRampToValueAtTime(off, b) } }})   // (Build 69) FADE: each pass a little quieter
};
/* (Build 72, Zac 12-21: "make sure that it's all working properly") EVERY counts its bars from the bar it was set on, and never back to one: the count used to
   start again at every tempo change, stop and start, so a stutter set to every 8 bars could stay away far longer (measured: 14.6 s after it was set) */
Audio.prototype.evOn = function (ev) { const k = (this.barK || 1) - (this.evFrom || 1); return ((k % ev) + ev) % ev === ev - 1 };
/* (Build 72, Zac 12-21: "I'm not necessarily hearing the changes") A STUTTER THAT WOULD LOOP A REST IS NOT PLAYED. The slice it repeats is the sound just before
   its window; on a line with a rest there it went round as silence and the end of the bar went quiet — the notes in it cut away (measured on the BASS:
   out of the slot 300 dB under what went in). The notes are known by then (the game hands them over 0.2 s ahead), so each window is decided just before it
   begins: live 0.15 s ahead of it, in a file or a test as the render starts. A sound with no notes behind it (a test's plain tone), or a slice that held one, is
   played as before. */
Audio.prototype.rptPlan = function (j) { const ac = this.ac; (this.rptJobs = this.rptJobs || []).push(j);
  const run = () => { const i = this.rptJobs.indexOf(j); if (i < 0 || this.ac !== ac) return; this.rptJobs.splice(i, 1); const a = j.at(); if (a === null) return; if (this.rptQuiet(a, j.slice, j.b)) { this.rptSkips = (this.rptSkips || 0) + 1; return } j.go(a) };
  if (this.offline) { if (this.rendering) run(); return }   // (a render's own plans are taken in order as it starts: rptFlush)
  const wait = j.a - .15 - ac.currentTime; if (wait > .02) setTimeout(run, wait * 1000); else run() };
Audio.prototype.rptFlush = function () { this.rendering = true; for (const j of (this.rptJobs || []).slice()) { const i = this.rptJobs.indexOf(j); if (i < 0) continue; this.rptJobs.splice(i, 1); if (this.rptQuiet(j.a, j.slice, j.b)) { this.rptSkips = (this.rptSkips || 0) + 1; continue } j.go(j.a) } };
Audio.prototype.rptKill = function () { if (this.rptJobs) this.rptJobs.length = 0 };   // a plan not yet decided is dropped (the stutter is stopped, played by hand, or planned again)
// is the slice [a - slice, a] silent while the music plays on (a note began in the 4 s before the window, or in it)? Only then, and only when the notes are known that far
Audio.prototype.rptQuiet = function (a, slice, z) { const H = this.nH; if (!H || !H.length) return false; if (!this.offline && !(this.tickT >= a - .25)) return false;
  let recent = false; for (const [s0, e0] of H) { if (s0 < a - .003 && e0 > a - slice - .002) return false; if (s0 >= a - 4 && s0 <= z) recent = true } return recent };   // (a note struck on the window's first step is not in the slice: its time and the grid's can differ by a hair)
Audio.prototype.rptAuto = function (w) { w = w === undefined ? this.wets.rpt : w; return RPT[Math.max(0, Math.min(9, Math.round((w || 0) / 10) - 1))][1] };   // (Build 72) the slice AUTO takes at a level, in steps (for the EFFECTS page: SLICE need not offer the same twice)
/* (Build 78) what REPEAT at a level is heard as in a bar P: its window and its slice, cut exactly as repeat() cuts them ('' when nothing is heard). For the EFFECTS page: REPEAT and SLICE pass over a value heard like the one they stand on */
Audio.prototype.rptHeard = function (w, P, ov) { if (!(w > 0)) return ''; const W = RPT[Math.max(0, Math.min(9, Math.round(w / 10) - 1))][0], u = P.tick || P.unit, b = P.t0 + P.len, slice = this.rptSlice(w, P, ov), grid = P.swing ? 2 * u : u;
  let a = Math.max(P.t0 + slice, b - (ov ? Math.max(W * u, slice) : W * u)); a = P.t0 + Math.ceil((a - P.t0) / grid - 1e-6) * grid; return b - a < slice * .99 ? '' : Math.round((b - a) / u * 100) + '/' + Math.round(slice / u * 100) };
Audio.prototype.rptSlice = function (w, P, steps) { const Sl = steps || RPT[Math.max(0, Math.min(9, Math.round(w / 10) - 1))][1], u = P.tick || P.unit, pair = 2 * u;
  return Math.min(1.9, P.swing ? Math.ceil(Sl * u / pair - 1e-6) * pair : Sl * u) };
/* REPEAT PLAYED BY HAND (2.45.1, Zac 12-16: "if I hold X and up, boom … it should hit that effect super rhythmically … the repeater feels a little
   bit late … performance minded" · "make sure those stutters snap to the grid"). While REPEAT's rack is held the bar plan steps aside, and the
   stutter SNAPS to the nearest step of the grid as you HEAR it (the speaker's delay counted): hit just after a step and it is in at once — the slice
   it loops is a whole number of steps long, so what you hear lines up exactly as if it had started on that step; hit just before one and it comes
   in on it. The loop's seam is always on the grid, and it rolls on across bar lines until the level is back to 0 or the rack is let go (a level
   left on after that is the bar plan again: a stutter at the end of each bar). */
Audio.prototype.rptLive = function (on) { on = !!on; if (on === !!this.rptHeld) return; this.rptHeld = on; this.rptLast = 0;   // (holding the rack alone changes nothing: only a hand on REPEAT's level punches)
  if (!on && this.rptRoll && this.ac && this.ac.currentTime < this.rptRoll.until) { this.repeatOff(); if (this.wets.rpt > 0) this.repeat(this.wets.rpt) } };
Audio.prototype.punch = function (w, hit, hold, sl, taste, from) { const s = this.fx.rpt, P = this.plan; if (!this.ac || !s || !P || !(w > 0)) return false; const fresh = hit || !(this.rptLast > 0); this.rptLast = w;   // (Build 72) taste: the one stutter the dial plays as it comes on (setWet) — not played if it would loop a rest   // (Zac: "maybe only sticking with swirl") one push = one stutter: a stick moving on through the levels re-cuts only when the slice changes
  const slice = sl ? Math.min(1.9, sl) : this.rptSlice(w, P), u0 = P.tick || P.unit, W = RPT[Math.max(0, Math.min(9, Math.round(w / 10) - 1))][0] * u0;   // (Build 49, Zac: "way too intense, totally sticks") a punch lasts its level's window — 10% two 16ths (one before Build 72) … 100% a whole bar — then the music comes back
  if (!fresh && this.rptRoll && Math.abs(this.rptRoll.slice - slice) < 1e-6) return;   // the same gesture on the same slice: nothing to re-cut
  const t = this.ac.currentTime, r = .004, Q = LOOP_EXTRA / this.ac.sampleRate, u = P.tick || P.unit, grid = P.swing ? 2 * u : u;
  const rolling = (this.rptRoll && t >= this.rptRoll.seam - r && t < this.rptRoll.until) || s.wet.gain.value > .5;   /* (Build 67 audit) from its seam on: a second press before the first stutter has begun is a fresh one (it used to cut the music dead until the seam) */   // a stutter is going round right now (by hand, or the bar plan's)
  /* (Build 65, Zac 12-18: "the repeater, when I turn it on, is often triggered at a weird time, like it needs to catch the next beat ... reactive as an
     expressive tool in real time ... calculate the beat well and do a cool stutter") it never cuts in between steps any more (that replayed the tail of
     the step before, mid-note). It CATCHES THE NEXT BEAT of its own slice — a sixteenth slice the next sixteenth, an eighth the next eighth — and from
     there repeats the slice just heard, from its attack: the music plays on into that point untouched, then the slice goes round. Pushed again while it
     rolls, the new slice is cut from the loop that is going round, on the next beat of the new slice — shorter and shorter = the stutter speeds up. */
  const sg = hold ? grid : Math.max(grid, slice), a = P.t0 + Math.ceil((Math.max(t + .008, from || 0) - P.t0) / sg - 1e-6) * sg, w0 = a;   // the loop's seam, and where it is heard: on the slice's own grid · (Build 71, Zac: "glitchiness with the timing") played by hand, on the next step of the groove — a slice of whole beats is in time from any step, and waiting for the next beat line came in up to a beat late (at 74 BPM, 0.8 s plus the speaker's own lag)
  if (taste && this.rptQuiet(a, slice, a + Math.max(slice, W))) return false; this.rptKill();   // (Build 72) the bar's own plan, not yet decided, gives way to the stutter played now
  for (const p of [s.gate.gain, s.fbk.gain, s.wet.gain, s.dry.gain, s.dl.delayTime]) holdAt(p, t);
  if (rolling) { const tr = this.rptRoll ? Math.max(this.rptRoll.until - r < t ? t + r * .95 : t, this.rptRoll.seam) : t; s.gate.gain.linearRampToValueAtTime(0, tr); s.fbk.gain.linearRampToValueAtTime(1, tr); s.dry.gain.linearRampToValueAtTime(0, tr); if (tr > t) s.wet.gain.linearRampToValueAtTime(1, tr);   /* (Build 67 audit) pressed inside the first stutter's own 4 ms crossfade: that crossfade is finished, not frozen half-way (the stutter sat 2.5 dB down until the next seam and stepped there) · (Build 72) pressed inside its let-go's crossfade, it turns back over 4 ms (it jumped: a click) */   // the loop goes on round until the seam ...
    s.wet.gain.setValueAtTime(1, a - r); s.wet.gain.linearRampToValueAtTime(0, a - r / 2); s.dl.delayTime.setValueAtTime(Math.max(.003, whole(this.ac, slice) - Q), a - r / 2 - Q); s.wet.gain.linearRampToValueAtTime(1, a + r / 2);
    s.fbk.gain.setValueAtTime(1, a - r); s.fbk.gain.linearRampToValueAtTime(0, a - r / 2); s.fbk.gain.linearRampToValueAtTime(1, a + r / 2) }   /* (Build 67 audit) the feedback dips too (Build 72: both hear the line one render block, Q, late, so the line is cut that much sooner): the cut is not written into the loop — a re-cut from two steps to one used to step on every pass */   // ... where the new slice is cut, inside a 4 ms dip
  else { s.dl.delayTime.setValueAtTime(Math.max(.003, whole(this.ac, slice) - Q), t); s.gate.gain.setValueAtTime(1, t); s.fbk.gain.setValueAtTime(0, t);   // the line records the music (and repeats it a slice late)
    s.wet.gain.setValueAtTime(0, w0 - r); s.wet.gain.linearRampToValueAtTime(1, w0); s.dry.gain.setValueAtTime(1, w0 - r); s.dry.gain.linearRampToValueAtTime(0, w0);
    s.gate.gain.setValueAtTime(1, a - r); s.gate.gain.linearRampToValueAtTime(0, a); s.fbk.gain.setValueAtTime(0, a - r); s.fbk.gain.linearRampToValueAtTime(1, a) }
  if (hold) { this.rptRoll = {slice, at: w0, seam: a, until: Infinity}; return true }   // (Build 69) held on X: it rolls until let go (see rptLetGo)
  const e = P.t0 + Math.ceil((Math.max(a + slice, w0 + W) - P.t0) / grid - 1e-6) * grid;   // the end, on the grid
  for (const [p, on, off] of [[s.gate.gain, 0, 1], [s.fbk.gain, 1, 0], [s.wet.gain, 1, 0], [s.dry.gain, 0, 1]]) { p.setValueAtTime(on, e - r); p.linearRampToValueAtTime(off, e) }
  this.rptRoll = {slice, at: w0, seam: a, until: e}; return true };
/* (Build 69) X let go: the stutter that rolls on ends on its grid, after at least one pass and at least `min` seconds from its seam */
/* (Build 72, Zac 12-21: "going in and out of the repeater always keeps on a tight, smooth rhythm") subs: the subdivisions asked for in this hold, each {s its length, a when it
   takes over, at when it first goes round}. rptSubAt: the one going round at a moment (null: the whole stutter is heard). rptMeet: from a step of the groove on, the first
   one where the piece going round has also just ended — a triplet and the steps only meet on the beat, and leaving anywhere else cut the last piece short */
Audio.prototype.rptSubAt = function (p, x) { const L = (p && p.subs) || []; for (let i = L.length - 1; i >= 0; i--) if (L[i].a < x - 1e-6) return x - .004 >= L[i].at - 1e-6 ? L[i] : null; return null };
Audio.prototype.rptMeet = function (p, e, grid) { const whole = q => Math.abs(q - Math.round(q)) < .01; for (let k = 0, x = e; k < 16 && x - e < 60 / this.bpm + 1e-6; k++, x += grid) { const c = this.rptSubAt(p, x); if (!c || whole(c.s / grid) || whole(grid / c.s) || whole((x - c.at) / c.s)) return x } return e };
Audio.prototype.rptLetGo = function (min, pk) { const R = this.rptRoll, s = this.fx.rpt, P = this.plan, ac = this.ac; this.rptHeld = false; this.rptLast = 0; if (!ac || !s || !R || !P || R.until !== Infinity) return ac ? ac.currentTime + .01 : 0;
  const t = ac.currentTime, r = .004, u = P.tick || P.unit, grid = P.swing ? 2 * u : u; let e = P.t0 + Math.ceil((Math.max(t + .012, R.seam + R.slice, R.seam + (min || 0)) - P.t0) / grid - 1e-6) * grid; if (pk) e = this.rptMeet(pk, e, grid);
  for (const [p, on, off] of [[s.gate.gain, 0, 1], [s.fbk.gain, 1, 0], [s.wet.gain, 1, 0], [s.dry.gain, 0, 1]]) { p.setValueAtTime(on, e - r); p.linearRampToValueAtTime(off, e) }
  R.until = e; return e };
/* THE PUNCH-IN EFFECTS (Build 69; Build 70: eight, on A B X Y and the d-pad): each on top of the effects as the page sets them, giving the sound back exactly. While one is held the sticks shape it: a lean past half picks one of four ways, the middle is the punch as designed */
const PK_TAP = 1, PK_RPT = 50, PK_SEND = .7, PK_FB = .62, SW_LO = 420, SW_Q = 5, WASH_SEND = .9, WASH_RING = 3.4, WASH_WIDE = .005, PK_LITE = 1.2, TAPE_MAX = 8, FR_T = [.0897, .1131, .1373, .1609], FR_FB = .997, FR_LP = 6000, FR_IN = .5, FR_OUT = .42, FR_DRY = .4;   // (Build 69) a tap lasts a beat · the echo's send and feedback · FILTER's dip · the wash · (Build 70) the tape's longest lag · (Build 71) FREEZE's four lines, its hold, its tone, how much goes in and comes out, how far the music steps back
const PK_AT = {a: [], y: ['filter', 'swirl'], x: ['sub', 'rtone', 'gate'], b: ['echo', 'wash', 'freeze', 'tape']};   // where each punch sits: after the rack it belongs with (Build 70: TAPE STOP last, so the echoes and the hall slow with it)
const fin = (v, d) => Number.isFinite(v) ? v : d;   // (Build 70) a value a punch hands the sound graph is always a number (an AudioParam throws on anything else)
/* (Build 71) THE STICK AS A PAD: every punch reads two smooth axes (x left to right, y up to down, each -1 to 1, the lean in them), the middle the punch as
   designed. What must stay on the grid (REPEAT's and GATE's subdivisions, ECHO THROW's time, OCTAVE JUMP's leap) is a ladder on one axis, each rung held
   until the stick is a little past its edge; everything else glides. pkRung: the rung of v among the edges (ascending), kept while within .06 of its own */
const pkRung = (v, edges, was) => { let i = 0; while (i < edges.length && v > edges[i]) i++; if (was != null && was !== i && was >= 0 && was <= edges.length) { const lo = was > 0 ? edges[was - 1] : -Infinity, hi = was < edges.length ? edges[was] : Infinity; if (v > lo - .06 && v < hi + .06) return was } return i };
const RPT_EDGES = [-.8, -.5, -.2, .2, .6], RPT_LAD = [1 / 8, 1 / 4, 1 / 2, 1, 1 / 3, 1 / 6], RPT_MID = 3;   // REPEAT on y: up 1/32, 1/16, 1/8 · the middle a beat · down 1/8 and 1/16 triplets (in beats)
const GATE_EDGES = [-.45, .45, .85], GATE_LAD = [.5, 1, 2, 4], GATE_MID = 1;   // GATE on y: up twice as fast · the middle every step · down half and a quarter as fast (in steps)
const ECHO_EDGES = [-.7, -.25, .25, .7], ECHO_MID = 2;   // ECHO THROW on x: a 1/16, a 1/8 · the middle its own (a dotted 1/8) · a 1/4, a dotted 1/4
const OCT_EDGES = [-.5, .35, .75], OCT_MID = 1;   // OCTAVE JUMP on y (js/main.js): up two octaves · the middle one · down every other note · down an octave
/* (Build 71) FILTER's pad: y is the cutoff (up to 9 kHz, the middle its dip at 420 Hz, down to 85 Hz), x the character — right a rising resonance, left a narrowing band */
const pkFilt = (x, y, top) => { const l = Math.max(0, -x), r = Math.max(0, x), f = Math.max(60, Math.min(top, SW_LO * Math.pow(2, y < 0 ? -4.4 * y : -2.3 * y)));
  return [l ? Math.min(f * .7, 20 * Math.pow(Math.max(1, f * .7 / 20), l)) : 20, -3 + 7 * l, f, Math.min(16, SW_Q + 11 * r - 2 * l)] };   // [high pass Hz, Q dB, low pass Hz, Q dB]
/* (Build 69) GATE's beat: open for the first half of each step, shut for the rest, with soft 7 % edges — as the Fourier series an oscillator plays (around its mean) */
const GATE_SHAPE = p => p < .5 ? 1 : p < .57 ? .5 + .5 * Math.cos(Math.PI * (p - .5) / .07) : p < .93 ? 0 : .5 - .5 * Math.cos(Math.PI * (p - .93) / .07);
const GATE_MEAN = (() => { let m = 0; for (let i = 0; i < 4096; i++) m += GATE_SHAPE(i / 4096); return m / 4096 })();
let gateSer = null; const gateWave = (ac, ph) => { const N = 40; if (!gateSer) { const re = new Float32Array(N + 1), im = new Float32Array(N + 1); for (let n = 1; n <= N; n++) { let a = 0, b = 0; for (let i = 0; i < 4096; i++) { const th = 2 * Math.PI * n * i / 4096, v = GATE_SHAPE(i / 4096); a += v * Math.cos(th); b += v * Math.sin(th) } re[n] = a * 2 / 4096; im[n] = b * 2 / 4096 } gateSer = [re, im] }
  const [A, B] = gateSer, re = new Float32Array(N + 1), im = new Float32Array(N + 1); for (let n = 1; n <= N; n++) { const c = Math.cos(2 * Math.PI * n * ph), d = Math.sin(2 * Math.PI * n * ph); re[n] = A[n] * c + B[n] * d; im[n] = B[n] * c - A[n] * d } return ac.createPeriodicWave(re, im, {disableNormalization: true}) };   // (Build 72) ph: how far into its step it begins
/* (Build 69) WASH's room: a wide hall of about three and a half seconds, its highs dying first, drawn once · (Build 71) one ear of it, worked once: the
   other ear hears the same hall through six all-pass filters and WASH_WIDE later (see the stage), which leaves its level and colour as they are and
   makes it about as unlike the first ear as two separate halls were — at half the work (on the Mangmi the second ear alone was a twelfth of the audio thread) */
const washRoom = ac => { const sr = ac.sampleRate, len = Math.floor(sr * WASH_RING), ir = ac.createBuffer(1, len, sr);
  for (let c = 0; c < 1; c++) { const d = ir.getChannelData(c); let seed = 2971 + c * 6007, lp = 0; for (let i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; const t = i / len, k = .06 + .7 * Math.pow(1 - t, 2); lp += (seed / 1073741823.5 - 1 - lp) * k; d[i] = lp * Math.pow(1 - t, 2.6) * (i < sr * .03 ? i / (sr * .03) : 1) } }
  return ir };
/* (Build 69) a punch's move: from exactly where its last move leaves it at t (tracked here: a ramp after a hold that cancels nothing starts from the event before, a jump) to exactly v */
const fadeTo = (p, t, v, len, exp) => { let a = p.pk; while (a && t < a.t0 && a.was) a = a.was;   // (Build 72) a let-go plans two moves ahead: a press before they come finds the one being played (it took the last one planned for it, and jumped)
  a = a || {t0: 0, t1: 0, v0: p.value, v1: p.value}; const u = a.t1 > a.t0 ? Math.max(0, Math.min(1, (t - a.t0) / (a.t1 - a.t0))) : 1, at = a.e ? a.v0 * Math.pow(a.v1 / a.v0, u) : a.v0 + (a.v1 - a.v0) * u;
  holdAt(p, t); p.setValueAtTime(at, t); if (exp) p.exponentialRampToValueAtTime(v, t + len); else p.linearRampToValueAtTime(v, t + len); let n = 0; for (let q = a; q; q = q.was) if (++n > 4) q.was = null; p.pk = {t0: t, t1: t + len, v0: at, v1: v, e: !!exp, was: a} };
/* (Build 69) the grid a punch keeps: the groove's step (on a swung groove, a pair), the next line at or after t */
Audio.prototype.pkStep = function () { const P = this.plan; if (!P) return 15 / this.bpm; const u = P.tick || P.unit; return P.swing ? 2 * u : u };
Audio.prototype.pkGrid = function (t, step) { const P = this.plan; if (!P) return t; const u = step || P.tick || P.unit; return P.t0 + Math.ceil((t - P.t0) / u - 1e-6) * u };
/* (Build 69) where a punch lets go: at least a beat after it began, on the next step of the grid (with nothing playing, a beat) */
Audio.prototype.pkLand = function (t, T) { if (!this.plan) return T; const st = this.pkStep(); let g = this.pkGrid(t + T - st / 2, st); if (g < t + T / 2) g += st; return g - t };   // (Build 72, Zac 12-21: "tight, smooth rhythm") a move of about T from t, ending on a step: pressed anywhere, FILTER is down, TAPE has stopped and FREEZE has closed on the beat of the music
Audio.prototype.pkEnd = function (t0, t, step) { return this.pkGrid(Math.max(t, t0 + PK_TAP * 60 / this.bpm), step) };
const pkLoops = s => !s.loop ? [] : Array.isArray(s.loop) ? s.loop.map((l, i) => [l, s.loopTo[i]]) : [[s.loop, s.loopTo]];   // (Build 71) a stage may close several loops
Audio.prototype.pkJoin = function (s) { s.gen = (s.gen || 0) + 1; clearTimeout(s.tm); clearTimeout(s.um); if (!s.hooked) { s.wet.connect(s.out); s.hooked = true } if (!s.joined) { s.inp.connect(s.head); for (const [a, b] of pkLoops(s)) a.connect(b); s.joined = true } this.bassMix() };   // (Build 69) the effect path joins the sound · (Build 71) its return hooked up first (its level is 0 until the punch opens it)
Audio.prototype.pkPart = function (s, at) { const gen = s.gen, ac = this.ac, go = () => { if (s.gen !== gen || !s.joined || this.ac !== ac) return; const left = ac.state === 'closed' ? 0 : at + .05 - ac.currentTime; if (left > 0) { s.tm = setTimeout(go, Math.max(10, left * 1000)); return }   // (Build 71) a closed clock never reaches the time: let go now
    try { s.inp.disconnect(s.head); for (const [a, b] of pkLoops(s)) a.disconnect(b) } catch (e) {} s.joined = false; this.bassMix();   // (Build 69) once its fade is heard, the effect path leaves: the stage is a plain wire again
    const unhook = () => { if (s.joined || !s.hooked || this.ac !== ac) return; try { s.wet.disconnect(s.out) } catch (e) {} s.hooked = false };   // (Build 71) and once what its lines held has run out (silent: its return is at 0), the browser stops working it
    if (ac.state === 'closed') unhook(); else s.um = setTimeout(unhook, (s.drain || .05) * 1000 + 20) };
  clearTimeout(s.tm); s.tm = setTimeout(go, Math.max(10, (at + .05 - ac.currentTime) * 1000)) };
Audio.prototype.pkFiltGain = function (P) { const s = this.pk.filter, f = new Float32Array(SW_HZ), m = new Float32Array(24), ph = new Float32Array(24), pw = new Float32Array(24).fill(1);   // (Build 70) how loud the FILTER leaves the sound, weighed as SWIRL does
  s.probe.forEach((q, i) => { q.frequency.value = Math.min(P[2 * i], this.ac.sampleRate * .49); q.Q.value = P[2 * i + 1]; q.getFrequencyResponse(f, m, ph); for (let k = 0; k < 24; k++) pw[k] *= m[k] * m[k] }); let e = 0; for (let k = 0; k < 24; k++) e += pw[k] * SW_PINK; return e };
/* (Build 71) ECHO THROW's times on its ladder: a 1/16, a 1/8, its own (a dotted 1/8, groove-aware), a 1/4, a dotted 1/4 · (Build 72) on a triplet or a swung groove its own sixths of the beat (straight sixteenths over it fell between its steps) */
Audio.prototype.pkTri = function () { const P = this.plan; return !!P && (!!P.swing || Math.abs((P.tick || P.unit) * this.bpm - 20) < .05) };   // (Build 72) a triplet or a swung groove: its beat is made of sixths
Audio.prototype.echoLad = function (base) { const b = 60 / this.bpm, k = this.pkTri(); return (k ? [b / 6, b / 3, base, b, Math.abs(base - b / 2) < 1e-3 ? 1.5 * b : 4 * b / 3] : [b / 4, b / 2, base, b, 1.5 * b]).map(v => Math.min(1.9, v)) };
const echoRing = s => Math.min(8, Math.max(...s.vs.map(v => v.D)) * 60 / (-20 * Math.log10(Math.min(.95, s.fb || PK_FB))));   // how long the echoes ring, to about -60 dB
Audio.prototype.punchOn = function (k, from) { if (canHold(k)) return this.holdOn(k, from); const ac = this.ac, s = this.pk && this.pk[k], was = this.pkS && this.pkS[k]; if (!ac || !(s || k === 'repeat')) return; const t = ac.currentTime, beat = 60 / this.bpm, top = Math.min(20000, ac.sampleRate * .45), p = this.pkS[k] = {t0: t, held: true, end: Infinity, key: '0,0'};
  const again = !!(s && s.joined) || (k === 'repeat' && this.pk.rtone && this.pk.rtone.joined);
  const wire = (pairs, at) => { for (const [q, v] of pairs) { holdAt(q, at); q.setValueAtTime(v, at); q.pk = null } };   // values set outright (the stage is a plain wire, nothing heard from them)
  if (k === 'echo') { const D = this.pkEcho(), idle = !s.joined, tg = this.pkGrid(t + .006); p.base = D; p.ri = ECHO_MID; p.t0 = tg;   // ECHO THROW: the send opens on the next step, so whole notes are thrown (Build 71)
    if (idle) { s.av = 0; s.vs.forEach((v, i) => { v.D = D; wire([[v.dl.delayTime, D], [v.dr.delayTime, D - LOOP_EXTRA / ac.sampleRate], [v.tap.delayTime, LOOP_EXTRA / ac.sampleRate], [v.gl.gain, 1], [v.gr.gain, 1], [v.sv.gain, i ? 0 : 1], [v.fl.gain, PK_FB], [v.fr.gain, PK_FB], [v.pl.pan, -.7], [v.pr.pan, .7], [v.wl.frequency, 3200], [v.wr.frequency, 3200]], t) }) }
    else { if (Math.abs(s.vs[s.av].D - D) > 1e-4) this.echoTo(s, D, t); for (const v of s.vs) { for (const f of [v.fl, v.fr]) f.gain.setTargetAtTime(PK_FB, t, .02); for (const w of [v.wl, v.wr]) w.frequency.setTargetAtTime(3200, t, .03); v.pl.pan.setTargetAtTime(-.7, t, .03); v.pr.pan.setTargetAtTime(.7, t, .03) } }
    this.pkJoin(s); s.fb = PK_FB; fadeTo(s.send.gain, Math.max(t, tg - .005), PK_SEND, .005); fadeTo(s.wet.gain, t, 1, .005) }
  else if (k === 'filter') { const dip = p.dip = this.pkLand(t, Math.max(.15, Math.min(1, beat))); p.dipEnd = t + dip; this.pkJoin(s); if (s.e0 === undefined) s.e0 = this.pkFiltGain(pkFilt(0, 0, top));   // FILTER: down over a beat
    fadeTo(s.lp.frequency, t, SW_LO, dip, true); fadeTo(s.lp.Q, t, SW_Q, dip); fadeTo(s.hp.frequency, t, 20, again ? .06 : .01, true); fadeTo(s.hp.Q, t, -3, again ? .06 : .01); fadeTo(s.dry.gain, t, 0, again ? .03 : .008); fadeTo(s.wet.gain, t, 1, again ? .03 : .008) }   // (Build 72) pressed again while it opens: the high pass goes back as gently as the stick moves it
  else if (k === 'gate') { const st = this.pkStep(), t1 = Math.max(t + .005, from || 0), tg = this.pkGrid(t1, st), on = tg - t1 > 1e-5 ? tg - st : tg, ph = Math.min(.9999, Math.max(0, (t1 - on) / st)), live = s.osc && t1 < s.oEnd && s.joined; p.st = st; p.per = st; p.sw = on; p.ri = GATE_MID; if (!s.joined) wire([[s.dg.gain, 1], [s.vca.gain, GATE_MEAN], [s.hp.frequency, 20]], t); this.pkJoin(s);
    /* GATE: open and shut on every step · (Build 72, Zac 12-21: "tight, smooth rhythm") at once: it joins the step being played where that step is, as if it had been chopping all along (it waited for the next one, up to an eighth on a swung groove);
       pressed again while the last one still chops, the two change over in 12 ms */
    const o = ac.createOscillator(), og = ac.createGain(); o.setPeriodicWave(gateWave(ac, ph)); o.frequency.value = 1 / st; o.connect(og); og.connect(s.dg); o.start(t1); if (live) { og.gain.value = 0; fadeTo(og.gain, t1, 1, .012); fadeTo(s.og.gain, t1, 0, .012) } if (s.osc) { try { s.osc.stop(live ? t1 + .02 : Math.min(t1, s.oEnd + .05)) } catch (e) {} } s.osc = o; s.og = og; s.oEnd = Infinity;
    fadeTo(s.dry.gain, t1, 0, .012); fadeTo(s.wet.gain, t1, 1, .012) }
  else if (k === 'wash') { if (!s.conv.buffer) s.conv.buffer = washRoom(ac); const idle = !s.joined; if (idle) s.preD = 0; this.pkJoin(s);   // WASH: everything goes into the hall
    if (idle) wire([[s.pg.gain, 1], [s.pre.delayTime, 0]], t); else this.washPre(s, 0, t); p.wi = 0; for (const [q, v] of [[s.hp.frequency, 250], [s.lp.frequency, top]]) { holdAt(q, t); if (idle) q.setValueAtTime(v, t); else q.setTargetAtTime(v, t, .03) } for (const q of [s.hp.frequency, s.lp.frequency]) q.pk = null;
    fadeTo(s.dry.gain, t, 1, .02); fadeTo(s.send.gain, t, WASH_SEND, .03); fadeTo(s.wet.gain, t, 1, .005) }
  else if (k === 'freeze') { const idle = !s.joined; p.capEnd = t + this.pkLand(t, beat); if (idle) wire([...s.fbs.map(f => [f.gain, 0]), ...s.lps.map(l => [l.frequency, FR_LP]), [s.hp.frequency, 20]], t); else for (const f of s.fbs) holdAt(f.gain, t); this.pkJoin(s);   // (Build 71) FREEZE: a beat of the sound goes into the cloud, which then holds it while the music steps back
    fadeTo(s.fin.gain, t, FR_IN, .01); fadeTo(s.fin.gain, p.capEnd, 0, .06); fadeTo(s.dry.gain, t, FR_DRY, .03); fadeTo(s.wet.gain, idle ? t + .07 : t, 1, .01); p.fbAt = t;
    if (idle) { p.fbAt = t + .085; for (const f of s.fbs) { f.gain.setValueAtTime(0, t + .07); f.gain.linearRampToValueAtTime(FR_FB, p.fbAt) } } }   // (Build 72) its shortest line speaks after 90 ms: the return and the feedback open just before that, so what is left of the last cloud is not caught in this one with a hard edge
  else if (k === 'tape') { const live = s.joined && was && was.tp && t < was.end + .015, v = live ? tapeAt(was.tp, t).v : 0;   // TAPE STOP: it slows to a stop over a beat (its way in is the sound itself, so the change is silent)
    /* (Build 72) pressed again before it has let go: still turning, it brakes on from where it is; stopped, the music comes up again in 20 ms and is braked afresh (it used to jump back to now, full on, in one sample) */
    if (v > .05) { this.pkJoin(s); p.tp = was.tp; if (s.lfo) { try { s.lfo.stop(t + 3600) } catch (e) {} } fadeTo(s.dry.gain, t, 0, .015); fadeTo(s.wet.gain, t, 1, .015); this.tapeGo(s, p, t + .004, 0, beat, 0) }
    else { const T = live ? t + .02 : t + .004; if (s.lfo) { try { s.lfo.disconnect() } catch (e) {} s.lfo = null } const dt = s.dl.delayTime, am = s.amp.gain;
      if (live) { const q = Math.min(1, v / .12), z = t + .006; am.cancelScheduledValues(t); am.linearRampToValueAtTime(q * q * (3 - 2 * q), t); am.linearRampToValueAtTime(0, z); am.setValueAtTime(0, z + .002); am.linearRampToValueAtTime(1, T); dt.cancelScheduledValues(z); dt.setValueAtTime(0, z + .001) }   // (Build 75) barely turning again: what is left of it goes out in 6 ms before the line is set back (it was cut dead)
      else for (const q of [dt, am]) { holdAt(q, t); q.setValueAtTime(q === am ? 1 : 0, t) }
      this.pkJoin(s); fadeTo(s.dry.gain, t, 0, live ? .015 : .004); fadeTo(s.wet.gain, t, 1, live ? .015 : .004); p.tp = null; this.tapeGo(s, p, T, 0, beat, 0) } }
  else if (k === 'repeat') { const r = this.fx.rpt, u = this.pk.sub, q = this.pk.rtone; if (!r) return; clearTimeout(r.pkTm); route(r, true, t); if (was) p.subs = was.subs; this.rptHeld = true; this.rptLast = 0; p.ri = RPT_MID;   // REPEAT: played by hand, a beat going round while held
    if (u && !u.joined) wire([[u.gate.gain, 1], [u.fbk.gain, 0], [u.wet.gain, 0], [u.dry.gain, 1]], t); if (u) this.pkJoin(u);
    if (q) { if (!q.joined) wire([[q.lp.frequency, top], [q.hp.frequency, 20], [q.lp.Q, -3], [q.hp.Q, -3]], t); this.pkJoin(q); fadeTo(q.dry.gain, t, 0, .008); fadeTo(q.wet.gain, t, 1, .008) }
    this.punch(PK_RPT, true, true, beat, false, from); if (this.rptRoll) p.t0 = this.rptRoll.seam }
  if (again && (k === 'gate' || k === 'freeze' || k === 'repeat')) { p.key = ''; this.punchShape(k, 0, 0) } };   // (Build 72) pressed again while its last one still sounds: it starts from the middle, not from where the stick last left it
Audio.prototype.punchOff = function (k) { if (canHold(k)) return this.holdOff(k); const ac = this.ac, p = this.pkS && this.pkS[k], s = this.pk && this.pk[k]; if (!ac || !p || !p.held) return; p.held = false; const t = ac.currentTime, beat = 60 / this.bpm, top = Math.min(20000, ac.sampleRate * .45);
  if (k === 'repeat') { const r = this.fx.rpt, q = this.pk.rtone, e = this.rptLetGo(PK_TAP * beat, p); p.end = e; this.rptSubEnd(p, e); if (q && q.joined) { fadeTo(q.dry.gain, e - .004, 1, .004); fadeTo(q.wet.gain, e - .004, 0, .004); this.pkPart(q, e + .01) }
    if (r) { clearTimeout(r.pkTm); r.pkTm = setTimeout(() => { if (!this.wets.rpt && !(this.pkS.repeat && this.pkS.repeat.held) && this.fx.rpt === r) route(r, false, this.ac.currentTime) }, Math.max(0, (e - t) * 1000) + 20) } return }
  if (k === 'gate' && p.sw > t && p.prev) { s.osc.frequency.cancelScheduledValues(p.sw); [p.sw, p.per] = p.prev }   // a change not yet heard is taken back: it lets go on the gate it plays
  const te = p.end = k === 'gate' ? p.sw + Math.ceil((Math.max(t, p.t0 + PK_TAP * beat) - p.sw) / p.per - 1e-6) * p.per : this.pkEnd(p.t0, t); if (!s) return;
  if (k === 'echo') { fadeTo(s.send.gain, te, 0, .008); const ring = this.lite ? Math.min(PK_LITE, echoRing(s)) : echoRing(s); /* (Build 71) the audio thread full (the load guard, js/main.js): the echoes ring out sooner */ for (const v of s.vs) v.quiet = te + ring; fadeTo(s.wet.gain, te + ring, 0, .25); this.pkPart(s, te + ring + .25) }   // the echoes ring on to about -60 dB, then the return closes
  else if (k === 'filter') { const open = Math.max(.1, Math.min(.5, beat / 2)); fadeTo(s.lp.frequency, te, top, open, true); fadeTo(s.lp.Q, te, -3, open); fadeTo(s.hp.frequency, te, 20, open, true); fadeTo(s.hp.Q, te, -3, open); fadeTo(s.wet.gain, te, 1, open);
    fadeTo(s.dry.gain, te + open, 1, .01); fadeTo(s.wet.gain, te + open, 0, .01); this.pkPart(s, te + open + .01) }   // opens back over half a beat, then the plain path takes over
  else if (k === 'gate') { fadeTo(s.dry.gain, te, 1, .003); fadeTo(s.wet.gain, te, 0, .003); if (s.osc) { try { s.osc.stop(te + .05) } catch (e) {} s.oEnd = te } { const q = s.hp.frequency; holdAt(q, te + .006); q.setValueAtTime(20, te + .006); q.pk = null } this.pkPart(s, te + .06) }   // let go on a step, where the gate is open · (Build 72) its high-pass goes home once nothing of it is heard (left up, it fell from there as the next GATE opened: a thump 10 dB over the music)
  else if (k === 'wash') { const ring = this.lite ? PK_LITE : WASH_RING; fadeTo(s.send.gain, te, 0, .03); fadeTo(s.dry.gain, te, 1, .03); fadeTo(s.wet.gain, te + ring, 0, .2); s.drain = s.pre.delayTime.value + WASH_WIDE + .05; this.pkPart(s, te + ring + .2) }   // the hall rings out, then its return closes (Build 71: sooner, while the audio thread is full)
  else if (k === 'freeze') { fadeTo(s.fin.gain, te, 0, .02); fadeTo(s.dry.gain, te, 1, .05); fadeTo(s.wet.gain, te, 0, .5); for (const f of s.fbs) { holdAt(f.gain, te + .5); f.gain.setTargetAtTime(0, te + .5, .012) } this.pkPart(s, te + .52) }   // the music comes back on the grid as the cloud melts away · (Build 72) the melted cloud then goes out in the lines too: cut off in them, its edge was a click in the next FREEZE pressed within a sixth of a second
  else if (k === 'tape') { /* (Build 75, Zac 12-24: "when you release the tape stop effect, it should rev back into the beat, right? Like we should hear that tape stop effect basically
       in reverse to bring it back in") let go, the tape starts again at once and spins up to full speed on a beat line at least half a beat on (tapeRev), where the music drops back in */
    if (t - p.t0 < TAPE_TAP && p.tp && tapeAt(p.tp, t).d < .06 /* (Build 77) only a tape that is barely behind: tapped while still spinning back up from a hold it stood up to half a second behind, and the wobble brought all of that home in .3 s, the music at up to 3.5 times its speed. Such a tap now lets go as a hold does */) { if (s.lfo) { fadeTo(s.lg.gain, t, 0, .05); try { s.lfo.stop(t + .08) } catch (e) {} s.lfo = null } const tE = p.end = this.tapeNudge(s, p, t + .004); fadeTo(s.dry.gain, tE, 1, .01); fadeTo(s.wet.gain, tE, 0, .01); this.pkPart(s, tE + .02); return }   // (Build 76) a tap: a wobble, and the beat goes on
    const tE = p.end = Math.max(te, this.plan ? this.pkGrid(Math.max(t + .45 * beat, p.t0 + PK_TAP * beat), beat) : t + .45 * beat);
    if (s.lfo) { fadeTo(s.lg.gain, t, 0, .05); try { s.lfo.stop(t + .08) } catch (e) {} s.lfo = null } this.tapeRev(s, p, t + .004, tE);
    fadeTo(s.dry.gain, tE, 1, .015); fadeTo(s.wet.gain, tE, 0, .015); this.pkPart(s, tE + .02) } };   // the music drops back in on the grid, at its own speed, as the tape reaches it
Audio.prototype.punchLive = function (k) { const p = this.pkS && this.pkS[k]; return !!p && (p.held || (!!this.ac && this.ac.currentTime < p.end)) };   // (Build 69) held, or still sounding its let-go
Audio.prototype.pkEcho = function () { const P = this.plan; if (!P) return Math.min(1.9, 45 / this.bpm); const u = P.tick || P.unit, tri = Math.abs(u * this.bpm - 20) < .05; return Math.min(1.9, (tri || P.swing ? 2 : 3) * u) };   // (Build 69) the throw's echo: a dotted eighth, an eighth when swung, two triplet steps on TRIPLET
/* (Build 71) ECHO THROW to a new time: the send moves to the other voice, the echoes already ringing keep theirs.
   (Build 72, Zac 12-21: "huge nasty glitching sounds when I hold down echo throw and scroll my toggle around ... big crunch, chunky sounds") a voice still
   ringing used to have its lines SLID to the new time in 50 ms, everything inside them squashed or stretched with it — each time the stick crossed an
   edge. No line is ever slid now: a voice already at that time is simply used again; otherwise its old echoes fade out in 12 ms, its time is set in the
   silence, and each line's door opens again exactly when the first echo of the new time comes out of it, so nothing new is lost */
Audio.prototype.echoTo = function (s, D, t) { const o = 1 - s.av, v = s.vs[o], was = s.vs[s.av], Q = LOOP_EXTRA / this.ac.sampleRate; let T = t;
  if (Math.abs(v.D - D) > 1e-4) { if (t < v.quiet) { T = t + .014; for (const [d, x] of [[v.gl.gain, T + D], [v.gr.gain, T + 2 * D - Q]]) { fadeTo(d, t, 0, .012); d.setValueAtTime(0, x - .001); d.linearRampToValueAtTime(1, x + .004); d.pk = {t0: x - .001, t1: x + .004, v0: 0, v1: 1} } }
    v.D = D; for (const [q, x] of [[v.dl.delayTime, D], [v.dr.delayTime, D - Q]]) { holdAt(q, T); q.setValueAtTime(x, T) } }
  fadeTo(was.sv.gain, t, 0, .012); fadeTo(v.sv.gain, T, 1, .012); was.quiet = t + echoRing(s); v.quiet = Infinity; s.av = o };
/* (Build 72) WASH's way into the hall a sixteenth or an eighth late: the line is moved inside a 10 ms dip (it used to slide there, and a stick swept round bent the pitch of all that went into the hall) */
const WASH_EDGES = [.3, .75];
Audio.prototype.washPre = function (s, D, t) { if (Math.abs((s.preD || 0) - D) < 1e-6) return; s.preD = D; fadeTo(s.pg.gain, t, 0, .01); fadeTo(s.pg.gain, t + .011, 1, .01); const q = s.pre.delayTime; holdAt(q, t + .0105); q.setValueAtTime(D, t + .0105) };
/* (Build 71) the sticks on a held punch — x and y as the stick leans them, -1 to 1, up negative; every punch a pad (see the ladders above) */
Audio.prototype.punchShape = function (k, x, y) { const ac = this.ac, p = this.pkS && this.pkS[k], s = this.pk && this.pk[k]; if (!ac || !p || !p.held) return; x = fin(x, 0); y = fin(y, 0); { const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m } } if (canHold(k)) return this.holdShape(k, x, y);
  const t = ac.currentTime, beat = 60 / this.bpm, top = Math.min(20000, ac.sampleRate * .45), key = Math.round(x * 50) + ',' + Math.round(y * 50), u = Math.max(0, -y), dn = Math.max(0, y), l = Math.max(0, -x), r = Math.max(0, x);
  if (k === 'repeat') { const ri = pkRung(y, RPT_EDGES, p.ri); if (ri !== p.ri) { p.ri = ri; this.rptSub(p, RPT_LAD[ri]) }   // REPEAT: y the subdivision, on the grid · x its tone (left darker, right thinner)
    const q = this.pk.rtone; if (q && q.joined && key !== p.key) { p.key = key; fadeTo(q.lp.frequency, t, top * Math.pow(2, -5.2 * l), .05, true); fadeTo(q.hp.frequency, t, 20 * Math.pow(2, 6.3 * r), .05, true); fadeTo(q.lp.Q, t, -3 + 5 * l, .05); fadeTo(q.hp.Q, t, -3 + 5 * r, .05) } return }
  if (k === 'gate') { if (!s || !s.osc) return; const ri = pkRung(y, GATE_EDGES, p.ri); if (ri !== p.ri) { p.ri = ri; this.gateTo(s, p, GATE_LAD[ri] * p.st) }   // GATE: y how fast it chops, on the grid · x left gentler, right thinner
    if (key !== p.key) { p.key = key; const kd = 1 - .65 * l; fadeTo(s.dg.gain, t, kd, .05); fadeTo(s.vca.gain, t, 1 - kd * (1 - GATE_MEAN), .05); fadeTo(s.hp.frequency, t, 20 * Math.pow(2, 6.2 * r), .05, true) } return }
  if (k === 'echo' && s && t - (p.rt || 0) > .11) { const ri = pkRung(x, ECHO_EDGES, p.ri); if (ri !== p.ri) { p.ri = ri; p.rt = t; const D = this.echoLad(p.base)[ri]; if (Math.abs(s.vs[s.av].D - D) > 1e-4) this.echoTo(s, D, t) } }   // ECHO THROW: x the time, on the grid (Build 72: at once, then at most nine times a second — a stick swept round picks its way through the times instead of chopping them up)
  if (!s || key === p.key) return;
  if (k === 'tape') { if (t - (p.plan || 0) < .05) return; p.plan = t; p.key = key; this.tapeGo(s, p, t + .005, x < 0 ? .5 * l : .55 * r, beat * Math.pow(4, y), .12 * r); return }   // TAPE STOP: y how fast it brakes (up quick, down over a bar) · x where it settles (left a clean lower speed, right a wobbling one)
  p.key = key;
  if (k === 'filter') { const P = pkFilt(x, y, top), g = Math.max(.5, Math.min(2.5, Math.sqrt(s.e0 / Math.max(1e-6, this.pkFiltGain(P)))));   // FILTER: y the cutoff · x left a band, right resonance · its loudness kept to its dip
    fadeTo(s.hp.frequency, t, P[0], .05, true); fadeTo(s.hp.Q, t, P[1], .05); fadeTo(s.lp.frequency, t, P[2], .05, true); fadeTo(s.lp.Q, t, P[3], .05); fadeTo(s.wet.gain, t, g, .05) }
  else if (k === 'echo') {   // ECHO THROW: y up longer and wider, down shorter and darker
    const fb = PK_FB + .24 * u - .27 * dn, pn = .7 + .3 * u, lp = 3200 * Math.pow(2, .6 * u - 1.4 * dn); s.fb = fb; for (const v of s.vs) { for (const f of [v.fl, v.fr]) f.gain.setTargetAtTime(fb, t, .05); for (const w of [v.wl, v.wr]) w.frequency.setTargetAtTime(lp, t, .05); v.pl.pan.setTargetAtTime(-pn, t, .05); v.pr.pan.setTargetAtTime(pn, t, .05) } }
  else if (k === 'wash') { fadeTo(s.hp.frequency, t, 250 * Math.pow(2, 2.85 * u - 2.06 * dn + 1.3 * r), .06, true); fadeTo(s.lp.frequency, t, top * Math.pow(2, -4.1 * dn), .06, true); fadeTo(s.send.gain, t, WASH_SEND * (1 + .3 * u + .3 * dn + .2 * l + .6 * r), .06);   // WASH: up AIR, down DEEP, left the music sinks into the hall, right a bigger, brighter hall an eighth late
    fadeTo(s.dry.gain, t, 1 - .8 * l, .08); if (t - (p.wt || 0) > .06) { const wi = pkRung(r, WASH_EDGES, p.wi); if (wi !== p.wi) { p.wi = wi; p.wt = t; this.washPre(s, Math.min(1.5, wi * beat / (this.pkTri() ? 6 : 4)), t) } else p.wt = 0 } else p.key = '' }
  else if (k === 'freeze') { fadeTo(s.fin.gain, Math.max(t, p.capEnd), FR_IN * .6 * dn, .06); fadeTo(s.dry.gain, t, Math.max(0, Math.min(1, FR_DRY - .4 * u + .45 * dn)), .06);   // FREEZE: up it holds harder as the music falls away, down it keeps listening and lets go sooner · x left darker, right brighter and thinner
    for (const f of s.fbs) f.gain.setTargetAtTime(FR_FB + .002 * u - .09 * dn, Math.max(t, p.fbAt), .05); for (const q of s.lps) fadeTo(q.frequency, t, FR_LP * Math.pow(2, -2.7 * l + 1 * r), .06, true); fadeTo(s.hp.frequency, t, 20 * Math.pow(2, 4.6 * r), .06, true) } };
/* (Build 70) REPEAT's subdivisions: the stutter goes round a beat long; pushed, a piece of it is looped shorter on a line of its own (pk.sub), on that subdivision's own grid from the bar line (Build 71: the bar's, not the stutter's, so a triplet is a triplet) — the piece just reached plays once, then goes round */
Audio.prototype.rptSub = function (p, frac) { const R = this.rptRoll, s = this.pk.sub, ac = this.ac, P = this.plan; if (!R || !s || !ac || R.until !== Infinity) return; const L = R.slice, sl = Math.min(L, 60 / this.bpm * frac), r = .004, Q = LOOP_EXTRA / ac.sampleRate, t = ac.currentTime;
  const sr = ac.sampleRate, fr = x => whole(ac, x), now = Math.max(t + .012, R.seam), back = sl >= L - 1e-6, u = P ? P.tick || P.unit : L, g = back ? (P && P.swing ? 2 * u : u) : sl, t0 = P ? P.t0 : R.seam, a0 = t0 + Math.ceil((now - t0) / g - 1e-6) * g, a = fr(back ? this.rptMeet(p, a0, g) : a0), looping = !!this.rptSubAt(p, a);   // (Build 72) back to the whole stutter: on a step where the piece has ended · looping: what is really going round then (a change asked for but not yet begun is simply replaced; it used to count as begun, and the loop was cut dead)
    // (fr: on a whole sample, so a triplet's seams and its loop agree to the sample)
  for (const q of [s.gate.gain, s.fbk.gain, s.wet.gain, s.dry.gain, s.dl.delayTime]) holdAt(q, a - r);
  if (looping) { s.wet.gain.setValueAtTime(1, a - r); s.wet.gain.linearRampToValueAtTime(0, a); s.dry.gain.setValueAtTime(0, a - r); s.dry.gain.linearRampToValueAtTime(1, a) } else { s.wet.gain.setValueAtTime(0, a - r); s.dry.gain.setValueAtTime(1, a - r) }
  s.gate.gain.setValueAtTime(1, a - r); s.fbk.gain.setValueAtTime(0, a - r);   // the line hears the stutter afresh, from the piece's own lead-in on
  /* (Build 72) the piece plays once as it is; in its last 4 ms the line shuts and its loop opens, so what goes round ends in the lead-in to its own start: no step at the seam, on any pass
     (the door used to shut on one sample: a click at every pass on a held chord, and a very loud one when the piece's length fell between two samples) */
  if (sl < L - 1e-6) { const b = fr(a + sl); s.dl.delayTime.setValueAtTime(Math.max(.003, whole(ac, sl) - Q), a);
    for (const [q, off, on] of [[s.gate.gain, 1, 0], [s.fbk.gain, 0, 1], [s.wet.gain, 0, 1], [s.dry.gain, 1, 0]]) { q.setValueAtTime(off, b - r); q.linearRampToValueAtTime(on, b) } }
  p.sub = {s: sl, a, at: sl < L - 1e-6 ? fr(a + sl) : Infinity}; p.subs = (p.subs || []).filter(c => c.a < a - 1e-6).slice(-6).concat(p.sub) };
Audio.prototype.rptSubEnd = function (p, e) { const s = this.pk.sub, r = .004; if (!s || !s.joined) return; const looping = !!this.rptSubAt(p, e);   // (Build 70) let go: the second loop hands back at the same moment as the first
  for (const q of [s.gate.gain, s.fbk.gain, s.wet.gain, s.dry.gain, s.dl.delayTime]) holdAt(q, e - r);
  if (looping) { s.wet.gain.setValueAtTime(1, e - r); s.wet.gain.linearRampToValueAtTime(0, e); s.dry.gain.setValueAtTime(0, e - r); s.dry.gain.linearRampToValueAtTime(1, e) } else { s.wet.gain.setValueAtTime(0, e - r); s.dry.gain.setValueAtTime(1, e - r) }
  s.gate.gain.setValueAtTime(1, e); s.fbk.gain.setValueAtTime(0, e); s.dl.delayTime.setValueAtTime(.5, e + .005); p.subs = (p.subs || []).filter(c => c.a < e - 1e-6).concat({s: Infinity, a: e, at: Infinity}); this.pkPart(s, e + .01) };   // (Build 72) the hand-back is noted as well, so REPEAT pressed again before it knows what is still going round
/* (Build 70) GATE to a new chop: the change waits for the moment its old and its new chop begin together, so the gate never stutters */
Audio.prototype.gateTo = function (s, p, per) { const ac = this.ac, P = this.plan, t = ac.currentTime, t0 = P ? P.t0 : p.sw; if (!(per > 0)) return;
  if (p.sw > t && p.prev) { s.osc.frequency.cancelScheduledValues(p.sw); [p.sw, p.per] = p.prev }
  for (let k = Math.ceil((t + .015 - p.sw) / p.per - 1e-6), n = 0; n < 400; k++, n++) { const a = p.sw + k * p.per, q = (a - t0) / per; if (Math.abs(q - Math.round(q)) * per < 2e-5) { p.prev = [p.sw, p.per]; s.osc.frequency.setValueAtTime(1 / per, a); p.sw = a; p.per = per; return } } };
/* (Build 70) TAPE STOP: where the tape is at t (its speed v, and how far behind it reads, d), from the plan it is on (Build 71: any speed it settles at, and a wobble) */
/* (Build 76, Zac 12-24: "if you just click, instant click, as fast as you can on tape stop, it should just do a wobble ... Keep the beat going") A TAP ON TAPE STOP:
   let go within TAPE_TAP of the press, the tape is only nudged. Its lag swells a few hundredths of a second and comes back to nothing, twice, the second time smaller:
   the pitch dips, swings a little over, dips again and is home. The lag ends at exactly 0, so the music is where it always was: no stop, no rev, no beat lost.
   P.wob: the swells as knots [time, lag, how fast the lag grows], a smooth curve through them (cubic Hermite), so the speed never jumps */
/* (Build 83) the brake takes hold gently: for the length of a click the tape loses only 3% of its speed, then it brakes in earnest and stops exactly when it always did */
const TAPE_SOFT = .16, TAPE_EASE = .03, TAPE_TAP = .18, tapeWob = (P, t) => { const K = P.wob, z = K.length - 1; if (t >= K[z][0]) return {v: 1, d: 0}; let i = 0; while (i < z - 1 && t >= K[i + 1][0]) i++;
  const [t0, a, ra] = K[i], [t1, b, rb] = K[i + 1], L = t1 - t0, u = Math.max(0, Math.min(1, (t - t0) / L)), w = u * u, q = w * u, d = a * (2 * q - 3 * w + 1) + ra * L * (q - 2 * w + u) + b * (3 * w - 2 * q) + rb * L * (q - w);
  return d <= 0 ? {v: 1, d: 0} : {v: 1 - (a * (6 * w - 6 * u) + b * (6 * u - 6 * w)) / L - ra * (3 * w - 4 * u + 1) - rb * (3 * w - 2 * u), d} };
const tapeAt = (P, t) => { if (!P) return {v: 1, d: 0}; if (P.wob) return tapeWob(P, t); if (P.rev && t < P.tE) { const L = P.tE - P.t0, u = Math.max(0, (t - P.t0) / L); return {v: P.v0 + (1 - P.v0) * u * u * (3 - 2 * u), d: Math.min(P.cap, P.d0 + L * (1 - P.v0) * (u - u * u * u + u * u * u * u / 2))} }   // (Build 75) spinning back up (tapeRev): its own curve, so TAPE STOP pressed again brakes on from exactly where the tape is
  if (P.pre && t < P.t0) { const q = P.pre, u = Math.max(0, t - q.t), k = q.k; return {v: q.v - k * u, d: q.d + (1 - q.v) * u + k * u * u / 2} }
  if (t <= P.tE) { const u = Math.max(0, t - P.t0); return {v: P.v0 + P.sl * u, d: P.d0 + (1 - P.v0) * u - P.sl * u * u / 2} } const u = t - P.tE;
  if (!(P.vE > 0)) return {v: 0, d: P.dE}; const d = Math.min(P.cap, P.dE + (1 - P.vE) * u); return {v: P.vE, d} };
/* (Build 71) the tape from wherever it is to a speed vE (0 = stopped and silent), gliding at 1/T a second, then held there — wobbling by A, once a beat, if A — drawn in steps of at least 5 ms · (Build 72) each ending in the middle of the browser's own block of 128 samples: one that ended on its edge now and then left a sample out of place, a faint tick */
Audio.prototype.tapeGo = function (s, p, t, vE, T, A) { const ac = this.ac, beat = 60 / (this.bpm > 0 ? this.bpm : 120), at = tapeAt(p.tp, t), v0 = fin(at.v, 1), d0 = fin(at.d, 0); vE = Math.max(0, Math.min(.9, fin(vE, 0))); T = Math.max(.02, fin(T, beat)); A = Math.max(0, Math.min(vE * .9, fin(A, 0)));
  const far = Math.abs(vE - v0) * T, len = !(vE > 0) && far > this.pkStep() / 2 ? this.pkLand(t, far) : far, tE = t + len, h = !(vE > 0) && v0 > .9 ? Math.max(0, Math.min((p.t0 || 0) + TAPE_SOFT - t, len * .35)) : 0, k = TAPE_EASE / TAPE_SOFT, v1 = v0 - k * h, d1 = d0 + (1 - v0) * h + k * h * h / 2, lg = len - h, sl = lg > 0 ? (vE - v1) / lg : 0, cap = TAPE_MAX - .05, amp = v => { const q = Math.min(1, Math.max(0, v) / .12); return q * q * (3 - 2 * q) }, dt = s.dl.delayTime, am = s.amp.gain, w = 2 * Math.PI / beat;
  /* (Build 72) the line being drawn is finished as far as t, then the new plan goes on from there (held and set again mid-line, the browser now and then put one sample a millisecond off: a loud tick while the stick moved) */
  const out = d0 >= cap; dt.cancelScheduledValues(t); dt.linearRampToValueAtTime(Math.min(cap, d0), t); if (out) { holdAt(am, t); am.setValueAtTime(0, t) } else { am.cancelScheduledValues(t); am.linearRampToValueAtTime(amp(v0), t) }
  const P = p.tp = {t0: t + h, v0: v1, d0: d1, pre: h > 0 ? {t, v: v0, d: d0, k} : null, sl, tE, vE, cap, dE: Math.min(cap, d1 + (1 - v1) * lg - sl * lg * lg / 2)}, n = Math.ceil(len / Math.max(.005, len / 120));   // (dE, where the glide ends, is known before it is drawn)
  for (let i = 1; i <= n; i++) { const q = i === n ? tE : (Math.round(((t + len * i / n) * ac.sampleRate - 64) / 128) * 128 + 64.5) / ac.sampleRate, x = tapeAt(P, q); dt.linearRampToValueAtTime(fin(Math.min(cap, x.d), P.dE), q); am.linearRampToValueAtTime(fin(amp(x.v), 0), q) }
  /* (Build 72) the wobble: one slow wave for as long as the punch is held, its depth faded as the stick asks (it was stopped, and the line's time put back in its place, each time the stick moved: the two were never on the same sample, a loud click up to twenty times a second) */
  if (A > 0 && !s.lfo) { const o = ac.createOscillator(), one = ac.createConstantSource(), lg = s.lg = ac.createGain(); o.frequency.value = 1 / beat; lg.gain.value = 0; o.connect(lg); one.connect(lg); lg.connect(dt); o.start(t); one.start(t);
    s.lfo = {disconnect: () => { try { o.stop(); one.stop() } catch (e) {} lg.disconnect() }, stop: x => { o.stop(x); one.stop(x) }} }
  if (s.lfo) fadeTo(s.lg.gain, t, A / w, .15);
  if (!(vE > 0)) { dt.setValueAtTime(P.dE, tE); return }   // stopped and silent: it waits there
  const H = (cap - P.dE) / (1 - vE); dt.linearRampToValueAtTime(cap, tE + H); am.setValueAtTime(fin(amp(vE), 1), tE + H); am.linearRampToValueAtTime(0, tE + H + .05) };   // at that speed until the tape runs out of lag (eight seconds behind), then quiet
/* (Build 75) THE TAPE STARTS AGAIN (TAPE STOP let go): from wherever it is (stopped and silent, or still braking) it spins back up — slow, then catching, the way a motor
   gathers — and reaches full speed at tE, the beat line where the music drops back in. Its level comes up with its speed, as on the way down. (A tape gathering speed
   falls further behind as it goes, so it cannot land on the beat by itself: the music takes over there, on the grid, as the tape reaches its own speed.) Drawn in the
   same steps as tapeGo, each ending in the middle of a 128-sample block */
Audio.prototype.tapeRev = function (s, p, t, tE) { const ac = this.ac, at = tapeAt(p.tp, t), v0 = Math.max(0, Math.min(1, fin(at.v, 0))), d0 = fin(at.d, 0), len = Math.max(.03, tE - t), cap = TAPE_MAX - .05,
    amp = v => { const q = Math.min(1, Math.max(0, v) / .12); return q * q * (3 - 2 * q) }, dt = s.dl.delayTime, am = s.amp.gain,
    Sg = u => u * u * (3 - 2 * u), Ig = u => u * u * u - u * u * u * u / 2, vAt = u => v0 + (1 - v0) * Sg(u), dAt = u => Math.min(cap, d0 + len * (1 - v0) * (u - Ig(u)));   // the speed's rise (an S) and the lag it gathers
  const out = d0 >= cap; dt.cancelScheduledValues(t); dt.linearRampToValueAtTime(Math.min(cap, d0), t); if (out) { holdAt(am, t); am.setValueAtTime(0, t) } else { am.cancelScheduledValues(t); am.linearRampToValueAtTime(amp(v0), t) }   // (a tape that had run out was already quiet: it comes up from there)
  const n = Math.ceil(len / Math.max(.005, len / 120));
  for (let i = 1; i <= n; i++) { const q = i === n ? tE : (Math.round(((t + len * i / n) * ac.sampleRate - 64) / 128) * 128 + 64.5) / ac.sampleRate, u = Math.min(1, Math.max(0, (q - t) / len));
    dt.linearRampToValueAtTime(fin(dAt(u), d0), q); am.linearRampToValueAtTime(fin(amp(vAt(u)), 1), q) }
  p.tp = {t0: t, v0, d0, sl: (1 - v0) / len, tE, vE: 1, cap, dE: dAt(1), rev: true} };
/* (Build 76) the nudge, from wherever the tap left the tape (speed v0, lag d0): on down to a clear dip (at least TAPE_DIP slow, at any tempo), back over, a third of
   that again, and home. Returns when it is over. Drawn like tapeGo and tapeRev */
/* (Build 83, Zac 12-29: "a tiny click down on the tape stop ... should be super subtle. just a little wobble, its too intense right now") it was .15 / .13, and the brake itself had already dug in by the time a click let go: see TAPE_SOFT */
const TAPE_DIP = .035, TAPE_OVER = .03;
Audio.prototype.tapeNudge = function (s, p, t) { const ac = this.ac, at = tapeAt(p.tp, t), v0 = Math.max(0, fin(at.v, 1)), d0 = Math.max(0, fin(at.d, 0)), r0 = 1 - v0, dt = s.dl.delayTime, am = s.amp.gain, amp = v => { const q = Math.min(1, Math.max(0, v) / .12); return q * q * (3 - 2 * q) },
    a = .07, D = Math.max(d0 + r0 * a / 2, d0 + TAPE_DIP * a / 1.5), b = Math.max(.1, Math.min(.3, 1.5 * D / TAPE_OVER)), c = .085, D2 = TAPE_DIP / 2 * c / 1.5,
    K = [[t, d0, r0], [t + a, D, 0], [t + a + b, 0, 0], [t + a + b + c, D2, 0], [t + a + b + 2.2 * c, 0, 0]], tE = K[4][0], P = {t0: t, tE, wob: K}, len = tE - t, n = Math.ceil(len / .004);
  dt.cancelScheduledValues(t); dt.linearRampToValueAtTime(d0, t); am.cancelScheduledValues(t); am.linearRampToValueAtTime(amp(v0), t);
  for (let i = 1; i <= n; i++) { const q = i === n ? tE : (Math.round(((t + len * i / n) * ac.sampleRate - 64) / 128) * 128 + 64.5) / ac.sampleRate, x = tapeAt(P, q); dt.linearRampToValueAtTime(fin(x.d, 0), q); am.linearRampToValueAtTime(fin(amp(x.v), 1), q) }
  p.tp = P; return tE };
/* (Build 70) THE LAST GUARD: a punch can never throw into the game or leave a half-set graph unreported — a failure is counted (pkErr) and the punch let go */
for (const nm of ['punchOn', 'punchOff', 'punchShape']) { const f = Audio.prototype[nm]; Audio.prototype[nm] = function (k, ...a) { try { return f.call(this, k, ...a) } catch (e) { this.pkErr = {n: ((this.pkErr || {}).n || 0) + 1, what: nm + ' ' + k + ': ' + (e && e.message || e)}; if (nm !== 'punchOff') { try { const p = this.pkS && this.pkS[k]; if (p && p.held) this.punchOff(k) } catch (x) {} } } } }
/* (Build 82) which way the bass goes (see THE CLEAN BASS) · (Build 88) a clean bass is clean under every punch and every effect held on a button; the ways carry the same sound, so 12 ms from one to the other is not heard */
Audio.prototype.bassWay = function (dry) { dry = !!dry; if (!this.bw || this.bDry === dry) return; this.bDry = dry; this.bassMix() };
/* (Build 83, Zac 12-29) THE BASS'S OWN EFFECTS: v = [VOLUME -10..10, PUMP 0..10, DISTORTION 0..10, TONE 0..10 (5 = as it is)], or null for none (the BASS engine itself, js/effects.js ArpBfx). Until one of them first leaves home the processor
   is not made, and nothing about the bass has changed. bfxHome: as it is */
const bfxHome = v => !v || !v[0] && !v[1] && !v[2] && v[3] === 5, bfxVol = v => v <= -10 ? 0 : Math.pow(10, v * 1.2 / 20);
Audio.prototype.bassFx = function (v, force) { const k = bfxHome(v) ? '' : v.join(); if (!force && k === (this.bfxK || '')) return; this.bfxK = k; this.bfxV = k ? v.slice() : null; const b = this.bw, ac = this.ac; if (!b || !ac) return; v = this.bfxV || [0, 0, 0, 5]; const t = ac.currentTime, first = !b.fx;
  if (first) { if (!k) return; if (!this.mkFx) return;   // (no audio thread yet: upgradeFx comes back here)
    const n = b.fx = this.mkFx('arp-bfx', {}); b.out.disconnect(b.tail); b.out.connect(n); n.connect(b.tail); this.posRun('bfx', t) }
  const P = b.fx.parameters; for (const [q, x] of [['a0', v[2] / 10], ['a1', v[1] / 10], ['ton', (v[3] - 5) / 5], ['vol', bfxVol(v[0])]]) { const p = P.get(q); p.cancelScheduledValues(t); if (t < .05) p.setValueAtTime(x, 0); else p.setTargetAtTime(x, t, .015) } };
Audio.prototype.bassMix = function () { const b = this.bw, P = this.pk, ac = this.ac; if (!b || !P || !ac || !P.echo) return; const way = this.bDry ? 'clean' : 'full'; if (way === b.way) return; b.way = way;   // (Build 88) clean: round the racks AND the punches, through its own SWIRL, in at the very end of the chain
  if (!b.wired) { b.wired = true; const s = P.swirl, z = s.bass; b.tail.connect(b.duck); b.duck.connect(b.clean); b.clean.connect(z.inp); z.out.connect(this.chainOut);
    if (s.live) { this.pkJoin(z); z.dry.gain.value = 0; z.wet.gain.value = s.g || 1 } }   // (wired while the stick leans: it takes the lean as it stands)
  const t = ac.currentTime; for (const k of ['full', 'clean']) { const p = b[k].gain, v = k === way ? 1 : 0; if (this.offline) { p.value = v; continue } holdAt(p, t); p.linearRampToValueAtTime(v, t + .012) } };
Audio.prototype.pkLevel = function (k) { if (k === 'repeat') { const r = this.fx.rpt; return r && this.punchLive('repeat') ? r.wet.gain.value : 0 } const s = this.pk && this.pk[k]; return s && s.joined ? (s.send ? s.send.gain.value / (k === 'wash' ? WASH_SEND : PK_SEND) : s.wet.gain.value) : 0 };   // (Build 69) how far a punch is in, for the pictures
/* SWIRL (Build 69): the right stick leans the sound through a filter, always live on the play screen — up HIGH-PASS, down LOW-PASS, left RADIO (a narrow resonant band), right PEAK (a resonant boost that rises and falls with the stick's height); in between they blend; loudness-matched; centred, a plain wire */
const SW_HZ = [...Array(24).keys()].map(i => 60 * Math.pow(12000 / 60, i / 23)), SW_PINK = 1 / 24;   // (Build 69) where SWIRL weighs its loudness: equal weight per step of pitch, 60 Hz to 12 kHz
const SW_EASE = .42, swirlSet = (x, y) => { const e = v => Math.pow(Math.max(0, v), SW_EASE), u = Math.max(0, -y), d = Math.max(0, y), l = Math.max(0, -x), r = Math.max(0, x);   // (Build 72) e: the corner leaves the edge of hearing at once (it crossed the empty bottom and top octaves first: the first half of a lean up did nothing on a lead); a full lean is where it was
  return [[20 * Math.pow(2, Math.min(6.9, 6.9 * e(u) + 5.1 * e(l))), Math.min(7, -3 + 8 * u + 10 * l)], [20000 / Math.pow(2, Math.min(5.8, 5.8 * e(d) + 3.2 * e(l))), Math.min(7, -3 + 9 * d + 10 * l)], [1200 * Math.pow(2, -1.5 * y), 3, 13 * r]] };   // (Build 69) [high-pass Hz, Q dB] · [low-pass Hz, Q dB] · [peak Hz, Q, dB]
Audio.prototype.swirlGain = function (x, y) { const s = this.pk.swirl, P = swirlSet(x, y), f = new Float32Array(SW_HZ), m = new Float32Array(24), ph = new Float32Array(24), pw = new Float32Array(24).fill(1);
  s.probe.forEach((q, i) => { const v = P[i]; q.frequency.value = Math.min(v[0], this.ac.sampleRate * .49); q.Q.value = v[1]; if (i === 2) q.gain.value = v[2]; q.getFrequencyResponse(f, m, ph); for (let k = 0; k < 24; k++) pw[k] *= m[k] * m[k] });
  let e = 0; for (let k = 0; k < 24; k++) e += pw[k] * SW_PINK; return e };
Audio.prototype.swirlTo = function (x, y, init) { const ac = this.ac, s = this.pk && this.pk.swirl; if (!ac || !s) return; let mg = Math.hypot(x, y); if (mg > 1) { x /= mg; y /= mg; mg = 1 } if (mg < .001) { x = 0; y = 0; mg = 0 }
  const key = Math.round(x * 200) + ',' + Math.round(y * 200); if (key === s.key) return; s.key = key; const t = ac.currentTime, P = swirlSet(x, y);
  if (s.e0 === undefined) s.e0 = this.swirlGain(0, 0);
  const set = (q, v, tc) => { if (init) q.value = v; else q.setTargetAtTime(v, t, tc) };
  for (const z of s.bass ? [s, s.bass] : [s]) z.f.forEach((q, i) => { set(q.frequency, Math.min(P[i][0], ac.sampleRate * .49), .015); set(q.Q, P[i][1], .015); if (i === 2) set(q.gain, P[i][2], .015) });   // (Build 88) and the clean bass's own three
  if (init) return; s.at = mg ? [x, y] : null; const both = s.bass && this.bw && this.bw.wired ? [s, s.bass] : [s];
  if (mg) { const g = Math.max(.35, Math.min(3.2, Math.sqrt(s.e0 / Math.max(1e-6, this.swirlGain(x, y)))));   // the same loudness as the plain sound (within its limits)
    s.g = g; if (!s.live) { s.live = true; for (const z of both) { this.pkJoin(z); for (const q of [z.dry.gain, z.wet.gain]) q.pk = {t0: 0, t1: 0, v0: q.value, v1: q.value}; fadeTo(z.dry.gain, t, 0, .012); fadeTo(z.wet.gain, t, g, .012) } } else for (const z of both) fadeTo(z.wet.gain, t, g, .03) }   // (leaned again while it was going home: from where the two stand now)
  else if (s.live) { s.live = false; for (const z of both) { fadeTo(z.wet.gain, t, 1, .06); fadeTo(z.dry.gain, t + .08, 1, .012); fadeTo(z.wet.gain, t + .08, 0, .012); this.pkPart(z, t + .095) } } };   // centred: the filter glides home, then the plain path takes over
/* TREMOLO, on the beat: full on each eighth note, dipping in its second half, with soft edges (no clicks). The depth follows the dial:
   10% = a gentle pulse, 100% = a hard chop. Planned bar by bar like REPEAT, so it can never drift off the beat. */
Audio.prototype.trem = function (from) { const s = this.fx.trem; if (!this.ac || !s) return; const P0 = this.plan;
  if (s.node) { const pr = s.node.parameters, t0 = this.ac.currentTime, at = P0 ? Math.max(t0, P0.t0) : t0; if (!this.lv.trem) pr.get('depth').setValueAtTime((this.wets.trem || 0) / 100, this.tremHold && P0 ? at : t0); this.tremHold = false; if (P0) { pr.get('anchor').setValueAtTime(P0.t0, at); pr.get('rate').setValueAtTime((SPD[this.dlNow('mspd')] || 1) / P0.pulse, at) } return }   // (2.32) the audio thread draws it, from the bar line
  const g = s.vca.gain, now = this.ac.currentTime + .01, P = this.plan, w = this.wets.trem;
  const t = Math.max(now, from || now); g.cancelScheduledValues(t); g.setTargetAtTime(1, t, .01);
  if (!P || !(w > 0)) return; const lo = 1 - Math.min(.95, w / 100), end = P.t0 + P.len, pl = P.pulse / (SPD[this.fxp.mspd] || 1);   // (Build 69) pl: the pulse at MOTION's SPEED
  for (let p = P.t0 + Math.max(0, Math.floor((t - P.t0) / pl + 1e-6)) * pl; p < end - .001; p += pl) { if (p >= t) g.setTargetAtTime(1, p, .004); if (p + pl * .5 >= t) g.setTargetAtTime(lo, p + pl * .5, .01) } };   // a plan that arrives mid-pulse still dips that pulse
/* the drum knobs. i: 0 FILTER (-10..10) · 1 DRIVE · 2 SMASH · 3 RANDOM · 4 REVERB · 5 DELAY (0..10) · 6 VOLUME · 7 TUNE (-10..10)   (Build 67 audit: all eight) */
/* (Build 67 audit) TAPE and its tape stop left the instrument in 2.41.1: everything plays at full speed. tapeSpeed() stays as the one place the speed is read. */
Audio.prototype.tapeSpeed = function () { return 1 };   // (TAPE and its tape stop left in 2.41.1 — everything plays at full speed; the calls stay, harmless)
Audio.prototype.setDrumFx = function (i, v) { this.dfx[i] = v; const D = this.dk; if (!this.ac || !D) return; if (i === 5 && v) D.eHot = true; const t = this.ac.currentTime, x = Math.abs(v) / 10;
  if (i === 0) for (const q of D.hf ? [D, D.hf] : [D]) { q.lp.frequency.setTargetAtTime(v < 0 ? 20000 * Math.pow(420 / 20000, x) : 20000, t, .03); q.hp.frequency.setTargetAtTime(v > 0 ? 20 * Math.pow(2200 / 20, x) : 20, t, .03) }
  /* (2.25.1, Zac 12-15: "turned them up a bit and it's clipping like crazy"): both are LEVEL-MATCHED — turning them changes the character, not
     the loudness, so the master limiter never gets slammed. DRIVE = warm tape-ish saturation with its fizz rolled off; SMASH = gentler parallel squash */
  else if (i === 1) { D.pre.gain.setTargetAtTime(1 + 2.6 * x, t, .02); D.wet.gain.setTargetAtTime(x * .62 / (1 + 1.4 * x), t, .02); D.dry.gain.setTargetAtTime(1 - .62 * x, t, .02); D.wTone.frequency.setTargetAtTime(9000 - 3500 * x, t, .02) }
  else if (i === 2) { D.cWet.gain.setTargetAtTime(x * .32, t, .02); D.cDry.gain.setTargetAtTime(1 - .45 * x, t, .02) }
  else if (i === 3) { if (!(v > 0)) this.drumRepeatOff() }   // (Build 67 audit) RANDOM: a new chance counts from the next bar line (every step of the dial used to throw the dice again for the bar that was playing, and cut a variation in progress); 0 stops one at once
  else if (i === 4) D.vSend.gain.setTargetAtTime(x * .9, t, .03)   // REVERB: how much of the drums go into the room
  else if (i === 5) { D.eSend.gain.setTargetAtTime(x * .7, t, .03); D.eFb.gain.setTargetAtTime(.22 + .3 * x, t, .05) }   // DELAY: more of it, and more repeats
  else if (i === 6) { const p = D.vol.gain; p.cancelScheduledValues(t); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(v <= -10 ? 0 : Math.pow(10, v * 1.2 / 20), t + .03) }   // VOLUME: ±12 dB, all the way down = silent
  else if (i === 7) this.dTune = Math.pow(2, v / 2 / 12) };   // TUNE: ±5 semitones, the next hit on
/* DRUM RANDOM (2.25.1, was REPEAT — Zac 12-15: "too frequent and predictable ... 1 = 10% chance of variation at random. musical and within the beat.
   a stutter. a beat repeat. a drop out."). Each bar rolls the dice: the dial is the chance that this bar gets a variation (1 = 10%, 5 = 50%,
   10 = every bar). A variation always lands on the beat, mostly at the end of the phrase where a drummer would put a fill:
     STUTTER   the last beat's first sixteenth repeated (or an eighth at the low end)
     REPEAT    the third beat played again over the fourth
     ROLL      the last half bar rolls in thirty-seconds → sixteenths (dial 6 and up)
     DROPOUT   the drums fall away for the last beat (or two), then crash back in on the one
     HALF      the last half bar replays its first eighth twice, a lazy half-time feel
   Every splice has a 6 ms fade and every loop seam a short soft dip, so nothing ever clicks. */
Audio.prototype.drumRepeat = function () { const D = this.dk, P = this.plan, v = this.dfx[3]; if (!this.ac || !D || !P || !(v > 0)) return; if (D.stk && (D.stk.z || D.stk.loop || D.stk.step)) return;   // (Build 88) the stick's stutter has the loop: no variation is written over it
  if (Math.random() >= v / 10) return;
  const u = P.tick || 60 / this.bpm / 4, n = Math.max(4, Math.round(P.len / u)), now = this.ac.currentTime + .02, r = .006, beat = Math.round(60 / this.bpm / u), sw = P.swing ? 2 : 1;   // (2.45.1: the groove's ticks — triplets on TRIPLET — and whole swung pairs)
  const kinds = ['stutter', 'stutter', 'repeat', 'dropout', 'half'].concat(v >= 6 ? ['roll', 'repeat', 'dropout'] : []), kind = kinds[Math.floor(Math.random() * kinds.length)];
  const at = s0 => P.t0 + s0 * u;
  const Q = LOOP_EXTRA / this.ac.sampleRate;
  /* (Build 67 audit) join: 1 = another loop follows straight on (ROLL) and the door stays shut at this one's end · 2 = this loop carries on from the
     one before it: no door — the new, shorter slice is cut at the loop's own seam, inside a 3 ms dip of the wet AND of the feedback, so the splice
     is neither heard nor written into the loop (two loops used to open and shut on the same instants: two hard steps, replayed on every pass) */
  const loop = (s0, len, slice, join) => { const a = at(s0), e = Math.min(P.t0 + P.len, a + len * u); if (s0 <= 0 || a < now || e - a < slice * .99) return false;
    if (join === 2) { const q = a - Q; for (const [p, c] of [[D.rWet.gain, q], [D.fbk.gain, a]]) { p.setValueAtTime(1, c - .003); p.linearRampToValueAtTime(0, c); p.linearRampToValueAtTime(1, c + .003) } D.dl.delayTime.setValueAtTime(Math.max(.003, slice - Q), q) }   // (Build 67 audit) the feedback hears the line one render block late — Q — so its dip sits that much after the wet's
    else D.dl.delayTime.setValueAtTime(Math.max(.003, slice - Q), a - r - .008);
    for (const [p, on, off] of [[D.gate.gain, 0, 1], [D.fbk.gain, 1, 0], [D.rWet.gain, 1, 0], [D.rDry.gain, 0, 1]]) { if (join !== 2) { p.setValueAtTime(off, a - r); p.linearRampToValueAtTime(on, a) } if (join !== 1) { p.setValueAtTime(on, e - r); p.linearRampToValueAtTime(off, e) } }
    for (let q = a + slice - Q; q < e - .012; q += slice) { D.rWet.gain.setValueAtTime(1, q - .005); D.rWet.gain.linearRampToValueAtTime(.3, q); D.rWet.gain.linearRampToValueAtTime(1, q + .005) } return true };   // (the seam comes round Q early: the first pass through the line is that much short)
  const drop = (s0, len) => { const a = at(s0), e = Math.min(P.t0 + P.len, a + len * u); if (a < now) return;
    D.rDry.gain.setValueAtTime(1, a - .012); D.rDry.gain.linearRampToValueAtTime(0, a); D.rDry.gain.setValueAtTime(0, e - r); D.rDry.gain.linearRampToValueAtTime(1, e) };
  if (kind === 'stutter') loop(n - beat, beat, Math.max(sw, v <= 3 ? 2 : 1) * u);
  else if (kind === 'repeat') loop(n - beat, beat, beat * u);
  else if (kind === 'roll') { const a2 = at(n - beat), two = Math.min(P.t0 + P.len, a2 + beat * u) - a2 >= u / 2 * .99;   // (Build 67 audit) two: the second half fits — only then may the first leave its door shut
    if (loop(n - 2 * beat, beat, u, two ? 1 : 0)) { if (two) loop(n - beat, beat, u / 2, 2) } else loop(n - beat, beat, u / 2) }
  else if (kind === 'dropout') drop(n - (v >= 6 && Math.random() < .4 ? 2 * beat : beat), v >= 6 ? 2 * beat : beat);
  else loop(n - 2 * beat, 2 * beat, 2 * u);
  this.lastDrumVar = kind };
const holdAt = (p, t) => { if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t) } };   /* (Build 67 audit) without cancelAndHold the value is pinned where it stands: a plain cancel let a gain caught mid-ramp jump back */   // stop a gain's plan where it stands (not back at the start of a ramp)
Audio.prototype.drumRepeatOff = function () { this.dvT0 = NaN; const D = this.dk; if (!this.ac || !D) return; const t = this.ac.currentTime; if (D.stk) { D.stk.loop = D.stk.step = null; D.stk.fresh = t; D.dl.delayTime.cancelScheduledValues(t) }   // (Build 88) and the stick's stutter with it: still leaned, it takes a new piece on the next line
  for (const [p, v] of [[D.gate.gain, 1], [D.fbk.gain, 0], [D.rWet.gain, 0], [D.rDry.gain, 1]]) { holdAt(p, t); p.setTargetAtTime(v, t, .004) } };
Audio.prototype.repeatOff = function () { this.rptRoll = null; this.rptKill(); const s = this.fx.rpt; if (!this.ac || !s) return; const t = this.ac.currentTime;
  for (const [p, v] of [[s.gate.gain, 1], [s.fbk.gain, 0], [s.wet.gain, 0], [s.dry.gain, 1]]) { holdAt(p, t); p.setTargetAtTime(v, t, .004) } };
/* DRUMS (2.39, Zac 12-16: "as good as an OP-XY kit"). Zac recorded hits from his OP-XY as the REFERENCE: each voice here was measured
   against one of them (pitch, its fall, and the level of twelve frequency bands every 4 ms as it dies away) and rebuilt from the engine's own
   pieces — swept sines, filtered noise and the six-square METAL — until the two shapes matched. No sound from the recordings is in the game:
   only these numbers, and every hit is synthesized from them as it plays.
   kind: 0 kick · 1 snare (quiet = ghost) · 2 closed hat · 3 open hat · 4 ride · 5 TICK (a rim click) · 6 SWELL · 7 FELT KICK (the soft kit's kick)
   · 8 9 10 low, mid, high TOM · 11 REVERSE.
   soft = the SOFT KIT (ABSTRACT, CINEMATIC, DRIFT): the snare is a brush (Zac 12-16: "that tambo hit could be the brushed snare"), the hats
   are a shaker, the kick is the felt kick, and the toms are the one tom Zac picked a semitone apart (Zac 12-16: "the last one for a potential
   TOM ... pitch it up or down a semi-tone"). */
const DRUM_LEVEL = .5;
const METAL = [205.3, 304.4, 369.6, 522.7, 540, 800];   // the classic six: no two of them agree, so together they shimmer
/* a layer: ['s', start Hz, rest Hz, glide (s), level, attack, decay] — a sine that falls from start to rest
            ['n', l/h/b (low-, high-, band-pass), Hz, Q, level, attack, decay, delay?] — filtered noise
            ['m', pitch ×, band-pass Hz, high-pass Hz, Q, level, attack, decay] — the METAL squares
   level rises in a straight line over the attack, then dies away with the decay as its time constant */
/* THE CLAP (Build 56): hands, the way a 909 makes them — three quick bursts of filtered noise about ten milliseconds apart (the hands not quite
   together), then the room: a short band of noise that rings off; a touch of air on top */
const CLAP = [['n','b',1150,1.4,0.5,0.0008,0.007],['n','b',1150,1.4,0.5,0.0008,0.007,0.011],['n','b',1100,1.3,0.55,0.0008,0.008,0.021],['n','b',1050,1.0,0.2,0.0015,0.075,0.031],['n','h',2600,0.7,0.06,0.001,0.05,0.031]];
/* (Build 83, Zac 12-29: "I just turned the level on full for my drum beat and everything just totally crashed. The clock broke, it's glitching, it's buzzing") a hat was six oscillators, and FULL strikes hats all through the
   bar: the most work in the drums, more than a handheld can do beside an arp. The six squares are drawn once, at twice 48 kHz with nothing over 20 kHz, and every hat plays that: one source in place of six and their sum, the same
   metal from the same phase. Until it is drawn (a moment after the start) a hat is made the old way */
const METAL_B = {}, METAL_S = 2.45, SQ_K = .905; let metalP = null;
const metalReady = () => metalP || (metalP = (async () => { const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; for (const k of [1, 1.7]) { const sr = 96000, oc = new OC(1, Math.ceil(METAL_S * sr), sr), sum = oc.createGain(); sum.gain.value = SQ_K / 6; sum.connect(oc.destination);
  for (const f of METAL) { const hz = f * k, N = Math.floor(20000 / hz), im = new Float32Array(N + 1); for (let q = 1; q <= N; q += 2) im[q] = 4 / (Math.PI * q); const o = oc.createOscillator(); o.setPeriodicWave(oc.createPeriodicWave(new Float32Array(N + 1), im, {disableNormalization: true})); o.frequency.value = hz; o.connect(sum); o.start(0) }
  METAL_B[k] = await oc.startRendering() } })().catch(() => {}));
const KIT = {clap: CLAP, kick: [['s',105.0,35.6,0.05,0.232,0.00227,0.216],['s',105.0,35.6,0.05,0.394,0.0114,0.0908],['n','l',700.0,0.0,0.375,0.00356,0.00251]],snare: [['s',167.0,150.0,0.006,0.129,0.00775,0.0441],['s',330.0,300.0,0.006,0.0472,0.00325,0.00643],['n','b',1800.0,0.7,0.00117,0.00197,0.43],['n','b',4500.0,0.7,0.171,0.00218,0.0385],['n','b',400.0,0.8,0.445,0.00324,0.00204]],chat: [['m',1.0,10200.0,7400.0,1.1,0.737,0.00339,0.0125],['n','h',9000.0,0.0,0.0715,0.00651,0.011]],ohat: [['m',1.0,9600.0,6800.0,0.9,0.133,0.00204,0.171],['n','h',9000.0,0.0,0.0315,0.00897,0.145]],ride: [['m',1.7,7600.0,5200.0,0.6,0.0674,0.0015,0.235],['n','h',10000.0,0.0,0.0225,0.00385,0.205],['n','b',7500.0,1.2,0.00505,0.00303,0.356],['n','b',800.0,1.0,0.001,0.00277,0.0587]],tick: [['n','b',7000.0,1.2,0.168,0.0075,0.00811]],felt: [['s',185.0,142.0,0.006,0.401,0.00729,0.0187],['s',60.0,50.0,0.02,0.0146,0.0367,0.0386],['n','l',900.0,0.0,0.287,0.00282,0.0199],['n','b',3000.0,0.7,0.0674,0.00282,0.0174]],tom: [['s',100.0,77.0,0.035,0.0109,0.00191,0.688],['s',150.0,116.0,0.035,0.00719,0.04,0.466],['s',200.0,154.0,0.03,0.000701,0.00198,0.5],['s',250.0,192.0,0.03,0.0132,0.00565,0.00861],['n','h',6000.0,0.0,0.0133,0.00194,0.0457],['n','b',2500.0,0.8,0.0149,0.00388,0.0374],['n','b',600.0,0.8,0.00232,0.00151,0.2]],brush: [['n','h',10000.0,0.0,0.0361,0.0036,0.0469],['n','b',7500.0,1.5,0.0611,0.00487,0.0455],['n','h',7000.0,0.0,0.0332,0.00219,0.0163,0.028],['n','h',7000.0,0.0,0.0105,0.00154,0.0123,0.088],['n','b',600.0,0.8,0.0128,0.0307,0.0286]],shaker: [['n','h',10000.0,0.0,0.0348,0.027,0.0407],['n','b',7000.0,1.2,0.0276,0.0215,0.0538]]};
/* (Build 83) and the whole hit is drawn ahead, not only its metal: a ride is four layers that ring for two and a half seconds, and on FULL eight of them ring at once. Measured on the Mangmi, FOLK HARP with HOUSE on FULL: 0.93 of the
   audio thread in Build 81 (where the clock broke), 0.75 with the metal drawn once. Six takes of each, every one with its own noise, air and pitch, so the hits go on differing; the level still moves hit by hit. (Played at their own speed: a buffer read at another one loses its top.)
   TUNE, a tape stop and the soft kit play the layers live, as before; so does every hit until the takes are drawn */
const TAKES = {}, TAKE_N = 6; let takesP = null;
const takesReady = (noise, sr = 48000) => takesP || (takesP = metalReady().then(async () => { const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  for (const name of ['ride', 'ohat', 'chat']) { const L0 = [], A = []; for (const L of KIT[name]) { const dl = (L[0] === 'n' ? L[7] : 0) || 0, e = L.slice(-3 - (dl ? 1 : 0)).slice(0, 3); L0.push(dl + e[1] + e[2] * 7 + .03) } const len = Math.ceil(Math.max(...L0) * sr);
    for (let n = 0; n < TAKE_N; n++) { const oc = new OC(1, len, sr); kitLayers(oc, KIT[name], noise, oc.destination, 0, 1, .94 + .12 * (n + .5) / TAKE_N, k => (n * .1171 + k * .053) % .7, 1 + ((n * .37 + .5 / TAKE_N) % 1 - .5) * .035); A.push(await oc.startRendering()) } TAKES[name] = A } }).catch(() => {}));
/* the noise and metal layers of a hit at level lv0, made in the context ac: what drum() below makes live, for the takes */
function kitLayers(ac, layers, noise, bus, time, lv0, air, from, pf) { layers.forEach((L, k) => { const g = ac.createGain(), t = time + ((L[0] === 'n' ? L[7] : 0) || 0), [lv, att, dec] = L.slice(-3 - (L[0] === 'n' && L[7] ? 1 : 0)).slice(0, 3), end = t + att + dec * 7 + .03, p = g.gain; p.value = 0; p.setValueAtTime(0, t); p.linearRampToValueAtTime(lv * lv0, t + att); p.setTargetAtTime(0, t + att, dec); g.connect(bus);
  if (L[0] === 'n') { const nz = ac.createBufferSource(), f = ac.createBiquadFilter(); nz.buffer = noise; nz.loop = true; f.type = {l: 'lowpass', h: 'highpass', b: 'bandpass'}[L[1]]; f.frequency.value = L[2] * air; f.Q.value = L[3]; nz.connect(f); f.connect(g); nz.start(t, from(k)); nz.stop(end) }
  else { const src = ac.createBufferSource(), b = ac.createBiquadFilter(), h = ac.createBiquadFilter(); src.buffer = METAL_B[L[1]]; src.playbackRate.value = pf; src.start(t); src.stop(end); b.type = 'bandpass'; b.frequency.value = L[2] * air; b.Q.value = L[4]; h.type = 'highpass'; h.frequency.value = L[3]; src.connect(b); b.connect(h); h.connect(g) } }) }
/* each voice's level against the others (set so every kind plays as loud as it did before 2.39: the mix Zac signed off) */
const KIT_GAIN = {clap: 8.9, kick: 1.84, snare: 5.21, chat: 4.68, ohat: 10.1, ride: 15.8, tick: 1.81, felt: 4.07, tom: 30.3, brush: 17.3, shaker: 9.77};
const KIT_OF = (kind, soft) => soft ? [null, 'brush', 'shaker', 'shaker', 'ride', null, null, 'felt', 'tom', 'tom', 'tom', null, 'brush'][kind]
  : ['kick', 'snare', 'chat', 'ohat', 'ride', 'tick', null, 'felt', 'tom', 'tom', 'tom', null, 'clap'][kind];   // 12 = the clap (Build 56)
/* (Build 63, Zac 12-17: "drum page should also have Y to MUTE") the drums can be muted: no new hit is struck and the bus fades out in a few ms; the beat
   keeps its place, so unmuting brings it straight back in time */
Audio.prototype.muteDrums = function (on) { this.drumsMuted = !!on; if (this.drumBus && this.ac) for (const n of [this.drumBus, this.dk && this.dk.hand]) { if (!n) continue; const g = n.gain, t = this.ac.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(on ? 0 : 1, t, .012) } };
/* (Build 66 audit) THE DRUMS CAN BE TAKEN BACK: every hit's levels are noted with their start; cutDrums silences the ones still to come (a stop with
   ARCADE's long plan pending, SETTINGS) — the hits already sounding ring out */
Audio.prototype.dReg = function (p, t) { if (this.dTap) this.dTap.push([t, p]); const L = this.dLive || (this.dLive = []); L.push([t, p]); if (L.length > 256) { const now = this.ac ? this.ac.currentTime : 0; this.dLive = L.filter(x => x[0] > now - 1) } };
/* (Build 78) the hits from a time on taken back (a new tempo that turns on an earlier step): the ones before it ring as planned */
Audio.prototype.cutDrumsFrom = function (from) { if (!this.ac || !this.dLive) return; const now = this.ac.currentTime, at = Math.max(now, from); this.dLive = this.dLive.filter(([t, p]) => { if (t >= from && t > now) { try { p.cancelScheduledValues(at); p.setValueAtTime(0, at) } catch (e) {} return false } return true }) };
Audio.prototype.cutDrums = function () { if (!this.ac || !this.dLive) return; const now = this.ac.currentTime; for (const [t, p] of this.dLive) if (t > now) { try { p.cancelScheduledValues(now); p.setValueAtTime(0, now) } catch (e) {} } this.dLive = [] };
/* (Build 77) BEAT OFF is a true bypass: the drums' chain joined the sound at its first hit (Build 68) and never left, so after one bar of a beat its forty nodes (the
   filters, the oversampled drive, the compressor, the echo loop, the low cut) worked silence for the rest of the session, and the idle graph cost nearly as much again.
   Twenty seconds after the last hit (long enough for the drums' REVERB and DELAY at 10 to ring out at 40 BPM) it leaves at both ends: its head off VOLUME, and all
   that reaches its last node. Silent by then, so nothing is heard. The next hit joins it again (drum) */
Audio.prototype.drumsRest = function (D0) { const D = this.dk, ac = this.ac; if (!D || (D0 && D0 !== D)) return; clearTimeout(D.tm); D.tm = 0; if (!ac || this.offline || D.lazy || ac.state === 'closed') return; const left = ac.state === 'running' ? (D.lastT || 0) + 20 - ac.currentTime : 20;
  if (left > 0) { D.tm = setTimeout(() => this.drumsRest(D), left * 1000 + 50); return } D.cut[D.cut.length - 1].disconnect(D.vol); for (const n of [D.vol, D.vRet, D.eRet]) n.disconnect(D.mix); D.lazy = D.gone = true };
/* MANUAL DRUMS (Build 83, Zac 12-29: "0 latency ... if you hold something down, it should keep playing"): a hit struck by hand. No time given = now, in the very next block the audio thread draws; a held button's
   repeats are given theirs, exactly on the clock (no humanizing in time: exact). Every level the hit uses comes back, so a repeat not heard yet can be taken away the moment the button is let go (drumUn) */
/* (Build 83, Zac 12-29: "manual drums have a latency") A HAND HAS NO GRID TO START EARLY FROM. The beat is struck early by the wait DRIVE and SMASH need (dLag, 11 ms), so it lands on time;
   a hit played by hand can only be late by it. While both are at 0 such a hit goes round them: the same tone and FILTER, straight into the drums' sum. With DRIVE or SMASH up it goes through them as before */
Audio.prototype.handLag = function () { const L = this.dk && this.dk.lean; return this.dfx && !(this.dfx[1] > 0) && !(this.dfx[2] > 0) && !(L && L[1] !== undefined) /* (Build 88) the stick leaning DRIVE: a hit by hand goes through it too */ ? 0 : this.dLag || 0 };
/* THE DRUM STICK (Build 88, Zac 12-31: "the left joystick should be a really cool drum modulator stick ... one does distortion, one does a filter, center out, one does a stutter, and one does a reverb"). The stick
   leans the drums' own knobs for as long as it is held, each from where its knob stands, and the knob keeps its own value: down FILTER towards dark, left DRIVE, right REVERB (each 0 to 1); up is the STUTTER (z, below).
   Nothing new is built for it: they are the DRUMS page's own filter, drive, hall and loop. Called on every reading of the stick; it answers true while the stutter still has something to do */
Audio.prototype.drumStick = function (flt, drv, rvb, z) { const D = this.dk; if (!this.ac || !D) return false; const L = D.lean || (D.lean = {});
  for (const [i, v] of [[0, flt], [1, drv], [4, rvb]]) { const k = this.dfx && this.dfx[i] || 0, e = k + v * ((i ? 10 : -10) - k), key = v ? Math.round(e * 50) : undefined;   /* from where the knob stands to its end: all the way is always all of it */ if (L[i] === key) continue; L[i] = key; this.setDrumFx(i, v ? e : k); this.dfx[i] = k }
  return this.drumStut(z) };
/* THE STICK'S STUTTER: z = 0 off · 1 eighths · 2 sixteenths · 3 thirty-seconds (of the groove's own step). On the next line of the grid the drums' loop shuts its door and what was just heard goes round, as REPEAT does;
   let go, the beat is back on the next line (it never stopped: the pattern plays on behind the door). A shorter piece is cut from the one going round, at its own seam; a longer one first lets the beat through for its
   length, then takes that. ONE move is ever planned ahead (st.step), and one not yet begun is taken back if the thumb has moved on, so a fast thumb can never leave two plans written over each other */
Audio.prototype.drumStut = function (z) { const D = this.dk, ac = this.ac; if (!ac || !D) return false; const c = D.stk || (D.stk = {z: 0, loop: null, step: null, fresh: -1e9, dip: 0}); c.z = z = z | 0;
  const P = this.plan, u = P ? P.tick || P.unit : 15 / this.bpm, gu = P && P.swing ? 2 * u : u, now = ac.currentTime, Q = LOOP_EXTRA / ac.sampleRate, r = .006, G = [D.gate.gain, D.fbk.gain, D.rWet.gain, D.rDry.gain], ON = [0, 1, 1, 0], OFF = [1, 0, 0, 1], dt = D.dl.delayTime, W = D.rWet.gain;
  const grid = (t, st) => P ? P.t0 + Math.ceil((t - P.t0) / st - 1e-6) * st : t, want = z ? u * [0, 2, 1, .5][z] : 0, near = (a, b) => Math.abs(a - b) < 1e-5;
  { const s = c.step; if (s && now >= s.t - Q) { c.step = null; if (s.k === 'off') { c.loop = null; c.fresh = s.t } else { c.loop = {s: s.s, o: s.t}; c.dip = s.t + .005 } } }   // the move planned has been made
  /* the seams' soft dips, a little ahead of the sound and never into a move that is planned */
  const dips = to => { const L = c.loop; if (!L) return; for (let q = L.o + Math.max(1, Math.ceil((c.dip + .005 + Q - L.o) / L.s - 1e-6)) * L.s - Q; q + .005 <= to; q += L.s) { W.setValueAtTime(1, q - .005); W.linearRampToValueAtTime(.3, q); W.linearRampToValueAtTime(1, q + .005); c.dip = q + .005 } };
  const clear = () => { for (const p of G) holdAt(p, now); dt.cancelScheduledValues(now); if (c.loop) { W.linearRampToValueAtTime(1, now + .005); c.dip = now + .005 } };   // what is planned from now on is taken back (a dip caught half way is brought home)
  { const s = c.step; if (s && !(s.k === 'off' ? !want || (c.loop && want > c.loop.s + 1e-6) : near(s.s, want)) && now < s.t - .02) { clear(); c.step = null } }   // a move not yet begun, and no longer wanted
  if (!c.step) { const L = c.loop;
    if (!L && want) { const a = Math.max(grid(now + .03, gu), grid(c.fresh + want - 1e-6, gu)); clear(); for (let i = 0; i < 4; i++) { const p = G[i]; p.setTargetAtTime(OFF[i], now, .004); p.setValueAtTime(OFF[i], a - r); p.linearRampToValueAtTime(ON[i], a) }
      dt.setValueAtTime(Math.max(.003, want - Q), a - r - .008); c.step = {k: 'on', t: a, s: want} }
    else if (L && (!want || want > L.s + 1e-6)) { const e = grid(now + .03, gu); clear(); dips(e - .012); for (let i = 0; i < 4; i++) { const p = G[i]; p.setValueAtTime(ON[i], e - r); p.linearRampToValueAtTime(OFF[i], e) } c.step = {k: 'off', t: e} }
    else if (L && want < L.s - 1e-6) { const m = L.o + Math.max(0, Math.ceil((now + .03 - L.o - want) / L.s - 1e-6)) * L.s + want; clear(); dips(m - .012);   // a shorter piece: the first of the one going round, cut where it has just been heard whole
      for (const [p, at] of [[W, m - Q], [D.fbk.gain, m]]) { p.setValueAtTime(1, at - .003); p.linearRampToValueAtTime(0, at); p.linearRampToValueAtTime(1, at + .003) } dt.setValueAtTime(Math.max(.003, want - Q), m - Q); c.step = {k: 'cut', t: m, s: want} } }
  if (c.loop) dips(Math.min(now + .3, c.step ? c.step.t - .012 : Infinity));
  return !!(z || c.loop || c.step) };
Audio.prototype.handWay = function () { const D = this.dk, ac = this.ac; if (D.hand) return D.hand; const h = D.hand = ac.createGain(); let at = h; D.hf = {};
  for (const n of ['sub', 'deep', 'silk', 'lp', 'hp']) { const f = D.hf[n] = ac.createBiquadFilter(), o = D[n]; f.type = o.type; f.Q.value = o.Q.value; f.gain.value = o.gain.value; f.frequency.value = o.frequency.value; at.connect(f); at = f }
  at.connect(D.cSum); return h };
Audio.prototype.drumHand = function (kind, vel, time, kit) { if (!this.ac || !this.drumBus || this.drumsMuted) return null; const L = [], lag = this.handLag(); this.dTap = L; this.dExact = true; this.dNow = time === undefined && !lag; try { this.drum(time === undefined ? this.ac.currentTime + lag : time, kind, vel, 0, false, kit) } finally { this.dTap = null; this.dExact = this.dNow = false } return L };
Audio.prototype.drumUn = function (L) { if (!this.ac || !L) return; const now = this.ac.currentTime; for (const [t, p] of L) if (t > now) { try { p.cancelScheduledValues(now); p.setValueAtTime(0, now) } catch (e) {} } };
Audio.prototype.drum = function (time, kind, vel, len, soft, kit, no, lg) { const ac = this.ac; if (!ac || !this.drumBus || this.drumsMuted) return;
  { const D = this.dk; if (D.lazy) { D.lazy = false; D.cut[D.cut.length - 1].connect(D.vol); if (D.gone) { D.gone = false; for (const n of [D.vol, D.vRet, D.eRet]) n.connect(D.mix) } } D.lastT = Math.max(D.lastT || 0, time); if (D.room) this.unpark(D.room); if (!D.tm && !this.offline) D.tm = setTimeout(() => this.drumsRest(D), 20000) } let v = (vel == null ? 1 : vel) * DRUM_LEVEL; const noise = this.noise, bus = this.dNow ? this.handWay() : this.drumBus, lag = this.dNow ? 0 : this.dLag || 0; time = Math.max(0, time - lag);   // (Build 67 audit) struck early by the drum bus's own wait (see LAG), so the hit is heard on the grid; its dice below are still thrown from the grid's time   // (Build 68) the drums' chain joins the mix with the first hit; their room comes back with any hit (see park)
  /* ORGANIC (2.25, Zac 12-15: "way cooler more organic sounds on all the drums ... DNTEL and THE KOUNT inspired"): no two hits are the same — each
     one is a little louder or softer, a hair higher or lower, a few thousandths early or late (the kick stays on the grid) */
  const tm0 = time;   // (Build 87) where the hit was asked for, before the dice
  const hz = k => { const q = Math.sin(((time + lag) * 1000 + kind * 17.3 + k * 91.7) * 12.9898) * 43758.5453; return q - Math.floor(q) };
  const dT = this.dTune || 1, pf = (1 + (hz(2) - .5) * .035) * this.tapeSpeed() * dT; /* (Build 66) dT: the drums' TUNE */ v *= .88 + .24 * hz(1); if (kind !== 0 && kind !== 7 && !this.dExact) time = Math.max(ac.currentTime, time + (hz(3) - .5) * .005);
  /* (Build 87) a hit on a real kit: the take its strength asks for, the two or three of a kind in turn (no: the step it stands on, so a phrase is played the same each time round) */
  const rk = kit && kitReady(kit) && KITB[kit][KV[kind]];
  if (rk) { const a = vel == null ? 1 : vel, ids = (rk.q.find(q => a >= q[0]) || rk.q[rk.q.length - 1])[1], N = no === undefined ? Math.floor(hz(5) * 97) : no, g = ac.createGain(), src = ac.createBufferSource(), p = g.gain, at = no === undefined ? time : Math.max(ac.currentTime, tm0);
    this.dReg(p, at); p.value = 0; p.setValueAtTime(a * KIT_G * (lg || 1) * (.96 + .08 * hz(1)), at); src.buffer = rk.b[ids[(N * 7 + (N >> 2)) % ids.length]]; src.playbackRate.value = dT * this.tapeSpeed() * (.995 + .01 * hz(2)); src.connect(g); g.connect(bus); src.start(at);
    if (kind === 3) this.ohat = {t: at, gs: [p]}; else if (kind === 2 && this.ohat && at > this.ohat.t + .001) { for (const q of this.ohat.gs) { if (q.cancelAndHoldAtTime) q.cancelAndHoldAtTime(at); else q.cancelScheduledValues(at); q.setTargetAtTime(0, at, .012) } this.ohat = null }
    return }
  if (kind === 13) kind = 1; else if (kind === 14) { kind = 2; v *= .5 } else if (kind === 15) kind = 5;   // the kit not in yet: the ghost, the shaker and the cross-stick on the drawn one
  const name = KIT_OF(kind, soft);
  if (name) {   // the measured kit
    const lv0 = v * KIT_GAIN[name], air = .94 + .12 * hz(4), long = soft && kind === 3 ? 2.6 : 1;   // the soft open hat: the shaker held longer
    const semi = kind >= 8 && kind <= 10 ? Math.pow(2, (kind - 9) / 12) : 1;   // the toms: one drum, a semitone apart
    const gs = [];   // (Build 55) this hit's layers — an open hat keeps them, so the next closed hat can choke it
    const tk = TAKES[name] && dT === 1 && long === 1 && this.tapeSpeed() === 1 && TAKES[name][0].sampleRate === ac.sampleRate && TAKES[name][Math.min(TAKE_N - 1, Math.floor(hz(4) * TAKE_N))];
    if (tk) { const g = ac.createGain(), src = ac.createBufferSource(), p = g.gain; gs.push(p); this.dReg(p, time); p.value = 0; p.setValueAtTime(lv0, time); src.buffer = tk; src.connect(g); g.connect(bus); src.start(time) }
    else for (const L of KIT[name]) { const g = ac.createGain(), t = time + ((L[0] === 'n' ? L[7] : 0) || 0), [lv, att, dec] = L[0] === 's' ? L.slice(4, 7) : L.slice(-3 - (L[0] === 'n' && L[7] ? 1 : 0)).slice(0, 3),
        end = t + att + dec * long * 7 + .03, p = g.gain;
      gs.push(p); this.dReg(p, t); p.value = 0; p.setValueAtTime(0, t); p.linearRampToValueAtTime(lv * lv0, t + att); p.setTargetAtTime(0, t + att, dec * long); g.connect(bus);
      if (L[0] === 's') { const o = ac.createOscillator(), k = pf * semi; o.type = 'sine'; o.frequency.setValueAtTime(L[1] * k, t); o.frequency.setTargetAtTime(L[2] * k, t, L[3]); o.connect(g); o.start(t); o.stop(end) }
      else if (L[0] === 'n') { const nz = ac.createBufferSource(), f = ac.createBiquadFilter(); nz.buffer = noise; nz.loop = true; f.type = {l: 'lowpass', h: 'highpass', b: 'bandpass'}[L[1]]; f.frequency.value = L[2] * air * semi * dT; f.Q.value = L[3];
        nz.connect(f); f.connect(g); nz.start(t, ((t + lag) * 7.3) % .7); nz.stop(end) }
      else { const mb = METAL_B[L[1]], sum = mb ? ac.createBufferSource() : ac.createGain(), b = ac.createBiquadFilter(), h = ac.createBiquadFilter(); if (mb) { sum.buffer = mb; sum.playbackRate.value = pf; sum.start(t); sum.stop(end) } else sum.gain.value = 1 / 6;
        if (!mb) METAL.forEach(f => { const o = ac.createOscillator(); o.type = 'square'; o.frequency.value = f * L[1] * pf; o.connect(sum); o.start(t); o.stop(end) });
        b.type = 'bandpass'; b.frequency.value = L[2] * air * dT; b.Q.value = L[4]; h.type = 'highpass'; h.frequency.value = L[3] * dT; sum.connect(b); b.connect(h); h.connect(g) } }
    /* THE CHOKE: a closed hat cuts the open hat still ringing, in about 12 ms (the hard kit; the soft kit's long shaker is meant to ring) */
    if (kind === 3 && !soft) this.ohat = {t: time, gs};
    else if (kind === 2 && !soft && this.ohat && time > this.ohat.t + .001) { for (const q of this.ohat.gs) { if (q.cancelAndHoldAtTime) q.cancelAndHoldAtTime(time); else q.cancelScheduledValues(time); q.setTargetAtTime(0, time, .012) } this.ohat = null }
    return }
  /* what is left is made by hand: the soft kick, the soft kit's knock, SWELL and REVERSE */
  let out = bus; if (soft) { const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 4200; lp.Q.value = .4; lp.connect(bus); out = lp }
  const A0 = soft ? .004 : .0015;
  /* (2.25.1) every envelope starts silent: a new gain is 1 until its first scheduled value (that click was the harshness, Zac 12-15) */
  const env = (node, lv, a, dec, t) => { const p = node.gain; t = t == null ? time : t; this.dReg(p, t); p.value = 0; p.setValueAtTime(0, t); p.linearRampToValueAtTime(lv, t + Math.max(a, A0)); p.setTargetAtTime(0, t + Math.max(a, A0), dec) };
  const tone = (type, f0, f1, dur, lv, dec) => { const o = ac.createOscillator(), og = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0 * dT, time); o.frequency.exponentialRampToValueAtTime(f1 * dT, time + dur);
    env(og, lv, .002, dec, time + .001); o.connect(og); og.connect(out); o.start(time); o.stop(time + .004 + dur + dec * 7) };
  const hiss = (type, hz, q, lv, dec, at) => { const nz = ac.createBufferSource(), f = ac.createBiquadFilter(), ng = ac.createGain(), t = time + (at || 0); nz.buffer = noise; f.type = type; f.frequency.value = hz * dT; f.Q.value = q;
    env(ng, lv, .001, dec, t); nz.connect(f); f.connect(ng); ng.connect(out); nz.start(t, ((t + lag) * 7.3) % .7); nz.stop(t + .002 + dec * 7 + .03) };
  if (kind === 0) { const p0 = pf / dT; /* (Build 67 audit) tone() applies TUNE itself: taken out of pf here, it was counted twice */ tone('sine', 150 * p0, 46 * p0, .09, v * 1.15, .17); tone('sine', 62 * p0, 52 * p0, .22, v * .5, .25); hiss('lowpass', 900, .7, v * .3, .012) }   // the soft kit's own kick (no soft beat plays it today)
  else if (kind === 5) { const f = 620 + hz(5) * 380; tone('sine', f * 1.4, f, .012, v * .26, .03); tone('triangle', f * 2.2, f * 2, .01, v * .05, .012) }   // knock: a small piece of wood, a little different every time
  else if (kind === 11) { const L = len || .25, nz = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), og = ac.createGain();   // REVERSE: the hit backwards — rising out of nothing, opening up, cut on the beat
    nz.buffer = noise; nz.loop = true; f.type = 'bandpass'; f.Q.value = .8; f.frequency.setValueAtTime(700, time); f.frequency.exponentialRampToValueAtTime(3800, time + L);
    this.dReg(g.gain, time); this.dReg(og.gain, time); /* (Build 67 audit) cutDrums can take a REVERSE and a SWELL back too */ g.gain.setValueAtTime(.0001, time); g.gain.exponentialRampToValueAtTime(v * .45, time + L * .96); g.gain.linearRampToValueAtTime(0, time + L);
    o.type = 'sine'; o.frequency.setValueAtTime(150, time); o.frequency.exponentialRampToValueAtTime(210, time + L); og.gain.setValueAtTime(.0001, time); og.gain.exponentialRampToValueAtTime(v * .35, time + L * .96); og.gain.linearRampToValueAtTime(0, time + L);
    nz.connect(f); f.connect(g); g.connect(out); o.connect(og); og.connect(out); nz.start(time); nz.stop(time + L + .02); o.start(time); o.stop(time + L + .02) }
  else if (kind === 6) { const L = len || .5, nz = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); nz.buffer = noise; nz.loop = true; f.type = 'bandpass'; f.Q.value = .7;   // SWELL: a wash that rises and opens, then is cut — like a cymbal played backwards
    f.frequency.setValueAtTime(400, time); f.frequency.exponentialRampToValueAtTime(7000, time + L); this.dReg(g.gain, time); g.gain.setValueAtTime(0, time); g.gain.linearRampToValueAtTime(v * .35, time + L * .97); g.gain.linearRampToValueAtTime(0, time + L);
    nz.connect(f); f.connect(g); g.connect(out); nz.start(time); nz.stop(time + L + .02) }
};
/* THE REAL KITS (Build 87, Zac 12-30: "all really bad and really basic ... find open source stuff ... no compromise"): each beat has its own kit, recorded drums cut and mixed for it (js/drums.js names the takes,
   js/kits.js holds the sound and loads beside the game). Unpacked a few milliseconds at a time when its beat is first wanted; until then a beat plays on the drawn kit above. A hit is one source and one level:
   less work than the layers it replaces. How hard it is struck picks the take, so a soft hit is a softer drum and not a quiet loud one */
const KITB = {}, KITJ = {}, KV = {0: 'k', 1: 's', 2: 'h', 3: 'o', 4: 'y', 7: 'k', 8: 'u', 9: 'v', 10: 'j', 12: 'c', 13: 'g', 14: 'x', 15: 'i'}, KIT_G = 1;
const kitReady = name => !!(KITB[name] && KITB[name].done);
function kitStep(name, ms) { const I = A.KITS && A.KITS[name], src = A.KIT_SRC && A.KIT_SRC[name]; if (!I || !src) return false; if (kitReady(name)) return true; const t = performance.now();
  let J = KITJ[name]; if (!J) { const n = Math.floor((src.length * 3 / 4 - (src.endsWith('==') ? 2 : src.endsWith('=') ? 1 : 0)) / 65); J = KITJ[name] = {S: {b: src}, d: new Int16Array(n * 64), n, at: 0, j: 0, p1: 0, p2: 0, vs: null} }
  while (!J.vs) { if (!smpBit(J)) { J.vs = Object.keys(I); KITB[name] = {} } if (performance.now() - t > ms) return false }
  while (J.vs.length) { const v = J.vs.shift(), [T, Q] = I[v]; KITB[name][v] = {q: Q, b: T.map(([at, n, lv]) => { const b = new AudioBuffer({length: n, sampleRate: 48000, numberOfChannels: 1}), x = b.getChannelData(0), g = lv / 29000; for (let i = 0; i < n; i++) x[i] = J.d[at + i] * g; return b })}; if (performance.now() - t > ms) return false }
  KITB[name].done = true; delete KITJ[name]; return true }
let kitTm = 0, kitQ = [];
Audio.prototype.kitWant = function (...names) { for (const n of names) if (n && !kitReady(n) && !kitQ.includes(n)) kitQ.push(n); if (kitTm || !kitQ.length) return;
  const go = () => { kitTm = 0; while (kitQ.length && kitReady(kitQ[0])) kitQ.shift(); if (!kitQ.length) return; if (!A.KIT_SRC) { kitTm = setTimeout(go, 250); return } if (!(A.KITS && A.KITS[kitQ[0]]) || kitStep(kitQ[0], 2.5)) kitQ.shift(); if (kitQ.length) kitTm = setTimeout(go, 10) }; kitTm = setTimeout(go, 10) };
Audio.prototype.kitNow = function (name) { return !!name && kitStep(name, 1e9) };   // for an EXPORT: all of it, now
/* THE LOOK-AHEAD LIMITER (2.6.0): the clean way to more level. It reads the sound two thousandths of a second before it plays it, so it has
   already turned a peak down, smoothly, by the time the peak arrives: no overshoot for a clipper to flatten. With it in place the whole
   instrument is lifted LOUD_DB and held under −1 dBFS. It runs as an audio worklet; where a device cannot load one, nothing changes and
   the limiter and level of before stay exactly as they were. */
const LOUD_DB = 4, LIMITER_SRC = `class ArpLimiter extends AudioWorkletProcessor {
  constructor() { super(); this.L = Math.max(16, Math.round(sampleRate * .002)); this.bl = new Float32Array(this.L); this.br = new Float32Array(this.L); this.i = 0; this.g = 1; this.m = 1; this.hold = 0;
    this.att = 1 - Math.exp(-4.5 / this.L); this.rel = 1 - Math.exp(-1 / (sampleRate * .12)); this.C = .891; this.lt = this.bb = this.be = this.bs = this.bq = this.bn = 0 }
  process(ins, outs) { if (!this.pm) { this.pm = 1; this.port.onmessage = e => { if (e.data && e.data.cmd === 'close') this.closed = true } } if (this.closed) return false;   // (Build 71) a rebuild ends it for good
    const now = Date.now(), dt = now - this.lt; this.lt = now; if (dt >= 4 && this.bn > 7 && this.bn < 97 && !(this.hh > 3)) this.hh = (this.hh | 0) + 1;   // (Build 88 audit) whole asks of 8 to 96 blocks, each with a wait after it: a handheld, where the readings below flow all the time
    /* (Build 71) HOW BUSY THE AUDIO THREAD IS: a handheld asks for a long buffer at a time, and the blocks that fill it are worked one after another, then
       the thread waits for the next ask. Over a run of eight blocks or more, the time from the first to the last is what those blocks cost; against the
       time they play for, that is the share of the thread in use (1 = it can only just keep up). Sent about four times a second (Build 71, measured on the Mangmi: a mash took it from 0.55 to past 0.85 within half a second). Where the asks are short
       (a computer) there are no such runs, and nothing is sent */
    if (dt >= 4 || dt < 0) { if (this.bn >= 8) { this.bs += this.be - this.bb; this.bq += this.bn - 1 } this.bb = now; this.bn = 1 } else this.bn++;
    /* (Build 88 audit) PAST FULL the thread never waits, so no run ends and nothing was sent: the guard went blind just as the sound broke up. An overrun is read from the
       clock instead: every half second, how far behind the sound's own time the thread stands at its best moment. Further behind twice running, by more than 20 ms each
       time, is sent as a share over 1. Only on a handheld (where the plain readings come back by themselves afterwards), and never across a pause */
    if (this.w0 === undefined) { this.w0 = this.ws = now; this.f0 = currentFrame; this.mn = 1e9; this.gp = this.wc = 0 } else { const lg = now - this.w0 - (currentFrame - this.f0) / sampleRate * 1000; if (lg < this.mn) this.mn = lg; if (dt > this.gp) this.gp = dt }
    if (now - this.ws >= 500 || now < this.ws) { const W = now - this.ws, d = this.mn - this.pm; if (this.hh > 3 && this.gp < 400 && d > 20) { if (++this.wc > 1) this.port.postMessage(Math.min(3, W / Math.max(W / 3, W - d))) } else this.wc = 0; this.pm = this.gp < 400 ? this.mn : NaN; this.mn = 1e9; this.gp = 0; this.ws = now }
    this.be = now; if (this.bq >= 90) { this.port.postMessage(this.bs / this.bq * sampleRate / 128000); this.bs = 0; this.bq = 0 }
    const a = ins[0], o = outs[0]; if (!a || !a.length) return true; const l = a[0], r = a[1] || a[0], ol = o[0], or = o[1], L = this.L, C = this.C;
    const N = l.length, bl = this.bl, br = this.br, att = this.att, rel = this.rel; let m = this.m, g = this.g, hold = this.hold, i = this.i;   // (Build 76) the same sums on numbers at hand: half the work on a handheld
    for (let n = 0; n < N; n++) { const v = l[n], w = r[n], p = Math.max(Math.abs(v), Math.abs(w)), t = p > C ? C / p : 1;
      if (t <= m) { m = t; hold = L } else if (hold > 0) hold--; else m += (1 - m) * rel;
      g += (m - g) * (m < g ? att : rel);
      const x = bl[i] * g, y = br[i] * g; bl[i] = v; br[i] = w; if (++i === L) i = 0;
      ol[n] = x > C ? C : x < -C ? -C : x; if (or) or[n] = y > C ? C : y < -C ? -C : y }
    this.m = m; this.g = g; this.hold = hold; this.i = i;
    return true } }
registerProcessor('arp-limiter', ArpLimiter);`;
Audio.prototype.enableLimiter = async function () { const ac = this.ac; if (!ac || !this.tail || this.limOn) return !!this.limOn; if (!ac.audioWorklet || typeof AudioWorkletNode === 'undefined') return false;
  try { /* the worklet's code travels inside the page (as a data address first: that also loads where the game runs from local files, as it does inside
       the apps; a blob address is the second try) */
    try { await ac.audioWorklet.addModule('data:application/javascript;charset=utf-8,' + encodeURIComponent(LIMITER_SRC)) }
    catch (e1) { const url = URL.createObjectURL(new Blob([LIMITER_SRC], {type: 'application/javascript'})); try { await ac.audioWorklet.addModule(url) } finally { URL.revokeObjectURL(url) } }
    if (ac !== this.ac) return false;   // the sound system was rebuilt while this was loading: that one loads its own
    const node = new AudioWorkletNode(ac, 'arp-limiter', {numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2]}), boost = ac.createGain(); boost.gain.value = Math.pow(10, LOUD_DB / 20); this.wk.push(node);
    this.cutG.disconnect(this.tail.lim); if (this.tail.clip) this.tail.clip.disconnect(); this.cutG.connect(boost); boost.connect(node); node.connect(this.dest); node.connect(this.analyser); this.limOn = true
    node.port.onmessage = e => { if (ac === this.ac && typeof e.data === 'number') { this.load = e.data; this.loadAt = performance.now(); if (this.onLoad) this.onLoad(e.data) } } }   // (Build 71) the audio thread's load, as the limiter measures it (see LIMITER_SRC)   // (Build 68) the stand-in limiter and its clipper, now fed nothing, leave the path too: they handed on only silence, every block
  catch (e) { if (ac !== this.ac) return false; this.limOn = false; this.limError = String(e && e.message || e) }
  return this.limOn };
/* THE SYNTH ENGINE (2.27, js/synth.js): loaded into the audio thread like the limiter. Until it is ready (or on a browser without worklets)
   the engine plays the 2.26 voices, so there is never silence. Live, every note is handed to it ahead of time with its exact start; in an offline
   render (EXPORT, the tests) the notes are collected and handed over in one go as the render starts, so nothing can arrive late. */
const SYNTH_ENGINES = [0, 1, 2];   // all three engines (LEAD 2.27, BASS 2.28, BEDS 2.29)
Audio.prototype.enableSynth = async function () { const ac = this.ac; if (!ac || this.synthOn) return !!this.synthOn; if (!ac.audioWorklet || typeof AudioWorkletNode === 'undefined' || !A.SYNTH_SRC) { this.drumRoom(); return false }
  try { try { await ac.audioWorklet.addModule('data:application/javascript;charset=utf-8,' + encodeURIComponent(A.SYNTH_SRC + '\n;' + (A.FX_SRC || ''))) }
    catch (e1) { const url = URL.createObjectURL(new Blob([A.SYNTH_SRC + '\n;' + (A.FX_SRC || '')], {type: 'application/javascript'})); try { await ac.audioWorklet.addModule(url) } finally { URL.revokeObjectURL(url) } }
    if (ac !== this.ac) return false;
    try { this.upgradeFx(ac) } catch (e) { this.fxError = String(e && e.message || e) } this.drumRoom();   // (Build 67 audit) only if the upgrade left the drums without their room
    this.synthPend = {}; this.synthNodes = {}; if (!(ac instanceof (window.OfflineAudioContext || window.webkitOfflineAudioContext || Object))) SYNTH_ENGINES.forEach(e => { this.synthNodes[e] = this.synthNodeFor(ac, [], false, e) })
    this.synthOn = true } catch (e) { if (ac !== this.ac) return false; this.synthOn = false; this.synthError = String(e && e.message || e); this.drumRoom() }
  return this.synthOn };
/* THE EFFECTS, upgraded (2.30, js/synth.js): once the audio thread is ready, REVERB, DELAY and PING PONG swap their inner workings for the new
   processors (the hall network, the tape echoes); the dials, the tails and the tempo lock work exactly as before. */
const VERB_OUT = 1.4, ECHO_OUT = 1.0, CHORUS_OUT = 1.4, WAH_OUT = .5, PHASE_OUT = 1.0, GLUE = [-18, 2.5, 2.8], DIST_OUT = .75, FOLD_OUT = .75;   // the hall's return, matched to the old one's tail at the same dial
Audio.prototype.upgradeFx = function (ac) { const OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext, endFrame = OAC && ac instanceof OAC ? ac.length : 0;
  const swap = (id, node, gain) => { const sl = this.fx[id]; if (!sl || !sl.hp) return; const og = ac.createGain(); og.gain.value = gain; sl.hp.disconnect(); sl.hp.connect(node); node.connect(og);
    try { sl.wetOut.disconnect(sl.wet) } catch (e) {} og.connect(sl.wet); sl.node = node; watch(node, [og], sl) };
  const mk = (name, po) => { const n = new AudioWorkletNode(ac, name, {numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: Object.assign({endFrame}, po)}); this.wk.push(n); return n };
  // (Build 68) asleep, and with its effect off (or its engine silent, or no drum hit coming), a processor is parked until something can reach it again
  const watch = (n, to, sl, onzz) => { if (endFrame) return; n.to = to; n.sink = this.sink; if (sl) sl.pk = n;
    n.port.onmessage = m => { const d = m.data; if (!d) return; if (d.cmd === 'zz') { n.asleep = true; if (sl && !sl.on) parkNode(n); if (onzz) onzz(d) } else if (d.cmd === 'up') n.asleep = false } };
  // WAH: the resonant pedal sweep, in time (once every two beats)
  { const sl = this.fx.wah, node = mk('arp-wah', {}), og = ac.createGain(); og.gain.value = WAH_OUT; try { sl.lfo.disconnect() } catch (x) {} sl.f.type = 'lowpass'; sl.f.Q.value = .5; sl.f.frequency.value = 20000;   // the old band-pass, now wide open and still
    sl.f.disconnect(); sl.f.connect(node); node.connect(og); og.connect(sl.wet); sl.wahNode = node; watch(node, [og], sl) }
  // the ensembles: the analog chorus in place of the two drifting echoes (each engine its own speed)
  this.wide.forEach((w, e) => { const node = mk('arp-chorus', {rate: [.4, .5, .7][e], phase: e / 3}), og = ac.createGain(); og.gain.value = CHORUS_OUT; w.olds.forEach(p => { try { p.disconnect() } catch (x) {} }); w.src.connect(node); node.connect(og); og.connect(w);
    if (!endFrame) w.ch = node; watch(node, [og], null, () => this.parkEngine(e)) });   // (Build 68) asleep, with its engine silent: parked with it (see parkEngine)
  // TREMOLO → AUTO-PAN and the PHASER on the audio thread
  { const sl = this.fx.trem, node = mk('arp-trem', {}); sl.vca.gain.cancelScheduledValues(0); sl.vca.gain.value = 1; sl.vca.disconnect(); sl.vca.connect(node); node.connect(sl.wet); sl.node = node; watch(node, [sl.wet], sl) }
  { const sl = this.fx.phase, node = mk('arp-phaser', {}), og = ac.createGain(); og.gain.value = PHASE_OUT; sl.wetIn.disconnect(); sl.wetIn.connect(node); node.connect(og); og.connect(sl.wet); try { sl.wetOut.disconnect(sl.wet) } catch (x) {} sl.loop = null; sl.node = node; watch(node, [og], sl) }   // (loop = null: the old eight-stage chain is no longer pulled along while PHASER is on)
  /* GLUE: the bus compressor takes over from the browser's, which leaves the path altogether — even set to do nothing it held the whole instrument
     back 6 ms (its look-ahead). The racks' output and the drums now run straight into the new one. */
  { const comp = mk('arp-glue', {threshold: GLUE[0], ratio: GLUE[1], makeup: GLUE[2]}), last = this.chainOut;
    last.disconnect(this.glue); this.dk.end.disconnect(this.glue); this.glue.disconnect(); last.connect(comp); this.dk.end.connect(comp); comp.connect(this.master); this.glueNode = comp }
  this.trem();
  // DISTORT and WAVEFOLD, alias-free
  for (const [id, fold] of [['dist', false], ['fold', true]]) { const sl = this.fx[id], node = mk('arp-drive', {fold}), og = ac.createGain(); og.gain.value = fold ? FOLD_OUT : DIST_OUT;
    sl.pre.disconnect(); sl.pre.gain.cancelScheduledValues(0); sl.pre.gain.value = 1; sl.pre.connect(node); node.connect(og); try { sl.wetOut.disconnect(sl.wet) } catch (x) {} og.connect(sl.wet); sl.node = node; watch(node, [og], sl);
    if (this.wets[id]) this.setWet(id, this.wets[id]) }
  swap('verb', mk('arp-verb', {}), VERB_OUT);
  if (this.dk && this.dk.vSend && !this.dk.room) { const room = mk('arp-verb', {}), og = ac.createGain(); og.gain.value = VERB_OUT * .8; room.parameters.get('size').value = 1.3; room.parameters.get('damp').value = 6500; this.dk.vSend.connect(room); room.connect(og); og.connect(this.dk.vRet); this.dk.room = room;
    watch(room, [og], null, d => { if (!(this.dk.lastT > d.t - .5)) parkNode(room) }) }   // (Build 68) the drums' room, asleep with no hit since: parked until the next hit (drum)   // (Build 66) the drums' REVERB
  /* DELAY and PING PONG stay the ORIGINAL echoes (Zac 12-16: "PNG and DLY were better before our latest rework, i loved the very original versions.
     thats the pattern/vibe i liked"): clean digital repeats — DELAY a dotted eighth, each repeat a little darker; PING PONG a straight eighth, hard left
     and right. The tape-echo processor (arp-delay, 2.30) is no longer swapped in; it stays in js/synth.js, unused. */
  /* (Build 76) the eighteen new effects (js/effects.js), three to a processor, a processor a kind, each waiting unhooked in its own place in the line */
  if (A.FX_SRC) for (const u of PLUS_ALL) { const sl = this.fx[u + '+'], n = mk('arp-' + u, {}), og = ac.createGain(); sl.wetIn.disconnect(); sl.wetIn.connect(n); n.connect(og); og.connect(sl.wet); try { sl.wetOut.disconnect(sl.wet) } catch (x) {} sl.node = n; watch(n, [og], sl) }
  for (const u in this.o82) this.oldTo(u); this.setTempo(this.bpm); if (this.wets.verb) this.setWet('verb', this.wets.verb); this.fxAll();
  for (const k of RPT_DIALS) if (this.fxp[k] !== FXP_DEF[k]) this.dlSet(k, this.fxp[k], ac.currentTime, .03, true); for (const id in PLUS) if (this.wets[id]) this.plusWet(id, this.wets[id]); if (this.strHz) this.strings(this.strHz); if (this.sttEar) this.plusGate('stt'); this.mkFx = mk; if (this.bfxV) this.bassFx(this.bfxV, true) };
/* (Build 67 audit) THE DRUMS' ROOM WITHOUT THE AUDIO THREAD: on a device that cannot run the processors the drums' REVERB knob fed nothing. There it
   gets a small room drawn by hand (1.3 s, the highs dying first), as the instrument's own reverb is on such a device; its return is set level with
   the processor's room on a full beat (within 0.1 dB while the beat plays). It costs nothing while nothing is sent into it. */
Audio.prototype.drumRoom = function () { const ac = this.ac, D = this.dk; if (!ac || !D || !D.vSend || D.room) return; const sr = ac.sampleRate, len = Math.floor(sr * 1.3), ir = ac.createBuffer(2, len, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let seed = 4241 + c * 7919, lp = 0;
    for (let i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; const t = i / len, k = .1 + .7 * Math.pow(1 - t, 2); lp += (seed / 1073741823.5 - 1 - lp) * k; d[i] = lp * Math.pow(1 - t, 3.2) * (i < sr * .008 ? i / (sr * .008) : 1) } }
  const conv = ac.createConvolver(), og = ac.createGain(); conv.buffer = ir; og.gain.value = 1.4; D.vSend.connect(conv); conv.connect(og); og.connect(D.vRet); D.room = conv };
/* (Build 67 audit) THE SAME DEVICE'S FOUR NEWEST SOUNDS: without the audio thread, sounds 10–13 of each engine are played by one of its older voices
   and came out up to 5.5 dB over (BASS, BEDS) or 4 dB under (LEAD) the engine's other nine. FB_TRIM (dB) sets each at the middle of those nine,
   measured over three notes, the whole note with its tail. Only the older voices read it; the audio thread's sounds are not touched. */
const FB_TRIM = [[-4.3, -5.3, -3.4, -5.5], [-3.7, -2.0, -4.5, -3.9], [2.2, 4.0, 2.5, 4.0]].map(r => r.map(db => Math.pow(10, db / 20)));
/* THE RECORDINGS (Build 73, js/samples.js): unpacked once, the first time one is asked for, and handed to the audio thread before its first note. Packed as blocks of 64: a scale,
   then each sample as its step from a guess made of the two before it */
const SMP = {}, WARM = {};
/* (Build 83) A RECORDING UNPACKED AHEAD, a few milliseconds at a time: unpacking one whole on the press held the picture and the first note still (measured: up to 67 ms on the Mac slowed to a handheld's
   speed). smpWarm does the randomizer's next card between frames; asked for before it is done, the rest is unpacked at once */
const SMP_CH = 33280;   // characters of a packed recording taken at a time: 384 whole blocks of 65
function smpJob(id) { if (WARM[id]) return WARM[id]; const S = A.SMP_SRC && A.SMP_SRC[id]; if (!S) return null; const pad = S.b.endsWith('==') ? 2 : S.b.endsWith('=') ? 1 : 0, n = Math.floor((Math.floor(S.b.length * 3 / 4) - pad) / 65); return WARM[id] = {S, d: new Int16Array(n * 64), n, at: 0, j: 0, p1: 0, p2: 0} }
function smpBit(J) { const s = atob(J.S.b.substr(J.at, SMP_CH)), d = J.d, m = Math.min(Math.floor(s.length / 65), J.n - J.j / 64); let {p1, p2, j} = J; J.at += SMP_CH;
  for (let i = 0; i < m * 65; i += 65) { const sh = s.charCodeAt(i); for (let k = 1; k < 65; k++) { let c = s.charCodeAt(i + k); if (c > 127) c -= 256; let r = (p1 * 7 >> 2) - (p2 * 13 >> 4) + (c << sh); if (r > 32767) r = 32767; else if (r < -32768) r = -32768; d[j++] = r; p2 = p1; p1 = r } }
  J.p1 = p1; J.p2 = p2; J.j = j; return J.at < J.S.b.length }
function smpGet(id) { if (SMP[id]) return SMP[id]; const J = smpJob(id); if (!J) return null; if (!J.done) while (smpBit(J)); delete WARM[id];
  const S = J.S, o = {d: J.d, sr: S.sr, z: S.z, u: S.u, st: S.st, rr: S.rr}; return S.own ? o : SMP[id] = o }
/* (Build 79) the real instruments (js/recordings.js, own: 1) are seven times the size of ours: each is unpacked when its sound is first chosen, given to the audio thread whole, and not kept here as well.
   Their file loads beside the game: until it is in, such a sound is silent, and it plays from its next note */
const smpIds = L => L && L.p && L.p.o ? L.p.o.filter(o => o.t === 'smp').map(o => o.ks) : [];
Audio.prototype.smpWarm = function (L, eng) { clearTimeout(this.warmT); const sn = this.synthNodes && this.synthNodes[eng], ids = sn ? smpIds(L).filter(id => !(sn.smp && sn.smp[id]) && !SMP[id]) : []; if (!ids.length) return;
  const go = () => { if (this.synthNodes[eng] !== sn || ids.every(q => SMP[q] || sn.smp && sn.smp[q])) return; const id = ids.find(q => { if (SMP[q] || sn.smp && sn.smp[q]) return false; const J = smpJob(q); return J && !J.done }); if (!id) { this.smpReady(L, eng); return } const J = smpJob(id), t = performance.now(); do { if (!smpBit(J)) { J.done = true; break } } while (performance.now() - t < 2.5); this.warmT = setTimeout(go, 12) };
  this.warmT = setTimeout(go, 400) };   // (Build 83) a little after the press, so the new preset's own first notes come first
Audio.prototype.smpReady = function (L, eng) { const sn = this.synthNodes && this.synthNodes[eng]; if (!sn) return; const got = sn.smp || (sn.smp = {}); for (const id of smpIds(L)) if (!got[id]) { const s = smpGet(id); if (s) { got[id] = 1; sn.port.postMessage({cmd: 'smp', id, s}, A.SMP_SRC[id].own ? [s.d.buffer] : []) } } };
/* WHICH PIECE (Build 73): a sampled sound has one dial, CHOPS (shape 10): 0 = whole, 1–10 = the written orders in js/lab.js, one token for each step of the figure, so a step always says
   the same thing each time the loop comes round. A note played by hand, outside the figure, takes the next one in turn */
/* (Build 79) A WRITTEN CUT, as js/lab.js writes it: gl = [shapes, cutoffs, sides, octaves], sixteen letters each. Shapes: x full · o short · - held · : two halves · r backwards · d struck and falling ·
   . rest. Cutoffs: 0 to 9, 5 the sound's own, half an octave each. Sides: L l c r R. Octaves: = its own, + up, _ down,
   or how many semitones up, 0 to h (17): the tune in the pieces. Colours (a fifth row, 0 to 9): which of the sound's own waves this piece lets through, gc on each wave, as a chopped record
   gives every piece another tone */
const GLT = new Map(), glRow = L => { let q = GLT.get(L.gl); if (!q) { const [a, b, c, d] = L.gl; q = [...a].map((x, i) => ['.xo-:rdq'.indexOf(x), ((b ? +b[i] : 5) - 5) / 2, ({L: -.9, l: -.45, c: 0, r: .45, R: .9})[c ? c[i] : 'c'], ({'=': 1, '+': 2, _: .5})[d ? d[i] : '='] || Math.pow(2, parseInt(d[i], 18) / 12), L.gl[4] ? +L.gl[4][i] : 0]); GLT.set(L.gl, q) } return q };
const CHOPT = {};
const chopTok = w => { const m = /^(\d+)(r?)(?:\/(\d))?([+-]?)$/.exec(w); return m ? [+m[1], m[2] ? 1 : 0, +(m[3] || 0) / 10, m[4] === '+' ? 1 : m[4] === '-' ? -1 : 0] : [0, 0, 0, 0] };
const chopRow = (id, d) => { const k = id + d; if (CHOPT[k]) return CHOPT[k]; const R = A.CHOPS && A.CHOPS[id]; return CHOPT[k] = !R ? [[0, 0, 0, 0]] : R[Math.max(0, Math.min(R.length - 1, d))].split(' ').map(chopTok) };
Audio.prototype.cutFor = function (L, st, d, own) { if (!L.cuts) return null; const D = Number.isFinite(d) ? Math.round(d) : 5; if (own && D === 5) return chopTok(own); /* a written phrase names its own pieces: CHOPS at 5 plays them as written */ const R = chopRow(L.cuts, D), n = R.length, k = Number.isFinite(st) ? st : (this.cutN = (this.cutN || 0) + 1) - 1; return R[((k % n) + n) % n] };
/* THE RECORDING, FOR THE EYE (the SOUND page): smpWave = each piece's outline, cols columns wide (highest and lowest point, 0–1, quiet parts lifted so a ringing tail still shows);
   cutNow = the note sounding at time t: its piece, how far into it it has come (0–1), where it began, and whether it runs backwards */
const SMPW = {}, smpOsc = L => L && L.p && L.p.o ? L.p.o.find(o => o.t === 'smp') : null, smpNear = (Z, m) => Z.reduce((a, b) => Math.abs(b[0] - m) < Math.abs(a[0] - m) ? b : a, Z[0]);
const smpWave = (L, cols) => { const o = smpOsc(L), k = o && o.ks + cols; if (o && SMPW[k]) return SMPW[k]; const S = o && smpGet(o.ks); if (!S) return null; const P = S.z[S.z.length >> 1][1], w = Math.max(4, Math.floor(cols / P.length));
  return SMPW[k] = P.map(r => { const hi = new Float32Array(w), lo = new Float32Array(w); let pk = 1; for (let c = 0; c < w; c++) { const a = r[0] + Math.floor(c / w * r[1]), b = r[0] + Math.floor((c + 1) / w * r[1]); for (let i = a; i < b; i++) { const v = S.d[i]; if (v > hi[c]) hi[c] = v; if (v < lo[c]) lo[c] = v } pk = Math.max(pk, hi[c], -lo[c]) }
    for (let c = 0; c < w; c++) { hi[c] = Math.pow(hi[c] / pk, .6); lo[c] = -Math.pow(-lo[c] / pk, .6) } return {hi, lo} }) };
Audio.prototype.cutNow = function (L, t) { const Q = this.cutQ, o = smpOsc(L), S = o && A.SMP_SRC && A.SMP_SRC[o.ks]; if (!Q || !S) return null; let q = null; for (let i = Q.length - 1; i >= 0; i--) if (Q[i].id === L.id && Q[i].t <= t && (!q || Q[i].t > q.t)) q = Q[i]; if (!q || t > q.end) return null;
  const c = q.cut || [0, 0, 0, 0], z = smpNear(S.z, 69 + 12 * Math.log2(q.f * (o.m || 1) / 440)), n = z[1].length, i = ((c[0] + (o.w || 0)) % n + n) % n, r = z[1][i], v = S.sr * q.f / (440 * Math.pow(2, (z[0] - 69) / 12)) * (c[3] ? Math.pow(2, c[3]) : 1);
  const from = c[1] ? Math.min(r[1] - 2, Math.max(.06 * S.sr, (q.off - q.t) * v)) : c[2] * r[1]; let p = from + (c[1] ? -1 : 1) * (t - q.t) * v; if (p > r[2] && r[3]) p = r[2] - r[3] + (p - r[2]) % r[3]; return {i, n, back: !!c[1], sec: from / S.sr, from: from / r[1], at: Math.max(0, Math.min(1, p / r[1])), t: q.t, midi: q.midi} };
Audio.prototype.synthNodeFor = function (ac, events, offline, eng) { const smp = {}; if (offline) for (const e of events) for (const id of smpIds({p: e.lab})) if (!smp[id]) smp[id] = smpGet(id);
  const n = new AudioWorkletNode(ac, 'arp-synth', {numberOfInputs: 0, numberOfOutputs: 1, outputChannelCount: [2], processorOptions: {events, offline: !!offline, cap: this.capN || 24, smp}}); n.connect([this.bassBus, this.bedsBus, this.leadBus][eng]); this.wk.push(n);
  if (!offline) { n.nv = 0; n.sent = 0; n.eng = eng; n.to = [[this.bassBus, this.bedsBus, this.leadBus][eng]]; n.sink = this.sink;
    n.port.onmessage = e => { const m = e.data; if (!m) return; if (m.cmd === 'nv') n.nv = m.n; else if (m.cmd === 'idle') { n.idle = m.n === n.sent; this.parkEngine(eng) } } }   // (Build 68) nv: how many notes it rang at most in the last second (the device's diagnostics line) · idle: it has rung out every note it was sent
  return n };   // (Build 66) born with the keep-up guard's current cap
// (Build 68) with nothing playing, a budget handheld spent half a core working silence: an engine that has rung out and whose ensemble is asleep is parked, and its next note puts it back first
Audio.prototype.park = function (n) { if (n && this.ac === n.context) parkNode(n) };
Audio.prototype.unpark = function (n) { unparkNode(n) };
Audio.prototype.parkEngine = function (eng) { const sn = this.synthNodes && this.synthNodes[eng], ch = this.wide && this.wide[eng] && this.wide[eng].ch; if (sn && sn.idle && ch && ch.asleep) { this.park(sn); this.park(ch); sn.nv = 0 } };   // (its native width stage stays wired: measured on the Mangmi, taking it out and back in on a change of engine left holes in the sound of up to a quarter of a second)
Audio.prototype.wakeEngine = function (eng) { const sn = this.synthNodes && this.synthNodes[eng], ch = this.wide && this.wide[eng] && this.wide[eng].ch; if (sn) { sn.idle = false; this.unpark(sn) } if (ch) { ch.asleep = false; this.unpark(ch) } };   // (it is awake from here on: only a fresh word that it has fallen asleep again lets it be parked)
// (Build 68) a SOUND-page dial turned: the notes of this sound that ring now (and those already handed over) take it at once, and WIDTH's stereo stage moves with it
/* WIDTH: the sides against the middle. (Build 83) turned since Build 83 it goes further above 5, and gives a sound that has no sides of its own some: its middle above 250 Hz, 13 ms late, added on the left and
   taken away on the right, so in mono it cancels and the sound is as it was */
Audio.prototype.widthTo = function (eng, sh, ta) { const ac = this.ac, M = this.ms && this.ms[eng]; if (!M) return; const w0 = Number.isFinite(sh[6]) ? Math.max(0, Math.min(2, sh[6] / 5)) : 1, up = (sh[10] & 64) && w0 > 1 ? w0 - 1 : 0, wid = w0 + .6 * up, to = (p, v) => { p.cancelScheduledValues(ta); p.setValueAtTime(p.value, ta); p.linearRampToValueAtTime(v, ta + .02) };
  if (M.w !== wid) { M.w = wid; const A1 = (1 + wid) / 2, B1 = (1 - wid) / 2; [A1, B1, B1, A1].forEach((v, q) => to(M.k[q].gain, v)) }
  if (up && !M.sp) { const mo = ac.createGain(), hp = ac.createBiquadFilter(), dl = ac.createDelay(.05), a = ac.createGain(), b = ac.createGain(); mo.channelCount = 1; mo.channelCountMode = 'explicit'; hp.type = 'highpass'; hp.frequency.value = 250; dl.delayTime.value = .013; a.gain.value = b.gain.value = 0; M.sum.connect(mo); mo.connect(hp); hp.connect(dl); dl.connect(a); dl.connect(b); a.connect(M.mg, 0, 0); b.connect(M.mg, 0, 1); M.sp = {a, b, v: 0} }
  if (M.sp && M.sp.v !== up) { M.sp.v = up; to(M.sp.a.gain, .6 * up); to(M.sp.b.gain, -.6 * up) } };
Audio.prototype.liveShape = function (eng, snd, shape, o) { const ac = this.ac; if (!ac || !this.synthOn) return; o = o || {};
  const s0 = shape || DEF_SHAPE, sh = Array.from({length: Math.max(4, s0.length)}, (_, k) => Number.isFinite(s0[k]) ? Math.max(0, Math.min(k === 10 ? 1023 : 10, s0[k])) : k > 6 ? 0 : 5), LB = o.lab || null, E = shaped(eng, snd, sh, LB && LB.env);
  this.widthTo(eng, sh, ac.currentTime);
  const sn = this.synthNodes && this.synthNodes[eng]; if (sn) sn.port.postMessage({cmd: 'shape', eng, snd, lid: LB ? LB.id : -1, sh, E: {a: E.a, d: E.d, s: E.s, r: E.r, b: o.fit77 ? 0 : E.b}}) };
/* (Build 71) THE LOAD GUARD's hands (js/main.js): k fewer notes may ring on each engine but the bass — past that only tails fade (js/synth.js, trim) — or step
   notes back, up to all 24 */
Audio.prototype.voiceShed = function (k) { if (!this.synthOn) return; for (const e in this.synthNodes) { const sn = this.synthNodes[e]; if (!sn || +e === 0) continue; const n = Math.max(4, Math.min(sn.soft || 24, sn.nv || 24) - k); if (n !== sn.soft) { sn.soft = n; sn.port.postMessage({cmd: 'soft', n}) } } };
Audio.prototype.voiceUnshed = function (k) { if (!this.synthOn) return; for (const e in this.synthNodes) { const sn = this.synthNodes[e]; if (!sn || !(sn.soft < 24)) continue; sn.soft = Math.min(24, sn.soft + k); sn.port.postMessage({cmd: 'soft', n: sn.soft}) } };
Audio.prototype.voiceSoft = function () { let m = 24; for (const e in this.synthNodes || {}) { const sn = this.synthNodes[e]; if (sn && sn.soft < m) m = sn.soft } return m };
Audio.prototype.loadNow = function () { return this.loadAt && performance.now() - this.loadAt < 1500 ? this.load : null };   // (Build 71) the audio thread's share in use, if it was measured in the last moment
Audio.prototype.synthVoices = function () { let s = 0; for (const e in this.synthNodes || {}) { const n = this.synthNodes[e]; if (n && n.nv) s += n.nv } return s };
/* let go of the notes that were started with o.hold = id (Y TO HEAR, held): they end now, as a key lifted would end them */
Audio.prototype.releaseHeld = function (eng, id) { const sn = this.synthNodes && this.synthNodes[eng]; if (sn) sn.port.postMessage({cmd: 'release', hold: id});
  const pend = this.synthPend && this.synthPend[eng]; if (pend) for (const q of pend) if (q.hold === id) q.off = Math.min(q.off, q.t + .25);
  if (this.ac) for (const v of this.voices || []) if (v.hold === id && v.eng === eng && !v.let) { v.let = true; const at = Math.max(this.ac.currentTime, v.start + .25), p = v.amp.gain;   // (Build 77) the older voices too: a held note struck while the synth engine is away (a rebuilt sound system, a device without it) rang on for ten minutes, past STOP
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(at); else p.cancelScheduledValues(at); p.setTargetAtTime(0, at, .05); v.end = at + .5; v.oscs.forEach(x => { try { x.stop(at + .5) } catch (e) {} }) } };
/* A NEW SOUND AT ONCE (Build 49): the old sound's notes fade in ~12 ms, the ones not yet begun are dropped; a new sound never glides in from the old one's last note */
/* HUSH (Build 59): the last volume to silence in 20 ms (on = true) or back up in 30 ms — so leaving the page never ends on a cut, a click or a buzz */
/* LEVEL (Build 60): the preset's volume in dB, -12 … +6, glided so a change never clicks */
Audio.prototype.setLevel = function (db) { this.levelDb = db || 0; const m = this.master; if (!m || !this.ac) return; m.gain.setTargetAtTime(MASTER * Math.pow(10, (this.levelDb + (this.hidDb || 0)) / 20), this.ac.currentTime, .03) };
/* (Build 78, Zac 12-25: "they need to have some uniform strength and output") THE HIDDEN LEVEL, beside LEVEL at the master, as a Nord or Serum patch keeps its own
   output level: the sound's own trim (every sound at its default settings at one loudness) plus the patch's own (a FACTORY preset or a TEST at one loudness).
   The drums keep theirs: the same dB is taken back off them before they join the mix. Offline (EXPORT) it is set at once, before the file renders */
Audio.prototype.setHid = function (db, fast) { db = db || 0; if (db === (this.hidDb || 0)) return; this.hidDb = db; const m = this.master, ac = this.ac, D = this.dk; if (!m || !ac) return; const v = MASTER * Math.pow(10, ((this.levelDb || 0) + db) / 20), w = Math.pow(10, -db / 20);
  if (this.offline) { m.gain.value = v; if (D && D.mix) D.mix.gain.value = w; return } const g = fast ? .004 : .03 /* (fast: there before the note Y plays) */; m.gain.setTargetAtTime(v, ac.currentTime, g); if (D && D.mix) D.mix.gain.setTargetAtTime(w, ac.currentTime, g) };
Audio.prototype.hush = function (on, fast) { const ac = this.ac, d = this.dest; if (!ac || !d) return; const t = ac.currentTime, p = d.gain; if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t); else { p.cancelScheduledValues(t); p.setValueAtTime(p.value, t) } p.linearRampToValueAtTime(on ? 0 : 1, t + (on ? (fast ? .004 : .02) : .03)) };   // (Build 65) fast: 4 ms, for leaving the app — silent before the phone can freeze the sound mid-note
/* THE PAGE IS GOING (Build 61): no time for a fade — the output goes silent on the very next block, leaves the speakers, and the sound system is
   closed, so the last sliver of sound can never be left repeating as a buzz (Zac 12-17, closing the ARPCADE artifact: "a loud high buzz") */
Audio.prototype.silence = function () { const ac = this.ac, d = this.dest; if (!ac) return; if (d) { const p = d.gain; p.cancelScheduledValues(0); p.setValueAtTime(0, ac.currentTime); p.value = 0; try { d.disconnect() } catch (e) {} }
  try { const c = ac.close(); if (c && c.catch) c.catch(() => {}) } catch (e) {} };
Audio.prototype.cutSynth = function (keep, secs) { if (!this.ac) return; if (keep === undefined) this.cutsN = (this.cutsN || 0) + 1; /* (Build 73) counted: a held bass struck before a cut is gone · (Build 77) keep: one engine is left alone, its notes ring on (the bass held under BEDS or LEAD while the arp gets another sound) */ const t = this.ac.currentTime; this.last = [0, 1, 2].map(e => e === keep ? this.last[e] : null); this.lastH = [0, 1, 2].map(e => e === keep ? this.lastH[e] : []); if (this.cutQ) this.cutQ = []; if (this.nH) { this.nH = this.nH.filter(h => h[0] < t + .02); for (const h of this.nH) h[1] = Math.min(h[1], t + .03) }   /* (Build 72) cut: nothing rings past its 12 ms fade */
  if (this.synthOn) { for (const e in this.synthNodes) { const sn = this.synthNodes[e]; if (sn && +e !== keep) sn.port.postMessage({cmd: 'cut', s: secs}) } for (const e in this.synthPend) if (+e !== keep) this.synthPend[e] = [] }
  for (const v of this.voices || []) { if (v.eng === keep) continue; const p = v.amp.gain; holdAt(p, t); p.setTargetAtTime(0, t, .004); v.oscs.forEach(o => { try { o.stop(t + .06) } catch (e) {} }) } this.voices = keep === undefined ? [] : this.voices.filter(v => v.eng === keep) };
/* A HARD CUT (Build 83, Zac 12-29 on the randomizer: "there's a big decay trail of sound bleeding into the next random loop, but I want it hard cut, no overlap at all. Crisp, clean, no glitch"):
   the whole instrument is shut in 4 ms, and while it is shut everything that could still ring is emptied: every voice, the drums' hits, the echoes' lines, the halls, the new effects, a
   punch just let go. It opens again 46 ms after the press, just before the first note, on nothing at all. Every time here is the audio clock's own, so a busy screen cannot stretch it. (UI sounds do not pass here) */
const CUT_LEN = .046;
Audio.prototype.hardCut = function () { const ac = this.ac, c = this.cutG; if (!ac || !c || this.offline || !Number.isFinite(ac.currentTime)) return; const t = ac.currentTime, at = t + .03, p = c.gain, fx = this.fx, D = this.dk;
  p.cancelScheduledValues(0); p.setValueAtTime(p.value, t); p.linearRampToValueAtTime(0, t + .004); p.setValueAtTime(0, t + CUT_LEN - .002); p.linearRampToValueAtTime(1, t + CUT_LEN);
  for (const [t0, q] of this.dLive || []) if (t0 <= t) { try { q.cancelScheduledValues(t); q.setTargetAtTime(0, t, .002) } catch (e) {} } this.cutDrums(); this.cutSynth(undefined, .004);   /* the voices are gone well before the halls are emptied: what still faded went back into them */
  const wipe = n => { if (n && n.port) n.port.postMessage({cmd: 'empty', at: t + .026}) };
  if (fx.delay && (fx.delay.on || fx.delay.hooked)) fx.delay.d.fresh(at); if (fx.ping && (fx.ping.on || fx.ping.hooked)) { fx.ping.dl.fresh(at); fx.ping.dr.fresh(at) }
  if (fx.verb) wipe(fx.verb.node); for (const u of PLUS_ALL) if (fx[u + '+']) wipe(fx[u + '+'].node);
  if (D) { if (!D.lazy && D.eDl && (this.dfx[5] || D.eHot)) { D.eHot = this.dfx[5] > 0; D.eDl.fresh(at) } wipe(D.room) }
  for (const k of ['echo', 'wash', 'freeze']) { const s = this.pk && this.pk[k], q = this.pkS && this.pkS[k]; if (!s || !s.joined || (q && q.held)) continue; s.wet.gain.cancelScheduledValues(t); s.wet.gain.setTargetAtTime(0, t, .002); if (q) q.end = Math.min(q.end, t); this.pkPart(s, t - .05) } };
/* ...and the new sound's level is there from its first note: LEVEL and the hidden level glide when a dial is turned, and the first notes after a cut came in at the last preset's */
Audio.prototype.cutLevel = function () { const ac = this.ac, m = this.master; if (!ac || !m || this.offline || !Number.isFinite(ac.currentTime)) return; const t = ac.currentTime + .005, set = (p, v) => { p.cancelScheduledValues(0); p.setValueAtTime(v, t) };
  set(m.gain, MASTER * Math.pow(10, ((this.levelDb || 0) + (this.hidDb || 0)) / 20)); if (this.dk && this.dk.mix) set(this.dk.mix.gain, Math.pow(10, -(this.hidDb || 0) / 20)) };
/* (Build 70) the notes handed over to start at t or later are taken back, unheard — every note already sounding rings on (OCTAVE JUMP plans them again) */
Audio.prototype.dropFrom = function (t) { if (!this.ac) return;
  if (this.cutQ) this.cutQ = this.cutQ.filter(q => q.t < t);
  if (this.nH) this.nH = this.nH.filter(h => h[0] < t);   // (Build 72) the notes taken back never sound
  if (this.synthOn) { for (const e in this.synthNodes) { const sn = this.synthNodes[e]; if (sn) sn.port.postMessage({cmd: 'drop', from: t}) } for (const e in this.synthPend) this.synthPend[e] = (this.synthPend[e] || []).filter(v => v.t < t) }
  for (const v of this.voices || []) if (v.start >= t) { try { v.amp.disconnect() } catch (x) {} for (const o of v.oscs) { try { o.stop() } catch (x) {} } }
  this.voices = (this.voices || []).filter(v => v.start < t);
  if (this.lastH) for (let e = 0; e < 3; e++) { const H = this.lastH[e]; while (H.length && H[H.length - 1].t >= t) H.pop(); this.last[e] = H.length ? H[H.length - 1] : null } };
Audio.prototype.voiceCap = function (n) { this.capN = n; if (!this.synthOn) return; for (const e in this.synthNodes) { const sn = this.synthNodes[e]; if (sn) sn.port.postMessage({cmd: 'cap', n}) } };   // (Build 66) THE KEEP-UP GUARD
Audio.prototype.flushSynth = function () { if (!this.synthOn) return; for (const e in this.synthPend) if (!this.synthNodes[e] && this.synthPend[e].length) { this.synthNodes[e] = this.synthNodeFor(this.ac, this.synthPend[e], true, +e) } this.synthPend = {} };
/* THE ECHOES KEEP THE GROOVE'S TIME (Zac 12-16: "delay and pingpong are out of sync with the BPM/rhythm"). They were always counted in straight
   sixteenths — three for DELAY, two for PING PONG — which is right on a straight groove and wrong on the others: on TRIPLET the echoes fell between
   the notes, and on a swung groove (SWING, BROKEN, or the SWING dial) DELAY's echo landed just ahead of every late off-beat, a flam on each one.
   Now they are counted in the groove's OWN steps: PING PONG two steps a bounce; DELAY three steps, or four on a swung groove (swing repeats every
   two steps, so only an even count puts each echo back on a note's own place). The game tells the engine the groove (groove()) as it plays.
   ⭐ 2.41.1 (Zac 12-16, the very original pattern and vibe): back to straight sixteenths on every groove — the groove is still reported, the echoes no longer follow it. */
Audio.prototype.groove = function (div, swung) { if (this.ac) this.tickT = this.ac.currentTime;   /* (Build 72) the scheduler asks this on every pass: it has handed over every note up to 0.2 s past now (rptQuiet trusts that) */ div = div === 3 ? 3 : 4; swung = !!swung; if (div === this.eDiv && swung === this.eSw) return; this.eDiv = div; this.eSw = swung; this.setTempo(this.bpm) };
Audio.prototype.echoTimes = function () { const b = 60 / this.bpm, m = ETIME[this.fxp.etime] || 1; return [Math.min(6, b * 2 * m), Math.min(3.9, b * m)] };   // (Build 78) DELAY's longest is 6 s, on the beat down to 40 BPM (it was cut to 3.9 s under 62)   // (Build 69) x DELAY's TIME   // (Build 53, Zac 12-16) DELAY = a half note, PING PONG = a quarter note — whole beats, in time on every groove
/* (Build 72, Zac 12-21: "always keeps on a tight, smooth rhythm") a new tempo (or groove) under a held punch: GATE and REPEAT stop at once, as TREMOLO does, and come back on the
   next bar line on the new grid (GATE chopped on at the old tempo, REPEAT was gone till it was pressed again, its subdivision went round on its own); ECHO THROW takes the new grid's time */
Audio.prototype.pkTempo = function (t) { if (!this.plan) return; const S = this.pkS || {}, g = S.gate, R = S.repeat, u = this.pk && this.pk.sub, G = this.pk && this.pk.gate;
  if (g && g.held && G) { fadeTo(G.dry.gain, t, 1, .012); fadeTo(G.wet.gain, t, 0, .012); if (G.osc) { try { G.osc.stop(t + .05) } catch (e) {} G.oEnd = t } g.lost = true }
  if (R && u && u.joined) { for (const [q, v] of [[u.wet.gain, 0], [u.dry.gain, 1], [u.gate.gain, 1], [u.fbk.gain, 0]]) { const w = q.value; holdAt(q, t); q.setValueAtTime(w, t); q.linearRampToValueAtTime(v, t + .008) } holdAt(u.dl.delayTime, t); R.subs = [] }
  if (R && R.held) R.lost = true };
Audio.prototype.pkBack = function (t0) { for (const k of ['repeat', 'gate']) { const p = this.pkS && this.pkS[k]; if (p && p.held && p.lost) { this.punchOn(k, t0); if (k === 'gate') this.pkS.gate.t0 = p.t0 } }
  const e = this.pkS && this.pkS.echo, s = this.pk && this.pk.echo; if (e && e.held && s && s.joined) { const D = this.pkEcho(); if (Math.abs(D - e.base) > 1e-4) { e.base = D; const d = this.echoLad(D)[e.ri]; if (Math.abs(s.vs[s.av].D - d) > 1e-4) this.echoTo(s, d, this.ac.currentTime) } } };
Audio.prototype.setTempo = function (bpm) {
  this.bpm = bpm; if (!this.ac || !this.fx.delay) return; const t = this.ac.currentTime, fx = this.fx; this.rates();
  const had = !!this.plan; this.pkTempo(t); this.plan = null; this.fxDrop(had || !!this.dlKeep); this.repeatOff(); this.drumRepeatOff(); this.trem();   // a new tempo: REPEAT and TREMOLO stop at once and come back on the next bar line, in time
  if (had && fx.trem.node) { const pr = fx.trem.node.parameters; for (const k of ['depth', 'anchor', 'rate']) pr.get(k).cancelScheduledValues(t); pr.get('depth').setValueAtTime(0, t); this.tremHold = true }   // (Build 67 audit) the audio-thread tremolo too: it went on chopping at the old tempo until the next bar line (tremHold: its depth comes back on that line, see trem)
};
/* (Build 69) the times and speeds that follow the tempo: the echoes (x DELAY's TIME), the wah (x WAH SPEED), the flanger and the phaser (x MOTION's SPEED) */
Audio.prototype.rates = function () { const bpm = this.bpm, t = this.ac.currentTime, fx = this.fx, [dT, pT] = this.echoTimes(), ws = SPD[this.fxp.wspd] || 1, ms = SPD[this.fxp.mspd] || 1;
  fx.delay.d.set(dT, t); fx.ping.dl.set(pT, t); fx.ping.dr.set(pT, t); if (this.dk && this.dk.eDl) this.dk.eDl.set(Math.min(1.9, .75 * 60 / bpm), t);   // (Build 72) a new time crossfades in at true pitch (echoLine)   // (Build 66) the drums' DELAY: a dotted eighth
  fx.wah.lfo.frequency.setTargetAtTime(bpm / 60 / 2 * ws, t, .05); fx.flang.lfo.frequency.setTargetAtTime(bpm / 240 * ms, t, .05); if (fx.wah.wahNode) fx.wah.wahNode.parameters.get('rate').setTargetAtTime(bpm / 60 / 2 * ws, t, .05); fx.phase.lfo.frequency.setTargetAtTime(bpm / 60 / 8 * ms, t, .05); if (fx.phase.node) fx.phase.node.parameters.get('rate').setTargetAtTime(bpm / 60 / 8 * ms, t, .05);
  { const p = plusPar(this, 'dly', 'beat'); if (p) p.setValueAtTime(60 / bpm, t) } for (const k of ['wspd', 'mspd', 'etime']) if (this.dl[k] && !(this.dlKeep && k in this.dlKeep && !this.plans.length && !heldDl(this, k, t))) this.dlRun(k) };   // (Build 78) a dial kept standing by a new tempo takes it in fxDrop
/* (Build 69) one of the EFFECTS page's other dials, heard at once (each glides, as the levels do) */
Audio.prototype.setFx = function (k, v, force) { if (!(k in FXP_DEF) || (!force && this.fxp[k] === v)) return; this.fxp[k] = v; if (k === 'every' && !force) this.evFrom = (this.barK || 0) + (this.plan ? 0 : 1); if (!this.ac || !this.fx.delay) return;
  if (k === 'fres') this.resTo();   /* (Build 78, Zac 12-25) VOWEL, TOUCH and STRINGS take RESONANCE from here: the player's
     dial, never EVOLUTION's turns of it (dlList, the FILTER's own Q) — so a song with FILTER EVOLUTION sounds as it did. The same dB a click as the FILTER's peak, 1 at 5 (js/effects.js, ArpFlt) */
  if (this.dl[k]) return this.dlRun(k); const t = this.ac.currentTime, fx = this.fx, m = this.fxm(), u = KIND[k];
  if (u !== 'stt' && KINDS[u].fx.some(id => this.lv[id])) { this.dlSet(k, v, t, .05); if (k === 'dtone' && this.lv.crush) this.lvRun('crush'); return } this.dlSet(k, v, t, .03, true);   // (Build 76) while one of its effects is moving, the dial acts on it as it stands · the new effects follow the same dials
  // (Build 72) force: a new graph takes the dial as it stands (fxAll) · EVERY's groups count from this bar (evOn)
  if (k === 'dtone') { const x = (this.wets.crush || 0) / 100; if (x) fx.crush.lp.frequency.setTargetAtTime(Math.max(2600, 18000 - 15400 * Math.pow(x, .8)) * m.dcut, t, .02); if (fx.crush.tl) fx.crush.tl.gain.setTargetAtTime(9 * m.dtilt, t, .03); for (const id of ['dist', 'fold']) { const n = fx[id].node, tp = n && n.parameters.get('tone'); if (tp) tp.setTargetAtTime(m.dtone, t, .03) } }
  else if (k === 'fres') for (const f of [fx.djf.lp, fx.djf.hp]) f.Q.setTargetAtTime(m.fres, t, .03);
  else if (k === 'wspd' || k === 'etime') this.rates();
  else if (k === 'mspd') { this.rates(); const P = this.plan; if (fx.trem.node && P) fx.trem.node.parameters.get('rate').setValueAtTime(m.mspd / P.pulse, t); else this.trem() }
  else if (k === 'efb') { const xd = (this.wets.delay || 0) / 100, f = m.efb(.4 + .25 * (this.wets.ping || 0) / 100, v, LOOP_TOP); if (xd) fx.delay.fb.gain.setTargetAtTime(m.efb(.3 + .3 * xd, v, LOOP_TOP), t, .05); if (this.wets.ping) { fx.ping.fl.gain.setTargetAtTime(f, t, .05); fx.ping.fr.gain.setTargetAtTime(f, t, .05) } }
  else if (k === 'vsize' || k === 'vtone' || k === 'vpre') { const n = fx.verb.node; if (n) { n.parameters.get('size').setTargetAtTime((2.4 + 2 * (this.wets.verb || 0) / 100) * m.vsize, t, .1); n.parameters.get('damp').setTargetAtTime(Math.max(800, Math.min(16000, 5200 * m.vtone)), t, .1); const pp = n.parameters.get('pre'); if (pp) pp.setValueAtTime(m.vpre, t) } }
  else if (this.wets.rpt > 0 && !this.rptHeld) { this.repeatOff(); this.repeat(this.wets.rpt) } };   // SLICE · FADE · EVERY: the bar that is playing is planned again
Audio.prototype.fxm = function (o) { const p = o ? Object.assign({}, this.fxp, o) : this.fxp, e2 = (v, k) => Math.pow(2, (v - 5) / k); return {dtone: e2(p.dtone, 2.5), dcut: e2(p.dtone, p.dtone <= 5 ? 2.5 : 25 / 3), dtilt: (p.dtone - 5) / 5, fres: p.fres === 5 ? 3 : p.fres < 5 ? -3 + 1.2 * p.fres : 3 + (this.o82.flt ? 2.4 : 3.3) * (p.fres - 5), mspd: SPD[p.mspd] || 1, vsize: e2(p.vsize, 4), vtone: e2(p.vtone, 2.5), vpre: p.vpre <= 5 ? .0042 * p.vpre : .021 + .0128 * (p.vpre - 5), efb: (f0, v, top) => { if (v === 5) return f0; if (v < 5) return f0 * v / 5; if (!top || v <= 7) return f0 + (.9 - f0) * (v - 5) / 5; const f7 = f0 + (.9 - f0) * .4; return f7 + (top - f7) * (v - 7) / 3 }} };   // (Build 69) each dial's number as the sound reads it (at 5, or the middle: as designed)
/* (Build 77) the most that goes round the old DELAY and PING PONG. Their loop's two filters lift a little at their corners (1.2 times, at 340 Hz and 2.5 kHz), so
   with FEEDBACK at 9 a round came back as loud as it left and at 10 louder: the echoes never died, and grew by themselves. Up to 7 the dial is as it was; from there
   it now runs to .8 at 10 (8, 9 and 10 still three lengths, each fading). The new echoes have no such filters and keep the whole range */
const LOOP_TOP = .8;
Audio.prototype.fxAll = function () { for (const k in this.fxp) if (this.fxp[k] !== FXP_DEF[k] && !RPT_DIALS.includes(k)) this.setFx(k, this.fxp[k], true) };   // (Build 69) a new graph takes the dials that are not as designed
/* (Build 72, Zac 12-21: "make sure that it's all working properly") ...and now really does: setFx skips a dial that has not moved, so the new graph (a fresh sound
   engine, or the audio thread's effects arriving) kept RESONANCE, DRIVE's TONE, REVERB's TONE and PRE-DELAY at their defaults while their dials showed
   otherwise (measured: the FILTER's Q 12.6 before a rebuild, 3 after). Forced, every one of them is set again. SLICE, FADE and EVERY are read as each bar is planned */
const RPT_DIALS = ['slice', 'fade', 'every'];
/* wet 0..100. For distortion-type effects the amount also pushes the drive; filters move their cutoff. */
/* true bypass: an effect at 0 is cut off from the signal, so it costs nothing. */
// (Build 68) a parked processor feeds a dead end (sink), so the browser does not call it: asleep or with nothing to play, a call would change nothing
function parkNode(n) { if (!n || n.parked || !n.to || !n.sink) return; try { n.disconnect() } catch (e) {} n.connect(n.sink); n.parked = true }
function unparkNode(n) { if (!n || !n.parked) return; n.parked = false; try { n.disconnect() } catch (e) {} for (const d of n.to) n.connect(d) }
/* (Build 71) an effect that is off leaves the graph: its return (at 0) is unhooked once its lines have run dry, and hooked up again the moment it comes on */
const slotUnhook = s => { if (s.fed || !s.hooked) return; const ac = s.wet.context, q = s.wet.gain, t = ac.currentTime;
  if (q.value > 1e-5) { holdAt(q, t); q.setValueAtTime(q.value, t); q.linearRampToValueAtTime(0, t + .02) }   // a ring-out's last trace (its fade is a curve that only nears 0) to exactly 0
  clearTimeout(s.um); s.um = setTimeout(() => { if (s.on || !s.hooked) return; try { s.wet.disconnect(s.out) } catch (e) {} s.hooked = false; if (s.rings && s.node) s.node.port.postMessage({cmd: 'wipe'}) }, ((s.drain || .1) + .03) * 1000) };   // (Build 77) a new echo or hall let go before it had come to rest is emptied (js/effects.js, sleepy): what it held never comes back
function route(s, on, t) {
  if (on) { clearTimeout(s.off); clearTimeout(s.um); if (!s.hooked) { s.wet.connect(s.out); s.hooked = true } if (s.close) { s.close(); s.close = null } if (s.pk) { s.pk.asleep = false; unparkNode(s.pk) } if (!s.on) { s.inp.connect(s.wetIn); if (s.loop) s.loop.connect(s.loopTo); s.on = true }   // (Build 68) a parked effect is put back before anything reaches it
    if (s.send) { s.send.gain.cancelScheduledValues(t); s.send.gain.setTargetAtTime(1, t, .01) } }
  else if (s.on) { clearTimeout(s.off); const ring = s.tail ? s.tail() : 0;
    if (s.send) { s.send.gain.cancelScheduledValues(t); s.send.gain.setTargetAtTime(0, t, .01) }   // the door in closes; the echoes inside keep going
    s.off = setTimeout(() => { if (s.on) { try { if (!s.fed) s.inp.disconnect(s.wetIn); if (s.loop) s.loop.disconnect(s.loopTo) } catch (e) {} s.on = false; if (s.pk && s.pk.asleep) parkNode(s.pk); slotUnhook(s) } }, 150 + (ring + (s.hold || 0)) * 1000) }   // after the fade (and the tail) · (Build 68) off and asleep: parked
}
Audio.prototype.setWet = function (id, w, hit) {   // (hit: a d-pad press on REPEAT — always a fresh punch · (Build 72) 'dial': the player turned the dial)
  const w0 = this.wets[id]; this.wets[id] = w; if (!this.ac || !this.fx.delay) return; if (this.lv[id]) return this.lvRun(id); if (PLUS[id]) return this.plusWet(id, w); if (!this.fx[id]) return; const s = this.fx[id], t = this.ac.currentTime, x = w / 100;
  const ringing = !w && s.on && s.tail, was = s.on;   // an echo or the reverb going off: its tail rings out
  route(s, !!w, t); const early = t < .05;   // (early: the start of a render, where everything is simply where it should be)
  const mix = (wet, dry, at = t, tc = .02) => { s.wet.gain.cancelScheduledValues(t); s.dry.gain.cancelScheduledValues(t);
    if (ringing) { const ring = s.tail(); s.wet.gain.setValueAtTime(s.wet.gain.value, t); s.wet.gain.setTargetAtTime(0, t + ring * .7, ring * .08) }   // the return stays open while the tail dies away, then closes softly
    else s.wet.gain.setTargetAtTime(wet, at, tc);
    s.dry.gain.setTargetAtTime(dry, at, tc) };
  switch (id) {
    case 'dist': if (s.node) { const [d, wt, dr] = distAt(x, this.o82.drv); s.node.parameters.get('drive').setTargetAtTime(d, t, .02); mix(wt, dr) } else { s.pre.gain.setTargetAtTime(1 + x * 5, t, .02); mix(x * .3 * (1 - .55 * x), 1 - x * .85) } break;   // level-matched to the dry sound across the dial (measured per engine, 2.37): it adds grit, not level — and no longer sinks as it climbs
    case 'crush': {   /* BITCRUSH, eased in (Zac 12-15: "like 10% is already super intense ... ease that in more"). The dial no longer blends in a fixed
         6-step crush: it sets HOW crushed — about 12 bits at 10% (a faint grain), 9 at 30%, 7 at 50%, 3 at 100% — and the crushed sound replaces
         the clean one. Its tone filter opens wide at the bottom of the dial and closes as it climbs. */
      const bits = crushBits(x, this.o82.drv);   // (Build 78) see crushBits
      /* (2.27) quantized on a μ-law curve, the way classic samplers companded: the grit is the same, but a quiet or steady sound (a pure square)
         keeps its levels instead of rounding away to silence at the bottom of the dial — and silence stays silence (no offset) */
      if (w > 0 && bits !== s.bits) { crushTo(s, crushCurve(bits), early || !was); s.bits = bits }
      const fc = Math.max(2600, 18000 - 15400 * Math.pow(x, .8)) * this.fxm().dcut; if (w && !was && !early) s.lp.frequency.setValueAtTime(fc, t); else if (w) s.lp.frequency.setTargetAtTime(fc, t, .02);   /* (Build 72) from 0 its corner is there before it is heard, and on the way to 0 it stays put: it used to fly open under the fade, a burst of bare crush */   /* (Build 69) x DRIVE's TONE (Build 72: dcut, see fxm) */ mix(w ? this.o82.drv ? 1 : 1 - .3 * x * x * x : 0, w ? 0 : 1); break }
    case 'fold': { const [d, wt, dr] = foldAt(Math.abs(w), this.foldOld), o = Math.min(1, d); if (s.node) { s.node.parameters.get('drive').setTargetAtTime(d, t, .02); mix(wt, dr) } else { s.pre.gain.setTargetAtTime(.6 + d * 2.4, t, .02); mix(o * .28 * (1 - .55 * o), 1 - o * .8) } break }   // (the same level-matching as DISTORT) · (Build 78) foldAt
    case 'djf': {   // centre-zero: below 0 the low pass closes toward 340 Hz, above 0 the high pass opens toward 1.8 kHz
      const lo = Math.max(0, -x), hi = Math.max(0, x);
      /* (Build 72, Zac 12-21: "no ... awkward phase in between") a closed filter turns the sound's phase, so fading it against the plain sound hollowed the notes
         near its corner (10 dB for a moment). Now the two only ever trade places while the filter stands wide open, where they are the same: from 0 it
         fades in open, then closes; to 0 it opens first, then the plain sound takes over */
      const L = s.lp.frequency, H = s.hp.frequency, go = (lf, hf, at, tc) => { for (const [q, v] of [[L, lf], [H, hf]]) { q.cancelScheduledValues(t); q.setTargetAtTime(v, at, tc) } }, lf = 20000 * Math.pow(340 / 20000, lo), hf = 20 * Math.pow(1800 / 20, hi);
      if (early) { go(lf, hf, t, .03); mix(w ? 1 : 0, w ? 0 : 1) }
      else if (!w) { if (w0 || hit === 'settle') { go(20000, 20, t, .02); mix(0, 1, t + .12, .008) } }
      else { if (!w0 || !was) { if (s.wet.gain.value < .02) { L.cancelScheduledValues(t); H.cancelScheduledValues(t); L.setValueAtTime(20000, t); H.setValueAtTime(20, t); s.openT = t + .045 } mix(1, 0, t + .008, .008) } go(lf, hf, Math.max(t, s.openT || 0), .03) }
      break }
    case 'flang': {   // deeper sweep and more feedback as it climbs; the copy and the dry sound kept near equal (that is what carves the notches), level held
      /* (Build 72, Zac 12-21: "I'm not necessarily hearing the changes") the copy now grows with the dial: at 10 % it already stood nearly level with the
         dry sound, so the notches were all but full from the first press and 10 % sounded like 100 %. 100 % is exactly as it was */
      const nu = !this.o82.mot, xs = Math.pow(x, nu ? .5 : .7); s.dep.gain.setTargetAtTime(.0012 + .0026 * x, t, .05); s.fb.gain.setTargetAtTime(w ? .2 + .55 * x : 0, t, .05); mix(w ? (nu ? .85 - .2 * x : .85) * xs : 0, w ? 1 - (nu ? .4 : .3) * xs : 1); break }
    case 'wah': mix(x, 1 - x * .7); break;
    case 'phase': { const q = this.o82.mot ? x : Math.pow(x, .6); mix(q, 1 - q * .35) } break;
    case 'rpt': if (this.rptHeld && w > 0) this.punch(w, hit); else { this.rptLast = 0; this.repeatOff(); let after = 0;
      /* (Build 72, Zac 12-21: "make sure that it's all working properly and in real time") REPEAT turned on from 0 by hand stutters once at once, on the
         next step — the bar plan alone was first heard at the bar's end, up to a bar later (1.8 s measured) — then the bar plan carries on */
      if (w > 0 && hit === 'dial' && !(w0 > 0) && this.punch(w, true, false, 0, true)) { after = this.rptRoll.until; this.rptLast = 0 }
      if (w > 0) this.repeat(w, after) } break;   // held: a punch, right on the beat (bounded by the level); otherwise the bar plan   // held: played by hand (a new level only re-cuts the slice if its length changes)   // re-planned for the bar that is playing (from the next grid step), so the dial answers at once
    case 'trem': mix(w ? 1 : 0, w ? 0 : 1); this.trem(); break;   // 10% = a gentle pulse, 100% = a full chop, never louder than dry
    case 'delay': mix(x * .8, 1); if (s.fb) s.fb.gain.setTargetAtTime(this.fxm().efb(.3 + .3 * x, this.fxp.efb, LOOP_TOP), t, .05); break;   // more dial = louder AND longer: 3 to 7 audible repeats
    case 'ping': mix(x * .8, 1); if (s.fl) { const f = this.fxm().efb(.4 + .25 * x, this.fxp.efb, LOOP_TOP); s.fl.gain.setTargetAtTime(f, t, .05); s.fr.gain.setTargetAtTime(f, t, .05) } break;   // (Build 69) x DELAY's FEEDBACK
    case 'verb': mix(x * .9, 1 - x * .25); if (s.node) s.node.parameters.get('size').setTargetAtTime((2.4 + 2 * x) * this.fxm().vsize, t, .1); break;   // (Build 69) x REVERB's SIZE   // (2.30) more reverb = a bigger room, 2.4 s → 4.4 s
  }
};

/* ── (Build 76) EVERY EFFECT, MOVING ──
   The dials' own numbers (wets, fxp) are always the player's. Two things move an effect on top of them, and neither ever writes to a dial:
   EVOLUTION, a knob a kind (0..100): the kind's seven dials swell with the music and hand over to one another, one to four at a time;
   and a PUNCH: any effect of the EFFECTS page held on a button, from beat to beat, with the stick for how much (left and right) and its character (up and down).
   While one of them has hold of an effect its level is planned ahead on the bar's own grid (lvRun), so a file sounds as the game does; when both let go
   it goes back to the dial, and with neither in play nothing here runs at all: every sound is what it was. */
const lim = (v, a, b) => Math.max(a, Math.min(b, v)), modn = (a, n) => ((a % n) + n) % n;
/* (Build 72, the effects audit) THE DIAL'S OWN SCALE: 10 on the dial is the first level that is clearly heard (measured), then a straight line to 100.
   FILTER has one for each side, [low pass, high pass]. The new effects were made so that the dial is the level */
const FX10 = {dist: 40, crush: 50, fold: 10 /* (Build 78) the dial is the level, see foldAt */, wah: 20, flang: 10, phase: 20, trem: 10, delay: 25, ping: 25, verb: 22, djf: [38, 40], rpt: 10}, fxK = (id, neg) => { const k = FX10[id]; return Array.isArray(k) ? k[neg ? 0 : 1] : k || 10 };
/* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") WAVEFOLD BITES. At 100 it moved a sound less than
   DISTORT at 10 (the voices reach the folder at a tenth to a third of full scale, where a sine is still almost a straight line), and from 5 to 50 hardly at all: its level
   matching held the sum where it was, so whole stretches of the dial (7 to 8, 10 to 16) were not heard and the sound even came back toward the plain one past 40. Its old curve,
   0 to 100, now goes by in the first three clicks (1 is the old 10, 2 the old 30, 3 the old 100, the levels between as they were), and from there the fold is driven on to
   about four times harder while the plain sound leaves, as a wavefolder's FOLD knob drives a sine folder (Buchla 259, Serum's SIN FOLD): folds on folds at the top, every click
   a little more, the wet trimmed to stay near the plain sound's loudness. A level kept before this build is read onto the new one at the place that sounds as it did (foldSettle
   in js/main.js), and foldOld gives back the old level of any new one (what the worlds and the phone's bass read). foldAt: [drive, wet, dry] at a level */
const foldOld = w => { const a = Math.abs(w); return Math.round((a <= 1 ? 10 * a : a <= 2 ? 10 + 20 * (a - 1) : a <= 2.7 ? 30 + 100 * (a - 2) : 100) * 1e9) / 1e9 }, foldNew = o => o <= 10 ? o / 10 : o <= 30 ? 1 + (o - 10) / 20 : 2 + (o - 30) / 100;
const foldAt = (L, old) => { if (L <= 2.7 || old) { const o = L <= 2.7 ? foldOld(L) / 100 : 1 + (L - 2.7); return [Math.min(1, o), o * .3 * (1 - .4 * o), 1 - o * .8] } const u = Math.min(1, (L - 2.7) / 97.3); return [1 + 4 * u, .18 * (1 - .2 * u) * (.8 + .2 * Math.pow(1 - u, 4)), .2 * Math.pow(1 - u, 2)] };   // (L: the level, 0..100)
/* (Build 78) A SOUND KEPT BEFORE THIS CURVE (foldOld, from js/main.js: a save, a FACTORY or TEST edit without dial78fxdials) has EVOLUTION and a punch lift its WAVEFOLD as they always
   did, on the old dial (10 = 35) and the old curve, read onto the new one (a punch past the old top as it was, drive held at 1), so it sounds as it was kept — until WAVEFOLD or
   DRIVE EVOLUTION is turned. fxW / fxD: fxToWet / fxToDial as an effect is lifted (m: a punch's lift); lvQ: a level as heard, for how fine a planned move is kept (lvRun) */
const fxW = (old, id, d, m = 1) => id === 'fold' && old ? foldNew(fxToWet(id, d, 35) * m) : fxToWet(id, d) * m, fxD = (old, id, w) => id === 'fold' && old ? fxToDial(id, foldOld(w), 35) : fxToDial(id, w);
const fxWR = (old, id, d) => id === 'fold' && old ? foldNew(Math.abs(fxToWetR(id, d, 35))) : fxToWetR(id, d);   // (Build 78) fxW, not rounded: EVOLUTION's own (see evoAt79)
/* (Build 83, Zac 12-29: "DISTORTION must bite from the first clicks ... all eight drives clearly different") THE FOUR KINDS MADE ANEW, AND A SONG FROM BEFORE. DRIVE, FILTER, MOTION and STUTTER sound new from Build 83 on (js/effects.js,
   js/synth.js: old, nu); a song, save or preset kept before and using one of them plays that kind exactly as it was made (o82, from js/main.js), until a dial of that kind is turned. distAt: [drive, wet, dry] at a level (0..1) */
const distAt = (x, old) => { if (old) return [x, x * .4 * (1 - .3 * x), 1 - x * .85]; const u = x <= .4 ? x * .25 : .1 + (x - .4) * 1.5, m = Math.min(1, 1.12 * Math.sqrt(u)); return [u, m / DIST_OUT, 1 - m] };
Audio.prototype.setOld82 = function (L) { let any = false; for (const u in this.o82) { const v = L.includes(u) ? 1 : 0; if (this.o82[u] !== v) { this.o82[u] = v; any = true; if (this.ac && this.fx.delay) { this.oldTo(u); for (const id of KINDS[u].fx) if (this.lv[id]) this.lvRun(id); else if (this.wets[id] && !PLUS[id] && id !== 'rpt') this.setWet(id, this.wets[id]); if (u === 'flt') this.setFx('fres', this.fxp.fres, true) } } } return any };
Audio.prototype.oldTo = function (u) { const v = this.o82[u], t = this.ac.currentTime, set = p => { if (p) p.setValueAtTime(v, t < .05 ? 0 : t) }; set(plusPar(this, u, 'old')); if (u === 'drv' && this.fx.dist.node) set(this.fx.dist.node.parameters.get('old')); if (u === 'mot' && this.fx.trem.node) set(this.fx.trem.node.parameters.get('old')) };
const lvQ = (au, id, w) => id !== 'fold' ? w : w <= 2.7 ? foldOld(w) : au.foldOld ? 100 + 100 * (w - 2.7) : 97.3 + w;
Audio.prototype.setOld = function (fold, res) { if (this.foldOld !== fold) { this.foldOld = fold; if (this.ac && this.fx.delay && this.lv.fold) this.lvRun('fold') } if (this.resOld !== res) { this.resOld = res; if (this.ac && this.fx.delay) this.resTo() } };   // (js/main.js, fx78)
/* (Build 78) RESONANCE on VOWEL, TOUCH and STRINGS (see setFx): 1 at 5, and for a sound kept before it reached them (resOld) 1 at any number, as it was kept, until RESONANCE is turned */
Audio.prototype.resTo = function () { const p = plusPar(this, 'flt', 'res'); if (!p) return; const t = this.ac.currentTime, r = this.resOld ? 1 : Math.pow(10, (this.fxm().fres - 3) / 20); p.cancelScheduledValues(t); if (t < .05) p.setValueAtTime(r, 0); else p.setTargetAtTime(r, t, .03) };
const fxToWet = (id, d, k0) => { const a = Math.min(100, Math.abs(d)), k = k0 || fxK(id, d < 0), w = a <= 10 ? a * k / 10 : k + (a - 10) * (100 - k) / 90; return Math.sign(d) * Math.round(w * 10) / 10 || 0 };
const fxToWetR = (id, d, k0) => { const a = Math.min(100, Math.abs(d)), k = k0 || fxK(id, d < 0); return Math.sign(d) * (a <= 10 ? a * k / 10 : k + (a - 10) * (100 - k) / 90) };   // (Build 78) the same, not rounded to a tenth: EVOLUTION moves by less (see evoAt79)
const fxToDial = (id, w, k0) => { const a = Math.min(100, Math.abs(w)), k = k0 || fxK(id, w < 0); return a ? Math.sign(w) * Math.max(1, Math.round(a <= k ? a * 10 / k : 10 + (a - k) * 90 / (100 - k))) : 0 };
// the six kinds: the effects of each, and the dials that shape them
const KINDS = {drv: {fx: ['dist', 'fuzz', 'tube', 'crush', 'smpl', 'fold'], dl: ['dtone']}, flt: {fx: ['djf', 'vowel', 'touch', 'wah', 'strng'], dl: ['fres', 'wspd']}, mot: {fx: ['chor', 'phase', 'flang', 'rotor', 'trem', 'pump'], dl: ['mspd']},
  stt: {fx: ['rpt', 'rvrs', 'half', 'glit'], dl: ['slice', 'fade', 'every']}, dly: {fx: ['delay', 'ping', 'techo', 'back', 'cloud'], dl: ['etime', 'efb']}, rvb: {fx: ['verb', 'shim', 'sprng', 'bloom'], dl: ['vsize', 'vtone', 'vpre']}};
const KIND = {}; for (const u in KINDS) for (const id of [...KINDS[u].fx, ...KINDS[u].dl]) KIND[id] = u;
/* EVOLUTION, drawn. Everything is worked out from the bar's number alone (no chance at play time), so a phrase comes round the same and a file is the game.
   Two bars at a time, one to four hands (by the knob), each on an effect of its own for a little over two bars, so the next is rising as the last one leaves.
   Every hand moves in one of four ways: a long swell that leans on the beat; a slow climb and a quick fall; a swell that breathes with every beat;
   or short touches on a few steps, the same ones each half bar */
const hsh = (...a) => { let h = 2166136261; for (const v of a) { h = Math.imul(h ^ (v & 0xffff), 16777619); h = Math.imul(h ^ (h >>> 13), 1274126177) } return ((h ^ (h >>> 16)) >>> 0) / 4294967296 };
const EVO_K = {dist: .8, fuzz: .7, tube: 1, crush: .6, smpl: .85, fold: .7, djf: .72, vowel: .8, touch: .9, wah: .9, strng: .8, chor: 1, phase: .9, flang: .9, rotor: 1, trem: .8, pump: .8, rpt: .7, rvrs: .7, half: .6, glit: .8, delay: .7, ping: .7, techo: .8, back: .75, cloud: .85, verb: .8, shim: .7, sprng: .7, bloom: .7};
/* (Build 78, Zac 12-25: "EVOLUTION 10 on DRIVE becomes as plain as on FILTER or REVERB") the drive effects come in eased at the bottom of their dials (TUBE, SAMPLER, BITCRUSH and WAVEFOLD at
   15 barely move a sound), so EVOLUTION 10 to 30 on DRIVE was all but unheard, some 15 dB under the other kinds. On DRIVE the knob reaches further up their dials from its first points
   (EVO_TOP eased to the power .35, and its own table, EVO_KD), and a phrase begins on DISTORT rather than on WAVEFOLD, the faintest of the six on a soft sound */
const EVO_KD = {dist: 1.2, fuzz: .9, tube: 1.1, crush: 1, smpl: 1.2, fold: 1.2};
const EVO_TOP = e => .08 + .92 * Math.pow(e, .7), EVO_OFF = [[0], [0, .5], [0, .25, .5], [0, .25, .5, .75]], EVO_LEN = 1.25, EVO_LOOP = 64;
function evoPick(k, q, n) { const bag = b => { const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(hsh(k, b, i, 5) * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }, b = Math.floor(q / n), a = bag(b); if (b > 0 && a[0] === bag(b - 1)[n - 1]) [a[0], a[1]] = [a[1], a[0]]; return a[q % n] }   // every effect has its turn before one comes back
/* More than one kind up: they take turns, two kinds to each two bars (two hands each while only two kinds are up, one from three on), every kind heard before one
   comes back: all of them at once is mud, and more than a handheld can compute. A phrase too short for that many turns has more of them at a time, so no knob is ever left out.
   Which turn of its own a kind is on in stretch kk, or -1 while it rests */
function evoTurn(kk, i, m, N, ease) { const A = Math.min(m, Math.max(ease ? 1 : 2, Math.ceil(m / N))); for (let a = 0; a < A; a++) { const q = kk * A + a; if (evoPick(97, q, m) === i) return Math.floor(q / m) } return -1 }
function evoAt78(u, e, pos, loop, ups, ease) { const F = KINDS[u].fx, k = PLUS_ALL.indexOf(u), n = F.length, m = ups ? ups.length : 1, out = new Array(n).fill(0), PH = loop % 2 ? 4 : 8, N = loop * 4 / PH, off = EVO_OFF[Math.min(ease || m > 2 ? 0 : m > 1 ? 1 : 3, Math.floor(3.2 * e))], len = PH * EVO_LEN, k0 = Math.floor(pos / PH), fr = pos - Math.floor(pos);
  for (let j = 0; j < off.length; j++) for (let d = 0; d < 2; d++) { const at = pos - (k0 - d + off[j]) * PH; if (at < 0 || at >= len) continue;
    const kk = modn(k0 - d, N), tn = m > 1 ? evoTurn(kk, ups.indexOf(u), m, N, ease) : kk; if (tn < 0) continue; const i = (evoPick(k, tn * off.length + j, n) + (u === 'drv' ? 1 : 0)) % n, id = F[i], x = at / len, way = hsh(k, kk, j, 2), sw = Math.pow(Math.sin(Math.PI * x), 2); let v;
    if (way < .3) v = sw * (1 - .22 * fr); else if (way < .48) v = x < .8 ? Math.pow(x / .8, 2.2) : Math.pow(1 - (x - .8) / .2, 1.5); else if (way < .74) v = sw * (.3 + .7 * Math.pow(1 - fr, 1.6));
    else { const s = Math.floor(pos * 4), hit = q => hsh(k, kk, j, 9 + modn(q, 8)) < .2 + .2 * e && modn(q, 8) !== 0; v = (hit(s) ? 1 : hit(s - 1) ? .3 : 0) * Math.sqrt(sw) }
    v *= (u === 'drv' ? Math.pow(EVO_TOP(e), .35) : EVO_TOP(e)) * (.55 + .45 * hsh(k, kk, j, 1)) * (u === 'drv' ? EVO_KD[id] : EVO_K[id]); if (v < .012) v = 0; if (id === 'djf' && hsh(k, kk, j, 3) < .4) v = -v; if (Math.abs(v) > Math.abs(out[i])) out[i] = v }   // (FILTER: a minus here is the high pass, see lvAt)
  return out }
const EVO_STEP = {wspd: 1, mspd: 1, slice: 1, every: 1, etime: 1, vpre: 1};   // these change on a bar line, a step at a time; the others drift, each on its own long wave
function evoDial78(k, v, e, pos, loop) { const i = Object.keys(FXP_DEF).indexOf(k), top = FXP_MAX[k] || 10, w = Math.pow(e, .6);
  if (EVO_STEP[k]) { const b = modn(Math.floor(pos / 4 + 1e-6), loop); return hsh(i, b, 71) < .1 + .4 * e ? lim(v + (hsh(i, b, 72) < .5 ? -1 : 1) * (k === 'vpre' ? 1 + Math.round(3 * w) : 1), 0, top) : v }
  const c = Math.max(1, Math.round(loop * 4 / (13 + 6 * (i % 3)))); return lim(v + (.4 + 4.1 * w) * Math.sin(TAU_ * (pos * c / (loop * 4) + hsh(i, 73))), 0, top) }
const TAU_ = Math.PI * 2;
/* (Build 78, Zac 12-25: "when that knob is used ... the movement of all the other knobs ... is musical. Make sure that it matches the rhythm of the arpeggio. 100 should be insane. 50 should be cool.
   10 should be very subtle") EVOLUTION, drawn again. It climbed in stairs (a second hand at 32, a third at 63, a fourth at 94: DRIVE and MOTION up to 15 dB louder between 25 and 50), was too
   loud at 10 on four kinds, moved its shaping dials on waves of 3.2, 4.9 and 6.4 bars that never met a bar line, and the kinds took turns (more knobs up, less of each). Now every kind is
   heard alike at every point of the knob, along one curve measured through EXPORT (a mean difference from the sound without it of -34 + 32 * sqrt(knob) dB: 1 -31, 10 -24, 50 -11, 100 -2),
   each effect lifted to the peak its own measured curve (EVO_CAL) says, and all of it on the master grid in four-bar phrases, in layers that come in with the knob, as the greats move a sound:
     BREATH (from 1) one effect a phrase swells from nothing on the phrase line to its peak on bar 3's downbeat and back (Korg wavestate / modwave motion lanes);
     SPRING (15 to 45, in by then) a second effect kicked on every bar's downbeat, falling away over the bar with one bounce (a Serum envelope retriggered each bar);
     PULSE (40 to 70) a third effect ducking on every beat (the OP-1's synced LFO, Ableton's beat-synced Auto Pan);
     CHAOS (65 to 100) every effect, a random pattern on the sixteenths that comes round every two bars, and a fill on the phrase's last beat (Elektron's random LFO with trig sync).
   Each kind keeps its own depth: more knobs up is more sound. Nothing here ever moves the clock. A save from before this (no evo79) keeps each kind on the maths above (evoAt78,
   evoDial78) until that kind's knob is turned: au.evo78 lists them */
const EVO_D = [5, 10, 20, 35, 50, 75, 100], EVO_CAL = {dist: [-27.9, -22, -19, -15.5, -12.9, -10, -8.2], fuzz: [-25.8, -19.8, -13.3, -7.6, -4.3, -1.5, -.5], tube: [-35.2, -29.2, -21.5, -13.9, -9.2, -5, -3.1],
  crush: [-30.5, -25.3, -23.6, -21.6, -17.9, -11.8, -5.8], smpl: [-37.3, -28.9, -19.2, -10, -5.2, -.6, 2.3], fold: [-14.7, -12.5, -9, -5.4, -2.9, -.4, .9], djf: [-21.6, -12.9, -9.6, -3.3, 2.6, 2.9, .9], 'djf-': [-29.3, -21.7, -18.2, -12.4, -7, .5, 3.5],
  vowel: [-23.7, -17.6, -11.5, -6.7, -4, -1.5, -.5], touch: [-22.1, -16.1, -10.2, -5.4, -2.4, -1.7, -2.3], wah: [-19.3, -13.7, -10.9, -8, -6, -3.5, -1.8], strng: [-24, -19.1, -14, -9.9, -7.2, -4, -1.7],
  chor: [-21.9, -16.2, -10.7, -6.5, -4.3, -2.5, -2], phase: [-19.2, -13.3, -10.2, -7, -4.7, -2, -.1], flang: [-19.1, -14.7, -10.2, -6.4, -4.4, -2.9, .6], rotor: [-8.9, -3.9, -.4, -.1, -.1, -.3, -.3], trem: [-28.9, -22.9, -16.9, -12, -8.9, -7.4, -5], pump: [-30.2, -24, -17.6, -12.3, -9, -5.7, -4.2],
  rpt: [-2.7, -2.7, -2.7, -2.5, -2.2, 1.3, 3.8], rvrs: [-15, -6.8, -4.4, -1.3, -.2, 1.7, 2.8], half: [-22.3, -11.7, -3.5, -2.2, .1, 2.2, 3.1], glit: [-9.6, -7.3, -4, -1.7, -.4, 1.8, 3.1],
  delay: [-13.4, -7.4, -5, -2.3, -.4, 1.6, 2.6], ping: [-15.3, -9.2, -6.6, -3.7, -1.7, .4, 1.7], techo: [-17, -12.7, -8.4, -5, -3, -1, .2], back: [-18.5, -14.1, -9.8, -6.3, -4.1, -1.6, .1], cloud: [-22.6, -18.3, -14, -10.5, -8.3, -5.8, -4.1],
  verb: [-21.4, -15, -11.8, -8.4, -5.8, -2.5, 0], shim: [-21.1, -16.7, -12.3, -8.6, -6.1, -2.8, -.2], sprng: [-18.3, -13.9, -9.5, -5.8, -3.5, -.8, 1.2], bloom: [-19.4, -15.1, -10.9, -7.6, -5.6, -3.6, -2.4]};   // each effect held at a dial (5 ... 100) through EXPORT, its mean difference from the sound without it, dB (FILTER: djf the high pass, djf- the low)
const EVO_FL = [[1, -29.6], [2, -25.5], [2.21, -21.4], [3.2, -18], [5, -14.7]];   // WAVEFOLD's first clicks are steep (foldAt: held at 1 -29.6, 2 -25.5, 3 -15.7, 5 -14.7 dB): the step up at 3 eased, as a swell only passes it, and at 10 short of it, so no sixteenth jumps out
const EVO_T = e => -34 + 32 * Math.sqrt(e), EVO_PK = {}, EVO_G = [[.1, 1.3], [.25, 1.25], [.5, 1.15], [.6, 1.4], [.75, 1.4], [1, 1]];   // the mean aimed at · a gesture's peak, as a share of the way from the dial to 100 (worked out once) · STUTTER's own lift, below
/* (measured through EXPORT, as the curves were) STUTTER is heard by how often it plays, not by how loud: a REVERSE or HALF TIME takes a place (a beat) more for every so much of its level, a part of one
   ghosted. Its peaks are lifted by this much (EVO_G, by the knob; under 10 a little less every point, so each point still plays a little more), DELAY's lifted at the bottom and trimmed near the top, FILTER's trimmed at the bottom, so all sit on the one curve and no step at 10 stands out */
const EVO_UP = {stt: e => { if (e < .1) return 1.3 * Math.pow(Math.max(e, .01) / .1, -.2); for (let i = 1; i < EVO_G.length; i++) if (e <= EVO_G[i][0]) return EVO_G[i - 1][1] + (EVO_G[i][1] - EVO_G[i - 1][1]) * (e - EVO_G[i - 1][0]) / (EVO_G[i][0] - EVO_G[i - 1][0]); return 1 }, dly: e => (1.25 - .25 * evoSS(.01, .2, e)) * (1 - .35 * evoSS(.7, 1, e)), flt: e => .86 + .14 * evoSS(.1, .3, e)};
function evoPeak(id, e) { const q = id + '|' + e; if (EVO_PK[q] !== undefined) return EVO_PK[q]; const c = EVO_CAL[id], db = EVO_T(e) + 3 * (1 - 1.6 * e), up = EVO_UP[KIND[id === 'djf-' ? 'djf' : id]]; let d = 100;   /* the peak stands 3 dB over the mean at the bottom, under it at the top */
  if (id === 'fold' && db <= c[0]) { const i = Math.max(1, EVO_FL.findIndex(p => db <= p[1])), [x, y] = EVO_FL[i - 1], [X, Y] = EVO_FL[i]; d = Math.max(.3, x + (X - x) * (db - y) / (Y - y)) } else if (db <= c[0]) d = 5 * Math.pow(10, (db - c[0]) / 20); else for (let i = 1; i < EVO_D.length; i++) if (db <= c[i]) { d = EVO_D[i - 1] + (EVO_D[i] - EVO_D[i - 1]) * (db - c[i - 1]) / Math.max(.01, c[i] - c[i - 1]); break }   // (under the first point the difference follows the level)
  return EVO_PK[q] = lim(d * (up ? up(e) : 1), 0, 100) / 100 }
const evoSS = (a, b, x) => { const t = lim((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };
/* where a bar stands: B its place in the live round of 64 bars (a file keeps the bar numbers it was cut from, folded on its own length so it loops), PL the phrase (four bars; a file of
   another length is one phrase of its own), inP the bar within it, ph the phrase's number */
function evoWhere(no, au) { const L = au.evoLoop || EVO_LOOP, f0 = au.evoLoop ? modn(au.evoFrom || 0, EVO_LOOP) : 0 /* (folded on the live round: from bar 64 on a file played other phrases than live) */, rel = modn(no - f0, L), B = modn(f0 + rel, EVO_LOOP), PL = L % 4 ? L : 4, inP = modn(rel, PL); return {B, L, PL, inP, ph: Math.floor((f0 + rel - inP) / 4)} }
function evoAt79(u, e, no, i, n, au) { const F = KINDS[u].fx, nf = F.length, ku = PLUS_ALL.indexOf(u), out = new Array(nf).fill(0), {B, PL, inP, ph} = evoWhere(no, au), bt = 4 * (i + .5) / n, x = (inP * 4 + bt) / (PL * 4), nr = u === 'stt' && e > .8 ? Math.ceil((e - .8) / .4 * PL - 1e-9) : 0, rOn = nr > (inP === PL - 1 ? 0 : PL === 4 ? [3, 1, 2][inP] : inP + 1), skip = j => u === 'stt' && (F[j] === 'rpt' ? !rOn : F[j] === 'glit' && e < .4);
  const hp = j => F[j] === 'djf' && hsh(ku, ph, 3, j) < .4, put = (j, v) => { const id = F[j], h = hp(j), w = v * evoPeak(id === 'djf' && !h ? 'djf-' : id, e) * (h ? -1 : 1); if (Math.abs(w) > Math.abs(out[j])) out[j] = w };   // (FILTER: a minus is the high pass, see lvAt)
  const ups = au.ease ? PLUS_ALL.filter(q => au.evo[q] > 0 && evoMid(au, q)) : [];   /* (Build 78, measured on the Mangmi: SUN ON WATER with all six at 50 stopped the sound) the load guard: with several kinds up they
     take turns, two bars each, one effect at a time. The first cut of these curves had every kind breathing at once, eased or not */
  if (ups.length > 1) { const g = Math.floor(B / 2); if (ups[modn(g, ups.length)] !== u) return out; let j = evoPick(ku, Math.floor(g / ups.length), nf); if (skip(j)) j = 1 + modn(Math.floor(g / ups.length), 2); put(j, Math.pow(Math.sin(Math.PI * (modn(B, 2) * 4 + bt) / 8), 2)); return out }
  let f1 = evoPick(ku, ph, nf); if (skip(f1)) f1 = 1 + modn(ph, 2);   /* STUTTER under 40 breathes a REVERSE or a HALF TIME. REPEAT plays whole bars at any level: from 81 it takes the turnaround (a fill every
     four bars), from 91 bar 2 as well (Elektron's conditional trigs, Ableton's Beat Repeat); the others fill every bar by then */
  put(f1, Math.pow(Math.sin(Math.PI * x), 2));   // BREATH
  if (au.ease) return out;   // (the load guard: the breath alone)
  if (rOn) put(F.indexOf('rpt'), 1);
  const w2 = evoSS(.15, .45, e); if (w2 > 0) { const j = modn(f1 + 1 + Math.floor(hsh(ku, ph, 7) * (nf - 1)), nf); if (!skip(j)) put(j, w2 * Math.exp(-bt / 1.3) * (.8 + .2 * Math.cos(Math.PI * bt))) }   // SPRING
  const w3 = evoSS(.4, .7, e); if (w3 > 0) { const j = modn(f1 + 2 + Math.floor(hsh(ku, ph, 8) * (nf - 2)), nf); if (!skip(j)) put(j, w3 * Math.pow(1 - (bt - Math.floor(bt)), 1.6)) }   // PULSE
  const w4 = evoSS(.65, 1, e); if (w4 > 0) { const st = modn(B, 2) * n + i; for (let j = 0; j < nf; j++) if (!skip(j) && hsh(ku, j, st, 11) < .2 + .25 * w4) put(j, w4 * (.35 + .5 * hsh(ku, j, st, 12)));   // CHAOS
    if (inP === PL - 1 && bt >= 3) for (let j = 0; j < nf; j++) if (!skip(j)) put(j, w4) }   // and the fill
  return out }
/* the shaping dials: the smooth ones swing both ways round where they are set, +-(0.3 + 4.2 * knob^1.5) points, a cycle every 8, 4, 2 or 1 bars as the knob goes up (each dial a quarter
   cycle from the last), with an eighth-note wobble from 75; FEEDBACK and FADE only go up (FEEDBACK never into its runaway). The stepped ones keep still up to 20, move on a phrase's last bar
   (the turnaround) up to 60 and on any bar above; ECHO's TIME only to its musical neighbours */
const EVO_DL = {efb: 'up', fade: 'up', wspd: 'st', mspd: 'st', slice: 'st', every: 'st', etime: 'st', vpre: 'st'};
function evoDial79(k, v, e, no, beat, au) { const i = Object.keys(FXP_DEF).indexOf(k), top = FXP_MAX[k] || 10, {B, L, PL, inP} = evoWhere(no, au);
  if (EVO_DL[k] === 'st') { if (e < .2) return v; const late = e < .6; if (late && inP !== PL - 1) return v; if (hsh(i, B, 71) >= (late ? .6 * (e - .2) / .4 : .25 + .5 * (e - .6) / .4)) return v;
    const st = k === 'vpre' ? 1 + Math.round(3 * e) : k === 'etime' ? (v === 2 ? (hsh(i, B, 72) < .5 ? 1 : 3) - v : hsh(i, B, 72) < .5 ? -1 : 1) : (hsh(i, B, 72) < .5 ? -1 : 1) * (e > .9 && hsh(i, B, 73) < .3 ? 2 : 1); return lim(v + st, 0, top) }
  let per = [8, 4, 2, 1][Math.min(3, Math.floor(e * 4))]; while (L % per) per /= 2;   // (a file shorter than the cycle, or of another length, takes the next that fits: it loops)
  let m = Math.sin(2 * Math.PI * ((modn(B, per) * 4 + beat) / (per * 4) + [0, .25, .5][i % 3])); if (e > .75) m = m * .75 + .25 * (2 * hsh(i, modn(B, 2), Math.floor(beat * 2), 74) - 1) * evoSS(.75, 1, e);
  const A = .3 + 4.2 * Math.pow(e, 1.5); return EVO_DL[k] === 'up' ? lim(v + A * .5 * (1 + m), 0, k === 'efb' ? Math.max(v, 8.5) : top) : lim(v + A * m, 0, top) }
/* (Build 81, Zac 12-26: "it looks quirky and robotic ... I want you to be riding each knob, going in between 1 to 4 at a time ... over the course of 2 bars, and then pull it back. And then don't mess with it for
   4 bars, and then do the same kind of thing again. While there's a gap in between, slowly ride dials, and sometimes snap a dial into place on the 1 of the beat ... so it really hits ... at 100% it's hardcore. And
   at 10% it's very subtle") EVOLUTION IS A HAND ON THE DESK, eight bars at a time, on the master grid:
     THE RIDE   bars 1 2     one knob (a second joins from 20, a third from 50, a fourth from 78) climbs slowly, the others joining half a bar apart, all arriving together on the 1 of bar 3
                bars 3 4     and is pulled back: over two bars, over one, or (from 40) let go right on the 1
     THE GAP    bars 5 to 8  those knobs are left alone. The shaping dials take their own slow ride here, and
     THE SNAP   from 20      another knob is snapped up on the 1 of bar 5 or bar 7, held, and let go; from 50 both, from 70 one on the 1 of bar 3 as well
     THE FILL   from 75      the last bar: the knobs hit in turn, 3-3-2, 3-3-2, into the next eight
   How far: a ride goes to about 12 at 10, 23 at 30, 36 at 50, 70 at 100, a snap not quite twice that; each effect leans on its own measured curve (evoPeak), wholly at the bottom so a loud one stays subtle, hardly at all at 100, where every snap goes nearly to the top.
   With several kinds up every other one is four bars behind: while one rides, the next rests. A file whose length is no multiple of four bars is one ride, up and back */
const evoGo = e => .08 + .62 * Math.pow(e, 1.15), evoReach = (id, e, snap) => { const c = lim(1.15 - 1.3 * e, .1, 1); return (1 + .2 * lim(1 - 12 * e, 0, 1)) * Math.pow(evoPeak(id, snap ? Math.min(1, 1.5 * e) : e), c) * Math.pow(Math.min(1, evoGo(e) * (snap ? 1.75 : 1)), 1 - c) };
function evoPlace(u, no, au) { const {B, L} = evoWhere(no, au); if (L % 4) return {b: modn(B, L), one: L, ph: 0, B}; const up = PLUS_ALL.filter(q => au.evo[q] > 0 && evoGrp(au, u)(au, q)), off = up.indexOf(u) % 2 === 1 ? 4 : 0; return {b: modn(B + off, 8), one: 0, ph: modn(Math.floor((B + off) / 8), 8), B} }
function evoAt81(u, e, no, i, n, au) { const F = KINDS[u].fx, nf = F.length, ku = PLUS_ALL.indexOf(u), out = new Array(nf).fill(0), {b, one, ph, B} = evoPlace(u, no, au), tb = b + (i + .5) / n, bar = b + i / n;
  const skip = j => u === 'stt' && (F[j] === 'rpt' || F[j] === 'glit' && e < .4), f1 = evoPick(ku, ph, nf), ord = []; for (let k = 0; k < nf; k++) { const j = modn(f1 + k * (nf % 2 ? 2 : 1), nf); if (!skip(j)) ord.push(j) } const at = k => ord[k % ord.length];   // the order the hand goes to them in: a new first one every phrase, every one in its turn
  const hp = j => F[j] === 'djf' && hsh(ku, ph, 3, j) < .4, put = (j, v, snap) => { const id = F[j], h = hp(j), w = v * evoReach(id === 'djf' && !h ? 'djf-' : id, e, snap) * (h ? -1 : 1); if (Math.abs(w) > Math.abs(out[j])) out[j] = w };   // (FILTER: a minus is the high pass, see lvAt)
  if (one) { put(at(0), Math.pow(Math.sin(Math.PI * tb / one), 2)); return out }
  const ups = au.ease ? PLUS_ALL.filter(q => au.evo[q] > 0 && evoWas(au, q)) : [];   // the load guard: with several kinds up they take turns, two bars each, one effect at a time; alone, one hand
  if (ups.length > 1) { const g = Math.floor(B / 2); if (ups[modn(g, ups.length)] !== u) return out; put(at(Math.floor(g / ups.length)), Math.pow(Math.sin(Math.PI * (modn(B, 2) + (i + .5) / n) / 2), 2)); return out }
  const hands = Math.min(ord.length, au.ease ? 1 : e <= .2 ? 1 : e <= .5 ? 2 : e <= .78 ? 3 : 4), way = hsh(ku, ph, 21), back = way < .45 ? 2 : way < .75 || e < .4 ? 1 : .001;
  if (tb < 4) for (let k = 0; k < hands; k++) { const s0 = .5 * k, v = tb < 2 ? Math.pow(evoSS(s0, 2, tb), 1.25) : 1 - evoSS(2, 2 + back, tb); if (v > 0) put(at(k), v * (k ? Math.pow(lim((e - [0, .2, .5, .78][k]) / .25, 0, 1), 1.5) : 1)) }   // THE RIDE (a new hand comes in lightly and reaches full strength 25 points on)
  if (au.ease) return out;
  const snap = (a, len, k) => { if (bar < a - 1e-6) return; const v = bar < a + len - 1e-6 ? 1 : 1 - evoSS(a + len, a + len + .25, tb); if (v > 0) put(at(k), v * lim((e - .2) / .25, .3, 1), true) }, hit = hsh(ku, ph, 22), late = hsh(ku, ph, 23) < .4;   // THE SNAP: there on the 1, held, and let go over a beat
  if (e >= .5) { snap(4, .75, hands); snap(6, .5, hands + 1) } else if (e >= .2 && hit < .7) snap(late ? 6 : 4, 1, hands); if (e >= .7) snap(2, .25, hands);
  if (e >= .75 && b === 7) { const st = Math.floor(16 * i / n + 1e-6), H = [0, 3, 6, 8, 11, 14], q = H.filter(x => x <= st).length - 1, x = 16 * i / n - H[q]; put(at(q + ph), (.55 + 1.8 * (e - .75)) * (1 - .22 * x), true); if (u === 'stt' && e > .85) put(F.indexOf('rpt'), 1, true) }   // THE FILL
  return out }
/* the shaping dials under the same hand: each smooth one is ridden in the gap (bars 5 to 8: two bars out, two back), one way or the other from phrase to phrase, by 0.6 points at 10, 2 at 40, 4.6 at 100; from 40 the
   next dial leans the other way under the ride. The stepped ones as before: still up to 20, then on a turnaround. The ring is home on every phrase line */
function evoDial81(k, v, e, no, beat, au) { if (EVO_DL[k] === 'st') return k === 'every' && evoNew(au, 'stt') ? v /* (Build 88 audit) the hand leaves EVERY where it is set: stepped to 2 or 4 BARS it silenced the very bars it was riding or snapping in (at 100, bars 5 to 7 of every eight came out plain). A song kept on the older maths plays as it did */ : evoDial79(k, v, e, no, beat, au); const i = Object.keys(FXP_DEF).indexOf(k), top = FXP_MAX[k] || 10, {b, one, ph} = evoPlace(KIND[k], no, au), t = b + beat / 4, A = .3 + 4.3 * Math.pow(e, 1.15), dir = hsh(i, ph, 81) < .5 ? -1 : 1, hump = (a, z) => t <= a || t >= z ? 0 : Math.pow(Math.sin(Math.PI * (t - a) / (z - a)), 2);
  const m = one ? hump(0, one) * dir : hump(4, 8) * dir - (e >= .4 && !au.ease ? .55 * hump(0, 4) * dir : 0); return EVO_DL[k] === 'up' ? lim(v + A * Math.abs(m), 0, k === 'efb' ? Math.max(v, 8.5) : top) : lim(v + A * m, 0, top) }
const evoOld = (au, u) => !!au.evo78 && au.evo78.indexOf(u) >= 0, evoMid = (au, u) => !evoOld(au, u) && !!au.evo80 && au.evo80.indexOf(u) >= 0, evoWas = (au, u) => !evoOld(au, u) && !evoMid(au, u) && !!au.evo82 && au.evo82.indexOf(u) >= 0, evoNew = (au, u) => !evoOld(au, u) && !evoMid(au, u) && !evoWas(au, u), evoGrp = (au, u) => evoWas(au, u) ? evoWas : evoNew;   // (Build 81) which maths a kind plays: Build 77's, Builds 78 to 80's, or the hand on the desk
/* AN EFFECT ON A BUTTON. The stick at rest is the punch as it was made; left and right is how much, up and down its character: for the new effects the one each was
   given (js/effects.js), for the others the dial beside them. Held as a punch, a shaping dial brings the effect it shapes in with it, and left and right turns it */
const HMID = {fuzz: .6, tube: .72, crush: .75, dist: .62, fold: .66, glit: .7, shim: .65, bloom: .7, smpl: .7, cloud: .72, techo: .72, back: .75, delay: .72, ping: .72, verb: .72, chor: .72, rotor: .75, trem: .62, pump: .72, touch: .72, strng: .66, wah: .7, vowel: .72};
const HLOW = {crush: .5, smpl: .4, glit: .4, fold: .45, tube: .35, techo: .35, back: .35, delay: .35, ping: .35}, HREST = {fold: 7.5}, HUP = {delay: [3.2, .9, 1.8], ping: [2.6, .75, 1.4], fold: [1.2, 1.2, 1.2]};   // how far down the left goes · where the dial beside it stands at rest · an echo thrown for a bar has to answer louder than one that plays all along
const HSIDE = {dist: 'dtone', crush: 'dtone', fold: 'dtone', wah: 'wspd', phase: 'mspd', flang: 'mspd', trem: 'mspd', delay: 'efb', ping: 'efb', verb: 'vsize'};
const stk = (m, x, lo = .15, hi = 1) => x >= 0 ? m + (hi - m) * x : m + (m - lo) * x, dstep = (k, v, x) => lim(v + Math.round(2 * x), 0, FXP_MAX[k]);
const HDIAL = {   // a shaping dial as a punch: the effect it brings, how much of it (dial, by the stick's height u), and where it stands (by the stick's x)
  dtone: {id: 'dist', w: u => 100 * stk(.5, u, .15, .95), v: x => stk(5, x, 0, 10)},
  fres: {id: 'djf', w: u => -100 * stk(.55, -u, .15, .82), v: x => stk(7, x, 1.5, 9.5)},
  wspd: {id: 'wah', w: u => 100 * stk(.7, u, .35), v: (x, v) => dstep('wspd', v, x)}, mspd: {id: 'phase', w: u => 100 * stk(.75, u, .35), v: (x, v) => dstep('mspd', v, x)},
  slice: {id: 'glit', w: () => 85, v: x => x < -.33 ? 1 : x > .33 ? 3 : 2}, fade: {id: 'glit', w: () => 90, v: x => stk(6, x, 0, 10), also: {slice: 2}}, every: {id: 'rvrs', w: () => 100, turn: x => x > .33 ? 1 : x < -.33 ? 4 : 2},
  etime: {id: 'delay', w: u => 100 * stk(.75, u, .25), v: (x, v) => dstep('etime', v, x)}, efb: {id: 'delay', w: u => 100 * stk(.65, u, .2), v: x => stk(8.6, x, 2, 10)},
  vsize: {id: 'verb', w: u => 100 * stk(.7, u, .2), v: x => stk(7.5, x, 0, 10)}, vtone: {id: 'verb', w: u => 100 * stk(.75, u, .25), v: x => stk(4, x, 0, 10)}, vpre: {id: 'verb', w: u => 100 * stk(.65, u, .2), v: x => stk(8, x, 0, 10)}};
// what a held effect asks for, from where its stick stands: {id, w: its level, c: a new effect's character, d: dials it leans on, turn: beats between its turns}
function heldAsk(k, x, y, fxp, eng, old) { const u = -y, H = HDIAL[k], lift = id => HUP[id] ? HUP[id][eng] || 1 : 1;   // BASS thins its echoes and ducks them hardest, a pad's wash through on their own
  if (H) { const d = Object.assign({}, H.also); if (H.v) d[k] = H.v(x, fxp[k]); return {id: H.id, w: fxToWet(H.id, H.w(u)) * lift(H.id), c: PLUS[H.id] ? u : 0, d, turn: H.turn ? H.turn(x) : 0} }
  if (k === 'rvrs' || k === 'half') return {id: k, w: 100 * (x < 0 ? 1 + .65 * x : 1), c: u, d: x > .06 ? {fade: 7 * x} : {}, turn: 0, f: stk(.5, x, .15), l: 1};   // (all of the sound at rest: left leaves more of it be, right fades each piece)
  const s = HSIDE[k], d = {}, r = s && HREST[k] ? lim(fxp[s] - 5 + HREST[k], 0, 10) : s ? fxp[s] : 0; if (s && (Math.abs(u) > .04 || HREST[k])) d[s] = FXP_MAX[s] ? dstep(s, fxp[s], u) : stk(r, u, 0, 10); return {id: k, w: fxW(old, k, 100 * stk(HMID[k] || .72, x, HLOW[k] || .3), lift(k)), c: PLUS[k] ? u : 0, d, turn: 0, f: stk(.5, x, .15), l: lift(k)} }   // (Build 78) f: at least this share of the way from the effect's own dial to 100 (heldW)
const canHold = k => k !== 'djf' && k !== 'rpt' && !!KIND[k];   // (FILTER and REPEAT are punches of their own already)

/* (Build 83, Zac 12-29: "I'm seeing too much of the same ... tube should be like slowly going up for like 4 bars and then slowly going down for 4 bars ... snap on and then gently pull off. I want more patterns and variation
   in this evolution chart. And 50% should be like you're getting a good dose of that category throughout") EIGHT MOVES IN PLACE OF ONE, four bars at a time on the master grid, every move and every effect having its turn before one comes back:
     RIDE     up for two bars, back for two            SWELL   up for four bars, down for four (TUBE's own, whenever it leads)
     FALL     snapped on the 1, gently pulled away     CLIMB   up for four bars, let go on the next 1
     SNAPS    on for half a bar on bars 1 and 3        STAIRS  up a step every half bar, and back down them
     BREATHE  each bar in on its 1 and out             LATE    two bars left alone, on with the 1 of bar 3, gently away
   One knob moves all the time; a second answers with another move from 20, a third from 50, a fourth from 78, the fill from 75. Under 20 it is one knob, rides and swells alone, with rests. BITCRUSH never flickers: its moves are the long ones.
   What a move is, is settled on the bar line (evoS): turning the knob through 20, 50 and 78 changed the knob being snapped in the middle of a snap, so BITCRUSH came up for an instant, off the beat */
const EVO_MV = ['ride', 'swell', 'fall', 'climb', 'snaps', 'stairs', 'breathe', 'late'], EVO_HIT = {fall: 1, snaps: 1, breathe: 1, late: 1};
function evoMove(mv, t, at) { switch (mv) {   // t: the middle of the step, at: its start, in bars from the move's own 1
  case 'ride': return t < 2 ? Math.pow(evoSS(0, 2, t), 1.25) : 1 - evoSS(2, 4, t);
  case 'swell': return Math.pow(Math.sin(Math.PI * t / 8), 1.6);
  case 'fall': return at < .25 ? 1 : 1 - evoSS(.1, 3.8, t);
  case 'climb': return Math.pow(t / 4, 1.5);
  case 'snaps': { const q = modn(at, 2), v = q < .5 - 1e-6 ? 1 : 1 - evoSS(.5, .75, modn(t, 2)); return v * (at < 2 ? 1 : .85) }
  case 'stairs': { const h = Math.floor(at * 2 + 1e-6); return [.25, .5, .75, 1, .75, .5, .25, 0][h] }
  case 'breathe': return Math.pow(1 - (t - Math.floor(t)), 1.5) * [1, .7, .9, .6][Math.floor(t)];
  default: return at < 2 - 1e-6 ? 0 : at < 2.25 ? 1 : 1 - evoSS(2.1, 3.9, t) } }
function evoAt83(u, e, no, i, n, au, eS) { const F = KINDS[u].fx, nf = F.length, ku = PLUS_ALL.indexOf(u), out = new Array(nf).fill(0), {B, L} = evoWhere(no, au), {b, one, B: B0} = evoPlace(u, no, au), t0 = modn(b, 4) + i / n, tm = t0 + .5 / n;
  const ord = []; for (let j = 0; j < nf; j++) if (!(u === 'stt' && (F[j] === 'rpt' || F[j] === 'glit' && eS < .4))) ord.push(j); const m = ord.length;
  const off = one ? 0 : modn(b - B, 8), c = Math.floor(modn(B + off, EVO_LOOP) / 4), main = k => { k = modn(k, 16); let q = evoPick(ku + 40, k, m); if (k === 0 && m > 2) while (q === evoPick(ku + 40, 15, m) || q === evoPick(ku + 40, 1, m)) q = (q + 1) % m; return ord[q] };   // (the round of 64 bars closes on itself)
  const put = (j, v, k, hit) => { const id = F[j], h = id === 'djf' && hsh(ku, k, 3, j) < .4, w = v * evoReach(id === 'djf' && !h ? 'djf-' : id, e, hit) * (u === 'mot' ? 2.6 - 1.6 * evoSS(.1, .25, e) : 1) /* (Build 84) MOTION's effects of Build 83 are gentler at the bottom of their dials: at 1 and at 10 its EVOLUTION was all but unheard */ * (hit ? lim((e - .2) / .25, u === 'stt' ? .75 : u === 'dly' ? .6 : .3, 1) : 1) * (h ? -1 : 1); if (Math.abs(w) > Math.abs(out[j])) out[j] = w };
  if (one) { put(main(0), Math.pow(Math.sin(Math.PI * (b + (i + .5) / n) / one), 2), 0); return out }
  const ups = au.ease ? PLUS_ALL.filter(q => au.evo[q] > 0 && evoNew(au, q)) : [];   // the load guard, as before: several kinds take turns, two bars each; alone, one knob
  if (ups.length > 1) { const g = Math.floor(B0 / 2); if (ups[modn(g, ups.length)] !== u) return out; put(main(Math.floor(g / ups.length)), Math.pow(Math.sin(Math.PI * (modn(B0, 2) + (i + .5) / n) / 2), 2), g); return out }
  const rb = au.evoLoop ? Math.floor(modn(no - modn(au.evoFrom || 0, EVO_LOOP), L) / 4) : -1, room = k => rb < 0 || (rb + k >= 0 && rb + k + 2 <= L / 4);   // a file: a swell only where all eight of its bars are in it
  const soft = eS < .2, crush = id => id === 'crush', moveOf = k => { const kk = modn(k, 16), id = F[main(k)]; if (soft) return kk % 2 ? '' : kk % 4 ? 'swell' : 'ride'; if (id === 'tube') return 'swell'; const q = EVO_MV[evoPick(ku + 60, kk, 8)]; return crush(id) && (q === 'breathe' || q === 'snaps') ? 'fall' : q };
  const play = (j, mv, k, v) => put(j, v * evoMove(mv, tm, t0), k, !!EVO_HIT[mv]), mv = moveOf(c), wide = !soft && c % 2 ? lim((e - .1) / .3, u === 'stt' ? .8 : u === 'dly' ? .7 : .35, 1) : 1;   /* (STUTTER is heard by how often it plays, DELAY by what is thrown into it: held back, they all but went away from 20 to 30) */
  if (mv) { if (mv !== 'swell') play(main(c), mv, c, wide); else if (room(0)) play(main(c), mv, c, 1); else put(main(c), Math.pow(Math.sin(Math.PI * tm / 4), 2), c) }
  if (moveOf(c - 1) === 'swell' && room(-1)) put(main(c - 1), evoMove('swell', tm + 4, t0 + 4), modn(c - 1, 16));   // the swell that began four bars ago, on its way down
  if (au.ease || soft) return out;
  const busy = [main(c), main(c - 1)], more = (from, full, salt, set) => { if (eS < from) return; let l = ord.filter(j => !busy.includes(j)); if (!l.length) return; const j = l[Math.floor(hsh(ku, c, salt) * l.length)]; busy.push(j); let q = set[Math.floor(hsh(ku, c, salt + 1) * set.length)]; if (q === mv) q = set[(set.indexOf(q) + 1) % set.length]; if (crush(F[j]) && (q === 'breathe' || q === 'snaps')) q = 'late'; play(j, q, c, Math.pow(lim((e - from + .02) / (full - from), 0, 1), 1.2)) };
  more(.2, .5, 41, ['ride', 'late', 'stairs', 'climb', 'snaps', 'fall']); more(.5, .75, 43, ['breathe', 'late', 'snaps', 'stairs']); more(.78, 1, 45, ['snaps', 'breathe', 'fall']);   // each comes in from next to nothing as the knob goes up
  if (eS >= .75 && b === 7) { const st = Math.floor(16 * i / n + 1e-6), H = [0, 3, 6, 8, 11, 14], q = H.filter(x => x <= st).length - 1, x = 16 * i / n - H[q]; put(ord[(q + c) % m], (.55 + 1.8 * (e - .75)) * (1 - .22 * x), c, true); if (u === 'stt' && eS > .85) put(F.indexOf('rpt'), 1, c, true) }   // THE FILL
  return out }
// the knob as it stood when a bar began: what a hand on it changes in the middle of a bar is how far the moves go, never which they are
Audio.prototype.evoS = function (u, P) { const h = this.evoH && this.evoH[u]; return (h && P.t0 < h.t1 - 1e-6 ? h.was : this.evo[u]) / 100 };

// the bars planned around a moment: the one it is in, and the next when it is known
Audio.prototype.planAt = function (t) { const P = this.plans; for (let i = P.length - 1; i >= 0; i--) if (t >= P[i].t0 - 1e-6 && t < P[i].t0 + P[i].len + .05) return P[i]; return null };
Audio.prototype.beatAt = function (P, t) { return P.no * 4 + 4 * lim((t - P.t0) / P.len, 0, .99999) };
Audio.prototype.evoRow = function (u, P, t) { const e = this.evo[u] / 100, loop = this.evoLoop || EVO_LOOP, n = lim(Math.round(P.len / P.tick), 8, 32), i = Math.min(n - 1, Math.floor((t - P.t0) / P.len * n + 1e-3)), old = evoOld(this, u), ups = old ? PLUS_ALL.filter(q => this.evo[q] > 0 && evoOld(this, q)) : 0, key = [u, e, loop, P.no, n, i, ups, this.ease ? PLUS_ALL.filter(q => this.evo[q] > 0) : 0, old ? '' : this.evoFrom || 0, evoNew(this, u) ? 'n' + this.evoS(u, P) + PLUS_ALL.filter(q => this.evo[q] > 0 && evoNew(this, q)).join('') : evoWas(this, u) ? 'w' + PLUS_ALL.filter(q => this.evo[q] > 0 && evoWas(this, q)).join('') : old ? '' : 'm' + PLUS_ALL.filter(q => this.evo[q] > 0 && evoMid(this, q)).join('')].join(), C = this.evoC || (this.evoC = new Map());   // (Build 78) a kind kept on the old maths takes turns with the other old ones alone
  let r = C.get(key); if (!r) { if (C.size > 900) C.clear(); r = old ? evoAt78(u, e, modn(P.no, loop) * 4 + 4 * (i + .3) / n, loop, ups, this.ease) : evoMid(this, u) ? evoAt79(u, e, P.no, i, n, this) : evoWas(this, u) ? evoAt81(u, e, P.no, i, n, this) : evoAt83(u, e, P.no, i, n, this, this.evoS(u, P)); C.set(key, r) } return r };
// an effect's level at a moment: the dial's, raised by EVOLUTION, or a held punch's when that is more
Audio.prototype.lvAt = function (id, t, still) { const b = this.wets[id], u = KIND[id]; let w = b; const P = this.evo[u] > 0 && !still ? this.planAt(t) : null;
  if (P) { const v = this.evoRow(u, P, t)[KINDS[u].fx.indexOf(id)]; if (v) { const d0 = Math.abs(fxD(this.foldOld, id, b)), sg = id !== 'djf' ? 1 : b ? Math.sign(b) : v < 0 ? 1 : -1, x = (evoOld(this, u) ? fxW : fxWR)(this.foldOld, id, sg * (d0 + (100 - d0) * Math.abs(v))); if (Math.abs(x) > Math.abs(w)) w = x } }
  for (const k in this.held) { const h = this.held[k]; if (h.q.id === id && t >= h.a - 1e-6 && t < h.b - 1e-6) { if (h.q.turn > 1 && this.plan && modn(Math.floor((t - h.a) * this.bpm / 60 + 1e-3), h.q.turn) !== 0) continue; const hw = heldW(this, h.q); if (Math.abs(hw) > Math.abs(w) || id === 'djf') w = hw } } return w };
// a shaping dial at a moment, the same way
Audio.prototype.dlAt = function (k, t) { const u = KIND[k], P = this.evo[u] > 0 ? this.planAt(t) : null; let v = this.fxp[k]; if (P) v = evoOld(this, u) ? evoDial78(k, v, this.evo[u] / 100, modn(P.no, this.evoLoop || EVO_LOOP) * 4 + this.beatAt(P, t) - P.no * 4, this.evoLoop || EVO_LOOP) : (evoMid(this, u) ? evoDial79 : evoDial81)(k, v, this.evo[u] / 100, P.no, this.beatAt(P, t) - P.no * 4, this);
  for (const q in this.held) { const h = this.held[q]; if (k in h.q.d && t >= h.a - 1e-6 && t < h.b - 1e-6) v = h.q.d[k] } return v };
Audio.prototype.dlNow = function (k) { return this.dl[k] && this.plan ? this.dlAt(k, this.plan.t0 + .001) : this.fxp[k] };   // (the bar REPEAT is being planned for)
/* (Build 78, Zac 12-25: "a punch always lifts its effect at least halfway from its dial to 100") a punch raised its effect to a level of its own (60 to 75 on the dial), so on a dial at or
   above that the button lit and nothing changed: with every dial at 80, 21 of the 28 did nothing. Now it goes at least halfway from the dial to the top with the stick at rest (all the way right
   up, a little at its left): on a low dial its own level is the more, as it always was */
const heldW = (au, q) => q.f === undefined ? q.w : Math.max(q.w, fxW(au.foldOld, q.id, (d => d + (100 - d) * q.f * Math.min(1, q.l))(Math.abs(fxD(au.foldOld, q.id, au.wets[q.id] || 0)))));   // (an echo a sound thins goes that much less of the way)
const heldOn = (au, id, t) => Object.keys(au.held).some(k => au.held[k].q.id === id && au.held[k].b > t), heldDl = (au, d, t) => Object.keys(au.held).some(k => d in au.held[k].q.d && au.held[k].b > t);
// the most an effect can reach as things stand: BITCRUSH's depth and an echo's return stay at that, and the level moves underneath
Audio.prototype.lvTop = function (id, t) { const b = Math.abs(this.wets[id]), e = this.evo[KIND[id]] / 100; let X = b; if (e > 0 && this.plans.length) { const d0 = fxToDial(id, b); X = Math.max(X, fxToWet(id, d0 + (100 - d0) * (evoOld(this, KIND[id]) ? EVO_TOP(e) * EVO_K[id] : evoMid(this, KIND[id]) ? Math.max(evoPeak(id, e), id === 'djf' ? evoPeak('djf-', e) : 0) : Math.max(evoReach(id, e, true), id === 'djf' ? evoReach('djf-', e, true) : 0)))) } for (const k in this.held) { const h = this.held[k]; if (h.q.id === id && h.b > t) X = Math.max(X, Math.abs(heldW(this, h.q))) } return X };
const plusPar = (au, u, n) => { const s = au.fx[u + '+'], q = u === 'bfx' ? au.bw && au.bw.fx : s && s.node; return q ? q.parameters.get(n) : null };
/* (Build 77) HOW LONG A NEW ECHO OR HALL GOES ON BY ITSELF once its level is down, in seconds: its place in the line is kept that long. It was 6 s for the echoes and 9 for the halls whatever the
   dials said, so a long FEEDBACK, TIME or SIZE was cut off in the middle. Measured on the processors, from the level reaching 0 until nothing is left (-94 dB), plus the six seconds one then takes to
   come to rest: TAPE ECHO falls a fixed share every time round its three heads, BACKWARD every piece, CLOUDS is always short; a hall follows SIZE. A minute at most */
const plusTail = (au, u) => { const p = n => { const q = plusPar(au, u, n); return q ? q.value : 1 }, turns = g => 8.9 / -Math.log(Math.min(.97, g)); if (u === 'rvb') return 8.5 + 6.7 * p('size');
  const b = p('beat'), tm = p('time'), fb = p('fb'); return Math.min(60, 6 + Math.max(9, 1.5 + 3 * lim(b * tm * .5, .03, 1.65) * turns(1.038 * (.12 + .78 * fb)), lim(tm, .125, 2) * b * (1 + turns(.08 + .66 * fb)))) };
Audio.prototype.lvPars = function (id) { const s = this.fx[id], q = PLUS[id]; if (q) return [plusPar(this, q[0], 'a' + q[1])].filter(Boolean); const g = [s.wet.gain, s.dry.gain], n = m => s.node ? [s.node.parameters.get(m)] : [];
  return id === 'dist' || id === 'fold' ? [...n('drive'), ...g] : id === 'crush' ? [s.lp.frequency, ...g] : id === 'djf' ? [s.lp.frequency, s.hp.frequency] : id === 'flang' ? [s.dep.gain, s.fb.gain, ...g] : id === 'trem' ? n('depth') : id === 'verb' ? [s.send.gain, s.dry.gain] : id === 'delay' || id === 'ping' ? [s.send.gain] : g };
Audio.prototype.lvSet = function (id, w, at, tc) { const x = Math.abs(w) / 100, s = this.fx[id], q = PLUS[id], to = (p, v, k) => { if (p) p.setTargetAtTime(v, at, k || tc) }; if (q) return to(plusPar(this, q[0], 'a' + q[1]), x);
  const mix = (a, b) => { to(s.wet.gain, a); to(s.dry.gain, b) }, X = (this.lv[id].X || 1) / 100, u = Math.min(1, x / X);
  switch (id) {   // (each as setWet has it at that level)
    case 'dist': if (s.node) { const [d, wt, dr] = distAt(x, this.o82.drv); to(s.node.parameters.get('drive'), d); mix(wt, dr) } break;
    case 'fold': if (s.node) { const [d, wt, dr] = foldAt(Math.abs(w), this.foldOld); to(s.node.parameters.get('drive'), d); mix(wt, dr) } break;
    case 'crush': { const v = Math.pow(u, .8); if (x) to(s.lp.frequency, Math.max(2600, 18000 - 15400 * Math.pow(x, .8)) * this.fxm({dtone: this.dl.dtone ? this.dlAt('dtone', at) : this.fxp.dtone}).dcut); mix(this.o82.drv ? v : v * (1 - .3 * X * X * X), 1 - v); break }   // its steps stay as coarse as they will get; the level is how much of it is heard
    case 'djf': to(s.lp.frequency, w < 0 ? 20000 * Math.pow(340 / 20000, x) : 20000, Math.max(tc, .02)); to(s.hp.frequency, w > 0 ? 20 * Math.pow(1800 / 20, x) : 20, Math.max(tc, .02)); break;
    case 'flang': { const nu = !this.o82.mot, xs = Math.pow(x, nu ? .5 : .7); to(s.dep.gain, .0012 + .0026 * x, .05); to(s.fb.gain, x ? .2 + .55 * x : 0, .05); mix(x ? (nu ? .85 - .2 * x : .85) * xs : 0, x ? 1 - (nu ? .4 : .3) * xs : 1); break }
    case 'wah': mix(x, 1 - x * .7); break;
    case 'phase': { const q = this.o82.mot ? x : Math.pow(x, .6); mix(q, 1 - q * .35) } break;
    case 'trem': if (s.node) to(s.node.parameters.get('depth'), x); break;
    case 'delay': case 'ping': to(s.send.gain, u); break;   // the echoes and the hall: what is sent in swells, so what is already ringing rings out
    case 'verb': to(s.send.gain, u); to(s.dry.gain, 1 - x * .25); break } };
// taken over from its dial (or its top has moved)
Audio.prototype.lvOn = function (id, X) { const s = this.fx[id], t = this.ac.currentTime, L = this.lv[id] || (this.lv[id] = {any: false}), first = L.X === undefined; if (L.X === X) return; L.X = X; if (PLUS[id]) return; const x = X / 100, back = first && this.wets[id] ? .2 : .03, set = (p, v, at = t, tc = .02) => { if (p) { p.cancelScheduledValues(t); p.setTargetAtTime(v, at, tc) } };
  if (id === 'crush') { const bits = crushBits(x, this.o82.drv); if (bits !== s.bits) { crushTo(s, crushCurve(bits), t < .05 || !s.on); s.bits = bits } }
  else if (id === 'delay') { set(s.wet.gain, x * .8, t, back); set(s.fb.gain, this.fxm().efb(.3 + .3 * Math.min(1, x), this.dl.efb ? this.dlAt('efb', t) : this.fxp.efb, LOOP_TOP), t, .05) }   // (Build 77) a thrown echo's lift (HUP, up to 3.2 times on BASS) is for its level alone: in this sum it put more round the loop than came out of it (1.04 to 1.26), every round louder for as long as the button was held. As much goes round as with the dial at its top
  else if (id === 'ping') { set(s.wet.gain, x * .8, t, back); const f = this.fxm().efb(.4 + .25 * Math.min(1, x), this.dl.efb ? this.dlAt('efb', t) : this.fxp.efb, LOOP_TOP); set(s.fl.gain, f, t, .05); set(s.fr.gain, f, t, .05) }
  else if (id === 'verb') { set(s.wet.gain, x * .9, t, back); if (s.node) set(s.node.parameters.get('size'), (2.4 + 2 * x) * this.fxm({vsize: this.dl.vsize ? this.dlAt('vsize', t) : this.fxp.vsize}).vsize, t, .1) } };
// let go: back to what the dial says
Audio.prototype.lvOff = function (id) { if (!this.lv[id]) return; const t = this.ac.currentTime; for (const p of this.lvPars(id)) p.cancelScheduledValues(t); const L = this.lv[id]; delete this.lv[id]; if (PLUS[id] && L.c) { const c = plusPar(this, PLUS[id][0], 'c' + PLUS[id][1]); if (c) { c.cancelScheduledValues(t); c.setTargetAtTime(0, t, .05) } } this.setWet(id, this.wets[id], 'settle') };
/* an effect's level planned from a moment to the end of the bars that are known: a step at a time under EVOLUTION, and on the beat where a punch begins and ends */
Audio.prototype.lvRun = function (id, from) { const ac = this.ac; if (!ac || !this.fx.delay || id === 'rpt') return; const now = ac.currentTime, t = Math.max(now, from || 0), e = this.evo[KIND[id]] > 0 && this.plans.some(P => P.t0 + P.len > t), hs = Object.keys(this.held).map(k => this.held[k]).filter(h => h.q.id === id && h.b > t);
  if (!e && !hs.length) return this.lvOff(id); this.lvOn(id, this.lvTop(id, t)); const L = this.lv[id], q = PLUS[id], early = t < .05;
  const pts = [[t, 0]]; if (e) this.plans.forEach((P, k) => { const n = lim(Math.round(P.len / P.tick), 8, 32), nx = this.plans[k + 1]; for (let i = 0; i < n; i++) { const a = P.t0 + i * P.len / n; if (a > t + .002 && (!nx || a < nx.t0 - .002)) pts.push([a, P.len / n]) } });
  for (const h of hs) { if (h.a > t) pts.push([h.a, 0]); if (h.b < Infinity) pts.push([h.b, 0]); if (h.q.turn > 1) { const B = 60 / this.bpm, end = Math.min(h.b, t + 16 * B); for (let a = h.a + Math.ceil(Math.max(0, t - h.a) / B - 1e-3) * B; a < end - .001; a += B) if (a > t + .001) pts.push([a, 0]) } }
  pts.sort((a, b) => a[0] - b[0]); const W = [], tol = e && !evoOld(this, KIND[id]) ? .01 : .5; let last = null, any = false; for (const [a, st] of pts) { const w = this.lvAt(id, a + 2e-4); if (w) any = true; if (last !== null && Math.abs(lvQ(this, id, w) - lvQ(this, id, last)) < (w ? tol : 1e-6)) continue;   // (Build 78) under EVOLUTION a hundredth of a point counts: half a point made EVOLUTION 5 to 10 one level on a faint effect
  W.push([a, w, st ? st * (last === null || Math.abs(w) > Math.abs(last) ? .22 : .42) : e && !hs.length ? .04 : .012]); last = w }
  L.was = from > now ? !!L.any : false; L.any = any;
  if (q) this.plusGate(q[0]); else this.lvGate(id, any || L.was, early);
  for (const p of this.lvPars(id)) p.cancelScheduledValues(t);
  for (const [a, w, tc] of W) this.lvSet(id, w, id === 'djf' ? Math.max(a, this.fx.djf.openT || 0) : a, tc);
  if (q) { const c = plusPar(this, q[0], 'c' + q[1]), h = hs[hs.length - 1]; if (c && (h || L.c)) { c.cancelScheduledValues(t); c.setTargetAtTime(h ? h.q.c : 0, t, .025); L.c = !!h; if (h && h.b < Infinity) c.setTargetAtTime(0, h.b + .02, .05) } } };
/* in the path while it is heard in this bar or the one before it, out of it otherwise. FILTER and TREMOLO stand wide open in place of the plain sound
   (a filter blended with it hollows the notes, see setWet), so they trade places with it only here, where neither can be told from it */
Audio.prototype.lvGate = function (id, need, early) { const s = this.fx[id], L = this.lv[id], t = this.ac.currentTime, swap = id === 'djf' || id === 'trem', mix = (a, b, at) => { for (const [p, v] of [[s.wet.gain, a], [s.dry.gain, b]]) { p.cancelScheduledValues(t); p.setTargetAtTime(v, at, early ? .001 : .008) } };
  if (need) { if (s.on && L.off === false) return; if (swap && !(s.on && s.wet.gain.value > .5)) { if (id === 'djf') { for (const [p, v] of [[s.lp.frequency, 20000], [s.hp.frequency, 20]]) { p.cancelScheduledValues(t); p.setValueAtTime(v, t) } s.openT = early ? t : t + .045 } mix(1, 0, early ? t : t + .008) } L.off = false; route(s, true, t) }
  else if (L.off !== true && !this.offline) { L.off = true; if (s.on) { if (swap) mix(0, 1, t); route(s, false, t) } } };
/* one of the six processors: in the path while any of its three can be heard (its own dial, or as planned), out of it otherwise */
Audio.prototype.plusGate = function (u) { const s = this.fx[u + '+']; if (!s || !s.node) return; const t = this.ac.currentTime, need = (u === 'stt' && this.sttEar) || plusOf(u).some(id => this.wets[id] > 0 || (this.lv[id] && (this.lv[id].any || this.lv[id].was))), early = t < .05;
  const mix = (a, b) => { for (const [p, v] of [[s.wet.gain, a], [s.dry.gain, b]]) { p.cancelScheduledValues(t); p.setTargetAtTime(v, early || !a ? t : t + .01, early ? .001 : .012) } };
  if (need) { if (!s.live) { s.live = true; route(s, true, t); mix(1, PLUS_SEND[u] ? 1 : 0); this.posRun(u, t) } } else if (s.live && !this.offline) { s.live = false; if (!PLUS_SEND[u]) mix(0, 1); route(s, false, t) } };
/* a button holds REVERSE, HALF TIME, GLITCH or one of their dials: the processor listens all along, so the moment the button is pressed there is something to turn round */
Audio.prototype.earSet = function (on) { if (!!on === !!this.sttEar) return; this.sttEar = !!on; if (this.ac && this.fx.delay) this.plusGate('stt') };
Audio.prototype.plusWet = function (id, w) { const [u, k] = PLUS[id], p = plusPar(this, u, 'a' + k); if (!p) return; const t = this.ac.currentTime; this.plusGate(u); p.cancelScheduledValues(t); if (t < .05) p.setValueAtTime(w / 100, 0); else p.setTargetAtTime(w / 100, t, .02) };
// where in the phrase the music stands, told to the processors that cut and pump by it: a straight line a bar, still when nothing plays
Audio.prototype.posRun = function (u, from) { const p = plusPar(this, u, 'pos'); if (!p || (u !== 'bfx' && !this.fx[u + '+'].live)) return; const t = Math.max(from, this.ac.currentTime); p.cancelScheduledValues(t);
  this.plans.forEach((P, i) => { const nx = this.plans[i + 1], b0 = modn(P.no, 16) * 4, z = Math.min(P.t0 + P.len, nx ? nx.t0 : Infinity) - .0005, a = Math.max(t, P.t0); if (z <= a) return; const at = x => b0 + 4 * (x - P.t0) / P.len; p.setValueAtTime(at(a), a); p.linearRampToValueAtTime(at(z), z) }) };
// STRINGS: what its five strings are tuned to (the chord that is sounding), from a moment
Audio.prototype.strings = function (hz, at) { this.strHz = hz; const t = this.ac ? Math.max(at || 0, this.ac.currentTime) : 0; for (let i = 0; i < 5; i++) { const p = this.ac && plusPar(this, 'flt', 's' + i); if (p && hz[i]) p.cancelScheduledValues(t), p.setValueAtTime(lim(hz[i], 30, 3900), t) } };
/* a shaping dial at v: every knob inside that follows it, and the number it takes. [the knob, its value, a new effect's?] */
Audio.prototype.dlList = function (k, v) { const fx = this.fx, m = this.fxm({[k]: v}), np = (id, n) => fx[id].node ? fx[id].node.parameters.get(n) : null, pp = (u, n) => plusPar(this, u, n), X = id => (this.lv[id] ? this.lv[id].X : this.wets[id] || 0) / 100, B = this.bpm / 60, P = this.plan; let r = [];
  if (k === 'dtone') { r = [[np('dist', 'tone'), m.dtone], [np('fold', 'tone'), m.dtone], [pp('drv', 'tone'), m.dtone, 1]]; if (fx.crush.tl) r.push([fx.crush.tl.gain, 9 * m.dtilt]); if (!this.lv.crush && X('crush')) r.push([fx.crush.lp.frequency, Math.max(2600, 18000 - 15400 * Math.pow(X('crush'), .8)) * m.dcut]) }
  else if (k === 'fres') r = [[fx.djf.lp.Q, m.fres], [fx.djf.hp.Q, m.fres]];
  else if (k === 'wspd') r = [[fx.wah.lfo.frequency, B / 2 * SPD[v]], [fx.wah.wahNode && fx.wah.wahNode.parameters.get('rate'), B / 2 * SPD[v]]];
  else if (k === 'mspd') r = [[fx.flang.lfo.frequency, B / 4 * SPD[v]], [fx.phase.lfo.frequency, B / 8 * SPD[v]], [np('phase', 'rate'), B / 8 * SPD[v]], [P && np('trem', 'rate'), P && SPD[v] / P.pulse, 0, 1], [pp('mot', 'spd'), SPD[v], 1]];
  else if (k === 'slice') r = [[pp('stt', 'sl'), SLICE[v] / 4, 1]]; else if (k === 'fade') r = [[pp('stt', 'fd'), v / 10, 1]]; else if (k === 'every') r = [[pp('stt', 'ev'), EVERY[v], 1]];
  else if (k === 'etime') r = [[pp('dly', 'time'), ETIME[v], 1]];
  else if (k === 'efb') r = [[fx.delay.fb.gain, m.efb(.3 + .3 * Math.min(1, X('delay')), v, LOOP_TOP)], [fx.ping.fl.gain, m.efb(.4 + .25 * Math.min(1, X('ping')), v, LOOP_TOP)], [fx.ping.fr.gain, m.efb(.4 + .25 * Math.min(1, X('ping')), v, LOOP_TOP)], [pp('dly', 'fb'), m.efb(.5, v), 1]];   // (Build 77) a thrown echo's lift stays out of what goes round (see lvOn)
  else if (k === 'vsize') r = [[np('verb', 'size'), (2.4 + 2 * X('verb')) * m.vsize], [pp('rvb', 'size'), m.vsize, 1]];
  /* (Build 78) REVERB's TONE at 10 opens the halls to 20.8 kHz, where it stopped at 16 (9 and 10 sounded the same); 9 and below are as they were */
  else if (k === 'vtone') r = [[np('verb', 'damp'), lim(5200 * m.vtone, 800, 20800)], [pp('rvb', 'damp'), lim(5200 * m.vtone, 800, 20800), 1]];
  else if (k === 'vpre') r = [[np('verb', 'pre'), m.vpre], [pp('rvb', 'pre'), m.vpre, 1]];
  return r.filter(q => q[0]) };
const DL_JUMP = {slice: 1, fade: 1, every: 1, etime: 1, vpre: 1};
Audio.prototype.dlSet = function (k, v, at, tc, plus) { for (const [p, x, n, j] of this.dlList(k, v)) if (!plus || n) { if (DL_JUMP[k] || j) p.setValueAtTime(x, at); else p.setTargetAtTime(x, at, tc) }
  if (k === 'etime' && !plus) { const b = 60 / this.bpm * ETIME[v], fx = this.fx; fx.delay.d.set(Math.min(6, 2 * b), at); fx.ping.dl.set(Math.min(3.9, b), at); fx.ping.dr.set(Math.min(3.9, b), at) } };
Audio.prototype.dlRun = function (k, from) { const ac = this.ac; if (!ac || !this.fx.delay) return; const t = Math.max(ac.currentTime, from || 0), e = this.evo[KIND[k]] > 0 && this.plans.some(P => P.t0 + P.len > t), held = heldDl(this, k, t);
  if (!e && !held) { if (this.dl[k]) { delete this.dl[k]; for (const [p] of this.dlList(k, this.fxp[k])) p.cancelScheduledValues(t); this.setFx(k, this.fxp[k], true); if (k === 'dtone' && this.lv.crush) this.lvRun('crush') } return }
  this.dl[k] = true; for (const [p] of this.dlList(k, this.fxp[k])) p.cancelScheduledValues(t);
  const pts = [t]; if (e) this.plans.forEach((P, i) => { const n = EVO_STEP[k] ? 1 : 8, nx = this.plans[i + 1]; for (let j = 0; j < n; j++) { const a = P.t0 + j * P.len / n; if (a > t + .002 && (!nx || a < nx.t0 - .002)) pts.push(a) } });
  for (const q in this.held) { const h = this.held[q]; if (k in h.q.d) { if (h.a > t) pts.push(h.a); if (h.b < Infinity && h.b > t) pts.push(h.b) } }
  pts.sort((a, b) => a - b); let last = null; for (const a of pts) { const v = this.dlAt(k, a + 2e-4); if (v !== last) { this.dlSet(k, v, a, held ? .02 : .12); last = v } } };
/* a new bar: the kinds with EVOLUTION up are planned for it, and the processors in the path are told where it stands */
Audio.prototype.fxBar = function (t0) { if (!this.ac || !this.fx.delay) return; for (const u of PLUS_ALL) { if (this.evo[u] > 0) { for (const k of KINDS[u].dl) this.dlRun(k, t0); for (const id of KINDS[u].fx) this.lvRun(id, t0) } if (this.fx[u + '+'].live) this.posRun(u, t0) } this.posRun('bfx', t0);
  for (const k in this.held) { const h = this.held[k]; if (h.q.turn > 1 && h.b > t0 && !(this.evo[KIND[h.q.id]] > 0)) this.lvRun(h.q.id, t0) } };   // (Build 77) a held punch that turns by the beat (EVERY) is planned sixteen beats ahead (lvRun): held longer it fell silent with the button still down. Every bar line plans it on
// the music has stopped (or takes a new tempo): the bars planned are off
/* (Build 78, Zac 12-25) keep: a new tempo, the music playing on. Every level and dial that EVOLUTION has lifted used to fall to its own dial here and swell back after the next
   bar line: a hole in the hall, the echoes and the filter on one tap of TAP, and for the whole of a held glide. Now each stands where it stood (a dial takes the new
   tempo at once where it sets a speed or a time) until the next bar line plans on. A held punch is planned again, as before. The dials' places are kept (dlKeep) for
   every further step before that bar line: a second TAP, or the next step of a glide, found no bar planned and let them fall (Build 77 kept the first step only). A dial held
   as a punch at that further step is planned with its punch, as on the first: the kept place waits for it in dlKeep */
Audio.prototype.fxDrop = function (keep) { const now = this.ac && this.fx.delay ? this.ac.currentTime : 0, was = keep && !this.plans.length && this.dlKeep, at = {}; if (was) { for (const k in was) if (!heldDl(this, k, now)) at[k] = was[k] } else if (keep && this.plans.length) for (const k in this.dl) if (!heldDl(this, k, now)) at[k] = this.dlAt(k, now); this.dlKeep = keep ? was || at : null; this.plans = []; if (!this.ac || !this.fx.delay) return; const t = this.ac.currentTime; for (const u of [...PLUS_ALL, 'bfx']) { const p = plusPar(this, u, 'pos'); if (p) { const v = p.value; p.cancelScheduledValues(0); p.setValueAtTime(v, t) } } for (const id in this.lv) { if (keep && !heldOn(this, id, t)) for (const p of this.lvPars(id)) holdAt(p, t); else this.lvRun(id) }
  for (const k in this.dl) { if (k in at) { for (const [p] of this.dlList(k, this.fxp[k])) p.cancelScheduledValues(t); this.dlSet(k, at[k], t, .03) } else this.dlRun(k) } };
// EVOLUTION's knob, a kind each
Audio.prototype.setEvo = function (u, v, hand) { v = lim(Math.round(v) || 0, 0, 100); if (!(u in this.evo) || this.evo[u] === v) return; { const H = this.evoH || (this.evoH = {}), now = this.ac ? this.ac.currentTime : 0, P = hand ? this.planAt(now) : null; if (!P) delete H[u]; else if (!(H[u] && H[u].t1 > now)) H[u] = {t1: P.t0 + P.len, was: this.evo[u]} } const all = !this.evo[u] !== !v; this.evo[u] = v; if (!this.ac || !this.fx.delay) return; const kn = PLUS_ALL.filter(q => this.evo[q] > 0).length, ld = this.loadNow(); if (v && kn > 1 && !this.ease && ld !== null && ld > .52 - .02 * (kn - 1)) this.evoEase(true);   /* (Build 78, measured on the Mangmi) several kinds coming up on a device already busy start in turns at once: six starting cold together put the sound 2.7 s behind before the load guard had its first reading. It lets go as the guard does (js/main.js) */ for (const k of KINDS[u].dl) this.dlRun(k); for (const q of PLUS_ALL) if (q === u || (all && this.evo[q] > 0)) for (const id of KINDS[q].fx) this.lvRun(id);   /* (one more kind up, or one fewer: the turns are dealt afresh) */ if (u === 'stt' && !v) this.setWet('rpt', this.wets.rpt) };
/* a device at the end of its strength (the load guard, js/main.js) hears one effect of EVOLUTION at a time until the music stops: every knob keeps its turn, and nothing breaks up */
Audio.prototype.evoEase = function (on) { if (!!this.ease === !!on) return; this.ease = !!on; if (!this.ac || !this.fx.delay) return; for (const u of PLUS_ALL) if (this.evo[u] > 0) for (const id of KINDS[u].fx) this.lvRun(id) };
/* (Build 77) the bars it takes for what STUTTER plays to come round: EVERY's bars, and REVERSE and HALF TIME deal their places over two bars (at 100 every place
   is taken, so one will do), GLITCH over four; under EVOLUTION any of them may come. EXPORT counts it as part of the phrase (wholeBars, js/main.js) */
Audio.prototype.sttRound = function () { const ev = EVERY[this.fxp.every] || 1, e = this.evo.stt > 0, w = this.wets; return e || w.glit > 0 ? Math.max(4, ev) : (w.rvrs > 0 && w.rvrs < 100) || (w.half > 0 && w.half < 100) ? Math.max(2, ev) : w.rvrs > 0 || w.half > 0 || w.rpt > 0 ? ev : 1 };
// REPEAT under EVOLUTION: its level for a bar (it is planned a bar at a time)
Audio.prototype.rptBar = function (P) { const b = this.wets.rpt; if (!(this.evo.stt > 0)) return b; let w = b; const n = lim(Math.round(P.len / P.tick), 8, 32); for (let i = 0; i < n; i++) w = Math.max(w, this.lvAt('rpt', P.t0 + (i + .2) * P.len / n)); w = Math.round(w); const s = this.fx.rpt; if (w > 0 && !s.on) route(s, true, this.ac.currentTime); if (!w && !this.rptW && s.on && !this.offline) route(s, false, this.ac.currentTime); this.rptW = w; return w };
/* an effect held on a button: in on the next step of the beat, at least a beat long, out on a step */
Audio.prototype.holdOn = function (k, from) { const ac = this.ac; if (!ac || !this.fx.delay) return; const t = ac.currentTime, was = this.held[k], a = was && was.b > t && was.a <= t ? t : this.pkGrid(Math.max(t, from || 0)); this.pkS[k] = {t0: a, held: true, end: Infinity, key: '0,0'}; this.held[k] = {a, b: Infinity, x: 0, y: 0, q: heldAsk(k, 0, 0, this.fxp, this.echoEng, this.foldOld)}; this.heldRun(k, was && was.q); this.bassMix() };
Audio.prototype.holdOff = function (k) { const p = this.pkS[k], h = this.held[k]; if (!p || !p.held) return; p.held = false; if (!h || !this.ac) return; const t = this.ac.currentTime, b = h.b = p.end = this.pkEnd(p.t0, t); this.heldRun(k); setTimeout(() => { if (this.held[k] !== h) return; delete this.held[k]; if (this.ac) { this.heldRun(k, h.q); this.bassMix() } }, (b - t + .16) * 1000) };
Audio.prototype.holdShape = function (k, x, y) { const h = this.held[k], p = this.pkS[k]; if (!h || !p || !p.held) return; const key = Math.round(x * 40) + ',' + Math.round(y * 40); if (key === p.key) return; p.key = key; h.x = x; h.y = y; const q0 = h.q; h.q = heldAsk(k, x, y, this.fxp, this.echoEng, this.foldOld); this.heldRun(k, q0) };
Audio.prototype.heldRun = function (k, q0) { const h = this.held[k], ds = new Set([...(q0 ? Object.keys(q0.d) : []), ...(h ? Object.keys(h.q.d) : [])]); for (const d of ds) this.dlRun(d); this.lvRun(h ? h.q.id : q0.id); if (q0 && h && q0.id !== h.q.id) this.lvRun(q0.id) };
// what a knob shows: where its effect stands as it is heard
Audio.prototype.fxHeard = function (id) { if (!(this.lv[id] || this.dl[id] || (id === 'rpt' && this.evo.stt > 0)) || !this.ac) return null; const t = this.heard(); return id in FXP_DEF ? this.dlAt(id, t) : fxToDial(id, this.lvAt(id, t)) };

/* ── voices ──
   Every sound has four shaping dials, 0..10, 5 = the sound as designed:
     TONE   the wave's shape and brightness          PUNCH  how hard the note starts (soft swell ↔ snap)
     MOVE   the life in it (width, drift, glide)     TAIL   how long it rings after the note ends                         */
const MAX_VOICES = 24, MASTER = 1.2,  DEF_SHAPE = [5, 5, 5, 5];
/* attack, decay, sustain, release of each sound at its designed setting (the SOUND page draws these) */
const ENV = [[[.004, .18, .55, .12], [.003, .25, .35, .09], [.005, .2, .8, .09], [.002, 1.3, .32, .5], [.008, .3, .9, .14], [.003, .32, .35, .1], [.012, .5, .85, .12], [.004, .9, .45, .3], [.006, .4, .8, .1], [.006, .4, .85, .15], [.01, .6, .8, .2], [.004, .35, .7, .12], [.002, 2, .9, .18]],
             [[.16, .5, .8, 1.4], [.006, .5, .35, 1.8], [.22, .6, .85, 1.5], [.25, .8, .85, 1.5], [.003, 1.1, .3, .6], [.003, 1.5, .5, .3], [.45, .8, .85, 2.2], [.18, .9, .8, 1.4], [.003, .85, 0, .7], [.07, .6, .85, 1.0], [.003, 1.2, .25, .5], [.5, 1, .85, 2.2], [.02, .5, .95, .35]],
             [[.003, .15, .45, .16], [.003, 1.4, 0, .45], [.03, .3, .8, .3], [.003, .12, .7, .1], [.002, 1.3, .0, 1.1], [.002, .4, .22, .3], [.09, .5, .75, .5], [.11, .5, .8, .35], [.005, .4, .85, .2], [.002, 2.5, .95, .5], [.035, .4, .85, .18], [.002, 1.6, 0, 1.1], [.08, .4, .9, .3]]];
const PEAK = [[.42, .34, .38, .5, .5, .4, .45, .4, .42, .4, .45, .4, .45], [.32, .36, .5, .3, .4, .26, .3, .34, .4, .32, .36, .34, .32], [.3, .32, .3, .2, .34, .3, .3, .3, .3, .3, .3, .32, .3]];
/* WIDTH (2.26): how much of its engine's ensemble each sound gets (see wire) */
/* EVEN ACROSS THE KEYBOARD (2.34): each sound was measured (K-weighted loudness, ITU BS.1770) at five notes across its engine's whole range, and
   this curve (dB, per sound, at LNOTES) evens it out — every note sits as loud as the middle of the range. Capped at ±6 dB; the deepest bass notes
   take 70% of their lift (no pushing a phone speaker with what it cannot play). Re-measure with tests when a sound changes. */
const LNOTES = [[24, 36, 48, 60, 72], [36, 48, 60, 72, 84], [48, 60, 72, 84, 96]];
const LCURVE = [[[3.3, 1.6, 0.0, -0.5, -1.3], [3.6, 2.0, 0.0, -0.1, -0.8], [4.3, 2.2, 0.0, 1.4, 0.9], [3.7, 2.3, 0.0, 0.7, -0.7], [4.1, 1.6, 0.0, 1.2, 4.6], [4.1, 1.7, 0.0, -0.4, -0.3], [3.0, 1.5, 0.0, -0.2, -0.9], [1.8, 0.1, 0.0, 0.6, -0.1], [2.8, 1.4, 0.0, -0.2, -0.6], [3.6, 2.5, 0.0, 0.2, -0.3], [3.3, 1.8, 0.0, 1.2, 0.2], [3.9, 2.2, 0.0, 0.7, -0.4], [1.7, 0.9, 0.0, 1.0, 1.0]],
  [[2.4, -0.6, 0.0, -0.2, -0.6], [1.7, -0.7, 0.0, 0.3, 0.5], [0, 0, 0, 0, 0], [2.4, 0.0, 0.0, 0.2, 0.4], [2.2, 0.0, 0.0, -0.1, -0.5], [1.5, -0.6, 0.0, 0.9, -0.7], [5.6, 3.0, 0.0, 1.4, 1.9], [2.8, -0.1, 0.0, 0.1, 0.2], [2.4, -0.2, 0.0, -0.2, -0.9], [2.1, -1.5, 0.0, -0.1, -0.1], [2.1, 0.0, 0.0, -0.1, -0.5], [-0.2, -0.5, 0.0, -0.7, 0.0], [3.2, 0.6, 0.0, -0.3, -0.1]],
  [[-0.2, -0.3, 0.0, -0.7, -1.4], [0.7, 0.3, 0.0, 0.5, -2.2], [0, 0, 0, 0, 0], [0.9, 0.3, 0.0, -0.6, -2.1], [1.6, 1.4, 0.0, -0.3, -0.4], [2.0, 1.7, 0.0, -0.9, -2.9], [0.0, 1.1, 0.0, -1.4, -3.6], [-1.2, 0.3, 0.0, -0.9, -2.5], [1.5, 0.5, 0.0, -0.4, -3.4], [-3.3, -1.4, 0.0, 2.4, 5.8], [0.0, -0.2, 0.0, -0.1, -0.5], [1.0, 2.3, 0.0, -0.7, -2.7], [-5.4, -1.8, 0.0, -0.6, -0.7]]];
const lcurve = (eng, snd, m) => { const bd = bedsOf(eng, snd); if (bd >= 0) { eng = 1; snd = bd } /* (Build 82) on the notes it was measured at */ const N = LNOTES[eng], C = LCURVE[eng][snd]; if (m <= N[0]) return Math.pow(10, C[0] / 20); if (m >= N[4]) return Math.pow(10, C[4] / 20); let i = 0; while (m > N[i + 1]) i++; const u = (m - N[i]) / (N[i + 1] - N[i]); return Math.pow(10, (C[i] + (C[i + 1] - C[i]) * u) / 20) };
/* (Build 79, Zac 12-26, of the glides: "muddy, murky nonsense") GLIDE's third value, 1 = SLIDE ON TIED NOTES ONLY, as a TB-303's slide and a Minimoog's legato do: a note
   struck on its own is on its pitch from its first cycle, and one played while the last is still held slides there in the second value's time (js/synth.js legato),
   its filter with it. A LAB patch says it in its own glide: [0, .03, 1]. Only sounds that carry the 1 do this; every other glides as it always has */
/* the synth engine: GLIDE [within s, max s, tied only] per sound (null = none) and a level trim per sound (dB → gain), measured to match the 2.26 voices */
const GLIDE = [[null, null, null, [.3, .07], null, null, null, null, [.5, .06], [.3, .05], null, null, [.25, .04]], [], [null, null, [.3, .06], null, null, null, null, [.35, .045], [.6, .08], null, [.3, .05], null, [.35, .06]]];
/* (Build 65) the four new sounds in each engine measured the same way (K-weighted, at the engine's middle note) and set level with its nine */
/* (Build 66) DARK FLOW −0.8 and ECLIPSE +2.2 dB: re-measured once the added bass tones were gone (ECLIPSE had leaned on them most) */
const SYN_TRIM = [[13.5, 6.1, 7.3, 3.3, 3, 4.9, -2.8, 4.7, 8.6, 3, -1.5, 2.1, 7.3].map(db => Math.pow(10, db / 20)), [.3, -.8, -1.3, 1.3, 2.5, 2.8, 2.3, 1.5, -1.6, 5, -2.5, -.7, 9.4].map(db => Math.pow(10, db / 20)), [-8, 2.1, 1.2, -8.4, -1.1, 4.8, 2.4, 3.3, 2.9, 19.9, 6.5, 2.9, 12.2].map(db => Math.pow(10, db / 20))];   // (2.37) re-measured: every sound within 2 dB of its engine's others — the quality gate holds it there · (Build 67 audit) re-measured once every note starts from the same point: the sounds that moved sit level again, by the level they keep strike after strike
/* PHONE BASS (2.41, Zac 12-16 "do whatever is an amazing idea for this type of tech"): a phone's or the Nova's speaker plays almost nothing below
   ~300 Hz, so a deep bass (a pure sine most of all) vanishes on it. Each bass voice carries four quiet overtones of its own note, the first four a small speaker
   plays (Build 65: the note's own octaves from ~260 Hz up — 4×, 8×, 16× for an A2; 8×, 16×, 32× for an E1 — never other notes) — so the ear hears the low note from them (the "missing fundamental") and
   the bass line comes back on a phone; on headphones it reads as a little warmth. (Build 65: they are the note's own octaves now — see js/synth.js ot().) They are made in the voice itself (js/synth.js): locked to the
   note's exact pitch through glides and the 808's fall, shaped by its envelope and velocity, never touching the sub, and fading away as the note
   climbs (full up to A2, half at A3, none from E4 up, where a bass already speaks on a small speaker). The amount per bass sound (0 = none), tuned by measurement — the PHONE
   quality gate holds it. */
/* (Build 66, Zac 12-18: "I'm hearing like a simple square tone, like a mid-octave, like pretty generic on every single one. It's layered in every single
   one ... Does every single bass have like the same like square tone sound like in the middle of it?") — it did: these tones were as loud as the bass
   itself, the same on every bass (measured through a small speaker: −2 dB of the whole sound), and on the Nova's speaker they were most of what was
   heard. Now a bass that makes its own overtones (saws, squares, the reese, FM, the plucked strings) carries none — it speaks on a small speaker in its
   own voice — and only the three pure sines keep a quiet touch, octaves of their own note only, so it reads as the same note, never a second tone. */
const PHONE_BASS = [0, 0, 0, .5, .5, 0, 0, 0, 0, 0, .35, 0, 0];   // BLACK HOLE, EVENT HORIZON, SOLAR WIND
/* (2.42.2, Zac 12-16: his METAL — COSMIC STRING through BITCRUSH 100 + WAVEFOLD 100 — "popping like crazy"; measured: 62 clicks in two bars
   without the overtones, 356 with them) the DRIVE rack makes overtones of its own: as BITCRUSH, DISTORT or WAVEFOLD turn up, these step back, and at
   100 they are gone — a driven bass speaks on a phone by itself, and the crush never shreds them into crackle */
/* SOUND LAB helpers (2.45): a tempo-locked wobble (wob = [beats per sweep, depth in octaves] → the filter's life in Hz at this tempo), and each
   patch's own level curve (lc = dB at the bottom and the top of its engine's range, measured so it sits even everywhere) */
const labP = (L, bpm, since) => { if (!L.wob) return L.p; const p = Object.assign({}, L.p); p.fl = [bpm / 60 / L.wob[0], L.wob[1]]; p.flT = since == null ? 0 : since; return p };   // (flT: seconds since the bar line — the sweep starts closed on it)
const LAB_REF = [[33, 45, 57], [48, 60, 72], [60, 72, 84]];
const labLevel = (L, eng, m) => { if (!L.lc) return 1; const [a, b, c] = L.lr || LAB_REF[eng] /* (Build 67 audit) a patch played in another octave than its engine names the three notes of its own range */, db = m <= b ? L.lc[0] * Math.min(1, (b - m) / (b - a)) : L.lc[1] * Math.min(1, (m - b) / (c - b)); return Math.pow(10, db / 20) };
const phoneBassAt = (eng, amt, f, wets) => eng === 0 ? amt * Math.max(0, Math.min(1, (330 - f) / 220)) * (1 - Math.max(wets.crush || 0, wets.dist || 0, foldOld(wets.fold || 0) /* (Build 78) on its old curve */) / 100) : 0;
const WIDTH = [[0, .25, .22, 0, 0, 0, .12, .3, 0, .18, .12, .1, 0], [.26, .26, .26, .55, .22, .5, .45, .34, .3, .4, .2, .5, .45], [0, .12, .3, 0, .2, .18, .32, .26, 0, .22, .12, .2, .14]];   // (2.29: COMET's chorus, the string machine's ensemble, PRISM's width)
/* what the four dials do to an envelope: shared by the voices and by the drawing of them */
/* THE FOUR DIALS (2.25.1, Zac 12-15): TONE · PUNCH · ATTACK · TAIL. PUNCH = how hard the note bites (velocity on the pads, the pick or slap grit on
   COSMIC STRING) · ATTACK (in MOVE's old place) = 0 an instant start, 5 as designed, 10 a slow fade-in. MOVE is no longer a dial: each sound keeps
   the movement it was designed with. */
function shaped(eng, snd, sh, e0) { sh = sh || DEF_SHAPE; const e = e0 || ENV[eng][snd], att = (sh[2] - 5) / 5, tail = (sh[3] - 5) / 5;
  /* TAIL (Zac 12-15: "tail barely changed from 0-10 on Glass Bed, should be a SUPER TIGHT cutoff on 0"): below 5 the release shrinks
     exponentially to a hard 15 ms stop at 0 on every sound (it used to bottom out at 30% of the designed tail); 5 = as designed; 10 = long */
  const r = tail < 0 ? e[3] * Math.pow(.015 / e[3], -tail) : e[3] * Math.pow(2, tail * 1.8);
  /* (Build 66) DECAY: 5 = as designed, down to a quarter, up to four times · SUSTAIN: 5 = as designed, 0 = none (a pluck), 10 = full */
  const dk = Number.isFinite(sh[4]) ? (sh[4] - 5) / 5 : 0, su = Number.isFinite(sh[5]) ? (sh[5] - 5) / 5 : 0, s0 = e[2], s1 = su < 0 ? s0 * (1 + su) : s0 + (1 - s0) * su;
  /* (Build 83, Zac 12-29: every dial on SOUND heard on every sound) sh[10] lists the dials turned since Build 83 (one bit each), and only those play the stronger way below: a sound kept
     before has none and plays as it did, and at 5 both are the same. DECAY = how soon the note settles after its strike (a tenth to eight times; a sound that holds at the top is let down a little either way,
     or there would be nothing to hear) · SUSTAIN = how loud it then stays, and it gets there sooner the lower it is · TAIL = what rings on after the note */
  const nw = sh[10] | 0, nd = nw & 16, ns = nw & 32, s = nd && dk ? s1 * (dk < 0 ? 1 + .6 * dk : 1 - .6 * dk * Math.max(0, Math.min(1, (s1 - .45) / .3))) : s1, dx = (nd ? Math.pow(dk < 0 ? 10 : 8, dk) : Math.pow(4, dk)) * (ns ? Math.pow(su < 0 ? 6 : 3, su) : 1), dcy = nd && dk && s1 > .5 ? Math.max(.06, Math.min(e[1], dk > 0 ? .12 : .25)) : e[1];
  /* (Build 78) b: ATTACK above as designed hands the voice the sound's own attack, so a rise too slow for the note stops short of the top, lower the slower it is (js/synth.js);
     a note handed o.fit77 (a save kept before Build 78 whose ATTACK has not been turned since: js/main.js dial78sound) gets none, and rises as it was heard then */
  return {a: Math.max(.002, att < 0 ? e[0] * Math.pow(.002 / Math.max(.002, e[0]), -att) : e[0] + att * att * (.9 - e[0]) + att * .25), d: dcy * (1 + Math.max(0, tail) * .8) * dx, s, r, b: att > 0 ? Math.max(.002, e[0]) : 0} }
/* (Build 78, Zac 12-25: "all dials need to do something and be heard right when you start turning. just like any hardware") a sound designed at the end of
   what a dial can do (an instant start, no sustain, full sustain, a bass dead centre) had half that dial as one sound. There the dial is drawn over the half
   that is heard: it rests at the end where the sound was designed and its ten steps cross the other half in half steps (the numbers kept stay the engine's
   own, so every save, preset and TEST sounds as it did). side 1: heard above the designed point (ATTACK 0 = as designed), -1: heard below it, 0: both ways */
function dialSide(eng, snd, k, LB) { const e = (LB && LB.env) || ENV[eng][snd];
  return k === 2 ? (e[0] <= .012 ? 1 : 0) : k === 5 ? (e[2] <= 0 ? 1 : e[2] >= 1 ? -1 : 0) : k === 6 ? (eng === 0 && !(LB ? LB.width : WIDTH[0][snd]) ? 1 : 0) : 0 }
const dialPos = (side, v) => side > 0 ? Math.max(0, 2 * (v - 5)) : side < 0 ? Math.min(10, 2 * v) : v, dialVal = (side, p) => side > 0 ? 5 + p / 2 : side < 0 ? p / 2 : p;   // the number kept ↔ where the dial stands
/* HOW LONG A NOTE IS HELD (Zac 12-16: "tail at 0 isnt cutting my clips short enough either, each note should be TINY right?"). TAIL below 5 shortens
   the NOTE ITSELF, not only the fade behind it: at 5 a note lasts as long as the pattern asks (GATE); turning down it shrinks, evenly, to a tiny blip
   at 0 — about 30 ms, a little longer on the lowest notes so that they still speak — with the 15 ms hard stop behind it. A slow ATTACK no longer
   stretches a note either (see the voice in synth.js): notes keep their place and their length whatever the dials say. */
/* (Build 78, Zac 12-25: "all dials need to do something") at TAIL 0 the blip still follows GATE, as at TAIL 1 (a fifth of a power of the note's length), only shorter:
   it was the same blip whatever GATE asked for. A note of a quarter second keeps the blip it had; shorter notes a shorter one, longer a longer one, never longer than the note */
/* (Build 85) a pad that swells into a held chord still has to speak on a short note: es = its attack and release on the shortest one, and the length (s) from which it is as designed */
function shortEnv(E, LB, hold, sh) { const q = LB && LB.es; if (!q || hold >= q[2]) return E; const w = Math.pow(hold / q[2], 2), e = LB.env, mix = (a, b) => a / b + (1 - a / b) * w; E.a *= mix(q[0], e[0]); E.r *= Math.pow(mix(q[1], e[3]), Math.min(1, sh[3] / 5)) /* TAIL 0 still stops dead */; return E }
function holdFor(dur, sh, f) { const tail = ((sh || DEF_SHAPE)[3] - 5) / 5; if (tail >= 0) return dur; const tiny = Math.max(.03, Math.min(.055, 2.5 / Math.max(20, f || 440))); if (tail <= -1) return Math.min(dur, tiny * Math.pow(dur / .25, .2)); return dur <= tiny ? dur : dur * Math.pow(tiny / dur, -tail) }
/* per-sound loudness trim (dB), measured so every sound sits at the same level */
const TRIM = [[-4.72, -0.67, -5.4, -9.3, -7.4, -2.4, 0, -0.8, -4.1, 0, 0, 0, 0], [5.0, -0.76, 2.66, 3.0, -3.6, 1.4, .8, -2.6, .8, 0, 0, 0, 0], [14, 3.35, 6.9, 16.0, -0.1, 7.8, .8, 3.8, 2.9, 0, 0, 0, 0]].map(r => r.map(db => Math.pow(10, db / 20)));   // 2.21 + 2.26: each new sound measured (offline render, RMS of the middle) to sit level with the engine's originals; the two subs 2 dB over, as low sine reads quieter than it measures
/* (Build 82, Zac 12-28: his yes to six struck and keyed sounds moving from PADS to LEAD) FOUR OF THE PADS' OWN SOUNDS, PLAYED FROM LEAD: LEAD's 13 to 16 are SEA GLASS, LANTERN KEYS,
   DRIFTWOOD and AMBER, the same voice, level, width and release to the last number (js/synth.js FROM_BEDS makes them the same way). The PADS keep theirs in seats no list shows, for the
   saves and presets made on them (js/main.js TO_LEAD) */
const FROM_BEDS = [1, 5, 8, 10], bedsOf = (eng, snd) => eng === 2 && snd > 12 ? FROM_BEDS[snd - 13] : -1;
FROM_BEDS.forEach((b, i) => { const n = 13 + i; ENGINES[2].sounds[n] = Object.assign({}, ENGINES[1].sounds[b]); for (const T of [ENV, PEAK, SYN_TRIM, WIDTH, TRIM, LCURVE]) T[2][n] = T[1][b]; GLIDE[2][n] = GLIDE[1][b] || null });
const VOWEL = [[300, 870], [460, 850], [620, 1000], [730, 1250], [560, 1800]];   // CHOIR HAZE: oo → oh → ah → eh as TONE turns up
Audio.prototype.note = function (time, midi, vel, dur, eng, snd, o) {
  const ac = this.ac; if (!ac || !this.voiceBus || !Number.isFinite(midi) || !Number.isFinite(time) || !(vel >= 0) || !(dur >= 0) || midi < 0 || midi > 127) return;   // (Build 66 audit) never a NaN note · (Build 67 audit) nor a velocity or a length that is not a number (the voice put out NaN for its whole life, or never ended)
  o = o || {}; if (eng === 0) { this.bassWay(o.under && o.dry); this.bassFx(o.under ? o.bfx : null) } /* (Build 82) */ const eng0 = eng, s0 = o.shape || DEF_SHAPE, sh = Array.from({length: Math.max(4, s0.length)}, (_, k) => Number.isFinite(s0[k]) ? Math.max(0, Math.min(k === 10 ? 1023 : 10, s0[k])) : k > 6 ? 0 : 5), W = this.W;   // (Build 67 audit) every dial a number from 0 to 10, whatever was handed in
  /* (Build 65, Zac 12-18: "maybe echoes need to EQ out the lows or something. This could get sloppy") the BASS engine's echoes keep the bite of a
     note, not its body: DELAY and PING PONG hear nothing below 260 Hz while a bass plays (150 Hz for BEDS and LEAD), so a repeat never thickens the
     line under it. Glided, so a change of engine never clicks. */
  { const hz = eng === 0 ? 260 : 150, fx = this.fx; if (!o.under) this.echoEng = eng; if (!o.under /* (Build 73) the BASS under BEDS and LEAD: the echoes stay set for the engine you play */ && fx && this.echoHp !== hz && this.ac) { this.echoHp = hz; for (const id of ['delay', 'ping']) if (fx[id] && fx[id].hp) { const q = fx[id].hp.frequency; if (fx[id].hooked) q.setTargetAtTime(hz, this.ac.currentTime, .04); else { q.cancelScheduledValues(0); q.value = hz } } } }   // (Build 71) an echo that is off is not worked (route): its cut is simply set, ready for when it comes on
  { const dm = o.mono && eng === 0 ? 1 : 0, fx = this.fx; if (!o.under && fx && fx.duckCurves && this.duckMode !== dm) { this.duckMode = dm; for (const id of ['delay', 'ping']) if (fx[id] && fx[id].du) fx[id].du.dk.curve = fx.duckCurves[dm] } }   // (Build 64) a MONO bass ducks its echoes all the way
  const tone = (sh[0] - 5) / 5, punch = (sh[1] - 5) / 5, move = 1, tail = (sh[3] - 5) / 5;   // -1..1, -1..1, (movement as designed), -1..1
  const bright = Math.pow(2, tone * 1.5), envAmt = 1 + punch * .5, fr = Math.max(0, Math.min(4, Math.round(sh[0] / 10 * 4)));
  const LB = this.synthOn && o.lab ? o.lab : null, since = LB && o.t0 !== undefined ? (o.bar ? (((time - o.t0) % o.bar) + o.bar) % o.bar : time - o.t0) : null;   // a SOUND LAB patch (2.45): its own envelope, level, width, glide
  const E = shaped(eng, snd, sh, LB && LB.env), lv = vel * (o.amp || 1) * (LB ? Math.pow(10, (LB.trim || 0) / 20) : TRIM[eng][snd]), f = 440 * Math.pow(2, (midi - 69) / 12) * (o.speed || this.tapeSpeed());
  const hold = o.hold ? dur : holdFor(dur, sh, f); shortEnv(E, LB, hold, sh);   // (a key that is being held down sounds for as long as it is held)
  if (!o.under) { const H = this.nH || (this.nH = []); H.push([time, time + hold + 1.5 * E.r + .02]); if (H.length > (this.offline ? 16384 : 1024)) H.splice(0, 256) }   // (Build 72) when this note sounds: let go, until its release is 40 dB down (the voice's fall is E.r / 3 a step: js/synth.js) — so REPEAT never loops a rest (rptQuiet)
  if (this.synthOn && SYNTH_ENGINES.includes(eng)) {   // ── the synth engine plays it ──
    { const wd = this.wide && this.wide[eng], wv = LB ? LB.width || 0 : WIDTH[eng][snd]; if (wd && wd.at !== wv) { wd.at = wv; wd.gain.setTargetAtTime(wd.at, ac.currentTime, .08) } }
    const pv = this.last[eng], gap = pv ? time - pv.t : 0, G = LB ? LB.glide : GLIDE[eng][snd]; let gf = 0, gs = 0; if (G && G[2]) gs = G[1]; else if (G && pv && gap > .02 && gap < G[0] && pv.f !== f) { gf = pv.f; gs = Math.min(G[1], gap * .35) }
    this.last[eng] = {t: time, f}; { const H = (this.lastH = this.lastH || [[], [], []])[eng]; if (H) { H.push(this.last[eng]); if (H.length > 24) H.shift() } }   // (Build 70) the last few notes too: notes taken back (dropFrom) leave the glide where it was
    const wid = Number.isFinite(sh[6]) ? Math.max(0, Math.min(2, sh[6] / 5)) : 1;   // (Build 66) WIDTH: 0 = all in the middle, 5 = as designed, 10 = twice as wide
    { this.widthTo(eng, sh, Math.max(ac.currentTime, time - .02)); }
    const ev = {t: time, off: time + hold, f, vel: o.v0 === undefined ? vel : o.v0 /* (Build 79) the written touch */, midi, lid: LB ? LB.id : -1, lv: LB ? .34 * lv * labLevel(LB, eng, midi) * (LB.tl ? Math.pow(10, LB.tl[tone < 0 ? 0 : 1] * Math.abs(tone) / 20) : 1) /* (Build 67 audit) tl: dB at TONE 0 and at TONE 10, for the few patches whose level TONE moved more than 4 dB — nothing at 5 */ : PEAK[eng][snd] * lv * SYN_TRIM[eng][snd] * lcurve(eng, snd, midi), eng, snd, sh: sh.slice(), E: {a: E.a, d: E.d, s: E.s, r: E.r, b: o.fit77 ? 0 : E.b}, pan: (eng ? [-.6, -.3, 0, .3, .6][Math.max(0, Math.min(4, Math.round((o.pan || 0) / .3) + 2))] : wid > 1 ? (midi % 2 ? .28 : -.28) * (wid - 1) : 0), gf, gs, tie: G && G[2] ? 1 : 0, rnd: Math.random(), hold: o.hold, mono: !!o.mono, under: !!o.under, strike: !!o.strike || !!(LB && LB.cuts), cut: LB ? this.cutFor(LB, o.st, s0[9], o.cut) : null, mf: .008 + .072 * Math.max(0, tail), bt: LB && LB.sync ? this.bpm / 60 * LB.sync * (this.eDiv === 3 ? .75 : 1) : 0 /* (Build 73) a pad that cuts itself on the beat: slices a second */, bx: LB && LB.sync && this.plan ? Math.max(0, Math.round((this.plan.no % 4 * this.plan.len + time - this.plan.t0) * this.bpm / 60 * LB.sync * (this.eDiv === 3 ? .75 : 1))) : 0, bl: this.eDiv === 3 ? 12 : 16 /* how many slices into the four bars it began; slices in a bar */, pb: phoneBassAt(eng, Math.max(o.under ? .3 : 0, LB ? LB.pb || 0 : PHONE_BASS[snd]) /* (Build 73) a bass under an arp gives its high overtones away (js/synth.js): the quiet octaves of its own note carry it on a small speaker */, f, o.under && o.dry ? {} /* (Build 82) no DRIVE on it */ : this.wets),   /* (Build 67 audit) a LAB bass made of pure tones carries the same quiet octaves of its own note as the engine's own sines (its pb, in js/lab.js), so it still speaks on a small speaker; every other LAB patch carries none */ lab: LB ? labP(LB, this.bpm, since) : undefined, ch: LB && LB.chop ? (() => { const tg = this.eDiv === 3 ? .75 : 1, hz = this.bpm / 60 * (Array.isArray(LB.chop) ? LB.chop[0] : LB.chop) * tg; return Array.isArray(LB.chop) ? [hz, .82, LB.chop[1], 0] : [hz, .6, null, 0] })() : undefined};   // (Build 49, Zac: "off tempo off beat") the chop starts open with each note, on its own step, and stutters in the tempo's 16ths (32nds) from there
    if (LB && LB.gl) ev.gl = since === null ? [this.bpm / 15, glRow(LB)] : [this.bpm / 15, glRow(LB), since * this.bpm / 15 /* (Build 80) how far into the bar it began, in sixteenths */];   // (Build 79) a written cut, in the tempo's sixteenths
    if (LB && LB.rh) ev.rh = LB.rh;
    if (LB && LB.rg && ev.cut && ev.cut[1]) ev.lv *= LB.rg;   // (Build 79, Zac 12-26: the reversals about 30 % down) rg: how loud this sound's backwards pieces are
    if (o.hd !== undefined) { ev.hd = o.hd; ev.va = vel }   // (Build 79) DYNAMICS: how hard this note is struck, -1 to 1 (its tone, js/synth.js), and its velocity as struck
    if (o.mono && !(LB ? LB.mono : (ENGINES[eng].sounds[snd] || {}).mono)) ev.msw = 1;   // (Build 78) a sound turned to MONO, not MONO as designed (js/synth.js legato)
    if (LB && LB.cuts && !this.offline) { const Q = this.cutQ || (this.cutQ = []); Q.push({id: LB.id, t: time, off: ev.off, end: ev.off + E.r, f, midi, cut: ev.cut}); if (Q.length > 64) Q.splice(0, 32) }   // (Build 73) what the SOUND page lights
    const sn = this.synthNodes[eng]; if (sn) { if (sn.to) { this.wakeEngine(eng); sn.sent++ } if (LB) this.smpReady(LB, eng); sn.port.postMessage(ev) } else (this.synthPend[eng] = this.synthPend[eng] || []).push(ev);   // (Build 68) a parked engine is put back before its note is handed over
    return }
  { const bd = bedsOf(eng, snd); if (bd >= 0) { eng = 1; snd = bd } }   // (Build 82) the older voices, on a device without the audio thread: as the PADS play it
  const cut = hz => Math.min(17000, Math.max(40, hz));
  const amp = ac.createGain(), flt = ac.createBiquadFilter(); amp.gain.value = 0; flt.connect(amp);
  amp.connect(eng ? this.seats[eng][Math.max(0, Math.min(4, Math.round((o.pan || 0) / .3) + 2))] : this.bassBus);
  { const wd = this.wide && this.wide[eng]; if (wd && wd.at !== WIDTH[eng][snd]) { wd.at = WIDTH[eng][snd]; wd.gain.setTargetAtTime(wd.at, ac.currentTime, .08) } }   // pads and leads take one of five seats across the stereo field; the bass stays dead centre
  const oscs = []; let into = flt;
  const osc = (wave, det, level, freq) => { const x = ac.createOscillator(), og = ac.createGain(); if (typeof wave === 'string') x.type = wave; else x.setPeriodicWave(wave);
    x.frequency.value = freq || f; x.detune.value = (det || 0) + (eng ? Math.random() * 6 - 3 : 0);   // pads and leads drift a few cents per note: alive, never out of tune
    og.gain.value = level; x.connect(og); og.connect(into); oscs.push(x); x.og = og; return x };
  const off = time + hold, ea = Math.min(E.a, hold);   // the note ends when the pattern says; a slow attack is fitted inside it (as in the synth engine)
  const env = () => { const pk = PEAK[eng][snd] * lv * (FB_TRIM[eng][snd - 9] || 1); amp.gain.setValueAtTime(0, time); amp.gain.linearRampToValueAtTime(pk, time + ea);
    amp.gain.setTargetAtTime(pk * E.s, time + ea, E.d); amp.gain.setTargetAtTime(0, off, E.r / 3) };
  const vibrato = (hz, cents, after) => { if (cents <= 0) return; const v = ac.createOscillator(), vd = ac.createGain(); v.frequency.value = hz; vd.gain.value = 0;
    vd.gain.setValueAtTime(0, time + after); vd.gain.linearRampToValueAtTime(cents, time + after + .25); v.connect(vd); oscs.forEach(x => vd.connect(x.detune)); v.start(time); v.stop(off + E.r * 2.5 + .05) };
  /* FM: a modulator that sweeps a carrier's frequency — the bark of an electric piano, the strike of a bell. idx = how far it sweeps
     (in multiples of the note), falling from i0 to i1 over fall seconds. */
  const fm = (ratio, i0, i1, fall, level, carrierWave) => { const c = osc(carrierWave || 'sine', 0, level), m = ac.createOscillator(), mg = ac.createGain();
    m.frequency.value = f * ratio; mg.gain.setValueAtTime(f * i0, time); mg.gain.setTargetAtTime(f * i1, time + .003, fall); m.connect(mg); mg.connect(c.frequency); oscs.push(m); return c };
  if (snd >= 6) { // ── 2.26: the three new sounds of each engine, built from the study of Zac's Serum + OP-XY references ──
    const breath = (type, hz, q, lv, a, d, dest) => { const nz = ac.createBufferSource(), nf = ac.createBiquadFilter(), ng = ac.createGain(); nz.buffer = this.noise; nz.loop = true;
      nf.type = type; nf.frequency.value = cut(hz); nf.Q.value = q; ng.gain.value = 0; ng.gain.setValueAtTime(0, time); ng.gain.linearRampToValueAtTime(lv, time + a); if (d) ng.gain.setTargetAtTime(0, time + a, d);
      nz.connect(nf); nf.connect(ng); ng.connect(dest || flt); nz.start(time, Math.random() * .8); nz.stop(off + E.r * 2.5 + .05) };
    const glideFrom = (xs, within, secs) => { const pv = this.last[eng], gap = pv ? time - pv.t : 0; secs = Math.min(secs, gap * .35); if (pv && gap > .02 && gap < within && pv.f !== f) xs.forEach(x => { x.frequency.setValueAtTime(pv.f * (x.frequency.value / f), time); x.frequency.exponentialRampToValueAtTime(x.frequency.value, time + secs) }) };
    if (eng === 0 && snd === 6) {   // PULSAR: two square pulses 0.6 Hz apart — the pulse seems to breathe (the sound of pulse-width movement, with no extra cost)
      osc(W.pulse[1], 0, .3); const b2 = osc(W.pulse[1], 0, .26, f + .6); osc('sine', 0, .16);
      flt.type = 'lowpass'; flt.Q.value = 1.4; const c = cut(f * 6 * bright + 180); flt.frequency.setValueAtTime(cut(c * 1.8 * envAmt), time); flt.frequency.setTargetAtTime(c, time + .004, .12) }
    else if (eng === 0 && snd === 7) {   // NEBULA: an FM pluck — the bark of the 90s deep-house bass, its brightness falling away over a third of a second (the references' slow pluck), wide
      fm(1, 3.2 * envAmt * (1 + Math.max(0, tone)), .35, .3 + .2 * Math.max(0, tail), .34); const c2 = fm(1, 1.2 * envAmt, .1, .5, .14); c2.detune.value += 12; osc('sine', 0, .26);
      flt.type = 'lowpass'; flt.Q.value = .7; flt.frequency.value = cut(f * 14 * bright + 800) }
    else if (eng === 0) {   // QUASAR: a steep (24 dB) filter over a saw and a square, gliding from note to note
      const f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.Q.value = .6; f2.connect(flt); into = f2;
      const x1 = osc(W.saw[Math.min(4, fr + 1)], 0, .42), x2 = osc(W.sq[1], 3, .22);
      flt.type = 'lowpass'; flt.Q.value = 1.1; const c = cut(f * 3.4 * bright + 90); flt.frequency.setValueAtTime(cut(c * 2.2 * envAmt), time); flt.frequency.setTargetAtTime(c, time + .004, .16); f2.frequency.value = cut(c * 1.6);
      glideFrom([x1, x2], .5, .06) }
    else if (eng === 1 && snd === 6) {   // MORNING FOG: a hushed pad with no saws — soft triangles, a whispered tone at the note's own pitch, and air over the top (the air skips the filter, so it stays airy)
      osc('triangle', -6, .2); osc('triangle', 6, .2); osc('sine', 0, .1);
      flt.type = 'lowpass'; flt.Q.value = .5; const c = cut(1800 * bright); flt.frequency.setValueAtTime(cut(c * .5), time); flt.frequency.linearRampToValueAtTime(c, time + .6 + E.a * 2);
      breath('bandpass', f, 3, .05, .4, 0); breath('bandpass', 5200, .6, .09 * (1 + Math.max(0, tone)), .5, 0, amp) }
    else if (eng === 1 && snd === 7) {   // FIREFLIES: near-pure tones on old tape — slow wow, quick flutter, a wavering level, a faint crackle
      osc('sine', 0, .34); osc('sine', 0, .012 + .02 * Math.max(0, tone), f * 2); osc('triangle', 0, .05);
      flt.type = 'lowpass'; flt.Q.value = .5; flt.frequency.value = cut(2800 * bright); vibrato(.6, 7, 0); vibrato(6.5, 2.5, 0);
      const tr = ac.createOscillator(), td = ac.createGain(), tg = ac.createGain(); tr.frequency.value = 8.5 + Math.random(); td.gain.value = .06; tg.gain.value = 1; flt.disconnect(); flt.connect(tg); tg.connect(amp); tr.connect(td); td.connect(tg.gain); oscs.push(tr);
      if (this.dust) { const dz = ac.createBufferSource(), dh = ac.createBiquadFilter(), dg = ac.createGain(); dz.buffer = this.dust; dz.loop = true; dh.type = 'highpass'; dh.frequency.value = 1500; dg.gain.value = .045; dz.connect(dh); dh.connect(dg); dg.connect(amp); dz.start(time, Math.random() * 1.8); dz.stop(off + E.r * 2.5 + .05) } }
    else if (eng === 1) {   // DRIFTWOOD: a struck bar of wood — a little sharp at the strike, settling into tune, a soft knock in the body, a mallet's tick
      const xs = [osc('sine', 0, .4), osc('sine', 0, .07, f * 2), osc('sine', 0, .02, f * 3.01)];
      xs.forEach(x => { const d0 = x.detune.value; x.detune.setValueAtTime(d0 + 70 * envAmt, time); x.detune.setTargetAtTime(d0, time + .002, .018) });
      const tk = osc('sine', 0, 0, f * 4.2); tk.og.gain.setValueAtTime(.09 * envAmt, time); tk.og.gain.exponentialRampToValueAtTime(.0005, time + .06); tk.early = time + .08;
      breath('bandpass', 260, 1.1, .5 * envAmt, .002, .018, amp); flt.type = 'lowpass'; flt.Q.value = .5; flt.frequency.value = cut(5200 * bright) }
    else if (snd === 6) {   // CIRCLE: a pure sine that eases in, with a whisper of its octave, and a slow sway after it settles
      osc('sine', 0, .42); osc('sine', 1200, .025 * (1 + 3 * Math.max(0, tone))); flt.type = 'lowpass'; flt.frequency.value = cut(12000); vibrato(5.2, 6, .3) }
    else if (snd === 7) {   // SPIRAL: a soft flute-like tone, its chiff at the start, the air through it, a slow vibrato, sliding between close notes
      const t1 = osc('triangle', 0, .3), s1 = osc(W.saw[1], 0, .1);
      flt.type = 'lowpass'; flt.Q.value = .7; flt.frequency.value = cut(f * 2.6 * bright + 400);
      breath('bandpass', f * 2.1, 1.6, .05 * (1 + Math.max(0, tone)), .08, 0, amp); breath('bandpass', f * 3, 2, .25 * envAmt, .003, .025, amp);
      vibrato(5.4, 7, .22); glideFrom([t1, s1], .35, .045) }
    else {   // MOBIUS: a round saw and a square through a warm filter, always gliding into the next note — the soul lead
      const x1 = osc(W.saw[Math.min(4, fr + 1)], 0, .26), x2 = osc(W.sq[2], 5, .16);
      flt.type = 'lowpass'; flt.Q.value = 2.2; const c = cut(f * 5 * bright + 300); flt.frequency.setValueAtTime(cut(c * 1.7 * envAmt), time); flt.frequency.setTargetAtTime(c, time + .004, .2);
      vibrato(5, 5, .4); glideFrom([x1, x2], .6, .08) }
    this.last[eng] = {t: time, f}; { const H = (this.lastH = this.lastH || [[], [], []])[eng]; if (H) { H.push(this.last[eng]); if (H.length > 24) H.shift() } }   // (Build 70) the last few notes too: notes taken back (dropFrom) leave the glide where it was
  } else if (eng === 0 && snd >= 3) { // ── BASS, the new three ──
    if (snd === 3) {   // BLACK HOLE (2.26, replaces GRAVITY 808 — Zac 12-15 "gravity 808 is bad"): the 808 rebuilt. A pure sine that falls an octave
      // into its note in a breath (the punch — PUNCH makes the fall bigger), warmed by a soft, slightly lopsided saturation so a phone hears it (TONE
      // pushes it), a gentle knock of the beater on the front instead of a beep, a long round boom, and a slide when one note runs into the next.
      const sat = ac.createWaveShaper(), k = 1.2 + 2.2 * Math.max(0, tone + .4), off0 = Math.tanh(k * .12); sat.curve = curve(v => (Math.tanh(k * (v + .12)) - off0) / Math.tanh(k), 1024); sat.oversample = '2x';
      into = sat; sat.connect(flt); const x = osc('sine', 0, .78), drop = 1.55 + .45 * Math.max(0, punch + .5);
      const pv = this.last[0], gap = pv ? time - pv.t : 0; if (pv && gap > .02 && gap < .3 && pv.f !== f) { x.frequency.setValueAtTime(pv.f, time); x.frequency.exponentialRampToValueAtTime(f, time + Math.min(.07, gap * .35)) }   // 808 slide (never between notes struck together)
      else { x.frequency.setValueAtTime(f * drop, time); x.frequency.exponentialRampToValueAtTime(f, time + .055) }
      into = flt; const kn = ac.createBufferSource(), kb = ac.createBiquadFilter(), kg = ac.createGain(); kn.buffer = this.noise; kb.type = 'bandpass'; kb.frequency.value = 1100; kb.Q.value = .8;
      kg.gain.value = 0; kg.gain.setValueAtTime(0, time); kg.gain.linearRampToValueAtTime(.12 * envAmt, time + .002); kg.gain.setTargetAtTime(0, time + .002, .006); kn.connect(kb); kb.connect(kg); kg.connect(flt); kn.start(time, Math.random() * .8); kn.stop(time + .06);
      flt.type = 'lowpass'; flt.Q.value = .5; flt.frequency.value = cut(900 * bright + 200) }
    else if (snd === 4) { osc('sine', 0, .85); osc('sine', 1200, .12 + .1 * Math.max(0, tone)); if (move > .2) osc('triangle', 3 * move, .06 * move);   // EVENT HORIZON: the pure sub (its octave lets a phone speaker hear it)
      flt.type = 'lowpass'; flt.Q.value = .5; flt.frequency.value = cut(520 * bright) }
    else { const t1 = osc('triangle', 0, .5), s1 = osc(W.saw[Math.max(0, fr - 1)], 4 * move, .22);   // FINGER BASS: a plucked string, settling into tune
      [t1, s1].forEach(x => { x.detune.setValueAtTime(18, time); x.detune.setTargetAtTime(x.detune.value, time + .004, .025) });
      flt.type = 'lowpass'; flt.Q.value = 2.2; flt.frequency.setValueAtTime(cut(2600 * bright * envAmt * (1 + .9 * Math.max(0, punch))), time); flt.frequency.setTargetAtTime(cut(520 * bright), time + .004, .09);
      /* the thumb on the string (2.26, Zac 12-15: "like a snare layered on cosmic string"): a soft, low thud under the note — no bright noise. PUNCH
         now bites with the string itself: its filter opens further at the strike */
      const nz = ac.createBufferSource(), nb = ac.createBiquadFilter(), ng = ac.createGain(); nz.buffer = this.noise; nb.type = 'lowpass'; nb.frequency.value = 320; nb.Q.value = .7;
      ng.gain.value = 0; ng.gain.setValueAtTime(0, time); ng.gain.linearRampToValueAtTime(.14 * envAmt, time + .002); ng.gain.setTargetAtTime(0, time + .002, .008); nz.connect(nb); nb.connect(ng); ng.connect(flt); nz.start(time, Math.random() * .8); nz.stop(time + .06) }
    this.last[0] = {t: time, f};
  } else if (eng === 1 && snd >= 3) { // ── BEDS, the new three ──
    if (snd === 3) { [-30, -14, 0, 14, 30].forEach((d, k) => osc(W.saw[fr], d * (.4 + .6 * move), k === 2 ? .12 : .09)); flt.type = 'lowpass'; flt.Q.value = .7;   // NORTHERN LIGHTS: five saws fanned wide, opening slowly
      const c = cut(3400 * bright); flt.frequency.setValueAtTime(cut(c * .35), time); flt.frequency.linearRampToValueAtTime(c, time + .35 + E.a * 2) }
    else if (snd === 4) { fm(1, 1.6 * envAmt * (1 + Math.max(0, tone)), .15, .25, .38); fm(14, 1.2 * envAmt, .0, .02, .05);   // VELVET KEYS: the tine (bark when struck hard) and its metallic tick
      flt.type = 'lowpass'; flt.Q.value = .6; flt.frequency.value = cut(4200 * bright);
      if (move > .2) { const tr = ac.createOscillator(), td = ac.createGain(), tg = ac.createGain(); tr.frequency.value = 4.5; td.gain.value = .25 * Math.min(1, move / 2); tg.gain.value = 1; flt.disconnect(); flt.connect(tg); tg.connect(amp); tr.connect(td); td.connect(tg.gain); oscs.push(tr) } }   // MOVE: the electric piano's own tremolo (it scales the note, never adds to it)
    else { osc(W.saw[fr], -.8, .3); osc(W.saw[fr], 1.8, .13); flt.type = 'lowpass'; flt.Q.value = 3; const k = Math.pow(f / 262, .8);   // LANTERN KEYS: a dark saw, the filter blinking open at the strike
      flt.frequency.setValueAtTime(cut(2400 * bright * envAmt * k), time); flt.frequency.setTargetAtTime(cut(720 * bright * k), time + .004, .1) }
  } else if (eng === 2 && snd >= 3) { // ── LEAD, the new three ──
    if (snd === 3) { osc(W.pulse[Math.max(0, Math.min(4, Math.round((tone + 1) * 1.2)))], 0, .3); flt.type = 'lowpass'; flt.Q.value = .5; flt.frequency.value = cut(12000);   // COIN OP: the square wave (TONE narrows it toward a nasal pulse)
      vibrato(5.8, 12 * move, .18) }
    else if (snd === 4) { fm(3.5, 2.4 * envAmt * (1 + Math.max(0, tone)), .2, .35, .4); osc('sine', 1200, .06 * (1 + move));   // CRYSTAL BELL: an inharmonic strike that settles to a pure ring
      flt.type = 'lowpass'; flt.Q.value = .5; flt.frequency.value = cut(9000 * bright) }
    else { [-7, 7].forEach(d => osc(W.saw[fr], d * (.5 + move), .16)); osc(W.pulse[1], 1200, .08); fm(4, .9 * envAmt, 0, .06, .1);   // HOUSE PIANO: bright detuned strings with a hammer's ping
      flt.type = 'lowpass'; flt.Q.value = 1; flt.frequency.setValueAtTime(cut(9000 * bright * envAmt), time); flt.frequency.setTargetAtTime(cut(1600 * bright), time + .005, .12) }
  } else if (eng === 0) { // ── BASS ──
    if (snd === 0) { osc(W.saw[fr], 0, .45); osc('sine', 0, .45);   /* (2.26: the sub now sits ON the note, not an octave under it — every bass starts at the same depth, Zac 12-15) */ if (move > 1) osc(W.saw[fr], 9, .16 * (move - 1));   // SUB ORBIT: a round saw over a pure sub
      flt.type = 'lowpass'; flt.Q.value = 4;
      flt.frequency.setValueAtTime(cut(180 * bright), time); flt.frequency.linearRampToValueAtTime(cut((960 * vel + 300) * bright * envAmt), time + .008); flt.frequency.setTargetAtTime(cut(260 * bright), time + .01, .09) }
    else if (snd === 1) { const x = osc(W.saw[Math.min(4, fr + 1)], 0, .55); flt.type = 'lowpass'; flt.Q.value = 17 + punch * 3;   // ACID RING: one saw, a squelching filter, and a slide between notes
      flt.frequency.setValueAtTime(cut(200 * bright), time); flt.frequency.linearRampToValueAtTime(cut((3950 * vel + 400) * bright * envAmt), time + .006); flt.frequency.setTargetAtTime(cut(220 * bright), time + .008, .07);
      const pv = this.last[0], gap = pv ? time - pv.t : 0; if (move > 0 && pv && gap > .02 && gap < .4 && pv.f !== f) { x.frequency.setValueAtTime(pv.f, time); x.frequency.exponentialRampToValueAtTime(f, time + Math.min(.012 + .03 * move, gap * .35)) } }
    else { [-1, 1].forEach(k => osc(W.saw[fr], k * (7 + 11 * move), .3)); osc('sine', 0, .4); flt.type = 'lowpass'; flt.Q.value = 3 + Math.max(0, punch) * 3;   // DARK MATTER (2.5.1, replaces SQUARE MOON): two saws pulled apart so they grind against each other, over a pure sub — the dark, moving bass of jungle and drum and bass. MOVE pulls them further apart.
      const c = cut((420 + 520 * vel) * bright); flt.frequency.setValueAtTime(cut(c * (1.9 + 1.2 * Math.max(0, punch))), time); flt.frequency.exponentialRampToValueAtTime(c, time + .14) }
    this.last[0] = {t: time, f};
  } else if (eng === 1) { // ── BEDS ──
    if (snd === 0) { [-11, -4, 3, 10].forEach(d => osc(W.saw[fr], d * move, .13)); flt.type = 'lowpass'; flt.Q.value = .8;   // TIDAL PAD: four saws that open like a tide coming in
      const c = cut(1900 * bright); flt.frequency.setValueAtTime(cut(c * .6), time); flt.frequency.linearRampToValueAtTime(c, time + .2 + E.a * 1.5) }   // a ramp that ends: once open, the filter rests (a filter that never stops moving costs the processor on every sample)
    else if (snd === 1) { flt.type = 'lowpass'; flt.frequency.value = cut(6000 * bright);   // GLASS BED: struck glass — bright and bell-like at the strike, a pure tone as it rings
      const ring = osc(W.glass[fr], 3 * move, 0); osc('sine', 0, .36); ring.og.gain.setValueAtTime(.3 * envAmt, time); ring.og.gain.exponentialRampToValueAtTime(.035, time + .9);
      const tick = osc('sine', 0, 0, f * 4.07); tick.og.gain.setValueAtTime(.07 * envAmt, time); tick.og.gain.exponentialRampToValueAtTime(.0005, time + .3); tick.early = time + .35 }
    else { const mix = ac.createGain(), f2 = ac.createBiquadFilter(), g2 = ac.createGain(), vq = Math.max(0, Math.min(3.999, (sh[0] / 10) * 4)), vi = vq | 0, vu = vq - vi;   // CHOIR HAZE: three saws sung through two vowel formants
      const F1 = VOWEL[vi][0] + (VOWEL[vi + 1][0] - VOWEL[vi][0]) * vu, F2 = VOWEL[vi][1] + (VOWEL[vi + 1][1] - VOWEL[vi][1]) * vu;
      into = mix; [-9, 0, 9].forEach(d => osc(W.saw[2], d * move, .14)); mix.connect(flt); mix.connect(f2); f2.connect(g2); g2.connect(amp);
      flt.type = 'bandpass'; flt.Q.value = 3.2; flt.frequency.value = F1 + (midi % 12) * 12; f2.type = 'bandpass'; f2.Q.value = 5; f2.frequency.value = F2 + (midi % 12) * 18; g2.gain.value = .7;
      { const fz = ac.createOscillator(), fg = ac.createGain(); fz.frequency.value = f; fg.gain.value = .09; fz.connect(fg); fg.connect(amp); oscs.push(fz) }   // (2.26) the voice's own note under the vowels, so the choir sits at the same depth as the other beds
      }
  } else { // ── LEAD ──
    if (snd === 0) { osc(W.pulse[fr], 0, .24); osc(W.pulse[Math.max(0, fr - 1)], 9 * move, .16); flt.type = 'lowpass'; flt.Q.value = 1.5;   // WINGBEAT: the arcade lead — two pulse waves of different widths beating against each other like wings
      flt.frequency.setValueAtTime(cut(9000 * bright * envAmt), time); flt.frequency.exponentialRampToValueAtTime(cut(4200 * bright), time + .12) }
    else if (snd === 1) { osc('triangle', -2.4, .26); osc('triangle', 2.7, .2); osc('sine', 0, .24); osc(W.saw[1], 1, .07); flt.type = 'lowpass'; flt.Q.value = .8;   // SEPIA PIANO (Build 55): the felt piano for devices without the synth engine — two strings a hair apart, the hammer's brightness fading first
      flt.frequency.setValueAtTime(cut(4600 * bright * envAmt), time); flt.frequency.setTargetAtTime(cut(1000 * bright), time + .004, .32) }
    else { [-27, -12, 0, 12, 27].forEach((d, k) => osc(W.saw[fr], d * (.45 + .55 * move), k === 2 ? .2 : .13)); flt.type = 'lowpass'; flt.Q.value = 1.2;   // STARBURST (2.5.1, replaces COMET): five saws fanned apart — the wide, bright stab of rave and big breakdowns. MOVE fans them wider.
      flt.frequency.setValueAtTime(cut(11000 * bright * envAmt), time); flt.frequency.exponentialRampToValueAtTime(cut(3800 * bright), time + .18) }
  }
  env();
  const end = off + E.r * 2.5;
  oscs.forEach(x => { x.start(time); x.stop(x.early || end) });
  oscs[0].onended = () => { try { amp.disconnect() } catch (e) {} };
  // voice limit: long pad tails can pile up at high complexity; past the limit the oldest note fades out in ~30 ms
  const now = ac.currentTime; this.voices = this.voices.filter(v => v.end > now);
  if (o.mono) this.voices.forEach(v => { if (v.eng !== eng0 || v.choked || Math.abs(v.start - time) < .003) return; v.choked = true; const at = Math.max(now, time), p = v.amp.gain, mf = .008 + .072 * Math.max(0, tail);   // MONO: the note before it stops as this one starts
    if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(at); else p.cancelScheduledValues(at); p.setTargetAtTime(0, at, mf / 3); v.oscs.forEach(x => { try { x.stop(at + mf * 2 + .05) } catch (e) {} }) });
  this.voices.push({amp, oscs, end, start: time, eng: eng0, hold: o.hold});   // (Build 77) hold: releaseHeld finds it
  while (this.voices.length > MAX_VOICES) { const v = this.voices.shift(), at = Math.max(now, v.start);
    const p = v.amp.gain; if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(at); else p.cancelScheduledValues(at);   // hold the level it has reached (cancelling alone would snap a note still fading in to silence: a click)
    p.setTargetAtTime(0, at, .01); v.oscs.forEach(x => { try { x.stop(at + .08) } catch (e) {} }) }
};

/* ── Zac's sound effects (intro + start), decoded once from js/sfx.js. Levels = his Cosmic Creatures dials exactly
   (dial → dB: -30 + v·0.42, plus his master 81 = +4.2 dB): they go through the same final limiter + soft clip. ── */
const SFX_DB = {erupt: -6.9, impact: -1.44, impact_boom: 13.68, click: -14.88, ko_chime: -14.88, prism_twinkle: -19.5, energy_loop: -14.5};   // the title's energy bed + shimmer: 8 dB under Cosmic Creatures' dials (Zac 12-15 "a bit too loud ... could come down quite a bit")   // Cosmic Creatures' own mixer dials (dial → dB as its sfx_mixer does, + the same 4.2 dB house offset as the rest)
Audio.prototype.loadSfx = function () {
  if (this.sfxLoading || !this.ac || !window.ARP_SFX) return this.sfxLoading;
  const ac = this.ac; this.sfx = {};
  const dec = b64 => { const bin = atob(b64), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return new Promise((ok, no) => ac.decodeAudioData(u.buffer, ok, no)) };
  this.sfxLoading = Promise.all(Object.keys(window.ARP_SFX).map(k => dec(window.ARP_SFX[k]).then(b => { this.sfx[k] = b }).catch(() => {})));
  return this.sfxLoading;
};
/* play one at an exact audio time; returns a handle that can be faded out */
Audio.prototype.playSfx = function (name, when) {
  const ac = this.ac, buf = this.sfx && this.sfx[name]; if (!ac || !buf) return null;
  const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buf; g.gain.value = Math.pow(10, (SFX_DB[name] || 0) / 20);
  const at = Math.max(ac.currentTime, when || 0); this.sfxOpen(at + buf.duration + 1); src.connect(g); g.connect(this.sfxBus || this.master); src.start(at);
  return {src, g};
};
/* (Build 76) the sound effects' limiter is in the path until `till` (audio time), then out of it again */
Audio.prototype.sfxOpen = function (till) { const h = this.sfxLimiter, ac = this.ac; if (!h) return; this.sfxTill = Math.max(this.sfxTill || 0, till); if (!this.sfxIn) { h.connect(this.dest); h.connect(this.analyser); this.sfxIn = 1 } if (till > 1e8) return;
  clearTimeout(this.sfxTm); const off = () => { if (ac !== this.ac) return; const left = this.sfxTill - ac.currentTime; if (left > .05 && ac.state === 'running') { this.sfxTm = setTimeout(off, left * 1000 + 100); return } if (left > .05) { this.sfxTm = setTimeout(off, 2000); return } try { h.disconnect() } catch (e) {} this.sfxIn = 0 }; this.sfxTm = setTimeout(off, Math.max(100, (this.sfxTill - ac.currentTime) * 1000 + 100)) };
/* THE INTRO, PRE-MIXED: the 81/81 sounds at their exact times and dials, through Cosmic Creatures' own chain — the -3 dB master
   trim, then a true look-ahead hard limiter (ceiling -0.5 dB, release 0.12 s, like Godot's AudioEffectHardLimiter) done sample
   by sample here. Nothing reaches a clipper, so the +13.7 dB sub boom stays whole. Played back as one finished buffer. */
Audio.prototype.renderIntro = function (cues, secs) {
  if (this.introBuf) return Promise.resolve(this.introBuf);
  const sr = this.ac.sampleRate, len = Math.ceil(sr * secs), oc = new OfflineAudioContext(2, len, sr), trim = Math.pow(10, -3 / 20);
  for (const [name, at] of cues) { const buf = this.sfx[name]; if (!buf) continue; const s = oc.createBufferSource(), g = oc.createGain();
    const v = Math.pow(10, (SFX_DB[name] || 0) / 20) * trim, end = at + buf.duration;
    s.buffer = buf; g.gain.value = v; s.connect(g); g.connect(oc.destination); s.start(at);
    g.gain.setValueAtTime(v, Math.max(at, end - .5)); g.gain.linearRampToValueAtTime(0, end - .01) }   // the suction and the impact end while still sounding: their last half second now fades instead of stopping dead
  return oc.startRendering().then(b => { hardLimit(b, -0.5, .005, .12); this.introBuf = b; return b });
};
function hardLimit(b, ceilDb, look, rel) {
  const sr = b.sampleRate, n = b.length, L = b.getChannelData(0), R = b.numberOfChannels > 1 ? b.getChannelData(1) : L, ceil = Math.pow(10, ceilDb / 20);
  const need = new Float32Array(n); for (let i = 0; i < n; i++) { const p = Math.max(Math.abs(L[i]), Math.abs(R[i])); need[i] = p > ceil ? ceil / p : 1 }
  const LA = Math.max(1, Math.round(look * sr)), tgt = new Float32Array(n), dq = new Int32Array(n); let h = 0, tl = 0;   // sliding minimum over the look-ahead
  for (let i = n - 1; i >= 0; i--) { while (tl > h && need[dq[tl - 1]] >= need[i]) tl--; dq[tl++] = i; while (dq[h] > i + LA) h++; tgt[i] = need[dq[h]] }
  const aA = 1 - Math.exp(-1 / (LA / 4)), aR = 1 - Math.exp(-1 / (rel * sr)); let gn = 1;
  for (let i = 0; i < n; i++) { const t = tgt[i]; gn += (t - gn) * (t < gn ? aA : aR); const k = Math.min(gn, need[i]); L[i] *= k; if (R !== L) R[i] *= k }
}
Audio.prototype.playBuffer = function (buf, when) { const ac = this.ac; if (!ac || !buf) return null; const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = buf; src.connect(g); g.connect(this.dest || ac.destination); g.connect(this.analyser); src.start(Math.max(ac.currentTime, when || 0)); return {src, g} };
/* THE TITLE'S OWN SOUND (Zac 12-16: "the same sounds as in the Cosmic Creatures 81 absorbed — prismatic shimmer and ambience"): its 81/81
   energy bed and its prismatic twinkle, at that game's own mixer dials. The bed plays its opening once and then loops from 4.0 s (the seam
   was built into the file); lingering twinkles sit 6 dB under the first, as there ("the lingering shimmers and energy can be mellow"). */
Audio.prototype.titleBed = function (when) { const ac = this.ac, buf = this.sfx && this.sfx.energy_loop; if (!ac || !buf) return null;
  const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buf; src.loop = true; src.loopStart = Math.min(4, buf.duration - .5); src.loopEnd = buf.duration;
  g.gain.value = Math.pow(10, SFX_DB.energy_loop / 20); src.connect(g); g.connect(this.dest || ac.destination); if (this.analyser) g.connect(this.analyser); src.start(Math.max(ac.currentTime, when || 0)); return {src, g} };
/* how long the shimmer takes to swell in: the first moment it reaches half its strength. The title starts the sound that much early, so the swell
   lands exactly as the orange sweep crosses the word (Zac 12-15: "the shimmering sound effects aren't quite matching up with the orange shimmer") */
Audio.prototype.twinkleOnset = function () { if (this._tOn != null) return this._tOn; const b = this.sfx && this.sfx.prism_twinkle; if (!b) return 0;
  const d = b.getChannelData(0), sr = b.sampleRate, win = Math.round(sr * .02), n = Math.min(d.length, sr * 2), env = [];
  for (let i = 0; i + win <= n; i += win) { let q = 0; for (let k = i; k < i + win; k++) q += d[k] * d[k]; env.push(Math.sqrt(q / win)) }
  const pk = Math.max(...env); let at = 0; for (let i = 0; i < env.length; i++) if (env[i] >= pk * .5) { at = i * .02; break }
  return this._tOn = at };
Audio.prototype.twinkle = function (when, linger) { const ac = this.ac, buf = this.sfx && this.sfx.prism_twinkle; if (!ac || !buf) return;
  const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buf; g.gain.value = Math.pow(10, (SFX_DB.prism_twinkle + (linger ? -6 : 0)) / 20);
  src.connect(g); g.connect(this.dest || ac.destination); if (this.analyser) g.connect(this.analyser); src.start(Math.max(ac.currentTime, when)) };
Audio.prototype.fadeSfx = function (h, secs) { if (!h || !this.ac) return; const t = this.ac.currentTime;
  h.g.gain.cancelScheduledValues(t); h.g.gain.setValueAtTime(h.g.gain.value, t); h.g.gain.linearRampToValueAtTime(0, t + (secs || .15)); try { h.src.stop(t + (secs || .15) + .05) } catch (e) {} };

/* loudness + spectrum for the visuals: rms 0..1, low / mid / high band energies 0..1 */
Audio.prototype.meter = function () {
  if (!this.analyser) return {rms: 0, low: 0, mid: 0, high: 0};
  this.analyser.getFloatTimeDomainData(this.abuf); let s = 0; for (const v of this.abuf) s += v * v;
  this.analyser.getByteFrequencyData(this.fbuf); const fb = this.fbuf, band = (a, b) => { let t = 0; for (let i = a; i < b; i++) t += fb[i]; return t / ((b - a) * 255) };
  return {rms: Math.min(1, Math.sqrt(s / this.abuf.length) * 3.2), low: band(1, 8), mid: band(8, 60), high: band(60, 260), wave: this.abuf};
};

A.audio = { metalReady, METAL_B, takesReady, TAKES, EVO_MV, ENGINES, RACKS, CHAIN, SLICE, ETIME, SPD, Audio, PLUS, KINDS, KIND, HDIAL, HSIDE, canHold, heldAsk, evoAt: evoAt78, fxK, fxToWet, fxToDial, pkRung, tapeWob, RPT_EDGES, RPT_LAD, GATE_EDGES, ECHO_EDGES, OCT_EDGES, ENV, shaped, dialSide, dialPos, dialVal, holdFor, shortEnv, DEF_SHAPE, TRIM, PHONE_BASS, FXP_DEF, FXP_MAX, SLICE, smpWave, loopExtra: () => LOOP_EXTRA };
A.audio.bfxHome = bfxHome; A.audio.bfxVol = bfxVol; A.audio.foldOld = foldOld; A.audio.foldNew = foldNew;   // (Build 78) WAVEFOLD's old curve inside the new (js/main.js, foldSettle; the worlds)
})(typeof window !== 'undefined' ? (window.ARP = window.ARP || {}) : (globalThis.ARP = globalThis.ARP || {}));
