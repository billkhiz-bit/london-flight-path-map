# Underflight data-source licensing audit

Every external data source used by Underflight, with the licence terms,
our use case (consumer site / B2B API / both), required attribution,
and any obligations or restrictions. This is the canonical reference
for "are we allowed to use this commercially" questions.

**TL;DR:** every UK government source is **OGL v3.0** (commercial use OK
with attribution), TfL is similar,
**OpenStreetMap is ODbL and is NOT "similar"** — see the note below,
MHCLG EPC needs attribution + bearer token, Bedrock is a paid AWS
service (the free-form consumer AI features that used it were removed
end-to-end, their code in git history only, verified 2026-07-23; the one
Bedrock use left is the key-gated, retrieval-only chat route, restored
2026-08-06, whose model only phrases `/v1/score`'s own answer).
**adsb.lol's flight tracks are ODbL too**, so everything counted from
them (planes overhead, the US runway use) is offered under ODbL: see
"Planes overhead" and the US rows below. The US inputs are public
domain, except BTS's National Transit Map (CC-BY 3.0 US, credited).

> **ODbL is share-alike, not just attribution — corrected 2026-08-05.**
> This TL;DR previously grouped OpenStreetMap with OGL and TfL as
> "similar". It is not. OGL and the TfL licence permit commercial reuse
> on attribution alone; **ODbL 1.0 additionally requires that a
> *Derivative Database* be offered under ODbL**, which for a paid B2B
> product is a materially different obligation. `privacy.html` §5 has
> described it correctly as "share-alike rather than permissive" since
> 2026-08-03, so the two documents disagreed, and the more permissive
> reading was the one sitting in the licensing file.
>
> **Why our current use is very likely outside the share-alike trigger,
> stated so it can be re-checked rather than assumed:**
> 1. ~~OSM is reached through Overpass **per request, as a transient
>    passthrough** for the `/nhs` nearby-facilities panel. Nothing is
>    stored, so there is no database of ours for the term to attach to.~~
>    **NO LONGER TRUE, corrected 2026-08-12.** `backend/lambdas/nhs/london_healthcare.json`
>    was a **stored 3,224-element OSM extract (458 KB) bundled inside the
>    deployed Lambda** and read on the hot path, built by
>    `scripts/fetch_london_healthcare.py`. **Since 2026-10-27 it is
>    `nhs/healthcare.json`: 10,992 named services in all 13 UK areas we score
>    (1.5 MB), built by `scripts/fetch_healthcare.py`**, the same kind of stored
>    extract over a wider area, so everything below applies to it unchanged
>    (every answer credits "Healthcare locations: OpenStreetMap contributors (ODbL)", as before). The re-open trigger below ("if OSM
>    output is ever cached, stored") fired when that snapshot landed and was
>    not actioned. **This is a stored extract of an ODbL database**, so the
>    share-alike question is live and needs an actual answer rather than the
>    assumption above. Point 2 still holds and is what limits the exposure.
> 2. **The healthcare component of the liveability score does not come
>    from OSM**, and that is the load-bearing separation. It comes from
>    `data/borough-extra.json`, derived from the **NHS Organisation Data
>    Service** register since methodology v3.7 (`scripts/fetch_nhs_gp_practices.py`)
>    — OGL, not ODbL. (This file used to describe that field as our own
>    editorial work; see the corrected row in the table below.)
> 3. Attribution is emitted in the `/nhs` response, which ODbL requires
>    regardless.
>
> **Re-open this if any of those three stop being true** — in particular
> if OSM output is ever cached, stored, or fed into a scored component.
> At that point the question becomes whether `/v1/score` output is a
> Produced Work or a Derivative Database, and that is a question for a
> solicitor, not for this file.
**OpenSky was removed entirely on 2026-05-07** — see "Removed sources"
below. We're clean for both consumer + B2B.

---

## Sources used by the B2B API (`/v1/score`)

These appear in the `sources` array of every `/v1/score` response.

| Source | Licence | Use | Attribution | Status |
|---|---|---|---|---|
| **DEFRA Strategic Noise Mapping — road Lden** (Round 4, 2022, England) | [OGL v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) | Borough `roadNoise` band and `roadNoiseLdenMedian` (display-only), and — **SCORED since methodology v4.0 (2026-08-29)** — `roadNoiseAboveWhoPct`, the share of a borough's postcodes at or above WHO 2018's 53 dB road guideline, which is **0.35** of the `environment` component. Also returned per postcode by `/v1/environment` as `roadNoiseLdenDb` - or, where DEFRA surveyed the ground and found it under the lowest level its map records (40 dB, 2.0% of covered postcodes), as the BOUND `roadNoiseBelowDb`, never as a decibel figure. **Every English city since 2026-09-10**; it was London-only before that. **England only** — the coverage is England's, so Cardiff is excluded by name (`NO_ROAD_COVERAGE`) and New York carries none. **This row did not exist until 2026-08-31**: the surface was licensed and attributed under the aircraft row below, which describes a different coverage and does not mention scoring, so the one environmental dataset carrying the largest scored share after air quality had no licensing entry of its own. | "Contains public sector information licensed under the Open Government Licence v3.0" | ✅ Commercial use OK |
| **DEFRA Strategic Noise Mapping** (Round 4, 2022) | [OGL v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) | (a) Quiet score (Lden bands per borough; raster sample at postcode centroid in v3.1). (b) Consumer-site overlay PNG cached on our origin (refreshed via `scripts/refresh_aircraft_noise.sh` when DEFRA publishes a new round, ~5-year cadence). | "Contains public sector information licensed under the Open Government Licence v3.0" | ✅ Commercial use OK |
| **HM Land Registry House Price Index (HPI)** | OGL v3.0 | Affordability + Growth scores (price log-scaled against the national p5-p95 band since methodology v5.0; real-terms trend dual-anchored against the whole sterling pool since v5.2 - neither is city-cohort-relative any more). Credited in every UK `/v1/score` response - London's line was missing from 2026-08-25 to 2026-09-07, see the note below this table. | **Not "same OGL boilerplate"** (corrected 2026-09-07). HMLR requires its own notice: *"Contains HM Land Registry data (c) Crown copyright and database right YYYY. This data is licensed under the Open Government Licence v3.0."* The project already holds that wording, in the docstring of `scripts/build_city_neighbourhoods.py` - the very script that derives the 481 published medians - and it does not reach any output. | ✅ Commercial use OK |
| **HM Land Registry Price Paid Data** | OGL v3.0 | Recent sold-price comparables (`/sold_prices`) | Same OGL boilerplate | ✅ Commercial use OK |
| **MHCLG Energy Performance of Buildings Register** (`/epc`) | OGL v3.0 + bearer-token T&Cs | EPC band lookup per address | "EPC data: MHCLG, Open Government Licence v3.0" + comply with new bearer-token terms | ✅ Commercial use OK with token rotation hygiene |
| **MHCLG Energy Performance of Buildings Register, full domestic file** (`context.epcDistribution` in `/v1/score`) - *since 2026-12-19*; the UK area pages - *since 2026-12-20*, credited in each page's sources | OGL v3.0 for every field we read (LOCAL_AUTHORITY, UPRN, LODGEMENT_DATE, TENURE, CURRENT_ENERGY_RATING, CURRENT_ENERGY_EFFICIENCY); the ADDRESS and POSTCODE fields are Ordnance Survey / Royal Mail data under their own terms, and we use neither | Counts per council area of the latest certificate per home lodged in ten years, by band and tenure (`scripts/build_epc_distribution.py` into `data/epc-distribution.json` and the Lambda's EPC-DISTRIBUTION block). The file lists homes by address: it is downloaded, counted and deleted, and only figures for whole council areas are kept (privacy s5 `#epc-counts`) | `epcSource` and the `sources` line: "Energy ratings: MHCLG Energy Performance of Buildings Register, domestic certificates lodged ..., the latest per home counted by Underflight (Open Government Licence v3.0)" | ✅ Commercial use OK |
| **ONS CPIH, 12-month rate, all items** (series L55O, dataset MM23) - *since methodology v5.1, 2026-09-15* | OGL v3.0 | Deflates the HPI 12-month trend to real terms for the Growth score, one value per vintage month (`CPIH_12M_PCT` in the score Lambda; July 2026 3.1%, May 2026 3.0% - the current entry rolls with the HPI month). Sterling cities only - New York's growth stays nominal because no US series is held. Credited in every UK `/v1/score` response as "Inflation: ONS CPIH 12-month rate ... Open Government Licence v3.0", and published as `context.inflationPct` so the deflation is reproducible. | OGL boilerplate | ✅ Commercial use OK |
| **ONS National Statistics Postcode Lookup (NSPL)** — *live resolver since 2026-07-25* | OGL v3.0 | **Primary** postcode → borough + lat/lon resolution, served from our own DynamoDB table (`london-flight-map-postcodes`, loaded by `scripts/load_nspl.py`). Also still the input to the DEFRA raster sampler — see the offline table below. | "Postcode resolution: ONS National Statistics Postcode Lookup (Open Government Licence v3.0), with postcodes.io (Open Government Licence v3.0) as fallback" — emitted only once the local tier has actually served a lookup, so the credit is never claimed while the table is empty | ✅ Commercial use OK |
| **postcodes.io** (api.postcodes.io) | OGL v3.0 (data) + MIT (the service) | Postcode → admin_district resolution. **Demoted to fallback 2026-07-25**: used when the local NSPL table misses, is unloaded, or errors. The move was made partly for licence hygiene — routing a customer's 100k-address backfill through a free community service is not fair use, whatever the data licence permits. | "Postcode resolution: postcodes.io (Open Government Licence v3.0)" — still the sole credit whenever the local tier has not served | ✅ Commercial use OK |
| **ONS** (population, deprivation, recorded crime) | OGL v3.0 | Liveability composite + crime score normalisation. **Primary crime rate since 2026-08-02**: *Crime in England and Wales*, Police Force Area data tables, year ending June 2026 (rolled quarterly; March 2026 until 2026-10-23), **Table C4**, offences per 1,000 residents on mid-2024 population. | OGL boilerplate | ✅ Commercial use OK |
| **Department for Education** (Key Stage 4 Progress 8) | OGL v3.0 | Liveability "schools" sub-score. **Re-sourced 2026-08-02** (methodology v3.5): was Ofsted overall-effectiveness grades, which Ofsted abolished in September 2024 and which never reproduced from the published distribution anyway. Now Progress 8, **2023/24, local-authority level (rolled 2026-08-27 from 2022/23)** — and 2023/24 IS the last edition until 2026/27 publishes, because the 2024/25 and 2025/26 cohorts lost their KS2 baseline to the cancelled 2020/2021 test windows. The earlier claim that *2022/23* was terminal was wrong by one year: the cancelled sittings were 2020 and 2021, so 2023/24's cohort (KS2 in 2018/19) has a baseline, and DfE published it on 2025-02-27. | OGL boilerplate | ✅ Commercial use OK |
| **Home Office** (recorded crime statistics) | OGL v3.0 | **Superseded 2026-08-02** — the crime sub-score now reads ONS *Crime in England and Wales* Table C4 (row above). Listed here because scores published before that date used it. | OGL boilerplate | ✅ Commercial use OK |
| **NaPTAN** (DfT National Public Transport Access Nodes) | OGL v3.0 | Two uses, deliberately separate. (a) Liveability **`transport`** sub-score for every borough since methodology v3.6 — share of a borough's postcodes within 800 m of a rail/metro/tram node, a **scored input at 0.25 of liveability**. (b) Since 2026-08-12, the **1,415 stations listed in the detail panel's nearest-stations section** (`scripts/build_city_stations.py`) — **display only**, and deliberately not scored, because scoring them too would count (a) twice. This said "drawn on the map's transport layer" until 2026-09-01; that layer was **deleted on 2026-08-12**, the same day the data landed. The count fell from 1,651 on 2026-09-01 (audit I19: one tram stop was being published as up to five "stations", and 806 retired NaPTAN nodes shipped as current). | OGL boilerplate | ✅ Commercial use OK |
| **NHS Organisation Data Service** (ODS) | OGL v3.0 | Liveability **`healthcare`** sub-score since methodology v3.7 — share of postcodes within 500 m of a GP practice (role RO76). **Scored input at 0.10 of liveability.** Deliberately NOT OpenStreetMap: that choice is what keeps the score clear of ODbL share-alike. | OGL boilerplate | ✅ Commercial use OK |
| **Environment Agency** — Risk of Flooding from Rivers and Sea (RoFRS/NAFRA2) | OGL v3.0 | Borough `flood` band, via the published WMS (no WCS/WFS exists). **SCORED since methodology v3.9 (2026-08-26)**: `floodMediumOrHighPct` is **0.20** of the `environment` component (0.35 until methodology v4.0, 2026-08-29, when road noise became the third scored input; corrected here 2026-08-31). The three-band summary beside it remains display-only. England only — Natural Resources Wales publishes Wales's own, so Cardiff carries air quality without flood. | OGL boilerplate | ✅ Commercial use OK |
| **DEFRA background air-quality maps** (modelled annual mean NO₂ / PM2.5, 1 km grid: DEFRA's CMAQ-Urban model from the 2025 year, published on GOV.UK as "Air quality compliance assessment 2025: modelled data and reports"; the PCM model on uk-air until 2024) | OGL v3.0 | Borough `airQuality` band, the per-postcode NO₂/PM2.5 figures returned by `/v1/environment`, and — **SCORED since methodology v3.9 (2026-08-26)** — `airQualityWhoRatio`, which is **0.45** of the `environment` component (0.65 until methodology v4.0, 2026-08-29; corrected here 2026-08-31). Whole-UK coverage including Wales, so all 13 cities carry it; New York does not, DEFRA being a UK source. | OGL boilerplate | ✅ Commercial use OK |
| **DEFRA Automatic Urban and Rural Network (AURN)**, reference monitors, annual means from the openair summary files on uk-air.defra.gov.uk. **Added 2026-10-13** | OGL v3.0 ("exploit the information commercially and non-commercially", UK-AIR data page, read 2026-10-13) | `data/aurn-sites.json` (`scripts/fetch_aurn.py`): each site's NO2 and PM2.5 annual mean for the PCM year, ratified, on at least 75% of the year's hours, for a "nearest official monitor" line beside the PCM figure. **Display only, never scored.** Read by the front page, the full map's postcode panel and both street reports since 2026-10-19 (built, with the Breathe London line): the nearest monitor within 5 km, in every city. UK-AIR warns that ranking sites is "not scientifically sound", so sites are never ordered by these numbers | The statement UK-AIR requires, word for word, with a link to the OGL: "© Crown 2026 copyright Defra via uk-air.defra.gov.uk, licenced under the Open Government Licence (OGL)." (held in the file; `--check` fails on any other wording) | ✅ Commercial use OK |
| **Breathe London** (Greater London Authority), low-cost air sensors, hourly NO2 and PM2.5 from the GLA's Breathe London API (`breathe-london-7x54d7qf.ew.gateway.dev`, key in an `X-API-KEY` header). **Added 2026-10-19** | OGL v3.0 (breathelondon.org/developers, read 2026-10-11). The key is issued to us by the GLA and is held only in the gitignored `.env`; no page or visitor calls the API. The separate **Communities API** (Imperial Projects) is NOT used: non-commercial without written approval, and "no automated extraction". **The GLA API also lists the Imperial-run 2021-2024 network** (checked 2026-10-21 after Imperial asked about commercial use of "BLC data"): `/ListSensors` carries `SensorContract` "Imperial" (140 installations, started 2021-01 to 2024-05, all ended by 2024) or "Vodafone" (187, from 2025-03; all 153 live ones), and `/SensorData` returns a site code's Imperial-era hours too. Every sensor we show (116) is Vodafone-contract and the 12-month window (Oct 2025 - Sep 2026) holds no Imperial-era hour; never widen the window or backfill before 2025-03 without asking Imperial Projects first | `data/breathe-london-sensors.json` (`scripts/fetch_breathe_london.py`): each live sensor's 12-month NO2 and PM2.5 mean (the 12 whole months before the fetch), on at least 75% of the window's hours, with its borough, classification and kerb distance, for a "nearest sensor" line beside DEFRA's background figure in London. **Display only, never scored.** Read by the front page, the full map's postcode panel and both street reports (built 2026-10-19: the nearest sensor within 5 km of a London postcode). Values are provisional and recalibrated by the network, and kerbside and background sensors measure different things, so sensors are never ranked | "Contains Breathe London data licensed under the Open Government License v3.0", linked to breathelondon.org, word for word wherever a reading is shown (held in the file; `--check` fails on any other wording). Never imply Breathe London or the GLA endorses Underflight | ✅ Commercial use OK |
| **FAA Coded Instrument Flight Procedures (CIFP)** (`aeronav.faa.gov`, ARINC 424, a new cycle every 28 days). **Added 2026-10-02** | Not copyrighted: "The CIFP is not copyrighted under Title 17 U.S.C." (FAA CIFP Disclaimer, shipped in the zip, read 2026-10-02). **One obligation**: the FAA "requires that product developers and manufactures include warranty disclaimers" - the product is provided "as is", neither the FAA nor its personnel is liable, and under 10 U.S.C. 456 no civil action may be brought against the United States on the basis of its content | `data/us-flight-procedures.json`: runway thresholds, glide angles and coded departure routes for seven US airports (`scripts/build_us_flight_paths.py`). **Published on `/bay-area/` since 2026-10-02** (the routes of SFO, OAK and SJC); **New York's score and full map read its routes since v5.6 (2026-10-16)**, and every New York response's `sources` carries the "as is" line | Credit the FAA, and carry its warranty disclaimer on any page or product that shows a route derived from it. `/bay-area/` carries it under "Sources", and `tests/test_bay_area_page.py` fails the build if the wording goes. **The front page carries it too since 2026-10-07** (its footer's `.route-credit`: "the FAA's Coded Instrument Flight Procedures, supplied "as is", without warranty. Not for navigation."), checked in `tests/front-page.mjs`. This row said GAP until 2026-10-12, five days after the fix shipped | ✅ Disclaimer carried wherever its routes are shown |
| **UK Aeronautical Information Publication (UK AIP)**, NATS Aeronautical Information Service (`www.aurora.nats.co.uk`, a new AIRAC cycle every 28 days). **Entry added 2026-10-03: the routes have been derived from it since v5.3 (2026-09-26) and this table had no row for it** | **No licence is granted in so many words.** The AIP's own "UK Aeronautical Information Product Terms and Conditions" (GEN 0.1 section 5, AIRAC 2026-10-01, read 2026-10-03): NATS "accepts no liability for your use" (5.3); it acknowledges "commercial organisations and other third-parties that provide data services and/or process data using information sourced from official UK Aeronautical Information Products, and who then make this information available to users within their own products and services (with or without charge)" (5.4); and "every data user is liable for any damages caused by any modification made by it to the data" (5.5). **Separately**, the terms of NATS's corporate website (nats.aero, read the same day) forbid reusing "content of this Website for commercial purposes without first obtaining a licence"; nothing read says whether those reach the AIP on the aurora host | `data/flight-procedures.json`: runway thresholds, glide angles, noise preferential routes and SID coding tables for the UK airports (`scripts/build_flight_paths.py`), which generate the flight paths in the Lambda and `index.html`, feed the `quiet` estimate, and are drawn on `/preview/` and in the street report. Facts are extracted; no chart or page of the AIP is reproduced | Credit "UK AIP, NATS" wherever the routes are shown, say the lines are derived by Underflight and are not for navigation, and report any error found to UK AIS as 5.5 asks. **The API carries it since 2026-10-07 (committed, not yet deployed)**: `/v1/score` `sources` ends with "Flight routes: UK Aeronautical Information Publication (NATS), derived by Underflight for the aircraft noise estimate; public but not openly licensed, and not for navigation" for every city whose quiet geometry reads an AIP airport (derived per city in `_aip_airports()`, so South Yorkshire and New York carry none), and `sourceBreakdown.quiet` names the airports. The area pages print that line rather than adding their own | **Free uses: no term read forbids them. Before the first PAID report or licence that rests on the routes, NATS AIS must confirm in writing.** **ASKED 2026-11-24** (never asked before that date): free use, paid reports and the API, and the licence terms if one is needed, sent to the AIS publications address the AIP prints (GEN 3.1 s1.3; it prints none for licensing). **ANSWERED 2026-11-25** (aissupervisor@, 09:39): no individual answer, a pointer to NATS's FAQ "Can I use aeronautical information products in my own products/services?" (nats.aero, read 2026-11-25): "AIS does not provide approval of individual use cases"; "You may incorporate content from our AIS products into commercial products or services" … "provided that the content has been materially transformed or incorporated into a value-added product or service"; "Not for resale: You must not sell, sublicense, or redistribute any AIS product in its original published form, in whole or in part"; use is to be "considered against UK AIP GEN 0.1 paragraph 5" (above); and "We do not currently offer a API solution". So the written OK this gate asked for will not come. **DECIDED 2026-11-26 (Bill): the gate is CLEARED on this published rule.** The routes are materially transformed (thresholds, glide angles and route coding turned into flight paths and a noise estimate), credited "UK AIP (NATS)", not for navigation, and the API passes on no AIS product in its original form. Legal batch 2 and company admin still stand before the first paid product. Not read: the "usage agreement" the FAQ cites (nats-uk.ead-it.com). STILL OPEN after that decision: `data/flight-procedures.json` (the extracted thresholds, glide angles, routes and SID tables) is served publicly, because the map computes its paths in the browser. If NATS says no, the fallback is routes drawn from the adsb.lol tracks (ODbL, below). Not legal advice |
| **OS VectorMap District** (Ordnance Survey, GeoPackage, edition 2026-11) **and OS Open Greenspace** (GeoPackage, edition 2026-10), free from the OS Downloads API with no key; files in `data/os/` (gitignored). **Added 2026-12-31** | OGL v3.0 | The full map's streets, railways, parks, water, buildings and place names (UK cities only): `scripts/build_streets.py` draws them into pictures and name lists under `/streets/`, served from our own site, so no visitor's browser contacts Ordnance Survey. A background only: no score or figure reads them | "Contains OS data (c) Crown copyright and database right 2026", in the links under the map, in a phone's legend and on `/how-it-works/` | ✅ Credited (on a branch until Bill has tried it) |
| **Ordnance Survey, OS Maps API** (`api.os.uk`, OpenData layers, style `Light_3857`). **TRIAL, added 2026-10-03 on `/preview/`; that page became the front page (`/preview/` now redirects there), and the trial lives in the front page's `js/home-engine.mjs` (checked 2026-11-27)** | OS OpenData. ROADMAP records OS's statement that the open layers cost nothing on any Data Hub plan; **the OS Data Hub API terms themselves have not been read** | A street background under the front page's map, drawn ONLY on a device that has been given a Data Hub key (`?oskey=`, held in that browser's storage, never in the source). No ordinary visitor's browser contacts `api.os.uk` | "Contains OS data (c) Crown copyright and database right 2026", shown on the map whenever the layer is on | **Trial only.** Before it is on for visitors: read the API terms, list `api.os.uk` in privacy.html and SUBPROCESSORS.md as a host the browser contacts, or self-host OS Open Zoomstack instead so no third party is contacted at all |
| **US Census Bureau cartographic boundary files, 2023** (`www2.census.gov/geo/tiger/GENZ2023/`, places and counties at 1:500,000). **Added 2026-10-02** | US federal public domain | The city, town and county outlines on `/bay-area/` (`data/us-bayarea-places.json`, simplified), and since the site began to score the Bay Area (2026-11-07) the full map's outlines of the 50 cities (`data/us-bayarea-cities.json`, the same files). The ZIP outlines come from the 2020 ZCTA cartographic boundaries (`cb_2020_us_zcta520_500k`, `data/us-bayarea-zip-areas.json`), also public domain. Generalised by up to a few hundred feet, which the page says | None required; credited on the page | OK |
| **US Census Bureau ZCTA gazetteer (2024) and the 2020 ZCTA-to-county and ZCTA-to-place relationship files** (`www2.census.gov/geo/docs/maps-data/data/`, plain downloads, no API key). **Added 2026-10-04** | US federal public domain | `data/us-bayarea-zips.json`: the 165 ZIP areas of the four Bay Area counties, each with its centre point, its county and the city holding HALF OR MORE of its 2020 residents, with that share (Bill, 2026-10-23; until then the city holding the most of its land), from the 2020 residents by block (PL 94-171) joined to the 2020 ZCTA-to-block relationship file (`scripts/build_bayarea_zips.py`). Read by the ZIP search on the front page and the full map, and by the score Lambda as `BAYAREA_ZIPS` (written by the same builder, `--check` holds them equal), which scores a ZIP as that city since the Bay Area went live in the API (2026-10-29). These are ZIP Code Tabulation Areas, the Census's map of ZIP delivery areas, not the Postal Service's ZIPs | "US Census, 2020" beside the share on the card | OK |
| **US DOT NTAD** - BTS National Transportation Noise Map, **2022 edition** (released May 2026), served from `tiles.arcgis.com`, the host BTS itself names for its web services. **Repointed 2026-10-02**: the old host `geo.dot.gov` stopped answering | US federal public domain ("a work of the United States government ... available for unrestricted public use"; BTS asks to be acknowledged) | The AVIATION noise map layer on the **New York** view (`index.html`); the road layer was never requested. Metric: 24-hour LAeq, which BTS says is for tracking trends and "should not be used to evaluate noise levels in individual locations". Requested by the visitor's browser, so the layer host receives their IP and map bbox. Display only; nothing here is scored. **Added 2026-09-07** - in live use and absent from this file. **Since 2026-10-02 also a stitched copy on our own origin**, `bay-area/aircraft-noise-laeq-2022.png` (56 tiles over the Bay Area, fetched once by `scripts/build_bay_area_page.py --fetch`), so that page asks the visitor's browser for nothing from the tile host. The page reports each city's SHARE of area on the map and no decibel figure, and repeats BTS's caveat. | None required; credited on the page | OK |
| **FEMA National Flood Hazard Layer** (`hazards.fema.gov`) | US federal public domain | (a) New York flood layer, browser-requested. Display only. The Environment Agency row above is England only, which is why New York has a separate source and no `environment` score. **Added 2026-09-07.** (b) **Since Bay Area release 2 (built 2026-10-21; served by the API since 2026-10-29, the site since 2026-11-07), a SCORED input**: FEMA's county-wide downloads read at the 2020 Census block internal points give each city's share of residents in the 1% annual-chance zone (`data/us-bayarea-flood.json`, `floodSfhaPct`), on a US scale anchored on California's own share (`data/us-california-flood.json`, every California county). No figure where FEMA has not determined the risk (nine Santa Clara cities, withheld and said so). A download's 200 is checked by its magic bytes: FEMA's portal once answered a missing county with its page template | None required; credited on the page and in every Bay Area response's `sources` | OK |
| **US EPA** (`gispub.epa.gov`) | US federal public domain | Air-quality non-attainment areas on the New York view, browser-requested. Display only. **Added 2026-09-07.** | None required; credited on the page | OK |
| **New York borough inputs** (curated) | Compiled by Underflight from public NYC sources | **SCORED.** NYPD CompStat-derived offence rates per 1,000, curated borough median sale prices (USD), and JFK/LaGuardia approach-geometry aircraft bands - `CITIES['nyc']` in the score Lambda. **Added 2026-09-07**, and this was the largest gap in this file: five boroughs of a commercial API scored from inputs with no licensing position recorded anywhere. They are DERIVED figures, not a redistributed dataset, and `/v1/score` states so - every NYC response carries *"OGL v3.0 covers UK Crown copyright and does NOT apply to any data in this response."* | Underflight is the source; no third-party notice required | Own work |
| **adsb.lol flight history** (`github.com/adsblol/globe_history_2026`), counted into **runway use**, `data/us-runway-use.json` (2026-10-16). *Moved into this table 2026-11-27* | **ODbL 1.0** (its feeders' contributions are CC0). Share-alike: a count derived from it is a Derivative Database and must be offered under ODbL. Commercial use allowed. Bill accepted the share-alike on 2026-10-15 | Landings and take-offs per runway end: SFO, OAK and SJC over July-August 2026 (55 of 62 days kept), and JFK, LGA, EWR and TEB on every third day of January-July 2026 (since v5.7; July-August before). They WEIGHT the US aircraft estimate (the US-QUIET-BAYAREA and New York blocks in the score Lambda), a scored input for New York since 2026-10-16 and the Bay Area since 2026-10-29 (API) and 2026-11-07 (site). They weight runways; they never claim how often planes pass. **Published in the public repo 2026-10-16 (`17d7ef1`, Bill's "push")**, which is the ODbL offer of this database | "aircraft positions via adsb.lol (ODbL)" in the file; every Bay Area and New York response's `sources` carries "Runway use: counted by Underflight from aircraft positions via adsb.lol (ODbL 1.0)" with the period (`sourceIndex` `adsb-runway-use`); the full map, `/bay-area/` and the Bay Area area pages credit adsb.lol | ✅ Offered under ODbL; credited wherever a score built on it is shown |
| **US airport noise monitors**, `data/us-noise-monitors.json` (2026-10-16; the raw downloads in `data/us-monitors/`). *Moved into this table 2026-11-27* | **SFO**: DataSF "Aircraft Noise Climates" (dataset qxw2-ncq3), **PDDL 1.0** (public domain), read from the dataset's own metadata. **SJC**: its Quarterly Noise Report to Caltrans, a public Title 21 filing, no licence stated. **New York**: the Port Authority of NY & NJ's Monthly Noise Monitor Report, a public report, no licence stated | The yardstick the US aircraft estimate is FITTED to (scored): SFO's ANEEM column is the yardstick (both its conventional and ANEEM columns kept, `scripts/build_sfo_noise_monitors.py`). Annual (SFO, SJC) and monthly (New York) figures only, used as published facts with the source named; no raw file, report image or table is redistributed. **New York's monitor positions were measured off the report's maps, then snapped onto the named street with OpenStreetMap street geometry** (`scripts/snap_panynj_monitors.py`, one Overpass query; OSM is ODbL 1.0): found by the 2026-10-16 audit, because they feed a scored fit, which is the OSM note's re-open trigger at the top of this file. 29 points are treated as an insubstantial extract, credited here and in the data file's notes, never published per response; whether a response-level credit is also wanted is Bill's call | The source named (DataSF, SJC, the Port Authority); "(c) OpenStreetMap contributors" for the snapped positions, in the data file's notes | ✅ Facts used as published; the OSM point is recorded, a response credit is Bill's call |
| **US Census Bureau ACS 5-year, table B25077 (2020-2024)**, `data/us-bayarea-prices.json` (2026-10-16). *Moved 2026-11-27* | US federal public domain | Median home value for the Bay Area's 50 cities: the Bay Area's price input, scored on the Bay Area's own pool. From the keyless summary file (the API now wants a key). "$2,000,000+" is coded 2000001: a floor, flagged `top_coded` in the file and `priceTopCoded` in the Lambda (16 of 50 in both, checked 2026-11-27), never shown as a price | Named in the Bay Area `sources` | OK |
| **FHFA House Price Index, counties** (annual, all-transactions, a series FHFA calls "developmental"), `data/us-bayarea-trend.json` (2026-10-16). *Moved 2026-11-27* | Public domain under FHFA's website policy s10 ("information and materials produced by Federal agencies, including FHFA, are in the public domain"; the FHFA seal excluded); s11 forbids implying FHFA's endorsement | The 2025 annual change for the four Bay Area counties, carried with each city's record as a fact. **Growth is NOT scored for the Bay Area** (`growthNotScored`, and every response says so): the series is county-wide and a calendar year behind the UK's monthly HPI, so it is never shown as a city's own or current trend | "FHFA county house price index, <year>"; never imply endorsement | OK |
| **BTS National Transit Map Stops**, `data/us-bayarea-transit.json` (2026-10-16) and the shares built on it, `data/us-bayarea-transport.json`. *Moved 2026-11-27* | **CC-BY 3.0 United States**: credit "US Department of Transportation, Bureau of Transportation Statistics" wherever it is shown. The Bay Area agencies list their own GTFS feeds as public domain | 334 rail, metro and light-rail stations in the four counties (GTFS route types 0-2): the Bay Area's transport input (rail access, banded; Bill, 2026-10-22), scored. Cable cars are left out (a decision, recorded in the file); Capitol Corridor (Amtrak) is absent from the layer (a known gap, recorded, not filled) | Every Bay Area response's `sources` (`sourceIndex` `bts-transit-stops`), the full map and the Bay Area area pages (checked 2026-11-27) | ✅ CC-BY credit carried |
| **California DOJ OpenJustice "Crimes and Clearances" (1985-2025)** over the **US Census Bureau Vintage 2025 city population estimates** (`sub-est2025_6.csv`), `data/us-bayarea-crime.json` (2026-10-18). *Moved 2026-11-27* | Both public domain (oag.ca.gov/conditions: "Considered in the public domain"; the estimates a US government work) | Violent + property crimes per 1,000 residents for 45 of the 50 cities: the Bay Area's crime input, on a US scale LINEAR on its California anchor (Bill, 2026-10-18). The five San Mateo sheriff-contract cities have no rate of their own (`null`, with the reason); the sheriff's county total is never apportioned among them. Not comparable with the UK's ONS Table C4 rate | Named in the Bay Area `sources` | OK |
| **US Census Bureau 2020 redistricting file (PL 94-171) geographic header and the 2020 Block Assignment File** (2026-10-18). *Moved 2026-11-27* | US federal public domain | Block population and internal points: the resident frame for the Bay Area's road, flood and transport shares and its population-weighted aircraft estimate (`scripts/bayarea_blocks.py`), and California's county rows (`data/us-ca-counties.json`). Gitignored inputs; only derived city shares are published | None required | OK |
| **BTS National Transportation Noise Map 2022, road** (`NTAD_Noise_2022_CONUS_road` tiles), `data/us-bayarea-road.json` (2026-10-18). *Moved 2026-11-27* | A US government work; BTS asks to be acknowledged | The share of each city's residents in the 45 dB LAeq band or louder: the Bay Area's road-noise input, on a US scale. BTS: simplified modelling that "should not be used to evaluate noise levels in individual locations", so only a city share is published, never a reading at a point. BTS's road cache stops at zoom 12 though it lists 24: a 404 is "not cached", never "quiet" | "USDOT Bureau of Transportation Statistics", in the Bay Area `sources` | OK |
| **US Census Bureau ACS 5-year, table B01003 (2020-2024), and the 2024 ZCTA gazetteer**, `data/us-nyc-zcta.json` (2026-10-16). *Moved 2026-11-27* | US federal public domain (keyless summary file) | Population and internal point of the 211 ZIP Code Tabulation Areas inside New York's five boroughs, which weight New York's borough aircraft bands (`scripts/build_nyc_impact.py`) | Credited in New York's `sources` | OK |
| **OurAirports** | Public domain (CC0 dedication) | Runway coordinates and geometry behind every non-London `impact` band (`scripts/build_aircraft_bands.py`). | None required; credited anyway | ✅ Commercial use OK |
| **TfL Open Data** (`/transport`) | [TfL Open Data licence](https://tfl.gov.uk/info-for/open-data-users/our-open-data) | **Line status only, London only, display only.** Corrected 2026-09-07: this row claimed the liveability **`transport` sub-score** and the nearby stations. Both moved to **NaPTAN** - the sub-score at methodology v3.6 (2026-08-11) and the station list on 2026-08-12 - and the NaPTAN row two above has said so since. `backend/lambdas/score/app.py` contains no TfL call at all; the only caller is `backend/lambdas/transport/app.py`, which the detail panel uses for disruption. So this row credited TfL for a scored input it does not supply, in the file whose purpose is to say who supplies what. | "Powered by TfL Open Data. Contains OS data © Crown copyright and database rights..." | ✅ Commercial use OK |

**Conclusion for the B2B API**: every data source is commercial-use-OK
under OGL v3.0 or equivalent open licence, **with one exception**: the UK
AIP (NATS) flight routes, which no licence covers in so many words (see
its row above: NATS AIS answered on 2026-11-25 with its published rule
instead of a written confirmation, and Bill cleared the paid-product gate
on that rule on 2026-11-26; the public extraction file stays an open point). Attribution is enforced via
the `sources` array in every API response, the AIP's included since
2026-10-07. The US cities' inputs are public domain except two that carry
a condition, both met: BTS's National Transit Map (CC-BY 3.0 US, credited
in every Bay Area response) and the adsb.lol runway use (ODbL 1.0,
offered under ODbL in the public repo and credited with its period). We
are **clean to charge for
the API** (per-query, subscription, or usage-tier).

---

## Sources used by the consumer site (`https://underflight.app`) only

These are visible to consumer-site visitors but NOT exposed via the B2B API.

| Source | Licence | Use | Attribution | Status |
|---|---|---|---|---|
| **OpenStreetMap** (a stored extract, fetched through Overpass by `scripts/fetch_healthcare.py`; per request until 2026-08-12) | [ODbL 1.0](https://opendatacommons.org/licenses/odbl/) | Nearby NHS services in `/nhs` (replaced the deprecated NHS Service Search public key), read from the bundled `nhs/healthcare.json` (10,992 named services in all 13 UK areas since 2026-10-27; see the ODbL note at the top of this file) | "OpenStreetMap contributors (ODbL)" — must include in response + visible attribution on the page | ✅ Commercial use OK; **attribution is mandatory** |
| **The approach strip's picture** (`/how-it-works/`, 2026-10-26; rendered in the Blender repo by `scripts/strip_page.py`, images in `how-it-works/img/strip_v7/`) | OS (OGL v3.0), **OpenStreetMap (ODbL 1.0)**, Environment Agency lidar building heights, ONS borough outlines (OGL v3.0), DEFRA noise maps Round 4 (OGL v3.0) | A rendered picture of London from Westminster to Heathrow, each building coloured by DEFRA's yearly aircraft noise. The picture is a **Produced Work** under ODbL (attribution, no share-alike of the image); no OSM database is published | The credits line under the section, kept in sight (not folded): "Contains OS data © Crown copyright 2026 · © OpenStreetMap contributors"; "Building heights: © Environment Agency copyright and/or database right 2022. All rights reserved."; the ONS outlines and DEFRA named | ✅ Credits shown; a new render must keep them |
| **"One postcode, taken apart"** (the front page, 2026-12-10; a Blender render of the streets around TW9 3PZ, film and still in `home/one-postcode/v2/`) | OS (OGL v3.0), **OpenStreetMap (ODbL 1.0)**, Environment Agency lidar building heights, DEFRA noise maps Round 4 (OGL v3.0) | A rendered film of one postcode with its noise maps lifted above it. A **Produced Work** under ODbL (attribution, no share-alike of the film); no OSM database is published. The planes figure on its label is adsb.lol's (ODbL), from the same files as the answer | "© OpenStreetMap" in sight beside the picture, linked to its copyright page (the OSMF's guideline: no press needed to see it); every credit, and what is illustrative, opens from "Sources" beside it; held by `tests/test_one_postcode.py` | ✅ Credits shown; a new render must keep them |
| **Office for National Statistics** (NSPL via Geoportal — offline uses) | OGL v3.0 | Postcode lat/lon for the v3.1 raster sampler, **and** the source loaded by `scripts/load_nspl.py` into the live resolver table (see the primary table above). The same on-disk `data/nspl.csv` now feeds both. | OGL boilerplate | ✅ Commercial use OK |
| **DEFRA GeoTIFF (Round 4, 2022)** | OGL v3.0 | Sampled offline by `scripts/load_defra_raster.py`. v2 (with below-threshold sentinel) shipped 2026-05-06; loader running 2026-05-07 against the full ~2.5M NSPL postcode list. Same source as the live noise mapping. | Same OGL boilerplate | ✅ Commercial use OK |
| **House of Commons Library MSOA Names v2.1** (2021 MSOAs) | [OGL v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) | **Verification only, never displayed and never scored.** `scripts/build_city_neighbourhoods.py --check-names` corroborates each of the 281 curated postcode-district labels against that district's own published MSOA names, so a label cannot claim a place no source puts there. The derived join lives in `data/district-msoa-names.json`; the 663 KB source CSV stays local. | OGL boilerplate; not surfaced to users because nothing derived from it reaches a page | ✅ Commercial use OK |
| **DataSF Analysis Neighborhoods** (dataset j2bu-swwd), `data/us-sf-neighbourhoods.json` (`scripts/build_bayarea_areas.py`). **Added 2026-11-27: in live use and absent from this file** | Open Data Commons **PDDL** (public domain), as the file records | San Francisco's 41 Analysis Neighborhoods on the full map, the list a San Francisco result offers. Display only; nothing here is scored | None required; the source is named in the file | OK |
| **ONS local authority district boundaries** (December 2013, generalised), fetched from the [martinjc/UK-GeoJSON](https://github.com/martinjc/UK-GeoJSON) project's `lad.json` by `scripts/build_london_boroughs.py` and `scripts/build_city_boroughs.py`. **Added 2026-12-07: in live use since the first city and absent from this file** | [OGL v3.0](https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/) (ONS's boundaries; the project re-publishes them under it) | The council outlines the full map draws for the 13 UK city regions (`data/*-boroughs.json`) | "Contains National Statistics data © Crown copyright and database right; contains OS data © Crown copyright and database right", on /how-it-works/#credits since 2026-12-07 (`tests/test_credits_list.py` holds it) | ✅ Commercial use OK |
| **New York borough boundaries** (NYC Department of City Planning), fetched from Code for America's [codeforgermany/click_that_hood](https://github.com/codeforgermany/click_that_hood) by `scripts/build_nyc_boroughs.mjs`. **Added 2026-12-07: in live use and absent from this file** | The project: MIT (© 2013-2021 Code for America). The City's own terms for its boundaries: **unresolved** (the DCP page has moved; NYC.gov's general terms reserve rights): see the action items | New York's five borough outlines on the full map (`data/nyc-boroughs.json`) | "NYC Department of City Planning, via Click That Hood (© Code for America, MIT licence)", on /how-it-works/#credits since 2026-12-07 | ⚠️ MIT notice kept; NYC's terms to confirm |
| **`data/borough-extra.json`** — **third-party derived, not editorial, except two band words** | Third-party, all OGL v3.0 (see the rows above); the hand-written `crime` and `schools` band words of London and New York remain own editorial work (`build_borough_bands.py` lists them as "Curated London/NYC editorial, hand-written, no script behind them") | Borough-level air-quality, flood-risk, schools, crime, transport and healthcare ratings and the figures behind them; also drive the air-quality and flood map fills (the map layers colour boroughs from this file, not from live DEFRA/EA/EPA/FEMA services). **Every prose note is gone** (the 38 `property` notes 2026-11-19, the 38 `schoolNote`s 2026-11-20, the 152 flood, air, healthcare and transport notes 2026-11-25, all on Bill's word; checked 2026-11-27: the file holds no note field) | The "borough-level rating (curated)" badge this row cited since 2026-07-23 is no longer in `index.html` (checked 2026-11-27) | ✅ No third-party licence involved; must never be presented as official agency data |

---

## Planes overhead (the site and the open-data download)

How often planes pass, by postcode: site-only (Bill, 2026-10-26), never in `/v1/score`. **Moved into a table on
2026-11-27** from "What's NOT in our stack (yet)", where these sources sat from 2026-10-15 while they were candidates.
Every surface reads `data/planes/*.json` (`scripts/build_planes_overhead.py`), whose `airports.json` carries the credits
and names the licence ("Open Database License (ODbL) 1.0", read 2026-11-27).

| Source | Licence | Use | Attribution | Status |
|---|---|---|---|---|
| **adsb.lol flight history** (`github.com/adsblol/globe_history_2026`), read by `scripts/adsb_extract.py` and `scripts/adsb_movements.py` | **ODbL 1.0** (feeders' contributions CC0). Share-alike: the counts are a Derivative Database and must be offered under ODbL. Commercial use allowed. Bill accepted the share-alike on 2026-10-15 | The planes-overhead counts: the front page's block (**LIVE 2026-10-27**, Bill's "go live now"), the district pages `/planes-overhead/<district>/` (built 2026-10-28; live) and the full map's Planes overhead layer (2026-11-02; live), each a **Produced Work** of that database. The pages and pictures are gitignored (this repo is public, and they publish no figure the front page does not). **The ODbL offer of the database is LIVE since 2026-11-26** (`cdf70f9f`): `/open-data/#planes` offers `underflight-planes-overhead.zip` (`sky-score-planes-overhead.zip` until 11 Dec 2026, kept as a copy until 7 Jun 2027) under ODbL 1.0, one CSV row per postcode and airport (and one per postcode no airport reaches), with a README carrying `airports.json`'s definitions and credits word for word, BUILT from `data/planes/` by `scripts/build_planes_open_data.py` in `open-data-deploy` (deterministic, never committed). Checked from the origin 2026-11-27: 200, `application/zip`, 2,114,928 bytes, a real zip (`PK\x03\x04`); the page names ODbL 1.0. Until then it was four weeks live with nothing offering the counts: a promise in prose that no gate read | "Flight tracks: adsb.lol (ODbL 1.0)" in `airports.json`, read by every surface; the map's legend reads the layer's `index.json` ("About this data"); `/how-it-works/` credits adsb.lol and says the counts are ODbL | ✅ Offered under ODbL; `tests/test_planes_open_data.py` holds the offer for as long as `airports.json` names the ODbL. After every planes roll, run `open-data-deploy` too |
| **OS Terrain 50** (Ordnance Survey, ASCII grid, release 2026-06-02), free from the OS Downloads API with no key; zip in `data/terrain50/download/` (gitignored) | OGL v3.0 | `scripts/build_ground_grid.py` makes the 100 m ground grid the overflight counter stands its cones on (2026-10-26: heights above the ground, not sea level). It shapes every published count, so its attribution travels with them | "Ground heights: Contains OS data (c) Crown copyright and database right" in `airports.json`; on `/how-it-works/` | ✅ Credited |
| **Iowa Environmental Mesonet ASOS/AWOS archive** (`mesonet.agron.iastate.edu`, Iowa State University): the altimeter setting (QNH) from each counted airport's METAR reports, cached in `data/metar/` (gitignored) by `scripts/fetch_metar.py` (2026-10-24) | **Terms READ 2026-10-24** (`mesonet.agron.iastate.edu/disclaimer.php`): the data are "in the public domain" and "may be used freely by anyone for any lawful purpose", "without any warranty of accuracy"; "Attributing the Iowa Environmental Mesonet of Iowa State University would be appreciated". No licence named, nothing restricts commercial use | Read by `scripts/adsb_movements.py` for the SHAPE of the field level through the day; it adds no figure of its own to any count, and nothing from it is published. METARs are routine public aviation weather reports | "Weather at each airport: Iowa Environmental Mesonet" in `airports.json` | ✅ Credited, as appreciated |
| **CAA airport statistics, Table 03.1 Aircraft Movements** (`data/caa/`, gitignored) | The CAA's terms: "No statistical data provided by CAA maybe sold on to a third party. CAA insists that they are referenced in any publication that makes reference to CAA Statistics." | Used to CHECK the tracked counts: an airport appears on a planes surface only if its counted movements pass against the CAA's monthly totals (`coverage_verdict()`; Leeds Bradford failed its September and is off every planes surface, Bill's ruling, 2026-11-16). No CAA figure is published as ours | `js/planes.mjs` (the front page, the full map, the street report) says "Counted from community flight tracking, checked against the CAA's monthly totals"; `/how-it-works/` names the CAA (read 2026-11-27) | **Free, credited display only until the CAA answers** (asked 2026-10-06, OUTREACH_LOG; **followed up 2026-11-24**, paid reports and the API first, our reading that free display with the credit is fine stated for them to correct; their auto-reply allows up to 20 working days) |
| **ONS NSPL** (see the API table above) | OGL v3.0 | Each postcode's position, at NSPL's own grid reference; NSPL's large users (`usrtypind` 1: PO boxes, bulk mail) are left out of every planes figure (Bill's rule A, 2026-11-10) | "Postcode positions: ONS National Statistics Postcode Lookup (OGL)" in `airports.json` | ✅ Credited |

---

## Removed sources

| Source | Used for | When removed | Why |
|---|---|---|---|
| **OpenSky Network** (`/api/states/all`) | Live aircraft positions on the consumer-site map and the 3D radar prototype's "live mode" | 2026-05-07 (commit `6f6ce7d`) | Re-reading [their terms](https://opensky-network.org/about/terms-of-use) confirmed a written agreement is required for any operational use, including consumer surfaces. Lambda + UI both removed end-to-end pending a licensing reply. Email enquiry sent — see `OPENSKY_LICENSING_EMAIL.md`. Restoring is `git revert 6f6ce7d` + add OpenSky params back to `.env` + redeploy. |

---

## Backend infrastructure (paid services)

Not "data sources" but listed for completeness.

| Service | Type | Notes |
|---|---|---|
| **AWS Bedrock — Amazon Nova 2 Lite** (`us.amazon.nova-2-lite-v1:0`, a cross-region inference profile from us-east-1) | Paid AWS service | Per-token billing; commercial use is the intended use. Used only by the key-gated, retrieval-only chat route (`backend/lambdas/chat/app.py`). Nova Pro, listed here until 2026-11-27, is called by nothing in the code |
| **AWS Lambda / API Gateway / S3 / CloudFront / DynamoDB / ACM / SES** | Paid AWS services | Standard commercial AWS terms. SES (`ses:SendEmail` only) sends the sign-up confirmations and, since 2026-11-22, news by email |

Services that process visitors' or customers' data (GoatCounter, Calendly, the APIs the browser or the Lambdas
call) are listed, with their contracts, in `SUBPROCESSORS.md`: this file covers data licences, not processing.
| **Cloudflare DNS / Cloudflare Registrar** | Free / at-cost | Standard Cloudflare ToS |

---

## Code shipped to visitors' browsers

Third-party code the site serves from its own origin (vendored in `js/vendor/`, bytes kept exact by `js/vendor/* -text` in `.gitattributes`). Fonts are self-hosted too; see `scripts/vendor_fonts.py`.

| Code | Licence | Where it runs | Obligation |
|---|---|---|---|
| **d3** v7 (`js/vendor/d3.v7.min.js`) | ISC | The full map (`/map/`), the front page | Keep the copyright notice in the file (it is in its header) |
| **qrcode-generator** 2.0.4 by Kazuhiko Arase (`js/vendor/qrcode-generator-2.0.4.mjs`). **Added 2026-10-06** | MIT | The free street report (`/reports/street/`): the QR code that opens a copy's check link | Keep the copyright and licence notice in the file (it is in its header). Audited before vendoring: no network calls, no dynamic code. "QR Code" is a registered trademark of DENSO WAVE, as its header says |
| **Fonts**: Inter, Geist, Geist Mono and JetBrains Mono (`fonts/*.woff2`, self-hosted by `scripts/vendor_fonts.py`). **Added 2026-11-27** | SIL Open Font License 1.1 (each file's licence URL field points to the OFL, read 2026-11-27) | Every page | OFL 1.1 asks that each copy carry its copyright notice and the licence, which may sit in the font's metadata. Read from the files 2026-11-27: all four keep their copyright notice (name ID 0) and the OFL's URL (ID 14), but the licence description (ID 13) is empty, so the licence's own text does not travel with them. **Fixed 2026-11-28:** `fonts/OFL.txt` (uploaded by `fonts-deploy`) carries each file's OWN notice, read from it (Inter's says 2016 where google/fonts' copy says 2020), then the OFL 1.1 text once, from google/fonts; `tests/test_fonts_licence.py` holds all three |

---

## Attribution surfacing — where the OGL boilerplate appears

| Surface | How attribution is shown |
|---|---|
| `/v1/score` response | `sources` array (always returned) + `sourceBreakdown` per-component |
| `/v1/score/batch` response | Same `sources` array on the wrapper |
| Per-field provenance (built 2026-10-23, live 2026-10-29) | `provenance` names each value's source, method and period; `sourceIndex` carries each source's publisher, dataset and licence (once per batch). Additive to `sources` |
| `/epc`, `/sold_prices`, `/transport`, `/nhs` responses | Each has its own `sources` array |
| Consumer site | The full map's footer links the methodology ("Methodology v5.7" on 2026-11-27; it said v5.0 here until then), and `/how-it-works/#credits` carries the sources' credits (`tests/test_credits_list.py` holds each air file's) |
| Methodology document (`METHODOLOGY.md`) | Section 7, "Data sources", enumerates every source + licence reference (this row said section 11 until 2026-11-27; 11 is "Editorial choices") |
| `/v1/environment` response (since per-field provenance went live, 2026-10-29) | `provenance` per value and `sourceIndex`, each source's publisher, dataset and licence (read from the live route 2026-11-27: DEFRA's aircraft and road maps and PCM, Breathe London, the WHO guidelines). No `sources` key, but no longer a gap: see below |
| `/v1/regions` discovery endpoint | Includes `methodologyVersion` + `methodologyUrl` so integrators can audit licensing |
| **Bulk scoring export** (`scripts/score_bulk.py`) | **Two places, deliberately.** A `sources` column on **every** row naming the sources and OGL v3.0, plus a companion `<output>.sources.txt` carrying the full attribution, the OGL link, and the ONS/OS/Royal Mail copyright notices |

Attribution requirements are **structurally satisfied on the scoring path**,
and there are three exceptions. Corrected 2026-09-07: this read "there is no
code path in the API that returns data without the source array", which was
an absolute claim that three live endpoints falsify.

- **`/badge`** returns an SVG whose entire text content is the score, the
  band and the postcode. No attribution at all, and it is the surface
  designed to render on third-party listing pages, so it is the one where
  the obligation travels furthest from us. (Still so, read live 2026-11-27:
  "UNDERFLIGHT", "4.1", "/ 10", "Poor", "TW9 3PZ".)
- **`/v1/environment`**: **the response gap is CLOSED** since per-field
  provenance went live (2026-10-29): every answer carries `sourceIndex`, each
  source's publisher, dataset and licence (read live 2026-11-27). **The
  browser extension's gap is closed too (2026-11-27)**: its `renderSources()`
  (`extension/content/panel.js`) read only `sources`, which this route does
  not send, so its Environment section showed no OGL line while its EPC,
  sold-price and NHS siblings did; it now credits each `sourceIndex` entry
  ("DEFRA: Background pollution maps (PCM)... Open Government Licence v3.0")
  when a response has no `sources` list. `tests/extension-panel-render.mjs`
  holds it, proven red on the old footer.
- **`/v1/regions`** returns ONS-derived borough lists with no `sources` key
  (still so, read live 2026-11-27: `apiVersion`, `cities`, `generatedAt`,
  `methodologyUrl`, `methodologyVersion`).

`/v1/score`, `/v1/score/batch` and `/v1/changes` all carry it. Recorded
rather than quietly softened, because a licensing file that overstates
compliance is worse than one that admits a gap: the gap is fixable and the
false assurance is what stops anyone fixing it.

### Derived exports — the obligation travels

The bulk scoring CSV is a **derived work**: every row carries an ONS NSPL
centroid and a DEFRA-derived quiet score. OGL v3.0 attribution therefore
survives into it, and shipping the file bare would put the *customer* in
breach as well as us.

It is attributed in two places on purpose. The companion file holds the full
notices, but a customer will inevitably email the CSV on its own — so the
per-row `sources` column is the copy that cannot be separated from the data.

Both are generated from the API's own `build_sources()`, so the export and the
live responses cannot drift apart; and the companion file is written **after**
the run, because `build_sources()` only credits ONS once the local NSPL tier
has genuinely served a lookup. A file that claimed ONS provenance for a run
that had actually fallen back to postcodes.io would be a false claim in a
customer-facing document.

Pinned by `tests/test_score_bulk.py::TestAttribution` rather than left to a
code comment.

**Gap found and closed 2026-07-27.** The export shipped initially with **no
attribution at all** — despite `scripts/load_nspl.py`'s own docstring warning
that "the attribution obligation SURVIVES INTO ANY DERIVED EXPORT. The
Enterprise 'score your whole city' CSV is such an export." The warning was
written before the exporter existed and was not consulted when it was built.

---

## Obligations we're meeting

- ✅ OGL v3.0: attribution included on every response that uses OGL data
- ✅ TfL Open Data: full attribution string in `/transport` responses + methodology
- ✅ OpenStreetMap ODbL: attribution in `/nhs` responses + methodology
- ✅ adsb.lol ODbL: the planes counts offered under ODbL at `/open-data/#planes` (live 2026-11-26) and the runway use in the public repo; credited on every surface that shows them
- ✅ BTS National Transit Map CC-BY 3.0 US: credited in every Bay Area response, on the full map and on the Bay Area area pages
- ✅ FAA CIFP: the "as is" warranty disclaimer wherever its routes are shown
- ✅ MHCLG EPC: attribution in responses; rotation by `scripts/rotate_epc_token.sh` (a rotation is due: Bill's job, on the board since 2026-11-24)
- ✅ Postcodes.io: attribution + we don't redistribute the raw dataset

## Obligations to keep in mind

- ~~📌 **OpenSky** — a courtesy email about consumer use~~ No obligation remains: OpenSky was removed end-to-end on 2026-05-07 (see "Removed sources"); this line outlived it until 2026-11-27
- 📌 **MHCLG EPC bearer token** — rotate periodically (the production token shouldn't appear in chat logs, terminal scrollback, or any unencrypted persistence per CLAUDE.md note)
- 📌 **NSPL — now a live serving source, not just an offline input (changed 2026-07-25).** The `london-flight-map-postcodes` table is OGL-derived, and `/v1/score` responses carry NSPL-derived `location.postcode`, `latitude`, `longitude` and `borough` directly. OGL v3.0 permits this commercially; the obligation is attribution, which the response `sources` array now carries. Two consequences worth holding:
  - **The planned Enterprise "score your whole city" CSV is a bulk export of NSPL-derived data.** That is allowed under OGL, but the attribution must travel *with the file* — a licence notice in the CSV header or an accompanying README, not merely in the API response the customer never sees. Decide the exact form before the first pilot deliverable ships. (Decided by the bulk scorer, 2026-07-27: a `sources` column on every row plus a companion `.sources.txt`; see "Derived exports" above.)
  - We still must not redistribute the raw NSPL dataset itself, as distinct from scores derived from it.

---

## What's NOT in our stack (yet) and would need licensing review

If we add any of these later, **check terms first**:

- Flightradar24 / FlightAware (paid)
- Zoopla / Rightmove listings APIs (commercial-only, expensive)
- Gov.uk Crime API beyond ONS aggregates (mostly OK but check rate limits)
- ADS-B Exchange (would replace OpenSky; their commercial terms differ)
- Any PAID dataset (we currently use only free / open data)

**Moved into the tables on 2026-11-27.** From 2026-10-15 this list also held, as candidates, the sources for "how
often planes pass" and for the Bay Area's release 2. All of them went live (the last, the planes counts' ODbL
download, on 2026-11-26), so each now has a row: adsb.lol, OS Terrain 50, the Iowa Environmental Mesonet, the CAA
statistics and NSPL under "Planes overhead"; adsb.lol's runway use, the US noise monitors (with their OpenStreetMap
snap), ACS B25077 and B01003, FHFA, BTS's transit stops and road noise, California DOJ OpenJustice and the Census
block files in the API table. Their text moved with them; the dated history is in git (`git log -p LICENSING.md`).

**In hand, nothing derived from it published yet:**

- **EASA ANP database** (aircraft noise-power-distance data, needed for N65): access by
  request under Regulation (EU) 598/2014 Art 7. **Requested 2026-10-28; GRANTED 2026-10-29**
  with database v9 and EASA's answer that our method (whole-fleet N65 per postcode, never per
  aircraft type, a paid service included) is "in line with paragraph a)" of its terms (6 a).
  **2026-11-24: EASA confirmed the complete set is ANP 2.3 (legacy) + its latest release (v9)**;
  A220-100, A220-300 and ATR 42 data and an updated substitution table are expected by the end of
  2026. The ANP data itself is never shared or published; nothing derived from it is published
  until the N65 gate passes (OUTREACH_LOG 2026-10-15).
- **Rail noise, parked as breadth**: DEFRA Round 4 rail Lden (England; the road map's
  family, so check its licence statement when built), the Welsh Government's 2022 rail
  mapping on DataMapWales (licence unread), BTS's 2022/23 rail layer for the US (terms
  unread; BTS says it is not for individual locations).

---

## Action items from this audit

| Priority | Action |
|---|---|
| 🟢 None blocking | All current B2B API sources are commercial-use-OK with attribution we're already shipping |
| ~~🟡 Hygiene~~ | ~~Email OpenSky to confirm consumer-site usage is OK~~ Not needed: OpenSky was removed on 2026-05-07 (closed 2026-11-27) |
| 🟡 Hygiene | Rotate MHCLG EPC bearer token (already noted in CLAUDE.md; Bill's job on the board) |
| 🟢 None | DEFRA + ONS + Land Registry + TfL all OGL v3.0; nothing to do |
| ✅ Done 2026-11-28 | Ship the OFL 1.1 text beside the four self-hosted fonts: `fonts/OFL.txt`, uploaded with `fonts-deploy`, each font's own notice then the licence once (`tests/test_fonts_licence.py`) |
| ~~🟡 Hygiene (2026-11-27)~~ | ~~The browser extension: make `renderSources()` also read `sourceIndex`~~ DONE 2026-11-27: the Environment section's footer now credits DEFRA and the OGL from `sourceIndex` (`tests/extension-panel-render.mjs`) |
| 🟡 Open (2026-12-07) | New York's borough outlines: confirm the NYC Department of City Planning's reuse terms for its borough boundaries (NYC Open Data's terms of use; the DCP page they were read from has moved). Until a written answer, this file calls them unresolved, never cleared; the MIT notice for Click That Hood is kept on /how-it-works/#credits |
| 🟡 Open (2026-11-26) | `data/flight-procedures.json` (the UK AIP extraction) is served publicly because the map computes its paths in the browser: see the UK AIP row |
| ⚪ Bill's call (2026-10-16) | Whether the 29 OpenStreetMap-snapped New York monitor positions want a response-level credit too (see the US noise monitors row) |

This document gets refreshed whenever we add or change a data source.
Last reviewed: 2026-11-27 (**full**: the sources for planes overhead and for the US cities moved out of "What's NOT in our stack (yet)" into tables, each claim re-read from the repo or the live site that day: the planes counts' ODbL download recorded as LIVE (it said "not yet built"), FEMA recorded as a scored Bay Area input, the ZIP rule corrected to half or more of residents, DataSF's neighbourhoods and the four self-hosted fonts added (both in use and missing), Bedrock corrected to Nova 2 Lite for chat only, SES added, the `/v1/environment` gap recorded as closed for the response and still open in the extension, the borough file's notes recorded as deleted, OpenSky's leftover lines closed, METHODOLOGY's sources section corrected to s7). — Previous review 2026-11-26 (partial: NATS AIS's answer of 2026-11-25 recorded and Bill's decision that it clears the UK AIP paid-product gate; the public extraction file left open). — Previous review 2026-11-24 (partial: NATS AIS asked about the UK AIP routes; the CAA followed up; EASA's ANP terms recorded as granted and its data set as complete; adsb.lol's ODbL offer recorded as not yet built; the planes district pages and map layer recorded as live. A full review should move the "how often planes pass" items into the tables). — Previous review 2026-10-15 (candidate sources for flight frequency and rail noise listed under "What's NOT in our stack (yet)": adsb.lol is ODbL share-alike, CAA statistics may not be sold on, EASA's ANP data is by request; nothing new is published). — Previous review 2026-09-07 (**five datasets in live use added** - US DOT NTAD, FEMA NFHL, US EPA and the curated New York scored inputs; the **TfL row corrected**, which had credited TfL for the liveability `transport` sub-score that NaPTAN has supplied since v3.6; HMLR's required notice recorded as its own rather than "same OGL boilerplate"; and the absolute attribution claim corrected against three endpoints that falsify it. Found by the 2026-09-07 audit.) — Previous review 2026-07-25 (**ONS NSPL promoted from an offline input to a primary live serving source**, postcodes.io demoted to fallback; response attribution is now conditional on the local tier having actually served, so ONS is never credited while the table is empty. Flagged: the Enterprise city-scale CSV will be a bulk export of NSPL-derived data — allowed under OGL, but the attribution must travel with the file, and that form needs deciding before the first pilot deliverable). — Previous review 2026-05-07 (OpenSky removal end-to-end; AI-powered consumer features removed earlier the same day; loader still running against the full NSPL postcode list).
