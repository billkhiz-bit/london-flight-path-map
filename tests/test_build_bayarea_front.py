"""The Bay Area's front-page cards (2026-11-07): data/us-bayarea-front.json says what the score engine says.

Bill's call: the cards are scored, from the same records as the full map, never typed. This file holds the
committed file to the engine (every city, every component), to the records builder's words for each input (with
its source and year) and to its US-scales line, and proves the --check red on a hand-edited score. Offline.
"""

import importlib.util
import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / 'scripts'))
sys.path.insert(0, str(REPO_ROOT / 'backend' / 'lambdas' / 'score'))
SPEC = importlib.util.spec_from_file_location('build_bayarea_front', REPO_ROOT / 'scripts' / 'build_bayarea_front.py')
front = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(front)
import app  # noqa: E402
import build_bayarea_records as records  # noqa: E402


def committed():
    return json.loads(front.OUT.read_text(encoding='utf-8'))


def test_the_file_is_what_the_engine_gives():
    assert front.OUT.read_text(encoding='utf-8').replace('\r\n', '\n') == front.dump(front.document())


def test_every_city_carries_the_engines_score_and_components():
    rows = {r['borough']: r for r in committed()['rows']}
    assert set(rows) == set(app.CITIES['bayarea']['boroughs'])
    for name, row in rows.items():
        body, status = app.resolve_query({'borough': name, 'city': 'bayarea'})
        assert status == 200 and row['score'] == body['score'], name
        for k in ('quiet', 'afford', 'growth', 'live', 'env'):
            assert row[k] == body['components'].get(k, ''), (name, k)
        assert row['growth'] == '', 'growth is not scored for the Bay Area'


def test_the_cards_words_are_the_records_builders():
    doc = committed()
    assert doc['us_scales'] == records.us_scales(len(doc['rows']))
    sources = set(records.input_sources().values())
    for row in doc['rows']:
        assert row['facts'] and all(source in sources for _, _, source in row['facts']), row['borough']


def test_the_check_reds_an_edited_score(tmp_path, monkeypatch, capsys):
    doc = committed()
    doc['rows'][0]['score'] = round(doc['rows'][0]['score'] + 0.1, 1)
    stand_in = tmp_path / 'us-bayarea-front.json'
    stand_in.write_text(front.dump(doc), encoding='utf-8')
    monkeypatch.setattr(front, 'OUT', stand_in)
    monkeypatch.setattr(sys, 'argv', ['build_bayarea_front.py', '--check'])
    assert front.main() == 1
    assert 'stale against the engine' in capsys.readouterr().out


def test_a_price_reads_as_the_map_writes_it():
    # Audit M-6, 2026-11-27: the "Home value" tile wrote Emeryville's $604,800 "$0.60M" and Albany's "$1.20M" where the
    # map's formatPriceCompact says "$605k" and "$1.2M". The map's OWN function, cut out of index.html and run in node,
    # on every Bay Area price and on the halves the two languages round apart ($2,500, $1,125,000).
    import re
    import subprocess
    page = (REPO_ROOT / 'index.html').read_text(encoding='utf-8')
    fn = re.search(r'\n( +)function formatPriceCompact\(rawPrice, city\) \{\n.*?\n\1\}\n', page, re.S).group(0)
    prices = sorted({r['avgPrice'] for r in app.CITIES['bayarea']['boroughs'].values() if r.get('avgPrice')}
                    | {500, 1500, 2500, 604_800, 999_499, 999_500, 1_000_000, 1_005_000, 1_125_000, 1_202_200, 2_000_000})
    js = f"const cityOf = () => ({{ currency: '$' }});{fn}console.log(JSON.stringify({json.dumps(prices)}.map((p) => formatPriceCompact(p, 'bayarea'))));"
    site = json.loads(subprocess.run(['node', '-e', js], capture_output=True, text=True, check=True,  # noqa: S603, S607
                                     encoding='utf-8').stdout)
    assert len(prices) > 40
    assert [front.price_compact(p) for p in prices] == site
    assert front.price_compact(604_800) == '$605k' and front.price_compact(1_202_200) == '$1.2M'
    for row in committed()['rows']:
        rec = app.CITIES['bayarea']['boroughs'][row['borough']]
        want = site[prices.index(app.US_PRICE_TOP_CODE)] + '+' if rec['priceTopCoded'] else site[prices.index(rec['avgPrice'])]
        assert row['glance']['price'] == want, row['borough']
