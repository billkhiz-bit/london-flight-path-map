#!/usr/bin/env python3
"""Compare two NSPL editions before a roll: what was added, removed, ended, moved or changed council. Read only.

WHY (2026-12-05, promoted from a session's scratch file 2026-12-07): a new edition is measured BESIDE
`data/nspl.csv`, never over it, and swapped in only at the next planes roll (CLAUDE.md, "An NSPL roll goes
in WITH the next planes roll"; docs/lessons/aws-and-loaders.md). This writes that measurement: a
`summary.json` and one CSV per kind of change, limited to the council areas we cover.

Both files are streamed in step (a merge join on `pcd7`), so memory stays flat however large the edition;
both must be sorted by `pcd7`, as ONS ships them, and the script stops if either is not. Positions are
compared as NUMBERS at ONS's grid reference (`east1m`/`north1m`), never as text: August 2026's roll found a
text comparison reporting 597,960 "moves" where 72,554 were real (trailing-zero formatting).

`pairs()` is also what `remove_lost_readings.py --old-nspl` walks, so a roll's clean-up compares the same
two editions in the same way.

Usage (repo root, system Python):
    python scripts/nspl_delta.py data/nspl.csv data/nspl-<edition>/NSPL_<EDITION>_UK.csv data/nspl-<edition>/delta
"""
from __future__ import annotations

import argparse
import csv
import json
import math
import re
import statistics
import sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
FIELDS = ('pcd7', 'pcds', 'doterm', 'usrtypind', 'east1m', 'north1m', 'gridind', 'lat', 'long')
UNPLACED_GRID = '9'  # NSPL's gridind for a postcode with no grid reference
HEADS = {
    'removed': ['postcode', 'place', 'old_doterm', 'usrtypind', 'gridind'],
    'added': ['postcode', 'place', 'doterm', 'usrtypind', 'gridind'],
    'newly_terminated': ['postcode', 'place', 'doterm', 'usrtypind'],
    'unterminated': ['postcode', 'place', 'old_doterm', 'usrtypind'],
    'lad_changed': ['postcode', 'old_lad', 'old_place', 'new_lad', 'new_place', 'doterm'],
    'moved_over_100m': ['postcode', 'place', 'metres', 'doterm', 'gridind'],
    'usr_changed': ['postcode', 'place', 'old_usr', 'new_usr', 'doterm'],
    'grid_changed': ['postcode', 'place', 'old_grid', 'new_grid', 'doterm'],
}


def columns(header):
    """{field: index} for FIELDS, plus 'lad': the council column, whose year suffix moves (lad25cd -> lad26cd)."""
    missing = [name for name in FIELDS if name not in header]
    if missing:
        raise SystemExit(f'missing column(s) {missing}')
    want = {name: header.index(name) for name in FIELDS}
    lads = [c for c in header if re.fullmatch(r'lad\d\dcd', c)]
    if len(lads) != 1:
        raise SystemExit(f'council column unresolved: {lads}')
    want['lad'] = header.index(lads[0])
    return want


def records(path):
    """(pcd7, record) per row, in file order; each record keys FIELDS by NSPL's own names, plus 'lad'."""
    with Path(path).open(newline='', encoding='utf-8-sig') as fh:
        reader = csv.reader(fh)
        index = columns(next(reader))
        last = None
        for row in reader:
            key = row[index['pcd7']]
            if last is not None and key <= last:
                raise SystemExit(f'{Path(path).name} is not sorted by pcd7 at {last!r} -> {key!r}; '
                                 'a merge join would be wrong')
            last = key
            yield key, {name: row[i].strip() for name, i in index.items()}


def pairs(old_path, new_path):
    """(old, new) records for every postcode in either edition; None on the side that lacks it."""
    old_it, new_it = records(old_path), records(new_path)
    o, n = next(old_it, None), next(new_it, None)
    while o or n:
        if n is None or (o is not None and o[0] < n[0]):
            yield o[1], None
            o = next(old_it, None)
        elif o is None or n[0] < o[0]:
            yield None, n[1]
            n = next(new_it, None)
        else:
            yield o[1], n[1]
            o, n = next(old_it, None), next(new_it, None)


def _num(value):
    try:
        return float(value)
    except ValueError:
        return None


def distance(a, b):
    """Metres between two records' grid references, or None where either has none."""
    if UNPLACED_GRID in (a['gridind'], b['gridind']):
        return None
    ea, na, eb, nb = _num(a['east1m']), _num(a['north1m']), _num(b['east1m']), _num(b['north1m'])
    if None in (ea, na, eb, nb):
        return None
    return math.hypot(eb - ea, nb - na)


def _stats(values):
    if not values:
        return {'n': 0}
    values = sorted(values)
    return {'n': len(values), 'median_m': round(statistics.median(values), 1),
            'within_100m_pct': round(100 * sum(x <= 100 for x in values) / len(values), 1),
            'p99_m': round(values[int(0.99 * (len(values) - 1))], 1), 'max_m': round(values[-1], 1)}


def delta(old_path, new_path, covered):
    """(summary, lists): counts over every postcode, and per-kind rows for the council areas in `covered`.

    `covered` maps an ONS council code to (city, borough), as the score Lambda's LAD_TO_BOROUGH does.
    """
    def place(rec):
        city_borough = covered.get(rec['lad'])
        return f'{city_borough[0]}/{city_borough[1]}' if city_borough else ''

    counts = Counter()
    moves_all, moves_cov = [], []
    lists = {name: [] for name in HEADS}
    for a, b in pairs(old_path, new_path):
        if b is None:
            counts['removed'] += 1
            counts['old_live'] += not a['doterm']
            if place(a):
                counts['removed_covered'] += 1
                lists['removed'].append([a['pcds'], place(a), a['doterm'] or 'live', a['usrtypind'], a['gridind']])
            continue
        if a is None:
            counts['added'] += 1
            counts['new_live'] += not b['doterm']
            if place(b):
                counts['added_covered'] += 1
                counts['added_covered_live'] += not b['doterm']
                lists['added'].append([b['pcds'], place(b), b['doterm'] or 'live', b['usrtypind'], b['gridind']])
            continue
        counts['common'] += 1
        counts['old_live'] += not a['doterm']
        counts['new_live'] += not b['doterm']
        where = place(b) or place(a)
        if not a['doterm'] and b['doterm']:
            counts['newly_terminated'] += 1
            if where:
                counts['newly_terminated_covered'] += 1
                lists['newly_terminated'].append([b['pcds'], where, b['doterm'], b['usrtypind']])
        elif a['doterm'] and not b['doterm']:
            counts['unterminated'] += 1
            if where:
                counts['unterminated_covered'] += 1
                lists['unterminated'].append([b['pcds'], where, a['doterm'], b['usrtypind']])
        if a['lad'] != b['lad']:
            counts['lad_changed'] += 1
            if where:
                counts['lad_changed_covered'] += 1
                lists['lad_changed'].append([b['pcds'], a['lad'], place(a), b['lad'], place(b), b['doterm'] or 'live'])
        if a['usrtypind'] != b['usrtypind']:
            counts['usr_changed'] += 1
            if where:
                counts['usr_changed_covered'] += 1
                lists['usr_changed'].append([b['pcds'], where, a['usrtypind'], b['usrtypind'], b['doterm'] or 'live'])
        if a['gridind'] != b['gridind']:
            counts['grid_changed'] += 1
            if where:
                counts['grid_changed_covered'] += 1
                lists['grid_changed'].append([b['pcds'], where, a['gridind'], b['gridind'], b['doterm'] or 'live'])
        metres = distance(a, b)
        if metres:
            moves_all.append(metres)
            if where:
                moves_cov.append(metres)
                counts['moved_covered_live'] += not b['doterm']
                if metres > 100:
                    lists['moved_over_100m'].append([b['pcds'], where, round(metres), b['doterm'] or 'live',
                                                     b['gridind']])
    summary = {'old': Path(old_path).name, 'new': Path(new_path).name, 'counts': dict(sorted(counts.items())),
               'moves_all': _stats(moves_all), 'moves_covered': _stats(moves_cov)}
    return summary, lists


def covered_lads():
    """The score Lambda's LAD_TO_BOROUGH, read from its source (never retyped)."""
    import importlib.util

    spec = importlib.util.spec_from_file_location('score_app_for_delta', ROOT / 'backend/lambdas/score/app.py')
    app = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(app)
    return dict(app.LAD_TO_BOROUGH)


def main(argv=None):
    if hasattr(sys.stdout, 'reconfigure'):
        sys.stdout.reconfigure(encoding='utf-8')
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('old', type=Path, help='the edition in use (data/nspl.csv)')
    ap.add_argument('new', type=Path, help='the new edition, kept beside it')
    ap.add_argument('out', type=Path, help='a folder for summary.json and the per-kind CSVs')
    args = ap.parse_args(argv)
    covered = covered_lads()
    print(f'covered council areas (LAD_TO_BOROUGH): {len(covered)}')
    summary, lists = delta(args.old, args.new, covered)
    args.out.mkdir(parents=True, exist_ok=True)
    (args.out / 'summary.json').write_text(json.dumps(summary, indent=2), encoding='utf-8')
    for name, body in lists.items():
        with (args.out / f'{name}-covered.csv').open('w', newline='', encoding='utf-8') as fh:
            writer = csv.writer(fh)
            writer.writerow(HEADS[name])
            writer.writerows(body)
    print(json.dumps(summary, indent=2))
    return 0


if __name__ == '__main__':
    sys.exit(main())
