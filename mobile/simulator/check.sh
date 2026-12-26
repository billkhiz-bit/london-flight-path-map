#!/bin/bash
# Opens the built app in iPhone simulators and photographs it. Runs on Codemagic's Mac (workflow ios-simulator-check).
#
# What it proves by itself: the app opens, its page draws (and when: drew.py), it is still open afterwards, opens a second
# time, and left no crash report. What a person must read from the pictures: the answer, iOS's own location box and its
# words. It cannot see a real phone's camera cut-out, signal or touch, nor an iOS newer than the machine's simulators,
# and its seconds are a shared Mac's, slower than a phone's.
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
OPENED=
seconds() { # since the app was last told to open; padded, so the pictures' names sort
  perl -MTime::HiRes=time -e 'printf "%04.1f", time - $ARGV[0]' "$OPENED"
}
open_app() { # <device>
  OPENED=$(perl -MTime::HiRes=time -e 'printf "%.3f", time')
  # `launch` prints "<bundle id>: <process id>"; a simulator's apps are processes of this Mac.
  PID=$(xcrun simctl launch --terminate-running-process "$1" "$ID" | awk '{print $NF}')
}
still_open() { # <what>
  if kill -0 "$PID" 2>/dev/null; then echo "ok   $1"; else echo "FAIL $1: the app is no longer running"; FAILED=1; fi
}
photo() { # <device> <name>
  xcrun simctl io "$1" screenshot "$OUT/$2.png" 2>/dev/null || echo "     no picture taken: $2"
}

watch() { # <device> <name> <seconds>: about a picture a second, each named with when it was taken
  local at
  while :; do
    at=$(seconds)
    photo "$1" "$2-${at}s"
    if [ "${at%.*}" -ge "$3" ]; then break; fi
    sleep 0.5
  done
}

check_opening() { # <device> <label>
  xcrun simctl bootstatus "$1" -b
  sleep 20 # a phone just made is busy with itself; without this the opening measures that
  xcrun simctl install "$1" "$APP"
  open_app "$1"
  watch "$1" "$2-1-opening" 25
  still_open "$2: opens and stays open"
  python3 "$HERE/drew.py" "$OUT" "$2-1-opening" || FAILED=1
  open_app "$1"
  watch "$1" "$2-2-opened-again" 12
  still_open "$2: opens a second time"
  python3 "$HERE/drew.py" "$OUT" "$2-2-opened-again" || FAILED=1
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

# The large phone opens with the Mac to itself, or its seconds are two phones' (white for over 15 on the first run). Then
# the plain one, which only opens, beside the large one's presses, in a shell of its own: its app's process id is its own.
check_opening "$LARGE" large
( check_opening "$SMALL" small; xcrun simctl shutdown "$SMALL"; exit "$FAILED" ) &
SMALL_RUN=$!
press "$LARGE" large search 18 4-search
press "$LARGE" large rankings 10 5-rankings
# Beside Kew Gardens station, the site's own example. First as a new user meets it, so iOS's box shows with our words;
# then with permission given, so the app must find the postcode. The box needs its 30 seconds: at 12, on the first run,
# the button had only just been pressed.
xcrun simctl location "$LARGE" set 51.476982,-0.285639
xcrun simctl privacy "$LARGE" reset location "$ID"
press "$LARGE" large locate 30 6-location-box
xcrun simctl terminate "$LARGE" "$ID" 2>/dev/null || true
xcrun simctl privacy "$LARGE" grant location "$ID"
press "$LARGE" large locate 30 7-location-allowed
press "$LARGE" large privacy 30 8-privacy-in-the-browser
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
