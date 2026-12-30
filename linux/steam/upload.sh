#!/bin/zsh
# Send the public Linux build to Steam. It arrives as a build that nobody sees: making it live is done by hand on the Steamworks site.
# Needs, in scripts/local.env (never committed): STEAM_APP=<ARPCADE's own app id>  STEAM_DEPOT=<its Linux depot id>  STEAM_USER=<the build account>, signed in to steamcmd once by hand.
#   linux/steam/upload.sh           upload linux/out/steam (made by linux/build.sh store)
#   linux/steam/upload.sh --dry     only write the two build files and show where they are
# On Steamworks, once: Installation → General → launch option for Linux: arpcade.sh · Steam Input: "Gamepad" template · supported system: Linux + SteamOS
set -e
cd "${0:A:h}/../.."; [ -f scripts/local.env ] && source scripts/local.env
V=$(grep -o "VERSION = 'arpcade-[^']*'" sw.js | cut -d- -f2 | tr -d "'")
[[ "$STEAM_APP" == <-> && "$STEAM_DEPOT" == <-> ]] || { echo "ARPCADE has no Steam app yet: put STEAM_APP and STEAM_DEPOT in scripts/local.env"; exit 1; }
[ -x linux/out/steam/arpcade.sh ] && grep -qa "\"build\": $V\b" linux/out/steam/resources/app.asar || { echo "linux/out/steam is not build $V: run linux/build.sh store first"; exit 1; }
grep -qa '"store": true' linux/out/steam/resources/app.asar || { echo "that is not the public build: stopped"; exit 1; }
D=$PWD/linux/build/steampipe; rm -rf "$D"; mkdir -p "$D/log"
cat > "$D/app.vdf" <<V1
"AppBuild" { "AppID" "$STEAM_APP" "Desc" "ARPCADE $V (Linux)" "ContentRoot" "$PWD/linux/out/steam" "BuildOutput" "$D/log" "Depots" { "$STEAM_DEPOT" "$D/depot.vdf" } }
V1
cat > "$D/depot.vdf" <<V2
"DepotBuild" { "DepotID" "$STEAM_DEPOT" "FileMapping" { "LocalPath" "*" "DepotPath" "." "Recursive" "1" } }
V2
[ "$1" = --dry ] && { echo "written: $D/app.vdf and depot.vdf"; exit 0; }
SC=${STEAMCMD:-$HOME/steamcmd/steamcmd.sh}; [ -x "$SC" ] || { echo "steamcmd is not at $SC"; exit 1; }; [ -n "$STEAM_USER" ] || { echo "STEAM_USER is missing in scripts/local.env"; exit 1; }
"$SC" +login "$STEAM_USER" +run_app_build "$D/app.vdf" +quit < /dev/null | tail -5
