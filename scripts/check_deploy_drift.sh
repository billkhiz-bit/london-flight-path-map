#!/bin/sh
# Compare every publicly-served file against what CloudFront is actually
# serving. Exits non-zero if any surface differs.
#
# WHY THIS EXISTS (2026-08-04). Two separate incidents in one day:
#
#   * `privacy.html` was corrected in git - removing a FALSE claim that request
#     data "never leaves UK AWS infrastructure" - and then sat unpublished. The
#     live privacy policy kept telling visitors something untrue while the repo
#     said otherwise, and nothing anywhere would have noticed.
#   * `score-demo/openapi.yaml` was deployed in the morning, edited again in
#     the afternoon, and drifted a second time inside the same session.
#
# Audit finding 38 is the same defect at a larger scale: eleven live files had
# no deploy command at all, so `api/index.html` sold the product on claims the
# code no longer honoured for months. Deploy TARGETS now exist for all of them
# (`make demo-deploy` / `prototype-deploy` / `meta-deploy`), but a target only
# helps if somebody runs it. This is the check that notices when nobody did.
#
# ADVISORY, NEVER BLOCKING, and that is deliberate. Drift is the *expected*
# state between making a commit and deploying it - a blocking version would be
# red on almost every run and would be ignored within a week, which is exactly
# how the Prettier stage earned its advisory label. Honest amber beats
# decorative green and beats permanent red.
#
# Note the key mapping: the `sky-score-rewrite-index` CloudFront function
# rewrites extensionless paths to `<path>/index.html`, so `pricing.html` is
# served at `/pricing`, not `/pricing.html`. Comparing against the wrong URL
# would report permanent false drift.

set -u

# PATH TRANSLATION BACK ON (2026-10-31). The deploy commands export MSYS_NO_PATHCONV=1 for the AWS CLI; inherited
# here, it stops Git Bash translating /tmp/... for Windows programs, so curl.exe -o and python.exe wrote and read
# C:\tmp\tmp.X while md5sum read the real, empty /tmp/tmp.X: every sampled planes file and page read as DRIFT (0 of
# 25, twice, each run straight after a deploy: 30 Oct and 31 Oct; the stray downloads were found in C:\tmp). Nothing
# here calls the AWS CLI, so translation is switched back on for the whole check.
unset MSYS_NO_PATHCONV

BASE="${SMOKE_BASE:-https://d1oe4ftwutjpf.cloudfront.net}"

# "<local path>|<url path>"
# The map's source is index.html and it is served at /map/; the front page's
# source is home/index.html and it is served at / (2026-10-06, web-deploy and
# home-deploy). Comparing index.html against / would now compare the map with
# the front page and report drift on every run.
SURFACES='
index.html|map/
home/index.html|index.html
home/reports/index.html|reports/
home/reports/street/index.html|reports/street/
how-it-works/index.html|how-it-works/
about/index.html|about/
home/moved/preview/index.html|preview/
home/moved/preview/reports/index.html|preview/reports/
pricing.html|pricing
privacy.html|privacy
terms.html|terms
open-data/index.html|open-data/
open-data/underflight-boroughs.csv|open-data/underflight-boroughs.csv
open-data/underflight-boroughs.csv|open-data/sky-score-boroughs.csv
bay-area/index.html|bay-area/
bay-area/share.png|bay-area/share.png
changes.html|changes
404.html|404.html
api/index.html|api/
score-demo/index.html|score-demo/index.html
score-demo/api-docs.html|score-demo/api-docs.html
score-demo/status.html|score-demo/status.html
score-demo/openapi.yaml|score-demo/openapi.yaml
prototype/index.html|prototype/index.html
robots.txt|robots.txt
llms.txt|llms.txt
data/planes-districts-by-council.json|data/planes-districts-by-council.json
sitemap.xml|sitemap.xml
.well-known/security.txt|.well-known/security.txt
preview.png|preview.png
fonts/fonts.css|fonts/fonts.css
sw.js|sw.js
manifest.webmanifest|manifest.webmanifest
home/reports/sample-street-report-kew.pdf|reports/sample-street-report-kew.pdf
home/reports/sample-street-report-kew-top.webp|reports/sample-street-report-kew-top.webp
home/reports/sample-area-summary-norwich.pdf|reports/sample-area-summary-norwich.pdf
home/one-postcode/v2/loop.mp4|one-postcode/v2/loop.mp4
home/one-postcode/v2/still.webp|one-postcode/v2/still.webp
home/films/v1/9IJ9PDAZ5kM.webp|films/v1/9IJ9PDAZ5kM.webp
home/films/v1/PEEYjj1kbsk.webp|films/v1/PEEYjj1kbsk.webp
home/films/v1/YbIACtK644s.webp|films/v1/YbIACtK644s.webp
'
# The five before the last two since 2026-11-12 (audit I-11): pwa-deploy's service worker and manifest, and home-deploy's sample
# reports and the front page's picture of one, were uploaded and never compared, so a deploy that skipped pwa-deploy,
# or left a regenerated sample out, passed unseen.

# EVERY FILE UNDER js/, DERIVED (2026-10-12, audit 2026-10-09 M-9). Five of them
# were named above by hand while web-deploy and home-deploy upload js/api-base.js,
# every *.mjs under js/ and all of js/vendor/, so js/count.mjs (11 Oct),
# js/vendor/qrcode-generator-2.0.4.mjs and js/vendor/d3.v7.min.js were deployed
# and never compared - the list-that-omits-a-member shape. Read from the tree: a
# file here that no target uploads then reports UNREACHABLE, which is the right
# finding too.
for module in $(find js -type f | sort); do
  SURFACES="$SURFACES
$module|$module"
done

# The Bay Area noise picture is named after its own content
# (aircraft-noise-laeq-2022-<hash>.png), so that a rebuilt one cannot stay
# pinned under an old name. Its entry is therefore DERIVED from what is on
# disk: a line written here would name a file that stops existing at the next
# rebuild, and the pass would report a missing local file instead of drift.
for picture in bay-area/aircraft-noise-*.png; do
  [ -f "$picture" ] && SURFACES="$SURFACES
$picture|$picture"
done

# Underflight news (2026-12-17): one page per issue that has one, written by scripts/build_news_pages.py, so the
# entries are derived from what is on disk, like the picture above (a typed line would go stale at the next issue).
for page in news/*/index.html news/index.html; do
  [ -f "$page" ] && SURFACES="$SURFACES
$page|${page%index.html}"
done

DRIFTED=0
CHECKED=0

for entry in $SURFACES; do
  [ -z "$entry" ] && continue
  local_path=$(printf '%s' "$entry" | cut -d'|' -f1)
  url_path=$(printf '%s' "$entry" | cut -d'|' -f2)

  if [ ! -f "$local_path" ]; then
    printf '  MISSING LOCALLY  %s\n' "$local_path"
    DRIFTED=$((DRIFTED + 1))
    continue
  fi

  # Normalise line endings before hashing: this repo is mixed CRLF/LF (see the
  # 2026-07-30 gotcha) and S3 stores whatever was uploaded, so a raw byte
  # compare reports drift on files that are semantically identical.
  live_hash=$(curl -fsS "$BASE/$url_path" 2>/dev/null | tr -d '\r' | shasum | cut -d' ' -f1)
  if [ -z "$live_hash" ]; then
    printf '  UNREACHABLE      %s  (%s)\n' "$local_path" "$url_path"
    DRIFTED=$((DRIFTED + 1))
    continue
  fi
  local_hash=$(tr -d '\r' < "$local_path" | shasum | cut -d' ' -f1)

  CHECKED=$((CHECKED + 1))
  if [ "$live_hash" != "$local_hash" ]; then
    printf '  DRIFT            %s  ->  %s\n' "$local_path" "$url_path"
    DRIFTED=$((DRIFTED + 1))
  fi
done

# PAGE DRIFT IS RECORDED HERE, NOT ACTED ON YET (restructured 2026-08-31, F43).
#
# This used to `exit 1` on the spot. That made every check below it unreachable
# in the ONLY state where this script normally runs: a source tree that is
# ahead of the last deploy. Page drift is the expected condition between a fix
# and its deploy, so exiting here meant the PWA precache pass - the one that
# decides whether the app installs at all - was skipped precisely when someone
# was about to deploy, and would first be seen on the run AFTER the problem was
# introduced.
#
# A gate that stops at the first finding reports the least important one.
DRIFT_FAILED=0
if [ "$DRIFTED" -gt 0 ]; then
  printf '  %d of %d surfaces differ from the live origin. Run the matching\n' \
    "$DRIFTED" "$CHECKED"
  printf '  make target (web-deploy / demo-deploy / prototype-deploy / meta-deploy).\n'
  DRIFT_FAILED=1
fi

# A FLOOR ON THE COMPARISON ITSELF, added 2026-08-23.
#
# CHECKED was counted and never asserted, and success printed NOTHING - so a
# run that compared all sixteen surfaces and a run whose loop never executed
# were byte-identical output and both exit 0. Empty SURFACES, or move the repo
# so every local_path misses its `[ -f ]` guard, and this reports the tree as
# perfectly in sync while having opened nothing.
#
# Fourth instance of that shape in this repo, after build_aircraft_bands.py
# (blocking), build_hpi_prices.py (blocking) and refresh_crime_from_ons.py, all
# closed on 2026-08-22. Found here by watching it verify a real deploy: the
# check went from one line of output to none, which is the same thing it would
# have printed had it died before the loop.
#
# 16 is the count the SURFACES list declares. Asserted as a MINIMUM, so adding
# a seventeenth surface raises it with no edit here while a shrinking list
# reds - a fixed count would be the scheduled staleness this repo keeps paying
# for.
if [ "$CHECKED" -lt 16 ]; then
  printf 'FAIL: compared only %d surfaces, expected at least 16. The list is\n' "$CHECKED"
  printf '  short or the files are not where this script looks - either way it\n'
  printf '  reported agreement it never measured.\n'
  exit 1
fi

# ---------------------------------------------------------------------------
# THE DEPLOYED DATA FILES AND THE AREA PAGES (2026-09-02).
#
# WHY THIS EXISTS. On 2026-09-02 this script reported "5 of 16 surfaces differ"
# while the wave actually waiting to deploy had changed `data/borough-extra.json`
# and all 99 area pages - and it could not see either, because neither is a
# PAGE. It named a number and that number was over the wrong denominator, which
# is worse than saying nothing: a reader checking "is the deploy outstanding?"
# gets a confident partial answer.
#
# `borough-extra.json` is the one that matters most. CLAUDE.md's deploy section
# already says a stale copy "means wrong scores" - it carries every borough's
# crime, schools, transport, healthcare and the three continuous environment
# fields that SCORE since v3.9/v4.0 - and it is served `no-cache` for exactly
# that reason. The precache pass below sees three of these files, and only ever
# asks whether they RESPOND, never whether they match.
#
# The area pages are the second gap. `tests/area-page-freshness.mjs` compares
# them against the live API, but it reads the SOURCE files off disk, so a
# rebuild that is never deployed passes it: source agrees with the API, and the
# 99 pages a crawler actually sees still carry the old numbers.
#
# BOTH LISTS ARE DERIVED, never re-listed here - the same rule the precache
# pass below states for sw.js, and the one mobile/scripts/copy-web.mjs was
# fixed under on 2026-08-30 (F41) after a hand-written copy froze on 3 August.
# The data list comes out of the Makefile target that deploys it, so a file
# added to `data-deploy` is checked with no edit here; the area list comes from
# walking `area/`, as tests/a11y-source.mjs already does.
DATA_SURFACES=$(sed -n '/^data-deploy:/,/^[a-zA-Z0-9_-]*:/p' Makefile \
  | grep -oE 'data/[A-Za-z0-9._-]+' | sort -u)

DATA_CHECKED=0
DATA_DRIFTED=0
for local_path in $DATA_SURFACES; do
  [ -z "$local_path" ] && continue
  if [ ! -f "$local_path" ]; then
    printf '  MISSING LOCALLY  %s\n' "$local_path"
    DATA_DRIFTED=$((DATA_DRIFTED + 1))
    continue
  fi
  live_hash=$(curl -fsS "$BASE/$local_path" 2>/dev/null | tr -d '\r' | shasum | cut -d' ' -f1)
  if [ -z "$live_hash" ]; then
    printf '  UNREACHABLE      %s\n' "$local_path"
    DATA_DRIFTED=$((DATA_DRIFTED + 1))
    continue
  fi
  local_hash=$(tr -d '\r' < "$local_path" | shasum | cut -d' ' -f1)
  DATA_CHECKED=$((DATA_CHECKED + 1))
  if [ "$live_hash" != "$local_hash" ]; then
    printf '  DRIFT            %s\n' "$local_path"
    DATA_DRIFTED=$((DATA_DRIFTED + 1))
  fi
done

# The Makefile target declares 25. A MINIMUM, so adding a city's boundary file
# raises it with no edit here while a broken parse - which would silently check
# nothing - reds.
#
# Raised 17 -> 18 on 2026-09-19, when data/stations.json became the 18th
# file (2026-09-18) and this floor sat one BELOW reality for a day. A floor
# that trails the real count cannot notice the thing it exists to notice:
# at 17, stations.json could have been dropped from data-deploy and this
# pass would have compared 17 files and reported agreement. Raise the floor
# with the target, not after an incident.
#
# Raised 18 -> 25 on 2026-09-26 with the seven city aircraft-noise PNGs.
# Raised 25 -> 41 on 2026-10-19: the target had grown to 39 with no edit
# here (the floor trailed by 14, so 14 files could have been dropped
# unseen), and the two air files (breathe-london-sensors, aurn-sites) make 41.
# Raised 41 -> 42 on 2026-11-12 (audit M-25): the target uploads 42, so one could have gone unseen.
if [ "$DATA_CHECKED" -lt 42 ]; then
  printf 'FAIL: compared only %d deployed data files, expected at least 42. The\n' "$DATA_CHECKED"
  printf '  data-deploy parse is broken or the files have moved - either way this\n'
  printf '  pass reported agreement it never measured.\n'
  exit 1
fi
printf '  data: %d of %d deployed data files match the live origin\n' \
  "$((DATA_CHECKED - DATA_DRIFTED))" "$DATA_CHECKED"

# The area pages. 100 requests, run 8 at a time - sequentially this pass alone
# took longer than every other stage in this script combined, and a check people
# switch off is worth nothing. Each worker prints one line per DRIFT, so the
# count comes from the output rather than from a variable a subshell cannot
# export back.
AREA_PAGES=$(find area -name index.html -type f 2>/dev/null | sort)
AREA_TOTAL=$(printf '%s\n' "$AREA_PAGES" | grep -c . )
AREA_TMP=$(mktemp)
printf '%s\n' "$AREA_PAGES" | grep . | xargs -P 8 -I{} sh -c '
  live=$(curl -fsS "'"$BASE"'/{}" 2>/dev/null | tr -d "\r" | shasum | cut -d" " -f1)
  if [ -z "$live" ]; then printf "  UNREACHABLE      %s\n" "{}"; exit 0; fi
  local_h=$(tr -d "\r" < "{}" | shasum | cut -d" " -f1)
  [ "$live" != "$local_h" ] && printf "  DRIFT            %s\n" "{}"
  exit 0
' > "$AREA_TMP" 2>/dev/null
# `grep -c` PRINTS its count and EXITS 1 when that count is zero, so an
# `|| echo 0` fallback emitted a SECOND zero and the variable became two
# lines - which every later arithmetic test rejected as a non-integer.
# Swallow the status and keep grep's own count.
AREA_DRIFTED=$(grep -c . "$AREA_TMP" 2>/dev/null || true)
[ -z "$AREA_DRIFTED" ] && AREA_DRIFTED=0
head -8 "$AREA_TMP"
if [ "$AREA_DRIFTED" -gt 8 ]; then
  printf '  ... and %d more area pages\n' "$((AREA_DRIFTED - 8))"
fi
rm -f "$AREA_TMP"

# build_area_pages.py writes 99 borough pages plus area/index.html. A MINIMUM
# for the same reason as every other floor here: `find` matching nothing must
# not read as a clean sweep.
if [ "$AREA_TOTAL" -lt 100 ]; then
  printf 'FAIL: found only %d area pages, expected at least 100. Run\n' "$AREA_TOTAL"
  printf '  `python scripts/build_area_pages.py --write`, or this pass is\n'
  printf '  reporting agreement over a directory it could not read.\n'
  exit 1
fi
printf '  area: %d of %d area pages match the live origin\n' \
  "$((AREA_TOTAL - AREA_DRIFTED))" "$AREA_TOTAL"

# PLANES OVERHEAD (2026-10-27, a review of the go-live). data/planes/ is a
# gitignored build (~990 files, rebuilt monthly from 21 GB of tracks), shipped
# by its own `planes-deploy`, which web-deploy-all does not run: a full deploy
# could ship js/planes.mjs over last month's files, or none, and no pass here
# saw it. The TRACKED data/planes-manifest.json says what the build wrote
# (bytes + md5), so this pass reads THAT, not data/planes/, and works on a
# machine without the build. airports.json (the index every answer reads) plus
# an even sample of 24 district files: all ~990 would cost a request each.
PLANES_LIST=$(mktemp)
PLANES_BODY=$(mktemp)
# tr: Python on Windows ends each printed line "\r\n", and `read` keeps the \r, so
# every md5 compared unequal (seen on the first deploy, 2026-10-27, as 25 DRIFTs
# over files byte-identical to the manifest).
python - <<'EOF' | tr -d '\r' > "$PLANES_LIST"
import json
m = json.load(open('data/planes-manifest.json', encoding='utf-8'))
names = sorted(n for n in m if n != 'airports.json')
for n in ['airports.json'] + names[::max(1, len(names) // 24)][:24]:
    print('planes/' + n, m[n]['md5'])
# When in the day they pass (2026-12-31), the same way: its index and 12 districts.
m = json.load(open('data/planes-hours-manifest.json', encoding='utf-8'))
names = sorted(n for n in m if n != 'index.json')
for n in ['index.json'] + names[::max(1, len(names) // 12)][:12]:
    print('planes-hours/' + n, m[n]['md5'])
EOF
PLANES_CHECKED=0
PLANES_DRIFTED=0
while read -r name want; do
  [ -z "$name" ] && continue
  if ! curl -fsS "$BASE/data/$name" -o "$PLANES_BODY" 2>/dev/null; then
    printf '  UNREACHABLE      data/%s\n' "$name"
    PLANES_DRIFTED=$((PLANES_DRIFTED + 1))
    continue
  fi
  PLANES_CHECKED=$((PLANES_CHECKED + 1))
  got=$(md5sum < "$PLANES_BODY" | cut -d' ' -f1)
  if [ "$got" != "$want" ]; then
    printf '  DRIFT            data/%s\n' "$name"
    PLANES_DRIFTED=$((PLANES_DRIFTED + 1))
  fi
done < "$PLANES_LIST"
PLANES_LISTED=$(grep -c . "$PLANES_LIST" 2>/dev/null || true)
rm -f "$PLANES_LIST" "$PLANES_BODY"
# A floor, as everywhere here: an unreadable manifest must not pass as agreement.
if [ "${PLANES_LISTED:-0}" -lt 38 ]; then
  printf 'FAIL: listed only %s planes files from data/planes-manifest.json and data/planes-hours-manifest.json, expected 38\n' "${PLANES_LISTED:-0}"
  printf '  (airports.json and 24 districts; index.json and 12). A manifest is missing or unreadable.\n'
  exit 1
fi
printf '  planes: %d of %d sampled files match data/planes-manifest.json and data/planes-hours-manifest.json at the live origin\n' \
  "$((PLANES_LISTED - PLANES_DRIFTED))" "$PLANES_LISTED"

# PLANES OVERHEAD BY DISTRICT (2026-10-28). planes-overhead/ is gitignored too
# (~465 pages built from data/planes/ by scripts/build_planes_pages.py), shipped
# by its own `planes-pages-deploy`. Same shape as the pass above: the TRACKED
# data/planes-pages-manifest.json says what the build wrote, so this reads THAT,
# and works without the build. The index plus an even sample of 24 district
# pages, and the live sitemap-planes.xml must list exactly the manifest's pages
# (its dates come from the manifest, so its URL set is what can drift unseen).
PAGES_LIST=$(mktemp)
PAGES_BODY=$(mktemp)
python - <<'EOF' | tr -d '\r' > "$PAGES_LIST"
import json
m = json.load(open('data/planes-pages-manifest.json', encoding='utf-8'))
pages = sorted(p for p in m if p != 'planes-overhead/index.html')
for p in ['planes-overhead/index.html'] + pages[::max(1, len(pages) // 24)][:24]:
    print(p.removesuffix('index.html'), m[p]['md5'])
EOF
PAGES_DRIFTED=0
while read -r path want; do
  [ -z "$path" ] && continue
  if ! curl -fsS "$BASE/$path" -o "$PAGES_BODY" 2>/dev/null; then
    printf '  UNREACHABLE      %s\n' "$path"
    PAGES_DRIFTED=$((PAGES_DRIFTED + 1))
    continue
  fi
  got=$(md5sum < "$PAGES_BODY" | cut -d' ' -f1)
  if [ "$got" != "$want" ]; then
    printf '  DRIFT            %s\n' "$path"
    PAGES_DRIFTED=$((PAGES_DRIFTED + 1))
  fi
done < "$PAGES_LIST"
PAGES_LISTED=$(grep -c . "$PAGES_LIST" 2>/dev/null || true)
if curl -fsS "$BASE/sitemap-planes.xml" -o "$PAGES_BODY" 2>/dev/null; then
  SITEMAP_GAP=$(python - "$PAGES_BODY" <<'EOF' | tr -d '\r'
import json, re, sys
m = json.load(open('data/planes-pages-manifest.json', encoding='utf-8'))
want = {'/' + p.removesuffix('index.html') for p in m}
have = {re.sub(r'^https?://[^/]+', '', u) for u in re.findall(r'<loc>([^<]+)</loc>', open(sys.argv[1], encoding='utf-8').read())}
print(len(want ^ have))
EOF
)
else
  SITEMAP_GAP=unreachable
fi
rm -f "$PAGES_LIST" "$PAGES_BODY"
if [ "${PAGES_LISTED:-0}" -lt 25 ]; then
  printf 'FAIL: listed only %s planes pages from data/planes-pages-manifest.json, expected 25\n' "${PAGES_LISTED:-0}"
  printf '  (the index and 24 districts). The manifest is missing or unreadable.\n'
  exit 1
fi
printf '  planes pages: %d of %d sampled pages match data/planes-pages-manifest.json at the live origin; sitemap gap %s\n' \
  "$((PAGES_LISTED - PAGES_DRIFTED))" "$PAGES_LISTED" "$SITEMAP_GAP"
if [ "$SITEMAP_GAP" != "0" ]; then
  printf '  DRIFT            sitemap-planes.xml (%s URL(s) differ from the manifest)\n' "$SITEMAP_GAP"
  PAGES_DRIFTED=$((PAGES_DRIFTED + 1))
fi

# THE FULL MAP'S PLANES OVERHEAD LAYER (2026-11-02). data/planes-layer/ is a gitignored build (pictures drawn by
# scripts/build_planes_layer.py from data/planes/), shipped by its own `planes-layer-deploy`. Same shape again:
# the TRACKED data/planes-layer-manifest.json says what the build wrote. It is ~30 small files, so all are checked.
LAYER_LIST=$(mktemp)
LAYER_BODY=$(mktemp)
python - <<'EOF' | tr -d '\r' > "$LAYER_LIST"
import json
for n, v in sorted(json.load(open('data/planes-layer-manifest.json', encoding='utf-8')).items()):
    print(n, v['md5'])
EOF
LAYER_DRIFTED=0
while read -r name want; do
  [ -z "$name" ] && continue
  if ! curl -fsS "$BASE/data/planes-layer/$name" -o "$LAYER_BODY" 2>/dev/null; then
    printf '  UNREACHABLE      data/planes-layer/%s\n' "$name"
    LAYER_DRIFTED=$((LAYER_DRIFTED + 1))
    continue
  fi
  got=$(md5sum < "$LAYER_BODY" | cut -d' ' -f1)
  if [ "$got" != "$want" ]; then
    printf '  DRIFT            data/planes-layer/%s\n' "$name"
    LAYER_DRIFTED=$((LAYER_DRIFTED + 1))
  fi
done < "$LAYER_LIST"
LAYER_LISTED=$(grep -c . "$LAYER_LIST" 2>/dev/null || true)
rm -f "$LAYER_LIST" "$LAYER_BODY"
# A floor: index.json plus at least one city's three kinds and its district lines.
if [ "${LAYER_LISTED:-0}" -lt 5 ]; then
  printf 'FAIL: listed only %s planes layer files from data/planes-layer-manifest.json, expected 5 or more.\n' "${LAYER_LISTED:-0}"
  exit 1
fi
printf '  planes layer: %d of %d files match data/planes-layer-manifest.json at the live origin\n' \
  "$((LAYER_LISTED - LAYER_DRIFTED))" "$LAYER_LISTED"

# THE FULL MAP'S STREETS (2026-12-31). streets/ is a gitignored build of ~13,000 pictures, shipped by its own
# `streets-deploy`. The live index.json must be the one the TRACKED manifest names, and one picture a level from the
# folder it names must be there as a picture: its magic bytes, never the 200 alone.
STREETS_DRIFTED=0
STREETS_BODY=$(mktemp)
STREETS_WANT=$(python -c "import json; print(json.load(open('data/streets-manifest.json', encoding='utf-8'))['index'][1])" | tr -d '\r')
if ! curl -fsS "$BASE/streets/index.json" -o "$STREETS_BODY" 2>/dev/null; then
  printf '  UNREACHABLE      streets/index.json\n'
  STREETS_DRIFTED=1
elif [ "$(md5sum < "$STREETS_BODY" | cut -d' ' -f1)" != "$STREETS_WANT" ]; then
  printf '  DRIFT            streets/index.json\n'
  STREETS_DRIFTED=1
else
  STREETS_SEEN=0
  for square in $(python -c "
import json, sys
i = json.load(sys.stdin)
for z, rows in i['levels'].items():
    y, x = rows[len(rows) // 2][:2]
    print(f\"{i['folder']}/{z}/{x}/{y}.webp\")
" < "$STREETS_BODY" | tr -d '\r'); do
    STREETS_SEEN=$((STREETS_SEEN + 1))
    if [ "$(curl -fsS "$BASE/streets/$square" 2>/dev/null | head -c 4 | tr -d '\0')" != "RIFF" ]; then
      printf '  NOT A PICTURE    streets/%s\n' "$square"
      STREETS_DRIFTED=$((STREETS_DRIFTED + 1))
    fi
  done
  if [ "$STREETS_SEEN" -lt 6 ]; then
    printf 'FAIL: asked for only %s street pictures, expected one for each of 6 levels.\n' "$STREETS_SEEN"
    exit 1
  fi
  printf '  map streets: index.json matches data/streets-manifest.json, and %d of %d pictures asked for are live\n' \
    "$((STREETS_SEEN - STREETS_DRIFTED))" "$STREETS_SEEN"
  # What we cover, in full, and one list of names: without the first the map draws no line and, on purpose, says nothing.
  STREETS_FOLDER=$(python -c "import json, sys; print(json.load(sys.stdin)['folder'])" < "$STREETS_BODY" | tr -d '\r')
  STREETS_WANT=$(python -c "import json; print(json.load(open('data/streets-manifest.json', encoding='utf-8'))['covered'][1])" | tr -d '\r')
  if [ "$(curl -fsS "$BASE/streets/$STREETS_FOLDER/covered.json" 2>/dev/null | md5sum | cut -d' ' -f1)" != "$STREETS_WANT" ]; then
    printf '  DRIFT            streets/%s/covered.json\n' "$STREETS_FOLDER"
    STREETS_DRIFTED=$((STREETS_DRIFTED + 1))
  fi
  if [ "$(curl -fsS "$BASE/streets/$STREETS_FOLDER/names/london.json" 2>/dev/null | head -c 1)" != "[" ]; then
    printf '  NOT A LIST       streets/%s/names/london.json\n' "$STREETS_FOLDER"
    STREETS_DRIFTED=$((STREETS_DRIFTED + 1))
  fi
fi
rm -f "$STREETS_BODY"

DATA_FAILED=0
if [ "$DATA_DRIFTED" -gt 0 ] || [ "$AREA_DRIFTED" -gt 0 ]; then
  printf '  %d data file(s) and %d area page(s) differ from the live origin.\n' \
    "$DATA_DRIFTED" "$AREA_DRIFTED"
  printf '  Run `make data-deploy` and/or re-upload area/ , then invalidate.\n'
  DATA_FAILED=1
fi
if [ "$PLANES_DRIFTED" -gt 0 ]; then
  printf '  %d planes file(s) differ from their manifest. Run `python scripts/make.py planes-deploy` for data/planes/,\n' "$PLANES_DRIFTED"
  printf '  `python scripts/make.py planes-hours-deploy` for data/planes-hours/ (each refuses unless --check passes).\n'
  DATA_FAILED=1
fi
if [ "$PAGES_DRIFTED" -gt 0 ]; then
  printf '  %d planes page check(s) differ from data/planes-pages-manifest.json. Run\n' "$PAGES_DRIFTED"
  printf '  `python scripts/make.py planes-pages-deploy` (it refuses unless --check --strict passes).\n'
  DATA_FAILED=1
fi
if [ "$LAYER_DRIFTED" -gt 0 ]; then
  printf '  %d planes layer file(s) differ from data/planes-layer-manifest.json. Run\n' "$LAYER_DRIFTED"
  printf '  `python scripts/make.py planes-layer-deploy` (it refuses unless --check --strict passes).\n'
  DATA_FAILED=1
fi
if [ "$STREETS_DRIFTED" -gt 0 ]; then
  printf '  The map streets differ from data/streets-manifest.json. Run\n'
  printf '  `python scripts/make.py streets-deploy` (it refuses unless --check --strict passes).\n'
  DATA_FAILED=1
fi

# ---------------------------------------------------------------------------
# THE PWA PRECACHE SET (2026-08-31, audit F43).
#
# The 16 surfaces above are the PAGES. They are not the set that decides
# whether the app installs. `sw.js` precaches SHELL_ASSETS through
# `cache.addAll()`, which is ATOMIC: one 404 anywhere in that list and the
# service worker fails to install AT ALL, taking offline support for every city
# with it. Only 3 of the 20 entries were covered above, and this script still
# printed "all public surfaces match the live origin" - a confident all-clear
# over the exact assets whose absence breaks the PWA.
#
# The realistic way it fires is a PARTIAL deploy, which this repo has already
# had. `make web-deploy-all` runs fonts-deploy FIRST precisely because of this
# ordering, and on 2026-08-26 an invalidation failed AFTER four upload stages
# had already succeeded. Interrupt the recursive .woff2 copy and
# jetbrains-mono.woff2 is missing at the origin while every later target
# reports success.
#
# DERIVED FROM sw.js, never re-listed here. A second hand-written copy is the
# mirrored-code trap this repo has paid for three times, and
# mobile/scripts/copy-web.mjs was fixed the same way on 2026-08-30 (F41) after
# its hand-written REQUIRED_DATA froze on 3 August and shipped 2 of 13 cities.
#
# PRESENCE, not equality. Several entries are binary (woff2, svg) and the hash
# path above strips CR, which would corrupt the comparison; and `/` is
# index.html under another name, so it would always "drift". Reachability is
# also the precise question cache.addAll() asks, so this checks the thing that
# actually matters rather than the thing that is easy.
PRECACHE=$(sed -n '/SHELL_ASSETS *= *\[/,/^\];/p' sw.js | grep -oE "'/[^']*'" | tr -d "'")

PRECACHE_CHECKED=0
PRECACHE_MISSING=0
for asset in $PRECACHE; do
  [ -z "$asset" ] && continue
  code=$(curl -o /dev/null -s -w '%{http_code}' "$BASE$asset" 2>/dev/null)
  PRECACHE_CHECKED=$((PRECACHE_CHECKED + 1))
  if [ "$code" != "200" ]; then
    printf '  PRECACHE MISSING %s  (HTTP %s)\n' "$asset" "$code"
    PRECACHE_MISSING=$((PRECACHE_MISSING + 1))
  fi
done

# A FLOOR ON THIS PASS TOO, same reasoning as the one above: a regex that
# matches nothing must not read as a clean sweep. sw.js declares 20; asserted
# as a MINIMUM so a new city raises it with no edit here, while a shrinking
# list or a broken parse reds.
if [ "$PRECACHE_CHECKED" -lt 15 ]; then
  printf 'FAIL: found only %d precache assets in sw.js, expected at least 15.\n' "$PRECACHE_CHECKED"
  printf '  The SHELL_ASSETS parse is broken, so this pass checked almost\n'
  printf '  nothing while looking like it passed.\n'
  exit 1
fi

# ALWAYS REPORT WHAT THIS PASS MEASURED. The comment 60 lines above this one
# records that the surface loop used to print NOTHING on success, so a full
# run and a run whose loop never executed were byte-identical. Printing the
# count unconditionally is what stops that shape coming back here.
printf '  precache: %d of %d SHELL_ASSETS present at the origin\n' "$((PRECACHE_CHECKED - PRECACHE_MISSING))" "$PRECACHE_CHECKED"

PRECACHE_FAILED=0
if [ "$PRECACHE_MISSING" -gt 0 ]; then
  printf 'FAIL: %d of %d precached assets are absent from the origin.\n' \
    "$PRECACHE_MISSING" "$PRECACHE_CHECKED"
  printf '  cache.addAll() is atomic, so the service worker will not install at\n'
  printf '  all and the PWA is broken for every user - including the offline\n'
  printf '  launch tests/failure-path.mjs asserts. Run `make web-deploy-all`.\n'
  PRECACHE_FAILED=1
fi

# CACHE-CONTROL ON EVERY PAGE, checked at the ORIGIN (2026-09-08, audit s4;
# widened from index.html alone to every page on 2026-09-13, audit I1).
#
# A hash comparison cannot see this: a page can match byte-for-byte and
# still be served with no freshness directive, which is the state the audit
# found and this pass now prevents returning. Browsers fall back to heuristic
# caching without one, so the page can pin for an arbitrary period - and
# neither a CloudFront invalidation nor an sw.js bump reaches the browser's
# HTTP cache. This is the borough-extra.json defect, on the pages.
#
# WHY EVERY PAGE. The 2026-09-08 version checked index.html and nothing else,
# and the Makefile fix it verified stopped at the same line: the five uploads
# directly beneath it in the same target stayed bare. Measured three days
# later, NINE HTML pages served no Cache-Control at all - /privacy and /terms
# among them, so a reader could be pinned to a superseded legal document with
# no deploy able to reach them. A check scoped to the one surface that was
# fixed is a check that cannot see the siblings that were not.
#
# The set is DERIVED from SURFACES above - every HTML page plus the OpenAPI
# spec, which Swagger UI fetches with a plain GET and is therefore cached
# exactly as a page is - so a page added to the drift list is asserted here
# without a second list to keep in step. Not the non-page surfaces:
# fonts.css is deliberately cacheable for a day, and robots.txt and the
# sitemap are read by crawlers, not pinned by browsers.
#
# Asserts PRESENCE of a revalidating directive, deliberately not an exact
# string: `no-cache`, `max-age=0` and `must-revalidate` all satisfy the
# requirement, and pinning the literal would red on a defensible change.
HEADER_FAILED=0
CC_CHECKED=0
CC_BAD=0
for entry in $SURFACES; do
  [ -z "$entry" ] && continue
  local_path=$(printf '%s' "$entry" | cut -d'|' -f1)
  url_path=$(printf '%s' "$entry" | cut -d'|' -f2)
  case "$local_path" in
    *.html|*.yaml) ;;
    *) continue ;;
  esac
  CC_CHECKED=$((CC_CHECKED + 1))
  page_cc=$(curl -fsSI "$BASE/$url_path" 2>/dev/null | tr -d '\r' \
    | grep -i '^cache-control:' | head -1 | cut -d' ' -f2-)
  if [ -z "$page_cc" ]; then
    printf '  NO CACHE-CONTROL %s  (browser-pinnable)\n' "$url_path"
    CC_BAD=$((CC_BAD + 1))
  elif ! printf '%s' "$page_cc" | grep -qiE 'no-cache|no-store|max-age=0|must-revalidate'; then
    printf '  CACHEABLE        %s  (%s - does not revalidate)\n' "$url_path" "$page_cc"
    CC_BAD=$((CC_BAD + 1))
  fi
done
printf '  cache-control: %d of %d pages revalidate\n' "$((CC_CHECKED - CC_BAD))" "$CC_CHECKED"

# The floor is the number of pages in SURFACES today (nine HTML pages, the
# spec, and the shell). Same reason as the >=16 floor above: a case pattern
# that matches nothing would print "0 of 0 pages revalidate" and pass.
if [ "$CC_CHECKED" -lt 11 ]; then
  printf 'FAIL: asserted cache-control on only %d pages, expected at least 11.\n' "$CC_CHECKED"
  printf '  The page filter above has stopped matching SURFACES; fix the filter.\n'
  HEADER_FAILED=1
fi
if [ "$CC_BAD" -gt 0 ]; then
  printf 'FAIL: %d of %d pages are served without a revalidating Cache-Control.\n' \
    "$CC_BAD" "$CC_CHECKED"
  printf '  Browsers apply heuristic freshness, so those pages can pin for an\n'
  printf '  arbitrary period. Neither a CloudFront invalidation nor an sw.js\n'
  printf '  bump can evict them. Redeploy via the matching make target\n'
  printf '  (web-deploy / demo-deploy / prototype-deploy); each sets no-cache.\n'
  HEADER_FAILED=1
fi

# ONE request, several passes. The four security-header checks below all
# interrogate the same response, so fetching per header would be four
# round-trips saying the same thing - and could disagree with itself if a
# deploy landed between them.
SHELL_HEADERS=$(curl -fsSI "$BASE/index.html" 2>/dev/null | tr -d '\r')
hdr() { printf '%s\n' "$SHELL_HEADERS" | grep -i "^$1:" | head -1 | cut -d' ' -f2-; }

# SECURITY HEADERS AT THE ORIGIN (2026-09-08).
#
# These come from a CloudFront RESPONSE HEADERS POLICY, not from anything in
# this repo, so no amount of source review can tell you what is actually being
# served - and a policy is edited in a console, by hand, months apart. The
# distribution ran on the AWS MANAGED SecurityHeadersPolicy
# (67f7725c-6f97-4210-82d7-5512b31e9d03), which cannot be edited and carries no
# Permissions-Policy: those headers were not removed, that policy never had
# them.
#
# PRESENCE, not exact values, for the four below. They are a floor that must not
# silently drop when someone swaps the policy - the failure mode this pass
# exists for, and one the drift hashes above are blind to because the BODY is
# unchanged.
# permissions-policy joined 2026-09-28, when sky-score-security-headers went live.
for h in strict-transport-security x-content-type-options referrer-policy x-frame-options permissions-policy; do
  v=$(hdr "$h")
  if [ -z "$v" ]; then
    printf '  shell %s: ABSENT\n' "$h"
    printf 'FAIL: %s is not served on index.html.\n' "$h"
    printf '  Check the response headers policy on distribution EGSSPJKLFL33M.\n'
    HEADER_FAILED=1
  else
    printf '  shell %s: %s\n' "$h" "$v"
  fi
done

# X-Frame-Options is the only thing refusing to be framed: a <meta> CSP cannot,
# and the pages' `frame-ancestors 'none'`, ignored there, went on 2026-11-06
# (tests/test_meta_csp.py). The custom policy has served
# DENY since 2026-09-28. SAMEORIGIN used to be accepted as the state
# inherited from the managed policy; now it would mean the site fell back to
# that policy, so it reds. (Absent is caught by the presence loop above.)
XFO=$(hdr 'x-frame-options' | tr 'A-Z' 'a-z')
case "$XFO" in
  deny|'') ;;
  *)
    printf 'FAIL: x-frame-options is "%s", expected DENY (the custom policy).\n' "$XFO"
    HEADER_FAILED=1
    ;;
esac

# DECLARED PENDING, and the declaration is checked in BOTH directions.
#
# Same shape as ON_THE_STAGE_CEILING in backend/tests/test_route_throttles.py:
# a known-absent header is listed here with the work identified, so this pass
# does not go permanently red on outstanding console work and become a signal
# nobody reads. The other direction is the point - once the header IS served,
# this reds until it is removed from the list, so the list cannot rot into a
# permanent exemption. A header in neither the loop above nor this list is
# simply unguarded, which is why new ones belong in one or the other.
#
# EMPTY since 2026-09-28: permissions-policy was the only entry and is now
# served by sky-score-security-headers (scripts/cloudfront_security_headers.py),
# so it moved to the guarded loop above. Keep the mechanism - a future header
# awaiting console work goes here, not unguarded.
PENDING_HEADERS=""
for h in $PENDING_HEADERS; do
  if [ -n "$(hdr "$h")" ]; then
    printf '  shell %s: %s\n' "$h" "$(hdr "$h")"
    printf 'FAIL: %s is now served but is still declared PENDING.\n' "$h"
    printf '  Remove it from PENDING_HEADERS so the header becomes guarded\n'
    printf '  rather than exempt - that is what this list is for.\n'
    HEADER_FAILED=1
  else
    printf '  shell %s: pending (declared; needs the custom policy)\n' "$h"
  fi
done

# ONE verdict, covering ALL passes, so a run always reports everything it
# measured rather than stopping at whichever finding came first.
if [ "$DRIFT_FAILED" -ne 0 ] || [ "$DATA_FAILED" -ne 0 ] || [ "$PRECACHE_FAILED" -ne 0 ] || [ "$HEADER_FAILED" -ne 0 ]; then
  exit 1
fi

# EVERY COUNT, NOT ONE OF THEM. This line said "all %d public surfaces" over
# $CHECKED alone, which was 16 while the script now compares 117 - and an
# under-reported denominator is the very defect this pass was added to close
# on 2026-09-02. A summary that names one of its three passes reads as
# complete, exactly like the free-tier mirror list in template.yaml that
# omitted a mirror.
printf 'PASS: %d pages, %d data files and %d area pages match the live origin;\n' \
  "$CHECKED" "$DATA_CHECKED" "$AREA_TOTAL"
printf '  all %d precached assets present.\n' "$PRECACHE_CHECKED"
exit 0
