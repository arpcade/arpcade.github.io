(async () => { const G = ARP.game, S = G.S, bad = [], sr = 48000;
  /* (Build 80, Zac 12-26: "I just changed dynamics while listening to a beat … it totally crashed the game") EVERY VOICE IS THE SAME KIND OF OBJECT. With DYNAMICS on, a voice gained one field
     half-way through being made; to the audio thread that was a new kind of thing, so it dropped its fast code and ran the slow one, up to 15 times the work for a moment, and the handheld fell behind.
     Every note, whatever it carries, must make a voice (and oscillators, noises and a note) with the same fields in the same order; and the warm-up must run live, leave nothing behind, and change no noise number */
  const make = () => { let C = null, f = 0; const scope = {sampleRate: sr, registerProcessor: (n, k) => { if (n === 'arp-synth') C = k }, AudioWorkletProcessor: class { constructor() { this.port = {onmessage: null, postMessage() {}} } }};
    new Function('sampleRate', 'registerProcessor', 'AudioWorkletProcessor', 'T', ARP.SYNTH_SRC.replace(/\bcurrentFrame\b/g, 'T.f').replace(/\bcurrentTime\b/g, 'T.t'))(scope.sampleRate, scope.registerProcessor, scope.AudioWorkletProcessor, make.T = {f: 0, t: 0}); return {C, T: make.T} };
  const base = {t: .01, off: .05, f: 220.5, vel: .8, midi: 57, lid: -1, lv: .3, sh: [5, 5, 5, 5, 5, 5, 5], pan: .1, mf: .008, bt: 0, gf: 0, gs: 0, tie: 0, rnd: .3, bx: 0, bl: 16, pb: .3, cut: null, mono: false, strike: false};
  const kinds = [{}, {hd: .6, va: .9}, {hd: -.6, va: .5}, {hd: 0, va: .8}, {under: true}, {under: true, hd: .4, va: .8}, {mono: true, msw: 1}, {hold: 3}], forms = {voice: new Set(), osc: new Set(), noise: new Set(), note: new Set()}, keys = o => Object.keys(o).join(' ');
  const {C, T} = make(); let n = 0;
  for (const eng of [0, 1, 2]) for (let snd = 0; snd < 13; snd++) for (const k of kinds) { const m = new C({processorOptions: {offline: true, events: [Object.assign({eng, snd, E: {a: .004, d: .2, s: .5, r: .05, b: 0}}, base, k)]}});
    for (let b = 0; b < 12; b++) { T.f = b * 128; T.t = T.f / sr; m.process([], [[new Float32Array(128), new Float32Array(128)]], {}); for (const v of m.v) { n++; forms.voice.add(keys(v)); forms.note.add(keys(v.ev)); v.osc.forEach(o => forms.osc.add(keys(o))); v.noise.forEach(o => forms.noise.add(keys(o))) } } }
  if (n < 1000) bad.push('only ' + n + ' voices looked at');
  for (const k in forms) if (forms[k].size !== 1) { const [a, b] = [...forms[k]].map(x => x.split(' ')); bad.push(k + ': ' + forms[k].size + ' forms, e.g. ' + (b || []).filter(x => !a.includes(x)).concat(a.filter(x => !(b || []).includes(x))).join(' ')) }
  // the warm-up: a live engine renders the first note exactly as one that was never warmed up
  const play = live => { const {C, T} = make(), ev = Object.assign({eng: 1, snd: 9, E: {a: .004, d: .2, s: .5, r: .05, b: 0}}, base, {hd: .6, va: .9}), m = new C({processorOptions: {offline: !live, events: live ? [] : [ev]}}); if (live) m.port.onmessage({data: ev}); if (m.v.length) bad.push('the warm-up left a voice playing');
    const out = []; for (let b = 0; b < 24; b++) { T.f = b * 128; T.t = T.f / sr; const l = new Float32Array(128), r = new Float32Array(128); m.process([], [[l, r]], {}); out.push(...l) } return out };
  const a = play(true), b = play(false); let d = 0, e = 0; a.forEach((v, i) => { d = Math.max(d, Math.abs(v - b[i])); e = Math.max(e, Math.abs(b[i])) }); if (!(e > .001) || d > 1e-9) bad.push('live and offline differ by ' + d + ' (peak ' + e + ')');
  return bad.length ? 'FAIL ' + bad.join(' | ') : 'PASS ' + n + ' voices, one form' })()
