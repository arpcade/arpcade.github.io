#!/bin/zsh
# LOCK IN ARP ("run all the tests, backups, verifications, updates etc. for ARPCADE"). One release, made safe and put everywhere:
#   1. every gate, then the push to https://arpcade.github.io (scripts/publish.sh — it refuses a dirty tree or an unchanged version)
#   2. the release tagged v<version> on GitHub (a fixed point to come back to)
#      and the public APK attached to that version's GitHub release (the page's DOWNLOAD THE APK)
#      with the Linux app beside it (DOWNLOAD FOR LINUX: Linux PCs and the Steam Deck)
#   3. the website checked: it must serve the new version
#   4. a snapshot in <release folder>/Releases/<M:D:YY>/<version>/: the source as a zip, the whole history as a git bundle, the Android APK,
#      and WHAT CHANGED.txt (every commit since the last LOCK IN)
#   5. the test handheld, when it is plugged in: the new APK installed (saves kept)
#   6. the test iPhone, when it is reachable: a build installed (retried while the phone wakes)
# WHICH devices, WHICH signing team and WHERE the snapshots go are this machine's own business: they live in scripts/local.env, which is
# never committed (see .gitignore). Without that file the release still goes out; the device steps and the snapshot folder fall back or are skipped.
#   scripts/local.env:   NOVA=<adb serial>   IPHONE=<devicectl identifier>   TEAM=<Apple team id>   CHRON="<folder for the snapshots>"
set -e
cd "${0:A:h}/.."
V=$(grep -o "VERSION = 'arpcade-[^']*'" sw.js | cut -d- -f2 | tr -d "'")
NOVA=; IPHONE=; TEAM=; CHRON="$HOME/Arpcade Releases"
[ -f scripts/local.env ] && source scripts/local.env
R="$CHRON/Releases/$(date +%-m:%-d:%y)/Build $V"   # (plain build numbers from Build 46 — Android's versionCode = build × 1000, it may only ever go up)
ADB=~/Library/Android/sdk/platform-tools/adb
export DEVELOPER_DIR=/Applications/Xcode.app/Contents/Developer
# a LOCK IN that stopped after its tag was made (the tag did not reach GitHub, the network dropped) is picked up where it stopped: the same
# commit, the same tag, no second run of the gates. A tag on any other commit means this version is already out: bump it first.
RESUME=0
if git rev-parse -q --verify "refs/tags/v$V" >/dev/null; then
  [ "$(git rev-parse "v$V^{commit}")" = "$(git rev-parse HEAD)" ] && [ -z "$(git status --porcelain)" ] || { echo "v$V is already locked in: bump the version first"; exit 1; }
  RESUME=1; echo "  --  v$V is already tagged on this commit: picking the LOCK IN up after the gates"
fi
[ -z "$(git status --porcelain)" ] || { git status --short; echo "commit everything first: a LOCK IN ships exactly what is committed"; exit 1; }
PREV=$(git tag -l 'v*' --sort=-creatordate | grep -vx "v$V" | head -1)
echo "── LOCK IN ARP · BUILD $V ──"
# 0: the Linux app, both kinds, before anything goes out: the page offers it, so a release without it would be a dead button. The public one is read for the private pack first
{ linux/build.sh store && linux/build.sh web && linux/build.sh; } > /tmp/arpcade-linux.log 2>&1 || { tail -15 /tmp/arpcade-linux.log; echo "the Linux app did not build: nothing was published"; exit 1; }
node tests/audit/platform/B77-pack-content.mjs linux/out/steam/resources/app.asar | grep FAIL && { echo "stopped: nothing was published"; exit 1; }
echo "  ok  the Linux app is built (public, Steam and the owner's)"
# 1 + 2: gates, push, tag (each step on its own line: under `set -e` a failure in the middle of an && list would pass in silence)
if [ $RESUME = 0 ]; then
  scripts/publish.sh
  git tag -a "v$V" -m "ARPCADE $V — LOCK IN $(date '+%Y-%m-%d %H:%M')"
fi
git push -q origin main
git push -q origin "v$V" || { echo "  !!  the tag v$V did not reach GitHub — run LOCK IN ARP again (it picks up here)"; exit 1; }
echo "  ok  tagged v$V"
# 2b: the public Android download (Build 75): the web build (no owner's tools, no internet permission, inspection off) attached to this version's GitHub
# release as ARPCADE.apk — always that name, so the page's DOWNLOAD THE APK button (releases/latest/download/ARPCADE.apk) is always the newest one.
# Signed with the same key as every ARPCADE APK: a phone only takes an update signed with the key it was installed with, so that key must never be lost.
# ARPCADE.AppImage beside it is the same thing for Linux and the Steam Deck (DOWNLOAD FOR LINUX), and it goes up in the same breath.
PUB=$(mktemp -d); REPO=arpcade/arpcade.github.io
if android/build.sh web >/dev/null 2>&1 && cp android/out/ARPCADE-$V-web.apk "$PUB/ARPCADE.apk" && cp linux/out/ARPCADE-$V-web.AppImage "$PUB/ARPCADE.AppImage"; then
  if gh release view "v$V" -R $REPO >/dev/null 2>&1; then gh release upload "v$V" "$PUB/ARPCADE.apk" "$PUB/ARPCADE.AppImage" -R $REPO --clobber >/dev/null 2>&1 && ok=1 || ok=0
  else gh release create "v$V" "$PUB/ARPCADE.apk" "$PUB/ARPCADE.AppImage" -R $REPO --verify-tag --latest --title "ARPCADE Build $V" --notes "Phones and Android handhelds: download ARPCADE.apk and open it to install. Linux and Steam Deck: download ARPCADE.AppImage, allow it to run as a program, and open it." >/dev/null 2>&1 && ok=1 || ok=0; fi
  [ $ok = 1 ] && echo "  ok  the APK and the Linux app are on the GitHub release v$V" || echo "  !!  the GitHub release did not go through — the page's download still gives the last one (run LOCK IN ARP again: it picks up here)"
else echo "  !!  the public APK did not build — no GitHub release was made (run android/build.sh web to see why)"; fi
# 3: the website serves it (GitHub Pages takes a minute or two)
for i in {1..40}; do curl -fsS "https://arpcade.github.io/sw.js?lock=$RANDOM" 2>/dev/null | grep -q "arpcade-$V'" && { echo "  ok  arpcade.github.io serves $V"; break; }; sleep 15
  [ $i = 40 ] && echo "  !!  the website did not show $V after 10 minutes — check GitHub Pages"; done
# 4: snapshot
mkdir -p "$R"
git archive --format=zip -o "$R/arpcade-$V-source.zip" "v$V"
git bundle create -q "$R/arpcade-$V-history.bundle" --all
APK=0
if android/build.sh >/dev/null 2>&1 && [ -f android/out/ARPCADE-$V.apk ]; then cp android/out/ARPCADE-$V.apk "$R/" && APK=1; mkdir -p "$CHRON/Nova build" && cp android/out/ARPCADE-$V.apk "$CHRON/Nova build/"
else echo "  !!  the Android build failed — this snapshot holds NO APK (run android/build.sh to see why)"; fi
mkdir -p "$CHRON/Steam Deck build" && cp linux/out/ARPCADE-$V.AppImage "$R/" && cp linux/out/ARPCADE-$V.AppImage "$CHRON/Steam Deck build/ARPCADE.AppImage"   # (always one name there: a Steam shortcut to it keeps working)
if [ -n "$STEAM_APP" ]; then linux/steam/upload.sh && echo "  ok  Steam has the build (not live until it is set live there)" || echo "  !!  the Steam upload did not go through (run linux/steam/upload.sh)"; else echo "  --  no Steam app named in scripts/local.env: the Steam folder waits in linux/out/steam"; fi
{ echo "ARPCADE $V — locked in $(date '+%Y-%m-%d %H:%M')"; echo "commit $(git rev-parse --short HEAD) · tag v$V"; echo
  echo "WHAT CHANGED${PREV:+ since $PREV}:"; git log --format='- %s' ${PREV:+$PREV..}HEAD | head -60; } > "$R/WHAT CHANGED.txt"
echo "  ok  snapshot → Releases/$(date +%-m:%-d:%y)/Build $V ($(du -sh "$R" | cut -f1))"
# 5: the handhelds (NOVA in scripts/local.env may name several serials, space-separated: the Nova, the Mangmi …)
# (an install force-stops the game — it once closed on the player mid-session) never while ARPCADE is on a handheld's screen:
# then the APK waits and that handheld takes the release from the website the next time it opens
if [ -z "$NOVA" ]; then echo "  --  no handheld named in scripts/local.env: the APK waits in the snapshot"
elif [ $APK = 0 ]; then echo "  --  handhelds: nothing to install (no APK was built)"
else for H in ${=NOVA}; do
  if ! $ADB devices 2>/dev/null | grep -q "^${H}[[:space:]]*device"; then echo "  --  handheld $H not plugged in: the APK waits in Nova build/"
  elif $ADB -s $H shell dumpsys activity activities 2>/dev/null | grep -E "ResumedActivity" | grep -q io.github.arpcade; then echo "  --  handheld $H: ARPCADE is open on it — not installing (it would close the game)"
  elif $ADB -s $H install -r "$R/ARPCADE-$V.apk" >/dev/null 2>&1; then echo "  ok  handheld $H: $V installed"
  else echo "  !!  handheld $H: the install did not go through — the APK is in the snapshot"; fi; done; fi
# (Build 69) the handhelds get android/build.sh with no word, the owner's build (his ratings and TEST); the iPhone gets ARP_OWNER=YES below; a store build has neither
# 6: the iPhone — a TEST build: it keeps itself up to date from the website (ARP_LIVE_UPDATE=YES here; the project's own Release setting is NO,
# so an archive made for the store never does)
if [ -z "$IPHONE" ] || [ -z "$TEAM" ]; then echo "  --  no iPhone or signing team named in scripts/local.env: the iPhone step is skipped"
elif xcrun devicectl list devices 2>/dev/null | grep "$IPHONE" | grep -Eqw "available|connected"; then
  DD=~/Library/Developer/Xcode/DerivedData/arpcade-lockin
  rm -rf $DD/Build/Products; built=1   # (a failed build must never install the last LOCK IN's app)
  xcodebuild -project ios/Arpcade.xcodeproj -scheme Arpcade -configuration Release -destination generic/platform=iOS -derivedDataPath $DD -allowProvisioningUpdates DEVELOPMENT_TEAM=$TEAM CODE_SIGN_STYLE=Automatic ARP_LIVE_UPDATE=YES ARP_OWNER=YES build >$DD.log 2>&1 || built=0
  APP=$(find $DD/Build/Products -maxdepth 2 -name '*.app' 2>/dev/null | head -1); ok=0
  if [ $built = 1 ] && [ -n "$APP" ]; then for i in 1 2 3 4; do xcrun devicectl device install app --device $IPHONE "$APP" >/dev/null 2>&1 && { ok=1; break; }; sleep 10; done
    [ $ok = 1 ] && echo "  ok  iPhone: $V installed" || echo "  !!  iPhone: the install did not go through (wake the phone and run LOCK IN ARP again — it picks up here)"
  else echo "  !!  iPhone: the build failed — nothing installed (log: $DD.log)"; fi
else echo "  --  iPhone not reachable: its web part updates itself from the site"; fi
echo "LOCKED IN: ARPCADE BUILD $V"
