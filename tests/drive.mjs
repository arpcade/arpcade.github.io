// Headless, muted Chrome driver: loads the game, runs a script of key presses, screenshots, reports console errors.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import net from 'node:net';
const CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const [,, url, outDir, w = '600', h = '1000', planFile] = process.argv;
fs.mkdirSync(outDir, {recursive: true});
const prof = path.join(outDir, '.prof'); const port = await new Promise((ok, no) => { const sv = net.createServer(); sv.on('error', no); sv.listen(0, '127.0.0.1', () => { const q = sv.address().port; sv.close(() => ok(q)) }) });   // a port the system says is free (a random one once landed on a stray Chrome's: LOCK IN 51)
fs.rmSync(prof, {recursive: true, force: true});   // every run is a first visit: nothing saved, cached or installed by an earlier run can help it pass
const ch = spawn(CH, ['--headless=new', '--mute-audio', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${port}`, `--user-data-dir=${prof}`, `--window-size=${w},${h}`, '--hide-scrollbars', 'about:blank'], {stdio: 'ignore'});
const kill = () => { try { ch.kill('SIGKILL') } catch {} }; process.on('exit', kill); setTimeout(() => { console.log('TIMEOUT'); process.exit(2) }, +(process.env.DRIVE_TIMEOUT || 120000));
// the hidden browser never outlives its driver: a driver that is stopped (Ctrl-C, a timeout in whatever ran it, a closed terminal) takes it along
for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { kill(); process.exit(130) });
process.on('uncaughtException', e => { console.log('EXC driver ' + (e && e.stack || e)); kill(); process.exit(3) }); process.on('unhandledRejection', e => { console.log('EXC driver ' + (e && e.stack || e)); kill(); process.exit(3) });
const sleep = ms => new Promise(r => setTimeout(r, ms));
let tabs; for (let i = 0; i < 150; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${port}/json`)).json(); if (tabs && tabs.some(t => t.type === 'page')) break } catch {} await sleep(200) }   // (up to 30 s: a busy Mac can take more than 10 to start the hidden browser)
if (!tabs || !tabs.some(t => t.type === 'page')) { console.log('EXC driver: the hidden browser did not start'); kill(); process.exit(3) }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(), errs = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) }
  if (m.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text));
  if (m.method === 'Inspector.targetCrashed') { console.log('EXC driver: the tab crashed'); kill(); process.exit(3) }   // (Build 67 audit) a crash is said at once, not left to the timeout
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning', 'assert'].includes(m.params.type)) errs.push(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' '));   // (Build 67 audit) a failed console.assert counts too
  // what the browser itself reports — a script or picture that failed to load, a blocked request — is an error too (it never reaches the page's console)
  // (one exception: a page opened from a file may not read its own web-app manifest — the browser's rule for local files, nothing the site ever sees)
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error' && !(url.startsWith('file:') && /manifest\.webmanifest/.test(m.params.entry.text + (m.params.entry.url || '')))) errs.push('error ' + m.params.entry.text + ' ' + (m.params.entry.url || '')) };
ws.onclose = () => { console.log('EXC the browser closed under the check'); process.exit(2) };
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({id: i, method, params})) });
await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Log.enable'); await cmd('Inspector.enable');
// real controllers paired to this Mac must never reach a test (and tests never fight the person holding them): hide them
await cmd('Page.addScriptToEvaluateOnNewDocument', {source: 'Object.defineProperty(navigator, "getGamepads", {configurable: true, writable: true, value: () => []});'});
const plan = JSON.parse(fs.readFileSync(planFile, 'utf8'));
/* a plan that starts with {"phone": true} runs as a phone: touch screen, phone size and pixel density (body.phone layout). (Build 67 audit) Set BEFORE
   the page loads, so the plan's first visit is the phone's first visit: it used to load as a computer, then load again with what that visit had stored. */
const phone = !!(plan[0] && plan[0].phone);
/* (Build 69) a plan that starts with {"owner": true} runs as the owner's build: the page is told before it loads, as the apps' shells and the staged preview tell it */
if (plan[0] && plan[0].owner) await cmd('Page.addScriptToEvaluateOnNewDocument', {source: 'window.ARP_OWNER = true;'});
/* (Build 86) FULL_MENUS=1: PATTERN and DIRECTION whole, for the checks of what is tucked away on the two pages (the hidden directions, VARIATION, the five cards behind MORE) */
if (process.env.FULL_MENUS === '1') await cmd('Page.addScriptToEvaluateOnNewDocument', {source: 'window.ARP_FULL_MENUS = true;'});
/* (Build 86) RATE and TEST are retired from every copy: {"owner": true, "rate": true} brings the tools back for a check of the tools themselves */
if (plan[0] && plan[0].owner && plan[0].rate) await cmd('Page.addScriptToEvaluateOnNewDocument', {source: 'window.ARP_RATE = true;'});
await cmd('Emulation.setDeviceMetricsOverride', {width: +w, height: +h, deviceScaleFactor: phone ? 2 : 1, mobile: phone});
if (phone) await cmd('Emulation.setTouchEmulationEnabled', {enabled: true, maxTouchPoints: 5});
await cmd('Page.navigate', {url}); await sleep(phone ? 1500 : 800);
const KEY = {up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', select: ' ', start: 's', l: '0', r: '-', l2: '9', r2: '=', home: 'r', a: '8', b: '7', x: '6', y: '5', f: 'f'};   // (Build 88 audit) the keys the game reads today: 8 7 6 5 the diamond, 0 - 9 = the shoulders, R is HOME, S is START (Enter is A inside a menu); a button's name wins over a key's letter (r is RB, home is HOME)
const codeOf = key => key === ' ' ? 'Space' : /^[0-9]$/.test(key) ? 'Digit' + key : key === '-' ? 'Minus' : key === '=' ? 'Equal' : key.length === 1 ? 'Key' + key.toUpperCase() : key;   // (Build 67 audit) the key's real place on the keyboard, as a keyboard reports it
const key = async (type, k) => { const key = KEY[k] || k; await cmd('Input.dispatchKeyEvent', {type, key, code: codeOf(key), text: type === 'keyDown' && key.length === 1 ? key : undefined}) };
for (const st of plan) {
  if (st.offline !== undefined) { await cmd('Network.enable'); await cmd('Network.emulateNetworkConditions', {offline: st.offline, latency: 0, downloadThroughput: -1, uploadThroughput: -1}) }
  if (st.reload) { await cmd('Page.reload', {ignoreCache: false}); await sleep(1500); await cmd('HeapProfiler.collectGarbage') }   // (Build 78: the page left behind gives its renders' memory back now, not when the tab next tidies up)
  if (st.click) { const r = await cmd('Runtime.evaluate', {expression: `(()=>{const b=document.querySelector(${JSON.stringify(st.click)}).getBoundingClientRect();return [b.left+b.width/2,b.top+b.height/2]})()`, returnByValue: true});
    const [x, y] = r.result.result.value; await cmd('Input.dispatchMouseEvent', {type: 'mousePressed', x, y, button: 'left', clickCount: 1}); await sleep(st.hold_ms || 80); await cmd('Input.dispatchMouseEvent', {type: 'mouseReleased', x, y, button: 'left', clickCount: 1}) }
  /* a real finger: {touch: "<selector>"} taps the middle of an element; {touch: "#hi", gx, gy} taps that point of the 320x240 game screen */
  if (st.touch) { const r = await cmd('Runtime.evaluate', {expression: `(()=>{const b=document.querySelector(${JSON.stringify(st.touch)}).getBoundingClientRect();const gx=${st.gx ?? 'null'},gy=${st.gy ?? 'null'};return gx==null?[b.left+b.width/2,b.top+b.height/2]:[b.left+gx/320*b.width,b.top+gy/240*b.height]})()`, returnByValue: true});
    const [x, y] = r.result.result.value, pt = [{x, y, id: 1}]; await cmd('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: pt}); await sleep(st.hold_ms || 70); await cmd('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}) }
  /* a finger dragged over an element: {swipe: "<selector>", dy: -300} (negative = the finger moves up, the content scrolls down) */
  if (st.swipe) { const r = await cmd('Runtime.evaluate', {expression: `(()=>{const b=document.querySelector(${JSON.stringify(st.swipe)}).getBoundingClientRect();return [b.left+b.width/2,b.top+b.height*.6]})()`, returnByValue: true});
    const [x, y0] = r.result.result.value, n = 12; await cmd('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: [{x, y: y0, id: 1}]});
    for (let i = 1; i <= n; i++) { await cmd('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: [{x, y: y0 + (st.dy || -200) * i / n, id: 1}]}); await sleep(16) }
    await cmd('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await sleep(300) }
  if (st.cpu) await cmd('Emulation.setCPUThrottlingRate', {rate: st.cpu});
  if (st.wait) await sleep(st.wait);
  if (st.tap) { await key('keyDown', st.tap); await sleep(60); await key('keyUp', st.tap) }
  if (st.hold) await key('keyDown', st.hold);
  if (st.release) await key('keyUp', st.release);
  /* (Build 67 audit) a step that throws — at once or inside its async body — or that the browser could not run is printed as EXC with its reason,
     a check or a set-up step alike: no gate passes over it */
  if (st.eval) { const r = await cmd('Runtime.evaluate', {expression: st.eval, returnByValue: true, awaitPromise: true}), x = r.result?.exceptionDetails;
    console.log('eval', st.eval.slice(0, 50).replace(/\s+/g, ' ').replace(/FAIL|EXC|TIMEOUT|Uncaught/g, m => m.toLowerCase()).replace(/"ok /g, "'ok "), '→', r.error ? 'EXC driver: ' + r.error.message : x ? 'EXC ' + JSON.stringify(String(x.exception?.description ?? x.exception?.value ?? x.text).slice(0, 600)) : JSON.stringify(r.result?.result?.value)) }
  if (st.shot) { const r = await cmd('Page.captureScreenshot', {format: 'png'}); fs.writeFileSync(path.join(outDir, st.shot + '.png'), Buffer.from(r.result.data, 'base64')); console.log('shot', st.shot) }
}
await sleep(250);   // (Build 67 audit) an error raised by the last step is still heard
console.log(errs.length ? errs.join('\n') : 'no console errors'); process.exit(0);
