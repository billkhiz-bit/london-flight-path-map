"""A maintenance page is not a published year (2026-10-23; the probe moved to GOV.UK on 2026-12-01).

On 23 October uk-air.defra.gov.uk answered every datastore URL, real or not, with `200 OK` and a 2,038-byte "Website
Maintenance" HTML page, and scripts/check_air_quality_vintage.py reported PCM 2026 as published (it read the status,
never the body). Since 2026-12-01 the probe reads GOV.UK's content API instead (DEFRA's 2025 maps, from the new CMAQ-Urban
model, were never on uk-air), and the same lesson holds there: a year counts only from the content JSON listing BOTH 1 km
files, and anything that is not that JSON is no year at all, so the caller says INCONCLUSIVE.
"""

import json
import os
import sys
import urllib.error
from unittest import mock

import pytest

sys.path.insert(0, os.path.join(os.path.dirname(__file__), os.pardir, 'scripts'))

import check_air_quality_vintage as probe  # noqa: E402

MAINTENANCE = b'<html><head>  <title>Website Maintenance</title>'
BOTH = ['Nitrogen dioxide annual mean {y} (1x1km) GIS', 'PM2.5 annual mean {y} (1x1km) GIS']


class FakeResponse:
    def __init__(self, body):
        self._body = body

    def read(self, n=-1):
        return self._body[:n] if n >= 0 else self._body

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


def page_listing(year, titles):
    return json.dumps({'details': {'attachments': [{'title': t.format(y=year)} for t in titles]}}).encode()


def answering(body):
    return mock.patch.object(probe.urllib.request, 'urlopen', return_value=FakeResponse(body))


def test_a_maintenance_page_is_not_a_published_year():
    with answering(MAINTENANCE), pytest.raises(urllib.error.URLError):
        probe.published(2026)


def test_a_year_needs_both_its_files_listed():
    with answering(page_listing(2025, BOTH)):
        assert probe.published(2025) is True
    with answering(page_listing(2025, BOTH[:1])):
        assert probe.published(2025) is False
    with answering(page_listing(2025, [])):
        assert probe.published(2025) is False


def test_a_missing_page_is_a_year_not_yet_published():
    err = urllib.error.HTTPError('https://www.gov.uk/api/content/x', 404, 'Not Found', {}, None)
    with mock.patch.object(probe.urllib.request, 'urlopen', side_effect=err):
        assert probe.published(2026) is False


def test_during_maintenance_the_newest_year_is_not_known_rather_than_a_newer_one():
    # Every page answers with the maintenance HTML: the served year cannot be confirmed, so the probe raises and
    # main() says INCONCLUSIVE, never "2026 is out".
    with answering(MAINTENANCE), pytest.raises(urllib.error.URLError):
        probe.latest_published(2025, 2026)
