"""scripts/nspl_delta.py compares two NSPL editions the way a roll needs (2026-12-07).

WHY: a new edition is measured beside data/nspl.csv before the planes roll it waits for, and
remove_lost_readings.py --old-nspl walks the same pairs() to find readings a moved postcode keeps. Two
rules here were learnt the hard way: positions compare as NUMBERS (August 2026: text reported 597,960
"moves" for 72,554 real ones), and the council column's year suffix moves (lad25cd -> lad26cd).
"""
import csv
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import nspl_delta  # noqa: E402

HEADER = ['pcd7', 'pcds', 'doterm', 'usrtypind', 'east1m', 'north1m', 'gridind', 'lat', 'long']
COVERED = {'E09000001': ('london', 'City of London')}


def write(path, rows, lad='lad26cd'):
    with path.open('w', newline='', encoding='utf-8') as fh:
        w = csv.writer(fh)
        w.writerow(HEADER + [lad])
        for r in rows:
            w.writerow(r)
    return path


def row(pc, east, north, doterm='', usr='0', grid='1', lad='E09000001'):
    return [pc.replace(' ', '').ljust(7), pc, doterm, usr, east, north, grid, '51.5', '-0.09', lad]


@pytest.fixture
def editions(tmp_path):
    old = write(tmp_path / 'old.csv', [
        row('EC1A 1AA', '532000', '181000'),          # same place, written differently in the new file
        row('EC1A 1AB', '532000', '181000'),          # moves 100 m
        row('EC1A 1AC', '532000', '181000'),          # removed
        row('EC1A 1AE', '532000', '181000'),          # ends in the new edition
        row('EC1A 1AF', '532000', '181000', lad='E09000002'),  # changes council, into ours
    ], lad='lad25cd')
    new = write(tmp_path / 'new.csv', [
        row('EC1A 1AA', '532000.0', '181000.00'),
        row('EC1A 1AB', '532060', '181080'),
        row('EC1A 1AD', '532000', '181000'),          # added
        row('EC1A 1AE', '532000', '181000', doterm='202611'),
        row('EC1A 1AF', '532000', '181000'),
    ])
    return old, new


def test_pairs_cover_both_editions_in_order(editions):
    got = [((a or {}).get('pcds'), (b or {}).get('pcds')) for a, b in nspl_delta.pairs(*editions)]
    assert got == [('EC1A 1AA', 'EC1A 1AA'), ('EC1A 1AB', 'EC1A 1AB'), ('EC1A 1AC', None),
                   (None, 'EC1A 1AD'), ('EC1A 1AE', 'EC1A 1AE'), ('EC1A 1AF', 'EC1A 1AF')]


def test_positions_compare_as_numbers_not_text(editions):
    summary, lists = nspl_delta.delta(*editions, COVERED)
    assert summary['moves_all']['n'] == 1, 'only EC1A 1AB moved; 532000 and 532000.0 are one place'
    assert summary['moves_all']['max_m'] == 100.0
    assert summary['counts']['moved_covered_live'] == 1


def test_each_kind_of_change_is_listed(editions):
    summary, lists = nspl_delta.delta(*editions, COVERED)
    assert {r[0] for r in lists['removed']} == {'EC1A 1AC'}
    assert {r[0] for r in lists['added']} == {'EC1A 1AD'}
    assert {r[0] for r in lists['newly_terminated']} == {'EC1A 1AE'}
    assert {r[0] for r in lists['lad_changed']} == {'EC1A 1AF'}
    assert summary['counts']['old_live'] == 5 and summary['counts']['new_live'] == 4


def test_the_council_column_is_found_by_its_prefix(editions):
    old, new = editions
    assert next(nspl_delta.records(old))[1]['lad'] == 'E09000001'   # lad25cd
    assert next(nspl_delta.records(new))[1]['lad'] == 'E09000001'   # lad26cd


def test_an_unsorted_edition_is_refused(tmp_path):
    bad = write(tmp_path / 'bad.csv', [row('EC1A 1AB', '1', '1'), row('EC1A 1AA', '1', '1')])
    good = write(tmp_path / 'good.csv', [row('EC1A 1AA', '1', '1')])
    with pytest.raises(SystemExit, match='not sorted by pcd7'):
        list(nspl_delta.pairs(good, bad))


def test_a_postcode_without_a_grid_reference_never_moves(tmp_path):
    a = {'gridind': '9', 'east1m': '', 'north1m': ''}
    b = {'gridind': '1', 'east1m': '532000', 'north1m': '181000'}
    assert nspl_delta.distance(a, b) is None


# remove_lost_readings.py --old-nspl (2026-12-07): the re-samples after an NSPL roll UPSERT at each postcode's NEW place,
# so a field the new place lacks stays (measured 7 Dec: ~414 among live postcodes). read_moved() must hand lost() only
# real moves, each edition's own grid reference, and the NEW edition's live flag (the road loads are live only).
def moved(tmp_path, monkeypatch, old_rows, new_rows):
    import remove_lost_readings as rl
    old = write(tmp_path / 'aug.csv', old_rows, lad='lad25cd')
    new = write(tmp_path / 'nov.csv', new_rows)
    monkeypatch.setattr(rl.loader, 'NSPL_CSV_PATH', new)
    return rl.read_moved(old)


def test_old_nspl_hands_on_only_real_moves(editions, monkeypatch):
    import remove_lost_readings as rl
    old, new = editions
    monkeypatch.setattr(rl.loader, 'NSPL_CSV_PATH', new)
    pcs, live, before, after = rl.read_moved(old)
    assert pcs == ['EC1A1AB'], 'reformatted (1AA), removed (1AC), added (1AD) and unmoved (1AE, 1AF) are not moves'
    assert before.tolist() == [[532000.0, 181000.0]] and after.tolist() == [[532060.0, 181080.0]]
    assert live.tolist() == [True]


def test_old_nspl_takes_live_from_the_new_edition(tmp_path, monkeypatch):
    pcs, live, _, _ = moved(tmp_path, monkeypatch,
                            [row('EC1A 1AA', '532000', '181000')],
                            [row('EC1A 1AA', '532500', '181000', doterm='202611')])
    assert pcs == ['EC1A1AA'] and live.tolist() == [False]


def test_old_nspl_with_nothing_moved_keeps_two_columns(tmp_path, monkeypatch):
    pcs, live, before, after = moved(tmp_path, monkeypatch, [row('EC1A 1AA', '1', '1')], [row('EC1A 1AA', '1', '1')])
    assert pcs == [] and live.shape == (0,) and before.shape == (0, 2) and after.shape == (0, 2)
