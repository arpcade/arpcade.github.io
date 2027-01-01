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
H0=$(git rev-parse HEAD); WARN=0; warn() { WARN=$((WARN + 1)); print -r -- "  !!  $*" }   # (Build 88 audit) the commit this LOCK IN began on, and every step that did not go through, counted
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
  # (Build 88 audit) and only where a full run of the gates ended in the push of this very commit (scripts/publish.sh leaves that stamp): a tag made by hand on a commit no gate has seen used to skip them all
  [ "$(cat "$(git rev-parse --absolute-git-dir)/arpcade-gates/$H0/passed" 2>/dev/null)" = $H0 ] || { echo "v$V is tagged on this commit, but no run of the gates ended in its push: that tag was not made by a LOCK IN. Take it away (git tag -d v$V) and run LOCK IN ARP again"; exit 1; }
  RESUME=1; echo "  --  v$V is already tagged on this commit: picking the LOCK IN up after the gates"
fi
[ -z "$(git status --porcelain)" ] || { git status --short; echo "commit everything first: a LOCK IN ships exactly what is committed"; exit 1; }
PREV=$(git tag -l 'v*' --sort=-creatordate | grep -vx "v$V" | head -1)
echo "── LOCK IN ARP · BUILD $V ──"
# what is new, in the owner's words: CHANGELOG.md holds a "## Build <n>" block for every release, and its lines open that release's notes on GitHub.
# No words for this build: stopped here, before anything is built or goes out
NEW=$(awk -v h="## Build $V" '$0 == h {f = 1; next} /^## / {f = 0} f' CHANGELOG.md 2>/dev/null | grep '[[:alnum:]]' || true)
[ -n "$NEW" ] || { echo "CHANGELOG.md has no words under '## Build $V': write one to three lines there and commit them first (they open the release's notes)"; exit 1; }
# 0: the Linux app, both kinds, before anything goes out: the page offers it, so a release without it would be a dead button. The public one is read for the private pack first
{ linux/build.sh store && linux/build.sh web && linux/build.sh; } > /tmp/arpcade-linux.log 2>&1 || { tail -15 /tmp/arpcade-linux.log; echo "the Linux app did not build: nothing was published"; exit 1; }
PK=$(node tests/audit/platform/B77-pack-content.mjs linux/out/steam/resources/app.asar 2>&1) && print -r -- "$PK" | grep -q '^ok ' && ! print -r -- "$PK" | grep -q FAIL || { print -r -- "$PK" | tail -6; echo "stopped: nothing was published"; exit 1; }   # (Build 88 audit) a check that crashed said no FAIL either, and passed
echo "  ok  the Linux app is built (public, Steam and the owner's)"
# 0b (Build 88 audit): the two files the page's download buttons hand out are made and opened BEFORE anything goes out, then kept aside at once (the
# owner's build further down clears the folder the APK was made in). A download with the wrong number, a permission, the owner's tools, the private
# pack, another signing key or a file of the game that is not this commit's stops the LOCK IN here. (The Linux app is read as the folder it was
# packed from; the packed file itself is only weighed.) SIG is the signing key's public fingerprint, as every copy of the APK shows it
PUB=$(mktemp -d); REPO=arpcade/arpcade.github.io
cat > "$PUB/notes.md" <<EOF
An arcade inspired synthesizer. Play it now at https://arpcade.github.io: nothing to install.

**New in Build $V**
$NEW

**Android phones and handhelds** · ARPCADE.apk
Open the file. Your device asks once to allow it: say yes, then Install. Android 7 or newer.

**Linux PCs and Steam Deck** · ARPCADE.AppImage
Allow it to run as a program, then open it. On a Deck: in Desktop Mode, right-click the file, Add to Steam.

**Updating** · Install over the old one (on Linux, replace the old file). Your saves stay. Build 77 or older: uninstall it first.

No ads, no accounts, nothing collected: https://arpcade.github.io/privacy
The two "Source code" files are GitHub's own. You do not need them.
EOF; SIG=2765f7945cd20c3b5e8efffaa3b1aaa972d3d19a949eaf607401a986ba5ca126
android/build.sh web > /tmp/arpcade-apk.log 2>&1 && cp android/out/ARPCADE-$V-web.apk "$PUB/ARPCADE.apk" && cp linux/out/ARPCADE-$V-web.AppImage "$PUB/ARPCADE.AppImage" || { tail -15 /tmp/arpcade-apk.log; echo "the public APK did not build, or the public Linux app is missing: nothing was published"; exit 1; }
pubcheck() { local BT=$HOME/Library/Android/sdk/build-tools/36.1.0 A="$PUB/ARPCADE.apk" L=linux/out/ARPCADE-$V-web.AppImage W=linux/build/web/dist/linux-unpacked/resources/app.asar X=$(mktemp -d) b d f r=0
  no() { echo "  the public download: $*"; r=1 }
  b=$($BT/aapt2 dump badging "$A" 2>/dev/null)
  print -r -- "$b" | grep -q "^package: name='io.github.arpcade' versionCode='$((V * 1000))' versionName='$V' " || no "the APK is not io.github.arpcade, Build $V, number $((V * 1000))"
  print -r -- "$b" | grep -q "uses-permission" && no "the APK asks for a permission"
  print -r -- "$b" | grep -q "application-debuggable" && no "the APK can be inspected"
  JAVA_HOME=/opt/homebrew/opt/openjdk@17 $BT/apksigner verify --print-certs "$A" 2>/dev/null | grep -q "certificate SHA-256 digest: $SIG\$" || no "the APK is not signed with the ARPCADE key"
  unzip -q -o "$A" 'assets/www/*' classes.dex -d $X 2>/dev/null || no "the APK could not be opened"
  d=$($BT/dexdump $X/classes.dex 2>/dev/null | awk "/Class descriptor/{c=\$NF} /name +: 'ON'/{n=c} /value +:/{if(n){print n, \$NF; n=\"\"}}" | tr '\n' ' ')
  [ "$d" = "'Lio/github/arpcade/Owner;' false 'Lio/github/arpcade/Updates;' true " ] || no "the APK's switches are not owner off, updates on ($d)"
  [ "$(find $X/assets/www -type f 2>/dev/null | wc -l | tr -d ' ')" -ge 20 ] || no "the APK holds too few of the game's files"
  for f in $(cd $X/assets/www 2>/dev/null && find . -type f | sed 's|^\./||'); do [ "$(git show HEAD:$f 2>/dev/null | shasum)" = "$(shasum < $X/assets/www/$f)" ] || no "the APK's $f is not this commit's"; done
  [ "$(head -c 4 $L | xxd -p)" = 7f454c46 ] && [ "$(stat -f %z $L)" -gt 50000000 ] && [ -f $W ] && [ ! $L -ot $W ] && cmp -s $L "$PUB/ARPCADE.AppImage" || no "the Linux app is not a whole program file made from this build's folder"
  node - $W $V <<'N' || r=1
const fs = require('fs'), cp = require('child_process'), [,, p, V] = process.argv, bad = [];
try { const b = fs.readFileSync(p), h = JSON.parse(b.slice(16, 16 + b.readUInt32LE(12))), base = 8 + b.readUInt32LE(4), get = f => b.slice(base + +f.offset, base + +f.offset + f.size), all = [];
  const k = JSON.parse(get(h.files['package.json'])).arpcade || {}; if (k.owner !== false || k.store !== true || k.updates !== true || k.build !== +V) bad.push('its switches are not owner off, store on, updates on, build ' + V + ' (' + JSON.stringify(k) + ')');
  (function walk(d, pre) { for (const n in d.files) d.files[n].files ? walk(d.files[n], pre + n + '/') : all.push([pre + n, d.files[n]]) })(h.files.www, '');
  if (all.length < 20) bad.push('it holds too few of the game\'s files');
  for (const [n, f] of all) { let g = null; try { g = cp.execFileSync('git', ['show', 'HEAD:' + n], {maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore']}) } catch (e) {} if (!g || !g.equals(get(f))) bad.push(n + ' is not this commit\'s') }
} catch (e) { bad.push('it could not be read (' + e.message + ')') }
for (const l of bad) console.log('  the public download: the Linux app: ' + l); process.exit(bad.length ? 1 : 0)
N
  f=$(node tests/audit/platform/B77-pack-content.mjs "$A" $W 2>&1) && print -r -- "$f" | grep -q '^ok ' && ! print -r -- "$f" | grep -q FAIL || { print -r -- "$f" | tail -4; no "the private pack check did not pass"; }
  rm -rf $X; return $r }
pubcheck || { echo "the public download is not right: nothing was published"; exit 1; }
echo "  ok  the public APK and Linux app are built and opened (Build $V, no permission, no owner's tools, the ARPCADE key, every file this commit's)"
# 1 + 2: gates, push, tag (each step on its own line: under `set -e` a failure in the middle of an && list would pass in silence)
if [ $RESUME = 0 ]; then
  scripts/publish.sh
  [ "$(git rev-parse HEAD)" = $H0 ] && [ -z "$(git status --porcelain)" ] || { echo "the commit or its files changed while the gates ran: nothing was tagged. Run LOCK IN ARP again"; exit 1; }   # (Build 88 audit) what is tagged, and what the apps above were built from, is the commit the gates ran on
  git tag -a "v$V" -m "ARPCADE $V — LOCK IN $(date '+%Y-%m-%d %H:%M')"
fi
git push -q origin main
git push -q origin "v$V" || { warn "the tag v$V did not reach GitHub — run LOCK IN ARP again (it picks up here)"; exit 1; }
echo "  ok  tagged v$V"
# 2b: the public Android download (Build 75): the web build (no owner's tools, no internet permission, inspection off) attached to this version's GitHub
# release as ARPCADE.apk — always that name, so the page's DOWNLOAD THE APK button (releases/latest/download/ARPCADE.apk) is always the newest one.
# Signed with the same key as every ARPCADE APK: a phone only takes an update signed with the key it was installed with, so that key must never be lost.
# ARPCADE.AppImage beside it is the same thing for Linux and the Steam Deck (DOWNLOAD FOR LINUX), and it goes up in the same breath.
if [ -s "$PUB/ARPCADE.apk" ] && [ -s "$PUB/ARPCADE.AppImage" ]; then   # (Build 88 audit) made, opened and kept aside at step 0b, before anything went out
  if gh release view "v$V" -R $REPO >/dev/null 2>&1; then gh release upload "v$V" "$PUB/ARPCADE.apk" "$PUB/ARPCADE.AppImage" -R $REPO --clobber >/dev/null 2>&1 && gh release edit "v$V" -R $REPO --notes-file "$PUB/notes.md" >/dev/null 2>&1 && ok=1 || ok=0
  else gh release create "v$V" "$PUB/ARPCADE.apk" "$PUB/ARPCADE.AppImage" -R $REPO --verify-tag --latest --title "ARPCADE Build $V" --notes-file "$PUB/notes.md" >/dev/null 2>&1 && ok=1 || ok=0; fi
  [ $ok = 1 ] && echo "  ok  the APK and the Linux app are on the GitHub release v$V" || warn "the GitHub release did not go through — the page's download still gives the last one (run LOCK IN ARP again: it picks up here)"
else warn "the public APK did not build — no GitHub release was made (run android/build.sh web to see why)"; fi
# 3: the website serves it (GitHub Pages takes a minute or two)
for i in {1..40}; do curl -fsS "https://arpcade.github.io/sw.js?lock=$RANDOM" 2>/dev/null | grep -q "arpcade-$V'" && { echo "  ok  arpcade.github.io serves $V"; break; }; sleep 15
  [ $i = 40 ] && warn "the website did not show $V after 10 minutes — check GitHub Pages"; done
# 4: snapshot
mkdir -p "$R"
git archive --format=zip -o "$R/arpcade-$V-source.zip" "v$V"
git bundle create -q "$R/arpcade-$V-history.bundle" --all
APK=0
if android/build.sh >/dev/null 2>&1 && [ -f android/out/ARPCADE-$V.apk ]; then cp android/out/ARPCADE-$V.apk "$R/" && APK=1; mkdir -p "$CHRON/Nova build" && cp android/out/ARPCADE-$V.apk "$CHRON/Nova build/"
else warn "the Android build failed — this snapshot holds NO APK (run android/build.sh to see why)"; fi
mkdir -p "$CHRON/Steam Deck build" && cp linux/out/ARPCADE-$V.AppImage "$R/" && cp linux/out/ARPCADE-$V.AppImage "$CHRON/Steam Deck build/ARPCADE.AppImage"   # (always one name there: a Steam shortcut to it keeps working)
if [ -n "$STEAM_APP" ]; then linux/steam/upload.sh && echo "  ok  Steam has the build (not live until it is set live there)" || warn "the Steam upload did not go through (run linux/steam/upload.sh)"; else echo "  --  no Steam app named in scripts/local.env: the Steam folder waits in linux/out/steam"; fi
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
  else warn "handheld $H: the install did not go through — the APK is in the snapshot"; fi; done; fi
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
    [ $ok = 1 ] && echo "  ok  iPhone: $V installed" || warn "iPhone: the install did not go through (wake the phone and run LOCK IN ARP again — it picks up here)"
  else warn "iPhone: the build failed — nothing installed (log: $DD.log)"; fi
else echo "  --  iPhone not reachable: its web part updates itself from the site"; fi
# (Build 88 audit) said only when every step went through: with a step marked !! above the build is out, but the LOCK IN is not whole
[ $WARN = 0 ] || { echo "NOT LOCKED IN: Build $V went out, but $WARN step(s) above did not go through (the lines marked !!). Run LOCK IN ARP again: it picks up after the gates"; exit 1; }
echo "LOCKED IN: ARPCADE BUILD $V"
