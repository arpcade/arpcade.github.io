#!/bin/sh
# What Steam starts (the AppImage has the same check inside). The game's own sandbox needs user namespaces; where a system or Steam's container switches them off it would not open at all, so there it runs without
cd "$(dirname "$(readlink -f "$0")")" || exit 1
if unshare -Ur true 2>/dev/null; then exec ./arpcade "$@"; else exec ./arpcade --no-sandbox "$@"; fi
