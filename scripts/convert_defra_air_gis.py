"""DEFRA's annual 1 km air-quality maps, from GOV.UK's GIS downloads, into the CSV shape load_defra_air_quality.py reads.

WHY THIS EXISTS (2026-12-01). Until 2024 DEFRA published its PCM background maps as CSVs on uk-air
(`datastore/pcm/mapno2{year}.csv`). For 2025 DEFRA moved to a new model, CMAQ-Urban, and published the maps on GOV.UK
("Air quality compliance assessment {year}: modelled data and reports") as zipped ESRI shapefiles, while uk-air's 2025
CSV stayed 404: every freshness check read that 404 as "not published yet" for seven weeks. Each shapefile's DBF holds
the cell centre and the value (`CENTER_X`, `CENTER_Y`, `BAND_1`), so only the DBF is read: no geometry, nothing run.

The output keeps OUR grid: each pollutant's own 2024 PCM file (254,905 1 km cells for NO2, 254,904 for PM2.5, each with
its `gridcode`), each cell given the new year's value. The new files cover more cells (157,578 more in 2025: off our grid);
those are counted and left out, so every reader sees the same cells as before. A grid cell with no new value stops the
build: a gap is never written as a reading.

Usage (the downloads are untrusted input: run with `python -I`):
  python -I scripts/convert_defra_air_gis.py --year 2025 --fetch     # download the NO2 and PM2.5 ZIPs, then convert
  python -I scripts/convert_defra_air_gis.py --year 2025             # convert ZIPs already in data/defra-air-gis-<year>/
Writes data/defra_mapno2<year>.csv and data/defra_mappm25<year>g.csv (the names PCM_YEAR reads).
"""
import argparse
import csv
import json
import math
import struct
import sys
import urllib.request
import zipfile
from pathlib import Path
from urllib.parse import urlparse

REPO = Path(__file__).resolve().parent.parent
DATA = REPO / 'data'
PAGE = 'https://www.gov.uk/api/content/government/publications/air-quality-compliance-assessment-{year}-modelled-data-and-reports'
ASSETS = 'https://assets.publishing.service.gov.uk/'
# Caps on untrusted input (audit 2026-12-04 M-5), each well above what GOV.UK sent for 2025: an 89.5 MB ZIP per pollutant
# holding a 30.1 MB DBF. Over a cap stops the run before anything is written or read into memory.
MAX_PAGE_BYTES = 5 * 1024 * 1024
MAX_ZIP_BYTES = 400 * 1024 * 1024
MAX_DBF_BYTES = 300 * 1024 * 1024
# Our grid is each pollutant's OWN last PCM file: the two differ by one cell (NO2 holds 254,905, PM2.5 254,904), and a
# roll must hand every reader exactly the cells it read before.
GRID_YEAR = 2024
# (GOV.UK attachment title, zip name, CSV header pollutant, CSV column, output file, our grid file)
SETS = (
    ('Nitrogen dioxide annual mean {year} (1x1km) GIS', 'no2.zip', 'no2', 'no2{year}', 'defra_mapno2{year}.csv',
     f'defra_mapno2{GRID_YEAR}.csv'),
    ('PM2.5 annual mean {year} (1x1km) GIS', 'pm25.zip', 'pm2.5', 'pm25{year}g', 'defra_mappm25{year}g.csv',
     f'defra_mappm25{GRID_YEAR}g.csv'),
)


def read_dbf(raw: bytes):
    """Yield (center_x, center_y, band_1) strings from a dBASE III table, laid out by its own header."""
    count, header_len, record_len = struct.unpack('<IHH', raw[4:12])
    fields, at = [], 32
    while raw[at] != 0x0D:
        d = raw[at:at + 32]
        fields.append((d[:11].split(b'\0')[0].decode('ascii'), d[16]))
        at += 32
    if [f[0] for f in fields] != ['CENTER_X', 'CENTER_Y', 'BAND_1']:
        sys.exit(f'unexpected DBF fields {[f[0] for f in fields]}: DEFRA changed the format, check before converting')
    if record_len != 1 + sum(size for _, size in fields):
        sys.exit('the DBF record length does not match its fields')
    pos = header_len
    for _ in range(count):
        rec = raw[pos:pos + record_len]
        pos += record_len
        if rec[:1] == b'*':  # a deleted record
            continue
        out, off = [], 1
        for _, size in fields:
            out.append(rec[off:off + size].decode('ascii').strip())
            off += size
        yield out


def read_grid(path: Path) -> dict:
    """Our grid: {(x, y): gridcode} from a PCM CSV (six header lines, then gridcode,x,y,value), counting only the cells
    the loader reads: a value that is not a number (the PCM files' missing marker) is no cell, as in load_grid()."""
    grid = {}
    with path.open(encoding='utf-8') as fh:
        for _ in range(6):
            fh.readline()
        for row in csv.reader(fh):
            if len(row) < 4:
                continue
            try:
                float(row[3])
            except ValueError:
                continue
            grid[(int(float(row[1])), int(float(row[2])))] = row[0]
    return grid


def download(url: str, dest: Path) -> None:
    """Fetch a GOV.UK asset to `dest`, streamed and capped at MAX_ZIP_BYTES, refusing a redirect off the assets host
    (the URL was checked before the request; where it LANDED is checked here). Written to a .part file first, so a
    refused or broken download never leaves a file the converter would read."""
    req = urllib.request.Request(url, headers={'User-Agent': 'sky-score-data-roll'})
    part = dest.with_name(dest.name + '.part')
    too_big = False
    with urllib.request.urlopen(req, timeout=60) as r:  # noqa: S310 - a GOV.UK assets URL, checked by the caller
        landed = r.geturl()
        if not landed.startswith(ASSETS):
            sys.exit(f'{dest.name}: GOV.UK redirected off its assets host (to {urlparse(landed).netloc}): not fetched')
        got = 0
        with part.open('wb') as fh:
            while chunk := r.read(1 << 20):
                got += len(chunk)
                if got > MAX_ZIP_BYTES:
                    too_big = True
                    break
                fh.write(chunk)
    if too_big:
        part.unlink()
        sys.exit(f'{dest.name}: over {MAX_ZIP_BYTES:,} bytes, far past any year so far: not fetched')
    part.replace(dest)


def fetch(year: int, folder: Path) -> None:
    folder.mkdir(parents=True, exist_ok=True)
    req = urllib.request.Request(PAGE.format(year=year), headers={'User-Agent': 'sky-score-data-roll'})
    with urllib.request.urlopen(req, timeout=60) as r:  # noqa: S310 - GOV.UK's content API, a fixed https URL
        # The attachment list is trusted only from GOV.UK's own content API, wherever a redirect took the request.
        if not r.geturl().startswith('https://www.gov.uk/api/content/'):
            sys.exit(f'the {year} page redirected off GOV.UK (to {urlparse(r.geturl()).netloc}): not read')
        body = r.read(MAX_PAGE_BYTES + 1)
    if len(body) > MAX_PAGE_BYTES:
        sys.exit(f'the GOV.UK {year} page is over {MAX_PAGE_BYTES:,} bytes: not read')
    page = json.loads(body)
    wanted = {title.format(year=year): name for title, name, *_ in SETS}
    found = {a.get('title'): a.get('url') for a in page.get('details', {}).get('attachments', [])}
    for title, name in wanted.items():
        url = found.get(title)
        if not url or not url.startswith(ASSETS):
            sys.exit(f'GOV.UK lists no "{title}" on the {year} page')
        download(url, folder / name)
        with (folder / name).open('rb') as fh:
            if fh.read(2) != b'PK':
                sys.exit(f'{name} is not a ZIP: GOV.UK answered something else')
        print(f'  fetched {name} ({(folder / name).stat().st_size:,} bytes)')


def convert(year: int, folder: Path) -> None:
    for _, zname, pollutant, column, outname, grid_name in SETS:
        grid = read_grid(DATA / grid_name)
        with zipfile.ZipFile(folder / zname) as z:
            dbfs = [n for n in z.namelist() if n.lower().endswith('.dbf')]
            if len(dbfs) != 1:
                sys.exit(f'{zname} holds {len(dbfs)} DBF files, expected one')
            # The declared size bounds the read: zipfile stops at it (and fails the CRC if the data runs on).
            size = z.getinfo(dbfs[0]).file_size
            if size > MAX_DBF_BYTES:
                sys.exit(f'{zname}: its DBF declares {size:,} bytes, over the {MAX_DBF_BYTES:,} cap: not read')
            raw = z.read(dbfs[0])
        values = {}
        for x, y, v in read_dbf(raw):
            cx, cy = float(x), float(y)
            if not (math.isfinite(cx) and math.isfinite(cy)):
                # A cell with no place cannot be matched to our grid: refused by name, not by a traceback (review 2026-12-04).
                sys.exit(f'{zname}: a cell centre ({x}, {y}) is not a coordinate: not written')
            values[(int(round(cx)), int(round(cy)))] = float(v)
        # A reading is a finite concentration above zero: `nan` and `inf` parse as floats, and `inf` would pass the
        # band builder's `v >= 0` and make a council's mean infinite (audit M-5). Either one stops the build.
        missing = [k for k in grid if k not in values or not (math.isfinite(values[k]) and values[k] > 0)]
        if missing:
            sys.exit(f'{zname}: {len(missing):,} of our grid cells have no {year} value (first {missing[0]}): not written')
        out = DATA / outname.format(year=year)
        with out.open('w', encoding='utf-8', newline='') as fh:
            fh.write(f'{pollutant},,,\n{year},,,\nannual mean,,,\nug m-3,,,\n,,,\n'
                     f'gridcode,x,y,{column.format(year=year)}\n')
            writer = csv.writer(fh, lineterminator='\n')
            for (x, y), code in sorted(grid.items(), key=lambda kv: int(kv[1])):
                writer.writerow([code, x, y, f'{values[(x, y)]:.7g}'])
        print(f'  {out.name}: {len(grid):,} cells written; {len(values) - len(grid):,} cells off our grid left out')


def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('--year', type=int, required=True)
    ap.add_argument('--fetch', action='store_true', help='download the ZIPs from GOV.UK first')
    args = ap.parse_args()
    folder = DATA / f'defra-air-gis-{args.year}'
    if args.fetch:
        fetch(args.year, folder)
    convert(args.year, folder)


if __name__ == '__main__':
    main()
