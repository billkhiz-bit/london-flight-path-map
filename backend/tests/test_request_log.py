"""The score Lambda's one-line request log: which KEY called which route.

It exists so we can tell whether anyone outside the project uses the API
(2026-09-28: five keys ever issued, all ours, and no way to split the shared
demo key's traffic). It is also a PRIVACY claim: privacy.html s2d says these
logs carry the method, route, status and API key ID, and not IP addresses,
user agents or postcodes. These tests hold the code to that sentence.
"""

import json
import os
import sys
import unittest
from unittest.mock import patch

LAMBDAS_DIR = os.path.join(os.path.dirname(__file__), '..', 'lambdas')

IP = '203.0.113.77'
UA = 'Mozilla/5.0 (RequestLogTest)'
KEY_ID = 'abc123keyid'
SECRET = 'SeCrEtKeyValueThatMustNeverBeLogged00000'  # noqa: S105 - deliberately fake; the test asserts it never reaches a log
POSTCODE = 'ZZ99ZZ'


def _import_score():
    path = os.path.abspath(os.path.join(LAMBDAS_DIR, 'score'))
    sys.path.insert(0, path)
    sys.modules.pop('app', None)
    try:
        import app  # noqa: F401, pylint: disable=import-outside-toplevel
        return app
    finally:
        sys.path.pop(0)


def _event(method='GET', resource='/v1/score', params=None):
    return {
        'httpMethod': method,
        'resource': resource,
        'path': resource,
        'queryStringParameters': params,
        'headers': {'User-Agent': UA, 'x-api-key': SECRET},
        'requestContext': {'identity': {'apiKeyId': KEY_ID, 'sourceIp': IP, 'userAgent': UA}},
    }


class RequestLogTests(unittest.TestCase):
    def setUp(self):
        self.app = _import_score()

    def _logged(self, event):
        # No network: an unknown postcode resolves to nothing locally. (The
        # first version of this test reached postcodes.io for real.)
        with patch.object(self.app, 'lookup_postcode', return_value=None), \
                self.assertLogs(self.app.logger, level='INFO') as cm:
            result = self.app.handler(event, None)
        lines = [r.getMessage() for r in cm.records if r.getMessage().startswith('[API_REQUEST]')]
        self.assertEqual(len(lines), 1, f'expected exactly one request line, got {lines}')
        return result, lines[0], '\n'.join(r.getMessage() for r in cm.records)

    def test_records_key_route_method_and_status(self):
        result, line, _ = self._logged(_event(params={'postcode': POSTCODE}))
        payload = json.loads(line.split(' ', 1)[1])
        # Since 2026-11-30 a score 404 also says its KIND (privacy.html s2d): an unknown postcode here.
        self.assertEqual(payload, {'method': 'GET', 'route': '/v1/score',
                                   'status': result['statusCode'], 'apiKeyId': KEY_ID, 'reason': 'postcode-unknown'})

    def test_never_records_ip_user_agent_postcode_or_key_value(self):
        # Against EVERY line the invocation logs, not just ours: the claim in
        # privacy.html is about the log, and a neighbour line leaking a postcode
        # would make it false just the same.
        _, line, everything = self._logged(_event(params={'postcode': POSTCODE}))
        for secret in (IP, UA, SECRET):
            self.assertNotIn(secret, everything)
        self.assertNotIn(POSTCODE, line)

    def test_unauthenticated_route_logs_a_null_key(self):
        event = _event(resource='/v1/regions')
        event['requestContext']['identity'].pop('apiKeyId')
        _, line, _ = self._logged(event)
        self.assertIsNone(json.loads(line.split(' ', 1)[1])['apiKeyId'])

    def test_a_crashing_route_is_still_logged_with_its_500(self):
        with patch.object(self.app, 'handle_get', side_effect=RuntimeError('boom')):
            result, line, _ = self._logged(_event())
        self.assertEqual(result['statusCode'], 500)
        self.assertEqual(json.loads(line.split(' ', 1)[1])['status'], 500)

    def test_a_failing_log_line_never_fails_the_request(self):
        with patch.object(self.app, 'log_request', side_effect=RuntimeError('log down')):
            result = self.app.handler(_event(resource='/v1/regions'), None)
        self.assertEqual(result['statusCode'], 200)


EXETER = {'postcode': 'EX1 1HS', 'admin_district': 'Exeter', '_ladCode': 'E07000041',
          'longitude': -3.53, 'latitude': 50.72, 'region': 'South West'}
MANCHESTER = {'postcode': 'M1 1AE', 'admin_district': 'Manchester', '_ladCode': 'E08000003',
              'longitude': -2.24, 'latitude': 53.48, 'region': 'North West'}


class NotFoundReasonTests(unittest.TestCase):
    """A /v1/score 404 names WHICH path refused it, as a kind, never the place (2026-11-30, Bill's yes).

    The first outside developer's 45 calls all answered 404 and the log could not say why: every kind is reached on
    purpose here, and the set reached must equal NOT_FOUND_REASONS, so a new 404 path without a kind, or a kind no
    path can reach, fails.
    """

    def setUp(self):
        self.app = _import_score()

    def _line(self, params, lookup=None, patch_lookup=True, resource='/v1/score'):
        ctx = patch.object(self.app, 'lookup_postcode', return_value=lookup) if patch_lookup else patch.object(
            self.app, 'logger', self.app.logger)
        with ctx, self.assertLogs(self.app.logger, level='INFO') as cm:
            result = self.app.handler(_event(resource=resource, params=params), None)
        lines = [r.getMessage() for r in cm.records if r.getMessage().startswith('[API_REQUEST]')]
        self.assertEqual(len(lines), 1, lines)
        return result, lines[0], json.loads(lines[0].split(' ', 1)[1])

    def _bay_area_zip_without_a_city(self):
        for z in sorted(self.app.BAYAREA_ZIPS):
            if not self.app.bayarea_zip_record(z)['cityMajority']:
                return z
        self.skipTest('every Bay Area ZIP has a majority city in this build')

    def _cases(self):
        return {
            'postcode-malformed': ({'postcode': 'SW1A-1AA'}, None, False),
            'postcode-unknown': ({'postcode': POSTCODE}, None, True),
            'not-covered': ({'postcode': 'EX1 1HS'}, EXETER, True),
            'postcode-other-city': ({'postcode': 'M1 1AE', 'city': 'london'}, MANCHESTER, True),
            'borough-unknown': ({'borough': 'Atlantis', 'city': 'london'}, None, True),
            'zip-not-covered': ({'postcode': '90210'}, None, True),
            'zip-other-city': ({'postcode': '10001', 'city': 'bayarea'}, None, True),
            'zip-no-city': ({'postcode': self._bay_area_zip_without_a_city()}, None, True),
        }

    def test_every_kind_is_reached_and_named(self):
        reached = {}
        for want, (params, lookup, patched) in self._cases().items():
            result, line, payload = self._line(params, lookup, patched)
            self.assertEqual(result['statusCode'], 404, (want, result.get('body')))
            reached[want] = payload.get('reason')
            for value in params.values():
                if value not in ('london', 'bayarea'):
                    self.assertNotIn(str(value), line, f'{want}: the place reached the log line')
            body = json.loads(result['body'])
            self.assertNotIn('reason', body, f'{want}: the response body changed')
        self.assertEqual(reached, {k: k for k in reached})
        self.assertEqual(set(reached.values()), set(self.app.NOT_FOUND_REASONS))

    def test_only_a_404_carries_a_reason(self):
        _, _, ok = self._line({'borough': 'Hounslow', 'city': 'london'})
        _, _, bad_request = self._line({})
        self.assertNotIn('reason', ok)
        self.assertNotIn('reason', bad_request)

    def test_a_warm_container_never_lends_the_last_kind(self):
        # A score 404 sets a kind; then a 404 built WITHOUT _not_found (a stubbed route, since every real score 404,
        # the badge's included, names its own kind). Only clearing the note at the start of each request keeps the
        # first request's kind off the second.
        self._line({'borough': 'Atlantis', 'city': 'london'})
        bare = self.app.response(404, {'error': 'not here'})
        with patch.object(self.app, 'handle_get', return_value=bare):
            result, _, after = self._line({'postcode': POSTCODE})
        self.assertEqual(result['statusCode'], 404)
        self.assertNotIn('reason', after)

    def test_the_badge_names_its_kind_too(self):
        # The badge scores through the same path, so its 404 for a postcode with a slash is a malformed postcode.
        result, _, line = self._line({'postcode': 'A/B'}, patch_lookup=False, resource='/badge')
        self.assertEqual(result['statusCode'], 404, result.get('body'))
        self.assertEqual(line.get('reason'), 'postcode-malformed')

    def test_an_unknown_kind_is_refused(self):
        with self.assertRaises(ValueError):
            self.app._not_found({'error': 'x'}, 'a-postcode-SW1A1AA')


if __name__ == '__main__':
    unittest.main()
