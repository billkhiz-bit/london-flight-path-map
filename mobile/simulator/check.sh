#!/bin/bash
# Opens the built app in iPhone simulators and photographs it. Runs on Codemagic's Mac (workflow ios-simulator-check).
#
# What it proves by itself: the app opens, is still open afterwards, opens a second time, and left no crash report. What
# a person must read from the pictures: that the page drew, the answer, iOS's own location box and its words. It cannot
# see a real phone's camera cut-out, signal or touch, nor an iOS newer than the machine's simulators.
#
# Usage: check.sh <path to App.app built for the simulator> <new folder for the pictures>
set -euo pipefail

APP=$1
OUT=$2
HERE=$(cd "$(dirname "$0")" && pwd)
WORK=$(mktemp -d)
ID=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$APP/Info.plist")
REPORTS="$HOME/Library/Logs/DiagnosticReports"
FAILED=0
mkdir -p "$OUT" "$REPORTS"
touch "$WORK/started"

# The newest iOS on this machine, its largest iPhone (every step) and its plainest (opening only).
xcrun simctl list -j devices available > "$WORK/devices.json"
python3 - "$WORK/devices.json" > "$WORK/picked" <<'PY'
import json, re, sys
found = {}
for runtime, devices in json.load(open(sys.argv[1]))['devices'].items():
    version = re.search(r'iOS-(\d+)-(\d+)', runtime)
    phones = [d for d in devices if d['name'].startswith('iPhone')]
    if version and phones:
        found[tuple(map(int, version.groups()))] = phones
newest = max(found)
phones = found[newest]
large = next((d for d in reversed(phones) if 'Pro Max' in d['name']), phones[-1])
small = next((d for d in reversed(phones) if d['name'].endswith('e')), phones[0])
for d in (large, small):
    print('iOS %d.%d' % newest, d['name'], d['udid'], sep='|')
PY
cat "$WORK/picked"

PID=
open_app() { # <device>
  # `launch` prints "<bundle id>: <process id>"; a simulator's apps are processes of this Mac.
  PID=$(xcrun simctl launch --terminate-running-process "$1" "$ID" | awk '{print $NF}')
}
still_open() { # <what>
  if kill -0 "$PID" 2>/dev/null; then echo "ok   $1"; else echo "FAIL $1: the app is no longer running"; FAILED=1; fi
}
photo() { # <device> <name>
  xcrun simctl io "$1" screenshot "$OUT/$2.png" 2>/dev/null
}

check_opening() { # <device> <label>
  xcrun simctl bootstatus "$1" -b
  xcrun simctl install "$1" "$APP"
  open_app "$1"
  sleep 2; photo "$1" "$2-1-opening"
  sleep 13; photo "$1" "$2-2-open"
  still_open "$2: opens and stays open"
  open_app "$1"
  sleep 10; photo "$1" "$2-3-opened-again"
  still_open "$2: opens a second time"
}

press() { # <device> <label> <step> <seconds> <picture>
  rm -rf "$WORK/copy"; mkdir "$WORK/copy"; cp -R "$APP" "$WORK/copy/App.app"
  node "$HERE/add-press.mjs" "$WORK/copy/App.app/public" "$3"
  xcrun simctl terminate "$1" "$ID" 2>/dev/null || true
  xcrun simctl install "$1" "$WORK/copy/App.app"
  open_app "$1"
  sleep "$4"; photo "$1" "$2-$5"
  still_open "$2: $5"
}

{ IFS='|' read -r _ _ LARGE; IFS='|' read -r _ _ SMALL; } < "$WORK/picked"

# Both phones at once: the plain one only opens, in a shell of its own, so its app's process id is its own too.
( check_opening "$SMALL" small; xcrun simctl shutdown "$SMALL"; exit "$FAILED" ) &
SMALL_RUN=$!

check_opening "$LARGE" large
press "$LARGE" large search 18 4-search
press "$LARGE" large rankings 10 5-rankings
# Beside Kew Gardens station, the site's own example. First as a new user meets it, so iOS's box shows with our words;
# then with permission given, so the app must find the postcode.
xcrun simctl location "$LARGE" set 51.476982,-0.285639
xcrun simctl privacy "$LARGE" reset location "$ID"
press "$LARGE" large locate 12 6-location-box
xcrun simctl terminate "$LARGE" "$ID" 2>/dev/null || true
xcrun simctl privacy "$LARGE" grant location "$ID"
press "$LARGE" large locate 22 7-location-allowed
xcrun simctl shutdown "$LARGE"
wait "$SMALL_RUN" || FAILED=1

sleep 5
CRASHES=$(find "$REPORTS" -name '*.ips' -newer "$WORK/started" -exec grep -l "$ID" {} + || true)
if [ -n "$CRASHES" ]; then
  echo "FAIL crash reports:"; echo "$CRASHES"
  echo "$CRASHES" | while IFS= read -r file; do cp "$file" "$OUT/"; done
  FAILED=1
else
  echo "ok   no crash report names the app"
fi
exit "$FAILED"
