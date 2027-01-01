# Measurements held, not yet shown

> Moved verbatim from `CLAUDE.md` on 2026-10-17 to keep the session-start file small.
> DEFRA AURN monitors; Breathe London sensors; how often planes pass (adsb.lol, CAA comparison, outages, circuits).
> Statements are dated as written; re-measure a number before relying on it, and when a
> rule here changes, update the one-line rule in `CLAUDE.md` too.

<!-- CLAUDE.md lines 640-671 (2026-10-16) -->
**DEFRA's AURN reference monitors are HELD, not shown (2026-10-13).** `scripts/fetch_aurn.py --fetch` writes
`data/aurn-sites.json` (checked in; raw R files in ignored `data/aurn/`, `--fetch`/`--verify` need `pip install
pyreadr`). Its year is `load_defra_air_quality.PCM_YEAR`, never the newest summary: PCM is calibrated against AURN
of the same year, and `--check` (BLOCKING, offline) reds when air quality rolls until it is re-fetched. Ratified
only (a site that closed mid-year counts to its closing day), 75% capture, UK-AIR's attribution word for word
("licenced"), a usable site inside EVERY covered city or a `NO_SITE_INSIDE` reason. Display only, never scored,
never ranked (UK-AIR: "not scientifically sound"). Shown since 2026-10-19 (built; see
`front-page-and-site.md`, "AIR MEASURED NEARBY"): within 5 km only, so Greater Norwich (nearest NO2 clearing the
floor 77 km away) says nothing.

**THE API CARRIES THEM TOO (2026-11-18, ROADMAP plan step 5; Bill's pick A, claude.ai/artifact/JeB4h7h36j33mTx9N8w6PX).**
`/v1/environment` answers `environment.airMeasuredNearby` {`scopeKm`, `sensor`, `monitor`}, each entry the instrument's
code, name, distance FROM THE POINT ASKED (the extension's listing, not the postcode's centre), setting (the network's
classification, lower case), kerb distance (sensors), the means it holds, `period`, the file's own `note`, and the credit
word for word. Route 1, Bill's pick: the Lambda reads the SITE'S OWN `data/breathe-london-sensors.json` and
`data/aurn-sites.json` through the distribution's own address (`d1oe4ftwutjpf.cloudfront.net`, which the rename does not
change; the drift check reads the site there and the test holds the two equal). `air_file()`: kept 1 h; after a failure
retried in a minute, or in ten while the last good copy serves; both files read side by side (`air_files()`), so a slow
site costs a caller one 2 s timeout; read whole or refused whole by `check_air_file()` (YYYY-MM-DD dates only, as the
site's Date.parse reads them). So a monthly re-fetch reaches the API with `data-deploy` and no Lambda deploy.
Absent block, entry or reading = absent key (never null); a copy past its window (45 days) is said in `notices`, an
unreadable one only where it matters (the sensor copy for a London point, the monitor copy anywhere), and nothing is
said beyond 5 km. A connection cut mid-body is `http.client.IncompleteRead`, NOT an OSError: caught, or the route 500s. TWO TRAPS FOUND BUILDING IT: the Lambda's `haversine_km` uses a 6371.0 km radius
and the site's 6371.0088 (the 5 km edge moves 7 mm), so `site_km()` mirrors the site's line for line; and the spec's
`ProvenanceEntry.basis` is an enum (raster, postcode, borough), so the distance's entry carries none. Provenance: the
means are `measured` (the API's first), the distance `derived`; `AIR_NEARBY_DESCRIBES` names every other key.
`backend/tests/test_air_nearby.py` runs the site's `nearestSensor`/`nearestMonitor` in node on the same files at ~1,000
points (a London grid, a UK grid, 0.5 m either side of real instruments' 5 km edge) and the staleness edge; 35 mutants
red (the build, the review's fixes, the spec). `backend/tests/conftest.py` stubs the block for every older suite (they
assert notices exactly) and guards `urllib.request.urlopen`, so a module imported inside a test that reads either file
fails by name instead of reaching the network. The route was never in `score-demo/openapi.yaml` until this: now documented, `security: []`.
**THE REVIEW BEFORE ITS COMMIT (2026-11-19, `/code-review`, 9 findings, 5 fixed):** (1) the distance went out at 2 dp and
the extension rounded it again to 0.1 km: 1.0451 km read "1.1 km" where the site says "1.0 km" (about 2.5% of distances
over 1 km). `distanceKm` is now `shown_km()`, the site's `stationDistance` as a number (10 m under 1 km, 0.1 km from it,
each from the RAW distance with JS's half-up), and the test runs `stationDistance` on 5,020 raw distances and on what the
API sends, and holds the extension's two lines equal to the site's. (2) The means and kerb distance went out through
Python's `round()`, ties to even, where the site's `toFixed` takes a half up: both now go out as the file holds them, so
the caller rounds once. (3) urlopen's timeout is per socket read, so a dripping body could hold a caller past 2 s:
`_air_body()` reads with `read1` against a whole-read deadline. (4) An unread sensor copy was said only for the route's
`city == 'london'`; Stanwell (Spelthorne) is in no covered borough and 4 km from Heathrow Bath Road's sensor, so the
notice now also covers `AIR_SENSOR_REACH`, 40 km round Charing Cross (the farthest sensor is 25.05 km out; the test holds
the circle against the file). (5) `test_provenance`'s "every `defra-` id is modelled" names `defra-aurn`, the one
measured. NOT changed: `setting` stays the network's own classification (the spec says so; the site's "background" is its
display word), the extension's "Oct 2026" and "ug/m3" are its own narrow-panel forms (its test pins them), and the
explanation count already counted paragraphs, not readings. **A mutant the same length as the line it replaced, restored
in the same second, ran from a STALE `__pycache__`** (CPython checks a .pyc by source mtime in whole seconds and size):
run mutation scripts with `PYTHONDONTWRITEBYTECODE=1`, and clear `backend/lambdas/*/__pycache__` before a SAM build.

**BREATHE LONDON'S SENSORS ARE HELD, not shown (2026-10-19).** `scripts/fetch_breathe_london.py --fetch` writes
`data/breathe-london-sensors.json` (checked in; the raw API answers, ~15 MB gzipped, in ignored
`data/breathe-london/<fetch day>/`, so a re-run the same day resumes and `--verify` re-derives exactly). The GLA key is
in `.env` as `BREATHE_LONDON_API_KEY` ONLY: Bill typed it in with Notepad, it was never pasted into the chat, and every
command that uses it reads `.env` itself and prints nothing of it (a check prints set/MISSING and the length). It
travels in the `X-API-KEY` header, never a URL; error bodies are redacted; `--fetch` refuses to cache or write
anything holding it and `--check` (BLOCKING) searches the file for it. Three API shapes measured on day one, each
held by a test proven RED on a scratch copy of the script: `endTime` is INCLUSIVE (two days returned 49 hours), a
missing hour is a ROW with a null `ScaledValue` (so capture is valid hours over the WINDOW's hours, never over the
rows returned: a sensor installed mid-window has no rows before it and would read 100%), and a null is missing,
never zero. The window is the 12 whole months before the fetch month (UTC), 75% capture, the borough by
point-in-polygon on `london-boroughs.json` keyed by ONS code (the API's borough NAME disagreed once: Prior Weston
Primary School, BL0060, on the City/Islington line; postcodes.io's two nearest postcodes are City of London, so the
boundary stands and the API names the school's council), a usable sensor in EVERY borough or a `NO_SENSOR_INSIDE`
reason. **First fetch, 19 Oct (window Oct 2025-Sep 2026): 116 of 153 live sensors usable** (114 NO2, 104 PM2.5),
all 33 boroughs; 49 of the 88 dropped means are places that began measuring after the window opened, 39 belong
to 26 sensors in place all year with too many gaps (8-72% of hours). Kerbside survives worst (7 of 23; all 16
left out are new). **ONE PLACE PER MEAN (review, same day):** `/ListSensors` is one row per INSTALLATION (327
rows, 153 live) and `/SensorData` by site code returns EVERY installation's hours (BL0005: 5,996 valid hours
before its live device went in), so a sensor moved under its code would blend two places into one mean.
`measuring_since()` keeps only hours since the run of same-place installations (position ~10 m,
classification, kerb distance; height ignored, BL0056's swap rose 0.4 m) began; `--check` refuses a capture
larger than those hours allow. On 19 Oct none had moved (27 overlapping installations, all same-post swaps),
so no mean changed; my first count of "new" sensors (78) had used the live device's date and was wrong.
The same review: urllib copies `X-API-KEY` onto a REDIRECT to any host (redirects now refused), error bodies
are redacted before being cut, and every line printed while the key is known goes through a redacting
stream (a check that FINDS the key in a field would otherwise echo it). Each proven red on a scratch copy. 2.16 million hourly values, none
negative or zero. Medians NO2 19.9 background / 20.6 roadside / 29.9 kerbside; PM2.5 about 7 everywhere. Display
only, never scored, never ranked; `check_data_freshness.py` reads NEWER 45 days after the window ends.

**HOW OFTEN PLANES PASS IS BEING MEASURED, NOT SHOWN (2026-10-15).** Bill: as accurate as possible, time no
object; the plan and its gates are ROADMAP "IN PROGRESS: how often planes fly". `scripts/adsb_extract.py` streams
one day of adsb.lol history (ODbL) into `data/adsb/extract/<day>.jsonl.gz` (raw days ~3.7 GB in `data/adsb/raw/`,
all gitignored; run it with `-I` under a CURRENT Python, the archive is untrusted input: 3.11's tarfile fixes stop at 3.11.9 on Windows, so Bill's machine uses an unregistered 3.13 at `~/tools/python-3.13.15/python.exe`, 2026-10-16); `scripts/adsb_movements.py` counts
landings and take-offs per runway and compares the UK airports with CAA Table 03 (`data/caa/`, gitignored). Two
traps found on day one, both held by `tests/test_adsb_movements.py` (the first proven red): a silent wait at the
holding point split one take-off into two (bound each low run's climb by its neighbours), and a circuit's climb is
measured from the FIELD, not the run's edge. **Nothing derived from it is published yet.** Bill accepted ODbL
share-alike (15 Oct: published counts go out under ODbL, credited); the per-airport floor is `coverage_verdict()`
(same period as the CAA's figure, 300+ official movements, tracked within 95-105%); the "never say how often
planes pass" copy rule lifts only for airports that pass it. **August 2026 against the CAA's August: 12 of 15 UK
airports pass** (Heathrow 98.8%; fail Liverpool 94.8, Teesside 91.0, Norwich 94.0), and **July 2026: 14 of 15** (2026-10-16; only Teesside short, 87.8%, as in August), once two more traps were
handled (2026-10-15, both rules with tests proven red): **the archive has OUTAGES** (6 of 31 August days, the UK
and US together, one THINNED to ~5% with no gap, so never test for gaps alone): `feed_gaps()` profiles distinct
aircraft per 10 minutes per region against nearby days, outage days are left out and the CAA figure scaled by
`usable_share()` (weekday-weighted; never judge an outage from an airport's own counts, London City's Saturdays
are a quarter of its weekdays; the reference is turned onto LOCAL time, or a clock change reads as an outage on
almost every day after it). And **circuits are movements** by the CAA's definition but airports report them unevenly
(Cardiff includes them, East Midlands evidently not): a count passes only if ONE reading fits at both ends, with
`circuits` or without (never the floor on one and the ceiling on the other: that passed 110%/80%), and a pair under
`CIRCUIT_MIN_S` (30 s) is a low approach or a glitch, not a circuit. The report takes ~2.5 min a month on six workers.

**AN OVERFLIGHT IS CAP 1498's, AND THE FETCH IS SAFE TO STOP (2026-10-19).** Bill chose the CAA's CAP 1498
definition for step 2: an aircraft above a 48.5 degree elevation angle (the headline; 60 degrees computed alongside)
and below 7,000 ft; CAP 1498 says results must state both thresholds. At 48.5 degrees the cone's radius is 0.885 x
the height. A prototype (outside the repo) on two days settled three questions: (1) altitude: barometric and GPS
differ by ~500 ft on a day (GPS is above the ellipsoid; the geoid is ~46 m above it here), so use GPS minus the
geoid where present (63-65% of points), else barometric plus that DAY'S median offset; (2) 100 m steps along each
segment are enough (25 m gave identical counts); (3) a day must be classed westerly or easterly before averaging:
Kew TW9 3PZ counted 296 on 14 Oct (westerly) and 0 on 15 Aug (easterly). 48.5 vs 60 barely differs under a
centreline (296/295) but does off it (Silvertown 90/54). **`adsb_fetch.py --workers N`** (default 6) passes N to
the extractor: six workers on a machine in use (Chrome at 17 GB) ran it out of memory and background jobs were
stopped; 3 gives the same extracts, more slowly. **Stopping is always safe:** a day is skipped only when its
extract EXISTS, and the extractor writes `<day>.jsonl.gz.partial` and renames it when complete, so a killed day is
redone, never half-counted; a part download resumes from the bytes it has.

**THE OVERFLIGHT COUNTER IS BUILT (2026-10-20): `scripts/adsb_overflights.py`.** One file a day,
`data/adsb/overflights/<day>.npz` (gitignored, ~8.6 MB, written `.partial` then renamed): for each angle (48.5 headline,
60 alongside, under 7,000 ft) the count per 100 m British National Grid cell, in total and per airport, plus the day's
feed profile, movements by runway and UTC hour, and the height offsets used. A pass counts ONCE per cell (hits more
than 5 minutes apart are separate passes); each 100 m step is credited to the movement nearest in time (30 min before
a landing, 15 after a take-off), else "other" (~40% of steps: transits, helicopters, Southend, Farnborough). Height:
GPS minus the airport's EGM96 geoid where present, else barometric plus that AIRPORT's own day offset (186 ft at
Newcastle to 425 ft at Gatwick on 14 Oct, so one UK offset would be wrong), and the offset is a LINE in barometric
height (`offset_fit()`, medians of 1,000 ft bands): **pressure height drifts from true height with height when the
air is off ISA**, measured near Heathrow on 15 Aug as 123 ft under 1,000 ft and 348 ft at 7,000-8,000 ft, where one
median (173 ft) was ~50 ft high near the ground and ~175 ft low at the ceiling. A code review also found the walk
rounded its step count DOWN (a 199 m segment had only its ends, a gap a low cone missed), a bad day stopping a
year's batch, `--observe` overwriting a day file, and averages summed as fractions; all fixed, each proven red.
Against the prototype on 14 Oct, after the fixes: Kew 296, Battersea 341, Hackney 14, Hounslow 4, Silvertown 148 at
the point (140 for its cell, whose centre is up to 71 m away); 15 Aug (easterly) Kew 0. ~35 s and ~2 GB a day on one
process.
**The direction rule (Bill asked Claude to choose, 2026-10-20): `classify_day()`.** A runway end with a bearing over
180 is westerly (every runway has one end of each, so 04/22 and 15/33 work as 09/27 does); landings and take-offs,
circuits subtracted, `?` ignored; 80% on one direction's ends makes the day that direction, else `mixed` (its own
average); under 20 movements, left out. On 88 held 2026 days at Heathrow: 48 westerly, 26 easterly, 14 mixed;
65.4% of movements westerly, near the published ~70/30; 70% or 90% instead moves 1-4 days. A first version tested
the westerly share against `1 - 0.8` (0.19999999999999996), so a day exactly 80% easterly read "mixed": compare each
direction's OWN share with the one threshold. Averaging 14 Oct + 15 Aug: Kew 292 a westerly day from Heathrow, 0
easterly. **The first year-so-far run (2026-10-20):** all 195 held days counted in ~2 h on one process beside
the fetch, none failed; `average()` left out 15 outage days (feed_gaps over the stored profiles) and classed
Heathrow's 180 kept days 98 westerly / 51 easterly / 31 mixed. Kew 307 a westerly day, 5 easterly, 180 mixed;
Battersea 318 / 2 / 177; Silvertown 105 from Heathrow and 39 from London City on westerly days, falling to 70 and 1
at 60 degrees (off the centreline, and London City's 5.5 degree approach is ~250 ft there: a cone under 70 m
wide), where Kew does not move (under the centreline). **Not settled:** heights are above sea level, not ground, so high airfields (Leeds Bradford ~200 m) count
high; a low aircraft orbiting back over a cell within one pass counts once; by-hour classing would place a mixed
day's hours properly (needs per-hour counts); `average()` does not apply `coverage_verdict()`, publishing must.
**2025's tracks, fetched 13-14 Nov 2026 for N65:** adsb.lol has NO release of any kind for 28 May to 10 Jun 2025: the
fetch's 14 days are 404s, the release list runs from 27 May (prod) to 11 Jun with nothing between, and a gap day under the
staging and mlatonly names is a 404 too (checked 13 Nov). 11 Jun reads about half a day (36,886 traces, 2,851 kept, against
~65,000 and ~6,500 either side), so likely partial. A 2025 count over May or June is short by those days: `coverage_verdict()`
judges them, never a guess. METAR for March to December 2025 is cached for all 22 counted airports (IEM dropped the connection
once after 20 files; a re-run fetched the rest).
**2025's coverage against the CAA's monthly Table 03 (14 Nov 2026; tables for April to December 2025 fetched into `data/caa/`,
results in `data/adsb/coverage-2025/`; the download ended 14 Nov 20:20 with all 262 published days):** whole months pass
April 11 of 15, July 10, August 9, September 10, October 11, November 10 (August 2026: 12); December runs to the 30th only, so
provisional. Eight pass every whole month (STN, LTN, LCY, MAN, BHX, LBA, BRS, EMA) and Norwich every one measured whole (one
November day unmeasured). **Heathrow fails July to September (91.9 to 93.4%) and passes from October (96.3%, 97.9%); Gatwick
fails every whole month to October (48.8% in April, 1,565 visits never heard low; 89 to 92% from June) and passes November
(97.1%).** The shortfall was in TAKE-OFFS: July 2025 Heathrow landed 98.5% of half the CAA's count and took off 85.4%; Gatwick
97.6% and 85.6%; short on every runway, both directions. **It ends on a day, not gradually** (take-offs over landings, per day,
`daily-LHR-LGW-takeoffs.txt`; every aircraft that lands takes off, so a day's ratio needs no CAA figure): Heathrow swings 0.74
to 1.00 to 6 Oct 2025 (full days among short ones) and holds 0.97 to 1.01 from 7 Oct (one day at 0.94); Gatwick runs 0.67 to 0.93 to 4 Nov and holds 0.96
to 1.02 from 5 Nov. A step like that is a receiver coming online near each field, not traffic. So 2025 counts every take-off at
LHR from 7 Oct and at LGW from 5 Nov; before those days, likely (not yet measured) the missed departures are still heard higher
up, which is what N65 at a home needs: measure that (a point under a departure route, before and after the step) before
earlier 2025 months are used for N65 there. **MEASURED 15 Nov 2026** (branch `n65`, `docs/lessons/n65.md` "2025's
coverage and rule 6"): they ARE heard, first over the runway itself at about 410 to 630 ft above the field, 1 to 2 km from
its centre (not "from ~8 km out": 8 km was the ring the test counted at). That is just above the counter's `LOW_ABOVE_FT`
(400 ft), so it counted no take-off. N65's rule 6 (Bill's pick) joins each to its runway: on 28 days, take-offs over
landings before the steps went from 0.861 to 1.002 at Heathrow and from 0.869 to 1.005 at Gatwick. The counter is
unchanged, and so are the planes figures it feeds, which count January to August 2026, after both steps. Gatwick in April is a different fault: landings were short too (55% and 43% of
half), so whole aircraft were missing. Also failing: CWL every month (71 to 86%), MME July to October (67 to 83%; November neither reading fits), NCL (89 to
95%, passing September and October), LPL (91 to 95%, passing July only).
**The year so far, 2026-10-21:** the fetch finished at 289 of 291 days (adsb.lol's 5 May archive is near-empty,
6 May's is a 404), all counted (~35 s a day, none failed). **`average()` then ran out of 32 GB**: holding every
day at once meant 388 million rows at 48.5 degrees, ~3 GB a column. It now reads the metas alone first, then
each kept day's cells once, summing whole counts 30 days at a time (`BATCH_DAYS`) and folding each batch into a
running total with `sweep()`; whole counts sum exactly, so the batch size changes nothing (identical arrays on
40 real days at 7 and 30, and a test at 1, 3 and 100, proven red twice). Year readout (270 days kept, 19 outage
days out; Heathrow 166 westerly / 66 easterly / 38 mixed = 72% westerly of the classed days), per day at 48.5
degrees (60): Kew TW9 3PZ 309 (308) westerly / 4 easterly / 160 mixed; Battersea SW11 1AA 321 (313) / 4 / 189;
Silvertown E16 2QD Heathrow 104 (68) + London City 36 (0) westerly; Hackney N1 7SX 20 (12); Hounslow TW3 1ES 1.
Stable against the 195-day run (Kew 307, Battersea 318). Unpublished.

**PER-POSTCODE AVERAGES ARE BUILT, NOT SHOWN (2026-10-22): `scripts/adsb_postcode_averages.py`.** Every day file is
read at the 100 m cell of each of the 591,910 live postcodes in the 97 covered councils (NSPL `east1m`/`north1m`
only: `grid_ref()` gets a transformer that refuses; every BT row, 63,293, left out explicitly; gridind 9, no
position, left out and counted). It writes `data/adsb/postcode-averages.npz`: per published airport, westerly /
easterly / mixed, both angles, summed passes, days and mean; NaN where an airport had no day of a kind (not
measured), 0 where it had days and no pass (measured); a failing airport absent with its reason once; `gridind`
carried as position quality (1,582 imputed and 150 sector-mean positions kept and flagged, never silently read as
exact); and `context_all_traffic_unpublishable`, every pass at the cell (all airports plus "other"), so a postcode
under unpublished traffic cannot read quiet by omission (Biggin Hill TN16 3GH: 6.3 a westerly day from Heathrow
under 28.8 of all traffic). The CAA's January-June tables now sit beside July and August; verdicts come from the
day files' own movements, which reproduced `report()`'s July and August ratios to the tenth at all 15.
**`year_rule()`: every checked month must pass, on ONE circuits reading, six months at least; only those months'
days are averaged.** Nine pass; Luton (failed February 93.2% and June 72.7%), Newcastle, Liverpool, Cardiff,
Norwich and Teesside do not. **A trap at Luton:** on 3-6 and 13-16 June a transponder alternated 'ground' and 0 ft,
`field_level()` counted up to 111,382 "touchdowns" from it and set the field at 0 ft, the low band then sat under
the runway, and the day's movements went uncounted (2-108 against ~420), so the overflights went to "other". It
recurred on 10 May, 4 Jul, 30 Aug and 11-14 Sep. Unfixed: the monthly verdict refuses Luton's June. **A code review
found the first tests could not fail on the main rule** (five mutations passed all six, among them the month
filter removed and left-out days averaged as westerly, because a fixture put the same count on every day): the
tests now vary the count by day and compare the build with `average()` itself; 20 mutations, all red. Kew 309.9 a
westerly day over January-August; `--every-month` reproduces the 21 Oct readout exactly. ~3.5 min, 1.1 GiB.
Unpublished; Bill's open calls are in ROADMAP's START HERE (2026-10-22, evening).

**LUTON'S FEBRUARY WAS THE WEATHER, AND THE COUNTER NOW READS IT (2026-10-23/24, branch `luton-field-metar`).** After
the field-at-0 fixes Luton failed only February (93.1% of the CAA's count). Counting it per day showed WHAT it missed:
take-offs, not flights (landings/take-offs 1.109 against January's 1.038), almost all on 13, 16 and 19 Feb, with
unheard visits at 15-31 a day against ~2. Luton's METARs (Iowa Mesonet archive) showed WHY: QNH moved 11-21 hPa within
those days, 300-570 ft of the field's pressure altitude, and the counter's ONE field value per day sat near the bottom
of the swing, so aircraft departing in the high hours were first heard above the low band and dropped. (The 15th and
18th swung as much and lost nothing: their value sat near the top.) **Step 1, the votes through the day**
(`FieldLevel`, the median of the nearest touchdown votes on a 10-minute grid) recovered the 16th but left February at
94.9%: Luton's mornings are DEPARTURES, so there were no morning votes to read, and the 13th had six votes in all.
Compared with the METAR-implied field (elevation + (1013.25 - QNH) x 27.3 ft), the evening matched to tens of feet and
the morning read 300-420 ft low. **Step 2, the shape from the METARs and the level from the aircraft** (each vote less
the METAR shape at its time, the median of those, plus the shape at t): Luton January 98.4%, **February 97.0%**, March
98.1%; the 13th 63 -> 191 take-offs against 192 landings. The day's VALUE is unchanged (FieldLevel is a float), so
every report and stored field reads the same number; `movements()` reads `at(t)`. **The first real run died
unpickling it**: a float subclass crossing ProcessPoolExecutor is rebuilt from the bare number, which handed the
votes argument a float; `__reduce__` now pickles it as the day value (tested). The counter never fetches: an
uncached month falls back to the aircraft alone. Tests: the morning departure (red with movements() ignoring the
time), the evening-only day (red without the METARs), the cache read in hPa for the UTC day, fetch_metar fetching a month still running again (a partial month cached as done would stay partial), and fetch_metar refusing
a web page or an empty station. NOT MERGED until the all-airport check shows no airport worse.
**RESULT (2026-10-24 evening): the year rule publishes TEN airports, Luton the tenth** (Jan-Aug 98.4, 97.0, 98.1,
98.1, 99.0, 96.9, 98.2, 98.5%). The recount ran in two parts (223 days, then the 66 still on the old counts, chosen by
day-file mtime, after Claude Code stopped it for low system memory with Blender at 11.7 GB). Compare a fix's
outcome by running `adsb_postcode_averages.py --verdicts` on the BACKUP's day files and on the new ones: only Luton's
outcome changed; the published 9 moved at most 0.2 points, Cardiff and Teesside ~1.3 (both still fail).
The per-postcode averages were then rebuilt with all ten and compared postcode by postcode with the backup's file:
the nine moved a median 0, at most 0.12 a day at the 99th percentile, and 0.69 at the very most (EMA, where one day
was reclassified). Compare the AVERAGES as well as the verdicts: a fix that leaves every verdict alone can
still move what a postcode would be told. Luton is new at up to 1.4 a day over a covered postcode (443 postcodes at 1
or more on westerly days); most of its traffic passes north of the councils we cover.

**IS IT ACCURATE? THE GROUND, THE EDGE, AND TWO INDEPENDENT CHECKS (2026-10-26, branch `planes-overhead`).** Bill
ruled the three serving calls ("go with yours": static per-district files on the site, the front page's answer
first, site-only with an ODbL download later) and asked "is this accurate". Answer given: the flights SEEN were
proven (97-99% of the CAA's count every month at the ten), WHICH pass overhead was not checked by anyone else, and
one bias was known. Four things followed.
(1) **The ground.** The cone was drawn from the height above SEA LEVEL, so on high ground it was always too wide.
Measured with OS Terrain 50 (OGL, free from the OS Downloads API, no key) at the postcodes with a plane a day or
more on westerly days: ground median 26 m in London, 87-131 m in Manchester, West Yorkshire and the West
Midlands, so cones a median 77-116 m too wide there. Judging each 100 m cell on its own ground is exact but
~1,000x the work; the ground UNDER THE AIRCRAFT leaves 0.885 x the change in ground across the cone, measured
at those postcodes as a median 3-14 m at 500 m and 8-33 m at 2 km, in either direction, so it cancels over
passes. `scripts/build_ground_grid.py` writes `data/terrain50/gb-ground-100m.npy` (int16, Ben Nevis reads
1,343 m: the orientation check; 0.99965 correlation with an independent 50 m sample at every postcode); the
counter's `agl_ft` draws the cone, the 7,000 ft ceiling stays ABOVE SEA LEVEL (CAP 1498 says "altitude"), a
missing grid refuses (`load_ground()`), and `one_definition()` makes `average()` and `read_metas()` refuse day
files counted two ways, because a recount stopped halfway would otherwise be averaged silently. Recount into a
NEW folder (`data/adsb/overflights-ground/`, no `--force`, so it resumes), then swap. One day (14 Oct): Kew 296
unchanged (under the centreline); London -1.7%, Manchester -8.3%, West Midlands -13.7%, South Yorkshire -17.6%.
A test that could not fail: "a height under the ground never counts" stayed green with the filter removed,
because a negative cone is empty anyway; what the filter really does is split passes across an underground
stretch, so the test now asserts `passes()` on that.
(2) **The knife edge** (a product question, ruled by Bill: show a range). Near a runway arrivals are 300-600 ft
up and the 48.5 degree cone ~100 m wide, so a postcode ~95 m off the centreline is in or out for EVERY arrival:
Hounslow TW3 3QL read 339 and then 7 on 14 Oct for 21 m of ground. ~800 postcodes halved that day, all on cone
edges along approaches; the old count had the same edge ~20 m further out, and a postcode sits up to 71 m from
its cell's centre anyway. `adsb_postcode_averages.py` now also reads the eight cells around each postcode
(`mean_lo` / `mean_hi`, +-100 m), and the builder gives `[least, most]` where `edge()` says the spread is wide.
(3) **Heathrow's own direction record**: its monthly "% of time on westerly operations" for 2026 (heathrow.com,
noise > data > operational data) against our share of movements on westerly runway ends: within 3 points in 8
of 9 months, September 92.0 v 92; May +6.8 (the 5-6 May archive gap); ours ~2 points more westerly on average
(movements against time: quiet night hours count as time).
(4) **The centreline check, the independent test of the counting**: a point 6 km out on each runway's extended
centreline, that airport's overflights on days it flew that way over the landings on that runway end. Two
codes (landings from airfield behaviour, overflights from cone sweeps km away): 0.994-1.033 at every
well-separated runway end of all ten airports (Heathrow's four 0.997-1.005). The odd rows are geometry, not
counting: Gatwick's standby runway ~200 m from the main one (x28), Stansted's one runway split "22"/"22C" in the
table (summed 1.002), Manchester's 05L/05R ~390 m apart (cones overlap). It validates the counting, not the
cone's edge, which is definitional: that is what the ranges are for. Not comparable: Luton's SAIP AD6
airspace-change appendix (CAP 1498 contours, 2018, arrivals only, CACI population, mostly outside our councils).
**The serving side**: `scripts/build_planes_overhead.py` (district files gitignored, `data/planes-manifest.json`
tracked; `airports.json` lists the districts, so an uncovered postcode costs no request and no console 404),
`js/planes.mjs` (pure `planesModel()` tested in Node by `tests/planes-model.mjs`, `planesNodes()` with
textContent only), `#ans-planes` in the front page's answer, `planes-deploy` (refuses unless `--check` passes),
`/how-it-works/#planes-overhead`. Every rule proven red on its defect (rounding by Python's ties-to-even, a
missing kind of day written 0, an unpublished airport let through, the uncounted traffic's figure written, a
never-measured postcode told something, the district guard).
**Double-checked on 95-127 recounted days (Bill: "is our data still accurate", 2026-10-26).** (a) Everything in a day
file but the cells is IDENTICAL to the sea-level count (movements, feed, field levels, height offsets, traces), so
the CAA monthly verdicts and the Heathrow direction check stand unchanged. (b) Passes over covered postcodes fell
at every airport, in step with the ground (LHR -2.0%, LCY -2.3%, BRS -5.1%, MAN -7.9%, BHX -13.1%). (c) A RISE, which a
narrower cone cannot make, at ~11,000 postcode-cell-days (+2 typically, +58 at Fulham SW6 4JH under the 27R/27L
approach): traced pass by pass, matched by time, every extra pass was a single step at the cone's edge over ground
BELOW SEA LEVEL under the aircraft (Terrain 50 reads the tidal Thames -2 m, the Severn estuary -4 m), which widens
the cone 1.8-3.5 m. That is the documented two-way residual of "the ground under the aircraft", not a bug; it shows
only where a square sits on a cone's edge, which the ranges cover. Not worth a recount to clamp water to 0 m. A
first tally wrongly blamed "splits": an airframe landing several times a day has several passes, so match extra
passes by TIME, never by their order in a trace. (d) The centreline check on the recounted days: 0.992-1.031 at
every well-separated runway end, as before.
**LIVE, 2026-10-27 (`5d760c1`; Bill: "go live now" 26 Oct evening, after the preview, claude.ai/artifact/TueRqSvmPrkjxmsrcDD3S8; the deploy waited for a clean preflight).**
Averages rebuilt on the ground counts (London -1.9% median, West Midlands -9.2%, South Yorkshire -15.4%; Kew 310 and
Hackney 20 unchanged; Hounslow TW3 3QL 310 -> 15, range 1-316). Thresholds MEASURED (scratch `measure_rules.py`): a range
at gap 10 / ratio 2 on 17,103 postcodes (4.0% of the 431,678 with a figure; London 6.4%); the other-flying flag at 5 a
day and 50% on 34,239, mostly round the airports that failed the check. 988 district files (15.4 MB). The preview found
figures cut off on phones ("1 to 316 a": the 84 px column phones give the rows above) and "(c)" for "©"; the planes
rows' figure column now sizes to its text, held by a front-page check at 390 px. Thursday re-checked with
`git stash create` + `git merge-tree` (no branch touched): unchanged. Ship order: `planes-deploy`, `web-deploy`,
`home-deploy` (the block is silent while a file is missing, so the order only decides when it shows).
**THE GO-LIVE REVIEW, 2026-10-27** (`/code-review`, 10 findings; 8 fixed, each held by a check proven red first):
a FAILED fetch of airports.json or a district file was kept as null, so one blip on a phone hid the block for the
whole visit: now retried on the next search (front-page check, TW3's file answering 503 once). A district file
older than airports.json could list only an airport since dropped, and drew a heading over no rows (read as a
measurement): now null. A model fault was an unhandled rejection; it now hides the block and logs
"Planes overhead hidden", which the front-page test counts as a failure. A range from a measured zero said "0 to
12 a day" (11 of 29,766 ranges): now "up to 12 a day". The definition typed 48.5 and 7,000 beside the constants:
now DERIVED, and How it works' 48.5 degrees / 7,000 ft / 80% / within 5% are held to the constants by a test.
`adsb_postcode_averages` checked a postcode's own cell but not the 8 around it (an edge cell's neighbour keys into
the next row): now one cell in from every edge (no real postcode is within 70 cells). `build_ground_grid` built
from a zip short of tiles, reading missing land as sea level: now refuses fewer than the 2,858 of the GB set.
`check_deploy_drift.sh` could not see `data/planes/` at all: it now byte-checks airports.json and 24 sampled
districts against the TRACKED manifest at the origin (red before the first deploy, as it should be). NOT changed,
with reasons: a late planes fetch from an earlier search fills only a CLOSED answer (render() is the only thing
that opens it, and clears the block first); "% of days" rounds each kind on its own, so three can sum to 99 or 101.
**AGAINST THE CAA'S OWN OVERFLIGHT MAP, 2026-10-27 (PASS).** ERCD 2601 (Heathrow 2025, CAA for Heathrow Airport
Ltd) Figure B10a: overflight contours for the 2025 average SUMMER 16-hour day, 48.5 degrees, up to 4,000 ft AMSL,
levels 1/5/20/100/200 (pictures only; PDF page 51, the image lifted out with pypdf). East is UP in the figure; 23.53
px per km from its 30 km bar; the thresholds sit at y=787, set by the 4,000 ft cut at the lobe tips (a 3-degree glide
passes 4,000 ft AMSL ~22.5 km out) and CONFIRMED independently by the gap between the two approaches closing at
14.9 km against 15.0 by geometry (the cones meet over the midline at ~0.8 km up). Ours: `postcode-averages.npz`,
Heathrow at 48.5 degrees, each postcode's published westerly and easterly figures weighted 0.79/0.21, the CAA's own
2025 summer split. Under each approach 4-20 km out: ours 245-283 a day vs its "200+"; the approach band's outer edge
10 km out: -1.25/+1.20 km vs -1.29/+1.26; every level's edge on one line in both (arrivals hold the centreline);
the gap between the approaches open to ~15-16 km vs ~14.9; the midline 18-20 km out 463-490 (both runways) vs inside
its 200. Not comparable: easterly departures (its ceiling 4,000 ft, ours 7,000) and ground with no postcodes (the
Thames, commons). **A trap met on the way: a TRUE bearing is not a grid bearing.** Grid north is ~1.2 degrees off true
at Heathrow, so the runway's 89.7 true used as a BNG direction put the "midline" 0.25 km sideways at 12 km, inside one
runway's cone, and made the gap look 4 km short (a midline reading exactly one runway's 251). Project a point along
the true bearing with `pyproj.Geod` and take the grid direction from it. Script: that session's scratchpad
`compare_ercd_overflight.py`.
**THE DAILY DIRECTION CHECK, 2026-10-27 (PASS, every day).** Our westerly/easterly/mixed label for each of the
289 counted Heathrow days (`classify_day()` on each day file, the function the averages group by) against the
wind in Heathrow's hourly METARs, 07:00-22:59 London time (IEM, the service `fetch_metar.py` uses; its cache
holds only the altimeter, so the wind was fetched afresh, `drct`/`sknt`): a day is FIRM EASTERLY when in 80% of
its hours the wind along the runway blows from the east at 7 kt or more (a tailwind on 27 past what westerly
ops accept), FIRM WESTERLY when from the west at 5 kt or more, else ambiguous. 90 firm westerly days: all 90 ours
westerly. 24 firm easterly: all 24 easterly. Every one of our 40 mixed days is an ambiguous-wind day. The 175
ambiguous days lean our way too: ours westerly, median +4.1 kt from the west, wind from the east in 6% of hours;
ours easterly, -5.6 kt, 100%; ours mixed, 0.0 kt, 41% (a wind that turns, or sits on the line). No day leans
clearly against its label. Heathrow's own daily "% westerly" page is JavaScript-only (its internal API, not
one offered for use), so the wind, the physical cause, was the check. Script: that scratchpad's
`check_direction_days.py`.

### THE DISTRICT PAGES (2026-10-28, built; LIVE 2026-10-31)

Step 1 of the marketing plan: `/planes-overhead/<district>/`, one static page per postcode district, from
`scripts/build_planes_pages.py`, because robots.txt keeps crawlers out of `/data/` and the front page tells one
postcode at a time from a script, so search saw none of planes overhead. Bill's rulings, 28 Oct: figures BUILT INTO
the page (as area pages bake scores); a page only where some postcode is shown 10+ a day (PAGE_FROM); the address
`/planes-overhead/tw9/`; and, of three ways to read a sector, **bands** (option C): a cell counts the sector's
postcodes "at 100+ / at 10 to 99 / on an edge / under 10". A MIDDLE FIGURE WAS REFUSED for the reason he refused
averaging west and east days: near an approach a sector is two places (TW9 1 on a west day: 66 at ~317, 25 under 10,
69 on the edge between), so its median (317) is true of none of the quiet ones. Least-to-most ("1 to 317") read the
same in every sector, which on 464 pages is the doorway shape. An edge postcode counts in a band when both its ends
fall in it; "on an edge" only when they straddle. The busiest figure sits on the line above each table (bands alone
read SE10's 89-153 and Kew's 317 alike).

Measured exclusions beyond Bill's rule (522 districts reach 10 a day): 37 mostly outside the covered councils (CM13:
1 of its 702 live postcodes is in Havering; COVERED_FROM 0.5 of NSPL's live postcodes), 20 mostly large users
(SE1P, N1P, W1A: PO boxes, positioned at a sorting office; LARGE_UNDER 0.5), 1 under MIN_POSTCODES: **464 pages**.
A postcode not listed under an airport is UNLISTED = '<1' (every postcode is measured under every airport: NaN only
when an airport had no days of a kind, and all ten have all three). Labels and airport names are PARSED from
`js/planes.mjs` KINDS and `js/flight_geometry.mjs` AIRPORT_NAME; `per_day()`/`period()` are held equal to the
module's by running it in Node (`tests/test_build_planes_pages.py`).

Gitignored (pages and `sitemap-planes.xml`), like `data/planes/`: pushing the public repo must not publish every
district's figures ahead of Bill's review and the site. TRACKED `data/planes-pages-manifest.json` (bytes, md5 = S3
ETag, and `changed`, the day each page's bytes last changed) dates the sitemap, since git cannot date an ignored
file. `--check` (preflight, blocking) holds pages, manifest and sitemap byte-equal to a fresh build and prints
INCONCLUSIVE where the inputs are absent; `planes-pages-deploy` passes `--strict` so a deploy never reads that as OK.
The wording gate reads all 465 pages (they sit in the Makefile's sync list) and passes them on its own patterns: no
cell writes "N planes a day". Proven red: a typed "About 317 planes a day" in TW9 trips both the wording gate and
`--check`; eight builder mutations each turn their own test red.

PHONES: the first band cells wrapped mid-phrase ("at 10 to / 99") and every table then scrolled 40-76 px sideways at
390 px (axe also counts a scrolling table as a keyboard fault). Each band is now its own unbroken line, and the
site bar's 680 px breakpoint shrinks the table (12.5 px, 6/3 px padding): all 464 pages measured at 390 px, 0 scroll.
`tests/a11y-source.mjs` scans a sample DERIVED from the pages (the first carrying each feature, the biggest, the
widest row) at 1440 and 390 and measures the sideways scroll at 390, proven red by removing the phone rule.

DEPLOY-DRIFT PASS (28 Oct, later): `check_deploy_drift.sh` reads the TRACKED manifest, fetches the index and 24
evenly sampled pages and compares md5s, and compares the live `sitemap-planes.xml`'s URL set with the manifest's
pages. Red before the first deploy, as the planes-file pass was. Proven: live 25 UNREACHABLE; a local copy 25 of 25,
gap 0; an edited index DRIFT; a dropped sitemap URL "gap 1". Thursday's runbook carries it as an OPTIONAL Part D
(merge rehearsed on A, B and C: clean). NOT YET: links from the area pages (after Thursday: Part C regenerates
them), and Search Console (Bill's). Ships after Thursday's three changesets and Bill's review of the preview.
LIVE 2026-10-31 (merge `40acdad`; Bill ran `planes-pages-deploy` then `meta-deploy`, because the session's auto-mode
classifier refuses production deploys): 465 pages + `sitemap-planes.xml` (465 URLs), robots.txt names both sitemaps;
drift 25 of 25 pages, gap 0; in a browser at 390 and 1366 px no sideways scroll, TW9 1 reads 66 / 69 / 25 on a west
day, and the postcode box opens the front page's answer (TW9 3PZ: 310 / 168). The drift check's FIRST post-deploy
run read 0 of 25 for both planes passes: false, because the deploy shell had exported `MSYS_NO_PATHCONV=1`, so
`curl.exe -o /tmp/x` wrote `C:\tmp\x` while `md5sum` hashed the empty `/tmp/x` (the 30 Oct "transient" planes red
was the same; stray files found in `C:\tmp`). The script now unsets it (proven: 0 of 25 before, 25 of 25 after,
under the same export). Still NOT YET: links from the area pages; Search Console (Bill's).

### THE INDEX BY COUNCIL, AND THE HEATHROW CONSULTATION PACK (2026-11-01)

**The index** (`/planes-overhead/`) was one line per district with its councils beside it: 16.5 screens on a phone
(site audit, 1 Nov). It now opens with a postcode box (the district pages' own form, to `/?postcode=`), a jump list
of city regions, then each region's councils with their districts as links on one line: **8.0 screens** at 390 px,
every link kept for search engines. The councils are `council_index()`'s (LINK_FROM, the area pages' own rule), so
a district on a boundary is under each; `index_regions()` stops the build if a district with a page is under no
council, or a council lists one without a page. Links are 24 px or more each way (WCAG 2.5.8).

**The consultation pack** (`/planes-overhead/heathrow-consultation/<council>/` and its hub), the marketing plan's
first technique, built by Bill's "do all of the above" (1 Nov): one page per council, the same baseline for anyone
responding to Heathrow's expansion consultation, whatever their view. Neutral by wording ("Sky Score takes no side
in the consultation"; today's flights on today's routes, never a third runway's). Choices made here, each a rule:
- WHICH COUNCILS: every council with a district page that counts Heathrow's planes (a table, PAGE_FROM): **32 London
  councils**, because Heathrow's approaches cross most of London below 7,000 ft. Not the marketing plan's six typed
  in: a rule cannot leave Wandsworth or Lambeth out by mistake.
- THE LINK AND ITS DAY are READ from `js/street_report.mjs` HAVE_YOUR_SAY (`consultation()`: the LHR entry with an
  `until`); none, no pack. The page says "open until 22 December 2026" and, built after that day, "which closed on":
  so `--check` reds on 23 December until `--write`, and the deploy ships the closed wording. Shared links never 404.
- FIGURES: each district's own, from the same files (`district_cell()`: `day_lines()`'s words, one per line:
  the busiest, then the postcodes by band); the borough's aircraft noise band, road noise, air and flood are its
  area page's own (`build_area_pages.gather()`), with only those figures' source lines. A figure the area page does
  not publish says "Not published for <council>", never a reading. No price, no score.
- PHONES: whole districts carry 4-digit counts, so four columns overflowed 350 px on 19 of 32 pages. Below 680 px each
  district STACKS (its name, then each kind of day as a labelled line, breaking only at a band's comma); ARIA roles
  keep it a table once `display:block` drops Safari's table semantics (html-validate's no-redundant-role is disabled
  for that one table, with that reason, in the page). 0 overflow at 320 and 390 on all 32. It prints as a handout.
- PLUMBING: the pages sit inside `planes-overhead/`, so they inherit the gitignore, `planes-pages-deploy`'s sync, the
  manifest, `sitemap-planes.xml` and the drift sample; `is_district_page()` keeps them out of the council index and
  the index. `tests/a11y-source.mjs` scans the hub and the biggest council page at 1440 and 390.
Held by `tests/test_build_planes_pages.py` (7 pack tests, 4 index tests); 9 mutations, each one rule broken, all red.

### The band bar: a cell shows one band and draws them all (2026-11-03, branch `declutter`)

Bill's clutter audit (claude.ai/artifact/DKt7s7H8JZjUotbqvpbXN6) found the consultation pack's cells carrying four
numbers each ("up to 317 a day / 137 at 100+ / 200 on an edge / 450 under 10") and the district pages' sector cells
three: true, and unscannable down a column. A cell now SHOWS its busiest band ("137 at 100+"; the pack keeps "up to N a
day" above it) and draws every band as one bar, each band's width its count (`flex-grow:<count>`), in the full map's
planes-layer colours (100+ = the layer's 100-199 step, 10 to 99 = its 10-49 step, an edge striped, under 10 a neutral).
The bar's `aria-label` and `title` say every count, and each district page's list above its tables still writes the
district's counts out in full. Still Bill's option C (bands, never a middle figure): the bar IS the bands.
- ONE SOURCE: `cell_html()` builds the bar from the cell's own phrases (`split_bands()` reads back what
  `sector_parts()` wrote), so the line, the bar and the label cannot disagree; the model is unchanged.
- THE KEY lists only the bands its table draws (`bands_in()`): the first draft listed all four, and the old test "on an
  edge only where a cell says it" went red on a page with no edges, which was right.
- PHONES: the pack's bar ends the text's own line (under it, every district grew a line: 5.0 -> 5.2 screens; now 4.8).
  BR1, SE1 and SK8 (the widest district tables) still fit 390 px.
- Held by 5 new tests in `tests/test_build_planes_pages.py`, colours by reading both holders; 5 breaks proven red (every
  band shown as text, widths not the counts, the key listing every band, colours swapped, the least busy band leading).

## PO boxes left out of the planes figures (2026-11-10, rule A)

Found while checking Heathrow's consultation pack: Wandsworth's list showed SW1P "up to 307 a day". NSPL's large users
(`usrtypind` 1: PO boxes and organisations that receive a lot of post) are placed at their delivery office, and 298 of them
share one point at the Nine Elms mail centre, under a final approach; the district's headline was the post boxes'. `gridind`
does not catch them (the delivery office IS where the boxes are). Bill chose rule A of two: leave out EVERY large user, ONS's
own definition, no threshold of ours (B, only those sharing a point with 10+, was offered and not taken).

Built: `adsb_postcode_averages.large_users()` (live rows, `usrtypind` 1; a missing column stops the build) and a REQUIRED
`skip` in `build_planes_overhead.build()`, applied before a district's file is made, so 74 districts of post boxes only
(B99, BD97, BS98...) get no file. Measured against the live files: 28,263 left out; the busiest figure fell in 51 districts
and rose in none (SW5 305 -> 5, SW1P 307 -> 44, W11 187 -> 8, SE24 488 -> 305); every district's bars shrank a little (850
of 988). Heathrow's homes did not move (SW15 457, TW9 318, TW4 462).

Caught by a phone-width screenshot, not a test: the page model's `live` still counted the large users, so SW1P said "422 of
its 752 postcodes measured, the ones in Westminster and Wandsworth", the post boxes reading as postcodes outside our councils.
`live` now leaves them out, COVERED_FROM is judged against it (WA3 gained the page its post boxes had cost it), and the page
says "(330 PO boxes and other large-user postcodes left out)". Seven pages went with the sync's `--delete` (SW5, W11, W1G,
W1J, W1T, W1W, WC1A): nothing linked them. NOT done: the other postcode shares (road, flood, air, transport within 800 m)
still count large users, and they feed the scores; measure per borough before proposing a methodology change.

## When in the day the planes pass (2026-12-31, Bill's yes; built 2027-01-01)

Mock-up claude.ai/artifact/J6y9VqTx3QEkGztYdmqmRh, pick B. Somebody viewing a home at 11am is not helped by a day's figure:
at Kew (TW9 3PZ) a west-flying day brings about 38 planes in that hour or almost none, because Heathrow swaps its landing
runway at 3pm. So every day of 2026 to 31 October was counted again by the hour (302 day files, 283 of them used), and the
front page's answer and the full map's planes tile ask "Viewing at" and answer for that hour: 136,868 postcodes in 351
districts, each under an airport of 20 planes a day or more.

**An average hour is true on no day.** The mean over all of Kew's west-flying days reads about 20 at 11am, which never
happens. `build_planes_hours.py` parts a place's days first, from the counts at the place itself (`halves()`): 80% of the
days with planes at least 3 to 1 on one side of 3pm, and each side at least 15% of the days. No airport is named in the
rule. Over the places with 10 planes a day or more it fires at 3,265 of 34,436 under Heathrow flying west, and for no other
airport or way; the rarer side is never under 52 days there. Near misses (65% to 80% one-sided, so drawn as one average
row): 206 places under Heathrow flying west, 42 Manchester west, 37 Bristol east. No place of that size has a rarer side
under 15% that the rule averages in (a reviewer's worry, measured). Days that flew BOTH ways are left out: a change of wind
at midday looks exactly like a runway swap (on the first 102 days it "parted" 43% of Birmingham's busy squares), so the page
says "expect some of each".

**The words are "most planes ... on some days", never "rarely both".** A day counts as one-sided from 3 to 1, so on a "before"
day about a fifth can still come after 3pm (21% at the worst place). Under ten days on neither side are in the download and not drawn.

**On a cone's edge each way reads its OWN busiest square** (found by an independent review, before any of it was live). The
first builder chose one neighbour of the nine, the busiest on any kind of day, for both ways. The busiest square flying
west and the busiest flying east can lie on opposite sides of a postcode: TW4 6BW's 320 a day flying west came out as
"almost none". Now the edge is judged and read per way (`"edge": ["westerly"]`), and the chosen square must hold the figure
`data/planes/` prints for that way, or nothing is written. Every green test had missed it, and so did my first new one: with
one way on an edge, the busiest square overall is the right square by luck. The test that counts has both ways on an edge.

**The hours check themselves.** `adsb_hours.py` re-walks each day with the day counter's own functions and counts a plane
once, in the hour it reached a square: what it had covered by the end of the hour, less what it had covered before it. So a
square's 24 hours add up to its day file's figure EXACTLY, every file is compared with its day file over the whole grid
before it is written, and the builder checks the year's totals at every postcode against `postcode-averages.npz`. A first
count that let a plane belong to two hours was out by 1 at Kew, 330 against 329.

**A late file must not move the visitor.** Front page: room is kept (`hoursDue()` from the day's figures), or what was being
read jumped 453 px. Full map: late hours are put INTO the tile on screen (`joinHours`), never drawn over it, and a redraw
waits for nothing, or the 250 ms the first draw allows outlives `keepPlace()` and the tile shuts under the visitor.

**Traps on the way.** (1) `ProcessPoolExecutor(max_tasks_per_child=8)` on Python 3.11: after sixteen days the retired workers
were not replaced and the run hung with no error; the log's last line looked like slow work. (2) The hours are UTC days: in
summer the clock's midnight hour belongs to the day before, so it is in the night's figure and never offered. (3) In a
contrast theme the picked bar and the others were 1.4:1 apart, so there the others are outlines; and every chart's words,
the older planes and air charts' too, were near-black on black in a DARK one until `--air-ink` became `CanvasText` there.
(4) The site's service worker fetches past Playwright's `page.route()`: the full map's test read the real files until its
context blocked service workers. (5) A test that waits for "the new answer" must wait for something the old one lacks.

**A planes roll now also runs** `adsb_hours.py --jobs 3` (new days only; a worker peaks at 3.3 GB, so read free memory first),
`build_planes_hours.py --write` after the averages (about a minute), then `planes-hours-deploy` after `planes-deploy` and
`open-data-deploy` after that: the hours derive from adsb.lol's ODbL tracks, so the download offers them too
(`planes-by-hour.csv`).

## The October 2026 roll, with November's NSPL: the first joint roll (2026-12-28)

The September roll's steps below, on November's NSPL positions, with every other reader of `nspl.csv` in the same change
(`aws-and-loaders.md`, "AN NSPL ROLL GOES IN WITH THE NEXT PLANES ROLL"). Order that worked, all of it local: swap the file
(`cmp` it, keep August's as `data/nspl-aug2026.csv`), `build_aircraft_quiet_dataset.py`, `build_city_neighbourhoods.py
--write-index`, `build_borough_bands.py --write --write-lambda`, the averages (616 s, 283 days), overhead, layer, pages, area
twice, `llms.txt`, the sample report and its still. The builder that refused November's file on August's counts (26 districts)
passed `--strict` once both had moved. Same nine airports, same 410 district pages.

**What moved.** Median change 0 a day in every airport and kind of day (Heathrow's mixed days 1). 165 postcodes moved by 10
or more: 62 because ONS re-placed them, 103 only because the surface switched between a range and a single number at its 2x
threshold; no unmoved cell's mean moved more than 6.7. Compare MEANS at unmoved cells before calling a jump a change of flying.

**Two things the council shares showed.** (1) Wandsworth's road share rose 58.3 -> 61.2 on one point: 178 Nine Elms PO boxes
share it, ONS moved it 187 m, and it went from 52.5 to 60.1 dB, across the WHO line. Without large users: 60.33 -> 60.44. The
planes figures leave large users out; the road, flood, air and transport shares still count them (Bill's call to make, a
methodology question). (2) Dudley's share, just under 50, printed `50.0`: the map called it low and Find areas, reading the
printed figure, left it out. `tests/test_fit_conditions_mirror.py` had been written for exactly this on 15 Oct and caught it.
`printed_share()` now gives a second decimal, rounded down, where one would print on a cut not reached.

## The September 2026 roll: nine airports, Leeds Bradford out (2026-11-16)

The first MONTH ROLL of planes overhead. The CAA published September 2026 on 12 Nov (its "UK airport data 2026" page, Table
03 CSV; magic bytes and period 202609 checked, same 56 airports as August). Steps, in order: the CSV into `data/caa/`
(gitignored) as `table_03_aircraft_movements_2026-09.csv`; `adsb_postcode_averages.py --verdicts` (1 s, builds nothing:
LOOK HERE FIRST, because one failed month removes an airport from everything); back up `data/adsb/postcode-averages.npz`;
`adsb_postcode_averages.py` (6 min 45 s; nothing recounted, as its docstring promised); compare postcode by postcode;
`build_planes_overhead.py --write`; `build_planes_layer.py --write` (it deletes a dropped city's pictures itself);
`build_planes_pages.py --write`; `build_area_pages.py --write`, `git add area/`, again; `llms.txt` by hand (its period and,
from today, its airport count are held by `tests/test_llms_txt.py`, proven red on "ten"); the sample street report
regenerated (`address_noise_report.mjs --postcode "TW9 3PZ" --place "Kew" --sample --out
home/reports/sample-street-report-kew.pdf`, then `build_report_still.py --write`): `check_sample_report.mjs` stayed GREEN on
the old sample, because a copy made before REF_PLANES_FROM keeps its old recipe, so it cannot see a planes roll in its
mixed-day figure (Kew 168, now 160) or its "January to August": regenerate it on every planes roll.
**Leeds Bradford FAILED September: 108.1% of the CAA's figure (106.8% without circuits)**, after 100.2-105.0% every month
(June exactly on the ceiling). The nine others passed September at 96.5-98.9%. Bill ruled B (16 Nov: follow the year rule,
roll now): Leeds Bradford is out of every planes surface, so West Yorkshire's 46 district pages went (every BD, LS and WF
page and HD5); its postcodes are told "Under 1 a day from each of the nine airports we count" WITH the other-flying flag
(LS1: all 380), as Newcastle's and Liverpool's are. M40 and WC1H went too: their busiest postcode now reads 9 a day, under
PAGE_FROM. Per postcode the nine barely moved (median change under 0.3 a day in every airport and kind of day; Heathrow's
mixed days most, max 10, as September added only 3 of them; Kew westerly 310 unchanged); 42,126 postcodes lost a Leeds
Bradford figure of 1 a day or more (the busiest read 57 a day).
**WHY it fails, measured (not fixed):** our September count did not fall with the CAA's (CAA -7.2% a kept day against
August, ours -3.2%; the nine others within 2.3 points of the CAA's change), and every September day reads normally (118-160
movements, take-offs equal to landings: no stuck transponder as at Luton). A per-movement replay of the counter (scratch,
outside the repo, mirroring `movements()` and checked equal to it on every record) found the excess in LOW RUNS WITH NO
GROUND REPORT that bottom out 60-400 ft above the field: 177 rotorcraft movements in September against 93 in August. Two
training helicopters, G-KNYT (R44, 66) and G-CHPA (R22, 59), bottom out 160-245 ft above the runway, 11-30 s low: practice
approaches that climb away. Emergency and passing helicopters (Yorkshire Air Ambulance HLE98, police UKP042 and others)
cross the zone 250-380 ft above the field for seconds: the field is on a hilltop (681 ft), so field + 400 ft is still well
above the valleys round it. The counter's own docstring already listed "a go-around below the low band reads as a landing
and a take-off"; Leeds Bradford is where it costs enough to fail. The school's two light aircraft (G-VNEA, G-VNEB) mostly
send no ground report either, but come down to the field (real touch-and-goes; they fall in September as the CAA's
training count does).
**A candidate fix, and a trap in measuring it:** "a low run is no landing when it has no ground report, every reading in it
at least H ft above the field and no gap over G s". The first replay measured the gaps INSIDE the run only, and cut 10,000
to 30,000 of Luton's REAL landings (it failed nearly every month at every H and G): a landing the receivers lose at 150 ft
has no gap inside its run, its next reading is hours later. The gap from the last low reading to the NEXT reading (and
from the one before the first) must count, so "heard all through" means heard climbing away. The corrected replay was
stopped unfinished on Bill's ruling. If it is ever built: it changes `movements()`, so every day file is recounted into a
NEW folder and the movement rule goes into each day file's `definition` (`one_definition()` then refuses a mix).
**BUILT AND MEASURED 17 Nov (Bill: "Run A first"), NOT SHIPPED (his "Go with recommended": it cannot bring Leeds Bradford
back).** `low_pass()` in `movements()`, H 100 ft and G 30 s set BEFORE any verdict was looked at (real landings come within
~50 ft of the measured field; the helicopters bottom out at 160 ft and up; a lost landing's next reading is minutes away),
`MOVEMENT_RULE` in the day files' definition, 9 new tests, 8 of 8 mutants red (the inside-only gap among them). The
corrected replay over all 271 days of January to September 2026 (every record checked equal to `movements()`), scored
through the averages' own month verdicts: **Leeds Bradford's September 108.1% -> 107.2%, still over the ceiling, and every
H (60-200 ft) and G (10-30 s) tried leaves it at 107.1-107.2%.** The nine published airports move by 0.5 points at most;
Luton loses 162 movements in nine months (the trap avoided); Cardiff (unpublished) falls from ~97% to 70-90%: its return
seems to count practice approaches. **Why it cannot work: the excess is mostly AIRLINERS.** The CAA's Table 03 row for
Leeds Bradford: August 4,315 against our 4,314; September 3,877 against our 4,192. Our fixed-wing movements WITH a ground
report fell 2.4% (3,894 -> 3,802) where the CAA's `air_transport` fell 7.5% (3,742 -> 3,460): a five-point gap in aircraft
heard on the runway, which no low-pass rule can touch. Helicopters rose 135 -> 235 (+74%; the CAA's `test_and_training`
156 -> 100): about a third of the excess. Kept, gitignored, in `data/adsb/lowpass-2026-11-17/` (the patch, the replay and
scorer, `score-2026-11-17.txt`, `lba_breakdown.py`). **Next for Leeds Bradford:** the CAA's October table (~mid-December),
or a revised September; or, read-only, September's airliner gap per day (diversions, positioning, day boundaries).

**The roll's one red preflight check was a typed share** (2026-11-16): `tests/uk-city-panel.mjs` held SW5 9HP's chart to
Heathrow's "56% of days" westerly, January to August's figure; September made it 60, the panel showed 60, and the test
went red. It now reads `share_pct` from `data/planes/airports.json`, as the panel does. The other typed shares (Kew's
56/15/29 in `tests/front-page.mjs`, `tests/planes-model.mjs`, `tests/panel-findings.mjs`) are held to their own FIXTURES and
do not move on a roll. On the next roll, grep `tests/` for `% of days'` and check each reads a fixture or the file.

## The weather cache lost the last day of every request (2026-11-18)

**Found by N65, not by the counter.** Heathrow's 2025 N65 year (branch `n65`) ran 350 days and said "failed 0", but 30 Sep
2025 found 1,284 flights and flew none: each one stopped "no-air", because September's `-air` weather file ended at 29 Sep
23:50 (697 rows; a 30-day month has 721). **The cause: IEM's end date is exclusive.** `fetch_metar.py` asked for
`day2` = the month's last day, so the LAST month of any request came back a day short, while a month in the middle of a
range came whole. That is why it looked random: September 2025 had been fetched alone (17 Nov); months inside a longer range came whole.
**Fixed on master and on n65 alike**: `request_end()` asks through the first of the month after (rows are filed by their
own month, so no file gains a day it should not hold); `tests/test_fetch_metar.py` checks the request itself, December
into January too, and is red on the old end.

**What it touched in the counter's cache** (`data/metar/<station>-<YYYY-MM>.csv`): 46 files a day short: December 2025,
September 2026 and October 2026 for all 15 UK stations, plus `EGLL-2026-07-air.csv`. All refetched (Bill's "run 1",
18 Nov), the old files copied first to `data/metar-set-aside-2026-11-18/`; every old row is in the new files, none
changed, no duplicates. October 2026 was ALSO partial for another reason: fetched on 24 Oct while the month ran and
never fetched again (2,654 rows added, 24 to 31 Oct); `finished()` refetches a running month only when someone runs the
fetcher again. **Before any roll, run the fetcher for the roll's months: it is what refreshes a partial month.**

**Live effect: one day.** The planes counts live since 17 Nov (January to September 2026) counted 30 Sep 2026 with that
day's reports missing. The counter did not fall back to the aircraft alone: `metar_qnh()` reads six hours either side of
the UTC day, so it held the evening before (and the morning after, where October was cached) and `_interp` drew a STRAIGHT
LINE across the day's pressure. One day of about 270 in each average, wrong only as far as that day's pressure moved.
**Owed: recount 30 Sep 2026 at the next planes roll** (Bill's call, 18 Nov: with the roll, not alone). **RECOUNTED
5 Dec** (`--force`, 36 s; the old day file kept in `data/adsb/recount-2026-09-30-before/`), ahead of the October roll:
every overflight cell IDENTICAL at both angles (the cone count does not read the field level), movements changed at 2 of
15 airports (East Midlands +2 take-offs, Teesside +1 landing and +3 take-offs), a few hundred steps re-credited
between an airport and "other". The averages pick it up at the October roll. 31 Dec 2025 had no
track release, and `-air` files are N65's alone (the counter never reads them).

**The lesson for every runner: a day that computes nothing is not a result.** The N65 runner counted a failure only when
the day's script exited non-zero, so 0 of 1,284 flown was written as a reading. A missing input must surface as a
failure, never as a zero.

## Gaps in the weather record, measured (audit M-11, 2026-11-20)

The counter's field level takes the day's SHAPE from METAR QNH and draws a straight line across any gap. The audit flagged
gaps over 6 h as unmeasured. Measured over every cached month: 115 gaps, nearly all the airport's own closure (no METAR is
issued then): Leeds Bradford overnight about 100 times, London City's weekend (21 h, 4 Oct 2025), Leeds Bradford's
Christmas (34.5 h), Teesside and Norwich overnight. For each, the nearest station reporting through the same hours
(61-113 km away) drew its own straight line over the same interval and its real readings were compared with it: at most
3.05 hPa (Teesside, 7 Dec 2025, 8 h), so 83 ft of field level, under 30 ft in most. That is inside `LOW_ABOVE_FT` (400)
and falls in hours with few or no movements; Luton's February storm, the case FieldLevel exists for, moved the field
300-570 ft. No change; the figures sit on `_interp`. A gap during opening hours, or a line straying much past 100 ft,
reopens it.

## A monitor that closed during its year (audit M-8, 2026-11-20)

Canterbury's AURN site closed on 4 November 2024, so its 2024 mean covers 1 January to 4 November. The API sent the right
period but worded it "2024-01-01 to 2024-11-04"; the site said "in 2024". Both now say "1 January to 4 November 2024"
(the site: "from 1 January to 4 November 2024"), `monitorPeriod()` in js/street_report.mjs and `air_period_words()` in
the Lambda. `backend/tests/test_air_nearby.py` runs the site's function in node on every monitor in the file and four made
to close mid-year, against the API's words for the period the API sends; red on the old rule.

**THE 2025 AIR YEAR IS A NEW MODEL, AND THE MONITORS SAID WHICH MODEL TO TRUST (2026-12-01).** DEFRA published its 2025 maps
on 9 October on GOV.UK ("Air quality compliance assessment 2025: modelled data and reports"), as zipped shapefiles, from a
new national model, CMAQ-Urban, that replaced PCM. uk-air's `mapno22025.csv` never appeared, and every freshness check
from 25 October read its 404 as "2025 not out yet": a check that asks one place answers a question that stopped
meaning anything once the publisher moved. Found on 1 December by searching for the year rather than the file. The raw
change looked alarming: NO2 in city centres down a quarter (Westminster's square 32.3 -> 23.1), rural mid-range squares
up 40%, PM2.5 up 10%. Two readings were possible, a real year or a different model, and a raw comparison cannot tell
them apart. The monitors could: AURN BACKGROUND sites only (a roadside site measures the street, not the 1 km square),
at least 75% capture, each model read at the monitor's own cell against that monitor in the SAME year. PCM 2024 vs
measured 2024 and CMAQ-Urban 2025 vs measured 2025: NO2 mean absolute error 2.12 vs 1.63 (75 and 74 sites), correlation
0.89 vs 0.92; PM2.5 0.81 vs 0.77, correlation 0.54 vs 0.70; London's 8 background sites, mean bias PCM +2.07 (Bloomsbury
30.7 against 22.5 measured), CMAQ-Urban -0.31. The city drop is the new model correcting PCM's London over-read; the
map's change at the monitors matched the measured change (NO2 +6% vs +5%). Two quiet traps on the way: the AURN metadata
keys sites by `site_id` and `location_type`, and a script that asked for `code`/`site_type` matched NOTHING and printed
nothing (an assertion that the filter matched something turned it into an error); and our 2024 PM2.5 file holds one cell
fewer than NO2's (a MISSING marker at easting -500), so the converter keeps each pollutant's OWN grid, exactly the cells
the loader read before. The scripts: `convert_defra_air_gis.py` (the conversion), `check_air_quality_vintage.py` (GOV.UK).

The converter reads downloads from the internet, so the 4 Dec audit (M-5) hardened it before the next year's run. Each
download is streamed to a `.part` file under a cap (5 MiB for the listing page, 400 MiB for a zip, 300 MiB for a DBF's
declared size; 2025's real files were an 89.5 MB zip and a 30.1 MB DBF), and nothing is kept if a cap is passed. A
redirect must land on GOV.UK's assets host, and the listing page on `https://www.gov.uk/api/content/`. A reading must be
`math.isfinite(v) and v > 0`: the old `values[k] <= 0` let `nan` and `inf` through, and `inf` passes
`build_borough_bands`' `v >= 0` and would have made a borough's mean infinite. A non-finite cell centre stops the build by
name. `tests/test_convert_defra_air_gis.py` (13 tests) is the script's first test file; its fixture's grid codes are
numbers because the script sorts them with `int()`.
