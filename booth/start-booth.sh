#!/bin/sh
# Opens the booth in Google Chrome on macOS or Linux: the game window, then the wall window. Works offline.
# Chrome ignores --window-position for the second window of a profile, and macOS and Linux have no built-in way
# to move it. So both open as normal windows, and staff drag the wall to its screen and press F11 on each.
# CHROME=/path/to/chrome picks another Chrome.
set -eu

fail() {
  echo "The booth did not start: $1" >&2
  exit 1
}

page="$(cd "$(dirname "$0")/.." && pwd)/dist/index.html"
[ -f "$page" ] || fail "$page is missing."

chrome="${CHROME:-}"
if [ -z "$chrome" ]; then
  for try in \
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    "$HOME/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
    /usr/bin/google-chrome /usr/bin/google-chrome-stable /opt/google/chrome/chrome \
    "/mnt/c/Program Files/Google/Chrome/Application/chrome.exe"; do
    if [ -x "$try" ]; then
      chrome="$try"
      break
    fi
  done
fi
[ -n "$chrome" ] || fail "Google Chrome is not installed."

# One profile for both windows: the wall reads the matches the game saves.
fullscreen="F11"
case "$chrome" in
  *.exe)
    # Linux inside Windows (WSL) uses the Chrome of Windows, which needs Windows paths.
    page="$(wslpath -m "$page")"
    profile="$(cd /mnt/c && cmd.exe /c 'echo %LOCALAPPDATA%' | tr -d '\r')\\PanelDuel\\booth"
    ;;
  *.app/*)
    profile="$HOME/Library/Application Support/PanelDuel/booth"
    fullscreen="Control+Command+F"
    ;;
  *) profile="${XDG_DATA_HOME:-$HOME/.local/share}/panel-duel/booth" ;;
esac

path="$(printf '%s' "$page" | sed 's/%/%25/g; s/ /%20/g; s/#/%23/g; s/?/%3F/g')"
case "$path" in
  //*) url="file:$path" ;;
  /*) url="file://$path" ;;
  *) url="file:///$path" ;;
esac

# Keeps running when this terminal is closed.
open_window() {
  nohup "$chrome" "--user-data-dir=$profile" --no-first-run --no-default-browser-check \
    --hide-crash-restore-bubble --disable-background-networking --disable-component-update \
    --window-position=60,60 --window-size=1100,650 "--app=$1" >/dev/null 2>&1 &
}

open_window "$url"
# The first window must be up, so that the second one joins the same Chrome.
sleep 4
open_window "$url#wall"

echo "Two windows are open, the wall in front of the game."
echo "1. Drag the wall to the second screen, click it and press $fullscreen."
echo "2. Click the game on the main screen and press $fullscreen."
