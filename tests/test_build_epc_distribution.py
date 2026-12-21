"""The energy ratings' COUNTER (scripts/build_epc_distribution.py), on a small register zip written here.

Code review, 2026-12-19: `--check` compares the data file with a block the same script renders, so a recount that kept
the EARLIEST certificate per home, or read the tenure codes the wrong way round, would add up and pass every gate while
every council's split was wrong. Each row below is placed to break one part of the rule. The register itself (8.34 GB,
addresses in it) is never in the repo; an ADDRESS1 column is here to show it is never used.
"""

import csv
import datetime as dt
import importlib.util
import io
import sys
import zipfile
from pathlib import Path
from unittest.mock import patch

import pytest

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / 'backend' / 'lambdas' / 'score'))

import app  # noqa: E402


def _load():
    name = 'build_epc_distribution'
    if name in sys.modules:
        return sys.modules[name]
    spec = importlib.util.spec_from_file_location(name, REPO / 'scripts' / f'{name}.py')
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


B = _load()
AS_OF = dt.date(2026, 12, 1)
HOUNSLOW, BARNSLEY = 'E09000018', 'E08000038'
HEAD = ['ADDRESS1', 'LOCAL_AUTHORITY', 'UPRN', 'LODGEMENT_DATE', 'TENURE', 'CURRENT_ENERGY_RATING',
        'CURRENT_ENERGY_EFFICIENCY']

# (file year, council, UPRN, lodged, tenure, band, score). Hounslow's latest per home, worked by hand:
#   100: B 85 private (2026 beats 2020)   101: C 72 owner (the later DATE wins, not the later row)
#   102: C 70 notRecorded (a same-day tie: the later row wins; its spelling is unknown)
#   103: D 60 social ('2', on the window's first day)   106: A 127 private ('3', 150 clamped, the band kept)
ROWS = [
    (2016, HOUNSLOW, '103', '2016-12-01', '2', 'D', '60'),
    (2016, HOUNSLOW, '104', '2016-11-30', 'owner-occupied', 'G', '5'),       # the day before the window: out
    (2020, HOUNSLOW, '100', '2020-05-01', 'owner-occupied', 'D', '60'),
    (2020, 'E08000016', '200', '2020-01-01', 'owner-occupied', 'C', '75'),  # Barnsley's old code
    (2026, HOUNSLOW, '100', '2026-03-01', 'rented (private)', 'B', '85'),
    (2026, HOUNSLOW, '101', '2026-06-01', 'owner-occupied', 'C', '72'),
    (2026, HOUNSLOW, '101', '2026-02-01', 'owner-occupied', 'F', '30'),      # earlier date, later row: loses
    (2026, HOUNSLOW, '102', '2026-04-01', 'owner-occupied', 'E', '40'),
    (2026, HOUNSLOW, '102', '2026-04-01', 'mystery', 'C', '70'),             # same day, later row: wins
    (2026, HOUNSLOW, '106', '2026-11-30', '3', 'A', '150'),                  # the window's last day: in
    (2026, HOUNSLOW, '105', '2026-12-01', 'owner-occupied', 'G', '1'),       # the file's own date: out
    (2026, HOUNSLOW, '', '2026-01-01', 'owner-occupied', 'C', '70'),         # no UPRN: left out, counted
    (2026, HOUNSLOW, '107', 'not-a-date', 'owner-occupied', 'C', '70'),      # unreadable date: counted
    (2026, 'S12000033', '300', '2026-01-01', 'owner-occupied', 'C', '70'),   # not a council of ours
    (2015, HOUNSLOW, '108', '2015-06-01', 'owner-occupied', 'G', '5'),       # a year the window never reads
]


@pytest.fixture(scope='module')
def counted(tmp_path_factory):
    path = tmp_path_factory.mktemp('register') / 'domestic-csv.zip'
    with zipfile.ZipFile(path, 'w') as z:
        for year in sorted({r[0] for r in ROWS}):
            buf = io.StringIO()
            w = csv.writer(buf, lineterminator='\n')
            w.writerow(HEAD)
            for _, *rest in (r for r in ROWS if r[0] == year):
                w.writerow(['1 Private Road', *rest])
            z.writestr(f'certificates-{year}.csv', buf.getvalue())
        z.writestr('recommendations-2026.csv', 'LMK_KEY,IMPROVEMENT_ITEM\n1,2\n')
    return B.count(path, AS_OF)


def test_the_latest_certificate_per_home_is_counted(counted):
    per_council, _ = counted
    h = per_council[HOUNSLOW]
    assert h['certified'] == 5
    assert h['bands'] == [1, 1, 2, 1, 0, 0, 0]
    assert h['tenure'] == {
        'ownerOccupied': [0, 0, 1, 0, 0, 0, 0],
        'privateRented': [1, 1, 0, 0, 0, 0, 0],
        'socialRented': [0, 0, 0, 1, 0, 0, 0],
        'notRecorded': [0, 0, 1, 0, 0, 0, 0],
    }
    assert h['medianScore'] == 72  # 60, 70, 72, 85, 127
    assert h['withoutUprn'] == 1


def test_an_old_code_is_counted_under_the_new(counted):
    per_council, report = counted
    assert per_council[BARNSLEY]['bands'] == [0, 0, 1, 0, 0, 0, 0]
    assert 'E08000016' not in per_council
    assert report['oldCodeMapped'] == 1


def test_every_skip_is_counted(counted):
    _, report = counted
    assert report['inWindowOurs'] == 10
    assert report['noUprn'] == 1
    assert report['badDate'] == 1
    assert report['scoreClamped'] == 1
    assert report['tenureSpellings'] == {'mystery': 1}
    assert report['files'] == [f'certificates-{y}.csv' for y in (2016, 2020, 2026)]


def test_the_built_area_pages_credit_energy_ratings_exactly_where_they_show_them():
    # The area pages print the API's `sources`. Until a page showed `epcDistribution` (2026-12-19 to 2026-12-20) the
    # builder left the register's line out; since Bill's pick A (2026-12-20) every UK council's page shows the figures,
    # so the line stands on exactly those pages, beside what it credits, and on no New York or Bay Area page. Read from
    # the BUILT pages: tests/test_area_energy_ratings.py holds the same rule on the builder's render.
    pages = sorted((REPO / 'area').rglob('index.html'))
    assert len(pages) > 100
    text = {p.relative_to(REPO).as_posix(): p.read_text(encoding='utf-8') for p in pages}
    credited = {path for path, html in text.items() if 'Energy ratings: MHCLG' in html}
    shown = {path for path, html in text.items() if '<p class="find-d">Energy ratings</p>' in html}
    assert credited == shown
    assert len(shown) == len(app.EPC_DISTRIBUTION)
    assert not any(path.startswith(('area/nyc/', 'area/bayarea/')) for path in shown)


def test_the_lambda_reads_the_counts_in_the_builders_order(counted):
    assert B.TENURES[:3] == app.EPC_TENURES
    assert B.BANDS == app.EPC_BANDS
    per_council, report = counted
    doc = B.document(per_council, report, AS_OF)
    assert doc['lodged'] == {'from': '2016-12-01', 'to': '2026-11-30'}
    held = {}
    exec(B.render_lambda(doc), held)  # noqa: S102 - the block this script writes into the Lambda, run as it would be
    with patch.object(app, 'EPC_DISTRIBUTION', held['EPC_DISTRIBUTION']), patch.object(app, 'EPC_LODGED',
                                                                                       held['EPC_LODGED']):
        epc = app.epc_context('london', 'Hounslow')['epcDistribution']
    assert {t: e['homesWithCertificate'] for t, e in epc['byTenure'].items()} == {
        'ownerOccupied': 1, 'privateRented': 2, 'socialRented': 1}
    assert epc['tenureNotRecorded'] == 1
    assert epc['certificatesWithoutUprn'] == 1
    assert epc['medianScore'] == 72
    assert epc['bandsPct'] == {'A': 20.0, 'B': 20.0, 'C': 40.0, 'D': 20.0, 'E': 0.0, 'F': 0.0, 'G': 0.0}
