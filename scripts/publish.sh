#!/bin/zsh
# Publish ARPCADE to https://arpcade.github.io.
#   scripts/publish.sh          run every gate, then push (GitHub Pages serves the new version within a minute or two)
#   scripts/publish.sh --check  run every gate and stop: nothing is pushed
# Needs (once): a free GitHub organization named "arpcade" owned by BazookaZac (github.com/organizations/plan → Free).
set -e
cd "${0:A:h}/.."
CHECK=0; [ "$1" = "--check" ] && CHECK=1
T=${TMPDIR:-/tmp}/arpcade-gate; mkdir -p $T
[ $CHECK = 1 ] || gh api orgs/arpcade >/dev/null 2>&1 || { echo "No 'arpcade' organization yet — create it at https://github.com/organizations/plan first."; exit 1; }
# how many checks a plan holds: every step that can answer 'ok' or FAIL (so a check that vanishes from the log can never pass unnoticed)
checks() { node -e "const p=JSON.parse(require('fs').readFileSync('$1','utf8'));console.log(p.filter(s=>s.eval&&/FAIL/.test(s.eval)&&/\bok\b/.test(s.eval)).length)" }
# a browser gate passes when: the browser reported no errors, every check said ok, and nothing said FAIL / threw / timed out — anything else
# (a crash, an empty log, a caught frame error) stops the release
gate() { local name=$1 url=$2 w=$3 h=$4 plan=$5; local log=$T/$name.log want; want=$(checks $plan)
  DRIVE_TIMEOUT=${6:-120000} node tests/drive.mjs "$url" $T/$name $w $h $plan > $log 2>&1 || true
  if grep -q '^no console errors' $log && [ "$(grep -c '"ok ' $log)" = "$want" ] && ! grep -q 'FAIL\|EXC\|TIMEOUT\|Uncaught' $log; then echo "  ok  $name ($want checks)"
  else grep -o '"FAIL[^"]*' $log | cut -c1-600; grep 'EXC\|TIMEOUT\|Uncaught\|^error\|^warning' $log | cut -c1-600; echo "$name gate failed ($(grep -c '"ok ' $log) of $want ok) — log: $log"; exit 1; fi }
# the versions must agree everywhere a release carries one: the offline cache, the game, the Android app and the iPhone app
V=$(grep -o "VERSION = 'arpcade-[^']*'" sw.js | cut -d- -f2 | tr -d "'")
[ "$(grep -o "VERSION = '[^']*'" js/main.js | head -1 | cut -d"'" -f2)" = "$V" ] && grep -q "versionName=\"$V\"" android/AndroidManifest.xml && grep -q "MARKETING_VERSION = $V;" ios/Arpcade.xcodeproj/project.pbxproj || { echo "version numbers disagree (sw.js says $V): check js/main.js, android/AndroidManifest.xml, ios MARKETING_VERSION"; exit 1; }
# every file the page loads is in the offline list (a file missing there would break the installed apps, which update from that list)
for f in $(grep -o 'src="js/[^"]*"' index.html | cut -d'"' -f2); do grep -q "'$f'" sw.js || { echo "$f is loaded by index.html but missing from sw.js FILES"; exit 1; }; done
node tests/comment_lint.js | grep -q "^comments ok" || { node tests/comment_lint.js; echo "a comment swallowed code"; exit 1; }
for t in theory_test arp_test glyphs_test scenes_test progressions_test; do node tests/$t.js | grep -qE 'fails 0|arp ok|all glyphs present|solids ok|progressions ok' || { node tests/$t.js | tail -5; echo "test $t failed"; exit 1; }; done
echo "  ok  logic tests · version $V"
# the behaviour gate: sound, sequencer, inputs and saved settings, run in a hidden muted browser
gate behaviour "file://$PWD/index.html?skipintro" 600 1000 tests/regress.json
# the phone gate: real touches on a phone-sized screen — every button lands on itself, the menu answers the d-pad, CONTROLS, the launch on a locked iPhone-style sound
gate phone "file://$PWD/index.html" 390 844 tests/phone_gate.json
# the launch cannot be skipped (the real page, no ?skipintro)
gate launch "file://$PWD/index.html" 600 1000 tests/launch_noskip.json
# the monkey: thousands of random presses, clicks, drags, wheel turns and focus losses across every screen — the instrument must stay in a valid state, with no errors
gate monkey "file://$PWD/index.html?skipintro" 600 1000 tests/monkey.json 300000
# the sound audit: all 27 sounds through all 12 effects (30/60/100%) and 10 stacks — no clipping, no NaN, no level jump over 5 dB, no tail that grows
# (2.29) one fresh browser per engine: ~460 renders each, every one of them loading the synth engine into its own audio thread
for E in 0 1 2; do sed "s/for(let e=0;e<3;e++)for(let s=0;s<9;s++)/for(let e=$E;e<$E+1;e++)for(let s=0;s<9;s++)/" tests/fx_audit.json > $T/fx$E.json
  grep -q "for(let e=$E;e<$E+1;e++)" $T/fx$E.json || { echo "the sound audit plan no longer has the per-engine loop to split"; exit 1; }
  DRIVE_TIMEOUT=600000 node tests/drive.mjs "file://$PWD/index.html?skipintro" $T/fx 600 1000 $T/fx$E.json > $T/fx$E.log 2>&1 || true
  if grep -q '"ok every sound' $T/fx$E.log && ! grep -q 'FAIL\|EXC\|TIMEOUT' $T/fx$E.log; then echo "  ok  sound audit, engine $E: $(grep -o '"ok every sound[^·"]*' $T/fx$E.log | cut -c5-)"; else head -20 $T/fx$E.log | cut -c1-600; echo "sound audit failed (engine $E)"; exit 1; fi; done
# the quality gate (2.36): SPEED (worst case ≥ 8x real time), RANGE (every sound even within 3.5 dB across its range), DIALS (TONE never moves the level more than 4 dB)
gate quality "file://$PWD/index.html?skipintro" 600 1000 tests/quality_gate.json 600000
grep -o '"ok [A-Z]*:[^"]*' $T/quality.log | cut -c2- | sed 's/^/      /'
[ $CHECK = 1 ] && { echo "Every gate passed. Nothing was pushed (--check)."; exit 0; }
git diff --quiet && git diff --cached --quiet || { echo "there are changes that are not committed: commit them first, so what was tested is what goes out"; exit 1; }
gh repo view arpcade/arpcade.github.io >/dev/null 2>&1 || gh repo create arpcade/arpcade.github.io --public --description "ARPCADE — an arcade inspired synthesizer"
git remote get-url origin >/dev/null 2>&1 || git remote add origin https://github.com/arpcade/arpcade.github.io.git
git branch -M main && git push -u origin main
echo "Pushed. GitHub Pages serves https://arpcade.github.io/ within a minute or two."
