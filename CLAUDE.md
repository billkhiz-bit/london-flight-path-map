# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## How this file works (since 2026-10-17)

This is the CORE: what every session needs, one line per rule. The stories behind the rules (the
incident, the measurement, the gate that was proven red) live **verbatim** in `docs/lessons/`, moved
there on 2026-10-17 because this file had grown to 272 KB (~68k tokens loaded before any work).
**Before working in an area, read its lesson file**; to find one, grep `docs/lessons/` for the script,
file, function or field name. Code comments that cite "CLAUDE.md" for a story now mean `docs/lessons/`.
When something new is learned: add the one-line rule here and the story to the lesson file.

| Lesson file | Read before touching |
|---|---|
| `session-and-repo.md` | clone location, planning docs, the PUSH ruling |
| `cities-and-inputs.md` | city coverage, the scored-input table (builder + `--check` per input), postcode scoring, uncovered postcodes |
| `aircraft-estimate.md` | Quiet Skies: AIP flight paths, fitted weights, near-field contour floor, per-airport ladder, validation set |
| `flood.md` | EA flood mosaics, georeferencing, `check_flood_georef.py` and its cache |
| `adding-a-city.md` | any new city (gitignore, borough-extra, generated constants, registry, switcher) |
| `map-layers-and-legends.md` | fill layers, legends, `FILL_LAYER_COLOURS`, noise-legend palettes, panel caveat |
| `neighbourhoods-and-stations.md` | PPD medians, generated neighbourhoods, NaPTAN stations, area labels, "best value" |
| `in-progress-measurements.md` | AURN monitors, Breathe London sensors, how often planes pass (adsb.lol vs CAA) |
| `public-surfaces.md` | `/badge`, area pages, free tier, route throttles, signup verification (I17), per-field provenance |
| `us-cities.md` | `/bay-area/`, Bay Area releases 1-2, the US noise yardstick, New York v5.6-v5.7 |
| `product-rules.md` | scale direction, branding, the map's streets (OS open data) |
| `quality-gates.md` | preflight stages, responsive / a11y gates, `/aws-debug` history |
| `front-page-and-site.md` | `/` vs `/map/`, street report, pricing, top bar, count.mjs, Find areas, grid refs |
| `deploy.md` | make targets, manual commands, SAM, env, token rotation |
| `architecture.md` | extension, raster tier, mobile layout, map fit, Lambdas, prototype, PWA/native |
| `aws-and-loaders.md` | resource IDs, DynamoDB tables, NSPL rolls, loader speed, detached runs |
| `methodology-history.md` | v5.0-v5.2: national affordability, growth pool, real terms, applied weights, rounding |
| `audit-history.md` | audit waves, known issues, the website audit, the current audit's must-not-undo list |
| `submissions-and-store.md` | competitions, events, Claude Startups, App Store / Play |
| `building-heights.md` | EA lidar, building heights, the Hounslow pilot (context facts, never scored) |

## Compact Instructions

When context fills up, always preserve:
- AWS deployment details (API URL, CloudFront ID, S3 bucket, region)
- The current task the user is working on
- Any file changes made during this session that haven't been committed
- Branding: always "Underflight", never "London Flight Path Map" in user-facing text

## Session rhythm

**On conversation start** (first message, greeting, or "what can I do"), display:

```
Underflight

Available commands:
  /project:deploy-frontend Upload to S3 + invalidate CloudFront
  /project:deploy-backend SAM build + deploy Lambdas
  /project:deploy-all Deploy everything
  /preflight Pre-commit quality checks (lint, security, a11y)
  /careful Enable production safety mode (blocks destructive AWS commands)
  /aws-debug Debug Lambda/API Gateway issues (log read restored 2026-09-04)
  /project:test-apis Test all API endpoints
  /project:review Summarise recent changes

Or just describe what you need, I have full context of this project.
```

- **Where we left off**: ROADMAP.md's newest "START HERE" block and the newest `project-start-here-*` memory.
- **Canonical clone is `%USERPROFILE%\projects\london-flight-path-map`.** Never work in the retired
  OneDrive clone; if a session lands there, move here first.
- **PUSH** (Bill's ruling, 2026-08-27, superseding an old "keep git local" line): `git fetch` early, surface
  drift, `git pull --rebase` before pushing if diverged.
- **Before the conversation ends** (goodbye / thanks / done): run `git status`; if anything is uncommitted,
  say "You have unsaved changes. Would you like me to commit them before you go?"
- **Planning docs**: `ROADMAP.md` (what next, open decisions), `EXPANSION.md` (the NATION is the unit of
  work), `OUTREACH_TARGETS.md` (**start every outreach email from it**; repo is public, so organisations
  only, never people), `CHANGELOG.md`, `HANDOVER.md`. Update the doc when a task ships or a decision lands.
- **Echo-work**: after a substantial change, propagate to README, ROADMAP, LICENSING, METHODOLOGY,
  AUDIT_REPORT, memory, `.env.example`, tests, the lesson file, and the deployed surfaces. **Bill's
  cross-project state is `%USERPROFILE%\OneDrive\Desktop\NOW.md`** (imported by the global CLAUDE.md): when
  an Underflight item listed there closes or changes, update its line, then add one dated line to the "Daily
  Progress Log" of `90_DAY_ROADMAP.md` (strategic only; search it, never read all 278 KB).
- **Weekly audit**: the current one is `AUDIT_REPORT_2026-12-26.md`; suggest `/audit` when it is >7 days old.

## The product, in facts safe to repeat

- **Underflight**: property noise and liveability data. The consumer site is the marketing engine; the B2B
  `/v1/score` API is the product. Pivoted May 2026 from "AI-powered" to data-first.
- **THE public coverage sentence, the only one to quote**: "97 council areas in 13 UK city regions, plus New
  York's 5 boroughs and 50 Bay Area cities" ("(facts only)" left it 2026-11-07, when the site began to score the Bay
  Area; `tests/test_llms_txt.py` holds the sentence ending at "cities.").
- **Surfaces**: `/v1/score` serves 15 cities LIVE, the 15th the Bay Area's 50 cities (live 2026-10-29), by name
  (`city=bayarea`) or by ZIP (scored as the city where half or more of its residents live). The site SCORES 12 (London
  33, NYC 5, Greater Manchester 10, West Midlands 7, West Yorkshire 5, South Yorkshire 4, Merseyside 5, Tyne and Wear 5,
  Bristol 4, Leicester 8, Teesside 5 = 91 boroughs, plus the **Bay Area's 50 cities on US scales** since 2026-11-07:
  the full map, its front-page cards, `/bay-area/` and 50 area pages, each equal to the API). `SITE_FACTS_ONLY_CITIES`
  and `AREA_PAGES_PENDING` (the Lambda) are EMPTY and kept, both parity gates reading them. API-only, declared
  in `BACKEND_ONLY_CITIES`: Cardiff (cannot leave: no Progress 8 in Wales) and Nottingham (judgement). Greater
  Norwich (3) is an API-only preview. Uncovered spot-check postcode: **`EX1 1HS`** (must say NOT COVERED YET,
  no link).
- **Methodology v5.7** (`METHODOLOGY_VERSION` in `backend/lambdas/score/app.py`). Components: `quiet`
  (aircraft estimate), `afford` (national log p5-p95 per currency pool), `growth` (real-terms HPI trend vs the
  currency pool), `live` (crime, Progress 8, transport, healthcare), `env` (air 0.45 + road 0.35 + flood 0.20
  from CONTINUOUS fields; floor 2 inputs).
- **Scale direction**: scores rise = better and are labelled with the good thing (`Quiet Skies 8/10`);
  measurements rise = worse and are labelled with the bad thing (`Aircraft noise 2/10`). The site/extension
  "disagreement" is one value under two labels: do NOT harmonise it.
- **Branding**: "Underflight" in all public text (renamed from Sky Score on 9 December 2026; never say why
  in this public repo, not even in a comment: one slipped into a script comment and came out the same day). The old name is
  SHOWN only on the terms and privacy entity lines, the /changes notice (`#renamed`), the front page's strip (Bill's
  pick B, to 9 Mar 2027) and its `alternateName` (to 7 Jun 2027), held by `test_the_former_name_only_where_the_rename_is_explained`
  (the README may say it too). skyscore.co.uk forwards page for page through the CloudFront function's `FORWARD_HOSTS`,
  `/.well-known/` excepted, until `OLD_HOST_FORWARD_UNTIL` (2027-06-07); `tests/test_rename_transition.py` is red the
  day after each of the three dates while its piece remains. Email addresses and the SES identity stay on skyscore.co.uk
  until the new mailbox works; **the mailbox lives on underflight.co.uk, not the site's .app** (Bill, 2026-12-09: the
  ending UK buyers know), and the addresses move then with `brand_switch.py --emails-only underflight.co.uk`, never a
  second full run (it would undo the strip, `alternateName` and the forwarding hosts); `SES_IDENTITY` in
  `check_aws_permissions.py` moves with them. Where the name means the score, say
  "Underflight score" ("its Underflight score", never "its Underflight"; `test_the_score_is_named_with_its_noun`, audit M-2,
  2026-12-11: the company-sense lines, "drawn by Underflight for ...", are allowed by name). "Underflight Radar" for `prototype/`. "Cubitt33" appears on `privacy.html` and
  `terms.html` ONLY. **Cubitt33 is not VAT-registered: never write "+ VAT".**
- **Wording rules**: never call the whole product "open government data"/OGL (UK routes come from the UK AIP,
  credit "UK AIP (NATS)"); FAA routes carry the FAA's "as is, without warranty" line wherever shown; shares
  are over **postcodes, not addresses**; a DEFRA map figure is **modelled, never "measured"** (only a monitor's reading is
  measured; the front page said "DEFRA, measured" until 2026-11-03, and `tests/test_public_wording.py` now refuses it, and "measured DEFRA" too
  since the English audit of 2026-11-22, which also refuses "order of magnitude" for the COVID caveat's x1.9: say "a sense of scale");
  "every UK council area" takes "we cover" (97, not the UK's; audit M-19, 2026-12-27, the same test);
  a registry label is never slotted into a sentence (the map printed "official not applicable noise contours"), a count of 1 takes the
  singular, and a "City of" council takes "the" (`in_sentence()`, scripts/build_area_pages.py); never say **how often planes pass** except for airports that pass
  `coverage_verdict()`, and only through `js/planes.mjs` from `data/planes/` (`build_planes_overhead.py`, 2026-10-26)
  or the district pages `build_planes_pages.py` BUILDS from the same files (`/planes-overhead/`, 2026-10-28: a cell
  counts postcodes in bands, never a middle figure; since 2026-11-03 it SHOWS the busiest band and draws every band as
  one bar in the layer's colours (`BAND_COLOURS`, held equal to `build_planes_layer.COLOURS`), every count in the bar's
  label; its `--check` holds every page), or the full map's layer pictures
  `build_planes_layer.py` draws from the same files (2026-11-02: each postcode its own step, from the busiest airport
  over it, never airports added, never grouped; its
  `--check` holds every picture, its legend names steps, never a place's figure), a range on a cone's edge,
  never a figure typed into a page; prices appear on `/pricing` ONLY, and never a licence figure anywhere public (a
  `/talks/` handout broke the OGL and prices rules unseen for a month, fixed 2026-10-24). Say **AI** only as an event's
  name or where AI is NOT used; never how the product works or was built (Bill, 2026-10-24: not "AI slop").
  **DEFRA's Heathrow map and the CAA's yearly contours are ONE model on two years** (ANCON v2.4; read from the PDFs 2026-11-06: Heathrow's Noise Action Plan 2024-2028 pp. 9 and 38, ERCD 2201, ERCD 2601): never "different models". "A highly anomalous situation" is cited to that plan, p. 9: DEFRA's authorship of it was never found.
  **`tests/test_public_wording.py` holds these on every page and PDF the Makefile uploads** (+ js/ modules, + every uploaded JSON's string values since audit M-27, 2026-11-13, + the published `score-demo/openapi.yaml` since M-2, 2026-12-11), on
  what a visitor sees; a new exception goes in its allow-lists WITH its reason, never a looser pattern.

## Rules that bite

### Data and scoring
- **Derive, never copy.** Anything between generated markers (`FLIGHT-PATHS-LONDON`, `RUNWAY-AXES`,
  `<CITY>-NEIGHBOURHOODS`, `BACKEND-ONLY-PRICES`, `US-QUIET-NYC`, `US-QUIET-BAYAREA`, `AREA_SCORECARDS`, `COVERAGE-STRIP`, `HOW-IT-WORKS-*` ...)
  is rewritten by its builder; never hand-edit it. Each builder's `--check` is the gate.
- **The Bay Area's records have one builder and two holders**: `scripts/build_bayarea_records.py --write` writes the
  Lambda's `BAYAREA-BOROUGHS` and `index.html`'s `BAYAREA-RECORDS` (the records, the California anchors, the top code,
  the few-residents note, each input's source and YEAR read from its reader's file, the US-scales sentence); its
  `input_facts()` words every input for the front page (`data/us-bayarea-front.json`, `build_bayarea_front.py`) and the
  area pages. Never `borough-extra.json` (its ~30 readers are UK-shaped). The map ranks them by score with `*` on a
  withheld input, the rule `scoresTooCloseNote()` shared with the borough ranking (`docs/lessons/us-cities.md`).
- **Scoring inputs live in BOTH holders** (Lambda registry + `data/borough-extra.json` / `index.html`),
  held by `tests/test_borough_data_parity.py`. Use `build_borough_bands.py --write --write-lambda`, never
  `--sync-lambda` (it skips the API-only cities).
- **Absence must never render as a measurement**: no `|| 'moderate'`-style defaults, no `.get(x, 0)` on a
  1-100 scale, an empty index is not a zero reading, a `.get` with a default is a silent skip. Missing is
  skipped and said so.
- **A bounding box is not containment** (five incidents). Use point-in-polygon / the real boundary.
- **Key on ONS codes, never names**; postcodes.io and ONS spell places differently ("Bristol, City of",
  "St. Helens").
- **When correcting a scoring input, ask which tier answers first**: the postcode tier
  (`calc_postcode_quiet`, DEFRA rasters) takes precedence over the borough band.
- **NSPL geography columns carry a year suffix that moves** (`lad25cd` -> `lad26cd`): resolve by prefix.
- **Sample a postcode at NSPL's `east1m`/`north1m`** (`scripts/postcode_grid.py grid_ref()`), never a
  re-projection; BT postcodes are Irish Grid. Loaders UPSERT, so a re-placing needs
  `remove_lost_readings.py --apply`, and an NSPL roll `--old-nspl <old edition>` after the re-samples (2026-12-07: ~414
  stale fields measured for November; keep the old edition aside at the swap).
- **A district search takes the council at the district's centre** (audit I-1, 2026-11-12): postcodes.io lists a district's
  councils alphabetically, so `[0]` is never the answer; `lookupPostcode()` asks for the postcode nearest the centre and takes
  its council if the district lists it. **The planes pages count a district's councils without the large users too** (I-3:
  `district_context(skip=large_users())`; SW1P had listed Wandsworth through Nine Elms' PO boxes).
- **Planes figures leave out NSPL's large users** (`usrtypind` 1: PO boxes, bulk mail; Bill's rule A, 2026-11-10): they sit
  at a delivery office, so SW1P read 307 a day from post boxes where its homes read 44. `build_planes_overhead.build(..., skip=)`
  is REQUIRED (`adsb_postcode_averages.large_users()`); a district page's `live` leaves them out and says how many; every
  surface carries `POSTCODES_RULE`, How it works word for word (`tests/test_build_planes_overhead.py`). Other postcode SHARES
  (road, flood, air) still count them: unmeasured, a methodology question (`docs/lessons/in-progress-measurements.md`).
- **A data roll is done only when every reader of the file has run** (HANDOVER s0 step 7). Area pages BAKE
  scores (the `/area/` index's tables too) AND the planes overhead links (`data/planes-districts-by-council.json`,
  written by `build_planes_pages.py`): rerun `build_area_pages.py --write` after any vintage or planes roll (its
  `--check` compares every page since 2026-11-01); on Windows `git add area/` and run it again, or the sitemap dates
  every page today. The sitemap dates a `--no-ff` merge's pages by the merge day (`--first-parent -m`); a fast-forward keeps commit dates.
- **An NSPL roll goes in WITH the next planes roll** (Bill's pick A, 2026-12-05, claude.ai/artifact/Uzbx3KvYj1oEg2YK5mTKyJ):
  `build_planes_pages.py` refuses an NSPL the planes counts were not made on (November 2026: 26 districts, "not the
  averages' edition"), so a new edition is downloaded and its delta measured BESIDE `data/nspl.csv`, never over it, then
  swapped in at the planes roll: table, bands, area pages, postcode tiers, then `adsb_postcode_averages.py`, one preflight
  (first done 2026-12-28, `docs/lessons/in-progress-measurements.md`). Never open a loader's checkpoint while it runs: read its log.
- **A share never prints on a band's cut it has not reached** (`printed_share()`, build_borough_bands.py, 2026-12-28): the map bands the
  unrounded share, Find areas filters the printed one (Dudley's 49.95 had printed 50.0). Never band from the rounded figure instead.
  Never loosen the refusal (HANDOVER s0, `docs/lessons/aws-and-loaders.md`).
- **Quarterly crime roll** (first done 2026-10-23): set `EDITION` + `XLSX_FILE` in `refresh_crime_from_ons.py`
  (copied from the ONS page, never its `current` folder), then `--write-lambda --all`, `--write --all`,
  `--check --all`, `build_area_pages.py --write`, and re-derive METHODOLOGY s6 (`check_worked_example.py`);
  `CRIME_EDITION_LABEL` must equal `edition_label()` (tests/test_crime_edition.py).
- **Monthly HPI roll**: `sh scripts/deploy_hpi_roll.sh` (stops at the SAM changeset for review; after executing it,
  `--after-backend` ships web, area, meta and open data: audit M-12, 2026-11-19); it must move `SNAPSHOT_VINTAGE_LABEL`,
  `CPIH_12M_PCT[current]` and `SNAPSHOT_CPIH_PCT` together (`build_hpi_prices.py --check --all` reds otherwise).
  A month that LEAVES the quarter (October, January, April, July HPI) moves the KEY too: `SNAPSHOT_VINTAGE` to its
  calendar quarter, `PREVIOUS_VINTAGE` to the old one, a `CPIH_12M_PCT` entry for the new key, then `--write-previous`
  (`PREVIOUS_PRICE_TREND`, EVERY sterling city's previous table, from HPI for the old quarter's LAST month, never a copy
  of the current tables); `check_quarter` reds on any step missed or any city's table left behind (2026-12-16, first used
  for 2026-Q4; `tests/test_hpi_quarter.py`). A figure that is not finite
  stops the load (`float()` takes "NaN", and every comparison with NaN is false), a check reads `not (diff <= tol)`, and a
  download is capped, its header checked and written whole (audit M-4, 2026-12-17).
- **Every UK city compares with the previous quarter** (2026-12-18; London alone until then): a set from `previous_dataset()`
  is a `PreviousVintage`, and a pool built around one takes EVERY city at its own previous figures (`pool_slices`, the one
  rule the band, growth extremes and yardsticks read), or London's previous score is anchored on other cities' current
  prices (its September yardstick read Hartlepool's October +5.1%). A sterling city with `hasHistory` and no table RAISES:
  never NYC's honest zero. `PREVIOUS_PRICE_TREND` sits below the last `*_BOROUGHS` dict (`test_a_boroughs_first_record_is_its_own_citys`).
  A sentence that gives a CAUSE is asked of the figure it explains, over every council, never of a city rank
  (`_growth_fall_reason()`, audit I-1, 2026-12-26: Wirral's score rose and read "It fell").
- **DEFRA Round 4 maps 2021, a COVID year.** Never apply an estimated correction for it.
- **DEFRA's air maps come from CMAQ-Urban since the 2025 year, published on GOV.UK as GIS** (2026-12-01; PCM on uk-air
  until 2024, whose 2025 CSV never came, so a 404 there meant nothing for seven weeks): `convert_defra_air_gis.py` turns them
  into the same CSVs on each pollutant's own grid; `check_air_quality_vintage.py` asks GOV.UK. A new MODEL is tested against
  AURN background monitors, each in its own year, before it is rolled; the source line names the model, the id stays `defra-pcm`.
  The converter streams and caps its downloads, re-checks where a redirect landed, and refuses `nan`/`inf` (audit M-5,
  2026-12-04, `tests/test_convert_defra_air_gis.py`); a page that names the model reads it from `airQualitySource` (M-6).
- **A terminated postcode gets no postcode-level readings** (audit I-2, 2026-12-04): every air reload runs `--live-only`,
  so its rows hold the FIRST load's maps (2022's, which went out labelled 2025). `calc_score(point_readings=False)` leaves
  `build_environment()` out and `TERMINATED_NOTE` joins `coverage.notices`, which survives `?include=`; the score is unchanged.
- **Energy ratings per council are COUNTS of MHCLG's register, context and never scored** (Bill's picks, 2026-12-19,
  claude.ai/artifact/FNdKtQm2VNCf4o11yovFVe): `build_epc_distribution.py --write` counts the register's full file
  (8.34 GB; it LISTS HOMES BY ADDRESS) into `data/epc-distribution.json` and the Lambda's `EPC-DISTRIBUTION` block, the
  latest certificate per UPRN in ten years by band and tenure, six columns read by position and no other used; the zip
  is DELETED after counting (privacy s5 `#epc-counts`). `--check` (preflight) holds the two holders equal, and
  `tests/test_build_epc_distribution.py` holds the RULE on a zip it writes (`--check` alone passed a wrong rule). Served as
  `context.epcDistribution`, UK councils only, shares from counts at serve time, under `EPC_FEW_HOMES` a count only,
  `certificatesWithoutUprn` said (to 11% in inner London). Never "compliant" or a 2030 claim (the standard is on new
  measures). **The UK area pages show them** (Bill's pick A, 2026-12-20, claude.ai/artifact/Q8sxuNip1CSf5gQNguMsXY):
  under Property, the API's C-or-above share beside its city region's POOLED counts (`epc_region()`, never an average of
  shares), then by tenure, every bar on one 0-100 scale (`share_rows()`, not `pair_bars`), no pill or
  headline, "Rated from A, the best, to G. Not part of the score." straight under the figure (`EPC_SCALE_SAID`; Bill's pick, 2026-12-27), the credit beside it only (`tests/test_area_energy_ratings.py`, red on seven mutants). Compare a recount with ONS on ONS's OWN window (`--measure`), never ours (`docs/lessons/cities-and-inputs.md`).
- **National anchors are per POOL** (`pool_of(city)` / site `poolOf`: a city's `pool`, else its currency;
  one per US metro: decision 2 of 2026-10-16, built 2026-10-18): never pool USD with GBP, nor the Bay Area
  with New York. The site needs `BACKEND_ONLY_PRICES` /
  `BACKEND_ONLY_TRENDS` to pool what the API pools; only `tests/borough-score-parity.mjs` (output parity)
  can see a miss.
- **`weights` in a response is the APPLIED table**; reproduction residual is published as "under 0.08".
- **Leaving `BACKEND_ONLY_CITIES` is a one-way door**: the site must then reproduce the API on every borough.
- **The Breathe London key lives ONLY in `.env`** (`BREATHE_LONDON_API_KEY`, typed in by Bill, never pasted into
  a chat, never `cat .env`): sent as the `X-API-KEY` header; check it by printing set/MISSING and its length.
  A missing hour is a row with a null value, so capture is valid hours over the WINDOW's hours, never the rows;
  `/SensorData` returns every INSTALLATION's hours, so only the current place's count (`measuring_since`).
- **Never name a non-city data file `*-boroughs.json`**: five scripts glob that suffix to enumerate cities.
- **US quiet geometry uses per-city fields** (`runway_lobes`, `airport_sizes`, `corridor_weight`,
  `major_airports`); never put US sizes in `AIRPORT_NOISE_SCALE` (it mirrors index.html). A runway lobe
  runs `RUNWAY_LOBE_KM` (15 km), mirrored in index.html. A fit only tests points near its monitors: check
  anything far from every monitor against an independent source (v5.7: the US DOT map caught Manhattan).
- **`check_flood_georef.py` re-samples a small-sample miss on 64 cells a class at 92% before failing** (2026-11-05): at preflight's
  4 a class one boundary cell is 75%, under the 80% bar, all day, and 16 at 90% was too small to say so too (`docs/lessons/flood.md`). Judge a
  change here per city on the real sampler, never on a formula: the binomial called 48 at 90% an improvement, and three cities' bad edges got easier. Repeat draws in `spread_samples` are on purpose.
- **The planes counts are OFFERED under the ODbL** (they derive from adsb.lol's ODbL tracks; built 2026-11-25, four weeks
  after going live): `/open-data/#planes` links `underflight-planes-overhead.zip` (both downloads took the new name on
  2026-12-11; `open-data-deploy` uploads copies under the old names until 7 Jun 2027, `tests/test_rename_transition.py`
  `OldDownloadNamesTests`), which `open-data-deploy` BUILDS from
  `data/planes/` (`scripts/build_planes_open_data.py`, deterministic, never committed); after every planes roll run
  `open-data-deploy` too. `tests/test_planes_open_data.py` holds the offer while `airports.json` names the ODbL.
- **A download's 200 is not the product**: test its magic bytes (FEMA's portal answered a missing county
  product with its page template, 2026-10-20; `docs/lessons/us-cities.md`).
- **A tile service's 404 is "not cached", never "quiet"**: measure which levels a cache holds before reading
  a tile as a reading (BTS's road cache stops at 12 though it lists 24). US shares (crime, road, flood) are
  not on the UK scales: each takes a US scale, LINEAR on its California anchor (`us_anchored_to_score`: 10 at
  zero, 5.0 at the anchor, 0 at double; Bill, 2026-10-18; `docs/lessons/us-cities.md`).
- **A Bay Area ZIP is scored as the city holding HALF OR MORE of its 2020 residents**, shares said (Bill, 2026-10-23);
  `build_bayarea_zips.py` writes the site's file AND the Lambda's `BAYAREA_ZIPS`, `--check` holds them equal.
- **Pooled figures hide per-city optimism**: any fit must hold per city (no city may read quieter than its
  yardstick).
- **A parity claim is a claim about a holder: read it, never retype it.** The Bay Area's transport bands were
  typed (50/25/10) and called "the UK's" (75/50/25) to Bill; they are now parsed from `build_borough_bands.py`.
  Likewise an anchor counts only what its unit can (the crime anchor: agencies policing residents, 21.39).
- **Every value's provenance is built from the response that answered** (`with_provenance`, from the full body,
  then cut to what `?include=` sends; 2026-10-23). A new context field or credit line needs its rule and its
  registry source (`backend/tests/test_provenance.py` names it); a loader roll moves `PROVENANCE_PERIODS` with it
  (`tests/test_provenance_periods.py`); a credit-line pattern names its city's OWN airports (the Bay Area once
  matched New York's), and EVERY line `CITY_PROVENANCE` writes must match one, fixture or not (Birmingham's and
  Manchester's matched none until 2026-12-20); a figure with no source says why (`NO_AIRPORT_NOTE`, South Yorkshire's
  aircraft figures, Bill's call 2026-12-20); only an instrument's reading is `measured`: DEFRA's and the EA's maps are `modelled`.
  Our own words about a figure go in `_DESCRIBES_ITSELF`, never a figure; the tests ask EVERY council, not the fixtures, and
  read each credit line as SENT, not as written (audit I-3 and M-4, 2026-12-26: 16 Bay Area cities sent `method: null`, which
  `openapi.yaml` refuses, and the City of London's crime estimate, a line built per council, was credited to nobody).
  `aircraftQuietCoverage` follows it (`modelled`/`city`/`outside` since 2026-11-04; every reader tests only `=== 'outside'`).

### Frontend
- **One registry, `CITY_DATA`.** No `if (city === 'x')`; add a registry field to ALL cities
  (`tests/smoke-local.mjs` asserts key parity). New `=== 'nyc'` tests must be declared in
  `tests/test_us_city_branches.py`.
- **The full map's state is read when it is used, never captured** (audit I-13 to I-17, 2026-11-12): a click reads
  `getActiveBoroughData()` at click time; an empty panel clears `panelSubject` (`showEmptyState`), or a profile change redraws an
  old postcode in a new city; a late redraw passes the card's own options and checks it is still on screen. A covered council's
  WHOLE name opens it from any city (`councilElsewhere`), never a prefix. `LONDON_AREA_MAP` postcodes must be LIVE in NSPL
  (`tests/test_london_area_postcodes.py`: nine had been retired). Each is reached on purpose in `tests/search-guide.mjs` 7.
  Anything a search draws ON THE MAP waits for `mapBuilt` when `g` is not made yet: `switchCity()` (2026-10-05) and the
  outside-coverage answer (2026-11-19, preflight under load; `tests/outside-coverage.mjs` holds the outlines to reach it).
  A REDRAW is not a result: `setPersona()` passes `reveal: false` (I-18: a phone was thrown from Rankings to Search). One key,
  one effect: the Layers popover's Escape marks the key used and the result card's Escape steps aside (M-14).
- **Every outline focus ring on a page that defines `--focus` is drawn in it** (M-16, `tests/test_focus_ring_contrast.py`).
  A control with NO ring of its own falls back to the browser's (amber 1.87:1 on Chromium's phone theme), which that test
  cannot see: the map's are measured focused, in the DOM, by `tests/map-focus-rings.mjs` (audit M-13, 2026-11-23).
- **A pressed control is busy through `aria-disabled`, never `disabled`** (audit M-11, 2026-11-23): a focused button
  that becomes disabled loses focus to `<body>` (Chromium's focus fixup), so "Send it again" dropped a keyboard user on
  every press. `tests/news-signup.mjs` holds the focus through a send. So do the strip's FIRST press and Delete all's two
  buttons (code review 2026-11-24: both still went `disabled`; `tests/favourites-delete-all.mjs` 7).
- **Windows contrast themes keep the keys and the selections** (audit I-5, 2026-11-23): legend keys
  `forced-color-adjust: none`, edged in `CanvasText`; a selection `Highlight`/`HighlightText`; filled buttons a
  `ButtonText` edge; normal colours untouched. A forced rule goes AFTER the rule it overrides: placed before,
  `.city-btn.active`'s dark fill won the tie, a black box on a black theme. `tests/forced-colours.mjs` reads a light AND a
  dark theme, each selection 3:1 apart as painted (raw values "differed" by alpha alone on master). Since the code review
  of 2026-11-24 it also reads the chosen profile (Rankings, the answer card), the postcode suggestions on `/` and `/api/`
  (`/api/` had no rule at all) and the legend at 400 px, where the dark legend's light key edge beat the forced one.
  **The tiles' pictures too** (audit M-11, 2026-11-28): tracks and squares edged in CanvasText, the marks CanvasText,
  the yardstick GrayText, the strip's choice Highlight; the front page's bars against California likewise. The test
  draws each through `pictureHtml()`, never typed markup; a new picture kind joins it.
- **A postcode with no map reference has ONE sentence, `noPointSaid()` (js/place-box.mjs)** for `/` and `/api/` (M-18): never
  pass a null latitude to the API. **An area page's tied price rank says "joint"**, the tie counted from the API's own ranks
  (`price_ranks()`, M-23); /open-data/'s CAA year is read from `data/covid-understatement.json` (M-20), never typed.
- **The map's source is `index.html`, served at `/map/`; the front page is `home/index.html` at `/`.**
  Locally, `/` is still the map. `js/api-base.js` is loaded by an ABSOLUTE path.
- **Phone vs desktop is `PHONE_LAYOUT = '(max-width: 900px), (max-height: 500px)'`**, stated by every @media
  rule (`tests/test_phone_layout_query.py`). Never test `innerWidth` against 900.
- **`.no-result-yet`, not `.empty-state`**, marks "nothing searched yet".
- **A control drawn on a phone is one a finger can press, whole** (2026-12-07): `syncMapInert()` inerts a covered map child only
  if none of its controls is hit at its centre (the city chips sat drawn and dead above a borough card at every phone size); inert
  chrome is hidden, never a sliver over the card; a message replacing a result gives the map back (it only GIVES: a postcode card
  never took, and search-guide M-14 needs that); a sticky control pins IN its scroller's padding band with a negative `top`
  (`top: 0` pins under it). `tests/responsive.mjs` CUT and DEAD, `tests/outside-coverage.mjs` (`docs/lessons/quality-gates.md`).
- **A phone on its side shows the map on the left and the answer on the right** (Bill's pick B, 2026-12-10,
  claude.ai/artifact/Y2cbF7L2bQLJM3pSv7G9HV; the answer had 62 px at 568x320): one CSS block, `(min-width: 540px) and
  (max-height: 500px)` with an answer open (`.answer-card`, or a San Francisco neighbourhood's `.place-facts`), narrows
  `#map-container` itself and sets `--answer-beside`, which the script reads through `answerBesideMap()`; never write the
  condition twice. A MESSAGE stands beside the map too (Bill's pick A, 2026-12-11, claude.ai/artifact/Sq2fUqboP7Wmjqb7RLvwJg:
  any `.empty-state` but `.no-result-yet`, in the same `:is()`), and there More is a SHEET from the top to the tab bar,
  every link in three columns, x or Escape closing it to "More" (`setupMoreSheet()`, which reads the x's display), the
  map and the panel hidden while it is open, never covered (`tests/sideways-more.mjs`; upright and desktop unchanged). A
  `ResizeObserver` redraws when the box changes with no window resize; a redraw puts the postcode's pin back, draws nothing
  while a city's outlines are on their way (`outlinesComing`: `switchCity()` draws them once), and never changes the visitor's
  zoom. The title is hidden there, so "SEARCHING..." goes through `saySearching()`, which shows it. `tests/sideways-answer.mjs`.
- **An upright phone is layout D** (Bill's pick, 2026-12-14, claude.ai/artifact/Eos8LbeTHjusgDdAzmxWW9): below 540 px wide
  only, ONE CSS block at the stylesheet's end (`@media (max-width: 539px)`). One top bar ON EVERY TAB (the search has stood on
  Rankings and Saved since May, held by `native-sim-render.mjs`; the picker there changes the ranking's city): the city picker (`#city-pick`; its
  menu `renderCityMenu()`, drawn from `CITY_DATA` with the chips, which stay the holder; a choice calls `switchCity()`), then
  the search. With an answer (`.answer-card` or `.place-facts`) the map shows in a STRIP between the bar and the card, the pin
  aimed into it by `answerStripBand()`, which `flyToSearchResult()`, `showSubjectOnMap()` and `redrawForViewport()` read (the
  answer shortens the bar, the redraw moves the projection, and a flight on its way is flown again on the new one: it had
  landed the pin under the bar); `--strip-h` is a registered `@property`, or the script reads "clamp(...)" and no number. The
  card's close is inside it, the panel's heading kept for a screen reader only, the findings ONE column of rows. Reading down
  folds the strip (`.strip-folded`); its button opens the whole map (`.map-open`: the answer set aside, `#answer-back`, Escape
  in the CAPTURE phase or the close's own listener takes the key and the answer). Sideways, tablets and desktop matched
  master box for box when built (a one-off measure); the test holds that none of D's controls show there.
  Only a NEW answer (`answerKey()`: a postcode's search token, a place's city and name, a message's words) ends the whole
  map, unfolds the strip and opens the card at its top; a redraw (data landing late) does none of it, and the close resets
  the card's scroll BEFORE hiding it (a hidden box keeps its offset). A close from the keyboard focuses the search box, a
  tap moves nothing; Escape with Layers open closes Layers alone; turning the phone closes the city menu (audit I-2, M-1,
  M-2, M-6, M-12, 2026-12-17). The picker's name is WHOLE, never an ellipsis: 13 px on two balanced lines, never clamped
  (M-10, Bill's pick); a test of a cut name measures the text against the NAME's own box, not the picker's.
  `tests/phone-layout-d.mjs`, story in `docs/lessons/quality-gates.md`.
  **Since the audit of 2026-12-26**: a place with no answer card is named by `#place-name`; choosing the council already on screen is a
  NEW answer (`placeAnswers`, raised by every draw that is not a redraw); "SEARCHING..." shows over the strip, which must not move, and takes its own
  room where no strip is under it (folded, or the whole map open), or it hides the card's close and passes the tap to it.
- **A control that opens Rankings calls `setMobileView('ranking')` where the page is `.is-tabbed`**, never `switchTab()` alone, which drew
  the table over the live map (audit I-5, 2026-12-26). A row chosen from the keyboard hands its focus to the answer (`focusAnswer()`),
  and the postcode's ring pulses three times, then rests (`pulseRing()`, WCAG 2.2.2).
- **The map's own movements honour reduced motion through `motionMs()`** (audit M-11, 2026-12-17): F-UX-11's CSS cannot
  reach a D3 transition; every `svg.transition().duration()` reads it, and a new one must too.
- **Air measured nearby is ONE pair of functions** (`nearestSensor` / `nearestMonitor` in `js/street_report.mjs`)
  for the front page, the full map's panel (dynamic import) and both reports: 5 km, never "none nearby", a stale sensor file hidden, credits linked.
  **`/v1/environment` carries them as `airMeasuredNearby`** (Bill's pick A, 2026-11-18): the Lambda reads the SITE'S OWN two files (cached 1 h, never a copy) and `build_air_nearby` mirrors the JS, from the point asked; `backend/tests/test_air_nearby.py` runs the JS in node on the same files and holds every rule to it. Its figures go out as the file holds them and `distanceKm` as the site shows it (`shown_km`), so a caller rounds ONCE (review 2026-11-19: 1.0451 km read "1.1 km" in the extension). A monitor that closed during its year is worded by both as the days its mean covers, "1 January to 4 November 2024" (`monitorPeriod()` / `air_period_words()`, audit M-8, 2026-11-20; Canterbury had read "in 2024").
  **The full map's panel is "Air quality nearby", side by side** (Bill, 2026-11-03, refined B): DEFRA's MODEL for the
  postcode's own 1 km square (from `/v1/environment`, read with its provenance; the council average stands in, named so,
  if it cannot load) beside the sensor and monitor on ONE scale per pollutant to 4x the WHO 2021 guideline, by
  `airChart()` (pure; `tests/air-chart.mjs`); the model is a hollow ring, never "measured"; `AIR_WHO_2021` equals the API's.
- **A BOROUGH opens the answer card too** (Bill's pick A, 2026-11-19, claude.ai/artifact/JVVPZGk5tjmhrawL3ZHUFY): `updateSidebar()` (a click, a Rankings or
  Find areas row, `?borough=`, a profile change) draws the card, then council tiles through the postcode panel's builders (`councilAircraftFinding`,
  `roadFinding({ whole })`, schools only from Progress 8), the pills from the tiles (`tidyCard`), the headline from `councilLead()`: what the borough's
  AREA PAGE says, word for word (`tests/test_borough_card.py` runs it on every borough against `card_lead()`; `tests/uk-city-panel.mjs` reads five built
  pages). No advice: `getVerdict()` is gone, the curated `property` notes are DELETED (38: London's 33, New York's 5; Bill, 2026-11-19)
  and so are the curated `schoolNote`s (38, "Best state schools in London" and the like; Bill, 2026-11-20; `tests/test_borough_card.py`
  refuses either back, `build_borough_bands.py --check` the key), and the 152 `floodNote`/`aqNote`/`healthcareNote`/`transportNote`s
  (Bill's yes, 2026-11-25: read by nothing but still served; Hammersmith and Fulham's said "High flood risk" beside the EA's 0.0%), and no `note` may advise or claim an ungated superlative (audit I-1).
  It `cancelSearch()`es first: its slots would otherwise take a postcode's late answers.
  **Its "All the detail" is option A** (Bill's pick, 2026-11-20, claude.ai/artifact/CT9F6yrWJgLCEn17ggoSFw): the old sections repeated the tiles
  and are GONE; two `drow`s hold what the AREA PAGE has and the tiles do not: "Planes overhead, district by district" (`councilPlanes()`: the
  area page's planes block from `planes-districts-by-council.json`, keyed on the ONS codes read off the borough's outlines, never its name,
  hidden where no district page covers it) and "Where these numbers come from" (the tiles' own sources, crime's from `crimeVintage`, then
  the borough's area page, whose list covers New York too, and `/how-it-works/#credits`). Every UK borough's row is held to its built page
  word for word by `tests/uk-city-panel.mjs`. The environment caveat (`envCaveat`) moved into the card's score; the price tile says the
  change after inflation (`priceFinding({ real })`), which only the old breakdown said. The card names the council as its outline does
  (`councilFullName()`: "Barking" is the map's key for Barking and Dagenham, whose area link was broken until 2026-11-20), and so do
  the tab title, the panel heading and the announcement since 2026-11-23 (`tests/uk-city-panel.mjs` reads them); a card drawn
  before the outlines land is drawn again after `mapBuilt`, through `keepPlace()`.
- **A Bay Area city opens on its answer too** (Bill's pick A, 2026-11-26, claude.ai/artifact/EqrNDgsAhwsrPo51KMAMcE): ONE rule,
  `build_bayarea_records.answer()` (each US share against California's figure: within x1.25 either way not said, x2 or /2 "far";
  the CITY named, a ZIP being scored as its city; few-residents crime and withheld inputs never lead; no published route leads:
  OAK 10R carried 1.7% of Oakland's landings), written into `data/us-bayarea-front.json` and index.html's `BAYAREA_ANSWERS` (above
  `BAYAREA_RECORDS`: the parity test reads the records to the block's last `};`), read by `build_area_pages.py`;
  `tests/test_bayarea_answer.py` reads it back out of all three. A new Bay Area result resets the panel's scroll (`renderPlaceFacts`).
- **The full map's postcode panel is findings first** (Bill's pick, 2026-11-04: Stitch's draft): four `.find-group`s, then every earlier section unchanged in
  `#panel-all` ("All the detail"), closed; ids stay, so the loaders fill them there. `js/panel-findings.mjs` words each finding, pure text, null when there is
  nothing true to say (`tests/panel-findings.mjs`); `fillFindings()` places them. Road noise leads with the council's rating over the postcode's own figure
  (Bill's call: a rating can sit above a figure under the guideline, so the group's note says whose it is); with no figure the rating names its council;
  a surveyed-quiet bound (`roadNoiseBelowDb`) is no reading and takes no rating. Station and doctor read the panel's own first row, so they cannot disagree
  with it. "Last home sold" skips `other` and category B: SW5 9HP's January 2025 sale is not a home. A test of a folded section calls `keepPanelOpen()`
  (`tests/panel-fold.mjs`); what shows before anything is opened is `tests/uk-city-panel.mjs` "Findings first". If the module fails, the fold opens.
  **Since 2026-11-08 it is an ANSWER CARD, then TILES closed until tapped** (Bill: "keep to road noise is high", "any user to understand it", visuals where
  honest; mock-up claude.ai/artifact/TjVaZ8ZciJuq8VFmnXLhwc). The card: the headline is `answerLead()` (`js/answer-lead.mjs`, ONE holder, re-exported by
  home-sections: the front page's sentence for the same place), only with environment figures the API gave for THIS postcode; pills from `pillsFor()`, under "Worth a look" / "Good here", each with a ! or tick mark and named "Crime, good here" (audit I-3, Bill's pick A, 2026-11-10: never colour alone)
  (watch first; aircraft noise is never "good" beside planes that are a watch item); the score, keeping `.summary-verdict` and five `.score-breakdown
  .score-row`s (parity and render gates read them), as points earned of points possible, a part with weight 0 "not counted for this profile", the city's
  council areas from `calcScores()` (never re-derived from rounded parts), the profile chips calling `setPersona()` (one profile everywhere). Each finding
  carries `tile` (face, tone, explanation as data: pictures, short sentences, tip, source) and `tileHtml()` draws it: a picture only of the honest kinds
  (rating strip, 100 squares, bars from zero, ruler, score); a word outside its scale draws none; a source only from the caller (New York is not DEFRA);
  a figure never said twice (`crimeNote(extra, { figures: false })`). `toneOf()` mirrors `ratingBadgeClass()`/`schoolBandFromP8()`, held by reading them.
  The path tile never gives a height: only planeAltitude()'s "Not under a final approach" (past FINAL_TOP_FT a height is an extrapolation). "Weak" is "Low".
- **/api/ refuses inline script** (audit M-8, 2026-11-10): its click counts are `js/api-page-events.mjs`; `tests/test_meta_csp.py` holds the policy and that nothing inline remains.
- **A late answer never moves the visitor** (audit I-4, 2026-11-10; WCAG 2.4.3): `placeFinding()` leaves a slot drawn the same alone and, when it changes,
  keeps the open tiles and the tile the focus was in; the pills rebuild only when their list changes (focus kept by `data-pill-key`), and a pill opens its tile
  as it is NOW (`_pillTile`). `tests/uk-city-panel.mjs` holds TfL and the NHS back to test it.
  **A REDRAW keeps the visitor's place too** (audit M-3, 2026-11-19): `redrawPanelSubject()` (the borough data landing, `late: true`; a profile change) and San
  Francisco's neighbourhood list go through `keepPlace()`: what was open, the focus, the scroll and typed text, by NAME (a details' id, a tile's slot and place, a
  data key, else a control's kind and words), put back after the draw, as its tiles land (`applyKeep()` in `tidyCard`) and on the next frame, each once, the focus only
  while it has nowhere else to be; the keep lasts to the NEXT FRAME and only while `panelSubject` is the one it drew, so it never reaches another answer. A redraw
  asks no route again (`answerOnce()`, by token and place; a new search asks afresh), so its tiles are back in the same task; it keeps its own search's token
  (`panelSubject.token`), current in `isCurrentSearch()` (`redraw: true`) only while that answer is the one shown; it never says "Results loaded" again
  (`redraw`), never cancels a search on its way, and redraws a borough card only if one is ON SCREEN (`selectedBorough` outlives NOT FOUND). A profile change
  says the new score (postcode and borough). Held by `tests/search-guide.mjs` 7, each reached on purpose and red on its own mutant.
- **"All the detail" is option 1** (Bill's pick, 2026-11-08; live 2026-11-09): the 1 km picture (a full postcode only), then `details.dcard`s, then `details.drow`s.
  `js/detail-near.mjs` words it, pure (`tests/detail-near.mjs`); `fillDetail()` takes each loader's answer as it lands. Every loader's container keeps its id in a card
  body, line status in `#postcode-line-status` (`renderTransportData` writes there when it exists). An unasked kind has no line and no card; asked and none within 1 km
  is an empty line (a reading); a card names the nearest even past 1 km. The routes send their nearest 5 (`ROUTE_CAP`, NaPTAN 4, both read from their holders by the
  test), so a full cap within reach is "N or more", never a count. `keepPanelOpen()` opens the cards and rows, or a test reads closed boxes and proves nothing.
  **On a phone the cards are one column** (Bill, 2026-11-09: "do what's best for the phone view"): two half cards left an open card's neighbour beside a gap, and
  packing the gap (`dense`) moves cards nobody touched and splits seen order from read order. The face is a row, figure on the right; the summary is positioned so
  the chevron stays on it. `tests/uk-city-panel.mjs` measures both at 390 (red on each half). Desktop keeps two columns.
- **/pricing has a colour for each audience** (Bill's pick B, 2026-11-04): `#reports` tint, `#councils` water, `#platforms` dark. His "no highlighted card, one
  button style" (2026-10-06) now holds WITHIN a section, measured by `tests/front-page.mjs` 16b. Words and `data-event`s are untouched by a restyle: diff them.
- **Area pages say findings, not a table** (Bill's yes, 2026-11-04: Stitch's layout): `gather()`'s facts are unchanged; `findings_html()` places each fact, a label with no place stops the build. A bare figure gets
  plain words: crime against the London median (`crime_against_london`), Progress 8 as a band (`school_band`), bars in `score_colour`, all three held equal to `index.html` by `tests/test_area_findings.py`. A
  figure where a band would be stays a figure. `visuals()` (his pick B) draws only what truly compares: a share of postcodes, a figure beside a named yardstick from a true zero, a strip for a rating
  among its own words. Aircraft noise and the price trend stay words: nothing honest to draw them against. A figure not held draws nothing. Planes pages lead with `day_figure()`'s "Up to N", always with its "Up to": a bare 318 reads as every postcode's. The score span and ` data-fact` are read by tests.
  **Since 2026-11-13 they open on the map's ANSWER CARD** (Bill's pick A, claude.ai/artifact/TkXfH8Uu4e7JLp5dtoJWt1): `card_items()` / `card_lead()` say what stands out FROM THE PAGE'S OWN FINDINGS (tones the
  map's `toneOf()` sets, the crime pill the council band the map's crime pill reads, High prices the map's affordability-under-3 rule, each read back out of `js/panel-findings.mjs` by the tests);
  the council's aircraft band has six words and only Low / High / Severe are a verdict (`toneOf()` knows no "severe": Hounslow had no pill). Nothing at either end: no headline. The score and
  its parts moved into the card, markup unchanged; each pill links to its finding's id and says its verdict in words.
- **One palette for the pages, held by `tests/test_site_palette.py`** (Bill, 2026-11-04: "ensure the colour scheme is consistent"): a
  rebuilt page joins `HELD` and cannot drift; every other page is declared with its reason, and the waiting list can only shrink (empty since 2026-11-05, when `/bay-area/` joined). Read a
  colour from the repo, never from a mock-up (the amber `#f0b429` I called the scores' was in no file). Colours that carry meaning keep
  their own holders: `scoreColor`, `BAND_COLOURS`, the air marks. The full map keeps its own surfaces.
- **Stitch gives layouts, never colours or code** (Bill's pick, 2026-11-04): its pages load Google Fonts, some Tailwind from a CDN (the CSP
  refuses it), its design system recalculates exact values, and it reported a recolour it never made. Apply exact colours yourself and
  measure the pixels. A chart needs a real comparison; otherwise the finding in plain words, then its number (`docs/lessons/front-page-and-site.md`).
- **The brand links home on every page** (`tests/test_brand_links_home.py` finds them). **"Have your say" links come
  only from `HAVE_YOUR_SAY`** (verified live; add an airport only after checking its pages; a time-limited link, such as
  a consultation, carries `until: 'YYYY-MM-DD'` and drops out by itself after it).
- **The Heathrow consultation pack** (`/planes-overhead/heathrow-consultation/`, 2026-11-01) is BUILT by
  `build_planes_pages.py` for every council with a district page counting Heathrow, its link and closing day READ from
  `HAVE_YOUR_SAY` (`until`): neutral wording, today's flights only (never a third runway's routes), the area page's own
  noise/air/flood. After `until` its `--check` reds until `--write` re-says "closed"; then `planes-pages-deploy`.
  Words true only while it is open ("how to respond", "anyone responding") are chosen by the date, never typed into a
  template (`pack_link_says()`, `pack_description()`; `ONLY_WHILE_OPEN` in `tests/test_build_planes_pages.py`, 2026-12-23).
  Its ways in (2026-11-02, Bill: "clear and easy to navigate"): a line on each Heathrow district page, on the 32 councils'
  area pages and in the front page's planes answer, all from the `consultation` entry the builder writes into
  `data/planes-districts-by-council.json`, all gone after `until` (each `--check` reds until `--write`; then deploy).
- **The full map's Planes overhead layer is pictures, never figures** (2026-11-02, Bill's pick B2 of the mock-ups: "B's
  look without the blur"): `build_planes_layer.py` draws each postcode's own step from `data/planes/` into Web Mercator
  pictures (the map's projection, so two corners place them); a district/sector/hexagon colour was rejected because it
  washes out the few-hundred-metre strip under a low approach (TW4: 4% at 100+). A postcode shows its BUSIEST airport,
  never a sum (each airport's kinds of day are its own): every surface naming the layer says so. Smoothed until one
  picture pixel covers a screen pixel, sharp from there (`setPlanesRendering`). It and DEFRA aircraft noise are never
  on together; the legend's step colours equal `index.json`'s (`tests/planes-layer.mjs`, `test_build_planes_layer.py`).
  **A tap names the district under it** (2026-11-03, Bill's pick "small card"): read from `<city>-district-ids.json`
  (the outlines' own grid, run-length rows; a list of numbers, never a colour-coded picture), placed where the picture
  is; `districtFromGrid` mirrors `build_planes_layer.district_at` line for line; a card only if
  `planes-districts-by-council.json` lists the district (never a guessed link), beside the tap, never a figure.
  **A builder's new KIND of output needs its own deploy line**: `planes-layer-deploy` syncs named file types, so the
  first grids never shipped and the card stayed silent (2026-11-03); nothing fails, only the drift check can see it.
- **The hour of a viewing** (Bill's yes, 2026-12-31, pick B of claude.ai/artifact/J6y9VqTx3QEkGztYdmqmRh): the front page's answer and
  the map's planes tile ask "Viewing at" and answer for that hour, both through `js/planes-hours.mjs`, from `data/planes-hours/`
  (`adsb_hours.py` counts, `build_planes_hours.py` builds; `docs/lessons/in-progress-measurements.md` "When in the day").
  **Never average an hour over days that part**: Heathrow swaps its landing runway at 3pm, so Kew's mean for 11am happens on no
  day; the rule reads the counts and names no airport. Days that flew both ways are left out, and the page says so. A day's
  hours add up EXACTLY to its day figure, held when counted and when built, so both come from the same averages. All of a
  way's rows are shown or none. On a cone's edge each WAY of flying reads its own busiest square, never one square for both
  (TW4 6BW's 320 a day read "almost none"). Hours that land late join what is on screen and move nobody (`joinHours`,
  `hoursDue()`; `tests/planes-hours-page.mjs`). The hour picked is never sent, stored or counted (`planes-hour` and `panel-planes-hour` say
  only that one was); no file, no picker.
- **`/epc` takes full UK postcodes only** (2026-11-03): a ZIP or a bare district is the caller's 400 and never reaches
  MHCLG (it answered 400, which the Lambda reported as its own 502: 134 of the API's 146 5xx in a day); the map's
  `fetchEpcData` asks only with a full postcode. An upstream 400 for a valid postcode stays a 502: their change, loud.
- **The front page's lower sections type no figure** (front-page-v3, Bill's mock v8, live 2026-11-04; two sections since 2026-12-10): `js/home-sections.mjs` writes them from the hero's own example lookup
  (`home-engine.mjs` `exampleAnswer()`, one shared lookup), the planes through `planesWalk()` in `js/planes.mjs`
  (bar colours from the layer's `index.json` steps); the report tile's picture is MADE from the sample PDF by
  `build_report_still.py` (its `--check` reds once the PDF changes: re-run `--write` after any sample regeneration);
  the dark band is written between PLANES-BAND markers by `build_planes_pages.py` (`--write --home` needs no tracks;
  `--check` reds the day after `until` until `--write`, then `home-deploy`). A worktree without the tracks checks the
  planes pages with `--check --inputs-from <main clone>` (read only).
- **"One street, taken apart" IS the walkthrough** (Bill's picks, 2026-12-10, claude.ai/artifact/YSQE9pzzSBUJG3JqwgTmB8, then one
  section from Stitch's layouts, claude.ai/artifact/TzJ5JaHmsAm5HwMCgoWwiN): each layer's figure is a button that opens what it
  means, one at a time, aircraft noise first; no figure, no button. From 1,060 px of card it opens as a card on its layer's line,
  below that under the picture; both keep their room. "© OpenStreetMap" stays in sight (the OSMF's guideline), the other credits
  open from "Sources". A film of the EXAMPLE'S streets (`home/one-postcode/v2/`, rendered in Blender, 0.67 MB), its labels text from `apartLabels()`,
  never typed. The streets and DEFRA's noise maps are drawn INTO it, so a new example or a new noise round needs a new render in a new
  folder (`tests/test_one_postcode.py` reds). The still IS the frame the film stops on, so late, refused or unwanted film
  leaves a finished picture; it plays once, only for a visitor who scrolled, never under one already reading it; a press
  plays whatever the motion setting. It is fetched WHOLE, then shown from a blob (`media-src blob:`): shown as it arrived, a lost line
  left it half open. The still waits for the answer or a first scroll (with the page it cost a slow phone 0.3 s). `tests/one-postcode.mjs` reaches each.
  Its label is "One postcode, NEAR Kew Gardens, London", never "in" (Bill's pick A, 2026-12-10: TW9 3PZ is beside the station,
  outside the botanic gardens; `tests/test_one_postcode.py`). Asked "should it autoplay?": it does, except under reduced motion.
- **The front page's planes answer links a district page only if that index lists it** (`js/planes.mjs` `planesLinks`):
  the index ships with the pages in `planes-pages-deploy` and the drift check compares it; never a guessed page.
- **The public sample street report's FIGURES are gated** (audit I-10, 2026-11-12): `scripts/check_sample_report.mjs`
  (preflight `net_check`) recomputes its printed reference and headline from today's API, AIRAC and planes counts; red means
  regenerate the sample with `address_noise_report.mjs --sample`, then `build_report_still.py --write`, then `home-deploy`.
  **Its DATED lines too** (2026-12-14): `tests/test_stored_pdf_dated_links.py` reds the day after a `HAVE_YOUR_SAY` `until`
  while any published PDF still prints that link, compared with ALL whitespace removed (pypdf reads "22 Decem ber") and
  typography folded (ligatures, curly quotes, soft hyphens): a match a PDF's printing can defeat passes unseen. It reads
  `HAVE_YOUR_SAY` by importing it in node, as its VALUES (audit M-3, 2026-12-17: a regex kept `Heathrow\'s` as written).
- **The street report is THREE FIXED PAGES, the answer first, drawn as the site draws it** (Bill's pick 2026-11-11 v2
  claude.ai/artifact/1GAXwXEyNJBxVJCtG1hx38, v3 claude.ai/artifact/PETRJg3HpWznos2MV8TLuL, built 2026-11-12): page 1 the headline
  (`answerLead()`), four cards, the key figures, the map and a details box (reference, how current, check link); page 2 the routes,
  the planes `planesChart()` (busiest airport first, the overhead rule once), the district chart, the road `roadFinding()` +
  `pictureHtml()` (the postcode against the WHO; the council's rating stays on the map) and "Have your say"; page 3 the air (the
  map's charts and key, `airSquare`/`airModelOf`/`airRows`/`sensorKeyNote` in js/street_report.mjs: one holder), the station, the
  reading notes and the sources. **The cards' verdict has ONE rule, `glanceCards()`**, each figure to one decimal, the one it judges (audit I-4, 2026-11-19: "45 dB ... over 45" for 45.2); section headings are `h3` under each page's `h2` (M-2); the planes card has no "Next step" (M-1): a postcode's own figure against its WHO
  guideline (road; aircraft where DEFRA gives one), the planes from the map's watch step, air and estimates "For context", never
  aircraft "Good here" beside a planes watch; a card can differ from a map pill (the map bands aircraft noise and rates road by
  council). "What this shows" is GONE: its lines sit under the key figures (why no DEFRA figure) and the routes table (beside a
  runway). The reference (`reportReference`, `checkLink`) moved here from the free copy, unchanged: a test pins TW9 3PZ's live
  HCH7-V2UJ. From `REF_PLANES_FROM` (2026-11-14) the reference takes the copy's planes figures too (`planesStated()`, M-4, Bill's
  pick A), the recipe chosen by the copy's OWN day: every caller passes its planesModel(), never a retyped figure.
  Every printed page carries the reference and "Page x of 3" (@page margin boxes). Body and table 10.5 pt, labels and
  captions 9.5, notes 10.5, sources 8.5, and NO text under 8 pt, chart labels included (pdfium reports CSS px: x0.75 for pt;
  ONE measure, `scripts/report_text_floor.py`: the script refuses a report under it, `tests/test_report_text_floor.py` holds the sample; M-6);
  `address_noise_report.mjs` refuses a fourth page and leaves the last good file. Check a layout change on TW9 3PZ, SW1P 3JA,
  E16 2PX, TW6 2GA (16 routes; page 3 is the tight one), NW1 4RY, M22 5RX, LS1 4DY and N3 1JN (three airports; page 2 95%).
  A route row past a final's far end says "past its far end", no height, and the line under the table says where that airport's lines stop (`finalHeightCell()`, `routesNear()`'s `beyond`: not beside is TWO places; until 2026-11-30 central London read "at the runway", 18 km from Heathrow). A neighbour's road reading (`resolvedAs`) is never this postcode's, as on the map; "Under 1 a day" carries the planes' rules
  and credit like a chart; no "Have your say" label without verified links (audit I-4 to I-6, 2026-11-12, `tests/street-report.mjs` 6).
- **A built page's title fits 60 characters and its description 160, with share tags** (the SEO audit, 2026-11-11):
  `build_area_pages.page_title()` keeps " | Underflight" only where it fits, `fit()` takes the longest of a description's
  versions that fits, never a cut; both builders use them, `tests/test_page_meta.py` reads every built page. /map/'s one
  heading is the brand on screen and "Underflight: noise and liveability map" to a reader: `applyCityChrome` must not set it.
- **A sitemap never lists a page that asks not to be indexed** (2026-11-09, Search Console): `write_sitemap()` refuses one, `tests/test_sitemap_noindex.py` holds
  `sitemap.xml`. `/score-demo/status.html` and `/talks/` stay noindex and unlisted.
- **Breadcrumb JSON-LD comes only from `build_area_pages.breadcrumb_ld()`** (area pages, /open-data/, every planes
  page; 2026-11-02): every item but the last is a link the visible breadcrumb shows, the last is the page's canonical
  (`tests/test_breadcrumb_ld.py`, every built page). `/llms.txt` (`meta-deploy`) is read by the wording gate and held
  to the sitemaps and the coverage sentence (`tests/test_llms_txt.py`); never a price or "AI" in either.
- **Focus rings use `--focus: #d35a12`**, never the brand orange `#f27d26` (fails 3:1).
- **A button names its colour, or every iPhone paints its words bright blue** (2026-12-25; 3.37:1 on our white): Windows,
  Chromium and Playwright's WebKit all default to black, so nothing here shows it. The map's `:where(button)` sets
  `--dark`; `tests/ios-button-colours.mjs` copies iOS's default in on every hand-written page and refuses what takes it.
- **`frame-ancestors` never goes in a meta CSP** (removed 2026-11-06, `tests/test_meta_csp.py`): browsers ignore it there and log an error on every load. Framing is refused by CloudFront's `X-Frame-Options: DENY`, which the drift check holds.
- **Analytics only through `js/count.mjs`**; never GoatCounter's own script (it sends the query string).
  Campaign tags are an allow-list (`CAMPAIGN_KEYS`). The top bar's clicks are counted there too (`nav-<slug>`, `-menu` from the
  phone menu): reorder the bar from them, not from a guess (Bill, 2026-10-23; the first read, 4-20 Nov, was too few clicks to reorder from, so the bar is KEPT, his pick 2026-11-20; read again 19 Dec: 46 clicks in six and a half weeks, still too few, KEPT again, his pick 2026-12-19: next read only once the front page passes ~1,000 views a month). A check of the live site counts too: set `localStorage.skipgc = 't'` from `/llms.txt` (it counts nothing) before any counted page. Email buttons
  too (`email-<page>-<what>`): the what comes from an ALLOW-LIST of our subjects, never the link (the map's
  correction subject holds a postcode), and a link with its own `data-event` is skipped (counted once). The About
  page's film and prototype too (`about-film`, `about-prototype`), from `WATCHED_LINKS`, exact destinations only.
  **Privacy s2c (`#what-we-count`) names every kind of total kept** (Bill, 2026-12-27), those GoatCounter works out by itself
  included (countries, browsers, types of device): a new kind of count needs its words there and a /changes notice in the
  same deploy (`tests/test_analytics_first_party.py`).
- **The Book a demo link has ONE holder, `js/count.mjs` `DEMO_BOOKING_URL`** (2026-10-29): only `/pricing`, `/api/`
  (bar + page), `/score-demo/` and TWO front-page spots, the "Can I use it for my business?" answer (`faq`, since
  front-page-v3; the business card's button until then) and the closing band (never its bar; Bill, 2026-11-02) carry it
  (`tests/test_demo_booking_link.py`), counted by destination as `book-demo-<page>-<bar|bar-menu|page|spot>` (a spot
  from `data-book-place`); `make booking-link-check` refuses web/demo/home deploys while it is a placeholder.
- **The company LinkedIn link has ONE holder, `js/count.mjs` `LINKEDIN_URL`** (Bill, 2026-11-03): the front page's footer
  and Organization `sameAs`, both map footers and /about/'s "Get in touch" only, never the generated area/planes pages
  (a footer change re-dates them all in the sitemap); counted `<page>-linkedin`; `tests/test_linkedin_company_link.py`
  holds every copy, so at the rename change the holder and it names what is left. **The YouTube channel likewise,
  `YOUTUBE_URL`** (Bill's pick A, 2026-12-19): the same places, by the channel's ID, never its @handle (a handle changes;
  it names the company); a link out, never an embed; counted `<page>-youtube`; `tests/test_youtube_channel_link.py`.
  **The front page's three short films** (2026-12-24) are links out too, with our own pictures (`render_film_posters.mjs`;
  a changed one is a new folder, `v2`), counted `front-film-<which>`, the line above them saying "on YouTube". `tests/test_film_shelf.py` holds each card to one film
  and names the two left out, with why; a film's own words must still be true before it goes on.
- **`sw.js`**: `SHELL_ASSETS` is atomic (`cache.addAll`), so a precached file missing at the origin stops the
  worker installing everywhere; `/data/` and `/reports/` (the report picture keeps one name, M-26) are network-first; `/badge` and same-origin `/v1/` pass through (`/v1/signup/*` pages carry a token: audit M-2, 2026-11-23); every `no-cache` upload in
  the Makefile must be network-first (`tests/test_sw_no_cache_prefixes.py`).
- **News by email has ONE holder, `js/news-signup.mjs`** (Bill, 2026-11-22; mock-up claude.ai/artifact/XFr75aGp5ziqBEeFFNCCmu v6,
  colour A; it replaced the area updates card of 2026-11-10): the front page's strip straight AFTER the hero, never inside it (the
  sticky map column slid over it there), on its own grid repeating the hero's tracks so its words sit on the search column and its
  form on the map's edge; the map's blue-grey, a dark button (the search keeps the ONLY orange), a dark link (orange-brown fails on
  blue-grey). It opens and closes as ONE change with the template's `UpdatesList` default and privacy s2a's "News by email"
  paragraph (`tests/test_news_flags.py`, which also holds the strip's words equal to the Lambda's stored `NEWS_PROMISE`).
  Its list lives in its own table (`london-flight-map-mail`), never the signups table; the address only in a POST body, ALONE:
  **news only since news-v2** (Bill, 2026-11-22: the postcode box was "confusing", the page opens on an example), the Lambda
  drops any postcode for news, consent words `news-v2`; following a place may return later from the full map's result only.
  At most one email a month, only after the emailed link is confirmed. **Every reply to a sign-up leaves at the same
  floor** (`REPLY_FLOOR_S` 1.5 s plus up to 0.3 s, `_pace()`; audit M-5, Bill's pick A, 2026-11-28): a listed address was
  answered ~300 ms sooner, so the list could be read off the clock. Never give one path its own early return around it.
  **One click confirms news** (`_AUTO_CONFIRM_JS`: the
  page posts its own form, the CSP allowing that ONE script by its hash; API keys and the map's list keep their button, a key
  being shown once). The email is Bill's S2 (blue-grey band, `confirmation_html()`: tables, no images, nothing remote) beside
  the unchanged plain text, with `Reply-To: support@`; after pressing, "Check your inbox" names the address masked and offers
  "Send it again" to the Lambda's three a day (`SENDS_PER_DAY` == `SEND_CAP_PER_DAY`). `tests/news-signup.mjs` answers
  `/v1/signup` in the page. Its class is `news-strip`:
  `.news` is the consultation pill's, and its rules (an orange `b`) landed on the strip when it shared the name. The
  do-not-email list is read before EVERY send, the confirmation included, for EVERY kind of sign-up (audit I-1, 2026-11-23: API keys and score alerts too), a listed address answered as any other, a full day included (M-1) (privacy: "never write to it again"); it comes off the
  list only BY HAND, on a request from that inbox (privacy `#news-way-back`, OPERATIONS s3.10; Bill's pick A, 2026-11-24:
  nothing had said why a listed address hears no email); a re-join KEEPS the old unsubscribe tokens, so every link already sent still works (I-2), and an
  unsubscribe deletes every member and token at the INBOX, `alice+news@` with `alice@` (`_forget_inbox`, audit M-3, 2026-12-04); the button
  ships `disabled` until the module binds it; its count passes `engaged(way, { acts: false })`, or a sign-up before the
  example lands leaves the answer empty (code review 2026-11-22). **Every link in our emails says underflight.app**
  (`ConfirmUrlBase` -> `CONFIRM_URL_BASE`; CloudFront routes `/v1/signup/*` to the API; `backend/tests/test_confirm_link_host.py`),
  and SPF aligns through SES's custom MAIL FROM `mail.skyscore.co.uk` (verified 2026-11-22). Hotmail put the first
  confirmations in JUNK (found there after being called lost: the folder sorted by sender); a new domain's first mail to
  Outlook lands in Junk until it has a history, so the strip's MAIN sentence says "It may land in Junk or Spam, so look there
  too.", so does the Lambda's pending reply (/score-demo/ and the map's alert form show it), and the news and map-alert
  emails carry `JUNK_HINT` under the button, never an API key's (nothing follows it) (Bill's picks A and yes, 2026-11-23,
  claude.ai/artifact/BbnnMwCUrpmkBHcDa4tgSz). **A member who joins again is told so ONLY on the page after the click**
  (`subscribe_updates` returns `already-subscribed`, read off the member its write replaces; his pick 1): never by the form,
  whose one answer for every address is I17's rule.
- **Saved places: no token, no request; "Delete all" under the list** (Bill's pick A, 2026-11-23,
  claude.ai/artifact/86m9oyizi3kZiuDpUSdZx4): `loadFavourites()` asks for nothing when the browser holds no token (every
  page load MINTED one and sent it until then, against privacy s2e's "Browsing and scoring never generate one"). Delete
  all asks in place, names the listed places in ONE `DELETE /favourites {postcodes}` (25 at most: one BatchWriteItem,
  inside the hop budget `test_handlers` holds), and forgets the token only when the Lambda's `notDeleted` is empty.
  `tests/favourites-delete-all.mjs` reaches every state; backend before frontend (the old Lambda answers it 400).
  A save or removal WAITS for a Delete all on its way (`favDeleting`), only what was SENT can leave the list, and every
  list change redraws the save buttons on screen (`syncFavButtons()`): a save mid-delete was stored under the token the
  delete then forgot, and a stale SAVED button re-saved the place under a new one (code review 2026-11-24).
- **A sign-up's sends are counted by INBOX and only when they go** (audit M-5/M-6, 2026-11-25): a failed pending write
  or email gives both counts back (`give_back_send`, never creating a counter row); the strip keeps its own count by
  `mailboxKey()`, which `backend/tests/test_mailbox_key_parity.py` holds equal to the Lambda's `mailbox_key()`, so
  "Use a different address" cannot offer an inbox a send the Lambda would skip. The map's alert, once asked for, stays
  asked for through a redraw (`notifyAsked`, M-7); the masked address is said in words to a screen reader (M-20).
- **An issue can also be a PAGE, `/news/<YYYY-MM>/`** (Bill's pick A, 2026-12-17, claude.ai/artifact/Ab4J1FzVXDFdcLY8595JuH):
  `scripts/build_news_pages.py` draws it from the issue file the email is sent from, through the Lambda's own `load_issue()`
  and colours (layout D, no unsubscribe line, no campaign tags); the site bar, head and footer are read out of the Open data
  template. The file's `"web"`: absent = no page; `"unlisted"` = noindex, no sitemap, linked from NOWHERE (unlisted, never
  secret: the site has no log-in; `tests/test_build_news_pages.py` refuses a page that links it); `"public"` = indexable, in
  the sitemap and on `/news/` through `build_area_pages.public_news()`, the rule's ONE holder (the builder refuses to build if
  it reads the files differently). `--check` reds on a page that differs or one no issue calls for, and never deletes a page
  (its address may be shared). A reworded issue needs its page rebuilt (`--write`, `news-deploy`) AND the function's changeset.
- **News by email's issues go out from `NewsFunction`, which BILL runs** (no route; the console's Test tab; OPERATIONS s3.11;
  Bill's picks 2026-11-23: the fixed subject "Underflight news: <Month YYYY>", links tagged for totals only; LAYOUT D since
  2026-12-01, Stitch's layout rebuilt, claude.ai/artifact/1aEuysedu7h6tJ7CNQPyyU: the orange on the dark masthead only, each
  item's optional `topic`, `fact` and `factNote`, and `load_issue()` refuses a fact or note that is not its item's own words). An issue is
  `backend/lambdas/news/issues/<YYYY-MM>.json`, read by the wording gate like a page; the list gets it only once `"approved":
  true`, with `"confirm": "send YYYY-MM"`, in that month, once per member (`sent#` rows, named in privacy s2a
  `#news-send-notes` since M-4: `sent_expires()` stays within 8 days of the month's end or that promise breaks), the do-not-email list read before each
  send, never without the member's own unsubscribe link (`backend/tests/test_news_sender.py`). Claude writes issues and never sends one.
  **Its headers are tested as RAW BYTES** (audit I-1, 2026-12-04): at the SMTP policy's 78 the ~96-character `List-Unsubscribe`
  left as RFC 2047 encoded words (no one-click), which a parser decodes back before a test sees it; the message is written at
  RFC 5322's 998. The month is an `h1`, each change's title an `h2` (I-3), `lang="en-GB"` on the outer table (Gmail strips
  `<html>`), and nothing goes out unless `CONFIRM_URL_BASE` is a full https:// site (M-2: empty made every link relative).
- **On a computer the map's controls keep out of its way** (Bill's pick B, 2026-12-31, claude.ai/artifact/ERs1Ae64k1yrY5NBtcqfF2:
  they covered 29% of it, now 14%). One bar holds the name and the city picker: there is ONE `#city-pick` and `#city-menu`,
  moved between the bar and an upright phone's search card by `placeCityPick()`, and the small map (`#locator`) is inside the
  menu; the country and city chips are drawn on tablets and phones on their side only. The links are one line, "Contains OS
  data" always on it, the rest under `.foot-more`. An open menu lies over a card (12 over 11). `tests/clear-map.mjs`.
- **`fitMap()` is the one place that sets the map's projection**, and once anything is on the map it is called through
  `refitMap()`, which keeps the ground in the middle there; a flight on its way is then flown again (`flyingTo`). On a phone up
  to 480 wide it fits the city's OWN outline (`phoneFit()`), a step down or aside where a council's middle would lie under a
  button, the buttons read as they stand at rest (`buttonsAtRest()`), never as they stand open. Nothing at the top level of that
  script calls `d3`: if the library does not load, the page around the map must still work (`native-sim-render.mjs` sees it).
- **A council's edge says which kind of answer it is** (2026-12-31): thin and dashed round a postcode or area searched
  (`aroundPlace`), heavy and whole when the council itself is the answer (`tests/streets.mjs`).
- **The phone footer links the same places as the desktop footer**: add a link to both or neither.
- **The app AND the website's full map read location** (`#locate-me`, ONE handler `setupLocateMe()`): the app since May (App
  Privacy declares Precise Location), the web since 2026-12-07 (Bill's pick A, `navigator.geolocation`, shown only where the
  browser offers it; privacy s2b + a /changes notice). Its `aria-label` and `title` are the messages' own name, "Score where I am"
  (audit M-10, Bill's pick A, 2026-12-11: speech input says what it reads; `tests/native-locate-me.mjs` takes the name from the "works in the UK" message it holds the page to). Every ending of "Score where I am" is SAID (`LOCATE_SAID`: no UK
  postcode, failed) in `#search-hint` and `#result-status`; busy is `aria-disabled` (2026-11-26; the web's endings, the browser's
  own API given and refused, and the button's place at 390, 320x568, 568x320, 844x390 and 1366: `tests/native-locate-me.mjs`,
  proven red on master). On a phone it stands above Layers, BESIDE it only under 374 px tall (there the spot above meets the
  search card; moving it on every short screen put it over a result's first line), and hides while Layers is open. On a tablet
  the layers are a list, always open, and it stands beside its foot (it stood ON two layers until 2026-12-31). **The iOS review notes may claim only what is app-only**: "shown only in the app" and "tabs ... only in the native
  app" both went 2026-12-07 (the tabs are `.is-tabbed`, the web's too since 27 Aug). Story: `docs/lessons/submissions-and-store.md`.
- **The app's bundle holds every file its page starts with** (2026-12-14): Capacitor serves `mobile/www` as the app's
  whole origin, so a file `copy-web.mjs` leaves out is a 404 with nothing behind it (the site's fonts, moved in-house
  2026-08-05, reached no app build until then). `tests/test_app_bundle.py` runs the real script into a new folder
  (`COPY_WEB_OUT`) and asks for `SHELL_ASSETS`, every `<link>`/`<script>`/module import and every font. The planes
  counts are gitignored, so the app has NO planes (1.0.22 ships without them, Bill's pick A; no store text claims them)
  until it reads `/data/` from the site, which needs a CORS header there first. Check an app build from a FRESH CLONE:
  this one's gitignored data hides what Codemagic lacks (`docs/lessons/submissions-and-store.md`). The app's page starts
  BELOW the status bar (`overlaysWebView: false`): only the home bar's 34 pt reaches it. Check a layout there with
  Chromium's `Emulation.setSafeAreaInsetsOverride` over CDP and the `window.Capacitor` stand-in (1.0.22 = layout D,
  150/150, 2026-12-14).
- **The app's Xcode is a named version, never `latest`, and never 27 before Capacitor 8.5** (build 22, 2026-12-24): an app
  built with the iOS 27 SDK without scenes fails to LAUNCH, which no check on this PC can see. A build step raises every
  target to iOS 15 (Capacitor 7 writes 14). `tests/test_ios_build_settings.py` holds both and runs that step. Apple wants
  the iOS 27 SDK from April 2027, so the move to Capacitor 8.5+ comes before then. **A launch is seen without a phone in
  the second Codemagic workflow, `ios-simulator-check`** (2026-12-25, `mobile/simulator/`): the release's own steps by
  alias, none of Apple's keys, so it can upload nothing; a page that never draws fails it, the rest is read from its
  pictures; iOS 26.5 only. **The release workflow uploads and stops**: `submit_to_testflight` is Apple's beta REVIEW, not
  the upload, and stays `false` (same test; `docs/lessons/submissions-and-store.md`).
- **In the app a link to another page of the site opens the SITE, in the phone's browser** (2026-12-25): Capacitor answers
  any address without a file extension with the app's own page, so Privacy only started the map again. One listener in
  `setupNativeFeatures()`; `tests/native-links.mjs` presses every link.
- **The full map's streets are our own pictures of Ordnance Survey's open data** (Bill's pick C, 2026-12-31,
  claude.ai/artifact/J6y9VqTx3QEkGztYdmqmRh; it reverses "no street basemap" of 2026-08-30, `docs/lessons/product-rules.md`):
  `fetch_os_streets.py`, then `build_streets.py --write`, into gitignored `/streets/<both OS editions>-<STYLE>/`, kept a year by a
  browser, so ANY change to the drawing raises `STYLE`; tracked `data/streets-manifest.json`; `streets-deploy` BEFORE the
  `web-deploy` that reads them. Never a tile host, never a key. UK cities only: with no pictures (New York, the Bay Area,
  offline, the app) the outlines and the closest zoom of 8 stay as they were. The noise colours MULTIPLY over them, so a
  park or a wood stays pale (`tests/test_build_streets.py`). Whatever is drawn on the map closer than 2 times holds its
  size: `heldWidth()` for a line, `data-hold` for a mark or label. `tests/streets.mjs` answers `/streets/` itself.
  **The transform is pixels times the zoom**, so a redraw that refits the projection puts the ground that was in the middle
  back there (`redrawForViewport()`), a pressed council is kept by the place pressed, never its centroid (`rememberPress()`),
  and a flight cut short is flown again (`flyingTo`): at street zoom a 27 px change of fit is a kilometre.
  **What we cover is one line, a fade outside it, a key and a "Not covered yet" card** (Bill's pick C, 2026-12-31,
  claude.ai/artifact/9YPsWzFmLYu8r7kxcw3oXY), from `covered.json`, the outside of all 13 UK city regions' councils
  (`covered_shape()`): a changed outline or a new city needs `STYLE` raised and `--write`. The fade stays UNDER the noise colours (a
  paler colour reads as quieter), and with no file nothing is called uncovered (`covers()` is null, never false).
  A card on the map goes through `placeCard()`: the nearest place clear of every control, never over the place pressed.
  **A search comes in to the streets** (Bill, 2026-12-31: "focus on the map when someone types in a postcode"): `searchZoom()`
  aims at a distance on the ground (`SEARCH_CLOSE`, about 6 m a pixel; a district or a named place twice that), never a
  multiple; without streets it stays at 2 times. A map already that close with the pin in view stays put; streets that come
  after the answer bring it close unless the visitor has moved it (`beforeStreets`); a council chosen by name next is shown
  whole only from a view a search made, never from the visitor's own zoom; the next city always starts whole. A phone draws
  the map again while it is still moving, so a flight on its way is flown again on every redraw, a council's answer ends the
  search once (`endSearchView()`), and a test of any of this runs with motion ON (`onItsWay()`): with reduced motion a
  flight lasts one frame, and seven faults passed.
- **The approach strip on `/how-it-works/` comes from the Blender repo** (`strip_page.py`): picture paths ABSOLUTE,
  a new render is a new folder (`strip_v8`), and `js/approach.mjs`'s two "EMBED FIXES" must reach `strip_page.py`.
- **`d3.v7.min.js` sits at the foot of `<body>` with a matching preload**; `defer` is wrong here.
- **No tag that names a URL as raw text in an inline script** (2026-12-15): Chromium's preload scanner sometimes starts
  at a network read boundary inside the map's script and reads it as markup (the stray `/${BADGE_BASE}` 404, 2 loads
  in 40). Write the tag's `<` as `\x3c` in the string, comments included; `tests/test_inline_script_tags.py`
  (`docs/lessons/architecture.md`).
- **The top bar folds behind a Menu POPOVER below 680 px** (no script: privacy/terms allow none, area pages carry
  none); every bar is held at 390 and 1366 wide by `tests/front-page.mjs` 16d. A new bar needs the same markup.
- **The front page's hero is two columns** (front-page-v3 step 2, live 2026-11-04; it ended the ~20 Nov read early, Bill's
  call, counts frozen on the Desktop): question, search and answer left, the live map right, nothing over it (no
  `.is-intro`, `data-map-inset` or `inert` any more). The example opens compact: `#ans-tiles` from `exampleFigures()` and
  `planesWalk().lead`, never typed; `#ans-more` opens the rest in place. The cities sit in `#city-menu` (`#chips` is still
  their holder; tests go through `pickCity`), and `#map-full` follows the city. The "New" pill goes with the consultation
  (PLANES-PILL markers, `build_planes_pages.py`). The map's box rule is `.mapwrap > svg`, never `.hero svg`: that one
  stretched a tick icon over half the page. No plane glides on the hero map (Bill: "isn't clear"; the mock's was dropped).
- **The answer after a search is summary first** (Bill's pick B, 2026-11-04: it ran to 495 words): the rows, the planes as tiles
  (`planesNodes`; a postcode under 1 a day from every airport gets the same three tiles, `noneKinds`: Bill's pick A, 2026-11-16; where the page's
  own nearest airport is one we do not count, `uncounted` names it first in the warning box, on the map's tile and in the report, from the
  nearest airport by ONE rule, `planesNearest()` in js/planes.mjs (every UK airport with routes, by runway strip, within 30 km; the map, the front page, the report, its PDF and the sample check all call it, `tests/planes-model.mjs` holds it: audit I-2, 2026-11-19, Wigan's map said Manchester where the report said Liverpool; the DISTRICT pages say it too, in a box under the heading, through `build_planes_pages.nearest_airport()`, its Python twin, held equal to it on ~3,600 points by `tests/test_build_planes_pages.py`: 12 pages, all Liverpool, Bill's yes 2026-11-19), and no headline then leads with the planes: Bill's pick C, 2026-11-17), one "Nearby" list (`factRow`), then folds holding what `planesNotes()`, `#ans-air`, `#ans-say` and `#ans-wrong`
  say, nothing deleted; a caveat that changes what a figure means stays on the row. A fold with nothing to say hides itself
  (`.ans-fold:has(> [hidden])`). The overhead drawing reads its angle from the file's `definition` (`overheadConeSvg`).
- **The answer's lower half is TILES** (Bill's pick A, 2026-11-10; mock-up claude.ai/artifact/WjbLCMob4cqNPxVKHmMT1H): presentation only.
  Each Nearby fact keeps its words; `nearbyFigure()` (js/home-engine.mjs) takes its big figure FROM THOSE WORDS, drawn by CSS from
  `data-fig` (`content: attr(data-fig) / ""`, so never read twice, never in a test's text). One column, figure left: the real
  sentences are long, so two columns left half rows empty, and `dense` splits seen from read order. The council line is a card with
  `.area-chip`s (NEVER `.chips`: the city switch's, absolutely placed); `#ans-link` is the one filled button; fold summaries carry
  `data-hint`; a border-drawn chevron (the arrow glyph fell back to "v"); the air fold's chart takes the page font via `--font-mono`.
  `tests/front-page.mjs` 7z, red on each fault.
- **The example's tiles carry a yardstick line** (Bill's pick A, 2026-11-13; claude.ai/artifact/TkXfH8Uu4e7JLp5dtoJWt1): the street report's
  card rule through ONE holder, `whoSide()` (js/street_report.mjs): DEFRA's own aircraft figure over/under the answer's WHO guideline (never an
  estimate's), the air guideline as context with no verdict, and how often the airport flew that way from the planes file's `sharePct`
  (`planesWalk().lead`). A narrow row of tiles shows the short forms by a container query on `.ans-tiles`, never the screen; every line,
  the skeleton's too, keeps two lines of room, THREE in a row of 330 px or less (audit M-4, 2026-11-20: a 390 px phone's row is 305 and its
  short forms took three), or the frame grows when the figures land; `tests/front-page.mjs` holds each line to the skeleton's at six widths.
  ONE colour per job (Bill's pick A, 2026-11-24, claude.ai/artifact/6YLLSd4tsN3WEtDsBytQBF): every line `--mid`, the one verdict
  (`.is-over`) `--dark` and bold behind an orange "!" drawn in CSS (alt text empty; its words still say "Over"), never orange-ink text.
- **The answer's folds are pictures and points, not paragraphs** (Bill, 2026-11-11: "still text heavy"; mock-up
  claude.ai/artifact/26UkCjWZSzhmQr28Loe2GK v2; planes fold 162 words to 92, air 97 to 75). Planes: `planesChart()` (js/planes.mjs,
  the air chart's twin, banded and coloured by the planes layer's index.json steps), the overhead rule beside `overheadConeSvg()`
  (its angle read from the sentence), then `rules.direction`, `counted` and `rules.postcodes` as points, each WORD FOR WORD from
  airports.json (never shortened: every surface says what How it works says), then ONE sources line: the flight tracks' credit
  (ODbL, beside the figures) and links to the method and `/how-it-works/#credits`. Air: the chart, a chip per instrument (where it
  stands: a kerb distance changes what it reads), `airNoteList()` as points (`airNotes()` joins the same list for the report and
  the map), the credit. The full map's planes tile draws the same chart, its fold the same rule and points. Held by
  `tests/front-page.mjs` (word budget 100, each sentence word for word, nothing past a 390 screen with every fold open),
  `tests/planes-model.mjs` (the chart, pure) and `tests/test_credits_list.py` (#credits carries each air file's attribution).
  **Breathe London's credit says "License": their required spelling** (scripts/fetch_breathe_london.py); never "correct" it.
- **The full map's search guide** (Bill's pick C2, 2026-11-11; claude.ai/artifact/Jkh6b9wkuwpXHaK17BycFu): on a first visit
  `.search-box.guide` runs one light round the search box (an SVG outline, pathLength 100, two laps, 4.6 s: under WCAG 2.2.2's
  5 s, so no pause control), then a still ring in the FOCUS orange (`--focus`, 3.84:1; the brand orange was 2.60:1 against the
  panel, under WCAG 1.4.11's 3:1: audit M-9, Bill's pick A, 2026-11-12); reduced motion shows the ring only. `endSearchGuide()` ends it at any
  answer (a search, a Try chip, a borough, a deep link) and remembers it (`flightmap_hint_seen`) only after a user activation
  (`navigator.userActivation.hasBeenActive`), so a visitor who arrived by a link still gets it next time. The dark first-run
  banner is GONE. Try chips are the registry's `tryExamples` (every city: phones at least 700 px tall show three in the card while the guide is on; shorter phones keep the hint,
  because the row covered the layer buttons at 320x568 and squeezed the map at 844x390; desktops all in the empty panel). **Every place a city's hint, not-found message and chips name must be found by the search**:
  `tests/search-guide.mjs` searches each (Bristol's "Bristol" and "Weston" and Teesside's "Stockton" found nothing until it did).
- **The full map's Analysis panel before a search** (Bill's pick A, 2026-11-11; claude.ai/artifact/8EFboJHqQ1FBvdd6K5pCCv v2): a UK
  city's says WHAT A SEARCH TELLS YOU, the answer card's four groups from `FIND_GROUPS` (ONE holder for the card's headings and
  these rows; each line true in every UK city, so planes only "where we count them"), then its Try chips; New York and the Bay
  Area keep their own sentence. `showEmptyState(city)` is the one builder (boot, a city switch at its start and after the
  outlines, closing a result on a phone, which restored London's boot-time copy in every city). The chips match the rows:
  rounded, a light edge, the sans. The disclaimer keeps every word, dark on the map's grey (it was white on black).
- **Never `text-transform: uppercase` on a unit** (2026-11-04): it turns the micro sign into a capital mu, so µg/m³ read MG/M³.
- **A grid that stacks to one column takes `minmax(0, 1fr)`, never a bare track** (audit M-10, 2026-11-28): a `nowrap` pill
  set the "Beyond one street" band's auto track, 348 px at 320 under WCAG 1.4.12 text spacing. `tests/front-page.mjs` 14
  applies WCAG's four spacing values at 320 and lets nothing pass the edge.
- **The front page counts its controls by name** (Bill, 2026-11-04, for the read that starts from the new page): `front-place-pick`,
  `front-fold-<which>`, `front-apart-play`, `front-apart-<layer>`, `front-full-map`, through `engaged()`, once per
  page view. Never a postcode or anything typed; `tests/front-page.mjs` holds the shape of every counted path.
- **The postcode box's suggestions are `js/place-box.mjs`** (Bill's pick B, 2026-11-04; a WAI-ARIA combobox, replacing a
  `<datalist>`), on `/` and `/api/`: places from what the page holds, so a place name is not sent while typing (Check still sends text no row matches). Only text shaped like the START of a postcode (`askable`) goes to
  postcodes.io while typing, after a pause, as privacy s2b says (Bill's yes, 2026-11-05), and the full map's box reads the same rule (`startsLikePostcode`, ONE holder; it sent any 2-8 letters and digits until audit M-6, 2026-11-10); nothing typed is stored or counted, and anything newer, Escape or leaving the box cancels what is on its way. `/api/`'s
  box is a `postcodeBox`: real choices or nothing, because at 320 wide a hint would sit in the way of Send (`tests/place-box.mjs`, `tests/api-demo.mjs`).
- **The front page arrives in place** (2026-11-04: phone layout shift 0.133 to 0.008): `.panel.is-loading` shows `.ans-skeleton`, the
  example's frame, until `endLoading()`; hidden tabs keep their room. Anything that fills in later keeps its place from the first
  frame. Held in `tests/front-page.mjs`, on a phone with the example held back. A DEEP LINK keeps the frame until its
  answer is drawn (`search(pc, { keepFrame: true })`; audit M-13, 2026-12-17: ending it first shifted a phone by 0.245).
  **Its head names every module it imports (`modulepreload`) and its three fonts, the fonts first; never a data file**
  (2026-11-24, Bill: "still takes a short while"): a throttled phone found the scripts in three rounds and asked for no data until
  0.93 s; with the hints the example filled 0.3 s sooner (1.44 to 1.14 s). Data preloads measured 0.4 s SLOWER (they starved d3);
  modules without the fonts made the fonts miss the first paint (layout shift 0.0245, over 0.02). `tests/test_load_hints.py`.
  The rest of the wait is the score Lambda's cold start (init 0.23 s + a first request 0.64 s; 6% of requests): a warm-up schedule
  needs EventBridge rights the deploy user lacks (`docs/lessons/front-page-and-site.md`).
- **The developers band's animation shows only what was answered** (Bill's pick C, 2026-11-04): `devAnswer()` builds the
  JSON and tiles from the response itself, and `writeAnswer()` rewrites the three samples to that answer's point, so the
  request on show is the one answered and no lookup is added. Once on arriving, about 4 s (under WCAG 2.2.2's five), never a
  loop; again on a language change or Replay; at rest and with reduced motion everything shows, and Play is offered: a press
  is a request, whatever the setting (Bill's PC has Windows animations off, which is why he saw none). A number, its card and the
  card's figure arrive in one frame, one figure at a time, and the request box never moves (held frame by frame in
  `tests/api-demo.mjs`, all three languages and at 390). The caret stays out of the text's flow, or a long URL re-wraps;
  typing keeps the whole text in the node, so Copy is never partial.
- **The developers band is /api/'s alone since 2026-12-10** (`js/dev-demo.mjs`; the front page's API tile shows the same shortened answer, `devAnswer().lines`). The two pages still share the postcode list's CSS:
  `tests/test_postcode_list_parity.py` holds it equal (a new `.pc-` rule goes in its `RULES`). `writeAnswer()` runs for every answer, always from the samples as written (a read-back whole degree, `-2`, also matches the API's host), `armDev()` binds once.
- **/api/'s "Try a request" asks only the open route** (`js/api-demo.mjs`, Bill's brief of 2026-11-04): postcodes.io, then `/v1/environment`, never `/v1/score` (it would spend the public demo key). Arriving asks only the API, at a held point (`EXAMPLE`): the privacy policy covers a search, not an unprompted lookup. A repeat press costs nothing, and any newer press aborts what is on its way, even one that only replays (the route is 5 a second site-wide). The route's 404 means only "no postcode near this point": a failed postcodes.io call is the Lambda's 503 (502 for an unreadable answer) since 2026-11-07 (`PostcodeLookupFailed`), so never word a 404 as a failure again. The band keeps its room from the first frame under `@media (scripting: enabled)`, `.no-answer` giving it back (shift held under 0.02 at five widths). Every
  outcome is said in words: a neighbour's answer, a figure missing, a quiet road's bound (`under 40 dB`, a reading and never "missing"), no point (the Isle of Man and the Channel Islands: 200 with a null latitude), unknown, no figures, failed. `tests/api-demo.mjs` reaches each from
  real answers in `tests/fixtures/api-demo-env.json`; a gap is always said as what WE hold, never what DEFRA maps: outside our city regions DEFRA may map the place, as the API's own notice says, and `aircraftQuietCoverage` cannot see every such place; a late reply never replaces a newer one; a press plays whatever the motion setting (a review queried it, Bill confirmed it 2026-11-05: do not raise it again); counted `api-demo-<way>`, never a postcode.
- **API Gateway's own errors carry CORS** (`Access-Control-Allow-Origin: '*'` on `DEFAULT_4XX`/`DEFAULT_5XX`, 2026-11-07, held by `backend/tests/test_security_headers.py`): until then a browser could not read them, so a throttled 429 was a rejected `fetch` (checked live 2026-11-05). `/api/` now says "busy" only for a 429 it can read; a rejected fetch is still `failed`, worded true whatever the cause.
- **About and How it works are on Stitch's layout** (2026-11-05, every word, link and section id kept; `tests/page-bands.mjs` measures them): About's speaker photo is the 16:9 hero, held from the top third so both the
  speaker and the screen stay; How it works opens on the short version, then the strip (a reversal of Bill's 26 Oct call, one move to undo); its worked example is open, a bar per score from `build_how_it_works.py bar()`.
  **"How it grew" is a grid from 1000 px** (`ol.grew.grid`; Bill's pick of Stitch's drafts, 2026-11-05, after the ten-card rail read too small: his talks among the steps as `li.talk` on the warm colour, reversing his 24 Oct "product steps only", the film kept in the timeline). The first map is a band, then nine cards in three rows, with CSS arrows in date order: along a row, and from a row's end back under it to the next. Each step links on from its own words, one link a step, no word added (`tests/page-bands.mjs` measures each arrow from step to step, and holds the links; a second link to `/prototype/` would pool two places under one count). Under 1000 px it runs down the page on the dashed line. A new step means the `nth-child` rules and `STORY`. **About's section links stay in view** (`nav.jump`, Bill's pick, 2026-11-05: "easier to navigate"): a child of `main`, or it cannot stick past its parent; one line, sideways in its own bar on a phone; `html`'s `scroll-padding-top` keeps a jump's heading and a Tab stop clear of it (WCAG 2.4.11); a window under 500 px tall leaves it at the top.
  **About's links** (Bill's pick E, 2026-11-06: six filled orange pills were "too bright"): a section link fills `--orange` only under a pointer, inside `@media (hover: hover)`, because a phone's hover stays on a link after the tap. Links in the text are `--orange-ink`, going dark on hover; plain orange text reads 2.4:1 here. The dark band's stay white: `--orange-ink` reads 3.5:1 there. `tests/page-bands.mjs` holds each, and every link at 4.5:1 on what is really behind it.
- **`tests/test_home_links.py` holds every link the front page makes and every link back to it** (Bill, 2026-11-04):
  each reaches a tracked file or a page the planes index lists, each fragment an id there (a fragment that misses opens
  the page at the top, with no error). Links to other sites are checked from the live page after a deploy, never there.
- **"Who it is for" is ONE band with "Beyond one street"** (Bill's pick A, 2026-11-23, claude.ai/artifact/R7xc6qxz6NGonqjUxsd943):
  `build_who_for.py` writes the five audiences as one row of links, the list keeping `id="who"` (/about/ links /#who); the
  "Buying or renting" card and its band are gone, as repeats of the hero's search and the Reports tile. Don't bring them back.
  **"Beyond one street" is three tiles that show the thing** (Bill's pick A of Stitch's layouts, 2026-12-10,
  claude.ai/artifact/TzJ5JaHmsAm5HwMCgoWwiN): `fitExample()` shades the council areas one real search fits, by Find areas' own rows
  and rule, so the tile and the tab cannot disagree; the report; the API's real answer. A tile with nothing to show gives its room back.
  The API's tile is picked out (Bill's pick C, 2026-12-10, claude.ai/artifact/27MhhoqecuWeaBpUEPLjy3): "For developers", an orange
  EDGE with a soft glow and 16 px more room above; never an orange button (the search keeps the only one). `tests/one-postcode.mjs`.
- **The front page opens on an example answer** (`#ans-example`, `search(pc, { example: true })`): never in the
  address, never engagement, silent on failure. Its point is HELD (`EXAMPLE`, `js/place-box.mjs`, one holder for `/` and `/api/`; Bill's yes, 2026-11-05), so
  arriving asks our API and postcodes.io nothing, and no `<link>` may open a connection to it either (a preconnect reaches it as surely as a request, and no request event shows it): privacy s2b covers a search, not a lookup nobody asked for. A page naming another example has no point, so no example, silently:
  `data-pc` and `EXAMPLE` move together (`tests/place-box.mjs`). `stubLiveApi` answers that lookup; scans wait for it. To hold the example back in a test, hold `/v1/environment`: holding postcodes.io now holds nothing.
  **A search sent before `load()` has drawn the map is HELD** (`booted`/`early` by the submit handler, 2026-11-08): `search()` reads what `load()` fetches, and an early postcode said "Could not reach the data". `load()` runs the latest early search after a deep link's, in place of the example; the example gives way BEFORE it takes a search number or clears anything (`example && acted`). To test it, hold `/data/borough-extra.json` and prove the map undrawn when the search is sent (`tests/front-page.mjs` 1z).
- **"Describe what you want" (Find areas) is read IN THE BROWSER** (`js/find-words.mjs`, 2026-11-02, Bill: "without
  imposing on privacy concerns"): fixed rules, no server, no model, nothing typed sent, stored or counted (front-page.mjs
  checks no request or address carries the words). It only sets Find areas' own controls and says what it read and
  what it did not; never a figure of its own. The postcode box's place list comes from the page's rows (`js/place-box.mjs`).

### Gates and verification
- **Run preflight before every commit**: `sh scripts/preflight.sh` (== `npm run preflight`). Read the EXIT
  CODE; never pipe it (`| tail` is always 0). `INCONCLUSIVE` and `PASS (INCOMPLETE ...)` are not PASS.
  Change what blocks in `scripts/preflight.sh`, not in the skill. Every run writes `.preflight/last.log` (and
  `last.exit`, `last.ms`) and points Bill's progress panel at it where `~/.claude/progress` exists (2026-11-08): no
  need to write `job.json` by hand. Never edit `preflight.sh` in a clone while a run is going: sh reads it as it runs.
  **A run stopped before its verdict is no run** (Claude Code stops background commands when memory is low): its log is
  void, however many stages passed. Read free memory BEFORE starting; if one is stopped, end its orphans, free some memory
  and run it again whole, never in parts (broken twice on 2026-12-23; `docs/lessons/quality-gates.md`).
- **Count `check` / `advise` / `net_check` call sites in `scripts/preflight.sh`**; never trust a count in prose.
- **A keyed request spends its key's quota on ANY route, open ones too.** `tests/stub-live-api.mjs` answers
  `/v1/score` and sends every other API request on WITHOUT the demo key (2026-10-31: ~13 keyed `/v1/regions` calls per
  preflight had been most of the public demo key's October use; `docs/lessons/quality-gates.md`).
- **`tests/e2e/` reads the LIVE site** (`playwright.config.js` baseURL): an e2e assertion must hold before AND after
  the deploy it waits for; a check of an undeployed change goes in a local test (2026-11-11: the map heading's
  name reddened preflight; `docs/lessons/quality-gates.md`).
- **Prove every new gate red on the defect itself** before trusting it green. Assert SETS, not counts.
- **A server a test starts names `127.0.0.1`** (audit I-2, 2026-12-26): `listen(PORT, cb)` answers every device on the network with
  the whole folder. `tests/test_local_servers.py` reads every one. The page's address says `127.0.0.1` too, never `localhost`.
- **What a dated file shows is tested from inside its window** (`tests/sensor-file.mjs`, audit M-1, 2026-12-26): never "expect
  nothing once it is old", which is green and tests nothing. A control a test cannot find is a FAIL, never skipped (M-20).
- **A test server on `listen(0)` skips Chromium's unsafe ports** (2026-11-30): this PC's Windows hands out ephemeral ports
  from 1024 (`netsh int ipv4 show dynamicport tcp`), so preflight went red on 1720 (`net::ERR_UNSAFE_PORT`); both
  `listen(0)` scripts ask again while the port is on the list. A new one copies that loop, or takes a fixed port.
- **A test switches city with `toCity()`** (`tests/to-city.mjs`, 2026-12-31), never by returning `switchCity()`'s promise from
  `page.evaluate`: the browser now and then loses that reply, and Playwright calls it "Execution context was destroyed, most
  likely because of a navigation". Before believing that sentence, read `DEBUG=pw:protocol` (`docs/lessons/quality-gates.md`).
  A test that must press the control uses `pressCity()` (same file): the menu or the chips, whichever is drawn.
- **A test needing a package CI lacks imports it INSIDE the test, behind a skip that names it, and the package goes pinned
  into ci.yml's pip line** (fonttools + brotli for `test_fonts_licence.py`, 2026-11-28).
- **A test reads gitignored data (`data/planes/`, `data/adsb/`, `data/caa/` ...) only behind a skip that names it, never at
  import**: a missing file stops pytest's collection of the WHOLE root suite on GitHub, where CI ran none of its 1,886 root
  tests from 26 to 27 Nov (`test_planes_open_data.py`, the third such outage). Prove a CI fix in a fresh clone
  (`git clone --depth 1 file://...`), and read a red `gh run list` at session start: it can mean nothing ran.
- **A boto3 retry count is `total_max_attempts`** (audit M-12, 2026-11-27): botocore reads `max_attempts: N` as N RETRIES,
  and standard mode retries a TIMED-OUT call after a backoff wait (up to 1 s, then 2 s), so `InnerClientBudgetTests`
  counts both, over every Config a module builds; it had passed sign-up at 24 s where it could take 54. Never retry a call
  that may already have been done (CreateApiKey, SendEmail): give it its own one-try Config (`docs/lessons/architecture.md`).
- **The App Store text is read by the wording gate** (`store_texts()`, 2026-11-26: the iOS listing and Apple's review notes,
  which no gate read). Adding a file to a gate is not holding it: the old listing PASSED every existing rule, so it got its
  own (the description says THE coverage sentence; no "any/every UK postcode"; "liveability" British everywhere).
- **Measure the DOM, not the flag that should change it**; poll for the state you want, never one already true;
  reach edge states on purpose (a state reached by chance is not gated).
- **A Playwright look is a user gesture** (`waitForSelector`, `evaluate`, `waitForFunction`: measured 2026-11-14): a test of
  what a page does WITHOUT activation must not touch it first; let the page say when (a console line from an init script).
- **Verify deploys from the ORIGIN, never from exit codes**: `sh scripts/check_deploy_drift.sh`,
  `tests/area-page-freshness.mjs`, `scripts/check_score_sanity.py`, `tests/site-api-parity.mjs`.
- **When a capability lands, exercise it the way a caller would** (postcode scoring "worked" for two days
  without being reachable).
- **When you delete a feature, grep for its NAME**, not just its function.

### Windows, shell and tools
- **`export MSYS_NO_PATHCONV=1`** before any AWS command with a `/`-leading argument (CloudFront invalidation
  paths, `/aws/lambda/*`), or Git Bash rewrites it to a Windows path. It ALSO stops `/tmp/...` reaching Windows
  programs translated (`curl.exe -o /tmp/x` writes `C:\tmp\x`): a script that hands temp paths to curl or python
  must `unset MSYS_NO_PATHCONV`, as `check_deploy_drift.sh` now does (2026-10-31: a false "0 of 25" after a deploy).
- **No user folder in a tracked file**: write `%USERPROFILE%` (prose, cmd), `~` (Git Bash, unquoted) or
  `$env:USERPROFILE` (PowerShell); `tests/test_no_user_paths.py` catches any name (audit M-5, 2026-10-23).
- **`make` is not on PATH**: `python scripts/make.py <target>` runs any Makefile target (`--dry-run` to see it).
- The AWS CLI emits CRLF; strip `\r` before comparing its output.
- The Bash tool's cwd persists between calls, env vars do not: keep `source .env` + build + deploy in ONE call.
- `Start-Process`: pass a script PATH (an `-lc '<cmd>'` string runs only its first word), and prepend
  `C:\Program Files\Git\usr\bin` to `$env:PATH` for `sh` runbooks. Run long loads detached with `python -u`.
- adsb scripts that open the ARCHIVES (`adsb_fetch.py`, `adsb_extract.py`) run under
  `~/tools/python-3.13.15/python.exe -I` (untrusted input); `adsb_fetch.py --workers 3` while the PC is
  in use. Stopping it is always safe (an extract is written whole or not at all). Readers of our OWN extracts
  (`adsb_movements.py`, `adsb_overflights.py`) run under the system Python: they need tzdata, numpy and pyproj.
- **The big data folders are backed up, encrypted, to Amazon S3** (Bill, 2026-12-31): `data/adsb`, `data/fema` and
  `data/census`, by `%USERPROFILE%\s3-backup\` (its README says how), on Sundays at 21:30 once its first restore test has
  passed. After a big data download, or when Bill says "back up", run it by hand in the background: `powershell -NoProfile
  -ExecutionPolicy Bypass -File "$env:USERPROFILE\s3-backup\backup.ps1"`; never two at once, so look for the last run's
  "backup OK" in `backup.log` first. A new data folder is not in it until it is added to `sources` in `config.json`.
  Never open its `*.secret` files, and never write the bucket's name in this public repo.
- **The plane counter's field level follows the day's METAR QNH** (`adsb_movements.FieldLevel`, 2026-10-24): cache
  every month you count with `python scripts/fetch_metar.py <first> <last>` FIRST; an uncached month silently falls
  back to the aircraft alone and reads stormy mornings low. **IEM's end date is EXCLUSIVE**: `request_end()` asks through
  the 1st of the month after (until 2026-11-18 the LAST month of every request lost its last day: 46 months refetched, the
  old ones in `data/metar-set-aside-2026-11-18/`; 30 Sep 2026's planes counts are owed a recount at the next roll; the 7 US
  stations' 21 short months only on 2026-11-19, audit I-6, `data/metar-set-aside-2026-11-19/`). A finished month counts as
  cached only if its file reaches the month's last day (`due()`, `reaches_month_end()`): a month fetched while it ran, or
  short for any reason, is fetched again by a plain run (October 2026 had held 24 days). `data/us-runway-use.json` and the NYC yardsticks are
  built from this counter: rebuilding them now re-derives published US inputs, so do it as a reviewed change.
- **The overflight cone stands on the ground under the aircraft** (OS Terrain 50, 2026-10-26): run
  `python -I scripts/build_ground_grid.py` before counting (a missing grid refuses, never sea level); the 7,000 ft
  ceiling stays above SEA level. Day files name their ground, and averaging refuses a mix: recount into a NEW folder.
- Look up D3, AWS SDK and SAM APIs with **context7** before using unfamiliar ones; use **security-guidance**
  on Lambda / API Gateway edits and **frontend-design** on UI changes in `index.html`.

## Build and deploy (detail: `docs/lessons/deploy.md`)

- **Prefer make targets**: `fonts-deploy`, `data-deploy`, `web-deploy` (index.html -> `map/index.html`,
  privacy, pricing, changes, terms, `api/`, `how-it-works/` (+ its `img/`), `about/`, `js/`), `home-deploy` (front page, `/reports/`), `pwa-deploy`,
  `demo-deploy`, `prototype-deploy`, `meta-deploy`, `area-deploy`, `open-data-deploy`, `bay-area-deploy`,
  `news-deploy` (the issues' pages, `no-cache`, HTML only; refuses unless `build_news_pages.py --check` passes),
  plus standalone `talks-deploy` and `deeplinks-deploy` (refuses placeholders), and `planes-pages-deploy` (after
  `planes-deploy`, before `meta-deploy`; refuses unless `build_planes_pages.py --check --strict` passes), and
  `planes-layer-deploy` (the full map's planes pictures: after `planes-deploy`, BEFORE the `web-deploy` that ships a
  map reading them; refuses unless `build_planes_layer.py --check --strict` passes), and `planes-hours-deploy` (the hour
  of a viewing: after `planes-deploy`, then `open-data-deploy`, as the download offers the hours too), and `streets-deploy` (the full
  map's street pictures, ~13,000 files; BEFORE the `web-deploy` too; refuses unless `build_streets.py --check --strict` passes).
- **`web-deploy-all` order is load-bearing**: fonts, then data, then web, then home, then pwa. Data before the
  page; web before home; fonts before `sw.js`.
- Pages go to `<name>/index.html` keys (the CloudFront function rewrites extensionless paths).
  `borough-extra.json` and `index.html` must ship `--cache-control "no-cache"`.
- **SAM deploys go through a reviewed changeset** (a blind `sam deploy` is refused): in ONE invocation,
  `set -a && source .env && set +a && cd backend && rm -rf .aws-sam && AWS_PROFILE=flightmap sam build &&
  AWS_PROFILE=flightmap sam deploy --no-execute-changeset --parameter-overrides EpcBearerToken="$EPC_BEARER_TOKEN"`,
  then `describe-change-set` and read it, then `execute-change-set`, wait, verify from the origin.
- **CloudFront configuration publishes are Bill's** (the classifier refuses them): hand over `!` commands.
- Backend before frontend whenever the site computes the new methodology locally.
- `.env` (from `.env.example`): `EPC_BEARER_TOKEN`, fastlane `ASC_*` vars, `FASTLANE_SKIP_DOCS=1`. Rotate the EPC
  token with `sh scripts/rotate_epc_token.sh`.

## AWS resources (detail: `docs/lessons/aws-and-loaders.md`)

- **API Gateway**: `https://2gjfdzg20c.execute-api.eu-west-2.amazonaws.com/prod/` (use this for checks:
  `api.skyscore.co.uk` does NOT resolve, its Cloudflare CNAME was never added)
- **CloudFront**: `https://d1oe4ftwutjpf.cloudfront.net`, distribution `EGSSPJKLFL33M`; site `underflight.app`
- **S3 bucket**: `london-flight-map-frontend` (eu-west-2)
- **DynamoDB** (PAY_PER_REQUEST, eu-west-2): `london-flight-map-favourites`, `-signups`, `-signup-pending`,
  `-noise-raster`, `-postcodes` (NSPL Nov 2026 edition). Verify a load with `get-item`, never `ItemCount`.
- **IAM**: `flightmap-dev`, `FlightMapDeployPolicy`; probe with `scripts/check_aws_permissions.py` (a
  permission is a timestamp, not a property). **SAM stack**: `london-flight-map`. **Region**: eu-west-2.

## Architecture (detail: `docs/lessons/architecture.md`)

- **Frontend**: single `index.html` (the full map, vanilla JS + D3, ~14k lines: measure, don't quote), the
  front page `home/index.html` + `js/home-engine.mjs`, B2B pages `api/`, `pricing.html`, `privacy.html`,
  `terms.html`, `changes.html`, `score-demo/` (Swagger, `openapi.yaml`), 102 generated `area/` pages,
  `bay-area/`, `open-data/`, and `news/` (the news issues as pages, generated, unlisted unless public).
- **Backend**: `backend/template.yaml` (SAM), 9 Lambdas in `backend/lambdas/<name>/app.py` (`news`, the monthly sender, has no route: OPERATIONS s3.11): `score`
  (`/v1/score` + batch, key-gated; `/v1/regions`, `/v1/changes`, `/v1/environment`, `/badge` open),
  `chat` (retrieval-only; `verify_answer()` discards unsupported numbers: never "simplify" it), `signup`,
  `favourites`, `epc`, `sold_prices`, `transport`, `nhs`. Handlers are `lambda_handler(event, context)` with
  CORS + HSTS + nosniff headers (`backend/tests/test_security_headers.py`). Dormant Bedrock Lambdas and
  `live_flights` live in git history only.
- **Every unauthenticated route carries its own throttle** (`backend/tests/test_route_throttles.py`).
- **A score 404 names its KIND in the request line, never the place** (2026-11-30): every one goes through `_not_found()`
  with one of `NOT_FOUND_REASONS`; `log_request()` adds `reason` for a 404 only; the note is cleared per request. A new 404
  path without a kind fails `backend/tests/test_request_log.py`; widening the line widens privacy s2d in the same deploy.
  /api/'s "Got a 404?" fold (Bill's pick A, 2026-12-01) explains them: each row's `data-kinds` and quoted message are
  read against the Lambda by `tests/test_why_404.py`, so a new kind or a reworded message needs its row in the same change.
  **A failed postcodes.io call is never a 404** (audit M-7, 2026-12-04): the forward lookup raises `PostcodeLookupFailed`
  as the reverse one does (a reset or a body cut short included), the score route answers 503 (`Retry-After: 10`) or 502,
  the badge "Unavailable" for a minute; only postcodes.io's own 404 is a miss.
- **Extension** (`extension/`): unlisted MV3 demo on Rightmove, reads `/v1/environment`.
- **Native**: Capacitor wrap in `mobile/`; iOS built by Codemagic (`codemagic.yaml`), Android locally. iOS
  v1.0.21 live (App Store ID `6768118116`); the Underflight release (layout D, Capacitor 7.6.9) is on master, named
  1.0.22 in the notes until build 22 failed (2026-12-24), so it takes the next build's number; its submission is Bill's;
  Android pending.
- **Prototype** "Underflight Radar": `prototype/index.html`, standalone Three.js.

## Git

- **Do NOT add Co-Authored-By lines to commits** (this user rule overrides any harness attribution default).
- Stage specific files, never `git add -A` / `.`; British English everywhere; messages say why.
- `data/*` is gitignored and un-ignored file by file: a new data file needs its `!data/...` line.
