#!/bin/zsh
# Publish ARPCADE to https://arpcade.github.io.
#   scripts/publish.sh          run every gate, then push (GitHub Pages serves the new version within a minute or two)
#   scripts/publish.sh --check  run every gate and stop: nothing is pushed
# Needs (once): a free GitHub organization named "arpcade" owned by BazookaZac (github.com/organizations/plan → Free).
set -e
cd "${0:A:h}/.."
CHECK=0; [ "$1" = "--check" ] && CHECK=1
T=${TMPDIR:-/tmp}/arpcade-gate; mkdir -p $T
# (Build 67 audit) before any gate runs: a release goes out from main, by someone signed in — said in its own words, not as a missing organization
if [ $CHECK = 0 ]; then
  [ "$(git symbolic-ref --short -q HEAD)" = main ] || { echo "HEAD is not on main (it is on '$(git symbolic-ref --short -q HEAD || echo a detached commit)'): a release goes out from main only — nothing was run or pushed"; exit 1; }
  gh auth status >/dev/null 2>&1 || { echo "gh is not signed in to GitHub (run: gh auth login) — nothing was run or pushed"; exit 1; }
  gh api orgs/arpcade >/dev/null 2>&1 || { echo "No 'arpcade' organization yet (or GitHub cannot be reached) — create it at https://github.com/organizations/plan first."; exit 1; }
fi
# how many checks a plan holds: every step that can answer 'ok' or FAIL (so a check that vanishes from the log can never pass unnoticed).
# (Build 67 audit) A set-up step may not answer 'ok …' at all: it would stand in for a check that said nothing — such a plan is refused.
checks() { node -e "const p=JSON.parse(require('fs').readFileSync('$1','utf8')),odd=p.filter(s=>s.eval&&!/FAIL/.test(s.eval)&&/(['\"\`])ok[ '\"\`]/.test(s.eval));if(odd.length){console.error('a step that can say ok but never FAIL: '+odd[0].eval.slice(0,80));process.exit(1)}console.log(p.filter(s=>s.eval&&/FAIL/.test(s.eval)&&/\bok\b/.test(s.eval)).length)" }
# a browser gate passes when: the browser reported no errors, every check said ok, and nothing said FAIL / threw / timed out — anything else
# (a crash, an empty log, a caught frame error) stops the release. (Build 67 audit) Only an answer that BEGINS with ok counts, and a failed gate
# prints every step that did not: the FAILs, what threw (the driver marks it EXC), a step with no answer.
gate() { local name=$1 url=$2 w=$3 h=$4 plan=$5; local log=$T/$name.log want; want=$(checks $plan) || { echo "$name: the plan $plan cannot be counted"; exit 1; }
  [ "$want" -gt 0 ] || { echo "$name: the plan $plan holds no checks"; exit 1; }
  DRIVE_TIMEOUT=${6:-120000} node tests/drive.mjs "$url" $T/$name $w $h $plan > $log 2>&1 || true
  if grep -q '^no console errors' $log && [ "$(grep -c '→ "ok ' $log)" = "$want" ] && ! grep -q 'FAIL\|EXC\|TIMEOUT\|Uncaught' $log; then echo "  ok  $name ($want checks)"
  else grep -o '"FAIL[^"]*' $log | cut -c1-900; grep 'EXC\|TIMEOUT\|Uncaught\|^error\|^warning\|^assert\|→ undefined$' $log | cut -c1-900; echo "$name gate failed ($(grep -c '→ "ok ' $log) of $want ok) — log: $log"; exit 1; fi }
# the versions must agree everywhere a release carries one: the offline cache, the game, the Android app (its name and its number, build × 1000) and the iPhone app
V=$(grep -o "VERSION = 'arpcade-[^']*'" sw.js | cut -d- -f2 | tr -d "'")
[[ "$V" == <-> ]] && [ "$(grep -o "VERSION = '[^']*'" js/main.js | head -1 | cut -d"'" -f2)" = "$V" ] && grep -q "versionName=\"$V\"" android/AndroidManifest.xml && grep -q "versionCode=\"$((V * 1000))\"" android/AndroidManifest.xml && [ "$(grep -c "MARKETING_VERSION = $V;" ios/Arpcade.xcodeproj/project.pbxproj)" -gt 0 ] && [ "$(grep -c "MARKETING_VERSION = $V;" ios/Arpcade.xcodeproj/project.pbxproj)" = "$(grep -c "MARKETING_VERSION = " ios/Arpcade.xcodeproj/project.pbxproj)" ] || { echo "version numbers disagree (sw.js says '$V', a plain build number): check js/main.js, android/AndroidManifest.xml (versionName, and versionCode = build × 1000), ios MARKETING_VERSION"; exit 1; }
# the tests that need no browser. (Build 67 audit) Each must say its OWN pass line and end without an error: one test's words no longer pass
# another, and a test that prints its line and then crashes fails. static_test: the offline list holds every file the page names, sw.js parses, …
nt() { local out; out=$(node tests/$1.js 2>&1) || { print -r -- "$out" | tail -8; echo "test $1 failed (it ended with an error)"; exit 1; }
  print -r -- "$out" | grep -q "$2" || { print -r -- "$out" | tail -8; echo "test $1 failed (it never said its pass line)"; exit 1; } }
nt comment_lint '^comments ok$'; nt theory_test ' fails 0$'; nt arp_test '^arp ok$'; nt glyphs_test ' all glyphs present$'; nt scenes_test ' solids ok$'; nt progressions_test ' fails 0 · progressions ok$'; nt static_test '^static ok'
echo "  ok  logic tests · version $V"
# the behaviour gate: sound, sequencer, inputs and saved settings, run in a hidden muted browser
FULL_MENUS=1 gate behaviour "file://$PWD/index.html?skipintro" 600 1000 tests/regress.json 900000   # (its checks are counted from the plan; some of them play for seconds: about 8 minutes)
# (Build 69) the owner gate: the owner's build (the flag set before the page loads, as his apps and the staged preview do) — ratings, TEST, the saves
gate owner "file://$PWD/index.html?skipintro" 600 1000 tests/owner_gate.json 300000
# the phone gate: real touches on a phone-sized screen — every button lands on itself, the menu answers the d-pad, CONTROLS, the launch on a locked iPhone-style sound
gate phone "file://$PWD/index.html?nopreset" 390 844 tests/phone_gate.json   # (?nopreset: the real launch, on the plain fresh start its checks are written for)
# the layout gate: a short phone, a phone on its side, an iPad-sized app — the whole handheld, every button and CONTROLS on the screen; a controller fills the screen and gives it back
gate layout-short "file://$PWD/index.html?skipintro" 375 548 tests/layout_gate.json
gate layout-side "file://$PWD/index.html?skipintro" 844 390 tests/layout_gate.json
gate layout-ipad "file://$PWD/index.html?skipintro&ios" 820 1180 tests/layout_gate.json
# the text gate (Build 76, Zac 12-24: "make sure that all of our text fits"): every groove × direction, every sound, every preset and every menu page — no two words may touch, cross a frame or leave the screen, on a computer and on a phone
gate text-desk "file://$PWD/index.html?skipintro" 600 1000 tests/text_gate.json 400000
gate text-phone "file://$PWD/index.html?skipintro" 390 844 tests/text_gate.json 400000
# the full width (Build 84): the Steam Deck's 16:10 and a 16:9 screen
gate wide-deck "file://$PWD/index.html?skipintro&full" 1280 800 tests/wide_gate.json
gate wide-169 "file://$PWD/index.html?skipintro&full" 1280 720 tests/wide_gate.json
gate text-wide "file://$PWD/index.html?skipintro&full" 1280 800 tests/text_gate.json 400000
# the launch cannot be skipped (the real page, no ?skipintro)
gate launch "file://$PWD/index.html" 600 1000 tests/launch_noskip.json
# the monkey: thousands of random presses, clicks, drags, wheel turns and focus losses across every screen — the instrument must stay in a valid state, with no errors
gate monkey "file://$PWD/index.html?skipintro" 600 1000 tests/monkey.json 300000
# the audit gate (Build 67): every guard written in the capstone audit (tests/audit/<area>/), one fresh browser per area — each fix must still hold
# (Build 84) in two halves, side by side; both must hold
node tests/audit.mjs --lane=1 > $T/audit1.log 2>&1 & A1=$!
node tests/audit.mjs --lane=2 > $T/audit2.log 2>&1 & A2=$!
AR=0; wait $A1 || AR=1; wait $A2 || AR=1; cat $T/audit1.log $T/audit2.log > $T/audit.log
[ $AR = 0 ] && [ $(grep -c "^audit ok" $T/audit.log) = 2 ] && grep "^audit ok" $T/audit.log | sed "s/^/  ok  /" || { cat $T/audit.log; echo "audit gate failed — log: $T/audit.log"; exit 1; }
# the sound audit: all 99 sounds a player can pick (33 an engine, each as the game plays it: its LAB patch, MONO / POLY, its own octave) through
# all 12 effects (30/60/100%) and 11 stacks — no clipping, no NaN, no silence, no level jump over 5 dB, no tail that grows.
# (Build 67 audit) 51 renders a sound, each loading the synth engine into its own audio thread: one browser takes 11 sounds, so nine browsers.
# Each is a gate like any other.
# (Build 78, after the 12-25 crash) a page keeps every finished render's audio memory until it closes (about 25 MB each): three browsers of 561 filled the Mac.
# The plan takes a fresh page every 2 sounds, and no more than two browsers run side by side.
shard() { gate sound-$1-$2 "file://$PWD/index.html?skipintro&engine=$1&slots=$2" 600 1000 tests/fx_audit.json 900000 }
ALL=(); for E in 0 1 2; do for P in 0-10 11-21 22-32; do ALL+=($E:$P); done; done; ALL+=(0:49-54 1:49-56 2:49-54 2:57-62 1:63-66 2:63-65)   # (Build 82) the seven of the lounge's rounds three and four, 63 on · (Build 82: the six that moved from PADS to LEAD, 57 to 62) (Build 81) and the new sounds past the older saves' own
bad=0; for A B in $ALL; do ( shard ${A%:*} ${A#*:} ) > $T/sound-a.out 2>&1 & pa=$!; pb=; if [ -n "$B" ]; then sleep 2; ( shard ${B%:*} ${B#*:} ) > $T/sound-b.out 2>&1 & pb=$!; fi
  wait $pa || bad=1; cat $T/sound-a.out; if [ -n "$pb" ]; then wait $pb || bad=1; cat $T/sound-b.out; fi
  [ $bad = 0 ] || { echo "sound audit failed"; exit 1; }; done
# the quality gate (2.36): SPEED (worst case ≥ 8x real time), PHONE (2.41: every one of the 33 basses speaks on a small speaker), DRUMLOW (2.41: no sub build-up on the drums)
gate quality "file://$PWD/index.html?skipintro" 600 1000 tests/quality_gate.json 600000
# the levels gate (Build 67 audit: the quality gate's level checks, now over all 33 sounds of an engine, one engine a browser): RANGE (every sound even
# within 3.5 dB across its own recommended range), DIALS (TONE never moves the level more than 4 dB), EVEN (the 33 within 2.5 dB of each other),
# EXTREMES (sane with every dial at either end), BLIP (TAIL 0 stops dead)
for E in 0 1 2; do gate levels-$E "file://$PWD/index.html?skipintro&engine=$E" 600 1000 tests/levels_gate.json 900000; done
grep -ho '→ "ok [A-Z]*:[^"]*' $T/quality.log $T/levels-0.log $T/levels-1.log $T/levels-2.log | sed 's/^[^"]*"/      /' | sort -u
[ $CHECK = 1 ] && { echo "Every gate passed. Nothing was pushed (--check)."; exit 0; }
[ -z "$(git status --porcelain)" ] || { git status --short; echo "there are files that are changed or new and not committed: commit them first, so what was tested is what goes out"; exit 1; }
for f in $(grep -o "FILES = \[[^]]*\]" sw.js | grep -o "'[^']*'" | tr -d "'" | grep -v '^\./$'); do git cat-file -e HEAD:$f 2>/dev/null || { echo "$f is in sw.js FILES but is not committed: the offline install and the apps' update would fail on it"; exit 1; }; done
# a game that changed must carry a new version, or the installed apps (which update by version) would never get it
if git rev-parse -q --verify origin/main >/dev/null; then git diff --quiet origin/main HEAD -- index.html js img manifest.webmanifest privacy.html || [ "$(git show origin/main:sw.js | grep -o "VERSION = 'arpcade-[^']*'")" != "$(grep -o "VERSION = 'arpcade-[^']*'" sw.js)" ] || { echo "the game's files changed but the version did not: bump it in sw.js, js/main.js, android/AndroidManifest.xml and the iOS project"; exit 1; }; fi
gh repo view arpcade/arpcade.github.io >/dev/null 2>&1 || gh repo create arpcade/arpcade.github.io --public --description "ARPCADE — an arcade inspired synthesizer"
git remote get-url origin >/dev/null 2>&1 || git remote add origin https://github.com/arpcade/arpcade.github.io.git
# (Build 67 audit) the branch is never renamed here: whatever HEAD was on used to become main and go out
[ "$(git symbolic-ref --short -q HEAD)" = main ] || { echo "HEAD is no longer on main — nothing was pushed"; exit 1; }
git push -u origin main
echo "Pushed. GitHub Pages serves https://arpcade.github.io/ within a minute or two."
