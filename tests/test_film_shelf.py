"""The front page's three short films (2026-12-22): each link, poster and title belongs to one film, and nothing plays here.

Bill picked a shelf of the channel's Shorts on 2026-12-19; this is layout B of Stitch's three, with pictures drawn for the
page (scripts/render_film_posters.mjs), not the films' covers. The films live on YouTube,
which no gate asks (a gate must not turn red on someone else's server), so FILMS below is what YouTube said on 22 Dec 2026
(its oEmbed title, its page's length in seconds). A film swapped or renamed is changed here and on the page together.

What a click counts as, and what a browser draws, is tests/one-postcode.mjs; the channel's own link is tests/test_youtube_channel_link.py.
"""
import html
import re
import shutil
import subprocess
from pathlib import Path

import pytest

NODE = shutil.which('node')
ROOT = Path(__file__).resolve().parent.parent
HOME = (ROOT / 'home' / 'index.html').read_text(encoding='utf-8')
SHELF = re.search(r'<section class="band" id="films".*?</section>', HOME, re.S).group(0)

FILMS = {
    '9IJ9PDAZ5kM': ("508,000 people live inside Heathrow's newest noise line. Check your street", 32),
    'PEEYjj1kbsk': ("Why Heathrow's planes over your street stop at 3pm", 33),
    'YbIACtK644s': ('How to tell if the cracks in your walls are subsidence', 50),
}
# Never on the shelf as they stand, and why.
LEFT_OUT = {
    '6LMlZLpBjKI': 'the DfT withdrew the report behind two of its figures on 17 Dec 2026',
    'yn3QR3Lg2_Q': 'its first line says the consultation closes on 22 December 2026',
}
CARD = re.compile(
    r'<li><a href="https://www\.youtube\.com/shorts/([\w-]{11})" data-short="([a-z-]+)">\s*'
    r'<span class="film-pic"><img src="/films/v1/([\w-]{11})\.webp" width="(\d+)" height="(\d+)" loading="lazy" decoding="async" alt="" />'
    r'<span class="film-time">(\d+) sec</span></span>\s*<span class="film-tag">([^<]+)</span>\s*<span class="film-title">([^<]+)</span>\s*</a></li>')
CARDS = CARD.findall(SHELF)


def plain(words):
    return html.unescape(words).replace('’', "'")


def test_every_card_is_one_film_whole():
    """Its link, its poster, its title and its length are the same film's: a card half swapped is a wrong promise."""
    assert SHELF.count('<li>') == len(CARDS) == len(FILMS)
    said = {link: (plain(title), int(seconds)) for link, _, _, _, _, seconds, _, title in CARDS}
    assert said == FILMS
    assert [c[0] for c in CARDS] == [c[2] for c in CARDS], 'a poster is another film\'s'
    names = [c[1] for c in CARDS]
    assert len(set(names)) == len(names), 'two films would count as one'


def test_the_heading_is_true():
    """ "Under a minute each, on YouTube", and what a viewing cannot show: a film that joins is judged by those words too."""
    assert '<p class="eyebrow">Under a minute each, on YouTube</p>' in SHELF
    assert '<h2 id="films-h">What a viewing won&rsquo;t tell you.</h2>' in SHELF
    assert all(int(c[5]) < 60 for c in CARDS)


def test_the_cards_are_a_list_to_an_iphone_too():
    """`list-style: none` takes the list away from VoiceOver in WebKit; the role gives it back (audit M-17, 2026-12-26)."""
    assert SHELF.count('<ul') == 1 and '<ul class="film-list" role="list">' in SHELF


def test_the_films_come_before_the_button():
    """In the markup, so a phone, a keyboard and a screen reader all meet the films first."""
    assert SHELF.index('</ul>') < SHELF.index('class="pill dark"')


def test_the_films_left_out_stay_out():
    for film, why in LEFT_OUT.items():
        assert f'/shorts/{film}' not in HOME, why


def test_a_figure_names_its_source_and_year():
    """The questions below the shelf say "Every figure names its source and its year", so a title with a count does too."""
    for _, _, _, _, _, _, tag, title in CARDS:
        if re.search(r'\d,\d{3}', title):
            assert re.search(r'\b[A-Z]{3,} 20\d\d$', plain(tag)), f'{plain(title)}: {plain(tag)}'


def webp_size(data):
    """Width and height of a lossy WebP, from its frame header."""
    assert data[:4] == b'RIFF' and data[8:16] == b'WEBPVP8 ', 'not a lossy WebP'
    return tuple(int.from_bytes(data[i:i + 2], 'little') & 0x3FFF for i in (26, 28))


def test_the_posters_exist_stay_small_and_are_uploaded():
    makefile = (ROOT / 'Makefile').read_text(encoding='utf-8')
    drift = (ROOT / 'scripts' / 'check_deploy_drift.sh').read_text(encoding='utf-8')
    maker = (ROOT / 'scripts' / 'render_film_posters.mjs').read_text(encoding='utf-8')
    rule = re.search(r'aws s3 sync home/films/ s3://\$\(S3_BUCKET\)/films/(?:[^\n]*\\\n)+?[^\n]*--include "\*\.webp"(?:[^\n]*\\\n)*[^\n]*', makefile)
    assert rule and 'immutable' in rule.group(0), 'no upload line for the posters'
    assert makefile.index('home/films/') < makefile.index('aws s3 cp home/index.html'), 'the page would ship before its posters'
    on_disk = {p.stem for p in (ROOT / 'home' / 'films' / 'v1').iterdir()}
    assert on_disk == set(FILMS), 'a poster with no card, or a card with no poster'
    for film, _, _, width, height, *_ in CARDS:
        data = (ROOT / 'home' / 'films' / 'v1' / f'{film}.webp').read_bytes()
        assert len(data) <= 60_000, f'{film}: {len(data)} bytes'
        assert webp_size(data) == (int(width), int(height)), film
        assert film in maker, f'{film} has no drawing in scripts/render_film_posters.mjs'
        assert f'home/films/v1/{film}.webp|films/v1/{film}.webp' in drift, f'{film} is uploaded and never compared'


@pytest.mark.skipif(not NODE, reason='node is not installed')
def test_the_picture_script_never_writes_over_a_picture(tmp_path):
    """Audit M-8, 2026-12-26: with no folder named it wrote straight over home/films/v1, which browsers hold as immutable, so
    a changed picture would have reached new visitors only. Asked on a folder of this test's own, never on the live one."""
    held = tmp_path / f'{next(iter(FILMS))}.webp'
    held.write_bytes(b'a picture already live')
    run = subprocess.run([NODE, str(ROOT / 'scripts' / 'render_film_posters.mjs'), str(tmp_path)],  # noqa: S603 - node with our own script
                         cwd=ROOT, capture_output=True, text=True, timeout=120)
    assert run.returncode == 1, run.stdout + run.stderr
    assert 'already holds' in run.stderr and 'a new folder' in run.stderr
    assert held.read_bytes() == b'a picture already live'
    assert [p.name for p in tmp_path.iterdir()] == [held.name], 'nothing may be written beside it either'
