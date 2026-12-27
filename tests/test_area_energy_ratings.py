"""The area pages' energy ratings (Bill's pick A, 2026-12-20, claude.ai/artifact/Q8sxuNip1CSf5gQNguMsXY).

Each UK council's page says its share of homes rated C or above as the API answers it (`context.epcDistribution`), beside
its city region's homes pooled, then by tenure, every bar a share on one 0-100 scale. Context, never scored: no pill and no
headline reads it, and the line under its figure says so. The register's credit stands beside it and nowhere else (it was held back from
the credits while no page showed the figures, 2026-12-19). Pages are RENDERED here, not read from disk, so a change to the
builder's rule is caught before a build; `build_area_pages.py --check` holds the built pages to the render.
"""
import importlib.util
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / 'scripts'))
sys.path.insert(0, str(REPO / 'backend' / 'lambdas' / 'score'))
spec = importlib.util.spec_from_file_location('build_area_pages', REPO / 'scripts' / 'build_area_pages.py')
pages = importlib.util.module_from_spec(spec)
sys.modules['build_area_pages'] = pages
spec.loader.exec_module(pages)
app = pages.app

FINDING = re.compile(r'<div class="find" data-fact><p class="find-d">Energy ratings</p>(.*?)</div>(?=\n</section>)', re.S)
TENURES = dict(pages.EPC_TENURE_WORDS)


def every_page():
    """(city, borough, its data, its page) for every area the builder writes a page for."""
    for city, record in app.CITIES.items():
        for borough in record['boroughs']:
            data = pages.gather(city, borough)
            if data:
                yield city, borough, data, pages.render(data)


def test_every_uk_council_shows_its_energy_ratings_as_the_api_answers():
    shown, us_shown = set(), set()
    for city, borough, _data, html in every_page():
        found = FINDING.search(html)
        if app.CITIES[city].get('country') != 'United Kingdom':
            if found:
                us_shown.add((city, borough))
            continue
        assert found, f'{city}/{borough}: no energy ratings'
        shown.add((city, borough))
        epc = app.resolve_query({'borough': borough, 'city': city})[0]['context']['epcDistribution']
        block = found.group(1)
        # What the letters mean and that no score reads them stand straight under the figure, once (audit M-18).
        assert (f'<p class="find-h find-big">{epc["bandCOrAbovePct"]:.1f}% rated C or above</p>'
                '<p class="find-d">Rated from A, the best, to G. Not part of the score.</p>') in block, f'{city}/{borough}'
        assert html.count('Not part of the score') == 1, f'{city}/{borough}'
        assert f'Of the {epc["homesWithCertificate"]:,} homes with an energy certificate, the latest for each.' in block
        # One 0-100 scale: a bar's length IS its share (pair_bars would scale to the tallest row).
        assert f'<span>{borough}</span><b>{epc["bandCOrAbovePct"]:.1f}%</b></div><div class="bar" aria-hidden="true">' \
               f'<i style="width:{epc["bandCOrAbovePct"]:.2f}%"></i>' in block
        for key, words in TENURES.items():
            entry = epc['byTenure'][key]
            assert (f'<span>{words} · {entry["homesWithCertificate"]:,} homes</span><b>{entry["bandCOrAbovePct"]:.1f}%</b>'
                    f'</div><div class="bar" aria-hidden="true"><i style="width:{entry["bandCOrAbovePct"]:.2f}%"></i>') in block
    counted = {(city, name) for code, (city, name) in app.LAD_TO_BOROUGH.items() if code in app.EPC_DISTRIBUTION}
    assert shown == counted and len(shown) == 97
    assert us_shown == set(), 'New York and the Bay Area have no register'


def test_the_region_is_its_councils_homes_pooled_from_the_counts_file():
    """Read from data/epc-distribution.json, the register's other holder (`build_epc_distribution.py --check` holds the two
    equal), and pooled here by hand: never an average of the councils' shares, which weights Melton like Birmingham."""
    counts = json.loads((REPO / 'data' / 'epc-distribution.json').read_text(encoding='utf-8'))['councils']
    for city, record in app.CITIES.items():
        if record.get('country') != 'United Kingdom':
            continue
        codes = [app._EPC_CODE_OF[(city, b)] for b in record['boroughs']]
        pooled = [sum(counts[c]['bands'][i] for c in codes) for i in range(7)]
        expected = round(100 * sum(pooled[:3]) / sum(pooled), 1)
        assert pages.epc_region(city) == (f"{record['name']}, all {len(codes)} council areas", expected), city
    assert pages.epc_region('westmidlands') == ('West Midlands, all 7 council areas', 52.6)


def test_the_yardstick_is_drawn_grey_beside_the_council():
    data = pages.gather('westmidlands', 'Birmingham')
    block = FINDING.search(pages.render(data)).group(1)
    assert ('<span>West Midlands, all 7 council areas</span><b>52.6%</b></div><div class="bar" aria-hidden="true">'
            '<i class=yard style="width:52.60%"></i>') in block


def stub(**over):
    epc = {'homesWithCertificate': 1000, 'bandCOrAbovePct': 50.0, 'tenureNotRecorded': 0, 'certificatesWithoutUprn': 0,
           'lodged': {'from': '2016-12-01', 'to': '2026-11-30'},
           'byTenure': {'ownerOccupied': {'homesWithCertificate': 500, 'bandCOrAbovePct': 40.0},
                        'privateRented': {'homesWithCertificate': 458, 'bandCOrAbovePct': 55.5},
                        'socialRented': {'homesWithCertificate': 42, 'fewHomes': True}}}
    epc.update(over)
    return epc


def test_the_note_says_every_count_left_out_only_where_there_is_one():
    plain = pages.epc_note(stub())
    assert plain == ('MHCLG Energy Performance of Buildings Register: certificates lodged 1 December 2016 to 30 November '
                     '2026, the latest per home. A share of homes with a certificate, not of every home. Tenure as the '
                     'assessor recorded it.')
    one = pages.epc_note(stub(tenureNotRecorded=1, certificatesWithoutUprn=1))
    assert 'not recorded for 1 home.' in one
    assert '1 certificate had no property reference and is left out.' in one
    many = pages.epc_note(stub(tenureNotRecorded=24789, certificatesWithoutUprn=3572))
    assert 'not recorded for 24,789 homes.' in many
    assert '3,572 certificates had no property reference and are left out.' in many
    for note in (plain, one, many):
        assert not re.search(r'complian|2030', note, re.I), 'never a compliance or 2030 claim (CLAUDE.md)'


def test_a_share_above_every_tenures_is_explained_wherever_it_happens():
    """Homes with no tenure recorded are mostly rated C or above, so ten councils' share for all homes sits above all
    three tenure bars: a page that shows that says why, and no other page says it. The share is worked out here from the
    register's other holder, data/epc-distribution.json, never from the builder's own function."""
    counts = json.loads((REPO / 'data' / 'epc-distribution.json').read_text(encoding='utf-8'))['councils']

    def share(bands):
        return round(100 * sum(bands[:3]) / sum(bands), 1)

    why = "That is why the share for all homes is higher than each tenure&#x27;s."
    explained = set()
    for city, borough, _data, html in every_page():
        found = FINDING.search(html)
        if not found:
            continue
        held = counts[app._EPC_CODE_OF[(city, borough)]]
        untenured = held['tenure']['notRecorded']
        assert (f'not recorded for {sum(untenured):,} homes, {share(untenured):.1f}% of them rated C or above.'
                in found.group(1)), f'{city}/{borough}'
        above = all(share(held['bands']) > share(held['tenure'][key]) for key in TENURES)
        assert (why in found.group(1)) == above, f'{city}/{borough}'
        if above:
            explained.add(borough)
    assert len(explained) == 10 and 'Barking and Dagenham' in explained


def test_the_untenured_share_is_said_only_where_it_can_be():
    full = {'ownerOccupied': {'homesWithCertificate': 500, 'bandCOrAbovePct': 40.0},
            'privateRented': {'homesWithCertificate': 300, 'bandCOrAbovePct': 45.0},
            'socialRented': {'homesWithCertificate': 200, 'bandCOrAbovePct': 49.9}}
    why = 'That is why'
    assert why in pages.epc_note(stub(byTenure=full, tenureNotRecorded=400), 97.5)
    # Equal to a tenure's share is not above it; a tenure under the few-homes floor could be the cause; and with no
    # share for the homes left out (none, or too few) there is nothing to give as the reason.
    level = {**full, 'socialRented': {'homesWithCertificate': 200, 'bandCOrAbovePct': 50.0}}
    assert why not in pages.epc_note(stub(byTenure=level, tenureNotRecorded=400), 97.5)
    few = {**full, 'socialRented': {'homesWithCertificate': 42, 'fewHomes': True}}
    assert why not in pages.epc_note(stub(byTenure=few, tenureNotRecorded=400), 97.5)
    small = pages.epc_note(stub(byTenure=full, tenureNotRecorded=42), None)
    assert why not in small and small.endswith('not recorded for 42 homes.')


def test_a_tenure_with_too_few_homes_shows_its_count_and_no_share():
    html = pages.epc_bars({'borough': 'Somewhere', 'epc': stub(), 'epc_region': ('Region, all 3 council areas', 48.0)})
    assert '<span>Social rented · 42 homes</span><b>too few for a share</b></div>' in html
    # Two shares above, two tenures with a share: four bars, none for the tenure under the floor.
    assert html.count('class="bar"') == 4
    assert '<span>Private rented · 458 homes</span><b>55.5%</b>' in html


def test_no_pill_and_no_headline_reads_the_energy_ratings():
    for city, borough, data, html in every_page():
        card = html[html.index('<div class="card'):html.index('<div class="groups"')]
        assert not re.search(r'energy|EPC|rated C', card, re.I), f'{city}/{borough}: the card reads the energy ratings'
        assert all('energy' not in str(item).lower() for item in pages.card_items(data))


def test_the_credit_stands_beside_the_figure_and_nowhere_else():
    line = app.epc_source_line()
    for city, borough, _data, html in every_page():
        credits = html[html.index('<p class="sources">'):]
        assert (line in credits) == bool(FINDING.search(html)), f'{city}/{borough}'
