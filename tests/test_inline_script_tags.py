r"""No inline script holds tag text a browser could fetch.

Chromium's preload scanner sometimes starts reading a page at a network read boundary INSIDE an inline script, and from
there reads the JavaScript as markup. Measured 2026-12-15 on the app's bundle: 2 of 40 loads asked for the literal
"/${BADGE_BASE}?postcode=${pc}" out of embedSnippet's template string, the scanner having started on the lines that
hold the 7th and 10th 64 KiB boundary of index.html; served as markup from every 16 KiB, the map's script asked for that
URL from 41 of 66 starts. Any <img src=...>, <link href=...> or the like in a script's text is such a request waiting
for its read. Write the tag's "<" as \x3c inside the string: the same text at runtime, and no tag in the source.
The story and the measurements: docs/lessons/architecture.md.
"""
import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]

# A tag a parser would fetch from: the element, then (before the tag closes) the attribute that names the URL.
FETCHABLE = re.compile(
    r'<(img|image|script|link|iframe|source|video|audio|embed|object|input|use|track)\b[^<>]*?'
    r'\b(src|href|srcset|poster|data|xlink:href)\s*=', re.I)
SCRIPT = re.compile(r'<script\b([^>]*)>(.*?)</script>', re.I | re.S)


def pages():
    listed = subprocess.run(['git', 'ls-files', '--cached', '--others', '--exclude-standard', '*.html'], cwd=ROOT,  # noqa: S603, S607  (git, fixed arguments)
                            capture_output=True, text=True, check=True).stdout
    return [ROOT / name for name in listed.splitlines() if not name.startswith('tests/')]


def inline_scripts(text):
    """Each inline script's body and the line it starts on (a script with src has no body to misread)."""
    for m in SCRIPT.finditer(text):
        if re.search(r'\bsrc\s*=', m.group(1)):
            continue
        yield m.group(2), text.count('\n', 0, m.start(2)) + 1


def test_the_pattern_knows_a_fetchable_tag_from_its_escape():
    caught = [
        '`<img src="${BADGE_BASE}?postcode=${pc}" ` +',
        '<img class="badge-preview" src="${BADGE_BASE}?postcode=${x}" width="220" />',
        "'<link rel=\"stylesheet\" href=\"/x.css\">'",
        '<source type="image/webp" srcset="a.webp">',
        '<use xlink:href="sprite.svg#i"/>',
    ]
    passed = [
        '`\\x3cimg src="${BADGE_BASE}?postcode=${pc}" ` +',
        "document.createElement('img').src = url",
        '<a href="https://underflight.app/">',
        'if (a <img && b > src) {}',
    ]
    assert [s for s in caught if not FETCHABLE.search(s)] == []
    assert [s for s in passed if FETCHABLE.search(s)] == []


def test_it_reads_the_maps_inline_script():
    # If the extractor read nothing, the gate below would pass on anything: the map's script is ~1 MB.
    bodies = [body for body, _ in inline_scripts((ROOT / 'index.html').read_text(encoding='utf-8'))]
    assert max(map(len, bodies)) > 500_000
    assert any('function embedSnippet' in b for b in bodies)


def test_no_inline_script_holds_a_fetchable_tag():
    found = []
    for page in pages():
        text = page.read_text(encoding='utf-8')
        for body, first in inline_scripts(text):
            for hit in FETCHABLE.finditer(body):
                line = first + body.count('\n', 0, hit.start())
                found.append(f'{page.relative_to(ROOT).as_posix()}:{line}: {text.splitlines()[line - 1].strip()[:100]}')
    assert found == [], 'write the "<" as \\x3c inside the string:\n' + '\n'.join(found)
