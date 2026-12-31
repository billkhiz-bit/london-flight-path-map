"""The full map's streets (scripts/build_streets.py): the cities, the colours and the rules the pictures are made by.

WHY (2026-12-31): the pictures are gitignored and drawn from 8 GB of Ordnance Survey files, so nothing here needs either.
What it holds is what would go wrong quietly: a city left out, a ground colour that no longer meets the council fill, parks
so green that a noise band over one reads as the next band, and names that overlap.
"""
import ast
import fnmatch
import json
import re
import struct
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))


def builder():
    try:
        import cv2  # noqa: F401 - what build_streets draws with
        import numpy  # noqa: F401
        import pyproj  # noqa: F401
    except ImportError as e:
        raise unittest.SkipTest(f'{e.name} is not installed: scripts/build_streets.py draws with it') from e
    import build_streets
    return build_streets


def page():
    return (ROOT / 'index.html').read_text(encoding='utf-8')


def rgb(colour):
    return [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]


def shown(ground, band, saturate, brightness, alpha):
    """What the page paints for a noise colour over a ground: its filter, then multiply, at the layer's opacity."""
    s, (r, g, b) = saturate, rgb(band)
    top = [(0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * g + (0.072 - 0.072 * s) * b,
           (0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * g + (0.072 - 0.072 * s) * b,
           (0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * g + (0.072 + 0.928 * s) * b]
    top = [min(1, max(0, min(1, max(0, c)) * brightness)) for c in top]
    return [u * (1 - alpha) + alpha * u * c for u, c in zip(rgb(ground), top, strict=True)]


def oklab(c):
    lin = [v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c]
    m = [[0.4122214708, 0.5363325363, 0.0514459929], [0.2119034982, 0.6806995451, 0.1073969566],
         [0.0883024619, 0.2817188376, 0.6299787005]]
    lms = [sum(a * b for a, b in zip(row, lin, strict=True)) ** (1 / 3) for row in m]
    n = [[0.2104542553, 0.7936177850, -0.0040720468], [1.9779984951, -2.4285922050, 0.4505937099],
         [0.0259040371, 0.7827717662, -0.8086757660]]
    return [100 * sum(a * b for a, b in zip(row, lms, strict=True)) for row in n]


def apart(a, b):
    return sum((x - y) ** 2 for x, y in zip(oklab(a), oklab(b), strict=True)) ** 0.5


class StreetsBuilderTests(unittest.TestCase):
    def test_every_uk_city_on_the_map_has_streets_and_no_other(self):
        src = page()
        body = src[src.index('const CITY_DATA = {'):]
        cities = re.findall(r"^        (\w+): \{\n\s+label: [^\n]+\n\s+currency: '(.)'", body, re.M)
        uk = {c for c, currency in cities if currency == '£'}
        self.assertGreaterEqual(len(uk), 10, f'read only {sorted(uk)} out of CITY_DATA')
        self.assertEqual(set(builder().CITIES), uk)

    def test_the_ground_is_the_council_fill(self):
        fill = re.search(r"const BOROUGH_FILL = '(#[0-9a-fA-F]{6})'", page())
        self.assertIsNotNone(fill)
        b = builder()
        self.assertEqual(b.GROUND.lower(), fill.group(1).lower())
        self.assertIn(f'#map-container.has-streets {{\n        background: {b.GROUND};', page())

    def test_a_noise_colour_over_a_park_or_water_is_still_its_own(self):
        """From 55 dB up, where the colours carry the warning: each band over every ground stays nearest to itself among
        the bands as the legend's plain ground shows them. The greener first drawing failed this over woods and water."""
        src, b = page(), builder()
        block = src[src.index('const NOISE_SCALE_DEFRA_LDEN = ['):]
        bands = re.findall(r"from: (\d+), colour: '(#[0-9A-Fa-f]{6})'", block[:block.index('].map')])
        self.assertEqual([int(f) for f, _ in bands], [40, 45, 50, 55, 60, 65, 70, 75, 80])
        look = {c: shown(b.GROUND, c, 1.6, 0.92, 0.5) for _, c in bands}
        for ground in ('green', 'wood', 'shore', 'building'):
            for db, colour in bands:
                if not 55 <= int(db) <= 70:
                    continue
                here = shown(b.INK[ground], colour, 1.6, 0.92, 0.5)
                nearest = min(bands, key=lambda q: apart(here, look[q[1]]))
                with self.subTest(ground=ground, band=db):
                    self.assertEqual(nearest[0], db)

    def test_squares_are_listed_as_runs(self):
        self.assertEqual(builder().runs({(4, 9), (5, 9), (7, 9), (2, 8)}), [[8, 2, 2], [9, 4, 5, 7, 7]])

    def test_a_square_holds_the_place_it_is_named_for(self):
        b = builder()
        x, y = b.merc(-0.2863, 51.4776)
        x0, y0, x1, y1 = b.tile_box(14, *b.tile_at(x, y, 14))
        self.assertTrue(x0 <= x < x1 and y0 < y <= y1)

    def test_capitals_become_a_name_and_a_name_is_left_alone(self):
        name = builder().place_name
        self.assertEqual(name('STAINES-UPON-THAMES'), 'Staines-upon-Thames')
        self.assertEqual(name('KINGSTON UPON THAMES'), 'Kingston upon Thames')
        self.assertEqual(name('Strand on the Green'), 'Strand on the Green')

    def test_an_unknown_kind_of_road_stops_the_build(self):
        b = builder()
        self.assertEqual(b.road_kind('Primary Road, Collapsed Dual Carriageway'), 'main')
        with self.assertRaises(SystemExit):
            b.road_kind('Guided Busway')

    def test_a_polygon_with_a_hole_keeps_both_rings(self):
        rings = [[(0, 0), (4, 0), (4, 4), (0, 0)], [(1, 1), (2, 1), (2, 2), (1, 1)]]
        wkb = struct.pack('<BII', 1, 3, 2)
        for ring in rings:
            wkb += struct.pack('<I', len(ring)) + b''.join(struct.pack('<dd', *p) for p in ring)
        got = builder().rings_of(b'GP\x00\x01' + struct.pack('<i', 27700) + wkb)
        self.assertEqual([r.tolist() for r in got], [[list(map(float, p)) for p in r] for r in rings])
        with self.assertRaises(SystemExit):
            builder().rings_of(b'XX' + bytes(20))

    def test_open_sea_is_water_and_land_the_files_leave_out_is_not(self):
        b = builder()
        was = b.has_anything
        try:
            b.has_anything = lambda i, j: False  # nothing mapped anywhere
            sea = b.open_sea((*b.merc(1.6, 51.9), *b.merc(1.9, 52.0)))
            self.assertGreater(len(sea), 0, 'the North Sea off Harwich')
            self.assertEqual(b.open_sea((*b.merc(-4.55, 54.2), *b.merc(-4.5, 54.22))), [], 'the Isle of Man is not sea')
            b.has_anything = lambda i, j: True
            self.assertEqual(b.open_sea((*b.merc(1.6, 51.9), *b.merc(1.9, 52.0))), [])
        finally:
            b.has_anything = was

    def test_a_name_on_show_never_sits_on_another(self):
        """names() on places of its own: the larger first, a smaller one only from where there is room, and once shown a
        name is clear at every closer level too."""
        b = builder()
        ring = b.np.array([b.merc(*p) for p in ((-0.5, 51.3), (0.3, 51.3), (0.3, 51.7), (-0.5, 51.7))])
        places = [('Extra Large', 'LONDON', -0.1277, 51.5074), ('Large', 'City of London', -0.0935, 51.5130),
                  ('Large', 'BUCKHURST HILL', 0.04326, 51.62693), ('Large', 'CHIGWELL', 0.07564, 51.6196),
                  ('Small', 'Kew', -0.2875, 51.4770)]
        stations = [('KEW GARDENS', -0.2851, 51.4770)]

        def features(_source, table, *_rest):
            at = [[b.np.array([b.merc(lon, lat)])] for *_, lon, lat in (places if table == 'named_place' else stations)]
            if table == 'named_place':
                return [(n, size, p) for (size, n, *_), p in zip(places, at, strict=True)]
            return [(n, p) for (n, *_), p in zip(stations, at, strict=True)]
        was = b.outlines, b.features
        try:
            b.outlines, b.features = (lambda _city: [ring]), features
            got = b.names('london')
        finally:
            b.outlines, b.features = was
        self.assertEqual([n[0] for n in got][:2], ['London', 'Buckhurst Hill'])
        first = {n[0]: n[3] for n in got}
        self.assertGreater(first.get('City of London', 99), first['London'], 'the city is named before its square mile')
        for z in (*b.LOW, *b.HIGH):
            boxes = []
            for name, lon, lat, first, size in got:
                if first > z:
                    continue
                per_m = 256 / b.span(z) / 2 ** 0.5
                x, y = (v * per_m for v in b.merc(lon, lat))
                boxes.append((name, x, y, len(name) * b.FONT_PX[size] * 0.29))
            for i, (n1, x1, y1, w1) in enumerate(boxes):
                for n2, x2, y2, w2 in boxes[i + 1:]:
                    self.assertFalse(abs(x1 - x2) < w1 + w2 and abs(y1 - y2) < 14, f'{n1} on {n2} at level {z}')


LON0, LAT0 = -1.5, 53.0
KM_E, KM_N = 1 / (111.32 * 0.6018), 1 / 111.32  # a kilometre, in degrees there


def at(e, n):
    return [round(LON0 + e * KM_E, 5), round(LAT0 + n * KM_N, 5)]


def box(e0, n0, e1, n1):
    return [at(e0, n0), at(e1, n0), at(e1, n1), at(e0, n1), at(e0, n0)]


class CoveredTests(unittest.TestCase):
    """What the map calls covered (Bill's pick C, 2026-12-31): the outside of a city's councils, as one shape."""

    def shape(self, councils, water=()):
        """covered_shape() of councils given as polygons (rings in kilometres), with this water between them."""
        b = builder()
        city = {'features': [{'geometry': {'type': 'Polygon', 'coordinates': rings}} for rings in councils]}
        wet = [(1, [b.np.array([b.merc(*p) for p in ring])]) for ring in water]
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(b, 'features', lambda _s, table, *_r: wet if table == 'tidal_water' else []):
            path = Path(tmp) / 'toy-boroughs.json'
            path.write_text(json.dumps(city), encoding='utf-8')
            return b.covered_shape(path)

    def test_a_border_two_councils_share_is_not_the_edge(self):
        west = [at(0, 0), at(3, 0), at(3, 4), at(0, 4), at(0, 0)]
        east = [at(3, 0), at(6, 0), at(6, 4), at(3, 4), at(3, 0)]
        rings = self.shape([[west], [east]])
        self.assertEqual(len(rings), 1)
        self.assertEqual({tuple(p) for p in rings[0]}, {tuple(at(*p)) for p in ((0, 0), (3, 0), (6, 0), (6, 4), (3, 4), (0, 4))})

    def test_a_river_between_our_councils_is_ours_and_a_strip_of_land_is_not(self):
        """The line ran up both banks of the Thames in the first drawing."""
        def bank(n):
            return [at(e / 4, n) for e in range(33)]  # a point every 250 m, as a council's outline has and more
        south, north = [[at(0, 0), at(8, 0), *bank(3)[::-1], at(0, 0)]], [[*bank(3.4), at(8, 7), at(0, 7), at(0, 3.4)]]
        joined = self.shape([south, north], water=[box(-2, 3, 10, 3.4)])
        self.assertEqual(len(joined), 1, 'one shape across the river')
        points = {tuple(p) for p in joined[0]}
        self.assertLessEqual(points, {tuple(p) for rings in (south, north) for p in rings[0]}, "on the councils' own points")
        self.assertFalse(points & {tuple(at(e, n)) for e in (2, 4, 6) for n in (3, 3.4)}, 'and none of them along the river')
        self.assertEqual(len(self.shape([south, north])), 2, 'four hundred metres of land nobody of ours covers')

    def test_a_wide_estuary_keeps_its_two_banks(self):
        self.assertEqual(len(self.shape([[box(0, 0, 8, 3)], [box(0, 4.5, 8, 7)]], water=[box(-2, 3, 10, 4.5)])), 2)

    def test_ground_of_no_council_of_ours_inside_a_city_stops_the_build(self):
        """Drawn as covered, it would promise a score we do not have."""
        with self.assertRaisesRegex(SystemExit, 'belongs to no council we cover'):
            self.shape([[box(0, 0, 9, 9), box(3, 3, 6, 6)]])
        self.assertEqual(len(self.shape([[box(0, 0, 9, 9), box(3, 3, 6, 6)], [box(3, 3, 6, 6)]])), 1, 'unless one of ours holds it')

    def test_it_is_every_uk_city_we_score(self):
        held = ast.parse((ROOT / 'tests' / 'test_borough_data_parity.py').read_text(encoding='utf-8'))
        api_only = next(ast.literal_eval(n.value.args[0]) for n in held.body
                        if isinstance(n, ast.Assign) and n.targets[0].id == 'BACKEND_ONLY_CITIES')
        cities = {p.name.removesuffix('-boroughs.json') for p in builder().council_files()}
        self.assertEqual(cities, set(builder().CITIES) | api_only)
        self.assertEqual(len(cities), 13, 'the coverage sentence says 13 UK city regions')

    def test_the_page_reads_a_ring_as_the_builder_packs_it(self):
        ring = [(-0.29, 51.48), (-0.28999, 51.47998), (1.2, 53), (-3.4, 49.9), (-0.29, 51.48)]
        held = json.dumps(builder().packed(ring))
        run = subprocess.run(['node', '--input-type=module', '-e',  # noqa: S603, S607 - our own module
                              f"import('./js/streets.mjs').then((m) => console.log(JSON.stringify(m.unpack({held}))))"],
                             cwd=ROOT, capture_output=True, text=True, timeout=60, check=True)
        self.assertEqual([tuple(p) for p in json.loads(run.stdout)], ring)


class StreetsShipTests(unittest.TestCase):
    def test_a_new_edition_of_either_product_is_a_new_folder(self):
        b, was = builder(), {'VectorMapDistrict': {'version': '2026-11'}, 'OpenGreenspace': {'version': '2026-10'}}
        seen = set()
        with tempfile.TemporaryDirectory() as tmp, mock.patch.object(b, 'OS_DIR', Path(tmp)):
            for product in (None, *was):
                held = {**was, **({product: {'version': '2027-04'}} if product else {})}
                (Path(tmp) / 'editions.json').write_text(json.dumps(held), encoding='utf-8')
                seen.add(b.edition())
        self.assertEqual(len(seen), 3, 'a browser keeps a square for a year')

    def test_the_page_and_the_builder_size_a_name_alike(self):
        page = (ROOT / 'js' / 'streets.mjs').read_text(encoding='utf-8')
        sizes = json.loads(re.search(r'STREET_NAME_PX = (\[[^\]]+\])', page).group(1))
        self.assertEqual(dict(enumerate(sizes)), builder().FONT_PX)

    def test_the_manifest_names_a_folder_and_every_level(self):
        held = json.loads((ROOT / 'data' / 'streets-manifest.json').read_text(encoding='utf-8'))
        self.assertRegex(held['folder'], r'^20\d\d-\d+_20\d\d-\d+-\d+$', "both products' editions, then the style")
        self.assertEqual(sorted(held['squares'], key=int), ['9', '10', '11', '12', '13', '14'])
        self.assertEqual(held['files'], sum(held['squares'].values()) + 2 * len(builder().CITIES) + 2)

    def test_the_deploy_sends_every_kind_of_file_the_builder_writes(self):
        """covered.json was built and never sent (2026-12-31, found before the first deploy): the map would have had no
        line and said nothing, as a missing file is meant to. The kinds are read out of the builder's own put() calls."""
        kinds = re.findall(r"\bput\(f?'([^']+)'", (ROOT / 'scripts' / 'build_streets.py').read_text(encoding='utf-8'))
        self.assertGreaterEqual(len(kinds), 5, kinds)
        recipe = re.search(r'^streets-deploy:\n((?:\t.*\n)+)', (ROOT / 'Makefile').read_text(encoding='utf-8'), re.M).group(1)
        commands = recipe.replace('\\\n', ' ').splitlines()

        def sends(command, path):
            if ' s3 cp ' in command:
                return f' streets/{path} ' in command
            if ' s3 sync ' not in command:
                return False
            taken = True
            for way, pattern in re.findall(r'--(include|exclude) "([^"]+)"', command):  # the last that matches decides
                if fnmatch.fnmatchcase(path, pattern):
                    taken = way == 'include'
            return taken
        for kind in kinds:
            path = re.sub(r'\{\w+\}', '7', kind)
            with self.subTest(path):
                kept = ['no-cache' if 'no-cache' in c else 'a year' for c in commands if sends(c, path)]
                self.assertEqual(kept, ['no-cache' if path == 'index.json' else 'a year'], 'sent once, and kept as long as it should be')

    def test_ordnance_survey_is_credited_where_its_licence_asks(self):
        want = 'Contains OS data © Crown copyright and database right 2026'
        texts = {p: (ROOT / p).read_text(encoding='utf-8').replace('&copy;', '©') for p in ('index.html', 'how-it-works/index.html')}
        self.assertRegex(texts['index.html'], r'<nav class="site-footer"[\s\S]*?' + re.escape(want) + r'[\s\S]*?</nav>')
        self.assertRegex(texts['index.html'], r'id="legend-os"[^>]*>Streets: contains OS data © Crown copyright')
        self.assertIn('OS VectorMap District and OS Open Greenspace', texts['how-it-works/index.html'])
        self.assertIn('OS VectorMap District', (ROOT / 'LICENSING.md').read_text(encoding='utf-8'))


if __name__ == '__main__':
    unittest.main()
