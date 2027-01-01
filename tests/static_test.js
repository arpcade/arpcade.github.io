// The checks that need no browser and no sound: the offline list, the plans the gates run, and words that must not come back.
// Prints one line for each, starting `ok ` or `FAIL `, then `static ok` — or `static FAIL` with exit code 1.
const fs = require('fs'), path = require('path'), vm = require('vm'), cp = require('child_process'), os = require('os');
const ROOT = path.join(__dirname, '..'), rd = f => fs.readFileSync(path.join(ROOT, f), 'utf8'), has = f => fs.existsSync(path.join(ROOT, f));
let bad = 0; const say = (ok, good, wrong) => { if (!ok) bad++; console.log(ok ? 'ok ' + good : 'FAIL ' + wrong) };
const walk = (d, out = []) => { if (!has(d)) return out; for (const n of fs.readdirSync(path.join(ROOT, d))) { const p = d + '/' + n, st = fs.statSync(path.join(ROOT, p)); if (st.isDirectory()) { if (!/^(build|out|\.git|\.gradle|DerivedData|xcuserdata)$/.test(n)) walk(p, out) } else out.push(p) } return out };

/* every script parses (a dropped bracket in js/main.js once passed every check here) */
{ const broken = walk('js').filter(f => f.endsWith('.js')).filter(f => { try { new vm.Script(rd(f)); return false } catch (e) { return true } }); say(!broken.length, 'every script in js/ parses', 'does not parse: ' + broken.join(', ')) }

/* the offline list (sw.js FILES): the installed apps and an offline visit get exactly these files */
const sw = rd('sw.js'); let parses = true; try { new vm.Script(sw) } catch (e) { parses = String(e) }
say(parses === true, 'sw.js parses', 'sw.js does not parse: ' + parses);
const FILES = ((sw.match(/FILES = \[([^\]]*)\]/) || [])[1] || '').split(',').map(s => s.trim().replace(/^'|'$/g, '')).filter(Boolean);
say(/VERSION = 'arpcade-\d+'/.test(sw) && FILES.length > 10, 'sw.js names its release and ' + FILES.length + ' files', 'sw.js: no VERSION of the form arpcade-<build>, or no FILES list');
{ const miss = FILES.filter(f => f !== './' && !has(f)); say(!miss.length, 'every file in the offline list exists', 'in the offline list but not in the folder: ' + miss.join(', ')) }
{ const local = s => s && !/^(https?:|data:|mailto:|tel:|#|\/\/|javascript:)/i.test(s), norm = s => s.replace(/^\.\//, '').replace(/[?#].*$/, ''), want = new Set();
  for (const page of ['index.html', 'privacy.html']) { const h = rd(page).replace(/<!--[\s\S]*?-->/g, '');
    for (const m of h.matchAll(/\b(?:src|href)\s*=\s*"([^"]*)"/g)) if (local(m[1])) want.add(norm(m[1]));
    for (const m of h.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) if (local(m[1])) want.add(norm(m[1])) }
  const man = JSON.parse(rd('manifest.webmanifest')); for (const i of man.icons || []) want.add(norm(i.src));
  want.delete(''); want.delete('.'); const miss = [...want].filter(f => !FILES.includes(f) && !(f === 'index.html' && FILES.includes('./')));
  say(!miss.length, 'every file the pages and the manifest name (' + want.size + ') is in the offline list', 'named by a page or the manifest but missing from sw.js FILES (it would be missing offline and in the apps): ' + miss.join(', ')) }

/* the plans: a set-up step never answers ok (the driver itself keeps the opening of a step it prints from looking like a verdict) */
{ const odd = [], broken = []; let n = 0;
  for (const f of fs.readdirSync(__dirname).filter(f => f.endsWith('.json'))) { let p; try { p = JSON.parse(fs.readFileSync(path.join(__dirname, f), 'utf8')) } catch (e) { broken.push(f); continue }
    p.forEach((s, i) => { if (!s.eval) return; n++; if (!/FAIL/.test(s.eval) && /(['"`])ok[ '"`]/.test(s.eval)) odd.push(f + ' step ' + i) }) }
  say(!broken.length, 'every plan in tests/ is a JSON list', 'not JSON: ' + broken.join(', '));
  say(!odd.length && n > 100, 'every step that can answer ok can answer FAIL (' + n + ' steps read)', 'a set-up step answers ok (it would stand in for a check that said nothing): ' + odd.join(', ')) }

/* a name that must not come back: the handheld is "the handheld" everywhere a visitor or a reader of this repository looks */
{ const re = new RegExp('game ?' + 'boy', 'i'), where = ['index.html', 'privacy.html', 'README.md', 'manifest.webmanifest'].concat(walk('js'), walk('scripts'), walk('tests'), walk('android'), walk('ios')).filter(f => /\.(html|js|mjs|json|md|sh|py|java|xml|swift|plist|pbxproj|txt|webmanifest|gradle|kt)$/.test(f) && has(f)), hit = where.filter(f => re.test(rd(f)));
  say(!hit.length && where.length > 30, 'the handheld is never called by another maker\'s name (' + where.length + ' files read)', 'another maker\'s handheld is named in: ' + hit.join(', ')) }

/* the owner's pack of saves (js/pack.js) stays private: not tracked, not named by the page or the offline list, never written into the source */
{ const git = cp.spawnSync('git', ['ls-files'], {cwd: ROOT, encoding: 'utf8'}).stdout.split('\n'), named = ['index.html', 'sw.js'].filter(f => rd(f).includes('pack.js')), set = walk('js').filter(f => /ARP_PACK\s*=[^=]/.test(rd(f)));
  say(!git.some(f => /(^|\/)pack\.js$/.test(f)) && !has('js/pack.js') && !named.length && !set.length && rd('.gitignore').includes('js/pack.js'), 'the owner\'s pack of saves is nowhere in this repo', 'the owner\'s pack of saves is in the public repo: ' + named.concat(set).join(', '));
  say(/if \$OWN && \[ -f "\$PACK" \]/.test(rd('android/build.sh')) && rd('android/build.sh').includes('a private pack in a public build: stopped'), 'android/build.sh knows the pack belongs to the owner\'s build only', 'android/build.sh lost its pack guard');
  say(rd('ios/Arpcade.xcodeproj/project.pbxproj').includes('a private pack in a public build: stopped'), 'the iPhone build knows the pack belongs to the owner\'s build only (Build 78; tests/audit/platform/static.sh runs it)', 'the iPhone build lost its pack guard') }
/* (Build 77) and by its CONTENT: the songs themselves under any name, in every file git tracks or would take and in a public APK waiting in android/out
   (tests/audit/platform/B77-pack-content.mjs reads the pack where it lives, outside this repo; a machine without it has nothing to compare and says so) */
{ const r = cp.spawnSync('node', [path.join(__dirname, 'audit/platform/B77-pack-content.mjs')], {encoding: 'utf8', env: {...process.env, ARP_ROOT: ROOT}}), l = (r.stdout || '').split('\n').filter(Boolean), f = l.filter(x => !/^ok /.test(x));
  say(r.status === 0 && l.length >= 2 && !f.length, 'the pack by its content: ' + l.slice(1).map(x => x.slice(3)).join(' · '), 'the pack check by content: ' + (f.join(' // ') || 'it did not run to its end') + (r.stderr || '').slice(0, 300)) }

/* the platform's own guards */
say(/rel="icon"/.test(rd('privacy.html')), 'privacy.html names its icon', 'privacy.html has no icon link (the browser would ask the site for /favicon.ico)');
{ const cfg = (rd('android/AndroidManifest.xml').match(/configChanges="([^"]*)"/) || [])[1] || '', miss = ['fontScale', 'locale', 'layoutDirection', 'colorMode', 'assetsPaths'].filter(k => !cfg.split('|').includes(k));
  say(!miss.length, 'the Android screen rides out a font size, language, colour mode or theme change', 'AndroidManifest.xml: configChanges lacks ' + miss.join(', ') + ' (the game would be restarted and the session lost)') }
say(rd('android/src/io/github/arpcade/MainActivity.java').includes('return "ok-app"') && rd('js/main.js').includes("'ok-app'"), 'EXPORT before Android 10: the app answers ok-app and the game knows the word', 'EXPORT before Android 10 is announced as Downloads again');
say(sw.includes("h.set('Cache-Control', 'no-cache')") && sw.includes('const ask = ') && sw.includes("cache: 'no-cache'})))"), 'sw.js keeps its one-release-per-load parts (tests/audit/platform/M2_sw_probe.mjs proves the behaviour)', 'sw.js lost a part of the one-release-per-load rule');
say(has('.nojekyll'), '.nojekyll is present', '.nojekyll is missing');
{ const T = fs.mkdtempSync(path.join(os.tmpdir(), 'arpcade-static-')), py = path.join(ROOT, 'scripts/artifact_stage.py'), run = d => cp.spawnSync('python3', [py, d], {encoding: 'utf8'}).status;
  fs.mkdirSync(path.join(T, 'real')); fs.writeFileSync(path.join(T, 'real', 'notes.txt'), 'keep');
  say(run(path.join(T, 'real')) !== 0 && fs.existsSync(path.join(T, 'real', 'notes.txt')), 'artifact_stage.py refuses a folder that holds other things (nothing touched)', 'artifact_stage.py cleared or wrote into a folder that was not its own');
  say(run(path.join(T, 'new')) === 0 && run(path.join(T, 'new')) === 0 && fs.existsSync(path.join(T, 'new', 'files.txt')), 'artifact_stage.py stages into a new folder and over its own earlier staging', 'artifact_stage.py no longer stages');
  fs.rmSync(T, {recursive: true, force: true}) }
/* (Build 89) EVERY HERE-DOCUMENT IN THE RELEASE SCRIPTS ENDS ON A LINE OF ITS OWN. Build 88's lock-in script had its ending written as `EOF; SIG=...`: the shell never saw
   the end, took the rest of the script for the release notes and stopped with nothing published and no error. No gate runs that script, so this one reads it */
{ const open = [];
  for (const f of ['scripts/lockin.sh', 'scripts/publish.sh', 'android/build.sh', 'linux/build.sh']) { if (!has(f)) continue; const L = rd(f).split('\n');
    L.forEach((l, i) => { if (/^\s*#/.test(l)) return; for (const m of l.matchAll(/<<-?\s*(['"]?)([A-Za-z_][A-Za-z0-9_]*)\1/g)) if (!L.slice(i + 1).some(x => x === m[2])) open.push(f + ':' + (i + 1) + ' <<' + m[2]) }) }
  say(!open.length, 'every here-document in the release scripts ends on a line of its own', 'a here-document that never ends (the rest of the script would be swallowed): ' + open.join(', ')) }
console.log(bad ? 'static FAIL (' + bad + ')' : 'static ok'); if (bad) process.exitCode = 1;
