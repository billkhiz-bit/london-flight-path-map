"""The rename's four temporary pieces, each with its own last day (Bill, 2026-12-09; the fourth 2026-12-11).

Sky Score became Underflight on 9 December 2026. Four things carry the old name across, and none may
outlive its day by accident:

  - the front page's strip, "Sky Score is now Underflight ... What changed" (Bill's pick B,
    claude.ai/artifact/CVtV4V6grH6ZWiL4AppgQd), until STRIP_UNTIL;
  - the old name as the organisation's alternateName in the front page's JSON-LD, until the old address
    stops forwarding, so a search for the old name still finds the site;
  - skyscore.co.uk forwarding page for page to underflight.app, until OLD_HOST_FORWARD_UNTIL in
    scripts/install_cloudfront_index_rewrite.py (the one holder of that date);
  - the open-data downloads' old names (sky-score-boroughs.csv, sky-score-planes-overhead.zip): since 11 December
    the files are underflight-*, and open-data-deploy uploads copies under the old names, with one sentence on the
    page saying so, until the forwarding ends too.

Each test is red from the day AFTER its last day while its piece is still there: then take it out (and for
the forwarding, re-run the install and attach scripts), or move the date on purpose. Like HAVE_YOUR_SAY's
`until`, a date in code beats a reminder nobody reads. While a piece is up, its words and links are held too.
"""

import importlib.util
import json
import re
import unittest
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
STRIP_UNTIL = date(2027, 3, 9)
STRIP_WORDS = 'Sky Score is now Underflight: the same maps and data under a new name.'

_spec = importlib.util.spec_from_file_location('install_rewrite', ROOT / 'scripts' / 'install_cloudfront_index_rewrite.py')
install = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(install)
FORWARD_UNTIL = date.fromisoformat(install.OLD_HOST_FORWARD_UNTIL)


def today():
    """The day the tests judge by: one function, so the red-proof below can move it."""
    return date.today()


def front_page():
    return (ROOT / 'home' / 'index.html').read_text(encoding='utf-8')


def strip(html):
    """The strip's markup, or None when it has come down."""
    m = re.search(r'<aside class="renamed"[^>]*>(.*?)</aside>', html, re.S)
    return m.group(1) if m else None


def organisation(html):
    """The Organization node of the front page's JSON-LD."""
    block = re.search(r'<script type="application/ld\+json">(.*?)</script>', html, re.S).group(1)
    return next(n for n in json.loads(block)['@graph'] if n['@type'] == 'Organization')


class StripTests(unittest.TestCase):
    def test_the_strip_comes_down_after_its_day(self):
        if today() > STRIP_UNTIL:
            self.assertIsNone(strip(front_page()),
                              f'the "Sky Score is now Underflight" strip is still on the front page after {STRIP_UNTIL}: '
                              'take it out (with its CSS and its allowance in tests/test_public_wording.py), or move '
                              'STRIP_UNTIL on purpose')

    def test_while_up_it_says_the_change_and_links_the_notice(self):
        body = strip(front_page())
        if body is None:
            self.skipTest('the strip has come down')
        self.assertIn(STRIP_WORDS, ' '.join(body.split()))
        self.assertIn('<a href="/changes#renamed">What changed</a>', body)
        changes = (ROOT / 'changes.html').read_text(encoding='utf-8')
        self.assertRegex(changes, r'<li id="renamed">[^<]*<time[^>]*>[^<]*</time> - Sky Score is now called Underflight',
                         "the strip's link lands on the /changes notice of the rename")

    def test_it_sits_after_the_skip_link_and_before_the_bar(self):
        html = front_page()
        if strip(html) is None:
            self.skipTest('the strip has come down')
        body = html[html.index('<body'):]
        order = [body.index('class="skip"'), body.index('class="renamed"'), body.index('<header class="top"')]
        self.assertEqual(order, sorted(order), 'the skip link stays the first stop; the strip comes before the bar')


class AlternateNameTests(unittest.TestCase):
    def test_the_old_name_leaves_the_search_data_with_the_forwarding(self):
        org = organisation(front_page())
        if today() > FORWARD_UNTIL:
            self.assertNotIn('alternateName', org,
                             f'the old name is still the alternateName after {FORWARD_UNTIL}, when the old address '
                             'stopped forwarding')

    def test_while_up_it_is_exactly_the_old_name(self):
        org = organisation(front_page())
        if 'alternateName' not in org:
            self.skipTest('alternateName has gone')
        self.assertEqual(org['alternateName'], 'Sky Score')
        self.assertEqual(org['name'], 'Underflight')


class ForwardingTests(unittest.TestCase):
    def test_the_old_address_stops_forwarding_after_its_day(self):
        still = [h for h in install.OLD_HOSTS if h in install.FORWARD_HOSTS]
        if today() > FORWARD_UNTIL:
            self.assertEqual(still, [],
                             f'{still} still forward after {FORWARD_UNTIL}: take them out of FORWARD_HOSTS and re-run '
                             'install_cloudfront_index_rewrite.py and attach_custom_domain.py, or move the date on purpose')

    def test_the_old_hosts_are_forwarded_names(self):
        self.assertTrue(set(install.OLD_HOSTS) <= set(install.FORWARD_HOSTS) or today() > FORWARD_UNTIL,
                        'OLD_HOSTS must name hosts FORWARD_HOSTS forwards, or the end-date test guards nothing')


OLD_COPY = re.compile(r'aws s3 cp (open-data/[\w.-]+) \\\s+s3://\$\(S3_BUCKET\)/open-data/(sky-score-[\w.-]+)')
OLD_COPIES = {('open-data/underflight-boroughs.csv', 'sky-score-boroughs.csv'),
              ('open-data/underflight-planes-overhead.zip', 'sky-score-planes-overhead.zip')}


def makefile():
    return (ROOT / 'Makefile').read_text(encoding='utf-8')


def renamed_files_sentence():
    """The open-data page's one sentence about the old names, or None once it has gone."""
    m = re.search(r'<p class="renamed-files">(.*?)</p>', (ROOT / 'open-data' / 'index.html').read_text(encoding='utf-8'), re.S)
    return ' '.join(m.group(1).split()) if m else None


class OldDownloadNamesTests(unittest.TestCase):
    def test_the_old_download_names_go_with_the_forwarding(self):
        if today() > FORWARD_UNTIL:
            old = OLD_COPY.findall(makefile())
            self.assertEqual(old, [], f'open-data-deploy still uploads {old} after {FORWARD_UNTIL}: delete those uploads, '
                             'the two old copies in the bucket, and OLD_DOWNLOAD_NAMES with its sentence in '
                             'scripts/build_area_pages.py, or move the date on purpose')
            self.assertIsNone(renamed_files_sentence(), 'the open-data page still names the old files')

    def test_while_up_each_old_name_is_a_copy_of_its_new_file_and_the_page_says_so(self):
        copies = set(OLD_COPY.findall(makefile()))
        sentence = renamed_files_sentence()
        if not copies and sentence is None:
            self.skipTest('the old names have gone')
        self.assertEqual(copies, OLD_COPIES, 'each old name is uploaded from the file that replaced it')
        self.assertIsNotNone(sentence, 'while the old names are served, the page says so')
        for _, old in OLD_COPIES:
            self.assertIn(old, sentence)
        self.assertIn(f'{FORWARD_UNTIL.day} {FORWARD_UNTIL:%B %Y}', sentence, "the page's last day is the forwarding's")


class EachEndDateBitesTests(unittest.TestCase):
    """Moved to the day after each last day, each test must fail while its piece is still up.

    A piece already taken down is skipped, not failed (audit 2026-12-11): until then, removing the strip on 10 March
    2027, as its own test asks, turned THIS test red, and the quickest way back to green was to put the strip back."""

    def test_each_goes_red_the_day_after(self):
        global today
        real = today
        cases = [
            (STRIP_UNTIL, StripTests('test_the_strip_comes_down_after_its_day'),
             lambda: strip(front_page()) is not None),
            (FORWARD_UNTIL, AlternateNameTests('test_the_old_name_leaves_the_search_data_with_the_forwarding'),
             lambda: 'alternateName' in organisation(front_page())),
            (FORWARD_UNTIL, ForwardingTests('test_the_old_address_stops_forwarding_after_its_day'),
             lambda: any(h in install.FORWARD_HOSTS for h in install.OLD_HOSTS)),
            (FORWARD_UNTIL, OldDownloadNamesTests('test_the_old_download_names_go_with_the_forwarding'),
             lambda: bool(OLD_COPY.findall(makefile())) or renamed_files_sentence() is not None),
        ]
        try:
            for last, case, still_up in cases:
                with self.subTest(test=case.id(), last=str(last)):
                    if not still_up():
                        self.skipTest(f'{case.id()}: its piece has come down')
                    today = lambda last=last: date.fromordinal(last.toordinal() + 1)  # noqa: E731
                    result = unittest.TestResult()
                    case.run(result)
                    self.assertEqual(len(result.failures), 1, f'{case.id()} did not fail the day after {last}')
                    today = lambda last=last: last  # noqa: E731
                    result = unittest.TestResult()
                    case.run(result)
                    self.assertTrue(result.wasSuccessful(), f'{case.id()} failed ON its last day, {last}')
        finally:
            today = real


if __name__ == '__main__':
    unittest.main()
