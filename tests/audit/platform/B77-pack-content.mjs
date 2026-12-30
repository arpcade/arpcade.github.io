// (Build 77) THE PRIVATE PACK, KNOWN BY ITS CONTENT. The owner's pack of saves lives outside this repo; android/build.sh puts it into his own build
// and nowhere else. The older guards know it by its file name (js/pack.js) and by one way of writing it down, so the same songs under any other name
// passed them. This one knows the songs themselves: the pack's id, the names of its saves and every bar of their written lines, read from the pack
// at the moment of the test and never kept anywhere. It reads every file git tracks or would take, and every public APK (plain, store) in android/out.
// A machine without the pack has nothing to compare: it says so and passes. Prints `ok …` or `FAIL …` lines; the exit code is 1 after a FAIL.
//   node tests/audit/platform/B77-pack-content.mjs [an APK to read as well …]      (ARP_PACK=<file> names another pack, as in android/build.sh)
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import vm from 'node:vm'; import { spawnSync } from 'node:child_process'; import { fileURLToPath } from 'node:url';
const ROOT = process.env.ARP_ROOT || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const PACK = process.env.ARP_PACK || path.join(os.homedir(), 'Documents/Arpcade-private/pack.js');
let bad = 0; const say = (ok, good, wrong) => { if (!ok) bad++; console.log(ok ? 'ok ' + good : 'FAIL ' + wrong) };
const flat = s => s.replace(/[\s"'`\\]/g, '');   // spaces, line ends and quote marks never hide a song
// what a pack is known by: its id, the names of its saves, and each bar of each written line (a bar too short to be anyone's own is left out)
const marks = src => { const w = {}; vm.runInNewContext(src, {window: w}, {timeout: 5000}); const P = w.ARP_PACK, bars = new Set();
  if (!P || typeof P.id !== 'string' || !Array.isArray(P.saves)) throw new Error('no ARP_PACK with an id and saves in it');
  for (const s of P.saves) if (s && s.patch && typeof s.patch.line === 'string') for (const b of s.patch.line.split('|')) if (flat(b).length >= 20) bars.add(flat(b));
  return {id: flat(P.id), names: [...new Set(P.saves.map(s => s && typeof s.name === 'string' ? flat(s.name) : '').filter(n => n.length >= 6))], bars: [...bars], saves: P.saves.length} };
// one text against the marks: the reason it holds the pack, or '' (the id, three or more of the names, or any bar of a written line)
const holds = (text, M) => { const t = flat(text); if (M.id.length >= 6 && t.includes(M.id)) return 'the pack\'s id';
  const n = M.names.filter(x => t.includes(x)).length; if (n >= 3) return n + ' of its names';
  const b = M.bars.filter(x => t.includes(x)).length; return b ? b + ' bar' + (b > 1 ? 's' : '') + ' of its written lines' : '' };
const tracked = root => spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], {cwd: root, encoding: 'utf8', maxBuffer: 1 << 26}).stdout.split('\0').filter(Boolean);
const inTree = (root, M) => tracked(root).map(f => { let why = ''; try { why = holds(fs.readFileSync(path.join(root, f), 'latin1'), M) } catch (e) { } return why ? f + ' (' + why + ')' : '' }).filter(Boolean);
// an APK: no file named pack.js in it, and nothing of the pack in anything it holds (unzip -p hands every file over, unpacked)
const inApk = (apk, M) => { if (/\.asar$/.test(apk)) { const t = fs.readFileSync(apk, 'latin1'); return /"pack\.js":/.test(t) ? 'a file named pack.js' : holds(t, M) }   // (Build 83) the Linux app's files, one after another in one plain file
  const ls = spawnSync('unzip', ['-Z1', apk], {encoding: 'utf8', maxBuffer: 1 << 26}), all = spawnSync('unzip', ['-p', apk], {encoding: 'latin1', maxBuffer: 1 << 28});
  if (ls.status !== 0 || all.status !== 0) return 'it could not be read';
  return ls.stdout.split('\n').some(f => /(^|\/)pack\.js$/.test(f)) ? 'a file named pack.js' : holds(all.stdout, M) };

/* the check checks itself first: a made-up pack, hidden under another name in a made-up repo and in a made-up APK, must be found (and a clean one must pass) */
{ const T = fs.mkdtempSync(path.join(os.tmpdir(), 'arpcade-pack-')), git = (...a) => spawnSync('git', a, {cwd: T, encoding: 'utf8'});
  const line = '1.~-3.5.1 6.~-4.2.6 5.~-7.2.5 3.~-1.6.3|2.~-4.6.2 7.~-5.3.7 1.~-6.4.1 5.~-3.1.5', fake = 'window.ARP_PACK = ' + JSON.stringify({id: 'made-up-0000-00-00', saves: ['ONE', 'TWO', 'THREE'].map(n => ({name: 'A MADE UP SONG ' + n, patch: {line}}))}) + ';';
  const M = marks(fake); git('init', '-q'); fs.mkdirSync(path.join(T, 'js')); fs.writeFileSync(path.join(T, 'js', 'game.js'), 'const TUNES = [];\n');
  const clean = inTree(T, M).length === 0;
  fs.mkdirSync(path.join(T, 'tests')); fs.writeFileSync(path.join(T, 'tests', 'fixture.js'), 'Object.assign(window, {SONGS: [{name: \'MINE\', patch: {line: \'' + line.split('|')[1] + '\'}}]});\n');   // one bar, another name, another way of writing it
  const one = inTree(T, M); fs.writeFileSync(path.join(T, 'js', 'game.js'), 'const N = ["A MADE UP SONG ONE", "A MADE UP SONG TWO", "A MADE UP SONG THREE"];\n'); const two = inTree(T, M);
  fs.mkdirSync(path.join(T, 'apk', 'assets'), {recursive: true}); fs.writeFileSync(path.join(T, 'apk', 'assets', 'extra.js'), fake); spawnSync('zip', ['-q', '-r', '../a.apk', '.'], {cwd: path.join(T, 'apk')});
  const apk = fs.existsSync(path.join(T, 'a.apk')) ? inApk(path.join(T, 'a.apk'), M) : 'no zip on this machine';
  say(clean && one.length === 1 && /fixture/.test(one[0]) && two.length === 2 && !!apk, 'the pack check finds a made-up pack under another name: in a test file, in the game\'s own script, inside an APK', 'the pack check is blind: a made-up pack hidden in a made-up repo went ' + (clean ? '' : '(a clean one did not pass) ') + 'unseen (' + one.length + ', ' + two.length + ', ' + (apk || 'APK unseen') + ')');
  fs.rmSync(T, {recursive: true, force: true}) }

/* the real pack against this repo */
const apks = process.argv.slice(2), out = path.join(ROOT, 'android', 'out');
if (fs.existsSync(out)) for (const f of fs.readdirSync(out).sort()) if (/-(store|plain|web)\.apk$/.test(f)) apks.push(path.join(out, f));
{ const a = path.join(ROOT, 'linux', 'out', 'steam', 'resources', 'app.asar'); if (fs.existsSync(a) && !apks.includes(a) && !apks.some(x => path.resolve(x) === a)) apks.push(a) }
if (!fs.existsSync(PACK)) console.log('ok no private pack on this machine (' + (process.env.ARP_PACK ? 'ARP_PACK' : '~/Documents/Arpcade-private/pack.js') + '): nothing to compare' + (apks.length ? ', ' + apks.length + ' APK not read' : ''));
else { let M = null; try { M = marks(fs.readFileSync(PACK, 'utf8')) } catch (e) { say(false, '', 'the private pack could not be read, so nothing can be compared with it: ' + String(e.message || e).slice(0, 120)) }
  if (M) { const hit = inTree(ROOT, M), n = tracked(ROOT).length;
    say(!hit.length && n > 30 && M.saves > 0, 'none of the ' + M.saves + ' private saves is in this repo under any name (' + n + ' files read for the pack\'s id, ' + M.names.length + ' names and ' + M.bars.length + ' bars)', n > 30 && M.saves > 0 ? 'the owner\'s private saves are in the repo: ' + hit.slice(0, 8).join(', ') : 'the pack check read ' + n + ' files and ' + M.saves + ' saves: it cannot have looked');
    for (const a of apks) { const why = fs.existsSync(a) ? inApk(a, M) : 'it is not there'; say(!why, 'no private save is inside ' + path.basename(a), path.basename(a) + ' is a public build and holds ' + why + ': it must not go out') } } }
process.exit(bad ? 1 : 0);
