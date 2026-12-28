#!/usr/bin/env python3
"""Derive borough-level road-noise, air-quality and flood-risk bands.

WHY THIS EXISTS
---------------
The three map fill layers - road noise, flood risk, air quality - were curated
for London and New York and ABSENT for the other seven cities. Absent did not
render as absent: `renderDefraTiles()` falls back with `|| 'moderate'` and
`|| 'low'`, so every borough of Greater Manchester, the West Midlands,
Merseyside, both Yorkshires, Tyne and Wear and Bristol was painted a single
confident colour claiming a reading nobody had taken. Measured 2026-08-11: one
distinct fill colour across every borough of all seven, against three for London.

London's own values were no better sourced, only better disguised - a hand-
written `BOROUGH_ROAD_NOISE` literal with no script behind it, the same
editorial shape as the Ofsted bands that Progress 8 replaced.

So this derives ALL THREE for EVERY city from published sources, the way
build_progress8.py and build_hpi_prices.py already do for schools and prices.

WHAT IT MEASURES, AND WHERE THE THRESHOLDS COME FROM
----------------------------------------------------
Every band boundary is anchored on a published guideline. None is a tertile or
a percentile: a band that is defined relative to the other boroughs cannot say
"all of them are loud", which is the answer that would matter most.

  ROAD NOISE   DEFRA Strategic Noise Mapping Round 4, road Lden, England.
               Banded on the SHARE OF POSTCODES at or above the WHO 2018
               guideline for road traffic, 53 dB Lden:

                 high      >= 2/3 of postcodes over the WHO guideline
                 moderate  1/2 to 2/3
                 low       < 1/2

               NOT the borough median, which was tried first and measured on
               2026-08-11: medians across UK urban boroughs cluster in 50-60 dB,
               so a 53 dB cut split them near the mode and put 30 of London's 33
               boroughs in one band with `low` never occurring anywhere. That is
               a true number and a useless map - a near-uniform choropleth is the
               exact complaint that started this work.

               Population exposure above a threshold is also the statistic DEFRA
               and WHO themselves report, so this is the conventional measure
               rather than a convenient one. The boundaries are round fractions -
               a half, two-thirds - not percentiles of the cohort: a band defined
               against the other boroughs cannot return "all of them are loud",
               which is the answer that would matter most.

               MEASURED SPREAD across the 77 boroughs with coverage: 31.1% to
               95.6%, median 55.7%. So the middle band holds most boroughs and
               that is a property of the data rather than a flaw in the cut -
               most UK urban boroughs really are alike on road noise, with the
               genuinely quiet outer districts (Rushcliffe 31%, Broxtowe 32%,
               Harrow 39%) and the central-London extremes (Westminster 91%,
               City of London 96%) at the ends. A first attempt at 75%/50% put
               79% of boroughs in one band and is recorded here so it is not
               retried.

               The median is still recorded, as `roadNoiseLdenMedian`, because it
               is what the detail panel can state plainly.

  AIR QUALITY  DEFRA background pollution maps, 1 km grid, 2024 annual means.
               Each borough's mean NO2 and PM2.5 is expressed as a ratio to its
               WHO 2021 guideline (NO2 10, PM2.5 5 ug/m3) and the WORSE of the
               two decides the band - the limiting pollutant, not an average of
               unlike things:

                 excellent  <= 1.0x   meets the WHO guideline
                 good       <= 1.5x
                 moderate   <= 2.5x
                 poor        > 2.5x

  TRANSPORT    NaPTAN, the DfT national public transport access node register.
               Banded on the SHARE OF POSTCODES within 800 m of a rail, metro
               or tram access node - 800 m being the standard ten-minute-walk
               planning threshold:

                 excellent  >= 3/4 of postcodes within 800 m
                 good       >= 1/2
                 moderate   >= 1/4
                 poor       <  1/4

               RAIL/METRO/TRAM ONLY, NOT BUS, and that is the load-bearing
               choice. 416,539 of NaPTAN's 435,298 nodes are bus stops; include
               them and essentially every urban postcode is within 800 m of one,
               which measures nothing. This is accessibility to the HIGH-CAPACITY
               network and must be described as that. It is NOT PTAL, which is
               an all-modes, London-only calculation that cannot be reproduced
               for the other cities - using the PTAL name for this would be the
               same overclaim as calling an estimate a DEFRA sample.

               MEASURED SPREAD across all 81 boroughs: 9.5% (Coventry) to 100%,
               median 49.8%. The quarter boundaries are round fractions of
               addresses chosen for being sayable in words, not percentiles; on
               this cohort they happen to split it fairly evenly, which is a
               property of this cohort and not the definition.

  HEALTHCARE   NHS Organisation Data Service, active GP practices and branch
               surgeries. Banded on the SHARE OF POSTCODES within 500 m of one:

                 excellent  >= 3/4 of postcodes within 500 m
                 good       >= 1/2
                 moderate   <  1/2

               Only three bands because HEALTH_SCORE has three; there is no
               `poor` tier to assign.

               500 m rather than the 800 m used for transport, and the reason is
               measured rather than aesthetic: surgeries are dense enough that a
               1 km radius put 68 of 81 boroughs in `excellent` and none in
               `moderate`. Branch surgeries are included, because the question
               is whether a resident can reach a GP and a branch is a place you
               can attend.

  FLOOD RISK   Environment Agency Risk of Flooding from Rivers and Sea (NAFRA2),
               fetched by scripts/fetch_ea_flood_risk.py. Banded on the SHARE OF
               POSTCODES at Medium or High risk - that is the 1%-annual-chance
               threshold, the same cut that defines Flood Zone 3 in planning, so
               it is the conventional line rather than one invented here:

                 high    >= 10% of postcodes at Medium or High
                 medium  >=  2%
                 low     <   2%

               The app's flood scale has three levels, while the EA publishes
               four (High / Medium / Low / Very low). Collapsing on the planning
               threshold keeps the boundary meaningful; averaging the four into
               three would not.

WHY POSTCODE CENTROIDS RATHER THAN BOROUGH AREA
------------------------------------------------
An area-weighted median is dominated by whatever is empty. Outer boroughs are
mostly parks, reservoir and farmland, so an area median reports the quiet of
places nobody lives at. Sampling at NSPL postcode centroids weights toward where
addresses actually are, and it is the same idiom load_defra_raster.py uses to
populate the per-postcode table.

  pip install rasterio pyproj numpy
  python scripts/build_borough_bands.py                 # report, change nothing
  python scripts/build_borough_bands.py --check         # exit 1 on disagreement
  python scripts/build_borough_bands.py --write         # update borough-extra
"""

from __future__ import annotations

import argparse
import csv
import importlib.util
import json
import math
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

# A postcode is a point on the British National Grid, placed by ONS's own grid
# reference, never by re-projecting its lat/long (scripts/postcode_grid.py): every
# raster and register below is EPSG:27700, NaPTAN's stations included.
sys.path.insert(0, str(Path(__file__).resolve().parent))
import postcode_grid  # noqa: E402

REPO_ROOT = Path(__file__).resolve().parents[1]
DATA = REPO_ROOT / 'data'
NSPL_CSV = DATA / 'nspl.csv'
# The DEFRA PCM year read here AND printed in AQ_VINTAGE below. A mirror of
# load_defra_air_quality.PCM_YEAR: tests/test_script_mirrors.py fails if they
# differ, or if either file name or label names another year. Until 2026-10-01
# the file names here were literals the test did not read, so a roll could have
# relabelled every holder 2024 while this kept deriving the scores from 2022. 2025 (2026-12-01) is DEFRA's new
# CMAQ-Urban model, converted into the same file names by scripts/convert_defra_air_gis.py.
PCM_YEAR = 2025
NO2_CSV = DATA / f'defra_mapno2{PCM_YEAR}.csv'
PM25_CSV = DATA / f'defra_mappm25{PCM_YEAR}g.csv'
BOROUGH_EXTRA = DATA / 'borough-extra.json'
SCORE_APP = REPO_ROOT / 'backend' / 'lambdas' / 'score' / 'app.py'

# WHO guidelines. These are the anchors; changing one changes the meaning of
# every band below it, so they are named rather than inlined as bare numbers.
WHO_ROAD_LDEN_DB = 53.0  # WHO 2018 Environmental Noise Guidelines, road traffic
WHO_NO2_UGM3 = 10.0  # WHO 2021 global air quality guidelines, annual mean
WHO_PM25_UGM3 = 5.0  # WHO 2021 global air quality guidelines, annual mean
# Share of a borough's postcodes at or above the WHO road-traffic guideline.
ROAD_HIGH_SHARE = 200.0 / 3.0  # two-thirds
ROAD_MODERATE_SHARE = 50.0

# Share of a borough's postcodes at Medium or High flood risk (>= 1% annual
# chance), which is the Flood Zone 3 planning threshold.
FLOOD_HIGH_SHARE = 10.0
FLOOD_MEDIUM_SHARE = 2.0
# Codes written by fetch_ea_flood_risk.py, ordered by severity.
FLOOD_MEDIUM_OR_HIGH = (3, 4)
FLOOD_UNAVAILABLE = 255

ROAD_VINTAGE = 'DEFRA Strategic Noise Mapping Round 4 (published 2022), road Lden'
AQ_VINTAGE = f'DEFRA background pollution maps (CMAQ-Urban model), {PCM_YEAR} annual mean, 1 km grid'
FLOOD_VINTAGE = 'Environment Agency Risk of Flooding from Rivers and Sea (NAFRA2)'
TRANSPORT_VINTAGE = 'NaPTAN (DfT) rail, metro and tram access nodes'
HEALTH_VINTAGE = 'NHS Organisation Data Service, active GP practices and branch surgeries'

GP_JSON = DATA / 'nhs-gp-practices.json'
# 500 m, the standard walkable-neighbourhood distance, CHOSEN BY MEASUREMENT.
# GP surgeries are dense, so a generous radius stops discriminating: at 1 km,
# 68 of 81 boroughs came out `excellent` and NONE came out `moderate`, which is
# a true statement about GP density and a useless input to a score. Measured
# spread of the borough share across five radii:
#     300 m  8.9-58.5   400 m 17.5-79.6   500 m 24.0-91.5
#     600 m 30.8-97.5   800 m 42.8-100.0
# 500 m has the widest spread (67.5 points) and a median near the middle of the
# range, so the three bands each carry boroughs.
# 500 m, and the field it feeds is now called `healthcareWithin500mPct`.
#
# RENAMED 2026-09-11, closing audit I2, and the audit's own sizing of it was
# wrong. The finding recorded the key as "a public field, so a contract
# change" and deferred it on that basis for four days. Measured before doing
# it: the key lives in `data/borough-extra.json` ALONE. `/v1/score` does not
# emit it, `/v1/environment` does not, `score-demo/openapi.yaml` never names
# it, and `index.html` does not read it - it is in LAMBDA_FIELDS' sibling
# DERIVED_KEYS below and deliberately not in LAMBDA_FIELDS itself, because
# only the `healthcare` BAND is scored. The only readers outside this script
# were four `design/` prototypes, renamed in the same commit. No integrator
# contract existed to break, so there was no notice period to serve.
#
# The value was never wrong: the 86 published shares span 15.7-89.8, which
# matches a 500 m radius and is impossible at 1 km - this block's own
# measurement table records 1 km putting 68 of 81 boroughs in `excellent`.
# Widening the radius to match the old name was the third option and would
# have moved every published healthcare band to make a misnomer true.
GP_RADIUS_M = 500.0
HEALTH_EXCELLENT_SHARE = 75.0
HEALTH_GOOD_SHARE = 50.0

NAPTAN_CSV = DATA / 'naptan.csv'
# Rail station access areas and entrances, metro/underground entrances, tram and
# metro access points, and platforms. Deliberately excludes BCT (bus stop on
# street), which is 96% of the register.
NAPTAN_RAIL_TYPES = {'RLY', 'RSE', 'PLT', 'TMU', 'MET'}
WALK_RADIUS_M = 800.0
TRANSPORT_EXCELLENT_SHARE = 75.0
TRANSPORT_GOOD_SHARE = 50.0
TRANSPORT_MODERATE_SHARE = 25.0

# Wales is not in the England road-noise coverage; Natural Resources Wales
# publishes its own. A city here gets air quality (the DEFRA grid is UK-wide)
# and no road band, rather than a silently empty one.
NO_ROAD_COVERAGE = {'cardiff'}
# Same reason: RoFRS is an Environment Agency (England) product, and New York
# keeps its curated FEMA-derived bands.
NO_FLOOD_COVERAGE = {'cardiff', 'nyc'}


def load_lad_map():
    """LAD code -> (city, borough), imported from the score Lambda.

    NOT a copy. The Lambda is the single holder of this mapping and a second
    copy here would drift the moment a city is added - which is exactly the
    defect that took six cities off the map on 2026-08-10, two registries where
    one would do.
    """
    spec = importlib.util.spec_from_file_location('score_app_bands', SCORE_APP)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return dict(module.LAD_TO_BOROUGH)


def collect_postcodes(lad_map, limit=None, extra_postcodes=None):
    """One pass over NSPL: {city: {borough: [(easting, northing), ...]}}.

    Points are EPSG:27700 at ONS's grid reference (postcode_grid), since
    2026-10-11. They were (lat, lon), re-projected by each sampler, which put
    about one postcode in five in the neighbouring 10 m cell of the road and
    flood rasters, and 1-2 m off the NaPTAN stations, which carry native
    British grid references.

    `extra_postcodes` is a set of postcodes whose coordinates are also wanted -
    the GP surgeries. Collected in the SAME pass because the file is 806 MB and
    a second scan to geocode ten thousand postcodes would cost as much as the
    first.

    One pass, not one per city. The file is 806 MB and re-reading it per city
    would turn a two-minute job into a twenty-minute one for no benefit.
    """
    if not NSPL_CSV.exists():
        raise SystemExit(f'NSPL not found at {NSPL_CSV}')
    from pyproj import Transformer

    to_bng = Transformer.from_crs('EPSG:4326', 'EPSG:27700', always_xy=True)
    out = defaultdict(lambda: defaultdict(list))
    extra_coords = {}
    seen = retired = 0
    with NSPL_CSV.open(newline='', encoding='utf-8-sig') as fh:
        reader = csv.DictReader(fh)
        postcode_grid.require_grid_columns(reader.fieldnames, NSPL_CSV)
        cols = {c.lower(): c for c in (reader.fieldnames or [])}
        c_term = cols.get('doterm')
        if not c_term:
            # HARD FAIL, not a silent skip. Every band this script derives is a
            # SHARE over these points, so losing the filter silently re-weights
            # air quality, road noise, flood and transport for all 99 boroughs
            # at once - which is precisely what had been happening. A guard that
            # degrades quietly on a vintage roll would restore the defect on the
            # day nobody is looking for it.
            raise SystemExit(
                'NSPL has no doterm column, so terminated postcodes cannot be excluded. '
                'Every borough band is a share over these points; refusing to derive '
                'bands weighted by postcodes nobody lives at.'
            )
        # THE GEOGRAPHY COLUMNS CARRY A YEAR SUFFIX AND IT MOVES. February 2026
        # published `lad25cd`; August 2026 publishes `lad26cd`. Resolved by
        # prefix rather than pinned, the same way build_city_neighbourhoods.py
        # already does it, or this breaks again next February. Hard-fails like
        # `doterm` above: without it every row silently fails to match a
        # borough, which is worse than stopping.
        c_lad = cols.get('lad25cd') or next(
            (cols[c] for c in cols if re.fullmatch(r'lad\d\dcd', c)), None
        )
        if not c_lad:
            raise SystemExit(
                f'NSPL has no ladNNcd column; header starts '
                f'{list(cols)[:12]}. Every borough band is keyed on it.'
            )
        for idx, row in enumerate(reader):
            if limit and idx >= limit:
                break
            # F38. NSPL keeps TERMINATED postcodes, with real coordinates, and
            # they were being counted: 904,453 of them, 39.2% of the sampled
            # rows. A terminated postcode is a place addresses used to be, so
            # the bands were weighted toward demolished estates and redeveloped
            # industrial land. The (99.999, 0.0) guard below catches only the
            # UNLOCATABLE ones, which is why this looked handled and was not -
            # four sibling scripts already read this column.
            if (row.get(c_term) or '').strip():
                retired += 1
                continue
            if extra_postcodes:
                pc = (row.get('pcds') or '').replace(' ', '').upper()
                if pc in extra_postcodes:
                    xy = postcode_grid.grid_ref(row, to_bng)
                    if xy is not None:
                        extra_coords[pc] = xy
            entry = lad_map.get(row.get(c_lad, ''))
            if not entry:
                continue
            # None for a row NSPL cannot place: it parks those at (99.999, 0.0).
            xy = postcode_grid.grid_ref(row, to_bng)
            if xy is None:
                continue
            city, borough = entry
            out[city][borough].append(xy)
            seen += 1
    print(f'  {seen:,} live postcodes across {len(out)} cities ({retired:,} terminated, excluded)')
    # A SCAN THAT MATCHED NOTHING IS NOT A COUNTRY WITH NO POSTCODES.
    #
    # The guard below only fires when rows were KEPT, so `seen == 0` slipped
    # past it entirely - and that is what the August 2026 NSPL would have
    # produced: the geography columns gained a new year suffix (`lad25cd` ->
    # `lad26cd`) and this read the old name through a `.get(name, '')` that
    # returns '' rather than raising. Every row would have been skipped, an
    # empty map returned, and the only symptom a line reading '0 live
    # postcodes across 0 cities'.
    if not seen:
        raise SystemExit(
            f'FAIL: read {retired + seen:,} NSPL rows and matched NO postcode to any '
            f'borough via {c_lad!r}. That is a schema change or a wrong lad_map, '
            'not a country with no postcodes.'
        )
    if seen and not retired:
        # 39.2% of a full NSPL scan is terminated. Zero of them, having kept
        # anything, means the column stopped meaning what it means.
        raise SystemExit('FAIL: read NSPL and found no terminated postcodes - check the doterm column.')
    if extra_postcodes:
        print(f'  {len(extra_coords):,}/{len(extra_postcodes):,} GP postcodes geocoded')
    return out, extra_coords


def require_bng(crs, path):
    """Refuse a raster that is not British National Grid: points are ONS grid references."""
    if crs is None or crs.to_epsg() != 27700:
        raise SystemExit(f'{path}: CRS {crs}, not EPSG:27700. Postcodes are sampled at '
                         "ONS's British National Grid references; refusing to guess a re-projection.")


def sample_raster(tif_path, points):
    """Sample a GeoTIFF at (easting, northing) points on the British grid.

    Returns (mapped, surveyed, inside):
      mapped    values above the lowest mapped contour, for the MEDIAN. A 0 is
                not a decibel reading and averaging it in as silence would
                report a dB nobody measured.
      surveyed  how many points the raster gave ANY answer for, zeros included,
                for the SHARE. This is the half that was wrong.
      inside    how many points fell within the raster bounds at all.

    I3, fixed 2026-09-01. DEFRA road Lden publishes 0 for ground it SURVEYED and
    found below the lowest mapped band - roughly 40 dB. This function dropped
    those, and `roadNoiseAboveWhoPct` divided by what was left, so the share
    over WHO's 53 dB was computed among the noisier postcodes only and came out
    inflated by up to 5.5 points. Every dropped reading was a quiet one, so the
    error had a direction: it made boroughs look louder than DEFRA measured.
    London's Sutton moved 50.2 -> 49.7 on the fix, `moderate` -> `low`.

    Its sibling `sample_codes` twenty lines below already explains the identical
    trap for flood, where 0 means "not in any modelled risk polygon", and
    deliberately keeps it - mirrored code, one of them corrected, which this
    repo has now paid for four times.
    """
    import numpy as np
    import rasterio

    with rasterio.open(tif_path) as ds:
        band = ds.read(1).astype('float64')
        transform = ds.transform
        nodata = ds.nodata
        require_bng(ds.crs, tif_path)
        height, width = band.shape

    xs = np.array([p[0] for p in points], dtype='float64')
    ys = np.array([p[1] for p in points], dtype='float64')
    inv = ~transform
    cols, rows = inv * (xs, ys)
    cols = np.floor(cols).astype(int)
    rows = np.floor(rows).astype(int)
    inside = (rows >= 0) & (rows < height) & (cols >= 0) & (cols < width)
    vals = np.full(len(points), np.nan)
    vals[inside] = band[rows[inside], cols[inside]]
    surveyed = np.isfinite(vals) & (np.abs(vals) < 1e30)
    if nodata is not None:
        surveyed &= vals != nodata
    mapped = surveyed & (vals > 0)
    return vals[mapped], int(surveyed.sum()), int(inside.sum())


def sample_codes(tif_path, points):
    """Sample a classified GeoTIFF at (easting, northing) points. Returns raw codes.

    Deliberately NOT sample_raster(): that drops values of 0, because for the
    Lden rasters 0 means 'below the lowest mapped band'. For flood, 0 is a real
    class - not in any modelled risk polygon - and dropping it would compute the
    share of at-risk postcodes among the at-risk postcodes, which is 100% by
    construction.
    """
    import numpy as np
    import rasterio

    with rasterio.open(tif_path) as ds:
        band = ds.read(1)
        transform = ds.transform
        require_bng(ds.crs, tif_path)
        height, width = band.shape

    xs = np.array([p[0] for p in points], dtype='float64')
    ys = np.array([p[1] for p in points], dtype='float64')
    cols, rows = ~transform * (xs, ys)
    cols = np.floor(cols).astype(int)
    rows = np.floor(rows).astype(int)
    inside = (rows >= 0) & (rows < height) & (cols >= 0) & (cols < width)
    codes = np.full(len(points), FLOOD_UNAVAILABLE, dtype='uint8')
    codes[inside] = band[rows[inside], cols[inside]]
    return codes, int(inside.sum())


def load_aq_grid():
    """DEFRA 1 km background grids as {(easting_km, northing_km): value}.

    The published CSVs are British National Grid cell centres at 1 km spacing,
    so flooring a coordinate to the kilometre finds its cell without a spatial
    index.
    """
    grids = {}
    for name, path in (('no2', NO2_CSV), ('pm25', PM25_CSV)):
        if not path.exists():
            raise SystemExit(f'missing {path}')
        cells = {}
        with path.open(newline='', encoding='utf-8-sig') as fh:
            reader = csv.reader(fh)
            header_seen = False
            for row in reader:
                if len(row) < 4:
                    continue
                try:
                    x, y, v = float(row[1]), float(row[2]), float(row[3])
                except ValueError:
                    header_seen = True
                    continue
                cells[(int(x // 1000), int(y // 1000))] = v
        print(f'  {name}: {len(cells):,} cells{"" if header_seen else " (no header row seen)"}')
        grids[name] = cells
    return grids


def sample_aq(grids, points):
    """Mean NO2 and PM2.5 over a borough's postcode centroids (British grid points)."""
    sums = {'no2': 0.0, 'pm25': 0.0}
    counts = {'no2': 0, 'pm25': 0, 'either': 0}
    for e, n in points:
        key = (int(e // 1000), int(n // 1000))
        hit = False
        for k in ('no2', 'pm25'):
            v = grids[k].get(key)
            if v is not None and v >= 0:
                sums[k] += v
                counts[k] += 1
                hit = True
        # Postcodes with a DEFRA background cell for at least one pollutant:
        # the denominator behind airQualityCoverage (audit M24 - road and
        # flood reported theirs, air quality did not).
        counts['either'] += hit
    return {
        k: (sums[k] / counts[k] if counts[k] else None) for k in ('no2', 'pm25')
    }, counts


def load_gp_postcodes():
    """{normalised postcode: None} for every active GP practice / branch."""
    if not GP_JSON.exists():
        raise SystemExit(
            f'{GP_JSON} not found. Build it with:\n'
            '  python scripts/fetch_nhs_gp_practices.py'
        )
    with GP_JSON.open(encoding='utf-8') as fh:
        doc = json.load(fh)
    out = {p['postcode'].replace(' ', '').upper() for p in doc['practices'].values()}
    print(f'  {len(out):,} distinct GP postcodes ({doc["count"]:,} practices)')
    # Same reasoning as the NaPTAN guard: an empty set is a failed read, and it
    # would publish 'moderate' healthcare for every borough rather than nothing.
    if not out:
        raise SystemExit(
            f'{GP_JSON} parsed but yielded ZERO GP postcodes. '
            'Refusing to continue: an empty index publishes a healthcare band '
            'for every borough that no data supports.'
        )
    return out


def health_band(share):
    """Three bands, because HEALTH_SCORE has three. There is no `poor` tier."""
    if share is None:
        return None
    if share >= HEALTH_EXCELLENT_SHARE:
        return 'excellent'
    if share >= HEALTH_GOOD_SHARE:
        return 'good'
    return 'moderate'


def load_naptan_grid():
    """Rail/metro/tram nodes indexed into 1 km British National Grid cells.

    A grid, not a spatial library: the search radius is 800 m, so a 3x3 block of
    1 km cells always contains every candidate and the whole lookup stays in the
    standard library.
    """
    if not NAPTAN_CSV.exists():
        raise SystemExit(
            f'NaPTAN not found at {NAPTAN_CSV}. Fetch with:\n'
            '  curl -o data/naptan.csv '
            '"https://naptan.api.dft.gov.uk/v1/access-nodes?dataFormat=csv"'
        )
    grid = defaultdict(list)
    kept = 0
    inactive = 0
    with NAPTAN_CSV.open(newline='', encoding='utf-8-sig', errors='replace') as fh:
        reader = csv.DictReader(fh)
        # RETIRED NODES ARE EXCLUDED (2026-09-07, audit I1).
        #
        # NaPTAN keeps decommissioned stops with real names and real
        # coordinates, marked `Status: inactive` - 806 of the 11,163
        # rail/metro/tram rows. `build_city_stations.py` learned to drop them on
        # 2026-09-01, when the station LIST a user reads was cleaned up. This
        # reader, twenty lines away in a different file and reading the same
        # CSV, did not - and it is the half that writes a SCORED field:
        # `transport` is 0.25 of liveability and lives in BOTH score holders.
        #
        # The fix reached the surface with the visible symptom and missed the
        # one with the blast radius. Measured effect of excluding them: the
        # share moves by at most 1.02pp, 12 boroughs shift, and one band changes
        # - City of Nottingham `good` -> `moderate`.
        #
        # HARD-FAIL ON AN ABSENT COLUMN, never `row.get('Status')` falling
        # through, and hard-fail again on a scan that kept nodes and found no
        # inactive ones. Both spellings of a silent fall-through look exactly
        # like a clean run - the same two-directional guard the stations builder
        # and the terminated-postcode reader carry.
        if 'Status' not in (reader.fieldnames or []):
            raise SystemExit(
                f'{NAPTAN_CSV} has no Status column - it was renamed or this is '
                'not a NaPTAN access-node export. Refusing to continue: without '
                'it, retired stations count as current service in a scored '
                'field. Columns seen: '
                f'{sorted(reader.fieldnames or [])[:12]}'
            )
        for row in reader:
            if row.get('StopType') not in NAPTAN_RAIL_TYPES:
                continue
            if (row.get('Status') or '').strip().lower() != 'active':
                inactive += 1
                continue
            try:
                e, n = float(row['Easting']), float(row['Northing'])
            except (KeyError, ValueError):
                continue
            grid[(int(e // 1000), int(n // 1000))].append((e, n))
            kept += 1
    print(f'  {kept:,} ACTIVE rail/metro/tram access nodes indexed '
          f'({inactive:,} retired excluded)')
    if kept and not inactive:
        raise SystemExit(
            f'{NAPTAN_CSV} yielded {kept:,} nodes and ZERO inactive ones. '
            'NaPTAN publishes retired stops in every edition, so finding none '
            'means the Status values changed spelling and the filter above is '
            'now passing everything. That is the defect this guard exists to '
            'catch, wearing the shape of a clean run.'
        )
    # ZERO ROWS IS A FAILED READ, not a country with no stations. The
    # file-exists check above passes for a NaPTAN export whose StopType or
    # Easting column has been renamed upstream - it opens, it parses, it yields
    # nothing - and every borough then publishes 'poor' transport into both
    # score holders. Fail here rather than downstream.
    if kept == 0:
        raise SystemExit(
            f'{NAPTAN_CSV} parsed but yielded ZERO rail/metro/tram nodes. '
            'The file exists and is readable, so this is a schema change, not a '
            'missing download - check the StopType and Easting/Northing column '
            'names. Refusing to continue: an empty index would publish '
            "'poor' transport for every borough, into both holders."
        )
    return grid


def transport_share(grid, points):
    """Share of points within WALK_RADIUS_M of any indexed node."""
    return points_within(grid, points, WALK_RADIUS_M)


def points_within(grid, points, radius_m):
    """Share of (easting, northing) points within radius_m of anything in a 1 km-cell grid."""
    xs = [p[0] for p in points]
    ys = [p[1] for p in points]
    r2 = radius_m * radius_m
    near = 0
    for x, y in zip(xs, ys, strict=True):
        cx, cy = int(x // 1000), int(y // 1000)
        hit = False
        for dx in (-1, 0, 1):
            for dy in (-1, 0, 1):
                for sx, sy in grid.get((cx + dx, cy + dy), ()):
                    if (sx - x) ** 2 + (sy - y) ** 2 <= r2:
                        hit = True
                        break
                if hit:
                    break
            if hit:
                break
        near += hit
    # AN EMPTY INDEX IS NOT A ZERO SHARE.
    #
    # `grid` empty means the register could not be read - a renamed column in
    # NaPTAN, an empty GP export - not that every postcode is far from a
    # station. Returning 0.0 for that made transport_band() answer 'poor' and
    # health_band() answer 'moderate' for EVERY borough, and `transport` is
    # 0.25 of liveability. Worse, --write-lambda copies the same value into the
    # score Lambda, so both holders agreed and test_borough_data_parity stayed
    # green while both were wrong.
    #
    # The file-exists guards above cannot see this: a renamed column opens and
    # parses perfectly and yields nothing.
    if not grid:
        return None
    return 100.0 * near / len(points) if points else None


def transport_band(share):
    if share is None:
        return None
    if share >= TRANSPORT_EXCELLENT_SHARE:
        return 'excellent'
    if share >= TRANSPORT_GOOD_SHARE:
        return 'good'
    if share >= TRANSPORT_MODERATE_SHARE:
        return 'moderate'
    return 'poor'


def flood_band(medium_or_high_pct):
    """Band from the share of postcodes at or above the 1% annual chance line."""
    if medium_or_high_pct is None:
        return None
    if medium_or_high_pct >= FLOOD_HIGH_SHARE:
        return 'high'
    if medium_or_high_pct >= FLOOD_MEDIUM_SHARE:
        return 'medium'
    return 'low'


def road_band(exposed_pct):
    """Band from the share of postcodes at or above the WHO guideline."""
    if exposed_pct is None:
        return None
    if exposed_pct >= ROAD_HIGH_SHARE:
        return 'high'
    if exposed_pct >= ROAD_MODERATE_SHARE:
        return 'moderate'
    return 'low'


def aq_band(no2, pm25):
    if no2 is None and pm25 is None:
        return None, None
    ratios = []
    if no2 is not None:
        ratios.append(no2 / WHO_NO2_UGM3)
    if pm25 is not None:
        ratios.append(pm25 / WHO_PM25_UGM3)
    worst = max(ratios)
    if worst <= 1.0:
        return 'excellent', worst
    if worst <= 1.5:
        return 'good', worst
    if worst <= 2.5:
        return 'moderate', worst
    return 'poor', worst


def printed_share(share, band, places=1):
    """The share as published: rounded, but never across a band cut it has not reached.

    The map's band comes from the unrounded share, while the front page's Find areas filters on the published figure.
    On the November 2026 NSPL roll Dudley's road share, just under 50, printed as 50.0: the map called it low and Find
    left it out as busy (tests/test_fit_conditions_mirror.py). The band is right, so the figure gives a second decimal
    instead. Only rounding UP can cross a cut (25, 50, two-thirds, 75; flood 2 and 10), so the second decimal rounds down.
    """
    shown = round(share, places)
    return shown if band(shown) == band(share) else math.floor(share * 100) / 100


def derive(limit=None):
    """Compute {city: {borough: {...}}} from the published sources."""
    print('loading the borough mapping from the score Lambda...')
    lad_map = load_lad_map()
    print(f'  {len(lad_map)} LAD codes')

    print('loading NHS GP register...')
    gp_postcodes = load_gp_postcodes()

    print('scanning NSPL...')
    by_city, gp_coords = collect_postcodes(lad_map, limit=limit, extra_postcodes=gp_postcodes)

    # Same 1 km-cell grid trick as NaPTAN, over the geocoded surgeries (already
    # British grid points, from their postcodes' ONS grid references).
    gp_grid = defaultdict(list)
    for e, n in gp_coords.values():
        gp_grid[(int(e // 1000), int(n // 1000))].append((e, n))

    print('loading DEFRA air-quality grids...')
    grids = load_aq_grid()

    print('loading NaPTAN...')
    naptan = load_naptan_grid()

    import numpy as np

    results = {}
    for city in sorted(by_city):
        tif = DATA / f'defra_road_lden_{city}.tif'
        have_road = tif.exists() and city not in NO_ROAD_COVERAGE
        flood_tif = DATA / f'ea_flood_risk_{city}.tif'
        have_flood = flood_tif.exists() and city not in NO_FLOOD_COVERAGE
        city_out = {}
        for borough, points in sorted(by_city[city].items()):
            rec = {'postcodes': len(points)}

            if have_road:
                vals, surveyed, _inside = sample_raster(tif, points)
                if surveyed:
                    # DENOMINATOR IS `surveyed`, NOT `vals.size`. A postcode
                    # DEFRA surveyed and found below 40 dB is a postcode below
                    # the WHO guideline, and it belongs in the share exactly as
                    # much as a loud one. See sample_raster's docstring.
                    exposed = 100.0 * float((vals >= WHO_ROAD_LDEN_DB).sum()) / surveyed
                    rec['roadNoiseAboveWhoPct'] = printed_share(exposed, road_band)
                    rec['roadNoise'] = road_band(exposed)
                    rec['roadNoiseCoverage'] = round(100 * surveyed / len(points), 1)
                    rec['roadNoiseVintage'] = ROAD_VINTAGE
                    # The MEDIAN stays over mapped readings only: 0 means
                    # "below the lowest contour", not "0 dB", so it cannot enter
                    # a decibel statistic. Display-only since v4.0 - the SHARE
                    # above is what scores.
                    if vals.size:
                        rec['roadNoiseLdenMedian'] = round(float(np.median(vals)), 1)

            if have_flood:
                codes, _inside = sample_codes(flood_tif, points)
                known = codes[codes != FLOOD_UNAVAILABLE]
                if known.size:
                    at_risk = int(np.isin(known, FLOOD_MEDIUM_OR_HIGH).sum())
                    pct = 100.0 * at_risk / known.size
                    rec['floodMediumOrHighPct'] = printed_share(pct, flood_band, places=2)
                    rec['flood'] = flood_band(pct)
                    rec['floodCoverage'] = round(100 * known.size / len(points), 1)
                    rec['floodVintage'] = FLOOD_VINTAGE

            gp_share = points_within(gp_grid, points, GP_RADIUS_M)
            if gp_share is not None:
                rec['healthcareWithin500mPct'] = printed_share(gp_share, health_band)
                rec['healthcare'] = health_band(gp_share)
                rec['healthcareVintage'] = HEALTH_VINTAGE

            share = transport_share(naptan, points)
            if share is not None:
                rec['transportWithin800mPct'] = printed_share(share, transport_band)
                rec['transport'] = transport_band(share)
                rec['transportVintage'] = TRANSPORT_VINTAGE

            aq, counts = sample_aq(grids, points)
            band, worst = aq_band(aq['no2'], aq['pm25'])
            if band:
                if aq['no2'] is not None:
                    rec['no2AnnualMeanUgm3'] = round(aq['no2'], 1)
                if aq['pm25'] is not None:
                    rec['pm25AnnualMeanUgm3'] = round(aq['pm25'], 1)
                rec['airQuality'] = band
                rec['airQualityWhoRatio'] = round(worst, 2)
                rec['airQualityCoverage'] = round(100 * counts['either'] / len(points), 1)
                rec['airQualityVintage'] = AQ_VINTAGE
            city_out[borough] = rec
        results[city] = city_out
    return results


def report(results):
    for city in sorted(results):
        print(f'\n{city}')
        for borough, r in sorted(results[city].items()):
            road = (
                f"{r['roadNoise']:8s} {r['roadNoiseAboveWhoPct']:5.1f}% over WHO "
                f"(med {r['roadNoiseLdenMedian']:4.1f} dB)"
                if 'roadNoise' in r
                else 'NO ROAD DATA                    '
            )
            aq = (
                f"{r['airQuality']:9s} NO2 {r['no2AnnualMeanUgm3']:4.1f} "
                f"PM2.5 {r['pm25AnnualMeanUgm3']:4.1f} ({r['airQualityWhoRatio']:.2f}x WHO)"
                if 'airQuality' in r
                else 'NO AQ DATA'
            )
            fl = (
                f"flood {r['flood']:6s} {r['floodMediumOrHighPct']:5.2f}% >=1%/yr"
                if 'flood' in r
                else 'flood NO DATA           '
            )
            tr_ = (
                f"tr {r['transport']:9s} {r['transportWithin800mPct']:5.1f}% <800m"
                if 'transport' in r
                else 'tr NO DATA            '
            )
            hc = (
                f"hc {r['healthcare']:9s} {r['healthcareWithin500mPct']:5.1f}% <500m"
                if 'healthcare' in r
                else 'hc NO DATA           '
            )
            print(f'  {borough:28s} {r["postcodes"]:6,d} pc  {road}  {aq}  {fl}  {tr_}  {hc}')


DERIVED_KEYS = (
    'roadNoise',
    'roadNoiseLdenMedian',
    'roadNoiseAboveWhoPct',
    'roadNoiseCoverage',
    'roadNoiseVintage',
    'no2AnnualMeanUgm3',
    'pm25AnnualMeanUgm3',
    'airQuality',
    'airQualityWhoRatio',
    'airQualityCoverage',
    'airQualityVintage',
    'transport',
    'transportWithin800mPct',
    'transportVintage',
    'healthcare',
    'healthcareWithin500mPct',
    'healthcareVintage',
    'flood',
    'floodMediumOrHighPct',
    'floodCoverage',
    'floodVintage',
)

# Keys the holder legitimately carries that THIS script does not derive.
# DECLARED, NOT DISCOVERED - the same shape as BACKEND_ONLY_CITIES, and for
# the same reason: a set computed from whatever happens to be in the file
# agrees with the file by construction and can never disagree with it.
#
# WHY THIS EXISTS (2026-09-11, renaming healthcareWithin1kmPct). `--write`
# only ever assigns keys that are IN DERIVED_KEYS, and `--check`'s comparison
# loop only ever iterates DERIVED_KEYS - so a key that LEAVES that tuple stops
# being written and stops being compared on the same edit, and the value it
# last wrote sits in the published holder forever with nothing looking at it.
# The rename would have shipped `healthcareWithin500mPct` alongside a frozen
# `healthcareWithin1kmPct` on all 86 boroughs, and ROADMAP's own "if it goes
# wrong" note claimed this check would catch that. It could not: `holder_only`
# counts keys the DERIVATION failed to produce, which is a different question.
#
# `data/borough-extra.json` is served from CloudFront, so an orphan here is a
# number the product publishes and no longer computes - the thing this file's
# other gates exist to prevent.
FOREIGN_KEYS = frozenset(
    {
        # refresh_crime_from_ons.py (ONS Table C4)
        'crimeRate',
        'crimeVintage',
        'crimeTop',
        # build_progress8.py (DfE KS4)
        'p8',
        'schoolsVintage',
        # Curated London/NYC editorial, hand-written, no script behind them. `schoolNote` is NOT here: the 38 were
        # deleted on Bill's word, 2026-11-20 ("Best state schools in London" and the like, claims no gate held), so
        # --check now refuses one coming back as an unknown key (tests/test_borough_card.py too). Nor are `floodNote`,
        # `aqNote`, `healthcareNote` and `transportNote`: 152 deleted on Bill's yes, 2026-11-25. No page or the API read
        # them any more, yet the file served them, and four London flood notes said "High" or "Significant" where the
        # EA's own share of postcodes at medium or high risk was 0.0 to 1.2% (Hammersmith and Fulham: "High", 0.0%).
        'crime',
        'schools',
    }
)


def apply_to_extra(results, write):
    """Compare or write the derived values into data/borough-extra.json.

    Returns the number of differences. `--check` uses that as its exit code so
    a drifted holder fails preflight the way prices and Progress 8 already do.
    """
    with BOROUGH_EXTRA.open(encoding='utf-8') as fh:
        extra = json.load(fh)

    diffs = []
    skipped_cities = []
    # PER-FIELD COMPARISON COUNTS (2026-08-31).
    #
    # `if new is None: continue` below means a field the DERIVATION could not
    # produce is skipped silently, so missing data was indistinguishable from
    # agreement. `data/` is gitignored, so an absent raster is the normal state
    # on any machine but the one that fetched it - and it is the state a new
    # city is in. Proven: with the road rasters absent this printed
    # "borough-extra.json agrees with DEFRA on every derived field" and exited
    # 0; so did an EMPTY derivation.
    #
    # This is the only gate that crosses a source boundary for road noise (0.35
    # of `environment`), air quality (0.45), transport (0.25 of `live`) and
    # healthcare (0.10). Nothing in tests/ or backend/tests/ reads NaPTAN, the
    # NHS register or the DEFRA grids at all.
    compared = Counter()
    holder_only = Counter()
    # SIZE THE MOVEMENT IN THE TABLE, NOT THE TRUNCATED LIST (2026-09-10).
    # The disagreement list below is capped at 40 and the August 2026 NSPL roll
    # produced 241, so "how big is this" had to be answered from `git diff`
    # after a write. The per-field table is the place: how many boroughs moved
    # and the largest single move, so a currency roll (tenths, one band) reads
    # differently from a broken raster (whole points, everywhere) before
    # anything is written.
    moved = Counter()
    largest = defaultdict(lambda: (0.0, ''))
    for city, boroughs in results.items():
        if city not in extra:
            # Cardiff and Nottingham are BACKEND_ONLY_CITIES: scored by the API,
            # deliberately not on the site, so they have no borough-extra entry.
            # Noted, NOT counted as a disagreement - a gate that fails on a
            # deliberate product decision is a gate that gets switched off.
            skipped_cities.append(city)
            continue
        for borough, rec in boroughs.items():
            target = extra[city].get(borough)
            if target is None:
                # Fall back to the SAME containment rule the frontend's
                # getExtraData() uses, so a key the site will successfully look
                # up is the key we write to. London's holder calls Barking and
                # Dagenham 'Barking'; writing an exact-match-only key would put
                # the borough's data somewhere the map never reads.
                #
                # EXACT MATCH FIRST, THEN SUBSTRING (2026-09-07 audit, I16).
                # This was a SINGLE pass that returned on the first substring
                # hit, which is the version `getExtraData()` was corrected away
                # from on 2026-08-12 - because 'north west leicestershire'
                # contains 'leicester', and `Leicester` is key #1 in that
                # block, so North West Leicestershire was served Leicester's
                # record: crime 110.0 against its true 59.2, and a Progress 8
                # badge for a district that publishes none.
                #
                # The comment above claimed this WAS the same rule as the
                # frontend's. It stopped being so the day the frontend was
                # fixed, and this half is the one that WRITES - so where the
                # site rendered a wrong value, this would persist one into
                # borough-extra.json under the wrong borough's name, and
                # report the diff under that name too.
                #
                # Latent rather than live only because every borough currently
                # has an exact key; it fires the moment one is missing, which
                # is what a rename or a new city build produces.
                lower = borough.lower()
                for key in extra[city]:
                    if lower == key.lower():
                        target = extra[city][key]
                        break
                else:
                    for key in extra[city]:
                        k = key.lower()
                        if lower in k or k in lower:
                            target = extra[city][key]
                            break
            if target is None:
                diffs.append(f'{city}.{borough}: not in borough-extra.json')
                continue
            for key in DERIVED_KEYS:
                new = rec.get(key)
                old = target.get(key)
                if new is None:
                    # Recorded, not silently dropped. A field the holder
                    # PUBLISHES that the source no longer produces is the
                    # interesting case - it means we are serving a number
                    # nothing can currently reproduce.
                    if old is not None:
                        holder_only[key] += 1
                    continue
                compared[key] += 1
                if old != new:
                    diffs.append(f'{city}.{borough}.{key}: {old!r} -> {new!r}')
                    moved[key] += 1
                    if isinstance(old, (int, float)) and isinstance(new, (int, float)):
                        delta = abs(new - old)
                        if delta > largest[key][0]:
                            largest[key] = (delta, f'{city}.{borough} {old!r} -> {new!r}')
                    else:
                        # A band or a vintage string: there is no distance, and
                        # a flip is the thing to name - it is what the map paints.
                        largest[key] = (float('inf'), f'{city}.{borough} {old!r} -> {new!r}')
                    if write:
                        target[key] = new

    if skipped_cities:
        print()
        print(f'not on the site, skipped: {", ".join(sorted(skipped_cities))}')

    # SAY WHAT WAS COMPARED, ALWAYS. A run that compared everything and a run
    # whose loop never executed used to print the same sentence.
    print()
    print(f'{"field":<26} {"compared":>8}  {"holder-only":>11}  {"moved":>5}  largest move')
    for key in DERIVED_KEYS:
        flag = '' if compared[key] else '   <- NOTHING COMPARED'
        delta, where = largest[key]
        big = ''
        if where:
            big = f'{"band/text" if delta == float("inf") else f"{delta:.2f}"}  {where}'
        print(
            f'{key:<26} {compared[key]:>8}  {holder_only[key]:>11}  '
            f'{moved[key]:>5}  {big}{flag}'
        )

    # ORPHANED KEYS: published, no longer computed (2026-09-11).
    #
    # Runs in BOTH modes and is deliberately NOT auto-deleted by `--write`.
    # Removing a field from a deployed asset is a product decision - the same
    # reasoning that keeps `holder_only` a report rather than a cleanup - so
    # this names the key and the borough count and makes a human choose.
    orphans = Counter()
    known = frozenset(DERIVED_KEYS) | FOREIGN_KEYS
    for boroughs in extra.values():
        for rec in boroughs.values():
            for key in rec:
                if key not in known:
                    orphans[key] += 1
    for key, n in sorted(orphans.items()):
        diffs.append(
            f'ORPHANED KEY {key!r} on {n} borough(s): borough-extra.json '
            'publishes it and no script derives it. Either add it to '
            'DERIVED_KEYS (this script should write it), add it to '
            'FOREIGN_KEYS (another script owns it), or delete it from the '
            'holder. A renamed key leaves its old self here.'
        )

    if not write:
        # PER-FIELD FLOOR, not a global one. A global `compared > 0` is
        # satisfied by air quality alone while every road field is absent -
        # the same shape this repo has now closed in five other gates.
        empty = [k for k in DERIVED_KEYS if not compared[k]]
        if empty:
            diffs.append(
                'COMPARED NOTHING for '
                + ', '.join(empty)
                + ' - the source produced no value for these anywhere, so agreement '
                'was never tested. Fetch the rasters, or this is not a pass.'
            )

    if write and diffs:
        with BOROUGH_EXTRA.open('w', encoding='utf-8', newline='\n') as fh:
            json.dump(extra, fh, indent=2, ensure_ascii=False)
            fh.write('\n')
        print(f'wrote {BOROUGH_EXTRA} ({len(diffs)} field(s) updated)')
    return diffs


LAMBDA_FIELDS = (
    'transport',
    'healthcare',
    # Added for methodology v3.9, 2026-08-26, when air quality and flood stopped
    # being display-only. These are the CONTINUOUS fields, not the three-band
    # summaries beside them: the bands exist to colour a map and are far too
    # coarse to score (68.1% of `airQuality` is 'moderate', 63.7% of `flood` is
    # 'low'), while the ratios discriminate across 60 and 69 distinct values.
    # The bands stay in borough-extra.json alone, because they are still only
    # drawn.
    'airQualityWhoRatio',
    'floodMediumOrHighPct',
    # Added for methodology v4.0, 2026-08-29, when road noise stopped being the
    # last display-only input. The SHARE over WHO's 53 dB Lden guideline, not
    # the median dB beside it: the median carries 41 distinct values across 73
    # boroughs against the share's 69, over an interquartile range of 1.7 dB.
    # roadNoise, roadNoiseLdenMedian and roadNoiseCoverage stay in
    # borough-extra.json alone - the band colours a map and the other two are
    # reported by /v1/environment, none of them scores.
    'roadNoiseAboveWhoPct',
)

# The two holders disagree on ONE borough's name: borough-extra.json keys it
# `Barking`, the Lambda keys it `Barking and Dagenham`, which is the borough's
# actual name.
#
# WITHOUT THIS, write_lambda SILENTLY SKIPS IT. It searches the Lambda source
# for "'Barking': {", finds nothing, prints one line among many and moves on -
# so Barking and Dagenham would be the single London borough with no
# airQualityWhoRatio, and get_env_score() would return None for it while its 32
# neighbours scored. Found on the first --sync-lambda dry run, 2026-08-26.
#
# DUPLICATED FROM tests/test_borough_data_parity.py ON PURPOSE, and guarded
# rather than extracted. No test in this repo imports from scripts/ and no
# script imports from tests/, so extracting means inventing a shared module for
# one entry. The precedent is _US_AIRPORT_CODES in the score Lambda, duplicated
# the same day for the same reason with a drift-guard test beside it:
# test_name_aliases_match_the_builder() fails if these two ever diverge. Do not
# add an entry here without adding it there.
#
# Declared, never fuzzy-matched - a fuzzy match would also pair a genuinely
# missing borough with a similar one and report success.
NAME_ALIASES = {'Barking': 'Barking and Dagenham'}


def write_lambda(results, write, fields=LAMBDA_FIELDS):
    """Put the derived SCORING fields into the score Lambda's borough dicts.

    `fields` is LAMBDA_FIELDS for this builder; refresh_crime_from_ons.py --write-lambda passes ('crimeRate',)
    (2026-10-23), so the crime roll writes the Lambda's copy with this same city-scoped writer, not by hand.

    WHY THIS EXISTS AND WHY ROAD NOISE STILL DOES NOT. Anything the Lambda
    SCORES has to live in both holders, because the Lambda scores from its own
    CITIES dict and the site scores from borough-extra.json - leaving a scored
    input in one holder puts the site and the API on different numbers, which is
    the divergence class this repo has shipped three times.

    Until 2026-08-26 that meant `transport` and `healthcare` alone, and this
    docstring said road noise, air quality and flood were "display-only, so
    borough-extra.json is their single holder". Methodology v3.9 makes air
    quality and flood SCORED, via the `environment` component, so two of those
    three moved and the sentence had to move with them. **Road noise remains
    display-only** and remains single-holder; it is scheduled for v4.0 as part
    of the `quiet` noise composite, and this line is the thing to change then.

    tests/test_borough_data_parity.py compares the two holders and is the guard
    that this stayed honest; validate_borough_vocabulary() at Lambda import is
    the guard that the categorical values are legal.

    Handles both source shapes: London's multi-line borough dicts and the newer
    cities' single-line ones, and both value shapes: categorical bands written
    as quoted strings, and the v3.9 ratios written as bare numbers. Writing a
    float as a quoted string is the obvious way to get this wrong - the Lambda
    would import fine and every comparison against it would be a string compare.
    """
    import re

    def block_extent(text, opening_index):
        """(start, end) of a brace-delimited literal, by matching depth."""
        depth = 0
        for i in range(opening_index, len(text)):
            if text[i] == '{':
                depth += 1
            elif text[i] == '}':
                depth -= 1
                if depth == 0:
                    return opening_index, i
        raise SystemExit('unbalanced braces in the Lambda source')

    src = SCORE_APP.read_text(encoding='utf-8')
    changed = 0
    for city, boroughs in results.items():
        # SCOPE THE SEARCH TO THIS CITY'S OWN DICT. A global search for
        # "'Hillingdon': {" finds LONDON_PREVIOUS_PT at line 183 long before
        # LONDON_BOROUGHS at line 782, and writes the scoring field into the
        # previous-vintage price table that ?compare=previous reads. Measured:
        # it silently patched 81 lines of the wrong dict on the first run.
        # (Since 2026-12-18 that table is PREVIOUS_PRICE_TREND, every sterling
        # city's, placed after the last *_BOROUGHS dict; the scope stays.)
        anchor = f'{city.upper()}_BOROUGHS = {{'
        if src.find(anchor) < 0:
            print(f'    {city}: no {anchor.rstrip(" ={")} in the Lambda source')
            continue

        for borough, rec in boroughs.items():
            # The Lambda's key, which is not always the site's - see NAME_ALIASES.
            borough = NAME_ALIASES.get(borough, borough)
            # Relocated per borough: every edit shifts every later offset, so a
            # block range computed once goes stale after the first write.
            at = src.find(anchor)
            city_start, city_end = block_extent(src, src.index('{', at))
            for field in fields:
                value = rec.get(field)
                if value is None:
                    continue
                # Locate this borough's dict literal, then its extent by brace
                # matching. Regex alone cannot find the end of a nested dict.
                key = re.escape(f"'{borough}': {{")
                mo = re.search(key, src[city_start : city_end + 1])
                if not mo:
                    print(f'    {city}/{borough}: not found inside {anchor.rstrip(" ={")}')
                    continue
                start, end = block_extent(src, city_start + mo.end() - 1)
                body = src[start : end + 1]
                # A categorical band is a quoted string; a v3.9 ratio is a bare
                # number. Quoting the number would import cleanly and turn every
                # downstream comparison into a string compare, so the literal is
                # derived from the value's type rather than assumed.
                if isinstance(value, str):
                    literal = f"'{value}'"
                    existing = re.search(rf"'{field}': '([a-z-]+)'", body)
                    unchanged = existing is not None and existing.group(1) == value
                else:
                    literal = repr(round(float(value), 2))
                    existing = re.search(rf"'{field}': (-?[0-9]+(?:\.[0-9]+)?)", body)
                    unchanged = existing is not None and existing.group(1) == literal
                if existing:
                    if unchanged:
                        continue
                    new_body = (
                        body[: existing.start()] + f"'{field}': {literal}" + body[existing.end() :]
                    )
                else:
                    # Insert before the closing brace, matching the local style:
                    # multi-line dicts get their own indented line.
                    if '\n' in body:
                        indent = ' ' * 8
                        new_body = body[:-1].rstrip()
                        if not new_body.endswith(','):
                            new_body += ','
                        new_body += f"\n{indent}'{field}': {literal},\n    }}"
                    else:
                        new_body = body[:-1].rstrip()
                        if not new_body.endswith(','):
                            new_body += ','
                        new_body += f" '{field}': {literal}}}"
                src = src[:start] + new_body + src[end + 1 :]
                changed += 1
    if changed and write:
        SCORE_APP.write_text(src, encoding='utf-8', newline='')
    return changed


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--check', action='store_true', help='exit 1 if the holder disagrees')
    ap.add_argument('--write', action='store_true', help='update data/borough-extra.json')
    ap.add_argument(
        '--write-lambda',
        action='store_true',
        help="also put scoring fields into the score Lambda's borough dicts",
    )
    ap.add_argument('--limit', type=int, help='only read N NSPL rows (smoke test)')
    ap.add_argument(
        '--sync-lambda',
        action='store_true',
        help='propagate scoring fields from borough-extra.json into the Lambda, no derivation',
    )
    args = ap.parse_args()

    # --sync-lambda deliberately SKIPS derive(). Everything else here re-derives
    # from DEFRA, the EA WMS, NaPTAN and a 2.7M-row NSPL scan, which is minutes
    # of work and needs the network for flood; propagating an already-derived
    # value into the second holder needs none of it.
    #
    # THIS IS A COPY, NOT A DERIVATION, AND THE DISTINCTION MATTERS. It trusts
    # borough-extra.json to be current and can only make the Lambda agree with
    # it - it cannot tell you whether that file still agrees with DEFRA. That is
    # what `--check` is for, and it is the gate that should run first. Used the
    # other way round this would launder a stale value into a second holder and
    # make the parity test go green on two copies of the same wrong number,
    # which is precisely the failure recorded in feedback-empty-index-is-not-a-
    # zero-reading.
    if args.sync_lambda:
        extra = json.loads(BOROUGH_EXTRA.read_text(encoding='utf-8'))
        wanted = set(LAMBDA_FIELDS)
        staged = {
            city: {
                name: {k: v for k, v in rec.items() if k in wanted}
                for name, rec in boroughs.items()
            }
            for city, boroughs in extra.items()
        }
        n = write_lambda(staged, write=args.write)
        verb = 'written into' if args.write else 'would change in'
        print(f'{n} field(s) {verb} {SCORE_APP.name}')
        if not args.write:
            print('(dry run; pass --write to apply)')
        return 0

    results = derive(limit=args.limit)
    report(results)

    if not (args.check or args.write):
        print('\n(report only; pass --write to update borough-extra.json)')
        return 0

    # `--check --write-lambda` USED TO WRITE app.py (2026-09-07 audit).
    #
    # This was unconditional, so the two flags together gave a nominally
    # read-only invocation that rewrote a source file. `--check` is what
    # preflight runs and what a reader reaches for to ask "is the holder in
    # step" - a mode that answers by CHANGING the thing it was asked about
    # cannot answer it, and on a dirty tree it mixes a derivation into
    # whatever else is uncommitted.
    #
    # Gated on --write now, which is the flag that already means "persist
    # what you derived". `--write --write-lambda` is unchanged and remains
    # the documented way to update both holders.
    if args.write_lambda:
        if not args.write:
            print(
                '\n--write-lambda needs --write. On its own it would rewrite '
                f'{SCORE_APP.name} during a check, which is not a check. '
                'Re-run with --write --write-lambda to update both holders.'
            )
            return 2
        n = write_lambda(results, write=True)
        print(f'\n{n} field(s) written into {SCORE_APP.name}')

    diffs = apply_to_extra(results, write=args.write)
    if args.check:
        if diffs:
            print(f'\n{len(diffs)} disagreement(s) between borough-extra.json and the sources:')
            for d in diffs[:40]:
                print(f'  {d}')
            if len(diffs) > 40:
                print(f'  ...and {len(diffs) - 40} more')
            return 1
        print('\nborough-extra.json agrees with DEFRA on every derived field.')
    return 0


if __name__ == '__main__':
    sys.exit(main())
