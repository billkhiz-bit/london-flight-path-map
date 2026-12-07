# Map fill layers and legends

> Moved verbatim from `CLAUDE.md` on 2026-10-17 to keep the session-start file small.
> No invented fills, measured legend coverage, FILL_LAYER_COLOURS, panel caveat gate, the noise legend copied from the publishers.
> Statements are dated as written; re-measure a number before relying on it, and when a
> rule here changes, update the one-line rule in `CLAUDE.md` too.

<!-- CLAUDE.md lines 412-454 (2026-10-16) -->
**THE DISPLAY-ONLY CATEGORY IS EMPTY as of 2026-08-29 (v4.0).** The paragraph below is still true of the three *map layers* - the BANDS are drawn, not scored - but the CONTINUOUS field beside each one now scores: `airQualityWhoRatio` and `floodMediumOrHighPct` since v3.9, and `roadNoiseAboveWhoPct` since v4.0. Road noise was the last input that was measured, drawn and reported by `/v1/environment` while **nothing scored it**. Every input this product derives is now either scored, or is a MEASUREMENT published under a label naming what it measures. `plannedComponents` is down to `epcDistribution` and `crimeBreakdown`; `roadNoise` never entered it and now never will. **The `env` FLOOR is 2 inputs, raised from 1 at v4.0** - adding road lowers every borough that HAS it and leaves the rest standing still, so at a floor of 1 the missing-data boroughs rose from median rank 41 to 9 of 86 and Teesside took the top four places on one input of three. **`environmentSingleInput` could NOT be the mitigation: it is published and read by NOTHING** (third instance of the `lineStatusAvailable` shape), and is now literal to its name rather than firing for 2-of-3.

**The three borough fill layers were FABRICATING data for seven cities until 2026-08-11.** Road noise, flood risk and air quality each ended their lookup with a fallback — `|| 'moderate'`, `|| 'low'`, `|| 'moderate'` — and `borough-extra.json` gave those fields to London and NYC only. So every borough of the other seven was painted **one confident colour** meaning a reading nobody had taken, while the legend title above it already said "(NO DATA)". The label said no data; the map drew a value; the map is louder. The detail panel separately printed the literal string **"UNDEFINED"**, uppercased by its own CSS.

- **`paintBoroughLayer()` is now the single painter and it SKIPS a borough with no reading.** Do not reintroduce a default. An unknown band is skipped too, because painting it as "moderate" is how a data problem becomes a false claim.
- **All three layers are derived for every city** by `python scripts/build_borough_bands.py --write`, anchored on published thresholds (road: share of postcodes over WHO 53 dB Lden; air: worse of NO₂/PM2.5 against WHO 2021; flood: share at EA Medium-or-High, the 1%-annual-chance Flood Zone 3 line). See `METHODOLOGY.md` §7.1. The nine `*_BOROUGH_ROAD_NOISE` constants and the `roadNoise()` registry accessor are **deleted** — `borough-extra.json` is the single holder for all three layers.
- **Flood risk comes out of a WMS by decoding rendered colours, and that is deliberate.** The EA's RoFRS dataset publishes **no WCS and no WFS** (both 404), and its postcode-level product is **retired** — `scripts/fetch_ea_flood_risk.py` records every dead route so they are not retried. Two things keep it honest: `format_options=antialias:none` is **load-bearing** (without it one tile carries 16,289 blended colours instead of 5), and the colour→band map was **verified against the service's own `risk_band` by point-in-polygon containment** — an earlier check that trusted `features[0]` made High and Medium look interchangeable, because a 200 m query box spans several 50 m polygons. Re-run `--verify` after any upstream restyle; an unrecognised colour **fails the fetch** rather than silently reclassifying. Rendering is scale-dependent: nothing draws above ~10 m/px.
- **`scripts/fetch_defra_road_noise.py` was London-only by a single hardcoded bbox** while pointing at a coverage id ending `England_Round_4_All`. It now derives the bbox from each city's boundary file. **Wales is excluded by name** (`NO_ROAD_COVERAGE`) — the coverage is England's, and a Cardiff fetch would otherwise "succeed" and read as no-noise-anywhere.
- **Legend "(NO DATA)" is now MEASURED**, appended by `markLayerCoverage()` from what the render produced. It used to be a hardcoded registry string per city, which has to be remembered when data arrives and is wrong in the other direction the moment it does. **That prediction came true within a day, in a slot the fix did not cover**: `legendFlood` and `legendAq` label the *first swatch* of each legend, not the title, and all seven UK cities still said `'NO DATA'` there — so the High and Poor swatches were labelled "NO DATA" while the map painted real EA and DEFRA readings beneath them. Corrected 2026-08-11 to `'HIGH'` / `'POOR'`. **Any registry string that describes data availability is a liability**; prefer measuring it.
- **Cardiff and NYC are excluded from road noise and flood by name** (`NO_ROAD_COVERAGE` / `NO_FLOOD_COVERAGE`) — both coverages are England's, and NYC keeps curated FEMA-derived flood bands. A Welsh fetch would otherwise "succeed" and read as no-risk-anywhere.
- **The BAND ROWS are measured too, since 2026-08-23** - the titles had been since 2026-08-11, and the three swatches under each title had never been checked against anything. Measured across all eleven cities: **41 of 99 rendered band rows described a band no borough on that map carried.** Leicester and Teesside showed six confident colour swatches - three road, three flood - beneath two titles already reading "(NO DATA)", which is the same defect the aircraft dB scale was fixed for on 2026-08-11, in its three sibling layers. `markLayerCoverage()` now hides a row whose band painted nothing. Do not reintroduce a static row.
- **`FILL_LAYER_COLOURS` is the single holder of what each layer can paint**, hoisted out of `repaintFillLayers()` so it and the legend's `data-band` rows are two lists a gate can compare. While they were a function-local and static markup, **`aqColors` held four bands against the legend's three**: `excellent` (`#16a34a`) was a colour the map could paint with no row to name it, four shades off GOOD's `#22c55e`. It cannot fire for our 91 urban boroughs (62 moderate, 18 good, 11 poor, 0 excellent) but 59.2% of DEFRA's national cells clear both WHO guidelines, so it fires the moment coverage leaves the city cores. **Both `HANDOVER.md` and `ROADMAP.md` recorded this backwards** - as a legend advertising an unreachable band - for eleven days. A row that hides itself when empty is why the swatch could simply be added.
- **NOTHING IN THE SUITE OPENED THE SIDEBAR until 2026-08-29**, which is how
  `envCaveat()` shipped rendering **"- undefined only here"** on every UK
  borough panel, deployed, and stayed live for hours with every gate green.
  `tests/borough-score-parity.mjs` compares the SCORE out of the registry
  without rendering the panel, so **every string beside every number was
  unasserted**. **`tests/panel-caveat.mjs`** renders it - Camden 3/3 must carry
  no caveat, Brooklyn must survive having none of the three, and a CONSTRUCTED
  2-of-3 borough must NAME the two inputs it has - and is blocking in preflight. Proven red
  against the pre-fix tree. The defect itself: the caveat reads the three
  CONTINUOUS fields, which only `borough-extra.json` carries, and the sidebar
  handed it the SCORED record from `matchBorough()`, which never has them, so
  the measured-input list was always empty and `names[0]` was `undefined`. It
  resolves the record itself now, exactly as `getEnvScore()` does. **A record
  argument can always be the wrong record; a name can only resolve through the
  holder that has the fields.**
- **The partial case in `panel-caveat.mjs` is CONSTRUCTED, and had to become so
  on 2026-08-30.** It used to borrow Middlesbrough, which held air quality and
  road noise and no flood. The flood georeferencing fix gave Teesside flood, so
  Middlesbrough became 3/3 and **the gate went red on a borough whose data had
  improved**. Measured that day: of 99 borough records, 90 hold all three env
  inputs, 4 hold one (Cardiff) and 5 hold none (NYC) - **no borough is 2-of-3 any
  more**. Flipping the expectation to `false` was the tempting one-line fix and
  would have left the caveat branch - the exact code that shipped "undefined only
  here" - permanently unexercised while the file still looked like it covered it.
  The test now drops one field from a real record, renders, asserts the caveat
  NAMES what survived, and restores in a `finally`. **Borrowing a real subject for
  an edge case means the coverage expires the day the data gets better.**
- **The AIRCRAFT-NOISE legend is a copy of each publisher's style, never a choice (2026-09-25).** It was five hand-picked rows (55-59 blue ... 75+ red) against DEFRA's ten intervals from 40 dB in teal/green/peach/plum, so London's largest painted band, 50-55 dB, read as 60-64. `NOISE_SCALE_DEFRA_LDEN` / `NOISE_SCALE_BTS` hold the publishers' ColorMaps, each city's `noiseScale` registry field picks one, and `renderNoiseScale()` draws a stepped bar through the layer's own filter. `layer-honesty.mjs` could not see it: it asserts WHETHER the scale shows, never WHAT it says. **`scripts/check_noise_legend.py`** does - blocking offline (served PNG colours == legend, both directions) and a `net_check` `--live` against DEFRA GetStyles and, for New York, the colours BTS's own tiles paint (see the 2026-10-02 note that follows). ~~NYC's heading `dB DNL` is UNVERIFIED~~ **VERIFIED AND WRONG, fixed 2026-10-02: the metric is 24-hour LAeq**, in BTS's own words ("developed using a 24-hr equivalent A-weighted sound level (denoted by LAeq)"); the heading now says so. **The same day the layer was found DEAD**: `geo.dot.gov` stopped answering, New York painted no noise at all (the legend correctly said "(NO DATA)"), and `tests/city-switch.mjs` went red on an unchanged tree when the timeout landed during the next city. BTS had moved to `tiles.arcgis.com` with a 2022 edition (released May 2026); `US_MAP_SERVICES.aircraft` points there, `tiles.arcgis.com` replaced `geo.dot.gov` in the CSP, and the unreferenced `road` entry is deleted. **The live legend check is WEAKER than it was**: the new service is a tile cache with no legend endpoint, so it compares the seven COLOURS (sampled over five airports, both directions, proven red three ways) and can no longer read the decibel breaks, which stay as copied from the 2020 legend. BTS also says the map "should not be used to evaluate noise levels in individual locations" - it is a picture for the map, never a per-address reading. Found preparing a Reddit image, not by a gate.
- Guarded by **`tests/layer-honesty.mjs`** (in preflight), which fails in both directions: over-painting is an invented default, under-painting is a borough whose data the map cannot find. **Since 2026-08-23 it also asserts the legend**: every `FILL_LAYER_COLOURS` key has a `[data-band]` row and vice versa (city-independent, runs once), and per city the set of VISIBLE rows equals the set of bands actually painted - inverted out of the rendered `fill` attributes and read from computed style, never from the counter or the inline style the fix writes. Proven red four ways.
- **`tests/a11y-source.mjs` reveals the band rows before scanning**, added the same day. Otherwise the EXCELLENT swatch - hidden in all eleven cities - would never be evaluated by axe and would first reach a user on the day coverage widens, never having had its contrast measured. That is exactly how three legend headings shipped at 1.00:1.


## The Planes overhead layer (2026-11-02)

**Why B2, and why nothing is grouped.** Bill compared two mock-ups on a canvas (claude.ai/artifact/EUGSYeSRLKHymJXLAt8kYW):
A, every postcode's band, and B, each district filled by the share of its postcodes at 100+ a day. He preferred B's
look and asked for "an alternative for the averaging so it isn't blurred". Three were drawn from the same files and
measured on Hounslow's TW4 (Hounslow West, Cranford), under Heathrow's westerly approach, on westerly days: the
district share is 4% (paler than Lewisham's SE13 at 100%), postcode SECTORS give TW4 5, 6 and 7 at 5%, 6% and 2%
(still pale), and 500 m hexagons trace the strip but drop every postcode under 100. The cause is physical: where the
planes are low the overhead cone is narrow, so the 100+ strip is a few hundred metres wide and ANY unit wider than that
washes it out. B2 groups nothing (each postcode keeps its own count, in B's four colours, with district lines drawn
over it), so it is the only one with no blur. Do not "simplify" it back to a district fill.

**Pictures, not vectors, and in Web Mercator.** No shapely on the machine, and the map is D3 on a geoMercator
projection, so `scripts/build_planes_layer.py` draws 25 m pixels (each takes the nearest NSPL postcode within 220 m)
straight into EPSG:3857: a picture placed by its two projected corners then lines up at every zoom, because
geoMercator is linear in 3857. The DEFRA overlay requests EPSG:4326 and stretches it, which is a small skew; this one
has none.

**Sharp only once zoomed in (review, 2026-11-02).** It shipped `image-rendering: pixelated` throughout, "because each
pixel is one postcode's step". At the opening zoom that is wrong: London's picture is ~2,300 px wide drawn ~690 px
wide, so nearest-neighbour keeps one pixel in three, the steps alias into stripes (moire) and the 1 px district lines
drop out. `setPlanesRendering(k)` now smooths (`auto`) until one picture pixel covers one screen pixel
(k x placed width / picture width >= 1) and draws sharp from there; the zoom handler and every paint call it.
`tests/planes-layer.mjs` measures the DRAWN width over the picture's own at 0.9 and 1.1 of that zoom, so a
threshold anywhere else (0.5 went red) or a handler that never switches (red) fails.

**The busiest airport, never a total (review, 2026-11-02).** A postcode under two airports (E1 4FG on westerly days:
Heathrow and London City) is drawn in the higher step, which is the BUSIEST airport's count, not the two added. Adding
is not valid either: each airport's kinds of day are its own, so Heathrow's "flying west" days and London City's are
different sets. The first legend said "planes overhead, a day" as if it were a total; it now says "from the busiest
airport over each postcode", and so do the About text, `index.json` (`rule`, `blank`), the toggle's title and
CHANGELOG.

**The legend says nothing until it knows (review, 2026-11-02).** The steps used to show before `index.json` arrived,
and "About this data" stayed for a city with no picture. The switch, the steps and the disclosure are `hidden` in the
markup and `paintPlanesLayer()` shows them only for a city with an entry. The test HOLDS `index.json` (page.route) to
reach the before-state on purpose, with service workers BLOCKED: `sw.js` claims the page, and a request it makes never
reaches `page.route`, so the hold silently did nothing at first (the check went red for the wrong reason). The page's
own `[hidden] { display: none !important }` does the hiding: a per-element `[hidden]` rule added here survived its
mutation, was dead code, and was deleted; breaking the page-wide rule's `!important` goes red.

**A PNG's palette is not its picture.** `--check` first compared palette indexes and called every picture stale
straight after `--write`: PIL's `optimize=True` re-orders and trims the palette on save. It now compares what each
picture SHOWS (RGBA pixels), and the manifest separately describes the bytes on disk (what the drift check compares
the live files with), so another zlib packing the same pixels differently is not a false alarm.

**One orange layer at a time.** DEFRA aircraft noise is multiplied onto the map in an orange ramp; the planes layer
is another. Together they read as neither legend, so switching one on clicks the other off through its own button
(its pressed state and legend follow). `tests/planes-layer.mjs` holds both directions.

**A survivor that was dead code.** Of six breaks to the map code, five went red. The sixth removed clearing the last
city's picture when a city has none, and stayed green, because every render makes new picture elements: the code
could never run. It was deleted; the test still holds the behaviour from the DOM ("no picture after switching").

### The district under a tap (2026-11-03, branch `map-fixes`)

Bill picked "small card" for the planes layer's next step: tap the map, see the postcode district and its page. The map
has no district shapes, only the outline PICTURE, so `build_planes_layer.py` now also writes `<city>-district-ids.json`:
the same district grid the outlines come from, at 2 picture pixels a cell (50 m), each row run-length coded. A list of
numbers, not a colour-coded picture: a browser may colour-manage an image, and a shifted colour names the wrong
district. 78-219 KB a city (20-56 KB gzipped), fetched on the first tap only. Nothing about the tap is sent anywhere
(Bill's privacy line); the reverse geocoder the map uses for "locate me" (postcodes.io) was the alternative, rejected
for that reason.
- A tap is converted exactly as the picture is placed: the pointer in the picture's own coordinates (zoom included), as
  a fraction of its box, times its pixel size. `districtFromGrid` mirrors `district_at` line for line; each is tested on
  its side (`test_build_planes_layer.py` on made-up grids, 2 of 3 mutations red, the third an equivalent mutant whose
  redundant bound was deleted; `tests/planes-layer.mjs` on the BUILT files: targets are cells deep inside a district,
  taken from the files, never typed).
- A card only for a district `planes-districts-by-council.json` lists (the pages' one holder, as the front page's
  `planesLinks`): IG7 has no page and gets no card. Never a figure on the card.
- THE LISTENER IS ON THE WHOLE MAP (`svg.on('click.planesCard')`), not on the borough paths: on a phone the place labels
  cover much of west London, and a tap on a label reached no borough handler. d3-zoom swallows the click that ends a drag.
- BESIDE THE TAP, flipped to stay in the map, never under the phone's floating search box (measured: its height
  varies). A fixed corner was tried first: top-left sat on the desktop's title and city buttons and under the phone's
  search box. Checked at 1366 and 390 by `elementFromPoint` at the card's corners, not by its `hidden` flag.
- A NEW KIND OF OUTPUT NEEDS ITS OWN DEPLOY LINE. `planes-layer-deploy` shipped the pictures with
  `--exclude "*" --include "*.png"` and `index.json` by name, so the first `<city>-district-ids.json` files stayed on
  this PC: every grid answered 404, the map treated that as "no card", and the deploy itself reported success. Nothing
  in the build, the tests or the deploy could fail, because each read the local files. The drift check caught it (7
  UNREACHABLE), since it reads the tracked manifest and asks the live origin. Keep that order of trust: when a builder
  starts writing a new kind of file, add its deploy line in the same change, then prove it from the origin.
- THE CLOSED LEGEND ON A SHORT SCREEN IS A CHIP (2026-12-07). Under `(max-height: 500px)` the legend's cap
  (`100dvh - 126px - --sheet-footer-bottom`) left a band 0-40 px tall, because the sheet footer sits straight under the
  search card (it ends at 201 at 568x320): the closed legend showed 38-41% of its 32 px button inside its light frame,
  50% at 740x360. Closed, `.map-legend:has(> .legend-toggle[aria-expanded='false'])` drops the cap and the frame and is
  one dark chip padded like Layers (48 px, 8 px under the search card at 568x320); open, nothing changed. Bill saw it
  as "an empty box". `tests/responsive.mjs` CUT holds it; the story is in `quality-gates.md`.
- THE CLOSED FOOTER IS A PILL (Bill's pick B, 2026-12-07; review page claude.ai/artifact/8wGVuMUswRQupNYTHCLLSb).
  `.app[data-mview='search'] > .sidebar > .sheet-footer:not(:has(.sheet-more[open]))`: `fit-content`, centred, a light
  fill (rgba(250,250,249,0.94)) and a hairline edge, radius 999px; it stays `pointer-events: none` with its links opting
  in. At 568x320 it sits at 152-184, clear of Legend, locate and Layers (measured, all six phone sizes). The OPEN "More"
  card is untouched, and on master too it covers those three controls and, at 568x320, runs six links off the screen:
  a finding, not yet fixed. `--sheet-footer-bottom` is measured at load and on resize only (188 px at every size in an
  emulated phone, where the pill's bottom is 184-218): never quote it as following the pill.
