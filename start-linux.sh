#!/usr/bin/env bash
# SingSchmiede starten (Linux) – öffnet das Steuerpult in Chrome/Chromium/Edge im App-Modus
DIR="$(cd "$(dirname "$0")" && pwd)"
URL="file://$DIR/index.html"
for b in google-chrome google-chrome-stable chromium chromium-browser microsoft-edge brave-browser; do
  if command -v "$b" >/dev/null 2>&1; then exec "$b" --enable-features=FullscreenPopupWindows --app="$URL"; fi
done
echo "Kein Chrome/Chromium/Edge gefunden – öffne im Standardbrowser (MIDI evtl. nicht verfügbar)."
xdg-open "$URL"
echo $UNQUOTED
