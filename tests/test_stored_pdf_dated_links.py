"""A stored PDF cannot drop a dated link by itself (docs/lessons/front-page-and-site.md, 2026-11-03).

The live street report's haveYourSay() (js/street_report.mjs) leaves a link out the day after its `until`, but a PDF
generated before that day goes on printing it. Until 2026-12-14 that rule was prose only: the sample street report
(home/reports/sample-street-report-kew.pdf, page 2) said "Heathrow's expansion consultation, open until 22 December",
and nothing would have turned red on 23 December. Rehearsed that day: every built page closes by its builder's
--write; this file is the gate for the one surface no builder rewrites.

Every PDF the Makefile uploads (test_public_wording.published_pdfs(), never a list typed here) is read against
HAVE_YOUR_SAY's dated links, on the UTC day, as haveYourSay() reads it. Red means: regenerate the sample
(address_noise_report.mjs --sample), then build_report_still.py --write, then home-deploy.
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
import unicodedata
from datetime import UTC, datetime
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_public_wording import pdf_text, published_pdfs  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
REGISTRY = ROOT / 'js' / 'street_report.mjs'
# Curly quotes to straight, the soft hyphen (U+00AD) out; ligatures are NFKC's.
FOLD = str.maketrans({'\u2018': "'", '\u2019': "'", '\u201c': '"', '\u201d': '"', '\u00ad': None})


def registry_block(source: str) -> str:
    block = re.search(r'export const HAVE_YOUR_SAY = \{(.*?)\n\};', source, re.S)
    assert block, 'HAVE_YOUR_SAY not found in js/street_report.mjs'
    return block.group(1)


def dated_links(module: Path = REGISTRY) -> list[tuple[str, str]]:
    """[(link text, its last open day)] for every HAVE_YOUR_SAY entry that carries an `until`, as the MODULE holds it.

    node imports the module and prints the registry as JSON (audit M-3, 2026-12-17): read off the source by a pattern,
    an escaped character (`'Heathrow\\'s ...'`, a `\\u2019`) kept its backslash, which no PDF prints, so the gate
    would have passed on a PDF still printing the link. Read the holder, never its spelling.
    """
    script = ('const { HAVE_YOUR_SAY } = await import(process.argv[1]);'
              'process.stdout.write(JSON.stringify(HAVE_YOUR_SAY));')
    out = subprocess.run(  # noqa: S603 - node with our own fixed script
        ['node', '--input-type=module', '-e', script, module.resolve().as_uri()],  # noqa: S607 - node from PATH, as preflight runs it
        cwd=ROOT, capture_output=True, text=True, encoding='utf-8', check=True,
    ).stdout
    return [(e['text'], e['until']) for entries in json.loads(out).values() for e in entries if 'until' in e]


def stale_lines(links: list[tuple[str, str]], text: str, today: str) -> list[str]:
    """The dated links past their last open day (`today` > until, both YYYY-MM-DD) that `text`, a PDF's extracted
    text, still prints; [] when none.

    Compared with ALL whitespace taken out of both sides (Bill's pick A, 2026-12-14): an extractor breaks lines where
    the layout wraps, and pypdf splits words it kerns ("22 Decem ber"), so an exact or space-collapsed match would
    miss the line and pass. A link's text is long enough that squashed it cannot match by chance. Typography is
    folded the same way on both sides (code review, same day): a ligature (NFKC), a curly quote, a soft hyphen, each
    of which a regenerated PDF could print where the registry types plain text, and the gate would pass unseen.
    """
    def squash(s: str) -> str:
        s = unicodedata.normalize('NFKC', s).translate(FOLD)
        return re.sub(r'\s+', '', s)

    printed = squash(text)
    return [link for link, until in links if today > until and squash(link) in printed]


def utc_today() -> str:
    return datetime.now(UTC).strftime('%Y-%m-%d')


# ----------------------------------------------------------------- the registry is read, not retyped

def test_every_dated_entry_is_read():
    """A dated entry the pattern misses would make the gate below pass by reading nothing (a check that cannot fail)."""
    block = registry_block(REGISTRY.read_text(encoding='utf-8'))
    assert len(dated_links()) == block.count('until:'), (
        'an entry carries `until:` that dated_links() did not return: every dated entry must reach the gate')


def test_the_registry_is_read_as_its_values_however_it_is_spelt(tmp_path):
    """Both quote styles and both escapes come out as the text a PDF prints (M-3): `\\'` and `\\u2019` were kept with
    their backslash, so a PDF printing the link passed."""
    module = tmp_path / 'registry.mjs'
    module.write_text(
        "export const HAVE_YOUR_SAY = {\n  LHR: [\n"
        "    { text: \"Heathrow's consultation, open until 22 December\", href: 'https://example.org/a', until: '2026-12-22' },\n"
        "    { text: 'a plain link', href: 'https://example.org/b' },\n"
        "    { text: 'Heathrow\\'s second, open until 5 January', href: 'https://example.org/c', until: '2027-01-05' },\n"
        "  ],\n  LCY: [\n"
        "    { text: 'London City\\u2019s, open until 3 March', href: 'https://example.org/d', until: '2027-03-03' },\n"
        "  ],\n};\n", encoding='utf-8')
    links = dated_links(module)
    assert links == [("Heathrow's consultation, open until 22 December", '2026-12-22'),
                     ("Heathrow's second, open until 5 January", '2027-01-05'),
                     ('London City\u2019s, open until 3 March', '2027-03-03')]
    printed = "Have your say Heathrow's second, open until 5 January and London City's, open until 3 March"
    assert stale_lines(links, printed, '2027-03-04') == ["Heathrow's second, open until 5 January",
                                                         'London City\u2019s, open until 3 March']


# ----------------------------------------------------------------- the rule

LINK = ("Heathrow's expansion consultation, open until 22 December", '2026-12-22')


def test_its_last_day_is_still_open():
    assert stale_lines([LINK], f'Have your say {LINK[0]}', '2026-12-22') == []


def test_the_day_after_it_reds():
    assert stale_lines([LINK], f'Have your say {LINK[0]} contact Heathrow about noise', '2026-12-23') == [LINK[0]]


def test_a_link_wrapped_across_lines_still_reds():
    """pdfium and pypdf break a line where the layout wraps it: a wrapped link must not slip past."""
    wrapped = "Have your say Heathrow's expansion consultation, open\r\nuntil 22 December"
    assert stale_lines([LINK], wrapped, '2026-12-23') == [LINK[0]]


def test_a_word_split_by_the_extractor_still_reds():
    """pypdf reads the real sample as "open until 22 Decem ber" (checked 2026-12-14): an exact match would never find
    it, and the gate would pass on 23 December with the PDF still saying it."""
    split = "Have your say Heathrow's expansion consultation, open until 22 Decem ber\ncontact Heathrow about noise"
    assert stale_lines([LINK], split, '2026-12-23') == [LINK[0]]


@pytest.mark.parametrize(('typed', 'printed'), [
    (LINK[0], "Heathrow\u2019s expansion consultation, open until 22 December"),
    (LINK[0], "Heathrow's expansion consul\u00adtation, open until 22 December"),
    ('The final consultation, open until 22 December', 'The \ufb01nal consultation, open until 22 December'),
], ids=['curly-apostrophe', 'soft-hyphen', 'fi-ligature'])
def test_typography_the_pdf_may_print_still_reds(typed, printed):
    """What a PDF may print where the registry types plain text: each must still be found."""
    assert stale_lines([(typed, '2026-12-22')], f'Have your say {printed}', '2026-12-23') == [typed]


def test_a_pdf_without_the_link_is_fine():
    assert stale_lines([LINK], 'Have your say contact Heathrow about noise', '2026-12-23') == []


# ----------------------------------------------------------------- every published PDF

@pytest.mark.parametrize('path', published_pdfs())
def test_no_published_pdf_prints_an_expired_link(path):
    pytest.importorskip('pypdf', reason='pypdf reads the PDFs (in ci.yml\'s pip line)')
    stale = stale_lines(dated_links(), pdf_text(path), utc_today())
    assert not stale, (f'{path} still prints {stale}, closed since its `until`: regenerate it '
                       '(address_noise_report.mjs --sample), then build_report_still.py --write, then home-deploy')
