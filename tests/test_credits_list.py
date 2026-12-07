"""How it works' credits list carries each air source's attribution word for word, as its publisher requires.

WHY (2026-11-11): the front page's folds now credit only what must sit beside a figure (adsb.lol's ODbL notice,
Breathe London's line) and link "All sources" to /how-it-works/#credits, so that list must hold every source
a fold leaves out. Breathe London's wording, "License" included, is theirs (breathelondon.org/developers, read
2026-10-11; scripts/fetch_breathe_london.py), and DEFRA's monitor line is uk-air's own: both are READ from the
data files that carry them, never retyped, so a re-fetch with new wording reds here.
"""
import html
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def credits_text():
    page = (ROOT / 'how-it-works' / 'index.html').read_text(encoding='utf-8')
    m = re.search(r'<section id="credits".*?</section>', page, re.S)
    assert m, 'How it works has no #credits section'
    return html.unescape(re.sub(r'<[^>]+>', '', m.group(0)))


def attribution(name):
    return json.loads((ROOT / 'data' / name).read_text(encoding='utf-8'))['attribution']


def test_breathe_london_attribution_word_for_word():
    assert attribution('breathe-london-sensors.json') in credits_text()


def test_defra_monitor_attribution_word_for_word():
    assert attribution('aurn-sites.json') in credits_text()


OUTLINE_CREDITS = {
    # WHY (2026-12-07): the map's council and borough outlines were drawn from these two GitHub projects for months
    # with no credit anywhere. UK-GeoJSON re-publishes ONS boundaries under the OGL, whose attribution travels with
    # them; Click That Hood (MIT) re-publishes NYC City Planning's boroughs, and MIT asks for its notice to be kept.
    # Each repo is READ from the scripts that fetch it, so a new GitHub-hosted source with no entry here reds.
    'martinjc/UK-GeoJSON': ('UK-GeoJSON', 'Office for National Statistics',
                            'Contains National Statistics data © Crown copyright and database right'),
    'codeforgermany/click_that_hood': ('Click That Hood', 'Code for America', 'City Planning'),
}


def fetched_github_repos():
    """owner/repo of every raw.githubusercontent.com URL a script in scripts/ fetches from."""
    repos = set()
    for path in list((ROOT / 'scripts').glob('*.py')) + list((ROOT / 'scripts').glob('*.mjs')):
        repos |= set(re.findall(r'raw\.githubusercontent\.com/([\w.-]+/[\w.-]+)/', path.read_text(encoding='utf-8')))
    return repos


def test_every_github_hosted_source_has_an_outline_credit_entry():
    assert fetched_github_repos() == set(OUTLINE_CREDITS), 'a script fetches from a GitHub repo with no credit entry'


def test_outline_sources_are_credited_on_how_it_works_and_in_licensing():
    text = credits_text()
    licensing = (ROOT / 'LICENSING.md').read_text(encoding='utf-8')
    for repo, needles in OUTLINE_CREDITS.items():
        for needle in needles:
            assert needle in text, f'{repo}: #credits lacks {needle!r}'
        assert repo in licensing, f'{repo}: LICENSING.md does not name the repo'


def test_every_planes_and_energy_source_is_credited():
    text = credits_text()
    for needle in ('adsb.lol', 'Open Database License (ODbL) 1.0', 'Iowa Environmental Mesonet', 'OS Terrain 50',
                   'National Statistics Postcode Lookup', 'Energy Performance of Buildings Register'):
        assert needle in text, needle
