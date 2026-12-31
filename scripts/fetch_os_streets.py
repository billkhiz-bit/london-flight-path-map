#!/usr/bin/env python3
"""Fetch Ordnance Survey's free street data for the full map's streets (scripts/build_streets.py).

Two OS OpenData products, both under the Open Government Licence v3.0, credited "Contains OS data (c) Crown copyright and
database right": OS VectorMap District (roads, rail, water, woodland, buildings, stations, place names) and OS Open
Greenspace (parks, golf courses, cemeteries). Whole of Great Britain, as GeoPackages: one file each, with a spatial index,
so no square of the National Grid has to be named or stitched.

Everything lands in data/os/ (gitignored). A download is resumed, never restarted; it is checked against the size and MD5
the OS Downloads API publishes for it, then the one .gpkg inside is unpacked by name, written whole, and its first bytes
are read: a 200 is not the product.

    python scripts/fetch_os_streets.py            # fetch what is missing or older than the publisher's
    python scripts/fetch_os_streets.py --status   # what is held, and the publisher's latest
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import sys
import time
import urllib.error
import urllib.request
import zipfile
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
DEST = REPO / 'data' / 'os'
API = 'https://api.os.uk/downloads/v1/products/{}'
PRODUCTS = {'VectorMapDistrict': 'vectormap-district.gpkg', 'OpenGreenspace': 'open-greenspace.gpkg'}
HELD = DEST / 'editions.json'  # {product: {version, md5, file}}
SQLITE = b'SQLite format 3\x00'
CAP = 8 * 2**30  # a download past this is not one of these products


def get_json(url: str) -> object:
    with urllib.request.urlopen(url, timeout=60) as r:
        return json.loads(r.read(5_000_000))


def latest(product: str) -> dict:
    """The publisher's current edition and its Great Britain GeoPackage: {version, url, size, md5}."""
    version = get_json(API.format(product))['version']
    for d in get_json(API.format(product) + '/downloads'):
        if d['area'] == 'GB' and d['format'] == 'GeoPackage':
            return {'version': version, 'url': d['url'], 'size': int(d['size']), 'md5': d['md5'].lower()}
    raise SystemExit(f'{product}: the OS Downloads API lists no GeoPackage for Great Britain')


def md5_of(path: Path) -> str:
    h = hashlib.md5()  # noqa: S324 - the publisher's own checksum, for transfer errors, not a signature
    with path.open('rb') as f:
        while chunk := f.read(1 << 22):
            h.update(chunk)
    return h.hexdigest()


def download(url: str, part: Path, size: int, tries: int = 6) -> None:
    if size > CAP:
        raise SystemExit(f'{part.name}: {size:,} bytes listed, over the {CAP:,} cap')
    for attempt in range(tries):
        have = part.stat().st_size if part.exists() else 0
        if have >= size:
            return
        req = urllib.request.Request(url, headers={'Range': f'bytes={have}-'} if have else {})
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                if have and r.status != 206:  # the server sent it from the start again
                    have = 0
                said = time.time()
                with part.open('ab' if have else 'wb') as f:
                    while chunk := r.read(1 << 20):
                        f.write(chunk)
                        have += len(chunk)
                        if have > size:
                            raise SystemExit(f'{part.name}: longer than the {size:,} bytes listed')
                        if time.time() - said > 20:
                            print(f'  {part.name}: {have / 1e6:,.0f} of {size / 1e6:,.0f} MB', flush=True)
                            said = time.time()
        except (urllib.error.URLError, OSError) as err:
            print(f'  {part.name}: {err}; attempt {attempt + 1} of {tries}', flush=True)
            time.sleep(3 * (attempt + 1))
    if part.stat().st_size != size:
        raise SystemExit(f'{part.name}: {part.stat().st_size:,} bytes of {size:,} after {tries} attempts')


def unpack(zipped: Path, out: Path) -> None:
    with zipfile.ZipFile(zipped) as z:
        inside = [i for i in z.infolist() if i.filename.lower().endswith('.gpkg')]
        if len(inside) != 1:
            raise SystemExit(f'{zipped.name}: {len(inside)} GeoPackages inside, expected 1')
        tmp = out.with_suffix('.unpacking')
        with z.open(inside[0]) as src, tmp.open('wb') as dst:  # our own name, never the archive's path
            shutil.copyfileobj(src, dst, 1 << 22)
    with tmp.open('rb') as f:
        if f.read(16) != SQLITE:
            raise SystemExit(f'{zipped.name}: what is inside is not a GeoPackage')
    tmp.replace(out)


def held() -> dict:
    return json.loads(HELD.read_text(encoding='utf-8')) if HELD.exists() else {}


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument('--status', action='store_true')
    args = ap.parse_args()
    DEST.mkdir(parents=True, exist_ok=True)
    have = held()
    for product, name in PRODUCTS.items():
        new, old, out = latest(product), have.get(product, {}), DEST / name
        current = out.exists() and old.get('version') == new['version']
        print(f"{product}: held {old.get('version', 'none')}, latest {new['version']} ({new['size'] / 1e6:,.0f} MB)", flush=True)
        if args.status or current:
            continue
        part = DEST / f'{product}-{new["version"]}.zip'
        download(new['url'], part, new['size'])
        if md5_of(part) != new['md5']:
            raise SystemExit(f'{part.name}: the MD5 is not the one the publisher lists; delete the file and run again')
        unpack(part, out)
        have[product] = {'version': new['version'], 'md5': new['md5'], 'file': name}
        HELD.write_text(json.dumps(have, indent=1) + '\n', encoding='utf-8', newline='\n')
        part.unlink()  # our own download, unpacked and recorded
        print(f'  {name}: {out.stat().st_size / 1e6:,.0f} MB', flush=True)
    return 0


if __name__ == '__main__':
    sys.exit(main())
