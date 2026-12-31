"""Planes overhead by postcode district, as pages a search engine reads (2026-10-28).

`scripts/build_planes_pages.py` writes /planes-overhead/<district>/ from the planes files the front page reads. These
tests hold, on synthetic districts: a sector read in bands, an edge postcode counted in a band when both its ends are
in it and "on an edge" only when they are not (Bill's option C); the line above a table naming the busiest figure; a
postcode the files do not list under an airport read as under 1, never as missing; which districts get no page
(under PAGE_FROM, mostly outside the covered councils, mostly large users, too few postcodes); an airport under
PAGE_FROM given one line, never a table; labels and airport names read from the site's own modules, and the per-day
wording equal to js/planes.mjs; and --check catching a missing, stale or extra page and a manifest or sitemap out of
step, with each sitemap date the day its page last changed. Offline only (Node for the wording parity).
"""
import importlib.util
import json
import re
import shutil
import subprocess
import sys
from collections import Counter
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[1]


def _load(name):
    if name in sys.modules:
        return sys.modules[name]
    spec = importlib.util.spec_from_file_location(name, REPO / 'scripts' / f'{name}.py')
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


bpp = _load('build_planes_pages')
ORDER = [('westerly', 'Flying west'), ('mixed', 'Both ways'), ('easterly', 'Flying east')]
META = {
    'classes': ['westerly', 'easterly', 'mixed'],
    'airports': {code: {'share_pct': {'westerly': 56, 'easterly': 29, 'mixed': 15}, 'months': ['202601', '202608']}
                 for code in ('LCY', 'LHR')},
    'definition': 'Overhead means more than halfway up the sky.', 'direction_rule': 'A day counts as one way.',
    'postcodes_rule': 'PO boxes are left out.',
    'credits': ['Flight tracks: adsb.lol (ODbL 1.0)'], 'licence': 'Open Database License (ODbL) 1.0',
}
NAMES = {'LHR': 'Heathrow', 'LCY': 'London City'}


def _district(name='TW9', n=30, lhr=(317, 2, 190), lcy=None):
    """A district file: n postcodes in sectors 1 and 2, each under LHR (and LCY, if given) with the same figures."""
    pcs = [f'{name} {1 + k % 2}A{chr(65 + k // 2)}' for k in range(n)]
    listed = {pc: {**({'LHR': list(lhr)} if lhr else {}), **({'LCY': list(lcy)} if lcy else {})} for pc in pcs}
    return {'district': name, 'postcodes': {pc: v for pc, v in listed.items() if v},
            'none': [pc for pc, v in listed.items() if not v], 'approx': [], 'other': []}


def _ctx(n):
    return {'lads': Counter({'E09000027': n}), 'city': 'london', 'at': (0.0, 0.0)}


def test_a_districts_councils_come_from_the_postcodes_its_figures_count(tmp_path):
    """Audit I-3 (2026-11-12): PO boxes are left out of the figures (rule A), so they must not name a district's councils
    either. SW1P listed Wandsworth through the Nine Elms mail centre's boxes; every postcode its figures count is
    Westminster's. The large users move the district's centre too, so `at` is taken from homes only."""
    np = pytest.importorskip('numpy')
    homes = [f'SW1P {k}AA' for k in range(1, 5)]
    boxes = [f'SW1P {k}XX' for k in range(1, 4)]
    path = tmp_path / 'averages.npz'
    np.savez(path, postcode=np.array(homes + boxes), lad=np.array(['E09000033'] * 4 + ['E09000032'] * 3),
             city=np.array(['london'] * 7), easting=np.array([100.0] * 4 + [900.0] * 3), northing=np.array([0.0] * 7))
    plain = bpp.district_context(path)
    assert set(plain['SW1P']['lads']) == {'E09000033', 'E09000032'}, 'without the rule, the boxes name Wandsworth'
    ruled = bpp.district_context(path, skip=frozenset(boxes))
    assert dict(ruled['SW1P']['lads']) == {'E09000033': 4}, 'with it, only the councils of counted postcodes'
    assert ruled['SW1P']['at'] == (100.0, 0.0), "the district's centre is its homes'"


def test_the_build_reads_the_large_users_from_nspl():
    """inputs() passes rule A's own list (adsb_postcode_averages.large_users), never a copy of it."""
    src = (REPO / 'scripts' / 'build_planes_pages.py').read_text(encoding='utf-8')
    body = src[src.index('def inputs('):src.index('MANIFEST = ')]
    assert 'skip=pa.large_users(' in body and 'import adsb_postcode_averages as pa' in body


# ----------------------------------------------------------------- the reading (option C)

def test_a_sector_is_counted_in_bands():
    figs = [317, 317, [2, 317], [150, 317], '<1', 5, 0, 40, ['<1', 4]]
    assert ', '.join(bpp.sector_parts(figs)) == '3 at 100+, 1 at 10 to 99, 1 on an edge, 4 under 10'


def test_a_cell_is_one_band_per_line_and_counts_carry_commas():
    assert bpp.sector_parts([5] * 1108 + [317]) == ['1 at 100+', '1,108 under 10']  # SK8 west read "1108" (28 Oct)


def test_an_edge_counts_in_a_band_when_both_its_ends_are_in_it():
    assert ', '.join(bpp.sector_parts([[150, 317]])) == '1 at 100+'
    assert ', '.join(bpp.sector_parts([[12, 60]])) == '1 at 10 to 99'
    assert ', '.join(bpp.sector_parts([[0, 9]])) == '1 under 10'
    assert ', '.join(bpp.sector_parts([[9, 20], [60, 120]])) == '2 on an edge'


def test_the_line_above_a_table_names_the_busiest_figure():
    assert bpp.day_figure([317, [2, 318], '<1']) == (318, bpp.sector_parts([317, [2, 318], '<1']), 3)
    assert bpp.day_headline(bpp.day_figure([317, [2, 318], '<1'])) == 'Up to 318'
    assert bpp.day_headline(bpp.day_figure(['<1', 0])) == 'Under 1'


def test_a_postcode_not_listed_under_an_airport_reads_under_one():
    f = {'postcodes': {'A1 1AA': {'LHR': [5, 1, 2]}, 'A1 1AB': {'LCY': [12, 0, 3]}}, 'none': ['A1 1AD']}
    figs = bpp.figures_by_airport(f)
    assert figs['LHR'] == {'A1 1AA': [5, 1, 2], 'A1 1AB': ['<1'] * 3, 'A1 1AD': ['<1'] * 3}
    assert figs['LCY'] == {'A1 1AA': ['<1'] * 3, 'A1 1AB': [12, 0, 3], 'A1 1AD': ['<1'] * 3}


# ----------------------------------------------------------------- which districts

def test_which_districts_get_no_page_and_why():
    page = _district(n=30)
    assert bpp.verdict(page, (40, 0)) is None
    assert 'busiest postcode 9 a day' in bpp.verdict(_district(n=30, lhr=(9, 1, [2, 9])), (40, 0))
    assert 'in the covered councils' in bpp.verdict(page, (61, 0))  # 30 of 61: under half
    # Measured postcodes leave the large users out (rule A, 2026-11-10): 30 small users of 61, 31 of them large users.
    assert 'large users' in bpp.verdict(page, (61, 31))
    # Its 35 post boxes are not postcodes "outside the covered councils": 30 of its 35 small users is coverage.
    assert bpp.verdict(page, (70, 35)) is None
    assert 'postcodes measured' in bpp.verdict(_district(n=bpp.MIN_POSTCODES - 1), (bpp.MIN_POSTCODES - 1, 0))
    # An edge whose TOP reaches PAGE_FROM is a postcode shown PAGE_FROM a day (reaches_one's rule).
    assert bpp.verdict(_district(n=30, lhr=([2, 10], 0, 0)), (30, 0)) is None


def test_more_measured_than_nspl_lists_is_the_wrong_edition():
    with pytest.raises(SystemExit, match="not the averages' edition"):
        bpp.verdict(_district(n=30), (29, 0))


# ----------------------------------------------------------------- what a page says

def _page(f, live=None, nearby=('TW10',), large=0):
    n = len(f['postcodes']) + len(f['none'])
    m = bpp.model(f['district'], f, META, _ctx(n), ((live or n) + large, large), NAMES, list(nearby), ORDER)
    return m, bpp.render(m)


def test_a_page_says_its_left_out_post_boxes_never_as_unmeasured():
    # SW1P after rule A (2026-11-10): 422 of 752 live postcodes measured, the other 330 large users. The page said
    # "422 of its 752 postcodes measured, the ones in Westminster and Wandsworth": the post boxes read as elsewhere.
    m, html = _page(_district(n=30, lhr=(317, 2, 190)), large=33)
    assert m['live'] == 30 and m['large'] == 33
    assert 'All 30 of its postcodes measured (33 PO boxes and other large-user postcodes left out)' in html
    assert 'of its 63 postcodes' not in html
    _, one = _page(_district(n=30, lhr=(317, 2, 190)), large=1)
    assert '(1 PO box or other large-user postcode left out)' in one
    _, none = _page(_district(n=30, lhr=(317, 2, 190)))
    assert 'large-user' not in none


def test_a_quiet_airport_gets_one_line_not_a_table():
    m, html = _page(_district(n=30, lhr=(317, 2, 190), lcy=(3, 1, 2)))
    assert [t['code'] for t in m['tables']] == ['LHR']
    assert m['also'] == [{'name': 'London City', 'most': '3 a day'}]
    assert '<h2 id="lhr">From Heathrow</h2>' in html and 'From London City' not in html
    assert "London City, at most 3 a day over any postcode in " + m['district'] in html


def _lead(html: str) -> str:
    return html[html.index('<div class="lead">'):html.index('</div>', html.index('<div class="lead">'))]


def test_the_answer_comes_first_the_busiest_kind_of_day_large():
    # Bill's yes, 2026-12-31: a phone's first figure was 726 px down, past the postcode box and the news line.
    _, html = _page(_district(n=30, lhr=(317, 2, 190)))
    lead = _lead(html)
    assert html.index('</h1>') < html.index('<div class="lead">') < html.index('<p class="sub">') < html.index('<form')
    assert '<p class="lead-fig"><b>Up to 317</b> planes a day from Heathrow when it flies west, ' in lead
    kinds = [label for _, label in ORDER]
    said = re.findall(r'<li><b>(.*?)</b> (.*?), (\d+)% of days</li>', lead)
    assert len(said) == len(kinds) - 1 and {'Up to 2', 'Up to 190'} == {figure for figure, _, _ in said}
    shares = [int(x) for x in re.findall(r'(\d+)% of days', lead)]
    assert sorted(shares) == sorted(META['airports']['LHR']['share_pct'][kind] for kind, _ in ORDER)
    # Each figure is one the section below splits by postcode: the lead can say nothing the page does not show.
    big = re.findall(r'<p class="big">(.*?)</p>', html)
    assert sorted(re.findall(r'<b>(.*?)</b>', lead)) == sorted(big)


def test_the_lead_is_the_busiest_day_even_when_that_is_the_easterly_one():
    _, html = _page(_district(n=30, lhr=(2, 166, 75)))
    # The figures are held in the order of meta['classes']; the second is the 166.
    way = dict(ORDER)[META['classes'][1]].lower().removeprefix('flying ')
    assert f'<b>Up to 166</b> planes a day from Heathrow when it flies {way}, ' in _lead(html)


def test_a_day_nobody_measured_is_never_the_lead_and_never_a_zero():
    lead = _lead(_page(_district(n=30, lhr=(None, 2, 190)))[1])
    assert '<p class="lead-fig"><b>Up to 190</b>' in lead and '<li><b>Not measured</b>' in lead


def test_a_second_airport_is_named_with_its_own_figure_and_never_added():
    m, html = _page(_district(n=30, lhr=(317, 2, 190), lcy=(3, 85, 40)))
    lead = _lead(html)
    assert [t['code'] for t in m['tables']] == ['LHR', 'LCY']
    assert '<p class="lead-more">Also over here: <a href="#lcy">London City</a>, up to 85 a day when it flies ' in lead
    assert '<h2 id="lcy">' in html and '402' not in lead and '507' not in lead
    assert 'lead-more">' not in _lead(_page(_district(n=30, lhr=(317, 2, 190)))[1])


def test_a_page_reads_its_sectors_and_says_how_much_was_measured():
    f = _district(n=30, lhr=([2, 317], 2, 190))
    m, html = _page(f, live=40)
    assert [row[0] for row in m['tables'][0]['rows']] == ['TW9 1', 'TW9 2']
    assert '<td><span>15 on an edge</span><div class="bands"' in html  # west: every postcode an edge across the bands
    assert '30 of its 40 postcodes measured, the ones in Richmond upon Thames' in html
    assert 'On an edge: the postcode is on the edge of a flight path' in html
    assert '<form class="check" action="/" method="get">' in html and 'name="postcode"' in html
    assert '<link rel="canonical" href="https://underflight.app/planes-overhead/tw9/" />' in html
    assert '<a href="/area/london/richmond-upon-thames/">' in html
    assert '<a href="/planes-overhead/tw10/">TW10</a>' in html
    # one script that runs (the counter) and one that does not: the breadcrumb for search engines (2026-11-02)
    assert html.count('<script') == 2 and html.count('<script type="application/ld+json">') == 1
    assert '<script type="module" src="/js/count.mjs"></script>' in html


def test_the_edge_note_only_where_a_cell_says_on_an_edge():
    _, html = _page(_district(n=30, lhr=([150, 317], 2, 190)))  # ranges, all inside 100+
    assert 'on an edge' not in html.lower()


def test_labels_and_names_are_read_from_the_site():
    assert bpp.kinds() == ORDER
    names = bpp.airport_names()
    for code in ('BHX', 'BRS', 'EMA', 'LBA', 'LCY', 'LGW', 'LHR', 'LTN', 'MAN', 'STN'):
        assert names.get(code), code
    assert names['LHR'] == 'Heathrow'


def test_a_changed_kinds_line_stops_the_build(tmp_path):
    js = tmp_path / 'planes.mjs'
    js.write_text("const KINDS = [['westerly', 'Flying west', 'west']];\n", encoding='utf-8')
    with pytest.raises(SystemExit, match='changed shape'):
        bpp.kinds(js)


@pytest.mark.skipif(shutil.which('node') is None, reason='Node is not installed: the wording parity cannot run')
def test_per_day_and_period_say_what_the_front_page_says():
    values = [None, 0, '<1', 1, 317, [0, 4], ['<1', 9], [2, 317], [150, 317]]
    months = [['202601', '202608'], ['202511', '202602']]
    js = (f"import {{ perDay, period }} from '{(REPO / 'js' / 'planes.mjs').as_uri()}';\n"
          f'console.log(JSON.stringify([{json.dumps(values)}.map(perDay), {json.dumps(months)}.map(period)]));')
    run = subprocess.run(['node', '--input-type=module', '-e', js], capture_output=True, text=True,  # noqa: S603, S607
                         encoding='utf-8', check=True, cwd=REPO)
    said_js, periods_js = json.loads(run.stdout)
    assert [bpp.per_day(v) for v in values] == said_js
    assert [bpp.period(m) for m in months] == periods_js


# ----------------------------------------------------------------- write and check

def _pages():
    return {'planes-overhead/index.html': '<p>index</p>\n',
            'planes-overhead/tw9/index.html': '<p>TW9 £ °</p>\n',
            'planes-overhead/tw10/index.html': '<p>TW10</p>\n'}


def test_check_finds_every_way_out_of_step(tmp_path):
    pages = _pages()
    bpp.write(pages, root=tmp_path, today='2026-10-28')
    assert bpp.check(pages, root=tmp_path) == []

    (tmp_path / 'planes-overhead/tw9/index.html').write_text('<p>typed in</p>\n', encoding='utf-8')
    assert 'stale: planes-overhead/tw9/index.html' in bpp.check(pages, root=tmp_path)
    bpp.write(pages, root=tmp_path, today='2026-10-28')

    (tmp_path / 'planes-overhead/tw10/index.html').unlink()
    assert 'missing: planes-overhead/tw10/index.html' in bpp.check(pages, root=tmp_path)
    bpp.write(pages, root=tmp_path, today='2026-10-28')

    extra = tmp_path / 'planes-overhead/xx1/index.html'
    extra.parent.mkdir()
    extra.write_text('<p>old</p>\n', encoding='utf-8')
    assert 'no longer built: planes-overhead/xx1/index.html' in bpp.check(pages, root=tmp_path)
    bpp.write(pages, root=tmp_path, today='2026-10-28')
    assert not extra.parent.exists()

    sitemap = tmp_path / 'sitemap-planes.xml'
    sitemap.write_text(sitemap.read_text(encoding='utf-8').replace('tw10', 'tw11'), encoding='utf-8')
    assert 'sitemap-planes.xml does not match the manifest' in bpp.check(pages, root=tmp_path)

    changed = {**pages, 'planes-overhead/tw10/index.html': '<p>TW10, rolled</p>\n'}
    assert 'planes-pages-manifest.json does not match the built pages' in bpp.check(changed, root=tmp_path)


def test_a_sitemap_date_is_the_day_its_page_last_changed(tmp_path):
    pages = _pages()
    bpp.write(pages, root=tmp_path, today='2026-10-28')
    bpp.write({**pages, 'planes-overhead/tw10/index.html': '<p>TW10, rolled</p>\n'}, root=tmp_path,
              today='2026-11-15')
    manifest = json.loads((tmp_path / 'data/planes-pages-manifest.json').read_text(encoding='utf-8'))
    assert manifest['planes-overhead/tw9/index.html']['changed'] == '2026-10-28'
    assert manifest['planes-overhead/tw10/index.html']['changed'] == '2026-11-15'
    sitemap = (tmp_path / 'sitemap-planes.xml').read_text(encoding='utf-8')
    locs = [line.split('<loc>')[1].split('</loc>')[0] for line in sitemap.splitlines() if '<loc>' in line]
    assert locs == ['https://underflight.app/planes-overhead/', 'https://underflight.app/planes-overhead/tw9/',
                    'https://underflight.app/planes-overhead/tw10/']
    assert '/tw9/</loc><lastmod>2026-10-28<' in sitemap and '/tw10/</loc><lastmod>2026-11-15<' in sitemap


# ----------------------------------------------------------------- the area pages' links (2026-11-01)

def _lads(**shares):
    return {'lads': Counter(shares), 'city': 'london', 'at': (0.0, 0.0)}


def test_a_district_is_linked_from_each_council_holding_a_tenth_of_it():
    ctx = {'TW4': _lads(E09000018=85, E09000027=15),  # split: linked from both sides
           'TW3': _lads(E09000018=100),
           'UB2': _lads(E09000009=95, E09000018=5)}   # grazes Hounslow: linked from Ealing only
    index = bpp.council_index(['TW4', 'TW3', 'UB2'], ctx)
    assert index['councils'] == {'E09000009': ['UB2'], 'E09000018': ['TW3', 'TW4'], 'E09000027': ['TW4']}
    assert index['link_from'] == bpp.LINK_FROM == 0.10


def test_a_tenth_exactly_is_linked_and_just_under_is_not():
    on = bpp.council_index(['TW1'], {'TW1': _lads(E09000027=90, E09000018=10)})['councils']
    under = bpp.council_index(['TW1'], {'TW1': _lads(E09000027=91, E09000018=9)})['councils']
    assert on == {'E09000018': ['TW1'], 'E09000027': ['TW1']}
    assert under == {'E09000027': ['TW1']}


def test_only_districts_with_a_page_are_linked_in_postcode_order():
    ctx = {d: _lads(E09000027=50) for d in ('TW10', 'TW9', 'TW2', 'TW15')}
    index = bpp.council_index(['TW10', 'TW9', 'TW2'], ctx)  # TW15 has no page
    assert index['councils'] == {'E09000027': ['TW2', 'TW9', 'TW10']}


def test_check_councils_finds_a_missing_or_stale_index_and_ignores_line_endings(tmp_path):
    index = bpp.council_index(['TW9'], {'TW9': _lads(E09000027=40)})
    path = tmp_path / 'planes-districts-by-council.json'
    assert bpp.check_councils(index, path) == ['missing: data/planes-districts-by-council.json']
    path.write_bytes(bpp.councils_text(index).replace('\n', '\r\n').encode('utf-8'))  # a Windows checkout
    assert bpp.check_councils(index, path) == []
    moved = bpp.council_index(['TW9', 'TW10'], {'TW9': _lads(E09000027=40), 'TW10': _lads(E09000027=40)})
    assert 'does not match the built pages' in bpp.check_councils(moved, path)[0]


# ----------------------------------------------------------------- the index, grouped by council (2026-11-01)

def _elsewhere():
    """A council outside London, read from the registry (never typed), for a second city region."""
    return next(lad for lad, (city, _) in sorted(bpp.area.app.LAD_TO_BOROUGH.items()) if city != 'london')


def _index_page(ctx):
    models = [{'district': d, 'periods': ['January to August 2026']} for d in ctx]
    return bpp.render_index(models, bpp.council_index(list(ctx), ctx))


def _councils_listed(page):
    """{council: [district links]} from the index's own list items."""
    return {m.group(1): re.findall(r'<a href="/planes-overhead/([a-z0-9]+)/">', m.group(2))
            for m in re.finditer(r'<li><strong>([^<]+)</strong> (.*?)</li>', page)}


def test_the_index_lists_each_district_under_each_council_holding_a_tenth_of_it():
    away = _elsewhere()
    page = _index_page({'TW4': _lads(E09000018=85, E09000027=15), 'TW3': _lads(E09000018=100),
                        'UB2': _lads(E09000009=95, E09000018=5), 'XX1': _lads(**{away: 100})})
    listed = _councils_listed(page)
    assert listed['Hounslow'] == ['tw3', 'tw4']          # postcode order, lower-case paths
    assert listed['Richmond upon Thames'] == ['tw4']     # the boundary district under both
    assert listed['Ealing'] == ['ub2']                   # UB2 grazes Hounslow (5%): Ealing only
    assert listed[bpp.area.app.LAD_TO_BOROUGH[away][1]] == ['xx1']
    # Every district with a page is linked at least once, so a search engine still reaches all of them.
    assert {d for ds in listed.values() for d in ds} == {'tw3', 'tw4', 'ub2', 'xx1'}


def test_the_jump_list_names_each_city_region_heading_on_the_page():
    page = _index_page({'TW3': _lads(E09000018=100), 'XX1': _lads(**{_elsewhere(): 100})})
    jump = re.search(r'<nav class="jump"[^>]*>(.*?)</nav>', page).group(1)
    targets = re.findall(r'href="#([a-z0-9-]+)"', jump)
    assert targets == re.findall(r'<h2 id="([a-z0-9-]+)">', page)
    assert len(targets) == 2 and targets == sorted(targets)
    assert '<form class="check" action="/" method="get">' in page  # the postcode box above it


def test_the_index_stops_rather_than_drop_a_district_or_link_a_missing_page():
    ctx = {'TW3': _lads(E09000018=100)}
    with pytest.raises(ValueError, match='under no council'):
        bpp.render_index([{'district': 'TW3', 'periods': []}, {'district': 'TW9', 'periods': []}],
                         bpp.council_index(['TW3'], ctx))
    with pytest.raises(ValueError, match='no page'):
        bpp.render_index([], bpp.council_index(['TW3'], ctx))


def test_the_index_never_says_how_often_planes_pass():
    wording = _load_wording()
    page = _index_page({'TW3': _lads(E09000018=100), 'TW4': _lads(E09000018=60, E09000027=40)})
    for pattern in wording.FREQUENCY:
        assert not re.search(pattern, page, re.IGNORECASE), pattern


# ----------------------------------------------------------------- the consultation pack (2026-11-01)

LINK = 'https://www.heathrow.com/expansion/consultation'
OPEN = {'href': LINK, 'until': '2026-12-22'}
HOUNSLOW = 'E09000018'


def _model(name, lads, lhr=(317, 2, 190), lcy=None, n=30):
    f = _district(name, n=n, lhr=lhr, lcy=lcy)
    ctx = {'lads': Counter(lads), 'city': 'london', 'at': (0.0, 0.0)}
    return bpp.model(name, f, META, ctx, (n, 0), NAMES, [], ORDER), ctx


def _facts(drop=()):
    """build_area_pages.gather()'s shape: the four the pack repeats, and a price it must not."""
    facts = [{'label': 'Aircraft noise band', 'value': 'Severe', 'note': 'Estimated from the routes'},
             {'label': 'Road noise', 'value': 'Moderate', 'note': None},
             {'label': 'Air quality', 'value': 'Moderate', 'note': None},
             {'label': 'Flood risk', 'value': 'Low', 'note': None},
             {'label': 'Average price', 'value': '£528,051', 'note': None}]
    sources = ['Aviation noise context: DEFRA', 'Flight routes: UK AIP (NATS)', 'Road noise: DEFRA road',
               'Air quality: DEFRA PCM', 'Flood risk: EA', 'Prices: HM Land Registry']
    return {'facts': [f for f in facts if f['label'] not in drop], 'sources': sources}


# THE BAND BAR (declutter, 2026-11-03): a cell SHOWS the busiest band it reaches and draws every band as one bar,
# each band's width its count; the bar's label says every count. Still bands, never a middle figure.

def test_a_cell_shows_its_busiest_band_and_draws_every_band():
    html = bpp.cell_html(['up to 317 a day', '137 at 100+', '1,200 on an edge', '450 under 10'], top=True)
    assert re.findall(r'<span(?: class="top")?>(.*?)</span>', html) == ['up to 317 a day', '137 at 100+']
    assert html.startswith('<span class="top">up to 317 a day</span>')
    assert re.findall(r'<i class="(b\w+)" style="flex-grow:(\d+)"></i>', html) == \
        [('b100', '137'), ('bedge', '1200'), ('b0', '450')]  # each width its count, the thousands comma gone
    label = re.search(r'aria-label="([^"]*)"', html)[1]
    assert label == 'Postcodes by planes a day: 137 at 100+, 1,200 on an edge, 450 under 10'  # every count
    assert f'title="{label}"' in html and 'role="img"' in html


def test_a_cell_without_bands_draws_no_bar():
    for parts in (['not measured'], ['under 1 a day', 'at all 2 postcodes']):
        html = bpp.cell_html(parts)
        assert 'class="bands"' not in html and re.findall(r'<span>(.*?)</span>', html) == parts


def test_a_sector_cell_leads_with_the_busiest_band_it_reaches():
    shown = lambda figs: re.findall(r'<span>(.*?)</span>', bpp.cell_html(bpp.sector_parts(figs)))  # noqa: E731
    assert shown([317, 20, 5]) == ['1 at 100+']
    assert shown([20, 30, 5]) == ['2 at 10 to 99']  # none at 100+: the next band leads
    assert shown([[9, 20], 5]) == ['1 on an edge']
    assert shown([5, '<1']) == ['2 under 10']


def test_the_key_names_only_the_bands_its_bars_draw():
    key = bpp.band_key(bpp.bands_in([['3 at 100+', '4 under 10'], ['up to 2 a day', '2 under 10'], ['not measured']]))
    assert re.findall(r'<i class="(b\w+)"></i>', key) == ['b100', 'b0'] and 'on an edge' not in key
    assert 'aria-hidden="true"' in key  # the words above it say the bands


def test_the_band_colours_are_the_full_maps_planes_layer():
    bpl = _load('build_planes_layer')
    step = {start: bpl.COLOURS[i + 1] for i, start in enumerate(bpl.STEPS)}
    assert [start for start, _ in bpp.BANDS[:2]] == [100, 10]  # the bands start where two of the layer's steps do
    assert bpp.BAND_COLOURS == {'at 100+': step[100], 'at 10 to 99': step[10]}
    css = bpp.STYLE.replace('{{', '{').replace('}}', '}')
    assert f'.b100 {{ background:{step[100]}; }}' in css and f'.b10 {{ background:{step[10]}; }}' in css


def test_a_whole_district_cell_heads_with_its_busiest_figure():
    assert bpp.district_cell([317, [2, 318], '<1']) == ['up to 318 a day', '1 at 100+', '1 on an edge', '1 under 10']
    assert bpp.district_cell(['<1', 0]) == ['under 1 a day', 'at all 2 postcodes']
    assert bpp.district_cell([None, None]) == ['not measured']  # not measured is never a zero


def test_the_link_and_its_closing_day_are_read_from_have_your_say(tmp_path):
    js = tmp_path / 'street_report.mjs'
    js.write_text("export const HAVE_YOUR_SAY = {\n  LHR: [\n"
                  f"    {{ text: 'x', href: '{LINK}', until: '2026-12-22' }},\n"
                  "    { text: 'y', href: 'https://webtrak.emsbk.com/lhr6' },\n  ],\n  LCY: [\n  ],\n};\n",
                  encoding='utf-8')
    assert bpp.consultation(js) == OPEN
    js.write_text("export const HAVE_YOUR_SAY = {\n  LHR: [\n"
                  "    { text: 'y', href: 'https://webtrak.emsbk.com/lhr6' },\n  ],\n};\n", encoding='utf-8')
    assert bpp.consultation(js) is None
    assert bpp.pack_pages([], {'councils': {}}, '2026-11-01', None) == {}  # no dated link, no pack


def test_the_page_says_open_until_its_closing_day_and_closed_after_it():
    assert bpp.pack_state('2026-12-22', '2026-12-22') == 'open until 22 December 2026'
    assert bpp.pack_state('2026-12-22', '2026-12-23') == 'which closed on 22 December 2026'


# Words that are true only while a consultation is open. The close of 2026-12-23 shipped "which closed on 22 December"
# beside "how to respond" on 33 pages: the rehearsal and the check after it looked for "open until" alone.
ONLY_WHILE_OPEN = re.compile(r"\brespond(?:ing)?\b|\bopen (?:until|to)\b|\bcloses\b|\bhave your say\b|\btake part\b"
                             r"|\bdeadline\b|\bstill time\b", re.I)


def _said(html: str) -> str:
    """What a page says to a reader or a search result: its text, title and descriptions, never its class names."""
    meta = ' '.join(re.findall(r'<meta[^>]+content="([^"]*)"', html))
    return meta + ' ' + re.sub(r'<[^>]+>', ' ', re.sub(r'<(script|style)[\s\S]*?</\1>', ' ', html))


def test_nothing_the_builder_writes_invites_a_response_once_the_consultation_has_closed():
    tw3, _ = _model('TW3', {HOUNSLOW: 30})
    index = {'councils': {HOUNSLOW: ['TW3']}}

    def written(today):
        pages = bpp.pack_pages([tw3], index, today, OPEN, gather=lambda city, borough: _facts())
        assert len(pages) == 2  # the hub and Hounslow's page
        packs = bpp.pack_councils([tw3], index)
        pages['the TW3 page'] = bpp.render(tw3, *bpp.district_packs('TW3', packs, OPEN, today))
        pages['the front page band'] = '\n'.join(bpp.home_band(BAND_INDEX, today) + bpp.home_pill(BAND_INDEX, today))
        return {name: ONLY_WHILE_OPEN.findall(_said(html)) for name, html in pages.items()}

    while_open, closed = written('2026-12-22'), written('2026-12-23')
    assert all(while_open.values()), while_open  # its last day included: the pattern sees every page's invitation
    assert not any(closed.values()), closed
    line = {today: re.search(r'<p class="respond">(.*?)</p>', bpp.render_pack(HOUNSLOW, [tw3], OPEN, today, _facts()))[1]
            for today in ('2026-12-22', '2026-12-23')}
    link = f'<a href="{LINK}">Heathrow\'s consultation page</a>'
    assert line == {'2026-12-22': f"{link}: how to respond, and Heathrow's own documents.",  # its last day: still open
                    '2026-12-23': f"{link}, with Heathrow's own documents."}


def test_a_council_pages_description_fits_open_or_closed_for_every_council():
    boroughs = [b for city, b in bpp.area.app.LAD_TO_BOROUGH.values() if city == 'london']
    assert len(boroughs) == 33
    for borough in boroughs:
        for today in ('2026-12-22', '2026-12-23'):
            said = bpp.pack_description(borough, 'January to September 2026', '2026-12-22', today)
            assert len(said) <= 160 and borough in said, (borough, today, len(said), said)
            assert today == '2026-12-22' or not ONLY_WHILE_OPEN.search(said), said


def test_a_council_gets_a_page_only_where_one_of_its_district_pages_counts_heathrow():
    tw3, c3 = _model('TW3', {HOUNSLOW: 30})
    se1, c1 = _model('SE1', {'E09000028': 30}, lhr=None, lcy=(120, 3, 40))  # London City only
    ub2, c2 = _model('UB2', {'E09000009': 27, HOUNSLOW: 3})  # a tenth in Hounslow: under both
    index = bpp.council_index(['TW3', 'SE1', 'UB2'], {'TW3': c3, 'SE1': c1, 'UB2': c2})
    packs = bpp.pack_councils([tw3, se1, ub2], index)
    assert {lad: [m['district'] for m in ms] for lad, ms in packs.items()} == {
        'E09000009': ['UB2'], HOUNSLOW: ['TW3', 'UB2']}
    pages = bpp.pack_pages([tw3, se1, ub2], index, '2026-11-01', OPEN, gather=lambda city, borough: _facts())
    assert sorted(pages) == ['planes-overhead/heathrow-consultation/ealing/index.html',
                             'planes-overhead/heathrow-consultation/hounslow/index.html',
                             bpp.PACK_HUB_PATH]


def test_a_heathrow_district_page_links_its_councils_pack_pages_while_the_consultation_is_open():
    # Bill, 2026-11-02: "make the links clear and easy to navigate". The pack was reached only from the index; a
    # district page with Heathrow figures now links the pack page of each council listing it, while it is open.
    tw3, c3 = _model('TW3', {HOUNSLOW: 30})
    se1, c1 = _model('SE1', {'E09000028': 30}, lhr=None, lcy=(120, 3, 40))  # London City only
    ub2, c2 = _model('UB2', {'E09000009': 27, HOUNSLOW: 3})  # under Ealing and Hounslow both
    index = bpp.council_index(['TW3', 'SE1', 'UB2'], {'TW3': c3, 'SE1': c1, 'UB2': c2})
    by = bpp.pack_councils([tw3, se1, ub2], index)
    packs, until = bpp.district_packs('UB2', by, OPEN, '2026-11-01')
    assert packs == [('Ealing', '/planes-overhead/heathrow-consultation/ealing/'),
                     ('Hounslow', '/planes-overhead/heathrow-consultation/hounslow/')]
    html = bpp.render(ub2, packs, until)
    line = re.search(r'<p class="respond">.*?</p>', html)[0]
    assert re.findall(r'href="([^"]+)"', line) == [p for _, p in packs]
    assert 'open until 22 December 2026' in line and '.respond { font-weight:600; }' in html
    for pattern in _load_wording().FREQUENCY:
        assert not re.search(pattern, line, re.IGNORECASE), pattern
    assert bpp.district_packs('SE1', by, OPEN, '2026-11-01') == ([], '')  # no Heathrow figures, no line
    assert bpp.district_packs('UB2', by, OPEN, '2026-12-23') == ([], '')  # closed: the line goes
    assert bpp.district_packs('UB2', by, None, '2026-11-01') == ([], '')  # no pack built
    # Without the line a page is byte for byte what it was before the line existed: no .respond rule either.
    plain = bpp.render(tw3)
    assert 'class="respond"' not in plain and '.respond' not in plain and plain == bpp.render(tw3, [], '')


def test_the_index_names_each_council_page_in_the_pack_for_the_area_pages_and_the_front_page():
    tw3, c3 = _model('TW3', {HOUNSLOW: 30})
    se1, c1 = _model('SE1', {'E09000028': 30}, lhr=None, lcy=(120, 3, 40))
    ub2, c2 = _model('UB2', {'E09000009': 27, HOUNSLOW: 3})
    index = bpp.council_index(['TW3', 'SE1', 'UB2'], {'TW3': c3, 'SE1': c1, 'UB2': c2})
    pages = bpp.pack_pages([tw3, se1, ub2], index, '2026-11-01', OPEN, gather=lambda city, borough: _facts())
    assert bpp.consultation_entry(index, pages, OPEN) == {
        'airport': 'LHR', 'until': '2026-12-22', 'hub': '/planes-overhead/heathrow-consultation/',
        'councils': {'E09000009': '/planes-overhead/heathrow-consultation/ealing/',
                     HOUNSLOW: '/planes-overhead/heathrow-consultation/hounslow/'}}  # Southwark: no page, not named
    assert bpp.consultation_entry(index, {}, OPEN) is None  # no pages built, nothing named
    assert bpp.consultation_entry(index, pages, None) is None


def test_a_council_page_gives_each_district_its_own_figures_and_the_borough_its_own():
    tw3, _ = _model('TW3', {HOUNSLOW: 30})
    html = bpp.render_pack(HOUNSLOW, [tw3], OPEN, '2026-11-01', _facts())
    row = re.search(r'<tr role="row"><th scope="row" role="rowheader"><a href="/planes-overhead/tw3/">.*?</tr>', html)
    cells = [re.findall(r'<span(?: class="top")?>(.*?)</span>', td) for td in re.findall(r'<td [^>]*>(.*?)</td>', row[0])]
    assert cells == [['up to 317 a day', '30 at 100+'], ['up to 190 a day', '30 at 100+'], ['up to 2 a day', '30 under 10']]
    assert 'data-label="Flying west, 56% of days"' in row[0]  # a phone's stacked line names its column
    assert row[0].count('class="bands"') == 3  # each kind of day its bar
    assert re.findall(r'<i class="(b\w+)"></i>', re.search(r'<span class="key".*?</span></span>', html)[0]) == \
        ['b100', 'b0']  # the key names the two bands TW3's bars draw, never one they do not
    assert '<dt>Aircraft noise band</dt><dd>Severe<span class="note">Estimated from the routes</span></dd>' in html
    assert 'Average price' not in html and 'Prices: HM Land Registry' not in html  # the four, nothing else
    assert 'Aviation noise context: DEFRA' in html and 'Flood risk: EA' in html
    assert f'<a href="{LINK}">' in html and 'open until 22 December 2026' in html
    assert 'Underflight takes no side in the consultation.' in html
    for pattern in _load_wording().FREQUENCY:
        assert not re.search(pattern, html, re.IGNORECASE), pattern


def test_a_missing_reading_is_said_and_its_source_is_not_credited():
    tw3, _ = _model('TW3', {HOUNSLOW: 30})
    html = bpp.render_pack(HOUNSLOW, [tw3], OPEN, '2026-11-01', _facts(drop=('Flood risk',)))
    assert '<dt>Flood risk</dt><dd>Not published for Hounslow</dd>' in html
    assert 'Flood risk: EA' not in html
    html = bpp.render_pack(HOUNSLOW, [tw3], OPEN, '2026-11-01', None)  # gather() found nothing
    assert html.count('<dd>Not published for Hounslow</dd>') == len(bpp.PACK_FACTS)


def test_the_pack_is_never_read_as_a_district():
    # The area pages' links and the index are built from the district pages only.
    assert bpp.is_district_page('planes-overhead/tw3/index.html')
    assert not bpp.is_district_page('planes-overhead/index.html')
    assert not bpp.is_district_page(bpp.PACK_HUB_PATH)
    assert not bpp.is_district_page('planes-overhead/heathrow-consultation/hounslow/index.html')


def _load_wording():
    spec = importlib.util.spec_from_file_location('test_public_wording', REPO / 'tests' / 'test_public_wording.py')
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


# ----------------------------------------------------------------- the front page's dark band (front-page-v3, 2026-11-03)

BAND_INDEX = {'councils': {}, 'consultation': {
    'airport': 'LHR', 'until': '2026-12-22', 'hub': '/planes-overhead/heathrow-consultation/',
    'councils': {HOUNSLOW: '/planes-overhead/heathrow-consultation/hounslow/',
                 'E09000009': '/planes-overhead/heathrow-consultation/ealing/'}}}


def _band_page(tmp_path, crlf=False):
    nl = '\r\n' if crlf else '\n'
    page = tmp_path / 'index.html'
    page.write_bytes(nl.join(['<main>', f'      {bpp.PILL_BEGIN}', f'      {bpp.PILL_END}', f'      {bpp.BAND_BEGIN}', '      <p>stale</p>',
                              f'      {bpp.BAND_END}', '</main>', ''])
                     .encode('utf-8'))
    return page


def test_the_band_names_each_council_page_in_the_pack_while_it_is_open():
    html = '\n'.join(bpp.home_band(BAND_INDEX, '2026-11-03'))
    assert html.index('>Ealing</a>') < html.index('>Hounslow</a>'), 'councils in name order'
    assert 'href="/planes-overhead/heathrow-consultation/hounslow/"' in html
    assert 'href="/planes-overhead/heathrow-consultation/"' in html, 'the hub is the button'
    assert 'each of the 2 councils' in html and 'The 2 councils' in html, "the count is the index's, never typed"
    assert 'open until 22 December 2026' in html
    assert 'not those of a third runway' in html and 'Underflight takes no side in the consultation.' in html


def test_the_band_is_open_on_its_last_day_and_the_planes_pages_after_it():
    assert 'See the planes over your council.' in '\n'.join(bpp.home_band(BAND_INDEX, '2026-12-22'))
    after = '\n'.join(bpp.home_band(BAND_INDEX, '2026-12-23'))
    assert 'See the planes over your district.' in after and 'consultation' not in after.lower()
    assert f'href="{bpp.URL_ROOT}"' in after
    assert '\n'.join(bpp.home_band({'councils': {}}, '2026-11-03')) == after, 'no pack built: the planes pages band'


def test_the_band_says_how_often_planes_pass_nowhere():
    wording = _load_wording()
    for today in ('2026-11-03', '2026-12-23'):
        text = wording.shown_from_source('home/index.html', '\n'.join(bpp.home_band(BAND_INDEX, today)))[0]
        for pattern in wording.FREQUENCY:
            assert not re.search(pattern, text, re.I), (today, pattern)


def test_the_new_pill_points_at_the_band_and_goes_with_the_consultation(tmp_path):
    page = _band_page(tmp_path)
    assert bpp.write_home(BAND_INDEX, '2026-12-22', page) is True
    assert 'href="#planes-band"' in page.read_text(encoding='utf-8'), 'open: the pill leads to the band'
    assert 'id="planes-band"' in page.read_text(encoding='utf-8'), 'and the band it names is on the page'
    assert bpp.check_home(BAND_INDEX, '2026-12-23', page), 'the day after, the pill reds with the band'
    assert bpp.write_home(BAND_INDEX, '2026-12-23', page) is True
    held = bpp.band_held(page.read_text(encoding='utf-8'), bpp.PILL_BEGIN, bpp.PILL_END)
    assert held and held[1] == '', 'closed: the two markers and nothing between them'
    assert bpp.check_home(BAND_INDEX, '2026-12-23', page) == []


def test_a_page_without_the_pill_markers_is_refused(tmp_path):
    page = tmp_path / 'index.html'
    page.write_text('\n'.join([bpp.BAND_BEGIN, bpp.BAND_END, '']), encoding='utf-8')
    assert any('pill' in problem for problem in bpp.check_home(BAND_INDEX, '2026-11-03', page))


def test_check_home_reds_once_the_consultation_closes_until_write(tmp_path):
    page = _band_page(tmp_path, crlf=True)
    assert bpp.check_home(BAND_INDEX, '2026-11-03', page), 'a stale band reds'
    assert bpp.write_home(BAND_INDEX, '2026-11-03', page) is True
    assert bpp.check_home(BAND_INDEX, '2026-11-03', page) == []
    assert b'\r\n' in page.read_bytes() and b'\r\r' not in page.read_bytes(), 'the page keeps its line endings'
    assert bpp.check_home(BAND_INDEX, '2026-12-22', page) == [], 'its last day is still open'
    assert bpp.check_home(BAND_INDEX, '2026-12-23', page), 'the day after, the open band reds'
    assert bpp.write_home(BAND_INDEX, '2026-12-23', page) is True
    assert bpp.check_home(BAND_INDEX, '2026-12-23', page) == []
    assert bpp.write_home(BAND_INDEX, '2026-12-23', page) is False, 'nothing to change'


def test_check_home_needs_each_marker_once(tmp_path):
    page = tmp_path / 'index.html'
    page.write_text(f'{bpp.BAND_BEGIN}\n{bpp.BAND_BEGIN}\n{bpp.BAND_END}\n', encoding='utf-8')
    assert bpp.check_home(BAND_INDEX, '2026-11-03', page)


def test_the_committed_front_page_band_is_todays():
    # The real page against the committed index, as preflight's --check reads it (also when the tracks are missing).
    assert bpp.check_home(bpp.tracked_index(), bpp.datetime.now(bpp.UTC).strftime('%Y-%m-%d')) == []


def test_a_kind_of_day_never_shows_a_bare_figure():
    # The headline of every planes page (Bill's pick, 2026-11-04). A bare 318 reads as every postcode's.
    html = bpp.day_html('Flying west', 56, bpp.day_figure([318, 150, 12, 3]))
    assert '<p class="big">Up to 318</p><p class="aday">a day</p>' in html
    assert 'On a day it flies west, 56% of days' in html
    assert not re.search(r'class="big">\d', html)


def test_the_counts_under_a_figure_say_they_count_postcodes():
    html = bpp.day_html('Both ways', 15, bpp.day_figure([318, 150, 12, 3]))
    assert 'Of its 4 postcodes:' in html
    assert re.findall(r'</i>([^<]+)</dt><dd>(\d+)</dd>', html) == [('100 or more', '2'), ('10 to 99', '1'), ('under 10', '1')]
    assert html.index('Of its 4 postcodes:') < html.index('class="bands"')


def test_a_day_with_nothing_over_it_says_so_with_no_second_figure():
    day = bpp.day_figure(['<1', 0, '<1'])
    assert (bpp.day_headline(day), day.total) == ('Under 1', 3)
    html = bpp.day_html('Flying east', 29, day)
    assert 'a day, at all 3 of its postcodes' in html
    assert 'class="bands"' not in html and 'under 10' not in html


def test_a_kind_of_day_with_no_figure_is_not_measured_never_zero():
    day = bpp.day_figure([None, None])
    assert (bpp.day_headline(day), day.parts, day.total) == ('Not measured', [], 0)
    html = bpp.day_html('Flying east', 29, day)
    assert 'Not measured' in html and 'a day' not in html.replace('On a day', '')


def test_the_consultation_pack_reads_the_same_figure():
    assert bpp.district_cell([318, 150])[0] == 'up to 318 a day'
    assert bpp.district_cell(['<1', 0]) == ['under 1 a day', 'at all 2 postcodes']
    assert bpp.district_cell([None]) == ['not measured']


# ----------------------------------------------------------------- a nearest airport we do not count (pick C, 2026-11-19)

PROC = json.loads((REPO / 'data' / 'flight-procedures.json').read_text(encoding='utf-8'))


def _points():
    """Rings round every airport in the record, out past the 30 km reach and across it, plus four places
    tests/planes-model.mjs pins: the rule is tested where its answer changes, not only where it is easy."""
    import math
    import random
    rnd = random.Random(20261119)  # noqa: S311 - a seeded sweep of test points, not a secret
    pts = [(53.549643, -2.628246), (53.416774, -2.763941), (53.551173, -1.483635), (51.476982, -0.285639)]
    for ap in PROC['airports'].values():
        lat0, lon0 = next(iter(ap['runways'].values()))['thr']
        for km in (0, 0.4, 1.5, 3, 7, 12, 18, 24, 27.5, 29.5, 29.95, 30.05, 30.5, 33, 38):
            for k in range(16):
                b = (k / 16 + rnd.random() / 32) * 2 * math.pi
                pts.append((lat0 + km * math.cos(b) / 111.19, lon0 + km * math.sin(b) / (111.32 * math.cos(math.radians(lat0)))))
    return pts


def test_the_nearest_airport_is_the_maps_own_rule_on_every_point():
    """bpp.nearest_airport() against js/planes.mjs planesNearest() itself, on ~3,600 points: the same airport (or none)
    and the same printed distance, so a district page can never name what the front page would not."""
    pts = _points()
    js = (f"import {{ planesNearest }} from '{(REPO / 'js' / 'planes.mjs').as_uri()}';\n"
          "import { readFileSync } from 'node:fs';\n"
          f"const proc = JSON.parse(readFileSync({json.dumps(str(REPO / 'data' / 'flight-procedures.json'))}, 'utf8'));\n"
          "const pts = JSON.parse(readFileSync(0, 'utf8'));\n"  # stdin: 3,600 points overflow a Windows command line
          'console.log(JSON.stringify(pts.map(([la, lo]) => planesNearest(proc, la, lo))));')
    run = subprocess.run(['node', '--input-type=module', '-e', js], capture_output=True, text=True,  # noqa: S603, S607
                         encoding='utf-8', check=True, cwd=REPO, input=json.dumps(pts))
    said_js = json.loads(run.stdout)
    km = bpp.nearest_km()
    said_py = [(lambda n: n and {'code': n[0], 'distance': f'{bpp.shown_km(n[1])} km'})(bpp.nearest_airport(PROC, la, lo, km))
               for la, lo in pts]
    differ = [(p, j, y) for p, j, y in zip(pts, said_js, said_py, strict=True) if j != y]
    assert not differ, f'{len(differ)} of {len(pts)} points answer differently, e.g. {differ[:3]}'
    assert sum(j is None for j in said_js) > 200 and sum(j is not None for j in said_js) > 2000, 'both sides of the reach'
    assert said_py[:4] == [{'code': 'LPL', 'distance': '27.5 km'}, {'code': 'LPL', 'distance': '10.2 km'}, None,
                           {'code': 'LHR', 'distance': '10.2 km'}]


def test_the_reach_and_the_number_words_are_read_from_the_site():
    src = (REPO / 'js' / 'planes.mjs').read_text(encoding='utf-8')
    assert bpp.nearest_km() == float(re.search(r'PLANES_NEAREST_KM = (\d+)', src).group(1))
    assert bpp.count_words()[:3] == ('no', 'one', 'two') and bpp.counted_in_words(9) == 'nine'
    assert bpp.counted_in_words(13) == '13', "past 'twelve' the figure, as planesModel()'s `WORDS[counted] || counted`"
    assert [bpp.reciprocal(r) for r in ('09L', '27R', '05', '23', '18C', '36')] == ['27R', '09L', '23', '05', '36C', '18']


def test_every_airport_the_rule_can_name_has_a_name():
    """A page would print the bare code ("LPL is the nearest airport ...") for an airport AIRPORT_NAME lacks, as the
    front page would: so the record may hold no airport the site's name table does not (review, 2026-11-19)."""
    unnamed = set(PROC['airports']) - set(bpp.airport_names())
    assert not unnamed, f'airports in flight-procedures.json with no AIRPORT_NAME: {sorted(unnamed)}'


def test_the_build_passes_the_positions_it_reads():
    """Without `places`, build() names no uncounted airport: main() must pass what inputs() reads, or the 12 pages
    beside Liverpool lose their box and nothing fails (review, 2026-11-19)."""
    src = (REPO / 'scripts' / 'build_planes_pages.py').read_text(encoding='utf-8')
    body = src[src.index('def inputs('):src.index('MANIFEST = ')]
    assert 'read_nspl(files, measured,' in body and body.rstrip().endswith('kinds(), places')
    main = src[src.index('def main('):]
    assert 'order, places = inputs(root)' in main and 'build(meta, files, ctx, totals, names, order, places=places)' in main


def test_a_distance_is_printed_as_the_front_page_prints_it():
    values = [4.25, 4.35, 0.05, 0.15, 9.95, 10.04999, 10.05, 27.45, 29.95, 1.0000000000000002]
    js = f'console.log(JSON.stringify({json.dumps(values)}.map((x) => x.toFixed(1))));'
    run = subprocess.run(['node', '-e', js], capture_output=True, text=True, encoding='utf-8', check=True)  # noqa: S603, S607
    assert [bpp.shown_km(x) for x in values] == json.loads(run.stdout)
    assert bpp.shown_km(4.25) == '4.3', "a true tie goes up, as toFixed does (Python's own format gives 4.2)"


def _l35(n=30):
    f = _district('L35', n=n)
    places = {pc: (53.4168 + k * 0.001, -2.7639) for k, pc in enumerate([*f['postcodes'], *f['none']])}
    return f, places


def test_a_district_beside_an_uncounted_airport_says_so_first():
    f, places = _l35()
    near = bpp.uncounted(f, places, PROC, set(META['airports']), bpp.nearest_km())
    assert [a['code'] for a in near] == ['LPL'] and near[0]['postcodes'] == 30
    n = len(f['postcodes'])
    m = bpp.model('L35', f, META, _ctx(n), (n, 0), {**NAMES, 'LPL': 'Liverpool'}, [], ORDER, near)
    lo, hi = bpp.shown_km(near[0]['lo']), bpp.shown_km(near[0]['hi'])
    assert m['uncounted'] == [f"Liverpool is the nearest airport to all 30 of L35's measured postcodes, {lo} to {hi} km "
                              'away, and it is not one of the two airports we count.']
    page = bpp.render(m)
    warn = page.index('<p class="warn"><strong>Liverpool is the nearest')
    assert page.index('</h1>') < warn < page.index('<div class="lead">'), 'under the heading, before the answer (pick C)'
    assert '.warn {' in page and 'var(--orange)' in page and '#' not in page[page.index('.warn {'):].split('}')[0]


def test_some_of_a_districts_postcodes_is_said_as_a_count():
    a = {'code': 'LPL', 'postcodes': 524, 'lo': 20.46, 'hi': 24.0}
    assert bpp.uncounted_line('WA3', a, 743, {'LPL': 'Liverpool'}, 'nine') == (
        "Liverpool is the nearest airport to 524 of WA3's 743 measured postcodes, 20.5 to 24.0 km away, and it is not "
        'one of the nine airports we count.')
    one = {**a, 'lo': 10.21, 'hi': 10.24}
    assert '10.2 km away' in bpp.uncounted_line('X1', one, 743, {}, 'nine'), 'one figure when both ends print alike'


def test_a_district_whose_nearest_airports_are_counted_says_nothing_and_keeps_its_bytes():
    f = _district('TW9')
    places = {pc: (51.4770, -0.2856) for pc in [*f['postcodes'], *f['none']]}
    assert bpp.uncounted(f, places, PROC, {'LHR', 'LCY'}, bpp.nearest_km()) == [], 'Heathrow is counted'
    _, page = _page(f)
    assert 'class="warn"' not in page and '.warn' not in page, 'no rule added to a page without the box (no re-dating)'


def test_a_measured_postcode_with_no_position_stops_the_build():
    f, places = _l35()
    places.pop(f['none'][0] if f['none'] else next(iter(f['postcodes'])))
    with pytest.raises(SystemExit, match='no NSPL position'):
        bpp.uncounted(f, places, PROC, set(META['airports']), bpp.nearest_km())
