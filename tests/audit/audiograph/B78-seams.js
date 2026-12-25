(() => { try { /* (Build 78, Zac 12-25: "each seam cross-fades the old piece into the new, so the tick goes") REVERSE, HALF TIME, GLITCH and BACKWARD held over a long pure sound made a soft tick
     where one piece handed over to the next: a piece still sounding at the seam stopped where it stood and its last difference died away over three thousandths of a second. The processors' own
     code run in the page over a 220 Hz tone at 120: the sharpest bend in what comes out (its second difference), against the tone's own. BACKWARD's pieces change length with the stick */
  const SR = 48000, st = {f: 0}, reg = {}, sb = {sampleRate: SR, registerProcessor: (n, c) => { reg[n] = c }, AudioWorkletProcessor: class { constructor() { this.port = {postMessage() {}, onmessage: null} } }, get currentFrame() { return st.f }, get currentTime() { return st.f / SR }};
  new Function('sb', 'with (sb) { ' + ARP.FX_SRC + ' }')(sb);
  const n = 8 * SR, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = .25 * Math.sin(2 * Math.PI * 220 * i / SR);
  const kink = y => { let w = 0; for (let i = 2 * SR; i < y.length; i++) w = Math.max(w, Math.abs(y[i] - 2 * y[i - 1] + y[i - 2])); return 20 * Math.log10(w + 1e-12) };
  const run = (name, fn) => { const C = reg[name], p = new C({processorOptions: {}}), P = {}; for (const d of C.parameterDescriptors) P[d.name] = new Float32Array([d.defaultValue]); const pos = P.pos = new Float32Array(128), L = new Float32Array(n), R = new Float32Array(128); st.f = 0;
    for (let b = 0; b < n / 128; b++) { const t = b * 128 / SR, v = fn(t); for (const k in v) P[k][0] = v[k]; for (let i = 0; i < 128; i++) pos[i] = ((b * 128 + i) / SR * 2) % 64; p.process([[x.subarray(b * 128, b * 128 + 128), x.subarray(b * 128, b * 128 + 128)]], [[L.subarray(b * 128, b * 128 + 128), R]], P); st.f += 128 } return L };
  const k0 = kink(x), bad = [], rep = ['the tone ' + k0.toFixed(0) + ' dB'];
  for (const [nm, name, fn, top] of [['REVERSE', 'arp-stt', () => ({a0: 1}), 8], ['REVERSE, stick down', 'arp-stt', () => ({a0: 1, c0: -1}), 8], ['HALF TIME', 'arp-stt', () => ({a1: 1}), 8], ['HALF TIME, stick down', 'arp-stt', () => ({a1: 1, c1: -1}), 8], ['GLITCH', 'arp-stt', () => ({a2: 1}), 22],
    ['BACKWARD, the stick down and back', 'arp-dly', t => ({a1: 1, beat: .5, fb: .3, c1: t > 3.33 && t < 5.41 ? -1 : 0}), 8]]) { const v = kink(run(name, fn)); rep.push(nm + ' ' + v.toFixed(0)); if (v > k0 + top) bad.push(nm + ': a bend of ' + v.toFixed(1) + ' dB at a seam, the tone alone ' + k0.toFixed(1)) }
  return (bad.length ? 'FAIL ' : 'ok ') + 'B78 every seam of a cut is a cross-fade: ' + rep.join(' · ') + (bad.length ? ' — ' + bad.join(' · ') : '')
} catch (e) { return 'FAIL B78 seams threw: ' + String(e && e.message || e).slice(0, 160) } })()
