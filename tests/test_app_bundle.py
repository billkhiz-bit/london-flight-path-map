"""The iPhone app's bundle holds every file its page needs to start (iOS 1.0.22, 2026-12-14).

`mobile/scripts/copy-web.mjs` assembles the app's `www/` from the site, and Capacitor serves that folder as the
app's whole origin: a file it leaves out is a 404 inside the app, with nothing to fall back on. The fonts moved
onto the site on 2026-08-05 (`/fonts/`), the script never learnt to copy them, and nothing noticed: the app's
page asked for `/fonts/fonts.css` and fell back to the phone's plain fonts. Found by rendering the bundle the way
Codemagic builds it, from a fresh clone, before the 1.0.22 build.

This runs the REAL script into a new temporary folder (`COPY_WEB_OUT`), then looks there for every file the
page names to start: the service worker's shell list (`SHELL_ASSETS`, which the PWA will not install without),
every same-origin `<link>` / `<script>` and module import in index.html, and every font `fonts.css` points at.

Deliberately NOT checked: files the page fetches as it runs and can do without. The planes counts
(`data/planes/`, `data/planes-layer/`) are gitignored, so Codemagic's clone has none, and the page hides the
planes when they do not load: 1.0.22 ships without them (Bill's pick A, 2026-12-14). Reading them from the site
needs a CORS header on underflight.app's `/data/` first.
"""
import os
import re
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'mobile' / 'scripts' / 'copy-web.mjs'
NODE = shutil.which('node')


def shell_assets(sw: str) -> set[str]:
    """`SHELL_ASSETS` in sw.js, comments dropped; '/' is the index page."""
    block = re.search(r'const SHELL_ASSETS = \[(.*?)\];', sw, re.S)
    if not block:
        raise AssertionError('sw.js has no SHELL_ASSETS list')
    body = re.sub(r'//[^\n]*', '', block.group(1))
    return {'/index.html' if p == '/' else p for p in re.findall(r"'(/[^']*)'", body)}


def page_assets(html: str) -> set[str]:
    """Same-origin files index.html loads by name: <link>/<script> tags and module imports. Links to other
    PAGES (<a href>) are navigation, not part of the bundle."""
    out = set()
    for tag in re.findall(r'<(?:link|script)\b[^>]*>', html):
        m = re.search(r'\b(?:href|src)="(/(?!/)[^"#?]*)"', tag)
        if m:
            out.add('/index.html' if m.group(1) == '/' else m.group(1))
    out |= set(re.findall(r"""(?:\bimport\(\s*|\bfrom\s+)['"](/js/[^'"]+)['"]""", html))
    return out


def font_files(css: str) -> set[str]:
    """Every url() in fonts.css, resolved against /fonts/."""
    out = set()
    for ref in re.findall(r"""url\(\s*['"]?([^'")]+)['"]?\s*\)""", css):
        if ref.startswith(('data:', 'http:', 'https:')):
            continue
        out.add(ref if ref.startswith('/') else str(PurePosixPath('/fonts') / ref))
    return out


@unittest.skipIf(NODE is None, 'needs node on PATH to run mobile/scripts/copy-web.mjs')
class AppBundleTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp = Path(tempfile.mkdtemp(prefix='app-bundle-'))
        cls.www = cls.tmp / 'www'  # must not exist yet: the script refuses to empty a folder it was handed
        default = ROOT / 'mobile' / 'www'
        cls.default_before = default.stat().st_mtime_ns if default.exists() else None
        run = subprocess.run([NODE, str(SCRIPT)], cwd=ROOT, capture_output=True, text=True, timeout=180,  # noqa: S603 - node with our own script
                             env={**os.environ, 'COPY_WEB_OUT': str(cls.www)})
        cls.output = run.stdout + run.stderr
        cls.code = run.returncode

    @classmethod
    def tearDownClass(cls):
        shutil.rmtree(cls.tmp, ignore_errors=True)

    def test_the_script_builds_the_bundle_where_it_is_told(self):
        self.assertEqual(self.code, 0, self.output[-2000:])
        self.assertTrue((self.www / 'index.html').is_file(), 'no index.html in the bundle')
        # The app's own build folder is left alone (it is emptied and rebuilt only by `npm run build:web`).
        default = ROOT / 'mobile' / 'www'
        self.assertEqual(default.stat().st_mtime_ns if default.exists() else None, self.default_before)

    def test_the_parsers_find_what_the_page_names(self):
        # A parser that finds nothing passes every check below; these are read from the files, never typed.
        sw = (ROOT / 'sw.js').read_text(encoding='utf-8')
        html = (ROOT / 'index.html').read_text(encoding='utf-8')
        self.assertIn('/index.html', shell_assets(sw))
        stylesheets = {p for p in page_assets(html) if p.endswith('.css')}
        self.assertTrue(stylesheets, 'no stylesheet <link> found in index.html: the tag parser is broken')
        self.assertTrue({p for p in page_assets(html) if p.endswith('.js')}, 'no script found in index.html')

    def test_every_file_the_page_starts_with_is_in_the_bundle(self):
        self.assertEqual(self.code, 0, self.output[-2000:])
        sw = (ROOT / 'sw.js').read_text(encoding='utf-8')
        html = (ROOT / 'index.html').read_text(encoding='utf-8')
        needed = shell_assets(sw) | page_assets(html)
        sheet = self.www / 'fonts' / 'fonts.css'
        if '/fonts/fonts.css' in needed and sheet.is_file():
            needed |= font_files(sheet.read_text(encoding='utf-8'))
        missing = {p for p in needed if not (self.www / p.lstrip('/')).is_file()}
        self.assertEqual(missing, set(), 'the app would ask for these and get a 404: copy them in '
                                         'mobile/scripts/copy-web.mjs')


if __name__ == '__main__':
    unittest.main()
