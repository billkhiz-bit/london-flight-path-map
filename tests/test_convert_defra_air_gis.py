"""convert_defra_air_gis.py refuses what GOV.UK should never send (audit 2026-12-04 M-5).

The downloads are untrusted input. A `nan` or `inf` in a grid cell parsed as a float and passed the old `<= 0` check,
and `inf` would have passed the band builder's `v >= 0` and made a council's mean infinite. A DBF was read whole with no
cap, and a redirect off GOV.UK's assets host was never checked. Each test builds a tiny shapefile table in memory.
"""
import importlib.util
import io
import struct
import sys
import zipfile
from pathlib import Path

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


gis = _load('convert_defra_air_gis')
FIELDS = (('CENTER_X', 12), ('CENTER_Y', 12), ('BAND_1', 16))
CELLS = {(500, 500): '101', (1500, 500): '102'}


def _dbf(rows):
    """A dBASE III table laid out as DEFRA's: three numeric fields, one record per (x, y, value) string triple."""
    header_len = 32 + 32 * len(FIELDS) + 1
    record_len = 1 + sum(size for _, size in FIELDS)
    out = bytearray(struct.pack('<B3sIHH20s', 3, b'\x7e\x0c\x01', len(rows), header_len, record_len, b''))
    for name, size in FIELDS:
        out += struct.pack('<11sc4sBB14s', name.encode(), b'N', b'', size, 3, b'')
    out += b'\x0d'
    for row in rows:
        out += b' ' + b''.join(str(v).rjust(size).encode() for v, (_, size) in zip(row, FIELDS, strict=True))
    return bytes(out)


@pytest.fixture
def roll(tmp_path, monkeypatch):
    """One pollutant's set, our two-cell grid, and a writer for its GOV.UK ZIP."""
    data = tmp_path / 'data'
    data.mkdir()
    grid = data / 'grid.csv'
    grid.write_text('no2,,,\n2024,,,\nannual mean,,,\nug m-3,,,\n,,,\ngridcode,x,y,no2\n'
                    + ''.join(f'{code},{x},{y},9.9\n' for (x, y), code in CELLS.items()), encoding='utf-8')
    monkeypatch.setattr(gis, 'DATA', data)
    monkeypatch.setattr(gis, 'SETS', (('t', 'no2.zip', 'no2', 'no2{year}', 'out{year}.csv', 'grid.csv'),))
    folder = tmp_path / 'gis'
    folder.mkdir()

    def write(values):
        with zipfile.ZipFile(folder / 'no2.zip', 'w') as z:
            z.writestr('NO2.dbf', _dbf([(x, y, v) for (x, y), v in zip(CELLS, values, strict=True)]))
        return folder

    return data, write


def test_finite_readings_are_written(roll):
    data, write = roll
    gis.convert(2025, write(['12.5', '8.25']))
    lines = (data / 'out2025.csv').read_text(encoding='utf-8').splitlines()
    assert lines[6:] == ['101,500,500,12.5', '102,1500,500,8.25']


@pytest.mark.parametrize('bad', ['nan', 'inf', '-inf', '0', '-1.5'])
def test_a_non_reading_stops_the_build(roll, bad):
    data, write = roll
    with pytest.raises(SystemExit, match='have no 2025 value'):
        gis.convert(2025, write(['12.5', bad]))
    assert not (data / 'out2025.csv').exists()


@pytest.mark.parametrize('bad', ['nan', 'inf'])
def test_a_cell_centre_that_is_no_coordinate_is_refused_by_name(roll, bad):
    data, write = roll
    folder = write(['12.5', '8.25'])
    with zipfile.ZipFile(folder / 'no2.zip', 'w') as z:
        z.writestr('NO2.dbf', _dbf([(500, 500, '12.5'), (bad, 500, '8.25')]))
    with pytest.raises(SystemExit, match='is not a coordinate'):
        gis.convert(2025, folder)
    assert not (data / 'out2025.csv').exists()


def test_a_dbf_over_the_cap_is_never_read(roll, monkeypatch):
    _, write = roll
    folder = write(['12.5', '8.25'])
    monkeypatch.setattr(gis, 'MAX_DBF_BYTES', 64)
    monkeypatch.setattr(zipfile.ZipFile, 'read', lambda *a, **k: pytest.fail('read past the cap'))
    with pytest.raises(SystemExit, match='over the 64 cap'):
        gis.convert(2025, folder)


class _Answer(io.BytesIO):
    def __init__(self, body, landed):
        super().__init__(body)
        self.landed = landed

    def geturl(self):
        return self.landed

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        self.close()


def test_a_redirect_off_the_assets_host_is_refused(tmp_path, monkeypatch):
    monkeypatch.setattr(gis.urllib.request, 'urlopen', lambda *a, **k: _Answer(b'PK..', 'https://elsewhere.example/x.zip'))
    with pytest.raises(SystemExit, match='redirected off its assets host'):
        gis.download(gis.ASSETS + 'media/x/no2.zip', tmp_path / 'no2.zip')
    assert list(tmp_path.iterdir()) == []


def test_the_listing_page_is_trusted_only_from_govuk(tmp_path, monkeypatch):
    listing = b'{"details": {"attachments": []}}'
    monkeypatch.setattr(gis.urllib.request, 'urlopen', lambda *a, **k: _Answer(listing, 'https://elsewhere.example/api'))
    with pytest.raises(SystemExit, match='redirected off GOV.UK'):
        gis.fetch(2025, tmp_path / 'gis')
    # The same answer from GOV.UK itself is read, and its empty list stops the run for the right reason.
    monkeypatch.setattr(gis.urllib.request, 'urlopen', lambda *a, **k: _Answer(listing, gis.PAGE.format(year=2025)))
    with pytest.raises(SystemExit, match='lists no'):
        gis.fetch(2025, tmp_path / 'gis')


def test_a_download_over_the_cap_leaves_nothing(tmp_path, monkeypatch):
    monkeypatch.setattr(gis, 'MAX_ZIP_BYTES', 10)
    monkeypatch.setattr(gis.urllib.request, 'urlopen',
                        lambda *a, **k: _Answer(b'PK' + b'x' * 40, gis.ASSETS + 'media/x/no2.zip'))
    with pytest.raises(SystemExit, match='not fetched'):
        gis.download(gis.ASSETS + 'media/x/no2.zip', tmp_path / 'no2.zip')
    assert list(tmp_path.iterdir()) == []


def test_a_good_download_lands_whole(tmp_path, monkeypatch):
    body = b'PK' + b'x' * 40
    monkeypatch.setattr(gis.urllib.request, 'urlopen', lambda *a, **k: _Answer(body, gis.ASSETS + 'media/x/no2.zip'))
    gis.download(gis.ASSETS + 'media/x/no2.zip', tmp_path / 'no2.zip')
    assert [p.name for p in tmp_path.iterdir()] == ['no2.zip']
    assert (tmp_path / 'no2.zip').read_bytes() == body
