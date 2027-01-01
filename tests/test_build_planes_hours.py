"""When in the day the planes pass, as the viewing-time picker is told it (2026-12-31).

`scripts/build_planes_hours.py` turns the hourly counts into one small file per postcode district. Held here on made-up
days: days that are all before 3pm or all after it stay two rows, never one average that is true on no day; days spread
over both halves stay one row, and so does a pattern with a few odd days; every day of a kind is in exactly one row; an
hour's figure is the average over its own row's days; the night is one figure; a kind with too few days gives none; an
edge reads its busiest neighbour and says so; a quiet airport and a PO box are not listed; hours that do not add up to
the averages file stop the build. Offline only.
"""
import datetime as dt
import importlib.util
import sys
from pathlib import Path

import numpy as np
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


bh = _load('build_planes_hours')


def day(**hours):
    """One day's 24 hours, from h7=30 and so on."""
    out = np.zeros(24, np.int64)
    for k, v in hours.items():
        out[int(k[1:])] = v
    return out


BEFORE, AFTER = day(h7=30, h11=37, h14=33), day(h6=10, h15=38, h19=40)
BOTH = day(h9=20, h17=22, h2=3, h23=1)


def test_days_before_3pm_and_days_after_it_are_never_averaged():
    got = bh.rows(np.array([BEFORE] * 9 + [AFTER] * 11))
    assert [(r[0], r[3]) for r in got] == [(9, 'before'), (11, 'after')]
    assert got[0][1][11 - bh.FIRST] == 37 and got[1][1][11 - bh.FIRST] == 0  # never the 17 between them
    assert got[0][1][19 - bh.FIRST] == 0 and got[1][1][19 - bh.FIRST] == 40


def test_the_odd_day_on_neither_side_is_a_row_of_its_own_so_the_days_add_up():
    got = bh.rows(np.array([BEFORE] * 9 + [AFTER] * 9 + [BOTH] * 2))
    assert [(r[0], r[3]) for r in got] == [(9, 'before'), (9, 'after'), (2, '')]


def test_days_spread_over_both_halves_are_one_row():
    (only,) = bh.rows(np.array([BOTH] * 12))
    assert only[0] == 12 and only[3] == '' and only[1][9 - bh.FIRST] == 20 and only[1][17 - bh.FIRST] == 22
    assert only[2] == 4  # the night: 2am and 11pm


@pytest.mark.parametrize('days, parted', [
    ([BEFORE] * 18 + [AFTER] * 2, False),  # two odd days are not a pattern
    ([BEFORE] * 17 + [AFTER] * 3, True),
    ([BEFORE] * 8 + [AFTER] * 7 + [BOTH] * 5, False),  # a quarter on neither side: "rarely both" would be untrue
    ([BEFORE] * 8 + [AFTER] * 8 + [BOTH] * 4, True),
    ([BEFORE] * 5 + [AFTER] * 5 + [day(h8=1)] * 10, True),  # days with next to no planes say nothing either way
    ([day(h8=1)] * 20, False),
])
def test_what_counts_as_two_patterns(days, parted):
    assert (bh.halves(np.array(days)) is not None) is parted


def test_too_few_days_of_a_kind_give_no_hours():
    assert bh.rows(np.array([BOTH] * (bh.MIN_DAYS - 1))) == [] and bh.rows(np.array([BOTH] * bh.MIN_DAYS))


# ---- the whole build, on three postcodes, two airports and 24 made-up days ----

E, N = 519150, 176750
PLACES = [('TW9 1AA', E, N), ('TW9 1AB', E, N), ('TW9 1AC', E + 5000, N), ('TW9 9PO', E, N)]
DAYS = [dt.date(2026, 7, 1) + dt.timedelta(d) for d in range(24)]
CODES = ['LCY', 'LHR', 'XXX']  # the day files know an airport that is not published
KIND = ['westerly'] * 20 + ['easterly'] * 4


def runs_of(d):
    """One day's hours file: LHR over the first cell, a busier cell beside the third postcode's, a little LCY."""
    west = d < 20
    shape = (BEFORE if d % 2 else AFTER) if west else day(h12=2)
    rows = []
    for h in range(24):
        local = int(shape[(h + 1) % 24])  # July: the clock is an hour ahead of UTC
        j, i = N // 100, E // 100
        if local:
            rows += [[24 + h, j, i, i, local], [24 + h, j, i + 51, i + 51, local]]
    rows += [[12, N // 100, E // 100, E // 100, 3], [2 * 24 + 9, N // 100, E // 100, E // 100, 99]]
    return np.array(rows)


@pytest.fixture
def world(tmp_path, monkeypatch):
    monkeypatch.setattr(bh.ah, 'OUT_DIR', tmp_path)
    for d, date in enumerate(DAYS):
        r = runs_of(d)
        bh.ah.write(date, r[np.lexsort((r[:, 2], r[:, 1], r[:, 0]))], CODES, {})
    p = len(PLACES)
    total = np.zeros((p, 2, 3, 2), np.int64)
    mean, lo, hi = (np.zeros((p, 2, 3, 2), np.float32) for _ in range(3))
    west = sum(int(runs_of(d)[(runs_of(d)[:, 0] // 24 == 1) & (runs_of(d)[:, 2] == E // 100)][:, 4].sum()) for d in range(20))
    for k in (0, 1, 3):
        total[k, 0, 0, 0], total[k, 0, 1, 0] = 60, 12
        total[k, 1, 0, 0], total[k, 1, 1, 0] = west, 8
        mean[k, 0, :2, 0] = lo[k, 0, :2, 0] = hi[k, 0, :2, 0] = 3
        mean[k, 1, 0, 0] = lo[k, 1, 0, 0] = hi[k, 1, 0, 0] = west / 20
    hi[2, 1, 0, 0] = west / 20  # the third postcode has none of its own and a busy cell beside it: an edge
    arrays = {'postcode': np.array([q[0] for q in PLACES]), 'easting': np.array([q[1] for q in PLACES]),
              'northing': np.array([q[2] for q in PLACES]), 'airports': np.array(['LCY', 'LHR']),
              'angles': np.array([48.5, 60.0]), 'mean': mean, 'mean_lo': lo, 'mean_hi': hi, 'total': total}
    meta = {'published': {c: {'months': ['202607']} for c in ('LCY', 'LHR')}}
    plan = {'kept': DAYS, 'labels': {(date, c): KIND[d] for d, date in enumerate(DAYS) for c in ('LCY', 'LHR')}}
    return arrays, meta, plan, tmp_path


def built(world, **kw):
    arrays, meta, plan, folder = world
    return bh.build(arrays, meta, plan, **({'skip': {'TW9 9PO'}, 'hours_dir': folder, 'jobs': 1} | kw))


def test_what_a_district_file_says(world):
    files = built(world)
    assert set(files) == {'TW9.json', 'index.json'} and files['index.json']['districts'] == ['TW9']
    air = files['TW9.json']['airports']
    assert set(air) == {'LHR'}  # LCY's 3 a day is under BUSY_FROM: its day figure already says all there is
    lhr = air['LHR']
    assert set(lhr['postcodes']) == {'TW9 1AA', 'TW9 1AB', 'TW9 1AC'}  # never the PO box
    assert lhr['postcodes']['TW9 1AA'] == lhr['postcodes']['TW9 1AB']  # one cell is written once
    here = lhr['cells'][lhr['postcodes']['TW9 1AA']]
    assert 'edge' not in here and 'easterly' not in here  # four easterly days are too few for an hour's figure
    assert [(r[0], r[3]) for r in here['westerly']] == [(10, 'before'), (10, 'after')]
    assert here['westerly'][0][1][11 - bh.FIRST] == 37 and here['westerly'][1][1][15 - bh.FIRST] == 38  # by the clock here
    beside = lhr['cells'][lhr['postcodes']['TW9 1AC']]
    assert beside['edge'] == ['westerly'] and beside['westerly'] == here['westerly']


def flown_each_way(world, squares, day_figures):
    """Twelve days each way from `squares` ({(way, squares east of the postcode's own): planes at 11am}), and the
    averages file's figures for the first cell ({way: (fewest, own, most)})."""
    arrays, _, plan, folder = world
    for d, date in enumerate(DAYS):
        way = 'westerly' if d < 12 else 'easterly'
        plan['labels'] |= {(date, c): way for c in ('LCY', 'LHR')}
        r = sorted([24 + 10, N // 100, E // 100 + di, E // 100 + di, n] for (w, di), n in squares.items() if w == way)
        bh.ah.write(date, np.array(r), CODES, {})
    for k in ('total', 'mean', 'mean_lo', 'mean_hi'):
        arrays[k][:] = 0
    for p in (0, 1, 3):
        for q, way in enumerate(('westerly', 'easterly')):
            lo, own, hi = day_figures[way]
            arrays['total'][p, 1, q, 0] = own * 12
            arrays['mean_lo'][p, 1, q, 0], arrays['mean'][p, 1, q, 0], arrays['mean_hi'][p, 1, q, 0] = lo, own, hi
    lhr = built(world)['TW9.json']['airports']['LHR']
    return lhr['cells'][lhr['postcodes']['TW9 1AA']]


def test_on_an_edge_each_way_reads_the_busiest_square_for_that_way(world):
    """TW4 6BW (review, 2027-01-01): the busiest square flying west lies on one side of it and the busiest flying east on
    the other. Both ways read from one of the two gave 320 a day as "almost none"."""
    cell = flown_each_way(world, {('westerly', 0): 2, ('westerly', -1): 50, ('easterly', 0): 2, ('easterly', 1): 40},
                          {'westerly': (2, 2, 50), 'easterly': (2, 2, 40)})
    assert cell['edge'] == ['westerly', 'easterly']
    assert cell['westerly'][0][1][11 - bh.FIRST] == 50 and cell['easterly'][0][1][11 - bh.FIRST] == 40


def test_a_way_that_is_not_on_an_edge_reads_its_own_square(world):
    squares = {('westerly', 0): 30, ('westerly', 1): 33, ('easterly', 0): 2, ('easterly', 1): 40}
    cell = flown_each_way(world, squares, {'westerly': (30, 30, 33), 'easterly': (2, 2, 40)})
    assert cell['edge'] == ['easterly']
    assert cell['westerly'][0][1][11 - bh.FIRST] == 30 and cell['easterly'][0][1][11 - bh.FIRST] == 40
    world[0]['mean_hi'][0, 1, 1, 0] = 55  # and the square must hold the figure the day's range ends on
    with pytest.raises(SystemExit, match='on an edge'):
        built(world)


def test_an_edge_on_days_that_flew_both_ways_marks_neither_way(world):
    """SW6 4XD: one figure for the day flying west, and only its mixed days on an edge."""
    arrays = world[0]
    arrays['mean_hi'][0, 1, 2, 0] = 90
    lhr = built(world)['TW9.json']['airports']['LHR']
    assert 'edge' not in lhr['cells'][lhr['postcodes']['TW9 1AA']]


def test_hours_that_do_not_add_up_stop_the_build(world):
    world[0]['total'][0, 1, 0, 0] += 1
    with pytest.raises(SystemExit, match='do not add up'):
        built(world)


def test_a_day_with_no_hourly_count_stops_the_build(world):
    (world[3] / f'{DAYS[5]}.npz').unlink()
    with pytest.raises(SystemExit, match='no hourly count'):
        built(world)


def test_the_page_keeps_room_for_the_airports_this_lists():
    js = (REPO / 'js' / 'planes-hours.mjs').read_text(encoding='utf-8')
    assert f'const LISTED_FROM = {bh.BUSY_FROM};' in js


def test_the_switch_is_heathrows():
    assert (bh.SWITCH, bh.FIRST, bh.LAST) == (15, 6, 22)
