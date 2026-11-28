"""Every self-hosted font ships with its notice and the OFL 1.1 text (LICENSING.md, 2026-11-28).

The OFL 1.1 lets the fonts be redistributed "provided that each copy contains the above copyright notice and this
license". The four .woff2 files keep their notices in their name tables, but their licence field (name ID 13) is
empty, so the licence text travels in fonts/OFL.txt beside them. This holds three things: every font in fonts/ has
its OWN notice in OFL.txt word for word (read from the file we serve, never from google/fonts, whose copies differ:
Inter's file says 2016 where google/fonts says 2020), the licence's text is there, and fonts-deploy uploads it.
"""
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FONTS = ROOT / 'fonts'
OFL = FONTS / 'OFL.txt'


def fonts_deploy_recipe():
    text = (ROOT / 'Makefile').read_text(encoding='utf-8').replace('\r\n', '\n')
    match = re.search(r'^fonts-deploy:\n(.*?)(?=^\S)', text, re.S | re.M)
    if not match:
        raise AssertionError('the Makefile has no fonts-deploy target')
    return match.group(1)


class FontsLicenceTests(unittest.TestCase):
    def test_every_font_has_its_own_notice_in_the_licence_file(self):
        try:
            from fontTools.ttLib import TTFont  # woff2 also needs brotli; CI installs both (ci.yml)
        except ImportError:
            self.skipTest('fontTools is not installed: pip install fonttools brotli')
        ofl = OFL.read_text(encoding='utf-8')
        fonts = sorted(FONTS.glob('*.woff2'))
        self.assertTrue(fonts, 'no .woff2 files found in fonts/')
        for path in fonts:
            with self.subTest(font=path.name):
                notice = TTFont(path)['name'].getDebugName(0)
                self.assertTrue(notice and notice.startswith('Copyright'), f'{path.name} has no copyright notice')
                self.assertIn(notice, ofl, f'fonts/OFL.txt lacks {path.name}\'s own notice: {notice!r}')

    def test_the_licence_text_is_whole(self):
        ofl = OFL.read_text(encoding='utf-8')
        for part in ('SIL OPEN FONT LICENSE Version 1.1', 'PREAMBLE', 'DEFINITIONS', 'PERMISSION & CONDITIONS',
                     'TERMINATION', 'DISCLAIMER', 'OTHER DEALINGS IN THE FONT SOFTWARE.'):
            with self.subTest(part=part):
                self.assertIn(part, ofl)

    def test_fonts_deploy_uploads_the_licence(self):
        recipe = fonts_deploy_recipe()
        self.assertRegex(recipe, r'aws s3 cp fonts/OFL\.txt\s*\\\s*\n\s*s3://\$\(S3_BUCKET\)/fonts/OFL\.txt')


if __name__ == '__main__':
    unittest.main()
