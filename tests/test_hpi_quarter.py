"""The HPI quarter key, the previous key and PREVIOUS_PRICE_TREND move together.

`/v1/changes` and `?compare=previous` compare SNAPSHOT_VINTAGE with
PREVIOUS_VINTAGE, scoring the previous one from PREVIOUS_PRICE_TREND (every
sterling city since 2026-12-18; London's alone, LONDON_PREVIOUS_PT, before). Until
2026-12-13 moving the key was three steps held in a memory file, and a step
missed failed silently. `build_hpi_prices.check_quarter` (inside `--check`,
which preflight runs) makes each one red; `--write-previous` fills the table
from HM Land Registry's own file. These tests reach every red state on purpose
with a made-up Lambda text, then read the real one.
"""

import re

import pytest

from .conftest import load_script

bhp = load_script("build_hpi_prices")
LONDON = bhp.CITY_LADS["london"]
BOROUGHS = sum(len(lads) for lads in bhp.CITY_LADS.values())
ALL = [(city, name, code) for city, lads in bhp.CITY_LADS.items() for name, code in lads.items()]


def hpi_for(offset):
    """A made-up HPI month for every sterling council: price and trend shifted."""
    return {
        code: {"name": name, "price": 200000.0 + i * 1000 + offset, "trend": round(-2.0 + offset / 10000, 1)}
        for i, (_, name, code) in enumerate(ALL)
    }


SEPTEMBER = hpi_for(0)
JUNE = hpi_for(25000)


def table_from(hpi, skip=()):
    """PREVIOUS_PRICE_TREND as write_previous lays it out; `skip` leaves cities out."""
    rows = []
    for city, lads in bhp.CITY_LADS.items():
        if city in skip:
            continue
        rows.append(f"    {city!r}: {{")
        rows += [
            f"        {name!r}: {{'avgPrice': {hpi[code]['price']:.0f}, 'trend': {hpi[code]['trend']}}},"
            for name, code in sorted(lads.items())
        ]
        rows.append("    },")
    return "{\n" + "\n".join(rows) + "\n}"


def lambda_text(key="2026-Q4", prev="2026-Q3", table=None, cpih=None):
    cpih = {"2026-Q4": 3.7, "2026-Q3": 3.6} if cpih is None else cpih
    entries = "\n".join(f"    '{k}': {v}," for k, v in cpih.items())
    return (
        f"SNAPSHOT_VINTAGE = '{key}'\n"
        f"PREVIOUS_VINTAGE = '{prev}'\n"
        f"CPIH_12M_PCT = {{\n{entries}\n}}\n\n"
        f"PREVIOUS_PRICE_TREND = {table or table_from(SEPTEMBER)}\n\n"
        "def previous_dataset(city):\n    return None\n"
    )


def load(vintage):
    return {"2026-09-01": SEPTEMBER, "2026-06-01": JUNE}[vintage]


def ons(label):
    return {"September 2026": 3.6, "October 2026": 3.7}[label]


def run(text, label="October 2026", cpih=ons):
    return bhp.check_quarter(text, label, load=load, cpih=cpih)


def test_the_quarter_helpers():
    assert bhp.quarter_key(2026, 10) == "2026-Q4"
    assert bhp.quarter_key(2026, 9) == "2026-Q3"
    assert bhp.quarter_key(2027, 1) == "2027-Q1"
    assert bhp.quarter_before("2026-Q4") == "2026-Q3"
    assert bhp.quarter_before("2027-Q1") == "2026-Q4"
    assert bhp.quarter_end_vintage("2026-Q3") == "2026-09-01"
    assert bhp.quarter_end_vintage("2026-Q4") == "2026-12-01"


def test_a_moved_quarter_with_its_table_passes(capsys):
    assert run(lambda_text()) == 0
    out = capsys.readouterr().out
    assert f"PREVIOUS_PRICE_TREND == HPI 2026-09 for 2026-Q3 (13 cities, {BOROUGHS} boroughs)" in out
    assert "CPIH_12M_PCT['2026-Q3'] = 3.6 == ONS L55O for September 2026" in out


def test_a_month_past_the_quarter_with_the_key_left_behind_is_red(capsys):
    assert run(lambda_text(key="2026-Q3", prev="2026-Q2")) == 1
    assert "October 2026 falls in 2026-Q4" in capsys.readouterr().out


def test_the_previous_key_left_behind_is_red(capsys):
    assert run(lambda_text(prev="2026-Q2")) == 1
    assert "the quarter before 2026-Q4 is 2026-Q3" in capsys.readouterr().out


def test_a_table_left_on_the_old_quarter_is_red(capsys):
    """The trap: both keys moved, the table still holding the quarter before."""
    assert run(lambda_text(table=table_from(JUNE))) == BOROUGHS
    out = capsys.readouterr().out
    assert "PREVIOUS_PRICE_TREND is not HPI 2026-09" in out
    assert "--write-previous" in out


def test_a_borough_missing_from_the_table_is_red(capsys):
    table = re.sub(r"\n        'Hounslow': [^\n]*", "", table_from(SEPTEMBER))
    assert run(lambda_text(table=table)) == 1
    assert "london/Hounslow: not in the table" in capsys.readouterr().out


def test_a_city_missing_from_the_table_is_red(capsys):
    """A city with no table would decline (or, with hasHistory, fail loudly in the
    Lambda): the roll must not leave one out."""
    assert run(lambda_text(table=table_from(SEPTEMBER, skip=("bristol",)))) == 1
    assert "bristol: no table" in capsys.readouterr().out


def test_one_city_left_on_the_old_quarter_is_red(capsys):
    """Every city's rows are read, not London's alone."""
    mixed = {**SEPTEMBER, **{code: JUNE[code] for code in bhp.CITY_LADS["teesside"].values()}}
    assert run(lambda_text(table=table_from(mixed))) == len(bhp.CITY_LADS["teesside"])
    assert "teesside/Hartlepool: table" in capsys.readouterr().out


def test_a_table_within_tolerance_passes():
    nudged = {code: {**row, "price": row["price"] + bhp.PRICE_TOLERANCE - 1} for code, row in SEPTEMBER.items()}
    assert run(lambda_text(table=table_from(nudged))) == 0


def test_the_previous_deflator_missing_or_wrong_is_red(capsys):
    assert run(lambda_text(cpih={"2026-Q4": 3.7})) == 1
    assert "no entry for PREVIOUS_VINTAGE '2026-Q3'" in capsys.readouterr().out
    assert run(lambda_text(cpih={"2026-Q4": 3.7, "2026-Q3": 3.0})) == 1
    assert "ONS L55O for September 2026 is 3.6" in capsys.readouterr().out


def test_an_unreadable_ons_series_is_inconclusive_not_a_pass(capsys):
    def offline(label):
        raise OSError("no network")

    assert run(lambda_text(), cpih=offline) == 0
    assert "INCONCLUSIVE" in capsys.readouterr().out


def test_write_previous_fills_the_table_the_check_reads(tmp_path):
    path = tmp_path / "app.py"
    stale = lambda_text(table=table_from(JUNE))
    path.write_text(stale, encoding="utf-8")
    assert run(stale) != 0
    assert bhp.write_previous(path, load=load) == 0
    written = path.read_text(encoding="utf-8")
    assert run(written) == 0
    # Only the table's span changed.
    head = stale.split("PREVIOUS_PRICE_TREND = ")[0]
    tail = stale[stale.index("\n\ndef previous_dataset"):]
    assert written.startswith(head) and written.endswith(tail)


def test_write_previous_writes_nothing_when_a_borough_has_no_row(tmp_path):
    path = tmp_path / "app.py"
    stale = lambda_text(table=table_from(JUNE))
    path.write_text(stale, encoding="utf-8")
    gappy = {k: v for k, v in SEPTEMBER.items() if k != LONDON["Hounslow"]}
    assert bhp.write_previous(path, load=lambda v: gappy) == 1
    assert path.read_text(encoding="utf-8") == stale


def _lambda():
    return bhp.SCORE_APP.read_text(encoding="utf-8")


def test_the_lambdas_keys_follow_its_label():
    """Offline, on the real file: the key is the label's quarter, the previous
    key the quarter before, and both have a deflator."""
    text = _lambda()
    label = re.search(r"^SNAPSHOT_VINTAGE_LABEL\s*=\s*'([^']+)'", text, re.M).group(1)
    key = re.search(r"^SNAPSHOT_VINTAGE\s*=\s*'([^']+)'", text, re.M).group(1)
    prev = re.search(r"^PREVIOUS_VINTAGE\s*=\s*'([^']+)'", text, re.M).group(1)
    name, year = label.split()
    assert key == bhp.quarter_key(int(year), list(bhp.calendar.month_name).index(name))
    assert prev == bhp.quarter_before(key)
    cpih = re.search(r"^CPIH_12M_PCT\s*=\s*\{(.*?)^\}", text, re.M | re.S).group(1)
    assert f"'{key}':" in cpih and f"'{prev}':" in cpih


def test_the_lambdas_previous_table_is_its_quarters_hpi():
    """On the real file, against HM Land Registry's cached month. The cache is
    gitignored, so CI skips this and preflight's `--check` holds it."""
    text = _lambda()
    prev = re.search(r"^PREVIOUS_VINTAGE\s*=\s*'([^']+)'", text, re.M).group(1)
    vintage = bhp.quarter_end_vintage(prev)
    if not bhp.cache_path(vintage).exists():
        pytest.skip(f"needs {bhp.cache_path(vintage)} (gitignored; `build_hpi_prices.py --check` fetches it)")
    held = bhp.previous_table(text)
    hpi = bhp.load_hpi(vintage)
    assert list(held) == list(bhp.CITY_LADS)
    for city, name, code in ALL:
        assert sorted(held[city]) == sorted(bhp.CITY_LADS[city]), city
        assert abs(held[city][name]["avgPrice"] - hpi[code]["price"]) <= bhp.PRICE_TOLERANCE, (city, name)
        assert abs(held[city][name]["trend"] - hpi[code]["trend"]) <= bhp.TREND_TOLERANCE, (city, name)
