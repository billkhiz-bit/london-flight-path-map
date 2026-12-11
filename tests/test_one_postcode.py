"""The front page's picture in "One street, taken apart" is of ONE place and ONE year of maps (2026-12-10).

The labels are written from the example's answer, so they follow every data roll. The picture cannot: its streets, its
road-noise map and its aircraft-noise map are drawn into the film. So the day the example moves to another postcode, or
DEFRA's noise maps move to another year, the film is a picture of something else under figures that look right. This is
red that day, and the answer is a new render (a new folder, home/one-postcode/v3), never a change here.

What a browser does with it is tests/one-postcode.mjs.
"""

import re
from html import unescape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
HOME = (ROOT / 'home' / 'index.html').read_text(encoding='utf-8')
FIGURE = re.search(r'<figure class="apart".*?</figure>', HOME, re.S).group(0)
WORDS = re.sub(r'\s+', ' ', unescape(re.sub(r'<[^>]+>', '', FIGURE)))
SERVED = sorted(set(re.findall(r'(?:data-film|src)="(/one-postcode/[^"]+)"', FIGURE)))  # the still twice: with and without scripts


def read(rel):
    return (ROOT / rel).read_text(encoding='utf-8')


def test_the_picture_is_of_the_example():
    example = re.search(r"EXAMPLE = .*?postcode: '([^']+)'", read('js/place-box.mjs'), re.S).group(1)
    assert re.search(r'data-pc="([^"]+)"', FIGURE).group(1) == example
    assert set(re.findall(r'\b[A-Z]{1,2}\d[A-Z\d]? \d[A-Z]{2}\b', WORDS + FIGURE)) == {example}


def test_the_label_says_where_the_picture_is_and_says_it_truly():
    """Bill's pick A (2026-12-10, claude.ai/artifact/FANjj59WNPG6C4SouzpiUj): the label names the landmark. TW9 3PZ is about
    15 m from Kew Gardens station (the site's stations file) and east of Kew Road, so it is NEAR the botanic gardens, never
    in them. The place is the example's, so a new example reds this with the rest of this file."""
    label = re.search(r'id="walkthrough".*?<p class="eyebrow">([^<]+)</p>', HOME, re.S).group(1)
    assert label == 'One postcode, near Kew Gardens, London', label
    assert re.search(r'id="ans-example"[^>]*data-place="Kew"', HOME)
    assert 'in Kew Gardens' not in HOME


def test_the_noise_maps_in_the_picture_are_the_year_the_api_answers_with():
    year = re.search(r"'defra-noise': '(\d{4})'", read('backend/lambdas/score/app.py')).group(1)
    assert f'Noise: DEFRA’s maps, modelled, {year}.' in WORDS


def test_no_figure_is_typed_into_the_picture():
    labels = re.search(r'<ul class="apart-labels".*?</ul>', FIGURE, re.S).group(0)
    text = unescape(re.sub(r'<[^>]+>', ' ', labels)).replace('TW9 3PZ', '')
    assert not re.search(r'[0-9]', text), text  # the subscript in NO2 is its own character


def test_every_source_drawn_is_credited_beside_it():
    for credit in (
        'counted from adsb.lol flight tracks (ODbL)',
        'Contains OS data © Crown copyright 2026.',
        '© OpenStreetMap contributors.',
        'Building heights: © Environment Agency copyright and/or database right 2022. All rights reserved.',
        'are illustrative.',
    ):
        assert credit in WORDS, credit


def test_openstreetmap_is_credited_without_a_press():
    """The OSM Foundation's attribution guidelines: nobody should have to interact to see it. The rest may open."""
    in_sight = re.sub(r'<details.*?</details>', '', FIGURE, flags=re.S)
    assert re.search(r'<a href="https://www\.openstreetmap\.org/copyright"[^>]*>(?:&copy;|©) OpenStreetMap</a>', in_sight)


def test_the_files_exist_stay_small_and_are_uploaded():
    assert sorted(Path(p).name for p in SERVED) == ['loop.mp4', 'still.webp']
    limits = {'.mp4': 800_000, '.webp': 80_000}
    makefile = read('Makefile')
    drift = read('scripts/check_deploy_drift.sh')
    for path in SERVED:
        file = ROOT / 'home' / path.lstrip('/')
        assert 0 < file.stat().st_size <= limits[file.suffix], f'{path}: {file.stat().st_size} bytes'
        assert f'home{path}|{path.lstrip("/")}' in drift, f'{path} is uploaded and never compared'
        rule = re.search(rf'aws s3 sync home/one-postcode/ s3://\$\(S3_BUCKET\)/one-postcode/(?:[^\n]*\\\n)+?[^\n]*--include "\*\{file.suffix}"(?:[^\n]*\\\n)*[^\n]*', makefile)
        assert rule and 'immutable' in rule.group(0), f'no upload line for *{file.suffix}'


def test_the_film_is_read_start_first():
    """The index (moov) sits before the frames (mdat), or a browser must fetch the whole film to show the first one."""
    data = (ROOT / 'home' / next(p for p in SERVED if p.endswith('.mp4')).lstrip('/')).read_bytes()
    assert 0 < data.find(b'moov') < data.find(b'mdat')


def test_the_page_may_play_the_film_it_fetched():
    """The film is fetched whole, then shown from the browser's own copy (blob:), which default-src 'self' refuses."""
    policy = re.search(r'http-equiv="Content-Security-Policy" content="([^"]+)"', HOME).group(1)
    assert "media-src 'self' blob:;" in policy
