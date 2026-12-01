"""Is the air-quality year we serve DEFRA's latest? Asks DEFRA, not a note.

WHY THIS EXISTS (2026-10-01). The NO2 and PM2.5 figures come from DEFRA's annual background maps, released each
October. The loader was built on 2026-08-06 against 2022, when 2023 and 2024 were both already out, and nothing noticed
for eight weeks: the vintage was a filename, and nothing ever compared it with what DEFRA publishes.

WHERE IT LOOKS, AND WHY THAT CHANGED (2026-12-01). Until then this probed uk-air's datastore for `mapno2{year}.csv`.
For 2025 DEFRA moved to a new model (CMAQ-Urban) and published the maps on GOV.UK instead, as GIS downloads on "Air
quality compliance assessment {year}: modelled data and reports"; uk-air's 2025 CSV stayed 404, and this probe read
that 404 as "not published yet" from 9 October to 1 December. It now reads that GOV.UK page through the content API:
a year counts only when the page lists BOTH "Nitrogen dioxide annual mean {year} (1x1km) GIS" and "PM2.5 annual mean
{year} (1x1km) GIS", the two files scripts/convert_defra_air_gis.py converts.

THREE WAYS TO GO WRONG, ALL GUARDED:
  - a network failure must not read as "up to date", so it is INCONCLUSIVE;
  - an answer that is not the content API's JSON (a maintenance or error page) is INCONCLUSIVE, never a year;
  - if DEFRA renames its page or its files, every newer year looks absent and the served year looks current forever.
    So the SERVED year's own page must still list its files, or the probe is not trusted: INCONCLUSIVE.

Advisory and network-bound (preflight runs it beside the other live checks). Exit 1 when DEFRA publishes a newer year
than we serve; 0 when we are current or when it cannot tell (printed INCONCLUSIVE, which preflight surfaces).

    python scripts/check_air_quality_vintage.py
"""

from __future__ import annotations

import datetime
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import load_defra_air_quality  # noqa: E402  the one holder of the served year

PAGE = ('https://www.gov.uk/api/content/government/publications/'
        'air-quality-compliance-assessment-{year}-modelled-data-and-reports')
TITLES = ('Nitrogen dioxide annual mean {year} (1x1km) GIS', 'PM2.5 annual mean {year} (1x1km) GIS')
UA = {'User-Agent': 'sky-score-freshness-check'}


def published(year):
    """True when GOV.UK's page for `year` lists both 1 km GIS files; False when the page or a file is absent (404, or
    listed without them). Raises on anything else (network, 5xx, a page that is not JSON): the callers say INCONCLUSIVE."""
    try:
        with urllib.request.urlopen(urllib.request.Request(PAGE.format(year=year), headers=UA), timeout=20) as r:
            body = r.read()
    except urllib.error.HTTPError as exc:
        if exc.code == 404:
            return False
        raise
    try:
        page = json.loads(body)
    except ValueError as exc:
        raise urllib.error.URLError(f'GOV.UK answered something that is not its content JSON for {year}') from exc
    titles = {a.get('title') for a in page.get('details', {}).get('attachments', []) or []}
    return all(t.format(year=year) in titles for t in TITLES)


def latest_published(served, this_year, probe=published):
    """The newest year whose NO2 and PM2.5 1 km files are both listed, or None if the served year's own page no longer
    lists them (so the probe cannot be trusted)."""
    if not probe(served):
        return None
    latest = served
    for year in range(served + 1, this_year + 1):
        if probe(year):
            latest = year
    return latest


def main():
    served = load_defra_air_quality.PCM_YEAR
    try:
        latest = latest_published(served, datetime.date.today().year)
    except (OSError, urllib.error.URLError) as exc:
        print(f'INCONCLUSIVE: could not read GOV.UK\'s air quality pages ({exc})')
        return 0
    if latest is None:
        print(f'INCONCLUSIVE: GOV.UK\'s page for the year we serve ({served}) no longer lists its 1 km NO2 and PM2.5 '
              f'files ({PAGE.format(year=served)}): DEFRA may have renamed them, so a newer year cannot be seen either')
        return 0
    if latest > served:
        print(f'STALE: we serve DEFRA {served}; DEFRA publishes up to {latest} ({latest - served} year(s) newer). '
              f'Roll it: ROADMAP, "Air quality vintage roll" (scripts/convert_defra_air_gis.py --fetch).')
        return 1
    print(f'ok: DEFRA {served} is the newest year GOV.UK lists')
    return 0


if __name__ == '__main__':
    sys.exit(main())
