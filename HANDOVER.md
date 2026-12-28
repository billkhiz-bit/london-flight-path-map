# Handover — resuming on another machine

**Written 2026-08-12; §1 rewritten 2026-09-01.** Read this first if you are
picking the repo up on a laptop, or starting a fresh session on this desktop.

**NOTHING IS BLOCKED (re-measured 2026-09-09).** `scripts/check_aws_permissions.py`
reports **18 granted, 0 denied**; three waves have deployed since. Read §0.

**WHERE TO START (2026-10-16, late) - `ROADMAP.md`'s START HERE block is the live list.** v5.6 (New York fitted to
its monitors) and the 16 Oct audit's fixes are live; batch 2 and New York's January-July runway count are in flight.

**Previously (2026-10-12):** The grid-reference re-placing
is COMPLETE and live: Bill ran the road, aircraft and air-quality reloads and `remove_lost_readings.py --apply`
(6,585 stale fields), and the council-area figures were re-measured and deployed. All 8 Importants of
`AUDIT_REPORT_2026-10-09.md` are closed (I-6, the free report's phone reflow, on 12 Oct, with M-1/6/7/9). Master
`18cb27f`, level with what is live (drift 0 pages / 38 of 38 data / 103 area). Three habits from the day: **a
DynamoDB write is Bill's** (the classifier refuses it to Claude even as a dry run, "Modify Shared Resources"; hand
him the command, for Command Prompt wrap it in `"C:\Program Files\Git\bin\bash.exe" -lc "..."`), **a SAM deploy goes
through a reviewed changeset**, and **an advisory "deviates" is now told apart from a crash** (`advisory_verdict()`).
The rename shortlist is in memory and Bill's Desktop, never in this public repo until its domains are bought.

**Previously - WHERE TO START (2026-10-11) - `ROADMAP.md`'s START HERE block is the live list; this file's dated
blocks are history.** Since 2026-10-06 the front page is `/` (source `home/index.html`) and the full map is `/map/` (source
`index.html`); `/preview/` only forwards. Work happens on `front-door`, pushed to both `front-door` and `master`
(`git push origin front-door:master`), and master is level with what is live (11 Oct, drift 32 pages / 38 data /
103 area). The current audit is `AUDIT_REPORT_2026-10-09.md`: **7 of its 8 Importants closed and deployed on 11
Oct; only I-6 (the free report's Reflow on phones, a design call) is open.** Two things changed that a session must
know: **analytics is our own `js/count.mjs`** (GoatCounter's script sent each page's query string, so postcodes;
ours sends the three `utm_*` campaign tags and nothing else from an address), and **CloudFront maps origin 403
alone to the 404 page** (S3 never answers 404; the 404 entry only ever replaced the badge's own SVG). The console
items still open (second MFA, billing alerts, DMARC, the `api` CNAME, the SES sandbox) are in the START HERE block,
re-measured 9 Oct. **11 Oct evening:** London's neighbourhoods are generated from Land Registry now (no hand-written
prices or crime ratings remain outside New York), the council card names undrawn routes (M-4), and **every postcode
is sampled at ONS's grid reference** (`scripts/postcode_grid.py`; BT postcodes are Irish Grid and keep the
projection). The DynamoDB reload that makes the last one live is Bill's (the command is in ROADMAP START HERE).

**Previously - WHERE TO START (2026-10-04) - THE NEW FRONT PAGE IS ON TRIAL AT `/preview/`, AND THE BAY AREA BUILD HAS BEGUN.**
Master `35f1a2b`, pushed, CI green, and equal to what is live. Two branches were fast-forwarded into
it over 3-4 October: `homepage-v2` and `bay-area-on-map`. Work continues on `bay-area-on-map`;
fast-forward master after each deploy (`git push origin <sha>:master`, then
`git fetch . origin/master:master`) so a deploy from master cannot roll anything back.
- **`https://underflight.app/preview/`** is homepage v2 as a working site (`noindex`): the map with a
  postcode, ZIP or place search on it, council-area cards from the open data CSV, a reports page with
  prices, and the Bay Area as a city. `tests/preview-home.mjs` is its gate (91 checks, blocking).
  Deploy is `python scripts/make.py pwa-deploy preview-deploy` (the worker only when `sw.js` changed).
- **Bill's rulings, 3 Oct**: reports are free for a person's own home and for residents' groups and
  GBP 35 for firms (one holder: `/preview/reports/#prices`); the Bay Area joins the main map in TWO
  releases, on the map first with a Quiet Skies estimate and NO overall score.
- **Bay Area release 1, so far**: five of the page's eleven by-name New York tests ask the registry
  and `tests/test_us_city_branches.py` declares the twelve that remain;
  `scripts/build_bayarea_zips.py` derives `data/us-bayarea-zips.json` (165 ZIP areas, Census,
  `--check` blocking) and ZIP search is live on the preview. **NEXT**: a proposal to Bill for how a
  city with no overall score looks in the live map's score panel and ranking, then its registry
  entry, then the Lambda entry (a backend deploy, which is Bill's command).
- **Waiting on Bill** (ROADMAP "RECOMMENDED NEXT" has the list): a free OS Data Hub key to judge the
  street-map trial (`/preview/?oskey=<key>`); indemnity insurance and NATS AIS's written confirmation
  before the first PAID report; when the preview replaces `/`; a free Census API key, after release 1.
- **Parked in ROADMAP**, for reference: a community noise-sensor network, and a light-aircraft,
  leaded-fuel-and-schools layer (both from 3 Oct).
- **What these two days taught, each now a check or a skill note**: an unanchored `.gitignore` line
  hid a whole new directory from git while every gate was green (`git add -n <dir>` before the first
  commit); every source gate serves the working tree, so four data files with no upload line passed
  them all (curl the origin for everything a new page fetches before its first deploy; the gate's
  last check now does the offline half); a test's own setup step cleared the stale pin it was meant
  to catch; a second `isUkCity` declaration stopped the whole page script; and two guesses written as
  facts (a "half or more" land rule, "about 300 ZIP areas") were both refused by the real data.
- **The machine**: a full preflight is 35 to 40 minutes. Run it in the background to a log with the
  exit code appended, one heavy thing at a time; free memory fell to 2.7 GB during the browser stages
  with Chrome open.

**WHERE TO START (2026-10-01, evening) - AIR QUALITY ON DEFRA 2024, AND A FRESHNESS CHECK FOR EVERY DATASET.**
Master `b812311`, pushed. Air quality rolled 2022 -> 2024 (Bill: don't wait for 2025): 377 borough
fields, `env` up on 88 of 93 boroughs (mean +0.31), 46 of 102 balanced scores moved by at most 0.2,
SW11 1AA 5.0 -> 5.1 (METHODOLOGY s6 re-derived, 20 of 20). Backend via reviewed changeset (ScoreFunction
Code only); `data-deploy area-deploy open-data-deploy meta-deploy`, four invalidations Completed; drift
PASS, area freshness 102 of 102, site == API 6 of 6, live CSV Wandsworth NO2 18.9. Per-postcode NO2/
PM2.5 reloaded `--live-only` from the 2024 grids (detached, PID-launched, `aqload.log`).
**`scripts/check_data_freshness.py`** (advisory preflight "data == publishers' latest") lists EVERY
dataset: 8 checked against their publishers, the rest with the reason. It found the crime workbook URL
dead since August behind a cache (now `XLSX_FILE`, copied from ONS's page; proven by re-downloading,
byte-identical) and AIRAC 2026-10-01 (re-fetched; only Newcastle's SID PDF id changed). The roll also
found `build_borough_bands.py` reading its own hard-coded 2022 files - `PCM_YEAR` in both scripts now,
and the mirrors test checks the FILES. Breathe London's API data is OGL v3.0 (OUTREACH_TARGETS L5).
Per-postcode load COMPLETE 18:25: 1,797,567 written (same as August), 0 failed, live `/v1/environment`
at SW5 9NJ serves NO2 24.0 / PM2.5 9.6 labelled 2024. One-pagers regenerated as NEW files (the 2022
ones Bill sent are kept): `OneDrive/Desktop/earls-court-air-and-noise-summary-2024.pdf` and
`west-kensington-air-and-noise-summary-2024.pdf`. RBKC is now 6th-highest NO2 of 33 (was 5th).
Same evening: the Earl's Court call led to a Breathe London introduction and an invitation to Breathe
London's Data Visualisation Working Group (Thu 8 Oct, 13:00); replies drafted in
`OneDrive/Desktop/emails-to-send-2026-10-02.txt` for Bill to schedule. **Makerversity "Makers with a
Mission" application SUBMITTED** (CLAUDE.md "Submissions").
**2026-10-02: Geovation follow-up call held**, went well; Bill invited to Geovation's Slack. The advice
was to narrow to the flight-path niche (Crystal Roof, part of Geovation, already covers broad noise by
postcode), keep freemium, and keep going with community groups; also that the first view confuses. Every
UX point was checked on the live site and is tabled in ROADMAP "Geovation feedback (2026-10-02)", with
one small defect found (the first-run hint survives a borough click). Nothing built yet.
Later the same day: **`scripts/address_noise_report.mjs`** (new, uncommitted) makes a one-page aircraft-noise
report per postcode from the live API + `data/flight-procedures.json`; sample for TW9 3PZ on the Desktop.
ROADMAP "Monetisation, ranked" has the ranking, the Breathe London display-only rules and a re-survey of
every airport's departure charts (AIRAC 2026-10-01, unchanged). **Open gate found: `LICENSING.md` has no
entry for the UK AIP.** Sent today: the refreshed one-pagers to the Earl's Court lead and the Working
Group request; the Breathe London reply and the Norwich reply are drafted on the Desktop, not confirmed sent.
**Evening, 2 Oct - NEXT IS THE SAN FRANCISCO BAY AREA (Bill's ruling), and New York's noise layer was
found dead.** `geo.dot.gov` stopped answering, so New York painted no aircraft noise and the blocking
`every city switches` gate went red on an unchanged tree. Fixed in the source: the layer now reads BTS's
2022 tiles on `tiles.arcgis.com`, the heading says 24-hour LAeq (it said DNL), and the live legend check
compares tile colours. **DEPLOYED 2026-10-02 (17:24 UTC) on Bill's instruction and verified from the origin**: invalidation Completed, live `index.html` and `privacy.html` hash-equal to source, drift PASS (19 pages, 25 data files, 103 area pages), and the live New York map loads 2 tiles from `tiles.arcgis.com` under the corrected heading. Bay Area plan, sources (each one called)
and the list of by-name New York branches to generalise first are in EXPANSION.md "San Francisco";
areas are Bay Area CITIES; work continues on branch `us-bay-area`. **Stage 1 is built there**: `scripts/build_us_flight_paths.py` + `data/us-flight-procedures.json` (7 airports, FAA CIFP cycle 2610) + 52 tests on a real KSJC excerpt + a blocking preflight stage. It feeds no map holder yet. **Bill's rulings the same evening: a flight-path PAGE first, and the four airport counties (50 cities).** `/bay-area/` is built: `scripts/build_bay_area_page.py` (`--fetch` / `--write` / `--check`, blocking) renders one static page from that record, the Census outlines and BTS's noise picture; 27 tests, 11 mutations proven red; wired into the sitemap, the drift, em-dash, font, responsive and accessibility gates, and `make bay-area-deploy` (in `web-deploy-all`). Its link-preview picture is `node scripts/render_bay_area_share.mjs`. **After every new FAA cycle: `build_us_flight_paths.py --fetch`, then `build_bay_area_page.py --write`, then re-render the picture if a line moved, then `bay-area-deploy`.** **DEPLOYED 2026-10-02 22:05 UTC and verified from the origin** (hashes equal, invalidations Completed, drift 22/25/103, live WCAG scan green); linked from both footers of `index.html` as "Bay Area". Bill's next asks: the Bay Area as part of the MAIN site (footer link now; the "United States" entry on the new homepage; then the scored city), and a homepage v2 that reads as a tool rather than a report (the Stitch version "looks like a report"): the real map as the hero with the search on top, three cards not six, no mono labels, one line of audiences. Next for the SCORED city: generalise the by-name New York branches. **HOMEPAGE, WHERE IT STANDS AT THE 2026-10-03 HAND-OFF: Bill chose v2. Branch `homepage-v2` holds it as a working site under `preview/` (front page, `reports/` page with two real sample PDFs, `hp-engine.js`), wired into every source gate and `make preview-deploy`.** **Later on 3 Oct it became a TOOL on Bill's instruction** ("fully interactive before deploying"): borough cards from the open data CSV, place-name search, route tooltips and departures, layer toggles and zoom, nearest-runway and under-which-approach sentences from `js/flight_geometry.mjs` (moved from `scripts/`), `?city=`/`?postcode=`/`?borough=` deep links, and `tests/preview-home.mjs` (69 checks, blocking) - the full account is ROADMAP "Homepage redesign". The wordmark no longer wraps on a phone. **DEPLOYED 2026-10-03 and verified from the origin** (`pwa-deploy` then `preview-deploy`; 11 files hash-equal, worker v1.0.36 live, a browser driven against the live page at desktop and phone widths with no failed request). The deploy found four data files the engine reads that had never been at the origin; `preview-deploy` uploads them now and the gate fails any fetched file with no upload line. Both pages are in `tests/e2e/accessibility.spec.js`. Bill has `https://underflight.app/preview/` to try on a phone. **Later the same day, on Bill's rulings** (ROADMAP "Homepage redesign" has each): reports are free for individuals and residents' groups and GBP 35 for firms, priced on `/preview/reports/#prices` alone; pricing and the council-area index are linked from both preview pages; `/pricing` no longer says "+ VAT"; the UK AIP's reuse terms are read and in LICENSING.md (ask NATS AIS in writing before the first PAID report); and an OS street-map trial sits on the preview behind `/preview/?oskey=<key>`, **waiting on Bill's free OS Data Hub key**. A community noise-sensor idea is parked in ROADMAP. **`homepage-v2` was fast-forwarded into master the same day** (`0c2445e`, CI green on all four jobs), so master equals what is live; keep the two level after each deploy. **Bay Area ruling (Bill, 3 Oct): two releases**, on the map first with a Quiet Skies estimate and NO overall score, scored second (ROADMAP "The Bay Area flight-path page", EXPANSION.md). The Census API key for the public-domain price route is Bill's, after release 1. Also on the branch: v1, v4 and v5 mockups deleted at Bill's request; `design/hp-engine.js` moved to `preview/` as the one copy. The local mockup server is `python -m http.server 8932 --bind 127.0.0.1` from the repo root; chooser at `/design/homepage-variants.html`, preview at `/preview/index.html`.** Still open: when it replaces `/` (the map then moves to `/map/`), and the name. Before that: the API page and the live map stay the current ones. Earlier: narrowed to v2 and v3 with two variations each** (`design/homepage-v2*.html`, `v3*.html`, chooser `design/homepage-variants.html`, all live on `design/hp-engine.js`, which also draws the Bay Area as a city on the map); Bill picks. **And "have San Francisco as part of the map" (2 Oct evening): the scored-city build is next** - start with the by-name New York branches in EXPANSION.md. Also new today: an Earl's-Court-style
sheet for any area with `--aircraft`, and `js/flight_geometry.mjs` (under `js/` since 3 Oct, when the new front page became its third consumer in the browser) shared by both report generators.
**Next:** 2025 air roll ~mid-Oct (same steps; the freshness stage flags it).

**(2026-10-01, later) - METHODOLOGY v5.5 DEPLOYED AND VERIFIED FROM THE ORIGIN.**
Master `3d4ae39`, pushed. SAM through a reviewed changeset (ScoreFunction `Code` the only direct change;
ChatFunctionRole/ChatFunction/FlightMapApi `Dynamic` on its ARN, nothing replaced); live `/v1/score`
answers `methodologyVersion 5.5`, M22 5RX quiet 3.4 -> 5.0 matching the local engine; score sanity PASS
on 29. Before the web deploy, the LOCAL site was run against the live v5.5 API (site-api-parity, 6 of
6 incl. three postcodes v5.5 moves). Then `make.py web-deploy area-deploy meta-deploy demo-deploy
open-data-deploy`, five invalidations Completed; drift PASS (19 pages, 25 data files, 103 area pages),
area freshness 102 of 102, live site == API 6 of 6, live page serves K = 4 / weight 0.5, `/api/`
publishes MAE 1.03, live sitemap carries real dates. **Trap hit doing it**: a cleanup that killed the
local server by matching "http.server 8931" in process command lines also matched - and killed - the
Bash process running the cleanup, before the deploy line ran. Nothing reached S3 (no log was created);
the deploy was re-run on its own. Match on a PID, never on a command-line substring your own shell carries.

**What v5.5 is: THE AIRPORT TERM IS RUNWAY-SHAPED.**
`AIRPORT_SHAPE_K = 4` and `CORRIDOR_WEIGHT` 0.3 -> 0.5 in the Lambda and both site ramps
(`airport_distance_km` / `runwayShapedKm`), `RUNWAY_AXIS_DEG` generated into both by
`build_flight_paths.py`. Site vs Lambda shaped distance agree to 3e-13 at 3,800 points, 0 ladder
disagreements. Fitted by `fit_airport_shape.py` under a PER-CITY rule (no city may come to read quieter
than DEFRA); its `--check` replaced `fit_corridor_weight.py --check` in preflight. Held-out: strip
1.431 -> 1.141, beside 1.226 -> 0.770, every city better and louder-than-DEFRA; London published
1.32 -> 1.03 (`api/index.html` updated). Bill approved k = 6 / w = 0.5 first; it was withdrawn before
shipping because per city it read quieter than DEFRA in five of eight cities, which the pooled figure
hid (London is 72% of the strip). Borough scores, bands, area pages and open-data: version string only.
The earlier entry below covers this morning's work (runway records, the fit script, sitemap dates).
**Next: ROADMAP -> "RECOMMENDED NEXT, in order"** - all Bill's (Norwich reply, CAA request, ICO fee,
Geovation follow-up, the rename); the weekly `/audit` is due from 2 Oct.

**(2026-10-01, morning).** Local work, nothing deployed: (1) Gatwick, Stansted and Luton runway
records in `data/flight-procedures.json` as `not-drawn` (runway axis only: no corridor, so no score
moves; the twelve existing airports re-fetched byte-identical). (2) **`scripts/fit_airport_shape.py`**,
the v5.5 measurement made re-runnable (about 20 s; both reproduce-the-engine guards hold). It found the
30 Sep figures were taken with the corridor weight HELD at 0.45; refitted per k, k = 4 goes to w = 0.35
and reads slightly optimistic along the runway axis (+0.17), while k = 6 / w = 0.50 is the most accurate
on the strip (0.983) and neutral on the axis (+0.02), and k = 4 stays better off the strip (0.614 vs
0.711). **The go-ahead is now for a (k, w) pair; the rule goes in `recommend()` (a TODO).** (3)
`sitemap.xml` `lastmod` is each file's last change, read from git, not the build date - reaches the
live sitemap only with `python scripts/make.py meta-deploy`. A West Kensington one-pager for the
Earl's Court call (L3) is on the Desktop. Previous entry follows.

**WHERE TO START (2026-09-30) - EVERYTHING IS DEPLOYED AND VERIFIED; WHAT IS LEFT IS BILL'S TO SEND.**
Master `c95124c`, pushed; drift PASS (19 pages, 25 data files, 103 area pages). Shipped today:
(1) `b4dc5f0` - HSTS + nosniff on API Gateway's OWN error responses (the last ZAP finding), through a
reviewed changeset (API body, deployment, stage only); the body template is PINNED to API Gateway's
default because SAM writes `responseTemplates: {}` when none is given; `demo-key-scope.mjs` 6 of 6.
(2) `c95124c` - the 11 preview area pages (Cardiff, Nottingham, Norwich) no longer link "Open on the
map" to `/?city=<key>`, which opened LONDON's map; each page's identity is now `<main data-city
data-borough>`, which `area-page-freshness.mjs` reads (102 of 102). (3) A member of the public's and
an organiser's name and email removed from `OUTREACH_LOG.md` and this file - the repo is public;
they remain in history, and rewriting it is Bill's call.
**Measured, not shipped:** v5.5, a runway-shaped airport term at k = 4 (ROADMAP row "Time of day and
flight altitude"); needs Bill's go-ahead and Gatwick/Stansted/Luton runway records first.
**Waiting on Bill** (drafts in `OneDrive/Desktop/outreach-drafts-2026-09-30.txt`): the Norwich user's
follow-up, the CAA request to `noise@caa.co.uk` (verified), the Geovation follow-up (video call
offered; its accelerator fits), the ICO fee, and the Earl's Court call **Thu 1 Oct 18:00** - hold
Breathe London, Imperial and OUTREACH_TARGETS L2-L7 until after it.
**Two traps from today:** TaskStop on a background preflight kills the wrapper, not `sh
preflight.sh`, which keeps writing to the same log - give each run its own log and read `PREFLIGHT
EXIT`; and a laptop sleep mid-run hangs `every city switches` indefinitely - keep it awake.
**Next: ROADMAP -> "RECOMMENDED NEXT, in order".**
Previous entry, now superseded:

**(2026-09-27, later) - GREATER NORWICH IS DEPLOYED AND VERIFIED FROM THE ORIGIN.**
Master `4592c1d`, pushed. SAM via a reviewed changeset (ScoreFunction `Code` the only direct change),
then `make.py data-deploy web-deploy area-deploy meta-deploy demo-deploy`, all invalidations Completed.
Verified: drift PASS (16 pages, 25 data files, 103 area pages); score sanity PASS on 29 postcodes incl.
NR2 1NE -> norwich; area freshness 102 of 102; site == API 6 of 6; SW11 1AA still 5.0 / afford 0.3.
Live browser at 1440 and 390: NR2 1NE and NG1 5FS read NOT ON THE MAP YET with their scorecard links,
EX1 1HS reads NOT COVERED YET with no link. **Next: ROADMAP -> "RECOMMENDED NEXT, in order"** (Norwich reply,
CAA request, ICO fee, Dependabot triage, the rename). Optional: `CITIES=norwich sh scripts/load_road_rasters.sh`.
Previous entry, now superseded:

**(2026-09-27) - GREATER NORWICH WAS BUILT ON BRANCH `norwich-api-preview`, NOT MERGED, NOT DEPLOYED.**
Deploying it changes API output (33 of 792 borough/persona scores move by 0.1 because the national
price band moves), so it is Bill's call. Master carries `812a00e` (the not-covered sentence trim,
committed after a full green preflight, NOT yet deployed - the Norwich deploy ships it too).
What the branch adds: `norwich` in the Lambda (3 boroughs, `BACKEND_ONLY_CITIES`), AIP finals for
Norwich International (runway 09 from its NDB chart's recommended-profile gradient), bands, crime,
prices, three scorecard pages under `area/norwich/`, all 102 area pages rebuilt (they said methodology
5.2 against a 5.4 engine), and the not-covered panel linking a scorecard for every API-only borough.
**Ship order when approved** (backend first - the live gates `score sanity` and `area pages match the
live API` stay red until it lands, by design): merge to master (fast-forward), SAM through a reviewed
changeset ([[feedback-sam-deploy-via-reviewed-changeset]]), then `python scripts/make.py data-deploy
web-deploy area-deploy meta-deploy demo-deploy` (openapi + sitemap changed), then drift, score sanity,
area freshness, site-api parity, and search NR2 1NE live: it must read NOT ON THE MAP YET and link
`/area/norwich/norwich/`; `EX1 1HS` must still read NOT COVERED YET. Optional after deploy:
`CITIES=norwich sh scripts/load_road_rasters.sh` (it passes `--live-only` itself) for the per-postcode road tier on
`/v1/environment` (the borough score does not need it). Then reply to the Norwich reporter with the
scorecard link.

**WHERE TO START (2026-09-26, night) - v5.4 + DEFRA LAYER + NORWICH FIX ARE DEPLOYED AND VERIFIED FROM THE ORIGIN.**
Master `8cb8e31` (fast-forward of `ship-v54-and-defra-layer`). SAM via a reviewed
changeset (ScoreFunction `Code` the only direct change), then `make.py data-deploy
web-deploy demo-deploy`, three invalidations completed. Verified: live `/v1/score`
5.4; drift 141/141 (25 data files - the seven city PNGs); score sanity PASS on 28
at 5.4 vs 5.4; area pages 99/99; site == API 6/6; live browser: NR2 1NE renders
NOT COVERED YET, L34 2AA ("St. Helens") lands on Merseyside with Liverpool's
DEFRA map, Manchester paints its DEFRA PNG. The Norwich user (the Norwich report) has
been replied to ("in the middle of fixing it"); a follow-up saying it is live is
now TRUE. Uncovered-postcode spot-check: search NR2 1NE (Norwich) - it must say NOT
COVERED YET. Next: the CAA data request (drafted, not sent) and ROADMAP phase 2's
conventional-SID airports. Previous entry, now superseded:

**(2026-09-26, late) - v5.4 WAS BUILT ON BRANCH `v54-aip-other-airports`, NOT DEPLOYED.**
Built while Bill was away; deploying it is his decision because it changes API
output. The nine other UK airports now take the same AIP derivation as London
(finals everywhere, SID coding-table departures at BHX and NCL). Measured:
DEFRA error unchanged (1.431), weight unchanged (0.30), 5.2% of sampled
geometry-tier postcodes move by a mean -0.02, borough scores and area pages do
not move. Also fixes the ten-city legend showing two swatches for one-colour
lines. See ROADMAP phase 2 for the numbers and the ship order; METHODOLOGY
changelog v5.4. To ship: merge to master (fast-forward), SAM through a reviewed
changeset ([[feedback-sam-deploy-via-reviewed-changeset]] in memory), then
`python scripts/make.py data-deploy web-deploy demo-deploy`, then drift, score
sanity, area freshness, site-api parity.

**PREVIOUS: (2026-09-26, evening) - v5.3 IS DEPLOYED AND VERIFIED FROM THE ORIGIN.**
Master `236657f`. Backend first, via a REVIEWED changeset: the classifier refused
a blind `sam deploy` ("Blind Apply"), so the changeset was created with
`--no-execute-changeset`, described (ScoreFunction `Code` the only direct change;
ChatFunctionRole, ChatFunction and the API were `Dynamic` re-evaluations caused
by `ScoreFunction.Arn`, no replacement), then executed. **Use that route for
every SAM deploy from Claude's session.** Then `make.py data-deploy web-deploy
demo-deploy`, three invalidations completed. Live `/v1/score` serves 5.3; drift
134/134, area pages 99/99, site == /v1/score 6/6. The red `map fits its box` was
the gate unioning corridor tails with geography - corridors are measured apart
now (runway end on screen, tail may leave). **Score sanity then went red on
UB9 6JH (Harefield)**: 4.0 -> 8.0 because v5.3 deleted the hand-drawn Bovingdon
line it sat 0.9 km from; it is outside DEFRA's Heathrow extent entirely. Bill
chose to retarget the probe (`BAND_TEST_EXEMPT` + its own assertion, 3a).

**Same evening, a Reddit-feedback wave (see ROADMAP "From the first public
feedback")**: selected borough is an OUTLINE via one holder,
`paintBoroughSelection()` (was a #141414 fill in seven places); heliports drawn
by scored tier with place names and a two-row legend; London legend names the
lines. Whether it is committed and deployed: check `git log` and
`check_deploy_drift.sh` - do not trust this sentence. **Next: v5.4** (ROADMAP
phase 2 - AIP finals for nine airports, BHX + NCL coding-table departures).

**PREVIOUS WHERE TO START (2026-09-26, morning) - v5.3 built, uncommitted, one gate red (all resolved above).**
London's flight-path corridors are now generated from the UK AIP and the
corridor penalty is fitted against DEFRA (full write-up: METHODOLOGY s4.5 and
the 2026-09-26 changelog entry; CLAUDE.md block "LONDON'S FLIGHT PATHS ARE
DERIVED FROM THE UK AIP"). Everything is in the WORKING TREE, not committed:
new `scripts/build_flight_paths.py`, `scripts/fit_corridor_weight.py`,
`data/flight-procedures.json` (un-ignored in .gitignore); edits to the score
Lambda (generated `FLIGHT_PATHS_LONDON`, `CORRIDOR_WEIGHT = 0.3`,
`METHODOLOGY_VERSION = '5.3'`), index.html (generated `FLIGHT_PATHS`,
`CORRIDOR_WEIGHT` in both ramps, footer v5.3), test_score.py (two parity
tests), preflight.sh (one blocking + one advisory stage), api/index.html
(accuracy 1.879 -> 1.320), openapi.yaml, METHODOLOGY, README, ROADMAP, CLAUDE.md.

**Preflight on 2026-09-26: everything blocking PASSES except `map fits its box`**
- 8 of 99 combinations, **London only**, spilling 13-18 px (1.9% of width) at
768x1024, 1366x768, 1440x900 and similar. Cause: the AIP departure routes run
20 km along track and reach further west (towards WOD) than the old hand-drawn
lines did, so London's drawing now overhangs its frame. Fix it BEFORE
committing - options, cheapest first: (a) check whether `tests/map-fit.mjs`
should be measuring corridors at all (airports outside a city's boundary are
already clipped to the map band; corridors may deserve the same clip);
(b) re-fit London's projection with `python scripts/fit_city_projection.py
--city london` (changes the desktop framing slightly); (c) shorten
`DEPARTURE_KM` - NOT preferred, 20 km is the documented policy. Then re-run
`sh scripts/preflight.sh`. Expected and fine: `score sanity` INCONCLUSIVE
(tree 5.3, live 5.2 until the backend deploys).

**Then:** commit in TWO commits - first the unrelated 25 Sep doc echoes already
sitting in CLAUDE.md / HANDOVER / OPERATIONS / OUTREACH_LOG / ROADMAP from the
noise-legend work (check `git diff` - the legend lines, the Reddit posts), then
v5.3. Deploy order as for any methodology change: backend (SAM) FIRST, then
`python scripts/make.py data-deploy web-deploy` + `demo-deploy` (openapi.yaml
changed) + the api/ page; verify from the origin (drift, score sanity, area
pages, site == /v1/score). Borough scores do not move, so area pages should
not need a rebuild (`build_area_pages.py --check` said OK). After deploy: tell
the Reddit commenter it is fixed, if Bill wants to. Phase 2 (other airports)
is the ROADMAP table "Flight-path corridors from the UK AIP - phase 2".

**Previous WHERE TO START (2026-09-25):** everything committed is DEPLOYED and verified from the origin (`check_deploy_drift.sh` PASS, score sanity 28, area pages 99/99). Read `AUDIT_REPORT_2026-09-25.md` first: its open rows are the list. **I-5 must be fixed before `SignupVerify` is ever flipped** (OPERATIONS s3.9 top). New gates this day: `result close survives a scroll` (net), `noise legend == overlay` (blocking) and `noise legend == publishers` (net) - eight `net_check` stages now. **Never run a Playwright script while preflight is running**: it made `responsive, source` go red on a clean tree this morning. Marketing started: see OUTREACH_LOG -> Public-launch drafts (Reddit rows).


**WHERE TO START (2026-09-19):** ROADMAP -> Open decisions -> "What each open
decision entails", and its closing paragraph "Where this stands after 19 Sep".
**The frontend held on 18 Sep is DEPLOYED and verified from the origin** -
`index.html`, `data/stations.json`, `data/uk-locator.json`, all three together
on a preflight of 45 blocking stages (`RESULT: PASS`, nothing skipped). Three
hash-MATCHes; `stations.json` answers **200 where it answered 403**, having
never existed at the origin; both invalidations Completed;
`check_deploy_drift.sh` **134 of 134** (16 pages, **18** data files, 100 area
pages); a live search renders 4 stations in Manchester and Clapham Junction in
London. **The runbook's deploy order was BACKWARDS and is corrected: run
`python scripts/make.py data-deploy web-deploy`, never the reverse.**
`web-deploy` uploads AND INVALIDATES `index.html`, which carries 5 references
to `stations.json` and 0 inline `_STATIONS` arrays, so web-first leaves a
window in which the live page fetches a file the origin does not have.
The Makefile's own comment on that file had the reasoning right the whole
time while three other holders had the command inverted - mirror drift between
a comment and a runbook. Also raised: `check_deploy_drift.sh`'s data floor
17 -> 18, which had sat one BELOW reality since 18 Sep and so could no longer
have noticed a dropped file. **Still open and still Bill's**: I17 steps 1-3
(SES identity, sandbox exit, two IAM verbs), the EPC token regenerate then
`sh scripts/rotate_epc_token.sh`, the `iam-policy.json` paste (one paste
closes the I17 reads AND the CloudFront response-headers verbs; the
permissions probe reads 5 DENIED until it lands), a second MFA device, the
billing alarm, and the s3.8 IAM review. **`/audit` is due** - last full one
was 13 Sep. Not done deliberately: extraction cuts 2-3, visual polish, NYC
stations, the rebrand. (`web-deploy-all` was reordered data-before-web on
2026-09-25 and is gated.)


**WHERE TO START (2026-09-16):** ROADMAP -> Open decisions -> "What each open
decision entails". **The July HPI roll AND methodology v5.2 (growth anchored
on the currency pool, ROADMAP item 9) are DEPLOYED (16 Sep, 15:40) and
verified from the origin**: `scripts/deploy_hpi_roll.sh` ran end to end (SAM
modified `ScoreFunction` alone; area freshness 99 of 99; score sanity PASS on
28 postcodes at v5.2; site == /v1/score on 6 postcodes; SW11 1AA live at
METHODOLOGY s6's figures), then `demo-deploy` for the changed `openapi.yaml`
the roll runbook does not cover; drift 133 of 133 once the invalidations
completed. The classifier had refused the deploy twice earlier in the day
and let it through on the third attempt - do not plan around either outcome. CHANGELOG 2026-09-16 has the effect, the decision it
carried (quarter key held at 2026-Q3, label and deflator moved) and the two
things it shipped alongside. The roll surfaced ROADMAP item 9: `investor` swings hard in
4-5 borough cohorts on ordinary monthly HPI noise (Hartlepool growth 0.0 ->
10.0) - an observation awaiting a measurement, not a defect. What is left:
the prepared CloudFront badge behaviour (apply, verify two postcodes, THEN
repoint index.html), I17 option A when there is an afternoon for SES, and the
EPC token rotation. Branch protection is ON and the nine Dependabot PRs are
merged (16 Sep evening; master CI green on the merged head). **Rolling a month
inside a quarter, for next time:** `--check --all --vintage <new>` to size it,
`--write --city X` for all 12 (it needs `--city`), `SNAPSHOT_VINTAGE_LABEL`,
`CPIH_12M_PCT[current key]`, `SNAPSHOT_CPIH_PCT` in index.html, `DEFAULT_VINTAGE`
in the script, the s6 worked example (`check_worked_example.py` names every
figure that moved), `build_area_pages.py --write`, then the data-pinned tests -
six moved this time and one of them held a rounding coincidence (Tower Hamlets
-17.0 real in both vintages). The quarter KEY moves only when the month leaves
the quarter. **Moving it** (since 2026-12-16, first for October 2026 -> 2026-Q4):
`SNAPSHOT_VINTAGE` to the label's calendar quarter, `PREVIOUS_VINTAGE` to the old
key, a `CPIH_12M_PCT` entry for the new key (the old key's entry stays: it is the
previous vintage's deflator), then `python scripts/build_hpi_prices.py
--write-previous`, which fills `PREVIOUS_PRICE_TREND` (every sterling city since
2026-12-18; `LONDON_PREVIOUS_PT`, London alone, before) from HPI for the old quarter's
last month, so it does not matter whether it runs before or after `--write`.
`--check` (`check_quarter`) reds on a key, previous key, table or deflator left
behind; the three steps used to live only in memory/project-trends-feature.md.

> **This banner said "BLOCKED ON ONE CONSOLE ACTION as of 2026-09-04" until
> 2026-09-09** - naming a `FlightMapDeployPolicy` that was restored *that same
> day*, five days and three successful deploys ago. **It was the first thing a
> fresh session read, and §0 four lines below it already said the opposite.**
> Kept as a marker rather than deleted, because the failure is structural: a
> banner is written at the moment of maximum alarm and is the last thing anyone
> re-reads once the alarm passes. **A blocker note must name what would retire
> it** - here, `check_aws_permissions.py` returning 0 denied. Run the probe;
> never read a permission out of a document.
> [[reference-flightmap-dev-aws-permissions]]

---

## 0a. THE PER-POSTCODE ROAD TIER COVERS ALL ELEVEN CITIES - loaded and verified 2026-09-10

> **COMPLETE.** `scripts/load_road_rasters.sh` ran 14:06-14:52 on 2026-09-10:
> **764,131 readings and 18,895 surveyed-quiet markers**, no failures file, no
> checkpoint left. Verified live: **M2 4NG 59.8 dB** (it served `None` that
> morning), LS1 62.2, BS1 48.2, TS1 67.9, NG11 8AH `roadNoiseBelowDb: 40.0`
> with the quiet-not-missing notice, SW18 2RW carrying the London marker.
> The Lambda that publishes the bound was deployed first (SAM, 14:29).
>
> **Two things found while it ran.** (1) `Start-Process sh.exe` inherits a
> bare Windows PATH - no `dirname`/`tee`/`date` - so the runbook died in a
> second with the only trace in `roadload.err`; prepend Git's `usr/bin` to
> `$env:PATH` first. (2) **Every bulk load in this repo's history ran ~50x
> slower than it should have**: 25 threads on boto3's default 10-connection
> pool churned TLS on every batch (13/s, against 60/s for ONE thread and 675/s
> once the pool matched). Nottingham took 17 min on the old client; the other
> ten took 21 min on the fixed one. `ddb_write.MAX_WORKERS` is the holder now.

**What it is.** `roadLdenDb` in `london-flight-map-noise-raster` had only ever
been loaded from the London mosaic: SW11 answered 69.1 dB on `/v1/environment`
while **M2 4NG answered `None`** with "not measured, or still being loaded",
though all eleven `defra_road_lden_<city>.tif` had been on disk since August.
Nothing recorded it as open; it surfaced from probing one of the NSPL roll's
new postcodes. **Measured before loading** with the new
`scripts/probe_road_raster_coverage.py`: 100% of live postcodes in every
English city inside their mosaic and surveyed, 549,336 readings, ~370k new
writes. Order: nottingham, teesside, leicester, tyneandwear, bristol,
southyorkshire, merseyside, westmidlands, westyorkshire, manchester, london
(last - it only gains markers).

**A DEFRA zero is a reading, and 2.0% of postcodes are zeros.** Surveyed and
under the lowest mapped band - **40.00 dB in every mosaic, measured** - and the
loader dropped them with the sentinels, so 11,281 quiet postcodes read "not
measured". Audit I3 one tier down. Road mode now writes them as a BOUND,
`roadLdenBelowDb = 40.0`, after asserting the raster bottoms out at 40.00; the
Lambda publishes `roadNoiseBelowDb` with a *quiet, not missing* notice; the
extension renders `< 40 dB Lden`. **The Lambda half is a SAM deploy** - see
the status line under the load's for whether it is live. Either order is safe.

**`--live-only`, and the aircraft runbook must not copy it**: 61% of the scan
is terminated postcodes, which `/v1/score` never reads road for and
`/v1/environment` cannot reach (reverse geocode returns live postcodes).
Aircraft is read off a terminated postcode by `/v1/score`.

## 0. THE AUGUST 2026 NSPL ROLL IS COMPLETE - table, derived shares, area pages. 2026-09-10.

> **Nothing is outstanding from the roll.** The load finished at 22:33 on
> 2026-09-09 (2,704,825 rows in 58 minutes, `__META__` re-stamped `2026-08`,
> `NSPL_VINTAGE` moved AFTER the run - commit `94329a9`), and the DERIVED
> SHARES were re-run on 2026-09-10, which is the half the load could not do.
> **DEPLOYED AND VERIFIED FROM THE ORIGIN the same day**: backend first
> (`ScoreFunction` alone changed), then `borough-extra.json`, `area/` and
> `sitemap.xml` with one invalidation, Completed. Merton serves **5.9** on
> `/v1/score` and on its area page, Dudley's deployed record reads `low`,
> `area pages match the live API` **99 of 99**, deploy drift **133 of 133**,
> `site == /v1/score` agreeing on every component of 6 postcodes.
>
> **What is left, and WHEN each item is safe to do, is a table in
> `ROADMAP.md` under "Open decisions" (written 2026-09-10).** Next
> time-triggered item: the July 2026 HPI, ~16 Sep. Everything else there is
> either Bill's decision or needs the console. **Both of the things that
> table corrected are now CLOSED (2026-09-11):** the field is renamed to
> `healthcareWithin500mPct` (it was never a contract change), and audit I1 is
> closed as **won't-fix** - `/v1/regions` and `/v1/changes` stay
> unauthenticated because their consumers are two public pages and a blocking
> preflight gate, the same argument that keeps `/v1/environment` open.

**WHAT THE ROLL WAS.** The **August 2026** NSPL, replacing the February 2026
edition the table had held since July. Measured before loading: **+5,494
postcodes, 0 removed**, live 1,807,729 -> **1,810,364**, 72,554 positions
refined (median 20.5 m), and **81 LAD reassignments touching a borough we
score**. A routine currency roll.

### WHAT THE RE-DERIVATION MOVED - measured from the git diff, not the check

`build_borough_bands.py --check` reported **241 disagreements** against the
February-derived holder and truncates its list at 40, so the movement was
sized from `git diff` after `--write --write-lambda`:

| Field | Boroughs moved | Largest move |
|---|---|---|
| `roadNoiseAboveWhoPct` | 61 | 0.4 (Darlington 53.7 -> 53.3) |
| `healthcareWithin1kmPct` [^hcname] | 53 | 1.0 (Dudley 40.3 -> 39.3) |
| `floodMediumOrHighPct` | 48 | 0.45 (Tower Hamlets 1.17 -> 0.72) |
| `transportWithin800mPct` | 38 | 0.2 (Ealing 69.4 -> 69.2) |
| `floodCoverage` / `roadNoiseLdenMedian` / NO2 / PM2.5 | 21 / 16 / 1 / 2 | <= 0.2 |

[^hcname]: Named `healthcareWithin1kmPct` at the time of this roll; **renamed
    to `healthcareWithin500mPct` on 2026-09-11** (audit I2 - the radius was
    always 500 m). The row is left under its contemporary name because it is a
    record of what moved on 9 Sep, not a description of the field today.

**240 numeric moves, none of the four SCORED fields by more than 0.5, and ONE
band flip.** Published effect on the 99 area pages: six `Environment`
components move by 0.1 (Barking and Dagenham, Hackney, Haringey, Merton, Tower
Hamlets, Salford), **one headline score moves - Merton 6.0 -> 5.9** - and
Dudley's road-noise label reads `Low`. That is the whole of it: a 20 m median
position refinement produces tenth-of-a-point moves, and the one composite
that crossed a rounding boundary is the number to verify live.

**Dudley is a hairline, not a defect, and it exposed a standing property worth
knowing.** It publishes `roadNoiseAboveWhoPct: 50.0` BEFORE AND AFTER while the
band went `moderate -> low`: the unrounded share crossed the `>= 50` cut under a
rounded figure that did not move. Measured across every published band: **4 of
258 band/figure pairs** disagree with the band their own printed figure implies
- Dudley, plus Bury, Leeds and South Gloucestershire, which print `1.5x WHO`
with `moderate` because the ratio is 1.50x and the `good` cut is `<= 1.5`.
Three of the four pre-date this roll. **Bands are cut on the unrounded share**,
deliberately - banding from the rounded figure would be the "round twice" §6 of
METHODOLOGY rejects for the score - and §7.1 now says so. Do not "fix" it by
rounding first.

### THE ORDER OF OPERATIONS, for the next roll

> **Since 2026-12-05 the roll goes in WITH the next planes roll** (Bill's pick A;
> `docs/lessons/aws-and-loaders.md` has the story). The planes pages refuse an
> NSPL the planes counts were not made on (November 2026: 26 districts). When ONS
> publishes, download the edition and measure its delta, keeping the file BESIDE
> `data/nspl.csv`; swap it in at the planes roll and run steps 1-7, then the
> planes steps (`docs/lessons/in-progress-measurements.md`, the September roll)
> on the new positions, with one preflight at the end. **November 2026 was the
> first done this way, 2026-12-28** (`docs/lessons/in-progress-measurements.md`,
> `aws-and-loaders.md`); February 2027's edition is the next.
> Two things the steps below predate: `PROVENANCE_PERIODS['ons-nspl']` in the
> score Lambda moves with `NSPL_VINTAGE` (`tests/test_provenance_periods.py`),
> and step 7's readers are now SIXTEEN files (2026-12-05). Re-run:
> `build_borough_bands.py`, `load_defra_air_quality.py --live-only`, the road
> and aircraft re-samples (`load_defra_raster.py` through
> `scripts/load_road_rasters.sh` and `scripts/load_aircraft_rasters.sh`),
> `build_aircraft_quiet_dataset.py`, `build_city_neighbourhoods.py --write-index`,
> `adsb_postcode_averages.py` and the planes builders, `build_area_pages.py`.
> **Moved postcodes (2026-12-07):** at the swap, KEEP the old edition aside
> (`data/nspl-aug2026.csv`, never deleted), and after the road and aircraft
> re-samples run `python scripts/remove_lost_readings.py --old-nspl <that file>`,
> then the same with `--apply` (`AWS_PROFILE=flightmap`): the re-samples UPSERT
> at each postcode's NEW place, so a field the new place lacks would stay
> (measured 7 Dec for November: ~414 among live postcodes, 5 aircraft, 230 road
> readings, 179 below-40 bounds). The measurement before the swap is
> `scripts/nspl_delta.py` (read only). Not readers to re-run: the analysis
> scripts `fit_airport_shape.py`, `fit_corridor_weight.py`,
> `check_quiet_estimate_error.py`, `probe_aircraft_raster_coverage.py`.

1. Load the table (`load_nspl.py`, checkpointed, ~1 h at the batch-write rate).
2. `NSPL_VINTAGE` only AFTER the run; re-stamp `__META__`.
3. `build_borough_bands.py --check` to size it, `--write --write-lambda` to
   land it in BOTH holders (never `--sync-lambda`, which skips Cardiff and
   Nottingham), `tests/test_borough_data_parity.py` to prove they agree.
4. `build_area_pages.py --write` - the pages BAKE scores.
5. Preflight. **Expect `area pages match the live API` red until the backend
   is deployed** - the source is ahead of the Lambda, which is the correct
   state to be in before a backend-first deploy, not a defect.
6. Deploy backend (SAM), then `borough-extra.json`, then `area/` with its
   invalidation. Verify from the origin: drift, freshness, Merton.
7. **The POSTCODE-level tiers, which steps 3-6 do not touch (closed for this
   roll on 2026-09-10 afternoon).** Eight scripts read `nspl.csv`; the bands
   builder is one. The others sample DEFRA at postcode POSITIONS and write
   per-postcode rows, so a roll leaves them describing the old edition until
   re-run: **1,520 new live postcodes in covered cities had no air-quality row
   and 154 sat on an aircraft contour but scored from geometry** (B13 0FF
   served no NO2 while B13 0FD, 1 km away, served 13.1). With the connection
   pool fixed these are minutes, not days: London aircraft export 70 s, seven
   per-airport coverages ~20 s each, air quality ~40 min live-only. Then
   `build_aircraft_quiet_dataset.py` (both files) - the site must move with
   the table, and it did: **London 35,352 -> 35,441 measured postcodes, 186
   re-read; regions 7,339 -> 7,332, 150 re-read**, the largest moves all
   traceable to ONS position corrections (E16 1QF moved 873 m under the City
   Airport approach, 10.0 -> 5.0). Both deployed with `no-cache` and
   invalidated the moment the table held them. And
   `build_city_neighbourhoods.py --write-index`: 421 of 481 centroids moved,
   median 3 m, largest 55 m, nothing added, dropped or re-priced - kept so
   every NSPL-derived artefact is on one edition. `data/district-msoa-names.json`
   regenerates with it. **Every consumer of `nspl.csv` was then on August 2026**
   (on November 2026 since 2026-12-28).

### THE SCHEMA TRAP THIS ROLL EXPOSED - read before the next roll

**The NSPL geography columns carry a year suffix and it MOVES.** February
publishes `lad25cd`/`ctry25cd`/`rgn25cd`; August publishes `lad26cd`/`ctry26cd`/
`rgn26cd`, and the file went 36 columns to 35. The CODES are unchanged - all 94
`LAD_TO_BOROUGH` entries appear in both editions - so only the header moved.

**Four scripts read those columns and only one survived it.**
`build_city_neighbourhoods.py` already resolved by prefix; the other three were
pinned. All four resolve by prefix now, and `load_nspl.py` binds the columns
before the first row rather than per-row.

**`build_borough_bands.py` would have failed SILENTLY**, which is the part to
remember: it read `row.get('lad25cd', '')`, and `.get` with a default returns
`''` instead of raising. Every postcode would have missed its borough, an empty
map would have been returned, and the only symptom was `0 live postcodes across
0 cities`. Its floor was `if seen and not retired`, which never fires when
`seen` is 0. This is the script that WRITES BOTH SCORE HOLDERS. There is an
`if not seen` floor now. *A `.get` with a default is a silent skip wearing a
guard's clothes.*

**The download is not one file.** The Geoportal zip carries a combined
`Data/NSPL_AUG_2026_UK.csv` (964 MB) AND a `Data/multi_csv/` split of 182
per-area files. The loader wants the combined one at `data/nspl.csv`. The
February file is preserved as `data/nspl-feb2026.csv` for exactly the
before/after diff this roll needed.

---

## 0w. METHODOLOGY v5.0 IS DEPLOYED AND VERIFIED.

> **NOTHING IS OUTSTANDING FROM THIS WAVE.** v5.0 changed 737 of 792 published
> scores and is live. Verified from the ORIGIN throughout, never from a deploy's
> exit code: drift **133 of 133**, `area pages match the live API` **99 of 99**,
> `site == /v1/score` agreeing on every component of 6 postcodes, `score sanity`
> **28 postcodes**. Barking serves **4.4**, Wandsworth **0.4 / 4.6**, and
> SW11 1AA serves **5.0** - METHODOLOGY s6's worked example exactly.
>
> **Deploy order was backend first, and that is not optional.** `index.html`
> computes v5.0 locally, so a frontend-first deploy puts the site ahead of the
> API on every borough. `make` is not on PATH in Git Bash, so the uploads were
> the manual equivalents of `web-deploy` / `area-deploy` / `meta-deploy` /
> `demo-deploy`, and `export MSYS_NO_PATHCONV=1` before every
> `create-invalidation` is load-bearing.
>
> **`check_deploy_drift.sh` caught a surface I had missed** -
> `score-demo/api-docs.html`, the WCAG target-size fix from the earlier commit.
> Run it after every deploy; a deploy that reports success is not a deploy that
> shipped everything.

**What v5.0 is.** Affordability is a LOG scale against the 5th-95th percentile
of borough medians across the whole currency pool, replacing min-max within each
city. Barking and Dagenham **10.0 -> 4.4** at GBP 371,030; Stockton-on-Tees
**0.0 -> 9.5** at GBP 170,923. All **1,619 of 4,371 inverted cross-city pairs**
are gone. London falls a mean **1.55**, Teesside rises **1.28**.
`context.priceRankInCity` is new and carries the within-city standing.

**The linear p10/p90 that ROADMAP recommended was measured and REJECTED** - it
flattened four of thirteen cities. Do not "simplify" the log back to linear; the
comparison table is METHODOLOGY s4.2. Full detail in
`memory/project-affordability-v50-2026-09-09.md`.

**Two defects found while doing it, both closed.** The site pooled **86**
sterling boroughs against the Lambda's **94** (it has no CITY_DATA entry for the
backend-only Cardiff and Nottingham), so four boroughs disagreed by 0.1 - only
`borough-score-parity.mjs` could see it, because the formulas were bit-identical
and the holders merely disagreed about who is in the country. And
`check_worked_example.py` had **never compared affordability**: a `hasattr()`
guard on `calc_afford`, a name the engine does not have.

Also in this wave and already covered below: WCAG 2.2 AA now blocks, and the
response publishes APPLIED weights.

---

## 0x. The 09-08 wave - DEPLOYED; WCAG 2.2 closed 09-09.

**Verified from the ORIGIN, not from a note.** Live `index.html` is
byte-identical to source (sha256 `69245f00f48d085b...`), serves
`Cache-Control: no-cache`, and `#country-selector` reads `role="group"`.
`check_deploy_drift.sh`: **133 of 133 surfaces plus five origin headers.**

`ROADMAP.md` said the 09-08 wave was *"Source only - not yet deployed"* and the
banner above said the deploy was blocked. **Both were false, and both were
corrected by asking the origin and the IAM probe** rather than by reading the
next document along. That is now the third and fourth phantom in eight days;
see the note at the head of §0's open list.

**Still genuinely outstanding** - console-only, `flightmap-dev` cannot do them:

| | |
|---|---|
| `Permissions-Policy` | absent. The distribution runs the AWS **managed** `SecurityHeadersPolicy`, which cannot be edited and never carried one. Needs a **custom** policy; `CreateResponseHeadersPolicy` is DENIED, `UpdateDistribution` is GRANTED, so only the create step needs a console. Use `geolocation=(self)`, **not** `geolocation=()` - the PWA ships "Score where I am" |
| `X-Frame-Options` | serves `SAMEORIGIN`; **`DENY` is the honest fix**, since every page's CSP *claims* `frame-ancestors 'none'` and cannot deliver it from a meta tag. Safe - there is not one `<iframe>` in the repo |
| Billing alarm | **DOES NOT EXIST**, though `OPERATIONS.md` s7 stated it flatly and ROADMAP reasoned from it. Zero alarms in us-east-1, the only region `AWS/Billing` publishes to. `budgets:ViewBudget` is denied, so an AWS **Budget** could exist unseen - *"I could not look" is not "it is absent"* |

---

## 0y. The 2026-09-07 state - AUDIT WAVE DEPLOYED AND VERIFIED.

**Commit `b69406a`, pushed. Backend via SAM, then 145 web uploads and 8
CloudFront invalidations, all Completed. `check_deploy_drift.sh`: 133 of 133
surfaces match the live origin.** Verified from the ORIGIN throughout, never
from a deploy's exit code.

**8 criticals and 11 importants closed** - see `AUDIT_REPORT.md` for the full
list and `memory/project-audit-2026-09-07.md` for the lessons. Verified live:

| | |
|---|---|
| Nottingham | `score 8.0, live 4.5` (was 8.3 / 5.3) - retired stations were in the SCORED transport share |
| London `/v1/score` | credits HM Land Registry again |
| `/badge?postcode=../outcodes/SW11` | **404** (was a 500 with a JSON body) |
| `/v1/changes` | no longer credits a postcode resolver it never calls |
| mobile homepage | **9 reachable links** at both phone orientations incl. /privacy /terms (was **1**) |
| `area/london/wandsworth/` | credits the Environment Agency (90 pages do; 0 did) |
| `area pages match the live API` | **99 of 99** - the one red stage, now green |

Preflight at commit time: **38 of 39 blocking stages pass.** The single FAIL
was `area pages match the live API`, correctly reporting the Nottingham page
baking 8 against a live API still serving 8.3 - source ahead of deploy. It is
green now.

### SECOND WAVE, same day - commit `9f8b57b`, DEPLOYED AND VERIFIED

Everything in it was a correction to something false or a latent defect, so
none of it needed a decision. **Preflight 43 of 43**, none skipped, none
inconclusive. 45 uploads, 8 invalidations, drift check 133 of 133.

- **METHODOLOGY s6 rebuilt and GATED.** It had broken its own reproducibility
  claim three times. `scripts/check_worked_example.py` re-derives every input,
  both cohort bounds, the components, the weights and the final arithmetic;
  proven red on a transposed score and a stale input. **Why it kept drifting:**
  at SW11 1AA the live `quiet` comes from the DEFRA RASTER, not the geometry
  the example hand-derived, so every growth in raster coverage diverged it
  again. Check `quietResolution` before hand-deriving quiet for any postcode.
- **Two more orphaned gates wired in** (5th and 6th here). `pwa-check` was
  reachable only via `make`, absent from PATH in Git Bash, so it had never run;
  it takes `SMOKE_BASE` now. `changes-why` found a STALE ASSERTION, not a
  defect: it required "market fell", but the mean trend moved -3.35% -> -3.03%
  so the market did not fall and the page rightly stopped saying it had.
- **LICENSING.md** gained five datasets in live use, including the curated New
  York scored inputs - five boroughs of a commercial API scored from inputs
  with no licensing position recorded anywhere. The TfL row credited TfL for a
  sub-score NaPTAN has supplied since v3.6.
- **PROJECT_DOCUMENTATION.md** described the live, key-gated, billable
  `POST /v1/chat` as removed, and was stale on every headline fact.
- **`security.txt` `Policy:`** pointed researchers at a licence table.
- **The device token** now uses `crypto.getRandomValues`; it IS the favourites
  partition key, so it is a security value, and the old comment defended
  `Math.random` as "still passes the format check" - the wrong test.
- **`build_borough_bands.py`** got exact-match-first borough lookup. It kept
  the single substring pass `index.html` was corrected away from on 2026-08-12,
  and it is the half that WRITES: proven, the old pass sends North West
  Leicestershire to Leicester's record.
### TWO ITEMS LEFT OPEN ON PURPOSE

> **This list said THREE until 2026-09-08, and the third had been closed by the
> commit that wrote the list.** Item 3 was "METHODOLOGY s6 does not reproduce" -
> while the SECOND WAVE section forty lines above, in this same file, records
> s6 being rebuilt and gated by `scripts/check_worked_example.py`. The gate is
> green: 16 comparisons, every input, bound, component, weight and the final
> arithmetic agreeing with the engine. `AUDIT_REPORT.md` carried the same ghost
> as I6.
>
> Nothing was wrong with the work; the RECORD was wrong, and a to-do that has
> already been done costs a session to disprove every time it is read. This is
> the same failure the near-term task list carries a standing warning about -
> *"the stale record is what does the damage, not the missing work"* - and it
> has now produced a phantom twice. **When a wave closes an item, delete it from
> the open list in the same commit that closes it.**

1. **The IAM privilege-escalation path** - `OPERATIONS.md` s3.8 has the
   procedure. `flightmap-dev` can attach `AdministratorAccess` to a Lambda role
   it may create and then `UpdateFunctionCode`; the same credential is in
   GitHub Actions secrets on a repo confirmed **PUBLIC**. Not fixed from here
   because the condition needs `iam:ListAttachedRolePolicies` (denied) and a
   permissions boundary, and a blanket Deny on `/apikeys*` would break
   CloudFormation. **Needs a console session AND a real deploy to verify** -
   the permissions probe covers 18 of 110 actions and says nothing about a
   deploy. An untested IAM edit is what caused the 3 Sep outage.
2. ~~**`healthcareWithin1kmPct` measures 500 m.**~~ **DONE 2026-09-11 -
   renamed to `healthcareWithin500mPct`.** It was not a contract change: the
   key lived in `data/borough-extra.json` alone, emitted and read by nothing
   else. Verified by full re-derivation (86 compared, 0 moved). A new
   orphaned-key guard covers the next rename - see AUDIT_REPORT I2.
**The four decisions from 2026-09-04 are still open and unchanged** - see s0.3
below.

---
## 0z2. The 2026-09-04 state - 2026-09-04. AWS RESOLVED, WAVE DEPLOYED. DECISIONS REMAIN.

### 0.0 DONE 2026-09-04 - the policy was restored

**RESOLVED.** The whole of `backend/iam-policy.json` was pasted into
`FlightMapDeployPolicy`, and `scripts/check_aws_permissions.py` now reports
**18 granted, 0 denied**. The diagnosis below is kept because the
FINGERPRINT is worth recognising again: a perfect split along the statement
seam is what a console edit that OVERWRITES looks like, as against one that
appends.

**`FlightMapDeployPolicy` had been REPLACED by the Observability statements
rather than extended by them.** Measured, not inferred: every action inside
those statements was granted and every action outside them was denied.

| Granted | Denied |
|---|---|
| `cloudwatch:*` read, `lambda:ListFunctions`, `logs:StartQuery`/`DescribeQueries` | `s3:*`, `cloudformation:*`, `lambda:GetFunction`, `apigateway:GET`, `dynamodb:*`, all four `logs` read verbs |

So **no deploy of any kind can run** - not `make web-deploy-all` (needs
`s3:PutObject`), not SAM (needs `cloudformation:*`, `iam:PassRole`), not a
CloudFront invalidation - and `log retention == privacy.html` reds because it
cannot read log groups, which gates **every commit in the repo**.

**Fix:** IAM -> Users -> `flightmap-dev` -> `FlightMapDeployPolicy` -> Edit ->
JSON, and paste the WHOLE of `backend/iam-policy.json` with
`REPLACE_WITH_YOUR_AWS_ACCOUNT_ID` -> the account ID (`aws sts get-caller-identity --query Account --output text`). It is 4,940 non-whitespace
characters against a 6,144 limit. The three Observability statements are already
in that file, so nothing currently working is lost.

**Then verify, in this order:**

```
python scripts/check_aws_permissions.py     # expect 18 granted, 0 denied
sh scripts/check_log_retention.sh           # the blocking gate
sh scripts/preflight.sh                     # ~25 min, then commit
```

`scripts/check_aws_permissions.py` is NEW and is what found this. It is a
capability PROBE, not a policy diff, because `iam:ListAttachedUserPolicies` is
itself denied - the live policy cannot be read from here at all. **There is no
admin profile on this machine**; `default` holds an invalid token, so this is
Bill-in-the-console work.

### 0.1 The wave is COMMITTED, PUSHED AND DEPLOYED.

**Committed 2026-09-04 as `2b08ba9`**, pushed to origin/master: 17 source and
doc files, 3 new gate scripts, 99 rebuilt area pages.

The full preflight ran: **38 of 39 blocking stages PASS**, including every
network stage - `score sanity (live API)`, `flood == EA service (georef)`,
Playwright e2e, `area pages match the live API` 99/99, `responsive, live`.
The single FAIL is `log retention == privacy.html`, and its own output says
why: `AccessDeniedException ... logs:DescribeLogGroups`. **The gate reports
UNVERIFIED, not a disagreement with the page.**

**Committing was a deliberate, authorised exception**, recorded in the commit
message. Committing source changes nothing about what `/privacy` serves, so
the exposure that gate guards is identical either way - while holding the
wave back kept it on ONE MACHINE ONLY, which is the failure the multi-device
rule exists to prevent, and which has already cost this repo 21 stalled
commits once.

**DEPLOYED 2026-09-04.** `web-deploy-all` ran all 53 commands - it CHAINS
`area-deploy`, so that is not a separate step - all 8 CloudFront
invalidations reported Completed, and `sh scripts/check_deploy_drift.sh`
reports **133 of 133 surfaces matching the live origin** with all 20
precached assets present. Verified from the ORIGIN, never from the deploy's
exit code. No backend deploy was needed: the wave touched no
`backend/lambdas/` file.

**`make` is still not on PATH in Git Bash here**, so the run went through a
runner that derives the recipes from the Makefile rather than a hand-copied
list. One trap worth keeping if that is ever rebuilt: Python's
`subprocess(shell=True)` on Windows is **cmd.exe**, which cannot parse the
POSIX `VAR=value command` prefix every recipe here uses - it answers
`'AWS_PROFILE' is not recognized` and dies on line 1. It must be `sh -c`.

### 0.2 What the day produced

- **The estimator's accuracy is published** to B2B buyers - MAE **1.879** over
  all 35,352 London postcodes DEFRA measured, with median 1.5, p90 4.2 and a
  signed bias of **-1.74 meaning it reads LOUDER than DEFRA**. Backed by
  `scripts/check_quiet_estimate_error.py`, which reproduces every figure.
  **Do not quote it as a global accuracy figure** - it describes postcodes near
  airports, the only population where a comparison exists.
- **Audit F2 and F3 CLOSED.** The published OpenAPI spec contained the string
  `env` **zero times** while every UK response outside Cardiff and NYC carries
  the component, and declared `enum: [london, nyc]` in **four** places against
  thirteen served cities. Now gated by `check_openapi_matches_engine.py`
  (blocking), which walks the document for enums rather than checking known
  paths - and caught a fourth city enum the hand fix had missed.
- **The flood gate's 403 diagnosed.** Not latency: a token bucket returned as
  403, sustaining ~1 request per 10s. `WORKERS` 2->1, `PAUSE_S` 0.8->10.
  London went from 3/3 and 5/5 with four samples lost, to **4/4 and 4/4 with
  none lost, and faster**.
- **The 99 area pages** gained the Environment row (90 carry it; the 9 without
  are exactly Cardiff and NYC) and a cohort-scaling caveat.
- **`a11y-source.mjs`** had the same fixed-1200ms settle that `panel-contrast`
  was fixed for on 1 Sep. Now a bounded poll, proven red.

### 0.3 FOUR DECISIONS WAITING ON BILL - all change published numbers
###     (recommendations added 2026-09-04, below the four)

1. **Affordability scaling.** Min-max WITHIN each city, so every city's
   cheapest borough scores 10.0 and its priciest 0.0. **Barking and Dagenham
   publishes 10.0 at GBP 371,030 while Stockton-on-Tees publishes 0.0 at
   GBP 170,923** - 2.2x cheaper, reading as least affordable. The ten points
   cover GBP 40k in Merseyside and GBP 879k in London. Now DISCLOSED on every
   surface; whether to change the scaling (national anchor? wider cohorts for
   the 1.2x cities?) is open.
2. **Weights do not reproduce the score** where a component is absent. The
   engine renormalises and publishes un-renormalised weights, so
   `sum(components * weights)` gives **3.9 against a published 4.5 for
   Brooklyn** and 5.4 against 6.3 for Cardiff. Documented in the spec and
   pinned by the gate; the fix (renormalised weights? a `weightsApplied`
   field?) is a response-contract change.
3. **The 0.60 price-led threshold.** Its justification has expired - London
   moved **-0.23 -> +0.55** when `environment` shipped and now sits 0.05 below
   the line, inside the gap the comment called empty.
4. **Flood-gate caching.** ~15 min on a blocking stage, irreducible at 88
   requests. Caching on mosaic sha256 with an expiry would fix it, but a cache
   is also how a gate stops checking.

**RECOMMENDATIONS, 2026-09-04.** Each is a recommendation, not a decision -
all four still change published numbers and all four are Bill's call.

1. **Affordability - national anchor with percentile clamping, AND publish the
   within-city rank separately.** The diagnosis is that **affordability is the
   only component not anchored on a published external threshold**: quiet uses
   measured DEFRA footprints, liveability uses DfE's 0.0 anchor and crime per
   1,000, environment uses WHO 2021 and the EA's 10% Medium-or-High cut.
   Affordability alone is "relative to cohort", and that exception IS the
   Barking/Stockton result. Clamp at the national p10/p90 of the 99 borough
   medians rather than raw min-max, so a single outlier cannot set the scale.
   Keep the within-city signal as an EXPLICIT RANK ("3rd cheapest of 33 in
   London") rather than a disguised score - pure national anchoring flattens
   most of London to 0.0, and choosing WITHIN a city is the dominant consumer
   use case. Surface both with honest labels; an optional field beside a wrong
   one is the `lineStatusAvailable` failure, which this repo has now hit four
   times.

   > **DO NOT reach for a price-to-earnings ratio**, the standard UK
   > affordability measure and the obvious fix. `METHODOLOGY.md` section 10
   > commits publicly that **"income or wealth distributions of residents"**
   > are NEVER inputs, and that section exists because the customer set
   > includes **Sharia-compliant home-finance providers** - regulated lenders,
   > where indirect discrimination is a live compliance question. ONS's ratio
   > uses WORKPLACE-based earnings, which is arguably a different thing from
   > resident income, so this is genuinely arguable - but it is a fine line to
   > walk in a published fairness commitment, and crossing it means rewriting
   > section 10 deliberately rather than as a side effect.

   Changes every published affordability number, so it is a v5.0 bump. Use the
   existing `?compare=previous` and `/v1/changes` machinery to explain the
   movement, and **do this LAST of the four** - the other three are cheap.

2. **Weights - make `weights` the APPLIED (renormalised) weights**, so
   `sum(components * weights) == score` holds by construction, with a gate
   asserting that invariant for every persona x city INCLUDING the
   absent-component cases. **Not a separate `weightsApplied` field.** That is
   precisely the shape this repo has been burned by: the producing comment for
   `lineStatusAvailable` said "consumers can upgrade to read the flag; none is
   required to", which made the second half optional and it never happened. An
   optional correct field leaves the naive computation wrong for everyone who
   does not know to switch. Keep the persona's NOMINAL weights in the spec,
   where they are a definition rather than a reproduction aid.

3. **The 0.60 threshold - delete the constant, use a STRUCTURAL test.** The
   real question is not the correlation but whether anything besides price
   distinguishes the rows, and for the nine generated cities that is knowable
   without measuring: `crime` is 0 (not published at district geography) and
   liveability is inherited from the borough, so price and aircraft quiet are
   all that vary. London and NYC carry curated medians and a hand-assigned
   crime modifier, so they hold a real differentiator. A structural test is
   deterministic, cannot expire the way 0.60 did, and settles London cleanly
   wherever its correlation drifts next. Same move that dissolved
   `min-height: 380px` in the D3 landscape fix: **a magic number whose job is
   to approximate a fact you can read straight off the data holder dissolves
   when you read it.**

4. **Flood gate - content-key the cache, plus a rotating full check.** Key on
   each mosaic's sha256 so an unchanged city is skipped, **always verify one
   rotating city regardless**, and hard-expire the whole cache at 7 days. Most
   runs drop to near-zero, all 11 cities still get a real EA round-trip within
   ~11 runs, and the gate cannot silently stop checking - which is the actual
   risk named. Print skipped cities **in their own position**, per the
   `--skip-e2e` lesson: a stage that vanishes from a report is
   indistinguishable from one that passed.

---

## 0z. The 2026-09-02 state, superseded by §0 above

**The four corrected numbers are now serving users.** Verified from the ORIGIN,
not from the deploy's exit code:

| | Before | Live now |
|---|---|---|
| `area/nottingham/rushcliffe/` | 5.0, `Quiet skies 10.0/10`, band `Low` | **3.4**, `Quiet skies 5.0/10`, band **`Moderate`** |
| `area pages match the live API` | FAIL, 48 stale | **OK, 99 of 99** |
| 8 spot-checked surfaces | 5+ drifting | **all match source (sha256)** |
| `/v1/regions` | - | `methodologyVersion 4.0`, 13 cities |

Backend went first (SAM: Score, Epc, Transport, Chat all `UPDATE_COMPLETE`),
then the web half, then **all 8 invalidations waited to `Completed`**.

### 0.1 THE DEPLOY UNCOVERED A REAL DEFECT - `area-deploy` never invalidated

`make area-deploy` was the **only** deploy target with no
`cloudfront create-invalidation`, and no other target's paths covered
`/area/*`. So all 100 pages uploaded to S3, every command reported success, and
**CloudFront went on serving the old copies** - the verified origin still
published Rushcliffe at `Quiet skies 10.0/10` after a "successful" deploy.

`--cache-control "public,max-age=3600"` is what made it silent rather than
obvious: the stale window closes by itself within the hour, so the same deploy
looks broken if you check immediately and fine if you check later, which reads
as a flaky check rather than a missing step. **Same shape as the 2026-08-26
incident** already recorded in CLAUDE.md - uploads succeed, cache is not
cleared, the deploy looks done. Fixed in the Makefile.

### 0.1a The stale-generated-script trap, hit immediately afterwards

Worth knowing because it will happen again. `make` is not on PATH in Git Bash
here, so the web deploy is run by having GnuWin32 make PRINT its recipes
(`make -n web-deploy-all`) and executing them in bash - GnuWin32 make runs
recipes through `cmd.exe`, which cannot parse the `VAR=x cmd` inline
assignments these recipes use.

That captured script is a SNAPSHOT. The second deploy of the day reused the one
captured before the Makefile was fixed, so it shipped **without the `/area/*`
invalidation** - reproducing, within the hour, the exact defect §0.1 had just
closed. Regenerate the script after any Makefile change, or the fix exists in
git and not in what actually runs.

### 0.2 The gate that should have caught it could not see 117 of its surfaces

`scripts/check_deploy_drift.sh` reported **"5 of 16 surfaces differ"** while the
true figure was ~106: its `SURFACES` list held 16 PAGES and **zero** of the 17
files `make data-deploy` uploads, and none of the 100 area pages. Measured that
morning: **all 100 area pages differed from the origin** and the gate said
nothing, because neither `borough-extra.json` nor `area/` is a "page".

`tests/area-page-freshness.mjs` does not cover it either - it reads the SOURCE
off disk and compares to the live API, so a rebuilt-but-never-deployed set
passes it.

Now compares **133 surfaces** (16 pages + 17 data + 100 area). Both new lists
are DERIVED - the data list from the Makefile target that deploys it, the area
list by walking `area/` - so neither can freeze the way
`mobile/scripts/copy-web.mjs` did (F41). **Proven red three ways**: a wrong
origin (0/17 and 0/100), the data floor at 0, and the area floor at 0 with data
satisfied.

### 0.3 Also in this second wave

- **D8 mobile half CLOSED.** Measured first, at 390x844 with a borough
  selected: `#sidebar-title` was **0x0** and the panel carried **no h1 and no
  h2 at all** - six h3s and nothing over them. There is **no tabbed "analysis"
  view** to reach; the result renders as a card inside `data-mview='search'`,
  which is what defeated the previous attempt. Fixed with flex `order` (the
  first `order:` declarations in the file), because simply un-hiding
  `.sidebar-header` puts it in the map chrome band. Re-measured: phone now
  shows `<h2> HOUNSLOW`, desktop unchanged, `responsive.mjs` **71/71 clean**,
  `panel-contrast` 88 phone nodes and **0 below AA**.
- **D11's fixable half CLOSED.** **No page declared `color-scheme` at all.**
  The 99 area pages repaint for dark mode but the browser still drew its own
  furniture light. Added to both templates in `build_area_pages.py`. Whether
  the 9 MAIN pages should get dark mode at all is D9 and remains Bill's call.

### 0.4 Still open

- **D9**, four visual systems across nine page types, and the main-page dark
  mode question above.
- ~~**Throttle limits for five unauthenticated routes**~~ **CLOSED IN SOURCE
  2026-09-07, NOT YET DEPLOYED.** The recorded blocker - "the numbers must come
  from measured traffic and `flightmap-dev` is denied the observability
  permissions" - **stopped being true on 2026-09-04**, when the deploy policy
  was restored. `cloudwatch:GetMetricStatistics` and `ListMetrics` came back
  with everything else, and nothing re-read this line. *A recorded blocker is a
  timestamp, not a property* - the same lesson the permissions entry carries,
  now proven in the other direction too.

  **The numbers are measured**, by `scripts/measure_route_traffic.py` (new).
  Each of the three consumer-path routes has its OWN Lambda, so `Invocations`
  IS that route's request count; `/epc` is measured beside them as a
  CALIBRATION ANCHOR, because index.html fetches it on the same postcode
  lookup and it has run at 3 RPS / 6 burst since 2026-07-24 without a reported
  429. Over 30 days to 2026-09-07: `/nhs` 3,402 requests peaking at 14/min,
  `/sold-prices` 3,553 at 14/min, `/transport` 2,322 at 12/min, against
  `/epc`'s 3,731 at 15/min. So the anchor is a busier route surviving a
  tighter limit, not a guess.

  Set: `/sold-prices` **3/6** (mirrors /epc - one HMLR call, no published
  quota), `/nhs` **2/5** (Overpass is donated, ~10k/day per IP over SHARED AWS
  egress addresses), `/transport` **2/5** (TWO TfL calls per request, and we
  call TfL unregistered). `/v1/regions` and `/v1/changes` get **5/10** on a
  STRUCTURAL argument, said plainly because they cannot be measured: both are
  served by ScoreFunction alongside four other paths, no per-resource metrics
  are enabled and no handler logs a path, so Invocations gives a six-route
  total and nothing finer. Neither makes any upstream call.

  **`backend/tests/test_route_throttles.py` already guarded this**, with all
  five on a documented `ON_THE_STAGE_CEILING` allow-list reading "limit
  unmeasured". It did its job: it kept the omission visible instead of
  accidental, and it went red the moment the routes were throttled and the
  list went stale. The list is now EMPTY and the mechanism is kept. Two checks
  were added to the same file rather than to a second gate - a phantom
  `ResourcePath` (free text, so a typo limits nothing while the real route
  keeps the ceiling) and an entry at or above the stage ceiling - both proven
  red. **A second gate for one invariant would have been the mirror-drift
  defect this repo has hit three times.**

  **DEPLOYED AND VERIFIED 2026-09-07.** Only `FlightMapApiprodStage` updated -
  no Lambda replacement, so no log-group churn. Verified by reading
  `apigateway get-stage` back, NOT from the deploy's exit code: 15 live
  `methodSettings` entries, the five reading `nhs/GET 2/5`, `sold-prices/GET
  3/6`, `transport/GET 2/5`, `v1/regions/GET 5/10`, `v1/changes/GET 5/10`. All
  five answer 200 to a normal request.

  **They bound SUSTAINED abuse, not a sub-second burst, and say so.** 60
  genuinely concurrent requests against a ~13.6-token budget produced one 429
  on `/v1/regions` and none on `/v1/changes` - API Gateway's bucket is
  distributed and documented best-effort. **The control is what made that
  readable**: `/badge`, unchanged at 5/10 since 21 August, threw 17 of 60 -
  more, because it is SLOWER (2.90s vs 0.71s), so more requests overlap against
  a shared bucket. Testing only the new routes would have read as "not
  enforcing"; testing only `/badge` as "enforcing". Neither alone is the answer.

  **The burst test surfaced something separate**: `ScoreFunction` returned
  **500** under concurrency - 13 of 60 on `/badge`, 2 on `/v1/changes`. Induced
  by a burst no real traffic produces (measured peak is 15/min), so not acted
  on here, but it is a real error path and nothing else has ever exercised it.
- **`FavouritesTable` TTL** - deletes user data on a schedule, so Bill's call.
- **The flood gate: DIAGNOSED AND FIXED 2026-09-03.** It promised "under
  seven minutes" and took **15m46s**. The old note here guessed that
  top-ups were firing and said to measure the samples before touching
  `PAUSE_S` or `WORKERS`. That was the right instruction and the guess
  was half right.

  **What the samples returned: HTTP 403 from
  `Microsoft-Azure-Application-Gateway/v2`, in ~0.09s, for 65% of
  requests.** A bare `except Exception` in `service_band` had been
  discarding the cause since the file was written, so a 403, a timeout
  and a malformed body were all just "unreachable".

  **It is a rate limit, but not the shape the retry design assumed** -
  and that distinction is the finding. It is returned as 403, not 429,
  so nothing recognised it; and it is a TOKEN BUCKET, so slowing to a
  2.5s pause made it **worse** (75% blocked), because a steady 0.4 req/s
  still outruns the refill. Measured recovery: after 30s idle, three
  consecutive calls succeed. Sustainable rate is about **one request per
  10 seconds**.

  **The runtime was never the defect.** 88 requests at 0.1 req/s is ~15
  minutes, which is exactly what was observed. The defect was that most
  of those minutes were spent FAILING and recovering, so each class
  scraped `MIN_COMPARED` (3) instead of comparing every point it drew -
  and at `MIN_AGREE` 0.80 a class scraping to 3 needs 3/3 unanimous. Real
  evidence, but thin, at full price.

  **Fixed**: `WORKERS` 2 -> 1, `PAUSE_S` 0.8 -> 10.0, a 403 no longer
  burns four retries of backoff, and the causes are tallied and printed.
  Measured on London at `--per-class 4`, after an idle period:

  | | before | after |
  |---|---|---|
  | medium-or-high | 3/3, **1 lost** | **4/4, 0 lost** |
  | not-moh | 5/5, **3 lost** | **4/4, 0 lost** |
  | 403s | 4 | **0** |
  | time | 2m26 | **1m25** |

  The old `WORKERS` comment claimed "a GetFeatureInfo takes ~8s, so the
  run is latency-bound, not politeness-bound" and concluded concurrency
  was free. **An accepted call returns in 0.10s median** - the 8s was
  retry backoff around rejected calls, read as service latency. That one
  misreading justified a second worker, which doubled the request rate
  against the thing that was already the binding constraint.

  **Still open, and worth a decision:** the full 11-city run is still
  ~15 minutes on a BLOCKING stage, because 88 requests at the host's
  sustainable rate cannot go faster. The structural answer is to cache
  the verification against each mosaic's sha256 with a staleness window,
  so it re-runs when a mosaic changes rather than on every commit. Not
  built: a cache is also how a gate quietly stops checking, so it needs
  the expiry and a skipped-line printed in its own position.

### 0.5 N1 7SX - DIAGNOSED 2026-09-02. Both obvious causes were wrong.

The old §1.5 said "the obvious explanation is still wrong - identify the
differing RAW value before writing any fix." That was right twice over.

| Hypothesis | How it was tested | Result |
|---|---|---|
| Tier mismatch: site on geometry, API on the raster | `dynamodb get-item` on the noise table | **REFUTED.** The row exists with `ldenDb: 35`, but **35.0 is the pre-2026-08-03 NODATA FILL** - `lden_from_row`'s own docstring says 89.5% of London carries it - and `_RASTER_MIN_PLAUSIBLE_DB = 40.0` rejects it. The API falls to geometry too; `quietResolution: postcode` confirms it |
| Different coordinates: NSPL vs postcodes.io | both queried directly | **REFUTED.** Identical to 6 dp - 51.533144, -0.094648, Hackney |

Running the CURRENT Lambda at that postcode gives
`score 7.0 | quiet 7.0 afford 7.3 growth 5.5 live 7.8 env 5.1`. The audit
measured `env 5.2` and a score of **7.1**. Both holders carry identical env
inputs for Hackney (air 2.56, road 65.1, flood 1.17), so **the 1 Sep wave moved
env by 0.1 and carried the total clear of the boundary**. The divergence looks
incidentally closed - and it is: `site == /v1/score` now reports **N1 7SX OK at
7/10** and 6 of 6 probes clean, over **three consecutive runs**. (One run inside
preflight exited non-zero; `advise()` pipes advisory output to /dev/null and
judges on exit code alone, so a transient there leaves nothing to diagnose with.
Three clean direct runs are the measurement.)

**The finding worth keeping is that this was never a bad value.** The published
components summed to **7.045 - five thousandths under the 7.05 rounding
boundary** - so the two sides only had to disagree in the invisible digits to
publish different headline scores. Site and API compute postcode `quiet` through
SEPARATE geometry implementations, and `SiteApiGeometryParityTests` compares the
FLIGHT_PATHS waypoints, i.e. the DATA, not the arithmetic. **Any postcode
landing that close to a boundary can diverge again for an unrelated reason.**
The real choice - accept a cosmetic +/-0.1, or have one side defer to the other
- changes published numbers and is Bill's.

---

## 1. THE 1 SEPTEMBER WAVE - what it changed. DEPLOYED 2026-09-02 (see §0).

Kept in full because the evidence below is what makes each correction
checkable. Its §1.1 (the four-step ship checklist) is GONE - all four steps
are done and §0 records the outcome.

### 1.2 What changed - four published-number corrections, all with evidence

Every one of these reproduces a figure the 31 August audit computed BY HAND,
which is the strongest evidence available that the fix is the right one.

| | Fix | Reproduced |
|---|---|---|
| **C1** | The aircraft near-field floor was a **DISC** compared against runway-shaped contours. It now tests the borough against the >=55 dB cells in that airport's own DEFRA GeoTIFF | Rushcliffe **10.43 km2, max 65.6 dB**; North Tyneside **0.32 / 57.1**; Solihull **9.21** - all three to 2 dp. Rushcliffe scores **balanced 5.0 -> 3.4, quietlife 6.4 -> 4.0**, exactly the audit's prediction |
| **C2** | Neighbourhood medians included HM Land Registry **Category B**. Filtered to category A, the basis HMLR and the UK HPI use - and the basis `avgPrice` beside it was already on | **TS26 Hartlepool 125k -> 175k (+40.0%)**, WV2 150k -> 190k, LS2 184k -> 150k. All three match the audit exactly |
| **F38** | Borough bands were weighted by **TERMINATED** postcodes | **915,867 excluded, 578,940 live remain - 38.7%**, against the audit's hand count of 39.2% |
| **I3** | DEFRA road `0.0` means "surveyed, below the lowest band" and was dropped from the SHARE's own denominator, so the share was computed among the noisier postcodes only | `roadNoiseCoverage` reaches **100.0** in boroughs that read 92-99% before |

**Combined effect: 811 fields updated across BOTH holders**
(`data/borough-extra.json` and the Lambda), plus 3 aircraft bands.

**Three bands moved and one of them moved the OPTIMISTIC way**, which is the one
to check if you are suspicious: Knowsley `moderate -> low`. It is not the disc's
error in reverse - Knowsley's boundary is **0.76 km clear** of the nearest
>=55 dB cell, measured. Rushcliffe and North Tyneside both moved `low ->
moderate`.

**Teesside and Cardiff keep the disc**, and that is deliberate and recorded in
the data file: MME and CWL are **not mapped by DEFRA Round 4 at all**, so there
is no contour to test against. "No contour published" and "not measured here"
are different things and the file says which.

### 1.3 What changed - correctness, with no published-number effect

- **I2** 34 provenance strings said `May 2026 vintage` while the Lambda has
  served **June** figures since the 25 August roll. Corrected, and
  `build_hpi_prices.py --check` now asserts the PROSE names the vintage it
  verified the NUMBERS against. Proven red on one stale string; restore
  sha256-verified.
- **I18** `score_bulk.py` - the Enterprise deliverable - crashed on
  `app._LOCAL_POSTCODE_SERVED` on **every run since 22 August**. Fixed, and the
  silent half with it: attribution is thread-local, the workers hold it and the
  main thread writes the `.sources.txt`, so the OGL file credited postcodes.io
  for lookups ONS served. Workers now report it and main aggregates.
  **The suite passed throughout** because its `_FakeApp` stub still carried the
  attribute the Lambda had deleted - a stale stub is a stale claim about an
  interface, and reads exactly like a correct one.
- **I28** City of London's crime rate is Underflight's own estimate and
  `liveResolution` still said `measured`. `crimeEstimated` was published, read by
  the `sources` line, and read by NOTHING else. **The wording needed two passes**:
  demoting the input made the existing "partial" string claim the weight was
  redistributed, which is false - the estimate still scores. It now names the
  estimate instead. `partial - 2/4 inputs measured; the crime rate is an Underflight
  estimate carrying its full weight`.
- **I29** A caller could not opt into `env` weights - a five-key set failed a
  set-equality check, fell back to `balanced`, and said nothing. `env` is now an
  optional fifth key, and a rejected override returns **400 with a reason**
  instead of scoring under a model the caller did not ask for. There is a
  round-trip test against `PERSONAS['balanced']` rather than a five-key literal,
  so a sixth component cannot repeat this.
- **I31** EPC `extract_rows` returned `[]` for both "no certificates here" and
  "we cannot read this envelope", so one upstream rename would have answered
  **"no certificates on record" for every postcode in the country**, with a 200.
  Three-way now, and `pagination.totalRecords` - already forwarded to callers -
  is finally READ, so a payload claiming 42 certificates and returning none is
  refused. 3 tests.
- **I33** The favourites list rendered **"No saved locations yet"** on an API
  failure, and filed every non-NYC favourite under a heading reading **"London"**.
  Both fixed; grouping is per-city from the registry.
- **I34** The tooltip said "four components" over five; "Four factors" is now
  counted from what the panel will actually render (3, 4 or 5 depending on the
  borough's input floors); the ranking header is built from the persona's own
  weights, so it can no longer sum to 82-86%.

### 1.4 Accessibility: D5 and D7 were the visible tip of 46

`tests/panel-contrast.mjs` is **new and blocking-worthy** (not yet wired into
`preflight.sh` - see §1.6). It opens the borough panel and the area panel at two
viewports and measures the effective contrast of every visible text node itself.

**It found 46 nodes below AA, not the 2 the audit named**, and all 46 are now
fixed. The repeat offenders were the `↗` link arrow at **2.11:1** (seven per
panel), the live line-status rows, and the rating badges at 4.44:1.

**Why the existing gate could not see any of it, measured:**

- **axe reported `colour-contrast` as INCOMPLETE for 66 nodes and as violations
  for 0.** `incomplete` is axe declining to answer because it could not resolve
  an effective background, and a gate reading `violations` counts every one of
  those as a pass.
- **`a11y-source.mjs`'s "borough selected" state opens the AREA panel.** It
  clicks `.borough-list-item, .rank-table tbody tr`; the first survives in CSS
  only (its own comment says so) and the second opens `Cheam (SM3 8BD)`. The
  borough panel - where D5, D7 and D8 all live - had never been opened.
  **So §3b of the audit is INVERTED**: it says the panel "has never been scanned
  by anything", when the truth is that it HAS been scanned since 24 August and
  the thing scanned was a different panel. Ninth instance of a recorded finding
  being the inverse of the code.
- **The new gate reproduced that same defect inside itself on the first run.**
  Its borough route fell back to a ranking row when `BOROUGH_DATA` turned out not
  to be a global, so both states measured the same panel while the report named
  two. **Identical node counts across two states was the tell** (204/204). It now
  drives `selectBoroughByName`, fails rather than falls back, and asserts the
  panel title matches the state it claims.

The fix used tokens that **already existed**: `--orange-text` / `--green-text` /
`--yellow-text` were added on 2026-08-12 with a comment saying "now they are
tokens so the next use inherits the fix instead of repeating the defect". The
call sites never adopted them.

**D8 is half done.** `document.title` never changed - measured on both viewports
with a borough selected - and now names the subject through one holder,
`setPanelSubject()`. **The mobile half is NOT done**: at 390px the panel's `<h2>`
is `display: none` because `.sidebar-header` is hidden in `data-mview='search'`,
and I could not reach the tabbed *analysis* view from the console
(`setMobileView` is not a global). **Do not fix this from the description - reach
the state first**, the way a user does.

### 1.5 Still open - SUPERSEDED, read §0.4 instead

> Left in place for the two paragraphs of I17 detail below, which are
> still accurate. The list itself has moved on: D8 and D11's fixable
> half closed on 2026-09-02, and the N1 7SX divergence is diagnosed
> (see §0.5).

#### (superseded list)

**I19, I25, I17, I26/F8 and F26 were all on this list and are now CLOSED** -
see §1.6a and the 2026-09-01 entries in `CHANGELOG.md`. What is left is the
design cluster and one undiagnosed divergence.

**Two things a future session should pick up from the I17 work rather than
re-derive.** The throttle guard (`backend/tests/test_route_throttles.py`) found
**five more unauthenticated routes on the 50 RPS stage ceiling** - `/nhs`,
`/sold-prices`, `/transport`, `/v1/regions`, `/v1/changes` - and they are LISTED
rather than throttled, because three of them are called by the consumer site on
every postcode lookup and a limit set too low 429s real visitors. **Pick those
numbers from measured traffic, not by eye.** And `FavouritesTable` still has no
TTL: adding one deletes user data on a schedule, so it is Bill's decision, not
a fix to slip into a throttling change.

- **D9** four visual systems across nine page types (narrowed slightly by the
  token work above, not closed). **D11** dark mode exists on the area pages only
  and declares no `color-scheme`. (**D10 is CLOSED** - and was a regression: the
  base rule had met WCAG 2.5.8 since 2026-08-23 and the tabbed mobile view
  overrode it back to 14px, which became the WEB default on 2026-08-28.)
- **The N1 7SX site/API divergence** (§5b). Still undiagnosed, and the obvious
  explanation is still wrong - identify the differing RAW value before writing
  any fix.

### 1.6 The three gates are WIRED IN - done 2026-09-01

All three are in `scripts/preflight.sh`, and **each was run before being wired**,
which is what turned up the rest of the day's work.

| Stage | Kind | Result on this tree |
|---|---|---|
| `panel contrast, borough (AA)` | **blocking** `check` | 134 nodes at desktop, 87 at phone, 0 below AA |
| `panel contrast, area (AA)` | **blocking** `net_check` | 174-204 nodes at desktop, 127-143 at phone, 0 below AA |
| `neighbourhood medians == PPD` | advisory | **481 medians across 9 cities, 0 differ** - the C2 fix verified end to end |
| `aircraft footprint == DEFRA` | advisory | 48 boroughs across 8 cities reproduce from the GeoTIFFs |

**The contrast gate is TWO stages, and finding out why is the useful part.** It
reds intermittently, and "flaky" was not the diagnosis. It allowed a FIXED
1200 ms settle before asking whether the panel had rendered; measured warm, the
area panel renders **113-147 ms** after the click, but on a cold run the same
sequence overran the budget and it printed `could not open` against a tree whose
panel was fine. It polls for the state now, bounded at 15 s, and a state that
never opens still reds - proven by breaking the selector.

**Re-run with every offsite request aborted, the reason appeared**: the borough
panel measures 134 and 87 nodes, and **both area states fail with the exact
signature of the intermittent red**. The area panel is reached by a ranking-row
click that runs `triggerSearch()`, which resolves the district through
`api.postcodes.io`. So a stage documented as needing no network needed one for
half of what it measured. The honest fix was not an in-gate skip - that is
"nothing wrong here" meaning "I could not look" - but `--only=<state>` and two
preflight stages, reusing the `check` / `net_check` split that already prints a
skipped stage in its own position and marks the run INCOMPLETE.

**`--skip-e2e` now skips FIVE stages, not four**, and CLAUDE.md says so. Count
the `net_check` call sites; do not trust the sentence.

### 1.6a Also closed on 2026-09-01, after the wave above

- **I25 - METHODOLOGY.md was a SIXTH free-tier mirror and was in no list.** It
  advertised **100 requests/month against an enforced 10,000**, 1/s sustained
  against 2, and explained the batch multiplier **removed on 2026-08-21** - so
  its stated reason for the 10,000-score ceiling was the inverse of the
  mechanism producing it. It is now in `template.yaml`'s list and in
  `FreeTierQuotaDriftTests`, read **by section**, because the file also quotes a
  third party's quota (AviationStack, "1000 req/month") that must not be forced
  to match ours; `_page` fails if the heading moves rather than returning an
  empty string. **Two gate defects surfaced on the first run**: the quota
  pattern read "5 requests per second burst" as a monthly quota of 5 - a rate is
  not a quota, and no other mirror spells a rate out in words - and **the
  per-second rates were never asserted against the plan at all**, which is
  exactly what let the wrong sustained rate survive. Both directions proven red.
- **I19 - one tram stop published as five stations.** Measured first: **170 of
  943 published entries were a place already listed, 166 of them South
  Yorkshire**, whose Supertram names each DIRECTION as its own NaPTAN node
  ("Attercliffe", "... From City", "... To City", "... Platform to City",
  "... Platform to Meadowhall"). South Yorkshire **268 -> 102**, the product
  **1,651 -> 1,415**. Separately **806 retired nodes** were published as current
  because `Status` was never read. The strip is anchored to the end and was
  proven safe first - of 180 names changed, **175 merge into a place listed
  within 800 m** and the other 5 keep a real place name. Both guards are
  two-directional and red-proven: an absent `Status` column fails, and so does a
  scan that keeps stations while excluding none.
- **A third instance appeared the moment the new gate ran** - Manchester
  published `"Besses o'th'Barn"` AND `"Besses o'th'barn"`, one stop, one capital
  letter apart. The dedup key is `casefold()`ed now and the display spelling is
  chosen deterministically. **"Hardening a gate finds a new defect, every time"
  is now four for four.**
- **`tests/test_station_lists.py` is new** and in the root pytest suite: 7
  offline tests reading the SHIPPED arrays (the builder needs the 101 MB
  gitignored NaPTAN, and a test that only runs where the raw data is present is
  a test that does not run), plus the two `collect()` guards exercised against a
  synthetic NaPTAN.
- **One removal is worth knowing about before anyone re-derives.** Grange Hill
  is a live Central line station that London no longer lists: its ACTIVE nodes
  sit 50 m **outside** the boundary polygon while the RETIRED one fell inside,
  so it had only ever been published by accident. The limitation that exposes -
  point-in-polygon containment never lists a station just outside a city - is
  real and PRE-DATES this fix.

### 1.7 Two environment gotchas that cost time today

- **The Bash tool mangles heredocs.** `\n` inside a quoted heredoc arrives as a
  real newline, and non-ASCII characters (`±`, em dashes) break the heredoc
  outright. Every multi-line patch script today had to be written with the Write
  tool and then run. Do that from the start.
- **`backend/lambdas/epc/app.py` is CRLF; everything else is LF.** An exact-match
  patch written with `\n` silently matches zero times there. Normalise on read
  and restore on write.
- **`nohup ... &` returns the wrapper, not the Python process**, so the "task
  completed" notification fires immediately and means nothing. Poll the log file.

---

## 1b. SUPERSEDED (was "PICK UP HERE", 2026-08-29). Kept for the still-open items.

> The flood georeferencing fix in point 1 below **shipped on 2026-08-30**
> and the verification in point 2 was overtaken by the 31 August audit.
> Read §1 above for the current state; this section survives because its
> "other criticals" paragraph still lists open work.

**Read `AUDIT_REPORT.md` first.** 45 findings (9 critical / 21 important / 15
minor). All four of today's waves are committed, pushed, deployed and verified;
the audit is recorded but almost entirely UNFIXED.

**Do these two first, in this order:**

1. **The EA flood mosaic is mis-georeferenced in 10 of 11 cities** (F24/F39).
   `scripts/fetch_ea_flood_risk.py` clips edge tiles to the city bbox (line 219)
   but always requests **2000x2000 px** whatever their extent (line 156), then
   mosaics at a uniform **10 m/px** (line 237). Only Nottingham's bbox is an
   exact multiple of the 20 km tile - I checked all eleven. Sefton publishes
   31.39% against a corrected 0.28%. **Flood has SCORED since v3.9**, so live
   scores, the map and the 99 baked area pages are affected. Fix the request
   size (or give each tile its own transform), re-fetch every city, re-derive,
   rebuild area pages, redeploy. **`build_borough_bands.py --check` cannot see
   this** - it samples the same mosaic.
2. **Finish the verification.** 40 findings are still UNVERIFIED because the
   pass died at 15 of 48 on the session limit. Workflow resume is
   **same-session only**, so this means re-running the adversarial pass - but
   NOT the survey: `audit-findings-2026-08-29.json` holds all 45 findings with
   stable ids, evidence and scenarios. Verify before fixing: the verifiers that
   did run **downgraded 8 of 13** while refuting none.

**One caveat on tonight's work.** The `envCaveat` fix and its new gate
(`ce0bf49`) were committed after a green full preflight on the PREVIOUS tree; a
full run was started afterwards but the session ended before it finished. **Run
`sh scripts/preflight.sh` before anything else ships.**

Other criticals, none started: CI has run no test suite since 24 July (both test
jobs `needs:` lint jobs that fail on formatting, so they SKIP); London's
aircraft raster is declared painted from an href attribute and the gate reads
the same attribute; borough bands are weighted by retired postcodes (39.2% of
the NSPL sample); `mobile/scripts/copy-web.mjs`'s data allow-list is stale since
3 August.

---

## 1a. METHODOLOGY v4.0 SHIPPED AND DEPLOYED, 2026-08-29

| | |
|---|---|
| Commit | **`34e1a93`**, pushed; `master` level with `origin/master` |
| Backend | **DEPLOYED** via SAM. `/v1/regions` reports `methodologyVersion: 4.0` |
| Web | **DEPLOYED** - `index.html`, `borough-extra.json`, `sw.js` v1.0.35, 99 area pages, sitemap. Invalidation `I1WETPASHZENQKIIFHGO65NH4Y` **waited to completion** |
| Verified from the ORIGIN | drift **0 of 16**, `index.html` sha256 matches source, **99 of 99 area pages match the live API** |
| Weights | **0.45 / 0.35 / 0.20 confirmed by Bill** - decision closed |

Live spot-check of the three coverage tiers, against the deployed API:

| Borough | `env` | `environmentResolution` |
|---|---|---|
| Cardiff | absent | `unavailable - 1/3 inputs measured, too few to publish` |
| Middlesbrough | 6.3 | `partial - 2/3 inputs measured` |
| Camden | 4.4 | `measured` |

**What it is.** Road noise becomes the third scored `environment` input:
air quality 0.45 / road noise 0.35 / flood 0.20. It was the last input that was
derived, drawn on the map and reported by `/v1/environment` while nothing scored
it. Persona weights are untouched - this re-composes the component, not the
top-level split. Full detail in `CHANGELOG.md`, `METHODOLOGY.md` §4.7 and the
memory `project-road-noise-scored-v40-2026-08-29`.

**Three things that will save you re-deriving them.**

1. **Score `roadNoiseAboveWhoPct`, never `roadNoiseLdenMedian`.** The median dB
   looks like the plottable one and carries **41 distinct values over an IQR of
   1.7 dB** against the share's 69 over 13.4 points. They correlate at 0.931 -
   same signal, worse resolution.
2. **Use `build_borough_bands.py --write --write-lambda`, NOT `--sync-lambda`.**
   Sync copies from `borough-extra.json`, which **skips backend-only Cardiff and
   Nottingham**, so Nottingham would silently miss road noise. Each derive is a
   2.7M-row NSPL scan, several minutes.
3. **The env ramps had no direct unit tests before this wave.**
   `EnvironmentComponentTests` in `backend/tests/test_score.py` adds 18.

**The one thing that did not finish.** Teesside's flood raster is one tile short
of eight: the Boulby coastal corner of Redcar and Cleveland, largely North Sea,
renders blank on all 8 attempts, and `fetch_ea_flood_risk.py` refuses to cache a
blank render (the audit **C11** guard - *"a blank render is an outage, not a
risk-free area"*). **The guard is right and was deliberately left alone.**
Teesside publishes `partial` on two real inputs, which is the honest outcome.
The proper fix is teaching the tiler to skip a tile containing no postcodes -
a change to a data-integrity guard, so it wants review rather than a quick patch.

**Deploy order, and it matters.** The 99 area pages BAKE their scores, so
`tests/area-page-freshness.mjs` stays red until the Lambda serves v4.0 - the same
ordering the 28 Aug Progress 8 roll had to respect, and the one gate that inverts
"preflight, then commit".

1. `sam build && sam deploy` (backend first).
2. `make web-deploy-all` - `index.html`, the 99 area pages,
   `data/borough-extra.json`, and `sw.js` (bumped to **v1.0.35**; without it a
   returning visitor keeps a v3.9 shell and renders two inputs while the API
   answers three). **`export MSYS_NO_PATHCONV=1`** before any invalidation.
3. Re-run the three skipped gates: Playwright e2e, extension e2e, area-page
   freshness.

---

## 1. State at handover

Everything is committed, pushed and deployed. Nothing is running.

| | |
|---|---|
| Branch | `master`, level with `origin/master` |
| Deploy drift | **zero** - re-verified 2026-08-21 by sha256 against the origin |
| Score sanity | **PASS, 27 postcodes** |
| Preflight | **PASS** (re-run 2026-08-22, all blocking stages green) |
| Loaders | all finished — air quality complete, 7 DEFRA aircraft rasters loaded and deployed 19:01:57 |

---

## 2. What a second machine CAN and CANNOT do

Use `git push` / `git pull` as the **only** sync. Never OneDrive — an
interrupted write corrupts `.git/`. Clone to
`C:\Users\<you>\projects\london-flight-path-map`.

### Works immediately after `git clone`

- All code, docs, tests
- `npm install` then ESLint, html-validate, Playwright
- `python -m pytest backend/tests/ tests/` — 258 + 241 tests, no network
- Reading `AUDIT_REPORT_2026-08-12.md` and planning

### Needs setup before it works

| Blocker | What it gates | How to fix |
|---|---|---|
| **`.env`** (gitignored) | score sanity, `/preflight`, any live API call, SAM deploy | Copy `.env.example`, fill `EPC_BEARER_TOKEN` and `SKY_SCORE_API_KEY`. The CI key belongs to the `SkyScoreCiTier` plan — **do not** reuse the public demo key from `score-demo/index.html`; that coupled a blocking gate to a public quota once already. |
| **AWS profile `flightmap`** | every deploy, all loaders | `aws configure --profile flightmap`, region `eu-west-2`. Credentials are for the `flightmap-dev` IAM user. |
| **`data/nspl.csv`** (~806 MB, gitignored) | neighbourhood builder, station builder, all DEFRA loaders, air-quality/raster passes | Download link in `scripts/load_defra_raster.py` header. **This is the big one** — most data scripts are unusable without it. |
| **`data/naptan.csv`** (~101 MB) | `build_city_stations.py`, `build_borough_bands.py` transport | `curl -o data/naptan.csv "https://naptan.api.dft.gov.uk/v1/access-nodes?dataFormat=csv"` |
| **`data/defra_*.tif`** (~140 MB) | aircraft/road raster work | Per-airport URLs in `scripts/download_defra_wcs.py`. Needs a browser User-Agent or the host 403s. |
| **`data/pp-2025.csv`** (~155 MB) | neighbourhood prices | Auto-downloads on first `build_city_neighbourhoods.py` run. |

**Practical rule:** a laptop is fine for code, docs, tests and review. Anything
touching `data/` or AWS needs the setup above, and the NSPL download alone is
worth starting before you need it.

---

## 2a-quater. SUPERSEDED - v3.9 was DEPLOYED and verified live on 2026-08-26

_(was: METHODOLOGY v3.9 SHIPPED TO SOURCE, NOT DEPLOYED, 2026-08-26)_

**The June roll (2a-ter below) is DONE - deployed, verified, committed. That
section is closed; do not re-run it.** What sits in the working tree now is
methodology **v3.9**: air quality and flood become a scored `environment`
component. It is complete, both holders agree, and it is **deliberately not
deployed**.

**IT CAN DEPLOY - the notice does not bind on an empty list.** The component
introduces ~0.62 points of total-score range, above the 0.5 threshold
METHODOLOGY sets, so the 14-day advance-notice policy applies. **Measured
2026-08-26: the signups table holds two rows and both are Bill's own** (the May
test key, and an August consumer signup), so there is no third-party integrator
to notify. That is the same basis the previous TEN methodology changes shipped
on - "no paying customers as at this date, so this ships with this changelog
entry as the record".

An earlier draft of this section said the deploy was blocked on the notice. It
is not, and the difference matters: the obligation is real and becomes binding
the moment a first customer holds a key. **Re-check the signups table before
the next material change rather than assuming this still holds.**

| Piece | State |
|---|---|
| `environment` component in the Lambda | `get_env_score`, `env_resolution`, `env_single_input`, anchored on WHO 2021 -> UK NO2 legal limit and the EA 10% `high` cut |
| Two continuous fields in BOTH holders | `LAMBDA_FIELDS` gained them; propagated by the new `build_borough_bands.py --sync-lambda`, which skips the heavy derivation |
| Persona weights | All 8, both holders, every row sums to 1.00, `env` uniform at 0.14 |
| Frontend | Computes AND displays it; all three `combineWeighted` sites carry it, including the `pcScore` that is persisted to DynamoDB |
| `plannedComponents` | `flood` and `airQuality` REMOVED - they shipped |
| METHODOLOGY | v3.9, new 4.7, 7.1 corrected, persona table regenerated from the Lambda, changelog entry |
| Gates | `borough-score-parity` PASS on all 91; parity test gained both fields plus a NAME_ALIASES drift guard, proven red |

**Two defects this uncovered, both worth knowing:**

1. **`write_lambda` could not carry a float.** It matched and wrote
   `'field': 'value'` only, so a ratio would have been written as a quoted
   string - importing fine and turning every later comparison into a string
   compare. Now type-aware.
2. **The borough-name alias was missing from the builder.** `borough-extra.json`
   keys `Barking`; the Lambda keys `Barking and Dagenham`. The propagation
   SILENTLY skipped it (157 fields written, not 159), which would have left
   Barking and Dagenham as the one London borough with no environment score
   while its 32 neighbours had one. Caught on the first dry run.

**THE AREA PAGES WILL GO STALE THE MOMENT THIS DEPLOYS, and preflight cannot
warn you yet.** `area pages match the live API` passes RIGHT NOW because both
sides are still v3.8: the pages were rebuilt on the June vintage during the
roll, and the live Lambda still scores without `environment`. Deploying v3.9
moves the API to five components while the 99 baked pages keep four, so that
blocking gate flips red immediately after the deploy rather than before it.

So the v3.9 deploy runbook is the roll's, plus a rebuild:

1. Send the 14-day notice. Wait it out. Nothing below happens first.
2. Deploy backend (SAM), so the Lambda serves v3.9.
3. **`python scripts/build_area_pages.py --write`** - rebuild all 99 on v3.9.
4. Deploy web + area + meta, then invalidate. Use
   `MSYS_NO_PATHCONV=1` on the CloudFront paths or the batch is rejected AFTER
   the uploads have already succeeded.
5. Re-run preflight; `area pages match the live API` should be green again.

**OPEN, and deliberately not done here:**

- **The 14-day notice.** Required before deploy.
- ~~`env` uniform at 0.14~~ **DONE.** `family` and `laterlife` carry 0.18,
  anchored on the WHO/COMEAP air-pollution sensitivity groups (children, older
  adults). The other six stay at baseline - no published group, no variation.
- ~~Cardiff and Nottingham get no environment score~~ **DONE.** Derived straight
  into the Lambda with no `borough-extra` entry, which is correct rather than a
  gap: they are backend-only, so there is no site half to diverge from, and
  giving them a `borough-extra` entry would trip
  `test_backend_only_cities_are_declared_not_discovered`. Coverage went 86 -> 94
  scored, 73 -> 77 measured, and **New York is now the only city with none**.
  Nottingham is `measured` on both inputs; Cardiff is `partial` because the EA
  coverage is England's.
- **Nottingham is now materially less thin, which is a BACKEND_ONLY_CITIES
  question.** It sits there on judgement rather than impossibility - `live` of
  2.6 on two inputs was too thin to publish. A fully-measured environment
  component is a real second leg. Worth re-asking whether it can go on the site;
  that is a one-way door, so read the checklist in CLAUDE.md before opening it.
- **Road noise still does not score.** Scheduled for v4.0 with rail, as the
  `quiet` noise composite.
- **Rank guard is returned, not enforced.** `context.environmentSingleInput` is
  published; no ranking surface consumes it yet.

## 2a-ter. SUPERSEDED - historical record only, do NOT re-raise

**The June vintage roll described below was COMPLETED, deployed and verified
on 2026-08-26.** Its "what is in the tree (uncommitted)" table describes a
working tree that stopped existing that day, and this heading told every
reader to "read this FIRST" for the ten days after the work landed. Kept for
the runbook detail; **act on nothing in it.**

_(was: PAUSED MID-ROLL, 2026-08-25 - read this FIRST)_

**The working tree carries a finished-but-undeployed vintage roll and fix set.
Live is UNTOUCHED and internally consistent on the May vintage.** Bill logged
off before the final preflight/deploy. Everything below is verified offline:
**pytest 583 + 136 subtests green, ruff clean, `build_hpi_prices.py --check
--all` = 0 disagreements on 2026-06.**

What is in the tree (uncommitted):

| Piece | State |
|---|---|
| **HPI roll May→June 2026** (published 19 Aug; 179 fields moved) | Both holders, all 12 cities. `--write` generalised from London-and-trend-only; site dialect is `avg_price` (bit again mid-roll) |
| **3-step previous-vintage roll** | `LONDON_PREVIOUS_PT` = May values; `SNAPSHOT_VINTAGE` 2026-Q3, `PREVIOUS_VINTAGE` 2026-Q2 |
| **Market summary direction-aware** | Its tail said "the market fell" unconditionally; June is the first RISING quarter (-3.35→-3.03) and exposed it |
| **Provenance prose corrections** | Six cities' "not yet sampled" (false since 2026-08-12), Nottingham's "liveability UNAVAILABLE/DROPPED" (false since v3.6/7), Cardiff's DEFRA-maps-CWL contradiction, London credits (NaPTAN+NHS ODS in, EPC/sold out - index-2 contract kept), P8 "cannot exist" claim (2023/24 Revised EXISTS, Feb 2025) |
| **NYC airport scale exemption** | JFK/LGA/EWR/TEB at 1.0 in the Lambda via `_US_AIRPORT_CODES` (module-load order forbids reading AIRPORTS_NYC; drift guard test added). Fixes Howard Beach quiet 10.0 beside impact "severe" |
| **Test re-aims** | ~12 vintage pins re-pinned with comments; Waltham Forest is now the real-data was-the-benchmark subject; the stubbed cohort now DOMINATES live trends (Havering 9.0 - its 4.0 was overtaken by real Barking +4.3) |
| **99 area pages rebuilt** on June | `--check` OK |
| **METHODOLOGY** | P8 terminality corrected (non sequitur), vintage line + 2026-08-25 changelog entry |

**RESUME RUNBOOK (~20-30 min):**
1. `set -a && source .env && set +a && sh scripts/preflight.sh` - expect
   **exactly one red: `area pages match the live API`**. That gate compares the
   rebuilt June pages against the LIVE API still serving May - red by design
   inside a roll window, green after step 2. Any OTHER red is real.
2. Deploy backend first (Lambda serves June): the documented SAM block in
   CLAUDE.md. Then `make web-deploy-all` equivalents: index.html + area/ +
   sitemap (area-deploy target exists) + invalidate; sw.js unchanged.
3. Re-run preflight → all green incl. area freshness. Commit (suggested split:
   roll+tests / provenance+NYC / area pages+docs), verify live:
   `check_score_sanity` (28 probes), drift 0/16, and three spot probes the
   audit named: NG1 5FS sourceBreakdown.live no longer says UNAVAILABLE;
   M22 1PR prose defers to quietResolution; ZIP 11414 quiet is no longer 10.0.
4. Update the review artifact's data-accuracy state if desired.

**Still open after that** (the data-accuracy audit's remaining items):
P8 roll to 2023/24 Revised (EES 403s non-browser UAs - fetch with a browser
User-Agent; scoring will move); NSPL reload when the August 2026 edition lands
(days away - skip May, one ~6h load; BatchWriteItem grant still unapplied);
London/NYC curated neighbourhood tables are UNDATED March-2026 values 10-16%
under current PPD in spots - date them or regenerate London via the proven PPD
pipeline; crime year-ending-June lands 22 Oct.

## 2a-bis. State as of 2026-08-24

| | |
|---|---|
| Review | 33-agent whole-app review, 112 findings, criticals independently verified (23 CONFIRMED / 1 REFUTED) |
| Deployed | `fd2558b` (map fits its box + 9 sibling fixes) live, sha256-verified, drift 0/16; a second wave (answer screen, payload diet, cross-city search, `?city=` reader) staged behind preflight |
| New blocking gate | `tests/map-fit.mjs` - 90 city/viewport combinations incl. landscape |
| Score sanity | 28 probes now - NYC added, the one city that had none |
| Docs | BUILDATHON archived to `archive/`, ROADMAP security-residual re-measured, OUTREACH_LOG iOS line corrected (it said "TBD - pending" two months after the app went live) |

**Needs Bill, unchanged:** DMARC p=none; second AWS MFA; ICO fee (Cubitt33 Ltd);
rebrand step 1 (read UK00004145719); console concurrency figure; the outreach
send itself. **Full register and evidence: the 2026-08-24 review artifact.**

## 2a. State as of 2026-08-21 evening

Everything below §3 predates a long session; this is where it actually stands.

| | |
|---|---|
| Audit criticals | **all 11 closed**, deployed, verified live |
| Audit **Important** | **10 of 14 closed 2026-08-22**, DEPLOYED and verified live |
| Audit **Minor** | 10 closed 2026-08-22 + **2 more on 2026-08-23** (`LONDON_BOUNDS`, the d3 tag), all deployed except the 2026-08-23 batch |
| Tests | **pytest 555, unchanged** - 2026-08-23 added assertions to the `.mjs` gates, not to pytest (extension e2e 60 -> 65 checks, plus new families in `layer-honesty`, `smoke-local` and `check_deploy_drift`). The line here read "555 +8", which implied 563 pytest tests and was measured wrong within a day of being written. Every added assertion proven red first |
| Distribution findings | **D5, D1, D2, D4 shipped**; D3 and D6 need no build |
| Blocking preflight stages | **29** (measured 2026-08-23 from a real run, not counted by hand - it read 30, and a count in a label is scheduled staleness. `sed -n '/^Blocking:/,/^Advisory:/p' <log> \| grep -cE '  (PASS\|FAIL)'`) |
| Log groups | 8, one per live Lambda, all 30-day retention, **zero orphans** |
| Deploy drift | zero, re-verified by sha256 2026-08-22 after the deploy |

**Needs Bill, and nothing else does:** publish DMARC at `p=none` in Cloudflare;
add a second AWS MFA device (there is one factor and no fallback); decide D3, the
gap between £0 and £499.

**Gates added today, all proven red before being trusted:**
`demo-key-scope.mjs` (asks the running API whether a per-method RateLimit of 0
actually denies - the template cannot answer that), `uk-city-panel.mjs` (types a
real postcode in a non-London city, which nothing had ever done),
`area-pages.mjs`, `area-page-freshness.mjs` (99 baked scores against the live
API in ONE batch request) and `test_empty_source_guards.py`.

---

## 3. What is left, highest value first

All traced with evidence in `AUDIT_REPORT_2026-08-12.md`.

1. ~~**`/v1/score/batch` demo-key bypass**~~ — **DONE**, and it was already done
   when this list was written. `ScoreDemoUsagePlan` and `ScoreFreeUsagePlan`
   both carry the per-method `RateLimit: 0` deny (commit `f883a0e`), and
   `tests/demo-key-scope.mjs` asks the RUNNING API whether 0 actually denies.
   This entry survived its own fix by two days. *Re-measure a recorded blocker
   before working from it* — the third time that lesson has been paid for in
   this file.
2. ~~**Road-noise plausibility ceiling**~~ — **DONE 2026-08-21.** The
   `+3.4e38` sentinel was proven to return `3.4e+38` as decibels at HEAD; the
   check is now a range. Dead `_lookup_road_lden` deleted.
2a. **`ReservedConcurrentExecutions` is the one part of I3 still open**, and it
   is blocked on a number this machine cannot read: `flightmap-dev` is denied
   `lambda:GetAccountSettings`, so the account's concurrency limit is unknown
   and any reserve would be a guess. **Re-probed 2026-09-11 and STILL denied**
   - worth recording the date, because this claim pre-dates the 4 Sep policy
   restore and a permission is a timestamp, not a property. It is not one of
   the 18 actions `check_aws_permissions.py` covers, so probe it directly. AWS also refuses to leave under 100
   unreserved. Get the figure from the console, then reserve for
   `ScoreFunction` (protect the paid path) rather than capping the free ones.
   The timeout half of I3 is done: every function was over API Gateway's 29s
   integration cap, including the Globals default, and at 45s `/nhs` could not
   reach its own fallback branch inside the caller's window.

3. ~~**The `excellent` air-quality band**~~ — **DONE 2026-08-23, and the
   finding was recorded BACKWARDS twice.** It was written up here and in
   `ROADMAP.md` as a band *"the legend advertises that no UK borough can
   occupy"*. The legend never advertised it. `#legend-aq-group` carried three
   rows — POOR, MODERATE, GOOD — while `repaintFillLayers()` carried four
   colours, so `excellent` (`#16a34a`, four shades off GOOD's `#22c55e`) was the
   one band the map could paint with **no row to explain it**. The over-claim
   was the painter's, not the legend's, and the correction was a swatch to ADD
   rather than one to remove.

   The 2026-08-21 measurement underneath it stands and is what made the shape
   obvious: 59.2% of 254,904 DEFRA PCM cells clear both WHO guidelines, PM2.5
   median 4.43 against 5.0, so the band is reachable nationally and simply
   cannot fire for the 91 urban boroughs we cover (measured across
   `borough-extra.json`: 62 moderate, 18 good, 11 poor, 0 excellent).

   Fixed the way the note proposed anyway — `markLayerCoverage()` extended one
   level down, hiding any band row that painted nothing. **41 of 99 rendered
   band rows were describing a band not on that map**, worst in Leicester and
   Teesside, which showed six confident swatches (three road, three flood)
   beneath two titles already reading "(NO DATA)". The EXCELLENT row costs
   nothing while empty and appears by itself when coverage leaves the city
   cores, so nobody has to remember it. Guarded by `tests/layer-honesty.mjs`,
   which now also asserts painter-colours and legend-rows are the same list;
   proven red in four directions.

   **The lesson is about the note, not the band.** Two docs carried a
   confidently-worded diagnosis that was the inverse of the code, for eleven
   days, because the two lists it compared were a function-local and a block of
   static markup with no gate between them. There is a gate now.
4. ~~**`/v1/environment` hardcodes `'london'` geometry**~~ — **DONE 2026-08-21.**
   Reproduced live (M22 5RX returned 10.0 against Manchester's 2.0) and fixed by
   deriving the city from the resolved LAD. Measured over 6,000 NSPL postcodes:
   94% unchanged, and all 291 changed readings moved louder. **Needs a SAM
   deploy** — the fix is committed but not live.
5. ~~**Mobile legend headings at 1.19:1**~~ — **DONE 2026-08-22**, and the real
   figure was **1.00:1**: three headings were `#141414` on a `#141414` pill, the
   same colour as their background. Measured on the rendered DOM, not estimated.
   The a11y gate now opens the collapsed legend and reveals all four layer
   groups, which immediately found a second defect nothing had scanned -
   `.sheet-footer .for-devs` at 2.60:1.

---

## 4. Email / outreach

`EMAIL_AUTH_SETUP.md` has the full sequence. Summary:

- **Sending works today** via Gmail "Send mail as" — it is **not aligned**.
  Gmail signs as `gmail.com` while `From:` says `skyscore.co.uk`.
- **Do first, 2 minutes, zero risk:** publish DMARC at `p=none` in Cloudflare.
  It cannot affect delivery and starts the reports.
- **Then:** Google Workspace (~£5/mo) for real DKIM alignment, SPF update,
  verify with **Show original** that DKIM passes *for skyscore.co.uk*, not for
  `gmail.com`.
- **Warm outreach needs none of this** and is unblocked today.

---

## 4a. Deploy state

**DEPLOYED 2026-08-23, THREE TIMES.** The third carried the mobile sheet
change and the collision fixes (`index.html`); invalidation
`I4E0T15AM59EV7HSXCBHV7OK15` waited to completion, sha256 matches, drift 0 of 16,
and **`tests/responsive.mjs` against LIVE reports 55 of 55 clean** - it had gone
red against live with 10 failures the moment the new detectors landed, which was
the deployed page being measured honestly for the first time.

**Phones now land on the map**: 12% of the viewport was map at boot at 320, 375,
390 and 414; it is 61-75% now. The sheet boots at peek, as iPad portrait has
since the Apple fix in May.

**DEPLOYED 2026-08-23, EARLIER TWICE.** Second deploy carried the mobile legend
disclosure (`index.html`) and the Swagger `select-name` fix
(`score-demo/api-docs.html`); invalidation `I62G6RVYSZ7ZWSNL6EDFZIL8T6` waited to
completion, sha256 matches on both, `check_deploy_drift.sh` reports **all 16
surfaces in sync**, and the live smoke passes from CloudFront. **The branch was
also pushed** - it had been 14 commits ahead and local-only since 22 August, and
is now level with origin.

*(Note for a future session: the project `CLAUDE.md` still says "keep git local
only, never push", which now contradicts both the global multi-device rule and
what was actually done. Left as-is deliberately - Bill chose to push without
changing the instruction.)*

First deploy: `index.html` only - it was the sole surface out of step,
and neither the extension (unlisted) nor any Lambda changed. Uploaded to S3,
CloudFront invalidation `I1Q8QLUBYZ3SFP4BYRV4884NRM` **waited to completion**
rather than fired and forgotten.

Verified from the origin, not from the deploy's exit code:

| Check | Result |
|---|---|
| `index.html` source vs CloudFront | **sha256 MATCH** |
| `check_deploy_drift.sh` | **PASS, all 16 surfaces** |
| `smoke-local` against CloudFront | PASS - 33/5/10 boroughs paint, d3 loads, **1 request** (the preload does not double-fetch in production) |
| Legend markup live | 10 `data-band` rows, EXCELLENT swatch present |
| d3 tag position live | preload at line 93 in `<head>`, script at 3661 at the foot of `<body>` |
| `preflight` after the deploy | PASS, and `deployed == source` moved from *deviates* to **ok** |

**A gate hardened by watching it verify this deploy.** `check_deploy_drift.sh`
counted `CHECKED` and never asserted it, and printed **nothing** on success - so
a run comparing all sixteen surfaces and a run whose loop never executed
produced identical output and both exited 0. Empty `SURFACES` and it reported
the tree perfectly in sync having opened nothing. Fourth instance of that shape
here, after the three `--check` gates closed on 2026-08-22. It now asserts a
floor of 16 and says what it compared; proven red by emptying the list.

**Previously DEPLOYED 2026-08-22.** The audit-Important work of that day is live: SAM
updated `ScoreFunction`, `EpcFunction`, `NhsFunction` and `ChatFunction`, and
all six changed public surfaces were uploaded with a full CloudFront
invalidation (waited to completion, not fired and forgotten).

**Verified from the origin rather than from the deploy's exit code:**

| Check | Result |
|---|---|
| All six HTML surfaces vs source | **sha256 MATCH** on every one |
| `check_deploy_drift.sh` | **0 of 16 surfaces differ** (was 6) |
| `tests/responsive.mjs` against **live** | **0 failures across 45 page/viewport combinations** - it reported **10** before the deploy |
| `check_score_sanity.py` | **PASS, 27 postcodes** |
| `/v1/changes` | now returns `Cache-Control: public, max-age=3600` |
| `/nhs` at an uncovered bbox point (51.25, -0.472) | returns three **NHS search links** instead of three empty lists - the confident-absence fix, working live |
| `/nhs` central London (51.5152, -0.1418) | still `bundled-snapshot`, 5 GPs - real coverage untouched |
| `/epc` N1 7SX | 10 certificates, `averageBand: C`, a real band still carries its rating |

**Everything was deployed as of 2026-08-21 17:26.** `ScoreFunction` and
`TransportFunction` both updated via SAM; `index.html` and `api/index.html`
uploaded and CloudFront invalidated. Verified from the origin rather than from
the deploy's own exit code: both HTML files are byte-identical to source
(sha256), `/v1/environment` at M22 5RX returns 2.0, and `/transport` at Oxford
Circus returns 6 line statuses including two live disruptions.

Gotcha that still applies: keep `source .env` in the SAME Bash invocation as
`sam build`/`sam deploy` - the working directory persists between calls and
environment variables do not.

---

## 5. Habits this repo has paid for

Worth re-reading before changing anything:

- **A gate that reads its expectation from the code under test cannot fail.**
  Six instances. `layer-honesty` and `city-switch` were fixed on 2026-08-12.
- **A passing test asserting old behaviour is worse than no test** — it reads as
  evidence. That is how postcode scoring stayed broken for two days.
- **Absence must never render as a measurement.** The `-0.4` transport penalty,
  `|| 'moderate'` fill layers, and "No stations found within 1.5km" were all the
  same defect wearing different clothes.
- **Any count in an assertion or a label is scheduled staleness.**
- **Mirrored code drifts on the NEXT edit, not this one.** `lden_from_row` and
  `road_lden_from_row` sat eleven lines apart, documented as mirrors, and only
  one got the 2026-08-12 ceiling. Prefer one holder to two correct copies.
- **A join that matches nothing returns a confident, well-formatted number.**
  Measuring NSPL coverage on 2026-08-21 first produced a clean `100.0%` off a
  column name that did not exist. Assert on a non-zero match before reporting.
- **Verify agent and doc claims against primary sources.** Both produced
  confident, wrong figures this session.
