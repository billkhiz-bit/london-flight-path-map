#!/usr/bin/env python3
"""Refresh London borough crime rates from the ONS primary source.

WHY THIS EXISTS (2026-08-03). The repo's crime rates were cited as ONS
*Crime in England and Wales: Police Force Area data tables*, Table C4, and
three boroughs were corrected against it on 2026-08-02 with the conclusion
that "the other 29 were already right, within 10 per 1,000". Checked against
the actual release, that conclusion was drawn from a handful of spot checks
(Richmond, Sutton, Enfield — all genuinely correct) and generalised. Seven
boroughs were out by more than 10 per 1,000, the worst by 20.8, and 17 of 33
carried a crime sub-score wrong by more than 0.3.

Hand-checking a few rows and generalising is precisely how that happened, so
this script exists to make the comparison total and repeatable: it reads every
London row from the published workbook rather than sampling it.

It also extracts the per-offence breakdown Table C4 already carries, so the
consumer site can say *why* a borough scores as it does — "theft from the
person, 92.5 per 1,000" — instead of the unsourced "often driven by nightlife,
tourism, or town centre activity" it said before.

USAGE

    python scripts/refresh_crime_from_ons.py --check    # compare only, exit 1 on drift
    python scripts/refresh_crime_from_ons.py --write    # update data/borough-extra.json (London)
    python scripts/refresh_crime_from_ons.py --write --city manchester
    python scripts/refresh_crime_from_ons.py --write --all    # every city with a holder entry
    python scripts/refresh_crime_from_ons.py --check --city manchester
    python scripts/refresh_crime_from_ons.py --check --all   # every CITY_PFA city;
    #   the blocking preflight stage, with a per-city floor on zero comparisons

--write WAS LONDON-ONLY UNTIL 2026-09-13, AND THAT GATE OUTLIVED ITS REASON.
It was written when London was the only city in borough-extra.json. Eleven
cities have held entries since 2026-08-11, and for the eight that had never
been written the site rendered TWO false sentences from the absent fields:
"Offence breakdown not published for this area" (audit I5 - Table C4 carries
the breakdown for every CSP row, and --check has read those columns for every
city since August) and, on the 43 boroughs with no `crimeVintage`, "Underflight
estimate - ONS publishes no recorded-crime rate for this area, so this figure
is our own and is not attributable to them" - a DISCLAIMER of ONS on figures
that are ONS's, verified against ONS by the blocking preflight stage on every
commit, printed under an OGL attribution obligation. Measured live on
Birmingham before the change. The publication was never missing; the
derivation was.

`vsLondonMedian` is LONDON's per-offence median for every city, on purpose:
the site's headline sentence already compares every UK borough's total
against the London median, so the breakdown uses the same yardstick and the
label "x the London median" stays true everywhere. Computing each city's own
medians under that label was the trap audit I5 named as latent.

Run --check whenever ONS publishes (quarterly). Rates move with each release,
so drift here is expected and is the signal to roll the vintage, not a bug.

NOTE ON THE DOWNLOAD: use www.ons.gov.uk, not cdn.ons.gov.uk. The cdn host
404s on this path.
"""

import argparse
import json
import re
import sys
import urllib.request
from pathlib import Path

EDITION = 'yearendingjune2026'
# COPIED from the dataset page, never built from EDITION (2026-10-01). ONS names
# each edition's file differently - pfatablesyemarch2026, pfatablesyedec2025,
# policeforceareatablesyesep25, policeforceareatablesyejune25final - so the
# f-string that used to build it (`pfatablesye{EDITION[4:]}`) produced a URL
# that 404s, recorded below on 2026-08-31 and left: every run since read the
# cache, and a fresh clone could not fetch the workbook at all. On a roll,
# take the new href from
# https://www.ons.gov.uk/peoplepopulationandcommunity/crimeandjustice/datasets/policeforceareadatatables
# (scripts/check_data_freshness.py lists it, and fails if this one stops resolving). The page links the newest
# edition under a `current` folder too; never copy that one: it moves at every release (and 404s at this path).
XLSX_FILE = 'pfatablesyejune2026.xlsx'
XLSX_URL = (
    'https://www.ons.gov.uk/file?uri=/peoplepopulationandcommunity/crimeandjustice/'
    f'datasets/policeforceareadatatables/{EDITION}/{XLSX_FILE}'
)
# One cached workbook PER EDITION (2026-10-23, the first quarterly roll): with a single file, a branch on June
# and a branch on March fought over one cache, and the cover-sheet check below failed the blocking gate on every
# switch. The reason keying was reverted in August (the URL was built and 404'd) went on 2026-10-01 with XLSX_FILE.
CACHE = Path(f'data/ons_pfa_tables_{EDITION}.xlsx')
EXTRA = Path('data/borough-extra.json')

TOTAL_COL = 'Total recorded crime  (excluding fraud)'
# Offence columns worth surfacing. Deliberately excludes the sub-totals that
# would double-count against their parent (e.g. 'Violence with injury' sits
# inside 'Violence against the person').
OFFENCE_COLS = [
    'Violence against the person',
    'Sexual offences',
    'Robbery',
    'Burglary',
    'Vehicle offences',
    'Theft from the person',
    'Bicycle theft',
    'Shoplifting',
    'Criminal damage and arson',
    'Drug offences',
    'Possession of weapons offences',
    'Public order offences',
]

# The site keys Barking and Dagenham as 'Barking'.
SITE_ALIAS = {'Barking and Dagenham': 'Barking'}

# Which Police Force Area rows belong to each city. Table C4 is published per
# force, and each force block carries Community Safety Partnership rows beneath
# it - CSPs are local-authority level, which is what makes a ten-borough
# city-region separable inside a single-force area.
CITY_PFA = {
    'london': ('Metropolitan Police', 'London, City of', 'City of London'),
    'manchester': ('Greater Manchester',),
    # West Midlands Police is one force covering exactly the seven metropolitan
    # boroughs, so like Greater Manchester the CSP rows need no include-list.
    # That does NOT generalise to the rest of the Core Cities: Northumbria
    # covers Northumberland as well as Tyne and Wear, Avon and Somerset covers
    # Somerset as well as Bristol, and Cardiff spans TWO forces (South Wales and
    # Gwent). Those need an include-list rather than an exclude-list, which this
    # script does not have yet.
    'westmidlands': ('West Midlands',),
    # Leicestershire Police also covers Rutland, which is not ours - hence the
    # include-list below. Every one of the eight authorities has its OWN CSP row,
    # unlike Nottingham, where Broxtowe, Gedling and Rushcliffe share a single
    # 'South Nottinghamshire' partnership and therefore cannot be separated.
    'leicester': ('Leicestershire',),
    # Teesside spans TWO forces: Cleveland covers the four Tees unitaries and
    # Darlington is Durham. Durham also publishes a 'County Durham' row that is
    # not ours, so this needs the include-list as Cardiff does.
    'teesside': ('Cleveland', 'Durham'),
    'westyorkshire': ('West Yorkshire',),
    'southyorkshire': ('South Yorkshire',),
    'merseyside': ('Merseyside',),
    'tyneandwear': ('Northumbria',),
    'bristol': ('Avon and Somerset',),
    # Cardiff is the only city here that spans two forces. CITY_PFA already
    # takes a tuple, so this needs no new machinery - but the include-list is
    # what stops it collecting the whole of South Wales and Gwent.
    'cardiff': ('South Wales', 'Gwent'),
    # Greater Norwich, added 2026-09-27. Norfolk Constabulary covers the whole
    # county, so this takes the include-list below: three of Norfolk's seven
    # CSP rows. Unlike Nottingham, each of the three is published separately.
    'norwich': ('Norfolk',),
    # Nottingham, added 2026-09-07. The reason it was held back was sound and
    # covered only THREE of its four boroughs: ONS publishes `Nottingham` and
    # `South Nottinghamshire`, and Broxtowe, Gedling and Rushcliffe sit inside
    # that one combined row, so spreading a single rate across three boroughs
    # would render one measurement as three. That is still true and they are
    # still not compared - they publish `crimeRate: None`, so there is nothing
    # to compare.
    #
    # But `City of Nottingham` has its OWN CSP row and publishes **124.9**, and
    # the note that deferred the decision left that figure gated by nothing for
    # as long as the city has existed. A reason that applies to part of a city
    # kept the whole city out. The include-list below takes the one separable
    # row; the guard under CITY_PFA now fails if a NEW city is added and
    # silently skipped the same way.
    'nottingham': ('Nottinghamshire',),
}

# Every city the engine serves must be compared against ONS, or be listed here
# with the reason it cannot be. Added 2026-09-07: until then a city absent from
# CITY_PFA was simply dropped from `--all`, and `City of Nottingham` published a
# crime rate that this BLOCKING gate had never once looked at. The omission was
# recorded in a comment, which is not a check.
#
# Same shape as `ON_THE_STAGE_CEILING` in backend/tests/test_route_throttles.py,
# and for the same reason: a route in neither list must fail.
NO_ONS_COMPARISON = {
    'nyc': 'ONS Table C4 is a UK release; NYC rates are NYPD CompStat-derived.',
    'bayarea': ('ONS Table C4 is a UK release; Bay Area rates are California DOJ OpenJustice counts, held to '
                'their raw files by scripts/build_bayarea_crime.py --check and scored on a US scale.'),
}


def _assert_every_city_is_accounted_for():
    """Fail if the engine serves a city this gate neither checks nor excuses.

    The floor below is per-city and per-borough, but both only ever run over
    `CITY_PFA` - so a city missing from that dict was invisible to every floor
    in the file. This is the floor on the LIST ITSELF.
    """
    import types

    path = Path('backend/lambdas/score/app.py')
    mod = types.ModuleType('score_app_city_list')
    mod.__file__ = str(path)
    exec(  # noqa: S102
        compile(path.read_text(encoding='utf-8'), str(path), 'exec'), mod.__dict__
    )
    engine = set(mod.CITIES)
    unaccounted = sorted(engine - set(CITY_PFA) - set(NO_ONS_COMPARISON))
    if unaccounted:
        raise SystemExit(
            f'FAIL: the engine serves {", ".join(unaccounted)}, which this gate '
            f'neither compares against ONS nor lists in NO_ONS_COMPARISON.\n'
            f'      A city absent from CITY_PFA is dropped from --all silently, '
            f'so its crime rate is published under a blocking gate that has '
            f'never read it. Add it to one list or the other.'
        )
    stale = sorted(set(NO_ONS_COMPARISON) & set(CITY_PFA))
    if stale:
        raise SystemExit(
            f'FAIL: {", ".join(stale)} is both compared and excused. Remove it '
            f'from NO_ONS_COMPARISON - an excuse that no longer applies is how '
            f'a list stops describing anything.'
        )

# CSP rows that are NOT boroughs. Greater Manchester publishes ELEVEN: the ten
# metropolitan boroughs plus `Manchester Airport`, which is its own partnership.
# Without this it enters as an eleventh borough, and because the comparison
# below SKIPS names it cannot pair up, it would do so silently.
CSP_EXCLUDE = {
    'london': frozenset(),
    'manchester': frozenset({'Manchester Airport'}),
    # West Midlands publishes exactly the seven boroughs plus the force-level
    # 'Unassigned' row, which load_table already skips. Nothing else to drop.
    'westmidlands': frozenset(),
    'westyorkshire': frozenset(),
    'southyorkshire': frozenset(),
    'merseyside': frozenset(),
}

# Cities whose police force covers MORE than the city region. Only these need an
# include-list; a metropolitan county's force is the county.
CSP_INCLUDE = {
    'tyneandwear': frozenset({
        'Gateshead', 'Newcastle upon Tyne', 'North Tyneside', 'South Tyneside', 'Sunderland',
    }),  # Northumbria also covers Northumberland
    'bristol': frozenset({
        'Bath and North East Somerset', 'Bristol, City of', 'North Somerset', 'South Gloucestershire',
    }),  # Avon and Somerset also covers Somerset
    'cardiff': frozenset({
        'Cardiff', 'Vale of Glamorgan', 'Newport', 'Caerphilly',
    }),  # spans TWO forces: South Wales and Gwent
    'leicester': frozenset({
        'Leicester', 'Blaby', 'Charnwood', 'Harborough', 'Hinckley and Bosworth',
        'Melton', 'North West Leicestershire', 'Oadby and Wigston',
    }),  # Leicestershire Police also covers Rutland
    # Nottinghamshire Police covers the whole county. ONE row is taken: ONS's
    # `Nottingham`, which is the separately-published city. `South
    # Nottinghamshire` is deliberately NOT here - it is one rate covering
    # Broxtowe, Gedling and Rushcliffe together, and admitting it would mean
    # publishing one measurement as three.
    'nottingham': frozenset({'Nottingham'}),
    'norwich': frozenset({'Norwich', 'Broadland', 'South Norfolk'}),  # Norfolk has seven CSPs
    'teesside': frozenset({
        'Hartlepool', 'Middlesbrough', 'Redcar and Cleveland', 'Stockton-on-Tees',
        'Darlington',
    }),  # spans Cleveland and Durham; Durham also publishes a County Durham row
}

# ONS CSP name -> the name the registry holds.
CSP_RENAME = {
    'bristol': {'Bristol, City of': 'City of Bristol'},
    'merseyside': {'St. Helens': 'St Helens'},
    # ONS names the partnership `Nottingham`; the registry calls the borough
    # `City of Nottingham`, as it does for Bristol above.
    'nottingham': {'Nottingham': 'City of Nottingham'},
}


def lambda_rates(city):
    """Crime rates as the score Lambda holds them, for a city not in
    data/borough-extra.json.

    Greater Manchester is backend-only - the consumer site does not offer it -
    so CITIES is its single holder. London has two holders, and
    tests/test_borough_data_parity.py is what keeps them equal.
    """
    import types

    # Compiled from the SOURCE TEXT rather than imported, and that is not
    # fussiness. importlib honours __pycache__, which it validates on the
    # source's recorded size and mtime. Proving this check can go red means
    # editing app.py and putting it back, and a same-length edit restored
    # within the same clock second matches both - so Python silently ran
    # bytecode compiled from code that no longer existed, and this script
    # reported drift against a value the file did not contain. Reading the
    # text has no cache to be stale.
    path = Path('backend/lambdas/score/app.py')
    mod = types.ModuleType('score_app_crime_check')
    mod.__file__ = str(path)
    # noqa justified: the input is a first-party file inside this repo, read by
    # a maintainer-run script that is never deployed and never sees user input.
    # The alternative, importlib, is what introduced the staleness above.
    exec(  # noqa: S102
        compile(path.read_text(encoding='utf-8'), str(path), 'exec'), mod.__dict__
    )
    # Shaped like a borough-extra.json city block so the comparison below is
    # identical for both holders rather than branching per city.
    return {
        n: {'crimeRate': bd.get('crimeRate')}
        for n, bd in mod.CITIES[city]['boroughs'].items()
    }


def load_table(city='london'):
    import openpyxl

    if not CACHE.exists():
        CACHE.parent.mkdir(parents=True, exist_ok=True)
        print(f'Downloading {XLSX_URL}')
        req = urllib.request.Request(XLSX_URL, headers={'User-Agent': 'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=180) as r, open(CACHE, 'wb') as f:
            f.write(r.read())
        print(f'  saved {CACHE} ({CACHE.stat().st_size:,} bytes)')

    wb = openpyxl.load_workbook(CACHE, read_only=True, data_only=True)

    # THE CACHE MUST PROVE ITS OWN EDITION (2026-08-31, audit I15).
    #
    # XLSX_URL embeds EDITION; CACHE does not, and nothing here ever opened
    # Cover_sheet, which states the workbook's edition in A1. So bumping
    # EDITION exactly as a quarterly roll does re-read the OLD workbook, with
    # no download, and printed "in step with ONS" - the one blocking gate whose
    # purpose is to detect a vintage roll declaring agreement with an edition it
    # had never fetched. Proven by bumping EDITION to yearendingjune2026: PASS,
    # exit 0, no network.
    #
    # Keying the cache filename on EDITION was tried first and REVERTED in August:
    # it forces a re-download, and the ONS URL 404'd then (it was BUILT from
    # EDITION; see XLSX_FILE), so a working blocking gate would have gone red for
    # a reason that had nothing to do with the data. With the URL copied since
    # 2026-10-01 it is keyed again (2026-10-23, see CACHE). This check stays: it
    # asks the artefact what it is, which no file name can promise.
    want = EDITION[len('yearending'):]           # e.g. 'march2026'
    cover = str(wb['Cover_sheet'].cell(row=1, column=1).value or '')
    seen = re.sub(r'[^a-z0-9]', '', cover.lower())
    if want not in seen:
        print(f'FAIL: {CACHE} is not the {EDITION} edition.')
        print(f'  cover sheet reads: {cover.strip()[:90]}')
        print(f'  expected it to name: {want}')
        print('  Delete the cache and re-run so the declared edition is the one compared.')
        raise SystemExit(1)

    rows = list(wb['Table C4'].iter_rows(values_only=True))
    h = next(i for i, r in enumerate(rows) if r and r[0] == 'Police Force Area code')
    hdr = [str(c).replace('\n', ' ').strip() if c else '' for c in rows[h]]

    out = {}
    for r in rows[h + 1:]:
        if not r or not r[1]:
            continue
        # PFA names carry footnote suffixes in this workbook - the City of
        # London row is literally "City of London[note 8]" - so an exact-match
        # tuple silently excluded the one borough --check exists to flag. It
        # reported "in step with ONS" while that borough published a figure ONS
        # does not produce. Strip the suffix before matching.
        pfa = re.sub(r"\[note \d+\]", "", str(r[1])).strip()
        if pfa not in CITY_PFA[city]:
            continue
        # A row with no CSP name is the force-level AGGREGATE, not a place.
        # Including it named the row 'Metropolitan Police' and folded a
        # London-wide average into the per-borough median, so every
        # `vsLondonMedian` ratio was computed against a cohort containing its
        # own summary. Skip it: this table is read for boroughs.
        if not r[3]:
            continue
        name = str(r[3]).strip()
        if 'Unassigned' in name or name in CSP_EXCLUDE.get(city, frozenset()):
            continue
        # INCLUDE-list, for city-regions whose police force is larger than the
        # city. Metropolitan counties need none - West Midlands Police covers
        # exactly the seven boroughs - but Northumbria also covers
        # Northumberland, Avon and Somerset also covers Somerset, and
        # Nottinghamshire covers the whole county. Inverting to an exclude-list
        # there would mean naming every authority we do NOT want and silently
        # gaining a borough whenever ONS adds a CSP row.
        allowed = CSP_INCLUDE.get(city)
        if allowed is not None and name not in allowed:
            continue
        # ONS spells some of these differently from the registry. Mapped rather
        # than fuzzy-matched: a fuzzy match would also pair a genuinely missing
        # borough with a similar one and report success.
        name = CSP_RENAME.get(city, {}).get(name, name)
        rec = {hdr[j]: r[j] for j in range(len(hdr)) if hdr[j]}
        out[name] = rec
    return out


_LONDON_MEDIANS = None


def london_offence_medians():
    """London's median rate per offence column, across the boroughs ONS
    publishes. One holder for the comparator every city's `vsLondonMedian`
    divides by, cached because --all loads it once per city otherwise."""
    global _LONDON_MEDIANS
    if _LONDON_MEDIANS is None:
        import statistics
        rows = load_table('london')
        out = {}
        for col in OFFENCE_COLS:
            vals = [float(r[col]) for r in rows.values() if isinstance(r.get(col), (int, float))]
            if vals:
                out[col] = statistics.median(vals)
        if len(out) < len(OFFENCE_COLS):
            raise SystemExit(
                f'London medians resolved for {len(out)} of {len(OFFENCE_COLS)} offence '
                'columns - the workbook layout has changed; refusing to write ratios '
                'against a partial comparator.')
        _LONDON_MEDIANS = out
    return _LONDON_MEDIANS


def edition_label(edition=EDITION):
    """'yearendingjune2026' -> 'year ending June 2026': the words the site's `crimeVintage`, the Lambda's credit
    lines (CRIME_EDITION_LABEL, held equal by tests/test_provenance_periods.py) and the API's provenance print.

    DERIVED, never typed (2026-10-23, the first quarterly roll): the site's label was the literal
    'ONS Table C4, year ending March 2026', so rolling EDITION alone would have printed March over June's rates.
    """
    mo = re.fullmatch(r'yearending([a-z]+)(\d{4})', edition)
    if not mo:
        raise SystemExit(f'EDITION {edition!r} is not ONS\'s yearending<month><year> folder name')
    return f'year ending {mo.group(1).capitalize()} {mo.group(2)}'


def compare_city(city, write=False, against_lambda=False):
    """Compare one city's published rates against ONS Table C4.

    Returns (drift, compared, unaccounted): the boroughs whose rate differs
    from ONS, the number actually compared, and the boroughs the pass never
    reached. The caller owns the floor on `compared` - see main(). With
    write=True the city's block in borough-extra.json is rewritten: its rate,
    its top-three offence breakdown and its vintage. With against_lambda=True
    the comparison reads the score Lambda's copy for EVERY city, London too:
    --write-lambda needs that, because after --write London's site copy is
    already new and would show no drift against a Lambda still holding the old rates.
    """
    ons = load_table(city)

    # WHICH HOLDER. --check reads the Lambda's registry for every city but
    # London, because that is the holder /v1/score answers from and the one
    # that was verified by hand on 2026-08-09 for Greater Manchester; wiring
    # that in is what stops it being a one-off. --write targets
    # borough-extra.json for ANY city that has a block there - the eleven the
    # site renders - and refuses the two that do not (Cardiff, Nottingham are
    # backend-only) rather than inventing one. The two holders' rates are held
    # in step by tests/test_borough_data_parity.py, so a roll written here and
    # not mirrored into the Lambda reds there, which is the intended guard.
    if write:
        data = json.loads(EXTRA.read_text(encoding='utf-8'))
        if city not in data:
            raise SystemExit(
                f'--write: {city} has no borough-extra.json block (backend-only city); '
                'nothing to write to. Use --check for it.')
        london = data[city]
    elif city != 'london' or against_lambda:
        data, london = None, lambda_rates(city)
    else:
        data = json.loads(EXTRA.read_text(encoding='utf-8'))
        london = data['london']

    # LONDON'S median per offence, for every city - see the module docstring.
    # Computed across every London borough ONS publishes a figure for, from
    # the release each run rather than hard-coded, so a vintage roll cannot
    # leave the comparison anchored to a stale cohort. For London itself this
    # is the same table as `ons`, so London's output is unchanged by the
    # 2026-09-13 widening.
    medians = london_offence_medians()

    drift, unresolved = [], []
    compared = 0
    # Which REPO boroughs this pass actually reached. `compared == 0` per city
    # is a floor on the city; it says nothing about a single borough dropping
    # out, and the loop below SKIPS any ONS row it cannot pair up. The comment
    # further down has predicted this since it was written - "a rename on either
    # side would quietly leave the comparison rather than fail it" - without
    # acting on it. Proven: renaming one CSP row in a scratch copy of the
    # workbook left 9 of 10 comparing, printed the unmatched row, and returned
    # "in step with ONS", exit 0, while that borough's rate was 25 per 1,000
    # adrift.
    seen = set()
    for canonical, rec in ons.items():
        # The SITE's spelling only when the site's copy is the one compared: the Lambda keys Barking and Dagenham
        # by its full name, and aliasing it there skipped it (2026-10-23).
        key = canonical if against_lambda else SITE_ALIAS.get(canonical, canonical)
        if key not in london:
            continue
        seen.add(key)
        total = rec.get(TOTAL_COL)
        if not isinstance(total, (int, float)):
            # ONS suppresses the City of London rate (small resident population),
            # so there is nothing to compare against and nothing to write. Whatever
            # the repo publishes there is our own figure, not theirs — see §11.
            unresolved.append((key, london[key].get('crimeRate'), str(total)))
            continue
        compared += 1
        total = round(float(total), 1)
        current = london[key].get('crimeRate')
        if current != total:
            drift.append((key, current, total))
        if write:
            london[key]['crimeRate'] = total
            parts = [(c, float(rec[c])) for c in OFFENCE_COLS
                     if isinstance(rec.get(c), (int, float))]
            parts.sort(key=lambda t: -t[1])
            # Two numbers, because either alone misleads. The rate is what a
            # resident actually experiences; the ratio to the London median is
            # what makes the borough unusual. Richmond's violence is 26% of its
            # offences but it has the lowest total in London, so share-of-total
            # would paint its safest borough as violence-ridden. Westminster's
            # theft from the person is only 26% of its total but roughly twenty
            # times the London median — that is the fact worth telling someone.
            london[key]['crimeTop'] = [
                {'offence': c, 'ratePer1000': round(v, 1),
                 'shareOfTotal': round(100 * v / total, 1),
                 'vsLondonMedian': round(v / medians[c], 1) if medians.get(c) else None}
                for c, v in parts[:3]
            ]
            london[key]['crimeVintage'] = f'ONS Table C4, {edition_label()}'

    print(f'\n  city: {city}')
    # Compare each ONS row AFTER aliasing, against the repo's keys.
    # Comparing the aliased set against the raw set instead reported
    # `Barking and Dagenham` as unmatched when the alias resolves it.
    unmatched = sorted(n for n in ons if SITE_ALIAS.get(n, n) not in london)
    if unmatched:
        # Loud, because the loop below SKIPS any ONS row it cannot pair
        # up, so a rename on either side would quietly leave the
        # comparison rather than fail it.
        print(f'  ONS rows not matched to a repo borough: {unmatched}')
    # `compared` is printed because the 2026-08-22 gate sweep found three
    # checks that could pass while comparing nothing; a gate must say what it
    # compared, and main() fails the run when this is zero for any city.
    print(f'  ONS rows: {len(ons)}   repo boroughs: {len(london)}   compared: {compared}')
    # PER-BOROUGH FLOOR. Every repo borough must be either compared against ONS
    # or explicitly unresolved (ONS suppresses the City of London rate). One
    # that is neither was never checked, and the city-level `compared == 0`
    # floor cannot see it.
    # A borough that publishes NO rate cannot drift from ONS, and demanding a
    # comparison for one would mean inventing a figure to compare. Nottingham's
    # Broxtowe, Gedling and Rushcliffe are exactly that case: ONS publishes them
    # only inside a combined `South Nottinghamshire` row, so the registry holds
    # `crimeRate: None` and this gate must not require them. Boroughs that DO
    # publish a rate are still all required - that is the per-borough floor.
    unaccounted = sorted(
        b for b, rec in london.items()
        if b not in seen and rec.get('crimeRate') is not None
    )
    if unaccounted:
        print(f'  NOT COMPARED AT ALL: {unaccounted}')
    print(f'  boroughs whose rate differs from ONS: {len(drift)}')
    for k, cur, new in sorted(drift, key=lambda t: -abs((t[1] or 0) - t[2])):
        print(f'    {k:26} repo={str(cur):>7}  ONS={new:>7}  ({new - (cur or 0):+.1f})')
    if unresolved:
        print('\n  ONS publishes no rate for:')
        for k, cur, why in unresolved:
            print(f'    {k}: repo publishes {cur}, ONS says {why!r}')
            print('      -> our own figure. Must not be attributed to ONS. See METHODOLOGY §11.')

    if write:
        EXTRA.write_text(
            json.dumps(data, indent=2, ensure_ascii=False) + '\n', encoding='utf-8'
        )
        print(f'\n  wrote {EXTRA}')
        print(f'  NB: the Lambda registry (backend/lambdas/score/app.py CITIES[{city!r}]) '
              'holds its own copy of crimeRate; if a rate moved above, mirror it or '
              'tests/test_borough_data_parity.py fails the build.')

    return drift, compared, unaccounted


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--write', action='store_true', help='update data/borough-extra.json')
    ap.add_argument('--check', action='store_true', help='report drift, exit 1 if any')
    ap.add_argument(
        '--write-lambda',
        action='store_true',
        help="write ONS's rates into the score Lambda's own copy (CITIES in backend/lambdas/score/app.py), "
             'compared against that copy for every city, London too; run it BEFORE --write',
    )
    ap.add_argument(
        '--city',
        default='london',
        choices=sorted(CITY_PFA),
        help='city to check or write. --check reads the Lambda registry for every '
             "city but London; --write targets the city's block in "
             'data/borough-extra.json and refuses a city with none (Cardiff, '
             'Nottingham).',
    )
    ap.add_argument(
        '--all',
        action='store_true',
        help='every city in CITY_PFA in one run, the way build_hpi_prices.py '
             '--check --all covers prices; with --write, every city that has a '
             'holder block',
    )
    args = ap.parse_args()

    # --write --all writes every city that has a borough-extra.json block and
    # names the ones it skips, so a vintage roll is one command rather than
    # eleven - and so no city can be forgotten the way eight were from
    # 2026-08-11 to 2026-09-13.
    if args.write:
        holder_cities = set(json.loads(EXTRA.read_text(encoding='utf-8')))
        if args.all:
            skipped = sorted(c for c in CITY_PFA if c not in holder_cities)
            if skipped:
                print(f'--write --all: skipping backend-only cities with no holder block: {skipped}')
        elif args.city not in holder_cities:
            print(f'--write: {args.city} has no borough-extra.json block (backend-only); '
                  'nothing to write to.')
            return 2

    # The floor on the LIST, before any per-city floor can run. A city missing
    # from CITY_PFA was silently dropped from --all, so no floor in this file
    # could see it.
    _assert_every_city_is_accounted_for()

    # THE LAMBDA'S COPY, written by code (2026-10-23, the first quarterly roll). Until then --write updated the
    # site's holder and printed "mirror it" for the Lambda's: a hundred rates across thirteen cities to retype by
    # hand, three of them (Cardiff, Nottingham, Norwich) with no other holder at all. The writer is
    # build_borough_bands.write_lambda, already scoped to each city's own dict; tests/test_borough_data_parity.py
    # and this script's --check --all (which reads the Lambda for every city but London) are the proof after.
    if args.write_lambda:
        import build_borough_bands  # noqa: PLC0415 - only the Lambda writer needs it

        results, unreached = {}, []
        for city in (sorted(CITY_PFA) if args.all else [args.city]):
            drift, _compared, unaccounted = compare_city(city, against_lambda=True)
            results[city] = {k: {'crimeRate': new} for k, _cur, new in drift}
            unreached += [f'{city}/{b}' for b in unaccounted]
        # The same per-borough floor --check has, BEFORE anything is written. On the first run it was missing and
        # London's comparison looked for the SITE's spelling ('Barking') in the Lambda ('Barking and Dagenham'),
        # skipped it, wrote the other 89 and left Barking on last quarter's rate; the parity test caught it.
        if unreached:
            raise SystemExit(f'--write-lambda: these Lambda boroughs were never compared, so nothing is written: '
                             f'{", ".join(unreached)}')
        changed = build_borough_bands.write_lambda(results, write=True, fields=('crimeRate',))
        print(f'--write-lambda: {changed} crime rate(s) written into the score Lambda; '
              'now --write --all, then --check --all must report no drift')
        return 0

    cities = sorted(CITY_PFA) if args.all else [args.city]
    if args.write and args.all:
        cities = [c for c in cities if c in holder_cities]

    total_drift = 0
    floored = []
    for city in cities:
        drift, compared, unaccounted = compare_city(city, write=args.write)
        total_drift += len(drift)
        # THE FLOOR, PER CITY. The comparison loop SKIPS any ONS row it cannot
        # pair with a repo borough, so with every row unmatched - one renamed
        # key on either side is enough - this printed "in step with ONS" having
        # compared nothing, output indistinguishable from a clean run. Audit
        # finding I5's class, in the gate that guards crime rates; the last of
        # the audit's named gates to grow a floor, after build_aircraft_bands,
        # build_hpi_prices and build_progress8 on 2026-08-22.
        #
        # Per CITY, not on the total, unlike Progress 8 (where Cardiff
        # legitimately carries none): every city in CITY_PFA has at least one
        # CSP row with a published rate - the City of London suppression still
        # leaves London at 32 of 33 - so a city comparing zero is always a
        # fault, and under --all a rename in ONE city must fail even while the
        # other ten still compare.
        # PER-BOROUGH, not only per city (2026-08-31, audit I14). The floor
        # above catches a city that compared NOTHING; a single borough dropping
        # out leaves the other nine comparing and sails through it. Measured
        # against a scratch workbook with one CSP row renamed: 9 of 10 compared,
        # "in step with ONS", exit 0, and that borough's rate 25 per 1,000
        # adrift (Wigan live 4.8 against 4.3).
        if unaccounted:
            floored.append(f'{city} (not compared: {", ".join(unaccounted)})')
        elif compared == 0:
            floored.append(city)
            print(f'  FAIL: compared nothing for {city}. Every ONS row was '
                  'unmatched or suppressed, so this run proves no agreement '
                  'with ONS whatsoever - it is not a pass.')

    if args.write:
        return 1 if floored else 0

    print(f'\nCompared crime rates for {len(cities)} city/cities against ONS Table C4.')
    if floored:
        print('RESULT: FAIL - boroughs left uncompared:')
        for f in floored:
            print(f'  {f}')
        print('  A borough ONS did not reach is a borough this gate did not check.')
        return 1

    # Exit non-zero on DRIFT only, not on `unresolved`.
    #
    # `unresolved` is the City of London, and it is permanent: ONS states it does
    # not publish a rate there (Table C4 note 8) and never will. Failing on it
    # would leave this check red for ever, and a gate that is always red is a
    # gate nobody reads - the exact anti-pattern scripts/preflight.sh was
    # rewritten to avoid. It is reported loudly above and recorded as an open
    # decision in METHODOLOGY 11; it is not news.
    #
    # Drift IS news: the published rates have moved and the repo has not, which
    # is the condition this script exists to catch.
    if args.check and total_drift:
        print('RESULT: DRIFT — run with --write, and mirror into the Lambda.')
        return 1
    print('RESULT: in step with ONS.' if not total_drift else '')
    return 0


if __name__ == '__main__':
    sys.exit(main())
