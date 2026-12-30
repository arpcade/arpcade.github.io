# ARPCADE

An arcade inspired synthesizer. A Bazooka Zac production.

Plays at **https://arpcade.github.io** — on a phone, on a computer, or full-screen on a 4:3 handheld with a controller (add `?nova` for screen-only).

Three engines (BASS, PADS, LEAD) with 39, 39 and 48 sounds, 126 in all, played by an arpeggiator: 9 directions or 25 machines, 8 grooves, 8 levels of complexity, 4 effect racks (30 effects) and EVOLUTION, which moves them, drums, 67 FACTORY presets, and ARCADE, a rhythm game played on the arp itself.

- `index.html` — the page and the handheld
- `js/theory.js` — chords, their names, keys and progressions · `js/arp.js` — directions, grooves, complexity
- `js/synth.js` — the synth engine (on the audio thread) · `js/effects.js` — the eighteen newer effects (on the audio thread) · `js/audio.js` — the sound system: each engine's own sounds, 4 effect racks (30 effects) and EVOLUTION, which moves them, drums, limiter · `js/lab.js` — the further sound patches (with the engines' own: 33 sounds per engine)
- `js/sfx.js` — the intro and Start sounds, baked in (see Sound effects)
- `js/gfx.js` + `js/scenes.js` — the vector drawing layers and the worlds · `js/punchart.js` — the punch-in pictures · `js/retro.js` — the page's lettering · `js/main.js` — the game
- `sw.js` — the website's offline copy and its updates · `manifest.webmanifest` · `privacy.html`
- `tests/` — logic tests: `node tests/theory_test.js`, `arp_test.js`, `glyphs_test.js`, `scenes_test.js`, `progressions_test.js`, `comment_lint.js`; `drive.mjs` drives headless Chrome through the gate plans (`regress.json`, `phone_gate.json`, `layout_gate.json`, `wide_gate.json`, `launch_noskip.json`, `monkey.json`, `fx_audit.json`, `quality_gate.json`)
- `tests/regress.json` — the behaviour gate (sound, sequencer, inputs, saved settings): `node tests/drive.mjs "file://$PWD/index.html?skipintro" /tmp/gate 600 1000 tests/regress.json` must print only `ok` lines
- `scripts/publish.sh` — release: runs every gate (the logic tests, then behaviour, owner, phone, layout, text, wide, launch, monkey, audit, sound audit, quality, levels), then pushes. `scripts/publish.sh --check` runs the gates only. Bump the version first (below).
- `scripts/lockin.sh` — a whole release: publish, tag, the public APK and Linux app on the GitHub release (the page's two download buttons), snapshot, then the test devices. Which devices, which signing team and where the snapshots go are read from `scripts/local.env`, which is never committed.
- `scripts/artifact_stage.py` — stages a copy of the page for a hosted preview

© 2026 Bazooka Zac. All rights reserved.

## The version
One build number in four places: `VERSION` in `sw.js` and in `js/main.js`, `versionName` in `android/AndroidManifest.xml`, and `MARKETING_VERSION` in the iOS project.
Android's `versionCode` goes with it: the build × 1000, and it may only ever go up.

## Android handhelds (Retroid Pocket Nova and friends)
`android/build.sh` packs the game into a small Android app (`android/out/ARPCADE-<version>.apk`) that runs offline, full-screen,
and reads the handheld's buttons and sticks directly. Install with `adb install -r android/out/ARPCADE-<version>.apk`.
- `./build.sh plain` makes a test build (`ARPCADE-<version>-plain.apk`): it can be inspected over USB, and it has the internet permission so that it can look for a newer release on the website.
- `./build.sh` with no word makes the owner's build: a test build with his own tools and, where his machine has one, his private pack of saves (never in this repository). It is not for handing out.
- `./build.sh web` makes the public download: a store build with CHECK FOR UPDATES on its ABOUT page, which opens the website in the device's browser.
- `./build.sh store` makes a store build (`ARPCADE-<version>-store.apk`): no internet permission at all, inspection off. It is for app stores. `scripts/lockin.sh` attaches the `web` build to the GitHub release as `ARPCADE.apk`, signed with the same key as every other build, because a device only takes an update signed with the key it was installed with. Google Play needs an App Bundle (.aab), which this script does not make yet.
- Any other word is refused.

## Linux and Steam Deck
`linux/build.sh` packs the same game into one file for Linux PCs and the Steam Deck (`linux/out/ARPCADE-<version>.AppImage`, 64-bit Intel and AMD): full screen, controller or keyboard, no connection at all. F11 or `--windowed` gives a window. An EXPORT goes to Downloads/ARPCADE.
The three kinds are Android's: no word is the owner's build, `plain` a test build, `web` the public download (with CHECK FOR UPDATES), `store` the one for Steam, which also leaves the folder Steam takes in `linux/out/steam` (`linux/steam/upload.sh` sends it).

## iPhone and iPad
`ios/Arpcade.xcodeproj` wraps the same game files in a small native app (controller support, plays with the ring switch off, no internet needed).
It copies the game from this folder at build time.
The Release configuration is the store build: `ARP_LIVE_UPDATE = NO`, so the app never opens a connection. A test build that looks for a newer release on the website
is made by passing `ARP_LIVE_UPDATE=YES` to `xcodebuild` (`scripts/lockin.sh` does). Before shipping: set your own bundle identifier and signing team in Xcode.

## Sound effects
The intro and Start sounds are Bazooka Zac's own sound effects from Cosmic Creatures (provenance in `sfx_src/CREDITS.txt`). They ship only
baked into the app (`js/sfx.js`). The separate audio files are kept off this repository on purpose: they must never be published as
standalone files or as a pack.
