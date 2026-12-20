// GUARD M2 (platform): one page load never mixes two releases. The repo's real sw.js on a loopback-only site (127.0.0.1) in one hidden muted Chrome;
// the site's files are altered IN MEMORY to play 'release 67, 68'. Prints one line starting `ok ` or `FAIL ` and exits 0 / 1. Run: node M2_sw_probe.mjs
// Read-only on the repo: files are read from it and (for "releases" 67+) altered IN MEMORY only. Nothing leaves this machine.
import { spawn } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path'; import net from 'node:net'; import http from 'node:http'; import crypto from 'node:crypto'; import zlib from 'node:zlib';
const ROOT = process.env.ARP_ROOT || decodeURIComponent(new URL('../../..', import.meta.url).pathname).replace(/\/$/, ''), OUT = (process.env.TMPDIR || '/tmp') + '/arpcade-sw-guard';
const CH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const freePort = () => new Promise((ok, no) => { const sv = net.createServer(); sv.on('error', no); sv.listen(0, '127.0.0.1', () => { const q = sv.address().port; sv.close(() => ok(q)) }) });
const TYPES = {html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', webmanifest: 'application/manifest+json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', md: 'text/markdown'};
// the "site": which release it serves, and how it misbehaves
const site = {rel: 66, slow: {}, status: 0, failOnce: {}, log: [], bytes: 0};
function body(rel, p) {
  let b = fs.readFileSync(p === 'sw.js' && process.env.SWFILE ? process.env.SWFILE : path.join(ROOT, p));
  if (rel !== 66) {
    if (p === 'sw.js') b = Buffer.from(b.toString().replace(/'arpcade-\d+'/, `'arpcade-${rel}'`));
    if (p === 'js/main.js') b = Buffer.from(b.toString().replace("VERSION = '66'", `VERSION = '${rel}'`) + `\n;window.__MAIN_REL=${rel};`);
    if (p === 'js/theory.js') b = Buffer.from(b.toString() + `\n;window.__THEORY_REL=${rel};`);
    if (p === 'index.html') b = Buffer.from(b.toString().replace('<title>', `<meta name="rel" content="${rel}"><title>`));
  }
  return b }
const sockets = new Set(); let server = null, PORT = 0;
function handler(req, res) {
  const u = new URL(req.url, 'http://x'); let p = decodeURIComponent(u.pathname).replace(/^\/+/, ''); if (p === '') p = 'index.html';
  const reloadish = /no-cache/.test(req.headers['cache-control'] || '') && !req.headers['if-none-match'];
  site.log.push(`${req.method} /${p}${u.search}${req.headers['service-worker'] ? ' [sw-script]' : ''}${reloadish ? ' [reload]' : ''}${req.headers['if-none-match'] ? ' [cond]' : ''}${req.headers.range ? ' [range]' : ''}`);
  const go = () => {
    if (site.status) { res.writeHead(site.status, {'Content-Type': 'text/html'}); res.end('<h1>down</h1>'); return }
    if (site.failOnce[p]) { site.failOnce[p]--; res.writeHead(404, {'Content-Type': 'text/html'}); res.end('nope'); return }
    const f = path.join(ROOT, p); if (!f.startsWith(ROOT) || p.startsWith('.git') || !fs.existsSync(f) || !fs.statSync(f).isFile()) { if (fs.existsSync(f + '.html')) { p = p + '.html' } else { res.writeHead(404, {'Content-Type': 'text/html'}); res.end('404'); return } }
    const b = body(site.rel, p), tag = '"' + crypto.createHash('md5').update(b).digest('hex') + '"';
    const head = {'Content-Type': TYPES[p.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'max-age=600', 'ETag': tag, 'Vary': 'Accept-Encoding'};   // like GitHub Pages
    if (req.headers['if-none-match'] === tag) { res.writeHead(304, head); res.end(); return }
    if (/gzip/.test(req.headers['accept-encoding'] || '') && /text|javascript|json|svg/.test(head['Content-Type'])) { head['Content-Encoding'] = 'gzip'; const z = zlib.gzipSync(b); site.bytes += z.length; res.writeHead(200, head); res.end(z); return }
    site.bytes += b.length; res.writeHead(200, head); res.end(b) };
  const d = site.slow[p]; if (d) setTimeout(go, d); else go() }
const up = () => new Promise(ok => { server = http.createServer(handler); server.on('connection', s => { sockets.add(s); s.on('close', () => sockets.delete(s)) }); server.listen(PORT, '127.0.0.1', ok) });
const down = () => new Promise(ok => { for (const s of sockets) s.destroy(); server.close(() => ok()) });
PORT = await freePort(); await up();
const BASE = `http://localhost:${PORT}/`;
// the browser
const dbg = await freePort(), prof = OUT + '/.prof'; fs.rmSync(prof, {recursive: true, force: true}); fs.mkdirSync(OUT, {recursive: true});
const ch = spawn(CH, ['--headless=new', '--mute-audio', '--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${dbg}`, `--user-data-dir=${prof}`, '--window-size=600,1000', '--hide-scrollbars', 'about:blank'], {stdio: 'ignore'});
const kill = () => { try { ch.kill('SIGKILL') } catch {} }; process.on('exit', kill); for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(sig, () => { kill(); process.exit(130) });
setTimeout(() => { console.log('TIMEOUT'); kill(); process.exit(2) }, 108000);
let tabs; for (let i = 0; i < 150; i++) { try { tabs = await (await fetch(`http://127.0.0.1:${dbg}/json`)).json(); if (tabs && tabs.some(t => t.type === 'page')) break } catch {} await sleep(200) }
const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl); await new Promise(r => ws.onopen = r);
let id = 0; const pend = new Map(); let errs = [];
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) { pend.get(m.id)(m); pend.delete(m.id) }
  if (m.method === 'Runtime.exceptionThrown') errs.push('EXC ' + (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(0, 200));
  if (m.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(m.params.type)) errs.push(m.params.type + ' ' + m.params.args.map(a => a.value ?? a.description).join(' ').slice(0, 200));
  if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errs.push('error ' + (m.params.entry.text + ' ' + (m.params.entry.url || '')).slice(0, 200)) };
const cmd = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({id: i, method, params})) });
await cmd('Runtime.enable'); await cmd('Page.enable'); await cmd('Log.enable');
await cmd('Page.addScriptToEvaluateOnNewDocument', {source: 'Object.defineProperty(navigator, "getGamepads", {configurable: true, writable: true, value: () => []});'});
await cmd('Emulation.setDeviceMetricsOverride', {width: 600, height: 1000, deviceScaleFactor: 1, mobile: false});
const ev = async x => { const r = await cmd('Runtime.evaluate', {expression: x, returnByValue: true, awaitPromise: true}); return r.result?.result?.value ?? ('!' + (r.result?.exceptionDetails?.exception?.description || r.result?.exceptionDetails?.text || 'undefined')) };
const nav = async (u, ms = 2500) => { await cmd('Page.navigate', {url: u}); await sleep(ms) };
const STATE = `(async()=>{const ks=await caches.keys(),o={};for(const k of ks)o[k]=(await (await caches.open(k)).keys()).length;const reg=await navigator.serviceWorker.getRegistration();
  return JSON.stringify({page:{html:(document.querySelector('meta[name=rel]')||{}).content||'66',theory:window.__THEORY_REL||66,main:window.__MAIN_REL||66,game:!!(window.ARP&&ARP.game),screen:window.ARP&&ARP.game&&ARP.game.S.screen},controlled:!!navigator.serviceWorker.controller,sw:reg&&{active:!!reg.active,waiting:!!reg.waiting,installing:!!reg.installing},caches:o})})()`;
const say = (t, v) => { if (process.env.VERBOSE) console.log(t + ' → ' + v); errs = [] };

const pageReqs = () => { const l = site.log.map(x => x.replace('GET /', '').replace(/\?skipintro/, '')); site.log = []; const pg = l.filter(x => !/\[reload\]|\[sw-script\]/.test(x) && x !== 'sw.js [cond]' && x !== 'sw.js'), wk = l.filter(x => /\[reload\]/.test(x)), ask = l.filter(x => x === 'sw.js [cond]' || x === 'sw.js'); return `page asked for ${pg.filter(x => /^js\//.test(x)).length} scripts (${pg.length} files); the new worker's own install: ${l.filter(x => /^(?!sw\.js).*\[(reload|cond)\]/.test(x)).length - pg.filter(x => /\[cond\]/.test(x)).length} ; sw.js asks by a worker: ${ask.length}` };
const swEval = async expr => { try { const ts = await (await fetch(`http://127.0.0.1:${dbg}/json`)).json(); const t = ts.filter(x => x.type === 'service_worker').pop(); if (!t) return 'no worker target';
  const w = new WebSocket(t.webSocketDebuggerUrl); await new Promise(r => w.onopen = r); const v = await new Promise(r => { w.onmessage = e => { const m = JSON.parse(e.data); if (m.id === 1) r(m.result?.result?.value ?? JSON.stringify(m.result)) }; w.send(JSON.stringify({id: 1, method: 'Runtime.evaluate', params: {expression: expr, returnByValue: true, awaitPromise: true}})) }); w.close(); return v } catch (e) { return 'ERR ' + e } };
const HOW = `JSON.stringify(performance.getEntriesByType('resource').filter(e=>/js\\/(main|theory)\\.js/.test(e.name)).map(e=>e.name.split('/').pop()+':'+(e.workerStart>0?'via worker':'from memory')))`;

const bad = [], want = async (name, rel) => { const s = JSON.parse(await ev(STATE)), p = s.page; say(name, JSON.stringify(s)); if (!(p.game && +p.html === rel && p.theory === rel && p.main === rel)) bad.push(name + ': page ' + p.html + ' / theory.js ' + p.theory + ' / main.js ' + p.main + ', wanted ' + rel + ' throughout') };
await nav(BASE + 'index.html?skipintro', 4500); await want('first visit', 66);
await nav(BASE + 'index.html?skipintro', 3500); await want('second visit (through the worker)', 66);
site.rel = 67; await cmd('Page.reload', {ignoreCache: false}); await sleep(6000); await want('release 67, the reload button', 67);
await sleep(1500); site.rel = 68; await nav(BASE + 'index.html?skipintro', 6000); await want('release 68, the same tab opens the page again', 68);
site.rel = 69; site.slow = {'js/main.js': 4500}; await nav(BASE + 'index.html?skipintro', 9500); await want('release 69 with one file slower than 3 s', 69); site.slow = {};
await sleep(2500); await down(); await nav(BASE + '?nova', 3000); await want('no connection', 69);
await up(); await sleep(11000); site.rel = 70; await nav(BASE + 'index.html?skipintro', 6000); await want('online again with release 70', 70);
console.log(bad.length ? 'FAIL sw.js mixed two releases in one page load — ' + bad.join(' · ') : 'ok sw.js: one release per page load (first visit, reload after a release, re-open after a release, a slow file, no connection, back online)');
await down(); kill(); process.exit(bad.length ? 1 : 0);
