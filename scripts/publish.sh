#!/bin/zsh
# Publish ARPCADE to https://arpcade.github.io — run ONLY on Zac's go.
# Needs (once): a free GitHub organization named "arpcade" owned by BazookaZac (github.com/organizations/plan → Free).
set -e
cd "${0:A:h}/.."
gh api orgs/arpcade >/dev/null 2>&1 || { echo "No 'arpcade' organization yet — create it at https://github.com/organizations/plan first."; exit 1; }
node tests/comment_lint.js | grep -q "^comments ok" || { node tests/comment_lint.js; echo "a comment swallowed code"; exit 1; }
for t in theory_test arp_test glyphs_test scenes_test progressions_test; do node tests/$t.js | grep -qE 'fails 0|arp ok|all glyphs present|solids ok|progressions ok' || { echo "test $t failed"; exit 1; }; done
# the behaviour gate: sound, sequencer, inputs and saved settings, run in a hidden muted browser
node tests/drive.mjs "file://$PWD/index.html?skipintro" /tmp/arpcade-gate 600 1000 tests/regress.json > /tmp/arpcade-gate.log 2>&1 || true; cat /tmp/arpcade-gate.log
# a pass is: the browser reported no errors, every check said ok, and nothing said FAIL — anything else (a crash, an empty log, a caught frame error) stops the release
grep -q '^no console errors' /tmp/arpcade-gate.log && [ "$(grep -c '"ok ' /tmp/arpcade-gate.log)" = "$(grep -c "'ok'" tests/regress.json)" ] && ! grep -q 'FAIL\|EXC\|TIMEOUT\|Uncaught' /tmp/arpcade-gate.log || { echo "behaviour gate failed"; exit 1; }
# the phone gate: real touches on a phone-sized screen — every button lands on itself, the menu answers the d-pad, CONTROLS, the launch on a locked iPhone-style sound
node tests/drive.mjs "file://$PWD/index.html" /tmp/arpcade-phone 390 844 tests/phone_gate.json > /tmp/arpcade-phone.log 2>&1 || true; cat /tmp/arpcade-phone.log
grep -q '^no console errors' /tmp/arpcade-phone.log && [ "$(grep -c '"ok ' /tmp/arpcade-phone.log)" = "15" ] && ! grep -q 'FAIL\|EXC\|TIMEOUT' /tmp/arpcade-phone.log || { echo "phone gate failed"; exit 1; }
# the sound audit: all 27 sounds through all 12 effects (30/60/100%) and 10 stacks — no clipping, no NaN, no level jump over 5 dB, no tail that grows
# (2.29) one fresh browser per engine: ~460 renders each, every one of them loading the synth engine into its own audio thread
for E in 0 1 2; do sed "s/for(let e=0;e<3;e++)for(let s=0;s<9;s++)/for(let e=$E;e<$E+1;e++)for(let s=0;s<9;s++)/" tests/fx_audit.json > /tmp/arpcade-fx$E.json
  DRIVE_TIMEOUT=600000 node tests/drive.mjs "file://$PWD/index.html?skipintro" /tmp/arpcade-fx 600 1000 /tmp/arpcade-fx$E.json > /tmp/arpcade-fx$E.log 2>&1 || true; grep -o '"ok every sound[^·"]*' /tmp/arpcade-fx$E.log || { cat /tmp/arpcade-fx$E.log | head -20; echo "sound audit failed (engine $E)"; exit 1; }; done
# the quality gate (2.36): SPEED (worst case ≥ 8x real time), RANGE (every sound even within 3.5 dB across its range), DIALS (TONE never moves the level more than 4 dB)
DRIVE_TIMEOUT=600000 node tests/drive.mjs "file://$PWD/index.html?skipintro" /tmp/arpcade-q 600 1000 tests/quality_gate.json > /tmp/arpcade-q.log 2>&1 || true
grep -o '"ok [A-Z]*:[^"]*' /tmp/arpcade-q.log; [ "$(grep -c '"ok ' /tmp/arpcade-q.log)" = "3" ] && ! grep -q 'FAIL\|EXC\|TIMEOUT' /tmp/arpcade-q.log || { grep -o '"FAIL[^"]*' /tmp/arpcade-q.log; echo "quality gate failed"; exit 1; }
gh repo view arpcade/arpcade.github.io >/dev/null 2>&1 || gh repo create arpcade/arpcade.github.io --public --description "ARPCADE — an arcade inspired synthesizer" 
git remote get-url origin >/dev/null 2>&1 || git remote add origin https://github.com/arpcade/arpcade.github.io.git
git branch -M main && git push -u origin main
echo "Pushed. GitHub Pages serves https://arpcade.github.io/ within a minute or two."
