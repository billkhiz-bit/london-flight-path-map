# The front page and the site around it

> Moved verbatim from `CLAUDE.md` on 2026-10-17 to keep the session-start file small.
> / vs /map/, the street report, pricing, top bar, New York on the front page, altitude, distances, favicon, count.mjs, Find areas, focus rings, grid references.
> Statements are dated as written; re-measure a number before relying on it, and when a
> rule here changes, update the one-line rule in `CLAUDE.md` too.

<!-- CLAUDE.md lines 1213-1451 (2026-10-16) -->
> ## THE FRONT DOOR MOVED ON 2026-10-06: `/` is the front page, the map is `/map/`
>
> **DEPLOYED 2026-10-06 (`41c0852`, master level) and verified from the origin**: drift 31 pages / 34 data / 103 area, every precached asset present; a browser on the LIVE site at 1440 and 390 found / the front page, /map/ the map with its API base, /reports/street/ making TW9 3PZ's report from the live API, /preview/ forwarding, no page errors or failed requests; manifest start_url /map/, worker v1.0.37; live e2e 33 of 33 (10 before the deploy); live phone layout PASS; site == /v1/score on 6 postcodes; responsive live 115 combinations across 17 pages clean.
>
> Bill's ruling, the same day, all four recommended options: the installed app
> opens the MAP (`manifest.webmanifest` `start_url: "/map/"`), reports are free
> and self-serve for your own home with firms asking by email, launch now and
> rename later, and the API / pricing / open-data pages (and all 103 area pages)
> carry the front page's site bar and footer links.
>
> - **The map's SOURCE is still `index.html`** - a dozen scripts write generated
>   blocks into it by that name - and `web-deploy` uploads it to `map/index.html`.
>   The front page's source is `home/index.html`, uploaded to the root key by
>   `home-deploy`. **web-deploy before home-deploy.**
> - **Locally, `/` is still the map**: the 18 gates that run their own static
>   server serve the repo path for path and were left alone. `tests/front-page.mjs`
>   is the exception: it routes every URL through the Makefile's upload lines
>   (`make.py --dry-run`), so it sees `/`, `/map/` and `/reports/` as the site
>   does and names any file no target uploads. Live gates (e2e, `responsive`
>   live half via a per-page `live:` slug, `site-api-parity`,
>   `live-mobile-verify`) were repointed at `/map/`.
> - **`sw.js` v1.0.37 precaches `/map/` BEST-EFFORT, outside the atomic
>   `SHELL_ASSETS`**, and an offline navigation falls back to `/map/` then
>   `/index.html`. The first version put `/map/` IN `SHELL_ASSETS`, and since
>   `cache.addAll()` is atomic the worker stopped installing wherever `/map/` is
>   a 404 - the native app (whose root IS the map) and every local gate (the repo
>   has no `map/`): preflight's offline and PWA gates went red with
>   `state=timeout-waiting` / `swRegistered: false`. `/` and `/index.html` stay
>   in the atomic list (the map there, the front page on the web).
> - **`index.html` loaded `js/api-base.js` by a RELATIVE path.** At `/map/` that
>   is `/map/js/api-base.js`, so every API call would have had no base. Absolute
>   now, and `tests/front-page.mjs` asserts it.
> - Area pages link "Open <borough> on the Sky Score map" to `/map/?city=...`;
>   the front page reads the same `?city=`/`?borough=`/`?postcode=`, so an old
>   `/?city=` link still lands on something sensible (the council area's card).
> - **The street report is ONE module, `js/street_report.mjs`**, shared by the
>   browser page (`/reports/street/`, `js/street_report_page.mjs`) and the PDF
>   script (`scripts/address_noise_report.mjs`, whose HTML was proven
>   byte-identical before and after the move on three postcodes). It holds the
>   DEFRA band colours and London's picture box as MIRRORS of index.html, held by
>   `tests/test_street_report_mirrors.py` (blocking, proven red) and by the PDF
>   script on every run; the front page's engine imports them instead of keeping
>   a third copy. A postcode with `aircraftQuietCoverage: 'outside'` gets no
>   report and no estimate tile: the endpoint's 10.0 there is from nothing nearby.
> - **The free report is ON SCREEN ONLY** (Bill, 2026-10-06, after asking whether firms
>   could pose as residents): no print button, and printing - a browser's "Save as PDF" -
>   prints a firms note instead, from the page AND from inside the report's frame (the
>   frame rule is injected by `js/street_report_page.mjs`; `tests/front-page.mjs` reads
>   the frame's own computed style, because hiding the page's result box hides the frame
>   too and a visibility check passed with the rule removed). The free copy carries "Free
>   copy for personal use, not for use with clients". The PDF is the paid product for
>   firms (`scripts/address_noise_report.mjs`, which never gets those additions, so it
>   stays byte-identical to the module). **It REFLOWS on a phone since 2026-10-12 (audit I-6, WCAG 1.4.10; Bill
>   chose "reflow it")**: below A4 width the frame is fluid, and under 600 px the free copy's injected CSS gives two
>   tiles a row, one column and 11 pt type; the routes table becomes a list whose cells carry `data-label` read from
>   the table's own `th` cells (never retyped); the map alone keeps 720 px in its own `.map-scroll`, opened on the
>   pin and a tab stop only while it scrolls. The free copy's "Prepared" date is the page's UTC `made` (M-6), never
>   the local clock. `tests/front-page.mjs` checks 390 and 320 px: the FRAME must fit the screen (the old page
>   scrolled inside `.sheet-wrap`, so "the page does not scroll" passed it) and the QR still decodes.
> - **EVERY PRICE LIVES ON `/pricing`** (Bill, 2026-10-06: "one pricing page, in the top bar").
>   The report tiers moved there as `#reports`; `/reports/` states no figure (the gate fails on
>   any `£` digit there) and every old `/reports/#prices` link points at `/pricing#reports`. A price
>   shown twice (the pilot on both ladders, the API tiers on `/api/`) carries one `data-price` key.
> - **The free copy is protected, never by the shared module** (Bill: "people can screenshot and
>   maybe edit it"): `js/street_report_page.mjs` adds a watermark, a REFERENCE (8 chars of a SHA-256
>   over the postcode, the day it was made, the AIRAC cycle and the seven figures the copy states), a
>   check link + QR code, and the terms line. The check stores NOTHING: `?postcode=&made=&ref=`
>   re-makes the report from today's data and recomputes with the copy's date; a mismatch says the
>   figures moved OR the copy was changed, because it cannot tell which. The QR is vendored
>   qrcode-generator 2.0.4 (MIT) and `tests/front-page.mjs` DECODES it with OpenCV. The frame REFITS
>   as its body resizes: measured once, it was cut off when the web fonts arrived.
> - **The top bar marks the current page with an UNDERLINE, never a fill**, and Full map is an
>   OUTLINED button: an orange block beside a grey box read as two selected tabs. The underline is
>   `#d35a12` (3.61:1); the brand orange is 2.44:1, under WCAG 1.4.11's 3:1 for a state cue.
>   **Hover underlines too (thinner, dark), never fills** (Bill, same day); gated in 16c on
>   every bar. The generated pages put the brand INSIDE the site nav, so a check picking "the
>   first link" there reads the brand: exclude `.site-brand`.
> - **NEW YORK IS A FRONT-PAGE CITY since 2026-10-06** (Bill: "show on the main screen instead
>   of going to the full map"): a chip, not a link out. Outlines `data/nyc-boroughs.json`, routes
>   the FAA's `data/us-flight-procedures.json` (JFK, LGA, EWR, TEB - until v5.6 the full map drew New
>   York's HAND-DRAWN corridors), and `scripts/build_nyc_front.py` writes `data/us-nyc.json` (one
>   row per borough FROM `resolve_query`, in the open-data CSV's row shape, so the card is
>   unchanged) plus `data/aircraft-noise-nyc-laeq.png` (US DOT 2022, via
>   `build_bay_area_page.build_noise`). `--check` is BLOCKING ("New York front page == engine").
>   The open-data CSV still EXCLUDES New York, deliberately. The card prints dollars, "Borough
>   of", and a note that the figures are curated (NYPD CompStat, borough medians) and NOT
>   comparable with the UK's. A card fact shows only when the row HAS its column, so UK cards
>   keep one price in pounds. Not yet: New York ZIP search on the front page (it says the ZIPs
>   are on the full map). **New York's lines are `data/us-nyc-routes.json` since 2026-10-07**: the Bay Area's
>   derivation (`bay.routes()` / `bay.arrival_routes()` now take an airport list) run for JFK, LGA, EWR and TEB by
>   `build_nyc_front.py`, whose blocking `--check` holds the file; arrivals included. Both US cities share
>   `state.usRoutes`, so `loadNyc()` MUST replace it: left out, New York drew the Bay Area's 16/36/35 lines
>   (proven red in `tests/front-page.mjs`). The footer credits the UK AIP (NATS) and carries the FAA's "as is" line.
> - **THE PLANE ALTITUDE IS THE GLIDE PATH'S, ON EVERY SURFACE (2026-10-07, website audit A1).** The full map's "Plane altitude" was a hand
>   ladder by distance to the airport ("4,000-6,000 ft" at TW9 3PZ) while the front page and street report said about 1,800 ft.
>   It now lazy-loads `js/flight_geometry.mjs` + `data/flight-procedures.json` (`ensureFlightGeometry`, like the stations) and
>   gives a height only under a final approach via `finalOverhead()`, the ONE rule the front page imports too. **New York
>   too since the same evening**: `planeAltitude(city, lat, lon)` reads the AIP's record for a UK city and the FAA's
>   (`data/us-flight-procedures.json`, 227 KB, loaded only for a non-UK search) otherwise; the JFK/EWR/LGA ladder is
>   deleted (Woodhaven 11421 "About 1,200 ft (JFK 13L final approach)"; Chelsea 10001 "Not under a final approach").
>   A published approach is not a busy one (JFK 13L's straight-in ILS is rarely flown), and the row never says how often. Gate: `tests/uk-city-panel.mjs` (a physics bound). Any local test server that serves the
>   map must map `.mjs` to a JavaScript type, or the import fails there while the site is fine.
>   **A result is analysed BEFORE the search-time data is awaited** (the pin must not wait), so both result paths call
>   `planeAltitude()` again after the await: a deep link (/map/?postcode=) never focuses the search box, never preloads, and
>   printed N/A until that refresh (found retaking the LGM screenshot). The gate drives a deep link in a fresh page too.
> - **THE FULL MAP'S DISTANCES ARE THE FRONT PAGE'S (2026-10-08)**: for TW3 1ES the panel said "Heathrow 6.3 km,
>   within 0.6 km of a flight path" (the airport's reference point; the nearest corridor POINT, 1 km apart) where the
>   front page said 4.9 km and 0.3 km from the 27L centreline. `shownDistances()` (beside `planeAltitude()`) now gives
>   the panel routesNear()'s runway-strip distance and the distance to the drawn SEGMENTS, through
>   `js/flight_geometry.mjs`, recomputed after the geometry await on both result paths. **Only the words moved**: the
>   noise estimate still reads `airportDists`/`minPathScaled`, which mirror the Lambda. Same day: the first-run hint
>   now goes on ANY result (`hideFirstHint()` in `triggerSearch()` and `updateSidebar()`; a deep link and a borough
>   click left it over the answer), and a city with no flight path says so instead of "Infinity km". Gate: four
>   checks in `tests/uk-city-panel.mjs`, all proven red on the old map.
> - **EVERY PAGE CARRIES THE FAVICON (2026-10-08)**: `/favicon.ico` (16/32/48), `/icons/favicon.svg` (a SIMPLIFIED
>   mark: the app icon's rings vanish at 16 px) and `/icons/apple-touch-icon.png` (180, the full app icon on solid
>   ground, because iOS fills alpha with black), all rendered by `scripts/build_favicons.mjs` (no `--check`: Chromium
>   rasters are not byte-stable). Before it, three pages drew a ✈ emoji and 122 drew nothing. Both page generators
>   write the three links; `tests/test_favicons.py` reds on a page without exactly one of each in `<head>`, an old
>   icon, a generator that drops one, a touch icon with alpha, or an icons upload of one type. A page with a strict
>   CSP needs `img-src 'self'` or Firefox blocks the icon (404 and the two `/preview/` forwards gained it).
> - **WE COUNT WITH OUR OWN `js/count.mjs`, NOT GOATCOUNTER'S SCRIPT (2026-10-11, audit 2026-10-09 I-1).** Its
>   `count.v5.js` (pinned with SRI on 7 Oct) sent `q: location.search` with every hit, a literal inside `get_data()`
>   that no setting reaches, so a postcode in a page's address reached GoatCounter against privacy s2c. The module
>   sends GoatCounter's documented `/count` endpoint the path (the canonical's, never a query), the title AS SERVED
>   (the full map writes the postcode into `document.title`), the referrer WITHOUT its query (a same-origin move keeps
>   it), screen size, an event flag, and on a page view the `utm_source`/`utm_medium`/`utm_campaign` tags ALONE
>   (`CAMPAIGN_KEYS`: OUTREACH_DRAFTS' UTM convention files outreach visits by them; the first deploy sent none and
>   broke it for an evening; never widen it to "everything but postcode", since `ref` is the free report's
>   reference); it keeps `window.goatcounter.count(vars)`, so no event caller changed, and
>   skips localhost, frames and the `#toggle-goatcounter` opt-out. One tag on eleven pages and in
>   `build_bay_area_page.py`: `<script type="module" src="/js/count.mjs"></script>`, held by
>   `tests/test_analytics_first_party.py` (no `gc.zgo.at` anywhere, policies allow it), and `tests/front-page.mjs` 8a
>   reads what the real module would send from a postcode address. Never go back to GoatCounter's script.
> - **"FIND AREAS" IS CONDITIONS ON PUBLISHED FACTS, NEVER PERSONA RANKING (built 2026-10-14, reviewed and
>   committed 2026-10-15, DEPLOYED 2026-10-15 `86ecd1b` on Bill's "make it live if it's accurate", verified live).**
>   Accuracy was checked two ways before release: an independent recompute (Python, the CSV and the written-out
>   thresholds only) matched the page on six combinations, names and order, locally and then LIVE; and
>   every sentence was read against its builder, which found three untrue ones, fixed in the release: the shares are
>   over POSTCODES, never "addresses" (the council card said it too); the council aircraft band is estimated from
>   distance to the airport and its routes scaled by its DEFRA map (`build_aircraft_bands.py`), NOT from the AIP's
>   flight routes (that is the postcode answer); the flood figure is rivers and sea only. A second tab in the front page's panel (`#tab-find`, real WAI-ARIA tabs)
>   filters the open-data CSV by region, a HARD budget, and avoid/want conditions whose cuts (`FIT_CUTS` in
>   `js/home-engine.mjs`) are the map's own band cuts; matches are shaded on the map. Persona reweighting was
>   measured and rejected first (it moves levels, not order). `tests/test_fit_conditions_mirror.py` holds the cuts
>   to `build_borough_bands.py` AND asserts the list and the map make the SAME call for every area (the CSV is
>   rounded, bands are cut unrounded: Bradford's road share prints 50.0, on the cut). The 15 Oct review fixed five
>   defects, each with a check in `tests/front-page.mjs` 18d/18e proven red: focus fell to `<body>` after a list
>   rebuild (`focusAfterCard()`, never into the hidden `#pc`), a shared `?borough=...#find` link lost its card
>   (`keepCard`), a city chip synced the list BEFORE `show()` had moved the map, so New York left a UK list beside it
>   (now `show(key).then(syncFindWhere)` and the note says the map is elsewhere), plus two superseded-`show()` races.
> - **"AVOID AIRCRAFT NOISE" NEEDS NO ROUTE ACROSS THE AREA (2026-10-16, audit I-3, Bill's "go ahead").** The lowest
>   band alone offered Bexley, under London City's runway 27 final approach. `data/area-route-crossings.json` is the
>   page's own `routesAcross()` count per council area, written by `node scripts/build_area_route_crossings.mjs`
>   (it drives the front page in a browser via the exported `routeCrossingsByCity()`; blocking `--check`, and a new
>   AIRAC cycle reds it). A region the map does not draw (Cardiff, Nottingham, Norwich) is UNKNOWN, never a pass.
>   London's list: 13 areas -> 4. Ships in `data-deploy` (no-cache). Same audit: the card lives IN the selected tab's
>   panel (moved there by `openCard`/`setTab`), the skip link targets the open tab, the card is not a live region when
>   focus moves into it, the count is announced after 800 ms, and fitting areas are outlined in a `.fit-outlines`
>   layer ABOVE the noise picture.
> - **A VOTE FOR WHERE THE MAP GOES NEXT IS A COUNT, NOT A FORM (2026-10-13).** The front page's uncovered
>   answers send one GoatCounter event: `event/want/uk/<council area>` (from postcodes.io, NEVER the postcode)
>   or `event/want/country/<code>` from `WANT_COUNTRIES`, a FIXED list (no free text: people type addresses).
>   No email until I17 is flipped and the ICO fee paid. `tests/front-page.mjs` 18c holds it; privacy s2c
>   still names page views, referrers and screen sizes only (wording is Bill's, legal batch 2).
>   **DEPLOYED 2026-10-13 evening and verified live** (the real `count.mjs` with `navigator.sendBeacon`
>   replaced by a recorder, so the check counted nothing: never verify analytics by sending real hits).
>   **The votes live ONLY in GoatCounter** (`cubitt33`): events with paths starting `want/`, read with the
>   dashboard's path filter. Claude cannot read them without a GoatCounter API key in `.env`. Once per place
>   per page VIEW, so a reload votes again: a demand signal for EXPANSION.md, never a poll.
> - **Focus rings use `--focus: #d35a12`** on the front page, its reports pages, the full map, `/pricing` and `/api/`
>   (audit I-7, 2026-10-07; the last two 2026-10-11, audit 2026-10-09 I-7): the brand orange is 2.17-2.72:1 against them.
>   `tests/test_focus_ring_contrast.py` has NO file list since 2026-10-11: it walks every served page with a focus rule
>   and bans the brand orange COLOUR `#f27d26` in any ring (outline, stroke or box-shadow, literal or via any token),
>   so 404.html's darker `--orange` (#c2410c) passes. Widening it found the full map's ranking rows ringing in an orange
>   inset `box-shadow`, which the old outline/stroke-only check could not see.
> - **A RUNWAY WITH NO GLIDE ANGLE IN THE RECORD IS A GAP, NEVER "NOT UNDER" (2026-10-11, audit 2026-10-09 I-5).**
>   `routesNear()` returns `unglided` (JFK 13R, TEB 01, SFO 01L/R, OAK 15/33 and every runway of the runways-only
>   LGW/STN/LTN records, each extended at a nominal 3 deg); `unglidedOverhead()` applies `finalOverhead()`'s rule and
>   is asked only when no glided final is overhead. Howard Beach (11414) reads "N/A (no glide path in the FAA record
>   for JFK 13R)", not "Not under a final approach"; the front page says "In line with ... the record gives no glide
>   path for it". Never give a height from the nominal angle: it only withholds a negative.
> - **The phone footer's "More" links the SAME 16 places as the desktop footer (2026-10-11, audit 2026-10-09 I-4)**,
>   Front page first: the installed app opens `/map/`, so without `/` it was a dead end. `tests/mobile-legal-links.mjs`
>   reads both footers and fails on any difference; add a footer link to both or neither.
> - **The front page's `search()` takes a number (`searchSeq`) and stops after any await once a newer search has
>   begun (2026-10-11, audit 2026-10-09 I-3)**; `tests/front-page.mjs` 11a holds one lookup 1.5 s under a second.
> - **A POSTCODE IS SAMPLED AT ONS'S GRID REFERENCE, NEVER A RE-PROJECTION (2026-10-11).** `scripts/postcode_grid.py`
>   (`grid_ref()`) is the one holder: NSPL's `east1m`/`north1m`. Re-projecting its lat/long with pyproj (no OSTN15
>   grid) lands a median 1.75 m off, the next 10 m cell for 22% of road readings (median 2.8 dB, one in ten of those
>   10.9 dB or more; aircraft 5.6%, at most 0.7 dB). **BT postcodes are IRISH Grid in NSPL** (BT1 1AA would sample
>   near Wigan), so they and rows with no grid reference keep the projection. Every loader and the bands builder use
>   it; `tests/test_postcode_grid.py` fails any script that projects WGS84 to the British grid without it (exemptions
>   named, with reasons). **A re-placing needs `scripts/remove_lost_readings.py --apply` after the reload**: the loader
>   upserts, so a field the new placing lost stays in the table. The Lambda publishes the below-40 bound ONLY when
>   no reading is stored, so the visible harm is one-sided - measured on the 12 Oct dry run: 3,047 postcodes kept
>   publishing an OLD road reading where DEFRA at ONS's point records below 40 dB (AL2 3FS: 47.4), and 16 kept an
>   old aircraft cell the site's datasets had already dropped (site and API disagreeing); the other 3,522 carried a
>   stale bound their new reading hides. The borough shares
>   move under one point (one band: Bradford road low -> moderate); re-derived 2026-10-12 on PCM 2024 rather than
>   waiting for 2025 (231 fields, 19 of 816 scores by 0.1). The per-postcode AIR table needs its own reload too
>   (`load_defra_air_quality.py --live-only`; 2,860 postcodes change 1 km square), after the noise reload.
>   `load_aircraft_rasters.sh` now loads London's region raster too (it was in no runbook) and deploys through
>   `make.py data-deploy`: it used to upload `index.html` to the ROOT key, i.e. over the front page.
> - **The council card names undrawn routes (2026-10-11, audit 2026-10-09 M-4)**: `routeGap()` is the one wording,
>   shared with the postcode answer, and `routeGapsNear()` lists every airport within 30 km of the area's NEAREST
>   point whose routes the record lacks. Trafford read "None of the routes on this map crosses it" under
>   Manchester's chart-only departures.
> - **EPC band letters take `bandInk()`** (#fff on A and G, #141414 on B-F; 2026-10-11, I-8), and
>   `tests/panel-contrast.mjs` has an `area panel, epc bands` state that fulfils `/epc`, because no run had ever seen
>   the bands render (offsite requests are aborted there).
> - **ROUTE EXPLANATIONS IN THE COUNCIL-AREA CARD (2026-10-09, audit 2026-10-05 M-15)**: the tooltip was a mouse's alone,
>   so the front page's card lists the routes on the map that cross the area (`routesAcross()` / `routesFactHtml()` in
>   `js/home-engine.mjs`), in the tooltip's own words, in a `<details>`. Inside is the DRAWN fill's rule, even-odd over
>   every ring in view space (the `.boro` paths carry `fill-rule: evenodd`; never d3's spherical tests, which the Bay
>   Area's rings do not suit); exact, not sampled; cross-checked against the browser's `isPointInFill` on all 165 areas.
>   "None of the routes on this map crosses it" always carries the radar caveat - never "no aircraft here" - and a city
>   with no routes prints no row. Gated in `tests/front-page.mjs` by keyboard (the card must carry the HOVERED tooltip's
>   exact text). Open on it: M-4 (undrawn published departures not mentioned) and M-13 (ring over the label on phones).
> - **THE FREE COPY'S QR CODE IS CRISP AT WHOLE DEVICE PIXELS PER MODULE (2026-10-09)**: `shape-rendering: crispEdges`
>   and a side of `(modules + 8) * ceil(3 * dpr) / dpr` px, re-set on resize (zoom changes the ratio). A fixed size
>   decoded on some DAYS and not others (the code holds the date): 132 px read 75/80 links, a flat 3 CSS px 47/80 at 150%
>   Windows scaling; this rule reads 78-80/80 from 100% to 200% at a fractional page offset. `tests/front-page.mjs`
>   asserts device px per module and crisp edges, and decodes at 1x AND 1.5x. Do not "simplify" it to a fixed width.
> - **Distances print one decimal on every surface** (2026-10-09): the front page's `km()` switched to whole km above
>   10 ("10 km" where the map said 10.2). `tests/front-page.mjs` reds on a whole-km figure at TW9 3PZ.
> - **THE NEAREST STATION IS SHOWN, NOT SCORED** (Bill, 2026-10-06: "show it first"): the front
>   page's postcode answer and every street report (free and PDF) say "Nearest station: X, N m in a
>   straight line" from `data/stations.json`, through ONE function, `nearestStation()` in
>   `js/street_report.mjs`. Beyond `STATION_SCOPE_KM` (3) NOTHING is said: the list holds stations
>   INSIDE the covered cities, so "no station near" could be false at a city's edge. The score's
>   transport input stays the council area's share within 800 m; scoring per address would be a
>   measured v5.6 that REPLACES that share, never adds to it (double count).
> - **AIR MEASURED NEARBY IS SHOWN, NOT SCORED (2026-10-19, ROADMAP "The plan for Breathe London" steps 3-4).** The
>   front page's answer (`#ans-air`) and every street report (free and PDF) name the nearest Breathe London sensor
>   (London) and the nearest DEFRA AURN monitor (every city), each within `AIR_SCOPE_KM` (5; Bill, 2026-10-19, after
>   measuring: a monitor is within 5 km of about half of places outside London, 21% in Leicester, 20% in West
>   Yorkshire; a London sensor is within 4 km of 90%), through ONE pair of functions, `nearestSensor()` /
>   `nearestMonitor()` in `js/street_report.mjs`. London shows BOTH (Bill). Beyond the scope NOTHING is said (the
>   files hold only what cleared the 75% floor). A sensor file more than `SENSOR_STALE_DAYS` (45) past its window is
>   hidden, never shown as current. The roadside sentence says a sensor by a road "CAN read higher" than DEFRA's
>   background: medians were roadside 20.6 against background 19.9, so "reads higher" would be false on some pages.
>   Each reading's credit is linked, word for word from the file (`--check` holds the wording). `tests/front-page.mjs`
>   works the expected lines out with its own maths at TW9 3PZ (George Street 1.5 km; the monitor 7.6 km away must
>   not appear) and M22 5RX (no sensor; Manchester Sharston 1.7 km), and the existing "every file the pages fetched
>   is one a Makefile target uploads" gate caught the two files missing from `data-deploy` on the first run.
>   **The full map's postcode panel shows it too (same day, Bill):** `renderAirNearby()` in `index.html` loads the
>   same module by dynamic `import()` (as the flight geometry is loaded), fills a hidden "AIR MEASURED NEARBY"
>   section and unhides it only when a reading is in reach; UK full postcodes only (an outcode's centre is not a
>   place to measure from). `tests/uk-city-panel.mjs` works the expected names out from postcodes.io's position:
>   SW11 1AA shows BOTH (sensor 1.1 km, monitor 4.0 km), M1 1AE / B15 2TT / LS1 4DY a monitor, 10001 no section;
>   proven red by removing the call and by rendering the section for every city.
>   **SIDE BY SIDE ON THE FULL MAP (2026-11-03, Bill: "the refined one").** The panel read as two sentences and
>   two paragraphs, numbers with no yardstick. Mock-ups (claude.ai/artifact/6ysdR2AJvPbWhi8PR3UVGc: now, A a block per
>   reading, B one scale per pollutant, C a table) went to B, then "B refined" on three changes: (1) the yardstick is
>   DEFRA's model for the postcode's OWN 1 km square, from `/v1/environment` (the front page's call), read with the
>   provenance it sends (`method: modelled`, `resolution`, `period`), because the council average smooths away the
>   street-level difference a sensor shows (SW11 5BT: 20.8 for its square, 18.9 for Wandsworth); the council average
>   stands in, named "<Council> average", when it cannot load; (2) a KEY names each source once with A's status
>   (low-cost, provisional / official, ratified), its setting and its period, the periods from `sensorPeriod()` /
>   `monitorPeriod()` (exported so the front page's sentences, unchanged, and the key share them); (3) one line, "They
>   measure in different ways, places and periods, so expect them to differ." The heading became "AIR QUALITY NEARBY":
>   it now holds a MODEL, which may never be called measured. The chart is `airChart()` in `js/street_report.mjs`, a
>   pure function returning SVG text: 0 to `AIR_SCALE_TIMES` (4) x the WHO 2021 guideline (40 for NO2, also the UK
>   legal limit), the model a hollow ring, a sensor a filled circle, a monitor a square (colours checked by the dataviz
>   validator for colour-blind separation and 3:1 on the panel), a reading beyond the scale pinned to the end with its
>   own figure and a "▸", a label near the end moved left. Colours go through `style`, never a `var()` in an SVG
>   attribute (not every browser resolves those); no fill or halo on the marks, as the panel is white on a desktop and
>   cream on a phone. `AIR_WHO_2021` is held equal to the API's literals in `app.py` by `tests/air-chart.mjs` (21
>   checks, 7 breaks red); `tests/uk-city-panel.mjs` measures the live panel per city against figures it asks for
>   itself (the API's 1 km square, the files' readings), marks to scale on the DRAWN axis, and the fallback reached on
>   purpose by refusing `/v1/environment`.
> - **THE BRAND GOES HOME; HAVE YOUR SAY; SPOTTED SOMETHING WRONG? (2026-10-19, Bill).** The first "Sky Score" on
>   every public page links to "/": `tests/test_brand_links_home.py` FINDS the pages (globs, 123 on the day) and
>   declares the four without a brand (two /preview/ redirect stubs, two printed talk handouts), two-way. The full
>   map's link WRAPS `#map-title-text`, because `applyCityChrome()` sets its textContent. "Have your say" links
>   live ONLY in `HAVE_YOUR_SAY` in `js/street_report.mjs` (LHR, LCY: verified live that day, LCY in a real
>   browser since its site turns scripts away) plus `AIRSPACE_CHANGE`; `haveYourSay(scope)` answers for the nearest
>   airport in scope only, so Manchester gets nothing rather than a guessed link. `correctionHref()` is the map's
>   mailto, now on the front page and both reports. Proven red: a planted MAN entry and a postcode-less subject.
>   **A time-limited link carries `until`** (2026-11-01, Bill: "as drafted"): Heathrow's expansion consultation
>   ("From 27 October to 22 December 2026", checked live in Chrome; its response form 403s scripts, so the link is
>   the consultation page) is FIRST in `HAVE_YOUR_SAY.LHR` with `until: '2026-12-22'`; `haveYourSay(routes, today)`
>   drops it after that day by itself, and `tests/front-page.mjs` expects what `haveYourSay()` offers today (not
>   the whole list, which would red on 23 Dec) and holds the last day and the day after (proven red with the
>   filter removed). Neutral signpost only, never a view on expansion.
>   **The map's brand is a link ONLY where it can be seen**: on phones and tablets in the search view the title is
>   visually hidden (audit M32 keeps it as the page's heading), and the always-on link was a focusable control
>   nobody could see, under the city chips: `tests/responsive.mjs` failed 27 of 132 combinations on it (COVERED at
>   11 sizes). A `ResizeObserver` on `.map-title` now removes the anchor's `href` when the title renders at 1px and
>   restores it when visible (measured: phone/tablet `href` null, desktop `/`, 25 px tall for 2.5.8). The gate was NOT
>   loosened: a clipped control is a design question, and a visible wordmark on the phone map stays Bill's call.
> - **THE DEVELOPER BAND (2026-10-19)** shows two requests with Copy buttons: `/v1/score?postcode=` with the header
>   value `YOUR_KEY` (never a key) and `/v1/environment?lat=&lon=`, which needs no key. BOTH WERE TRIED before
>   they were written (403 without a key; 200), and the first draft's `/v1/environment?postcode=` would have
>   published a 400 ("lat and lon are required"). The host is held to `js/api-base.js` by
>   `scripts/check_api_url_drift.sh`, which did NOT read `home/index.html` until this change (proven: a planted
>   host now reds it). `tests/front-page.mjs` stubs the clipboard and asserts Copy copies exactly what is shown;
>   proving it red, a heredoc ate a backslash and planted a syntax error that CRASHED the run, which a
>   "no FAIL lines = green" harness reported as STILL GREEN: read the exit code and the summary, always.
>   The full map's measured air (`renderAirNearby`) comes AFTER "Additional insights" and names the Air
>   Quality card above only when it is there (Bill: above it, the two read as unrelated); rows from the front
>   page's exported pieces (`sensorSetting`, `sensorReadings`, `monitorSetting`, `monitorReadings`).
> - **THE COVERAGE LINE IS GENERATED (2026-10-19).** "Which places does it cover?" in the search card is a
>   `<details>` written by `scripts/build_coverage_strip.py` between the COVERAGE-STRIP markers, from the score
>   Lambda's registry (`app.CITIES`: name, country, council areas) and the Bay Area's outlines; `--check` (blocking)
>   holds the markup to the registry AND its UK numbers to the page's own "97 ... in 13" figure. It is ONE line
>   on purpose: written out in full it made the card four lines taller, and the card then covered the whole faded
>   London map (the backdrop check probed 0 points clear of it). Even one line cost probes: 8 px found 34 under
>   the floor of 40, so the grid went to 6 px, the precedent of 14 Oct (the floor stays; the grid gets finer).
>   A plain list, not chips: nothing in it is clickable until the area index has a heading id per region.
> - **"Cubitt33" stays on `privacy.html` and `terms.html` ONLY.** Bill asked for it off the
>   site for now; the legal pages must still name the company (trading disclosures, and
>   the controller in the privacy notice). Footers say "All figures from official public
>   data" - not "open government data", because the UK routes come from the AIP, public
>   but not openly licensed.

**`/how-it-works/` (2026-10-22): the method in plain English, its numbers derived.** Bill asked for it after the
22 Oct engagement research (a page explaining the score backs the number up; plain copy at a reading age of 10-12
converts better). Written to that reading age, linked from the front page's answer ("How it is worked out", beside
"Its figures") and from the front page's, the map's (both footers: they must list the same links) and the area
pages' footers. Its signature is the arithmetic itself: Hounslow taken apart, each score times its weight, adding
up to the published 3.4, with each part tagged by WHO made it ("official data", "area band", "our estimate", the
last two from `context.quietResolution`, never assumed). Every figure that can move (the example, the eight views'
weights, the price month, the coverage line) sits between `HOW-IT-WORKS-*` markers written by
`scripts/build_how_it_works.py` (blocking `--check` in preflight; `deploy_hpi_roll.sh` refuses to roll while it
is behind, because a price roll moves Hounslow's affordability). A first draft tagged the council area's Quiet
Skies "our estimate": wrong, a whole area reads the band we set, which is why the tag now follows the tier that
answered. Registered in the ten places a new page needs (Makefile web-deploy and its invalidation, lint:html, the
brand-link, a11y, e2e, responsive, fonts and top-bar tests, deploy drift, the em-dash list, the sitemap).

**The area pages are COUNTED since 2026-10-22.** Until then the 102 area pages, the area index and `/open-data/`
loaded no analytics, so the search entry pages were the unmeasured ones (GoatCounter showed ten paths in all).
`scripts/build_area_pages.py` now writes `js/count.mjs` into all three templates, and with it the strict meta CSP
the other counting pages carry, which `tests/test_analytics_first_party.py` requires of any page that counts (the
pages load only their own styles and fonts, so it blocks nothing). The site has NO header CSP (a distribution-wide
one blanks the prototype), so a page without its own meta policy has none at all.

**The About page (2026-10-23, LIVE).** `/about/` names the founder (Bill's call: a deliberate exception to keeping
names out of the repo, for this page only), with who it is for, why it was built, five questions really asked at a
talk, and the talks. Published before the rename's attorney opinion (Bill, 23 Oct); the Deen Developers photo is
held until they agree (original in `sky-score-drafts\about-photos\`). "Who it is for" is ONE list,
`scripts/build_who_for.py`, written between WHO-FOR markers into the front page and `/about/` (blocking `--check`).
SINCE 2026-11-03 (declutter, Bill's yes to the clutter audit) it is written into the FRONT PAGE ONLY: About repeated it
word for word, so About says one line in the builder's two group names and links `/#who`. Putting it back is the
builder's `PAGES` plus the markers in about/index.html. Never retype the audiences on About (a draft listed
"councils", which the list does not have).
Its opening said "beside every postcode" until a review caught the overclaim: "every postcode we cover".

**"How it grew" (2026-10-24, Bill: "a timeline, which includes the video").** Six steps on `/about/`, dated by MONTH
from git and CHANGELOG.md, quoting no count that moves (the coverage sentence and visit figures stay out, so the
section cannot go stale). The March step links Bill's Amazon Nova hackathon film (youtu.be/xbR9cP4Ad4A, 3:06), which
shows the retired AI product: its own voiceover says "AI-powered", the never-claim word, so the film is history with
a caption saying the AI answers came out in May, never a current demo. A LINK, NEVER AN EMBED: the page's policy
allows no frames, and an embed would set YouTube's cookies before anyone chose to watch (a `privacy.html` change).
The still is frame 1:13 of Bill's own export (`Downloads\Videos\Sky Score Video Demo.mp4`), cropped to the app (no
tab strip, taskbar or scrollbar). Do not write "first talk" for September: Deen Developers was July.
The demos first went on the timeline as small waypoints (ten entries); Bill chose (24 Oct, after GoatCounter showed
the About page at 3 views to the front page's 105 in October) product steps only on the timeline, demos under
"Talks and demos", where London Geo Meetup had been missing. Its readers are evaluators (API buyers, organisers,
journalists, employers), not home buyers. `about-film` / `about-prototype` clicks are counted from an allow-list of
exact destinations in `js/count.mjs` (`WATCHED_LINKS`); `tests/front-page.mjs` 16f clicks every link in `/about/`'s
main and holds the names sent to exactly film, prototype and the support email (proven red: film's entry broken ->
351/352, the film missing). Read them ~20 Nov with the top-bar and email counts.

**AI, said as little as possible (2026-10-24, Bill: "I don't want this to be synonymous with AI slop").** Public text
says AI only as an event's NAME (AI Tinkerers) or to say where AI is NOT used ("No AI summaries layered on top").
Never as how the product works or how it was built: the About letter lost "I built it with AI", the timeline says
"an AWS hackathon" (not "Amazon Nova AI Hackathon"), and the March still was re-cut from frame 1:13 (the "AI INSIGHT
POWERED BY AMAZON NOVA" panel) to frame 1:26 cropped to the MAP alone, because every full frame of the film carries
"AI-powered" and "ASK AI". Bill kept the film LINK (his call over a recommendation to drop it: it shows retired
features and AI-written prices; `about-film` will say whether anyone watches). The talk handout "How Sky Score works"
lost Part 10 (built with Claude Code; parts renumbered 10-12) and one Part 7 sentence; the companion "The 57 checks,
and how the coding assistant reaches Amazon" is UNLISTED from /talks/ (its URL still answers; `test_brand_links_home`
still checks it). The same edit found the handout breaking two standing rules since 22 Sep, unseen because no gate
reads /talks/: prices (GBP 499, GBP 2,500) outside /pricing, and "the data underneath is all published under the Open
Government Licence" after the 26 Sep move to UK AIP routes. Both fixed; the PDF regenerated with
`scripts/render_talks_pdfs.mjs` (it renders EVERY handout: `git restore` the ones you did not change). Check PDF text
with pypdf, never a byte search: the text is compressed, so a byte search reported a price still present (chance digits
in a compressed stream) after the prices were gone, and could equally miss words that are there.

**The wording rules became a gate (2026-10-24, Bill: "yes" to "a check that scans every public page").**
`tests/test_public_wording.py` (run by "pytest (root)") reads every file the Makefile UPLOADS (its `aws s3 cp
*.html` and `aws s3 sync <dir>/` commands, continuation lines joined: 126 pages, 103 of them area pages, and the 4
PDFs under talks/ and home/reports/, read with pypdf, pinned in CI's pip line) plus `js/*.mjs`, and only what a
visitor sees: text, alt/title/aria-label/placeholder, the description and link-preview tags, and script strings (a
small scanner, not a regex: template literals are read through their nested `${...}`, and each string has its tags
stripped and its entities and escapes decoded; URLs dropped). Never comments (the pages' comments quote the rules)
or the CSP (it names cubitt33.goatcounter.com). It holds: our prices (READ from /pricing, as £ or GBP) and anything
shaped like a price per month/report/call outside /pricing; a priced JSON-LD offer outside /pricing (any `price`,
`lowPrice`, `highPrice` at any depth); no figure beside the word licence on ANY page, /pricing included; VAT only as
"not registered for VAT"; Cubitt33 only on privacy/terms; the old name; AI only from an allow-list of read phrases;
the whole product as "open government data", "all ..." or "every figure ... OGL"; shares of addresses/homes; "<n>
planes a day" and "a plane every <n> minutes". It proves itself on every run: `RulesCatchTheirDefectsTests` feeds
each rule the page SOURCE of its defect through the same reader (`shown_from_source`) and must see it fail (18
cases), so a rule or the reader loosened later reds (checked by loosening FREQUENCY, LICENCE_FIGURE and the OGL
allow-list). Proven once on the REAL slip too: the handout as it was before `f13a737` reds the price, OGL and AI
rules. A review agent asked for what it would MISS found the first version's regex tokeniser dropped every nested
template literal (already losing real front-page text: home-engine.mjs's "Sky Score out of 10, balanced
weighting..."), read script strings as raw HTML (`&pound;39 a report`, `<b>41%</b> of homes` passed), looked for a
licence figure only in the price cells, COUNTED the pending AI mentions (a worse sentence swapped in kept the count)
and skipped a deleted write-up that S3 still serves; all fixed and each in the self-test. Calibrating found: "all
items" in ONS's CPIH series name tripped the OGL rule across 100 area pages (the rule stops at a comma or bracket);
count.mjs's GoatCounter URL tripped Cubitt33 (URLs dropped); /pricing's description lists prices beside "licences"
(allow-listed with its reason); the Norwich sample PDF's "All Open Government Licence v3.0 except the WHO guidelines"
is TRUE (it closes its list of DEFRA sources): allow-listed. And run ruff on a new test BEFORE the preflight: the
first version's `%` format failed "ruff (scripts, tests)" an hour in. Two write-ups are PENDING BILL, pinned to the
very AI sentences they hold today (`tests/public_wording_ai_pending.json`; re-pin with `python
tests/test_public_wording.py --write-pending` only after reading each change): "How Sky Score works" still describes
the API's assistant, which DOES call an AI model (true, and a privacy disclosure: the question goes to Virginia), and
"The 57 checks" was unlisted but is STILL LIVE: talks-deploy syncs every talks/*.html and *.pdf with no --delete, so
unlisting a page publishes it again on every talks deploy, and a write-up deleted here FAILS until its S3 copy is
gone too. **Bill ruled 2026-10-25:** the checks handout was archived (`archive/ai-tinkerers-2026-09-22/`) and its two S3 keys deleted; "How Sky Score works" now says only that the assistant's question is processed by Amazon in Virginia, USA, linking the privacy policy (its Bedrock entry, May history and every other AI-model sentence cut; 19 -> 18 pages). The pending pin, its sentences file and `--write-pending` are gone; a self-test now proves the AI rule reads the handout. Doing it found `privacy.html` never names the US transfer that `SUBPROCESSORS.md` row 18 records: drafted into legal batch 2, not live. An archived write-up goes OUTSIDE `talks/`: `aws s3 sync talks/` recurses, so a `talks/archive/` copy would be republished at a new address.

**"What you can hold us to" (2026-10-24, Bill's pick from About-page practice: Plausible, 37signals, Linear state what
you can hold them to).** Four promises after "Why I built it", then the publishers as TEXT (a logo implies an
endorsement). Wording held to what is true today: "credited to them", NOT "and when" (per-field periods are only on the
`provenance-per-field` branch); "none is invented by an AI", NOT "never a model's guess" (Quiet Skies and DEFRA's maps
ARE modelled); "no cookies" is privacy.html s8. The ONS, not the Home Office, for crime, as /how-it-works/#credits says.
Each name is a `<span class="src">`; `tests/test_about_sources.py` maps each to a LIVE row of LICENSING.md (above
"Removed sources") and fails on a name it does not know (proven red both ways: OpenSky on the page; FAA mapped to the
removed OpenSky). Not yet, and never faked: a user's quote (a residents' group, after the Earl's Court correction),
press, customer logos. Avoided: a team section (solo), visitor counts (small, moving), mission-speak.

**One page, story first (2026-10-24, Bill asked whether it was too much).** Measured: 6.5 desktop screens, 10 phone
screens; the length was not the fault, the ORDER was: "Who it's for" (1.3 phone screens, the same list the front
page shows) sat first, so the story began 2.3 phone screens down. Bill's calls: keep ONE page (the readers are
evaluators who want it in one place; sub-pages add clicks for 3 views a month; no accordions, hidden text goes
unread); move "Who it's for" to just above "Get in touch" as the step after trust (story now 0.9 phone screens
down; the WHO-FOR builder finds its markers anywhere); talk photos in one 16:9 row (the portrait Deen Developers
photo had set the row height; `object-position: 50% 45%` keeps the face). Sections open on a full-width `--rule`
line with clamp(64-104 px) between them (Bill: "bunched up, no clear separation"). Rule for later: new material
REPLACES (a quote goes into Questions or Talks), it does not add a section.

**THE PHONE MENU IS A POPOVER (2026-10-23).** Adding How it works and About made six links, which stop fitting
beside the name below 620 px (measured on four pages): the bar wrapped into three rows with "Sky Score" stranded in
the middle one (the front page's `header.top` has no `flex-wrap`, so its links wrapped inside their own box). The
responsive audit passed it, because nothing overflowed. Below 680 px every bar now folds its links behind a
`<button popovertarget="site-nav">Menu</button>`; the nav (`.top-nav`, or `.site-nav` in the generated pages) is
the `popover`, opening as a sheet across the top with its own Close button (`popovertargetaction="hide"`); Escape
and a tap outside close it too. A POPOVER, NOT SCRIPT, because privacy and terms carry `script-src 'none'` and the
area pages are gated to carry no script but the analytics tag (`tests/area-pages.mjs`): neither rule was worth
loosening for a menu. On a wide screen the closed popover IS the ordinary row of links: the UA hides a closed
popover only by its own `display: none`, which any author rule beats, so each page undoes the UA's popover box
(position, inset, border, padding, background) and keeps its own `display: flex`. The phone rules sit inside
`@supports selector(:popover-open)`, so a browser without popovers keeps the plain bar, never a dead button.
Written into the 13 hand-made bars and `404.html` by one script, and into the generator's three templates;
`tests/front-page.mjs` 16d holds all 16 bars at 390 and 1366 wide, measured (the name and Menu share one row,
Menu shows every link, Close and Escape fold them; on a desktop no Menu and one row with the name), proven red on
a page with the phone rule switched off and one with the desktop undo removed. The area pages now have a width
breakpoint, so `tests/a11y-source.mjs` scans them on both sides of every breakpoint the generator emits.

**ANSWER FIRST (Bill, 2026-10-23, option B of three mock-ups made on the live page).** Two
thirds of all views land on the front page and about 6% of those act, and a visitor met a question and an empty
box. A plain visit now opens on one real answer, `#ans-example`'s postcode (TW9 3PZ, under Heathrow's 27R
approach), labelled "Example: a street in Kew, under Heathrow's arrivals"; the box says "Your postcode" and the
button "Check yours" ("Check" at 360 px and under, where "yours" left the box no room for its hint). It is
`search(pc, { example: true })`, so it can never differ from what typing it gives, but it is not the visitor's: no
`?postcode=` in the address, nothing said in the live region, no engagement counted (the counts sit on the
controls), the question kept if a lookup fails (the intro stays until the answer is ready, then one change), the
coverage line kept, and it gives way to anything the visitor has done first (`acted`, set by `engaged()` before
the GoatCounter check, so an ad blocker cannot hide it). A link that asks for something (`?city=`, `?postcode=`,
`?borough=`, `#find`) gets that; campaign tags are still a plain visit. Measure it against the ~6% before the
next change. TESTS: `tests/front-page.mjs` serves the front page with the example pointed at `ZZ0 0ZZ` (no stub
answers it: exactly the fallback a visitor gets on a failed lookup), so its intro checks keep testing that state,
and section 1z turns the real example on (seven checks, proven red with the example off and with `acted`
ignored). `stubLiveApi` answers ONLY the example's two lookups (postcodes.io for TW9 3PZ, `/v1/environment` at
its latitude), so the layout, accessibility and font gates audit the page a visitor gets and never reach either
service. The a11y scans must WAIT for the example: scanned when the map appeared, axe met the page mid-change and
flagged a target the settled page passes. The answer becoming the first screen also surfaced an old defect: "Its
figures" was a 13 px inline button under WCAG 2.2's 24 px target, and on a phone held sideways "How it is worked
out" broke across two lines over it; both fixed (`min-height: 24px`, `white-space: nowrap`).

**THE TOP BAR'S CLICKS ARE COUNTED (2026-10-23).** Bill asked what order the bar should take and what visitors
click. GoatCounter could not say: the bar's links had never been counted (only pages, and footer events on the
map, `/api/` and `/pricing`). The page views (1 Jul-23 Oct: `/map` 39, `/pricing` 37 of which 24 came from the
FOOTER link, reports 30, the developer path 29) and best practice (first and last positions get the attention,
Pricing where people look for it at the right, group by audience) gave a proposal, `Full map · Reports · How it
works · About · API · Pricing`, but Bill's call was to MEASURE first and reorder around 20 Nov, after the
answer-first reading, so that neither change muddies the other. `js/count.mjs` now counts every bar click on
every page that loads it, through one delegated listener (no markup change in any bar): `event/nav-<slug>` from
the row, `event/nav-<slug>-menu` from the phone menu, `event/nav-menu` for opening it. Held by
`tests/front-page.mjs` 16d on all 11 counting bars at both widths, proven red with the listener off (22 checks);
the five bars that count nothing (privacy, terms, status, talks, 404: no analytics there) are named in the test.

**THE EMAIL BUTTONS ARE COUNTED, ONCE, AND NEVER WITH A POSTCODE (2026-10-23).** Bill asked about a "book a demo"
page; the cheap test first was to count the email buttons. Two things nearly went wrong. (1) The obvious name, the
button's subject, would have sent visitors' POSTCODES: the full map's correction link is
`?subject=Correction: <postcode or borough>`. So `js/count.mjs` maps subjects through an allow-list
(`EMAIL_SUBJECTS`) to `email-<page>-<what>`: no subject is `support`, a correction is `correction`, anything else
`other`. (2) I told Bill the pricing buttons were uncounted after searching count.mjs alone: /pricing has counted
seven of them since summer through its own `data-event` script, so the new listener skips any link with a
`data-event`. Held by `tests/front-page.mjs` 16e (every email link on /pricing and /api/ clicked, names in page
order; its first run showed each pricing button counted twice; the correction check proven red with its rule
removed). **The readout that answered the demo-page question, 1 Jul - 23 Oct:** /pricing ~37 views, mostly via the
footer (24); its email buttons clicked ONCE in total (`pricing-pilot-cta`), councils and paid tiers never; one free
key issued. The constraint is buyers reaching the page, not how they make contact.

**BOOK A DEMO: ONE HOLDER, THREE PAGES, NO DEPLOY ON A PLACEHOLDER (2026-10-29, branch `book-a-demo`).** After
Deen Developers, Bill chose a Calendly booking page (Desktop `calendly-and-demo-plan-2026-10-29.md`) and asked where
the button should go. The readout, 1 Jul - 29 Oct: /pricing 38 views (24 from the full map's footer), the live demo
14 (7 runs, 1 key), the API reference 9, **/api/ 6**; since 23 Oct /pricing 1 and /api/ 0. Bill's placement: the bar
of /pricing and /api/ ONLY (filled, last; the site-wide bar waits on the ~20 Nov click read), a line on each page
(the one a phone sees: its bar is behind Menu), and a line beside the live demo's response, where a visitor who has
just run the API reads next. (1) **One holder:** `js/count.mjs` `DEMO_BOOKING_URL`; every page's copy must read it
and only the declared pages may carry one (`tests/test_demo_booking_link.py`, which also caught my own link to
Calendly's privacy notice: every Calendly link on the site is the booking link). (2) **Counted by destination** like
`WATCHED_LINKS`: `book-demo-<page>-<bar|bar-menu|page>`; the booking links carry no `data-event`, so /pricing's own
script never counts them a second time. Building it found that `navSlug()` never checked the HOST: a bar link to
`calendly.com/<slug>` would have been counted as `nav-<slug>`; it now returns '' off this site. (3) **The seventh
link did not fit:** measured, the bar needs 689 px beside the name and fits only from ~750 px, so from the Menu's
680 px line to ~750 the links dropped onto a row of their own. 16d checks only 390 and 1366, so it would have passed.
Below 760 px each link's sides go from 12 to 7 px on these two pages (the open menu's own padding outranks it);
16g measures 681 and 760. (4) **The link did not exist yet**, so it is `https://calendly.com/SET-ME/sky-score-demo`
and `make booking-link-check`, run first by web-deploy, demo-deploy and web-deploy-all, refuses while any file holds
it (proven red on the placeholder itself). (5) **Privacy:** s2a (a new data type: name, email, four booking answers
incl. postcodes), s4's table (Calendly with Google Calendar and Meet, US), the TL;DR, s6, the "Last updated" date and
a dated notice on /changes (s10's promise; the test holds the date to the newest notice), SUBPROCESSORS.md row 19.
The transfer mechanism is an open item for legal batch 2, not asserted. **When the link arrives:** replace the
placeholder in count.mjs and the three pages (the test lists any copy missed), move the three dates to the go-live day
(privacy's "Last updated", s2a's "added 29 October 2026", the /changes notice), add the CHANGELOG entry (it records
what is live, so it was not written on the branch), preflight, then web-deploy and demo-deploy.
**LIVE 2026-10-30** with `calendly.com/bilalkhizar-skyscore/30min`. (6) **The privacy text lists what the form ASKS,
so it moves with the form:** the draft named four questions, but whether Calendly's free plan allows custom questions
was disputed, and Bill then chose one open question ("What would you like to get out of the call? Add a postcode or
two and I'll show you those places, not an example."), so s2a, s4, /changes and row 19 now say "its one question". A
change to the question in Calendly is a privacy change. (7) **Calendly's Notetaker and AI features stay OFF:** its
onboarding offers a bot that joins "all meetings" on the connected calendar (legal calls included) and AI email
handling; both would process data the privacy text does not cover. (8) The slug names the product, so it changes at
the rename; Calendly is not known to redirect an old slug. The site's side is SEVEN copies in five files (the holder, two
on /pricing, two on /api/, one on /score-demo/, one on the front page since (10)): pages without a script still need
a working href, so the copies stay and `tests/test_demo_booking_link.py` lists any one missed. (9) **The 2026-10-30 review before go-live** found the
privacy text overclaiming ("told only that you came from skyscore.co.uk": a visit also sends the IP address, browser
details and Calendly's cookies), no retention period (now up to 12 months after the call), the TL;DR's "one
exception" contradicted by the booking line under it, Calendly's default "Add guests" collecting other people's
addresses (named in s2a; Bill may switch guests off), and `booking-link-check` passing when grep could not read a file
(exit 2 read as "no placeholder"; it now reads the status whole, proven on good / placeholder / missing). Its two
smaller points, fixed the same afternoon: `navSlug()` took only `skyscore.co.uk` as this site, but www answers 200,
so an absolute www or CloudFront link in a bar would have dropped out of the ~20 Nov read (now `OWN_HOSTS`; 16g
proven red on the old function); and the button's two CSS rules live in both bars, now held equal by
`test_both_bars_style_the_button_with_the_same_rules` (proven red on a font-weight change). The test invite's
organiser was `bilalkhizar@skyscore.co.uk`, so bookers never see the founder's personal address. (10) **The front
page, the same afternoon (Bill: "business spots", not the bar):** the bar's one filled item there is already Full
map, and a new bar button mid-way through the ~6% engagement read (23 Oct to ~20 Nov) would change what is being
measured. So three page links: the "Data for your business" card, the For developers panel, and a line under "Who it
is for", placed OUTSIDE the WHO-FOR block because `build_who_for.py` also writes it into /about/. Three links on one
page would all have read `book-demo-home-page`, so a link may name its spot (`data-book-place`, a short lower-case
word, else 'page'): `book-demo-home-card|dev|who`. The privacy text now says "the Book a demo links on this site (on
the pricing page and the API page, for example)", so a new placement no longer needs a privacy edit; the declared
page list in the test is where a placement is decided. **Then cut to ONE within the hour** (Bill asked "is the
homepage too busy?"): measured live, the page is 3.1 screens on desktop but 7.3 on a phone (390 px), mostly the
example answer's fine print, and it already offered search 3 times, the API 5 and pricing 3; card 4 had grown to
three actions. Three spots could not be compared anyway at this traffic (/pricing's email buttons: one click since
July). Kept: the line under the professions list, the only spot saying what the call gives. `data-book-place` stays
(`book-demo-home-who`). Measure a page's length and repeats BEFORE adding to it, not after.

**A REGION THE MAP DOES NOT DRAW IS NAMED, NOT "NOT FOUND" (2026-10-23, audit 2026-10-22 M-9).** The coverage
line lists every region the API scores, and three of them (Nottingham, Greater Norwich, Cardiff) are not drawn
on the front page's map. Typing "Nottingham" or "Greater Norwich" answered "That postcode was not found, and no
place on the map has that name", right under the line naming them ("Cardiff", "Norwich" and "City of
Nottingham" already opened their council-area cards, being council-area names). `search()` now matches a typed
name against the open-data rows' `city_name` for a city the map does not draw, and says it is scored by the API
but not drawn yet, naming its council areas from those rows (never a typed list). Held in `tests/front-page.mjs`
section 12, proven red.

**THE EXAMPLE SAYS IT IS ONE, IN ITS HEADING (2026-10-23, the same evening).** Bill opened the live page and read it
as "it automatically shows scores for TW9 3PZ": the small mono capitals above a large "TW9 3PZ" did not register.
The heading now reads "Example: TW9 3PZ" ("Example:" in `--orange-ink`, a span the example adds after `render()`,
so a visitor's own search, which rewrites the heading, can never carry it), and the line under it reads "A street
in Kew, under Heathrow's arrivals. Type your postcode above to see yours." in body text. The owner reading a
change as a bug is the cheapest usability test there is: run it before measuring anything.

**A test waits for the state it wants (2026-10-23).** The M-9 check first waited for the status to stop saying
"Looking it up", which a typed NAME never says (it waits on the Bay Area places file instead), so the wait passed at
once and, under preflight's load, read the empty line before the answer arrived: green alone, red in preflight.
It now polls for the answer itself (CLAUDE.md: poll for the state you want, never one already true).

**THE APPROACH STRIP ON `/how-it-works/` (2026-10-26, Bill: "high up, straight after the opening paragraph"; branch
`how-it-works-strip`, not live until he says).** Made in the Blender repo (`scripts/strip_page.py`, hand-off in
OneDrive `SkyScore Hero\renders\strip_v7_site\HANDOFF.md`): a section after `<p class="lead">`, its CSS in the page's
`<style>` (every rule `.approach`), `js/approach.mjs`, 54 pictures in `how-it-works/img/strip_v7/` uploaded by
`web-deploy` BEFORE the page, typed by hand (`image/avif` / `image/webp`) and cached a year: the folder name is the
cache-buster, so a new render is `strip_v8`, never new files under v7. Three things the hand-off did not have, all
held by `tests/approach-strip.mjs` (a preflight check) and each proven red on the handed-over files: (1) ABSOLUTE
picture paths: `/how-it-works` (no slash) is served the same page with a 200, where `img/strip_v7/...` resolves to
`/img/` and 404s; and Chromium loads only the AVIF, so a relative WebP fallback passes any load test (a source check
holds all 54). (2) A card is kept inside the stage: in the site's 1080 px column the stage is 984 px, not the
stand-alone page's 1080, so Westminster's card was cut at the left (off-screen entirely on a phone). (3) A card steps
above the plane ONLY while it would cover it: at Hounslow the plane (~250 m) is lower than the cards (150 m plus
the card), so "Go to Hounslow" hid the plane, in the stand-alone page too; a first fix lifted every card and pushed
Westminster's out of the TOP, caught only once the test checked all four edges. Fixes (2) and (3) are marked
"EMBED FIXES" in `js/approach.mjs` and must go into `strip_page.py`, or `strip_v8` brings both back.
(4) THE CONTROLS, AS A VIDEO PLAYER (Bill, the same day: "a physical slider", then "slightly off to interact with ...
the slider symbol on the line ... Fly it on top with the areas? recommend"). Measured first: pressing the knob's centre
moved it 0 px and it was drawn centred, so "off" was the look, not the geometry: a pale circle with the plane read as a
badge, sitting IN a thick bar. Now: Fly it in the slider's own grid row (play beside a scrubber; a fixed width, a
triangle that becomes pause bars by `aria-pressed`, so the slider never shifts as it reads Pause or Fly it again); the
knob solid teal with the white sideways-drag chevrons on a 12 px line (44 px to grab; inline SVG, CSP `img-src data:`);
Battersea, Kew and Hounslow under their marks above 560 px; then the Go to buttons, then the readout, so the buttons
never move as the readout's words change length. Recommended over "Fly it on top with the areas", which would push
the slider away from the picture it moves and split play from scrubbing. On a phone the left label is just "Heathrow"
(", runway 27R" wrapped beside Fly it). Still a native range input. Held by the same test (one row, the order, one
line, 44 px, the names per width, a real drag), each new check proven red. It too must reach `strip_page.py`.
(5) THE GRAB (Bill: "not obvious and feels clunky"). Measured: dragging the PICTURE moved the land 1:1 with the pointer,
so a leftward drag (the way the plane flies, the way the knob goes) did nothing at the start, and a full-width drag
rightwards moved the plane 2.6 km of the 24 km approach (1.0 km on a phone: ~25 swipes to land). Frame times were
not it (16.7 ms at both widths). Now a drag scrubs like the slider: left brings the plane in, the picture's width is
the whole approach, so the knob follows the finger; the pointer is `ew-resize` (sideways), not a grabbing hand; the hint
says "Drag left to bring the plane in". (6) html-validate failed on the 22 lazy tiles (`<img data-src>` with no `src`):
each now carries a 1x1 transparent GIF `src` until the script swaps the tile in. (7) The page's contents list moved
from under the strip to straight under the opening words, as the About page's pills (Bill: "links to different
sections ... like we do for the about page"): the way past the strip comes before it. All held by the same test, each
proven red. (5) and (6) must reach `strip_page.py` too.
(8) "TOO FAST", AND THE GRIP (Bill, the same day: "the plane moves too fast when sliding it ... isn't there a slider
symbol that we can put on the vertical line that's attached to the plane"). A picture drag covering the whole 24 km
approach was ~25 m a pixel, the land streaming ~10x the finger: now a full-width drag is a THIRD of the approach
(three swipes land it, any screen). The slider and drags set a target the plane EASES to (~0.2 s; Fly it, the place
buttons' glide and reduced motion exact), so a flick glides. The knob's symbol now also rides the plane's vertical
line (`.grip`, `aria-hidden`, `pointer-events: none`: the whole picture drags; the slider is the accessible control),
halfway to the ground and always just below the plane; pinned to the ground it COVERED the plane on the runway (the
test caught it at 1366, landed). A sideways nudge on arrival, three times, gone once used or with reduced motion.
Each proven red. A preflight left running while files change is stale AND shares test ports with a manual run: stop
it (every `sh.exe ... preflight.sh` root and child; the preview server is a different node process) and run it once,
at the end. (8) must reach `strip_page.py` too.
(9) TWO BUGS FROM THE BLENDER SESSION'S PREFLIGHT, relayed by Bill: Hounslow's chip (57-63 dB) was `#ad3050`, "65 dB and
up", because the chips were picked by rounding each place's loudest figure to the NEAREST 5 dB while the slider and the
key round DOWN (now `#ed7355`, the 60 band); and `.approach .boing` also matched the SVG contour labels
(`<g class="lbl boing">`), whose `translate()` its transform replaced, so a label flew 3,373 px to the strip's corner as
the plane crossed it (now `.approach .readout .boing`). Both checks were written first and failed on the real bugs:
each card's colour against the page's OWN key for its range's top rounded down, and the label's position measured
against the TRACK (the camera follows the plane, so screen positions move anyway). Also mine: the grip covered the start
of a height mark's label ("250 m" read "50 m"); the mark under it now hides, held by a check, proven red.
(10) ONE DRAG MUST BE ABLE TO LAND IT (Bill: "I have to drag to the end of the page and still don't reach the end"). A
third of the route per picture width could never land the plane in one drag. Now `pull()`: from where you grab to the
WINDOW's edge is the rest of the route that way, slow near the grab (8 m a pixel) and faster the further you pull, on a
cubic (squared ramped up too early on a phone, where ~200 px hold all 24 km: a 60 px drag moved 2.9 km). Checks: 60 px
moves under 6% of the route; a drag to the left edge lands it; one to the right edge returns it (proven red on the
third-per-width drag). `APPROACH_STRIP_PORT` runs the test beside a preflight that holds 8946.
(11) THE FEEL, TUNED (Bill: "moves a bit more while dragging, not too much but an ideal level"): the share of the route
for the share u of the reach to the window's edge is `0.45u + 0.55u^2`, the same on every screen: a tenth of the reach
~5%, halfway ~36% (the cubic was ~15-22% halfway, slow then a lurch; an even spread, 50%, was the "too fast" one). The
test holds a tenth under 8% and halfway at 25-45%, proven red on both of the old curves.
(12) THE HANDLE IS THE POINT OF CONTACT (Bill: "the slider object on the vertical line is the main point of contact for
sliding"). Only the handle drags now (the picture does not: a phone scrolls over it); it has a grab cursor, a 64 px
target round its 40 px knob, and grows a little on hover and while held. While held it stays UNDER THE FINGER: the camera
is placed so the plane is drawn where the finger is (`anchor`), the land scrolling beneath at `pull()`'s rate, and on
release the plane eases back to the middle (`ANCHOR_S`). Checks: under the finger within 6 px (3.9 px at the strip's east
end, where the view is held for the first pixels), back in the middle once let go, a drag elsewhere moves nothing, the
cursor and the wide target; proven red with the plane kept in the middle and with drags starting anywhere. Two test
hygiene lessons: read a "before" only once the plane is still (a first run read it mid-ease while a preflight competed
for the machine), and the hint and the lede must say what drags ("Drag the round handle under the plane").
(13) LONDON MUST NEVER SLIDE WITH THE HAND (Bill: dragging back to the start "moves the London landscape with it").
Two causes, both from keeping the handle under the finger: the held plane still EASED towards its target, so for a
moment the view moved the land to keep the lagging plane under the finger; and near the start little route was left for
a lot of screen, so the plane moved through London slower than the finger moved over it. Now a held drag is exact (the
slider keeps its glide), `pull()` never gives less than the ground under the finger (`mpp / k` metres a pixel), and at
the start or the runway the handle stops and London with it. Checks sample the track's position all along drags from
Kew both ways and from Battersea back to the start (the case Bill hit: Kew alone never needed the floor, so a test of
Kew alone passed WITHOUT it), plus the end stop; each fix proven red on its own. Waiting for "still" before grabbing
matters here too: easing 24 km takes ~2 s, and a handle grabbed mid-ease rightly snaps to the end.

## SEARCH ENGINES AND LANGUAGE-MODEL TOOLS (2026-11-02)

Bill asked why Google is a top referrer when he cannot find "Sky Score" on it. Measured that day: GoatCounter
counted 24 Google referrals 20 Oct-2 Nov, 10 to `/` and ~14 to area pages in 11 areas (Leeds twice). `site:skyscore.co.uk`
returned 5 pages of results; a district page (TW10) already showed for "how many planes fly over TW9 Kew a day"
a day after `sitemap-planes.xml` was read; "hackney noise liveability score" put `/map/` (its ranking-table text)
second, above the Hackney area page. The bare name "Sky Score" returned ten pages of Sky Sports and a Hasbro toy:
no SEO wins that query, which is the rename's marketing case (memory: the rebrand file's 2 Nov Google test).

Built the same day: a BreadcrumbList on every area page, /open-data/ and every planes page, from ONE helper
(`build_area_pages.breadcrumb_ld()`), held by `tests/test_breadcrumb_ld.py` to the visible breadcrumb (every item but
the last is a link the visitor sees, same words and order; the last is the page's canonical). The `/area/` index
has no per-city anchors, so a city is left out of the trail rather than given an address it lacks. Search engines
treat markup that disagrees with the page as spam: hence the rule, proven red on six synthetic defects. The front
page carries Organization + WebSite (no price: the wording gate reads every JSON-LD block for prices).
`/llms.txt` (llmstxt.org shape; `meta-deploy`) joined the wording gate as plain text (`published_texts()`, only
`llms*.txt`: robots.txt's comments rightly name the AI crawlers); `tests/test_llms_txt.py` holds its coverage
sentence to how-it-works', its links to the sitemaps, and its one outside link (the methodology on GitHub).

Deployed the same afternoon, two misses caught by the drift check rather than by reading. (1) /open-data/ is uploaded
by `open-data-deploy`, NOT `area-deploy`, though `build_area_pages.py` writes it: a change to the area builder's
templates needs both targets, and the deploy list handed to Bill had left it out (drift: "open-data/ differs").
(2) The drift check listed robots.txt and sitemap.xml but not `llms.txt`, so a missed or stale upload would have
passed; it is now a surface, held by `test_the_drift_check_compares_it` (proven red). The live pages were then put
through `breadcrumb_faults()` itself (fetch, then the repo's check), which reads what a crawler reads.

## BOOK A DEMO, MADE CLEAR, AND THE WAYS INTO THE PLANES PAGES (2026-11-02)

Bill, after seeing arcive.ai (a business-only site whose hero's main button is "Request a demo", repeated as a
closing section): "can we not have book a demo more clear on the frontpage?" Ours was one orange text line at the foot
of "Who it is for", about three screens down at 1366 px (his 30 Oct cut from three spots to one). Advised against
copying the hero: two-thirds of front-page views are home-buyers, whose action is "Check yours". Built his "do
recommended": the business card's filled button is now Book a demo (`card`; Read the docs moved to its text link, the
card's Pricing link dropped: the bar and footer carry it), and the line became a dark closing band, "Bring your own
postcodes", with an orange button (`band`). Never the bar. The ~6% engagement read to ~20 Nov needs a footnote: the
page changed on 2 Nov.

The same day Bill noticed the planes pages are reachable "only by direct link". Measured: the 464 district pages and
the index were linked from area pages only (1 Nov), and the Heathrow consultation pack from the planes index ONLY
(area page, district page, index, pack). Not a decision, a gap, for a pack built for the consultation's drop-ins.
Built: a line on every Heathrow district page (230) and on the 32 councils' area pages straight to their own pack page,
and in the front page's planes answer "Every postcode in TW9, sector by sector" plus the pack while it is open; and
"Planes overhead" in the front page's and the map's footers. Each reads the `consultation` entry the planes builder
writes into `data/planes-districts-by-council.json` from the pages it built, and the answer links a district only
if that index lists it, so no link can point at a page that is not there. The pack link sits in the planes answer, not
in "Have your say": that registry holds outside bodies' verified pages, prints in the street report, and its test pins
one dated link. Seven mutations, one per rule, all turn their tests red.

## DESCRIBE WHAT YOU WANT, AND THE PLACE LIST (2026-11-02)

Bill asked for Find areas to search "like other websites", then, offered a place-name list, a hosted search service
or a "describe what you want" box, picked the last two and added: "without imposing on privacy concerns". Both hosted
routes send what visitors type to a US company (a privacy-policy change, legal batch 2), so neither was built. Built
instead, all in the browser: `js/find-words.mjs` reads a sentence with fixed rules into Find areas' own controls (a
region, the nearest price step not above the amount, the six avoid/want choices; "quiet" means both noises; a want
said with "not" is never read as the want), and the page says back what it read and what it did not. The controls
stay the truth, and nothing it does can produce a figure. The postcode box got a native `<datalist>` of the names it
answers (council areas, regions, cities), from the rows the page already holds.

Held by `tests/find-words.mjs` (seven mutations, all red; two survived the first run and each taught a rule: words
for a choice the tab does not offer must be given back, and "under 450" must be given back rather than swallowed) and
`tests/front-page.mjs`, which types a sentence and checks the controls, the words shown back, and that no request or
address after typing carries the words. The leak check looks for a nonsense marker ("zebrafinch") and the price,
never "station" or "quiet": data files the map fetches can carry those in their names.

FOUND THE SAME DAY: `tests/planes-model.mjs` (the planes answer's rules since 2026-10-26) was never run by preflight.
Nothing listed it, so 26 Oct to 2 Nov it held nothing. Registered in `scripts/preflight.sh` with `find-words.mjs`. A
scan of every `tests/*.mjs` that no gate names found only tools besides it (loadtest, rehearse, store-screenshots).

## The company LinkedIn page (2026-11-03)

Bill made a "Sky Score" company page on LinkedIn on 2 Nov and asked for it on the site. Of three placements offered
(main pages; every page; About + search engines only) he picked the main pages: the front page's footer and its
Organization `sameAs`, both full-map footers and /about/'s "Get in touch". Not the 566 generated area and planes
pages, because the sitemap dates a page by its last commit, so one footer link would re-date every page to today for
nothing a reader would call a change (search engines are told `lastmod` means a real change).

Built like the booking link: ONE holder (`js/count.mjs` `LINKEDIN_URL`), every copy held to it by
`tests/test_linkedin_company_link.py` on the files the Makefile uploads, so the rename (the page is named for the
product) is a one-line change plus whatever the test names. A plain link only: LinkedIn's follow button is a script
that sets its own cookies, and the pages allow none. Counted as `<page>-linkedin` through `WATCHED_LINKS`; on /about/
it sits beside Bill's own profile, relabelled "Bilal on LinkedIn" so the two are not both called "LinkedIn".
Four breaks proven red: a stale copy, the phone footer's copy gone, `sameAs` dropped, the count removed.

## The YouTube channel (2026-12-19)

The map-story Shorts went up on the channel @cubitt33 from 13 Dec, whose header links underflight.app; the site did not
link back. The 19 Dec read (claude.ai/artifact/Qa4kia1eGGhWdJ7onXQpVK) found youtube.com had referred 2 visits against
~10,600 Short views, so the case is not traffic either way: it is `sameAs`, which tells search engines and assistants the
channel and the site are one brand. The channel was named "Bilal | Your area in maps"; Claude renamed it "Underflight |
Your area in maps" in Studio first (Bill's ask; 1 of YouTube's 2 name changes in 14 days), then Bill's pick A: the
LinkedIn page's places exactly, held the same way (`YOUTUBE_URL`, `tests/test_youtube_channel_link.py`).

Two choices of its own. The link is the channel's ID (`/channel/UC...`), never `/@cubitt33`: a handle can be changed
(twice in 14 days), the ID cannot, so the holder never moves; and the handle names the company, which only privacy and
terms name. The test also refuses any YouTube embed on a published page (an iframe sets YouTube's cookies; About's
hackathon film is a link out for the same reason). Four breaks proven red: the @handle on About, `sameAs` dropped, an
embed, one map footer's copy gone. About's 16f count now ends `about-linkedin`, `about-youtube`.

## Three short films on the front page (2026-12-24)

Bill picked a shelf of the channel's Shorts on 19 Dec, then on 22 Dec layout B of Stitch's three: the heading beside three
pictures, before the dark planes band. Built on branch `film-shelf`, released two days later on master.

- **Links out, never a player**: an embed sets YouTube's cookies. Each card opens its own Short; "All on YouTube" is the
  channel's second link on the page, so `DECLARED` in `tests/test_youtube_channel_link.py` says 2 for `home/index.html`.
- **The pictures are ours, not the films' covers**, which read as another website here. `scripts/render_film_posters.mjs`
  draws them in the site's colours. They are served as immutable, so a changed one, once live, is a new folder (`v2`).
- **Two films are left out on purpose** (`LEFT_OUT` in `tests/test_film_shelf.py`): the night flights one, because the DfT
  withdrew the report behind two of its figures on 17 Dec 2026, and the third runway one, whose first line says the
  consultation closes on 22 December. Read a film's own words before adding it: nothing on the page can correct them.
- **`FILMS` in that test is what YouTube said on 22 Dec** (title and length). No gate asks YouTube, since a gate must not turn
  red on someone else's server, so a film renamed there is changed in the page and the test together.
- The one figure, 508,000, is the CAA's for 2025 (ERCD Report 2601, Table 12), so its line names the source and the year.
- Counted by name, `front-film-<which>`, once a page view like every other control.
- **The heading says why to watch, not what is on the shelf** (Bill's pick, 2026-12-25, claude.ai/artifact/BgNtFkEFaCMMNStdKkUpPb):
  "What a viewing won't tell you." replaced "Planes, noise and clay, in under a minute each.", whose "clay" meant nothing before
  the third card. It is true of all three (a noise line, runways that swap at 3pm, whether cracks are subsidence), so a film
  that joins must be something a viewing cannot show. The button follows the films in the markup: a phone had it above them.
  From 900 px it stands under the heading, the pair centred against the films (`tests/one-postcode.mjs` measures both).

### The sample street report is a READER of every file the report reads (2026-11-03)

`home/reports/sample-street-report-kew.pdf` is a stored render of `js/street_report.mjs`. The 1 Nov CAA roll moved
every page and the live report, but the sample went on saying "the CAA's model of 2024" and "ERCD Report 2501":
`measure_covid_understatement.py`'s edition check read a hand-kept list of three text files. Now
`tests/test_public_wording.py` refuses an old edition in every published page, PDF and module (found from the
Makefile, so a new file is held because it is published). Regenerating showed a second drift: the report had grown
(nearest station, air measured nearby, have your say) to TWO pages; fitted back by layout only (margins 10/14/8 mm,
`MAP.h` 345 -> 290, notes 7.6pt). A stored PDF cannot drop a time-limited line: regenerate it after any `until`.

**That sentence was prose only until 2026-12-14.** Rehearsing the Heathrow consultation's close (every dated surface
built as on 22 and on 23 December into a scratch folder; the 22 December build equal to disk byte for byte, so the
difference was the close alone: 286 pages, each by its builder's `--write`) found the one surface no builder rewrites:
the Kew sample's page 2 said "Heathrow's expansion consultation, open until 22 December", and nothing would have gone
red on the 23rd. `tests/test_stored_pdf_dated_links.py` now reads every PDF the Makefile uploads
(`test_public_wording.published_pdfs()`) against `HAVE_YOUR_SAY`'s dated links on the UTC day, as `haveYourSay()` does.
Its rule compares with ALL whitespace removed (Bill's pick A): pypdf reads the sample as "22 Decem ber", so an exact
match found nothing in the real PDF on 23 December and would have passed (measured), and the wording gate's own
collapse-to-one-space misses it too. The code review the same day added the same family's other forms: a regenerated
PDF could print a ligature, a curly apostrophe or a soft hyphen where the registry types plain text, so both sides are
folded (NFKC, quotes straightened, U+00AD dropped) before the whitespace goes. Proven red: the real PDF as 23 December;
an exact-match, a one-space, a whitespace-only (on each typography case) and a last-day-closed mutant, each caught by
its own test. A dated entry the parser cannot read fails it (`until:` counted).

**The close itself, 2026-12-23: a rehearsal that builds the pages has not run the tests on them.** The builders did
what the rehearsal said (253 planes pages, 32 area pages and the front page: 286), and one gate still went red on a
right page: `tests/test_home_links.py` asked for a link to `#planes-band` every day, and the "New" pill that carried it
goes with the consultation. It now asks only while the pill is there (red on a pill that loses its link). The next
dated surface: rehearse its last day AND the day after with the whole suite, not the builders' `--check` alone.

**And a scan for one phrase proves one phrase.** The close went live at 15:53 saying "which closed on 22 December 2026"
with "Heathrow's consultation page: how to respond" two lines under it, on all 33 consultation pages, and "for anyone
responding" in 27 descriptions. The rehearsal, `pack_state()`'s test and the check of 602 live files had each looked for
"open until"; a screenshot of one live page showed it. Those words were typed into the template beside the one that
moves. Now `pack_link_says()` and `pack_description()` choose them by the date, and
`test_nothing_the_builder_writes_invites_a_response_once_the_consultation_has_closed` renders the hub, a council page, a
district page and the front page's band on the last day and the day after, against a family of words (`ONLY_WHILE_OPEN`):
each must invite on the first and none on the second. Red on the wording that shipped, on a band that never closes and on
a line that closes a day early (that mutant passed the first draft, which asked only that each page still invited).

### The clutter audit and the `declutter` branch (2026-11-03)

Bill: "Can we do an audit of all our web pages to see if there is clutter like this", then "do the proposed fixes".
Every page type measured on the live site at 1366 and 390 (screens tall, words, first-screen words, links, buttons,
destinations linked 3+ times), then each looked at whole: claude.ai/artifact/DKt7s7H8JZjUotbqvpbXN6. Done on `declutter`:
- **How it works** 9 -> 6.3 screens (14.6 -> 9.9 on a phone): every heading and its opening words stay open, the detail
  behind "Read more" pills (`details.more`); a "short version" UNDER the approach strip (Bill wanted the strip straight
  after the opening words, 26 Oct); the credits one line open, the full list one click away (the OGL asks to include
  OR LINK the attribution). The strip is 2.1 of the 6.3 screens by design; the audit's "about 3" forgot it.
- **Bay Area** 7.7 -> 4.9 (12.3 -> 7.4): each city's route sentences behind its own expander (the summary names the
  kinds, "Landing · Departure"), rows on one line from 760 px, "How to read this" behind one disclosure.
- **The planes pages' cells**: the band bar (`docs/lessons/in-progress-measurements.md`).
- **About** 6.3 -> 5.8 (9.8 -> 8.8): "Who it's for" one line (above). Its "blank gap" was lazy talk photos in a
  full-page capture, not a defect.
- NOT done, and why: **Pricing**: the audit's two items ("Buying or renting" box, the example's fine print) were the
  FRONT PAGE's (NOW.md's ~20 Nov list), misread onto Pricing; the rest of its length is prices and terms, which a
  buyer should never have to click for. **API**: the repeats are the hero's three buttons and the numbered "Get
  started" steps, each inline where it is needed. Lesson: before proposing a cut, find the thing on the page.

### The answer, the box and the arrival (2026-11-04, evening)

Bill's five points after the first release, and what each turned out to be:
- **"I don't see the animation"**: Windows' animation effects were off on his PC (`SPI_GETCLIENTAREAANIMATION` false), so Chrome said
  `prefers-reduced-motion`, and the page did what it was built to. He had seen it in the mock-up by pressing its own Motion switch.
  Check the setting before suspecting the code. The gap it exposed was real: such a visitor could not ask for it at all, so Play.
- **"It doesn't look smooth"**: measured, four stages over a second, and a layout shift of 0.133 on a phone, the example pushing the
  map down. Reserving the frame took it to 0.008. A desktop-only look said 0.006 and would have called it fine.
- **The still**: caught mid-fade, it showed no noise at all. The new picture's crop removes the credits the frame carried, so they
  are a caption now: cropping a film frame is a licensing step as well as a design one.
- **The answer**: 495 words, most of them the same grey as the findings. Moved, not cut, then drawn.
- A screenshot found what 405 passing checks could not: `text-transform: uppercase` had made the chart's caption read MG/M³ on the
  LIVE walkthrough, a unit a thousand times too big.
- Live-only gates see a release only after it ships: the e2e accessibility scan waited for `#ans-example`, which the compact example
  hides, so it could not reach the new page until a later preflight. When a selector a live test waits on changes, run that test
  against the live page straight after the deploy.

### Front-page-v3 step 2: the two-column hero (2026-11-04)

Bill brought the rework forward ("deploy the frontpage and website changes today"), ending the ~20 Nov read at 12 days: the
counts are frozen in Desktop `Sky Score Marketing\engagement-read-2026-11-04.md` (+ `.json`): 52 of 87 front-page views
acted since 23 Oct (60%) against 35 of 104 before (34%). Small numbers; read them as direction only.
- **The intro is gone, and with it everything that served it**: `.is-intro`, `leaveIntro()`, the inert map, `data-map-inset`,
  "Or explore the map" (`front-explore`, 1 click in October) and the "Try" row (the walkthrough's step 01 does that job).
- **A descendant rule written for one SVG catches the next one.** `.hero svg { position: absolute; inset: 0; width: 100% }`
  stretched the new tick icons over half the page; the unit tests were all green and only a browser click (Playwright:
  "svg intercepts pointer events") and a screenshot showed it. Now `.mapwrap > svg`.
- **`align-items: start` from the desktop grid survives into the stacked flex column**, which shrank the map to 190 px and
  let the panel run past the screen at 390. Stacked says `align-items: stretch`. Found by measuring the boxes.
- **A panel that stops floating needs its old height rules gone**: nothing caps it now; the map column is `position: sticky`,
  so a long answer scrolls past a map that stays in view.
- Measured at 390: tiles end at 608 px (first screen 844), no sideways scroll, 9.2 screens (10.7 with step 1 alone).
- The free quota left with the old business card (the mock has none), which a backend test caught; Bill then asked for
  it in the developers band, so `test_the_front_page_quotes_the_enforced_free_quota` is strict again and reads any shape.
- **The API animation** (mock claude.ai/artifact/VgTpCjGHZHMLhz1zYFPNpM; Bill picked C of three, built the same day). The band's
  samples named a point in Kew and the example a postcode in Kew, with different figures, so an animation of one over the
  other would have shown an answer the request never got. `writeAnswer()` (`showDev()` until 2026-11-05) rewrites the samples to the example's own point
  instead of adding a third lookup. The mock-up's measuring caught two slips before Bill relied on them: version A still
  showing C's tiles, and a note calling C the tallest when B was (608 px against 576).
  Bill then tried it and saw the timing was off: the number lit on leaving and the card only on landing, about half a second
  later, with the next number already lit. Now one figure at a time, all changing in one frame, with no transition on either
  side (a fade on one side is a lag). The flying chip went too: once a card's figure appears as its number lights, the chip
  would only arrive at a figure already there. Bill also saw the curl box move while Python's and JavaScript's held still: the
  caret was an inline box inside the text, so it was a place to break, and the one long unbroken URL re-wrapped as it typed.
  Absolutely placed, it is out of the flow, and text and hidden remainder wrap as one. A test samples every painted frame
  and holds lit number == lit card, figures shown == number lit + 1, and one height, in each language and at 390.
- The mock's gliding plane was NOT built: Bill, on seeing it, "the plane isn't clear so maybe remove that".

### Front-page-v3 step 1: the lower page (2026-11-03, branch `front-page-v3`)

Built from Bill's mock v8 (version 12). Three rules decided the build, each now held by a test:
- **No figure typed below the hero.** The walkthrough's noise, air and planes steps are WRITTEN from the example answer
  the hero already fetches: `home-engine.mjs` `exampleAnswer()` makes the example's postcodes.io + `/v1/environment`
  pair once and both the hero and `js/home-sections.mjs` read it (measured: a plain visit still makes exactly two
  lookups). The hero gives way when a visitor acts first; the walkthrough does not, because the lookup no longer
  belongs to `search()`. A deep link never runs the example, so the walkthrough asks for it near the screen (at
  1366 px that is at once: it sits under the map). Pure parts: `noiseRows` / `airPanel` (`tests/home-sections.mjs`),
  `planesWalk` (`tests/planes-model.mjs`).
- **The report picture is made, never copied.** `build_report_still.py` renders the top of the sample PDF's first page
  and records both hashes; `--check` reds when the PDF is regenerated (as the 1 Nov roll showed a stored file goes stale
  unseen), when the picture is edited, or when the page sizes it wrongly.
- **The dark band switches itself off.** `build_planes_pages.py` writes it from the council index's `consultation`
  entry: open, it names each council's pack page; from the day after `until`, the planes pages band. Its `--check` runs
  even where the tracks are missing (a stale band is a defect on any clone, never inconclusive). The mock's Hounslow
  table was NOT built: its figures would make the front page a fourth writer of planes figures (CLAUDE.md names three).
Also: front-page.mjs's search-tab checks are scoped to `.panel` (the page now has three tab lists, and an unscoped
Playwright locator fails strict mode on three selected tabs); an arrow GLYPH in a button's disc is text axe cannot
judge (incomplete), so the pills draw it in CSS; and a bash heredoc in the agent's shell turned a double backslash into a single one
inside Python sources, twice: write such edits as a script file, or build the string with `chr(92)`.

## The panel's whose-figure question (2026-11-04)

Reading the panel for the build showed Stitch's "Road noise is high" is the COUNCIL's rating while 71.8 dB is the POSTCODE's. Sampling 19 Kensington and
Chelsea postcodes found 8 under the guideline, SW5 9JZ at 49.9 dB in the same ward as SW5 9HP. Bill saw both wordings on those real postcodes and kept Stitch's
("explains it better"), with the fact-free council wording only when there is no figure. A one-line note on the group says whose rating it is. Flood, air and
transport ratings are council-wide too, and carry the same note.

Real data also corrected the mock-up: its "last sold" £1.81m was a sale Land Registry records as not a home. `soldFinding` skips those, so the live panel reads
£1,380,000, June 2018, under the label "Last home sold at this postcode". And the map's `.visually-hidden` had no rule (the class here is `.sr-only`), so the
notify form's label had been showing beside its box, live; only a screenshot showed it.

## Stitch, the palette and when a chart earns its place (2026-11-04)

Four rounds on the full map's panel failed: groups, charts in every group, thin bars, then the Breathe London chart on everything. Bill
kept Air and flood and called the rest confusing. The air chart works because three sources measure one thing. Forced onto figures with
nothing to compare it gave one dot for road noise, one for crime and three bunched planes, and restyling could not fix that. Stitch's
draft, briefed with "understand each finding within five seconds, no legend", put the finding first in plain words, and Bill chose it.

Asked then to match "what we've done so far", an audit found my briefs were wrong, not Stitch: `#f9f8f5` for `#f4f3ef`, an amber that was
in no file, Inter for Geist headlines, square corners on rounded pages. Only 7 pages shared the palette; the area and planes pages kept
an older family (`#c2410c`). `tests/test_site_palette.py` now holds the seven and makes every other page declare itself.

Stitch reported redrawing Pricing in the new colours. Its screenshot was byte-identical and its CSS unchanged. Its design system also
recalculates values (`#f4f3ef` returned as `#faf9f5`, JetBrains Mono as Public Sans). So Stitch gives the layout, the exact values are
applied by hand as variables, and a draft counts only once its pixels are measured.

## The API page, the shared band and the last pages on the layout (2026-11-05)

Bill's brief of 4 Nov: the API page "animated and interactive, like the front page", and the grey boxes of the About and How it works drafts made real. No overnight run happened, so it was built the next day.

The band moved to `js/dev-demo.mjs`, because a second page needed it and a copy would have drifted. Moving it found a bug that was harmless only because it ran once: the samples took a new latitude and then a new longitude, one
`replaceAll` after the other, so a new latitude holding the old longitude's digits had its middle rewritten. On the front page that ran once, for one point. A form runs it for every postcode sent.

The brief listed a 429 as a case to handle. It cannot be. API Gateway's error replies carry no `Access-Control-Allow-Origin` (`GatewayResponses` set only HSTS and nosniff; checked live on the 403 for a missing key), so the browser refuses to
show the status and `fetch` rejects. The failure's words say the API may be busy instead. Read the reply a browser actually gets, not the one the server sends.

Probing the live route before writing a word found what a stub of one postcode never would: ZE1 0AA answers as ZE1 9ZZ, EX1 1HS holds NO2 alone, and the Isle of Man and the Channel Islands come back from postcodes.io as 200 with a null
latitude. Those real answers are the test's fixtures, so the shapes are the route's and not my idea of it.

The tiles were a fixed three columns, right for the front page's one example and wrong for an answer holding two figures: `24 µg/m³` wrapped at 390. `grid-auto-flow: column` with `grid-auto-columns: minmax(0, 1fr)` makes the columns follow the
answer, on both pages.

"How it grew" across the page was Bill's question mid-build, and it took four rounds of pictures, each tried in the browser on the real page while preflight held the repo. Seven steps in one row came to about 140 px each, so they alternate above and
below the rail. He chose cards over more air and over the film in its own row, then added his talks ("an important part of the Sky Score story", reversing his own "product steps only" of 24 Oct), then kept the film in the timeline. Ten steps squeezed the
film's label into a thin column, so moving it was the obvious fix and the wrong one: he wanted it there. Twelve columns with a wider first card gave it room, made the first step read as the start, and came out shorter than the film underneath (763 px against 931).
The dates moved the order: the AI Tinkerers talk (22 Sep) came before the routes were redrawn (about 26 Sep). Read the dates, never the order things feel like they happened.

Live, the rail did not last the day. Bill asked for it bigger, and a card could not widen: ten cards share twelve columns, so only the type can grow. Bigger type did not win him over, so Stitch redrafted the section as four shapes, and he picked the three-column grid and asked for arrows, because a grid alone loses the order. A row's end returns under the row to the start of the next, as a line of text does; a snake would have kept the lines short but made the middle row read right to left. Stitch's flight-path draft was reported finished with its text overlapping. Three fresh prompts worked where `generate_variants` timed out. Bill then asked for a link to each section: one per step, on the step's own words, because a second link to `/prototype/` would have pooled two places under the one `about-prototype` count, and broken the exact list in `tests/front-page.mjs` 16f. He meant the page's own section links, which sat at the top and scrolled away, and asked for them to stay in view: the step links stayed too. A sticky bar cannot leave its parent, so it moved from `.opening` to be a child of `main`, and `scroll-padding-top` on `html` keeps a heading and a Tab stop clear of it.

A review on 6 Nov, before the final preflight, found three checks in that gate that could not fail, past 26 deliberate breaks. "With the dashed line" only asserted that arrows were absent, so removing the line passed. "Comes back to point down" read the box and the picture, and the box of a return arrow spans the whole row, so a head at the wrong end passed: where a head sits is `background-position`, which nothing read. "No arrow anywhere else" skipped two steps. Each now reads what it names, proven red six ways. The breaks had been chosen by the same session that wrote the checks, so they tested what it thought of. The review also moved the AIP step's link from `#data`, where those words sit in a closed fold, to `#credits`, where they are open: a test that an id exists cannot see that.

Bill then asked for About's links "filled or orange". On the real page six filled orange pills, which stay on screen the whole way down, were too bright, so orange moved to the hover: the same colour, one pill at a time. Stitch was not used: this was a question of exact colours, and those come from the repo. Plain `--orange` cannot be text here (2.4:1 on the light backgrounds, 3:1 needs a large type size), so text links are `--orange-ink`, which reads 4.67:1 at worst on the warm cards and only 3.46:1 on the dark band, where the links stay white. `a:hover` was already `--orange-ink`, so links already that colour needed a hover of their own or hovering would have changed nothing. A read straight after moving the pointer saw the old state: a hover change lands on a later frame, so the check polls.

The front page stopped reaching postcodes.io on arriving (Bill's yes, 5 Nov; built 6 Nov). The 5 Nov legal note had found the live page looking the example up at every load, before a visitor did anything, where privacy s2b covers a search. `/api/` already held its point, so `EXAMPLE` moved to `js/place-box.mjs`, which both pages load, with the one field more the front page reads: the search reads four fields of postcodes.io's answer, no more, so holding them holds the whole answer. Two tests held the example back by delaying postcodes.io. After the change they would have gone on passing while holding nothing, which no failure would ever have shown, so they now hold `/v1/environment`. The test stubs also held another point (51.4713 against the real 51.476982) that nobody had asked about: a stub's figure is a claim too.

A review then found what every test had passed: `<link rel="preconnect" href="https://api.postcodes.io">`, added for that very lookup, still sat in the page. A browser opens that connection on arriving, so the visitor's address reached postcodes.io with no request to see, and the check written for this change watched requests. When a change removes a dependency, grep its host name, not just its calls. It also found the first wording overclaimed ("a place name never leaves the page": Check sends any text no row matches), and that the outside-our-regions wording keyed on the aircraft field, which is `modelled` whatever the city. Rather than add a branch to tell the two apart, the general sentence stopped naming DEFRA, so it is true in every state.

Suggestions went onto the same two boxes. While typing, only text shaped like the start of a postcode is sent, so "kew" and "b1 flat 3, high street" are not. At 320 wide on `/api/` the Send button wrapped under the box, and a hint would have sat over it, leaving a reader who typed anything else unable to press Send; that was caught reading the test harness before writing the code. The list then showed "SW5 / 9AA" on two lines at 320, with every check green: the word "Postcode" took the room, and only a screenshot showed it. On a box that takes nothing else the word says nothing, so it went. The first check for that could not fail: it guessed at a line height the browser reports as `normal`, two lines fitted under the guess, and only a deliberate break showed it (one miss in thirteen). It now measures the text's own line boxes.

The Bay Area's map keeps its own inks: they carry meaning, and only its page moved to the palette.

A second review found ten more, all on `/api/`, and three were one defect. `ask()` returned for "already on show" before it cancelled anything, so a press that needed no request left an older one running to overwrite it, kept an old problem on the status line, and the sibling test for "already on its way" swallowed a press of the example, which is the only thing that can play for a reader who asks for less motion. A shortcut placed ahead of the cleanup skips the cleanup: the cancel now comes first. The run on arriving stayed armed after a press, so on a phone, where the form stacks over the band, scrolling down to an answer restarted it mid-read; `playDev()` now ends that wait for any run. The band measured 0.10 of layout shift at 1366 and 0.057 on a phone with the reply held 800 ms, in three steps: the tabs and the form when the module ran, then the answer. It sits near the top here, where the front page's is far down, so the same band needed room kept only on this page. The room has to be in CSS, since the shift starts before any script runs, and `@media (scripting: enabled)` keeps a reader without scripts from getting a gap; `.no-answer` gives it back when nothing is coming. The heights are the example's own, measured at eight widths, and `tests/api-demo.mjs` holds the shift at five. The line telling a reader to type a postcode moved into the form, so it goes where the form goes. If the module itself fails to load, nothing can give the room back and the band keeps a blank gap: left knowingly, since nothing false shows and the samples still do.

A code review before preflight found ten points 141 green checks could not see. The page looked up the example on postcodes.io at every load, so a visitor's address went to a third party before they did anything, which the privacy policy
does not cover: the example is now a held point, and only the API is asked. A surveyed-quiet road was called missing, because no fixture carried the bound (NG11 8AH does now). "Copied" stayed beside a request that had changed. A press
cost two calls against a route throttled for the whole site. Reading the previous point back out of the page was fragile: a whole degree, `-2`, also matches `eu-west-2`. And the accessibility scan met /api/ mid-run, as it once met the front page.

## A search sent while the front page loads (2026-11-08)

The search box is bound at module level, and `<script type="module">` runs before `DOMContentLoaded`, so the box works
from the first frame while `load()` is still fetching the map's data. Recorded on 7 Nov as "a search sent before the map
loads can be blanked by the example's lookup"; a probe on 8 Nov (borough-extra.json held 3 s, NW1 7PJ searched at
once) found it worse: the search never reached the example at all. `cityOf()` read `state.extra` while it was
undefined, threw inside `search()`'s try, and the catch said "Could not reach the data just now", which was false; a
council name fell through `rowFor()` (no rows yet) to "not found". Behind that, the defect on record: the example's
`search()` took the newest `searchSeq` and cleared the answer, lead and pin BEFORE `stale()` asked `example && acted`,
so a visitor's search on its way went stale and the example stood down too: neither showed.

Fix: the submit handler holds the latest early search (`early`) until `load()` sets `booted`, says "Looking it up..."
and ends the example's frame; `load()` then runs it after any deep link's own search, so it is the answer left on
screen, else the example on a plain visit the visitor has not touched. `search()` returns at once for `example &&
acted`, before it changes anything. Why not have `search()` await a ready promise: `bootFromQuery()` awaits `search()`
from inside `load()`, so a search waiting for `load()` to finish deadlocks every `?postcode=` link. The test sends each
search with `#map .boro` provably empty (a state reached on purpose, not by luck).

## "All the detail", option 1 (2026-11-09)

Bill picked option 1 of the fold mock-ups on 8 Nov 22:35: the picture of what is within 1 km, then cards each the nearest of
something, then the four rows. Three things learned building it:

- **A cap is not a count.** `/nhs` and `/transport` send only their nearest five of a kind (`MAX_RESULTS_PER_TYPE`, `[:5]`),
  NaPTAN's fallback four. At SW11 1AA all five doctors and all five pharmacies sit within 650 m, so the mock-up's "5 doctors
  and clinics within 600 m" was a floor read as a count. `placesByKind()` marks `mayBeMore` when a source sent its whole cap
  and all of it is within reach; `countWords()` then says "5 or more" (Bill: "you do it"). The caps are read from the Lambdas
  by the test, never retyped.
- **Moving a container moves its test, never blinds it.** Line status got its own card, so its rows left
  `#postcode-transport-data`. `tests/failure-path.mjs` counted status rows there; left alone it would have passed on an empty
  box. It now reads both containers. Likewise `keepPanelOpen()` opens the new cards: a closed `<details>` keeps its text out
  of innerText.
- **The mock-up's words need checking against the data's.** "Health centres" in the mock was OpenStreetMap's `hospital` tag
  (Bridge Lane Health Centre is tagged hospital), so the line says "Hospitals"; the mock's airport card led with Heathrow, but
  the nearest is London City, and the card names the nearest.
- **A late answer must not touch shared state.** A low-effort review found `fillDetail()` resetting `_detail` to the
  request it was handed BEFORE asking `isCurrentSearch(req)`: a late answer from an earlier search wiped the answers the
  current search already had, and the station card hid. The guard now comes first. `tests/detail-near.mjs` lifts the real
  `fillDetail()` out of index.html and plays current, earlier, current; red without the guard.
- **On a phone, one card a row** (Bill, 9 Nov: "do what's best for the phone view"; live 21:25). At 390 a half card is
  about 170 px, too narrow for its list, so an open card took the row (`[open]` spans both columns) and left its neighbour
  beside an empty half. Rejected: `grid-auto-flow: dense`, which pulls a later card up into the gap, so cards nobody touched
  move and the order seen stops being the order read. The face is a row instead, its figure on the right. My first build
  put an open card's chevron halfway down its list: an absolutely placed `::after` sits against the nearest POSITIONED
  ancestor, which was the `details`, so `top: 50%` meant half the open card (111 px on a 56 px face, caught in my own
  screenshot). The summary is now `position: relative`. `tests/uk-city-panel.mjs` measures every visible card against
  `.dcards` and the chevron against the face at 390, red on each half.
- **DEFRA's style server times out on preflight days.** `noise legend == publishers` (`check_noise_legend.py --live`, a 30 s
  read, no retry) failed in three full runs on 8-9 Nov and passed alone every time; one probe answered in 0.2 s and the
  next hung 90 s. Bill's call each time on 9 Nov: deploy and push. Proposed: one retry, then INCONCLUSIVE rather than FAIL.

## The full map's answer card (2026-11-08)

Bill read the findings-first panel (4 Nov) for SW11 1AA and asked for it simpler: "keep to road noise is high or aircraft
noise is high and then add the detailed explanation in more detail", then "we want any user to understand it, and choose
visuals where applicable". Five rounds followed: three mock-ups of my own (A, a line per finding, picked), two rounds of
Stitch (S1-S4, V1-V4, F1-F4; V3 picked, F3 with F2's edges recommended), then a working mock-up the build copied.

What the rounds found, kept as rules: the site has NO green tint (my V3 brief invented one; F1/F2 stay in the palette);
"Road noise: moderate" alone reads as the postcode's level, so a council's rating says "<council>-wide", once per section
where every tile is the council's; Growth showed as a 2.6 bar while counting 0 for Balanced, now "not counted for this
buyer"; a score needs a comparison to mean anything, so the city's council areas sit under it on one scale (recomputing
them from the open-data CSV's ROUNDED parts moved Tower Hamlets 6.0 -> 5.9: compare against calcScores(), never rounded
parts); a tie names every council on it (Barking and Sutton at 7.1); SW11 1AA lies past the modelled final approach
(FINAL_TOP_FT 3,000; the nearest point would be 3,217 ft), which is why planeAltitude() says "Not under a final approach"
and the tile gives no height; the old fold contradicted the new verdicts ("unlikely to be a significant factor" beside 318
planes a day; a hand-typed council blurb saying noise "is a real factor ... use as negotiation leverage"), so the fold
keeps only its tools. Tests caught three real faults during the build: a New York road tile credited DEFRA (sources now
come from the caller), the City of London's estimated crime rate labelled "recorded" by the chart's unit, and a tile flag
named `council` breaking New York's wording rule (now `shared`). On a phone the sheet's sticky close button covered the
card's corner and Save: the card starts below its 36 px band there.

The first full preflight on the card failed on two tests that read the map's own code, both right to: one anchored on
`function crimeNote(extra)` whole, so an added option hid the thresholds it holds (anchor a parser on a function's name
and first argument, never its full signature); the other is the New York ratchet (`tests/test_us_city_branches.py`),
which caught `currentCity === 'nyc'` added for the word "boroughs". The answer was the panel's existing area rule (council
for the UK, borough otherwise), not a new declared branch. The run's third red was a DEFRA read timeout that passed alone.

## The answer card's pills, late answers, and the audit's M-3 (2026-11-10)

From `AUDIT_REPORT_2026-11-09.md`. **I-3**: a pill to watch and a good one differed only by a 7 px dot, orange or green
(1.82:1 apart in lightness), which forced-colours mode removes; a screen reader heard "Crime, button" for Westminster and
for Richmond. Bill picked A of two mock-ups (claude.ai/artifact/9fizwcmmDp59FWUDtzuCQh): the pills sit under "Worth a look"
and "Good here" (labels `aria-hidden`, since each button says it), each with a mark drawn in `currentColor` (! or a tick, so
forced colours keep the shape), and named "Crime, good here" (the visible words first, WCAG 2.5.3). B (marks only) was
rejected: a reader has to know the convention.

**I-4**: in London, Transport and Healthcare are drawn from the council's rating at once and again when TfL and the NHS
answer; `placeFinding()` replaced the slot's HTML and `tidyCard()` replaced every pill each time, so a tile someone had
opened shut and a keyboard user went to `<body>`. Now a slot drawn the same again is left alone (a `WeakMap` keyed by the
slot ELEMENT, which every search and profile draws afresh, so nothing carries over), a changed slot keeps its open tiles
and the focused tile (by finding and its place among those with the same finding: a planes slot holds one per airport),
and the pills rebuild only when their list changes. A pill's tile is looked up when it is pressed (`_pillTile`), because a
kept button would otherwise open the tile it was made with, detached by the redraw. The test holds `/transport` and
`/nhs` behind gates and releases them with the focus placed, red on the old code both ways.

**M-3 was not a defect.** The audit said a bad postcode pressed on `/api/` while a good one is on its way should cancel
it. The 5 Nov build chose otherwise and tests it ("a bad postcode leaves a good one on its way", "and that one still
lands"): a typo must not throw away a valid request, and when it lands the status line is about it, so the mark goes with
the words that explained it. Read the tests for a behaviour before calling it a bug: an audit reads the code, the test
records the decision.

**M-2**: if `load()` rejects, nothing a search reads will come, so the held search and every press after say "The map's
data did not load... Reloading the page usually fixes it." Not a retry: `load()` binds the page's controls. **M-4**: the
Nearby list's Airport row matches both of `routesText()`'s airport sentences (ZZ9 9GAP, on Gatwick's centreline, holds it).

## The audit's Minors, batch A (2026-11-10)

M-6: the full map's box sent any 2-8 letters and digits to postcodes.io while typing; it now reads `startsLikePostcode`
from js/place-box.mjs (one holder with the front page's `askable`), loaded by a dynamic import, so a whole postcode is
still asked (last night's suggestions tests type one) and a place name never is. M-13: `minmax(0, 1fr)` was the first
fix and failed its own test at 320 px ("Average" overflowed its equal column); `minmax(min-content, 1fr)` keeps equal
columns wherever there is room. M-15 keeps the example's words ("it opens on the example" asserts them) and only marks
the line `aria-live="off"` until the first press. M-5: seven checks read a renderer no page used; pointed at `tileHtml()`
and proven by breaking its escaping and its notes. A heredoc collapsed `\b` into a backspace in a new test regex
(the 9 Nov gotcha again): write regexes with the Edit tool, never through a shell heredoc.

## The answer's lower half as tiles (2026-11-10, Bill's pick A)

Bill: "this part on the homepage can improve visually" (the links, Nearby, council line, map link and folds under the planes
tiles). Mock-up claude.ai/artifact/WjbLCMob4cqNPxVKHmMT1H: today / A tiles (recommended, picked) / B a cleaner list.

Built as presentation only, because the tests read the facts' exact words (`#ans-station` must read "Station" + name + "m
in a straight line", `#ans-routes` its sentences, `#ans-area` its three phrases). So the big figure is CSS generated content
from `data-fig`, set by `nearbyFigure()` from the fact's own words, with empty alt text (`/ ""`).

What the screenshots caught that the mock-up hid:
- the mock's captions were short; the site's sentences are long, so a two-column grid left the airport and the station each
  alone on half a row. One column, figure left. `dense` was not used: it splits seen order from read order (2026-11-09);
- the chips vanished: `.chips` is the city switch's class, `position: absolute`. Renamed `.area-chip(s)`; a test now holds
  the chips inside the card's box;
- the fold arrow (U+2304) has no glyph in the page's fonts and fell back to a plain "v": drawn with borders instead;
- `::first-letter` does nothing on a flex box: "Have your say" rows are blocks with the arrow positioned.
Kept on purpose: the air fold's sensor sentence. It looks like a repeat of the Nearby tile but carries "roadside, 0.7 m from
the kerb", which the tile does not.
Shell gotcha, twice in one evening: a Python heredoc turned `\b` into a backspace and `\2304` into an octal escape. Make
regex and CSS-escape edits with the Edit tool, then scan the file for control characters.

## The folds, less text (2026-11-11)

Bill, after the tiles went live: "better but it's still text heavy here", pasting both folds. The planes fold became the
chart in the air chart's style (`planesChart()`), the overhead rule beside a small cone, three points and one sources line;
the air fold the chart, a chip per instrument and its notes as points. 162 words to 92, and 97 to 75.

- **Word for word beats short.** The mock-up paraphrased the PO-box rule ("PO boxes are left out: they sit at a delivery
  office, not at homes"). The builder's docstring says every surface showing the definition shows `postcodes_rule` beside it,
  and How it works says it in full, so the points are the file's own sentences (`model.rules`). The fold is ~90 words, not the
  mock-up's ~45; the alternative was a second wording of the same rule.
- **A stub can be older than the shape it stands for.** The front-page test's `airports.json` stub predated `postcodes_rule`,
  so the page showed two points and the check, reading the REAL file, wanted three. The page was right (a sentence the file
  lacks is left out, never "undefined"). The stub gained the rule, and the check now reads what the page was served.
- **`white-space: nowrap` on a class reaches every holder of the class.** Keeping the planes line's two short links whole
  with `.fold-src a` also caught the air fold's credit, one long sentence, which ran to 472 px on a 390 screen. Scoped to
  `#ans-planes-notes`; a new check opens every fold at 390 and fails on anything past the screen (red on the fault: 117 px).
- **Breathe London's "License" is not a typo.** Their developer terms require that exact wording, their spelling
  (scripts/fetch_breathe_london.py). A credits audit the night before listed it as a fix; it was checked before anyone did.
- **The test stub's `/v1/environment` has no provenance**, so a local preview drops the air chart's DEFRA row. For a
  screenshot, let that open route reach the live API with any key stripped; never send the demo key from a preview.
- **Mock-ups of a page around a change come from a screenshot** (the search-guide mock-ups put the map's panel on the wrong
  side): `~/.claude/skills/preflight/checks/frontend.md`.

## The full map's search guide (2026-11-11)

Bill: "should we make it easier for the user to navigate... a nice highlighted glow of the search bar?" Picked C2, a light
running round the search box, then asked for it slower: two steady laps in 4.6 s (the first draft's 3.2 s eased lap peaked at
about twice its average speed, which is what read as fast). Built on `.search-box.guide`, with Try chips per city.

- **A light round a rectangle needs an outline, not a conic gradient.** A gradient turned about the centre sweeps the short ends
  of a long, thin box fast and the long sides slowly; an SVG rect with `pathLength="100"` and animated dash offsets runs evenly.
- **Under 5 s is a rule, not a taste:** WCAG 2.2.2 wants a pause control for anything moving on its own for longer. The test reads
  every animation's `endTime` (4,600 ms), and a 5.6 s mutation turned it red.
- **"Remembered" needs the visitor's own action.** The banner's old rule (a deep link ends it but does not save it) is kept
  with `navigator.userActivation.hasBeenActive`; a synthetic click is no activation, so the test taps with a real mouse at a
  point inside a borough's outline and on top there (a centre can sit outside a concave borough).
- **A hint is a promise.** Searching every place each city's hint, not-found message and chips name found three that led
  nowhere ("Bristol", "Weston", "Stockton"): the borough is "City of Bristol", and the matcher is prefix-only on purpose
  (a "City of" alias would also turn "London" into the City of London). The words were changed, not the matcher.
- **Read the panel after the switch has drawn it:** the Bay Area's outlines load slowly, so a test reading the chips as soon
  as `currentCity` changed saw London's. The phone's row is now re-rendered the moment the city changes, so a tap during the
  load never searches the last city's place.
- **A report script's working file is a public page in waiting.** `address_noise_report.mjs` wrote its .html beside the PDF;
  in `home/reports/` that is inside home-deploy's `--include "*.html"`. It now removes it (`--keep-html` to keep).
- **A row that fits a 390 phone may not fit a 320 one.** The first full preflight failed two gates the guide's own test
  could not see: at 320x568 the chip row covered the map's "Flight paths" and "Aircraft noise" buttons (responsive), and at
  320x568 and 844x390 it squeezed the map under its own controls (map-fit). The row now needs 700 px of height; the screenshots
  had been taken at 390x844, where it fits. Check a new phone element at 320x568 and on its side before calling it done.

## The Analysis panel before a search (2026-11-11)

Bill: "the analysis section, could that be changed UI wise?" Picked A (what a search tells you), then asked for the Try chips
to match the rows. The rows are the answer card's own groups (`FIND_GROUPS`), so the promise and the answer cannot drift; the
lines were written to be true in every UK city (no planes counts for Tyne and Wear, Merseyside or Teesside: "where we count
them"), and New York and the Bay Area, whose answers differ, keep their own sentence. Three places rebuilt the empty panel; the
phone's close button restored a copy taken at boot, London's, in every city: one builder now (`showEmptyState`). A live check
read Bristol's panel mid-switch (new chips under London's sentence for about a second): the switch now rebuilds the panel at
its start as well as after the outlines.

## The street report as the site draws it (2026-11-11, Bill's pick C, small print bigger)

Bill asked whether the report's text could go the way the site's had (tiles, charts, points). The mock-up
(claude.ai/artifact/1HZDc4VDRGxVUL791DMewp, v4 then v5) measured the words below the routes table at 395 now, 375 in B and 356
in C: the visual version is not much shorter, because most of what is left is caveats and credits that stay word for word. Its
gain is that the page is scanned picture first. He picked C, then asked whether the text should be bigger.

**Bigger, but only the small print, measured on the real report.** `scripts/address_noise_report.mjs --keep-html` keeps the page
it prints; re-printed with every size raised, page 1 grew by about 107 pt where nothing was hard to read (the routes table's rows
wrapped to two lines, the tiles' labels ran to five, the map's key spilled a line). So: notes 7.6 -> 10 pt, captions 8 -> 9,
sources 7.4 -> 8, headings 10.5 -> 12; the tiles and the table as they were.

**No text under 8 pt, chart labels included.** Measured per character with pdfium (`FPDFText_GetFontSize`), which reports CSS px
here: the 18 pt title reads 24.0, so x0.75 for points. The first build had 40 runs under 8 pt, all inside pictures: the map's
labels (6.2 pt, as the old report), the TW9 chart (6.9, as the old report) and the new planes and air charts (6.4 to 7.8). The
charts are the site's, 352 units wide with text from 9 units, so they need about 300 pt of page each: the planes chart takes a
300 pt column beside a narrower TW9 chart (its own `.dsmall` labels, 18 units), the air charts stack at 320 pt with the key
beside them, and the map's labels went to 16 units with their plates widened.

**Two pages, flowed, never forced.** A forced break before the air (`break-before: page`) sent SW1P 3JA, E16 2PX and TW6 2GA to
three pages: page 1 overflowed by a section and the break then opened page 3. The sections now flow, each whole
(`break-inside: avoid`, headings kept with what follows), so a busy postcode moves the road block to page 2 by itself and Kew
keeps it on page 1, as the mock-up drew it. Two airports still overflowed until their charts shared one heading, the busiest
first (SW1P's headline named Heathrow while London City's chart came first), and the overhead rule was said once. Checked on
TW9 3PZ, SW1P 3JA, E16 2PX, TW6 2GA, NW1 4RY, M22 5RX and LS1 4DY: all two pages, none under 8 pt.

**Three fixed pages, the answer first (built 2026-11-12, Bill's v2 then v3).** The two-page build was committed (`08ec87c6`) and
deployed, then rebuilt as three fixed pages: page 1 the answer (headline, four cards, key figures, the why-no-DEFRA line, map,
details box), page 2 the aircraft and road detail ending with "Have your say", page 3 the air, station, reading notes and
sources. Three things learned on the way:
- **The mock-up's cards were typed; the build's are derived, and the first rule tried disagreed with the map.** The map's
  aircraft pill comes from `noiseBand(10 - quiet)` (Kew's 57 dB reads "Moderate", no pill) and its road pill from the COUNCIL's
  rating, which the report leaves out by design. Copying those left most cards with no verdict; inventing a band would have
  mirrored code. So the report has its own stated rule, held in one function (`glanceCards()`): the postcode's own figure
  against its WHO guideline, as `answerLead()` already compares; the planes from the map's own watch step; air and estimates
  none. Say so to Bill wherever a card differs from a map pill.
- **TW6 2GA ran to four pages**: its air has a sensor AND a monitor, so the sources spilled two lines, while page 2 was 60% full.
  "Have your say" (the airport's links) moved to the end of page 2, where it belongs anyway. The refusal (audit M-8) removed the
  four-page file and left the last good one, as built. Page 3 is the one to watch (TW6 90%); N3 1JN, three airports, fills
  page 2 to 95%.
- **One figure, one form per page**: the aircraft card said 61.8 dB above a key figure saying 62 dB. The card now rounds as the
  key figure does; the verdict is decided on the figure itself.
The reference moved into js/street_report.mjs so the printed copy states it too; the moved recipe reproduced the live free
copy's HCH7-V2UJ for TW9 3PZ on the day, and `tests/street-report.mjs` pins that value: a new recipe would void every copy
already handed out.

**What moved.** The air's reading of the API (`airSquare`), the model's row (`airModelOf`), the key's sentences
(`sensorKeyNote`, `monitorKeyNote`) and the rows (`airRows`) moved from index.html into js/street_report.mjs, so the full map and
the report read them one way; `pictureHtml()` came out of `tileHtml()` in js/panel-findings.mjs so the report draws the map's
bars. js/street_report.mjs now imports planes.mjs, which imports `esc` from it: an ES module cycle, safe because neither runs
the other at load (checked by importing each of the four modules first). "What this shows" keeps only what no tile, row or chart
says: why DEFRA gives no figure, and a postcode beside a runway rather than under its approach. The road block is the
postcode's own figure against the WHO's; the council's rating, which the map shows, stays off a report about one postcode.

### Past an approach line's far end (2026-11-30, Bill's pick A)

Found while making three King's Road reports for a Chelsea estate (SW3 4LY, SW3 5EB, SW10 0LR): page 2's routes table
said both Heathrow landing rows were "at the runway", 1.3 and 2.6 km away, and the line under it said the postcode was
"level with the runway, to its side", naming London City's runway beside Heathrow's rows. Heathrow is 18 km west.

The cause was a two-way test standing for a three-way case. `routesNear()` set `beside = along > 0 && along < length`,
and the report read every `!beside` row as "behind the threshold", where the line's nearest point really is the runway
end. A postcode can also be PAST the line's far end (`along >= length`): the map draws a final only to FINAL_TOP_FT
(3,000 ft, 17.4 km at 3 degrees, 9.5 km at London City's 5.5), and most of central London lies just past Heathrow's.
Measured on 30 Nov: SW3 5EB at 18.3 and 18.4 km along lines of 17.4; SW1P 3JA at 21.3 (LHR 27R) and 11.8 (LCY 09 of
9.5). Kew (10.2), TW8 8JE (8.4), W14 9NF (16.1) are beside; UB7 0FG is beside the 09s and truly behind the 27s
(-4.4). So every report sent or drafted before was right; every central London one was wrong, on the public
`/reports/street/` page too, since the module is shared.

The fix (mock-up claude.ai/artifact/HoX1pvYqbnbWrp8x7FV9uY, A of two): `routesNear()` gains `beyond` (and `length`);
`finalHeightCell()` is the one rule for the cell, "past its far end" with NO height (option B, "3,000 ft, at its far
end", was true of the line but read as the height over the street; past FINAL_TOP_FT a height is an extrapolation);
the line under the table gives one sentence per airport whose lines the postcode is past, the distance from the line's
own glide angle, never typed. The level and no-line sentences are unchanged, word for word. `tests/street-report.mjs`
10 holds the three places at real points and was red on three mutants (the old cell, a two-way `beside`, no sentence);
the second printed exactly what the live page said. UB7 0FG's six-row table never reaches its 27s (departures are
nearer), so the behind case is held on `finalHeightCell()` from its geometry, not on the table.

A wider lesson: when a boolean is named for one region (`beside`), its negation is not a region; list every place a
point can be before wording the "else".

## The audit's full-map faults and the sample's figures (2026-11-12, I-10, I-13 to I-17)

Reviewer C read the full map's state handling and found five faults, each a value captured at one moment and used at
another. Each is now reached on purpose in `tests/search-guide.mjs` section 7, which went 80 of 86 against the last
commit's `index.html` (six red, one per fault plus Hendon) and 86 of 86 after.

- **I-13, a captured table.** `renderNycBoroughs` (every city but London) took `getActiveBoroughData()` once, when the
  outlines were drawn; the profile and the late `borough-extra.json` both build a NEW table, so Trafford clicked after
  choosing Investor showed 5.6 under "Investor" where the ranking said 6.6. The click now reads the table itself.
- **I-14, postcodes rot.** Nine `LONDON_AREA_MAP` postcodes were retired (Mill Hill's in 2005, Hendon's in April 2026),
  so "Mayfair" said NOT FOUND. Each took the nearest live postcode in the same district from postcodes.io's reverse
  lookup, checked in NSPL as live AND not a large user: the nearest to Southall and Wallington were large users, so the
  next residential one was taken. The gate holds LIVE only: 14 of the existing entries are town-centre offices (Canary
  Wharf E14 5AB) that place the area correctly, and rule A is about planes counts, not a place's point.
- **I-15, whole names only.** `councilElsewhere()` opens a covered council typed from another city's view, after every
  UK route has failed (as the Bay Area branch does). Whole names, "City of X" answering to "X": a prefix rule would have
  sent "north" to North Tyneside (the test holds that it stays NOT FOUND on London).
- **I-16, the panel's subject outlived its contents.** `showEmptyState()` now clears `panelSubject`, so a city switch,
  a phone's close and the not-found ZIP message leave nothing for a profile change to redraw.
- **I-17, a redraw is not a result.** The neighbourhood list's late redraw called `renderPlaceFacts(p)` bare, so the
  first San Francisco ZIP of a visit lost its ZIP a second later. It passes the card's own options, only while
  `panelSubject.bay` is still that card, and `redraw: true` announces nothing and moves no phone view.
- **I-10, the sample's figures.** The picture gate held the PNG to the PDF, and the wording gate its words; nothing
  re-derived the figures, so two data rolls left them stale while preflight stayed green. `check_sample_report.mjs`
  reads the sample's printed reference and "Prepared" day with pdfium, asks `/v1/environment` for TW9 3PZ (open route,
  no key spent), and recomputes `reportReference()` for that day and `answerLead()` with today's planes counts. Proven
  red by nudging one figure (road 50.5 to 50.6 dB): the reference moved HCH7-V2UJ to 2CR6-KWXC. An older sample with no
  reference fails too, but that proves the parse, not the figures: red was proven on the figure itself.

**Later the same night (I-18, M-5, M-14, M-16, M-18, M-20, M-21, M-23, M-24, M-29).** Reproduced first where a visitor
would meet it: I-18 on the LIVE map at 390 (TW9 3PZ, Rankings, "Family": `data-mview` went to `search`, the ranking table
drawn over the map), screenshot kept for Bill beside the fixed one. Every redraw of a result called
`revealSheetIfMobile()`; `switchToAnalysis: false` stopped only `switchTab()`. A `reveal` option on the three renderers,
false from `setPersona()`. M-14's test could not CLICK the Layers button on a phone (the open card covers it): Escape is a
keyboard path, so the test focuses the button and presses Enter. M-23's tie is counted from the API's own answers,
cached once per build (`answer()`), never a second ranking: only the Bay Area ties (16 at the Census's top code, all
35th), and the note says "share that figure", never "the same price", because the figure is "$2M or more". M-21's
descriptions were already over 160 characters; touched, each was fitted. M-29's period gate skips where
`data/planes/airports.json` is absent (gitignored). M-9 (the search guide's ring, 2.60:1) is a visual change, so four
looks were drawn on the live page with one rule injected, each edge measured against the panel: A the focus orange
3.84:1, B the dark edge with an orange halo 17.6:1, C the ink orange 5.10:1 (claude.ai/artifact/WRf3FYJeGDYXYgQbsKg6F4,
Bill's pick).

## "Under 1 a day" in the planes tiles (2026-11-16, Bill's pick A)

The September planes roll took Leeds Bradford off (it failed the CAA check), so every West Yorkshire postcode became a
"none": under 1 a day from each counted airport on every kind of day. The front page drew that as one sentence, while every
other planes answer is three tiles. Bill, comparing the live and built screenshots: "I prefer the visual with the
containers". Two options rendered IN THE REAL PAGE (the variant nodes swapped into `#ans-planes` by Playwright, so the
fonts and spacing are the page's own; claude.ai/artifact/Bd3oMrmm2g7JdgERuTfn4x): A three tiles, "Under 1 a day" / Flying
west, Both ways, Flying east / "from each airport"; B one wide tile. He picked A. `planesModel()` carries `noneKinds`
(true of each kind, because `none` means every airport's every kind reads under 1) and `planesNodes()` draws it with the
airports' own tile code; the sentence (`model.none`) stays for the surfaces that print one (the map's tile, the street
report). `tests/planes-model.mjs` holds it with a stand-in document (`planesNodes` takes one), red on the sentence alone
and on tiles with the sentence beside them.

## A nearest airport we do not count, said by name (2026-11-17, Bill's pick C)

Checking the roll live: LS1 2AD read "Under 1 a day ... from each airport" directly above "Under the Leeds Bradford 32
final approach, aircraft at about 1,700 ft". Both true (Leeds Bradford is not one of the nine), but nothing said so, and
the heading "From the nine airports we count" names none. Measuring the other places with an airport we do not count
found it wider: Speke (L24 0AA), 0.7 km from Liverpool's runway, showed Manchester's figures alone with no word about
Liverpool, and Newcastle (NE1) and Middlesbrough (TS1) read "Under 1 a day" with no other-flying box at all (their files
carry no `other` list). Mock-up claude.ai/artifact/T2HNJU7E3m29LVAcywEZeo: A leave it, B name the nine in the
sub-heading, C name the one we leave out; Bill: "Go with recommended" (C).
**Built:** `planesModel(file, info, postcode, names, nearest)` takes the CALLER's own nearest airport (`{ code, distance }`,
the distance as that page prints it), and `uncounted` says "Leeds Bradford, 9.7 km away, is not one of the nine airports
we count." only when that airport is not in airports.json. Each surface passes what its own nearest-airport line shows,
so the two cannot disagree: the front page `routesNear(..., AIRPORT_SCOPE_KM).scope[0]` and `km()` (the Nearby row's
`routesText()`), the full map `analysis.airportsShown[0]` within 30 km, one decimal (the Nearest airport card), the street
report `routes.scope[0]` (its first tile). `planesNodes()` draws ONE warning box: the sentence first, in bold, then other
flying when there is any (either alone keeps the box); the map's tile and the report list it first among the caveats.
Like `other`, it changes what the figures mean, so `planesLead()` and `planesBandLead()` claim nothing with it: NE1 1AE
and TS1 1AD headlined "Fewer than 10 planes a day from each airport we count" live (read 17 Nov), NE1 8.9 km from
Newcastle's runway, and now keep the question. It is wording, not a figure, so `planesStated()` (the report's reference) is unchanged. Held by
`tests/planes-model.mjs` (the sentence, the box, both headlines; a counted, missing or distance-less nearest says
nothing), `tests/panel-findings.mjs` (first among the tile's caveats) and `tests/front-page.mjs` (M22 5RX, where the
stub does not count Manchester: the box names it with the Nearby row's own distance; proven red with the wiring cut).
**A stub that counts fewer airports than the real file now changes the answer.** The first full preflight went red on
"on a phone ... the visitor's lead": SW5 9HP's nearest airport on the map is LONDON CITY (16.4 km, against Heathrow's
16.8), and `tests/front-page.mjs`'s stubbed airports.json counted Heathrow alone, so C named London City as not counted
and the planes headline it expected ("Fewer than 10 Heathrow planes ...") correctly went. The stub now counts London City
as the real file does. Any test stub of airports.json near a postcode must hold the airports the real one counts there.

**The district pages (2026-11-19, audit I-2, Bill's "yes to district pages").** The audit found L35, WA9-WA12 and
WN1-WN6 showing Manchester's figures and never naming Liverpool. Measured before wording it: the map's own
`planesNearest()` run in node on all 285,285 measured postcodes of the 410 pages put an uncounted airport nearest to some
postcodes of 12 pages, every one Liverpool; 8 wholly (L35 at 4.8 to 11.2 km), 4 in part (WA3 524 of 743, the rest nearest
Manchester; WN1, WN2 and WN6 the rest with no airport within 30 km). So a district's sentence carries a RANGE and a COUNT:
"Liverpool is the nearest airport to all 732 of L35's measured postcodes, 4.8 to 11.2 km away, and it is not one of the
nine airports we count." In a box under the heading, as the front page says it first. The builder is Python, so the rule
has a twin, `nearest_airport()`, step for step (flat plane, strip, stable first-listed tie), with one shortcut that cannot
change an answer (an airport whose thresholds' box is beyond reach is skipped); `tests/test_build_planes_pages.py` runs
`planesNearest()` itself on ~3,600 points in rings across the 30 km edge and holds every airport and printed distance
equal (red on a nearest-END distance and on a 40 km reach). Distances print as `toFixed(1)` does, half up on the double's
exact value (`shown_km()`; Python's format rounds a true tie such as 4.25 to even). The box's rule goes in the page's
`extra_style`, never STYLE: a shared rule would change all 410 pages and re-date them in the sitemap; the manifest moved
12 dates. Two slips worth keeping: the review page quoted "Liverpool John Lennon", but the site's name table
(`AIRPORT_NAME`) says "Liverpool", as every other surface prints it; and I told Bill "20 property notes" from a search that
missed the 38 whose text starts on the line after the key. Count with a parser that knows the file's shapes, never one
grep.

## A redraw keeps the visitor's place (audit 2026-11-19 M-3, Bill's "go with recommended")

I-4 (2026-11-10) made a late ANSWER keep the open tiles and the focus, slot by slot. It left the late REDRAW: the borough
data landing (`redrawPanelSubject()`, M-15) and a profile change set the whole panel's `innerHTML` again, and San
Francisco's neighbourhood list does the same to its card. So an open tile shut, the focus fell to `<body>`, a typed email
went, and the data landing said "Results loaded for TW9 3PZ" a second time. Reading the code found a second cost: the
postcode redraw asked every route again (environment, TfL, the NHS, EPC, sold prices, the district's planes file), so each
of those tiles went back to waiting, the card shrank and grew, and each throttled route was spent twice per redraw.

The fix has three parts, each red on its own mutant in `tests/search-guide.mjs` 7:
- **`answerOnce(req, analysis, route, ask)`**: one answer per route per search, keyed by the search's token, the city and
  the postcode. A redraw of the same search draws from answers it already has, so its tiles are back in the same task,
  before the frame is painted. A new search, even of the same postcode, asks afresh, so trying again still asks again.
  The one thing given up: a profile change no longer happens to retry a route that failed.
- **`keepPlace(draw)`**: before the draw, what is open, where the focus is, the scroll and typed text, all BY NAME (a
  details' id; a tile's slot and place, as `tilesByKey()` names it; a data key such as `data-pill-key`; else a control's
  kind and words and which of the panel's controls with both it is, because the Bay Area card's buttons have no id). After
  the draw, again as its tiles land (`applyKeep()` at the end of `tidyCard()`) and on the next frame, each kept thing is
  put back ONCE, so a tile the visitor shuts afterwards stays shut. The focus is put back only while it has nowhere else to
  be (`<body>` or the panel), never taken from somewhere the visitor has gone since. The keep lasts until the NEXT FRAME,
  and only while `panelSubject` is the very object the redraw drew (see the review below).
- **`redraw`**: `updateSidebarPostcode()` and `updateSidebar()` say nothing on a redraw. A profile change says the new score
  from the card's own `.summary-verdict` label, for a borough too now (it used to say "Results loaded for Camden"). The Bay
  Area card has no such label, so its profile change still says its own score sentence; only a `late` redraw is silent.

A redraw used `{ token: searchSeq }`, the NEWEST token. With a search still on its way, that is the new search's token,
so the redraw's late answers for the old postcode could paint into the new one's panel. `panelSubject` now carries the
token its answer was drawn with, and the redraw uses that one. The M-15 test's scene, extended: borough-extra.json held
until every first answer is in, the Flight path tile opened and focused, `#panel-all` open, an email typed, then let go.
The redraw is PROVEN to have happened (the answer card on screen is a new element), not assumed, and every request to
the API and to `/data/` after the hold is listed: the set must be empty.

**The review before the preflight found the first version wrong in the way it was meant to be right.** The keep was keyed
to the NEWEST search token and lasted 10 s, and the redraw kept its OWN token: with a newer search on its way, the redraw's
tiles were refused (`isCurrentSearch`) and left waiting, the keep was never used up, and when the newer answer landed its
`tidyCard()` matched the newest token and opened the OLD postcode's tile in it, focus and all (reproduced: SW1P 3JA opened
with TW9 3PZ's Flight path tile open and focused). Two changes: the keep is tied to the `panelSubject` OBJECT the redraw
drew (any later draw makes a new one) and ends at the next frame, which is enough because a redraw's tiles now land in the
same task; `isCurrentSearch()` counts a request marked `redraw: true` as current while `panelSubject` is still that
postcode under that token, and never once anything else is drawn. The two cut-offs are redundant on purpose: the leak
test is red only with BOTH removed, which is why each is not proven red alone. The same review found two older bugs the
redraw now reached: `selectedBorough` outlives NOT FOUND and a closed result, so a profile change drew the last council's
card over the message and said its score (the borough branch now needs `panelSubject.kind === 'borough'`); and a
borough card's redraw called `cancelSearch()`, so the data landing aborted a postcode a visitor had just sent (a redraw
no longer cancels; no search on its way has drawn yet). Both red on the old code. Declined: redrawing in place instead of
whole, which would mean a second holder of the panel's markup. A test-writing slip worth keeping: `page.evaluate(() =>
triggerSearch(q))` RETURNS the search's promise, so with the lookup held, evaluate waited for the 5 s limit and the test
read "CONNECTION ISSUE" as the fix failing. Fire a held search in a block body.

**The preflight then found two things.** `tests/detail-near.mjs` builds `fillDetail()` from its source with a fixed set
of names, so an `applyKeep()` call added there was a ReferenceError: it went (the next frame already covers the cards,
which a redraw draws in the same task). And `tests/outside-coverage.mjs` failed once in landscape with "reading
'selectAll'": under the preflight's load the stubbed lookup answered before `init()` had made the map's group `g`, and
`renderOutsideCoverage()` clears pins and the selection on it, so the panel stuck on SEARCHING. Nothing in M-3 caused it;
it is the race 2026-10-05 fixed for `switchCity()` ("reading 'center'"), on another path. The search now waits for
`mapBuilt` before drawing that answer, and the test holds `/data/london-boroughs.json` (what `init()` waits on) until the
lookup has answered: red without the wait (the same error), green with it. A one-off red under load is a race to reach
on purpose, not a flake to re-run past.

## A borough's "All the detail" is option A, and the school notes went (2026-11-20, Bill's picks)

Screenshots of the live map showed a borough's "All the detail" was the old sidebar under a new heading: the score
breakdown, aircraft noise, prices, crime, schools, and five of the ratings again as small boxes. Every figure in it was
already one tap away in a tile (opened, the tiles carried even the crime driver, Mossbourne and the price change). A
postcode's "All the detail" holds things its tiles do not. Bill picked option A of three drawn at the panel's width
(claude.ai/artifact/CT9F6yrWJgLCEn17ggoSFw): the fold holds what the borough's AREA PAGE has and the tiles do not.

- **Planes overhead, district by district**: the area page's `planes_section()` and `consultation_line()`, mirrored by
  `councilPlanes()` from the same `data/planes-districts-by-council.json` the map already loaded for the planes tap card.
  The map held no ONS code for a borough, only names; the outlines do (`LAD13CD` in London's 2013 file, `code` in the
  others), so `getCode()` reads them and the borough's name never keys the lookup. Districts in postcode order
  (`districtOrder`, `_district_order` line for line), the consultation's page only while open and only if exactly one.
  Hidden where no district page covers the borough, as the area page has no heading then.
- **Where these numbers come from**: each placed tile's own `tile.source`, once, then `/how-it-works/#credits`. Crime's
  tile says its source inside its note, so the list reads `crimeVintage`, the note's own holder (never defaulted).
- **The env caveat** (`envCaveat`) lived only in the old score breakdown; it is now a line in the card's score
  (`answerScoreHtml({ caveat })`). `tests/panel-caveat.mjs` reads it there and still builds a 2-of-3 borough to reach it.

THE CHECK THAT HOLDS IT FOUND A LIVE FAULT. `tests/uk-city-panel.mjs` draws every UK borough's card for real (86), follows
the card's own area link to the built page, and compares the planes row word for word. London's key "Barking" made the
link `/area/london/barking/`, which never existed: the page is `barking-and-dagenham`. `councilFullName()` takes the
outline's name where the key is only its first words (the prefix rule `boroughNameMatches()` already accepts), for the
link, the card's place line and the planes words. Proven red on both mutants (plain sort; the full name removed).

Dead with the old sections, grepped by NAME: `buildOptionalSections`, `metricColor`, `toggleMetricDetail`, `factorCount`
(`FACTOR_WORDS` stays: the Bay Area card), and four registry fields only that block read (`localDataLabel`,
`localDataSources`, `contourBadge`, `healthSource`, 48 lines over 12 cities). `tests/panel-findings.mjs` had lifted
`buildOptionalSections()` out of the page to test it; its data half (every rated UK healthcare record names its source)
stays.

THE SCHOOL NOTES. The 38 hand-written `schoolNote`s (London's 33, New York's 5) all carried a judgement of ours on top of
any Ofsted grade ("Best state schools in London", "Major draw for families", "improved significantly"), drawn in the
Schools tile of every borough AND every postcode in those boroughs. The audit's I-1 test read only the aircraft `note:`
fields in `index.html`, so it never saw them. Deleted (Bill's "go with recommended"); `build_borough_bands.py`'s
FOREIGN_KEYS no longer lists the key, so its `--check` refuses one coming back, and `tests/test_borough_card.py` does too
(red on the old data). Neither the area pages nor the API carried them. New York has no Progress 8, so no schools tile, as
its area page has none.

## The example's yardstick lines kept too little room on most phones (audit M-4, 2026-11-20)

The audit read it from font metrics at 320 px. Measured in a browser it was worse: the short forms wrap to three lines once
the row of tiles is under about 315 px, and a 390 px phone's row is 305, so on the commonest phone the three tiles grew
16 px as the figures landed. The page's layout-shift check stayed under 0.02 throughout: a whole-page score cannot see one
row growing. Three lines are now kept in a row of 330 px or less (a container query, never the screen), and
`tests/front-page.mjs` holds each line's height to the skeleton's at 320, 360, 375, 390, 412 and 430 px, on a page of its
own: measured on the page the search check then uses, the resizes counted as shifts there. Red without the rule.

THE REVIEW BEFORE THE PREFLIGHT (`/code-review` medium, 2026-11-20) found three things the option A change itself lost or
opened, all fixed: (1) `councilFullName()` and `councilPlanes()` read the outlines, so a card drawn before they land would
link Barking to the old 404 and hide the planes row; the card is drawn again after `mapBuilt` (through `keepPlace()`, only
if the same borough's card is on screen, checked by its save button's `data-fav-name`, not `selectedBorough`, which only a
click sets). (2) New York's tiles name no source, so its sources row held only the credits link; every borough's row now
points to its own area page, whose list is the API's per borough. (3) The price change after inflation, the figure the
growth score reads, was said only in the old breakdown; `priceFinding({ real })` says it in the price tile, borough and
postcode, only where it differs from the plain change. Deleting a section deletes what it ALONE said: list those first.

## The top bar's first count read: kept (2026-11-20, Bill's pick)

The read Bill asked for on 23 Oct (above) ran from 4 Nov, when the v3 front page went live, to 20 Nov. Bar clicks over
those 16 days: Full map 15, About 6 (from the LAST slot), Reports 4, Pricing 4, How it works 2, API 0; every
`book-demo-*` 0. The front page had 101 views, 53 of them engaged. Two or fewer clicks for half the items is too few to
rank slots from: one visitor moves an item a place. Bill's pick ("go with recommended") KEPT the bar as it is; read the
same counts again ~20 Dec (`nav-*`, `book-demo-*`, `approach-*`, `about-film`, `about-prototype`, `api-demo-*`).

A session's own visits count. The screenshots of the live map taken after the deploy (from 13:35 UTC that day) logged
about 6 map views and 9 tile opens. The read had closed at 11:00, so it was untouched, but a live check DURING a read
would have moved it. `js/count.mjs` skips a browser whose `localStorage.skipgc` is `'t'` (`skipped()`, GoatCounter's own
convention), so open `/llms.txt` first (it loads no counter), set it there, then visit the counted pages.

**THE EXAMPLE "STILL TAKES A SHORT WHILE TO LOAD" (Bill, 2026-11-24; claude.ai/artifact/6YLLSd4tsN3WEtDsBytQBF).** Measured
before touching anything, in a FRESH browser (no cache, no service worker; Bill's own browser served everything from cache in
0.8 s and showed nothing): the tiles filled at 0.5 s on a desktop and 1.3-1.4 s on a phone (4G, CPU 4x), with the API warm. The
score Lambda's own logs gave the rest: 156 of 2,512 requests in three days started cold, init 0.23 s but the FIRST REQUEST 0.64 s
(clients, connections and caches set up on first use), so a ping that only returns would warm nothing; a warm-up must run the real
`/v1/environment` path. Its schedule needs EventBridge rule rights FlightMapDeployPolicy does not hold: an IAM step for Bill first.
I first said the tiles waited for the map's noise PICTURE (they finished together); the code said otherwise (`show()` awaits only
the outlines, the picture loads by itself): on a 4x-slowed CPU the page was busy drawing, and the two simply coincided. The phone
waterfall showed the real chain: the HTML, then the module graph in THREE rounds (home-engine, then its imports, then
panel-findings), and no data asked for until 0.93 s. Three tries, each measured on a local server under the same throttle:
(1) modulepreload for the 12 modules AND preload for the 11 data files: 1.83 s, WORSE than 1.44 s (the data took d3's bandwidth,
and d3 is what every module waits for); (2) modulepreload alone: 1.14 s, but `tests/front-page.mjs` reddened on layout shift
0.0248 (over 0.02), from the FONT SWAP: with twelve modules asked for at once, the fonts missed the first paint; (3) the three
fonts preloaded first, then the modules: 1.15 s and a shift of 0.0003. Lessons: measure a hint, never assume it (two of three
"obvious" speed-ups were slower or broke a gate); a preload competes for the same pipe; a font preload needs `crossorigin` or it is
fetched twice. `tests/test_load_hints.py` holds the module list to the import graph, the fonts to fonts.css and first, and refuses a
data preload, each proven red on its own defect.

## A card can carry the hero's headline (2026-11-26)

- **The hero's h1 says a lead while an answer OR a card with one is open.** `syncLead()` shows `#borough`'s `data-lead` (copied by
  `openCard()` from the card's `h2[data-lead]`; only a Bay Area city's card has one) in preference to the answer's lead; a card
  without one still shrinks the heading to 22 px (`.panel:has(#borough.is-open) h1:not(.has-lead)`), and closing the card gives
  the heading back to the question. Held by `tests/front-page.mjs` (Palo Alto). The story: `docs/lessons/us-cities.md`, "The Bay
  Area answers first".


## WCAG 1.4.12 text spacing at 320 px (audit M-10, 2026-11-28)

The "Beyond one street" band is a bare grid below 900 px, so its one track is `auto`: its widest content sets it. Under
WCAG's four spacing values the developers' `nowrap` pill "Get a key and read the docs" needed 348 px at 320, and every
row of the band ran 28 px off the screen. Fixed with `minmax(0, 1fr)` and a wrap for THAT pill only. Letting every pill
wrap was tried first and measured: "Book a 30-minute demo" then broke at its hyphen at 320 with 50 px of row to spare
(a sub-pixel rounding at a break point that `nowrap` had hidden), so the other two keep `nowrap`; with the spacing they
fit anyway (about 283 of 288 px). Measured before and after on 58 boxes at five widths with normal spacing: identical.
`tests/front-page.mjs` 14 lists anything past the edge outside a box that scrolls or clips; red without the fix (17).

## One postcode, taken apart (2026-12-10, Bill's pick A)

A 7-second Blender loop of Kew became a section of the front page (mock-up claude.ai/artifact/YSQE9pzzSBUJG3JqwgTmB8; B, inside
step 01, was smaller and replaced the examples). What building it taught:

- **"Near the screen" is not "wanted".** The picture starts 1,287 px down at 1366x900, so a 500 px margin fetched 0.67 MB for
  every visitor, on arrival. It now waits for a first scroll as well.
- **The still is the film's last state, not its first.** With a closed still, a film that is late, refused or switched off
  leaves a picture with nothing to see; and a film that lands late would close the picture under someone reading it. So
  the still is frame 100, and arriving before the film means it does not play by itself.
- **A press goes on from what is on show**: the film is put on frame 100 first, then closes and opens. My first version
  started it, hidden, from its first frame when the film had loaded late.
- **Labels need no per-frame data.** From 1.6 s the layers' markers are within 10 units in 1080 of where they stop, so five
  fixed rows, as tall as the gaps between the layers, hold the labels; text made larger grows the rows.
- **Crop before encoding.** A third of the square render was empty ground: 1080x742 cost what 720x720 had (0.67 against 0.65 MB).
- **The film is fetched whole, then shown from a blob.** Shown as it arrived, a lost line left the streets half open. Fetched
  whole it needs no Range request, so `sw.js` is unchanged (a first version had passed Range through it).
- **The still waits too.** Asked for with the page, it took the line from the example's answer: 0.3 s on a slow phone. It comes
  with the answer, or with the first scroll.
- Playwright's Chromium (145) plays H.264, so the film itself is tested, not a stand-in.

### One section, and "Beyond one street" as three tiles (the same day; claude.ai/artifact/TzJ5JaHmsAm5HwMCgoWwiN)

Bill liked neither the film above a five-step walkthrough nor "Beyond one street", and asked for Stitch. Its layouts were
rebuilt in the site's code with the site's figures: the film IS the walkthrough, and three tiles replace rows and a code sample.

- **An opened card has to fit the row it opens in.** The planes card (three bars and a line) pushed the other labels off their
  layers by 20 to 45 px from 844 to 1,024 wide. Cards now open in place only where the picture is tall enough (1,060 px of
  card); anywhere else the same words open under the picture. The test opens every layer in turn at nine sizes: with only the
  first one open, all nine passed.
- **Credits in a picture's corner meet its labels.** "© OpenStreetMap" lay on the street's label at four sizes. It sits under
  Play now, on the empty ground beside the model.
- **A link deleted with its section can be the page's only one.** The old Reports row and step 05 held the page's only links to
  the report prices and the free street report; `tests/front-page.mjs` said so. And "Skip to the search" was already handled
  (audit M-13): a second handler, added to keep a test that had lost its link, undid it. When a test's subject goes, the test
  goes; never point it at something else and change that to fit.
- **The tile's map is Find areas' own answer** (`fitExample()`), compared in the test with the tab driven by hand.
- **"Half in view" can be impossible** (code review). On a laptop at 400% zoom the window is 176 px tall and the picture 375, so
  a film that waits for half of it closed the picture, hid the figures and never opened. "Enough" is now half the box or
  three quarters of the window, whichever is less; every size the test had used with motion on was a desktop's.
- **A press below the map must not stand the example down** (code review): `engaged(way, { acts: false })`, the news strip's
  rule. On a slow line, Play pressed before the map's files landed left the top of the page empty.
- **One lookbehind in a regular expression stops a whole module on Safari before 16.4.** The engine had held one since
  4 November (`c2e12265`), so the front page's search cannot have run there (read from the code, not tried on such a phone);
  `tests/home-sections.mjs` refuses them in every module the page loads.
- **A picture that waits goes whole in a `<template>`, never as `<img data-src>`.** An `<img>` with no `src` is not HTML,
  and html-validate said so in preflight, as it had for the approach strip's 22 tiles (above). None of the section's own
  tests ran html-validate, so only the full preflight saw it. `showApart()` places a copy of the template's picture.
- **"Should it autoplay?" (after it went live, 10 Dec): it already did, everywhere but his PC.** The same cause as "I don't
  see the animation" above: Windows' animation effects off (`SPI_GETCLIENTAREAANIMATION` false, read with PowerShell, nothing
  changed). Read that setting FIRST whenever Bill asks about motion, then show him the live page as a visitor sees it: a
  Playwright recording (`reducedMotion: 'no-preference'`, `recordVideo`) at a computer's and a phone's width, beside a photo of
  the reduced-motion view (claude.ai/artifact/3TRncVpRXicjs9vsn9FvAW). Looping would need a pause control (WCAG 2.2.2), and
  playing on load would fetch 0.67 MB for visitors who never scroll; no change was made.
- **"In Kew Gardens" would not be true** (Bill asked for it as the label, 10 Dec). TW9 3PZ is ~15 m from Kew Gardens
  station in `data/stations.json` (51.47712, -0.28563 against NSPL's 51.47698, -0.28564), east of Kew Road; the botanic
  gardens are west of it, so a reader would place the street inside them. His pick A of
  claude.ai/artifact/FANjj59WNPG6C4SouzpiUj: "One postcode, near Kew Gardens, London" (two lines at 320 px, one at 390 and
  up). `tests/test_one_postcode.py` holds the label, its place (`data-place="Kew"`) and refuses "in Kew Gardens"; proven
  red on the old label and on "in".

## Underflight news on the website (2026-12-17, Bill's pick A)

Bill asked for December's issue "just on the website on a separate section (maybe a private link we can make public
later)" (who had signed up is in his private state file, never here: this repo is public). Mock-up claude.ai/artifact/Ab4J1FzVXDFdcLY8595JuH:
A, the email as a page (his pick), or B, a plain page like /open-data/; the address `/news/2026-12/`, unlisted, rather
than a hard-to-guess one (going public would change a shared link).

- **One file, two surfaces.** `scripts/build_news_pages.py` reads the issue through the news Lambda's own `load_issue()`
  (imported under its own module name: the score Lambda is already `app`), so a page exists only for an issue the email
  could send, and its colours are the Lambda's constants. The site bar, head links, policy and footer are cut out of
  `OPEN_DATA_PAGE` by pattern, loud if the template moves, rather than retyped.
- **"Unlisted" is not "private".** The site is files behind CloudFront with no log-in, so the page asks not to be
  indexed, stays out of the sitemap (write_sitemap() would refuse it anyway) and is linked from nowhere; the test walks
  every tracked page for a link to it. The issue is not secret: it goes to the list.
- **"Public" has one holder**, `build_area_pages.public_news()`, which the sitemap reads; the builder refuses to build
  when its own reading of the files differs. /news/ is written only while an issue is public, so nothing lists an
  unlisted page.
- **Light only.** The page keeps the email's grounds (tint, white, blue-grey), so it sets `color-scheme: light` rather
  than the site pages' dark variant, which would put light cards on a dark page.
- **Never deleted by the builder.** A page no issue calls for reds `--check` and `--write` alike, and stays: its address
  may already have been handed out.
- The same day the issue's house prices line went from September to October (the roll of 16 Dec, after the issue was
  written). The page and the email move together: a reword needs `--write` + `news-deploy` AND the function's changeset.
- Red proofs: rewording one sentence of the issue file (not the page) failed two tests and `--check`; a page edited by
  hand, and a stray page, each red `--check`.
- **`no-cache`, not the area pages' `max-age=3600`.** The first `news-deploy` copied area-deploy's header, and the drift
  check FAILED it ("1 of 22 pages are served without a revalidating Cache-Control"): every page in its SURFACES must
  revalidate, or a browser holding the page never sees a reworded issue. The target now syncs HTML only
  (`--exclude "*" --include "*.html"`), which `tests/test_sw_no_cache_prefixes.py` treats as navigations, so sw.js (in the
  app's bundle) needed no rule. A header-only change never reaches S3 through `aws s3 sync`, which compares size and
  time: the page was `touch`ed before the second deploy, or it would have been skipped and the old header left.
