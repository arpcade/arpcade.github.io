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
# (Build 78) EXPORT's biggest file: running out of memory in the bridge answers "fail" (COULD NOT SAVE), it does not close the app
sed -n '/public String save(/,/export failed/p' $R/android/src/io/github/arpcade/MainActivity.java | grep -q 'catch (Throwable e)' && say ok "Android EXPORT: a memory failure while saving says the export failed instead of closing the app" || say FAIL "Android EXPORT: Bridge.save catches Exception only, so running out of memory closes the app"
# M2: the worker hands every file on marked ask-again, asks the site which release it holds, and revalidates on install
grep -q "h.set('Cache-Control', 'no-cache')" $R/sw.js && grep -q "const ask = " $R/sw.js && grep -q "cache: 'no-cache'})))" $R/sw.js && say ok "sw.js keeps its one-release-per-load parts (the browser probe M2_sw_probe.mjs proves the behaviour)" || say FAIL "sw.js lost a part of the one-release-per-load rule"
[ -f $R/.nojekyll ] && say ok ".nojekyll is present" || say FAIL ".nojekyll is missing"
# (Build 69) THE OWNER FLAG: only the shells and the staged preview set it; a store build cannot carry it
grep -q "^const OWNER = " $R/js/main.js && ! grep "^const OWNER = " $R/js/main.js | grep -q 'location' && say ok "main.js: OWNER comes from the shell or the staged preview, never from the page's address" || say FAIL "main.js: OWNER missing, or read from the page's address"
grep -q 'OWN=false; \[ -z "\$1" \] && OWN=true; \[ "\$1" = store \] && OWN=false' $R/android/build.sh && grep -q 'static final boolean ON = %s' $R/android/build.sh && say ok "android/build.sh: the owner build is the one with no word; plain and store never" || say FAIL "android/build.sh: the owner switch is not as designed"
grep -q 'return Owner.ON && (getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0 && live();' $R/android/src/io/github/arpcade/MainActivity.java && say ok "Android: OWNER needs the owner build AND a test build (inspectable, connected): a store build cannot pass" || say FAIL "Android: the shell's owner check is not as designed"
[ "$(grep -c 'ARP_OWNER = NO;' $R/ios/Arpcade.xcodeproj/project.pbxproj)" = 1 ] && [ "$(grep -c 'ARP_OWNER = YES;' $R/ios/Arpcade.xcodeproj/project.pbxproj)" = 1 ] && grep -q '<key>ArpOwner</key><string>$(ARP_OWNER)</string>' $R/ios/Arpcade/Info.plist && grep -q 'if LiveUpdate.enabled && (Bundle.main.infoDictionary?\["ArpOwner"\]' $R/ios/Arpcade/App.swift && say ok "iOS: Release (the store archive) says ARP_OWNER = NO, and the app needs live updates too" || say FAIL "iOS: the owner setting is not as designed"
grep -q 'ARP_LIVE_UPDATE=YES ARP_OWNER=YES build' $R/scripts/lockin.sh && say ok "LOCK IN: the iPhone test build is the owner's" || say FAIL "LOCK IN does not build the iPhone as the owner's"
python3 $R/scripts/artifact_stage.py $T/own >/dev/null 2>&1 && grep -q 'window.ARP_OWNER = true' $T/own/index.html && say ok "the staged preview is the owner's" || say FAIL "the staged preview does not set the owner flag"
# (Build 83) THE LINUX APP: the owner's build is the one with no word; the public one is refused with the pack in it; nothing it shows can open a connection, and an EXPORT never writes over a file
miss=; grep -qF "KIND=\${1:-owner}" $R/linux/build.sh && grep -qF "own = K === 'owner'" $R/linux/build.sh || miss="$miss the-owner-switch"; grep -q 'a private pack in a public build: stopped' $R/linux/build.sh || miss="$miss the-pack-guard"
grep -q "cancel: !/^(file|data|blob|devtools):/" $R/linux/main.js || miss="$miss no-connections"; grep -q "flag: 'wx'" $R/linux/main.js || miss="$miss never-over-a-file"; grep -q 'sandbox: true, nodeIntegration: false' $R/linux/main.js || miss="$miss the-sandbox"
[ -z "$miss" ] && say ok "Linux: the owner's build only with no word, the pack refused elsewhere, no connection, no file written over" || say FAIL "Linux: the app lacks:$miss"
grep -q 'linux/build.sh store && linux/build.sh web && linux/build.sh;' $R/scripts/lockin.sh && [ "$(grep -c '"$PUB/ARPCADE.apk" "$PUB/ARPCADE.AppImage"' $R/scripts/lockin.sh)" = 2 ] && grep -q 'releases/latest/download/ARPCADE.AppImage' $R/index.html && say ok "LOCK IN builds the Linux app before anything goes out and puts it on the release under the name the page links" || say FAIL "LOCK IN and the page no longer agree on the Linux download"
# (Build 83) CHECK FOR UPDATES is in the website's downloads and the owner's build, never in a store build, and the release takes the website kind
grep -qF 'UPD=$OWN; $WEB && UPD=true;' $R/android/build.sh && grep -qF 'updates: own || web' $R/linux/build.sh && grep -qF 'if (!Updates.ON) return false;' $R/android/src/io/github/arpcade/MainActivity.java && grep -q 'android/build.sh web .*ARPCADE-$V-web.apk.*ARPCADE-$V-web.AppImage' $R/scripts/lockin.sh && say ok "CHECK FOR UPDATES: the website's downloads have it, a store build never" || say FAIL "CHECK FOR UPDATES: a store build could carry it, or the website's download lost it"
# (Build 77) QUIT ENDS THE GAME: what onCreate sets up, onDestroy takes down (the page closed, both watchers let go), and nothing asks a closed page for anything
J=$R/android/src/io/github/arpcade/MainActivity.java; D=$(sed -n '/private void closePage()/,/super.onDestroy()/p' $J)
miss=; for w in unregisterInputDeviceListener unregisterContentObserver 'removeView(' '.destroy()' 'web = null'; do print -r -- "$D" | grep -qF -- "$w" || miss="$miss $w"; done
grep -qF 'private void js(String code) { if (web == null) return;' $J || miss="$miss js()"; grep -qF 'private void hideBars() { if (web == null) return;' $J || miss="$miss hideBars()"
[ -z "$miss" ] && say ok "Android: QUIT closes the page and lets go of both watchers; nothing is left running beside the next open" || say FAIL "Android: QUIT leaves the game running (MainActivity.onDestroy lacks:$miss)"
# (Build 77) THE GAME ALONE ON THE SCREEN AFTER A SLEEP: Android's bars are hidden through the system's own controller, asked for again a moment after every return, and again whenever the system shows them
miss=; grep -qF 'hide(android.view.WindowInsets.Type.systemBars())' $J || miss="$miss the-controller"; grep -q 'onResume().*postDelayed(this::hideBars' $J || miss="$miss again-after-the-return"; grep -q 'setOnSystemUiVisibilityChangeListener(.*postDelayed(this::hideBars' $J || miss="$miss again-when-the-system-shows-them"
[ -z "$miss" ] && say ok "Android: the status icons and the navigation pill are hidden again after the handheld wakes" || say FAIL "Android: after a sleep and wake the system's bars can stay over the game (hideBars lacks:$miss)"
# (Build 77) NOTHING STAYS HELD: a controller that drops out, or a window that loses the focus without a pause, lets go of sticks, hat and triggers as the pause does;
# a Back swipe (a virtual device) is never announced as the controller
miss=; grep -qF 'private void letGo() { hatX = 0; hatY = 0; trigL = false; trigR = false; axDev = -1; js("ARP.native.reset()"); }' $J || miss="$miss letGo()"; grep -q 'onInputDeviceRemoved(int id) {.*letGo();' $J || miss="$miss a-controller-removed"
grep -q 'onWindowFocusChanged(boolean f) {.*else letGo();' $J || miss="$miss the-focus-lost"; grep -qF 'if (e.getDevice() != null && !e.getDevice().isVirtual()) {' $J || miss="$miss a-virtual-device-announced"
[ -z "$miss" ] && say ok "Android: a controller dropping out or a lost window focus lets go of everything held; a Back swipe is not taken for the controller" || say FAIL "Android: a stick, hat or trigger can stay held (MainActivity lacks:$miss)"
# (Build 77) THE PAGE'S OWN PROCESS TAKEN AWAY (memory ran out): the app no longer dies with it. In front, the game starts again on a fresh page; in the background the
# dead page is closed and the fresh one waits for the return; a page that dies within ten seconds of opening closes the game instead (never a loop)
miss=; grep -qF 'public boolean onRenderProcessGone(WebView v, android.webkit.RenderProcessGoneDetail d) {' $J && grep -qF 'closePage(); if (soon) finishAndRemoveTask(); else if (front) recreate(); return true; }' $J || miss="$miss onRenderProcessGone"
grep -qF 'onResume() { super.onResume(); if (web == null) { recreate(); return; } front = true;' $J || miss="$miss the-return-to-a-closed-page"; grep -qF 'front = false; if (web != null) web.onPause(); }' $J || miss="$miss the-pause-of-a-closed-page"
[ -z "$miss" ] && say ok "Android: when the system takes the page's process away the game comes back on a fresh page instead of the app dying" || say FAIL "Android: the app dies with the page's process (MainActivity lacks:$miss)"
# (Build 78) ONE PERMANENT KEY: android/build.sh signs with arpcade.jks and never makes a key of its own (a new key would lock every installed copy out of its updates)
B78=$R/android/build.sh; grep -q 'KS=$KEYS/arpcade.jks' $B78 && ! grep -q 'genkeypair' $B78 && grep -q 'never make a new one' $B78 && say ok "android/build.sh signs with the one permanent key and stops if it is missing" || say FAIL "android/build.sh signs with another key, or could make a new one"
# (Build 77) android/build.sh KNOWS ITS THREE KINDS: no word (the owner's build), plain, store. Any other word is refused before anything is touched, and the owner's build says whether it carries the pack
B=$R/android/build.sh; out=; code=0
if grep -q "^case \"\$1\" in ''|plain|store|web) ;; \*) echo .*; exit 2;; esac" $B; then out=$(zsh $B Store 2>&1); code=$?; fi
[ $code = 2 ] && print -r -- "$out" | grep -q "unknown build kind 'Store'" && grep -q 'with NO private pack' $B && say ok "android/build.sh refuses a word it does not know (Store, release, public …) and says whether the owner's build carries the pack" || say FAIL "android/build.sh takes any word: a mistyped kind makes a connected, inspectable build under the owner build's name (exit $code)"
# (Build 77) THE AUDIT GATE NOTICES WHEN IT SHRINKS: an area whose guards are gone, or a run whose plan is gone, fails before any browser opens (it used to pass on the log check alone)
mkdir -p $T/g/tests && cp $R/tests/audit.mjs $T/g/tests/ && cp -R $R/tests/audit $T/g/tests/audit
whole=$(node $T/g/tests/audit.mjs --floors 2>&1); w=$?; rm -f $T/g/tests/audit/theory/*.js; empty=$(node $T/g/tests/audit.mjs --floors 2>&1); e=$?
cp -R $R/tests/audit/theory/. $T/g/tests/audit/theory/; rm -f $T/g/tests/audit/state/M2.reload.json; gone=$(node $T/g/tests/audit.mjs --floors 2>&1); g=$?
[ $w = 0 ] && print -r -- "$whole" | grep -q '^ok ' && [ $e = 1 ] && print -r -- "$empty" | grep -q 'theory (1 check' && [ $g = 1 ] && print -r -- "$gone" | grep -q 'state-M2 (the run is gone)' && say ok "the audit gate fails an area whose guards are gone and a run whose plan is gone (every run has a floor)" || say FAIL "the audit gate passes an area whose guards are gone (whole $w, emptied $e, a plan removed $g)"
# (Build 78) THE APP'S OWN FILES WIN A TIE, on Android and on the iPhone: a downloaded copy is played only when it is strictly newer than the build, and one that is not is cleared away.
# Where this machine has Java and Swift, each comparison itself is run, word for word as the app holds it
miss=; grep -qF 'return newer(have, built); } catch (Exception e) { return false; } }' $J || miss="$miss liveIsNewer-is-not-strict"; grep -qF '{ if (!liveIsNewer()) wipe(new File(getFilesDir(), "www")); return; }' $J || miss="$miss an-equal-download-is-kept"
JB=/opt/homebrew/opt/openjdk@17/bin; [ -x $JB/java ] || JB=${$(command -v java 2>/dev/null):h}; ran=
if [ -z "$miss" ] && [ -n "$JB" ] && $JB/java -version >/dev/null 2>&1; then
  { echo 'public class V {'; grep -F 'private static boolean newer(String x, String y)' $J; echo 'public static void main(String[] a) { String o = ""; for (String[] p : new String[][]{{"77","77"},{"78","77"},{"76","77"},{"","77"},{"77.1","77"},{"100","99"}}) o += newer(p[0], p[1]) ? "1" : "0"; System.out.print(o); } }'; } > $T/V.java
  got=$($JB/java $T/V.java 2>/dev/null); [ "$got" = 010011 ] && ran=" (the comparison was run: the same number is not newer)" || miss="$miss newer()-answered-$got-not-010011"; fi
I=$R/ios/Arpcade/App.swift; grep -qF '&& parts(built).lexicographicallyPrecedes(parts(have)) { return live.standardizedFileURL }' $I || miss="$miss iOS:root-is-not-strict"
grep -qF '== version { if !parts(built).lexicographicallyPrecedes(parts(version)) { try? FileManager.default.removeItem(at: live) }; busy = false; return }' $I || miss="$miss iOS:an-equal-download-is-kept"
if [ -z "$miss" ] && command -v swift >/dev/null 2>&1; then
  { echo 'import Foundation'; echo 'enum L {'; grep -F 'static func parts(_ v: String) -> [Int]' $I; echo '}'; echo 'var o = ""; for (have, built) in [("arpcade-77","77"),("arpcade-78","77"),("arpcade-76","77"),("","77"),("arpcade-77.1","77"),("arpcade-100","99")] { o += L.parts(built).lexicographicallyPrecedes(L.parts(have)) ? "1" : "0" }; print(o, terminator: "")'; } > $T/P.swift
  got=$(swift $T/P.swift 2>/dev/null); [ "$got" = 010011 ] && ran="$ran (and on the iPhone)" || miss="$miss iOS:parts()-answered-$got-not-010011"; fi
[ -z "$miss" ] && say ok "Android and iPhone: an installed build plays its own files unless a strictly newer release was downloaded$ran" || say FAIL "a downloaded copy with the same build number hides the app's own files ($miss )"
# (Build 78) ARPCADE MODE: ARPCADE swiped away in the recent-apps screen stays closed. The moment it leaves the front is kept on disk (a swipe takes the process
# and the moment with it), the return to the front forgets it, and the home screen that finds ARPCADE's task gone since then opens Android's own home screen
H=$R/android/src/io/github/arpcade/HomeActivity.java; miss=
grep -q 'onPause() {.*HomeActivity.left(this, true);' $J || miss="$miss the-leaving-kept"; grep -q 'onResume() { super.onResume(); if (web == null) { recreate(); return; } front = true; HomeActivity.left(this, false);' $J || miss="$miss the-return-forgets-it"
grep -qF 'if (gone || now - quitAt < 3000' $H || miss="$miss the-home-screen-asks"; grep -qF '.getAppTasks()' $H && grep -qF 'k.getClassName().equals(MainActivity.class.getName())' $H || miss="$miss the-task-looked-for"; grep -qF 'b != boot(this)' $H || miss="$miss a-moment-from-before-a-restart"
[ -z "$miss" ] && say ok "Android: in ARPCADE MODE a swipe in the recent-apps screen leaves ARPCADE closed, on Android's own home screen" || say FAIL "Android: ARPCADE swiped away in the recent-apps screen opens again at once ($miss )"
# (Build 78) THE iPHONE BUILD STOPS FOR THE PACK AS ANDROID'S DOES: Xcode's "Copy the game" phase, taken from the project file and run as Xcode runs it, in a
# stand-in folder with a made-up pack (never his): a js/pack.js in a build that is not the owner's stops it; an owner's build that cannot name the pack stops;
# a clean public build and the owner's build with his pack go through, the owner's naming the pack once
X=$T/ios; mkdir -p $X/src/ios $X/src/js $X/src/img $X/home/Documents/Arpcade-private
plutil -convert json -o - $R/ios/Arpcade.xcodeproj/project.pbxproj 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{const o=JSON.parse(s).objects;for(const k in o)if(o[k].isa==="PBXShellScriptBuildPhase"&&o[k].name==="Copy the game")process.stdout.write(o[k].shellScript)})' > $X/phase.sh
cp $R/index.html $X/src/; echo '{}' > $X/src/manifest.webmanifest; echo "const VERSION = 'check';" > $X/src/js/main.js; for f in device.jpg stick.png dpad.png caps.png shoulders.png logo-mark.svg favicon-32.png icon-192.png icon-512.png apple-touch-icon.png; do : > $X/src/img/$f; done
iph() { rm -rf $X/out; mkdir -p $X/out; env -i PATH=/usr/bin:/bin HOME=$X/home SRCROOT=$X/src/ios TARGET_BUILD_DIR=$X/out UNLOCALIZED_RESOURCES_FOLDER_PATH=Arpcade.app ARP_OWNER=$1 /bin/sh $X/phase.sh 2>&1 }
miss=; [ -s $X/phase.sh ] || miss="$miss the-phase-not-found"
o=$(iph NO) || miss="$miss a-clean-public-build-stopped"; [ -f $X/out/Arpcade.app/www/js/pack.js ] && miss="$miss a-pack-in-a-clean-public-build"
echo '/* a made-up pack for this check */' > $X/src/js/pack.js; o=$(iph NO) && miss="$miss a-stray-pack-went-into-a-public-build"; print -r -- "$o" | grep -q 'a private pack in a public build: stopped' || miss="$miss not-said"; rm $X/src/js/pack.js
echo '/* a made-up pack for this check */' > $X/home/Documents/Arpcade-private/pack.js; o=$(iph YES) || miss="$miss the-owner's-build-stopped"; [ "$(grep -o 'js/pack.js' $X/out/Arpcade.app/www/index.html 2>/dev/null | wc -l | tr -d ' ')" = 1 ] || miss="$miss the-owner's-page-does-not-name-the-pack-once"
sed 's|<script src="js/main.js"></script>|<script defer src="js/main.js"></script>|' $R/index.html > $X/src/index.html; o=$(iph YES) && miss="$miss an-owner's-build-without-the-pack-named-went-through"
[ -z "$miss" ] && say ok "iPhone: the build stops if a private pack would go into a public app, and an owner's build that cannot name it stops (the phase was run)" || say FAIL "iPhone: the build lets a private pack into a public app ($miss )"
# (Build 78) NOTHING STAYS HELD IN THE iPHONE APP EITHER (Android since Build 77): each controller lets go of only its own buttons (the game hears a button
# while any controller holds it; the sticks of the one leaned furthest), and a controller that leaves lets go of everything
I=$R/ios/Arpcade/App.swift; miss=
grep -qF 'private var held = [ObjectIdentifier: [Int: Bool]]()' $I && grep -qF 'held[c, default: [:]][i] = on; let any = held.values.contains { $0[i] == true }' $I || miss="$miss buttons-per-controller"
grep -qF 'selector: #selector(padLost), name: .GCControllerDidDisconnect' $I && grep -qF '@objc private func padLost() { letGo(); padsChanged() }' $I || miss="$miss a-lost-controller-lets-go"
grep -qF 'let id = ObjectIdentifier(c)' $I && grep -qF 's.lean(id, [l.xAxis.value, -l.yAxis.value, r.xAxis.value, -r.yAxis.value])' $I || miss="$miss sticks-per-controller"
[ -z "$miss" ] && say ok "iPhone: each controller lets go of only its own buttons, and a controller that leaves lets go of everything" || say FAIL "iPhone: one controller lets go of another's buttons, or a lost one leaves its buttons held ($miss )"
# (Build 78) THE README AND THE TESTS' OWN WORDS DESCRIBE THE RELEASE AS IT IS: every gate publish.sh runs is named, the three Android builds are told apart, and no test names a file that is not there
miss=; L=$(grep '^- `scripts/publish.sh`' $R/README.md)
for g in $(grep -oE '(^|do |\( )gate [a-z]+' $R/scripts/publish.sh | awk '{print $NF}' | sort -u) audit; do print -r -- "$L" | grep -qw -- "$g" || miss="$miss README:the-$g-gate"; done
grep -qF '`./build.sh plain`' $R/README.md || miss="$miss README:build.sh-plain"; grep -q 'store key' $R/README.md && miss="$miss README:a-store-key-that-is-not-used"
for f in $(grep -o "tests/[A-Za-z0-9_/.-]*\.mjs" $R/tests/static_test.js | sort -u); do [ -f $R/$f ] || miss="$miss static_test.js:$f"; done
[ -z "$miss" ] && say ok "README names every gate of a release and the three Android builds as they are; static_test.js names only files that exist" || say FAIL "the release is described as it was ($miss )"
rm -rf $T; exit $bad
