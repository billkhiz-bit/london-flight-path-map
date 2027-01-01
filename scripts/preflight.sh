#!/usr/bin/env sh
# Underflight preflight — the pre-commit quality gate.
#
# WHY THIS FILE EXISTS (2026-07-27). The gate lied, in both directions, twice
# in one session:
#
#   * `make preflight` reported SUCCESS while running nothing at all, because
#     `make` is not on PATH in Git Bash on this machine and every check was
#     piped to `tail` — a shell pipeline exits with the status of its LAST
#     stage, so `anything | tail` is always 0. Nothing here pipes a check
#     whose exit code matters.
#
#   * The Playwright suite reported 14 failures that were all false, because
#     it runs against the LIVE CloudFront site with an uncapped worker pool.
#
# A gate that cries wolf gets ignored, and a gate that reports green while
# doing nothing is worse than having none — it is the same class of failure
# as the signup funnel sitting dead for 2.5 months behind a passing test suite.
#
# Usage:
#   sh scripts/preflight.sh              # everything
#   sh scripts/preflight.sh --skip-e2e   # skip the 3 stages needing network
#
# --skip-e2e skips ONLY the stages that need the network: the Playwright
# suite, the extension e2e, and the area-page freshness check. It does NOT
# skip the source-pointed browser gates - those serve the working tree and
# are what stop a defect reaching the deploy. It used to skip all fourteen
# and report PASS, which made it a way to get a green run by not looking.
#   sh scripts/preflight.sh --fix        # auto-fix what is auto-fixable
#
# Exit status is 0 only if every BLOCKING check passed. Advisory checks are
# reported but never change the exit code — see the note on Prettier below.

set -u

SKIP_E2E=0
FIX=0
for arg in "$@"; do
  case "$arg" in
    --skip-e2e) SKIP_E2E=1 ;;
    --fix)      FIX=1 ;;
    *) echo "Unknown option: $arg" >&2; exit 2 ;;
  esac
done

cd "$(dirname "$0")/.." || exit 2

# ONE LOG FOR EVERY RUN (2026-11-08). A run also writes its whole output to
# .preflight/last.log (gitignored), so a run started by hand can be followed,
# or read afterwards, without the caller choosing a file. The script runs
# itself again through tee. tee alone would hide the verdict - a pipeline exits
# with its LAST stage, the very lie at the top of this file - so the inner run
# writes its exit code to .preflight/last.exit and the outer run exits with it;
# no code there (the run was killed) exits 2, never 0.
#
# Where a local progress panel is installed (~/.claude/progress, Bill's
# job-progress plugin), the run also points it at this log, with the stage
# count and the time the last finished run took, read from that run's own
# log, so neither is a number typed here to go stale.
if [ -z "${PREFLIGHT_INNER:-}" ]; then
  mkdir -p .preflight
  if [ -f .preflight/last.log ]; then
    stages=$(grep -E '^  [^ ]' .preflight/last.log | grep -vE '^  (failed:|!|inconclusive:|advisory:)' \
      | grep -cE '(PASS|FAIL)\b|  (ok|deviates|INCONCLUSIVE|SKIPPED|INCOMPLETE)')
  else
    stages=0
  fi
  last_ms=$(cat .preflight/last.ms 2>/dev/null || echo 0)
  started=$(date +%s%3N)
  rm -f .preflight/last.exit
  if [ -d "$HOME/.claude/progress" ]; then
    log_path="$(pwd -W 2>/dev/null || pwd)/.preflight/last.log"
    {
      printf '{ "title": "Preflight", "log": "%s", "format": "preflight"' "$log_path"
      [ "$stages" -gt 0 ] && printf ', "total": %s' "$stages"
      printf ', "startedAt": %s' "$started"
      [ "$last_ms" -gt 0 ] && printf ', "expectedMs": %s' "$last_ms"
      printf ' }\n'
    } > "$HOME/.claude/progress/job.json"
  fi
  { PREFLIGHT_INNER=1 sh scripts/preflight.sh "$@"; echo $? > .preflight/last.exit; } 2>&1 | tee .preflight/last.log
  code=$(cat .preflight/last.exit 2>/dev/null || echo 2)
  [ -f .preflight/last.exit ] && echo $(( $(date +%s%3N) - started )) > .preflight/last.ms
  exit "$code"
fi

# Load .env so checks that need a credential can find one (added 2026-08-07).
# `score sanity` is the first: it used to hard-code the demo API key, which put
# a blocking gate on the same public 2,000/month quota as score-demo/index.html,
# and when that ran out every commit in the repo was blocked by an exhausted
# counter rather than a defect. It now needs SKY_SCORE_API_KEY from here.
#
# `set -a` exports what the file defines; the guard keeps a fresh clone without
# a .env working for every check that does not need one, rather than failing at
# startup with a message about a file the developer has not been told to create.
if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

FAILED=""
PASSED=""
ADVISORY=""
SKIPPED_NET=""
INCONCLUSIVE=""

# Run a blocking check. Output is shown only on failure, so a green run stays
# readable — but it is NEVER piped, so $? is the real status of the command.
check() {
  name="$1"; shift
  printf '  %-34s' "$name"
  out=$("$@" 2>&1)
  status=$?
  if [ $status -eq 0 ]; then
    # A GATE THAT COULD NOT RUN IS NOT A GATE THAT PASSED (2026-09-07, I10).
    #
    # Three gates deliberately distinguish "I checked and it agrees" from "I
    # could not check", and exit 0 for the second so that a missing optional
    # input does not block every commit in the repo. This runner then printed
    # PASS and threw the explanation away, because output is shown only on
    # failure - so the distinction those gates take trouble to draw was
    # erased at the last step:
    #
    #   check_openapi_matches_engine.py  returns 0 when PyYAML is absent,
    #                                    saying "INCONCLUSIVE: ... That is NOT
    #                                    the same as the spec being correct."
    #   tests/demo-key-scope.mjs         exits 0 whenever `unproven` is set;
    #                                    SKY_SCORE_FREE_TIER_KEY was unset
    #                                    locally until 2026-09-13, so the deny
    #                                    that file calls load-bearing had never
    #                                    once run - it runs now, and reads the
    #                                    429 body so a spent quota no longer
    #                                    leaves anything unproven
    #   check_quiet_estimate_error.py    returns 0 on INCONCLUSIVE
    #
    # Still not blocking - the exit code is still the gate's own answer - but
    # it prints as INCONCLUSIVE, shows the reason, and is named in the
    # summary, so a green run cannot quietly contain one.
    if printf '%s' "$out" | grep -qiE '^[[:space:]]*(INCONCLUSIVE|UNVERIFIED)\b'; then
      printf 'INCONCLUSIVE\n'
      INCONCLUSIVE="$INCONCLUSIVE|$name"
      printf '%s\n' "$out" | grep -iE '^[[:space:]]*(INCONCLUSIVE|UNVERIFIED)\b' | head -3 | sed 's/^/      /'
    else
      printf 'PASS\n'
      PASSED="$PASSED $name"
    fi
  else
    printf 'FAIL\n'
    FAILED="$FAILED|$name"
    # The check's own FAIL lines first, then its last 25: a long check's failing line can sit above the last 25
    # (2026-10-26: "WCAG source scan" printed FAIL over a tail of nothing but OKs, so the page that failed was lost).
    printf '%s\n' "$out" | grep -E '(^|[^A-Za-z])FAIL([^A-Za-z]|$)' | head -10 | sed 's/^/    ! /'
    printf '%s\n' "$out" | tail -25 | sed 's/^/      /'
  fi
}

# Run a BLOCKING check that genuinely needs the network, honouring --skip-e2e.
#
# The flag used to be a block wrapper, and it swallowed FOURTEEN stages while
# printing SKIPPED for two. Eleven of them never touched the network at all -
# they serve the working tree over a local server precisely so they gate the
# DEPLOY - so `--skip-e2e` was silently disabling the entire source-pointed
# half of the suite and then printing RESULT: PASS. That is the shape this
# repo keeps paying for: green because of what it was not looking at.
#
# A per-stage helper is used instead of a block so a skipped stage still prints
# its own line, in its own position. A stage that vanishes from the report is
# indistinguishable from a stage that passed.
net_check() {
  if [ "$SKIP_E2E" -eq 1 ]; then
    printf '  %-34s%s\n' "$1" "SKIPPED (--skip-e2e, needs network)"
    SKIPPED_NET="$SKIPPED_NET|$1"
  else
    check "$@"
  fi
}


# Run an advisory check. Reported, never blocking.
#
# INCONCLUSIVE IS NOT OK HERE EITHER (2026-09-13 audit, I8). The 7 Sep fix
# that made check() print INCONCLUSIVE instead of PASS for a gate that exits 0
# having verified nothing reached check() alone; this runner kept discarding
# output and mapping exit 0 to "ok". Two of the three gates that comment
# names run HERE - `aws perms == iam-policy.json` and `quiet estimate ==
# DEFRA` - so the permission probe that found the 3 Sep outage on its first
# run read "ok" the day the profile broke (proven: --profile no-such-profile
# prints INCONCLUSIVE, exits 0, and this printed ok). Same marker, same
# summary line as check(), so a green run cannot quietly contain one.
advise() {
  name="$1"; shift
  printf '  %-34s' "$name"
  if out=$("$@" 2>&1); then
    if printf '%s' "$out" | grep -qiE '^[[:space:]]*(INCONCLUSIVE|UNVERIFIED)\b'; then
      printf 'INCONCLUSIVE (advisory)\n'
      INCONCLUSIVE="$INCONCLUSIVE|$name"
      printf '%s\n' "$out" | grep -iE '^[[:space:]]*(INCONCLUSIVE|UNVERIFIED)\b' | head -3 | sed 's/^/      /'
    else
      printf 'ok\n'
    fi
  elif [ "$(advisory_verdict "$out")" = crashed ]; then
    # A stage that broke measured nothing, so it is reported as could-not-verify
    # (Bill's 2026-09-04 ruling), with the line that says why, never as a deviation.
    printf 'CRASHED (advisory, could not run)\n'
    INCONCLUSIVE="$INCONCLUSIVE|$name (crashed)"
    printf '%s\n' "$out" | sed '/^[[:space:]]*$/d' | tail -1 | sed 's/^/      /'
  else
    printf 'deviates (advisory, not blocking)\n'
    ADVISORY="$ADVISORY|$name"
  fi
}

# What a NON-ZERO advisory exit means, read from the stage's OUTPUT, not its exit
# code (a traceback and a measured disagreement both exit 1). Prints one word:
#   deviates   the gate ran and measured a disagreement
#   crashed    the gate itself broke, so it measured nothing
# On 2026-10-12 `fit_airport_shape.py --check` died on a tuple unpack and this
# runner printed it as "deviates" inside a PASSing preflight.
# Keyed on lines ONLY a crash prints, never on stack-like text a gate might quote:
# Python opens every uncaught exception with "Traceback (most recent call last):",
# and Node closes every uncaught one, sync or async, with "Node.js v<version>".
# `tr -d '\r'` is load-bearing: Python on Windows ends those lines in CRLF, and the
# `$` anchor matched here only because Git Bash's grep happens to drop the \r.
advisory_verdict() {
  if printf '%s\n' "$1" | tr -d '\r' | grep -qE '^Traceback \(most recent call last\):$|^Node\.js v[0-9]+\.[0-9]+\.[0-9]+$'; then
    echo crashed
  else
    echo deviates
  fi
}

echo
echo "PREFLIGHT, Underflight"
echo "===================="
echo

echo "Blocking:"

if [ "$FIX" -eq 1 ]; then
  npm run lint:fix >/dev/null 2>&1
  python -m ruff check backend/lambdas/ backend/tests/ scripts/ tests/ --fix >/dev/null 2>&1
fi

# Label was "ESLint (index.html)" until 2026-08-06, three days after the config
# and npm script grew to cover *.js, js/, scripts/, tests/, mobile/scripts/ and
# now extension/. The command was right; the label understated it, which is the
# same failure mode as a gate that overstates — either way the name stops
# describing what actually ran.
check "ESLint (10 targets)"            npm run lint
# 2026-10-31 (audit M-6): talks/ (2), open-data/, bay-area/ and every area page were uploaded by their deploy
# targets but validated by nothing; lint:html now names them (area/ as a folder, proven red on a planted page).
check "html-validate (21 pages + area/)" npm run lint:html
# The planes district pages are generated and gitignored, so lint:html cannot name them; this validates them on
# the clone that builds them. A clone without them prints INCONCLUSIVE, never PASS.
check "html-validate (planes pages)"   sh -c 'if [ -d planes-overhead ]; then npx html-validate planes-overhead; else echo "INCONCLUSIVE: planes-overhead/ is not built on this clone"; fi'
check "ruff (backend/lambdas)"         python -m ruff check backend/lambdas/
# backend/tests/ was outside every ruff target until 2026-08-04, so the suite
# that guards the score engine was the one directory nothing linted — it had
# accumulated 4 import-order errors and an S105. Same shape as the root-suite
# omission below and the single-page a11y scan: the gate looked green because
# of what it was not looking at.
check "ruff (scripts, tests)"          python -m ruff check backend/tests/ scripts/ tests/
check "pytest (backend)"               sh -c 'cd backend && python -m pytest -q'
# Root suite covers the NSPL loader, the bulk scorer and the handler contracts.
# It was absent from the gate until 2026-07-27, so 167 tests — including every
# test written that day — were never run before a commit.
check "pytest (root)"                  python -m pytest tests/ -q
check "API base-URL drift (I-N5)"      sh scripts/check_api_url_drift.sh
# Added 2026-08-03. The only check here that can catch a DATA defect: the two
# pytest suites never reach DynamoDB and Playwright asserts the site against
# itself, which is how the raster served Heathrow a quiet score of 7.5/10 for a
# week with this gate green throughout. Hits the live API, like the e2e stage.
check "score sanity (live API)"        python scripts/check_score_sanity.py
# Costs ZERO demo quota in the normal case: the two denial assertions are
# throttled at the edge and API Gateway does not meter a throttled request.
# The one metered call degrades to a warning if the funnel quota is spent,
# so this gate cannot repeat what `score sanity` did when it held this key.
check "demo key reaches only /v1/score" node tests/demo-key-scope.mjs
# Borough avgPrice and trend against HM Land Registry HPI, keyed on ONS codes.
# Placed with the offline gates rather than in the --skip-e2e block: it needs no
# browser and no live site, only data/hpi-average-prices-<vintage>.csv, which
# it fetches once per vintage and caches.
#
# The only gate that can catch a PARTIAL VINTAGE ROLL, and it was written
# because there was one. Until 2026-08-10 London's avgPrice matched HPI 2026-05
# for all 33 boroughs while its `trend` matched NO HPI month - the growth input
# was reading from a source nobody could name, under a CITY_PROVENANCE sentence
# telling B2B customers it was HPI. Nothing noticed, because both fields sit in
# TWO holders and test_borough_data_parity.py compares only the liveability
# inputs.
#
# Proven able to fail: it went red on exactly that defect, 0/33 trends agreeing,
# which is why it was not wired in here until the data agreed.
check "prices == HM Land Registry"     python scripts/build_hpi_prices.py --check --all
# Added 2026-12-19. The energy ratings per council (`context.epcDistribution`) are COUNTED once from MHCLG's
# register into data/epc-distribution.json and the score Lambda's EPC-DISTRIBUTION block; the register file holds
# addresses and is deleted after counting, so this checks the two holders against each other, every council the
# Lambda scores present, and the counts adding up (bands to the total, tenures to the bands). Offline. Proven red
# on a hand-edited block and on a missing council.
check "energy ratings == EPC count"    python scripts/build_epc_distribution.py --check
# Aircraft `impact` was the last score input with NO script behind it, and it
# was wrong: a Heathrow-calibrated distance ladder applied unweighted to
# airports up to 485x smaller, which banded Stockton-on-Tees `severe` off an
# airport carrying 173,006 passengers a year. Greater Manchester's ten bands
# were hand-assigned and no script could even reproduce them.
#
# Proven able to fail in BOTH holders: it reported 89 disagreements before the
# correction and 0 after, and it reads the site and the Lambda separately so a
# one-sided edit reds it. Four different spellings of the same record exist
# across the two files; --check parses all four, and a parser that knew only
# one silently read every borough as absent.
check "aircraft bands == geometry"     python scripts/build_aircraft_bands.py --check
# Added 2026-09-26 (methodology v5.3). London's corridors are GENERATED from
# the UK AIP into both holders; this regenerates them from the checked-in
# data/flight-procedures.json and reds if either the Lambda or index.html has
# been hand-edited away from it. Offline: the network half is --fetch.
check "flight paths == UK AIP"         python scripts/build_flight_paths.py --check
# Added 2026-10-02. The US sibling: data/us-flight-procedures.json, derived
# from the FAA's CIFP, must be internally sound (every runway opposite its
# reciprocal, measured bearing agreeing with the published magnetic one, a
# glide angle or the reason there is none), and IDENTICAL to what its zip
# derives whenever that gitignored zip is on disk. It feeds the Bay Area and New
# York route files and, since v5.6, New York's scored geometry.
# Offline: the network half is --fetch.
check "US flight paths == FAA CIFP"    python scripts/build_us_flight_paths.py --check
# Added 2026-10-16. The Bay Area's aircraft geometry (US-QUIET-BAYAREA in the
# score Lambda) is GENERATED by a fit against SFO's 29 and San Jose's 13 noise
# monitors (data/us-noise-monitors.json) with runway use counted from flight
# tracks (data/us-runway-use.json). Reds if the block was hand-edited or is
# stale, if either airport reads QUIETER than its monitors under nested
# leave-one-out, or if the real engine disagrees with the fit at any monitor.
# Offline (every input is checked in), about 6 s. Proven red three ways.
check "US quiet == airport monitors"   python scripts/measure_us_quiet_yardstick.py --check
# New York's five borough bands are DERIVED from that fitted estimate (v5.6), weighted by
# where people live; offline from the checked-in data/us-nyc-zcta.json, and it re-derives
# that file from the Census sources when they are on disk. Both holders must agree.
check "New York bands == fitted estimate"   python scripts/build_nyc_impact.py --check
# The Bay Area flight-path page states, of fifty cities, which routes pass
# overhead and how low. It is rendered from the record above, the Census
# outlines and BTS's noise picture, and this re-renders it: a new CIFP cycle,
# or a hand edit, reds here until --write is re-run. Offline, a few seconds.
check "Bay Area page == its inputs"    python scripts/build_bay_area_page.py --check
# Underflight news on the website (2026-12-17): each issue's page at /news/<YYYY-MM>/ is drawn from the issue file its
# email is sent from. Reds when a page differs from its file (an issue reworded and not rebuilt) or when a page is left
# that no issue calls for. Offline, under a second.
check "News pages == their issue files" python scripts/build_news_pages.py --check
# The Bay Area's ZIP table (2026-10-04): which city a ZIP is in, how much of
# it, and where its centre is. Re-derived from the Census files whenever they
# are on disk (data/census/, gitignored); always checked against a second
# source that IS on disk, the city outlines, so a table pairing ZIPs with the
# wrong cities reds even on a fresh clone. Offline, under a second.
check "Bay Area ZIPs == Census, site == API" python scripts/build_bayarea_zips.py --check
# New York on the front page (2026-10-06): its borough rows are the score engine's, and
# its noise picture the one the file names. Offline: reads the Lambda and the files only.
check "New York front page == engine"  python scripts/build_nyc_front.py --check
# The Bay Area's front-page cards (2026-11-07): each city's score is the engine's, its inputs in the records
# builder's own words with their sources and years. Offline: reads the Lambda and the committed readers' files.
check "Bay Area front page == engine"  python scripts/build_bayarea_front.py --check
# The Bay Area on the LIVE map (2026-10-05): its outlines, facts, airports and
# routes, re-derived from the /bay-area/ page builder's own functions and
# compared with data/us-bayarea-cities.json and the BAYAREA-MAP block.
check "Bay Area map data == page"     python scripts/build_bayarea_map_data.py --check
# The neighbourhood and ZIP tiers beneath it, measured by the same page functions.
# Re-measures the stored outlines offline; re-derives them too when the DataSF and
# Census source files are on disk (data/datasf/, data/census/, both ignored).
check "Bay Area tiers == page"        python scripts/build_bayarea_areas.py --check
# The Bay Area's 50 city records in the score Lambda (2026-10-22, release 2): the BAYAREA-BOROUGHS block and the
# California anchors, joined by GEOID from the readers' committed files. Offline and exact, so blocking: a hand
# edit, or a reader re-run without --write here, reds. Since 2026-11-07 the same records are the site's too
# (index.html BAYAREA-RECORDS, which the full map scores from), held by the same check.
check "Bay Area records == readers"   python scripts/build_bayarea_records.py --check
# Each city's DEFRA aircraft PNG must exist, paint pixels, and be positioned at
# the box it was rendered for (2026-09-26). A transparent PNG would be marked
# loaded and advertised under a decibel scale; a hand-edited box would slide
# the contours off their airport. Offline: the PNGs and their JSON are checked in.
check "aircraft rasters == DEFRA renders" python scripts/build_aircraft_rasters.py --check
# The COVID-year understatement is PUBLISHED as a measured figure (legend, API
# page, METHODOLOGY). Every page must quote what data/covid-understatement.json
# holds, so a re-measurement cannot leave a stale number live. Offline; the
# DEFRA re-measurement half is INCONCLUSIVE without the gitignored GeoTIFF.
check "COVID understatement == pages"   python scripts/measure_covid_understatement.py --check
# DEFRA's AURN reference monitors (2026-10-13), held in data/aurn-sites.json for
# the "nearest official monitor" line. Offline: the year must be PCM_YEAR, so an
# air-quality roll reds this until it is re-fetched; UK-AIR's attribution word
# for word; the 75% capture floor; and a usable site inside EVERY covered city,
# because a count floor says how many sites survived, never which.
check "AURN monitors keep their rules"  python scripts/fetch_aurn.py --check
# Breathe London's sensors (2026-10-19), held in data/breathe-london-sensors.json
# for the "nearest sensor" line (London only). Offline: the window is the 12
# months before the fetch month, the attribution word for word, the 75% capture
# floor, each sensor inside the borough it is filed under, a usable sensor in
# EVERY borough, and the API key (read from .env) nowhere in the file.
check "Breathe London keeps its rules" python scripts/fetch_breathe_london.py --check
# The front page's coverage strip (2026-10-19), generated from the score Lambda's
# registry: offline, the markup between its markers equals a fresh derivation, and
# its UK numbers add up to the page's own "97 council areas in 13 UK city regions".
check "coverage strip == registry"   python scripts/build_coverage_strip.py --check
check "how-it-works == the engine"   python scripts/build_how_it_works.py --check
# The audience list is ONE source written into the front page and /about/ (2026-10-22): a hand edit to
# either copy is the drift this exists to catch.
check "who it is for == one list"     python scripts/build_who_for.py --check
# The front page's picture of the sample street report (2026-11-03): made from the PDF by its builder, never by hand;
# offline, the PDF and the picture are the ones it recorded, and the page sizes the picture as it is.
check "report picture == the sample PDF" python scripts/build_report_still.py --check
# The sample's FIGURES (audit I-10, 2026-11-12): its printed reference and headline recomputed from today's API answer,
# AIRAC and planes counts, so a data roll that leaves the public sample stale goes red here. Network: INCONCLUSIVE offline.
net_check "sample report == today's figures" node scripts/check_sample_report.mjs
# Borough crimeRate against ONS Table C4, all eleven CITY_PFA cities in one
# run. The --check has existed since 2026-08-03 and no preflight stage ever
# ran it - crime was one of three scoring inputs whose check sat outside the
# gate - and until 2026-08-24 it could exit 0 having compared ZERO boroughs,
# so wiring it in without the per-city floor would have gated nothing.
#
# Same data-dependency shape as the HPI stage above: needs only
# data/ons_pfa_tables_<EDITION>.xlsx, which load_table() fetches once from ONS and
# caches. Measured 2026-08-24: 1.7s for all eleven cities with the workbook
# cached. Proven able to fail per city: a renamed London borough key floors
# london while the other ten still compare, and the run exits 1.
check "crime == ONS Table C4"          python scripts/refresh_crime_from_ons.py --check --all
# THE ONLY FLOOD GATE THAT CROSSES A SOURCE BOUNDARY.
#
# `build_borough_bands.py --check` re-derives each borough's flood percentage
# by sampling the same GeoTIFF the published figures came from, so the two
# things it compares are the file and itself. It reported agreement for the
# entire period the mosaics were mis-georeferenced - flood was SCORED from
# 26 Aug and banded on the map from 11 Aug, wrong in 10 of 11 cities, with
# every gate green. A re-derivation is not a verification.
#
# This asks the Environment Agency's own GetFeatureInfo what it publishes at a
# British National Grid coordinate and compares it to what our raster says
# there. Samples are drawn from the ERODED INTERIOR of each class, because
# uniform sampling would be another check that cannot fail: 93% of a mosaic is
# `none`, and a random point agrees on both sides whatever the georeferencing.
#
# net_check: it needs the network. Proven red against the pre-2026-08-30
# mosaics and green against the re-fetched ones - run it with --mosaic-dir
# pointed at a backup to reproduce that.
# --per-class 4, not the script default of 6. Measured 2026-08-30: at 6 this
# stage took ~25 minutes inside preflight, which is long enough that someone
# reaches for --skip-e2e, and a gate that gets skipped protects nothing. 4 is
# still one above the MIN_COMPARED floor of 3, and the top-up pass adds more
# points when the service throttles, so the cut costs evidence only when the
# service is healthy - exactly when the extra points were least needed.
#
# CONTENT-CACHED since 2026-09-09, and the numbers are why: a cold run is
# 17m28s and a warm one 1m24s, measured back to back. That tax was paid four
# times in a single session, which is the pressure that makes someone reach
# for --skip-e2e - and a gate that gets skipped protects nothing.
#
# A cache is also how a gate quietly stops checking, so it is built to fail
# toward MORE verification: keyed on each mosaic's sha256 (plus --per-class
# and --seed, since a cached run at 4 says nothing about one at 12), one
# ROTATING city verified every run whatever the cache says, a 7-day hard
# expiry, passes only, and an unreadable cache verifies everything. All of
# those were proven: corrupt, wrong-shape and 8-day-old caches each return
# zero entries, a tampered key re-verified that city alone, and the rotation
# covers all eleven cities across eleven consecutive days. The run also fails
# outright if NO city reached the service, which the rotation should make
# impossible - asserted because the construction is what a future edit would
# remove. Pass --no-cache to force a full run.
net_check "flood == EA service (georef)" python scripts/check_flood_georef.py --all --per-class 4
# The OUTPUT check the Manchester incident needed and nothing had. Input parity
# (tests/test_borough_data_parity.py) passed throughout that defect, because
# both holders HELD the data and the site never loaded it into the object it
# scores from - all ten boroughs were adrift by up to 1.5 points with nothing
# raised. This drives the real page and reads the number it renders.
#
# Runs against SOURCE, so it gates a deploy; tests/site-api-parity.mjs is the
# live counterpart and catches a bad one. It is also the gate a city must pass
# before leaving BACKEND_ONLY_CITIES, which is a one-way door.
# Proven able to fail: a single site-side band edit reds it at -3.8.
check "site == Lambda (91 boroughs)"   node tests/borough-score-parity.mjs
# New York's quiet is FITTED to the Port Authority's monitors (2026-10-16) and the fit
# is written into both holders; the fit script's --check holds the two data blocks,
# this holds the ARITHMETIC of both site ramps against calc_postcode_quiet at 713
# grid points and every curated neighbourhood. A borough cannot see it: New York's
# boroughs score from their impact band. Proven red three ways on site-only edits
# (a size, the majors list, the lobe's behind-the-runway test).
check "New York quiet: site == Lambda"   node tests/us-quiet-site-parity.mjs
# "Avoid aircraft noise" in Find areas reads how many routes on the map cross each council area
# (audit 2026-10-16 I-3). The counts are the page's own routesAcross(), run by the builder in a
# browser over the working tree; a changed route, outline or AIP cycle reds this until rewritten.
check "area route crossings == page"   node scripts/build_area_route_crossings.mjs --check
# The 285 curated postcode-district labels are the one output of the
# neighbourhood builder that nothing downstream can contradict: a wrong price
# reds "prices == HM Land Registry", a wrong borough shows up as a borough with
# no neighbourhoods, but "L8: Chelsea" would simply render. This asserts every
# label against that district's own published MSOA names, so a name that
# belongs somewhere else cannot ship.
#
# Reads data/district-msoa-names.json, which is checked in for this reason -
# the check needs neither the 806 MB NSPL nor a network.
#
# Proven able to fail in both directions: a transplanted name ("BS8: Didsbury")
# reds it, and so does a dict keyed to a city nobody looks up, which is how 163
# of the names were dead on arrival while the check still read all-green.
check "area names == MSOA names"       python scripts/build_city_neighbourhoods.py --check-names
# Added 2026-09-03, closing audit F2 and F3 (29 Aug), which had been open five
# weeks. score-demo/openapi.yaml is the artefact integrators generate clients
# from, and it contained the string `env` ZERO times while every UK response
# outside Cardiff and New York carried the component - so a strict client
# flagged an undocumented field on all of them and a lenient one dropped
# 0.14-0.18 of the score. It also declared `enum: [london, nyc]` while the API
# served THIRTEEN cities.
#
# BLOCKING, and it needs no network: the expectation is derived in-process from
# app.PERSONAS / app.CITIES / app.METHODOLOGY_VERSION and from borough queries
# the Lambda answers from its own tables. A published contract should not be
# deployable while it describes an engine that does not exist.
#
# It finds enums by RECURSIVE WALK keyed on contents, never by known path,
# because the spec's own comment records that "three enums in this spec listed
# personas and only one was complete". That paid immediately: it found a FOURTH
# city enum (BatchRequest) that the hand fix had missed. Proven red five ways,
# including one-enum-short-with-three-complete and a no-enums-matched floor.
check "openapi == score engine"        python scripts/check_openapi_matches_engine.py
# METHODOLOGY section 6 is the reproduction procedure a B2B auditor runs,
# and README calls that document "the document that closes B2B audits". The
# example has broken its own reproducibility claim THREE times: twice on
# 2026-08-03, and then across v3.2..v4.0 while asserting `quiet: 5.0` and a
# total of `6.4` when the API returned 6.4 and 6.7 - the two transposed,
# every borough input beside them stale, under a closing sentence saying
# "The methodology is reproducible against the live API".
#
# Each correction was written as a dated note BESIDE the old text, so the
# old text survived every time. Re-derives every input, both cohort bounds,
# the components, the weights and the final arithmetic from the engine.
# `quiet` is deliberately exempt - it is raster-resolved at this postcode
# and needs DynamoDB - but the gate asserts the document SAYS so, which is
# the claim that was wrong. No network, so it blocks. Proven red on a
# transposed score and on a stale input.
check "worked example reproduces"      python scripts/check_worked_example.py
# Author preference, enforced 2026-08-03: no em dashes on any deployed page.
# 184 were removed in one pass; a gate is the only thing that keeps them out.
check "no em dashes (all pages)"       sh scripts/check_no_em_dash.sh

# privacy.html §2d promises 30-day log retention. This asserts AWS actually
# does that. BLOCKING, and currently RED on purpose.
#
# The repo is PUBLIC, so a claim in privacy.html is published on push, not on
# deploy — which is why this guards the commit and not just the CloudFront
# upload. The previous claim ("7 days") was never true at any point in the
# project's life and survived for months precisely because nothing compared the
# document to the infrastructure.
#
# There are two honest ways to make this green, and no bypass flag:
#   1. apply the retention policy (console: DRAFT_security_retention_passage.md §1)
#   2. revert §2d to the interim wording in that file's §2b, Version B
check "log retention == privacy.html"  sh scripts/check_log_retention.sh

# Fonts were self-hosted on 2026-08-05 to close a UK GDPR Chapter V item (every
# page load transferred the visitor's IP to Google in the US). That touched the
# CSP on nine pages, and every way it can break is SILENT: a bad path, a
# too-strict font-src, or a variable font declared with too narrow a weight
# range all still render a plausible-looking page in a fallback font.
#
# Serves the repo locally, so this validates SOURCE and runs before a deploy.
# Proven able to fail: with fonts/inter.woff2 removed it exits 1 on a 404.
check "self-hosted fonts (9 pages)"    node tests/fonts-selfhosted.mjs

# The extension's coordinate extraction is the only code in the repo that reads
# a third party's markup, and it fails SILENTLY — a Rightmove redesign turns
# every listing into "no panel" with no error raised anywhere. Wired in on the
# day it was written rather than left as a file nothing runs. It needs no jsdom;
# extract.js touches four DOM surfaces and the suite shims exactly those.
#
# This proves the code is not broken. It CANNOT prove Rightmove still looks like
# the fixtures — only a browser can, via scripts/build_extraction_probe.sh.
check "extension extraction"           node tests/extension-extraction.mjs
# The panel's Environment section rendered from documented /v1/environment
# shapes, in a real Chromium page with the boot call stripped. Added 2026-09-10
# with the surveyed-quiet road state (roadNoiseBelowDb -> "< 40 dB Lden"): the
# e2e below drives real listings against the LIVE endpoint and neither fixture
# sits on a surveyed-quiet postcode, so nothing else can reach that row. Proven
# red against the pre-change panel.js. Needs no network.
check "extension panel per env state"    node tests/extension-panel-render.mjs

# The three stages below that need the network are marked with net_check.
# Everything else here runs against the working tree and must NOT be
# skippable: these are the gates that stop a defect reaching the deploy.
# --workers=2 is load-bearing, not tuning. The suite's baseURL is the live
# CloudFront site; at the default worker count the parallel burst produces
# timeouts indistinguishable from real assertion failures (measured
# 2026-07-27: 14 failed / 2 passed at default, 16 passed at --workers=2).
net_check "Playwright e2e (--workers=2)" npx playwright test --workers=2 --reporter=line

# Loads the extension into a real Chromium and drives it against a fixture
# served AT the rightmove.co.uk URL, so the content script's match pattern
# fires without a single request reaching Rightmove. Grouped under --skip-e2e
# because it launches a browser and calls the live /transport and /nhs.
#
# It cannot run under Playwright's normal headless mode: that uses
# chromium_headless_shell, which does not load extensions at all, so every
# assertion would fail for reasons unrelated to the code. The suite passes
# --headless=new itself.
net_check "extension e2e"             node tests/extension-e2e.mjs

# Loads the live site at ten viewports, 320px to 1920px, and fails on
# horizontal overflow OR on a control stranded past the viewport edge with no
# scrollable ancestor. The first is the failure that matters on a phone and
# the one least likely to be noticed otherwise: the page still works, it just
# drifts sideways, and nobody testing at 1440px will ever see it.
#
# The second was added 2026-08-11 because the first could not see it. The
# audit had always BUILT a list of clipped elements and only PRINTED it when
# the page itself scrolled sideways — so the city chips, clipped by the map
# container's overflow:hidden, left this stage reading "ok" at all ten
# viewports while three of eight UK cities could not be tapped at 320px.
# Proven red against the pre-fix live site (5 of 10 viewports) and green
# against the fixed source.
#
# Tap-target findings are printed but do not fail the run. They need judgement
# rather than a threshold — the site footer is 8px uppercase chrome, hidden
# entirely below 900px, and forcing it to 24px would triple its height to fix
# a desktop-only mouse target. A gate that demanded that would be overruled
# every time it fired, which is how a gate stops being read.
#
# SPLIT ACROSS SOURCE AND LIVE on 2026-08-11, the same split a11y already
# makes (tests/a11y-source.mjs blocking, the CloudFront spec catching a bad
# deploy). The BLOCKING run is against the working tree and lives in the
# local-server block below; the live run is ADVISORY, at the bottom.
#
# The reason is not convenience. Pointed at live, this stage goes red on a
# tree that has ALREADY FIXED the defect and stays red until a deploy, so
# "do not commit past a red gate" would forbid committing the fix for the
# very thing it is complaining about. Blocking on source gates the deploy;
# the advisory live run keeps reporting production's real state, which is
# exactly what `deployed == source` is already advisory for.

# LOCAL smoke, and the distinction from every other e2e stage here is the
# point: those hit the DEPLOYED site, so a broken index.html in the working
# tree passes all of them. tests/smoke-local.mjs has existed since the
# 2026-07-30 vendoring work and was in no gate at all — the one test that
# could catch a regression before it shipped was the one nothing ran.
#
# It loads the working tree over a throwaway static server, paints London, NYC
# and Greater Manchester in detail, and asserts the CITY_DATA registry rejects
# an unknown city instead of silently serving London's data under its name.
#
# The count that used to be in this label was load-bearing and went stale
# anyway: it read "both cities" through the session in which Greater
# Manchester became the third, then "3 cities" while the app carried NINE, so
# six cities sat outside the only pre-deploy registry gate. The registry
# assertions inside now ENUMERATE CITY_DATA rather than naming three cities,
# and "every city switches" below covers rendering, so there is no longer a
# number here to fall behind.
smoke_port=8123
python -m http.server "$smoke_port" --bind 127.0.0.1 >/dev/null 2>&1 &
smoke_pid=$!
# Wait for the socket rather than sleeping a guessed interval.
smoke_tries=0
until curl -sf "http://127.0.0.1:$smoke_port/index.html" -o /dev/null; do
  smoke_tries=$((smoke_tries + 1))
  [ "$smoke_tries" -gt 30 ] && break
  sleep 1
done
check "local smoke + registry"        node tests/smoke-local.mjs
# DEGRADED PATHS: a stalled network, an offline launch, and a partial TfL
# outage. Wired in 2026-08-27, having been in NO gate at all since it was
# written - not preflight, not package.json, not the Makefile. The one file
# dedicated to "the fallback shipped untested" was itself untested, and it
# had been dying on Node 24 partway through (a route aborted after unroute
# -> unhandled rejection -> fatal), exiting 1 having run 10 of 19 checks.
# That reads as a FAILING gate rather than a crashed one, which is the same
# shape as the undici crash that had `responsive, source` reporting FAIL on
# zero pages.
#
# Pointed at SOURCE, not live, for the reason spelled out above this block:
# against CloudFront it reds on a tree that has already fixed the defect and
# stays red until a deploy, so "do not commit past a red gate" would forbid
# committing the very fix it is asking for. Blocking on source gates the
# deploy. The trade is that Chromium ignores offline emulation on loopback,
# so the two offline-paint checks pass spuriously here; "nyc geojson is
# precached" is the one that genuinely reds locally, and it is the assertion
# that actually guards cache.addAll() being atomic.
check "degraded + offline fallbacks"  env "SMOKE_BASE=http://127.0.0.1:$smoke_port" node tests/failure-path.mjs
# Both ported from the core-cities spike branch with the country tier, and
# both serve the repo themselves rather than reusing the server above.
# locator-verify is proven able to fail: remove data/uk-locator.json and
# London and Manchester report markers=0 land=0.
check "locator inset"                 node tests/locator-verify.mjs
check "selector tiers do not overlap" node tests/selector-widths.mjs
# A computer's one bar, city menu and line of links (they covered 29% of the map), a phone's city filling its width, and no
# flight dot in the corner with motion off.
check "map controls out of the way"   node tests/clear-map.mjs
# Clicks EVERY chip in CITY_DATA and asserts the city renders the number of
# outlines its own boundary file declares, with no page error. Added
# 2026-08-11: nothing in the suite had ever clicked a city chip, and two
# defects were living in that gap on the LIVE site — a second registry that
# held three cities while CITY_DATA held nine, and corridors ported from the
# Lambda under its `coords` key when the renderer reads `.coordinates`.
# Six of nine cities threw on selection and every gate was green.
#
# Deliberately data-driven, unlike the stage above: no count to keep in step,
# so city ten is covered the day it is added. Both defects re-proven red.
check "every city switches"           node tests/city-switch.mjs
# The first city whose records were FACTS, not scores: card, ranking, ZIP and
# name search, on screen, at desktop and phone width (2026-10-05); since
# 2026-11-07 the card and the ranking carry the API's score on US scales.
check "Bay Area: facts and scores"    node tests/bayarea-map.mjs
# The legal pages must be reachable from the homepage on a phone. From
# 2026-08-28 to 2026-09-07 the mobile web homepage rendered exactly ONE
# visible link - the skip link - because `.is-tabbed .sheet-footer` was
# written when `.is-tabbed` meant "native app" and kept applying after it
# came to mean "any phone". No /privacy, no /terms, no /pricing, at any
# phone width, in any state.
#
# Nothing could see it: responsive.mjs's four detectors are all about a
# control that IS rendered, and axe has no rule for a link that used to be
# here. This asserts REACHABILITY, which nothing else in the suite did.
# Both directions - the native sim must still hide the web footer, or
# deleting the native rule outright would pass. Proven red against the
# original defect: 1 visible link at four viewports.
check "legal links reachable on a phone" node tests/mobile-legal-links.mjs
# The result card's close button, AFTER the card has been scrolled (audit M-9,
# 2026-09-25). The card is its own scroller since 2026-09-24 and the button
# was absolute inside it, so it scrolled to y=-3666 on a long result; every
# other gate measures a state at its initial scroll position, where the button
# is fine. Real CDP touch drags, and it asserts the card MOVED before judging
# the button. A net_check because reaching a result resolves the postcode
# through api.postcodes.io. Proven red 3 of 3 viewports on the pre-fix CSS.
net_check "result close survives a scroll" node tests/result-close-reachable.mjs
# TWO ORPHANED GATES, WIRED IN 2026-09-07. Both existed, both worked, and
# neither was in any runner - the 5th and 6th found orphaned in this repo
# after failure-path, native-sim-render and live-mobile-verify.
#
# `pwa-check` was referenced ONLY from the Makefile, and `make` is not on
# PATH in Git Bash on this machine, so it had never run here at all. What
# kept it out was a hardcoded port; it honours SMOKE_BASE now, like every
# other source-pointed gate, and reuses the server started above.
#
# `changes-why` reads the LIVE /changes page, so it is a net_check. Running
# it for the first time found a stale assertion rather than a defect: it
# asserted the copy contains "market fell", which pins a direction word to
# whichever quarter is being shown. The mean trend moved -3.35% -> -3.03%
# this vintage, so the market did NOT fall, the page correctly stopped
# saying it had, and the gate was red on a page that was right. It now
# asserts the move is QUANTIFIED, which holds in any direction.
check "PWA installable (manifest + SW)" env "SMOKE_BASE=http://127.0.0.1:$smoke_port" node tests/pwa-check.mjs
net_check "changes page explains why"  node tests/changes-why.mjs
# DOES THE MAP FIT THE BOX IT IS DRAWN IN? Added 2026-08-24.
#
# "every city switches" counts outlines, and the count is right whether or
# not you can see them. responsive.mjs asks whether the DOCUMENT overflows
# and whether a CONTROL is stranded, covered or clipped - and an SVG path
# drawn outside its own SVG box is none of those. So every gate here was
# green while 41% of London rendered off-screen at 320x568, Heathrow 140px
# past the left edge, in all eleven cities. 53 of 90 city/viewport
# combinations were failing.
#
# Asserts both directions: nothing may spill outside the box, and the
# geography must fill a floor of it - "nothing is clipped" is otherwise
# satisfiable by drawing the map tiny. Includes a LANDSCAPE viewport,
# which is where the old code took its desktop branch and failed in the
# vertical axis while every portrait phone failed in the horizontal one.
check "map fits its box"              node tests/map-fit.mjs
# THE WEB/NATIVE LAYOUT SPLIT. Wired in 2026-08-31 closing audit F31; before
# that this file and tests/live-mobile-verify.mjs were in NO RUNNER AT ALL -
# the third and fourth orphaned gates found in this repo, after failure-path
# (27 Aug) and the two here. A test nobody runs is not a gate, it is a file.
#
# It renders index.html in three contexts and they must DIVERGE: the Capacitor
# shim gets the native redesign, plain web at <=900px gets the tabbed layout,
# `?tabbed=0` still gets the classic bottom sheet, and 1440px keeps the
# two-column grid. Only the web-mobile context used to assert anything - the
# native and desktop halves measured, printed and compared NOTHING, so the App
# Store layout could break in any way and the file still exited 0.
#
# Proven able to fail, both new halves, against real defects in index.html:
# collapsing `grid-template-columns: 1fr 400px` to `1fr` reds DESKTOP, and
# suppressing `classList.add('is-native')` reds NATIVE. index.html was restored
# byte-identically (sha256 verified) after each.
#
# No network and no server: it loads index.html over file://.
check "web/native layout split"       node tests/native-sim-render.mjs
# The app's "Score where I am" says how every tap ended (iOS 1.0.22, 2026-11-26): no UK postcode, GPS refused, a
# postcodes.io outage, a postcode found; busy through aria-disabled with focus kept. Under a Capacitor shim over
# file://, postcodes.io answered in the page, nothing else reached. Proven red on master's page (9 checks).
check "app: Score where I am says why"  node tests/native-locate-me.mjs
# In the app, a link to another page of the site opens the SITE's page (2026-12-25): Capacitor answers /privacy with the
# app's own page, so every such link only started the map again. Every link the page ships, one drawn later, and one
# really followed; on the web none is touched. Proven red on master's page.
check "app: links reach the site"      node tests/native-links.mjs
# Types a real postcode in a NON-LONDON city, which nothing had ever done.
# "every city switches" clicks the chip and checks the MAP;
# borough-score-parity compares SCORES. Both passed while nine UK cities
# answered an area search with "NYC subway data coming soon".
check "UK cities get UK panel content" node tests/uk-city-panel.mjs
# The full map's search guide (2026-11-11): the light under 5 s, reduced motion, the phone's chips, when it ends and is
# remembered, and every place a city's words name found by the search.
check "map search guide + Try chips"    node tests/search-guide.mjs
# A postcode no city covers must be TOLD so, never analysed against the city on
# screen (2026-09-26: a user near Norwich was told Heathrow/Stansted was his
# nearest airport and that aircraft noise was low). Also holds all 86 covered
# boroughs' postcodes.io spellings to their own city ("St. Helens" did not).
# postcodes.io is stubbed, so this needs no network.
check "outside coverage is said, not analysed" node tests/outside-coverage.mjs
# A phone on its side shows the ANSWER, and a map you can use beside it (2026-12-10). With an answer open at 568x320 the
# card had a 62 px window and none of the answer's words in it, and every gate passed: they ask whether a control can be
# pressed, never whether the answer can be read. postcodes.io is stubbed. Proven red on the page before the change.
check "phone on its side: answer + map"  node tests/sideways-answer.mjs
# ...and a MESSAGE beside the map too, and More as a sheet with every link in reach (Bill's picks A and A, 2026-12-11): at
# 568x320 "Not covered yet" showed one line over Layers, and More 8 of its links. Proven red on the page before the change.
check "phone on its side: message + More" node tests/sideways-more.mjs
# An UPRIGHT phone is layout D (Bill's pick, 2026-12-14): one top bar with the city as a menu, the map in a strip with the
# answer's pin at its middle, the card under it, the findings as rows, the whole map and back; and nowhere else (on its
# side, a tablet, a desktop). postcodes.io is stubbed. Proven red on master and on five mutants, one per piece of D,
# among them a flight aimed on the projection a redraw then replaced (the pin 54 px off the strip's middle, still inside).
check "phone upright: layout D"          node tests/phone-layout-d.mjs
# The front page (home/index.html at /, since 2026-10-06; trialled at /preview/
# from 2026-10-03 as tests/preview-home.mjs) is a tool: a borough tap opens its
# figures, the search takes a postcode or a place name, the routes explain
# themselves, the URL carries the state, and /reports/street/ makes a visitor's
# own report. The a11y, responsive and fonts gates scan LANDING states only, so
# this one drives every interaction and reads what it rendered. It serves the
# pages through the Makefile's own upload rules, so it sees the site's layout
# (/ the front page, /map/ the map) and names any file nothing deploys.
# postcodes.io and /v1/environment are stubbed with real shapes; no network.
check "front page is a tool, not a picture" node tests/front-page.mjs
# News by email (Bill, 2026-11-22): the strip after the hero, measured on the drawn page; /v1/signup answered in the page.
check "news by email strip"             node tests/news-signup.mjs
# The front page's two pure modules, held without a browser (2026-11-02). tests/planes-model.mjs had held the planes
# answer's rules since 2026-10-26 (rows by the way each airport flies, ranges on a cone's edge, never a 0 for "not
# measured", and since 2026-11-02 its links only to pages the index lists) but NO gate ran it: found when its links
# were added. tests/find-words.mjs holds "Describe what you want" (words read into Find areas' choices in the browser).
check "planes answer: model + links"      node tests/planes-model.mjs
# The viewing-time picker (Bill's yes, 2026-12-31): its words and bars from made-up rows, then on both pages in a browser:
# a pick changes them together, asks nothing, stores nothing and is counted once, never the hour. Answers its own files.
check "planes by the hour: words + bars"  node tests/planes-hours.mjs
check "planes by the hour: on both pages" node tests/planes-hours-page.mjs
check "Find areas: words read into choices" node tests/find-words.mjs
# The sections below the map (2026-11-03): what they say of the example's noise and air, from its answer.
check "front page: what each layer says"  node tests/home-sections.mjs
# "One street, taken apart" and "Beyond one street" (2026-12-10): the film arriving, late, refused, unwanted and pressed; its
# labels, and what each opens, at nine sizes; the tiles' picture against Find areas and their answer against the API's.
check "one postcode, taken apart"         node tests/one-postcode.mjs
# /api/'s "Try a request" (2026-11-05): every answer a reader can reach, from real responses, under the page's own policy.
check "API page: try a request"            node tests/api-demo.mjs
check "postcode box suggestions"        node tests/place-box.mjs
check "panel findings"                  node tests/panel-findings.mjs
# "All the detail", option 1 (2026-11-09): the picture of what is within 1 km and the card faces, every branch on purpose.
check "detail cards"                    node tests/detail-near.mjs
# The full map's air side by side (2026-11-03, Bill's refined B): js/street_report.mjs airChart() is pure, so its
# geometry (to scale, beyond the scale, labels at the edge), its shapes, its escaping and the WHO guideline it shares
# with the API (read from app.py) are held here without a browser; the live panel is tests/uk-city-panel.mjs.
check "air side by side: chart"           node tests/air-chart.mjs
# The street report as the site draws it (Bill's pick C, 2026-11-11): reportParts() is pure, so every branch C added (the
# headline, the planes chart busiest first, the road bars or bound, the air key, the district's caption, the flowed pages,
# the bigger small print) and the import cycle through planes.mjs are held here; the free copy in tests/front-page.mjs.
check "street report: as the site draws it" node tests/street-report.mjs
# The approach strip on /how-it-works/ (2026-10-26): the site's first interactive picture outside the map. The
# page-wide gates read it; only this moves its slider: no sideways scroll at 390 and 1366, the keyboard flies the
# plane and aria-valuetext follows, reduced motion stills it, tiles load as they come into view, and every picture
# path is absolute (the page is also served at /how-it-works, no slash, where relative ones 404).
check "approach strip works, at both widths" node tests/approach-strip.mjs
# About and How it works on Stitch's layout (2026-11-05): the real pictures, the bands, the rail, each bar's length.
check "About + How it works: layout"        node tests/page-bands.mjs
# 99 static area pages are the site's only indexable surface; thin or
# duplicated ones are worse than none (doorway pages), so this asserts
# CONTENT and that the sitemap agrees in both directions.
check "area pages carry real data"    node tests/area-pages.mjs
# The builder's own --check: the open-data CSV and the scorecard table in
# index.html equal a fresh build. It was run by nothing (audit 2026-10-05
# M-8) while the Makefile said it "reds while either is stale". Offline, fast.
check "area builder == its outputs"   python scripts/build_area_pages.py --check
# The planes district pages (2026-10-28) bake how often planes pass, which the wording gate lets only the
# planes files say: this holds every page (and the manifest dating the sitemap) byte-equal to a fresh build
# from those files, so a figure typed into one goes red. Its inputs are gitignored, so a clone without the
# tracks prints INCONCLUSIVE, never PASS. Offline, ~8 s (it reads NSPL).
check "planes pages == their builder" python scripts/build_planes_pages.py --check
# When in the day they pass (2026-12-31): the files on disk are what the hourly counts build, and those add up to the
# averages the day figures come from, at every postcode. INCONCLUSIVE without the gitignored counts. Offline, ~1 min.
check "planes by the hour == counts" python scripts/build_planes_hours.py --check
# The full map's planes overhead layer (2026-11-02, Bill's pick B2): every picture shows what a fresh draw from
# the planes files would, and the tracked manifest describes the files on disk (the drift check compares the live
# ones with it). Offline, ~20 s.
check "planes map layer == its builder" python scripts/build_planes_layer.py --check
# The full map's streets (2026-12-31): every picture on disk is the one the tracked manifest names, and a few blocks drawn
# again from Ordnance Survey's files look the same. Offline; prints SKIP in a clone without the gitignored pictures.
check "map streets == their builder" python scripts/build_streets.py --check
# The area pages BAKE their scores at build time - that is what makes them
# indexable without JS, and what lets them go stale when a data vintage
# lands. No other gate can see it: `area pages carry real data` checks
# richness, and `deployed == source` compares repo to CDN, which after a
# roll are BOTH stale and therefore agree. One batch request covers all 99,
# so this costs 1 CI quota unit per run rather than 99.
net_check "area pages match the live API" node tests/area-page-freshness.mjs
# A borough choropleth must paint exactly the boroughs that hold a reading.
# Added 2026-08-11: all three fill layers ended their lookup with `|| 'moderate'`
# or `|| 'low'`, so every borough of the seven non-London UK cities was painted
# one confident colour for data nobody had. Nothing caught it because nothing
# compared the RENDER to the DATA - pytest never opens index.html and the
# Playwright specs assert the site against itself, so a fabricated fill is
# self-consistent. Fails in BOTH directions: over-painting is an invented
# default, under-painting is a borough whose data the map cannot find.
check "layers paint only real data"   node tests/layer-honesty.mjs
# The planes overhead layer (2026-11-02, Bill's pick B2): its legend names exactly the builder's steps, each
# picture sits on its corners through the map projection, the kind switch swaps it, it and DEFRA aircraft noise
# are never on together, a city with no picture paints nothing and says so, the credits ride along, and it fits
# 390 px. INCONCLUSIVE without the gitignored pictures. Port 8971.
check "planes layer placed and named"  node tests/planes-layer.mjs
# The streets under it (2026-12-31, Bill's yes): each picture sits on its own ground, a press still reaches the council
# above it, lines, names and the pin keep their size close up, names never overlap, the credit is in sight, and a city
# without streets, a missing file or no network leaves the outlines. It answers /streets/ itself, so it needs no pictures.
check "map streets placed and quiet"  node tests/streets.mjs
# The aircraft-noise legend against what the overlay paints (2026-09-25). The
# legend was five static rows in a palette neither overlay uses, and read the
# London map 10-15 dB louder than DEFRA published; layer-honesty checks WHETHER
# a scale shows, never WHAT it says. Offline half: every colour in the served
# London PNG has a legend band and vice versa. Live half: both scales equal the
# publishers' own styles (DEFRA GetStyles, BTS MapServer legend), which is what
# catches a restyle upstream. Both proven red on a single wrong swatch.
check "noise legend == overlay"       python scripts/check_noise_legend.py
net_check "noise legend == publishers" python scripts/check_noise_legend.py --live
check "panel says what it measured"  node tests/panel-caveat.mjs
# Saved-location rows, RENDERED and driven by keyboard (2026-09-13, audit
# I3). No gate had ever shown axe a populated favourites list, so a
# role="button" row wrapping a real remove <button> - nested interactive,
# with the row's preventDefault on Enter swallowing the button's own
# activation - meant there was no keyboard route to delete a saved location.
# Enter on the x switched city and re-ran the search. Loads the rows through
# a stubbed favourites API, so it spends nothing and needs no device token.
check "favourites: keyboard + not nested" node tests/favourites-keyboard.mjs
# Delete all saved places (Bill's pick A, 2026-11-23): every state reached on purpose against a stubbed API, and a
# browser that never saved makes no token and asks for no list (privacy s2e; every load used to make one).
check "favourites: delete all, every state" node tests/favourites-delete-all.mjs
# Audit 2026-11-23 batch 4: Windows contrast themes (legends keep their keys, a selection stands 3:1 apart, light and
# dark), and the map's rings, dark-legend edges and footer landmark, each read in the DOM; axe sees none of them.
check "forced colours: keys kept, selections marked" node tests/forced-colours.mjs
check "map: focus rings, legend edges, footer landmark" node tests/map-focus-rings.mjs
# iOS paints a button's words bright blue unless the page names a colour, which nothing on this PC shows: the default is
# copied in and whatever takes it is a miss (the map's profile, zoom and location buttons, 2026-12-25). Also SAVE's edge.
check "buttons: none in the iPhone's blue, SAVE clear" node tests/ios-button-colours.mjs
# The borough ranking must not claim an order its scores cannot support.
# Methodology v5.0 took affordability national, which removed spread that
# within-city min-max had MANUFACTURED: composite spread fell in twelve of
# thirteen cities and South Yorkshire went from 2.3 points to 0.1, three of
# its four boroughs sharing a published score. The page discloses that, with
# a threshold DERIVED from the 0.1 publishing precision rather than chosen -
# the `priceLed` 0.60 beside it is a standing warning about picking a number.
#
# Asserts the RELATIONSHIP in both directions - disclose iff the rendered
# scores are too close to rank - recomputing from the DOM rather than reading
# the flag the fix sets. Proven red both ways: unwiring the note reds on
# South Yorkshire, forcing it on reds on the six separable cities.
check "ranking claims only real order" node tests/ranking-separability.mjs
# MEASURED contrast over the two panel states, rather than asked of axe.
#
# `WCAG source scan` runs axe over this page already and cannot see this: asked
# for `color-contrast` with the detail panel open it returns 0 violations and
# 66 INCOMPLETE, and `incomplete` is axe declining to answer because it could
# not resolve an effective background. A gate reading `violations` counts every
# one of those as a pass, which is how `.score-explain` shipped at 4.47:1
# across five rows of every borough panel.
#
# It also reaches a state nothing else does. a11y-source's "borough selected"
# state clicks `.borough-list-item, .rank-table tbody tr` - the first survives
# in CSS only, the second opens the AREA panel - so the BOROUGH panel had never
# been scanned by anything. 46 nodes were below AA when this was first pointed
# at them.
#
# TWO STAGES, because the two panel states have DIFFERENT NETWORK NEEDS and
# burying that inside the gate would make it lie in one direction or the other.
# Measured 2026-09-01 with every offsite request aborted: the borough panel
# measures 134 nodes at desktop and 87 at phone, while BOTH area states fail
# with `opened=ranking row, score rows=0` - the area panel is reached by a
# ranking-row click that runs triggerSearch(), which resolves the district
# through api.postcodes.io. That is also the exact signature of the
# intermittent red this gate produced on its first run here, against a tree
# whose panel was fine.
#
# So the borough half - the state NOTHING had ever scanned, where D5, D7 and D8
# all live - stays blocking and offline-capable, and the area half is a
# net_check that prints its own SKIPPED line and marks the run INCOMPLETE. The
# alternative was an in-gate skip on an unreachable resolver, which is this
# repo's most-repeated defect wearing a new hat: reporting "nothing wrong here"
# to mean "I could not look".
check "panel contrast, borough (AA)"  node tests/panel-contrast.mjs --only=borough
net_check "panel contrast, area (AA)" node tests/panel-contrast.mjs --only=area
# The blocking half of the responsive audit, against the working tree over the
# server started above. See the long note on the advisory live run further up.
# Covers EVERY public page since 2026-08-22, not just the homepage - widening
# it found privacy.html, changes.html and the status page all scrolling
# sideways on a phone. The label carries no count on purpose; the harness
# prints how many page/viewport pairs it actually ran.
check "responsive, source"            node tests/responsive.mjs "http://127.0.0.1:$smoke_port/index.html"
# WCAG over the SOURCE tree, on its own server on 8923 with the CloudFront
# extensionless rewrite reproduced, so /pricing resolves the way the origin
# resolves it.
#
# The Playwright a11y spec above scans CloudFront, so until 2026-08-10 an
# accessibility regression could not be caught until it was already serving to
# users - which is exactly how the locator inset shipped `role="img"` around
# ten focusable markers and failed this gate the next morning, from
# production. The two are complementary: this one gates the deploy, that one
# catches a bad or partial deploy.
#
# Proven able to fail: flipping #locator-svg back to role="img" reds it with
# "[SERIOUS] nested-interactive" on `/` alone and exits 1.
check "WCAG source scan (all pages)"  node tests/a11y-source.mjs
# WCAG 2.2 BLOCKS as of 2026-09-09, and it does so INSIDE the scan above - there
# is no separate 2.2 stage any more. `wcag22aa` is now in both AXE_TAGS and
# WCAG_TAGS, so a 2.2 violation at critical or serious fails "WCAG source scan"
# exactly like any 2.0 or 2.1 one.
#
# The advisory `WCAG 2.2 backlog` tally that stood here for one day is deleted
# along with the machinery behind it. It existed to SIZE an unknown backlog so
# the promotion could be a decision rather than a side effect; the answer came
# back as 1 rule, 16 nodes, 1 state - `target-size` on the vendored Swagger UI
# page and nowhere else in 134 page-states - and those are fixed. A stage whose
# question has been answered is dead weight a reader still has to understand.
# See the note on AXE_TAGS in tests/a11y-source.mjs.
kill "$smoke_pid" 2>/dev/null || true

echo
echo "Advisory:"

# Prettier is NOT a blocking gate here, and saying so out loud is the point.
# Measured 2026-07-27: every HTML/JS file in the repo deviates, and bringing
# index.html into line is a 19,205-line diff on an 8,462-line deployed file
# (it would grow to 10,743 lines). That is a deliberate decision to review,
# not a chore to slip into a pre-commit hook. Reporting it as blocking would
# make the gate permanently red, which is how a gate gets ignored.
advise "Prettier (all files deviate)"   npm run format:check

# npm audit covers the frontend/tooling tree. The BACKEND has no PyPI
# supply-chain surface at all: no Lambda has a requirements.txt, every handler
# is stdlib plus the runtime's boto3. The old gate ran pip-audit over
# `backend/lambdas/*/requirements.txt`, which matches nothing, and swallowed
# the result with `|| true` — a no-op that rendered as a green tick.
advise "npm audit"                      npm audit

# Progress 8 against DfE KS4 2023/24 Revised. Advisory, NOT blocking, on the
# data dependency alone: the check itself is offline and fast (0.2s measured
# 2026-08-24, with a compared-nothing floor since 2026-08-22), but its input
# KS4 bundle is gitignored and CANNOT be auto-fetched the way the HPI csv can -
# the Explore Education Statistics host answers 403 to a non-browser
# User-Agent - so a blocking stage would fail every fresh clone on a file no
# command restores.
#
# THE LABEL SAID 2022/23 UNTIL 2026-08-28, one day after the roll, which is the
# staleness this repo keeps paying for: a gate whose NAME asserts a vintage has
# to be remembered, and the reason given for not worrying about drift ("2022/23
# is the TERMINAL vintage until ~2027") was itself the claim the roll disproved.
# 2023/24 genuinely is terminal until 2026/27 - the suspended cohorts are
# 2024/25 and 2025/26 - but that is a fact to re-check, not to lean on. The
# pytest parity suite blocks on the two holders disagreeing, and
# ProvenanceVintageTests now blocks on any city naming a vintage we do not serve.
advise "p8 == DfE KS4 2023/24"          python scripts/build_progress8.py --check

# The five borough band fields (road noise, air quality, flood, transport,
# healthcare) against their sources. Advisory for the same reason as p8, at
# larger scale: the check re-derives every band from the 806 MB NSPL plus the
# DEFRA/EA rasters, NaPTAN and the NHS GP register - all gitignored, restored
# only by their own fetch scripts and loaders - and a fresh clone has none of
# them. 59s measured 2026-08-24 with the data present, during which it still
# reds on any drifted band before a commit.
advise "borough bands == sources"       python scripts/build_borough_bands.py --check

# The 481 published neighbourhood medians against HM Land Registry Price Paid.
# Advisory for the same data reason as the two stages above: it re-derives from
# the 155 MB PPD cache, which is gitignored, so a fresh clone cannot run it. It
# reports INCONCLUSIVE rather than PASS when the file is absent - a check that
# compared nothing must never read as agreement, which this repo has paid for
# three times.
#
# It exists because until 2026-09-01 the medians included HM Land Registry
# CATEGORY B - repossessions, power-of-sale transfers, and every property-type
# 'O' row - which HMLR's own median statistics and the UK HPI both exclude. One
# product published two price bases: a borough avgPrice on category A, gated
# against HPI, beside a neighbourhood price on A+B in the same panel. 412 of
# 485 published prices were wrong, TS26 Hartlepool by 40%.
advise "neighbourhood medians == PPD"   python scripts/build_city_neighbourhoods.py --check
# Added 2026-10-16 (Bay Area release 2, the price input). Offline it checks the file covers
# exactly the 50 cities and that top_coded matches the $2,000,000+ code; with the gitignored
# ACS summary file on disk (--fetch) it re-derives every value. Advisory until the Lambda reads it.
advise "Bay Area prices == ACS B25077"   python scripts/build_bayarea_prices.py --check
# Added 2026-10-16 (release 2, growth and transport). Offline each checks its file's shape and floors;
# with the gitignored raw input on disk (--fetch) it re-derives every value. Advisory until served.
advise "Bay Area trend == FHFA county HPI"   python scripts/build_bayarea_trend.py --check
advise "Bay Area stations == BTS transit map"   python scripts/build_bayarea_transit.py --check
# Added 2026-10-18 (release 2: crime, and road noise over the 2020 resident frame). Offline each checks its
# file's coverage and arithmetic (crime also the sheriff-contract SET both ways); with the gitignored raw
# inputs on disk (--fetch) it re-derives every value, else INCONCLUSIVE. Advisory until served. The flood
# reader joins once FEMA's file has been pulled from the US runner and its output exists.
advise "Bay Area crime == DOJ + Census"   python scripts/build_bayarea_crime.py --check
advise "Bay Area residents == Census"   python scripts/bayarea_blocks.py --check
advise "Bay Area road == BTS road tiles"   python scripts/build_bayarea_road.py --check
# Added 2026-10-20: FEMA's county-wide NFHL downloads cover every resident block of the 50 cities (the counties
# are derived from the place and trend files; with the gitignored Census frame on disk, every block is placed).
advise "Bay Area flood counties == Census"   python scripts/fetch_fema_nfhl_counties.py --check
# Added 2026-10-21: the flood output itself. Offline it checks coverage, each share against its counts, and
# that a city over 5% undetermined (zone D) carries no share, only the reason (Bill, 2026-10-21); with FEMA's
# file and the Census frame on disk it re-derives every block, else INCONCLUSIVE for values. Advisory until served.
advise "Bay Area flood == FEMA NFHL"   python scripts/build_bayarea_flood.py --check
# Added 2026-10-22: rail access, banded (Bill). Offline it checks coverage, each share and band against its
# counts, and the withheld set (Emeryville, a gap in BTS's layer) both ways against the transit file's own
# known_gap; with the Census frame on disk it re-derives every block, else INCONCLUSIVE. Advisory until served.
advise "Bay Area transport == BTS stations"   python scripts/build_bayarea_transport.py --check
# Added 2026-10-22: each city's aircraft band from the fitted geometry over its residents (New York's err-loud
# rule). Offline it holds every band to its mean, the US-QUIET-BAYAREA block's fingerprint, and one probe per city
# against the Lambda as it stands, so a refit not re-derived here reds without the Census frame. Advisory until served.
advise "Bay Area quiet bands == the fit"   python scripts/build_bayarea_quiet.py --check
# Added 2026-10-16: the SFO monitor block (the US yardstick, ANEEM) equals what its daily
# DataSF rows give. Advisory: the rows are gitignored (--fetch); INCONCLUSIVE without them.
advise "SFO monitors == DataSF rows"     python scripts/build_sfo_noise_monitors.py --check

# The checked-in aircraft footprint file against the DEFRA GeoTIFFs it was
# measured from. Advisory because those rasters are 2.6-29 MB and gitignored.
#
# The FILE is what makes `aircraft bands == geometry` blocking on a fresh
# clone - same shape as district-msoa-names.json - so this is the stage that
# stops the file and the rasters drifting apart. It refuses to report a zero
# footprint from an absent raster rather than measuring one, which is the
# distinction that mattered: an absent key and a measured zero are the same
# shape in JSON.
advise "aircraft footprint == DEFRA"    python scripts/measure_aircraft_footprint.py --verify
# The AURN file re-derived from DEFRA's raw R files, so a hand edit of the JSON
# cannot pass. Advisory for the same reason as the stage above: the raw files
# are gitignored (and need pyreadr), so a fresh clone reports INCONCLUSIVE.
advise "AURN monitors == DEFRA files"   python scripts/fetch_aurn.py --verify
# The Breathe London file re-derived from the cached API answers (gitignored, so
# a fresh clone reports INCONCLUSIVE), so a hand edit of the JSON cannot pass.
advise "Breathe London == API answers"  python scripts/fetch_breathe_london.py --verify
# Added 2026-09-02. `Quiet Skies` is the headline component and for most
# postcodes it is an ESTIMATE; its accuracy had been measured ONCE during the
# v3.8 work and recorded only in CLAUDE.md prose. api/index.html now PUBLISHES
# that figure to B2B buyers, so it needs a derivation that can go red - a
# published accuracy claim backed by nothing runnable is the shape this repo
# has closed four times. Advisory because data/nspl.csv is gitignored (805 MB)
# and a fresh clone cannot run it; it reports INCONCLUSIVE, never PASS, when
# the input is absent. --max-mae gates the number the page states.
advise "quiet estimate == DEFRA"        python scripts/check_quiet_estimate_error.py --sample 3000 --max-mae 1.5
# Added 2026-09-26 (methodology v5.3) as fit_corridor_weight.py --check;
# REPLACED 2026-10-01 (v5.5). CORRIDOR_WEIGHT is now fitted JOINTLY with
# AIRPORT_SHAPE_K, under a per-city rule that no city may come to read quieter
# than DEFRA, so the unconstrained corridor fit returns 0.35 against a correct
# 0.5 and its check would red on a right tree. One invariant, one holder: this
# re-runs the joint fit and reds if the shipped PAIR is no longer the rule's
# pick. Advisory for the same reason as the stage above: its inputs (NSPL, the
# quiet datasets, eight DEFRA GeoTIFFs) are gitignored, and it reports
# INCONCLUSIVE rather than PASS without them.
advise "airport shape == DEFRA fit"     python scripts/fit_airport_shape.py --check
# Added 2026-09-03, and it found a live outage on its first run: the console
# edit that applied the Observability statements REPLACED FlightMapDeployPolicy
# instead of extending it, so S3, DynamoDB, CloudFormation, Lambda, CloudFront,
# API Gateway and all four log-read verbs were denied - no deploy of any kind
# could have run. Nothing detected it, because `backend/iam-policy.json` is a
# record of INTENT and nothing compared it to the live account.
#
# A capability probe rather than a policy diff, because reading the live policy
# is itself denied (`iam:ListAttachedUserPolicies`). It classifies on the ERROR
# CODE, never on exit status, and treats ResourceNotFoundException as GRANTED -
# authorisation precedes resource lookup, and reading that error as a wall is
# precisely what produced a false "no log access" claim here for five weeks.
#
# Advisory, not blocking: it needs credentials a fresh clone has not got, and
# it reports INCONCLUSIVE rather than PASS when it cannot measure. Promote it
# to `check` once the policy is restored and it has a green track record.
advise "aws perms == iam-policy.json" python scripts/check_aws_permissions.py

# Compares every publicly-served surface - 16 pages, the 17 data files and
# the 100 area pages, 133 in all, counted by the script itself - against what
# CloudFront actually serves. Advisory because drift is the EXPECTED state between committing and
# deploying — blocking it would go red on nearly every run and be ignored
# inside a week, the same trap the Prettier line above describes.
#
# It exists because on 2026-08-04 `privacy.html` was corrected in git, removing
# a false claim that request data "never leaves UK AWS infrastructure", and
# then sat unpublished — the live policy kept saying something untrue and
# nothing would have noticed. Audit finding 38 is the same defect at scale:
# eleven live files had no deploy command at all, so `api/index.html` sold the
# product on retired claims for months. Deploy targets now exist for all of
# them; a target only helps if somebody runs it, and this is what notices when
# nobody did.
#
# Skipped with --skip-e2e: it hits the network, same as the Playwright stage.
if [ "$SKIP_E2E" -eq 0 ]; then
  # No count in the label. It read "14 pages" while the script checked 16, which
  # is the same scheduled-staleness bug the local-smoke stage carried as
  # "3 cities" against a nine-city app. The script prints its own denominator
  # when it fails; a number here can only ever go stale.
  advise "deployed == source"            sh scripts/check_deploy_drift.sh

  # Added 2026-10-01. Asks every publisher that can be asked whether it has
  # released something newer than we serve, and lists every other dataset with
  # the reason it is not checked. Air quality served 2022 while 2023 and 2024
  # were out, unnoticed for eight weeks; the same day the crime workbook's URL
  # was found to have 404'd since August behind a cache. It replaced an
  # air-only stage the same day: one invariant, one stage. Advisory - it
  # describes upstream releases, not this commit, and SHOULD read "deviates"
  # between a publisher releasing and the roll. Network-bound, so it lives here.
  # The offline halves are blocking: tests/test_data_freshness.py (the parsers)
  # and tests/test_script_mirrors.py (one air-quality year in every holder).
  advise "data == publishers' latest"     python scripts/check_data_freshness.py

  # Compares the score the LIVE SITE renders against what /v1/score returns for
  # the same postcode — the only check that reads the OUTPUT rather than the
  # inputs. Three site/API divergences have shipped, and each survived because
  # the existing guards compare geometry, weights or components: on SW11 1AA
  # every component matched exactly while the totals differed, because the site
  # recombined already-rounded values.
  #
  # Advisory, matching the drift check above, for two reasons: it drives a real
  # browser against the live site (this repo has documented Playwright false
  # failures under load) and it compares deployed-against-deployed, so it is
  # reporting on production rather than on the commit in hand. Promote it to
  # `check` once it has a track record of not flaking — it is written to exit 1
  # only on a MEASURED disagreement, and to fail loudly rather than pass quietly
  # if too few probes return.
  advise "site == /v1/score (6 postcodes)" node tests/site-api-parity.mjs

  # The live half of the responsive audit. Reports what visitors actually get;
  # the blocking half runs the same file against the working tree.
  # Advisory for the same reason as the drift check above: it is describing
  # production, not the commit in hand, so it stays red between fixing a layout
  # defect and deploying the fix.
  advise "responsive, live"              node tests/responsive.mjs

  # The live half of the web/native split, wired in 2026-08-31 with F31. Reads
  # CloudFront and asserts that deployed web at 360/390/414 serves the TABBED
  # layout while `is-native` stays false.
  #
  # ADVISORY, deliberately, and for the same reason as the two stages above: it
  # describes PRODUCTION, not the commit in hand, so it stays red for exactly
  # as long as a correct source tree waits for a deploy. Blocking it would gate
  # every commit on having already deployed, which inverts the workflow.
  advise "live web == tabbed layout"     node tests/live-mobile-verify.mjs
fi

echo
echo "===================="
if [ -n "$FAILED" ]; then
  echo "RESULT: FAIL"
  echo "$FAILED" | tr '|' '\n' | sed '/^$/d' | sed 's/^/  failed: /'
  echo
  echo "Fix these before committing. Do not commit past a red gate."
  exit 1
fi

# A PASS that skipped stages must SAY so. Under --skip-e2e this printed a
# bare "RESULT: PASS" while three network gates had not run, and one of
# them (area pages match the live API) is the only gate in the suite that
# can see a site/API divergence.
if [ -n "$SKIPPED_NET" ]; then
  echo "RESULT: PASS (INCOMPLETE - network stages skipped)"
  echo "$SKIPPED_NET" | tr '|' '
' | sed '/^$/d' | sed 's/^/  not run: /'
  echo "  Re-run without --skip-e2e before committing."
elif [ -n "$INCONCLUSIVE" ]; then
  # A stage that could not check is reported here, in its own words. It is
  # not a failure - the gate itself chose to exit 0 - but "PASS" was the
  # wrong summary for it, and the reason was being discarded.
  echo "RESULT: PASS (INCOMPLETE - stage(s) could not verify)"
  echo "$INCONCLUSIVE" | tr '|' '
' | sed '/^$/d' | sed 's/^/  inconclusive: /'
else
  echo "RESULT: PASS"
fi
if [ -n "$INCONCLUSIVE" ] && [ -n "$SKIPPED_NET" ]; then
  echo "$INCONCLUSIVE" | tr '|' '
' | sed '/^$/d' | sed 's/^/  inconclusive: /'
fi
if [ -n "$ADVISORY" ]; then
  echo "$ADVISORY" | tr '|' '\n' | sed '/^$/d' | sed 's/^/  advisory: /'
fi
exit 0
