"""Energy ratings per council (`epcDistribution` in /v1/score): counted from MHCLG's domestic EPC register.

Bill's picks, 2026-12-19 (research page claude.ai/artifact/FNdKtQm2VNCf4o11yovFVe): the full register, because only
it splits by tenure (ONS's council tables do not); the file is read once, only COUNTS are kept, and it is deleted;
the API first. Every field but the address and postcode is under the Open Government Licence v3.0; the address
lines are personal data, so this script reads six columns by position and never keeps, prints or writes any other.

What is counted, for each council area the score Lambda holds (`LAD_TO_BOROUGH`, read from app.py, never retyped):
the LATEST certificate per home (UPRN) lodged in the ten years before the file was rebuilt (a certificate is valid
for ten years), by band A-G, and by tenure as the assessor recorded it (owner-occupied, private rented, social
rented, or not recorded). A certificate with no UPRN cannot be told apart from another of the same home, so it is
left out and counted, per council. ONS's tables still use Barnsley's and Sheffield's pre-2023 codes; a certificate
under one would be mapped forward (OLD_CODES), though the count of 2026-12-19 found none (`oldCodeMapped` 0).

The counting rule is held by tests/test_build_epc_distribution.py on a small zip it writes itself (the latest per
UPRN, a same-day tie, the window's two edges, the tenure codes, the old codes, a clamped score); the Lambda reads this
script's TENURES and BANDS order, held equal to its EPC_TENURES and EPC_BANDS there too.

Usage:
  python -I scripts/build_epc_distribution.py --register <domestic-csv.zip> --as-of 2026-12-01 --write
      count the file (MHCLG's /api/files/domestic/csv; --as-of is the date its /info says it was rebuilt), then write
      data/epc-distribution.json and the Lambda's EPC-DISTRIBUTION block
  python scripts/build_epc_distribution.py --check
      the data file and the Lambda block agree, every council the Lambda holds is counted, and the counts add up
  python -I scripts/build_epc_distribution.py --register <zip> --as-of 2025-04-01 --measure <scratch.json>
      count another window into a scratch file, the repo untouched: ONS's own ten years to March 2025 reproduce its
      per-council medians (70 of 97 equal, 94 within a point) and band C shares (81 within 2 points), 2026-12-19

After a --write, DELETE the zip: it lists homes by address (privacy s5 #epc-counts). Nothing reads it again.

Run it under `python -I`: the zip is a download (CLAUDE.md, untrusted input).
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import io
import json
import re
import sys
import zipfile
from array import array
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LAMBDA = ROOT / 'backend' / 'lambdas' / 'score' / 'app.py'
OUT = ROOT / 'data' / 'epc-distribution.json'
BEGIN = '# EPC-DISTRIBUTION:BEGIN (scripts/build_epc_distribution.py --write; never edit by hand)'
END = '# EPC-DISTRIBUTION:END'

BANDS = 'ABCDEFG'
TENURES = ('ownerOccupied', 'privateRented', 'socialRented', 'notRecorded')
# The register's spellings over the years, lower-cased. Anything else is "notRecorded" AND counted by its spelling,
# so a new spelling shows up in the run's report instead of vanishing into the gap.
TENURE_OF = {
    'owner-occupied': 0, 'owner occupied': 0, '1': 0,
    'rented (private)': 1, 'rental (private)': 1, '3': 1,
    'rented (social)': 2, 'rental (social)': 2, '2': 2,
    'unknown': 3, 'no data!': 3, '': 3,
}
# ONS gave Barnsley and Sheffield new codes at the 2023 boundary change; ONS's own tables keep the old ones.
OLD_CODES = {'E08000016': 'E08000038', 'E08000019': 'E08000039'}
COLUMNS = ('LOCAL_AUTHORITY', 'UPRN', 'LODGEMENT_DATE', 'TENURE', 'CURRENT_ENERGY_RATING', 'CURRENT_ENERGY_EFFICIENCY')
SCORE_CAP = 127  # 7 bits; a SAP score past 100 is a home that exports energy, capped only for packing (bands are kept)
EPOCH = dt.date(2000, 1, 1)


def councils():
    """{ONS code: (city, council name)} as the score Lambda holds them."""
    src = LAMBDA.read_text(encoding='utf-8')
    m = re.search(r'^LAD_TO_BOROUGH = \{(.*?)^\}', src, re.S | re.M)
    if not m:
        raise SystemExit('LAD_TO_BOROUGH not found in the score Lambda')
    found = re.findall(r"'([EW]0\d{7})': \('(\w+)', '([^']+)'\)", m.group(1))
    return {code: (city, name) for code, city, name in found}


def years_needed(as_of: dt.date):
    start = as_of.replace(year=as_of.year - 10)
    return start, range(start.year, as_of.year + 1)


def count(zip_path: Path, as_of: dt.date):
    """Read the certificates once; return (per-council counts, a report of what was read and left out)."""
    held = councils()
    codes = sorted(held)
    index = {c: i for i, c in enumerate(codes)}
    start, years = years_needed(as_of)
    start_days, end_days = (start - EPOCH).days, (as_of - EPOCH).days  # lodged on or after start, before as_of
    uprns, packed = array('q'), array('q')
    without_uprn = [0] * len(codes)  # per council: certificates left out for want of a UPRN, said in the API
    report = {'rows': 0, 'shortRow': 0, 'badDate': 0, 'inWindowOurs': 0, 'noUprn': 0, 'badBand': 0, 'badScore': 0,
              'scoreClamped': 0, 'oldCodeMapped': 0, 'wrongYearFile': 0, 'tenureSpellings': {}, 'files': []}
    with zipfile.ZipFile(zip_path) as z:
        members = sorted(i.filename for i in z.infolist() if re.fullmatch(r'certificates-(\d{4})\.csv', i.filename))
        wanted = [m for m in members if int(m[13:17]) in years]
        if not wanted:
            raise SystemExit(f'no certificates-YYYY.csv for {years.start}-{years.stop - 1} in the zip')
        for name in wanted:
            file_year = int(name[13:17])
            with z.open(name) as raw:
                reader = csv.reader(io.TextIOWrapper(raw, encoding='utf-8', newline=''))
                head = [h.strip().upper() for h in next(reader)]
                missing = [c for c in COLUMNS if c not in head]
                if missing:
                    raise SystemExit(f'{name}: columns missing {missing}')
                la, up, ld, te, ra, sc = (head.index(c) for c in COLUMNS)
                width = max(la, up, ld, te, ra, sc)
                n = 0
                for row in reader:
                    n += 1
                    if len(row) <= width:
                        report['shortRow'] += 1
                        continue
                    date = row[ld]
                    if date[:4] != str(file_year):
                        report['wrongYearFile'] += 1
                    code = row[la]
                    if code in OLD_CODES:
                        code = OLD_CODES[code]
                        report['oldCodeMapped'] += 1
                    i = index.get(code)
                    if i is None:
                        continue
                    try:
                        days = (dt.date(int(date[:4]), int(date[5:7]), int(date[8:10])) - EPOCH).days
                    except ValueError:
                        report['badDate'] += 1  # a council of ours, its date unreadable
                        continue
                    if not start_days <= days < end_days:
                        continue
                    report['inWindowOurs'] += 1
                    uprn = row[up].strip()
                    if not uprn.isdigit():
                        report['noUprn'] += 1
                        without_uprn[i] += 1
                        continue
                    band = BANDS.find(row[ra].strip().upper())
                    if band < 0 or len(row[ra].strip()) != 1:
                        report['badBand'] += 1
                        continue
                    try:
                        score = int(row[sc])
                    except ValueError:
                        report['badScore'] += 1
                        continue
                    spelling = row[te].strip().lower()
                    tenure = TENURE_OF.get(spelling)
                    if tenure is None:
                        tenure = 3
                        report['tenureSpellings'][spelling] = report['tenureSpellings'].get(spelling, 0) + 1
                    if not 0 <= score <= SCORE_CAP:
                        report['scoreClamped'] += 1
                        score = max(0, min(score, SCORE_CAP))
                    uprns.append(int(uprn))
                    packed.append((days << 20) | (i << 12) | (tenure << 10) | (band << 7) | score)
                report['rows'] += n
                report['files'].append(name)
                print(f'  {name}: {n:,} rows read; {len(uprns):,} certificates kept so far', flush=True)
    return tally(uprns, packed, codes, without_uprn), report


def tally(uprns, packed, codes, without_uprn):
    """The latest certificate per UPRN (latest lodgement day; the file's own order breaks a same-day tie), counted."""
    import numpy as np  # noqa: PLC0415 - only the counting run needs it

    u = np.frombuffer(uprns, dtype=np.int64)
    p = np.frombuffer(packed, dtype=np.int64)
    order = np.lexsort((p >> 20, u))  # by UPRN, then by day; stable, so the later row wins a tie
    u, p = u[order], p[order]
    last = np.ones(len(u), dtype=bool)
    last[:-1] = u[1:] != u[:-1]
    p = p[last]
    council = (p >> 12) & 0xFF
    tenure = (p >> 10) & 0x3
    band = (p >> 7) & 0x7
    score = p & 0x7F
    out = {}
    for i, code in enumerate(codes):
        mine = council == i
        if not mine.any():
            continue
        t, b, s = tenure[mine], band[mine], score[mine]
        rec = {'certified': int(mine.sum()),
               'bands': [int((b == k).sum()) for k in range(7)],
               'tenure': {name: [int(((t == j) & (b == k)).sum()) for k in range(7)] for j, name in enumerate(TENURES)},
               'medianScore': median(s),
               'withoutUprn': without_uprn[i]}
        out[code] = rec
    return out


def median(values):
    """The middle score, or the mean of the middle two: half a point at most, never rounded here."""
    import numpy as np  # noqa: PLC0415

    m = float(np.median(values))
    return int(m) if m.is_integer() else m


def document(per_council, report, as_of: dt.date):
    start, _ = years_needed(as_of)
    last_day = as_of - dt.timedelta(days=1)
    return {
        'source': ('Ministry of Housing, Communities and Local Government, Energy Performance of Buildings Register, '
                   f'domestic certificates (the full file rebuilt {as_of.isoformat()}), Open Government Licence v3.0'),
        'lodged': {'from': start.isoformat(), 'to': last_day.isoformat()},
        'rule': ('the latest certificate per home (UPRN) lodged in those ten years, by band A-G and by tenure as '
                 'recorded at the assessment; certificates without a UPRN are left out'),
        'bands': list(BANDS),
        'tenures': list(TENURES),
        'generator': 'scripts/build_epc_distribution.py --register <domestic-csv.zip> --as-of <rebuilt> --write',
        'read': {k: v for k, v in report.items() if k != 'files'},
        'councils': dict(sorted(per_council.items())),
    }


def render_lambda(doc):
    """The Lambda's table: {code: (bands, owner, private, social, not recorded, median, certificates without a UPRN)},
    counts, one council a line."""
    lines = [BEGIN,
             '# Counts written with data/epc-distribution.json, which names the register file they came from.',
             f"EPC_LODGED = ({doc['lodged']['from']!r}, {doc['lodged']['to']!r})",
             'EPC_DISTRIBUTION = {']
    for code, r in doc['councils'].items():
        parts = [tuple(r['bands'])] + [tuple(r['tenure'][t]) for t in TENURES] + [r['medianScore'], r['withoutUprn']]
        lines.append(f'    {code!r}: {tuple(parts)!r},')
    lines += ['}', END]
    return '\n'.join(lines)


def lambda_block_now():
    m = re.search(re.escape(BEGIN) + r'.*?' + re.escape(END), LAMBDA.read_text(encoding='utf-8'), re.S)
    return m.group(0) if m else None


def problems(doc):
    """What is wrong with a counted document: a council missing, or counts that do not add up."""
    out = []
    held = councils()
    missing = sorted(set(held) - set(doc['councils']))
    if missing:
        out.append(f'councils the Lambda holds with no count: {missing}')
    extra = sorted(set(doc['councils']) - set(held))
    if extra:
        out.append(f'counted councils the Lambda does not hold: {extra}')
    for code, r in doc['councils'].items():
        if sum(r['bands']) != r['certified']:
            out.append(f'{code}: bands add to {sum(r["bands"])}, not {r["certified"]}')
        by_band = [sum(r['tenure'][t][k] for t in TENURES) for k in range(7)]
        if by_band != r['bands']:
            out.append(f'{code}: the tenures do not add to the bands')
        if not isinstance(r.get('withoutUprn'), int) or r['withoutUprn'] < 0:
            out.append(f'{code}: no count of the certificates left out for want of a UPRN')
        if r['certified'] < 1000:
            out.append(f'{code}: only {r["certified"]} homes counted, too few for a whole council')
    return out


def check():
    if not OUT.exists():
        print(f'{OUT.relative_to(ROOT)} is missing: run --register ... --write', file=sys.stderr)
        return 1
    doc = json.loads(OUT.read_text(encoding='utf-8'))
    bad = problems(doc)
    block = lambda_block_now()
    if block is None:
        bad.append(f'{LAMBDA.relative_to(ROOT)} has no EPC-DISTRIBUTION markers')
    elif block != render_lambda(doc):
        bad.append('the Lambda block differs from data/epc-distribution.json: run --write')
    if bad:
        print('\n'.join(bad), file=sys.stderr)
        return 1
    print(f"OK: {len(doc['councils'])} councils, lodged {doc['lodged']['from']} to {doc['lodged']['to']}, "
          'the Lambda block equal to the data file')
    return 0


def write(zip_path: Path, as_of: dt.date):
    per_council, report = count(zip_path, as_of)
    doc = document(per_council, report, as_of)
    bad = problems(doc)
    if bad:
        print('\n'.join(bad), file=sys.stderr)
        return 1
    src = LAMBDA.read_text(encoding='utf-8')
    if lambda_block_now() is None:
        print(f'{LAMBDA.relative_to(ROOT)} has no EPC-DISTRIBUTION markers', file=sys.stderr)
        return 1
    OUT.write_text(json.dumps(doc, indent=1, ensure_ascii=False) + '\n', encoding='utf-8', newline='\n')
    new = re.sub(re.escape(BEGIN) + r'.*?' + re.escape(END), lambda _m: render_lambda(doc), src, count=1, flags=re.S)
    LAMBDA.write_bytes(new.encode('utf-8'))
    r = doc['read']
    print(f"wrote {OUT.relative_to(ROOT)} and the Lambda block: {len(doc['councils'])} councils; "
          f"{r['rows']:,} rows read, {r['inWindowOurs']:,} in the window in our councils, {r['noUprn']:,} without a "
          f"UPRN, {r['badBand']:,} without a band, {r['badDate']:,} with an unreadable date, {r['shortRow']:,} short rows, "
          f"{r['scoreClamped']:,} scores clamped, {r['oldCodeMapped']:,} under an old code; "
          f"{sum(x['certified'] for x in doc['councils'].values()):,} homes")
    if r['tenureSpellings']:
        print(f"tenure spellings read as not recorded: {r['tenureSpellings']}")
    if r['wrongYearFile']:
        print(f"{r['wrongYearFile']:,} rows sat in another year's file (checked: only the window's files are read)")
    return 0


def main(argv=None):
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--register', type=Path, help="MHCLG's domestic-csv.zip")
    ap.add_argument('--as-of', help='the date the file was rebuilt (its /info lastUpdated), YYYY-MM-DD')
    ap.add_argument('--write', action='store_true')
    ap.add_argument('--check', action='store_true')
    ap.add_argument('--measure', type=Path,
                    help='count with --register and --as-of into this file only, touching nothing in the repo: '
                         "e.g. --as-of 2025-04-01 for ONS's own ten years, to compare like with like")
    a = ap.parse_args(argv)
    if a.check:
        return check()
    if a.measure and a.register and a.as_of:
        per_council, report = count(a.register, dt.date.fromisoformat(a.as_of))
        doc = document(per_council, report, dt.date.fromisoformat(a.as_of))
        a.measure.write_text(json.dumps(doc, indent=1) + '\n', encoding='utf-8', newline='\n')
        print(f'measured into {a.measure}: {len(per_council)} councils (the repo is untouched)')
        return 0
    if a.write and a.register and a.as_of:
        return write(a.register, dt.date.fromisoformat(a.as_of))
    ap.print_help()
    return 2


if __name__ == '__main__':
    sys.exit(main())
