#!/bin/zsh
# Build the ARPCADE Linux app (Linux PCs and the Steam Deck), from this Mac. The three kinds are the Android app's own:
#   linux/build.sh          the owner's build (ratings, TEST, his private pack of saves): for his own Steam Deck, never handed out
#   linux/build.sh plain    a test build without them
#   linux/build.sh store    the public build for Steam, which brings its own updates
#   linux/build.sh web      the website's download: the same, with CHECK FOR UPDATES on its ABOUT page
# Output, in linux/out: ARPCADE-<version>[-plain|-store|-web].AppImage, one file that runs; and for the store build the folder Steam takes (steam/)
# The tools (Electron and electron-builder, each at one fixed version) live outside the repo; the first run fetches them.
set -e
case "$1" in ''|plain|store|web) ;; *) echo "unknown build kind '$1': linux/build.sh (the owner's build), linux/build.sh plain, linux/build.sh store or linux/build.sh web"; exit 2;; esac
cd "${0:A:h}"
EV=45.8.2; BV=26.18.0; TOOLS=${ARP_LINUX_TOOLS:-$HOME/Documents/Arpcade-private/linux-tools}
VER=$(grep -o "VERSION = 'arpcade-[^']*'" ../sw.js | cut -d- -f2 | tr -d "'"); [[ "$VER" == <-> ]] || { echo "no build number in sw.js"; exit 1; }
KIND=${1:-owner}; NAME=ARPCADE-$VER; [ "$KIND" = owner ] || NAME=$NAME-$KIND
if [ "$(node -p "try{require('$TOOLS/node_modules/electron-builder/package.json').version}catch(e){''}")" != $BV ]; then echo "fetching the build tools (once)"; mkdir -p "$TOOLS"; [ -f "$TOOLS/package.json" ] || echo '{"private":true}' > "$TOOLS/package.json"; (cd "$TOOLS" && npm install --save-exact --no-audit --no-fund electron@$EV electron-builder@$BV >/dev/null); fi
B=$PWD/build/$KIND; rm -rf "$B"; mkdir -p "$B/app/www/img" "$B/res" out
# the game, exactly as the website ships it (minus web-only extras)
cp ../index.html ../manifest.webmanifest "$B/app/www/"; cp -R ../js "$B/app/www/js"; rm -f "$B/app/www/js/pack.js"
for f in device.jpg stick.png dpad.png caps.png shoulders.png logo-mark.svg favicon-32.png icon-192.png icon-512.png; do cp ../img/$f "$B/app/www/img/"; done
cp main.js preload.js "$B/app/"; cp ../img/icon-512.png "$B/app/icon.png"; cp ../img/icon-512.png "$B/res/icon.png"
# his private pack of saves goes into his own build and no other; it lives outside the repo
PACK=${ARP_PACK:-$HOME/Documents/Arpcade-private/pack.js}
if [ $KIND = owner ]; then
  if [ -f "$PACK" ]; then cp "$PACK" "$B/app/www/js/pack.js"; sed -i '' 's|<script src="js/main.js"></script>|<script src="js/pack.js"></script><script src="js/main.js"></script>|' "$B/app/www/index.html"; grep -q 'js/pack.js' "$B/app/www/index.html" || { echo "the private pack is not named in the page: stopped"; exit 1; }
    echo "the owner's build, with his private pack: never to be handed out"; else echo "the owner's build, with NO private pack (none at $PACK)"; fi
elif [ -f "$B/app/www/js/pack.js" ] || grep -q 'js/pack.js' "$B/app/www/index.html"; then echo "a private pack in a public build: stopped"; exit 1; fi
node - "$B" "$VER" "$KIND" "$NAME" "$EV" <<'N'
const fs = require('fs'), [,, B, V, K, NAME, EV] = process.argv, own = K === 'owner', web = K === 'web', store = web || K === 'store';
fs.writeFileSync(B + '/app/package.json', JSON.stringify({name: 'arpcade', productName: 'ARPCADE', version: V + '.0.0', description: 'An arcade inspired synthesizer', author: 'Bazooka Zac', homepage: 'https://arpcade.github.io', main: 'main.js', arpcade: {owner: own, store, updates: own || web, build: +V}}, null, 1));
fs.writeFileSync(B + '/config.json', JSON.stringify({appId: 'io.github.arpcade', productName: 'ARPCADE', copyright: 'Bazooka Zac', electronVersion: EV, asar: true, npmRebuild: false, publish: null, toolsets: {appimage: '1.0.3'} /* the launcher that needs nothing installed: the older one asks for libfuse2, which newer Linux PCs do not have */, electronLanguages: ['en-US'], compression: 'maximum',
  directories: {app: B + '/app', output: B + '/dist', buildResources: B + '/res'}, artifactName: NAME + '.${ext}',
  linux: {target: [{target: 'AppImage', arch: ['x64']}], executableName: 'arpcade', icon: B + '/res/icon.png', category: 'AudioVideo', synopsis: 'An arcade inspired synthesizer', desktop: {entry: {Name: 'ARPCADE', Categories: 'AudioVideo;Audio;Music;', StartupWMClass: 'ARPCADE'}}},
  // the public build is shut: it cannot be run as a bare Node, and it runs its own sealed files only
  electronFuses: {runAsNode: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: !store, onlyLoadAppFromAsar: true, enableCookieEncryption: false}}, null, 1));
N
"$TOOLS/node_modules/.bin/electron-builder" --linux --x64 --projectDir "$B/app" --config "$B/config.json" > "$B/log.txt" 2>&1 || { tail -25 "$B/log.txt"; echo "the Linux build failed — log: $B/log.txt"; exit 1; }
mv -f "$B/dist/$NAME.AppImage" out/; chmod +x "out/$NAME.AppImage"
if [ $KIND = store ]; then rm -rf out/steam; mv "$B/dist/linux-unpacked" out/steam; cp steam-launch.sh out/steam/arpcade.sh; chmod +x out/steam/arpcade.sh; fi
echo "built linux/out/$NAME.AppImage ($(du -h "out/$NAME.AppImage" | cut -f1 | tr -d ' '))"
