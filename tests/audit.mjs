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
const std = (d, last) => { let f = js(d, x => !OWNONLY.has(x) && !x.endsWith('.plain.js')); if (last) f = f.filter(x => x !== last).concat([last]); add(d, PAGE + '?skipintro', 600, 1000, [{wait: 900}, ...evs(d, f), ...(NOLOG.has(d) ? [] : [{eval: LOG}])]) };
for (const d of ['theory', 'copy', 'state', 'controls', 'audiograph', 'synth']) std(d);
// (Build 82) the sequencer's ninety guards outgrew one run's ten minutes: two runs, the Build 77-81 guards and the older ones with the long phrase counts
{ const f = js('sequencer'), n = x => /^B\d+-/.test(x); for (const [name, l] of [['sequencer', f.filter(n)], ['sequencer-long', f.filter(x => !n(x))]]) add(name, PAGE + '?skipintro', 600, 1000, [{wait: 900}, ...evs('sequencer', l)]) }
// (Build 69) the guards of the owner's tools run a second time in the owner's build (the flag set before the page loads, as his apps and the staged preview do)
const OWN = {state: ['L1.js', 'L2.js', 'L6.js', 'L9.js', 'S2.js', 'SAME75.js'], controls: ['L7.js', 'M5.js', 'M8.js']};
for (const d in OWN) OWN[d].push(...js(d, f => /^B\d+-OWN-/.test(f)));   // (Build 77) a guard named B<build>-OWN-… is about the owner's tools: it joins this pass by its name (in the public pass it answers that it is the owner's)
for (const d in OWN) add(d + '-owner', PAGE + '?skipintro', 600, 1000, [{owner: true, rate: true}, {wait: 900}, ...evs(d, OWN[d]), {eval: LOG}]);
std('arcade', 'L4.js');   // L4 marks an app controller as connected for the rest of its page: last
add('worlds', PAGE + '?skipintro', 600, 1000, [{wait: 900}, ...evs('worlds', ['4c.js']), ...evs('worlds', js('worlds', f => !/^4/.test(f))), {eval: LOG}]);   // 4c on the title, first
add('worlds-4a', PAGE, 600, 1000, [{wait: 400}, ...evs('worlds', ['4a.js'])]);   // a fresh launch, before any press
add('worlds-4b', PAGE, 600, 1000, [{wait: 400}, ...evs('worlds', ['4b.js'])]);
for (const p of fs.readdirSync(path.join(A, 'state')).filter(f => f.endsWith('.reload.json')).sort()) add('state-' + p.split('.')[0], PAGE + '?skipintro', 600, 1000, plan('state', p));
add('arcade-L7', PAGE + '?skipintro', 600, 1000, plan('arcade', 'L7_H1.plan.json'));
add('state-M4b-owner', PAGE + '?skipintro', 600, 1000, [{owner: true, rate: true}, ...plan('state', 'M4b.reload.json')]);   // (Build 69) damaged ratings, and rating them, in the owner's build
for (const own of [true, false]) add('state-B86' + (own ? '-owner' : ''), PAGE + '?skipintro', 600, 1000, [...(own ? [{owner: true}] : []), {wait: 900}, ...evs('state', ['B86-lists.plain.js', 'B86-nine.plain.js', 'B86-heard.plain.js', 'B86-dropouts.plain.js']), {eval: LOG}]);   // (Build 86) the lists as they really are, strongest first, without the retired tools: the owner's copy and a player's
add('pages', PAGE + '?skipintro', 600, 1000, plan('pages', 'all.json'));
add('pages-phone', PAGE + '?skipintro', 390, 844, plan('pages', 'all.phone.json'));
add('platform', PAGE + '?skipintro', 600, 1000, plan('platform', 'plan_all.json'));
// (Build 77) THE FLOOR: the least each run must hold (the counts of Build 76; of Build 77 for the three platform runs that need no page). A run's checks used to be
// counted from whatever files were present, so an area whose guards were moved, renamed or lost passed on the log check alone, and a run whose plan was gone was simply not run.
// Now a run below its floor, or missing, fails before any browser opens. A new guard needs nothing here; taking one away on purpose means lowering its number.
//   node tests/audit.mjs --floors     only this count, no browser
// (Build 88 audit) raised to what runs today, less one or two in the large runs (the floors stood far under: state 15 of 53, controls 31 of 111, audiograph 9 of 65); the eight reload runs that had none have one
const FLOOR = {theory: 18, copy: 16, state: 59, controls: 119, audiograph: 70, synth: 28, sequencer: 78, 'sequencer-long': 23, 'state-owner': 16, 'controls-owner': 5, arcade: 20, worlds: 34, /* (Build 88) raised again after the fixers' own guards joined the runs (61 of them, as B88-<name>): today's counts less two */ 'worlds-4a': 1,
  'worlds-4b': 1, 'state-B77-dash74-once': 1, 'state-B77-lab-ratings-checked': 2, 'state-B77-name-not-kept': 1, 'state-B77-replace-question-shown': 1, 'state-B78-export-bars-kept': 2,
  'state-B78-export-round-kept': 2, 'state-B78-ios-layout': 1, 'state-B81-saves-after-start': 1, 'state-EVO': 1, 'state-L8': 1, 'state-M2': 1, 'state-M4a': 1, 'state-M4b': 1, 'arcade-L7': 2, 'state-M4b-owner': 1,
  'state-B86-owner': 5, 'state-B86': 5, pages: 11, 'pages-phone': 11, platform: 3, 'platform-static': 33, 'platform-sw': 1, 'platform-pack': 2};
const NOPAGE = ['platform-static', 'platform-sw', 'platform-pack'], checksOf = r => r.steps.filter(s => s.eval && /FAIL/.test(s.eval) && /\bok\b/.test(s.eval)).length;
const dry = process.argv[2] === '--floors', lane = /^--lane=[12]$/.test(process.argv[2] || '') ? +process.argv[2].slice(-1) : 0, only = dry || lane ? undefined : process.argv[2], LANE2 = new Set(['controls', 'audiograph', 'pages', 'pages-phone', 'state', 'state-owner', 'worlds', 'theory', 'copy']) /* (Build 84) --lane=1 and --lane=2: the two halves, side by side (never more than two browsers) */, sel = lane ? runs.filter(r => LANE2.has(r.name) === (lane === 2)) : only ? runs.filter(r => r.name === only || r.name.startsWith(only + '-')) : runs;
{ const short = Object.keys(FLOOR).filter(k => !NOPAGE.includes(k) && (!only || k === only || k.startsWith(only + '-'))).map(k => { const r = runs.find(x => x.name === k), n = r ? checksOf(r) : 0; return !r ? k + ' (the run is gone)' : n < FLOOR[k] ? k + ' (' + n + ' check' + (n === 1 ? '' : 's') + ' where ' + FLOOR[k] + ' are expected)' : '' }).filter(Boolean);
  if (short.length) { console.log('  FAIL audit: guards are missing: ' + short.join(', ')); console.log('audit FAIL (the gate has shrunk)'); process.exit(1) }
  if (dry) { console.log('ok every audit run is here and holds at least its floor (' + runs.length + ' runs, ' + runs.reduce((a, r) => a + checksOf(r), 0) + ' checks)'); process.exit(0) } }
if (!sel.length) { console.log('no such area: ' + only); process.exit(1) }
const EACH = new Set(['audiograph', 'synth']);   // (Build 78) nearly every guard here renders: a fresh page each, or the tab fills the Mac's memory
const ALONE = new Set(['state', 'controls', 'sequencer', 'sequencer-long', 'audiograph', 'synth', 'state-owner', 'controls-owner']);
let bad = 0, total = 0;
for (const r of sel) {
  /* (Build 78) a check that renders files leaves each one in the page's memory until the page goes (a Chrome limit, about 60 MB for four bars): one tab passed 5 GB. Each such check starts on a fresh page of its own, and
     the one after it too. Only in the areas whose checks stand alone: a plan written as a story (its own reloads, a set-up step) is left as it is */
  if (!r.steps.some(s => s.reload) && ALONE.has(r.name)) { let was = false; r.steps = r.steps.flatMap(s => { const now = !!s.eval && (EACH.has(r.name) || /renderLoop|\/\* OWN PAGE \*\//.test(s.eval)), out = now || was ? [{reload: true}, {wait: 900}, s] : [s]; was = now; return out }) }
  const pf = path.join(OUT, 'plan-' + r.name + '.json'); fs.writeFileSync(pf, JSON.stringify(r.steps));
  // a check is a step that can answer both ok and FAIL; set-up steps answer anything
  const want = checksOf(r);
  const res = spawnSync('node', [path.join(HERE, 'drive.mjs'), r.url, path.join(OUT, r.name), String(r.w), String(r.h), pf], {encoding: 'utf8', env: {...process.env, DRIVE_TIMEOUT: '1200000', FULL_MENUS: r.name.startsWith('state-B86') ? '0' : '1'}, maxBuffer: 1 << 26});
  const out = res.stdout || '', got = (out.match(/→ "ok /g) || []).length, fails = out.split('\n').filter(l => /→ "(?:.*[^A-Za-z])?FAIL(?:[^A-Za-z]|$)|→ EXC|^EXC|^TIMEOUT/.test(l));   // (Build 88 audit) the gate's words where they are said (FAIL as a whole word in an answer, the driver's own EXC and TIMEOUT): a name holding those letters failed the run
  const clean = /^no console errors/m.test(out), pass = clean && want > 0 && got >= want && !fails.length;   // (a reload plan's set-up steps may answer ok too)
  fs.writeFileSync(path.join(OUT, r.name + '.log'), out); total += got;
  console.log((pass ? '  ok  ' : '  FAIL ') + 'audit ' + r.name + ' (' + got + ' of ' + want + ' ok)' + (pass ? '' : ' — log: ' + path.join(OUT, r.name + '.log')));
  if (!pass) { bad++; for (const l of fails.slice(0, 6)) console.log('        ' + l.slice(0, 600)); if (!clean) console.log('        ' + out.trim().split('\n').slice(-2).join(' / ').slice(0, 600)) }
}
// the platform guards that need no page of the game: the staging script, the Android shell, the offline worker on a local server, (Build 77) the private pack by its content
for (const [name, cmd, args] of [['platform-static', 'zsh', [path.join(A, 'platform', 'static.sh'), ROOT]], ['platform-sw', 'node', [path.join(A, 'platform', 'M2_sw_probe.mjs')]], ['platform-pack', 'node', [path.join(A, 'platform', 'B77-pack-content.mjs')]]]) {
  if (only && !name.startsWith(only) || lane === 2) continue;
  const res = spawnSync(cmd, args, {encoding: 'utf8', env: {...process.env, ARP_ROOT: ROOT}, maxBuffer: 1 << 26, timeout: 300000}), out = (res.stdout || '') + (res.stderr || '');
  const oks = out.split('\n').filter(l => /^ok /.test(l)).length, fl = out.split('\n').filter(l => /^FAIL/.test(l)), pass = res.status === 0 && oks >= (FLOOR[name] || 1) && !fl.length;   // (Build 77) these three have a floor too
  fs.writeFileSync(path.join(OUT, name + '.log'), out); total += oks;
  console.log((pass ? '  ok  ' : '  FAIL ') + 'audit ' + name + ' (' + oks + ' ok' + (oks < (FLOOR[name] || 1) ? ' where ' + FLOOR[name] + ' are expected' : '') + ')'); if (!pass) { bad++; for (const l of (fl.length ? fl : out.trim().split('\n').slice(-4))) console.log('        ' + l.slice(0, 600)) }
}
console.log(bad ? 'audit FAIL (' + bad + ' areas)' : 'audit ok (' + total + ' checks)'); process.exit(bad ? 1 : 0);
