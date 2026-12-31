# Architecture

> Moved verbatim from `CLAUDE.md` on 2026-10-17 to keep the session-start file small.
> Extension, DEFRA raster tier, mobile strip, map fit, frontend/backend, Lambdas, prototype, PWA and native.
> Statements are dated as written; re-measure a number before relying on it, and when a
> rule here changes, update the one-line rule in `CLAUDE.md` too.

<!-- CLAUDE.md lines 1604-1750 (2026-10-16) -->
## Architecture

- **Browser extension** (`extension/`, added 2026-08-06): unlisted MV3 demo showing `/v1/environment`, `/epc`, `/sold-prices` and `/nhs` data on Rightmove listings. **`LONDON_BOUNDS` is DELETED (2026-08-23) and the panel's coverage caveat is read from the response.** It was a rectangle deciding whether to show a caveat, and it was wrong twice over. It existed to caveat the TRANSPORT section - "TfL only knows about London" - which was removed from the extension on 2026-08-06, so it outlived its reason by seventeen days and was quietly repurposed to noise coverage without the geography being re-asked. And **a bounding box is not containment, fifth instance**: verified live, Watford `WD17 2RA` and Dartford `DA1 1DR` sit INSIDE the box while `/v1/environment` answers "outside every city Sky Score covers", so the caveat was hidden exactly where it was true; `M3 4EN` sits outside the box and is a covered city with its own geometry since 2026-08-21, so it was shown exactly where it was false. Watford also returns a **measured** `roadNoiseLdenDb` of 55.2 while the suppressed caveat claimed road figures "may be absent". `coverageCaveat()` now reads `aircraftQuietBasis`, which is the only place the answer exists. **The e2e was asserting the defect** - it checked that Manchester received a "coverage is strongest in London" caveat - which is the fourth instance in this repo of a passing test reading as evidence. The prose match `coverageCaveat()` depends on is **guarded, not noted**: the e2e asks the live endpoint for a known-uncovered coordinate and asserts the phrase is still there, so wording drift reds rather than silently returning null forever. **`aircraftQuietCoverage` EXISTS since 2026-09-18** (`measured` / `city` / `outside`, set in the Lambda branch that writes the sentence, declared as `AIRCRAFT_QUIET_COVERAGE`, held to the prose by `AircraftQuietCoverageTests`); `isOutsideCoverage()` in panel.js reads the field and falls back to the phrase ONLY when the field is absent, because the service worker caches bodies for six hours - test the field for `typeof === 'string'`, never truthiness. The e2e now asserts the CLASSIFICATION and prints which leg answered. (Transport was dropped 2026-08-06 — Rightmove already prints nearest stations with distances, so the section duplicated the page it sat on. This line said `/transport` for a day after it was removed.) **Not for publication** — see `extension/README.md` for the ship gates. **Panel UI reworked 2026-08-07, extended 2026-08-08**: each measurement carries a scale bar positioned against its WHO guideline (domain is 0 to twice the guideline, because the observed-London-range alternative would be a number invented at the point of drawing it), explanatory prose collapses into one disclosure, and the DEFRA vintage is a `2021` tag on the two rows it applies to rather than a paragraph under rows it does not. **EPC and Sold nearby now lead with a chart and fold their rows into `<details>`**; the panel collapses to its header on a header click. The EPC chart is **seven discrete band columns, deliberately not a `scaleBar`** — `cert.rating` looks plottable but is synthesised from `BAND_MIDPOINT` in the Lambda (MHCLG dropped the numeric rating), so every C returns exactly 75. The sold chart marks the **asking price**, which `extract.js` now READS but still never transmits, and only on a positive `RES_BUY`/`BUY` signal — on a letting Rightmove's `price` is a monthly figure and would plot as an extraordinary bargain. **Gotcha: `display: flex` on a `<summary>` removes the `::marker` box in Chrome**, so `list-style: revert` cannot restore the disclosure triangle; the panel draws its own. **Sales and lettings get the same section ORDER and different CONTENT** (2026-08-08): on a letting Sold nearby is replaced by **Typical rent** (ONS borough average, `extension/data/london-rents.json`, rebuild with `scripts/build_london_rents.py`) and EPC gains a MEES line. Promoting EPC to the top on lettings was tried and **reverted** — moving sections between listing types reads as inconsistency, not judgement. The rent figure is **deliberately not a chart**: it is a borough-wide average and the sold-price grammar would claim a comparable. The dataset is **bundled and served by the service worker**, never `web_accessible_resources` (which exposes it to every host page), so it needed **no Lambda change and no deploy**. Extraction is a five-strategy cascade and is deliberately site-agnostic; the only Rightmove-specific part is `fromRightmovePageModel()`, which unpacks `window.__PAGE_MODEL` (a JSON *string* holding a *flattened* array where `{"latitude":160}` is an **index**, not a value). `run_at` is `document_end`, **not** `document_idle` — the page model is transient and React hydration removes it, so idle arrives after the data is gone. `tests/fixtures/rightmove-real-sw5.html` is a real saved listing and is the only fixture that can contradict its author; 33 green checks once coexisted with an extension that had never worked on a real page.
- **The DEFRA raster tier reaches EIGHT MORE CITIES as of 2026-08-12, and the scope was MEASURED not assumed.** Twelve per-airport coverages are on disk; **seven** are loaded. `heathrow`/`londoncity` are excluded because London's region export covers London *better* (35,352 postcodes vs their 17,330) — loading them would replace good coverage with less. `gatwick`/`luton`/`stansted` are excluded because all 3,704 of their readings land outside `LAD_TO_BOROUGH` (Surrey, Beds, Essex), which `/v1/score` cannot resolve to a city. The seven carry **7,339 postcodes = 0.6–3.9% of each city**: these are contour strips, not city rectangles. Run `scripts/probe_aircraft_raster_coverage.py` before believing any coverage claim here, and `scripts/load_aircraft_rasters.sh` to load + deploy (it waits for the air-quality loader, then gates the deploy on the load succeeding).
  - **It corrects a mean 2.224 score points** against the geometry tier, signed **-2.104** — geometry reads these postcodes LOUDER than DEFRA measured. **London already got a correction of the same size (2.070) from its own raster**, so before this the product ranked London postcodes measured one way against eight cities' measured another. That inconsistency, not accuracy, is the argument.
  - **CAVEAT THAT MUST TRAVEL WITH THOSE NUMBERS: Round 4 maps 2021, a COVID year DEFRA itself calls atypical.** Some share of the -2.1 is real traffic reduction, not estimator error. See [[project-lcy-airport-weighting]]; never apply an estimated correction for it.
  - **The two nodata sentinels have OPPOSITE SIGNS.** London's region export declares `+3.4e38`; every per-airport coverage declares `-3.4e38`. The loader's `raw > 1e30 or raw == nodata` survives only via the equality branch. The Lambda's read guard called itself "a range, not a value" while implementing a FLOOR only, so `+3.4e38` passed and scored `0.0` — maximally loud. A ceiling (`_RASTER_MAX_PLAUSIBLE_DB = 120.0`) was added 2026-08-12 and proven to fire both ways.
  - **The client dataset is split by SOURCE, not by city**: `aircraft-quiet-london.json` (region export) and `aircraft-quiet-regions.json` (per-airport, 98 KB). Both merge into one flat `AIRCRAFT_QUIET` map because postcodes are globally unique. **Ship order is LOAD THEN DEPLOY** — loading flips `/v1/score` while the site keeps its status-quo geometry; deploying first would flip the surface users actually look at onto readings the API cannot reproduce.
- **DEFRA raster quarantine LIFTED 2026-08-06.** `RASTER_TIER_QUARANTINED = False`. The blocker was that `index.html` computed quiet from geometry while `/v1/score` would answer from the raster, diverging on the ~9% of London DEFRA measures. Closed by `data/aircraft-quiet-london.json` (35,352 postcodes, 461 KB), which ships the **computed quiet score, not decibels**, so neither side reimplements the ramp. **Regenerate with `python scripts/build_aircraft_quiet_dataset.py` (and `--regions`) whenever `lden_db_to_quiet` changes** - the file embeds a `ramp` FINGERPRINT derived from the Lambda's own function (audit M25, 2026-09-14: it used to embed `methodologyVersion`, held at `'3.6'` against a Lambda at `'5.0'`, which was the WRONG key - that version moves for reasons that never touch the ramp, so "matching" it would have refused 42,773 measured postcodes on every unrelated bump), the page refuses a mismatch, and `tests/test_aircraft_quiet_dataset.py` reds the build when either shipped file or `AIRCRAFT_QUIET_RAMP_FINGERPRINT` in `index.html` disagrees with the Lambda. The builder no longer mirrors the ramp; it imports it. Deploying the file without the Lambda, or vice versa, recreates the divergence.
- **Mobile city switcher is a horizontal SCROLL STRIP** (≤900px), added 2026-08-11. With nine cities the chip row was 453px wide against a 375px viewport and `position: absolute` with only `left` set, so it sized to content and the map container clipped it: **3 of 8 UK cities untappable at 320px**, 2 at 375/390. `right: 60px` bounds the row and clears the map-controls column; `flex: 0 0 auto` makes chips scroll rather than squash; the active chip is scrolled into view on render. **The edge fade is load-bearing** — `data-scroll` is measured and set to `right`/`left`/`both`, because this app already retired one scroll strip (the layer toggles, see the comment by `.layers-trigger`) for the exact reason that a strip with no affordance reads as absent. **The sheet boots at PEEK on every mobile width (2026-08-23), and the note that used to sit here had the history backwards.** It read: *"the sheet still opens over the map on phones ≤640px and that is deliberate; it carries an Apple Guideline 4.0 rejection scar"* - which reads as though Apple required the auto-open. **Apple rejected build 19 FOR the sheet hiding the map** (Guideline 4.0, Design, 2026-05-18, iPad Air 11" M3). The same-day fix moved the auto-open threshold from ≤900px to ≤640px, giving iPad portrait its map back and leaving phones with exactly the behaviour the reviewer had objected to. **The line was drawn where the rejection stopped, not where the reasoning did** - Apple only tested an iPad. Measured before the change: **12% of the viewport was map at 320, 375, 390 and 414**, against iPad portrait's 71%, and the city chips and the legend were both entirely below the fold at boot. Peek gives 61-75%. Nothing is lost: the peek height is 220px, sized in the CSS so **the search box is reachable without tapping the handle**, and `revealSheetIfMobile()` still auto-opens the moment a result lands - the discoverability argument that chose auto-open is about a RESULT being missed, and at boot there is no result. **Native is unaffected either way**: `.is-native .app > .sidebar` sets `transform: none !important`, so `.sheet-open` has no visual effect there.

**The map FITS its box since 2026-08-24 (`fd2558b`), and the fit is a RATIO, not a constant.** The projection scale in `CITY_DATA` is fitted by `fit_city_projection.py` to the DESKTOP map box; the mobile path pushed it through `w < 600 ? scale * 0.625 : scale`, written out in THREE places. Measured before the fix: **every city drew part of its geography outside the SVG box on every phone** - London 40.9% off-screen at 320x568 with Heathrow 140px past the left edge - and LANDSCAPE failed in the other axis (28.4% clipped top/bottom at 844x390, because `w < 600` is false there). **No gate could see it**: a borough is not a control, so `responsive.mjs`'s four questions all pass while the map is unreadable; `city-switch` counts outlines, right whether or not visible. 53 of 90 city/viewport combinations were failing, all gates green. Now: `fittedScale()` (one holder) scales by `min(w/1040, h/746, 1)` - the reference is the box holding the largest geography ANY city draws (Tyne and Wear is the tallest, NOT London), so desktop is unchanged at factor 1.0 and each city keeps its own framing. `mapCentreY()` centres the map in the band the nav and sheet leave uncovered, and clips to it (`--map-band-top/bottom`) because a city's AIRPORTS are outside its boundary - LTN/STN otherwise paint into the chip strip. **`tests/map-fit.mjs` is blocking in preflight** (9 viewports including landscape, both directions proven red; a 12th city taller than Tyne and Wear goes red there first). **THE PHONE LAYOUT HAS ITS OWN BAND SINCE 2026-10-16 (audit I-4):** in the tabbed layout the sidebar OVERLAYS the map with the search card on top, so `mapCentreY`'s sheet branch never applied and the north of every city sat under the card in landscape (London 12 of 33, Bay Area 32 of 50). `overlayBand()` measures the clear band below the card (and the phone footer, when the band below it is still 100 px+), `fitHeight()` fits the map to it, and the clip is set. map-fit now asks what lies at EVERY AREA'S CENTRE at phone sizes (`elementFromPoint`) and measures fill against the APPLIED clip; proven red on the old layout. **Wide-but-short screens take the phone layout since the same night (audit I-5)**: `PHONE_LAYOUT = '(max-width: 900px), (max-height: 500px)'` in index.html is the one condition, and every phone/desktop @media rule states it (`tests/test_phone_layout_query.py`); never test `innerWidth` against 900 again. Same commit: the sheet peek's six derived literals became ONE `--sheet-peek` holder capped `min(220px, 42dvh)` - a landscape phone matched the iPad `min-width: 640px` override and gave 67% of a 390px-tall screen to the sheet; the layers popover applies at `max-height: 500px` too, because **three separate mobile rules keyed on WIDTH while the failing dimension was HEIGHT**. Also fixed there: legend `<summary>`/`<em>` dark-on-dark on the phone panel (inherit-by-default + the inline style moved to CSS - the I7 mechanism again), `trackEvent` scoped inside an IIFE so the notify form had NEVER sent a request (ESLint's no-undef had said so all along), an unguarded `localStorage.getItem` in `init()` blanking the app when site data is blocked (all storage via `readFlag`/`writeFlag` now), the postcode panel printing unrounded `scoresRaw`, the badge preview missing from `img-src`, and **`sw.js` serving `/data/` cache-first** - Cache Storage ignores the load-bearing `no-cache` header, so `borough-extra.json` was pinned forever; `/data/` is network-first since v1.0.34. **And `/preview/`, `/open-data/` and `/score-demo/openapi.yaml` since v1.0.36 (2026-10-03)**: the same trap was about to catch the new front page's engine and the open-data CSV it reads on the first preview deploy, and **`tests/test_sw_no_cache_prefixes.py` now DERIVES the list from the Makefile** - every key uploaded `--cache-control "no-cache"` must be network-first or untouched in the worker - which found `openapi.yaml` cache-first on its first run, as a new gate here always does. A `no-cache` upload under the cache-first default is a file pinned for the life of the worker; the Makefile is the holder of which files those are.

**Three more collisions were invisible until the map became the landing surface**, all measured with `elementFromPoint` rather than eyeballed:
- **(History: the first-run banner was REMOVED 2026-11-11 for the search guide on the search box itself; see CLAUDE.md.)**
- **`.first-hint` covered the title, the country tabs and the top zoom button** at every phone size. It sat at `top: 24px` while the whole band y 8-148 is chrome (map-controls y 8-148, title y 36-59, tabs y 70-94, chips y 96-140). Now `top: 156px` on mobile.
- **(Since 2026-12-31 a computer's footer is one line with the rest under More, and its chips are a menu: `quality-gates.md` "The map cleared". The two notes below still hold for how the three keep clear of each other.)**
- **`.site-footer`, `.map-legend` and `.layer-toggles` are all bottom-anchored in `#map-container` at `z-index: 10`**, and the footer stands 34-72px tall depending on how its links wrap - so it ran through both. At 901x800 it drew "AREAS PRIVACY" across the LABELS toggle, which was genuinely unclickable. **`--footer-inset` is MEASURED by `updateFooterInset()`**, because a constant is right at one width and wrong at every other. The 901-1366 band needs it too: a plain `bottom: 28px` there silently reinstated the collision, and that block's own comment claimed the footer inset existed "to clear the layer-toggle band", which measurement disproved.
- **The legend's `max-height` must clear the NAVIGATION, not just the viewport.** A cap of `100dvh - 248px` fitted the screen and still grew up through the country tabs and the first two city chips. It is `calc(100dvh - 232px - 156px)` - its own bottom offset, plus the bottom of the nav band.
- **Frontend**: Single `index.html` (**14,390 lines / 926 KB, measured 2026-09-08** - this said "~8,200 lines as of 2026-07-24" for six weeks, understating it by 43%, which matters because the figure is the one people use to judge whether a change belongs in this file at all; **measure it, do not quote this number**), vanilla JS, D3.js maps, all UI logic inline. **`d3.v7.min.js` sits at the FOOT of `<body>`, immediately above the inline script, with a `rel=preload` in `<head>` (moved 2026-08-23).** In `<head>` it blocked the parser, so 280 KB had to land before a pixel of shell painted: measured on emulated 3G, **First Contentful Paint 3592 ms -> 1124 ms**, with time-to-map 8614 -> 8698 ms, inside run-to-run noise. **`defer` is the obvious fix and is WRONG here** - deferred scripts run after the parser, therefore after the inline script, so every top-level `d3` reference in ~8,400 lines would break. Moving the tag changes execution order not at all. The preload's `as`/`integrity` must match the tag or the browser silently fetches it TWICE with everything still working, so `tests/smoke-local.mjs` counts the requests and asserts exactly one (proven red with `as="fetch"`). **The mobile bottom-nav redesign is gated on `.is-tabbed`, NOT `.is-native`, since 2026-08-26.** The redesign (`#mobile-nav` + `.app[data-mview]` 3-tab views via `setMobileView()`, map-as-background) is set UNCONDITIONALLY on native - so the App Store build is byte-identical - and on the WEB only behind **`?tabbed=1` at <=900px**, deployed and live. **The website still serves the classic bottom-sheet layout by default** (`.sheet-handle` + `setSheetState()`), and `tests/native-sim-render.mjs` + `tests/live-mobile-verify.mjs` both assert that; **making tabs the web default means INVERTING those two gates deliberately**, not deleting them. Why it stopped being native-only: `MOBILE_REDESIGN_PLAN.md` v3 gated it because the redesign "never shipped to either store" - and iOS 1.0.21 carrying it went live on 1 June, so the condition expired. Measured live at 375x667: map **34.6% -> 78.7%**, visible controls **18 -> 14**. **`applyTabbedLayout()` must run on RESIZE, not only at parse time** - it originally ran once, so opening at desktop width and narrowing (DevTools device mode, a phone rotating) left the class unset and the flag looked broken. A width-gated class evaluated once is load-time-gated. Desktop (≥901px) keeps the two-column grid regardless. See `MOBILE_REDESIGN_PLAN.md` (v3 section).
- **Backend**: `backend/template.yaml`, SAM/CloudFormation defining the 8 active Lambdas + API Gateway + DynamoDB. (Was 7 until 2026-08-06, when `chat` was restored to the template as a retrieval-only function; count the `AWS::Serverless::Function` blocks rather than trusting any prose, here or elsewhere.)
- **B2B funnel pages** (deployed alongside `index.html`): `/api/` landing (`api/index.html`), `/pricing` (`pricing.html`, added 2026-07-23; **redesigned light and grouped by buyer on 2026-10-06**: councils (area study from £750, the 90-day £2,500 pilot, annual licence ON REQUEST), platforms (Free / pilot / £499 Professional / Enterprise on request), and a link to `/reports/#prices` for firms' reports, which are never repeated here), `/privacy` (`privacy.html`). **A price shown in two places carries one `data-price` key**; `tests/front-page.mjs` 16b reds if a key reads two ways across `/pricing`, `/reports/` and `/api/`. **Never put a licence figure on a public page or in this public repo** - the floor is verbal and lives in Bill's notes. **S3 key gotcha:** the `sky-score-rewrite-index` CloudFront function rewrites extensionless paths to `<path>/index.html`, so privacy/pricing MUST be uploaded to `privacy/index.html` and `pricing/index.html` keys (`make web-deploy` does this correctly since 2026-07-23; a flat `privacy` key is a dead object).
- **Active Lambdas** (in `backend/lambdas/<name>/app.py`):
  - **`/v1/environment` DERIVES ITS CITY (2026-08-21).** It called
    `calc_postcode_quiet(lat, lon, 'london', ...)` — the city as a string
    literal — for every UK coordinate from the day it shipped. Measured:
    **M22 5RX, 1.2 km from Manchester Airport, published 10.0** (top of scale,
    "no aircraft noise") against Manchester's own **2.0**. Over 6,000 sampled
    NSPL postcodes the fix moved 4.9%, and **291 of 291 moved LOUDER, none
    quieter** — because every term in `calc_postcode_quiet` is distance-gated, a
    geometry lacking your airport is structurally incapable of over-reporting.
    **`derive_city()` is now the ONE holder** of LAD→city, shared with
    `resolve_query`; do not inline a second copy. Outside the 13 cities (**68%
    of live UK postcodes**) it takes the loudest of all UK geometries, which is
    safe only because `/v1/score` 404s those postcodes and a maximum cannot
    under-report. **`reverse_geocode` returns a dict now, not a string.**
    Related gotcha: postcodes.io reverse lookup defaults to a **100 m radius**,
    so a coordinate over a runway or field returns `result: null` — that is what
    defeated the first attempt to reproduce this.
  - **Road Lden is a RANGE, both ends (2026-08-21).** `road_lden_from_row` was a
    floor alone while its mirror `lden_from_row`, eleven lines above and reading
    the same row, gained a ceiling on 2026-08-12. **The two GeoTIFF nodata
    sentinels have opposite signs**, so a floor catches `-3.4e38` and publishes
    `+3.4e38` as `roadNoiseLdenDb` — proven at HEAD, not theorised. Dead
    `_lookup_road_lden` (62 lines, third copy of the floor, zero call sites
    since `4e90cc0`) and its orphaned LRU are deleted.
  - **The per-postcode road tier was LONDON-ONLY until 2026-09-10, and a DEFRA
    zero is a reading.** `roadLdenDb` had been loaded from the London mosaic
    alone - SW11 served 69.1 dB while M2 4NG served `None` with "not measured,
    or still being loaded" - although all eleven city mosaics had been on disk
    since August. Nothing recorded it as open; it surfaced from asking
    `/v1/environment` at a new postcode after the NSPL roll. **Measured before
    loading** (`scripts/probe_road_raster_coverage.py`, the road sibling of the
    aircraft probe): 100% of live postcodes in every English city inside their
    mosaic and surveyed, 549,336 readings. And **2.0% of them are DEFRA zeros**
    (11,281; 0.7% London to 5.4% Leicester) - ground DEFRA SURVEYED and found
    under its lowest mapped band, **40.00 dB in every mosaic, measured** - which
    `load_defra_raster.py` dropped with the sentinels (`raw < LDEN_MIN`), so a
    surveyed-QUIET postcode got no row and told its reader the noise had not been
    measured. Audit I3 (the borough share, fixed 2026-09-01) one tier down;
    small, and directional, which is the bad kind of small. **Road mode now
    writes the zero as a BOUND under its own attribute, `roadLdenBelowDb`**, after
    asserting the open raster bottoms out at 40.00, and the Lambda publishes it
    as **`roadNoiseBelowDb`** - never as a decibel figure, because nobody
    measured 40 dB there, they measured "less than" - with a notice that says
    *quiet, not missing*. The extension renders it as `< 40 dB Lden`. **The
    runbook is `scripts/load_road_rasters.sh`**, `--live-only`: `/v1/score`
    never reads `roadLdenDb` and `/v1/environment` reaches a postcode only by
    reverse geocode, which returns live ones, so the 61% of the scan that is
    terminated postcodes would be writes nothing can read. (WRONG, found by the
    4 Dec 2026 audit: `/v1/score` REPORTS `roadLdenDb` and the air figures in its
    context, and `?includeTerminated=true` reached those rows. See "A terminated
    postcode gets no postcode-level readings" at the end.) **The aircraft runbook
    must NOT copy that flag** - `/v1/score` reads `ldenDb` off a terminated
    postcode. Guarded by `tests/test_load_defra_raster.py` (the loader's first
    tests, proven red on a 45 dB floor), `RoadSurveyedQuietTests` (the Lambda,
    through `handle_environment`), and **`tests/extension-panel-render.mjs`**
    (blocking `extension panel per env state`): it loads `panel.js` into a
    blank Chromium page with its boot call stripped and renders
    `renderEnvironment()` from each documented shape - bound, reading, both,
    neither - because the extension e2e drives real listings against the LIVE
    endpoint, neither fixture sits on a surveyed-quiet postcode, a listing
    there cannot be manufactured, and the fetch runs in the service worker
    behind a six-hour cache that `page.route()` never reaches. Proven red on
    the pre-change panel (6 of 12).
  - `score`, B2B scoring engine. API-key gated on `/v1/score` and `/v1/score/batch`. **`/v1/regions` and `/v1/changes` are NOT gated** - both answer 200 with no key, re-verified live 2026-08-27. This line claimed otherwise for months, and `template.yaml` and the `handle_regions` docstring were corrected on 2026-08-21 while THIS one was not, so the falsehood survived in the file sessions actually read. Whether they SHOULD be gated is open (audit I1); the deployment is the authority, not this sentence. **`/v1/environment?lat=&lon=` is UNAUTHENTICATED** (added 2026-08-06): it reverse-geocodes a coordinate and returns MEASUREMENTS only (aircraft/road Lden, NO2, PM2.5, each with its WHO guideline) - no weights, no persona, no composite score, because the browser extension is a public artefact and cannot hold a key. Throttled 5 RPS.
  - `chat`, **retrieval-only** assistant (`POST /v1/chat`, API-key gated), restored 2026-08-06 from `6bad8ce`. The model never supplies data: context comes from invoking `ScoreFunction` DIRECTLY, and `verify_answer()` DISCARDS any reply containing a number absent from the retrieved payload. That control fired in production on the third live question - a 2030 price forecast the prompt had forbidden. Do NOT "simplify" it to a free-form call.
  - `signup`, self-service API-key issuance
  - `favourites`, DynamoDB CRUD with `X-Device-Token` auth
  - `epc`, MHCLG EPC certificate proxy (bearer-token auth via `EPC_BEARER_TOKEN`)
  - `sold_prices`, HM Land Registry Price Paid Data proxy
  - `transport`, TfL Open Data station + line-status
  - `nhs`, nearby GPs, pharmacies and hospitals from OSM: a BUNDLED snapshot (`nhs/healthcare.json`, built by
    `scripts/fetch_healthcare.py`) for every UK area we score, each box derived from its `*-boroughs.json` plus 3 km
    (London only 2026-08-06 to 2026-10-27; Manchester's centre fell back to links 147 times in October waiting on
    live Overpass from AWS's shared IPs). Live Overpass only outside every box. A new UK city needs a re-fetch:
    `test_the_bundle_holds_every_uk_area_we_score` reds until it has one. An area answering under `MIN_NAMED`
    is refused (an Overpass "200, zero elements" would read as "no healthcare nearby").
- **Dormant Lambdas** (NOT in `template.yaml`):
  - `multi_agent`, `analyze_image`, `analyze_document`, `report` — all Bedrock Nova Pro/Lite. Code + template entries live in git history only; re-introduction means restoring both from history and redeploying, then unhiding the UI block. **`chat` left this list on 2026-08-06** and is active again — but as a *retrieval-only* function, not the free-form Bedrock one that was parked here. Its dead log group (`ChatFunction-wzeXuMdafiCz`) still exists alongside the live one (`ChatFunction-LuxoNSLxJMva`); see `DRAFT_security_retention_passage.md` §1.
- **Removed**: `live_flights` (OpenSky proxy) — terminated in May 2026 pending OpenSky's required written licensing agreement for operational use. Lambda code lives in git (last working commit: `a214ba0`); restore + add OpenSky params back to template + flip the prototype's `liveLicensed` flag to revive.

## Prototype (Sky Score Radar)

- **Location**: `prototype/index.html`, standalone HTML, no dependencies on main app
- **Live URL**: `https://d1oe4ftwutjpf.cloudfront.net/prototype/index.html`
- **Stack**: Three.js (CDN), CSS2DRenderer for labels, UnrealBloomPass for bloom
- **Features**: 3D wireframe terrain, day/night cycle (real GMT/BST), noise contour rings, borough boundaries, corridor heatmap/timelapse, simulated flight tracks (live OpenSky data removed pending licensing — see Active Lambdas note above)
- **Controls**: `R` Reset, `1-3` Camera presets, `P` Screenshot, `N` Time-lapse, `C` Contours, `B` Boroughs, `V` Corridor view (Daily/Weekly/Monthly), `T` Timelapse replay, `H` Heatmap toggle
- **Mobile**: Fully responsive, touch button bar replaces keyboard shortcuts, collapsible panels via ☰ menu, breakpoints at 768px and 480px. OrbitControls supports pinch/drag natively.
- **Analytics**: GoatCounter (same `cubitt33` tracker as main site), prototype visits appear as `/prototype/index.html`
- **Naming**: Use "Sky Score Radar" for the prototype, "Sky Score" for the main app
- **Deploy**: `AWS_PROFILE=flightmap aws s3 cp prototype/index.html s3://london-flight-map-frontend/prototype/index.html --content-type "text/html" --region eu-west-2`

## PWA + Native (Capacitor + Codemagic)

Sky Score has three install paths from the same `index.html`:

1. **Web** — anyone visits skyscore.co.uk, no install
2. **PWA** — Install prompt in Chrome/Edge/Android; iOS Safari uses Share → Add to Home Screen. Manifest at `/manifest.webmanifest`, service worker at `/sw.js`.
3. **Native iOS / Android** — Capacitor wrap at `mobile/`, distributed via App Store + Play Store. **Split build pipeline** mirroring the Noor pattern:
   - **iOS**: built by Codemagic in cloud Mac (no local Mac available)
   - **Android**: built locally via Android Studio + gradle on Windows (Codemagic Android workflow not used; cloud Linux time was overhead since gradle runs fine on Windows)

The same `index.html` runs in all three contexts. Native-only features (the share sheet) feature-detect via `window.Capacitor.isNativePlatform()` — invisible on web/PWA. "Score where I am" was one until 2026-12-07; it now runs everywhere through `setupLocateMe()`: the Capacitor plugin in the app, `navigator.geolocation` on the web, shown only once it can answer.

```
mobile/
  capacitor.config.ts       # appId uk.co.skyscore.app, light theme
  package.json              # isolated; @capacitor/* + plugins
  scripts/copy-web.mjs      # assembles mobile/www/ from parent
  assets/                   # icon source SVGs (logo, foreground, background, splash)
  CODEMAGIC_SETUP.md        # iOS-only: ASC API key + dashboard config
  ANDROID_BUILD.md          # local Android Studio + gradle workflow
  STORE_LISTINGS.md         # paste-ready App Store + Play Store copy
  APPLE_REVIEW_NOTES.md     # Section 4.2 review notes for App Store
  PRIVACY_POLICY.md         # GDPR-compliant draft for /privacy
  RELEASE_CHECKLIST.md      # 9-step pre-release runbook (dual-path)
  DEEP_LINKING.md           # iOS Universal Links + Android App Links setup

codemagic.yaml              # repo root; ios-workflow only
```

**Update cadence:** web changes (CSS, JS, copy) deploy to CloudFront immediately. Native binaries need a build + store review (~2-3 days Apple, ~1 day Google). Plan binary releases every 2–4 weeks at most — more often than that isn't worth the review-cycle cost.

**Local dev:**
```bash
cd mobile
npm install                  # one-off
npm run sync                 # rebuilds mobile/www/, syncs Capacitor
npx cap open android         # Android Studio (for the actual Android build)
```

iOS native project is regenerated by Codemagic's `ios-workflow` on each cloud build — `npx cap add ios` runs in the cloud Mac, not locally. Android native project lives at `mobile/android/` and is built locally per `mobile/ANDROID_BUILD.md`.

**Apple Section 4.2:** the "Score where I am" button using native GPS was the App Store "Minimum Functionality" defence; since 2026-12-07 the website has a browser version too, so the review notes claim only the phone's own location service, the splash and the status bar (`docs/lessons/submissions-and-store.md`). Verbatim review-notes copy lives in `mobile/APPLE_REVIEW_NOTES.md`.

## Lambda call budgets: botocore counts retries, and waits (audit M-12, 2026-11-27)

`InnerClientBudgetTests` (backend/tests/test_handlers.py, since the 13 Sep audit's I14) holds each Lambda's worst case,
every call hanging to its connect and read timeouts, under its Timeout, so the 503 branches can run before Lambda kills
the function (a kill is a raw 502 with no CORS headers: the page cannot read it, and sign-up never gives back a send it
counted). It read `retries['max_attempts']` as the total attempts. botocore reads `max_attempts: N` as N RETRIES and
stores `total_max_attempts = N + 1` (botocore/args.py); standard mode retries a timed-out call (ReadTimeoutError is an
HTTPClientError, ConnectTimeoutError a ConnectionError) after waiting rand(0, 1) x min(2 ** (n - 1), 20) s before retry n
(botocore/retries/standard.py). So the test passed sign-up at 24 s, chat at 20 and saved places at 10 where they could
take 54, 42 and 33, each against 28. Found while fixing M-2, where `max_attempts: 1` was meant as "never retry SES".

The fix, Bill's pick "per service": the test counts attempts and waits as botocore does (held to
`ClientArgsCreator._compute_retry_max_attempts` itself) over EVERY Config a module builds. Sign-up has two since: DynamoDB
(0.5 + 1 s, one retry: its calls answer in milliseconds and are safe to repeat) and one try for API Gateway and SES
(1 + 3 s), because a CreateApiKey or SendEmail that timed out may already have been done, and a retry makes a second
key or a second email. Chat's model call keeps its 8 s read with no retry; saved places one retry on a 4 s read. Where a
path's calls are not a fixed number (the unsubscribe's Scan pages and delete batches), it asks the request's clock first
(`_has_room`, stamped in `handler()` from the context), leaving room for the call that must still follow.

## A terminated postcode gets no postcode-level readings (audit I-2, 2026-12-04)

Both air reloads ran `--live-only`, on the reasoning above that terminated rows are writes nothing can read. They were
not: `/v1/score?includeTerminated=true` (and batch with the flag) scores a terminated postcode, and `build_environment()`
put its row's air figures in the response. Those rows still held the FIRST load's maps, DEFRA's 2022 PCM, while the source
line and the provenance period said "CMAQ-Urban, annual mean 2025". Live rows: TW9 1AR (terminated 2018) NO2 16.17 and
TW9 1AN (1995) 16.65, beside live TW9 3PZ's 14.85. ROADMAP had called them "unreachable by any endpoint". The fix is in
the Lambda, not the loaders: `calc_score(point_readings=False)` leaves `build_environment()` out for a terminated
postcode, and `TERMINATED_NOTE` joins `coverage.notices`, which survives `?include=`. The score itself does not change
(those readings are reported, never scored). Checked live on BR1 1HB (terminated: no readings, the notice) against
BR1 1AA (live: readings), both 6.5. Reloading the terminated rows instead would have meant writing ~61% more rows every
roll, for postcodes nobody lives at.

## A failed postcodes.io call is never a 404 (audit M-7, 2026-12-04)

The reverse lookup got `PostcodeLookupFailed` on 7 Nov, but the FORWARD lookup (`_fetch_postcode`) still turned a timeout,
a 429, a 5xx or an unreadable body into `None`, which the score route answers as 404 "Postcode not recognised", and since
30 Nov logs as `postcode-unknown`: an outage filed as the caller's mistake. Now both lookups raise it: only postcodes.io's
own 404 is a miss; 429, 5xx, `OSError` and `http.client.HTTPException` (a reset, a body cut short) are 503; any other code
and a body that is not JSON or not UTF-8 are 502. The score route sends `Retry-After: 10` with a 503, as the environment
route does; the badge says "Unavailable" and is cached for one minute, not five; a failure is never cached; a batch item
fails alone. Before the code review, a reset connection or a cut-short body was an unhandled 500 on BOTH lookups.
`ScoreLookupFailureTests` uses `ZX9 9XZ` for its miss because `ZZ99 9ZZ` sits in the module's cache from another test.

## No fetchable tag text in an inline script (2026-12-15)

Seen first on 14 Dec in the app's bundle and the notch check: "on some loads" the page asked for the literal
`/${BADGE_BASE}?postcode=${pc}`, a 404. Nothing in the map builds that URL: the text appears only inside working template
strings (`embedSnippet`, the badge preview), `copy-web.mjs` copies index.html byte for byte, `sw.js` never reads HTML and
nothing fetches or re-parses a page. Five probes found nothing, nor did the 14 Dec notch script re-run on a fresh bundle.
A SOAK of 40 loads (the notch run's path and five iPhone profiles) caught it on 2, both at page load, CDP initiator
`parser` at lines 4174 and 5029, column 87: the `>` closing `embedSnippet`'s tag (index.html 12564), counted from where
the reader BEGAN, which puts the starts at lines 7535 and 8390, the two lines holding the 7th and 10th 64 KiB boundary of
the file. So Chromium's preload scanner sometimes starts at a network read boundary INSIDE the map's ~1 MB inline script,
reads the JavaScript from there as markup, and fetches the first tag that names a URL. The website's Chrome visitors send
the same stray 404 on /map/. The iPhone app runs WebKit, whose scanner was not measured.
Proof without chance (a one-off script, described here): the script's raw text served as HTML from its first
byte and every 16 KiB after, scripts refused by CSP, every request recorded. Master: the stray URL from 41 of 66 starts,
and NOTHING else, so the two tags the test lists are the whole set (the preview's never fires: `loading="lazy"` images are
not preloaded). With the fix: no request from any start. The badge preview's tag and the embed code a site owner copies
read back from the page after a search are identical on master and the fix, with no page errors.
The rule: a tag that names a URL (`img`, `link`, `script`, `iframe`, `source`, `video`, `audio`, `embed`, `object`,
`input`, `use`, `image`, `track` with `src`/`href`/`srcset`/`poster`/`data`) never appears as raw text in an inline
script, comments included (the scanner reads them too): write its `<` as `\x3c` inside the string, the same text at
runtime. `tests/test_inline_script_tags.py` reads every inline script of every tracked page (red on master on 12563 and
16069 only, of 207 pages). A bare `<a href>` is not a fetch and stays as it is.
