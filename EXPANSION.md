# Expansion: which cities and countries are reachable, and what each costs

**Written 2026-08-11.** Every figure here was measured on the day, not recalled.
Where something has not been verified it says so, because the expensive mistake
in this project has repeatedly been treating "the dataset exists" as "we have
the data" — DEFRA publishes an aircraft surface for all 16 English airports and
it still only reaches 0.5% of West Yorkshire's postcodes.

## The one fact that shapes everything

**Eleven of our thirteen cities cost almost nothing to add because every source
is national.** The nation, not the city, is the unit of work.

| Source | What it feeds | Coverage | Verified |
|---|---|---|---|
| ONS NSPL | postcode → borough, coordinates | **UK** | in use |
| HM Land Registry HPI | avgPrice, trend | **UK** | in use |
| HM Land Registry Price Paid | neighbourhoods, sold prices | **England + Wales** | 2026-08-11 |
| ONS Table C4 | crimeRate | **England + Wales** | in use |
| DEFRA background pollution maps | airQuality, NO₂, PM2.5 | **UK** | 2026-08-11 |
| DfE Progress 8 | schools | **England only** | in use |
| DEFRA noise mapping Round 4 (road) | roadNoise | **England only** | 2026-08-11 |
| DEFRA noise mapping Round 4 (aircraft) | aircraft Lden | **England, 16 airports** | 2026-08-11 |
| EA Risk of Flooding from Rivers and Sea | flood | **England only** | 2026-08-11 |
| NaPTAN | transport | **Great Britain** | in use since v3.6 |
| NHS Organisation Data Service | healthcare | **UK** | in use since v3.7 |

So an **English** city-region needs no new data integration at all. A Welsh one
loses schools, road noise and flood. Scotland and Northern Ireland change the
publisher for almost everything.

## Where we are

94 local authorities across 13 cities, 11 of them on the consumer site as well as the API. Measured against HM Land Registry's 2025
transactions, that is **34.6% of all residential sales in England and Wales**,
from 318 districts of which we cover 81.

## Next UK city-regions, ranked by market size

Ranked on 2025 transaction volume, grouped into the travel-to-work city-regions
the product already uses. **All are in England, so all are "free" in the sense
above** — the work is registry wiring, boundaries and a neighbourhood build, not
new sources.

**Visitor demand is measured since 2026-10-13.** The front page asks a visitor it
cannot answer to vote: a UK council area (from an uncovered postcode) or a country
(from a search that finds nothing). Each vote is a GoatCounter event, `want/uk/<area>`
or `want/country/<code>`, read in the dashboard with the path filter `want`. Read it
beside the sales column, never instead of it: a page reload can vote again, and a
handful of votes from one area is one interested person, not a market.

| # | City-region | Likely LADs | 2025 sales | Notes |
|---|---|---|---|---|
| - | **Greater Norwich** | Norwich, Broadland, South Norfolk | ~6.5k | **API-ONLY PREVIEW, DEPLOYED 2026-09-27.** Not ranked on volume - built on demand, after a Norwich user's report. 3 of 4 liveability inputs everywhere (no district P8); airport not in DEFRA Round 4 (geometry, floored). Promoting it to the site needs CITY_DATA, chip, stations, neighbourhoods and a projection fit |
| 1 | **Nottingham** | already in `LAD_TO_BOROUGH` | ~20k | **API-only, and now promotable.** Healthcare (v3.7) took Broxtowe, Gedling and Rushcliffe to two measured inputs, so they clear the floor - it stays back on judgement (`live` 2.6 on two inputs), not impossibility |
| ~~2~~ | ~~**Leicester**~~ | **DONE 2026-08-11, ON THE SITE.** City plus all 7 Leicestershire districts | ~15k | Widened from 4 to 8: a 4-authority cohort spans only 230k-281k |
| 3 | **Bournemouth + Poole** | BCP, Dorset | ~14k | **NOT VIABLE as a 2-authority cohort.** 315,473 vs 326,381 is 3.5%, which min-max over two items renders as a 10-point affordability spread. Needs a wider grouping (a Solent region of 5) or leave out |
| ~~4~~ | ~~**Teesside**~~ | **DONE 2026-08-11, ON THE SITE.** All 5 Tees Valley unitaries | ~13k | Spans Cleveland and Durham forces, so needs a crime include-list |
| 5 | **Stoke + Staffordshire** | Stoke-on-Trent, Newcastle-under-Lyme, Staffs Moorlands | ~9k | |
| 6 | **Hull + East Riding** | Hull, East Riding | ~11k | Large but two-unit |
| 7 | **Derby** | Derby, Amber Valley, Erewash, South Derbyshire | ~11k | Shares East Midlands Airport |
| 8 | **Southampton + Portsmouth** | Southampton, Portsmouth, Eastleigh, Fareham, Havant | ~12k | Southampton Airport has a DEFRA surface |
| 9 | **Brighton + Hove** | Brighton and Hove, Adur, Lewes | ~7k | Gatwick surface partly covers it |
| 10 | **Plymouth** | Plymouth, South Hams, West Devon | ~7k | No airport; the South Yorkshire path already handles that |
| 11 | **Milton Keynes** | Milton Keynes, Central Bedfordshire | ~10k | Luton surface partly covers it |
| 12 | **Coventry + Warwickshire** | Warwick, Rugby, Nuneaton | ~8k | Coventry itself is already in West Midlands |

**Not city-regions, but the largest uncovered units by volume**, and worth
knowing they exist: North Yorkshire (11,599 sales), County Durham (10,342),
Somerset (9,979), Cornwall (9,830), Buckinghamshire (8,817), Wiltshire (8,501),
Cheshire East (8,282). These are large rural unitaries rather than cities. They
would work technically — every source covers them — but "borough" means
something different there, and the product's framing is urban.

## Countries

### Wales — partial, and the gaps are structural

Already present as Cardiff (API-only, 4 LADs). **Blocked from the site by
missing schools data**, and two more gaps found on 2026-08-11:

| Component | Status |
|---|---|
| Prices, trend, neighbourhoods | **Works** — Land Registry covers Wales |
| Crime | **Works** — ONS Table C4 covers Wales |
| Air quality | **Works** — DEFRA grid is UK-wide |
| Schools | **No Progress 8.** Wales uses its own measures; needs a separate source and a separate methodology statement |
| Road noise | **Natural Resources Wales**, not DEFRA. Excluded by name in `NO_ROAD_COVERAGE` |
| Flood | **NRW**, not the EA. Excluded by name in `NO_FLOOD_COVERAGE` |

Adding Wales properly means integrating NRW twice and answering the schools
question. Cardiff, Swansea and Newport together are a modest market; the work is
not proportional to the return yet.

### Scotland — a different publisher for almost everything

Nothing is wired. Every component changes hands:

| Component | Likely source | Verified |
|---|---|---|
| Prices | **Registers of Scotland** — Land Registry does NOT cover Scotland | no |
| Crime | Police Scotland / Scottish Government recorded crime | no |
| Schools | Scottish Government; no Progress 8 equivalent | no |
| Noise | Scottish noise mapping (Transport Scotland) | no |
| Flood | **SEPA** flood maps | no |
| Air quality | DEFRA grid **does** cover Scotland | yes |
| Postcodes | NSPL covers Scotland | yes |

Edinburgh and Glasgow are genuinely attractive markets, but this is the largest
single integration on the list — five new publishers. Treat it as a project, not
a city addition.

### Northern Ireland — smallest market, most bespoke

Land & Property Services rather than Land Registry; NISRA for statistics; a
different postcode and LGD geography. Lowest priority on both effort and return.

### Ireland, and beyond the UK

New York works because its inputs are **curated**, not derived — it is the
exception this repo keeps having to special-case (`NO_ROAD_COVERAGE`,
`NO_FLOOD_COVERAGE`, FEMA flood bands, DOT road noise). Adding a second
non-UK city repeats that cost unless the country has a comparable open-data
stack.

Ranked by how close each is to having one:

1. **Ireland** — Property Price Register (prices), EPA (air, noise, flood).
   Nearest thing to a drop-in outside the UK.
2. **Netherlands** — exceptional open data (Kadaster, RIVM, PDOK). Small market,
   high data quality.
3. **Australia** — state-by-state rather than national; each state is its own
   integration.
4. **United States beyond NYC** — HUD/Census/EPA/FEMA are national, but property
   prices are county-level and fragmented. The existing NYC entry is curated and
   does not generalise. **Re-opened 2026-10-02 on Bill's instruction: San
   Francisco is next, built DERIVED not curated, for a US audience. See "San
   Francisco" below - the survey changed this ranking's premise.**

### San Francisco (decided 2026-10-02; survey done, nothing built)

Bill's ruling: build it properly, not as a second curated city. Goal: a US
audience and more visits. Every source below was CALLED on 2026-10-02, not
recalled; the result is what answered.

| Need | Source | What answered | Reach |
|---|---|---|---|
| Runways, glide angles, departure and arrival routes | **FAA CIFP** (`aeronav.faa.gov/Upload_313-d/cifp/CIFP_261001.zip`, 9.1 MB, ARINC 424, 28-day cycle; the FAA page needs a browser User-Agent, as the UK AIP host does) | KSFO 8 runway records, 3 ILS, **11 SIDs**; KOAK 8 / 3 / **11**; KSJC 4 / 2 / **7**. Every SID is CODED, where six UK airports publish charts only | **Every US airport** |
| Aircraft noise picture | **BTS National Transportation Noise Map 2022**, tiles at `tiles.arcgis.com/tiles/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_Noise_2022_CONUS_aviation/MapServer` (`TilesOnly`, EPSG:3857, levels 0-23) | A tile over SFO returns the SAME seven colours as `NOISE_SCALE_BTS` | Lower 48 states |
| Crime | **DataSF** police incidents (`data.sf.gov/resource/wg3w-h783`), carries `analysis_neighborhood` | Current to 2026-09-30 | San Francisco only |
| Area boundaries | **DataSF Analysis Neighborhoods** (`data.sf.gov/resource/j2bu-swwd`) | 41 neighbourhoods, GeoJSON | San Francisco only |
| Prices | **Zillow ZHVI by neighbourhood** (103 MB CSV) | 107 San Francisco neighbourhoods, all with a value for 2026-08-31, from USD 477k (Tenderloin) to USD 4.96M (Presidio Heights) | US. **Zillow's 107 are NOT DataSF's 41**, and **its reuse terms have not been read** - a gate before any price is published, and before any is sold |
| Price trend | **FHFA HPI by ZIP** (`fhfa.gov/hpi/download/annual/hpi_at_zip5.xlsx`, 39.75 MB, to 2025, updated 2026-03-31) | **Only 95 of our 165 ZIPs carry a 2025 value; 23 of the 50 cities have NO valued ZIP**, Palo Alto among them (measured 2026-10-06). An index, no dollar figure, built from Fannie Mae and Freddie Mac mortgages only, so the dearest areas (jumbo loans) drop out, and FHFA itself calls the series "developmental" | US, public domain (FHFA: "in the public domain and may be copied and distributed without permission") |
| Price level | **Census ACS 5-year, table B25077** (median home value), BULK file `www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/acsdt5y2024-b25077.dat` (pipe-delimited, 18.5 MB, no key) | 2020-2024; all 50 cities; **capped: 16 of the 50 read "$2,000,000 or more"** (value `2000001`, margin `-333333333`, a code, not a reading). Oakland USD 929,900, San Bruno USD 1,207,500. 2021-2025 due ~December | US federal work. **The Census API now refuses keyless calls** (302 to `missing_key.html`, measured), so the bulk file is the route |
| Crime | **California DOJ OpenJustice, Crimes and Clearances** (`data-openjustice.doj.ca.gov/sites/default/files/dataset/2026-07/Crimes_and_Clearances_with_Arson-1985-2025.csv`, 6.3 MB; found through the site's `/jsonapi/file/file` listing, since `openjustice.doj.ca.gov/data` is a script shell with no links) | 1985-2025 by agency. **45 of the 50 cities have a row; Half Moon Bay, Millbrae, Portola Valley, San Carlos and Woodside do not** - each is policed by the San Mateo County Sheriff under contract, and DOJ's own context PDF says their crime is counted in the sheriff's figures | Public domain (oag.ca.gov/conditions: "Considered in the public domain") |
| Population (for crime rates) | **Census city population estimates** (`www2.census.gov/programs-surveys/popest/datasets/2020-2025/cities/totals/sub-est2025_6.csv`, 110 KB, no key, `SUMLEV=162`) | 2025; all 50 cities match on GEOID | US federal work |
| Area boundaries, national | Census cartographic files (`www2.census.gov/geo/tiger/GENZ2023/`) | Downloads | US, public domain |

**BTS's own limit on its noise map, which shapes how a US city may use it:**
the 2022 edition is a 24-hour average (LAeq), published "to facilitate the
tracking of trends" and "should not be used to evaluate noise levels in
individual locations". So it is the PICTURE on a US map, as it is for New York,
and never a per-address measurement the way DEFRA's raster is in England. A US
quiet score comes from the flight-path geometry, labelled as an estimate.

**Three things the survey found that are not about San Francisco:**

1. **NEW YORK'S AIRCRAFT-NOISE LAYER IS DEAD ON THE LIVE SITE** (FIXED and
   DEPLOYED the same day, stage 0 below; verified from the origin).
   `geo.dot.gov` (both noise entries in `US_MAP_SERVICES`) refuses connections
   from two networks; the live page times out twice and the legend reads "BTS
   AIRCRAFT NOISE (dB DNL) (NO DATA)". The honesty mechanism worked; the layer
   did not. The 2022 edition above replaces it. **It is a URL change, not a
   code change** (corrected the same day: `renderTileGrid` already requests
   `/tile/{z}/{y}/{x}`; the registry's `type: 'arcgis-export'` label is what
   misled). It needs `tiles.arcgis.com` in the CSP `img-src`, the live half of
   `check_noise_legend.py` repointed, and LICENSING, SUBPROCESSORS and
   privacy.html updated. The `road`, `flood` and `airQuality` entries in
   `US_MAP_SERVICES` are referenced by NOTHING, so three documents describe
   browser requests the page never makes.
2. **`data.sfgov.org` now redirects to `data.sf.gov`** through an HTML page a
   script does not follow. Use the new host.
3. **The Census API now requires a key** (free; Bill's to request). FEMA's flood
   service reset the connection from here; untested from the US.

**Why this changes the ranking above:** the US was last because prices are
fragmented. That is still true. But the product's niche is now flight paths
(Geovation, 2026-10-02), and for flight paths the US is the BEST-served country
surveyed: one federal file codes every route at every airport.

**Stages, in order.** (0) Repoint the dead New York noise layer to the 2022
tiles. (1) A US flight-path builder from the CIFP, the sibling of
`build_flight_paths.py`, for SFO, OAK and SJC - and New York's three airports,
whose corridors are still hand-drawn. (2) San Francisco on the map: boundaries,
routes, noise tiles, quiet scores. (3) Crime, transit and the other liveability
inputs. (4) Prices, once Zillow's terms are read. (5) Area pages and a launch
post.

**STAGE 1 DONE 2026-10-02 (branch `us-bay-area`): the record, not the wiring.**
`scripts/build_us_flight_paths.py` parses the CIFP into
`data/us-flight-procedures.json`, the same shape as the UK record: seven
airports (SFO, OAK, SJC; JFK, LGA, EWR, TEB), 42 runway ends, 69 departure
transitions, cycle 2610. `--check` is a blocking preflight stage and re-derives
the record from the zip whenever the (gitignored) zip is on disk. It feeds NO
holder: nothing in the Lambda or index.html reads it yet.

- **Verified against a second source, not against itself.** Drawn over BTS's
  2022 noise tiles, every airport's approach lines lie along the noise lobes.
  And the bearing MEASURED between each runway's two thresholds agrees with the
  published magnetic bearing plus variation at all 42 runway ends.
- **What it refuses to draw, each learnt from the real file.** A route stops
  where radar vectors begin (Oakland's COAST9 would otherwise have been a
  straight line to a fix 90 km away); an initial fix the route never reached is
  not drawn to; a fix that only anchors a course is not a point (San Jose's
  SUNOL1 names the Oakland VOR); and a runway with no published glide angle
  gets none (SFO 01L/01R, OAK 15/33, JFK 13R, TEB 01), with the reason.
- **The review before the first commit found two FALSE statements in the
  record, both an absence written up as a fact.** Oakland's SLNT3 is one
  common-route record keyed to runway 30; the builder read runways only from
  runway transitions, found none, and recorded the departure as leaving all
  eight runways, the two general-aviation ones included. And Kennedy 13R and
  Teterboro 01 said "none published" when the FAA's own not-coded list names
  an approach to each (R13RZ, R01): published, not coded. The reason now says
  which of three things is true - not coded, none published, or (when the list
  was not read) none in the file. Same pass: `--check` with no zip on disk
  compared the record with itself and printed PASS, on what is every fresh
  clone; it prints UNVERIFIED now, which preflight shows as INCONCLUSIVE. Ten
  new tests, each proven red by removing its fix.
- **NEW YORK'S MAIN DEPARTURES ARE NOT IN THE FILE AT ALL.** The FAA's own
  Not_In_CIFP list names JFK5, LGA7, EWR5, LIB5 and TEB4 (by their names
  the airports' own radar-vector departures; the list does not say, and the
  charts were not read) - so Kennedy has 3 coded transitions with fixes and
  Newark 1. The
  record names what is missing (`procedures_not_coded`). Consequence: deriving
  New York gives every approach line and few departure lines, so its
  hand-drawn departures cannot simply be swapped for derived ones. The Bay
  Area is better served: San Francisco has 22 coded transitions.
- **A licence obligation arrives with the first published route.** The CIFP is
  "not copyrighted", but the FAA "requires that product developers ... include
  warranty disclaimers" (LICENSING.md). No page carries one yet.
- **`tests/fixtures/*` is ignored by default**, like `data/*`: the real KSJC
  excerpt the parser tests read had to be un-ignored by name, or they pass
  here and fail on every fresh clone.

**DECIDED 2026-10-02 (Bill): an "area" is a BAY AREA CITY**, accepting the
bigger build - San Francisco as one area beside South San Francisco, Millbrae,
Oakland, Alameda, San Jose and the rest, because that is where the aircraft
noise falls. Consequences: DataSF's crime and neighbourhood files stop at the
city line, so crime needs a source that covers every city (the FBI's agency
figures are the candidate, NOT yet called); boundaries come from the Census
place file; and San Francisco's 41 neighbourhoods become the NEIGHBOURHOOD
ranking beneath the city, as London's are beneath its boroughs. Which cities,
and the key (`bayarea`, not `sanfrancisco`), are stage 2's first decisions.

**WHICH CITIES, MEASURED 2026-10-02 (the rule is still Bill's to pick).** Every
incorporated city and town in the Census place file
(`www2.census.gov/geo/tiger/GENZ2023/shp/cb_2023_06_place_500k.zip`, 1.4 MB,
public domain, no key) inside a box round the bay was tested against the
stage 1 record: each runway's final approach back to 3,000 ft, and the first
30 km of every coded departure.

| Rule | Cities | What the map looks like |
|---|---|---|
| A route passes over or within 1 km | **33** | Holes: Belmont and San Carlos missing between San Mateo and Redwood City; Palo Alto and Mountain View missing |
| The four counties that hold the three airports (San Francisco, San Mateo, Santa Clara, Alameda) | **50** | Continuous. Holds 31 of the 33; Danville and San Ramon (Contra Costa) are the two outside. Seven of the 50 have no route within 5 km (Cupertino, Gilroy, Los Altos, Los Altos Hills, Los Gatos, Monte Sereno, Saratoga) |
| All nine Bay Area counties | about 100 | Marin, Sonoma, Napa and Solano add 22 cities with no route within 1 km |

- **A city map has holes that are not cities.** Twelve unincorporated
  communities (Census "CDPs") have a route within 1 km, and six sit directly
  under Oakland's approaches: Castro Valley, San Lorenzo, Ashland, Cherryland,
  Fairview and (San Francisco's) El Granada. The place file carries them too
  (`LSAD` 57 against 25 for a city and 43 for a town), so they can be drawn as
  areas; whether they can be SCORED depends on each later source naming them.
- **The file has no county column.** A place was put in a county by its
  centroid against the 20m county file; good enough to count, not to publish.
- **Shapefile only, and no shapefile library is installed here.** The format
  is simple enough to read with `struct` (about 30 lines); do that rather than
  add a dependency to a build script.
- **Palo Alto's well-known complaint is about ARRIVALS at 4,000-5,000 ft**,
  which nothing here draws: arrivals before the final approach are radar
  vectored in the UK and are not drawn there either. If the Bay Area needs
  them, the CIFP codes the STARs (subsection E); stage 1 did not parse them.
  **Drawn since 2026-10-06 - see "ARRIVALS" below.**

**DECIDED 2026-10-02 (Bill), and BUILT the same day: a flight-path page FIRST,
the four airport counties, 50 cities.** `/bay-area/` is a standalone page, not
a city on the map: `scripts/build_bay_area_page.py` renders it from the stage 1
record, the Census outlines (`data/us-bayarea-places.json`) and BTS's noise
picture stitched onto our own origin. No score, no decibel figure, one inline
SVG, no script but the visit counter. `--check` is a blocking preflight stage.
What it says of each city: the share of its area on the noise map (the table's
order), whether a final approach or a coded departure passes overhead, and the
lowest height on the glide path. 15 of 50 have an approach overhead, 17 a
departure, 26 are on the noise map.

- **BTS's noise map is LAND ONLY.** San Francisco's main approach (runways
  28L/28R, over the bay) is on painted pixels for 2% of its last 8 km; its lobe
  appears only where it crosses the shore at Foster City. A cross-check that
  asked for every approach to lie on the picture failed a correctly placed one.
  It asks for every THRESHOLD, and each airport's best-covered approach.
- **The map also holds airports nobody here draws** (Livermore, a strip beside
  Sunnyvale, others). Livermore is 36% on the noise map from its own airfield.
  That is why the column is "aircraft noise" and names no airport.
- **Order by the noise map, never by route geometry.** San Francisco's runway
  10 approaches are published and rarely flown; by "lowest aircraft overhead"
  they put San Bruno and South San Francisco at the top for the wrong reason.
  The FAA file says where a route is, not how often it is used.
- **The Census outlines are 1:500,000 and cannot settle anything within a few
  hundred feet.** Against the UNSIMPLIFIED file, San Jose's runway 12R
  threshold is 126 m inside Santa Clara. "The airport is inside the city" is
  therefore decided by the airport's reference point, and a height under 500 ft
  is printed as "under 500 ft, beside the airport".
- **San Francisco's boundary includes the Farallon Islands**, 45 km out to sea,
  so a box round every ring is mostly ocean: the frame and the county test use
  each place's largest ring.
- **The place file has no county column.** A city is put in a county by points
  strictly INSIDE it (its edge may be the county line), and the count per
  county is asserted: 1, 20, 15 and 14.
- **Runway ends with no published glide angle are not drawn** (SFO 01L/01R,
  OAK 15/33), and arrivals before the final approach are not drawn at all:
  Palo Alto, known for exactly those, shows no line and the page says why.
  (Superseded 2026-10-06: the coded arrivals are drawn now, below.)
- **Twenty-eight unincorporated communities are outlined; seven have a route
  overhead** (Castro Valley and San Lorenzo among them) and are named under
  the table, since they are in no city's row.
- **Still to do for the scored city (stages 2-5 below are unchanged):** the
  by-name New York branches, prices, crime, ZIP search, area pages. **Bill, the
  same evening: "have San Francisco as part of the map" - so stage 2 is next.**
  `preview/hp-engine.js` (was `design/`) already draws the 50 cities, the FAA routes and the BTS
  picture as a city beside the UK ones, from this page's files, which is the
  target picture. The one-way-door rules above still apply: outlines must be
  un-ignored by name, the file must not be called `*-boroughs.json`, and
  `BACKEND_ONLY_PRICES` has no currency filter.
- **RULED 2026-10-03 (Bill): the scored city ships in TWO RELEASES.**
  Release 1 puts the Bay Area on the main map with what is already held and
  checked - 50 cities, routes, the noise picture, city and ZIP search, a
  Quiet Skies estimate per city and ZIP - and NO overall score: one
  estimated input is not a composite, and every other city is held to a
  two-input floor. Release 2 adds prices and the liveability inputs, and
  with them the overall score, the neighbourhood tier, area pages and the
  launch post. ZIP search needs a ZIP-to-city table and ZIP centre points;
  the Census publishes both as files (gazetteer and relationship files),
  believed to be plain downloads needing no key - not yet fetched. **The
  release 2 sources were FETCHED on 2026-10-06 (table above) and none needs a
  key**: prices from the ACS bulk file, crime from California DOJ, population
  from the Census estimates file. The FBI's Crime Data Explorer needs an
  api.data.gov key and is only worth having as a cross-check. Three rules
  come out of the measurement, and each is the "absence is not a reading"
  rule again: **publish ACS's cap as "$2M+", never as 2,000,000** (16 cities
  share it); **the five sheriff-contract cities have no crime rate of their
  own** - say so, never share the sheriff's county total out among them; and
  **FHFA cannot carry a trend for the dearest half of the region**, so the
  trend was a DECISION for Bill: **decided 2026-10-16, FHFA's county series,
  labelled county-wide** (decision 3 of release 2), and BUILT the same night
  (`scripts/build_bayarea_trend.py`, `data/us-bayarea-trend.json`: 2025, Alameda
  -1.91%, San Francisco +0.50%, San Mateo -0.61%, Santa Clara -0.63%). Stations
  are built too (`scripts/build_bayarea_transit.py`: 334 rail, metro and
  light-rail stations from BTS; cable cars left out, Capitol Corridor a recorded
  gap). Zillow stays behind its unread terms.
  Reports there follow England's rule: free to read on screen for a person's
  own home and for residents' groups, and until a level can be stood behind
  they are routes summaries.

**What a second US city must touch** (code survey 2026-10-02; line numbers
omitted because they move - search for the names). New York is wired in BY
NAME in about 25 places, and a second US city would fall into the UK branch at
each of them, silently. Generalise these FIRST, each to a test on country or
on the registry, before any Bay Area data exists:

- **Lambda:** `english=(city != 'nyc')` and `_live_inputs_present` (the site
  already tests `country !== 'United States'`, so the two would disagree and
  the parity gate would go red); the ZIP routing in `resolve_query` and its
  static `NYC_ZIP_TO_BOROUGH` / `NYC_ZIP_CENTROIDS` tables, 404 note and
  `supportedNycBoroughs` key (`score_bulk.py` reads it); `_US_AIRPORT_CODES`
  (any US airport outside it reads about five times too quiet);
  `_quiet_across_all_geometry`; `_postcode_coverage_notice`, which would tell
  a Californian that "DEFRA publishes no noise contours for that airport";
  and the two provenance lines that say New York is the only USD city.
- **Site:** the three `currentCity === 'nyc'` tests gating the noise tiles;
  `handleUsZipSearch` and its not-found copy; the `deriveCityFromBorough`
  skip; the autocomplete suppression; `airportNoiseScale`; `crimeNote`;
  `buildPropertyLinks` (a US city gets Rightmove); the transit panel's subway
  copy; `PATH_COLORS`; and `MAJOR_AIRPORT` / `SECONDARY_AIRPORT`.
- **Scripts:** `NO_ONS_COMPARISON` and `DERIVATION_EXEMPT` (both REQUIRED, the
  gates red on an unaccounted city); `fetch_defra_road_noise.py --all`, which
  excludes New York by name and would fetch DEFRA tiles for California;
  `fetch_ea_flood_risk`; and `build_area_pages.py`, whose open-data writer
  skips only `nyc` and **would publish a US city into the UK CSV under the
  Open Government Licence**, and whose price formatter prints sterling only.
- **A pooling decision hides in here.** Price and growth pools are keyed on
  CURRENCY, so a second USD city joins New York's pool automatically and moves
  New York's affordability and growth scores. That is correct, and it makes
  every sentence saying "the USD pool is New York's five boroughs" false.
- **Launch on the site, not API-only:** `build_hpi_prices.py` writes every
  backend-only city's prices into the page's sterling pool with no currency
  filter, so an API-only US city would leak dollars into UK affordability.
- **Tests extend, they do not block:** the NYC-specific tests pass untouched
  with a second US city present, so each gap above ships green unless a test
  is added for it.
- **STARTED 2026-10-03 on branch `bay-area-on-map` (release 1, step 1).** The
  page had ELEVEN tests of New York by name in code; the rest of the matches
  are comments. Five asked what KIND of city this is and now ask the
  registry: the three noise-tile branches through `paintsNoiseFromTiles()`,
  and the two UK-only-service branches (the admin-district match and the
  autocomplete) through `isUkCity()`, which already existed for the EPC and
  sold-price panels. Six carry New York's own CONTENT and stay by name until
  the Bay Area's equivalent exists: the ZIP table, the altitude bands,
  `crimeNote`, the two listing-link branches and the flight-tracking advice.
  The Lambda's six are untouched and go with the Bay Area's Lambda entry, in
  the deploy that adds it. **`tests/test_us_city_branches.py` declares all
  twelve that remain** and fails on a new one or on a declared one that has
  gone; `tests/smoke-local.mjs` CONSTRUCTS a second US city and proves no UK
  lookup claims it (red on the old by-name skip, where the constructed city
  claimed "Brooklyn"). Next in release 1: the Bay Area's registry entry
  (outlines un-ignored by name, not `*-boroughs.json`), its routes and noise
  tiles on the live map, the ZIP tables, then the Lambda entry and the quiet
  estimate, which need a backend deploy.
- **ZIP TABLE BUILT 2026-10-04, and ZIP search is live on the new front page
  first.** `scripts/build_bayarea_zips.py` derives `data/us-bayarea-zips.json`
  from three Census files, all plain downloads with no key (the 2024 ZCTA
  gazetteer and the 2020 ZCTA-to-county and ZCTA-to-place relationship
  files): **165 ZIP areas** (San Francisco 28, San Mateo 30, Santa Clara 58,
  Alameda 49), each with its centre point, its county and the city holding
  the most of its land WITH that share. `--check` is a blocking preflight
  stage; with the Census files absent it still tests the table against the
  city outlines (93 of 94 centre points fall inside the city named).
  - **The rule was got wrong first, and the data showed it.** Naming a city
    only at half the land or more left 34 ZIPs in "no city", 95014
    (Cupertino, 44%) and 94550 (Livermore, 5%) among them, because those ZIP
    areas reach far into empty hills. The half-or-more rule is for publishing
    a STATISTIC under a label; finding the city a person means is a different
    job. Now the largest held city is always named with its share (162 named:
    94 at 90% or more, 37 at half to 90%, 31 under half), and the page words
    it by the share. Three lie in no city the map holds.
  - **The land in no city is a ROW in the relationship file** (an empty place
    GEOID), and it is the largest row for 31 ZIPs. It is never "the place".
  - **The guessed floor refused the real table**: "about 300 ZIP areas" was
    from memory; the count, taken two ways, is 165 (173 touch the counties).
  - **The point is the ZIP AREA's internal point**, which in a hill ZIP sits
    in open country, not where its people live. A population centre needs
    block-level counts; not built, and said on the card ("At its centre").
  - On `/preview/` a ZIP opens its city's card with the ZIP's own pin, the
    share in words, and the nearest runway and approach from the ZIP's centre;
    a ZIP outside the four counties gets a sentence and nothing moves. The
    live map and the Lambda still use New York's hand-built tables; this file
    is what replaces the by-name ZIP branch there.
  - **Merged to master and deployed 2026-10-04** (`35f1a2b`, verified from
    the origin; ROADMAP has the record).
- **ARRIVALS, BUILT 2026-10-06** (before area pages and the launch post, on
  Bill's call). The record gains `arrivals` (each STAR's common route, then its
  runway transition) and `approach_transitions` (per approach, from the fix an
  arrival can end at to the start of the final); departures came out
  byte-identical through the shared `walk()`. What the real file taught:
  - **An "IF" means opposite things in the two directions.** On a departure it
    is a fix the route never reached, and the line stops. An arrival STARTS
    with one, and each later segment re-states the previous end fix as its IF.
    The departure rule applied to arrivals left every STAR with no points.
  - **In the UK, stack-to-final is radar vectors; in the US it is often
    CODED.** San Francisco's SERFR4 ends at EDDYY (6,000 ft, over Los Altos),
    and the 28L/28R approaches code transitions from EDDYY through **SIDBY**
    (37.451, -122.145, in Palo Alto; the waypoint that replaced MENLO) to the
    start of the final. The page joins a STAR to a transition only where the
    FAA codes the join, only to a runway whose final it draws, and stops at
    radar vectors (FM/VM). 22 of 39 Bay Area STAR transitions end in vectors.
  - **Published altitudes are mostly FLOORS** ("+04000": at or above), and a
    'B' window stores its CEILING first (LAANE: B FL260 FL220). The record keeps
    `{min_ft, max_ft}` and the page words a floor as "4,000 ft or above",
    never as one number. They are above SEA LEVEL; the page's landing heights
    are above the RUNWAY, and it says which is which.
  - **Where to start drawing is a rule, and it was measured** (cycle 2610): from
    the first fix where the FAA ALLOWS 10,000 ft or lower gives 24 of 50 cities
    overhead; from where it REQUIRES it, 21; the whole coded route, 32, eight
    of them under aircraft published at 20,000 ft or more. Bill took the first.
  - **A city's altitude is published at a fix INSIDE it, or not given.** Menlo
    Park is under SERFR4 and holds no fix: "Yes", with no figure. Nothing is
    interpolated between fixes.
  - The record is 227 KB (19 KB gzipped), New York's arrivals included for when
    its hand-drawn corridors are derived. `/preview/` does not draw arrivals
    yet (ROADMAP).

**Build-order step 4, the Lambda entry: what `CITIES['bayarea']` touches** (code survey
2026-10-22, read-only, nothing run; search for the names, line numbers move). **BUILT the same
evening, in source (ROADMAP START HERE, 2026-10-22 evening); deploys as its own changeset after
29 Oct.** ZIP routing (below) was left for a residents-based table; the rest is done as listed. The
records and anchors are BUILT (`BAYAREA_BOROUGHS`, `US_CALIFORNIA_ANCHORS`,
`scripts/build_bayarea_records.py`); everything below is still to do. Unwired today,
a Bay Area city would score on quiet + afford + growth ONLY: every US field is
ignored without error.

- **Registry:** `postcodeFormat` and `postcodeResolver` are required (`handle_regions`
  reads both; without them `/v1/regions` 500s); leave `hasHistory` out (compare
  declines cleanly); `pool: 'bayarea'` or New York's published scores move
  (decision 2), which flips `test_pool_key.py`'s "no city names a pool" assertion.
- **Scoring:** `live_component_scores` must read `crimePer1000Us` through
  `us_anchored_to_score` (today only `crimeRate`, the UK ramp); `env_component_scores`
  must read `roadNoiseUsSharePct` and `floodSfhaPct` the same way (today only the UK
  fields). `priceTopCoded` is read nowhere: it must reach the response (decision 3).
- **ZIP routing: BUILT 2026-10-23** (branch `bayarea-zip-residents`, merged with Part B of the 29 Oct
  runbook). `scripts/build_bayarea_zips.py` writes the site's `data/us-bayarea-zips.json` AND the
  Lambda's `BAYAREA_ZIPS` from 2020 residents by block (Bill: half or more of the residents in one
  city -> scored as it, the shares said; one rule for both). No coordinate is given, so
  `CITY_GEOMETRY['bayarea']` is still read only through the city bands. Before it: any non-NYC
  ZIP 404ed "NYC ZIPs only".
  `score_bulk.py` reads every `supportedNycBoroughs` 404 as "outside NYC".
- **Provenance:** no `CITY_PROVENANCE['bayarea']`, so `sources` says "Provenance not
  recorded" and `sourceBreakdown` is `{}` (no FAA "as is" line, no adsb.lol credit).
  Reusing New York's callables prints New York wording: `_growth_breakdown_line`'s
  "the USD pool is exactly them", `_afford_breakdown_line`'s "New York is the only city
  ... outside the United Kingdom" (false in New York's OWN response once the Bay Area
  is served), `_LIVE_INPUT_SOURCES` naming NaPTAN, `_env_breakdown_line`'s "DEFRA and
  the EA publish for the UK only". `_postcode_coverage_notice` keeps its by-name `nyc`
  branch (declared in `test_us_city_branches.py`); for SFO/OAK/SJC
  `_defra_contour_status` would say "DEFRA publishes no noise contours".
- **OpenAPI** (`score-demo/openapi.yaml`): four city enums, "14 city-regions, 102
  boroughs", "NYC ZIPs", "USD pool is New York's five"; `check_openapi_matches_engine.py`
  reds on the enum and the counts.
- **Tests that flip or go red:** `test_us_quiet.py`'s `assertNotIn('bayarea', CITIES)`
  (intended) and its FAA/adsb.lol line per provenance city; `test_score.py`'s "scoreable
  but no provenance", the breakdown keys, the published worst residual (measure it);
  the "non-UK city never credits UK bodies" test is HARDCODED to New York, so extend it;
  `test_borough_data_parity.py` (a Lambda city with no borough-extra and not
  backend-only); `refresh_crime_from_ons.py`'s `NO_ONS_COMPARISON` (blocking); no Bay Area
  probe in `check_score_sanity.py` (blind, not red).
- **The site (step 5), and the one decision in the way:** `CITY_DATA.bayarea` is facts
  only (`facts: true`, `boroughRaw` `{}`), and `borough-score-parity.mjs` compares every
  city in BOTH registries, so a backend-first deploy reds it for 50 cities. There is NO
  declared state for "the API scores it, the site does not yet": `BACKEND_ONLY_CITIES`
  means "no CITY_DATA" and is refused for a non-sterling city by `build_hpi_prices.py`.
  So either the site scores in the same release (the one-way door), or a declared
  "site shows facts while the API scores" list is added to the parity gates first.
  **DECIDED 2026-10-22 (Bill): the declared list, API first, site second.** Held both
  ways: a city on it must render NO score on the site, and leaving it is the one-way door.
- **Area pages (step 6):** `build_area_pages.py` iterates CITIES, so it would write 50
  `/area/bayarea/` pages with no price (`fmt_price` is sterling-only), New York's
  afford note, and **50 Bay Area rows in the UK open-data CSV under the OGL**
  (`open_data_rows` skips only `nyc`). `area-pages.mjs` checks UK credits only under
  `/area/nyc/`. `js/home-engine.mjs` would then match "Oakland" to a CSV row before
  the facts card.

**The liveability component is now fully measured**, so depth is no longer the
blocker it was: transport landed as v3.6 and healthcare as v3.7 on 2026-08-11.
Breadth is now the reasonable next move - the ranked English city-regions above
inherit all four inputs with no new integration.

## Measured air quality, beside the modelled maps (researched 2026-10-07)

Underflight's air quality is DEFRA's background maps: MODELLED, annual, 1 km (PCM when this was written; DEFRA's
CMAQ-Urban model from the 2025 year, rolled 2026-12-01). The
question was which MEASURED sources could sit beside them, in the UK and the US, and
whether their licences allow a free site, paid reports and a paid API. Every licence
below was read on its publisher's own page on 2026-10-07; the two Breathe London rows
were re-read independently the same day. Coverage counts are indicative (sites that
reported in the last 14 days), not official.

| Source | What it measures | Licence for our use | Verdict |
|---|---|---|---|
| **AURN** via UK-AIR (Defra) | Reference-grade NO2 and PM2.5, hourly, ratified quarterly; sites reporting in all ten English city regions | OGL: commercial use stated outright | **Use first** |
| **Breathe London, the GLA's API** | 136 low-cost Airly sensors, NO2/PM2.5/O3, provisional | **OGL v3** ("All data made available through the API is licensed under the UK Open Government Licence v3.0"); the GLA approves keys; no implied endorsement | **Use, London only**, labelled low-cost and provisional |
| Breathe London **Communities** (Imperial Projects) | Clarity sensors, NO2/PM2.5 | Non-commercial; commercial "with prior written approval from IPROJ"; no automated extraction | Written approval first |
| LAQN (Imperial ERG) | London monitoring since 1993 | Its own pages contradict each other ("NOT for operational or commercial purposes"; no passing to third parties) | Written approval first |
| Air Quality England (Ricardo) | Council networks | No data licence stated | Ask each council |
| Newcastle Urban Observatory | NO2, PM2.5 and more since 2014 | CC BY 4.0 | **Use, Tyne and Wear** |
| OpenAQ | Aggregator | Each source keeps its licence; the hosted API may not be used to "substantially duplicate or directly compete" with OpenAQ | Discovery only until OpenAQ confirms |
| Sensor.Community | Low-cost PM only, no NO2 | Database licence unconfirmed | No |
| PurpleAir | Low-cost PM | End users "non-commercial, non-public"; no resale; may not be combined with notice-requiring open data, which arguably includes OGL | **No** |
| EPA AirNow | Live US monitors | Must be labelled preliminary; "should not be used to ... ascertain trends ... or support any other government or public decision-making"; 0 NO2 monitors in New York | Live display only |
| **EPA AQS** | Validated US regulatory data, 6+ months behind | EPA Data License, public domain | **Use, US** (credit the state agencies) |
| **NYCCAS** (NYC Health) | 300 m modelled NO2/PM2.5, the nearest US match to PCM | NYC Open Data: no restrictions; the Open Data copy stops at 2019, newer years are on NYC Health's portal | **Use, New York** (confirm the GitHub copy's licence) |
| BAAQMD | 30+ Bay Area stations | "Permission to reproduce may be required" | Take the stations via AQS instead |

**Order, if this is built:** (1) AURN, shown as "measured at <site>, N km away" beside the
PCM figure, never replacing it (its DATA is built, 2026-10-13: `data/aurn-sites.json` from `scripts/fetch_aurn.py`, pinned to the PCM year; the line itself ships with Breathe London); (2) EPA AQS annual means plus NYCCAS, which gives New York
an air-quality figure for the first time; (3) the GLA's Breathe London API for London (its DATA is built, 2026-10-19:
`data/breathe-london-sensors.json` from `scripts/fetch_breathe_london.py`, 116 sensors' 12-month means) and
the Urban Observatory for Tyne and Wear. A low-cost sensor is not a reference monitor, and
the page must say which kind it is. Nothing here is scored: measured air quality would be a
methodology change, decided on its own.

## What to do next, in order

1. ~~Transport, from NaPTAN.~~ **DONE 2026-08-11 as methodology v3.6.** All 81
   boroughs; 52 of 86 moved by more than 0.05; Cardiff became scoreable for the
   first time. The UK city-regions went from 2 of 4 liveability inputs to 3.
2. ~~Healthcare.~~ **DONE 2026-08-11 as methodology v3.7.** `epraccur.zip` 403s,
   but the **ODS syndication API** works and needs no key. All four liveability
   inputs were measured for **78 of 86 boroughs** at v3.7, up from 38. OSM
   Overpass was not needed, so no ODbL share-alike obligation was taken on.
   **Current figure: 84 of 99** (re-counted 2026-08-23 through the Lambda's own
   `live_resolution()`); the 86 became 99 when Leicester and Teesside shipped
   later the same day. This is a planning doc, so the live number is the one to
   plan against - the v3.7 figure is kept beside it as the record of what that
   change achieved, not as the current state.
3. **Cardiff to the site — newly possible as of v3.6.** Its four boroughs held
   `crimeRate` alone, one input, below the two-input floor. Transport made it
   two, so all four now publish a liveability score. Leaving `BACKEND_ONLY` is a
   ONE-WAY DOOR: every borough must be output-compared site-vs-Lambda first, and
   the road-noise and flood layers will read "NO DATA" there because both
   coverages are England's. **Nottingham did NOT move** — Broxtowe, Gedling and
   Rushcliffe gained transport but hold nothing else, so three of its four are
   still on one input. Education is an upper-tier county function, so Progress 8
   is published for Nottinghamshire rather than for them.
4. **Then** the ranked English city-regions above, cheapest first.
5. **Not yet:** Scotland, Wales-in-full, or any second country.

Related: `METHODOLOGY.md` §7.1 for how the derived bands are built,
`ROADMAP.md` for the live task list.
