// THE AUDIT GATE (Build 67): every guard written in the Build 67 capstone audit, run against the game. Each guard is one expression that answers
// 'ok …' when its fix holds and 'FAIL …' when it does not. One fresh hidden browser per area, one at a time; a few guards need their own page
// (a fresh launch without ?skipintro, a reload, a phone-sized screen). Prints one line per area, then `audit ok` — or `audit FAIL` and exit 1.
//   node tests/audit.mjs [area]     (area: theory copy state controls sequencer audiograph synth arcade worlds pages platform)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '..'), A = path.join(HERE, 'audit'), OUT = path.join(process.env.TMPDIR || os.tmpdir(), 'arpcade-audit');
fs.mkdirSync(OUT, {recursive: true});
const PAGE = 'file://' + ROOT + '/index.html';
// the game's own log must hold no ERROR — except in the areas whose guards make a step throw on purpose (the scheduler's and the rebuild's catches)
const LOG = "(()=>{const e=ARP.logText().split('\\n').filter(l=>/ ERROR/.test(l));return (e.length?'FAIL '+e.slice(0,3).join(' // ').slice(0,500):'ok')+' the game log holds no ERROR'})()";
const NOLOG = new Set(['sequencer', 'audiograph']);
const js = (d, only) => fs.readdirSync(path.join(A, d)).filter(f => f.endsWith('.js') && (!only || only(f))).sort();
const evs = (d, files) => files.map(f => ({eval: fs.readFileSync(path.join(A, d, f), 'utf8')}));
const plan = (d, f) => JSON.parse(fs.readFileSync(path.join(A, d, f), 'utf8'));
const runs = [], add = (name, url, w, h, steps) => runs.push({name, url, w, h, steps});
const OWNONLY = new Set(['SAME75.js']);   // (Build 75) A SAVE is only ever offered in the owner's build
const std = (d, last) => { let f = js(d, x => !OWNONLY.has(x)); if (last) f = f.filter(x => x !== last).concat([last]); add(d, PAGE + '?skipintro', 600, 1000, [{wait: 900}, ...evs(d, f), ...(NOLOG.has(d) ? [] : [{eval: LOG}])]) };
for (const d of ['theory', 'copy', 'state', 'controls', 'sequencer', 'audiograph', 'synth']) std(d);
// (Build 69) the guards of the owner's tools run a second time in the owner's build (the flag set before the page loads, as his apps and the staged preview do)
const OWN = {state: ['L1.js', 'L2.js', 'L6.js', 'L9.js', 'S2.js', 'SAME75.js'], controls: ['L7.js', 'M5.js', 'M8.js']};
for (const d in OWN) add(d + '-owner', PAGE + '?skipintro', 600, 1000, [{owner: true}, {wait: 900}, ...evs(d, OWN[d]), {eval: LOG}]);
std('arcade', 'L4.js');   // L4 marks an app controller as connected for the rest of its page: last
add('worlds', PAGE + '?skipintro', 600, 1000, [{wait: 900}, ...evs('worlds', ['4c.js']), ...evs('worlds', js('worlds', f => !/^4/.test(f))), {eval: LOG}]);   // 4c on the title, first
add('worlds-4a', PAGE, 600, 1000, [{wait: 400}, ...evs('worlds', ['4a.js'])]);   // a fresh launch, before any press
add('worlds-4b', PAGE, 600, 1000, [{wait: 400}, ...evs('worlds', ['4b.js'])]);
for (const p of fs.readdirSync(path.join(A, 'state')).filter(f => f.endsWith('.reload.json')).sort()) add('state-' + p.split('.')[0], PAGE + '?skipintro', 600, 1000, plan('state', p));
add('arcade-L7', PAGE + '?skipintro', 600, 1000, plan('arcade', 'L7_H1.plan.json'));
add('state-M4b-owner', PAGE + '?skipintro', 600, 1000, [{owner: true}, ...plan('state', 'M4b.reload.json')]);   // (Build 69) damaged ratings, and rating them, in the owner's build
add('pages', PAGE + '?skipintro', 600, 1000, plan('pages', 'all.json'));
add('pages-phone', PAGE + '?skipintro', 390, 844, plan('pages', 'all.phone.json'));
add('platform', PAGE + '?skipintro', 600, 1000, plan('platform', 'plan_all.json'));
const only = process.argv[2], sel = only ? runs.filter(r => r.name === only || r.name.startsWith(only + '-')) : runs;
if (!sel.length) { console.log('no such area: ' + only); process.exit(1) }
let bad = 0, total = 0;
for (const r of sel) {
  const pf = path.join(OUT, 'plan-' + r.name + '.json'); fs.writeFileSync(pf, JSON.stringify(r.steps));
  // a check is a step that can answer both ok and FAIL; set-up steps answer anything
  const want = r.steps.filter(s => s.eval && /FAIL/.test(s.eval) && /\bok\b/.test(s.eval)).length;
  const res = spawnSync('node', [path.join(HERE, 'drive.mjs'), r.url, path.join(OUT, r.name), String(r.w), String(r.h), pf], {encoding: 'utf8', env: {...process.env, DRIVE_TIMEOUT: '600000'}, maxBuffer: 1 << 26});
  const out = res.stdout || '', got = (out.match(/→ "ok /g) || []).length, fails = out.split('\n').filter(l => /FAIL|EXC|TIMEOUT|Uncaught/.test(l));
  const clean = /^no console errors/m.test(out), pass = clean && want > 0 && got >= want && !fails.length;   // (a reload plan's set-up steps may answer ok too)
  fs.writeFileSync(path.join(OUT, r.name + '.log'), out); total += got;
  console.log((pass ? '  ok  ' : '  FAIL ') + 'audit ' + r.name + ' (' + got + ' of ' + want + ' ok)' + (pass ? '' : ' — log: ' + path.join(OUT, r.name + '.log')));
  if (!pass) { bad++; for (const l of fails.slice(0, 6)) console.log('        ' + l.slice(0, 600)); if (!clean) console.log('        ' + out.trim().split('\n').slice(-2).join(' / ').slice(0, 600)) }
}
// the platform guards that need no page of the game: the staging script, the Android shell, the offline worker on a local server, (Build 77) the private pack by its content
for (const [name, cmd, args] of [['platform-static', 'zsh', [path.join(A, 'platform', 'static.sh'), ROOT]], ['platform-sw', 'node', [path.join(A, 'platform', 'M2_sw_probe.mjs')]], ['platform-pack', 'node', [path.join(A, 'platform', 'B77-pack-content.mjs')]]]) {
  if (only && !name.startsWith(only)) continue;
  const res = spawnSync(cmd, args, {encoding: 'utf8', env: {...process.env, ARP_ROOT: ROOT}, maxBuffer: 1 << 26, timeout: 300000}), out = (res.stdout || '') + (res.stderr || '');
  const oks = out.split('\n').filter(l => /^ok /.test(l)).length, fl = out.split('\n').filter(l => /^FAIL/.test(l)), pass = res.status === 0 && oks > 0 && !fl.length;
  fs.writeFileSync(path.join(OUT, name + '.log'), out); total += oks;
  console.log((pass ? '  ok  ' : '  FAIL ') + 'audit ' + name + ' (' + oks + ' ok)'); if (!pass) { bad++; for (const l of (fl.length ? fl : out.trim().split('\n').slice(-4))) console.log('        ' + l.slice(0, 600)) }
}
console.log(bad ? 'audit FAIL (' + bad + ' areas)' : 'audit ok (' + total + ' checks)'); process.exit(bad ? 1 : 0);
