#!/bin/zsh
# LOCK IN ARP (Zac 12-16: "run all the tests, backups, verifications, updates etc. for ARPCADE"). One release, made safe and put everywhere:
#   1. every gate, then the push to https://arpcade.github.io (scripts/publish.sh — it refuses a dirty tree or an unchanged version)
#   2. the release tagged v<version> on GitHub (a fixed point to come back to)
#   3. the website checked: it must serve the new version
#   4. a snapshot in Arpcade Chronicles/Releases/<M:D:YY>/<version>/: the source as a zip, the whole history as a git bundle, the Nova APK,
#      and WHAT CHANGED.txt (every commit since the last LOCK IN)
#   5. the Nova, when it is plugged in: the new APK installed (saves kept)
#   6. Zachary's iPhone, when it is reachable: a Release build installed (retried while the phone wakes)
# The calendar and the notes are mine to write after it (Stella).
set -e
cd "${0:A:h}/.."
V=$(grep -o "VERSION = 'arpcade-[^']*'" sw.js | cut -d- -f2 | tr -d "'")
CHRON="$HOME/Desktop/Stella Stone Design/Arpcade Chronicles"
R="$CHRON/Releases/$(date +%-m:%-d:%y)/Build $V"   # (Zac 12-16: plain build numbers from Build 46 — Android's versionCode = build × 1000, it may only ever go up)
ADB=~/Library/Android/sdk/platform-tools/adb; NOVA=c8a654ce; IPHONE=CA03814F-6CCE-5E2C-B881-9524DDA78AD7
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
git rev-parse -q --verify "refs/tags/v$V" >/dev/null && { echo "v$V is already locked in: bump the version first"; exit 1; }
[ -z "$(git status --porcelain)" ] || { git status --short; echo "commit everything first: a LOCK IN ships exactly what is committed"; exit 1; }
PREV=$(git tag -l 'v*' --sort=-creatordate | head -1)
echo "── LOCK IN ARP · BUILD $V ──"
# 1 + 2: gates, push, tag
scripts/publish.sh
git tag -a "v$V" -m "ARPCADE $V — LOCK IN $(date '+%Y-%m-%d %H:%M')" && git push -q origin "v$V" && echo "  ok  tagged v$V"
# 3: the website serves it (GitHub Pages takes a minute or two)
for i in {1..40}; do curl -fsS "https://arpcade.github.io/sw.js?lock=$RANDOM" 2>/dev/null | grep -q "arpcade-$V'" && { echo "  ok  arpcade.github.io serves $V"; break; }; sleep 15
  [ $i = 40 ] && echo "  !!  the website did not show $V after 10 minutes — check GitHub Pages"; done
# 4: snapshot
mkdir -p "$R"
git archive --format=zip -o "$R/arpcade-$V-source.zip" "v$V"
git bundle create -q "$R/arpcade-$V-history.bundle" --all
android/build.sh >/dev/null && cp android/out/ARPCADE-$V.apk "$R/" && cp android/out/ARPCADE-$V.apk "$CHRON/Nova build/"
{ echo "ARPCADE $V — locked in $(date '+%Y-%m-%d %H:%M')"; echo "commit $(git rev-parse --short HEAD) · tag v$V"; echo
  echo "WHAT CHANGED${PREV:+ since $PREV}:"; git log --format='- %s' ${PREV:+$PREV..}HEAD | head -60; } > "$R/WHAT CHANGED.txt"
echo "  ok  snapshot → Releases/$(date +%-m:%-d:%y)/Build $V ($(du -sh "$R" | cut -f1))"
# 5: the Nova
# (12-16: an install force-stops the game — Zac was playing when 2.42.1 landed and it closed on him) never while ARPCADE is on the Nova's screen:
# then the APK waits and the game takes the release from the website the next time it opens
if $ADB devices 2>/dev/null | grep -q "^${NOVA}[[:space:]]*device" && $ADB -s $NOVA shell dumpsys activity activities 2>/dev/null | grep -E "ResumedActivity" | grep -q io.github.arpcade; then echo "  --  Nova: ARPCADE is open on it — not installing (it would close the game); it takes $V from the website the next time it opens"
elif $ADB devices 2>/dev/null | grep -q "^${NOVA}[[:space:]]*device"; then $ADB -s $NOVA install -r "$R/ARPCADE-$V.apk" >/dev/null && echo "  ok  Nova: $V installed"
else echo "  --  Nova not plugged in: the APK waits in Nova build/ (its web part updates itself online)"; fi
# 6: the iPhone
if xcrun devicectl list devices 2>/dev/null | grep "$IPHONE" | grep -q "available"; then
  DD=~/Library/Developer/Xcode/DerivedData/arpcade-lockin
  rm -rf $DD/Build/Products; built=1   # (a failed build must never install the last LOCK IN's app)
  xcodebuild -project ios/Arpcade.xcodeproj -scheme Arpcade -configuration Release -destination generic/platform=iOS -derivedDataPath $DD -allowProvisioningUpdates DEVELOPMENT_TEAM=L5A63ZBAJS CODE_SIGN_STYLE=Automatic build >$DD.log 2>&1 || built=0
  APP=$(find $DD/Build/Products -maxdepth 2 -name '*.app' 2>/dev/null | head -1); ok=0
  if [ $built = 1 ] && [ -n "$APP" ]; then for i in 1 2 3 4; do xcrun devicectl device install app --device $IPHONE "$APP" >/dev/null 2>&1 && { ok=1; break; }; sleep 10; done
    [ $ok = 1 ] && echo "  ok  iPhone: $V installed" || echo "  !!  iPhone: the install did not go through (wake the phone and run the iPhone step again)"
  else echo "  !!  iPhone: the build failed — nothing installed (log: $DD.log)"; fi
else echo "  --  iPhone not reachable: its web part updates itself from the site"; fi
echo "LOCKED IN: ARPCADE BUILD $V"
