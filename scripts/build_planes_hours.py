"""When in the day the planes pass, per postcode: one small file per postcode district, for the viewing-time picker.

WHY THIS EXISTS (Bill's yes, 2026-12-31; mock-up claude.ai/artifact/J6y9VqTx3QEkGztYdmqmRh, pick B)
------------------------------------------------------------------------------------------------
data/planes/ says how many planes pass on a day of each kind. It cannot say when, and for somebody viewing a home that
is the question: at Kew on days Heathrow flies west nearly all of them pass before 3pm or nearly all after it.

AN AVERAGE HOUR WOULD BE TRUE ON NO DAY. Heathrow lands on one runway until 3pm and the other after it, so a place under
one of them gets about 37 planes at 11am on some days and none on others, and "about 16 at 11am" never happens. So the
days are parted first, by the counts at the place itself (halves()): where at least ONE_SIDED of the days with planes
have three quarters of them on one side of 3pm, and each side has at least LEAST_SIDE of the days, the days before 3pm
and the days after it are two rows, each with its own number of days. Everywhere else a kind of day is one row.

WHAT IS LISTED: an airport for a postcode where data/planes/ shows it BUSY_FROM a day or more on some kind of day (a
range's top counts). Under that an hour holds about one plane and the day's figure already says all there is. The same
airports, days, months and large-user rule as data/planes/, read from the same averages file, whose totals the hours must
add up to at every postcode or nothing is written.

ON A CONE'S EDGE (build_planes_overhead.edge()) the hours are those of the busiest of the nine cells within 100 m, and the
entry says so ("edge"): the page then says "up to". Each way of flying is judged and read apart, as data/planes/ judges
them: a place can sit on the edge of the cone under planes flying east and squarely under those flying west. Read from one
cell, TW4 6BW's 320 a day flying west came out as almost none (found in review, before any of it was live). The cell
chosen must hold the very figure data/planes/ prints for that way, or nothing is written.

THE HOURS are the clock in Britain, FIRST to LAST; the night (11pm to 6am) is one figure. An hour's figure is a day's
average over the days of its row, rounded half up. The clock's midnight hour belongs to the day before in summer (the
counts are UTC days): it is in the night's figure only.

OUTPUT
  data/planes-hours/<DISTRICT>.json   gitignored; {"district", "airports": {code: {"cells": [entry...], "postcodes": {pc: n}}}}
      entry: {"westerly"|"easterly": [[days, [hour...], night, "before"|"after"|""] ...], "edge": [each way on one]?}
  data/planes-hours/index.json        which districts have a file, the hours, the switch and the rule's words
  data/planes-hours-manifest.json     TRACKED: each file's size and MD5

    python -I scripts/build_planes_hours.py --write
    python -I scripts/build_planes_hours.py --check
    python -I scripts/build_planes_hours.py --at "TW9 3PZ"
"""

import argparse
import importlib.util
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / 'data' / 'planes-hours'
MANIFEST = ROOT / 'data' / 'planes-hours-manifest.json'


def _load(name):
    if name in sys.modules:
        return sys.modules[name]
    spec = importlib.util.spec_from_file_location(name, ROOT / 'scripts' / f'{name}.py')
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


po = _load('build_planes_overhead')
ah = _load('adsb_hours')
pa, ao = po.pa, po.ao

BUSY_FROM = 20  # planes a day on some kind of day: about one an hour
FIRST, LAST = 6, 22  # the hours a visitor can pick: 6am to the hour beginning 10pm
SWITCH = 15  # 3pm: when Heathrow swaps its landing runway
SIDE = 3  # a day is one-sided when one side of the switch has at least this many times the other's planes...
MIN_FLOWN = 5  # ...and there were at least this many to judge by
ONE_SIDED = 0.8  # the share of a place's days with planes that must be one-sided before they are parted
LEAST_SIDE = 0.15  # and the least share of its days on the rarer side: a few odd days are not a pattern
TOLD = ('westerly', 'easterly')  # a day that flew both ways is some of each: an hour's average over those is true of none
MIN_DAYS = 10  # fewer days of a kind than this give no hours: an hour of three days is an anecdote


def halves(hours):
    """How to part one place's days of one kind, from its counts [day, hour of 24]: (before, after) as masks over the
    days, or None where they are one pattern."""
    morning, evening = hours[:, FIRST:SWITCH].sum(1), hours[:, SWITCH:LAST + 1].sum(1)
    flown = morning + evening >= MIN_FLOWN
    before = flown & (morning >= SIDE * evening)
    after = flown & (evening >= SIDE * morning)
    if not flown.any() or (before | after).sum() < ONE_SIDED * flown.sum():
        return None
    if min(before.sum(), after.sum()) < LEAST_SIDE * len(hours):
        return None
    return before, after


def row(hours, side=''):
    """[days, [each hour's average], the night's average, which side of the switch]."""
    mean = hours.mean(0)
    day = [int(np.floor(v + 0.5)) for v in mean[FIRST:LAST + 1]]
    night = float(mean[:FIRST].sum() + mean[LAST + 1:].sum())
    return [len(hours), day, int(np.floor(night + 0.5)), side]


def rows(hours):
    """One place's rows for one kind of day. Where its days part, the days that were on neither side make a third row,
    so the days always add up."""
    if len(hours) < MIN_DAYS:
        return []
    parted = halves(hours)
    if parted is None:
        return [row(hours)]
    before, after = parted
    out = [row(hours[before], 'before'), row(hours[after], 'after')]
    rest = ~(before | after)
    return out + ([row(hours[rest])] if rest.any() else [])


def told_rows(counts, kind, cell, k):
    """The rows of one cell for one way of flying."""
    return rows(counts[cell][kind == pa.CLASSES.index(k)])


def wanted(arrays, skip):
    """[(airport column, postcode indexes, whether each way of TOLD is on an edge there)] for every airport listed."""
    ai = list(arrays['angles']).index(po.ANGLE)
    mean, lo, hi = (np.nan_to_num(arrays[k][:, :, :, ai], nan=0.0) for k in ('mean', 'mean_lo', 'mean_hi'))
    home = np.array([str(p) not in skip for p in arrays['postcode']])
    out = []
    for a in range(mean.shape[1]):
        edge = (hi[:, a] - lo[:, a] >= po.EDGE_MIN_GAP) & (hi[:, a] >= po.EDGE_MIN_RATIO * lo[:, a])
        told = np.where(edge, hi[:, a], mean[:, a]).max(1)
        on = np.flatnonzero(home & (np.floor(told + 0.5) >= BUSY_FROM))
        if len(on):
            out.append((a, on, edge[on][:, [pa.CLASSES.index(k) for k in TOLD]]))
    return out


def day_cells(job):
    """One day's counts by the clock hour at each airport's cells: {airport column: uint8 [cell, 24]}."""
    path, day, take = job
    meta, runs = ah.read(path)
    off = ah.local_offset(day)
    out = {}
    for a, code, j, i in take:
        k = meta['codes'].index(code) * ah.HOURS
        got = pa.at_cells(runs, j, i, [k + (h - off) % 24 for h in range(24)])
        if got.max(initial=0) > 255:
            raise SystemExit(f'{day}: over 255 planes in one hour from {code}: not a real count')
        out[a] = got.astype(np.uint8)
    return day, out


def build(arrays, meta, plan, *, skip, hours_dir, jobs=4, progress=None):
    """{file name: object} for every district with a busy airport, and index.json."""
    codes = [str(c) for c in arrays['airports']]
    ai = list(arrays['angles']).index(po.ANGLE)
    row_j = (arrays['northing'] // ao.CELL_M).astype(np.int64)
    col_i = (arrays['easting'] // ao.CELL_M).astype(np.int64)
    own = row_j * ao.NCOLS + col_i
    around = [dj * ao.NCOLS + di for dj, di in pa.NEIGHBOURHOOD]
    listed = wanted(arrays, skip)
    keys = {a: np.unique(np.concatenate([own[on]] + [own[on[edge.any(1)]] + d for d in around])) for a, on, edge in listed}
    labels, published = plan['labels'], meta['published']
    used = {a: [d for d in plan['kept'] if labels.get((d, codes[a])) and f'{d:%Y%m}' in published[codes[a]]['months']]
            for a in keys}
    days = sorted({d for v in used.values() for d in v})
    missing = [d for d in days if not (hours_dir / f'{d}.npz').exists()]
    if missing:
        raise SystemExit(f'{len(missing)} day(s) have no hourly count, such as {missing[0]}: scripts/adsb_hours.py')
    counts = {a: np.zeros((len(k), len(used[a]), 24), np.uint8) for a, k in keys.items()}
    at = {a: {d: n for n, d in enumerate(used[a])} for a in keys}
    work = [(hours_dir / f'{d}.npz', d, [(a, codes[a], keys[a] // ao.NCOLS, keys[a] % ao.NCOLS) for a in keys if d in at[a]])
            for d in days]
    with ThreadPoolExecutor(jobs) as pool:  # threads: unzipping and numpy let go of the lock, and nothing is copied over
        for n, (d, got) in enumerate(pool.map(day_cells, work), 1):
            for a, c in got.items():
                counts[a][:, at[a][d]] = c
            if progress and n % 60 == 0:
                progress(f'{n} of {len(days)} days read')

    files = {}
    for a, on, edge in listed:
        code = codes[a]
        kind = np.array([pa.CLASSES.index(labels[(d, code)]) for d in used[a]])
        c, key = counts[a], keys[a]
        per_kind = np.stack([c[:, kind == q].sum((1, 2), dtype=np.int64) for q in range(len(pa.CLASSES))], 1)
        mine = np.searchsorted(key, own[on])
        if not np.array_equal(per_kind[mine], arrays['total'][on, a, :, ai]):
            raise SystemExit(f'{code}: the hours do not add up to the averages file: rebuild one of them')
        # The cell each way is read from: the postcode's own, or on an edge the busiest within 100 m for that way.
        per_day = per_kind / np.maximum(1, np.bincount(kind, minlength=len(pa.CLASSES)))
        cell = np.stack([mine] * len(TOLD), 1)
        for t, q in enumerate(pa.CLASSES.index(k) for k in TOLD):
            e = np.flatnonzero(edge[:, t])
            if not len(e):
                continue
            ring = np.stack([np.searchsorted(key, own[on[e]] + d) for d in around], 1)
            cell[e, t] = ring[np.arange(len(e)), per_day[ring, q].argmax(1)]
            if not np.allclose(per_day[cell[e, t], q], arrays['mean_hi'][on[e], a, q, ai], rtol=1e-4, atol=1e-3):
                raise SystemExit(f'{code}: on an edge the hours are not those of the figure the day is given')
        entries, seen = {}, {}
        for p, *at_edge in zip(on, cell.tolist(), edge.tolist(), strict=True):
            place = tuple(map(tuple, at_edge))  # ((cell flying west, flying east), (on an edge flying west, flying east))
            if place not in entries:
                told = {k: r for t, k in enumerate(TOLD) if (r := told_rows(c, kind, place[0][t], k))}
                on_edge = [k for t, k in enumerate(TOLD) if place[1][t] and k in told]
                entries[place] = told | ({'edge': on_edge} if on_edge else {})
            pc = str(arrays['postcode'][p])
            district = pc.split()[0]
            f = files.setdefault(f'{district}.json', {'district': district, 'airports': {}})
            into = f['airports'].setdefault(code, {'cells': [], 'postcodes': {}})
            if (district, place) not in seen:
                seen[(district, place)] = len(into['cells'])
                into['cells'].append(entries[place])
            into['postcodes'][pc] = seen[(district, place)]
        if progress:
            progress(f'{code}: {len(on):,} postcodes, {int(edge.any(1).sum()):,} on an edge, {len(entries):,} places')
    files['index.json'] = {
        'districts': sorted(f['district'] for f in files.values()),
        'first': FIRST, 'last': LAST, 'switch': SWITCH, 'busy_from': BUSY_FROM,
        'classes': list(pa.CLASSES),
        'licence': 'Open Database License (ODbL) 1.0', 'credits': ['Flight tracks: adsb.lol (ODbL 1.0)'],
    }
    return files


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--write', action='store_true')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--at', action='append', default=[], help='print what a postcode is told')
    ap.add_argument('--jobs', type=int, default=4)
    ap.add_argument('--strict', action='store_true', help='for a deploy: counts that are not here are a failure')
    a = ap.parse_args()
    missing = [what for what, here in (
        (po.AVERAGES.name, po.AVERAGES.exists()),
        ('data/adsb/overflights/', any(pa.DAY_DIR.glob('????-??-??.npz'))),
        ('data/adsb/hours/ (made by scripts/adsb_hours.py)', any(ah.OUT_DIR.glob('????-??-??.npz')))) if not here]
    if missing:
        # Unrunnable is not failed, and never a pass: preflight reads a leading INCONCLUSIVE and names the gate. Counts that
        # are here but short of a day are a failure (build() names the days): a planes roll not followed by its hours.
        soft = a.check and not (a.write or a.strict)
        print(('INCONCLUSIVE: ' if soft else 'FAIL: ') + 'missing ' + '; '.join(missing))
        return 0 if soft else 1
    arrays, meta = pa.read(po.AVERAGES)
    metas = pa.read_metas(sorted(pa.DAY_DIR.glob('????-??-??.npz')))
    files = build(arrays, meta, pa.plan_days(metas), skip=pa.large_users(), hours_dir=ah.OUT_DIR, jobs=a.jobs,
                  progress=lambda s: print(s, flush=True))
    encoded = {name: po.encode(obj) for name, obj in files.items()}
    if a.write:
        po.write(encoded, OUT_DIR, MANIFEST)
        print(f'{len(encoded) - 1} district files and index.json, {sum(map(len, encoded.values())) / 1e6:.1f} MB')
    if a.check:
        problems = po.check(encoded, OUT_DIR, MANIFEST)
        print('\n'.join(problems) if problems else 'OK')
        if problems:
            return 1
    for want in a.at:
        pc = ' '.join(want.upper().split())
        for code, f in files.get(f'{pc.split()[0]}.json', {'airports': {}})['airports'].items():
            if pc in f['postcodes']:
                print(pc, code, f['cells'][f['postcodes'][pc]])
    return 0


if __name__ == '__main__':
    sys.exit(main())
