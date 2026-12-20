#!/bin/zsh
# PLATFORM guards that need no browser. Each prints one line starting `ok ` or `FAIL `. Run from anywhere: zsh static.sh [repo]
R=${1:-${0:A:h}/../../..}; T=$(mktemp -d); bad=0
say() { [ "$1" = ok ] || bad=1; echo "$1 $2"; }
# L6: the staging script never clears a folder it did not stage
mkdir -p $T/real && echo keep > $T/real/notes.txt
python3 $R/scripts/artifact_stage.py $T/real >/dev/null 2>&1; [ $? -ne 0 ] && [ -f $T/real/notes.txt ] && say ok "artifact_stage.py refuses a folder that holds other things (nothing touched)" || say FAIL "artifact_stage.py cleared or wrote into a folder that was not its own"
python3 $R/scripts/artifact_stage.py $T/new >/dev/null 2>&1 && python3 $R/scripts/artifact_stage.py $T/new >/dev/null 2>&1 && [ -f $T/new/files.txt ] && say ok "artifact_stage.py stages into a new folder and over its own earlier staging" || say FAIL "artifact_stage.py no longer stages"
# L9: the privacy page names its own icon (else the browser asks the site for /favicon.ico)
grep -q 'rel="icon"' $R/privacy.html && say ok "privacy.html names its icon" || say FAIL "privacy.html has no icon link"
# L8: the Android screen rides out these system changes instead of being restarted (and losing the session)
cfg=$(grep -o 'configChanges="[^"]*"' $R/android/AndroidManifest.xml); miss=
for f in fontScale locale layoutDirection colorMode assetsPaths; do case "|${cfg#*\"}" in *"|${f}|"*|*"|${f}\""*) ;; *) miss="$miss $f";; esac; done
[ -z "$miss" ] && say ok "AndroidManifest.xml: a font size, language, colour mode or theme change does not restart the game" || say FAIL "AndroidManifest.xml: configChanges lacks$miss"
# M4: before Android 10 the bridge says the file went to the app's own folder
grep -q 'return "ok-app"' $R/android/src/io/github/arpcade/MainActivity.java && grep -q "'ok-app'" $R/js/main.js && say ok "EXPORT before Android 10: the app answers ok-app and the game knows the word" || say FAIL "EXPORT before Android 10 is announced as Downloads again"
# M2: the worker hands every file on marked ask-again, asks the site which release it holds, and revalidates on install
grep -q "h.set('Cache-Control', 'no-cache')" $R/sw.js && grep -q "const ask = " $R/sw.js && grep -q "cache: 'no-cache'})))" $R/sw.js && say ok "sw.js keeps its one-release-per-load parts (the browser probe M2_sw_probe.mjs proves the behaviour)" || say FAIL "sw.js lost a part of the one-release-per-load rule"
[ -f $R/.nojekyll ] && say ok ".nojekyll is present" || say FAIL ".nojekyll is missing"
rm -rf $T; exit $bad
