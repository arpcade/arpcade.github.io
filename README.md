# ARPCADE

An arcade inspired synthesizer. A Bazooka Zac production.

Plays at **https://arpcade.github.io** — on a phone, on a computer, or full-screen on a 4:3 handheld with a controller (add `?nova` for screen-only).

- `index.html` — the page and the handheld
- `js/theory.js` — chord library and naming · `js/arp.js` — directions, grooves, complexity
- `js/synth.js` — the synth engine (27 sounds, on the audio thread) · `js/audio.js` — the sound system: 4 effect racks (12 effects), drums, limiter
- `js/gfx.js` + `js/scenes.js` — the vector drawing layers and the worlds · `js/retro.js` — the page's lettering · `js/main.js` — the game
- `tests/` — `node tests/theory_test.js`, `arp_test.js`, `glyphs_test.js`, `scenes_test.js`, `progressions_test.js`, `comment_lint.js`; `drive.mjs` drives headless Chrome
- `tests/regress.json` — the behaviour gate (sound, sequencer, inputs, saved settings): `node tests/drive.mjs "file://$PWD/index.html?skipintro" /tmp/gate 600 1000 tests/regress.json` must print only `ok` lines
- `scripts/publish.sh` — release: runs every gate (behaviour, phone, layout, launch, monkey, sound audit, quality), then pushes. `scripts/publish.sh --check` runs the gates only. Bump the version first (four places, below).

© 2026 Bazooka Zac. All rights reserved.

## Android handhelds (Retroid Pocket Nova and friends)
`android/build.sh` packs the game into a small Android app (`android/out/ARPCADE-<version>.apk`) that runs offline, full-screen,
and reads the handheld's buttons and sticks directly. Install with `adb install -r android/out/ARPCADE-<version>.apk`.
Keep the version the same in four places: `VERSION` in `sw.js` and in `js/main.js`, `versionName` in `android/AndroidManifest.xml`, and `MARKETING_VERSION` in the iOS project.
`./build.sh store` makes a store build (inspection off). Google Play needs an App Bundle (.aab), which this script does not make yet.

## iPhone and iPad
`ios/Arpcade.xcodeproj` wraps the same game files in a small native app (controller support, plays with the ring switch off, no internet needed).
It copies the game from this folder at build time. Before shipping: set your own bundle identifier and signing team in Xcode.

## Sound effects
The intro and Start sounds are Zac's own Cosmic Creatures sound effects (provenance in `sfx_src/CREDITS.txt`). They ship only
baked into the app (`js/sfx.js`). The separate audio files are kept off this repository on purpose (`~/Documents/Arpcade-private/sfx_src`
on the build machine): they must never be published as standalone files or as a pack.
