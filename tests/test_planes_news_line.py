"""The planes district pages' news line (Bill's pick A, 2026-12-01, claude.ai/artifact/C9dvPDt9c6a7XJkoPTDFcW).

One sentence under the postcode card on every district page, linking to the front page's news strip: no script on the
planes pages and no change to their CSP (connect-src stays GoatCounter's). Held here, from the holders themselves:
  - the district template carries the line, linking exactly `/#news`, in the strip's own promise;
  - the front page still has the strip at `id="news"`, so the link lands on it;
  - js/count.mjs counts that exact destination (`planes-overhead-news`), so the read can say whether anyone follows it.
"""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = (ROOT / 'scripts' / 'build_planes_pages.py').read_text(encoding='utf-8')


def test_every_district_page_carries_the_line():
    page = re.search(r'PAGE = HEAD \+ """(.*?)"""', TEMPLATE, re.S)
    assert page, 'the district template moved: find PAGE in scripts/build_planes_pages.py'
    body = page.group(1)
    line = re.search(r'<p class="newsline">(.*?)</p>', body)
    assert line, 'the district template has no news line'
    assert '<a href="/#news">' in line.group(1)
    # The strip's own promise, in a sentence: new cities and new data, at most one email a month.
    assert 'new cities and new data' in line.group(1) and 'at most one email a month' in line.group(1)
    # Under the postcode card, not inside it and not at the foot.
    assert body.index('</form>') < body.index('class="newsline"') < body.index('{sections}')


def test_the_link_lands_on_the_strip():
    home = (ROOT / 'home' / 'index.html').read_text(encoding='utf-8')
    assert re.search(r'<section class="news-strip" id="news"', home), 'the front page has no news strip at id="news"'


def test_its_click_is_counted_by_its_destination():
    count = (ROOT / 'js' / 'count.mjs').read_text(encoding='utf-8')
    watched = re.search(r'const WATCHED_LINKS = \{(.*?)\};', count, re.S)
    assert watched and re.search(r"'/#news':\s*'news'", watched.group(1)), 'count.mjs does not watch /#news'


def test_no_script_or_csp_change_on_the_planes_pages():
    csp = re.search(r"connect-src ([^;\"]+)", TEMPLATE)
    assert csp and csp.group(1).strip() == 'https://cubitt33.goatcounter.com', csp and csp.group(1)
    scripts = re.findall(r'<script[^>]*src="([^"]+)"', TEMPLATE)
    assert set(scripts) <= {'/js/count.mjs'}, scripts
