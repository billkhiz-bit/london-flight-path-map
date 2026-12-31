#!/usr/bin/env python3
"""The full map's streets: Ordnance Survey's open data cut into small pictures and served from our own site.

WHY (Bill's yes, 2026-12-31, claude.ai/artifact/J6y9VqTx3QEkGztYdmqmRh, his pick C: main roads, rail, parks, water and
names zoomed out, every street zoomed in). It reverses "there is no basemap" (2026-08-30, docs/lessons/product-rules.md),
whose main reasons were a third party at the centre of the product and figures for whole councils. These come from no
other company while a visitor looks, need no key, and noise, air and planes are now given for one postcode.

WHAT IT DRAWS, AND FROM WHAT (scripts/fetch_os_streets.py; both under the OGL v3.0, credited CREDIT)
- OS VectorMap District: roads, railway track, water, woodland, buildings, place names, stations.
- OS Open Greenspace: parks, playing fields, golf courses, cemeteries, allotments, churchyards.
- Great Britain only, so New York and the Bay Area keep their outlines.

THE PICTURES are 512 px WebP squares of the usual Web Mercator grid (z/x/y), the map's own projection, so two projected
corners place each one exactly. Each stands for 256 px of screen, so it is sharp on most phones and laptops. They are
SOLID and lie under everything the map draws, on the council fill's own colour: a clear ground was measured first and
weighed two to three times as much (40 KB a street square against 17, 2026-12-31). Each carries BLEED pixels of its
neighbours on every side, or edge to edge they show hairline seams at in-between zooms. Levels 9 to 11 cover the whole view around a city; 12 a margin past it; 13 and 14 the councils and
EDGE_KM around them. Neighbouring cities share squares, so there is one set, not one per city.

THE NAMES are text the map draws itself, one size at every zoom, clear of the pin. Which name shows from which level is
settled here, by size and then by room at the level's smallest scale, so the page never has to push names apart. A city
has two files: the names seen from afar, and the many more seen only close up, asked for only then.

OUTPUT, all gitignored (streets/), with a new folder for every edition or change of style, so a square can be cached for
good and a page never mixes two:
  streets/index.json                    the folder, the levels, which squares exist, the credit
  streets/<edition>-<style>/z/x/y.webp  the pictures
  streets/<edition>-<style>/names/<city>.json and <city>-near.json
  streets/<edition>-<style>/covered.json  the outside of every council we score, as one shape: see covered_shape()
  data/streets-manifest.json            TRACKED: every file's size and a digest of them all, for the deploy checks

  python -I scripts/build_streets.py --write
  python -I scripts/build_streets.py --check [--strict]   # disk against the manifest, and SAMPLE squares drawn again
"""
from __future__ import annotations

import argparse
import hashlib
import io
import json
import math
import sqlite3
import struct
import sys
import time
from concurrent.futures import ProcessPoolExecutor
from functools import cache
from itertools import pairwise
from pathlib import Path

import cv2
import numpy as np
from PIL import Image
from pyproj import Transformer

ROOT = Path(__file__).resolve().parent.parent
OS_DIR = ROOT / 'data' / 'os'
OUT = ROOT / 'streets'
MANIFEST = ROOT / 'data' / 'streets-manifest.json'
STYLE = 1  # raise it with any change to what is drawn: the folder's name is the cache's key
CREDIT = 'Contains OS data \u00a9 Crown copyright and database right {year}'

# The site's UK cities (index.html CITY_DATA; tests/test_build_streets.py holds the two equal).
CITIES = ('london', 'manchester', 'westmidlands', 'westyorkshire', 'southyorkshire', 'merseyside', 'tyneandwear',
          'bristol', 'leicester', 'teesside')

R_EARTH = 6378137.0
HALF = math.pi * R_EARTH
TILE, BLEED, OVER = 512, 2, 2  # OVER: drawn this many times larger, then averaged down
LOW, HIGH = range(9, 12), range(12, 15)
# Half the ground, across and down, that a window shows round a city at each low level before anyone moves it: a wide
# desktop opens on 10, a tall phone on 9 (its first screen ran past the squares' north edge at 42 km).
VIEW_KM = {9: (175, 105), 10: (125, 75), 11: (66, 42)}
WIDE_KM, EDGE_KM = 8.0, 2.0  # past the councils' box at 12; past their outlines at 13 and 14
WORKERS = 8

GREEN = {'Public Park Or Garden', 'Playing Field', 'Golf Course', 'Cemetery',
         'Allotments Or Community Growing Spaces', 'Religious Grounds'}
GROUND = '#e4e3e0'  # index.html BOROUGH_FILL (tests/test_build_streets.py)
# PALE ON PURPOSE: the noise colours multiply over these, and the greener parks of the first drawing turned DEFRA's 50 to
# 55 dB over a wood into 55 to 60 to the eye. tests/test_build_streets.py holds each band to its own colour over each.
INK = {'green': '#d9decf', 'wood': '#d5dbcc', 'water': '#c9d6de', 'shore': '#dbdedc', 'building': '#dad7d1'}
RAIL = {9: '#cbc7bf', 10: '#cbc7bf', 11: '#bdb9b0', 12: '#b2aea5', 13: '#a9a59d', 14: '#a9a59d'}  # quieter than a road
CASE = {'local': '#c3beb5', 'minor': '#b9b4aa', 'a': '#b9b4aa', 'main': '#b3aa98'}
FILL = {'local': '#fbfaf7', 'minor': '#fdfcfa', 'a': '#ffffff', 'main': '#fdf0d5'}
# Screen pixels at a level's own scale: (edge, middle) for each kind of road, 0 for not drawn; then the railway.
WIDTH = {
    9: {'main': (1.5, 0.75), 'a': (0.75, 0), 'rail': 0},
    10: {'main': (2.0, 1.25), 'a': (1.25, 0.5), 'rail': 0.5},
    11: {'main': (2.75, 1.75), 'a': (2.0, 1.25), 'rail': 0.75},
    12: {'main': (3.75, 2.75), 'a': (3.0, 2.0), 'minor': (1.75, 1.0), 'local': (0, 0.75), 'rail': 0.75},
    13: {'main': (5.0, 4.0), 'a': (4.5, 3.5), 'minor': (3.25, 2.25), 'local': (2.0, 1.25), 'rail': 1.0},
    14: {'main': (6.0, 5.0), 'a': (5.75, 4.75), 'minor': (4.25, 3.25), 'local': (3.0, 2.0), 'rail': 1.0},
}
AREA_FROM_M2 = {9: 1.5e6, 10: 5e5, 11: 1.2e5, 12: 2e4, 13: 1e3, 14: 0}  # a smaller park or lake is a speck
BUILDINGS_FROM = 13


def merc(lon: float, lat: float) -> tuple[float, float]:
    return math.radians(lon) * R_EARTH, math.log(math.tan(math.pi / 4 + math.radians(lat) / 2)) * R_EARTH


def span(z: int) -> float:
    """The side of one square at level z, in Web Mercator metres."""
    return 2 * HALF / 2**z


def tile_at(x: float, y: float, z: int) -> tuple[int, int]:
    return math.floor((x + HALF) / span(z)), math.floor((HALF - y) / span(z))


def tile_box(z: int, tx: int, ty: int, n: int = 1) -> tuple[float, float, float, float]:
    s = span(z)
    return tx * s - HALF, HALF - (ty + n) * s, (tx + n) * s - HALF, HALF - ty * s


# ----------------------------------------------------------------- which squares

def outlines(city: str) -> list[np.ndarray]:
    """Every ring of a city's councils, in Web Mercator."""
    rings = []

    def walk(a):
        if isinstance(a[0][0], (int, float)):
            rings.append(np.array([merc(p[0], p[1]) for p in a]))
        else:
            for b in a:
                walk(b)
    data = json.loads((ROOT / 'data' / f'{city}-boroughs.json').read_text(encoding='utf-8'))
    for f in data['features']:
        walk(f['geometry']['coordinates'])
    return rings


def box_tiles(z: int, x0: float, y0: float, x1: float, y1: float) -> set[tuple[int, int]]:
    ax, ay = tile_at(x0, y1, z)
    bx, by = tile_at(x1, y0, z)
    return {(x, y) for x in range(ax, bx + 1) for y in range(ay, by + 1)}


def near_tiles(z: int, rings: list[np.ndarray], reach: float) -> set[tuple[int, int]]:
    """The squares that touch the councils or lie within `reach` (Mercator metres) of them, on an eighth-square grid."""
    sub = span(z) / 8
    pts = np.concatenate(rings)
    ox, oy = pts[:, 0].min() - reach - 2 * sub, pts[:, 1].max() + reach + 2 * sub
    w = math.ceil((pts[:, 0].max() + reach + 2 * sub - ox) / sub) + 1
    h = math.ceil((oy - (pts[:, 1].min() - reach - 2 * sub)) / sub) + 1
    grid = np.zeros((h, w), np.uint8)
    for r in rings:  # one at a time: a neighbour's ring is not a hole
        cells = np.stack([(r[:, 0] - ox) / sub, (oy - r[:, 1]) / sub], axis=1).round().astype(np.int32)
        cv2.fillPoly(grid, [cells], 1)
        cv2.polylines(grid, [cells], True, 1, 1)
    d = math.ceil(reach / sub)
    grid = cv2.dilate(grid, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * d + 1, 2 * d + 1)))
    ys, xs = np.nonzero(grid)
    return {tile_at(ox + x * sub, oy - y * sub, z) for x, y in zip(xs.tolist(), ys.tolist(), strict=True)}


def coverage() -> dict[int, set[tuple[int, int]]]:
    out: dict[int, set] = {z: set() for z in (*LOW, *HIGH)}
    for city in CITIES:
        rings = outlines(city)
        pts = np.concatenate(rings)
        (x0, y0), (x1, y1) = pts.min(axis=0), pts.max(axis=0)
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        km = 1000 * math.cosh(cy / R_EARTH)  # a ground kilometre in Mercator metres here
        for z in LOW:
            across, down = VIEW_KM[z]
            out[z] |= box_tiles(z, min(x0, cx - across * km), min(y0, cy - down * km),
                                max(x1, cx + across * km), max(y1, cy + down * km))
        out[12] |= box_tiles(12, x0 - WIDE_KM * km, y0 - WIDE_KM * km, x1 + WIDE_KM * km, y1 + WIDE_KM * km)
        for z in (13, 14):
            out[z] |= near_tiles(z, rings, EDGE_KM * km)
    return out


def runs(tiles: set[tuple[int, int]]) -> list[list[int]]:
    """Which squares exist, short enough to send: [y, x from, x to, x from, x to, ...] a row."""
    rows: dict[int, list[int]] = {}
    for x, y in sorted(tiles, key=lambda t: (t[1], t[0])):
        row = rows.setdefault(y, [])
        if row and row[-1] == x - 1:
            row[-1] = x
        else:
            row += [x, x]
    return [[y, *row] for y, row in rows.items()]


# ----------------------------------------------------------------- reading the GeoPackages

@cache
def db(name: str) -> sqlite3.Connection:
    return sqlite3.connect(f'file:{(OS_DIR / name).as_posix()}?mode=ro&immutable=1', uri=True)


@cache
def to_merc() -> Transformer:
    return Transformer.from_crs('EPSG:27700', 'EPSG:3857', always_xy=True)


@cache
def to_grid() -> Transformer:
    return Transformer.from_crs('EPSG:3857', 'EPSG:27700', always_xy=True)


ENVELOPE = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}


def rings_of(blob: bytes) -> list[np.ndarray]:
    """A GeoPackage geometry's parts, each an (n, 2) array: lines, or a polygon's rings, holes included."""
    if blob[:2] != b'GP':
        raise SystemExit('a geometry without its GeoPackage header')
    at = 8 + ENVELOPE[(blob[3] >> 1) & 7]
    out: list[np.ndarray] = []

    def points(order: str, i: int, dims: int) -> int:
        n = struct.unpack_from(order + 'I', blob, i)[0]
        out.append(np.frombuffer(blob, order + 'f8', n * dims, i + 4).reshape(n, dims)[:, :2])
        return i + 4 + 8 * n * dims

    def read(i: int) -> int:
        order = '<' if blob[i] else '>'
        kind = struct.unpack_from(order + 'I', blob, i + 1)[0]
        dims, kind = 2 + (kind // 1000 in (1, 2)) + 2 * (kind // 1000 == 3), kind % 1000
        i += 5
        if kind == 1:
            out.append(np.frombuffer(blob, order + 'f8', dims, i).reshape(1, dims)[:, :2])
            return i + 8 * dims
        if kind == 2:
            return points(order, i, dims)
        n = struct.unpack_from(order + 'I', blob, i)[0]
        i += 4
        if kind not in (3, 4, 5, 6):
            raise SystemExit(f'a geometry of kind {kind}, not a point, line or polygon')
        for _ in range(n):
            i = points(order, i, dims) if kind == 3 else read(i)
        return i
    read(at)
    return out


def features(source: str, table: str, columns: str, box: tuple[float, float, float, float], where: str = '') -> list:
    """[(columns..., parts)] for what touches `box` (Web Mercator), through the file's own spatial index."""
    xs, ys = to_grid().transform([box[0], box[2], box[0], box[2]], [box[1], box[1], box[3], box[3]])
    rows = db(source).execute(
        f'select {columns}, t.geometry from {table} t join rtree_{table}_geometry i on t.fid = i.id '  # noqa: S608 - our own names
        f'where i.maxx >= ? and i.minx <= ? and i.maxy >= ? and i.miny <= ? {where} order by t.fid',
        (min(xs), max(xs), min(ys), max(ys))).fetchall()
    parts = [rings_of(r[-1]) for r in rows]
    flat = [p for ps in parts for p in ps]
    if not flat:
        return []
    joined = np.concatenate(flat)
    x, y = to_merc().transform(joined[:, 0], joined[:, 1])
    cut = np.split(np.stack([x, y], axis=1), np.cumsum([len(p) for p in flat])[:-1])
    it = iter(cut)
    return [(*r[:-1], [next(it) for _ in ps]) for r, ps in zip(rows, parts, strict=True)]


SEA_KM = 10  # VectorMap District stops at the edge of the 10 km squares that hold any land or tidal water (measured)
# Land it leaves out, in national grid kilometres (west, south, east, north): left blank, never drawn as sea.
ELSEWHERE = {'Isle of Man': (205, 455, 260, 515), 'Calais': (645, 0, 700, 125), 'Dunkirk and Belgium': (700, 0, 900, 155),
             'Ireland': (-200, 0, 160, 620)}


@cache
def has_anything(i: int, j: int) -> bool:
    """Whether the files draw anything in this square: asked of each shape, never of the box round it. A tide's box can
    lie over a whole square its water does not touch, which left a pale strip across the Thames estuary."""
    x0, y0, side = i * SEA_KM * 1000, j * SEA_KM * 1000, SEA_KM * 1000
    middle = (x0 + side / 2, y0 + side / 2)
    for t in ('road', 'woodland', 'surface_water_area', 'tidal_water'):
        rows = db(VMD).execute(
            f'select t.geometry from {t} t join rtree_{t}_geometry r on t.fid = r.id '  # noqa: S608 - our own names
            'where r.maxx > ? and r.minx < ? and r.maxy > ? and r.miny < ?', (x0 + 1, x0 + side - 1, y0 + 1, y0 + side - 1))
        for (blob,) in rows:
            rings = rings_of(blob)
            for p in rings:
                if ((p[:, 0] > x0 + 1) & (p[:, 0] < x0 + side - 1) & (p[:, 1] > y0 + 1) & (p[:, 1] < y0 + side - 1)).any():
                    return True
            if t != 'road' and sum(cv2.pointPolygonTest(p.astype(np.float32), middle, False) > 0 for p in rings) % 2:
                return True
    return False


def open_sea(box: tuple[float, float, float, float]) -> list:
    """The 10 km squares with nothing in them, as water, 40 m over each edge so no seam shows against the next."""
    xs, ys = to_grid().transform([box[0], box[2], box[0], box[2]], [box[1], box[1], box[3], box[3]])
    side, out = SEA_KM * 1000, []
    for i in range(math.floor(min(xs) / side), math.floor(max(xs) / side) + 1):
        for j in range(math.floor(min(ys) / side), math.floor(max(ys) / side) + 1):
            km = ((i + 0.5) * SEA_KM, (j + 0.5) * SEA_KM)
            if any(w <= km[0] <= e and s <= km[1] <= n for w, s, e, n in ELSEWHERE.values()) or has_anything(i, j):
                continue
            x0, y0, x1, y1 = i * side - 40, j * side - 40, (i + 1) * side + 40, (j + 1) * side + 40
            px, py = to_merc().transform([x0, x1, x1, x0, x0], [y0, y0, y1, y1, y0])
            out.append(([np.stack([px, py], axis=1)],))
    return out


def road_kind(classification: str) -> str:
    c = classification.split(',')[0]
    if c in ('Motorway', 'Primary Road'):
        return 'main'
    if c == 'A Road':
        return 'a'
    if c in ('B Road', 'Minor Road'):
        return 'minor'
    if c in ('Local Street', 'Private Road Publicly Accessible', 'Pedestrianised Street'):
        return 'local'
    raise SystemExit(f'a road classed {classification!r}: give it a kind in road_kind()')


# ----------------------------------------------------------------- drawing

def rgb(colour: str) -> tuple[int, int, int]:
    return tuple(int(colour[i:i + 2], 16) for i in (1, 3, 5))


SHIFT = 4  # cv2 takes sixteenths of a pixel


class Sheet:
    """n x n squares of level z drawn as one picture, then cut, so a line crosses from one to the next unbroken."""

    def __init__(self, z: int, tx: int, ty: int, n: int):
        self.z, self.tx, self.ty, self.n = z, tx, ty, n
        self.x0, _, _, self.y1 = tile_box(z, tx, ty, n)
        self.per_m = TILE * OVER / span(z)
        side = (TILE * n + 2 * BLEED) * OVER
        self.img = np.full((side, side, 3), rgb(GROUND), np.uint8)

    def place(self, part: np.ndarray) -> np.ndarray:
        x = (part[:, 0] - self.x0) * self.per_m + BLEED * OVER
        y = (self.y1 - part[:, 1]) * self.per_m + BLEED * OVER
        return np.stack([x, y], axis=1) * (1 << SHIFT)

    def areas(self, feats: list, colour: str) -> None:
        least = AREA_FROM_M2[self.z]
        for f in feats:
            rings = f[-1]
            if least:
                p = rings[0]
                area = abs(np.dot(p[:-1, 0], p[1:, 1]) - np.dot(p[1:, 0], p[:-1, 1])) / 2
                if area < least * math.cosh(p[0, 1] / R_EARTH) ** 2:
                    continue
            cv2.fillPoly(self.img, [self.place(p).round().astype(np.int32) for p in rings], rgb(colour), cv2.LINE_AA, SHIFT)

    def lines(self, parts: list[np.ndarray], colour: str, width: float) -> None:
        if not (width and parts):
            return
        thick = max(1, round(width * TILE / 256 * OVER))
        cv2.polylines(self.img, [self.place(p).round().astype(np.int32) for p in parts], False, rgb(colour), thick,
                      cv2.LINE_AA, SHIFT)

    def cut(self):
        small = cv2.resize(self.img, None, fx=1 / OVER, fy=1 / OVER, interpolation=cv2.INTER_AREA)
        for j in range(self.n):
            for i in range(self.n):
                yield ((self.z, self.tx + i, self.ty + j),
                       small[j * TILE:(j + 1) * TILE + 2 * BLEED, i * TILE:(i + 1) * TILE + 2 * BLEED])


def webp(px: np.ndarray) -> bytes:
    buf = io.BytesIO()
    Image.fromarray(px).save(buf, 'WEBP', quality=60, method=4)
    return buf.getvalue()


def draw(z: int, tx: int, ty: int, n: int, layers: dict) -> Sheet:
    sheet, width = Sheet(z, tx, ty, n), WIDTH[z]
    sheet.areas(layers['sea'], INK['water'])
    for layer in ('green', 'wood', 'shore', 'water'):
        sheet.areas(layers[layer], INK[layer])
    if z >= BUILDINGS_FROM:
        sheet.areas(layers['building'], INK['building'])
    sheet.lines(layers['rail'], RAIL[z], width['rail'])
    kinds = [k for k in ('local', 'minor', 'a', 'main') if k in width]
    for k in kinds:  # every edge, then every middle, so junctions open into each other
        sheet.lines(layers['road'][k], CASE[k], width[k][0])
    for k in kinds:
        sheet.lines(layers['road'][k], FILL[k], width[k][1])
    return sheet


VMD, OGS = 'vectormap-district.gpkg', 'open-greenspace.gpkg'


def load(box: tuple[float, float, float, float], every_street: bool, buildings: bool) -> dict:
    pad = (box[2] - box[0]) * 0.02
    box = (box[0] - pad, box[1] - pad, box[2] + pad, box[3] + pad)
    main_only = '' if every_street else "and (classification like 'Motorway%' or classification like '%A Road%' or classification like 'Primary%')"
    road: dict[str, list] = {'main': [], 'a': [], 'minor': [], 'local': []}
    for c, parts in features(VMD, 'road', 't.classification', box, main_only):
        road[road_kind(c)] += parts
    kinds = ', '.join(f"'{k}'" for k in sorted(GREEN))
    return {
        'road': road,
        'sea': open_sea(box),
        'rail': [p for _, parts in features(VMD, 'railway_track', 't.fid', box) for p in parts],
        'green': features(OGS, 'greenspace_site', 't.fid', box, f'and t.function in ({kinds})'),
        'wood': features(VMD, 'woodland', 't.fid', box),
        'shore': features(VMD, 'foreshore', 't.fid', box),
        'water': features(VMD, 'surface_water_area', 't.fid', box) + features(VMD, 'tidal_water', 't.fid', box),
        'building': features(VMD, 'building', 't.fid', box) if buildings else [],
    }


def block(job: tuple) -> list[tuple[tuple[int, int, int], bytes]]:
    """One square of the coarsest level of a group with every finer square inside it, those wanted, as WebP."""
    z0, tx, ty, wanted = job
    cv2.setNumThreads(1)
    levels = sorted({z for z, _, _ in wanted})
    layers = load(tile_box(z0, tx, ty), every_street=z0 >= HIGH[0], buildings=max(levels) >= BUILDINGS_FROM)
    out = []
    for z in levels:
        n = 2 ** (z - z0)
        for key, px in draw(z, tx * n, ty * n, n, layers).cut():
            if key in wanted:
                out.append((key, webp(px)))
    return out


def jobs(cover: dict[int, set]) -> list[tuple]:
    out = []
    for group in (LOW, HIGH):
        z0, blocks = group[0], {}
        for z in group:
            for x, y in cover[z]:
                blocks.setdefault((x >> (z - z0), y >> (z - z0)), set()).add((z, x, y))
        out += [(z0, bx, by, frozenset(w)) for (bx, by), w in sorted(blocks.items())]
    return out


# ----------------------------------------------------------------- names

SMALL_WORDS = {'on', 'upon', 'of', 'the', 'in', 'under', 'le', 'by', 'with', 'and', 'next', 'cum', 'en', 'at', 'to'}


def place_name(raw: str) -> str:
    """OS prints a town in capitals: STAINES-UPON-THAMES reads Staines-upon-Thames. Any other name is left as it is."""
    name = ' '.join(raw.split())
    if name != name.upper():
        return name
    words = []
    for i, w in enumerate(name.lower().replace('-', '- ').split(' ')):
        bare = w.rstrip('-')
        words.append(w if i and bare in SMALL_WORDS else w[:1].upper() + w[1:])
    return ' '.join(words).replace('- ', '-')


SIZE = {'Extra Large': 0, 'Large': 1, 'Medium': 2, 'Small': 3}
FROM_LEVEL = {0: 9, 1: 9, 2: 11, 3: 13, 4: 13}  # 4: a station
ROOM_PX = {9: 24, 10: 16, 11: 8}  # more air round a name while the map is a whole region: the flight paths come first
FONT_PX = {0: 14, 1: 13, 2: 12, 3: 11.5, 4: 11.5}  # the page's own sizes (STREET_NAME_PX in js/streets.mjs, held equal by a test)


NEAR_FROM = 13  # the page asks for <city>-near.json from this level (index.json `near`)


def names(city: str) -> list[list]:
    """[[name, lon, lat, first level, size]], the larger places first, for the ground the city's pictures cover."""
    rings = np.concatenate(outlines(city))
    (x0, y0), (x1, y1) = rings.min(axis=0), rings.max(axis=0)
    km = 1000 * math.cosh((y0 + y1) / 2 / R_EARTH)
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2

    def seen(z: int, x: float, y: float) -> bool:
        across, down = VIEW_KM[z]
        return abs(x - cx) <= across * km and abs(y - cy) <= down * km
    across, down = VIEW_KM[9]
    box = (min(x0, cx - across * km), min(y0, cy - down * km), max(x1, cx + across * km), max(y1, cy + down * km))
    found = []
    for name, height, parts in features(VMD, 'named_place', 't.distinctive_name, t.font_height', box,
                                        "and t.classification = 'Populated Place'"):
        if name:
            found.append((SIZE[height], place_name(name), *parts[0].mean(axis=0)))
    for name, parts in features(VMD, 'railway_station', 't.distinctive_name', box):
        if name:
            found.append((4, f'{place_name(name)} station', *parts[0].mean(axis=0)))
    inner = (x0 - WIDE_KM * km, y0 - WIDE_KM * km, x1 + WIDE_KM * km, y1 + WIDE_KM * km)
    out, placed = [], {z: [] for z in (*LOW, *HIGH)}
    for size, name, x, y in sorted(set(found), key=lambda f: (f[0], f[1].startswith('City of '), *f[1:])):  # London first
        if size > 1 and not (inner[0] <= x <= inner[2] and inner[1] <= y <= inner[3]) and (size > 2 or not seen(11, x, y)):
            continue
        # From the closest level outwards, as far as there is room: a name on show at one level is on show at every closer
        # one, so it must clear what is already placed at each of them (Chigwell, let in early, sat on Buckhurst Hill).
        first, spots = None, {}
        for z in reversed((*LOW, *HIGH)):
            if z < FROM_LEVEL[size]:
                break
            per_m, room = 256 / span(z) / math.sqrt(2), ROOM_PX.get(z, 3)  # the smallest a level is ever shown
            w, h = len(name) * FONT_PX[size] * 0.29 + room / 2, 8 + room / 4
            px, py = x * per_m, y * per_m
            if any(abs(px - q[0]) < w + q[2] and abs(py - q[1]) < h + q[3] for q in placed[z]):
                break
            first, spots[z] = z, (px, py, w, h)
        if first is not None:
            for z, spot in spots.items():
                placed[z].append(spot)
            lon, lat = math.degrees(x / R_EARTH), math.degrees(2 * math.atan(math.exp(y / R_EARTH)) - math.pi / 2)
            out.append([name, round(lon, 5), round(lat, 5), first, size])
    return out


# ----------------------------------------------------------------- what we cover, as one shape

GAP_M, CELL_M = 950, 10  # the widest river closed between two banks we cover (the Thames at Erith), and the grid's step
RIVER_M2, HOLE_M2 = 300_000, 1_000_000  # less water than this is a bend in the edge, not a river; a larger hole is no dock
SPECK_M2 = 10_000  # a rock or a kink off the edge: a ring of line round nothing


def council_files() -> list[Path]:
    """Every UK city we score, the three the map does not draw included: a visitor over Nottingham is on covered ground."""
    return sorted(p for p in (ROOT / 'data').glob('*-boroughs.json') if not p.name.startswith('nyc'))


def packed(ring: list[tuple[float, float]]) -> list[int]:
    """A ring as whole steps of 0.00001 degrees, the outlines' own precision: the first point, then each move from the last."""
    whole = [(round(x * 1e5), round(y * 1e5)) for x, y in ring]
    if any(abs(v * 1e5 - round(v * 1e5)) > 1e-3 for p in ring for v in p):
        raise SystemExit('a council outline is finer than 0.00001 degrees: widen what covered.json holds')
    return [*whole[0], *(v for (ax, ay), (bx, by) in pairwise(whole) for v in (bx - ax, by - ay))]


def covered(pool: ProcessPoolExecutor) -> bytes:
    return dump([packed(ring) for rings in pool.map(covered_shape, council_files()) for ring in rings])


def council_polygons(path: Path) -> list[list[list[tuple[float, float]]]]:
    """Every polygon of a city's councils: its outside ring, then any holes."""
    out = []
    for f in json.loads(path.read_text(encoding='utf-8'))['features']:
        g = f['geometry']
        for polygon in ([g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']):
            out.append([[(p[0], p[1]) for p in ring] for ring in polygon])
    return out


def closed_rings(edges: list[tuple]) -> list[list[tuple[float, float]]]:
    """Edges walked end to end into rings; one that does not come back to its start is refused."""
    beside: dict[tuple, list] = {}
    for a, b in edges:
        beside.setdefault(a, []).append(b)
        beside.setdefault(b, []).append(a)
    out = []
    for start in beside:
        while beside[start]:
            ring = [start]
            while len(ring) == 1 or ring[-1] != start:
                if not beside[ring[-1]]:
                    raise SystemExit(f'the edge of what we cover is open at {ring[-1]}')
                to = beside[ring[-1]].pop()
                beside[to].remove(ring[-1])
                ring.append(to)
            out.append(ring)
    return out


def covered_shape(path: Path) -> list[list[tuple[float, float]]]:
    """The outside of a city's councils as one shape, in rings. An edge two councils share is inside it, and so is a
    river with our councils on both banks: its banks are dropped and its mouth joined. Only water is closed, never a
    notch of land between two councils, and every point is a council outline's own, so the two lines lie together."""
    seen: dict[tuple, int] = {}
    polygons = council_polygons(path)
    for a, b in (e for rings in polygons for ring in rings for e in pairwise(ring)):
        if a != b:
            key = (a, b) if a < b else (b, a)
            seen[key] = seen.get(key, 0) + 1
    outer = [e for e, n in seen.items() if n % 2]
    m = {p: merc(*p) for e in outer for p in e}
    pts = np.array(list(m.values()))
    k = math.cosh(pts[:, 1].mean() / R_EARTH)  # Mercator metres to one on the ground here
    step, pad = CELL_M * k, 2 * GAP_M * k
    (x0, y0), (x1, y1) = pts.min(axis=0) - pad, pts.max(axis=0) + pad

    def paint(grid: np.ndarray, parts: list[np.ndarray]) -> None:
        cv2.fillPoly(grid, [np.stack([(p[:, 0] - x0) / step, (p[:, 1] - y0) / step], axis=1).round().astype(np.int32)
                            for p in parts], 1)
    ours = np.zeros((math.ceil((y1 - y0) / step), math.ceil((x1 - x0) / step)), np.uint8)
    for rings in polygons:  # a hole with its polygon, so ground no council of ours holds stays open and is refused below
        paint(ours, [np.array([merc(*p) for p in ring]) for ring in rings])
    reach = GAP_M / CELL_M / 2
    near = (cv2.distanceTransform(1 - ours, cv2.DIST_L2, 5) <= reach).astype(np.uint8)
    between = ((cv2.distanceTransform(near, cv2.DIST_L2, 5) > reach) & (ours == 0)).astype(np.uint8)
    water = np.zeros_like(ours)
    for table in ('tidal_water', 'surface_water_area', 'foreshore'):  # an estuary's mud too: Seal Sands, at the Tees
        for _, parts in features(VMD, table, 't.fid', (x0, y0, x1, y1)):
            paint(water, parts)
    # A river's bank on their map and ours differ by a few metres, so the water is taken one cell wider each side.
    water = cv2.dilate(water, np.ones((3, 3), np.uint8))
    n, label, stats, _ = cv2.connectedComponentsWithStats(between & water, connectivity=8)
    river = np.isin(label, [i for i in range(1, n) if stats[i, cv2.CC_STAT_AREA] * CELL_M**2 >= RIVER_M2]).astype(np.uint8)
    # The sliver between a river's bank and the council's line goes with the river; the same sliver elsewhere stays.
    slivers = cv2.morphologyEx(ours | river, cv2.MORPH_CLOSE, np.ones((5, 5), np.uint8)) & cv2.dilate(river, np.ones((7, 7), np.uint8))
    whole = ours | river | slivers
    inside = cv2.distanceTransform(whole, cv2.DIST_L2, 5)

    def deep(p: tuple) -> bool:
        x, y = m[p]
        return inside[round((y - y0) / step), round((x - x0) / step)] > 4
    kept = [(a, b) for a, b in outer if not (deep(a) and deep(b))]
    ends: dict[tuple, int] = {}
    for e in kept:
        for p in e:
            ends[p] = ends.get(p, 0) + 1
    loose = [p for p, n in ends.items() if n % 2]
    joins = []
    while loose:
        a, b = min(((p, q) for i, p in enumerate(loose) for q in loose[i + 1:]), key=lambda e: math.dist(m[e[0]], m[e[1]]))
        joins.append((a, b))
        loose = [p for p in loose if p not in (a, b)]
    out = []
    shapes = [(ring, np.array([m[p] for p in ring]) / k) for ring in closed_rings(kept + joins)]
    for ring, at in shapes:
        about = (at - at[0]).astype(np.float32)
        size = abs(cv2.contourArea(about))
        within = any(o is not at and cv2.pointPolygonTest((o - at[0]).astype(np.float32), (0.0, 0.0), False) > 0 for _, o in shapes)
        if within and size > HOLE_M2:
            raise SystemExit(f'{path.name}: {size / 1e6:.1f} km2 inside the city belongs to no council we cover')
        if not within and size >= SPECK_M2:
            out.append(ring)
    return out


# ----------------------------------------------------------------- writing and checking

def edition() -> str:
    """Both products' editions: a browser keeps a square for a year, so new parks need a new folder as much as new roads."""
    held = json.loads((OS_DIR / 'editions.json').read_text(encoding='utf-8'))
    return f"{held['VectorMapDistrict']['version']}_{held['OpenGreenspace']['version']}"


def digest(sizes: dict[str, list]) -> str:
    return hashlib.sha256(json.dumps(sizes, sort_keys=True).encode()).hexdigest()


def stamp(data: bytes) -> list:
    return [len(data), hashlib.md5(data).hexdigest()]  # noqa: S324 - S3's own ETag, for the drift check


def dump(data: object) -> bytes:
    return (json.dumps(data, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf-8')


def index_of(folder: str, cover: dict[int, set], year: str) -> bytes:
    return dump({'folder': folder, 'tile': TILE, 'bleed': BLEED, 'near': NEAR_FROM, 'cities': list(CITIES),
                 'levels': {str(z): runs(cover[z]) for z in cover}, 'credit': CREDIT.format(year=year)})


def write() -> int:
    t0, ed = time.time(), edition()
    folder, cover = f'{ed}-{STYLE}', coverage()
    base = OUT / folder
    stamps: dict[str, list] = {}

    def put(rel: str, data: bytes) -> None:
        path = OUT / rel
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        stamps[rel] = stamp(data)
    todo = jobs(cover)
    print(f'{folder}: {sum(map(len, cover.values())):,} squares in {len(todo):,} blocks', flush=True)
    said = time.time()
    with ProcessPoolExecutor(WORKERS) as ex:
        for i, done in enumerate(ex.map(block, todo), 1):
            for (z, x, y), data in done:
                put(f'{folder}/{z}/{x}/{y}.webp', data)
            if time.time() - said > 20:
                print(f'  {i:,} of {len(todo):,} blocks, {time.time() - t0:.0f} s', flush=True)
                said = time.time()
        for city, found in zip(CITIES, ex.map(names, CITIES), strict=True):
            put(f'{folder}/names/{city}.json', dump([n for n in found if n[3] < NEAR_FROM]))
            put(f'{folder}/names/{city}-near.json', dump([n for n in found if n[3] >= NEAR_FROM]))
        put(f'{folder}/covered.json', covered(ex))
    put('index.json', index_of(folder, cover, ed[:4]))
    stray = {p.relative_to(OUT).as_posix() for p in base.rglob('*') if p.is_file()} - set(stamps)
    if stray:
        raise SystemExit(f'{len(stray)} files in streets/{folder} this build did not write, such as {sorted(stray)[0]}: '
                         'raise STYLE, so a changed set of squares takes a new folder')
    by_level = {str(z): len(cover[z]) for z in cover}
    MANIFEST.write_text(json.dumps({
        'folder': folder, 'squares': by_level, 'files': len(stamps), 'bytes': sum(s for s, _ in stamps.values()),
        'digest': digest(stamps), 'covered': stamps[f'{folder}/covered.json'], 'index': stamps['index.json']}, indent=1) + '\n', encoding='utf-8', newline='\n')
    print(f'wrote {len(stamps):,} files, {sum(s for s, _ in stamps.values()) / 1e6:,.0f} MB, in {time.time() - t0:.0f} s')
    return 0


SAMPLE = 6


def check(strict: bool) -> int:
    if not (OUT / 'index.json').exists():
        print('SKIP: streets/ is not built here (gitignored)' if not strict else 'FAIL: streets/ is not built here')
        return int(strict)
    held = json.loads(MANIFEST.read_text(encoding='utf-8'))
    folder, bad = held['folder'], []
    stamps = {p.relative_to(OUT).as_posix(): stamp(p.read_bytes()) for p in (OUT / folder).rglob('*') if p.is_file()}
    stamps['index.json'] = stamp((OUT / 'index.json').read_bytes())
    if digest(stamps) != held['digest'] or len(stamps) != held['files'] or stamps.get(f'{folder}/covered.json') != held['covered']:
        bad.append(f"streets/ holds {len(stamps):,} files that are not the {held['files']:,} the manifest names")
    cover = coverage()
    if (OUT / 'index.json').read_bytes() != index_of(folder, cover, folder[:4]):
        bad.append('streets/index.json is not what this script writes')
    if (OS_DIR / 'editions.json').exists():
        if folder != f'{edition()}-{STYLE}':
            bad.append(f'built as {folder}; the data and style here are {edition()}-{STYLE}')
        else:  # what we cover, in full; then a few blocks of squares drawn again: pixels, never bytes, so a new WebP library is no fault
            with ProcessPoolExecutor(WORKERS) as ex:
                if (OUT / folder / 'covered.json').read_bytes() != covered(ex):
                    bad.append('covered.json is not the outside of the councils in data/')
            todo = jobs(cover)
            for job in todo[len(todo) // (2 * SAMPLE)::max(1, len(todo) // SAMPLE)][:SAMPLE]:
                for (z, x, y), data in block(job):
                    was, now = (np.asarray(Image.open(io.BytesIO(b)).convert('RGB')).astype(int)
                                for b in ((OUT / folder / f'{z}/{x}/{y}.webp').read_bytes(), data))
                    if np.abs(was - now).max() > 24:
                        bad.append(f'{z}/{x}/{y} does not show what --write would draw')
    elif strict:
        bad.append('data/os/ is not here, so no square was drawn again: run scripts/fetch_os_streets.py')
    print('\n'.join(f'FAIL: {b}' for b in bad[:12]) or f'OK: {len(stamps):,} files, {folder}')
    return int(bool(bad))


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    how = ap.add_mutually_exclusive_group(required=True)
    how.add_argument('--write', action='store_true')
    how.add_argument('--check', action='store_true')
    ap.add_argument('--strict', action='store_true', help='with --check: missing pictures or data fail')
    args = ap.parse_args()
    return write() if args.write else check(args.strict)


if __name__ == '__main__':
    sys.exit(main())
