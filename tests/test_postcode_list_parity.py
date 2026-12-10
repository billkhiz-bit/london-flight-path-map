"""The postcode box looks the same on the front page and on /api/ (2026-11-05).

One module drives both (js/place-box.mjs), and neither page can share a stylesheet without a new request on the front page, so
the rules are copied and held here: every rule the box's list needs must exist on both pages, word for word. The figures'
tile is shared too. Until 2026-12-10 the pages also shared the developers band, which is /api/'s alone now; what its samples
may ask is still held here.

The list is of the rules, not of a pattern: a new rule for the list on one page must be added here, or it is not held.
"""
import re
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[1]
HOME = 'home/index.html'
API = 'api/index.html'

RULES = (
    '.ans-tile', '.ans-tile b',
    '.pc-list', '.pc-list[hidden]', '.pc-head', '.pc-foot', '.pc-foot:first-child', '.pc-opt', '.pc-opt small', '.pc-opt mark',
    ".pc-opt:hover, .pc-opt[aria-selected='true']", '.pc-live',
    # A Windows contrast theme (forced colours): the small print of the suggestion picked (code review 2026-11-24).
    ".pc-opt[aria-selected='true'] small, .pc-opt[aria-selected='true'] mark",
)

# The suggestion picked, in a contrast theme: /api/ writes the rule for its code tabs too, so its selector is longer.
PICKED = {HOME: ".pc-opt[aria-selected='true']", API: ".code-tabs button[aria-selected='true'], .pc-opt[aria-selected='true']"}

# Tokens a held rule reads: a page with its own value would change the list without touching a rule.
TOKENS = ('--dark', '--mid', '--paper', '--orange', '--tint', '--font-body', '--font-display', '--font-mono')

# What js/dev-demo.mjs reads by id on /api/: missing one, the band half works, in silence.
IDS = ('dev-env', 'dev-env-py', 'dev-env-js', 'dev-run', 'dev-res', 'dev-tiles', 'dev-replay', 'copy-status',
       'code-tab-curl', 'code-tab-py', 'code-tab-js', 'code-curl', 'code-py', 'code-js')


def read(page):
    return (REPO / page).read_text(encoding='utf-8').replace('\r\n', '\n')


def style(page):
    return '\n'.join(re.findall(r'<style>(.*?)</style>', read(page), re.S))


def rule(page, selector):
    found = re.findall(r'^\s*' + re.escape(selector) + r' \{([^\n]*)\}$', style(page), re.M)
    assert len(found) == 1, f'{page}: {len(found)} rules for {selector}'
    return found[0].strip()


def token(page, name):
    found = re.findall(r'(?:^|[\s;{])' + re.escape(name) + r':\s*([^;]+);', style(page), re.M)
    assert found, f'{page}: no {name}'
    return found[0].strip()


def samples(page):
    """Each request as a reader sees it, in the order the page shows them."""
    text = read(page)
    return [re.search(r'<pre[^>]*id="' + name + r'"[^>]*>(.*?)</pre>', text, re.S).group(1) for name in IDS[:3]]


@pytest.mark.parametrize('selector', RULES)
def test_both_pages_style_the_list_alike(selector):
    assert rule(API, selector) == rule(HOME, selector)


def test_both_pages_mark_the_picked_suggestion_alike_in_a_contrast_theme():
    assert rule(API, PICKED[API]) == rule(HOME, PICKED[HOME])
    assert 'Highlight' in rule(HOME, PICKED[HOME])


@pytest.mark.parametrize('name', TOKENS)
def test_both_pages_give_the_list_the_same_values(name):
    assert token(API, name) == token(HOME, name)


def test_a_new_rule_for_the_list_is_not_left_unheld():
    # Written as a list on purpose, so this is what catches a rule added to one page and not listed.
    for page in (HOME, API):
        selectors = set(re.findall(r'^\s*(\.pc-[^{@/]*?) \{', style(page), re.M))
        assert selectors, page
        assert sorted(selectors - set(RULES) - set(PICKED.values())) == [], page


@pytest.mark.parametrize('name', IDS)
def test_the_api_page_carries_what_the_band_reads(name):
    assert read(API).count(f'id="{name}"') == 1, f'{API}: id {name}'


def test_the_samples_stay_on_the_route_that_needs_no_key():
    # /v1/score would spend the public demo key on every visit (js/api-demo.mjs).
    for sample in samples(API):
        assert '/v1/environment' in sample and 'X-Api-Key' not in sample and '/v1/score' not in sample


def test_the_band_left_the_front_page_whole():
    """Half of it would be styles nobody sees, or a box nothing fills."""
    left = re.findall(r'class="(?:dev|code|code-tabs|copy)"|\.(?:dev|code|walk)-(?!air)[a-z-]+|id="(?:dev|code|walk)-(?!h")[a-z0-9-]+"', read(HOME))
    assert left == []
