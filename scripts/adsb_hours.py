"""Count each day's overflights by the hour, on the grid and by the definition the day files already use. UK only.

WHY THIS EXISTS (2026-12-31)
----------------------------
A day's figure hides when the planes come. At Kew (TW9 3PZ) on days Heathrow flies west nearly all of them pass
before 3pm or nearly all after it, because Heathrow swaps its landing runway then, so somebody viewing a home at
11am can hear about 37 in the hour or none. Bill's yes to the viewing-time picker (31 Dec 2026) needs every day
counted by the hour; scripts/adsb_overflights.py keeps only a day's total in each cell.

THE COUNT IS THE DAY FILE'S OWN, SPLIT. The heights, steps, passes, cones and airports are that script's functions,
at CAP 1498's headline angle, for airports only (never "other"). A pass that is over a cell as the hour turns is
counted ONCE, in the hour it arrived: what the pass has covered by the end of an hour, less what it had covered
before that hour began. So the hours of a cell add up to the day file's count for it, exactly, and every file is
compared with its day file over the whole grid before it is written (same_as_day()). A difference is refused, which
is also what stops this script and that one drifting apart.

THE HOURS ARE UTC, 0 to 23 of the UTC day, as the day files' `movements` are; local_hours() turns them into the
clock a visitor reads.

WHAT AN HOURS FILE HOLDS: data/adsb/hours/<day>.npz (gitignored), about 2.4 MB: runs [a * 24 + hour, j, first, last,
n], `a` the airport's index in `codes`, packed as the day files' are; and a JSON `meta` with the codes and the
definition the day was counted under.

    python scripts/adsb_hours.py --jobs 3          # every day that has a day file and no hours file
    python scripts/adsb_hours.py 2026-07-28 --force
    python scripts/adsb_hours.py --at 519153,176729 2026-07-28
"""

import argparse
import datetime as dt
import gzip
import importlib.util
import json
import os
import sys
import time
from concurrent.futures import ProcessPoolExecutor, as_completed
from pathlib import Path
from zoneinfo import ZoneInfo

import numpy as np

ROOT = Path(__file__).resolve().parent.parent
EXTRACTS = ROOT / 'data' / 'adsb' / 'extract'
DAY_DIR = ROOT / 'data' / 'adsb' / 'overflights'
OUT_DIR = ROOT / 'data' / 'adsb' / 'hours'


def _load(name):
    if name in sys.modules:
        return sys.modules[name]
    spec = importlib.util.spec_from_file_location(name, ROOT / 'scripts' / f'{name}.py')
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)
    return mod


ao = _load('adsb_overflights')
mv = ao.mv

HOURS = 24
ANGLE = ao.ANGLES[0]  # the headline threshold, the only one the site shows
LONDON = ZoneInfo('Europe/London')


def start_of(day):
    return dt.datetime(day.year, day.month, day.day, tzinfo=dt.UTC).timestamp()


def local_offset(day):
    """Whole hours to add to a UTC hour of `day` for the clock in Britain, read at noon: the clocks change at 01:00
    UTC, so on those two days only the hour before it is out by one."""
    noon = dt.datetime(day.year, day.month, day.day, 12, tzinfo=dt.UTC)
    return int(noon.astimezone(LONDON).utcoffset().total_seconds() // 3600)


def by_hour(steps, airport, ncodes, t0):
    """Runs [a * 24 + hour, j, first, last, n] for steps already numbered into passes and credited to airports."""
    use = np.flatnonzero(airport < ncodes)
    radius = ao.cone_radius_m(steps['agl_ft'][use] * ao.FT_M, ANGLE)
    x, y, p = steps['x'][use], steps['y'][use], steps['pass'][use]
    a = airport[use].astype(np.int64)
    h = np.clip((steps['t'][use] - t0) // 3600, 0, HOURS - 1).astype(np.int64)
    cuts = [0]  # as count_cells(): a chunk ends on a pass boundary, or a pass split in two would count twice
    for b in np.flatnonzero(np.diff(p)) + 1:
        if b - cuts[-1] >= ao.STEPS_PER_CHUNK:
            cuts.append(int(b))
    cuts.append(len(p))
    found = [[], [], [], [], []]

    def add(group, rows, hour_of, weight):
        g, j, lo, hi = ao.union(group, *rows)
        columns = ((g % ncodes) * HOURS + hour_of(g), j, lo, hi, np.full(len(j), weight, np.int64))
        for into, column in zip(found, columns, strict=True):
            into.append(column)

    for c0, c1 in zip(cuts[:-1], cuts[1:], strict=True):
        if c0 == c1:
            continue
        s, j, lo, hi = ao.cone_rows(x[c0:c1], y[c0:c1], radius[c0:c1])
        group = (p[c0:c1] - p[c0]) * ncodes + a[c0:c1]
        hour = h[c0:c1]
        n = int(group.max()) + 1
        begins, ends = np.full(n, HOURS), np.full(n, -1)
        np.minimum.at(begins, group, hour)
        np.maximum.at(ends, group, hour)
        group, hour = group[s], hour[s]
        within = begins[group] == ends[group]  # nearly every pass: over and gone inside one hour
        add(group[within], (j[within], lo[within], hi[within]), lambda g, at=begins: at[g], 1)
        turned = ~within
        group, hour, j, lo, hi = group[turned], hour[turned], j[turned], lo[turned], hi[turned]
        for q in range(HOURS):
            going = (begins[group] <= q) & (ends[group] >= q)
            by_the_end, before = going & (hour <= q), going & (hour < q)
            if by_the_end.any():
                add(group[by_the_end], (j[by_the_end], lo[by_the_end], hi[by_the_end]), lambda g, q=q: q, 1)
            if before.any():
                add(group[before], (j[before], lo[before], hi[before]), lambda g, q=q: q, -1)
    return ao.sweep(*(np.concatenate(v) if v else np.empty(0, np.int64) for v in found)).astype(np.int64)


def merged(runs):
    """Runs [group, j, first, last, n] with neighbours of one value joined, so two lists are equal only when every
    cell is: sweep() cuts a run wherever any interval began, which depends on how the counts were split."""
    r = np.asarray(runs, np.int64)
    if not len(r):
        return r
    new = np.ones(len(r), bool)
    new[1:] = ((r[1:, 0] != r[:-1, 0]) | (r[1:, 1] != r[:-1, 1]) | (r[1:, 2] != r[:-1, 3] + 1)
               | (r[1:, 4] != r[:-1, 4]))
    at = np.flatnonzero(new)
    end = np.append(at[1:], len(r)) - 1
    return np.column_stack([r[at, 0], r[at, 1], r[at, 2], r[end, 3], r[at, 4]])


def same_as_day(runs, by_airport, ncodes):
    """Whether the hours of every cell add up to the day file's per-airport count for it, over the whole grid."""
    summed = ao.sweep(runs[:, 0] // HOURS, runs[:, 1], runs[:, 2], runs[:, 3], runs[:, 4])
    a, b = merged(summed), merged(by_airport[by_airport[:, 0] < ncodes])
    return a.shape == b.shape and bool((a == b).all())


def uk_traces(path):
    """The extract's traces with their UK points, as count_day() keeps them."""
    out = []
    with gzip.open(path, 'rt', encoding='utf-8') as fh:
        for line in fh:
            rec = json.loads(line)
            pts = [p for p in rec['pts'] if mv.region_of(p[2]) == 'uk']
            if len(pts) > 1:
                out.append({**rec, 'pts': pts})
    return out


def count(day):
    """(runs, codes, definition) for one day, refused unless its hours add up to its day file."""
    meta, cells = ao.read_day(DAY_DIR / f'{day}.npz')
    traces = uk_traces(EXTRACTS / f'{day}.jsonl.gz')
    airports = ao.uk_airports()
    codes = sorted(airports)
    if meta['codes'] != codes + [ao.OTHER]:
        raise ao.DayError('its day file holds other airports than the procedure files now do: recount the day')
    by_trace, _, _ = ao.day_movements(traces, airports)
    pts = ao.flatten(traces)
    traces.clear()  # as count_day(): the points are in arrays now, the lists were most of the memory
    centres = {c: ao._TO_BNG.transform(airports[c]['centre'][1], airports[c]['centre'][0]) for c in codes}
    x, y = (np.asarray(v, dtype=float) for v in ao._TO_BNG.transform(pts['lon'], pts['lat']))
    msl, _ = ao.msl_heights(pts, ao.nearest_airport(x, y, codes, centres), codes)
    walked = ao.walk(pts, x, y, msl)
    walked['agl_ft'] = walked['h_ft'] - ao.load_ground().at(walked['x'], walked['y']) / ao.FT_M
    steps = ao.passes(walked)
    runs = by_hour(steps, ao.attribute(steps, by_trace, codes), len(codes), start_of(day))
    if not same_as_day(runs, cells[ANGLE][1], len(codes)):
        raise ao.DayError('its hours do not add up to its day file')
    return runs, codes, meta['definition']


def write(day, runs, codes, definition):
    """One .npz, written whole or not at all, as the day files are."""
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    out = OUT_DIR / f'{day}.npz'
    tmp = out.with_name(out.name + '.partial')
    columns = ao.pack(runs, 'hours')
    columns['hours_a'] = runs[:, 0].astype(np.uint16)  # pack() keeps an airport in a byte; airport and hour need two
    meta = {'day': day.isoformat(), 'codes': codes, 'angle_deg': ANGLE, 'definition': definition,
            'hours': 'UTC, 0 to 23', 'generator': 'scripts/adsb_hours.py',
            'licence': 'derived from adsb.lol (ODbL 1.0); unpublished'}
    with open(tmp, 'wb') as fh:
        np.savez_compressed(fh, meta=np.array(json.dumps(meta, separators=(',', ':'))), **columns)
    os.replace(tmp, out)
    return out


def read(path):
    """(meta, runs [a * 24 + hour, j, first, last, n]) from an hours file; no pickles are loaded."""
    with np.load(path, allow_pickle=False) as z:
        columns = {k: z[k] for k in z.files}
    return json.loads(str(columns['meta'])), ao.unpack(columns, 'hours')


def one(day):
    t = time.time()
    out = write(day, *count(day))
    return f'{day}: {out.stat().st_size / 1e6:.1f} MB in {time.time() - t:.0f} s'


def main():
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('days', nargs='*', type=dt.date.fromisoformat, help='days to count (default: every day not counted yet)')
    ap.add_argument('--jobs', type=int, default=1, help='days counted side by side, up to 3.3 GB of memory each')
    ap.add_argument('--force', action='store_true', help='count a day again though its file exists')
    ap.add_argument('--at', type=ao._point, help='print the hours of the cell holding this BNG point (easting,northing)')
    a = ap.parse_args()
    if a.at:
        for day in a.days:
            meta, runs = read(OUT_DIR / f'{day}.npz')
            for k, code in enumerate(meta['codes']):
                hours = [ao.lookup(runs, *a.at, group=k * HOURS + h) for h in range(HOURS)]
                if any(hours):
                    print(day, code, 'by UTC hour', hours)
        return 0
    days = a.days or sorted(dt.date.fromisoformat(p.stem) for p in DAY_DIR.glob('????-??-??.npz'))
    todo = [d for d in days if a.force or not (OUT_DIR / f'{d}.npz').exists()]
    print(f'{len(days) - len(todo)} day(s) counted already, {len(todo)} to count', flush=True)
    failed = []
    # Never max_tasks_per_child: on Python 3.11 the retired workers were not replaced and the run hung, silently, at
    # day 16 (31 Dec 2026). Nothing is lost by keeping them: after 65 days a worker held 0.4 GB between days.
    with ProcessPoolExecutor(max(1, a.jobs)) as pool:
        waiting = {pool.submit(one, d): d for d in todo}
        for n, done in enumerate(as_completed(waiting), 1):
            try:
                print(f'{n} of {len(todo)}  {done.result()}', flush=True)
            except (ao.DayError, OSError) as exc:  # one bad day must not stop a year's run: listed at the end
                failed.append(f'{waiting[done]}: {exc}')
                print(f'{waiting[done]}: NOT COUNTED: {exc}', flush=True)
    if failed:
        print(f'{len(failed)} day(s) not counted:\n  ' + '\n  '.join(failed))
        return 1
    return 0


if __name__ == '__main__':
    sys.exit(main())
