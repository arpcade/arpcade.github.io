#!/bin/zsh
# Build the ARPCADE Android app (Nova and other Android handhelds). Output: android/out/ARPCADE-<version>.apk
#   ./build.sh          a test build: the Mac can inspect and time the game on the device over USB
#   ./build.sh web      the website's download: a store build with CHECK FOR UPDATES on its ABOUT page
#   ./build.sh store    a store build: inspection switched off (sign it with the store key before uploading)
#   (Build 69) ./build.sh with no word is the owner's build (his ratings and TEST on ENGINE and PRESETS, for the handhelds LOCK IN installs); ./build.sh plain is a test build without them; a store build never has them
set -e
# (Build 77) the three kinds and no other: any other word (Store, release, public) used to make a connected, inspectable build under the owner build's file name
case "$1" in ''|plain|store|web) ;; *) echo "unknown build kind '$1': ./build.sh (the owner's build), ./build.sh plain, ./build.sh store or ./build.sh web"; exit 2;; esac
# (Build 83) web = the store build in every way, and CHECK FOR UPDATES on ABOUT: the website's own download, never handed to a store (a store brings its own updates)
WEB=false; if [ "$1" = web ]; then WEB=true; set -- store; fi
cd "${0:A:h}"
export JAVA_HOME=/opt/homebrew/opt/openjdk@17; export PATH="$JAVA_HOME/bin:$PATH"
SDK=~/Library/Android/sdk; BT=$SDK/build-tools/36.1.0; JAR=$SDK/platforms/android-36/android.jar
# (Build 78, Zac 12-25) THE PERMANENT KEY: every ARPCADE APK from Build 78 on is signed with arpcade.jks (made 12-25, valid to 2076, a second copy in Arpcade-private/keys).
# A phone takes an update only when it is signed with the key it was installed with, so this key is never replaced: if it is missing the build stops
KEYS=~/Documents/Arpcade-keys; KS=$KEYS/arpcade.jks
VER=$(grep -o 'versionName="[^"]*"' AndroidManifest.xml | cut -d'"' -f2)
if [ "$1" = store ]; then DBG=(); NAME=ARPCADE-$VER-store; $WEB && NAME=ARPCADE-$VER-web; elif [ "$1" = plain ]; then DBG=(--debug-mode); NAME=ARPCADE-$VER-plain; else DBG=(--debug-mode); NAME=ARPCADE-$VER; fi
OWN=false; [ -z "$1" ] && OWN=true; [ "$1" = store ] && OWN=false   # (Build 69) the owner's tools: the build with no word only, never plain or store
rm -rf build out; mkdir -p build/assets/www build/res build/gen build/classes build/dex out
# a STORE build has no internet permission at all: it needs no connection and can make none (updates then come only as new builds through the store);
# a test build keeps it, so the handheld on the desk can pick up each website release by itself
if [ "$1" = store ]; then sed '/android.permission.INTERNET/d' AndroidManifest.xml > build/AndroidManifest.xml; else cp AndroidManifest.xml build/AndroidManifest.xml; fi
# ARPCADE MODE (the home screen that opens the game) is in the two handheld builds, the owner's and plain, never a store build:
# (Build 78, Zac 12-25) a handheld lent to a player is a perfect copy of his without the ratings: the plain build, still starting in ARPCADE
if [ "$1" = store ]; then sed -i '' '/<!-- HANDHELD/,/<!-- \/HANDHELD/d' build/AndroidManifest.xml; fi
# the game, exactly as the website ships it (minus web-only extras)
cp ../index.html ../manifest.webmanifest build/assets/www/
cp -R ../js build/assets/www/js
# (Build 76) the owner's build only: his private pack of saves, if there is one, goes in beside the game. It lives outside the repo and never enters a plain or store build
PACK=${ARP_PACK:-$HOME/Documents/Arpcade-private/pack.js}
if $OWN && [ -f "$PACK" ]; then cp "$PACK" build/assets/www/js/pack.js; sed -i '' 's|<script src="js/main.js"></script>|<script src="js/pack.js"></script><script src="js/main.js"></script>|' build/assets/www/index.html; grep -q 'js/pack.js' build/assets/www/index.html || exit 1; fi
if ! $OWN && { [ -f build/assets/www/js/pack.js ] || grep -q 'js/pack.js' build/assets/www/index.html; }; then echo "a private pack in a public build: stopped"; exit 1; fi
if $OWN; then if [ -f build/assets/www/js/pack.js ]; then echo "the owner's build, with his private pack: never to be handed out"; else echo "the owner's build, with NO private pack (none at $PACK)"; fi; fi   # (Build 77) said out loud: a missing pack used to go unsaid
mkdir build/assets/www/img; for f in device.jpg stick.png dpad.png caps.png shoulders.png logo-mark.svg favicon-32.png icon-192.png icon-512.png; do cp ../img/$f build/assets/www/img/; done
$BT/aapt2 compile --dir res -o build/res/res.zip
$BT/aapt2 link $DBG -I $JAR --manifest build/AndroidManifest.xml -A build/assets build/res/res.zip --java build/gen -o build/base.apk --min-sdk-version 24 --target-sdk-version 36
mkdir -p build/gen/io/github/arpcade; printf 'package io.github.arpcade;\n/** (Build 69) written by build.sh: true only in the owner build */\nfinal class Owner { static final boolean ON = %s; }\n' $OWN > build/gen/io/github/arpcade/Owner.java
UPD=$OWN; $WEB && UPD=true; printf 'package io.github.arpcade;\n/** (Build 83) written by build.sh: true in the website download and the owner build, never in a store build */\nfinal class Updates { static final boolean ON = %s; }\n' $UPD > build/gen/io/github/arpcade/Updates.java
javac -source 11 -target 11 -Xlint:-options -classpath $JAR -d build/classes $(find src build/gen -name '*.java')
$BT/d8 --release --min-api 24 --lib $JAR --output build/dex $(find build/classes -name '*.class')
cp build/base.apk build/unsigned.apk; (cd build/dex && zip -q ../unsigned.apk classes.dex)
$BT/zipalign -f -p 4 build/unsigned.apk build/aligned.apk
# (Build 78) it used to make a new key here when the old one could not be found, which would have locked every installed copy out of its updates
if [ ! -f $KS ] || [ ! -f $KEYS/arpcade.pass ]; then echo "the ARPCADE signing key is missing ($KS): copy it back from ~/Documents/Arpcade-private/keys, never make a new one"; exit 1; fi
P=$(cat $KEYS/arpcade.pass)
$BT/apksigner sign --ks $KS --ks-pass pass:$P --ks-key-alias arpcade --out out/$NAME.apk build/aligned.apk
$BT/apksigner verify out/$NAME.apk && echo "built out/$NAME.apk ($(du -h out/$NAME.apk | cut -f1))"
