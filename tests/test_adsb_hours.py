"""The overflights of a day, split by the hour (2026-12-31, for the viewing-time picker).

`scripts/adsb_hours.py` splits each day file's own count into hours. Held here on small made-up steps: the hours of
every cell add up to count_cells()'s figure for it, whatever the passes; a pass overhead as the hour turns is counted
once, in the hour it arrived; other traffic is left out; a day whose hours do not add up is refused and leaves no file;
the clock in Britain is an hour ahead in summer. Offline only.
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


ah = _load('adsb_hours')
ao = ah.ao
E0, N0 = 519150.0, 176750.0  # a cell centre by Kew
DAY = dt.date(2026, 7, 28)
T0 = ah.start_of(DAY)


def steps_of(rows):
    """Steps as passes() leaves them, from (pass, seconds into the day, easting, northing, feet above ground)."""
    p, t, x, y, ft = (np.array(v) for v in zip(*rows, strict=True))
    return {'pass': p.astype(np.int64), 't': T0 + t.astype(float), 'x': x.astype(float), 'y': y.astype(float),
            'agl_ft': ft.astype(float)}


def at_kew(runs, airport=0):
    return [ao.lookup(runs, E0, N0, airport * ah.HOURS + h) for h in range(ah.HOURS)]


def test_a_plane_is_counted_in_its_own_hour():
    s = steps_of([(0, 8 * 3600 + 60, E0, N0, 2000), (1, 14 * 3600, E0, N0, 2000), (2, 14 * 3600 + 90, E0, N0, 2000)])
    got = at_kew(ah.by_hour(s, np.zeros(3, np.int64), 1, T0))
    assert got == [1 if h == 8 else 2 if h == 14 else 0 for h in range(24)]


def test_a_plane_overhead_as_the_hour_turns_is_counted_once_in_the_hour_it_arrived():
    s = steps_of([(0, 9 * 3600 - 10, E0 - 300, N0, 2000), (0, 9 * 3600 + 10, E0 + 300, N0, 2000)])
    runs = ah.by_hour(s, np.zeros(2, np.int64), 1, T0)
    assert at_kew(runs) == [1 if h == 8 else 0 for h in range(24)]
    # A cell only its second step reached is the next hour's: 1,000 m east, out of reach of the first (cone ~540 m).
    assert ao.lookup(runs, E0 + 700, N0, 9) == 1 and ao.lookup(runs, E0 + 700, N0, 8) == 0


def test_the_hours_add_up_to_the_days_own_count_at_every_cell():
    rng = np.random.default_rng(7)
    rows = []
    for p in range(120):
        start, x, y = rng.uniform(0, 86000), E0 + rng.uniform(-4000, 4000), N0 + rng.uniform(-4000, 4000)
        for k in range(rng.integers(1, 40)):  # long enough passes that many are overhead as an hour turns
            rows.append((p, min(86399, start + 45 * k), x + 90 * k, y + rng.uniform(-50, 50), rng.uniform(300, 6900)))
    s = steps_of(rows)
    airport = rng.integers(0, 4, 120)[s['pass']]  # 3 is "other": counted by the day file, never here
    turned = sum(len({int(t // 3600) for t in s['t'][s['pass'] == p]}) > 1 for p in range(120))
    assert turned > 20
    runs = ah.by_hour(s, airport, 3, T0)
    by_airport = ao.count_cells(s, airport, 3)[ah.ANGLE][1]
    assert (by_airport[:, 0] == 3).any() and runs[:, 0].max() < 3 * ah.HOURS
    assert (runs[:, 4] > 0).all() and ah.same_as_day(runs, by_airport, 3)


def test_a_difference_of_one_plane_in_one_cell_is_seen():
    s = steps_of([(0, 8 * 3600, E0, N0, 2000), (1, 14 * 3600, E0 + 500, N0, 2000)])
    a = np.zeros(2, np.int64)
    runs, day = ah.by_hour(s, a, 1, T0), ao.count_cells(s, a, 1)[ah.ANGLE][1]
    assert ah.same_as_day(runs, day, 1)
    for changed in (runs[1:], np.vstack([runs, [[20, 99, 5, 5, 1]]]), runs + [[0, 0, 0, 0, 1]] * (np.arange(len(runs))[:, None] == 3)):
        assert not ah.same_as_day(changed, day, 1)


def test_a_chunk_never_splits_a_pass(monkeypatch):
    s = steps_of([(p, 3600 * p + 20 * k, E0 + 30 * k, N0, 2500) for p in range(6) for k in range(25)])
    a = np.zeros(len(s['pass']), np.int64)
    whole = ah.by_hour(s, a, 1, T0)
    monkeypatch.setattr(ao, 'STEPS_PER_CHUNK', 10)
    assert np.array_equal(ah.merged(ah.by_hour(s, a, 1, T0)), ah.merged(whole))


def test_a_file_comes_back_as_it_was_written_and_a_bad_day_leaves_none(tmp_path, monkeypatch):
    monkeypatch.setattr(ah, 'OUT_DIR', tmp_path)
    s = steps_of([(0, 23 * 3600, E0, N0, 2000), (1, 60, E0, N0, 3000)])
    runs = ah.by_hour(s, np.array([20, 1]), 21, T0)  # 21 airports: a * 24 + hour is past what one byte holds
    codes = [f'A{k:02}' for k in range(21)]
    meta, back = ah.read(ah.write(DAY, runs, codes, {'x': 1}))
    assert np.array_equal(back, runs) and meta['codes'] == codes and meta['definition'] == {'x': 1}
    assert at_kew(back, 20)[23] == 1 and at_kew(back, 1)[0] == 1

    def off(day):
        raise ao.DayError('its hours do not add up to its day file')
    monkeypatch.setattr(ah, 'count', off)
    with pytest.raises(ao.DayError, match='do not add up'):
        ah.one(dt.date(2026, 7, 29))
    assert [p.name for p in tmp_path.iterdir()] == ['2026-07-28.npz']


def test_the_clock_in_britain():
    assert [ah.local_offset(dt.date(2026, m, d)) for m, d in ((1, 15), (3, 28), (3, 29), (7, 1), (10, 24), (10, 25))] == [0, 0, 1, 1, 1, 0]
