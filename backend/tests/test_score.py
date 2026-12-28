"""Unit tests for the score Lambda's pure functions.

Run from project root:
    python -m unittest backend.tests.test_score

These tests cover the deterministic pure functions only (no network, no
AWS, no postcodes.io). The handler integration is tested via live curl
calls in the deploy-time smoke tests.

Adding tests here is cheap insurance against regressions when the score
Lambda evolves (bulk endpoint, future per-postcode noise sampling, etc.).
"""

import http.client
import json
import math
import os
import re
import sys
import threading
import time
import unittest
from unittest.mock import MagicMock, patch
from urllib.error import URLError

# Allow `python -m unittest backend.tests.test_score` from project root.
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'lambdas', 'score'))

import app  # noqa: E402 # pylint: disable=wrong-import-position


class CrimeToScoreTests(unittest.TestCase):
    """The crime → score formula is calibrated against London medians.
    Score = max(0, min(10, 10 - (rate - 50) / 15))."""

    def test_low_crime_clipped_to_ten(self):
        self.assertEqual(app.crime_to_score(20), 10.0)
        self.assertEqual(app.crime_to_score(50), 10.0)

    def test_london_median_around_seven_five(self):
        # London-wide median ~88 → score ~7.47, displayed as 7.5
        self.assertAlmostEqual(app.crime_to_score(88), 7.4666, places=2)

    def test_high_crime_clipped_to_zero(self):
        self.assertEqual(app.crime_to_score(200), 0.0)
        self.assertEqual(app.crime_to_score(500), 0.0)

    def test_none_returns_neutral_five(self):
        self.assertEqual(app.crime_to_score(None), 5.0)

    def test_calibration_anchors(self):
        # Documented in METHODOLOGY.md §4.4: rate=50 → 10, rate=125 → 5
        self.assertEqual(app.crime_to_score(50), 10.0)
        self.assertEqual(app.crime_to_score(125), 5.0)


class ParseWeightsTests(unittest.TestCase):
    """Custom weights: the four required keys, `env` optional, summing to 1.0.

    Returns (weights, reason). The reason half is audit I29: a rejected
    override used to return a bare None and the caller silently scored under
    `balanced`, so a request naming one scoring model was answered under
    another with nothing in the response to say so.
    """

    def weights(self, raw):
        parsed, reason = app.parse_weights(raw)
        self.assertIsNone(reason, f'unexpected rejection: {reason}')
        return parsed

    def rejection(self, raw):
        parsed, reason = app.parse_weights(raw)
        self.assertIsNone(parsed)
        # A rejection with no reason is the defect, not the fix.
        self.assertTrue(reason, 'a rejected override must say why')
        return reason

    def test_valid_string(self):
        result = self.weights('quiet:0.5,afford:0.2,growth:0.1,live:0.2')
        self.assertEqual(result, {'quiet': 0.5, 'afford': 0.2, 'growth': 0.1, 'live': 0.2})

    def test_env_is_accepted_as_a_fifth_key(self):
        # I29. `env` has been a SCORED component since v3.9 and the response's
        # own `weights` field publishes five keys - so the exact object the API
        # hands back could not be sent back to it. Round-tripping your own
        # output is the first thing an integrator tries.
        result = self.weights('quiet:0.30,afford:0.26,growth:0.10,live:0.20,env:0.14')
        self.assertEqual(result['env'], 0.14)
        self.assertAlmostEqual(sum(result.values()), 1.0, places=6)

    def test_balanced_persona_round_trips(self):
        # The stronger form of the same check: whatever `balanced` weights are
        # today, feeding them back in must be accepted. A literal five-key
        # fixture would keep passing while a sixth component was added and
        # silently rejected.
        parsed = self.weights(dict(app.PERSONAS['balanced']))
        self.assertEqual(set(parsed), set(app.PERSONAS['balanced']))

    def test_invalid_sum_returns_none(self):
        reason = self.rejection('quiet:0.5,afford:0.5,growth:0.3,live:0.2')
        self.assertIn('sum', reason)

    def test_missing_key_returns_none(self):
        self.assertIn('missing', self.rejection('quiet:0.5,afford:0.5'))

    def test_extra_key_returns_none(self):
        # Still rejected: `env` is the only addition, not "anything goes".
        self.assertIn(
            'unknown', self.rejection('quiet:0.3,afford:0.3,growth:0.2,live:0.1,extra:0.1')
        )

    def test_within_tolerance(self):
        # Sum 1.005, within 1% tolerance, accepted
        self.assertIsNotNone(self.weights('quiet:0.305,afford:0.25,growth:0.20,live:0.25'))

    def test_empty_returns_none(self):
        # No override asked for is NOT an error, so it carries no reason.
        self.assertEqual(app.parse_weights(''), (None, None))
        self.assertEqual(app.parse_weights(None), (None, None))

    def test_malformed_returns_none(self):
        self.assertTrue(self.rejection('not-a-weight-spec'))

    def test_negative_weight_returns_none(self):
        # Sums to 1.0 but individual weights outside [0, 1] are pathological
        # (A-0724-M11) - must be rejected, not scored.
        self.assertIn('between 0 and 1', self.rejection('quiet:-1,afford:2,growth:0,live:0'))

    def test_weight_above_one_returns_none(self):
        self.assertIn(
            'between 0 and 1', self.rejection('quiet:1.5,afford:-0.2,growth:-0.2,live:-0.1')
        )

    def test_full_single_weight_accepted(self):
        # Boundary: a single component at exactly 1.0 is legitimate.
        result = self.weights('quiet:1,afford:0,growth:0,live:0')
        self.assertEqual(result, {'quiet': 1.0, 'afford': 0.0, 'growth': 0.0, 'live': 0.0})


class UsAirportExemptionTests(unittest.TestCase):
    """The NYC scale exemption, both halves.

    JFK/LGA/EWR/TEB fell to UNMAPPED_AIRPORT_SCALE (0.190, "smaller than the
    smallest DEFRA-mapped airport") from 2026-08-11 to 2026-08-25, stretching
    the ladder 5x and publishing Howard Beach, under the JFK approach, as
    quiet 10.0 beside its own impact band of severe - while the site exempted
    the same airports at 1.0. Two holders, one exemption, written one day
    apart."""

    def test_us_airports_take_the_site_exemption(self):
        for code in ('JFK', 'LGA', 'EWR', 'TEB'):
            self.assertEqual(app.airport_noise_scale(code), 1.0, code)
        # UK behaviour unchanged in both directions.
        self.assertEqual(app.airport_noise_scale('LHR'), 1.0)
        self.assertEqual(app.airport_noise_scale('CWL'), app.UNMAPPED_AIRPORT_SCALE)

    def test_exemption_set_matches_nyc_airports(self):
        # _US_AIRPORT_CODES exists because airport_noise_scale runs during
        # module load, before AIRPORTS_NYC_FITTED is defined - so it cannot read
        # the registry directly and a fifth NYC airport would silently take the
        # 0.190 default. This is the guard that turns that drift red.
        self.assertEqual(
            app._US_AIRPORT_CODES, {ap['code'] for ap in app.AIRPORTS_NYC_FITTED}
        )


class TrendsFeatureTests(unittest.TestCase):
    """?compare=previous on /v1/score + GET /v1/changes (2026-07-24).

    All offline: borough-name queries skip postcodes.io entirely."""

    def test_compare_previous_london_borough(self):
        body, status = app.resolve_query({'borough': 'Wandsworth', 'compare': 'previous'})
        self.assertEqual(status, 200)
        comp = body['comparison']
        # Re-pinned at the 2026-Q4 roll (October 2026 HPI, 2026-12-16): the
        # previous vintage is now September's HPI, the month 2026-Q3 ended on,
        # filled by `build_hpi_prices.py --write-previous` (it was May's 660,000
        # for 2026-Q2, re-pinned at the 2026-Q3 roll of 2026-08-25).
        self.assertEqual(comp['previousVintage'], '2026-Q3')
        self.assertEqual(comp['currentVintage'], '2026-Q4')
        self.assertEqual(comp['previousAvgPriceGbp'], 692067)
        # 680,105 under June; the July roll (2026-09-16) refreshed 2026-Q3 in
        # place and left Q2 at May, so the previous price did not move.
        # 686,076 under July; 694,210 under August (2026-10-22), because the
        # August roll refreshed 2026-Q3 in place again and Wandsworth's average
        # rose 1.2%; Q2 still holds May's 660,000. 692,067 under September
        # (2026-11-18), down 0.3%, Q2 again untouched. 683,911 under October
        # (2026-12-16), down 1.2%, against September's 692,067 as the previous.
        self.assertEqual(body['context']['avgPriceGbp'], 683911)
        self.assertEqual(comp['scoreChange'], round(body['score'] - comp['previousScore'], 1))
        # Under v3.3 the balanced persona does not weight growth, so
        # Wandsworth's growth signal still contributes nothing. The movement
        # must be REPORTED as unweighted rather than vanish — otherwise "the
        # market moved and my score didn't" is unexplained, and that assertion
        # is the one below, which is unchanged.
        #
        # RE-PINNED 0.0 -> -0.1 at v3.9. This is NOT growth leaking in. The
        # driver is affordability: Wandsworth's average price rose 660,000 ->
        # 680,105, so afford fell 6.7 -> 6.5, and the exact weighted delta is
        # -0.0540, which rounds to -0.1. It read as 0.0 before only because the
        # two vintages rounded to the same 1dp score under the old weights;
        # adding `env` moved where that boundary falls.
        #
        # `env` itself is identical across vintages (4.7 both), verified when
        # re-pinning - it is derived from DEFRA and EA data that does not move
        # on a quarterly HPI roll. If this pin ever changes because `env`
        # differed between vintages, that is a real defect and not a re-pin.
        #
        # RE-PINNED -0.1 -> 0.0 at v5.0, and the REASON is worth reading before
        # re-pinning it again, because it is a genuine property of a national
        # anchor rather than an artefact.
        #
        # Wandsworth's price ROSE, 660,000 -> 680,105, and its affordability
        # also rose, 0.3 -> 0.4. That is not inverted. Affordability is now
        # measured against the national p5-p95 band, and between these two
        # vintages the top of that band rose by MORE than Wandsworth did - only
        # London refreshed, and London is where the expensive tail lives. A
        # borough whose price rises more slowly than the national ceiling really
        # has become more affordable relative to the country, which is what the
        # component now claims to measure.
        #
        # The consequence to keep in mind: a quarter-over-quarter change now
        # mixes "this borough moved" with "the national distribution moved".
        # `marketContext` on /v1/changes exists to make that visible, and the
        # attribution block still decomposes the score change exactly.
        #
        # RE-PINNED 0.0 -> 0.1 on the DEFRA PCM 2022 -> 2024 roll (2026-10-01),
        # by the v3.9 mechanism above, checked rather than assumed: `env` is
        # 6.2 in BOTH vintages (cleaner air reaches both alike), and the only
        # attributed movement is still affordability 0.2 -> 0.3 (+0.03
        # weighted). Adding the same +0.08 to both raw totals moved them across
        # a 1dp rounding boundary: previous 4.6, current 4.7.
        #
        # RE-PINNED 0.1 -> 0.0 at the September HPI roll (2026-11-18), checked
        # the same way: `env` 6.2 in both vintages, and the only attributed
        # movement is affordability, now 0.2 -> 0.1 (-0.03 weighted) because
        # the national p95 fell 732,271 -> 700,172. Both totals publish 4.6.
        #
        # RE-PINNED 0.0 -> -0.1 on the air roll to DEFRA's CMAQ-Urban 2025 (2026-12-01), checked the same way: `env` is
        # 6.4 in BOTH vintages (was 6.2: London's NO2 reads lower under the new model), and the only attributed movement
        # is still affordability 0.2 -> 0.1 (-0.03 weighted). The higher `env` in both raw totals moved them across a
        # 1dp boundary: previous now 4.7, current 4.6.
        #
        # RE-PINNED -0.1 -> 0.0 at the 2026-Q4 roll (2026-12-16), whose previous
        # vintage is September, not May. Both publish 4.6, and EVERY component
        # is equal at 1dp (afford 0.079 -> 0.073, growth 3.005 -> 3.034, env 6.4
        # both): one month apart, Wandsworth's balanced score has nothing to say.
        self.assertEqual(comp['scoreChange'], 0.0)
        # Asserted so the 0.0 above cannot pass on a comparison that computed
        # nothing: the vintages genuinely differ and the comparison must have
        # seen it. A bare 0.0 is indistinguishable from a broken comparison,
        # which is why the NYC zero-change test is a separate case with its
        # own reason.
        #
        # Until the July roll the proof was affordability, 0.3 -> 0.4. Under
        # July Wandsworth reads 0.3 in BOTH vintages at 1dp (686,076 against a
        # national ceiling that rose with it), so affordability can no longer
        # prove the comparison ran. Growth can: it is computed for every
        # persona and REPORTED as unweighted under balanced, and it moved
        # 3.5 -> 3.2. Asserted on the published components, the same surface
        # a caller reads.
        # Under August (2026-10-22) affordability still reads 0.2 -> 0.3 and
        # growth moves 3.5 -> 2.6: Wandsworth's real trend is -8.3% in both
        # current months, but the steepest fall it is scaled against eased from
        # Westminster's -23.1% to City of London's -17.3%.
        #
        # RE-PINNED 0.3 -> 0.2 for the PREVIOUS vintage on 2026-09-27, when
        # Greater Norwich joined the sterling pool. Its three boroughs pulled
        # the national p95 from 720,241 to 710,652, and Wandsworth's June price
        # (680,105) sits close enough to the ceiling for that to cross a
        # rounding boundary. The current vintage still reads 0.3. This is the
        # national anchor doing what it says - a new city moves every city's
        # affordability a little - and national_price_bounds() already records
        # that the previous-vintage pool is today's pool with London's slice
        # swapped, so this row moves whenever any other city's price does.
        # Under September (2026-11-18) the current vintage reads 0.1 (692,067
        # against a p95 of 700,172), the previous one still 0.2, and growth
        # moves 3.5 -> 3.0 (Westminster's -21.3% the steepest fall again).
        #
        # Under October (2026-12-16), against September, neither can: both read
        # 0.1 and 3.0 in both vintages. The proof moves to what the comparison
        # PUBLISHES about the two months, which did differ: September's price
        # and trend beside October's, and the change between them.
        self.assertEqual(comp['previousAvgPriceGbp'], 692067)
        self.assertNotEqual(comp['previousAvgPriceGbp'], body['context']['avgPriceGbp'])
        self.assertEqual(comp['priceChangePct'], -1.2)
        self.assertEqual(comp['previousTrendRealPct'], -8.5)
        self.assertEqual(body['context']['priceTrendRealPct'], -8.1)
        # And the property the unweighted note exists for ("the market moved and
        # my score didn't" must be explained, not vanish) moves to a borough
        # where it is live: Hackney publishes 0.0 under balanced while its growth
        # moved 3.5 -> 2.8, so growth must be reported as unweighted.
        hackney, status = app.resolve_query({'borough': 'Hackney', 'compare': 'previous'})
        self.assertEqual(status, 200)
        h = hackney['comparison']
        self.assertEqual(h['scoreChange'], 0.0)
        self.assertNotEqual(h['previousComponents']['growth'], hackney['components']['growth'])
        self.assertEqual([u['factor'] for u in h['why']['unweighted']], ['growth'])
        self.assertIn('did not change the score', h['why']['unweighted'][0]['note'])

    def test_compare_absent_without_param(self):
        body, status = app.resolve_query({'borough': 'Wandsworth'})
        self.assertEqual(status, 200)
        self.assertNotIn('comparison', body)

    def test_compare_nyc_reports_zero_change(self):
        # NYC had no quarterly refresh between vintages: previous == current
        # and the comparison must honestly say nothing moved.
        body, status = app.resolve_query({'borough': 'Manhattan', 'city': 'nyc', 'compare': 'previous'})
        self.assertEqual(status, 200)
        self.assertEqual(body['comparison']['scoreChange'], 0.0)
        self.assertIn('previousAvgPriceUsd', body['comparison'])

    def test_include_filter_can_select_comparison(self):
        body, status = app.resolve_query(
            {'borough': 'Camden', 'compare': 'previous', 'include': 'score,comparison'}
        )
        self.assertEqual(status, 200)
        self.assertIn('comparison', body)
        self.assertIn('score', body)
        self.assertNotIn('components', body)

    def test_changes_endpoint_shape(self):
        resp = app.handle_changes({})
        self.assertEqual(resp['statusCode'], 200)
        body = json.loads(resp['body'])
        self.assertEqual(body['summary']['boroughs'], 33)
        self.assertEqual(body['currentVintage'], '2026-Q4')
        self.assertEqual(body['previousVintage'], '2026-Q3')
        changes = body['changes']
        self.assertEqual(len(changes), 33)
        deltas = [abs(c['scoreChange']) for c in changes]
        self.assertEqual(deltas, sorted(deltas, reverse=True))
        for key in ('borough', 'score', 'previousScore', 'scoreChange', 'priceChangePct', 'trendPct'):
            self.assertIn(key, changes[0])
        self.assertEqual(
            body['summary']['risers'] + body['summary']['fallers'],
            len([c for c in changes if c['scoreChange'] != 0]),
        )

    # --- v3.3: growth is weighted only for `investor`, so the growth-explanation
    # coverage below runs against that persona. /v1/changes is balanced-only, so
    # these call build_why directly rather than going through the endpoint.
    def _investor_why(self, borough):
        inv = app.PERSONAS['investor']
        prev_set = app.previous_dataset('london')
        cur = app.calc_score(borough, 'london', inv)
        prev = app.calc_score(borough, 'london', inv, boroughs_override=prev_set)
        return app.build_why(
            cur, prev, 'london', inv, borough,
            app.benchmarks(app.CITIES['london']['boroughs'], 'london'),
            app.benchmarks(prev_set, 'london'),
            app.growth_ranks(app.CITIES['london']['boroughs']),
            app.growth_ranks(prev_set),
        )

    def test_changes_routed_from_handler(self):
        resp = app.handler({'httpMethod': 'GET', 'path': '/v1/changes'}, None)
        self.assertEqual(resp['statusCode'], 200)
        self.assertIn('changes', json.loads(resp['body']))

    def test_attribution_contributions_reconcile_to_score_change(self):
        """The whole value of the attribution is that the parts add up.

        Contributions come from the published 1dp components, so they reconcile
        to within rounding rather than exactly — but the gap must stay small and
        must equal the roundingResidual the API reports, or the explanation is
        quietly wrong.
        """
        body = json.loads(app.handle_changes({})['body'])
        for c in body['changes']:
            total = round(sum(f['contribution'] for f in c['attribution']), 2)
            self.assertAlmostEqual(total, c['attributionSum'], places=2, msg=c['borough'])
            self.assertAlmostEqual(
                c['roundingResidual'], round(c['scoreChange'] - total, 2), places=2, msg=c['borough']
            )
            # Rounding of four 1dp components can only drift so far; anything
            # larger means a factor is missing from the decomposition.
            self.assertLess(abs(c['roundingResidual']), 0.2, msg=f"{c['borough']} residual too large")

    def test_attribution_only_cites_factors_that_moved(self):
        # Only price and trend move between quarterly vintages, so noise and
        # liveability must never appear as drivers.
        body = json.loads(app.handle_changes({})['body'])
        cited = {f['factor'] for c in body['changes'] for f in c['attribution']}
        self.assertTrue(cited.issubset({'afford', 'growth'}), cited)
        for c in body['changes']:
            for f in c['attribution']:
                self.assertNotEqual(f['change'], 0, f"{c['borough']} cites an unmoved factor")
                self.assertAlmostEqual(
                    f['contribution'], round((f['after'] - f['before']) * f['weight'], 2), places=2
                )

    def test_attribution_sorted_by_influence(self):
        body = json.loads(app.handle_changes({})['body'])
        for c in body['changes']:
            sizes = [abs(f['contribution']) for f in c['attribution']]
            self.assertEqual(sizes, sorted(sizes, reverse=True), msg=c['borough'])

    def test_explanation_names_the_direction_and_the_driver(self):
        # RE-AIMED Ealing -> Harrow at v3.9, 2026-08-26. Harrow's trend went
        # +0.4% -> -1.4%, crossing into negative, which is the property this
        # test needs: the 'steepest fall' disclosure only appears on the
        # falling-price branch, so a still-rising borough cannot exercise it.
        #
        # Ealing no longer qualifies, and the reason is the change itself
        # rather than any drift in the data. v3.9 cut the investor growth
        # weight 0.40 -> 0.34 (proportional redistribution to make room for
        # `env`), so Ealing's fall no longer survives rounding to 1dp - it now
        # reports "Score held". Measured the same day: 11 of 33 boroughs still
        # satisfy all four assertions below, so the subject was re-chosen from
        # that set rather than the assertions being softened to fit Ealing.
        #
        #
        # RE-AIMED Harrow -> Barking and Dagenham at the 2026-Q4 roll
        # (2026-12-16), whose previous vintage is September, not May. Harrow's
        # investor score now HOLDS at 5.0 (growth 3.9 -> 3.6 cancelled by the
        # rest). Barking has the property the test needs, as Harrow had in
        # August: its real trend crossed into negative (+1.4% -> -4.1%), growth
        # 6.4 -> 4.0, score 6.2 -> 5.4. Measured the same day, 20 of 33 London
        # boroughs satisfy the four assertions below; Barking moves most.
        #
        # Under the investor view - the only persona that weights growth since
        # v3.3 - the explanation must say the score fell, name growth, and
        # disclose the scoring model.
        barking = self._investor_why('Barking and Dagenham')
        self.assertIn('fell', barking['summary'])
        self.assertIn('Growth', barking['summary'])
        # The flat string must still disclose the model, not only the structured
        # form — a caller reading `explanation` alone should not lose it.
        # v3.4: the model is the 5.0 flat-market anchor plus the tail benchmark,
        # where v3.2 disclosed a floor at 0.
        self.assertIn('flat market', barking['summary'])
        self.assertIn('steepest fall', barking['summary'])
        # A borough whose price fell, so affordability improved even though the
        # overall score dropped. The explanation must not flatten every factor
        # into the same direction as the headline.
        # RE-AIMED Newham -> Brent at the 2026-Q4 roll (2026-12-16): against
        # September, Newham's affordability no longer moves at 1dp, so it has no
        # afford driver at all. Brent fell 567,223 -> 555,516, affordability
        # 1.4 -> 1.5, while its investor score fell 4.8 -> 4.6. Newham's history
        # below is kept as the record of the property under Q2.
        brent = self._investor_why('Brent')
        afford = next(d for d in brent['drivers'] if d['factor'] == 'afford')
        self.assertGreater(afford['change'], 0, 'affordability improved')
        # 9.5 -> 9.6 became 3.6 -> 3.8 at v5.0. Newham at GBP 403k was near the
        # cheap end of LONDON and is mid-table NATIONALLY, so the same borough
        # scores far lower against the country than against its own city. The
        # PROPERTY this test exists for is unchanged and is the assertion above:
        # its price fell, so affordability improved, while the headline score
        # dropped - the explanation must not flatten every factor into the
        # direction of the headline.
        # 3.6 -> 3.8 under June; 3.6 -> 4.0 under July (Newham 390,349, down
        # from 403,032 - its price fell again, so affordability rose further).
        # 3.6 -> 4.2 under August (2026-10-22): Newham fell again to 388,045
        # (+0.04 on its own) and the national p95 ceiling rose 716,131 ->
        # 732,271 (+0.09 on its own), both raising affordability.
        # 3.6 -> 3.9 under September (2026-11-18): Newham ROSE to 391,492 and
        # the national p95 ceiling FELL 732,271 -> 700,172 (the City of
        # London's average fell 8.7%), both lowering it against August. Its
        # price is still below Q2's, so it still rose against Q2: the property.
        # Brent under October (2026-12-16), against September: 1.4 -> 1.5.
        self.assertIn('1.4 → 1.5', afford['title'])
        self.assertTrue(any('price here fell' in st for st in afford['steps']), afford['steps'])

    def test_changes_publishes_weights_so_attribution_is_checkable(self):
        body = json.loads(app.handle_changes({})['body'])
        self.assertEqual(body['weights'], app.PERSONAS['balanced'])
        self.assertIn('attributionNote', body)

    def test_explanation_survives_json_round_trip(self):
        # The explanation is the first place a currency symbol enters a JSON
        # string field. json.dumps escapes it, so the wire format stays ASCII
        # and must decode back to the real character.
        raw = app.handle_changes({})['body']
        self.assertTrue(raw.isascii())
        decoded = json.loads(raw)
        with_symbol = [c for c in decoded['changes'] if '£' in c['explanation']]
        self.assertTrue(with_symbol, 'expected at least one explanation to quote a price')

    def test_market_context_explains_the_city_wide_move(self):
        """The most useful sentence about this vintage pair is not about one borough.

        Mean trend fell and the count of falling boroughs rose; without that
        framing, 25 of 33 dropping looks like a scoring fault.
        """
        body = json.loads(app.handle_changes({})['body'])
        m = body['marketContext']
        self.assertEqual(m['areas'], 33)
        # The June roll (2026-08-25) found the summary's tail asserting "the
        # market fell" unconditionally, one line after numbers disproving it,
        # and made it direction-aware. The JULY roll (2026-09-16) found that it
        # was aware of the wrong direction: it read what the SCORES did off
        # the sign of the mean TREND, and July is the first pair where the two
        # disagree - the mean trend fell (-3.35% -> -3.42%) while 14 of 33
        # balanced scores ROSE, because balanced weights growth at 0.00 and a
        # score moves between vintages on affordability alone. So this test no
        # longer pins a direction. It asserts the sentence AGREES WITH THE
        # TALLY published beside it, which is the property that was false.
        # The mean fell under July; under August (2026-10-22) it ROSE, -3.35%
        # -> -3.08%, because the roll eased London's deepest falls
        # (Westminster -20.7% -> -14.3%, Hammersmith and Fulham -9.0% -> -5.1%,
        # City of London -17.4% -> -14.6%), lifting the mean 0.34 points on
        # July's -3.42% and past Q2's. The July shape (trend down, scores up)
        # is held by the CONSTRUCTED
        # test_market_context_sentence_counts_scores_not_trend, not by live data.
        # Under September (2026-11-18) it FELL again, -3.08% -> -3.51%, below
        # Q2's -3.35%: the City of London (-14.6% -> -17.3%), Westminster
        # (-14.3% -> -18.5%) and Kensington and Chelsea (-13.8% -> -15.6%)
        # fell further.
        # Under October (2026-12-16) the previous vintage is September, not May
        # (the quarter key moved), and the mean fell again, -3.51% -> -3.74%.
        self.assertLess(m['meanTrendPct'], m['previousMeanTrendPct'])
        # 20 while the previous vintage was May; 22 since it is September.
        self.assertEqual(m['previousFallingAreas'], 22)
        # 21 under July; 22 under August (2026-10-22): Hounslow, Lewisham,
        # Southwark and Haringey turned negative, and Hillingdon, Merton and
        # Richmond upon Thames reached 0.0% or better. 22 under September;
        # 28 under October (2026-12-16).
        self.assertEqual(m['fallingAreas'], 28)
        # v5.2: the growth yardstick is the POOL's fastest real-terms riser,
        # and a London page may now name a borough outside London - qualified
        # with its city, so a reader can place it. Trafford, +6.3% real, July
        # 2026. Both vintages resolve to it because only London's slice moves
        # between them (previous_dataset is London-only) and no London borough
        # beats +6.3% in either.
        # Calderdale (West Yorkshire) under August (2026-10-22): Trafford eased
        # +6.3% -> +3.0% real and Calderdale rose +1.2% -> +4.4%. Both vintages
        # still resolve to it, since no London borough beats +4.4% in either
        # (Kingston upon Thames +1.5% now, Waltham Forest +0.1% in Q2).
        # Sunderland (Tyne and Wear) under September (2026-11-18): +4.7% real,
        # Calderdale having eased +4.4% -> +1.1%. Both vintages resolve to it;
        # London's best is Barking and Dagenham's +1.4%.
        # Hartlepool (Teesside) under October (2026-12-16): +5.1% real,
        # Sunderland having eased +4.7% -> +2.3%. Both vintages resolved to it,
        # and the "previous" Hartlepool was its OCTOBER figure standing in:
        # until 2026-12-18 no city outside London was held at the previous
        # vintage (audit I-1, 2026-09-25, made the summary say so).
        # Since 2026-12-18 every sterling city enters the previous pool at its
        # own September (pool_slices), so the previous yardstick is MEASURED:
        # Sunderland's September +4.7%, and the summary can say it changed.
        self.assertEqual(m['benchmarks']['strongestGrowthArea'], 'Hartlepool (Teesside)')
        self.assertEqual(m['previousBenchmarks']['strongestGrowthArea'], 'Sunderland (Tyne and Wear)')
        self.assertEqual(m['previousBenchmarks']['strongestGrowthTrendPct'], 4.7)
        self.assertFalse(m['previousBenchmarks']['strongestGrowthStandIn'])
        self.assertFalse(m['previousBenchmarks']['steepestFallStandIn'])
        self.assertFalse(m['benchmarks']['strongestGrowthStandIn'])
        self.assertIn(
            'changed from Sunderland (Tyne and Wear) (+4.7%) to Hartlepool (Teesside) (+5.1%)', m['summary']
        )
        self.assertNotIn('cannot say whether that yardstick moved', m['summary'])
        self.assertIn('sterling pool', m['summary'])
        s = body['summary']
        self.assertIn(f"{s['risers']} rose, {s['fallers']} fell", m['summary'])
        self.assertNotIn('Most scores fell', m['summary'])
        self.assertIn('national price band', m['summary'])

    def test_yardstick_sentence_only_claims_a_change_it_measured(self):
        # CONSTRUCTED cohorts, not live data: London must hold the pool's top
        # riser for the non-stand-in branches, and live data can stop giving
        # it that on the next roll (feedback-borrowed-edge-cases-expire).
        base = app.CITIES['london']['boroughs']
        a, b = sorted(base)[:2]

        def with_top(name, pct):
            out = {k: dict(v) for k, v in base.items()}
            out[name].update(trend=pct, trendReal=pct)
            return out

        same = app.market_context(with_top(a, 50.0), with_top(a, 50.0))
        self.assertFalse(same['previousBenchmarks']['strongestGrowthStandIn'])
        self.assertIn(f'{a} (+50.0%) in both vintages', same['summary'])
        self.assertNotIn('changed from', same['summary'])

        moved = app.market_context(with_top(b, 60.0), with_top(a, 50.0))
        self.assertIn(f'changed from {a} (+50.0%) to {b} (+60.0%)', moved['summary'])

    def test_a_yardstick_from_a_city_with_no_previous_figures_says_it_stands_in(self):
        # CONSTRUCTED: a plain dict is not a PreviousVintage, so pool_slices
        # keeps every other city at its CURRENT figures, which is what a pool
        # holding a city without a previous table does. A London cohort whose
        # best riser is below the pool's top puts the yardstick outside London
        # at a current figure: it must say it stands in, never "changed from".
        base = app.CITIES['london']['boroughs']
        flat = {k: {**v, 'trend': -30.0, 'trendReal': -30.0} for k, v in base.items()}
        m = app.market_context(flat, {k: dict(v) for k, v in flat.items()})
        self.assertTrue(m['previousBenchmarks']['strongestGrowthStandIn'])
        self.assertFalse(m['benchmarks']['strongestGrowthStandIn'])
        self.assertNotIn('changed from', m['summary'])
        self.assertIn('cannot say whether that yardstick moved', m['summary'])
        self.assertIn("no earlier vintage for that yardstick's city", m['summary'])
        self.assertNotIn('London only', m['summary'])

    def test_market_context_sentence_counts_scores_not_trend(self):
        # The July 2026 shape, constructed: the trend falls while most scores
        # rise. The sentence must say what the scores did.
        prev = app.previous_dataset('london')
        cur = app.CITIES['london']['boroughs']
        up = app.market_context(cur, prev, [0.1] * 20 + [0.0] * 10 + [-0.1] * 3)['summary']
        self.assertIn('20 rose, 3 fell and 10 did not move', up)
        down = app.market_context(cur, prev, [-0.1] * 25 + [0.0] * 8)['summary']
        self.assertIn('0 rose, 25 fell and 8 did not move', down)
        # No tally: the mechanism sentence stands alone and asserts no count.
        bare = app.market_context(cur, prev)['summary']
        self.assertNotIn(' rose, ', bare)
        self.assertIn('national price band', bare)

    def test_why_shows_its_workings_for_relative_factors(self):
        # Growth and affordability are scored relative to other boroughs, so the
        # sum must be shown or a large swing looks arbitrary.
        # RE-AIMED Newham -> Hackney at the 2026-Q4 roll (2026-12-16): against
        # September, Newham's affordability no longer moves at 1dp, so it has no
        # afford driver to show workings for. Hackney has both, in the falling
        # tail (-9.1% real against Westminster's -20.6%, growth 3.5 -> 2.8;
        # affordability 0.7 -> 0.8 on a price fall). Newham's notes below are its
        # record under Q2.
        hackney = self._investor_why('Hackney')
        growth = next(d for d in hackney['drivers'] if d['factor'] == 'growth')
        # Names the benchmark and reproduces the arithmetic. What is asserted is
        # that BOTH appear, not which tail Newham happens to sit in.
        #
        # It sat in the RISING tail until 2026-08-10 (+1.2% against Waltham
        # Forest's +5.0%, giving 6.2). Correcting London's trends to HM Land
        # Registry HPI 2026-05 put Newham at -1.4%, so it now scores against the
        # steepest FALL instead. The rising tail's own workings and its
        # was-the-benchmark prose are covered by
        # test_amplification_prose_when_a_rising_area_was_the_benchmark, which
        # stubs its cohort and so cannot be silently uncovered by a vintage roll
        # again.
        # Westminster since the 2026-Q3 roll (-25.4%); City of London held
        # the steepest fall under the May vintage.
        # City of London again under August (2026-10-22): -17.3% real against
        # Westminster's -17.0%, Westminster's nominal fall having eased -20.7%
        # -> -14.3%. Newham (-7.7% real) still sits in the falling tail.
        # Westminster again under September (2026-11-18): -21.3% real against
        # the City of London's -20.2%. Newham (-8.4% real) is still falling.
        self.assertIn('Westminster', growth['workings'])
        self.assertIn('steepest fall', growth['workings'])
        # = 4.9 under v5.0 (nominal -1.4% against -25.4%); v5.1 works in real
        # terms (-4.1% against -27.4%, = 4.4). DERIVED from the driver's own
        # 'after' figure so the next vintage or deflator does not pin it again.
        self.assertIn(f'= {growth["after"]}', growth['workings'])
        self.assertIn('real terms', ' '.join(growth['steps']))
        afford = next(d for d in hackney['drivers'] if d['factor'] == 'afford')
        # = 9.6 became = 3.8 at v5.0, and the FORMULA behind it changed too:
        # min-max over the city cohort became a log scale against the national
        # p5-p95 band.
        #
        # ASSERTED AS AN IDENTITY, NOT A STRING, because a string match is
        # exactly what failed to catch the v5.0 defect. The `workings` line kept
        # printing the OLD min-max arithmetic with the NEW value appended, so
        # the shown sum no longer reached its own stated answer - and a test
        # looking for '= 9.6' reports that as "the number changed", which reads
        # like a re-pin rather than a published falsehood. This checks the thing
        # that must be true of any formula: the sum ends in the score it claims.
        self.assertTrue(
            afford['workings'].endswith(f'= {afford["after"]}'),
            f'workings must end in the score they produce: {afford["workings"]!r} '
            f'against after={afford["after"]}',
        )
        self.assertIn('log(', afford['workings'])
        # The national band is what the score runs between, and the city's own
        # cheapest/dearest are still named as CONTEXT - the reader needs both,
        # and needs to know which one sets the number.
        steps = ' '.join(afford['steps'])
        self.assertIn('across the whole country', steps)
        self.assertIn('cheapest', steps)
        self.assertIn('dearest', steps)

    def test_why_states_units_and_meaning(self):
        """"Growth fell from 10.0 to 1.8" was read as a percentage.

        Every driver must say it is a score out of 10 and say what the factor
        actually measures.
        """
        body = json.loads(app.handle_changes({})['body'])
        for c in body['changes']:
            for d in c['why']['drivers']:
                self.assertIn('out of 10', d['title'], c['borough'])
                self.assertTrue(d['meaning'], f"{c['borough']}/{d['factor']} has no plain-English meaning")
                self.assertTrue(d['steps'], f"{c['borough']}/{d['factor']} has no steps")
                # The last step always states the effect on the headline score.
                self.assertIn('of the overall score', d['steps'][-1])

    def test_why_avoids_internal_jargon(self):
        # "vintage" is our word for a data snapshot; a reader has never seen it.
        body = json.loads(app.handle_changes({})['body'])
        for c in body['changes']:
            blob = json.dumps(c['why']).lower()
            self.assertNotIn('vintage', blob, c['borough'])

    def test_why_uses_rank_to_explain_the_drop(self):
        """Rank is the intuitive anchor the earlier wording talked around.

        The direction flips with the market: under the May vintage Barking had
        fallen 1st to 14th; the June roll took it 14th back to 1st. What is
        being tested is that rank anchors the explanation, whichever way it
        moved."""
        barking = self._investor_why('Barking and Dagenham')
        growth = next(d for d in barking['drivers'] if d['factor'] == 'growth')
        # 14 (May's rank) until the 2026-Q4 roll (2026-12-16); since then the
        # previous vintage is September, where Barking was 1st.
        self.assertEqual(growth['previousRank'], 1)
        # 1st under June and July; 2nd under August (2026-10-22), because
        # Kingston upon Thames rose +0.2% -> +1.5% real and passed Barking,
        # which eased +2.1% -> +1.4%. Barking still moved 14th -> 2nd and the
        # steps still name both ranks, which is the property, so the subject
        # stays and its rank is re-pinned. 1st again under September
        # (2026-11-18): Kingston fell +1.5% -> -1.7% real while Barking held +1.4%.
        # 9th under October (2026-12-16), against September's 1st: Barking fell
        # +1.4% -> -4.1% real. A DROP explained by rank, the docstring's case.
        self.assertEqual(growth['rank'], 9)
        self.assertEqual(growth['rankOf'], 33)
        steps = ' '.join(growth['steps'])
        self.assertIn('1st of 33 to 9th of 33', steps)

    def test_why_explains_amplification_when_area_was_the_benchmark(self):
        """The main reason a big move looks extreme: the area WAS the yardstick.

        The FALLING branch's version of the prose: the subject held the top
        score last vintage and is now falling in real terms while still rising
        in cash. This test read it off live data until v5.2 - Barking under the
        Q1 snapshot, Waltham Forest under Q2/Q3 - because London's previous
        fastest riser was always the yardstick. Under v5.2 the yardstick is the
        POOL's fastest riser, which in July 2026 is Trafford, and only London
        holds a previous vintage - so no live borough can reach this branch,
        and reading it off live data would have quietly stopped exercising it
        (memory: borrowed edge cases expire). CONSTRUCTED, like its rising
        sibling below: the subject is given a previous real trend that beats
        every real borough in the pool, and a current cash trend that is
        positive but negative after inflation.
        """
        subject = 'Waltham Forest'
        base = app.CITIES['london']['boroughs']

        def cohort(trends):
            out = {n: dict(bd) for n, bd in base.items()}
            for name, (cash, real) in trends.items():
                out[name]['trend'] = cash
                out[name]['trendReal'] = real
            return out

        # Previously the pool's fastest riser (Trafford is +6.3% real, July
        # 2026; 9.0 outruns any plausible borough). Now +1.5% in cash and
        # -1.6% after inflation.
        prev_set = cohort({subject: (12.0, 9.0)})
        cur_set = cohort({subject: (1.5, -1.6)})
        inv = app.PERSONAS['investor']
        cur = app.calc_score(subject, 'london', inv, boroughs_override=cur_set)
        prev = app.calc_score(subject, 'london', inv, boroughs_override=prev_set)
        why = app.build_why(
            cur, prev, 'london', inv, subject,
            app.benchmarks(cur_set, 'london'), app.benchmarks(prev_set, 'london'),
            app.growth_ranks(cur_set), app.growth_ranks(prev_set),
        )
        growth = next(d for d in why['drivers'] if d['factor'] == 'growth')
        steps = ' '.join(growth['steps'])
        # v3.4 replaced the pure "league table" model with a flat-market anchor;
        # the amplification explanation it wraps must survive that change.
        self.assertIn('flat market', steps)
        self.assertIn('Waltham Forest', steps)
        self.assertIn('held the top score of 10', steps)
        self.assertIn('could only ever move down', steps)
        self.assertIn('in real terms', steps)
        # Still rising in absolute terms - the relative slip must not read as
        # prices falling.
        self.assertIn('Still rising', steps)
        # v5.2: the yardstick sentence names the pool, not the city.
        self.assertIn('every borough Underflight covers', steps)

    def test_amplification_prose_when_a_rising_area_was_the_benchmark(self):
        """The rising tail's was-the-benchmark explanation, on a STUBBED cohort.

        The test above used to cover this path with real data, because Barking
        was the previous benchmark and was still rising. The 2026-08-10 HPI
        correction put Barking at -0.2%, so that path became unreachable from
        the live dataset - and would have been silently uncovered had the
        assertions simply been updated to match the new output.

        It is a real path: any vintage roll can produce an area that was the
        fastest riser and still is rising, and the prose it emits ("still
        rising", "it fell because others rose faster") exists precisely to stop
        a relative fall reading as an absolute one. Stubbing the trends pins the
        scenario to the branch rather than to whatever the market did.
        """
        subject = 'Newham'
        base = app.CITIES['london']['boroughs']

        def cohort(trends):
            out = {n: dict(bd) for n, bd in base.items()}
            for name, trend in trends.items():
                out[name]['trend'] = trend
                # v5.1: the copied records carry trendReal, which is what
                # growth is scored on; a stub that set `trend` alone changed
                # nothing the engine reads. Stubs are stated in real terms.
                out[name]['trendReal'] = trend
            return out

        # STUB VALUES MUST DOMINATE THE LIVE POOL. The rest of each borough's
        # data is real, so a stub of +4.0% stopped being the benchmark the
        # moment a real borough hit +4.3% (Barking, 2026-Q3 roll) and this
        # test failed for the wrong reason - and under v5.2 the pool is
        # NATIONAL, so a stub of 6.0 lost to Trafford's real +6.3% (July 2026)
        # the same way. 9.0 and 12.0 outrun any plausible real trend anywhere
        # in the sterling pool.
        # Previously: subject is the fastest riser in the pool.
        prev_set = cohort({subject: 9.0, 'Havering': 2.0})
        # Now: subject rises exactly as fast, but Havering rises faster. The
        # stub had the subject's OWN trend fall to 1.5 until 2026-12-26, so this
        # test required the API to blame other boroughs for a slowdown of the
        # subject's own (audit I-1: Kirklees, Sunderland and three more, live).
        cur_set = cohort({subject: 9.0, 'Havering': 12.0})

        inv = app.PERSONAS['investor']
        cur = app.calc_score(subject, 'london', inv, boroughs_override=cur_set)
        prev = app.calc_score(subject, 'london', inv, boroughs_override=prev_set)
        why = app.build_why(
            cur, prev, 'london', inv, subject,
            app.benchmarks(cur_set, 'london'), app.benchmarks(prev_set, 'london'),
            app.growth_ranks(cur_set), app.growth_ranks(prev_set),
        )
        growth = next(d for d in why['drivers'] if d['factor'] == 'growth')
        steps = ' '.join(growth['steps'])

        self.assertIn('flat market', steps)
        self.assertIn('took the full 10', steps)
        self.assertIn('only direction available was down', steps)
        self.assertIn('Havering', steps)
        # The point of the whole branch: the fall is RELATIVE, prices still rose.
        self.assertTrue(
            any('did not get worse in absolute terms' in cv for cv in why['caveats']),
            'a relative fall must not read as an absolute one',
        )

    def _stub_caveats(self, before, after, subject='Newham'):
        """The investor view's caveats for London with these real-terms trends standing in, before and after."""
        base = app.CITIES['london']['boroughs']

        def cohort(trends):
            out = {n: dict(bd) for n, bd in base.items()}
            for name, trend in trends.items():
                out[name].update(trend=trend, trendReal=trend)
            return out

        prev_set, cur_set, inv = cohort(before), cohort(after), app.PERSONAS['investor']
        cur = app.calc_score(subject, 'london', inv, boroughs_override=cur_set)
        prev = app.calc_score(subject, 'london', inv, boroughs_override=prev_set)
        why = app.build_why(
            cur, prev, 'london', inv, subject, app.benchmarks(cur_set, 'london'),
            app.benchmarks(prev_set, 'london'), app.growth_ranks(cur_set), app.growth_ranks(prev_set),
        )
        self.assertIn('growth', [d['factor'] for d in why['drivers']], 'the stub moved no growth score')
        return ' '.join(why['caveats'])

    def test_a_growth_fall_names_the_cause_that_moved(self):
        """Audit I-1, 2026-12-26: six councils were told others sped up when they had slowed themselves (or not
        fallen at all). Each cause alone, both together, and neither. 9.0 and 12.0 outrun the live pool."""
        # Its own growth slowed; the fastest riser did not move.
        own = self._stub_caveats({'Newham': 6.0, 'Havering': 12.0}, {'Newham': 3.0, 'Havering': 12.0})
        self.assertIn('growth here slowed', own)
        self.assertNotIn('fastest riser', own)
        self.assertNotIn('did not get worse', own)
        # The fastest riser sped up; its own growth did not slow.
        pool = self._stub_caveats({'Newham': 6.0, 'Havering': 9.0}, {'Newham': 6.0, 'Havering': 12.0})
        self.assertIn('did not get worse in absolute terms', pool)
        self.assertIn('fastest riser it is measured against is now faster (+12.0% a year, after +9.0%)', pool)
        self.assertNotIn('slowed', pool)
        # Both.
        both = self._stub_caveats({'Newham': 6.0, 'Havering': 9.0}, {'Newham': 3.0, 'Havering': 12.0})
        self.assertIn('for two reasons: growth here slowed in real terms, and the fastest riser', both)
        self.assertNotIn('did not get worse', both)
        # Wirral: DOWN the city's table while its growth score ROSE. Nothing fell, so nothing is explained.
        rose = self._stub_caveats({'Newham': 4.0, 'Havering': 2.0, 'Brent': 12.0},
                                  {'Newham': 5.0, 'Havering': 6.0, 'Brent': 12.0})
        self.assertNotIn('fell', rose)

    def test_moving_up_the_table_never_says_others_fell(self):
        # Manchester passed Oldham, whose prices were still rising (+2.7% to +0.6%), and read "other boroughs fell further".
        up = self._stub_caveats({'Newham': 6.0, 'Havering': 8.0, 'Brent': 12.0},
                                {'Newham': 5.0, 'Havering': 4.0, 'Brent': 12.0})
        self.assertIn('moved UP the growth table', up)
        self.assertNotIn('fell further', up)
        self.assertIn('did worse still', up)

    def test_every_councils_growth_reason_matches_its_own_figures(self):
        """Over every sterling council and every profile, as the API answers it: a sentence about a growth fall is there
        exactly when the growth score fell while prices still rise, and names exactly the causes the records show."""
        asked = 0
        for city, cfg in app.CITIES.items():
            if app.pool_of(city) != app.pool_of('london'):
                continue
            before_set = app.previous_dataset(city)
            top_before = app.benchmarks(before_set, city, previous=True)['strongestGrowthTrendPct']
            top_now = app.benchmarks(cfg['boroughs'], city)['strongestGrowthTrendPct']
            for name, bd in cfg['boroughs'].items():
                now, was = bd['trendReal'], before_set[name]['trendReal']
                for persona in app.PERSONAS:
                    body, status = app.resolve_query(
                        {'borough': name, 'city': city, 'persona': persona, 'compare': 'previous'})
                    self.assertEqual(status, 200, (city, name))
                    why = body['comparison']['why']
                    growth = next((d for d in why['drivers'] if d['factor'] == 'growth'), None)
                    said = [cv for cv in why['caveats'] if 'growth score fell' in cv]
                    due = bool(growth) and growth['after'] < growth['before'] and now > 0
                    self.assertEqual(len(said), int(due), (city, name, persona))
                    self.assertNotIn('It fell because', why['summary'], (city, name, persona))
                    if due:
                        # "in real terms" with it: Trafford's cash pace held while inflation rose, and a step above
                        # the sentence says "Rising at the same pace".
                        self.assertEqual('growth here slowed in real terms' in said[0], now < was, (city, name, said[0]))
                        self.assertEqual('fastest riser' in said[0], top_now > top_before, (city, name, said[0]))
                    asked += 1
        self.assertGreater(asked, 700, 'the loop asked about too few councils to hold anything')

    BAND_MOVED = 'because the national band it is measured against moved too'

    def test_an_affordability_score_that_moves_against_the_price_says_why(self):
        """Audit M-5, 2026-12-26: Merton's average price fell and its affordability score fell with it, and the only
        reason on show was the price. The score rises as a price falls, so the band is the only thing left to move it.
        Constructed, both ways round, so that a quarter with no such council still reaches the sentence."""
        london = app.CITIES['london']['boroughs']
        bal = app.PERSONAS['balanced']
        now = app.calc_score('Merton', 'london', bal, boroughs_override=london)
        price, afford = now['context']['avgPriceGbp'], now['components']['afford']

        def steps(price_before, afford_before):
            before = {**now, 'score': round(now['score'] + 0.1, 1),
                      'context': {**now['context'], 'avgPriceGbp': price_before},
                      'components': {**now['components'], 'afford': afford_before}}
            why = app.build_why(now, before, 'london', bal, 'Merton')
            return ' '.join(next(d for d in why['drivers'] if d['factor'] == 'afford')['steps'])

        up, down = round(afford + 0.3, 1), round(afford - 0.3, 1)
        self.assertIn(f'The affordability score fell even so, {self.BAND_MOVED}', steps(price + 9000, up))
        self.assertIn(f'The affordability score rose even so, {self.BAND_MOVED}', steps(price - 9000, down))
        # The price alone explains these two, so nothing is added.
        self.assertNotIn(self.BAND_MOVED, steps(price + 9000, down))
        self.assertNotIn(self.BAND_MOVED, steps(price - 9000, up))
        # A move too small to show keeps its own direction: £100 up read "fell 0.0%", then "rose even so" (code review).
        for before, afford_before, word in ((price - 100, down, 'rose'), (price + 100, up, 'fell')):
            said = steps(before, afford_before)
            self.assertIn(f'The average price here {word} by less than 0.1%', said)
            self.assertNotIn(' 0.0%', said)
            self.assertIn(f'The affordability score {word} even so, {self.BAND_MOVED}', said)

    def test_every_council_whose_affordability_moved_against_its_price_is_told_why(self):
        """Over every sterling council, as the API answers it, with the two bands worked out here from the tables."""
        def band(sets):
            prices = [bd['avgPrice'] for table in sets for bd in table.values()]
            return app._percentile(prices, 0.05), app._percentile(prices, 0.95)

        cities = [c for c in app.CITIES if app.pool_of(c) == app.pool_of('london')]
        now = band(app.CITIES[c]['boroughs'] for c in cities)
        was = band(app.previous_dataset(c) for c in cities)
        pounds = [f'£{round(v / 1000):,}k' for v in (*now, *was)]
        moved = 0
        for city in cities:
            before_set = app.previous_dataset(city)
            for name, bd in app.CITIES[city]['boroughs'].items():
                body, _ = app.resolve_query({'borough': name, 'city': city, 'compare': 'previous'})
                afford = next((d for d in body['comparison']['why']['drivers'] if d['factor'] == 'afford'), None)
                if afford is None:
                    continue
                moved += 1
                price_change = bd['avgPrice'] - before_set[name]['avgPrice']
                against = price_change * (afford['after'] - afford['before']) > 0
                said = [s for s in afford['steps'] if self.BAND_MOVED in s]
                self.assertEqual(len(said), int(against), (city, name, afford['steps']))
                if said:
                    self.assertIn('it now runs from {} to {}, and ran from {} to {}'.format(*pounds), said[0])
        self.assertGreater(moved, 20, 'too few affordability scores moved for this to hold anything')

    def test_why_names_the_borough_not_a_placeholder(self):
        # A previous version patched only the flattened summary, leaving the
        # structured drivers the page renders saying "This area".
        body = json.loads(app.handle_changes({})['body'])
        for c in body['changes']:
            self.assertNotIn('This area', json.dumps(c['why']), c['borough'])

    def test_growth_separates_mild_falls_from_severe_ones(self):
        """v3.4 regression guard, replacing test_why_flags_the_growth_floor_as_a_caveat.

        That test asserted the *defect*: under v3.2 every falling borough scored
        0, so the API had to publish a caveat admitting the factor "cannot tell a
        slight dip apart from a steep fall". 14 of 33 London boroughs shared one
        value and the component carried no signal for 42% of the map.

        The dual anchor scales the falling tail across 5-0 against the steepest
        faller, so the depth of a fall must now survive into the score. If this
        ever collapses back onto a shared floor, that is the v3.2 bug returning.
        """
        inv = app.PERSONAS['investor']

        def growth_of(borough):
            return app.calc_score(borough, 'london', inv)['components']['growth']

        # July 2026: +0.8%, -14.1% and -20.7% NOMINAL - which is -2.2%,
        # -16.7% and -23.1% REAL under CPIH 3.1, and the score reads the real
        # figure (v5.1). Ealing is the case to notice: its nominal trend turned
        # positive at the July roll and it still sits below the 5.0 anchor,
        # because 0.8% nominal is a real-terms fall. Strictly ordered by depth
        # of fall; Westminster has been the steepest faller since June.
        #
        # RE-AIMED Westminster -> City of London at the August roll
        # (2026-10-22). The severe subject must BE the steepest faller, or the
        # floor assertion below tests nothing, and Westminster no longer is:
        # its fall eased -20.7% -> -14.3% nominal (-17.0% real) and it scores
        # 0.1, while City of London's -14.6% nominal (-17.3% real) is now the
        # pool's steepest and scores 0.0. Ealing (+1.8% nominal, -1.5% real,
        # 4.6) and K&C (-13.8% nominal, -16.6% real, 0.2) still qualify, so
        # only the severe subject moved; the assertions are unchanged.
        #
        # RE-AIMED City of London -> Westminster at the September roll
        # (2026-11-18): Westminster's -18.5% nominal (-21.3% real) is the pool's
        # steepest again and scores 0.0; the City of London's -17.3% (-20.2%
        # real) scores 0.3. Ealing (+1.3% nominal, -2.2% real, 4.5) and K&C
        # (-15.6% nominal, -18.5% real, 0.7) still qualify.
        ealing, kc, steepest = (
            growth_of('Ealing'), growth_of('Kensington and Chelsea'), growth_of('Westminster')
        )
        self.assertLess(steepest, kc)
        self.assertLess(kc, ealing)
        # All are falling, so all sit below the 5.0 flat-market anchor.
        self.assertLess(ealing, 5.0)
        # Only the steepest faller in the cohort may sit on the floor.
        self.assertEqual(steepest, 0.0)

        # The workings must name the benchmark the tail is scaled against rather
        # than assert a floor that no longer exists.
        kc_why = self._investor_why('Kensington and Chelsea')
        growth = next(d for d in kc_why['drivers'] if d['factor'] == 'growth')
        self.assertIn('steepest fall', growth['workings'])
        self.assertNotIn('floored at 0', growth['workings'])

        # Retained from the test this replaces: K&C's RANK improved (33rd -> 30th)
        # while its own prices got worse, because others fell further. Left
        # unexplained that looks like a bug. Ranks come from the raw trend order,
        # so v3.4 does not move them.
        # (33, 30) until the 2026-08-10 HPI correction; (33, 29) under the May
        # vintage; (29, 31) at the June roll; (29, 30) at the July roll. K&C's
        # fall DEEPENED against the cohort in June and it slid down the table;
        # July eased it one place. The moved-UP caveat rightly does not fire
        # while it sits below its Q2 rank. The assertions ABOVE are the
        # invariant this test exists for - that mild and severe falls separate
        # at all - and they are unchanged.
        # (29, 31) again at the August roll (2026-10-22): K&C barely moved
        # (-16.7% -> -16.6% real) while Tower Hamlets eased -17.0% -> -16.1%
        # and passed it.
        # (31, 32) at the 2026-Q4 roll (2026-12-16), whose previous vintage is
        # September, where K&C was already 31st; it slid one more place.
        self.assertEqual((growth['previousRank'], growth['rank']), (31, 32))

        # And no borough may still publish the retired limitation as a caveat.
        body = json.loads(app.handle_changes({})['body'])
        for c in body['changes']:
            for caveat in c['why']['caveats']:
                self.assertNotIn('cannot tell a slight dip', caveat, c['borough'])

    def test_why_summary_matches_flat_explanation(self):
        body = json.loads(app.handle_changes({})['body'])
        for c in body['changes']:
            self.assertEqual(c['explanation'], c['why']['summary'], c['borough'])

    def test_compare_previous_includes_attribution(self):
        body, status = app.resolve_query({'borough': 'Ealing', 'compare': 'previous'})
        self.assertEqual(status, 200)
        comp = body['comparison']
        self.assertIn('attribution', comp)
        self.assertIn('explanation', comp)
        total = round(sum(f['contribution'] for f in comp['attribution']), 2)
        self.assertLess(abs(comp['scoreChange'] - total), 0.2)

    # A SUBJECT THAT ACTUALLY MOVED. The first version of these two tests used
    # Ealing and PASSED against the pre-fix code, which is how they were caught
    # being checks that could not fail. Ealing's investor scoreChange is -0.1
    # and its pre-fix attribution was EMPTY (balanced weights growth at 0.00, so
    # the factor is skipped as zero-weight): the sum test compared 0 against
    # -0.1, inside its own 0.2 tolerance, and the weights test looped over an
    # empty list. Both examined nothing and reported agreement.
    #
    # Lewisham moves -1.0 across TWO factors, so the arithmetic has something to
    # disagree about, and the floor below refuses a vacuous pass outright.
    ATTRIBUTION_SUBJECT = 'Lewisham'

    def _comparison(self, persona):
        body, status = app.resolve_query({
            'borough': self.ATTRIBUTION_SUBJECT, 'compare': 'previous', 'persona': persona,
        })
        self.assertEqual(status, 200)
        return body['comparison']

    def test_attribution_reconciles_under_every_persona(self):
        """The parts must add up to the whole for the persona the CALLER asked for.

        `test_compare_previous_includes_attribution` has asserted this identity
        since it was written and could never have caught audit I26/F8, because
        it exercises the DEFAULT persona - which is balanced, the very value
        that was hardcoded. A passing test read as evidence the explanation
        matched the score.

        `scoreChange` came from two calc_score runs under the caller's weights
        while the explanation was built under `PERSONAS['balanced']`. Growth
        carries 0.00 for every persona but investor, so an investor's biggest
        driver was dropped from its own explanation as a zero-weight factor.
        """
        checked = 0
        for persona in sorted(app.PERSONAS):
            with self.subTest(persona=persona):
                comp = self._comparison(persona)
                total = round(sum(f['contribution'] for f in comp['attribution']), 2)
                self.assertLess(
                    abs(comp['scoreChange'] - total), 0.2,
                    f'{persona}: attribution sums to {total} against a '
                    f"scoreChange of {comp['scoreChange']}")
                checked += len(comp['attribution'])
        # NO VACUOUS PASS. An empty attribution sums to zero and agrees with a
        # zero change, so without this the whole loop can succeed having
        # explained nothing - which is exactly how the first draft of this test
        # passed against the defect it was written for.
        self.assertGreater(
            checked, 0,
            f'no persona produced a single attribution factor for '
            f'{self.ATTRIBUTION_SUBJECT} - this test examined nothing. Pick a '
            'subject that moved between vintages; do not relax the assertion.')

    def test_attribution_uses_the_requested_personas_weights(self):
        """Stronger than the sum: the weight each factor was multiplied by.

        Two personas can reconcile to similar totals by coincidence, and a
        dropped factor reconciles to nothing at all. This asserts the value
        that was actually wrong.
        """
        investor = self._comparison('investor')
        # Investor is the discriminating case BY CONSTRUCTION: it is the only
        # persona with a non-zero growth weight, so under the balanced weights
        # this used to use, growth is skipped entirely.
        self.assertTrue(
            any(f['factor'] == 'growth' for f in investor['attribution']),
            'investor explained a score change without growth, which only '
            'happens when the explanation is built under another persona - '
            'growth is 0.00 for every persona but this one')
        for persona in sorted(app.PERSONAS):
            with self.subTest(persona=persona):
                expected = app.PERSONAS[persona]
                for factor in self._comparison(persona)['attribution']:
                    self.assertEqual(
                        factor['weight'], expected[factor['factor']],
                        f"{persona}: {factor['factor']} explained at weight "
                        f"{factor['weight']}, but this persona weights it "
                        f"{expected[factor['factor']]}")

class PreviousVintageEveryCityTests(unittest.TestCase):
    """Every sterling city holds the previous quarter (2026-12-18).

    Until then only London did, so ?compare=previous declined for the other
    twelve UK cities, and London's own previous score was anchored on a pool of
    London's September beside every other city's CURRENT prices: its previous
    growth yardstick was Hartlepool's October +5.1% (a stand-in) where
    September's was Sunderland's +4.7%, and its previous band's p5 was
    October's. The fix is the one national_price_bounds' docstring asked for:
    a previous-vintage price for every city.
    """

    STERLING = [c for c, cfg in app.CITIES.items() if cfg['currency'] == 'GBP']

    def test_every_sterling_city_holds_a_table_for_exactly_its_boroughs(self):
        self.assertEqual(len(self.STERLING), 13)
        self.assertEqual(set(app.PREVIOUS_PRICE_TREND), set(self.STERLING))
        for city in self.STERLING:
            with self.subTest(city=city):
                self.assertTrue(app.CITIES[city].get('hasHistory'))
                table = app.PREVIOUS_PRICE_TREND[city]
                self.assertEqual(set(table), set(app.CITIES[city]['boroughs']))
                for name, row in table.items():
                    self.assertEqual(set(row), {'avgPrice', 'trend'}, name)
        # A table that merely copied today's figures would compare a quarter
        # with itself. October moved 87 of 97 prices, so most must differ.
        rows = [(c, n) for c in self.STERLING for n in app.PREVIOUS_PRICE_TREND[c]]
        differ = sum(
            app.PREVIOUS_PRICE_TREND[c][n]['avgPrice'] != app.CITIES[c]['boroughs'][n]['avgPrice'] for c, n in rows
        )
        self.assertGreater(differ, len(rows) // 2, f'only {differ} of {len(rows)} previous prices differ from today')

    def test_a_sterling_city_declaring_history_without_a_table_is_loud_not_a_zero(self):
        # NYC's "no table" means an honest zero (no quarterly refresh). A
        # sterling city is refreshed every month, so the same fall-through would
        # publish a measured zero nobody measured.
        held = app.PREVIOUS_PRICE_TREND.pop('bristol')
        try:
            with self.assertRaises(KeyError):
                app.previous_dataset('bristol')
        finally:
            app.PREVIOUS_PRICE_TREND['bristol'] = held
        self.assertIsInstance(app.previous_dataset('nyc'), app.PreviousVintage)
        self.assertEqual(app.previous_dataset('nyc'), app.CITIES['nyc']['boroughs'])

    def test_the_previous_pool_is_every_city_at_its_previous_figures(self):
        prices = [row['avgPrice'] for table in app.PREVIOUS_PRICE_TREND.values() for row in table.values()]
        want_band = (app._percentile(prices, 0.05), app._percentile(prices, 0.95))
        reals = [bd['trendReal'] for c in self.STERLING for bd in app.previous_dataset(c).values()]
        want_trend = (max(reals), min(reals))
        now = app.CITIES['london']['boroughs']
        self.assertNotEqual(want_band, app.national_price_bounds('london', now, 'GBP'),
                            'the test needs a roll that moved the band to mean anything')
        self.assertNotEqual(want_trend, app.national_trend_bounds('london', now, 'GBP'))
        for city in self.STERLING:
            with self.subTest(city=city):
                prev = app.previous_dataset(city)
                self.assertIsInstance(prev, app.PreviousVintage)
                self.assertEqual(app.national_price_bounds(city, prev, 'GBP'), want_band)
                self.assertEqual(app.national_trend_bounds(city, prev, 'GBP'), want_trend)
                slices = list(app.pool_slices(city, prev, 'GBP'))
                self.assertEqual({other for other, _, _ in slices}, set(self.STERLING))
                self.assertTrue(all(held for _, _, held in slices))
                bm = app.benchmarks(prev, city, previous=True)
                self.assertFalse(bm['strongestGrowthStandIn'])
                self.assertFalse(bm['steepestFallStandIn'])

    def test_a_boroughs_first_record_is_its_own_citys(self):
        # PREVIOUS_PRICE_TREND keys on every sterling borough's name. A writer
        # that searched the whole file for "'<name>': {" once rewrote 81 lines of
        # the previous table (build_borough_bands.py; every writer is scoped to
        # its city's dict since). Placed below the last *_BOROUGHS dict, a first
        # match still lands on the right dict if one ever is not.
        path = os.path.join(os.path.dirname(app.__file__), 'app.py')
        with open(path, encoding='utf-8') as fh:
            text = fh.read()
        for city in app.PREVIOUS_PRICE_TREND:
            lo = text.index(f'{city.upper()}_BOROUGHS = {{')
            hi = text.index('\n}\n', lo)
            for name in app.CITIES[city]['boroughs']:
                with self.subTest(city=city, borough=name):
                    self.assertTrue(lo < text.find(f'{name!r}: {{') < hi)

    def test_a_constructed_cohort_keeps_the_other_cities_current(self):
        # A plain dict is a test's cohort, not a vintage: only its own slice
        # stands in, as every constructed test in TrendsFeatureTests expects.
        cohort = {k: dict(v) for k, v in app.CITIES['london']['boroughs'].items()}
        for other, source, held in app.pool_slices('london', cohort, 'GBP'):
            self.assertFalse(held, other)
            self.assertIs(source, cohort if other == 'london' else app.CITIES[other]['boroughs'])

    def test_every_sterling_city_compares_against_its_own_previous_quarter(self):
        moved = 0
        for city in self.STERLING:
            for borough in sorted(app.CITIES[city]['boroughs']):
                with self.subTest(city=city, borough=borough):
                    body, status = app.resolve_query(
                        {'borough': borough, 'city': city, 'compare': 'previous', 'persona': 'investor'}
                    )
                    self.assertEqual(status, 200, body)
                    self.assertNotIn('comparisonUnavailable', body)
                    comp = body['comparison']
                    self.assertEqual(comp['previousVintage'], app.PREVIOUS_VINTAGE)
                    row = app.PREVIOUS_PRICE_TREND[city][borough]
                    self.assertEqual(comp['previousAvgPriceGbp'], row['avgPrice'])
                    self.assertEqual(comp['previousTrendPct'], row['trend'])
                    moved += comp['scoreChange'] != 0
        # investor weights growth, so a real quarter moves many of them; a
        # comparison that silently used today's figures would move none.
        self.assertGreater(moved, 20)

    def test_every_citys_explanation_names_its_own_city(self):
        # build_why() was reached only by London (and New York's zero) until
        # every UK city could compare; it said "every London borough" and "the
        # rest of London" to Trafford (code review 2026-12-18). The rank is
        # within the borough's own city; the affordability band is national.
        def strings(node):
            if isinstance(node, str):
                yield node
            elif isinstance(node, dict):
                for v in node.values():
                    yield from strings(v)
            elif isinstance(node, list):
                for v in node:
                    yield from strings(v)

        ranked, unchanged, paces = set(), 0, set()
        for city in self.STERLING:
            name = app.CITIES[city]['name']
            for borough in sorted(app.CITIES[city]['boroughs']):
                with self.subTest(city=city, borough=borough):
                    body, _ = app.resolve_query(
                        {'borough': borough, 'city': city, 'compare': 'previous', 'persona': 'investor'}
                    )
                    comp = body['comparison']
                    text = ' '.join(strings({'e': comp['explanation'], 'w': comp['why']}))
                    self.assertNotIn('rest of London', text)
                    if city != 'london':
                        # A national yardstick is labelled with ITS city,
                        # "Westminster (London)": that is right, so set aside.
                        self.assertNotIn('London', text.replace('(London)', ''))
                    # The pace sentence says which way the trend moved.
                    pace = re.search(r'rising ([+-][\d.]+)% a year; now they are rising ([+-][\d.]+)% a year\. '
                                     r'(Still rising, but more slowly|Rising faster than before|Rising at the same pace)',
                                     text)
                    if pace:
                        was, now, said = float(pace[1]), float(pace[2]), pace[3]
                        want = ('Still rising, but more slowly' if now < was
                                else 'Rising faster than before' if now > was else 'Rising at the same pace')
                        self.assertEqual(said, want, (was, now))
                        paces.add(said)
                    self.assertNotIn('far more slowly', text)
                    if 'Ranked against' in text:
                        self.assertIn(f'Ranked against every borough in {name} for price growth', text)
                        ranked.add(city)
                    if 'did not change' in text:
                        self.assertIn('What moved was the national band it is measured against', text)
                        unchanged += 1
        # Each branch REACHED, or the checks above pass on nothing.
        self.assertGreater(len(ranked - {'london'}), 5, ranked)
        self.assertGreater(unchanged, 0)
        self.assertLessEqual({'Still rising, but more slowly', 'Rising faster than before'}, paces)


class NormaliseBoroughTests(unittest.TestCase):
    def test_canonical_london(self):
        self.assertEqual(app.normalise_borough('Wandsworth', 'london'), 'Wandsworth')

    def test_alias_barking(self):
        self.assertEqual(app.normalise_borough('Barking', 'london'), 'Barking and Dagenham')

    def test_alias_city_of_london(self):
        self.assertEqual(app.normalise_borough('City of London Corporation', 'london'), 'City of London')

    def test_unknown_returns_none(self):
        self.assertIsNone(app.normalise_borough('Atlantis', 'london'))

    def test_canonical_nyc(self):
        self.assertEqual(app.normalise_borough('Manhattan', 'nyc'), 'Manhattan')

    def test_nyc_unknown_returns_none(self):
        self.assertIsNone(app.normalise_borough('Hackney', 'nyc'))


class NycZipDetectionTests(unittest.TestCase):
    """The US_ZIP_PATTERN regex must accept 5-digit and ZIP+4 formats only."""

    def test_five_digit_matches(self):
        self.assertIsNotNone(app.US_ZIP_PATTERN.match('10001'))
        self.assertIsNotNone(app.US_ZIP_PATTERN.match('11201'))

    def test_zip_plus_four_matches(self):
        self.assertIsNotNone(app.US_ZIP_PATTERN.match('10001-1234'))

    def test_uk_postcode_does_not_match(self):
        self.assertIsNone(app.US_ZIP_PATTERN.match('SW11 1AA'))
        self.assertIsNone(app.US_ZIP_PATTERN.match('SW111AA'))
        self.assertIsNone(app.US_ZIP_PATTERN.match('N1 7SX'))

    def test_nyc_zip_lookup_population(self):
        # Sanity check: ~180 ZIPs across 5 boroughs (residential + general use,
        # excluding PO Box / single-building ZIPs)
        self.assertGreaterEqual(len(app.NYC_ZIP_TO_BOROUGH), 180)
        self.assertEqual(set(app.NYC_ZIP_TO_BOROUGH.values()), set(app.NYC_BOROUGHS.keys()))

    def test_known_zip_to_borough(self):
        self.assertEqual(app.NYC_ZIP_TO_BOROUGH.get('10001'), 'Manhattan')
        self.assertEqual(app.NYC_ZIP_TO_BOROUGH.get('11201'), 'Brooklyn')
        self.assertEqual(app.NYC_ZIP_TO_BOROUGH.get('11375'), 'Queens')
        self.assertEqual(app.NYC_ZIP_TO_BOROUGH.get('10451'), 'Bronx')
        self.assertEqual(app.NYC_ZIP_TO_BOROUGH.get('10301'), 'Staten Island')

    def test_non_nyc_zip_not_in_lookup(self):
        self.assertIsNone(app.NYC_ZIP_TO_BOROUGH.get('90210')) # Beverly Hills
        self.assertIsNone(app.NYC_ZIP_TO_BOROUGH.get('60601')) # Chicago


class CalcScoreTests(unittest.TestCase):
    """End-to-end score computation for a known borough.

    Anchored to the worked example in METHODOLOGY.md §6 (SW11 1AA / Wandsworth):
    quiet=5.0, afford=6.6, growth=3.6, live=8.7 → balanced score 6.1.
    """

    def test_wandsworth_balanced(self):
        # Pinned to the 2026-Q2 (May 2026 UK HPI) snapshot + methodology v3.4.
        # v3.3 dropped growth from the balanced persona, so the component is
        # computed and published but carries no weight here — which is why the
        # headline rose from the v3.2 value of 5.3.
        #
        # The growth COMPONENT moved 0.0 -> 4.3 in v3.4 (dual-anchor: Wandsworth
        # is falling, but only mildly, so it now sits just below the 5.0
        # flat-market anchor instead of collapsing onto the floor). v3.3's zero
        # weighting means a growth-formula change cannot move the balanced score,
        # which is what this fixture exists to guard.
        #
        # 6.7 -> 6.4 and live 8.7 -> 7.9 when schools moved from the editorial
        # Ofsted band to DfE Progress 8. Wandsworth was banded 'excellent'
        # (SCHOOL_SCORE 9) but measures P8 +0.33 against a London median of
        # +0.30 -- a shade above average, not exceptional. The drop is the
        # correction the metric change exists to make, not a regression.
        # 6.4 -> 6.5 and live 7.9 -> 8.3 in v3.6/v3.7, when transport and
        # healthcare stopped being curated and became derived. Wandsworth is
        # 83.0% within 800 m of a rail/metro/tram node and over three-quarters
        # within 500 m of a GP, so both land on the top band where the curated
        # table had transport at `good`. The headline barely moves because
        # liveability is 31% of the balanced persona and the two inputs are
        # 0.25 and 0.10 of that.
        # 6.5 -> 6.2 at v3.9, when air quality and flood became the `env`
        # component. Wandsworth scores env 4.7, one of the lowest in the
        # country: its air is 2.42x the WHO 2021 guideline. At 0.14 that is a
        # -0.3 headline move, and it is the correction the component exists to
        # make - a dense inner-London borough beside the A3 was previously
        # scored as though its air were not a fact about living there.
        #
        # The other four components are UNCHANGED at v3.9. That is the
        # invariant worth watching in this fixture: `env` entering must move
        # the total and nothing else, because the reweighting is proportional
        # and the inputs to quiet/afford/growth/live did not change.
        # 6.2 -> 6.3 on the 2023/24 Progress 8 roll. Wandsworth moves +0.33 ->
        # +0.49, which lifts schools 6.65 -> 7.45 and `live` 8.3 -> 8.6; at 35%
        # of the balanced persona that is the +0.1 headline. Currency, not a
        # re-basing - 72 of 79 boroughs moved and none by more than 0.20.
        # 6.3 -> 6.2 on 2026-09-01, when the bands stopped being weighted
        # by TERMINATED postcodes (audit F38) and the road-noise share
        # stopped dropping DEFRA's surveyed-but-quiet 0 dB readings from
        # its own denominator (audit I3). Wandsworth moves on both, and in
        # both directions:
        #   transportWithin800mPct  83.0 -> 74.8  (`excellent` -> `good`)
        #   floodMediumOrHighPct    7.04 -> 2.14
        #   roadNoiseAboveWhoPct    55.3 -> 58.7  (coverage 99.5 -> 100.0)
        # so `live` falls 8.6 -> 7.8 and `env` rises 4.7 -> 5.6. The
        # transport and flood direction is the interesting half and it is
        # not noise: terminated postcodes cluster in redeveloped inner-urban
        # land, which is both nearer the stations and nearer the Thames than
        # the live stock, so dropping them lowers transport and lowers flood.
        # 6.2 -> 4.6 at METHODOLOGY v5.0 (2026-09-09), entirely from
        # affordability: 6.5 -> 0.4. Nothing about Wandsworth changed. The
        # anchor did - affordability is scored against the 5th-95th percentile
        # of borough medians NATIONALLY now, on a log scale, instead of min-max
        # within the London cohort. Wandsworth's GBP 680,105 sat mid-table among
        # 33 London boroughs and sits just under the national p95 of GBP
        # 717,369, so a mid-cohort score becomes a near-floor national one.
        #
        # That is the change working, not a regression. Under the old scale a
        # cheaper borough scored LOWER than a dearer one in 1,619 of the 4,371
        # cross-city pairs; it is 0 now. London falls by a mean of 1.55 points
        # and Teesside rises 1.28, which is what pricing London against the
        # country rather than against itself is FOR.
        # 4.6 -> 4.7 on the DEFRA PCM 2022 -> 2024 roll (2026-10-01). Air got
        # cleaner, not the method: Wandsworth's airQualityWhoRatio fell 2.27 ->
        # 1.89, so `env` rose 5.6 -> 6.2, and at 0.14 of `balanced` that +0.08
        # crossed a rounding boundary. The other four components are unchanged,
        # which is the invariant: an air-quality roll may move `env` and the
        # total, and nothing else.
        # 4.7 -> 4.6 at the September HPI roll (2026-11-18): affordability
        # 0.35 -> 0.08 (the national p95 fell 732,271 -> 700,172, now 1.2%
        # above Wandsworth's own price) took 0.07 at 0.27 of `balanced` across
        # a rounding boundary. env and quiet did not move.
        # env 6.2 -> 6.4 on the air roll to DEFRA's CMAQ-Urban 2025 (2026-12-01): airQualityWhoRatio 1.89 -> 1.76 (NO2
        # 18.9 -> 15.8, PM2.5 8.9 -> 8.8; the new model corrects PCM's London over-reading). The total stays 4.6 and the
        # other components do not move: the invariant above holds.
        # env 6.4 -> 6.3 on the November 2026 NSPL roll (2026-12-28): roadNoiseAboveWhoPct 58.3 -> 61.2, because ONS
        # re-placed one point shared by 178 Nine Elms PO boxes. The total stays 4.6 and nothing else moves.
        weights = app.PERSONAS['balanced']
        result = app.calc_score('Wandsworth', 'london', weights)
        self.assertEqual(result['score'], 4.6)
        self.assertEqual(result['components']['env'], 6.3)
        self.assertEqual(result['components']['quiet'], 5.0)
        # 6.7 under the May vintage, 6.5 under June's, 0.4 under the v5.0
        # national log anchor, 0.3 at the July roll (686,076 against a p95 of
        # the same month). The vintage moved the cohort; v5.0 replaced it.
        # 0.1 at the September roll (2026-11-18): 692,067 against a p95 of 700,172.
        self.assertEqual(result['components']['afford'], 0.1)
        # 4.3 until 2026-08-10: Wandsworth's trend was -4.2%, and correcting
        # London to HM Land Registry HPI 2026-05 put it at -6.1%. The headline
        # assertion above is unchanged at 6.4, which is the invariant this
        # fixture exists to guard - v3.3 gives growth no weight in `balanced`,
        # so a growth move must not reach the total.
        # 3.9 under the May vintage; the June roll moved the cohort to 4.0;
        # v5.1 scores the real-terms -7.8% against a real cohort (-27.4 to
        # +1.5) and gave 3.6; the July roll deflates -5.5% by 3.1 to -8.3%
        # against a cohort of -23.1 to +2.1 and gives 3.2 - which METHODOLOGY
        # s6 walks through.
        # 3.2 under July; 2.6 under August (2026-10-22). Wandsworth's real
        # trend did not move (-5.3% deflated by 3.3 is -8.3% again), but the
        # steepest fall the tail is scaled against eased from Westminster's
        # -23.1% to City of London's -17.3%: 5.0 - 8.3 / 17.3 x 5 = 2.6.
        # 3.0 under September (2026-11-18): -5.2% deflated by 3.6 is -8.5%,
        # against Westminster's -21.3%: 5.0 - 8.5 / 21.3 x 5 = 3.0.
        self.assertEqual(result['components']['growth'], 3.0)
        # live 7.9 -> 8.0 on 2026-08-03, when the crime rates were re-verified
        # against ONS Table C4 in full rather than by spot check. Wandsworth held
        # 82 per 1,000 against a published 76.4, so crime_to_score moves 7.87 ->
        # 8.24 and, at 30% of the liveability composite, carries `live` up by
        # 0.11. 29 of 33 boroughs moved; Wandsworth's was among the smaller
        # corrections. Not a regression — the previous figure was never in the
        # source it cited.
        # 8.0 -> 8.3 in v3.6/v3.7. Transport and healthcare were curated `good`
        # and `good`; measured, Wandsworth is 83.0% within 800 m of a rail node
        # and over three-quarters within 500 m of a GP, so both reach the top
        # band. Together they are 35% of the liveability composite.
        # 8.3 -> 8.6 on the 2023/24 Progress 8 roll; see the headline note above.
        # 8.6 -> 7.8 on 2026-09-01 (F38). Transport is 0.25 of this composite
        # and Wandsworth's 800 m share fell 83.0% -> 74.8% once terminated
        # postcodes stopped counting, taking the band `excellent` -> `good`.
        self.assertEqual(result['components']['live'], 7.8)
        # 660000 under the May vintage; 680105 under June; 686076 under July;
        # 694210 under August (2026-10-22), the August HPI roll's Wandsworth
        # average (+1.2%); 692067 under September (2026-11-18), down 0.3%;
        # 683911 under October (2026-12-16), down 1.2%.
        self.assertEqual(result['context']['avgPriceGbp'], 683911)
        self.assertEqual(result['context']['noiseImpactBand'], 'moderate')

    def test_growth_clamped_to_scale(self):
        """Methodology v3.2: no component or total score may leave the 0-10
        scale, however negative a borough's trend is (the 2026-Q2 refresh
        introduced falling boroughs; the pre-clamp formula went sub-zero)."""
        for persona in app.PERSONAS.values():
            for borough in app.LONDON_BOROUGHS:
                result = app.calc_score(borough, 'london', persona)
                self.assertGreaterEqual(result['components']['growth'], 0.0, borough)
                self.assertLessEqual(result['components']['growth'], 10.0, borough)
                self.assertGreaterEqual(result['score'], 0.0, borough)
                self.assertLessEqual(result['score'], 10.0, borough)

    def test_hounslow_severe_noise(self):
        # Hounslow is 'severe' Lden band → quiet should be 0.0 regardless of persona
        weights = app.PERSONAS['quietlife']
        result = app.calc_score('Hounslow', 'london', weights)
        self.assertEqual(result['components']['quiet'], 0.0)

    def test_nyc_uses_usd_currency(self):
        weights = app.PERSONAS['balanced']
        result = app.calc_score('Manhattan', 'nyc', weights)
        self.assertIn('avgPriceUsd', result['context'])
        self.assertNotIn('avgPriceGbp', result['context'])


class PersonaCoverageTests(unittest.TestCase):
    """Every documented persona must produce a valid score and have weights
    summing to 1.0 within the 1% tolerance enforced at request time."""

    def test_all_personas_sum_to_one(self):
        for name, weights in app.PERSONAS.items():
            total = sum(weights.values())
            self.assertAlmostEqual(total, 1.0, places=2,
                                   msg=f'{name!r} sums to {total}')

    def test_all_personas_carry_every_component(self):
        """Five components since v3.9, and every persona declares all of them.

        Renamed from ...have_four_keys. A count in a NAME is scheduled
        staleness in the same way a count in an assertion is: the old name
        would have had to change anyway, and leaving it would have described
        the wrong contract while passing.
        """
        expected = {'quiet', 'afford', 'growth', 'live', 'env'}
        for name, weights in app.PERSONAS.items():
            self.assertEqual(set(weights.keys()), expected,
                             msg=f'{name!r} keys: {set(weights.keys())}')

    def test_every_persona_sums_to_one(self):
        """Weights must total 1.00, which nothing asserted before v3.9.

        The v3.9 reweighting multiplied eight rows by 0.86 and rounded to 2dp,
        and two of them landed on 1.01 and had to be corrected by hand. That is
        exactly the arithmetic a test should be holding, not a reviewer: a row
        summing to 1.01 does not fail anywhere else, it just quietly inflates
        every score in that persona by one per cent.
        """
        for name, weights in app.PERSONAS.items():
            self.assertAlmostEqual(
                sum(weights.values()), 1.0, places=9,
                msg=f'{name!r} sums to {sum(weights.values())!r}',
            )

    def test_renter_growth_is_zero(self):
        # Renters do not realise capital growth.
        self.assertEqual(app.PERSONAS['renter']['growth'], 0.0)

    def test_each_persona_produces_valid_score(self):
        for name in app.PERSONAS:
            result = app.calc_score('Wandsworth', 'london', app.PERSONAS[name])
            self.assertGreaterEqual(result['score'], 0.0, name)
            self.assertLessEqual(result['score'], 10.0, name)

    def test_new_personas_present(self):
        for name in ('renter', 'commuter', 'laterlife'):
            self.assertIn(name, app.PERSONAS)

    def test_legacy_persona_keys_removed(self):
        # Wave 12.10: 'downsizer' renamed to 'laterlife'. The old key must
        # not silently come back; if it does, two persona keys map to the
        # same weights and clients get unpredictable behaviour.
        self.assertNotIn('downsizer', app.PERSONAS)


# ---------------------------------------------------------------------------
# ONS NSPL local postcode-resolution fixtures.
#
# Every one of these is a REAL row from the 2026-02 NSPL edition
# (data/nspl.csv), mapped through scripts/load_nspl.py's item shape and kept
# in DynamoDB low-level JSON so the stub returns byte-identical structures to
# a live GetItem response. Optional attributes are omitted exactly as the
# loader omits them, because absence is meaningful: no `b` means "not one of
# the 33 London boroughs", no `dt` means "live", no `q` means "building-level".
# ---------------------------------------------------------------------------
_NSPL_SW11_1AA = {
    'postcode': {'S': 'SW111AA'},
    'lat': {'N': '51.464444'},
    'lon': {'N': '-0.164298'},
    'lad': {'S': 'E09000032'},
    'b': {'S': 'Wandsworth'},
    'rgn': {'S': 'London'},
}

# Boundary fixture: E1 6AN is City of London, NOT Tower Hamlets.
_NSPL_E1_6AN = {
    'postcode': {'S': 'E16AN'},
    'lat': {'N': '51.518887'},
    'lon': {'N': '-0.078479'},
    'lad': {'S': 'E09000001'},
    'b': {'S': 'City of London'},
    'rgn': {'S': 'London'},
}

# The sentinel trap: a legitimate negative-near-zero longitude. Postcodes sit
# on both sides of the Greenwich meridian, so longitude 0 is real data.
_NSPL_SE10_9NF = {
    'postcode': {'S': 'SE109NF'},
    'lat': {'N': '51.480285'},
    'lon': {'N': '-0.006020'},
    'lad': {'S': 'E09000011'},
    'b': {'S': 'Greenwich'},
    'rgn': {'S': 'London'},
}

# Terminated (doterm 198412) AND coarse-positioned (gridind 8, pre-Gridlink).
_NSPL_BR1_1HB = {
    'postcode': {'S': 'BR11HB'},
    'lat': {'N': '51.404506'},
    'lon': {'N': '0.014262'},
    'lad': {'S': 'E09000006'},
    'b': {'S': 'Bromley'},
    'rgn': {'S': 'London'},
    'dt': {'S': '198412'},
    'q': {'N': '8'},
}

# Non-London England. No `b` attribute, which is what keeps the existing
# "Borough not currently supported" 404 firing unchanged.
_NSPL_M1_1AE = {
    'postcode': {'S': 'M11AE'},
    'lat': {'N': '53.483487'},
    'lon': {'N': '-2.231182'},
    'lad': {'S': 'E08000003'},
    'rgn': {'S': 'North West'},
}


class _LocalTierFixture:
    """setUp + DynamoDB stubbing shared by every test that exercises the
    local NSPL tier. A plain mixin, not a TestCase, so it is never collected
    as a test class in its own right."""

    def setUp(self):
        # 1. The postcode LRU is a module-level closure pair now serving BOTH
        #    tiers, so a positive result leaks into later tests: they pass in
        #    isolation and fail in a different order. Rebuild it per test.
        self._saved_cache = (app._postcode_cache_get, app._postcode_cache_put)
        app._postcode_cache_get, app._postcode_cache_put = app._make_lru(512)
        # 2. POSTCODE_TABLE is read ONCE at module import, so setting the
        #    environment variable cannot work. Set the attribute instead.
        #    Tests that need it unset override this to '' themselves.
        self._saved_table = app.POSTCODE_TABLE
        app.POSTCODE_TABLE = 'london-flight-map-postcodes'
        self.ddb_factory = None
        # 3. Restore both however the test exits.
        self.addCleanup(self._restore_module_state)

    def _restore_module_state(self):
        app._postcode_cache_get, app._postcode_cache_put = self._saved_cache
        app.POSTCODE_TABLE = self._saved_table

    def _stub_ddb(self, item):
        """Patch the shared DynamoDB client factory with a stub whose
        get_item returns *item*, or a table miss when *item* is None.

        Returns the client mock so tests can assert on the calls it
        received; the factory mock itself is on self.ddb_factory."""
        ddb = MagicMock()
        ddb.get_item.return_value = {'Item': item} if item is not None else {}
        patcher = patch.object(app, '_get_ddb_client', return_value=ddb)
        self.ddb_factory = patcher.start()
        self.addCleanup(patcher.stop)
        return ddb

    def _stub_ddb_rows(self, rows):
        """As _stub_ddb, but backed by a {clean postcode: item} table so a
        batch of mixed queries resolves each key to its own row. Anything
        not in *rows* is a table miss."""
        ddb = MagicMock()

        def _get_item(**kwargs):
            key = kwargs['Key']['postcode']['S']
            item = rows.get(key)
            return {'Item': item} if item is not None else {}

        ddb.get_item.side_effect = _get_item
        patcher = patch.object(app, '_get_ddb_client', return_value=ddb)
        self.ddb_factory = patcher.start()
        self.addCleanup(patcher.stop)
        return ddb

    @staticmethod
    def _no_network():
        """Patch _fetch_postcode to fail loudly. Every test in these classes
        is meant to be served entirely by the local tier; a postcodes.io call
        is a defect, not a slow test."""
        def _boom(clean):
            raise AssertionError(f'postcodes.io was called for {clean!r}')

        return patch.object(app, '_fetch_postcode', _boom)


class PostcodeTableTests(_LocalTierFixture, unittest.TestCase):
    """The local NSPL tier must be a drop-in for postcodes.io: same dict
    shape, None for anything it cannot answer confidently, and a silent
    no-op when POSTCODE_TABLE is unset so the API behaves identically
    before and after the data lands."""

    def test_table_unset_returns_none_without_building_a_client(self):
        # The forward-compatibility guarantee. With no table wired — the
        # default in every test environment, and true until the deploy
        # happens — the new code must not even reach for a boto3 client.
        app.POSTCODE_TABLE = ''
        self._stub_ddb(_NSPL_SW11_1AA)
        self.assertIsNone(app._lookup_postcode_local('SW111AA'))
        self.ddb_factory.assert_not_called()

    def test_local_hit_returns_postcodes_io_shape(self):
        self._stub_ddb(_NSPL_SW11_1AA)
        result = app._lookup_postcode_local('SW111AA')
        self.assertEqual(result['postcode'], 'SW11 1AA')
        self.assertEqual(result['admin_district'], 'Wandsworth')
        self.assertEqual(result['latitude'], 51.464444)
        self.assertEqual(result['longitude'], -0.164298)
        self.assertEqual(result['region'], 'London')
        # Numbers, not the DynamoDB strings they arrived as: resolve_query
        # feeds these straight into the Haversine flight-path layer.
        self.assertIsInstance(result['latitude'], float)
        self.assertIsInstance(result['longitude'], float)

    def test_local_hit_does_not_call_postcodes_io(self):
        # The whole point of the build. Lowercase input with a space also
        # exercises the shared key normalisation on the way through.
        ddb = self._stub_ddb(_NSPL_SW11_1AA)

        def _boom(clean):
            raise AssertionError(f'postcodes.io was called for {clean!r}')

        with patch.object(app, '_fetch_postcode', _boom):
            result = app.lookup_postcode('sw11 1aa')
        self.assertEqual(result['postcode'], 'SW11 1AA')
        self.assertEqual(result['admin_district'], 'Wandsworth')
        # Exactly TableName + Key and nothing else. A ProjectionExpression
        # here would raise ValidationException on a reserved word, which is
        # a ClientError, which the resolver swallows to None — the table
        # would appear to work while silently never being used.
        ddb.get_item.assert_called_once_with(
            TableName='london-flight-map-postcodes',
            Key={'postcode': {'S': 'SW111AA'}},
        )

    def test_ddb_key_format_matches_the_loader(self):
        # `.strip().replace(' ', '').upper()` — byte-identical to the key
        # scripts/load_nspl.py writes and to london-flight-map-noise-raster.
        # Diverging silently misses every single row.
        ddb = self._stub_ddb(_NSPL_SW11_1AA)
        for raw in ('SW11 1AA', 'sw111aa', '  sw11 1aa  ', 'Sw11 1Aa'):
            # Fresh LRU per spelling, or the second lookup is a cache hit
            # and never reaches DynamoDB at all.
            app._postcode_cache_get, app._postcode_cache_put = app._make_lru(512)
            ddb.get_item.reset_mock()
            app.lookup_postcode(raw)
            self.assertEqual(
                ddb.get_item.call_args.kwargs['Key'],
                {'postcode': {'S': 'SW111AA'}},
                msg=f'input {raw!r} produced the wrong DDB key',
            )

    def test_table_miss_falls_back_to_postcodes_io(self):
        # A miss must NEVER become a 404 — postcodes.io is demoted, not
        # removed, and it still answers postcodes newer than this vintage.
        self._stub_ddb(None)
        sentinel = {'postcode': 'SW11 1AA', 'admin_district': 'Wandsworth'}
        with patch.object(app, '_fetch_postcode', return_value=sentinel) as fetch:
            result = app.lookup_postcode('SW11 1AA')
        self.assertIs(result, sentinel)
        fetch.assert_called_once_with('SW111AA')

    def test_ddb_client_error_falls_back(self):
        from botocore.exceptions import ClientError
        ddb = self._stub_ddb(None)
        ddb.get_item.side_effect = ClientError(
            {'Error': {'Code': 'ProvisionedThroughputExceededException', 'Message': 'x'}},
            'GetItem',
        )
        sentinel = {'postcode': 'SW11 1AA', 'admin_district': 'Wandsworth'}
        # Nothing may escape: _lookup_postcode_local runs inside a 10-worker
        # pool over batches of up to 100, and one exception 500s the lot.
        with patch.object(app, '_fetch_postcode', return_value=sentinel):
            result = app.lookup_postcode('SW11 1AA')
        self.assertIs(result, sentinel)

    def test_unusable_centroid_defers_to_fallback(self):
        # Never a partial dict: a borough without a centroid would resolve
        # the query but silently downgrade the quiet score from the
        # per-postcode Haversine layer to the borough-aggregate band.
        broken = {k: v for k, v in _NSPL_SW11_1AA.items() if k != 'lat'}
        self._stub_ddb(broken)
        self.assertIsNone(app._lookup_postcode_local('SW111AA'))

    def test_negative_near_zero_longitude_survives(self):
        # SE10 9NF is -0.006020. Any truthiness or `== 0` test anywhere in
        # the chain would corrupt Greenwich.
        self._stub_ddb(_NSPL_SE10_9NF)
        result = app._lookup_postcode_local('SE109NF')
        self.assertEqual(result['longitude'], -0.00602)
        self.assertEqual(result['admin_district'], 'Greenwich')

    def test_terminated_row_hidden_by_default(self):
        # Tri-state since audit L4. The local tier answers POSTCODE_TERMINATED
        # rather than None, because "terminated" is a DEFINITIVE answer:
        # postcodes.io 404s these too, so the fallback round trip is a
        # guaranteed miss. lookup_postcode converts the sentinel back to None,
        # so the caller still gets exactly the 404 it got before — one HTTP
        # call, one 5s timeout risk and one worker-second cheaper.
        self._stub_ddb(_NSPL_BR1_1HB)
        self.assertIs(app._lookup_postcode_local('BR11HB'), app.POSTCODE_TERMINATED)
        with patch.object(app, '_fetch_postcode') as fetch:
            # `assertIsNone`, not merely falsey: the sentinel is truthy, so a
            # leak would sail past an `assertFalse` and reach resolve_query.
            self.assertIsNone(app.lookup_postcode('BR1 1HB'))
        fetch.assert_not_called()

    def test_terminated_short_circuit_still_404s_after_one_getitem(self):
        # The saving must be invisible from outside: same status, same body,
        # and the one GetItem that told us the answer is the only round trip.
        ddb = self._stub_ddb(_NSPL_BR1_1HB)
        with self._no_network():
            body, status = app.resolve_query({'postcode': 'BR1 1HB'})
        self.assertEqual(status, 404)
        self.assertEqual(body['error'], 'Postcode not recognised by postcodes.io: BR1 1HB')
        self.assertEqual(ddb.get_item.call_count, 1)

    def test_terminated_row_served_when_opted_in(self):
        self._stub_ddb(_NSPL_BR1_1HB)
        result = app._lookup_postcode_local('BR11HB', include_terminated=True)
        self.assertIs(result['_terminated'], True)
        self.assertEqual(result['_dotermMonth'], '1984-12')
        self.assertEqual(result['_gridInd'], 8)
        self.assertEqual(result['admin_district'], 'Bromley')

    def test_terminated_result_is_not_cached(self):
        # The cache key is the postcode alone, so caching an opt-in result
        # would leak it to a later caller that did not opt in. The follow-up
        # call must re-run the local tier — which answers POSTCODE_TERMINATED
        # a second time — rather than serving the cached opt-in dict.
        self._stub_ddb(_NSPL_BR1_1HB)
        opted_in = app.lookup_postcode('BR1 1HB', include_terminated=True)
        self.assertIs(opted_in['_terminated'], True)
        with patch.object(app, '_fetch_postcode') as fetch:
            self.assertIsNone(app.lookup_postcode('BR1 1HB'))
        # And the sentinel path takes the fallback off the table entirely
        # (audit L4), so the no-leak guarantee no longer depends on
        # postcodes.io happening to 404 the same postcode.
        fetch.assert_not_called()

    def test_negative_result_is_not_cached(self):
        self._stub_ddb(None)
        with patch.object(app, '_fetch_postcode', return_value=None):
            self.assertIsNone(app.lookup_postcode('SW11 1AA'))
        # A cached None would re-serve the miss for the whole ~15-minute
        # warm-container lifetime, turning a transient DDB throttle or a
        # postcodes.io blip into a sticky 404.
        sentinel = {'postcode': 'SW11 1AA', 'admin_district': 'Wandsworth'}
        with patch.object(app, '_fetch_postcode', return_value=sentinel):
            self.assertIs(app.lookup_postcode('SW11 1AA'), sentinel)

    def test_non_london_row_resolves_its_borough_from_the_lad_code(self):
        # The subtle trap this has always guarded. Returning None here would
        # treat "no borough" as a local miss and send every non-London UK
        # postcode back to postcodes.io — restoring the fair-use problem for
        # most of a national back-book. That invariant is asserted below and is
        # unchanged.
        #
        # What DID change on 2026-08-10: admin_district was None for every
        # postcode outside the 33 London boroughs, because NSPL wrote the
        # borough NAME for London LADs alone. It writes the LAD CODE for all
        # 2.7M rows, so LAD_TO_BOROUGH resolves the rest with no reload, and
        # this row now names Manchester instead of nothing. Asserting None here
        # would be asserting the gate that was removed.
        self._stub_ddb(_NSPL_M1_1AE)
        with patch.object(app, '_fetch_postcode') as fetch:
            result = app.lookup_postcode('M1 1AE')
        self.assertIsNotNone(result)
        self.assertEqual(result['admin_district'], 'Manchester')
        self.assertEqual(result['postcode'], 'M1 1AE')
        self.assertEqual(result['region'], 'North West')
        self.assertEqual(result['_ladCode'], 'E08000003')
        fetch.assert_not_called()

    def test_boundary_borough_name_indexes_the_dataset(self):
        # E1 6AN is City of London, NOT Tower Hamlets. The `b` string the
        # loader writes must be the exact canonical LONDON_BOROUGHS key:
        # normalise_borough is a case-sensitive dict membership test and
        # calc_score then indexes boroughs[name] directly, so a stray '&' or
        # a 'City of London Corporation' would 404 the entire borough — and
        # a local hit never falls back, so postcodes.io cannot rescue it.
        self._stub_ddb(_NSPL_E1_6AN)
        body, status = app.resolve_query({'postcode': 'E1 6AN'})
        self.assertEqual(status, 200)
        self.assertEqual(body['location']['borough'], 'City of London')

    def test_resolve_query_derives_the_city_for_a_non_london_postcode(self):
        # REPLACES test_resolve_query_404_unchanged_for_non_london, which
        # asserted that M1 1AE returns 404 with
        # "Borough not currently supported in london."
        #
        # That test was correct when it was written: postcode scoring was
        # gated to London, and it existed to prove the local NSPL tier stayed
        # byte-identical to the postcodes.io behaviour it replaced. But the
        # gate was lifted on 2026-08-10 and this assertion was not revisited,
        # so it went on encoding the OLD behaviour as the expected one - and
        # because it passed, it read as evidence the endpoint was working.
        #
        # A Manchester postcode must now resolve to Manchester. The row the
        # stub returns carries `lad` E08000003 and no `b`, which is exactly
        # what the live table holds.
        self._stub_ddb(_NSPL_M1_1AE)
        body, status = app.resolve_query({'postcode': 'M1 1AE'})
        self.assertEqual(status, 200)
        self.assertEqual(body['location']['city'], 'manchester')
        self.assertEqual(body['location']['borough'], 'Manchester')

    def test_explicit_city_wins_and_the_404_path_survives(self):
        # The 404 wording is a public API surface that score-demo/openapi.yaml
        # documents, so it must still be reachable. Forcing city=london on a
        # Manchester postcode is the case that proves both halves at once: the
        # caller's explicit city is respected rather than overridden by the new
        # derivation, and the borough lookup then fails exactly as before.
        self._stub_ddb(_NSPL_M1_1AE)
        body, status = app.resolve_query({'postcode': 'M1 1AE', 'city': 'london'})
        self.assertEqual(status, 404)
        self.assertEqual(body['error'], 'Borough not currently supported in london.')

    def test_resolve_query_surfaces_terminated_status(self):
        self._stub_ddb(_NSPL_BR1_1HB)
        body, status = app.resolve_query(
            {'postcode': 'BR1 1HB', 'includeTerminated': 'true'}
        )
        self.assertEqual(status, 200)
        location = body['location']
        self.assertEqual(location['borough'], 'Bromley')
        self.assertEqual(location['postcodeStatus'], 'terminated')
        self.assertEqual(location['postcodeTerminatedDate'], '1984-12')
        # gridind 8 is pre-Gridlink, which can sit far enough out to cross a
        # noise contour band. Saying so is the honest thing to do.
        self.assertEqual(location['positionQuality'], 'approximate')

    def test_a_terminated_postcode_gets_no_postcode_level_readings(self):
        # Audit 2026-12-04 I-2: every air reload runs --live-only, so a terminated postcode's stored air figures are
        # the FIRST load's (DEFRA's 2022 maps), and they went out under the 2025 source line with a 2025 period. Its
        # readings are kept current for live postcodes only, so none is given, and `coverage` (which survives
        # ?include=) says why. The readings were reported, never scored, so the score is unchanged.
        row = {'lden': None, 'roadLden': 61.2, 'roadLdenBelow': None, 'no2': 16.2, 'pm25': 8.4}
        point = {'roadNoiseLdenDb', 'roadNoiseBelowDb', 'roadNoiseWhoGuidelineDb', 'roadNoiseSource',
                 'no2AnnualMeanUgm3', 'no2WhoGuidelineUgm3', 'pm25AnnualMeanUgm3', 'pm25WhoGuidelineUgm3',
                 'airQualitySource'}
        with patch.object(app, '_lookup_noise_row', return_value=row):
            self._stub_ddb(_NSPL_BR1_1HB)
            gone, status = app.resolve_query({'postcode': 'BR1 1HB', 'includeTerminated': 'true'})
            self.assertEqual(status, 200)
            same = app.calc_score('Bromley', 'london', app.PERSONAS['balanced'], lat=gone['location']['latitude'],
                                  lon=gone['location']['longitude'], postcode_clean='BR11HB')
            self._stub_ddb(_NSPL_SW11_1AA)
            live, live_status = app.resolve_query({'postcode': 'SW11 1AA'})
        self.assertEqual(live_status, 200)
        self.assertEqual(set(), point & set(gone['context']), 'no postcode-level reading for a terminated postcode')
        self.assertTrue(any('terminated' in n for n in gone['coverage']['notices']), gone['coverage']['notices'])
        self.assertEqual(gone['score'], same['score'], 'the readings are reported, not scored')
        # A live postcode keeps every reading, and says nothing about termination.
        self.assertTrue({'roadNoiseLdenDb', 'no2AnnualMeanUgm3', 'pm25AnnualMeanUgm3'} <= set(live['context']))
        self.assertFalse(any('terminated' in n for n in live['coverage']['notices']))
        # ?include= may drop `context`, never `coverage`: the reason travels with every answer.
        self._stub_ddb(_NSPL_BR1_1HB)
        with patch.object(app, '_lookup_noise_row', return_value=row):
            cut, _ = app.resolve_query({'postcode': 'BR1 1HB', 'includeTerminated': 'true', 'include': 'score'})
        self.assertTrue(any('terminated' in n for n in cut.get('coverage', {}).get('notices', [])), cut.keys())

    def test_live_response_location_keys_unchanged(self):
        # Regression guard on the published OpenAPI Location schema: every
        # request that returns 200 today must keep exactly its six keys.
        self._stub_ddb(_NSPL_SW11_1AA)
        body, status = app.resolve_query({'postcode': 'SW11 1AA'})
        self.assertEqual(status, 200)
        self.assertEqual(
            set(body['location']),
            {'city', 'postcode', 'borough', 'longitude', 'latitude', 'region'},
        )

    def test_source_line_switches_on_actual_local_service(self):
        self.assertEqual(
            app._postcode_source_line(False),
            'Postcode resolution: postcodes.io (Open Government Licence v3.0)',
        )
        served = app._postcode_source_line(True)
        self.assertIn('ONS National Statistics Postcode Lookup', served)
        self.assertIn('fallback', served)

    def test_sources_credits_ons_only_once_local_has_served(self):
        # The honesty guarantee: `sam deploy` sets POSTCODE_TABLE and creates
        # the table in one change set, so there is a ~40-minute window while
        # the loader runs where the table exists but every lookup still goes
        # to postcodes.io. Crediting ONS during that window would be a false
        # provenance claim in the array B2B customers audit.
        original = app.local_postcode_served()
        try:
            app.reset_postcode_attribution()
            self.assertIn('postcodes.io', app.build_sources()[2])
            self.assertNotIn('ONS National Statistics', app.build_sources()[2])

            app.mark_local_postcode_served()
            self.assertIn('ONS National Statistics', app.build_sources()[2])
        finally:
            app._postcode_attribution.served = original

    def test_attribution_does_not_survive_into_the_next_request(self):
        """Audit finding I11, fixed 2026-08-22.

        The flag was a plain module global set True on the first NSPL hit and
        never reset. Lambda reuses containers, so ONE local hit credited ONS
        NSPL in the `sources` array of every later response from that
        container - including responses postcodes.io actually served.

        resolve_query() must therefore start each query clean. The old code
        had no reset anywhere, so this cannot pass against it.
        """
        app.mark_local_postcode_served()
        self.assertTrue(app.local_postcode_served(), 'precondition')

        # Any query at all: the reset is the first thing resolve_query does, so
        # even an error path must clear the previous caller's attribution.
        app.resolve_query({'borough': 'Camden'})

        self.assertFalse(
            app.local_postcode_served(),
            'the previous NSPL hit leaked into this request, so its '
            '`sources` array would credit ONS for data postcodes.io served',
        )

    def test_one_batch_workers_hit_does_not_credit_ons_in_another(self):
        """Batch runs queries in a ThreadPoolExecutor sharing one container.

        The original comment reasoned about the WRITE race under that pool and
        called it "idempotent", which is true and beside the point: the defect
        is one worker READING another's True.
        """
        import threading as _threading  # noqa: PLC0415

        app.mark_local_postcode_served()
        seen = {}

        def worker():
            seen['served'] = app.local_postcode_served()

        thread = _threading.Thread(target=worker)
        thread.start()
        thread.join()

        self.assertTrue(app.local_postcode_served(), 'this thread keeps its own')
        self.assertFalse(
            seen['served'],
            'a sibling batch worker inherited another thread NSPL attribution',
        )

    def test_postcode_never_reaches_a_url_as_a_path(self):
        """A crafted postcode must not traverse the postcodes.io URL path.

        Live defect, 2026-09-07 (audit I15): `quote()` defaults to `safe='/'`
        and `.` is always safe, so `../outcodes/SW11` survived into a PATH
        segment, reached a different postcodes.io endpoint whose payload has a
        different shape, and crashed the handler:

            /badge?postcode=../outcodes/SW11  ->  500  application/json
            /badge?postcode=A/B               ->  404

        The 500 is the part that matters. `/badge` renders inside an <img> on a
        third-party listing page, and its own docstring says an unresolvable
        postcode must return a BADGE rather than an error, "because a 404
        renders as exactly that broken image".

        Asserted on `lookup_postcode`, the single funnel both tiers pass
        through, so a new caller cannot reintroduce it.
        """
        for hostile in ('../outcodes/SW11', '../../x', 'A/B', 'AB.CD', 'SW11%2F..',
                        'a b/c', '../', 'SW11?x=1', 'SW11#f'):
            self.assertIsNone(
                app.lookup_postcode(hostile),
                f'{hostile!r} was not rejected before reaching a URL',
            )
        # ...and the gate must not reject real input. A test that only proves
        # rejection passes just as well when everything is rejected.
        with patch.object(app, '_lookup_postcode_local', return_value=None), \
             patch.object(app, '_fetch_postcode', return_value={'ok': True}) as fetch:
            for good in ('SW1A 1AA', 'sw1a1aa', 'M1 1AE', 'EC1A1BB'):
                self.assertIsNotNone(
                    app.lookup_postcode(good), f'{good!r} should still resolve')
            self.assertTrue(fetch.called, 'no real postcode reached the resolver')

    def test_every_scored_dataset_named_in_the_breakdown_is_also_in_sources(self):
        """A dataset the breakdown says it scored must be credited in `sources`.

        The defect (audit C7, 2026-09-07): London's `sources` credited NO price
        source at all for a fortnight, while `sourceBreakdown.afford` in the
        same response said "HM Land Registry House Price Index (HPI)" and
        `context.avgPriceGbp` carried HPI data. All eleven other UK cities
        carried the line. `terms.html` obliges integrators to carry `sources`
        through to their own users, so an integrator following the terms
        exactly republished HMLR data with no HMLR attribution.

        Nothing could see it: `test_every_city_has_its_own_provenance` compares
        the breakdown's KEYS against the components, never the two lists'
        CONTENTS against each other. The correction and the omission lived four
        lines apart in one dict literal.

        Keyed on the licensor's name rather than on an exact string, because the
        vintage in the sources line rolls quarterly and an exact match would
        turn every vintage roll into a test edit.
        """
        # The body of `sources` names organisations; the breakdown names them
        # again per component. Any organisation the breakdown relies on must
        # appear somewhere in the credits.
        LICENSORS = {
            'HM Land Registry': 'prices and price trend',
            'DEFRA': 'aircraft noise, air quality, road noise',
            'NaPTAN': 'transport access',
            'NHS': 'healthcare access',
            # The UK AIP, published by NATS (website audit 2026-10-06, C1):
            # public but not openly licensed, so a breakdown naming it with no
            # credit in `sources` is the same omission with a stricter licence.
            'NATS': 'flight routes and runway alignments',
        }
        # A BREAKDOWN THAT NAMES A LICENSOR IS OFTEN DENYING IT. New York's says
        # "NOT HM Land Registry, which holds England and Wales only", and for
        # env "NOT scored for this city. DEFRA and the Environment Agency
        # publish for the UK only" - precisely so its provenance cannot be read
        # as a UK Crown-copyright claim. A substring test reads those denials as
        # reliance and fails the city that is most careful about this, which is
        # the audit's own signature error committed inside the gate written to
        # catch it.
        #
        # Two filters, and BOTH are needed. Only components the city actually
        # SCORES are examined - a breakdown entry for an absent component is a
        # disclaimer by definition, and that is what METHODOLOGY §18 obliges it
        # to be. Within those, a sentence naming the licensor alongside "NOT" is
        # still a denial rather than a credit.
        def relies_on(text, licensor):
            for sentence in str(text).replace('—', '.').split('.'):
                if licensor in sentence and 'NOT' not in sentence:
                    return True
            return False

        for city in app.CITIES:
            borough = next(iter(app.CITIES[city]['boroughs']))
            body, status = app.resolve_query({'city': city, 'borough': borough})
            self.assertEqual(status, 200, f'{city}/{borough} did not resolve')
            scored = set(body['components'])
            self.assertTrue(scored, f'{city} scored nothing, so this proves nothing')

            sources = ' | '.join(str(s) for s in app.build_sources(city))
            breakdown = {
                k: v for k, v in app.build_source_breakdown(city).items() if k in scored
            }
            for licensor, what in LICENSORS.items():
                if not any(relies_on(v, licensor) for v in breakdown.values()):
                    continue  # this city does not rest on that dataset
                self.assertIn(
                    licensor, sources,
                    f'{city}: sourceBreakdown says {licensor} supplies {what}, but '
                    f'`sources` never names {licensor}. Integrators are obliged by '
                    f'terms.html to pass `sources` through to their own users, so '
                    f'this publishes {licensor} data with no attribution.\n'
                    f'  sources: {sources[:300]}',
                )

    def test_every_city_has_its_own_provenance(self):
        """Adding a city without provenance must fail here, not in production.

        The defect this guards: `sources` and `sourceBreakdown` were single
        module constants emitted on every response, so New York shipped
        crediting MHCLG, HM Land Registry, ONS, the Home Office, DfE, TfL, NHS
        and DEFRA under Open Government Licence v3.0 — none of which has any
        New York remit, and OGL covers UK Crown copyright only. A new city
        would silently inherit the same false claim.
        """
        # DERIVED, not hardcoded. This asserted the literal
        # {'quiet','afford','growth','live'} and so passed unchanged through
        # v3.9 and v4.0, which added a fifth scored component - `env` - that no
        # city credited to anybody (audit F1). A guard whose expectation is a
        # copy of yesterday's answer cannot notice a new component.
        #
        # London is the reference because it is the only city measured on
        # everything, so the components IT emits are the full set the engine can
        # produce. Every city must describe all of them: a component a city
        # cannot score has to SAY so, which is what METHODOLOGY §18 promises.
        london, status = app.resolve_query({'city': 'london', 'borough': 'Camden'})
        self.assertEqual(status, 200)
        expected = set(london['components'])
        self.assertIn('env', expected,
                      'London must emit env; if it does not, this guard is testing nothing')

        for city in app.CITIES:
            self.assertIn(city, app.CITY_PROVENANCE,
                          f'{city} is scoreable but has no provenance entry')
            self.assertTrue(app.build_sources(city), city)
            self.assertEqual(
                set(app.build_source_breakdown(city)),
                expected,
                f'{city} breakdown must cover every scored component',
            )

        # Distinct cities must not share provenance text.
        blobs = {c: json.dumps(app.build_source_breakdown(c)) for c in app.CITIES}
        self.assertEqual(len(set(blobs.values())), len(blobs),
                         'two cities publish identical provenance')

    def test_non_uk_city_never_credits_uk_bodies(self):
        # EVERY non-UK city and EVERY borough of it, derived from the registry: this was hardcoded to New
        # York's Brooklyn, so the Bay Area (and a borough-level line such as a withheld input's reason) would
        # have been unguarded the day it was served.
        non_uk = [c for c, cfg in app.CITIES.items() if cfg['country'] != 'United Kingdom']
        self.assertEqual(set(non_uk), {'nyc', 'bayarea'})
        for city in non_uk:
            for borough in app.CITIES[city]['boroughs']:
                body, status = app.resolve_query({'city': city, 'borough': borough})
                self.assertEqual(status, 200)
                lines = body['sources'] + list(body['sourceBreakdown'].values()) + body['coverage']['notices']
                for term in ('MHCLG', 'HM Land Registry', 'Home Office', 'Department for Education', 'DfE',
                             'TfL', 'NHS', 'DEFRA', 'Environment Agency', 'NaPTAN', 'ONS ', 'CPIH'):
                    for line in lines:
                        if term in line:
                            # Permitted only as an explicit disclaimer.
                            self.assertIn('NOT', line, f'{city}/{borough} response credits {term}: {line}')
                licence = [ln for ln in body['sources'] if 'Open Government Licence' in ln]
                self.assertTrue(licence, f'{city} must address the OGL question, not omit it')
                for ln in licence:
                    self.assertIn('does NOT apply', ln)

    def test_fully_sourced_city_carries_no_partial_disclosure(self):
        # The Manchester half of this test lives on the Core Cities branch,
        # where a partially-sourced city actually exists. What master can and
        # must assert is the other side of the same guarantee: a city with all
        # four liveability inputs reports 'measured' and carries no PARTIAL
        # caveat, so the disclosure means something when it does appear.
        lon, status = app.resolve_query({'city': 'london', 'borough': 'Hounslow'})
        self.assertEqual(status, 200)
        self.assertEqual(lon['context']['liveResolution'], 'measured')
        self.assertNotIn('PARTIAL', lon['sourceBreakdown']['live'])
        self.assertIn('Progress 8', lon['sourceBreakdown']['live'])

    def test_city_of_london_does_not_credit_bodies_that_supply_nothing(self):
        """The one borough where both national credits are wrong asserted them hardest.

        ONS declines to publish a recorded-crime rate for the City of London
        (Table C4 note 8, small resident population) and DfE has no Progress 8
        figure for it. The response nevertheless credited both, and reported
        liveResolution 'measured' - the field METHODOLOGY 4.4 says exists so a
        defaulted component cannot read as a measurement.
        """
        bd = app._borough_record('london', 'City of London')
        self.assertIsNotNone(bd)
        line = [x for x in app.build_sources('london', bd=bd) if 'Borough metadata' in x][0]
        self.assertIn('Underflight estimate', line)
        self.assertNotIn(
            'Table C4', line,
            'City of London credits ONS Table C4 for a rate ONS explicitly suppresses',
        )
        # Note the line legitimately contains the words "Progress 8" while
        # DENYING it ("no Progress 8 figure published for this area"), so assert
        # on the credit itself rather than the phrase.
        self.assertNotIn(
            'Department for Education', line,
            'City of London credits DfE when no Progress 8 figure is published for it',
        )
        self.assertIn('partial', app.live_resolution(bd))

        # A borough with real data must be unaffected.
        camden = app._borough_record('london', 'Camden')
        cline = [x for x in app.build_sources('london', bd=camden) if 'Borough metadata' in x][0]
        self.assertIn('Table C4', cline)
        self.assertIn('Progress 8', cline)
        self.assertEqual(app.live_resolution(camden), 'measured')

    def test_london_sources_credit_only_bodies_that_answered(self):
        """The coarse `sources` line must track the data, not lag behind it.

        v3.5 moved the crime rate from Home Office recorded crime to ONS Table
        C4, but `sources` kept crediting the Home Office for ~24 hours after the
        deploy while `sourceBreakdown` already named ONS. A stale credit here is
        the same defect class as the NYC/OGL bug that motivated CITY_PROVENANCE
        — crediting on configuration rather than on what actually answered —
        and it is the harder one to notice, because the detailed breakdown
        sitting next to it is correct.
        """
        body, status = app.resolve_query({'city': 'london', 'borough': 'Camden'})
        self.assertEqual(status, 200)
        joined = ' '.join(body['sources'])
        self.assertNotIn(
            'Home Office', joined,
            'London sources credit the Home Office, which no longer supplies any '
            'component: crime is ONS Table C4 and schools are DfE Progress 8',
        )
        # The bodies that DO answer must still be named.
        self.assertIn('ONS', joined)
        self.assertIn('Department for Education', joined)

    def test_unknown_city_does_not_inherit_london_provenance(self):
        srcs = app.build_sources('atlantis')
        self.assertNotIn('MHCLG', ' '.join(srcs))
        self.assertEqual(app.build_source_breakdown('atlantis'), {})

    def test_batch_spanning_cities_labels_each_source(self):
        ev = {'body': json.dumps({'queries': [
            {'city': 'london', 'borough': 'Wandsworth'},
            {'city': 'nyc', 'borough': 'Brooklyn'},
        ]})}
        body = json.loads(app.handle_batch(ev)['body'])
        self.assertTrue(all(s.startswith('[') for s in body['sources']))
        self.assertTrue(any(s.startswith('[london]') for s in body['sources']))
        self.assertTrue(any(s.startswith('[nyc]') for s in body['sources']))
        # Single-city batches stay unprefixed, so the common case is unchanged.
        ev1 = {'body': json.dumps({'queries': [{'borough': 'Wandsworth'}]})}
        body1 = json.loads(app.handle_batch(ev1)['body'])
        # Plus the energy ratings' credit, which joins a city's lines when its results carry them (2026-12-19).
        self.assertEqual(body1['sources'], [*app.build_sources('london'), app.epc_source_line()])
        self.assertIn(f'[london] {app.epc_source_line()}', body['sources'])
        self.assertFalse([s for s in body['sources'] if s.startswith('[nyc]') and 'Energy ratings' in s])

    def test_spaced_form_derivation(self):
        # `pcds` is derived, not stored: the inward code is always the final
        # three characters, verified across all 2,723,596 rows of the loaded
        # edition. This mirrors scripts/load_nspl.py's own invariant check so
        # the two implementations can never drift apart.
        ddb = self._stub_ddb(None)
        for clean, spaced in (
            ('E16AN', 'E1 6AN'),
            ('SW1A1AA', 'SW1A 1AA'),
            ('SE109NF', 'SE10 9NF'),
            ('TW62GA', 'TW6 2GA'),
        ):
            ddb.get_item.return_value = {
                'Item': {
                    'postcode': {'S': clean},
                    'lat': {'N': '51.500000'},
                    'lon': {'N': '-0.100000'},
                    'lad': {'S': 'E09000033'},
                }
            }
            result = app._lookup_postcode_local(clean)
            self.assertEqual(result['postcode'], spaced, msg=f'key {clean!r}')

    def test_404_wording_is_the_shipped_string(self):
        # Audit L5 was resolved by RESTORING the pre-NSPL wording rather than
        # making it table-aware. This string is a public API surface — it is
        # what score-demo/openapi.yaml documents for 404 — and the feature's
        # whole forward-compatibility promise is that an unset POSTCODE_TABLE
        # leaves behaviour byte-identical. Rewording it is a breaking change
        # and must ship together with the OpenAPI description, so pin both.
        self._stub_ddb(None)
        with patch.object(app, '_fetch_postcode', return_value=None):
            body, status = app.resolve_query({'postcode': 'ZZ99 9ZZ'})
        self.assertEqual(status, 404)
        self.assertEqual(body['error'], 'Postcode not recognised by postcodes.io: ZZ99 9ZZ')

        spec = os.path.join(
            os.path.dirname(__file__), '..', '..', 'score-demo', 'openapi.yaml',
        )
        with open(spec, encoding='utf-8') as fh:
            self.assertIn('Postcode not recognised by postcodes.io', fh.read())


class ParseBoolFlagTests(unittest.TestCase):
    """audit L1a — `includeTerminated` arrives as a string from API Gateway's
    query-string map and as a native JSON type from a POST body. The shipped
    code did `(query.get('includeTerminated') or '').strip()`, so a JSON
    `true` raised AttributeError inside a batch worker and 500'd all 100
    queries. parse_bool_flag must therefore coerce every JSON type and never
    call a string method on an unvalidated value."""

    def test_native_booleans_pass_through(self):
        # isinstance(raw, bool) is checked FIRST on purpose: bool subclasses
        # int, so an int-first implementation would still be correct here but
        # for the wrong reason, and would silently change if the int branch
        # ever grew a range check.
        self.assertIs(app.parse_bool_flag(True), True)
        self.assertIs(app.parse_bool_flag(False), False)

    def test_string_forms_from_the_query_string(self):
        for raw in ('1', 'true', 'TRUE', ' True ', 'yes', 'Y', 'on'):
            self.assertTrue(app.parse_bool_flag(raw), msg=repr(raw))
        for raw in ('0', 'false', 'no', 'off', '', '   ', 'maybe'):
            self.assertFalse(app.parse_bool_flag(raw), msg=repr(raw))

    def test_numeric_forms(self):
        self.assertTrue(app.parse_bool_flag(1))
        self.assertTrue(app.parse_bool_flag(2))
        self.assertTrue(app.parse_bool_flag(1.5))
        self.assertFalse(app.parse_bool_flag(0))
        self.assertFalse(app.parse_bool_flag(0.0))

    def test_hostile_types_are_falsey_and_never_raise(self):
        # The actual crash class. A caller can put anything in a JSON body,
        # and every one of these used to reach `.strip()`.
        for raw in (None, {}, {'nested': 1}, [], ['true'], object()):
            self.assertFalse(app.parse_bool_flag(raw), msg=repr(raw))

    def test_truthy_flags_are_lower_case(self):
        # parse_bool_flag lower-cases before the membership test, so an
        # upper-case entry in the set would be permanently unreachable.
        self.assertEqual(app.TRUTHY_FLAGS, {f.lower() for f in app.TRUTHY_FLAGS})


class BatchIsolationTests(_LocalTierFixture, unittest.TestCase):
    """audit L1 — /v1/score/batch promises, in score-demo/openapi.yaml, that
    "failures do not abort the batch". Both halves of L1 broke that promise
    in the same way: one bad query took down its 99 siblings and the caller
    got a bare 500 with no indication of which query was at fault."""

    def _post(self, queries):
        return app.handler(
            {'httpMethod': 'POST', 'body': json.dumps({'queries': queries})}, None,
        )

    def test_json_native_boolean_flag_does_not_500_the_batch(self):
        # THE regression. Before parse_bool_flag this exact body returned
        # statusCode 500 / {"error": "Internal server error"} with an
        # AttributeError ('bool' object has no attribute 'strip') escaping
        # run_one, through ex.map, into the handler's catch-all.
        self._stub_ddb_rows({'BR11HB': _NSPL_BR1_1HB, 'SW111AA': _NSPL_SW11_1AA})
        queries = [{'postcode': 'BR1 1HB', 'includeTerminated': True}]
        queries += [{'postcode': 'SW11 1AA'} for _ in range(99)]

        with self._no_network():
            resp = self._post(queries)

        self.assertEqual(resp['statusCode'], 200)
        body = json.loads(resp['body'])
        self.assertEqual(body['totalQueries'], 100)
        self.assertEqual(body['successCount'], 100)
        self.assertEqual(body['errorCount'], 0)
        # The flag was not merely tolerated, it was honoured.
        self.assertEqual(body['results'][0]['location']['postcodeStatus'], 'terminated')
        self.assertEqual(body['results'][0]['location']['postcodeTerminatedDate'], '1984-12')
        # ...and the 99 siblings that did NOT opt in are unaffected by it.
        self.assertTrue(all(r['status'] == 200 for r in body['results'][1:]))
        self.assertNotIn('postcodeStatus', body['results'][1]['location'])

    def test_integer_and_hostile_flag_types_also_survive(self):
        # Integer 1 failed identically to `true` before the fix; a dict is the
        # shape a fuzzing client sends and must simply read as False.
        self._stub_ddb_rows({'BR11HB': _NSPL_BR1_1HB, 'SW111AA': _NSPL_SW11_1AA})
        queries = [
            {'postcode': 'BR1 1HB', 'includeTerminated': 1},
            {'postcode': 'SW11 1AA', 'includeTerminated': {'nested': True}},
            {'postcode': 'SW11 1AA', 'includeTerminated': ['true']},
            {'postcode': 'SW11 1AA', 'includeTerminated': None},
        ]
        with self._no_network():
            resp = self._post(queries)

        self.assertEqual(resp['statusCode'], 200)
        body = json.loads(resp['body'])
        self.assertEqual(body['successCount'], 4)
        self.assertEqual(body['results'][0]['location']['postcodeStatus'], 'terminated')

    def test_one_exploding_query_does_not_abort_its_siblings(self):
        # audit L1b. resolve_query has several parameters that still do
        # `(query.get(x) or '').strip()` (compare, city, persona, postcode,
        # borough), so a JSON POST body of {"city": 123} still raises today.
        # That is deliberately left as pre-existing behaviour — but the blast
        # radius must be one slot, not the whole batch. Simulated here with a
        # synthetic raise so the test does not encode which parameter happens
        # to be brittle this week.
        self._stub_ddb_rows({'SW111AA': _NSPL_SW11_1AA})
        real_parse_weights = app.parse_weights

        def exploding_parse_weights(raw):
            if raw == 'synthetic-boom':
                raise RuntimeError('synthetic per-query failure')
            return real_parse_weights(raw)

        queries = [{'postcode': 'SW11 1AA', 'weights': 'synthetic-boom'}]
        queries += [{'postcode': 'SW11 1AA'} for _ in range(99)]

        with self._no_network(), \
             patch.object(app, 'parse_weights', exploding_parse_weights), \
             self.assertLogs(app.logger, level='ERROR') as logs:
            resp = self._post(queries)

        self.assertEqual(resp['statusCode'], 200)
        body = json.loads(resp['body'])
        self.assertEqual(body['successCount'], 99)
        self.assertEqual(body['errorCount'], 1)
        # Exactly the per-item shape the result-assembly loop already emits
        # for a 400 or a 404, so no client needs to learn a new envelope.
        self.assertEqual(
            body['results'][0],
            {'queryIndex': 0, 'status': 500, 'error': 'Internal server error'},
        )
        # The failure is diagnosable from CloudWatch...
        self.assertTrue(any('synthetic' in line for line in logs.output))
        # ...and from nowhere else. No traceback, no exception message, no
        # internal detail reaches the caller.
        self.assertNotIn('synthetic', resp['body'])
        self.assertNotIn('RuntimeError', resp['body'])

    def test_non_dict_query_is_a_per_item_400(self):
        # The pre-existing guard, pinned so the new try/except around
        # resolve_query cannot quietly turn a clear 400 into a vague 500.
        self._stub_ddb_rows({'SW111AA': _NSPL_SW11_1AA})
        with self._no_network():
            resp = self._post([{'postcode': 'SW11 1AA'}, 'not-an-object', None])

        self.assertEqual(resp['statusCode'], 200)
        body = json.loads(resp['body'])
        self.assertEqual(body['successCount'], 1)
        self.assertEqual(body['errorCount'], 2)
        self.assertEqual(body['results'][1]['status'], 400)
        self.assertEqual(body['results'][1]['error'], 'Query must be an object.')

    def test_results_stay_in_submission_order(self):
        # Callers zip results back onto their own input rows by position, so
        # the per-query error path must not reorder anything.
        self._stub_ddb_rows({'SW111AA': _NSPL_SW11_1AA})
        queries = [{'postcode': 'SW11 1AA'} for _ in range(20)]
        queries[7] = {'city': 'atlantis', 'borough': 'Wandsworth'}
        with self._no_network():
            resp = self._post(queries)

        body = json.loads(resp['body'])
        self.assertEqual([r['queryIndex'] for r in body['results']], list(range(20)))
        self.assertEqual(body['results'][7]['status'], 400)


class DdbClientTests(unittest.TestCase):
    """audit L2 + L3 — the shared DynamoDB client factory.

    These deliberately do NOT patch _get_ddb_client: it is the function under
    test. Every other DynamoDB test in this file stubs it out, which is what
    let both defects sit in a fully-covered file — a construction failure
    escaping _lookup_postcode_local's documented never-raises contract, and a
    60s/60s botocore default inside a 28s Lambda."""

    def setUp(self):
        self._saved_client = (app._DDB_CLIENT, app._DDB_IMPORT_FAILED)
        app._DDB_CLIENT = None
        app._DDB_IMPORT_FAILED = False
        self._saved_cache = (app._postcode_cache_get, app._postcode_cache_put)
        app._postcode_cache_get, app._postcode_cache_put = app._make_lru(512)
        self._saved_raster_cache = (app._raster_cache_get, app._raster_cache_put)
        app._raster_cache_get, app._raster_cache_put = app._make_lru(2048)
        self._saved_tables = (app.POSTCODE_TABLE, app.NOISE_RASTER_TABLE)
        app.POSTCODE_TABLE = 'london-flight-map-postcodes'
        app.NOISE_RASTER_TABLE = 'london-flight-map-noise-raster'
        self.addCleanup(self._restore_module_state)

    def _restore_module_state(self):
        app._DDB_CLIENT, app._DDB_IMPORT_FAILED = self._saved_client
        app._postcode_cache_get, app._postcode_cache_put = self._saved_cache
        app._raster_cache_get, app._raster_cache_put = self._saved_raster_cache
        app.POSTCODE_TABLE, app.NOISE_RASTER_TABLE = self._saved_tables

    @staticmethod
    def _patch_boto3_client(**kwargs):
        """Patch boto3.client itself — the call _get_ddb_client makes — rather
        than the factory around it."""
        import boto3

        return patch.object(boto3, 'client', **kwargs)

    def test_construction_failure_returns_none_instead_of_raising(self):
        # NoRegionError, a malformed endpoint override and a broken shared
        # config file all raise HERE, outside every `except (BotoCoreError,
        # ClientError)` the two lookup functions have.
        with self._patch_boto3_client(side_effect=RuntimeError('NoRegionError')):
            self.assertIsNone(app._get_ddb_client())
            self.assertIsNone(app._lookup_postcode_local('SW111AA'))
            self.assertIsNone(app._lookup_lden_raster('SW111AA'))

    def test_construction_failure_degrades_to_postcodes_io(self):
        # The behaviour that matters to a caller: the NSPL tier going dark
        # must be indistinguishable from a table miss.
        sentinel = {'postcode': 'SW11 1AA', 'admin_district': 'Wandsworth'}
        with self._patch_boto3_client(side_effect=RuntimeError('NoRegionError')), \
             patch.object(app, '_fetch_postcode', return_value=sentinel) as fetch:
            result = app.lookup_postcode('SW11 1AA')
        self.assertIs(result, sentinel)
        fetch.assert_called_once_with('SW111AA')

    def test_construction_failure_is_not_latched(self):
        # Deliberately unlike the ImportError, which IS latched. Construction
        # failures are usually environmental and often transient; latching one
        # would silently disable both DynamoDB tables for the whole ~15-minute
        # warm-container lifetime, which is exactly the failure this feature's
        # forward-compatible design makes hardest to notice.
        with self._patch_boto3_client(side_effect=RuntimeError('transient')):
            self.assertIsNone(app._get_ddb_client())
        self.assertFalse(app._DDB_IMPORT_FAILED)
        self.assertIsNone(app._DDB_CLIENT)

        recovered = MagicMock(name='ddb')
        with self._patch_boto3_client(return_value=recovered):
            self.assertIs(app._get_ddb_client(), recovered)

    def test_client_carries_bounded_timeouts(self):
        # audit L3. botocore defaults to 60s connect and 60s read; the
        # function's Timeout is 28s (backend/template.yaml), so a DynamoDB
        # stall used to blow the function timeout and return 502 instead of
        # quietly deferring to postcodes.io.
        captured = {}

        def _capture(service, **kwargs):
            captured['service'] = service
            captured.update(kwargs)
            return MagicMock(name='ddb')

        with self._patch_boto3_client(side_effect=_capture):
            self.assertIsNotNone(app._get_ddb_client())

        self.assertEqual(captured['service'], 'dynamodb')
        config = captured['config']
        self.assertEqual(config.connect_timeout, 1)
        self.assertEqual(config.read_timeout, 2)
        # total_max_attempts is a TOTAL (initial + retries), unlike
        # max_attempts which is the retry count — so this bound reads the same
        # whichever botocore retry mode is in force.
        attempts = config.retries['total_max_attempts']
        self.assertEqual(attempts, 2)
        # The arithmetic the comment in app.py claims: worst case must leave
        # room for the 5s postcodes.io fallback that follows a DDB failure.
        worst_case = attempts * (config.connect_timeout + config.read_timeout)
        self.assertLess(worst_case + 5, 28, 'DDB retry budget no longer fits the 28s timeout')

    def test_concurrent_cold_start_builds_exactly_one_client(self):
        # /v1/score/batch launches BATCH_PARALLELISM workers that now all
        # reach _get_ddb_client() on a cold container with no preceding I/O to
        # stagger them — the NSPL lookup is the first thing each worker does,
        # unlike the raster lookup which sat behind a ~200ms postcodes.io round
        # trip. boto3's module-level default session is documented as not
        # thread-safe. The sleep widens the window the double-checked lock
        # closes; without the lock this builds BATCH_PARALLELISM clients.
        built = []
        barrier = threading.Barrier(app.BATCH_PARALLELISM)

        def _slow_client(service, **kwargs):
            built.append(service)
            time.sleep(0.02)
            return MagicMock(name='ddb')

        clients = []

        def _worker():
            barrier.wait()
            clients.append(app._get_ddb_client())

        with self._patch_boto3_client(side_effect=_slow_client):
            threads = [threading.Thread(target=_worker) for _ in range(app.BATCH_PARALLELISM)]
            for t in threads:
                t.start()
            for t in threads:
                t.join()

        self.assertEqual(len(built), 1)
        self.assertEqual(len(clients), app.BATCH_PARALLELISM)
        self.assertEqual(len({id(c) for c in clients}), 1)

    def test_warm_path_reuses_the_cached_client(self):
        first = MagicMock(name='ddb')
        with self._patch_boto3_client(return_value=first):
            self.assertIs(app._get_ddb_client(), first)
        # boto3.client is un-patched now, so a second construction would build
        # a real client and this identity check would fail.
        self.assertIs(app._get_ddb_client(), first)

    def test_table_unset_still_short_circuits_before_any_client(self):
        # The forward-compatibility guarantee, re-asserted against the real
        # factory: POSTCODE_TABLE is unset in production today.
        app.POSTCODE_TABLE = ''
        with self._patch_boto3_client(side_effect=AssertionError('client built')):
            self.assertIsNone(app._lookup_postcode_local('SW111AA'))


class LruConcurrencyTests(unittest.TestCase):
    """audit L6 — _make_lru's get() tested membership and then called
    move_to_end as separate bytecode sequences, so a concurrent put() whose
    popitem evicted the LRU tail in between raised KeyError on the very key
    get() had just found. /v1/score/batch runs BATCH_PARALLELISM threads over
    these shared caches, and the escaping KeyError turned 100 resolvable
    queries into one 500."""

    def test_get_and_put_are_safe_under_concurrent_access(self):
        # maxsize 8 against 8 threads keeps the cache permanently full and
        # evicting on nearly every put — the state a sustained 100k-postcode
        # backfill puts the real 512-entry cache into, and the state that
        # holds the race window open.
        get, put = app._make_lru(8)
        errors = []
        deadline = time.monotonic() + 0.4

        def _hammer(tid):
            i = 0
            try:
                while time.monotonic() < deadline:
                    put(f'{tid}-{i}', {'v': i})   # unique key, forces eviction
                    put('hot', {'v': i})          # shared key, forces move_to_end
                    get('hot')                    # the call that used to raise
                    get(f'{tid}-{i}')
                    i += 1
            except Exception as exc:  # noqa: BLE001 — recording the race IS the test
                errors.append(f'{tid}: {exc!r}')

        threads = [threading.Thread(target=_hammer, args=(t,)) for t in range(8)]
        for t in threads:
            t.start()
        for t in threads:
            t.join()

        self.assertEqual(errors, [], f'LRU raced under concurrent access: {errors[:3]}')

    def test_none_is_still_never_cached(self):
        # The do-not-cache-None semantics must survive the locking change: a
        # cached None would re-serve a transient DDB throttle or a
        # postcodes.io blip as a sticky 404 for the warm-container lifetime.
        get, put = app._make_lru(4)
        put('k', None)
        self.assertIsNone(get('k'))
        put('k', {'v': 1})
        self.assertEqual(get('k'), {'v': 1})

    def test_eviction_is_still_least_recently_used(self):
        get, put = app._make_lru(2)
        put('a', 1)
        put('b', 2)
        get('a')      # 'a' is now the most recently used
        put('c', 3)   # so 'b' is the one evicted
        self.assertEqual(get('a'), 1)
        self.assertIsNone(get('b'))
        self.assertEqual(get('c'), 3)


class IndependentReviewRegressionTests(unittest.TestCase):
    """Regressions found by independent review of the 2026-07-25 fixes.

    Every case here is something a previous pass believed it had fixed. The
    signup outage ran for two and a half months because the suite asserted
    only that things fail correctly, never that they work — so each of these
    asserts the working behaviour, not the error path.
    """

    def setUp(self):
        self._served = app.local_postcode_served()
        self._table = app.POSTCODE_TABLE
        self._raster = app.NOISE_RASTER_TABLE
        self._client = app._DDB_CLIENT

    def tearDown(self):
        app._postcode_attribution.served = self._served
        app.POSTCODE_TABLE = self._table
        app.NOISE_RASTER_TABLE = self._raster
        app._DDB_CLIENT = self._client

    def _count_raster_getitems(self, query):
        """Run a query against a stub DDB and count raster GetItem calls."""
        calls = []

        class _Stub:
            def get_item(self, **kw):
                calls.append(kw['TableName'])
                return {}

        app._DDB_CLIENT = _Stub()
        app.NOISE_RASTER_TABLE = 'london-flight-map-noise-raster'
        # The 2026-08-03 quarantine means the raster is never looked up, so
        # without this every count here would be 0. Lifting it for the duration
        # keeps these two tests guarding what they were written to guard — the
        # de-duplication that stops ?compare=previous making four GetItems and
        # timing out into a 502. Rewriting them to expect 0 would have been the
        # easy way to green and would have quietly retired both guards, leaving
        # nothing to catch the regression when the tier is eventually restored.
        # The road metric no longer issues a GetItem of its own: it reads
        # roadLden off the SAME row the aircraft tier fetches, so one lookup
        # serves both and the counts below still cover both metrics — which is
        # the number that decides whether a request times out. This patched
        # _road_cache_get alongside _raster_cache_get until 2026-08-21, which
        # by then defeated a cache on a code path nothing reached; the function
        # behind it had been dead since 4e90cc0 merged the two lookups.
        with patch.object(app, '_raster_cache_get', lambda k: None), patch.object(
            app, 'RASTER_TIER_QUARANTINED', False):
            app.resolve_query(dict(query))
        return len([c for c in calls if 'raster' in c])

    def test_raster_lookup_is_not_repeated_within_one_score(self):
        # calc_score resolves the raster, then calls calc_postcode_quiet,
        # which used to resolve it AGAIN for the same postcode. _make_lru
        # never caches a negative, so a miss really did hit DynamoDB twice.
        # On a stall that doubling is what pushed a ?compare=previous request
        # past the 28s Lambda timeout into a 502.
        self.assertEqual(self._count_raster_getitems({'postcode': 'SW11 1AA'}), 1)

    def test_compare_previous_does_not_quadruple_raster_lookups(self):
        # ?compare=previous runs calc_score twice, so the duplication above
        # cost four GetItems per request rather than two.
        self.assertEqual(
            self._count_raster_getitems({'postcode': 'SW11 1AA', 'compare': 'previous'}), 2
        )


class RasterQuarantineTests(unittest.TestCase):
    """Guards the 2026-08-03 quarantine of the DEFRA raster tier.

    The defect these exist for was invisible to this suite for over a week,
    because it lived in DynamoDB rather than in any function: every unit test
    ran with no raster table configured, took the Haversine tier, and passed
    while production served something else entirely. So these tests stub the
    table with the values it genuinely holds, rather than with tidy fixtures.
    """

    # TW6 1AP — inside Heathrow Airport (Heathrow Villages ward, Hillingdon).
    HEATHROW_LAT, HEATHROW_LON = 51.472385, -0.450939
    # What london-flight-map-noise-raster actually stores for it. Not invented.
    HEATHROW_STORED_LDEN = 58.2

    def setUp(self):
        self._raster = app.NOISE_RASTER_TABLE
        self._client = app._DDB_CLIENT
        self._cache = (app._raster_cache_get, app._raster_cache_put)
        app._raster_cache_get, app._raster_cache_put = app._make_lru(16)

    def tearDown(self):
        app.NOISE_RASTER_TABLE = self._raster
        app._DDB_CLIENT = self._client
        app._raster_cache_get, app._raster_cache_put = self._cache

    def _serve_raster(self, lden):
        """Point the raster tier at a stub table holding exactly `lden` dB."""

        class _Stub:
            def get_item(self, **kw):
                return {'Item': {'ldenDb': {'N': str(lden)}}}

        app._DDB_CLIENT = _Stub()
        app.NOISE_RASTER_TABLE = 'london-flight-map-noise-raster'

    def test_airport_postcode_is_never_scored_as_quiet(self):
        """A postcode inside Heathrow must not score as a quiet place.

        Deliberately absolute rather than comparative. "Heathrow scores worse
        than Finsbury Park" PASSES on the broken data — 7.5 against 10.0 — and
        that is precisely why the collapse survived a week in production: the
        ordering stayed plausible while the magnitudes stopped meaning anything.
        The defect is magnitude, so the assertion has to be about magnitude.

        The stub serves the real stored value, so this returns 7.5 and fails
        unless the quarantine short-circuits the lookup. Clearing
        RASTER_TIER_QUARANTINED without first reloading the table turns it red.
        """
        self._serve_raster(self.HEATHROW_STORED_LDEN)
        quiet = app.calc_postcode_quiet(
            self.HEATHROW_LAT, self.HEATHROW_LON, 'london', postcode_clean='TW61AP'
        )
        self.assertLessEqual(
            quiet,
            3.0,
            f'Heathrow Airport scored {quiet}/10 for quiet. The raster tier serves '
            f'~{self.HEATHROW_STORED_LDEN} dB Lden there, against DEFRA Round 4 '
            f'contours above 75 dB near the runways.',
        )

    def test_legacy_nodata_fill_is_treated_as_a_miss(self):
        """A stored 35.0 must not be served as a measurement.

        89.5% of London postcodes lie outside DEFRA's aircraft contours, and the
        loader used to write 35.0 for every one of them so that the score came
        out at a perfect 10.0. That turned "not measured" into "quiet" and put
        98% of the city on one value.

        Safe to treat as a sentinel rather than a guess: the raster's minimum
        real value is 40.0 dB, so 35.0 cannot be a genuine sample. Asserted with
        the quarantine lifted, because otherwise this passes for the wrong reason
        — the short-circuit would return None whatever the table held.
        """
        self._serve_raster(35.0)
        with patch.object(app, 'RASTER_TIER_QUARANTINED', False):
            self.assertIsNone(
                app._lookup_lden_raster('E18BL'),
                'legacy 35.0 nodata fill was served as a real Lden reading',
            )
            # A real sample must still come through.
            self._serve_raster(58.2)
            self.assertEqual(app._lookup_lden_raster('TW61AP'), 58.2)

    def test_quiet_still_discriminates_across_london(self):
        """Quiet must not collapse onto a handful of values.

        Third instance of one defect class: growth once floored fourteen
        boroughs onto a single value, schools published two distinct sub-scores
        across all of London, and the raster reduced quiet to exactly two (7.5
        and 10.0). A component that cannot separate places is not measuring one.
        """
        places = [
            (51.472385, -0.450939),  # Heathrow
            (51.4700, -0.3600),      # Hounslow, under the approach
            (51.5665, -0.1058),      # Finsbury Park
            (51.4650, -0.1680),      # Battersea
            (51.4060, 0.0150),       # Bromley
        ]
        scores = {
            app.calc_postcode_quiet(la, lo, 'london', postcode_clean=None, raster_lden=None)
            for la, lo in places
        }
        self.assertGreaterEqual(
            len(scores),
            3,
            f'quiet produced only {len(scores)} distinct values across Heathrow to '
            f'Bromley: {sorted(scores)}',
        )

    def test_json_native_parameter_types_do_not_error(self):
        # A GET query string is always strings, but a batch POST body carries
        # native JSON types. Each of these raised AttributeError, which the
        # per-query batch guard then turned into an opaque 500 for that query.
        for label, query in [
            ('include as a JSON array', {'postcode': 'SW11 1AA', 'include': ['score', 'components']}),
            ('include as a number', {'postcode': 'SW11 1AA', 'include': 5}),
            ('compare as a JSON boolean', {'postcode': 'SW11 1AA', 'compare': True}),
            ('compare as a JSON array', {'postcode': 'SW11 1AA', 'compare': ['previous']}),
        ]:
            with self.subTest(label):
                _body, status = app.resolve_query(dict(query))
                self.assertEqual(status, 200)

    def test_include_as_json_array_actually_filters(self):
        # Not just "does not raise" — it must behave like the comma string.
        body, status = app.resolve_query(
            {'postcode': 'SW11 1AA', 'include': ['score']}
        )
        self.assertEqual(status, 200)
        self.assertIn('score', body)
        self.assertNotIn('components', body)

    def test_regions_and_sources_agree_on_provenance(self):
        # Keying postcodeResolver on POSTCODE_TABLE (config) while
        # build_sources keyed on actual service let two endpoints of the same
        # API contradict each other for the whole ~40-minute load window.
        app.POSTCODE_TABLE = 'london-flight-map-postcodes'
        event = {'requestContext': {'http': {'method': 'GET'}}, 'rawPath': '/v1/regions', 'headers': {}}

        for served in (False, True):
            with self.subTest(served=served):
                app._postcode_attribution.served = served
                raw = app.handle_regions(event)['body']
                credits_ons_in_sources = 'ONS' in app.build_sources()[2]
                claims_nspl_in_regions = 'NSPL' in raw
                self.assertEqual(claims_nspl_in_regions, credits_ons_in_sources)
                self.assertEqual(credits_ons_in_sources, served)


class LdenBandMappingTests(unittest.TestCase):
    """v3.6 dB → quiet curve, re-derived 2026-08-04.

    The bands this replaces were not merely mis-tuned. They were derived for
    DEFRA's *published reporting bands*, which begin at 55 dB, and then applied
    to the *raster*, which begins at 40.0. Two repo documents recorded the
    premise backwards — AUDIT_REPORT.md as "every DEFRA value is above 55 dB",
    BAND_MAPPING_ANALYSIS.md as "there is no 45-55 dB contour to score against"
    — and both are refuted by the GeoTIFF itself.

    Measured over all 180,983 live London postcode centroids on 2026-08-04:
    18,862 covered, spanning 40.0-73.0 dB, of which the old table scored
    15,173 (80.4%) at a flat 10.0. These tests exist so that cannot recur
    silently.
    """

    # Real samples, read off data/defra_lden_2022.tif. Not fixtures.
    HEATHROW = 58.20        # TW6 1AP
    HOUNSLOW_APPROACH = 59.29  # TW3 4DX
    BEDFONT_LOUDEST = 72.97    # TW14 9QP, loudest covered postcode in London
    KEW = 55.96             # TW9 1AA
    BARNES = 52.46          # SW13 9AA
    RASTER_MIN = 40.0       # the raster's true floor

    def test_who_guideline_anchors_the_ceiling(self):
        """10.0 means "at or below WHO's 45 dB aircraft guideline".

        Not "below DEFRA's 55 dB reporting threshold", which is a statement
        about which maps must be published, not about anyone's health.
        """
        self.assertEqual(app.lden_db_to_quiet(45.0), 10.0)
        self.assertEqual(app.lden_db_to_quiet(self.RASTER_MIN), 10.0)
        self.assertLess(app.lden_db_to_quiet(45.1), 10.0)

    def test_none_is_preserved_as_no_sample(self):
        """None must survive: the caller reads it as "no raster sample", which
        is what routes an uncovered postcode down to the Haversine tier."""
        self.assertIsNone(app.lden_db_to_quiet(None))

    def test_airport_is_not_scored_quiet(self):
        """The invariant scripts/check_score_sanity.py enforces against the
        live API, asserted here where it is cheap to run.

        The old table returned 7.5 for this exact value — an airport reading
        as "fairly quiet" — and that is the assertion the quarantine exists
        to hold until it passes.
        """
        self.assertLessEqual(app.lden_db_to_quiet(self.HEATHROW), 3.0)
        self.assertLessEqual(app.lden_db_to_quiet(self.HOUNSLOW_APPROACH), 3.0)
        self.assertEqual(app.lden_db_to_quiet(self.BEDFONT_LOUDEST), 0.0)

    def test_curve_does_not_collapse_the_measured_range(self):
        """The 40-55 dB range must produce many values, not one.

        This is the defect in one assertion. Those 15,173 postcodes carry
        genuine measurements spanning ~15 dB — roughly a tripling of perceived
        loudness — and the old table handed every one of them a flat 10.0.
        A tier that cannot separate places is not measuring one.
        """
        values = {app.lden_db_to_quiet(db) for db in
                  [40.0, 43.0, 46.0, 48.0, 50.0, 52.0, 54.0]}
        self.assertGreaterEqual(
            len(values), 5,
            f'the 40-55 dB range collapsed to {len(values)} distinct value(s): '
            f'{sorted(values)}. This is the 2026-08-03 defect returning.')

    def test_curve_is_monotonic_non_increasing(self):
        """Louder can never score quieter. Guards a mis-ordered band edge."""
        prev = 10.0
        db = 40.0
        while db <= 90.0:
            cur = app.lden_db_to_quiet(db)
            self.assertLessEqual(
                cur, prev, f'quiet rose from {prev} to {cur} at {db} dB')
            prev = cur
            db += 0.5

    def test_named_places_keep_their_relative_order(self):
        """Ordering across real London places, quietest to loudest."""
        ordered = [self.BARNES, self.KEW, self.HEATHROW,
                   self.HOUNSLOW_APPROACH, self.BEDFONT_LOUDEST]
        scores = [app.lden_db_to_quiet(d) for d in ordered]
        self.assertEqual(scores, sorted(scores, reverse=True),
                         f'Barnes→Bedfont did not descend: {scores}')

    def test_saturation_at_the_loud_end_is_bounded(self):
        """The known limitation, pinned so it cannot widen unnoticed.

        Everything at or above the 63 dB floor reads 0.0, which costs
        discrimination among the loudest 1.8% of covered postcodes. Accepted
        and disclosed in METHODOLOGY.md §4.6 — but if a future edit drops the
        floor much lower, that 1.8% grows and this test should be the thing
        that objects.
        """
        self.assertEqual(app.lden_db_to_quiet(63.0), 0.0)
        self.assertGreater(app.lden_db_to_quiet(62.0), 0.0,
                           'saturation reached below the documented 63 dB floor')


class RasterPlausibilityGuardTests(unittest.TestCase):
    """The read-side guard widened 2026-08-04 from `== 35.0` to a range.

    Equality only ever caught the one sentinel we happened to have written.
    Any other (0, -1, -9999) would have passed through and, under the old
    bands, scored a perfect 10.0 — this project's most-repeated defect,
    absence of measurement rendered as a favourable measurement.
    """

    def setUp(self):
        self._raster = app.NOISE_RASTER_TABLE
        self._client = app._DDB_CLIENT
        self._cache = (app._raster_cache_get, app._raster_cache_put)
        app._raster_cache_get, app._raster_cache_put = app._make_lru(16)

    def tearDown(self):
        app.NOISE_RASTER_TABLE = self._raster
        app._DDB_CLIENT = self._client
        app._raster_cache_get, app._raster_cache_put = self._cache

    def _serve_raster(self, lden):
        class _Stub:
            def get_item(self, **kw):
                return {'Item': {'ldenDb': {'N': str(lden)}}}

        app._DDB_CLIENT = _Stub()
        app.NOISE_RASTER_TABLE = 'london-flight-map-noise-raster'

    def test_sentinels_below_the_raster_floor_are_misses(self):
        """Asserted with the quarantine lifted — otherwise every case passes
        for the wrong reason, since the short-circuit returns None regardless
        of what the table holds."""
        for sentinel in (35.0, 0.0, -1.0, -9999.0, 39.9):
            with self.subTest(sentinel=sentinel):
                self._serve_raster(sentinel)
                with patch.object(app, 'RASTER_TIER_QUARANTINED', False):
                    self.assertIsNone(
                        app._lookup_lden_raster(f'X{sentinel}'),
                        f'{sentinel} was served as a genuine Lden reading')

    def test_the_rasters_true_minimum_is_still_a_valid_reading(self):
        """40.0 is a real DEFRA value, not a sentinel. Widening the guard must
        not have swallowed the quietest genuine samples."""
        self._serve_raster(40.0)
        with patch.object(app, 'RASTER_TIER_QUARANTINED', False):
            self.assertEqual(app._lookup_lden_raster('TESTMIN'), 40.0)

    def test_unexpected_sentinel_is_logged_but_known_fill_is_not(self):
        """An unexpected value should surface; the 35.0 we already know about
        should not spam the alarm channel on 89.5% of London's postcodes."""
        self._serve_raster(-9999.0)
        with patch.object(app, 'RASTER_TIER_QUARANTINED', False):
            with patch.object(app, 'logger') as log:
                app._lookup_lden_raster('WEIRD1')
                self.assertTrue(log.warning.called,
                                'implausible Lden passed without a warning')

        self._serve_raster(35.0)
        with patch.object(app, 'RASTER_TIER_QUARANTINED', False):
            with patch.object(app, 'logger') as log:
                app._lookup_lden_raster('KNOWN1')
                self.assertFalse(log.warning.called,
                                 'the known 35.0 fill should not alarm')


class CoreCitiesAuditTests(unittest.TestCase):
    """Regressions for the 2026-07-31 cross-city audit findings.

    Each of these is written to be able to FAIL. A guard that cannot go red is
    the failure mode that let preflight report green while running nothing, so
    the vocabulary test below deliberately feeds bad data and asserts it raises,
    rather than only asserting the good data passes.
    """

    def test_vocabulary_guard_rejects_off_table_token(self):
        # 'poor' is a valid TRANSPORT_SCORE key but not a SCHOOL_SCORE one, so
        # it is the natural thing to write and the one that silently scored 5.0
        # — better than the real worst band, 'mixed' at 3.
        self.assertNotIn('poor', app.SCHOOL_SCORE)
        self.assertEqual(app.SCHOOL_SCORE.get('poor', 5), 5)
        self.assertLess(app.SCHOOL_SCORE['mixed'], 5)

        bad = {'testcity': {'boroughs': {'Testville': {'schools': 'poor'}}}}
        with self.assertRaises(ValueError) as ctx:
            app.validate_borough_vocabulary(bad)
        self.assertIn('schools', str(ctx.exception))
        self.assertIn('Testville', str(ctx.exception))

    def test_vocabulary_guard_rejects_off_table_noise_band(self):
        """`impact` was unguarded until 2026-08-04 (audit finding 28).

        The most consequential field to miss, and the last one added. It feeds
        `IMPACT_TO_QUIET.get(bd['impact'], 5.0)`, so a plausible typo does not
        raise — it silently scores 5.0 on the product's headline component, and
        the direction is always the same: a severe-noise borough is *upgraded*
        to middling. Erring quiet is the one direction a noise product cannot
        afford, which is what makes this worse than the schools case above.
        """
        self.assertIn('impact', app._CATEGORICAL_FIELDS)
        # 'sever' is the natural mistype of the real worst band, and it scores
        # 5.0 against 'severe' at 0.0 — a 5-point silent upgrade.
        self.assertNotIn('sever', app.IMPACT_TO_QUIET)
        self.assertEqual(app.IMPACT_TO_QUIET.get('sever', 5.0), 5.0)
        self.assertLess(app.IMPACT_TO_QUIET['severe'], 5.0)

        bad = {'testcity': {'boroughs': {'Testville': {'impact': 'sever'}}}}
        with self.assertRaises(ValueError) as ctx:
            app.validate_borough_vocabulary(bad)
        self.assertIn('impact', str(ctx.exception))
        self.assertIn('Testville', str(ctx.exception))

    def test_every_scoring_lookup_table_is_actually_guarded(self):
        """The guard's coverage, not just its behaviour.

        `impact` was missing for months while three sibling fields were
        covered, and nothing detected that because every test asserted the
        guard's *logic* rather than its *scope*. This asserts the scope: any
        categorical borough field the scoring engine reads through a
        `.get(value, default)` lookup must appear in _CATEGORICAL_FIELDS.
        """
        for field in ('impact', 'transport', 'healthcare'):
            with self.subTest(field=field):
                self.assertIn(
                    field, app._CATEGORICAL_FIELDS,
                    f'{field} is read from borough data through a defaulting '
                    f'lookup but is not validated at import, so a typo in it '
                    f'scores the default instead of failing.')

    def test_vocabulary_guard_allows_absent_fields(self):
        # A city part-way through sourcing is a known, handled state. Only a
        # PRESENT-but-unrecognised value is an error.
        app.validate_borough_vocabulary(
            {'testcity': {'boroughs': {'Testville': {'avgPrice': 1, 'trend': 0.0}}}}
        )

    def test_shipped_data_passes_its_own_guard(self):
        app.validate_borough_vocabulary(app.CITIES)

    def test_regions_announces_every_scoreable_city(self):
        # The discovery endpoint was a hand-written two-city literal, so adding
        # Greater Manchester to CITIES produced an API that scored a city it
        # would not admit to supporting.
        event = {'requestContext': {'http': {'method': 'GET'}}, 'rawPath': '/v1/regions', 'headers': {}}
        body = json.loads(app.handle_regions(event)['body'])
        announced = {c['id'] for c in body['cities']}
        self.assertEqual(announced, set(app.CITIES))
        for entry in body['cities']:
            self.assertEqual(entry['boroughCount'], len(app.CITIES[entry['id']]['boroughs']))

    def test_city_without_history_declines_to_compare(self):
        # Returning the current dataset made ?compare=previous fabricate a
        # measured zero change, byte-identical to NYC's honest zero.
        #
        # hasHistory defaults to False, so this asserts the guarantee for ANY
        # future city rather than only the one that exposed the bug. A city
        # added without declaring a baseline must decline to compare.
        self.assertIsNotNone(app.previous_dataset('london'))
        self.assertIsNotNone(app.previous_dataset('nyc'))
        app.CITIES['testville'] = {
            'boroughs': {'Testville': {'avgPrice': 1, 'trend': 0.0, 'impact': 'low'}},
            'currency': 'GBP', 'name': 'Testville', 'country': 'United Kingdom',
            'postcodeFormat': 'n/a', 'postcodeResolver': lambda: 'n/a',
        }
        try:
            self.assertIsNone(app.previous_dataset('testville'))
        finally:
            del app.CITIES['testville']

    def test_every_city_that_declines_says_only_what_is_held(self):
        # Audit I-1, 2026-12-17: the reason read "Greater Manchester entered the
        # dataset after 2026-Q3", true while the previous quarter was Q2 and false
        # from the day the 2026-Q4 roll moved it (Manchester joined on 9 Aug, inside
        # Q3). A sentence about when a city joined goes stale at a quarter roll with
        # nothing to notice, so the reason may say only what is held, for every city.
        history_words = ('entered', 'exist', 'joined', 'added', 'after ')
        for city, cfg in app.CITIES.items():
            with self.subTest(city=city):
                borough = sorted(cfg['boroughs'])[0]
                body, status = app.resolve_query(
                    {'borough': borough, 'city': city, 'compare': 'previous'}
                )
                self.assertEqual(status, 200, body)
                if cfg.get('hasHistory'):
                    self.assertIn('comparison', body)
                    self.assertNotIn('comparisonUnavailable', body)
                    continue
                self.assertNotIn('comparison', body)
                reason = body['comparisonUnavailable']
                self.assertIn(f'No {app.PREVIOUS_VINTAGE} figures are held for {cfg["name"]}', reason)
                for word in history_words:
                    self.assertNotIn(word, reason.lower())
                growth = app._growth_breakdown_line(city)
                self.assertIn('No previous vintage is held for this city', growth)
                self.assertNotIn('exists', growth.split('. ')[-1])

    def test_include_comparison_keeps_the_reason_there_is_none(self):
        filtered = app.filter_response(
            {'comparisonUnavailable': 'why', 'score': 1}, {'comparison'}
        )
        self.assertIn('comparisonUnavailable', filtered)

    def test_live_resolution_distinguishes_measured_from_placeholder(self):
        # This test used to assert an unsourced borough scores exactly 5.0,
        # which recorded the DEFECT as the contract: 5.0 sits below London's
        # entire observed live range, so a data gap read as a bad place and
        # filling one field of four could push a city lower. As of 2026-08-09
        # an absent input has its weight redistributed instead, and a borough
        # with fewer than two inputs declines to score rather than inventing
        # one. The resolution field still carries the explanation.
        #
        # The assertion here WAS `min(london_live) > 5.0`, which was a proxy for
        # "no borough is sitting on the 5.0 placeholder" and worked only while
        # London's observed range happened to start above it. v3.7 broke the
        # proxy without touching the property: City of London now scores 4.8 on
        # three real inputs, because its crime RATE per resident is enormous in a
        # square mile with almost no residents. Re-baselining the number to 4.7
        # would have kept a test that passes for the wrong reason, so the
        # property itself is asserted instead - every borough scores from real
        # inputs, and the scores are not all the same constant.
        london_live = [
            app.get_live_score(bd) for bd in app.CITIES['london']['boroughs'].values()
        ]
        self.assertTrue(all(v is not None for v in london_live))
        self.assertGreater(len(set(london_live)), 1, 'live scores must vary, not be one constant')
        for name, bd in app.CITIES['london']['boroughs'].items():
            measured = app.live_component_scores(bd)
            self.assertGreaterEqual(
                len(measured), app._LIVE_MIN_FIELDS, f'{name} scores on fewer inputs than the floor'
            )

        sourced = app.CITIES['london']['boroughs']['Hounslow']
        self.assertEqual(app.live_resolution(sourced), 'measured')

        unsourced = {'avgPrice': 1, 'trend': 0.0}
        self.assertIsNone(app.get_live_score(unsourced))
        self.assertIn('unavailable', app.live_resolution(unsourced))
        # ONE measured input reads 'unavailable', not 'partial', and that
        # boundary moved on 2026-08-09. It used to be 'partial' because a
        # single input still produced a score, padded out by three 5.0
        # placeholders. There is now a floor of two: below it the component is
        # omitted from the response entirely, so 'partial' would describe a
        # number the caller never receives.
        self.assertIn('unavailable', app.live_resolution({'p8': 0.1}))
        self.assertIsNone(app.get_live_score({'p8': 0.1}))
        # TWO is the first count that publishes, and reads 'partial'.
        two = app.live_resolution({'p8': 0.1, 'crimeRate': 90})
        self.assertIn('partial', two)
        self.assertIsNotNone(app.get_live_score({'p8': 0.1, 'crimeRate': 90}))

        # But the legacy Ofsted band alone is NOT a measured schools input for an
        # English borough (changed 2026-08-03). It used to count, which is how the
        # City of London reported 'measured' while its schools input was the
        # retired editorial band and its crime rate was our own estimate. New York
        # is the reverse case: it has neither Ofsted nor DfE, so the curated tier
        # IS its source and still counts.
        #
        # Paired with a second input, because the floor of two would otherwise
        # collapse both branches to 'unavailable' and the test would pass
        # without distinguishing anything. With crimeRate present: an English
        # borough counts 1 (band ignored) and declines; New York counts 2 (band
        # IS its source) and publishes. That gap is the assertion.
        band_only = {'schools': 'good', 'crimeRate': 90}
        self.assertIn('unavailable', app.live_resolution(band_only))
        self.assertIsNone(app.get_live_score(band_only))
        self.assertIn('partial', app.live_resolution(band_only, english=False))
        self.assertIsNotNone(app.get_live_score(band_only, english=False))


class ProgressEightTests(unittest.TestCase):
    """Schools moved from Ofsted editorial bands to DfE Progress 8, 2023/24."""

    def test_anchors_are_absolute_not_cohort_relative(self):
        # The whole point: 0.0 is the national average and +/-1.0 is a full
        # grade per subject. Neither depends on which cities are loaded, which
        # is what makes the scale comparable across cities and vintages.
        self.assertEqual(app.school_score(0.0), 5.0)
        self.assertEqual(app.school_score(1.0), 10.0)
        self.assertEqual(app.school_score(-1.0), 0.0)
        self.assertEqual(app.school_score(2.0), 10.0)   # clamped
        self.assertEqual(app.school_score(-2.0), 0.0)   # clamped

    def test_nothing_clamps_on_real_data(self):
        # Observed LA Progress 8 runs -0.90 to +0.73 nationally, so a clamp
        # would mean the anchors are wrong for the data they have to carry.
        # Iterates CITIES rather than a hardcoded city list so the assertion
        # keeps holding as cities are added, instead of silently skipping them.
        vals = [
            app.school_score(b['p8'])
            for cfg in app.CITIES.values()
            for b in cfg['boroughs'].values()
            if b.get('p8') is not None
        ]
        # Derived, not hardcoded. This said `32` ("London's 33 less the City of
        # London") directly beneath a comment explaining that it iterates CITIES
        # so it keeps holding as cities are added - the iteration generalised
        # and the assertion did not, so adding Greater Manchester broke a test
        # that was written to survive exactly that.
        expected = sum(
            1
            for cfg in app.CITIES.values()
            for b in cfg['boroughs'].values()
            if b.get('p8') is not None
        )
        self.assertEqual(len(vals), expected)
        self.assertGreater(expected, 32, 'more than London alone should carry p8')
        self.assertNotIn(0.0, vals)
        self.assertNotIn(10.0, vals)

    def test_it_discriminates_where_the_ofsted_stock_did_not(self):
        # The Ofsted measure put 11 London boroughs on an identical 100% Good
        # or Outstanding. A schools input that cannot separate places carries
        # no signal, which is the defect this change exists to fix.
        new = {
            app.school_score(b['p8'])
            for b in app.LONDON_BOROUGHS.values() if b.get('p8') is not None
        }
        old = {
            app.SCHOOL_SCORE.get(b.get('schools'), 5)
            for b in app.LONDON_BOROUGHS.values()
        }
        # London used exactly two of the four bands, so the old input could
        # place 33 boroughs in 2 buckets. Progress 8 puts them in 25.
        self.assertEqual(len(old), 2)
        self.assertGreater(len(new), 10 * len(old))

    def test_falls_back_where_progress_8_cannot_exist(self):
        # New York has neither Ofsted nor DfE. It keeps the curated tier, and
        # CITY_PROVENANCE is what stops that being passed off as DfE.
        queens = app.NYC_BOROUGHS['Queens']
        self.assertIsNone(queens.get('p8'))
        self.assertIsNotNone(app.get_live_score(queens))
        self.assertIn('Progress 8', app.build_source_breakdown('london')['live'])
        # NYC's text does contain the string 'DfE' -- inside the disclaimer
        # 'NOT ONS, Home Office, DfE, TfL or NHS'. So assert on the claim, not
        # on the substring: NYC must not claim Progress 8, and must carry the
        # explicit negation.
        nyc_live = app.build_source_breakdown('nyc')['live']
        self.assertNotIn('Progress 8', nyc_live)
        self.assertIn('NOT ONS, Home Office, DfE', nyc_live)

    def test_city_of_london_has_no_progress_8(self):
        # Not in the DfE local-authority release at all — it has essentially no
        # secondary schools. Third field to hit the same measured/missing/not-
        # calculable distinction, alongside its suppressed ONS crime rate.
        self.assertIsNone(app.LONDON_BOROUGHS['City of London'].get('p8'))


if __name__ == '__main__':
    unittest.main()


class SiteApiGeometryParityTests(unittest.TestCase):
    """The consumer site and this Lambda must score quiet from identical geometry.

    They did not, for three months. METHODOLOGY records that the London corridors
    were trimmed on 2026-05-07 to their noise-relevant portions and audited
    against the DEFRA raster; the trim landed in index.html and in
    scripts/audit_flight_paths.py but never here. The API kept 85 waypoints
    across 12 corridors against the site's 50 across 10, so it scored noisier
    wherever they differed - 34.6% of London measured over 7,239 live postcodes,
    and noisier in 100% of the disagreements.

    Nothing could have caught it: the unit suites only ever read this module, and
    the Playwright suite only ever reads the site. Each half was self-consistent.
    This test is the only thing that looks at both.
    """

    def test_airport_noise_scale_matches_the_site(self):
        """The v3.8 footprint scales are duplicated in index.html and here.

        Both surfaces compute quiet from the same geometry, so a scale present
        on one side and not the other reproduces exactly the divergence this
        class exists to catch - and silently, because each side stays
        self-consistent. A Lambda cannot import from a script or an HTML file,
        so the copies are compared instead.
        """
        path = os.path.join(os.path.dirname(__file__), '..', '..', 'index.html')
        src = open(os.path.abspath(path), encoding='utf-8').read()
        i = src.index('const AIRPORT_NOISE_SCALE = {')
        blk = src[i:src.index('};', i)]
        site = {m.group(1): float(m.group(2))
                for m in re.finditer(r"(\w+): ([\d.]+)", blk)}
        self.assertTrue(site, 'could not parse AIRPORT_NOISE_SCALE out of index.html')
        self.assertEqual(
            site, app.AIRPORT_NOISE_SCALE,
            'index.html and the Lambda disagree on airport noise scales; '
            'the site and /v1/score will publish different quiet values',
        )

        m = re.search(r'const UNMAPPED_AIRPORT_SCALE = ([\d.]+);', src)
        self.assertIsNotNone(m, 'UNMAPPED_AIRPORT_SCALE missing from index.html')
        self.assertEqual(float(m.group(1)), app.UNMAPPED_AIRPORT_SCALE)

    def test_corridor_weight_matches_the_site(self):
        """v5.3 scales the corridor ladder by a fitted weight, in THREE places:
        calc_postcode_quiet here and both quiet ramps in index.html. A weight
        changed on one side only is a site/API divergence on every postcode near
        a corridor, invisible to either side on its own.
        """
        path = os.path.join(os.path.dirname(__file__), '..', '..', 'index.html')
        src = open(os.path.abspath(path), encoding='utf-8').read()
        m = re.search(r'const CORRIDOR_WEIGHT = ([\d.]+);', src)
        self.assertIsNotNone(m, 'CORRIDOR_WEIGHT missing from index.html')
        self.assertEqual(float(m.group(1)), app.CORRIDOR_WEIGHT)
        # Both site ramps must actually READ it; a constant nobody applies
        # would pass the comparison above while the ladder stayed at 1.0. Since
        # 2026-10-16 they read it through quietGeometry(), whose shared branch
        # supplies CORRIDOR_WEIGHT (a fitted US city supplies its own).
        self.assertEqual(src.count('noiseScore += qg.corridorWeight * pathPoints;'), 2)
        self.assertEqual(src.count('corridorWeight: CORRIDOR_WEIGHT,'), 1)
        self.assertNotRegex(src, r'PathDist < 1\) noiseScore \+= 4|PathScaled < 1\) \{\s*noiseScore \+= 4')

    def test_corridor_weight_reaches_the_quiet_score(self):
        """The weight must change the engine's answer, in proportion."""
        # Barnes: under the outer end of Heathrow's 27L/27R finals, and far
        # enough out that the 0 floor cannot bind and hide the proportion.
        lat, lon = 51.4700, -0.2400
        saved = app.CORRIDOR_WEIGHT
        try:
            app.CORRIDOR_WEIGHT = 0.0
            q0 = app.calc_postcode_quiet(lat, lon, 'london', raster_lden=None)
            app.CORRIDOR_WEIGHT = 1.0
            q1 = app.calc_postcode_quiet(lat, lon, 'london', raster_lden=None)
        finally:
            app.CORRIDOR_WEIGHT = saved
        qs = app.calc_postcode_quiet(lat, lon, 'london', raster_lden=None)
        self.assertGreater(q1, 0.0, 'test point is clamped at 0; pick one further out')
        self.assertGreater(q0, q1, 'a point under a final approach must lose quiet to the corridor term')
        self.assertAlmostEqual(qs, max(0.0, q0 - saved * (q0 - q1)), places=9)

    def test_airport_shape_matches_the_site(self):
        """v5.5 makes the airport term runway-shaped in THREE places, like the
        corridor weight above: calc_postcode_quiet here and both ramps in
        index.html. The constant, the axes and the two call sites are all
        compared, because a shape applied on one side only is a site/API
        divergence beside every runway.
        """
        path = os.path.join(os.path.dirname(__file__), '..', '..', 'index.html')
        src = open(os.path.abspath(path), encoding='utf-8').read()
        m = re.search(r'const AIRPORT_SHAPE_K = ([\d.]+);', src)
        self.assertIsNotNone(m, 'AIRPORT_SHAPE_K missing from index.html')
        self.assertEqual(float(m.group(1)), app.AIRPORT_SHAPE_K)
        m = re.search(r'const RUNWAY_AXIS_DEG = \{([^}]*)\};', src)
        self.assertIsNotNone(m, 'RUNWAY_AXIS_DEG missing from index.html')
        site = {k: float(v) for k, v in re.findall(r'(\w+): ([\d.]+)', m.group(1))}
        self.assertEqual(site, app.RUNWAY_AXIS_DEG)
        # Both ramps must READ it: a shape nobody applies passes the
        # comparisons above while the site keeps scoring a circle. Since
        # 2026-10-16 both call quietGeometry()'s airportKm, which shapes with
        # runwayShapedKm in the shared branch and, in a fitted US city, for an
        # airport with no lobes (the lookbehind skips the definition).
        self.assertEqual(src.count('qg.airportKm(lat, lon, ap, '), 2)
        self.assertEqual(len(re.findall(r'(?<!function )runwayShapedKm\(lat, lon, ap, ', src)), 2)
        self.assertIn('airportKm: (lat, lon, ap, km) => runwayShapedKm(lat, lon, ap, km),', src)

    def test_airport_distance_is_a_strip_not_a_circle(self):
        """Down the runway the distance is the plain one; beside it, K times."""
        lhr = next(ap for ap in app.CITY_GEOMETRY['london']['airports'] if ap['code'] == 'LHR')
        # Heathrow's axis is 89.7 deg true, so 10 km east is along it and
        # 10 km north is across it.
        east = (lhr['lat'], lhr['lon'] + 10 / (111.32 * math.cos(math.radians(lhr['lat']))))
        north = (lhr['lat'] + 10 / 111.2, lhr['lon'])
        for pt, factor, tol in ((east, 1.0, 1e-3), (north, app.AIRPORT_SHAPE_K, 1e-2)):
            plain = app.haversine_km(*pt, lhr['lat'], lhr['lon'])
            self.assertAlmostEqual(app.airport_distance_km(*pt, lhr) / plain, factor, delta=tol)
        # An airport with no axis keeps a circle, exactly.
        jfk = next(ap for ap in app.CITY_GEOMETRY['nyc']['airports'] if ap['code'] == 'JFK')
        self.assertNotIn('JFK', app.RUNWAY_AXIS_DEG)
        pt = (jfk['lat'] + 0.05, jfk['lon'] + 0.05)
        self.assertEqual(app.airport_distance_km(*pt, jfk), app.haversine_km(*pt, jfk['lat'], jfk['lon']))

    def test_airport_shape_reaches_the_quiet_score(self):
        """Beside a runway, the shaped term must read QUIETER than the circle."""
        # 8 km due north of Heathrow: as a circle that is 8 effective km, ladder
        # 3 plus the major-airport 2; across the axis it is K times further.
        lat, lon = 51.47 + 8 / 111.2, -0.4543
        saved = app.AIRPORT_SHAPE_K
        try:
            app.AIRPORT_SHAPE_K = 1.0
            circle = app.calc_postcode_quiet(lat, lon, 'london', raster_lden=None)
        finally:
            app.AIRPORT_SHAPE_K = saved
        shaped = app.calc_postcode_quiet(lat, lon, 'london', raster_lden=None)
        self.assertGreater(shaped, circle)

    def test_major_airport_registry_matches_the_site(self):
        """Site and Lambda must agree which airport earns the +2 bonus.

        They did not until 2026-08-11: the site hardcoded `JFK` for New York and
        `LHR` for everything else, so the bonus could not fire in ANY of the
        seven single-airport cities while CITY_GEOMETRY applied it - the site
        scored them 2 noise points quieter than the API within 15 km of their
        own airport.
        """
        path = os.path.join(os.path.dirname(__file__), '..', '..', 'index.html')
        src = open(os.path.abspath(path), encoding='utf-8').read()
        i = src.index('const MAJOR_AIRPORT = {')
        blk = src[i:src.index('};', i)]
        site = {m.group(1): (None if m.group(2) == 'null' else m.group(2).strip("'"))
                for m in re.finditer(r"(\w+): (null|'[A-Z]{3}')", blk)}
        lam = {c: g['major_airport'] for c, g in app.CITY_GEOMETRY.items()}
        self.assertEqual(site, lam, 'major-airport registries disagree')

    @staticmethod
    def _site_flight_paths():
        """Parse FLIGHT_PATHS out of index.html. Site stores [lon, lat]."""
        path = os.path.join(os.path.dirname(__file__), '..', '..', 'index.html')
        src = open(os.path.abspath(path), encoding='utf-8').read()
        i = src.index('const FLIGHT_PATHS = [')
        start = i + src[i:].index('[')
        depth = 0
        for j in range(start, len(src)):
            if src[j] == '[':
                depth += 1
            elif src[j] == ']':
                depth -= 1
                if depth == 0:
                    break
        block = src[start:j + 1]
        out = {}
        for m in re.finditer(r"name:\s*'([^']+)'(.*?)(?=name:\s*'|\Z)", block, re.S):
            pts = re.findall(
                r'\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]', m.group(2)
            )
            out[m.group(1)] = [(float(lat), float(lon)) for lon, lat in pts]
        return out

    def test_flight_path_geometry_matches_the_site(self):
        site = self._site_flight_paths()
        api = {
            p['name']: [(float(a), float(b)) for a, b in p['coords']]
            for p in app.CITY_GEOMETRY['london']['paths']
        }
        self.assertTrue(site, 'could not parse FLIGHT_PATHS out of index.html')

        only_api = sorted(set(api) - set(site))
        only_site = sorted(set(site) - set(api))
        self.assertEqual(
            only_api, [],
            f'corridors in the API but not the audited site geometry: {only_api}. '
            'The 2026-05-07 trim removed Approach N and Approach S; if they are '
            'back here, this module was edited without index.html.',
        )
        self.assertEqual(only_site, [], f'corridors on the site but missing here: {only_site}')

        for name in sorted(site):
            self.assertEqual(
                api[name], site[name],
                f'{name}: geometry differs between index.html and this module. '
                f'site has {len(site[name])} waypoints, API has {len(api[name])}. '
                'More waypoints here means the API scores noisier than the site '
                'for the same postcode.',
            )

    def test_heliports_match_the_site(self):
        """Rotary sites and their weights must match index.html.

        The site scored heliports and the Lambda did not, which was the last
        site/API divergence after the flight-path trim and covered 14.1% of
        Greater London. Ported 2026-08-03. The weights are derived from published
        movement counts, so a silent edit on one side is a scoring change on one
        surface only.
        """
        path = os.path.join(os.path.dirname(__file__), '..', '..', 'index.html')
        src = open(os.path.abspath(path), encoding='utf-8').read()
        i = src.index('const HELIPORTS = [')
        start = i + src[i:].index('[')
        depth = 0
        for j in range(start, len(src)):
            if src[j] == '[':
                depth += 1
            elif src[j] == ']':
                depth -= 1
                if depth == 0:
                    break
        block = src[start:j + 1]

        site = {}
        for m in re.finditer(r"\{\s*code:\s*'([^']+)',(.*?)\n        \}", block, re.S):
            body = m.group(2)
            co = re.search(r"coords:\s*\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]", body)
            bd = re.search(r"bands:\s*\[\s*(\d+)\s*,\s*(\d+)\s*\]", body)
            site[m.group(1)] = {
                'lat': float(co.group(2)),
                'lon': float(co.group(1)),
                'bands': (int(bd.group(1)), int(bd.group(2))),
            }
        self.assertTrue(site, 'could not parse HELIPORTS out of index.html')

        api = {h['code']: h for h in app.CITY_GEOMETRY['london']['heliports']}
        self.assertEqual(
            set(api), set(site),
            f'heliport sets differ: API only {sorted(set(api) - set(site))}, '
            f'site only {sorted(set(site) - set(api))}',
        )
        for code in sorted(site):
            self.assertAlmostEqual(api[code]['lat'], site[code]['lat'], places=4, msg=f'{code} lat')
            self.assertAlmostEqual(api[code]['lon'], site[code]['lon'], places=4, msg=f'{code} lon')
            self.assertEqual(
                tuple(api[code]['bands']), site[code]['bands'],
                f'{code}: band weights differ between site and API. These are derived '
                'from published movement counts; changing one side alone changes scores '
                'on one surface only.',
            )

    def test_nyc_declares_no_heliports_explicitly(self):
        """An empty list, not a missing key, so a typo fails loudly."""
        self.assertIn('heliports', app.CITY_GEOMETRY['nyc'])
        self.assertEqual(app.CITY_GEOMETRY['nyc']['heliports'], [])

    def test_airports_match_the_site(self):
        """Same guard for the airport list, which feeds the other half of quiet."""
        path = os.path.join(os.path.dirname(__file__), '..', '..', 'index.html')
        src = open(os.path.abspath(path), encoding='utf-8').read()
        i = src.index('const AIRPORTS = [')
        block = src[i:src.index('];', i)]
        site = {
            m.group(1): (float(m.group(3)), float(m.group(2)))
            for m in re.finditer(
                r"code:\s*'([A-Z]{3})'.*?coords:\s*\[\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)\s*\]",
                block, re.S,
            )
        }
        api = {a['code']: (a['lat'], a['lon']) for a in app.CITY_GEOMETRY['london']['airports']}
        self.assertEqual(set(api), set(site), 'airport sets differ between site and API')
        for code in sorted(site):
            self.assertAlmostEqual(api[code][0], site[code][0], places=4, msg=f'{code} lat')
            self.assertAlmostEqual(api[code][1], site[code][1], places=4, msg=f'{code} lon')


class CoverageNoticeTests(unittest.TestCase):
    """build_coverage turns the machine-readable *Resolution fields into a
    plain statement a consumer surface can show.

    The point is not cosmetic. 89.5% of London sits outside DEFRA's aircraft
    contours, so for most postcodes the quiet score is geometry, not a
    measurement. Reporting that only as quietResolution='postcode' means the
    limitation is stated in a field almost nobody reads.
    """

    def test_raster_hit_carries_no_notice(self):
        cov = app.build_coverage('raster', 'measured', 'measured')
        self.assertEqual(cov['notices'], [])
        self.assertTrue(cov['quiet']['measuredAtLocation'])

    def test_geometric_estimate_discloses_it_is_not_measured(self):
        cov = app.build_coverage('postcode', 'measured', 'measured')
        self.assertEqual(len(cov['notices']), 1)
        self.assertIn('not measured', cov['notices'][0])
        self.assertFalse(cov['quiet']['measuredAtLocation'])

    def test_borough_average_says_so(self):
        cov = app.build_coverage('borough', 'measured', 'measured')
        self.assertEqual(len(cov['notices']), 1)
        self.assertIn('borough-wide average', cov['notices'][0])

    # THE REAL SENTENCE, NOT THE BARE TOKEN (2026-09-11, audit I9).
    #
    # These two called build_coverage with the literal 'unavailable'. That was
    # what live_resolution returned when they were written; since the
    # 2026-08-09 wording change it returns a full sentence, so the branch under
    # test stopped being reachable in production and these kept passing on it.
    # A test that constructs its own input can pin a state the system no longer
    # produces - so the input is taken from live_resolution's own vocabulary.
    LIVE_UNAVAILABLE = (
        'unavailable — 1/4 inputs measured, too few to publish; '
        'the component is omitted and its weight redistributed'
    )
    ENV_UNAVAILABLE = (
        'unavailable — 1/3 inputs measured, too few to publish; '
        'the component is omitted and its weight redistributed'
    )

    def test_live_resolution_still_starts_with_the_token_this_matches_on(self):
        """The guard for the guard: build_coverage keys on a prefix, so a
        reworded live_resolution must not silently switch the notice off again.
        Reads the real function rather than a constructed string."""
        bd = {'crimeRate': None, 'p8': None, 'transport': None, 'healthcare': None}
        self.assertTrue(app.live_resolution(bd).startswith('unavailable'))
        self.assertTrue(app.env_resolution({}).startswith('unavailable'))

    def test_unavailable_liveability_is_disclosed_as_a_gap(self):
        # The Greater Manchester case: a uniform 5.0 read as a finding rather
        # than an absence of inputs.
        cov = app.build_coverage('raster', self.LIVE_UNAVAILABLE, 'measured')
        self.assertEqual(len(cov['notices']), 1)
        self.assertIn('omitted from the score', cov['notices'][0])
        self.assertNotIn('placeholder value', cov['notices'][0].split('It is not')[0])
        self.assertFalse(cov['live']['measuredAtLocation'])

    def test_unavailable_environment_is_disclosed_as_a_gap(self):
        """env was absent from `coverage` entirely until 2026-09-11 (audit I8),
        while being dropped from the score for 9 of 99 boroughs."""
        cov = app.build_coverage('raster', 'measured', self.ENV_UNAVAILABLE)
        self.assertEqual(len(cov['notices']), 1)
        self.assertIn('Environment inputs are unavailable', cov['notices'][0])
        self.assertFalse(cov['env']['measuredAtLocation'])
        self.assertEqual(cov['env']['basis'], self.ENV_UNAVAILABLE)

    def test_both_degraded_yields_both_notices(self):
        cov = app.build_coverage('postcode', self.LIVE_UNAVAILABLE, 'measured')
        self.assertEqual(len(cov['notices']), 2)

    def test_all_three_degraded_yields_three_notices(self):
        cov = app.build_coverage(
            'postcode', self.LIVE_UNAVAILABLE, self.ENV_UNAVAILABLE
        )
        self.assertEqual(len(cov['notices']), 3)

    def test_basis_is_always_reported_even_when_clean(self):
        # A field that appears only on failure trains readers to ignore its
        # absence, so 'measured' is stated too.
        cov = app.build_coverage('raster', 'measured', 'measured')
        self.assertEqual(cov['quiet']['basis'], 'raster')
        self.assertEqual(cov['live']['basis'], 'measured')


class RoadNoiseReportingTests(unittest.TestCase):
    """Road Lden is REPORTED, not scored, and absent means absent.

    DEFRA's road raster carries data for 92.2% of its grid (roads are
    everywhere) against the aircraft raster's 6.2% (contours are localised lobes
    around airports). So road noise does not inherit the coverage defect that
    quarantined the aircraft tier — but it inherits the same rule about missing
    values, which this codebase has broken more often than any other: a reading
    that was never taken must never surface as a favourable one.
    """

    def test_absent_reading_yields_no_key_at_all(self):
        # Not null, not a default. A numeric field carrying a placeholder is
        # exactly how "not measured" becomes "measured and fine".
        self.assertEqual(app.build_environment(None), {})
        self.assertEqual(app.build_environment({'lden': 55.0, 'roadLden': None}), {})

    def test_present_reading_is_reported_with_its_source(self):
        env = app.build_environment({'lden': None, 'roadLden': 62.14})
        self.assertEqual(env['roadNoiseLdenDb'], 62.1)
        self.assertIn('DEFRA', env['roadNoiseSource'])

    def test_implausible_road_value_is_dropped_not_reported(self):
        # The raster's real minimum is 40.0 dB. Anything below is a sentinel,
        # and a sentinel that sailed through would read as a silent street.
        self.assertIsNone(app.road_lden_from_row({'roadLden': 0.0}))
        self.assertIsNone(app.road_lden_from_row({'roadLden': 35.0}))
        self.assertEqual(app.road_lden_from_row({'roadLden': 40.0}), 40.0)

    def test_road_reading_does_not_enter_the_weighted_score(self):
        """Road Lden is STILL reported and not scored, after v3.9.

        Air quality and flood became scored on 2026-08-26; road noise did not,
        and is scheduled for v4.0 as part of a `quiet` noise composite with
        aircraft and rail. Kept as a live assertion rather than a note, because
        the expected component set moved underneath it and a test that only
        checked the old set would have gone green again the moment `env` was
        added for the wrong reason.
        """
        body, status = app.resolve_query({'borough': 'Hackney', 'city': 'london'})
        self.assertEqual(status, 200)
        self.assertEqual(
            set(body['components']), {'quiet', 'afford', 'growth', 'live', 'env'}
        )
        # The specific claim, independent of the component set: no road field
        # is a component. The READING is not asserted here - it comes off the
        # postcode noise row, so a borough-only query like this one has none,
        # and the sibling tests in this class that pass a postcode are where
        # its presence belongs.
        self.assertNotIn('road', ' '.join(body['components']).lower())

    def test_aircraft_floor_still_rejects_the_legacy_nodata_fill(self):
        # 89.5% of London currently holds the 35.0 fill written before
        # 2026-08-03. Treating it as a reading is what made every uncovered
        # postcode look like a successful raster hit.
        self.assertIsNone(app.lden_from_row({'lden': 35.0}))
        self.assertEqual(app.lden_from_row({'lden': 58.2}), 58.2)


class AirQualityReportingTests(unittest.TestCase):
    """DEFRA PCM background concentrations, reported alongside their guideline.

    Full UK coverage (254,905 cells, 0 missing at 60k sampled postcodes), so
    unlike the aircraft raster this carries a reading almost everywhere. The
    absent-means-absent rule still applies: a missing concentration must not
    surface as a clean one.
    """

    def test_absent_readings_produce_no_keys(self):
        self.assertEqual(app.build_environment({'no2': None, 'pm25': None}), {})

    def test_values_are_reported_with_the_who_guideline(self):
        env = app.build_environment({'no2': 33.42, 'pm25': 11.87})
        self.assertEqual(env['no2AnnualMeanUgm3'], 33.4)
        self.assertEqual(env['pm25AnnualMeanUgm3'], 11.9)
        # A bare concentration means nothing without a reference point.
        self.assertEqual(env['no2WhoGuidelineUgm3'], 10)
        self.assertEqual(env['pm25WhoGuidelineUgm3'], 5)
        # The source names its model and year: DEFRA's CMAQ-Urban from 2025 (PCM until 2024; 2026-12-01).
        self.assertIn('CMAQ-Urban', env['airQualitySource'])
        self.assertIn('2025', env['airQualitySource'])

    def test_one_pollutant_present_does_not_invent_the_other(self):
        env = app.build_environment({'no2': 22.0, 'pm25': None})
        self.assertIn('no2AnnualMeanUgm3', env)
        self.assertNotIn('pm25AnnualMeanUgm3', env)

    def test_air_quality_now_enters_the_weighted_score(self):
        """v3.9: air quality is SCORED, via `env`. This assertion is inverted.

        Until 2026-08-26 this test asserted the opposite, and its comment gave
        the reason: "scoring it would change every score ever returned". That
        was a true statement of the cost, not a permanent constraint, and v3.9
        pays it deliberately - with the 14-day integrator notice METHODOLOGY
        requires for any borough moving more than 0.5 points.

        Inverted rather than deleted. A test that asserts a lifted constraint
        does not merely stop being useful, it reads as evidence the constraint
        still holds - which is the exact shape of
        test_resolve_query_404_unchanged_for_non_london, correct when written
        and left asserting a defect for two days after the gate it described
        was removed.
        """
        body, status = app.resolve_query({'borough': 'Camden', 'city': 'london'})
        self.assertEqual(status, 200)
        self.assertEqual(
            set(body['components']), {'quiet', 'afford', 'growth', 'live', 'env'}
        )
        # The component is the composite, not the raw ratio, and it is derived
        # from the borough record rather than restated here - a literal would
        # have to be re-pinned on every vintage roll and would not detect the
        # component being computed from the wrong field.
        bd = app.CITIES['london']['boroughs']['Camden']
        self.assertAlmostEqual(
            body['components']['env'], round(app.get_env_score(bd) * 10) / 10, places=6
        )
        self.assertEqual(body['context']['environmentResolution'], 'measured')
        self.assertFalse(body['context']['environmentSingleInput'])


class PostcodeCityDerivationTests(unittest.TestCase):
    """A postcode alone must reach its own city, not default to London.

    WHY THIS EXISTS. `/v1/score?postcode=M1 1AE` answered
    "Borough not currently supported in london." in production for two days
    while CLAUDE.md, ROADMAP and METHODOLOGY all recorded postcode-level
    scoring as un-gated since 2026-08-10. The un-gating was real -
    `?city=manchester` with the same postcode scored 7.7 - but `city`
    defaulted to 'london' and nothing derived it from the resolved LAD, so
    the capability could not be reached without already knowing the answer.

    Nothing could catch it: check_score_sanity.py probes 16 LONDON postcodes,
    borough-score-parity compares boroughs by NAME, and every unit test that
    touched a postcode passed a city alongside it. This class is the guard,
    and it asserts on the DERIVED CITY rather than on "a score came back",
    because a London default returns a perfectly well-formed error.
    """

    # One postcode per city LAD_TO_BOROUGH covers. Deliberately central
    # postcodes: the point is the city join, not edge geography.
    PROBES = [
        ('N1 7SX', 'london'),
        ('M1 1AE', 'manchester'),
        ('B15 2TT', 'westmidlands'),
        ('LS1 4DY', 'westyorkshire'),
        ('S1 2HH', 'southyorkshire'),
        ('L1 8JQ', 'merseyside'),
        ('NE1 4ST', 'tyneandwear'),
        ('BS1 4DJ', 'bristol'),
        ('LE1 5WW', 'leicester'),
        ('TS1 2AZ', 'teesside'),
        ('NG1 5FS', 'nottingham'),
        ('CF10 1EP', 'cardiff'),
        # NR2 1NE is the postcode the Norwich report of 2026-09-26 was
        # reproduced on, when it was analysed against London's airports.
        ('NR2 1NE', 'norwich'),
    ]

    def test_every_city_resolves_from_a_postcode_alone(self):
        for postcode, expected_city in self.PROBES:
            with self.subTest(postcode=postcode):
                result = app.resolve_query({'postcode': postcode})
                body = result[0] if isinstance(result, tuple) else result
                self.assertNotIn(
                    'error',
                    body,
                    f'{postcode} did not resolve: {body.get("error")}',
                )
                self.assertEqual(
                    body['location']['city'],
                    expected_city,
                    f'{postcode} resolved to the wrong city',
                )

    def test_explicit_city_still_wins_over_the_derived_one(self):
        # The derivation must not take a choice away from the caller: a client
        # scoring a postcode against a named cohort keeps doing so.
        result = app.resolve_query({'postcode': 'M1 1AE', 'city': 'manchester'})
        body = result[0] if isinstance(result, tuple) else result
        self.assertEqual(body['location']['city'], 'manchester')

    def test_qualifier_inversion_is_absorbed_both_ways(self):
        # ONS and postcodes.io invert the qualifier, so the same authority
        # arrives as "City of Bristol" and "Bristol, City of". Bristol was the
        # single city the first version of the derivation still missed.
        self.assertEqual(
            app._norm_borough_key('Bristol, City of'),
            app._norm_borough_key('City of Bristol'),
        )
        self.assertEqual(
            app.normalise_borough('Bristol, City of', 'bristol'), 'City of Bristol'
        )


class EnvironmentComponentTests(unittest.TestCase):
    """The three environment ramps and the floor over them (methodology v4.0).

    NONE OF THIS WAS DIRECTLY COVERED BEFORE 2026-08-29. aq_to_score,
    flood_to_score, env_weights_for, env_component_scores, env_resolution and
    env_single_input had no unit test between them - v3.9 shipped a scoring
    component reached only through resolve_query, so a ramp could be rewritten
    and only a borough-level assertion somewhere else would notice. Road noise
    made that three ramps, so they get tested here.
    """

    # --- road, the v4.0 addition -----------------------------------------
    def test_road_ramp_hits_both_published_anchors(self):
        # 0% of postcodes over the WHO road guideline is the top of the scale;
        # every postcode over it is the bottom. Both ends are the natural limits
        # of a share, not observed values.
        self.assertEqual(app.road_to_score(0.0), 10.0)
        self.assertEqual(app.road_to_score(100.0), 0.0)

    def test_road_ramp_is_linear_between_the_anchors(self):
        self.assertAlmostEqual(app.road_to_score(50.0), 5.0, places=6)
        self.assertAlmostEqual(app.road_to_score(25.0), 7.5, places=6)

    def test_road_ramp_clamps_rather_than_going_negative(self):
        # A share cannot exceed 100, but a clamp that is not there is only
        # discovered by the value that needs it.
        self.assertEqual(app.road_to_score(140.0), 0.0)
        self.assertEqual(app.road_to_score(-5.0), 10.0)

    def test_road_ramp_reads_higher_exposure_as_a_lower_score(self):
        """METHODOLOGY 11.0: scores run higher = better, measurements do not.

        The share is a MEASUREMENT (higher = worse) and the score inverts it.
        Getting this backwards is the defect the extension shipped for months,
        where the longest bar marked the quietest row.
        """
        self.assertGreater(app.road_to_score(30.0), app.road_to_score(70.0))

    # --- the other two, previously untested ------------------------------
    def test_air_quality_ramp_hits_its_published_anchors(self):
        # WHO 2021 guideline -> 10, UK legal limit for NO2 (4x it) -> 0.
        self.assertEqual(app.aq_to_score(1.0), 10.0)
        self.assertEqual(app.aq_to_score(4.0), 0.0)
        self.assertEqual(app.aq_to_score(6.0), 0.0)

    def test_flood_ramp_hits_its_published_anchors(self):
        # 0% at EA Medium-or-High -> 10, the 10% `high` planning cut -> 0.
        self.assertEqual(app.flood_to_score(0.0), 10.0)
        self.assertEqual(app.flood_to_score(10.0), 0.0)
        self.assertEqual(app.flood_to_score(31.4), 0.0)

    # --- which inputs count ----------------------------------------------
    def test_component_scores_omit_an_absent_input_rather_than_defaulting(self):
        scores = app.env_component_scores({'airQualityWhoRatio': 2.0})
        self.assertEqual(set(scores), {'airQuality'})

    def test_component_scores_guard_on_the_continuous_field_not_the_band(self):
        """A band without its continuous field must not score.

        New York carries curated flood BANDS and no EA percentage; scoring the
        band would reintroduce the editorial tier v3.5 removed.
        """
        scores = app.env_component_scores({'flood': 'low', 'roadNoise': 'high'})
        self.assertEqual(scores, {})

    def test_a_string_does_not_score_through_the_arithmetic(self):
        # These arrive from JSON; isinstance is the guard, not truthiness.
        self.assertEqual(app.env_component_scores({'roadNoiseAboveWhoPct': '46.7'}), {})

    # --- the floor, raised to two at v4.0 --------------------------------
    def test_one_measured_input_is_below_the_floor(self):
        bd = {'airQualityWhoRatio': 1.5}
        self.assertEqual(app.env_weights_for(app.env_component_scores(bd)), {})
        self.assertIsNone(app.get_env_score(bd))

    def test_two_measured_inputs_clear_the_floor(self):
        bd = {'airQualityWhoRatio': 1.5, 'roadNoiseAboveWhoPct': 50.0}
        self.assertIsNotNone(app.get_env_score(bd))

    def test_weights_are_redistributed_in_proportion_not_equally(self):
        """The declared 45/35/20 must keep its meaning when one input is absent.

        With air and road only, air must stay the larger share at 45/80 =
        0.5625 - promoting the survivors to 50/50 would silently re-weight it.
        """
        w = app.env_weights_for({'airQuality': 1, 'roadNoise': 1})
        self.assertAlmostEqual(w['airQuality'], 0.45 / 0.80, places=6)
        self.assertAlmostEqual(w['roadNoise'], 0.35 / 0.80, places=6)
        self.assertAlmostEqual(sum(w.values()), 1.0, places=6)

    def test_full_composite_uses_the_declared_weights(self):
        bd = {
            'airQualityWhoRatio': 1.0,       # -> 10.0
            'roadNoiseAboveWhoPct': 100.0,   # -> 0.0
            'floodMediumOrHighPct': 0.0,     # -> 10.0
        }
        # 0.45*10 + 0.35*0 + 0.20*10 = 6.5
        self.assertAlmostEqual(app.get_env_score(bd), 6.5, places=6)

    # --- what the response says about itself -----------------------------
    def test_resolution_says_measured_only_when_all_three_are(self):
        bd = {'airQualityWhoRatio': 1.5, 'roadNoiseAboveWhoPct': 50.0,
              'floodMediumOrHighPct': 1.0}
        self.assertEqual(app.env_resolution(bd), 'measured')

    def test_resolution_is_partial_and_grammatical_at_two_of_three(self):
        bd = {'airQualityWhoRatio': 1.5, 'roadNoiseAboveWhoPct': 50.0}
        res = app.env_resolution(bd)
        self.assertTrue(res.startswith('partial'))
        self.assertIn('2/3', res)
        # Singular missing input, plural survivors. The v3.9 string said "the
        # measured one" unconditionally, wrong the moment there are two.
        self.assertIn('absent input is', res)
        self.assertIn('measured ones', res)

    def test_resolution_is_unavailable_below_the_floor(self):
        res = app.env_resolution({'airQualityWhoRatio': 1.5})
        self.assertTrue(res.startswith('unavailable'))
        self.assertIn('1/3', res)

    def test_single_input_flag_is_literal_to_its_name(self):
        """It must NOT fire for two-of-three, which the old expression did.

        `0 < len(scores) < len(_ENV_FIELDS)` agreed with the name only while
        _ENV_FIELDS had two entries. Road noise made it three, and a field
        called environmentSingleInput reporting True for a borough with two
        measured inputs is a published falsehood.
        """
        one = {'airQualityWhoRatio': 1.5}
        two = {'airQualityWhoRatio': 1.5, 'roadNoiseAboveWhoPct': 50.0}
        three = dict(two, floodMediumOrHighPct=1.0)
        self.assertTrue(app.env_single_input(one))
        self.assertFalse(app.env_single_input(two))
        self.assertFalse(app.env_single_input(three))
        self.assertFalse(app.env_single_input({}))

    def test_declared_weights_cover_every_declared_field_and_sum_to_one(self):
        self.assertEqual(set(app._ENV_WEIGHTS), set(app._ENV_FIELDS))
        self.assertAlmostEqual(sum(app._ENV_WEIGHTS.values()), 1.0, places=6)


class EnvironmentCityDerivationTests(unittest.TestCase):
    """/v1/environment must score aircraft noise with the RIGHT city's geometry.

    WHY THIS EXISTS. `handle_environment` called
    `calc_postcode_quiet(lat, lon, 'london', postcode_clean)` — the city as a
    string literal — for every coordinate in the United Kingdom, from the day
    the endpoint shipped (2026-08-06) until 2026-08-21. The endpoint is
    UNAUTHENTICATED and the public browser extension renders it as `10 − quiet`,
    so this was the most widely-readable number the product published.

    MEASURED, not reasoned about. M22 5RX sits 1.2 km from Manchester Airport's
    runway. The live endpoint returned `aircraftQuietEstimated: 10.0` — the top
    of the scale, "no aircraft noise at all". Manchester's own geometry gives
    2.0. Eight points of error on a ten-point scale.

    The direction matters more than the size: every term in calc_postcode_quiet
    is distance-gated, so the WRONG city's geometry cannot be loud. It has never
    heard of the airport you live under, so it reports quiet. This is the same
    defect as the `-0.4` phantom transport penalty, the `|| 'moderate'` fill
    layers and "No stations found within 1.5km" — an absence rendered as a
    measurement — and it is the fourth instance.

    A prior audit recorded this finding with the note "live impact NOT
    reproduced". It is reproduced here.
    """

    # 1.2 km from Manchester Airport. Verified live against postcodes.io:
    # M22 5RX, admin_district Manchester, LAD E08000003.
    MAN_LAT, MAN_LON = 53.3800, -2.2650
    MAN_LAD = 'E08000003'

    def test_derive_city_resolves_manchester_from_lad(self):
        self.assertEqual(app.derive_city(self.MAN_LAD, None), 'manchester')

    def test_derive_city_falls_back_to_borough_name(self):
        # The postcodes.io tier carries no LAD code, only the district name.
        # A code-only fix repairs the loaded tier and leaves this one on london.
        self.assertEqual(app.derive_city(None, 'Manchester'), 'manchester')

    def test_derive_city_absorbs_the_qualifier_inversion(self):
        # ONS writes "City of Bristol"; postcodes.io returns "Bristol, City of".
        self.assertEqual(app.derive_city(None, 'Bristol, City of'), 'bristol')

    def test_derive_city_returns_none_outside_every_city(self):
        # 68% of live UK postcodes, measured against NSPL. None, never a
        # default — the caller must decide what an unknown city means.
        self.assertIsNone(app.derive_city('E07000223', 'Adur'))

    def test_manchester_geometry_is_loud_where_london_geometry_is_silent(self):
        """The defect itself, stated as the gap between the two."""
        under_london = app.calc_postcode_quiet(
            self.MAN_LAT, self.MAN_LON, 'london', None, raster_lden=None
        )
        under_manchester = app.calc_postcode_quiet(
            self.MAN_LAT, self.MAN_LON, 'manchester', None, raster_lden=None
        )
        # London's geometry does not know MAN exists, so it reports perfection.
        self.assertEqual(under_london, 10.0)
        # Asserted as a GAP, not a figure: the ladder is allowed to be
        # recalibrated, and pinning a number would fail on an intended change
        # while still not proving the city was derived. Any count in an
        # assertion is scheduled staleness - and this one was: until v5.5 it
        # demanded a gap of 5 points, and the point sits 38 deg off MAN's
        # runway axis, INSIDE DEFRA's Manchester raster box on a blank cell,
        # i.e. measured below 49 dB (quiet >= 7.8). The circle's 3.4 was the
        # defect v5.5 fixed; the runway-shaped term reads 5.0. What this test
        # exists to prove is that Manchester's geometry HEARS the airport.
        self.assertLess(under_manchester, under_london)

    def test_union_fallback_hears_the_nearest_airport(self):
        """Outside every city, take the loudest geometry — never London's."""
        # Same Manchester coordinate. Even with NO city derived, the union must
        # not report silence, because Manchester's geometry is in it.
        union = app._quiet_across_all_geometry(self.MAN_LAT, self.MAN_LON, None)
        self.assertEqual(
            union,
            app.calc_postcode_quiet(
                self.MAN_LAT, self.MAN_LON, 'manchester', None, raster_lden=None
            ),
        )
        self.assertLess(union, 10.0)

    def test_union_reports_quiet_where_there_is_genuinely_no_airport(self):
        # Off the Cornish coast — beyond every ramp of every airport we hold.
        # 10.0 here is the right answer, not a fallback: distance gating means
        # a union cannot manufacture noise any more than it can hide it.
        self.assertEqual(app._quiet_across_all_geometry(50.15, -5.55, None), 10.0)

    def test_coverage_notice_names_no_city(self):
        # It read "about 10% of London postcodes" and was served verbatim for
        # every city. A coverage figure for one city, presented as this
        # postcode's own.
        self.assertNotIn('London', app._COVERAGE_NOTICES['postcode'])


class RoadLdenPlausibilityTests(unittest.TestCase):
    """The road plausibility check must be a RANGE, and fail in both directions.

    `lden_from_row` gained a ceiling on 2026-08-12. Its explicit mirror
    `road_lden_from_row` — eleven lines below it, reading the same row of the
    same table — did not, and kept a floor alone until 2026-08-21.

    GeoTIFF nodata here is ±3.4e38 and THE TWO SENTINELS HAVE OPPOSITE SIGNS:
    the London region export declares +3.4e38, every per-airport coverage
    -3.4e38. So a floor catches exactly one of them and publishes the other as
    a decibel reading on an unauthenticated endpoint.
    """

    def test_negative_sentinel_is_rejected(self):
        self.assertIsNone(app.road_lden_from_row({'roadLden': -3.4e38}, 'M1 1AE'))

    def test_positive_sentinel_is_rejected(self):
        # The direction the floor could not see. Red before 2026-08-21.
        self.assertIsNone(app.road_lden_from_row({'roadLden': 3.4e38}, 'M1 1AE'))

    def test_plausible_reading_survives_both_bounds(self):
        self.assertEqual(app.road_lden_from_row({'roadLden': 62.5}, 'M1 1AE'), 62.5)

    def test_absent_reading_is_none_not_zero(self):
        self.assertIsNone(app.road_lden_from_row({}, 'M1 1AE'))
        self.assertIsNone(app.road_lden_from_row(None, 'M1 1AE'))

    def test_dead_road_lookup_is_gone(self):
        # 60 lines, its own 2048-entry LRU, zero call sites, and a THIRD copy of
        # the floor that the 2026-08-12 ceiling never reached. Dead since
        # 4e90cc0 merged the road lookup into the aircraft tier's GetItem.
        self.assertFalse(hasattr(app, '_lookup_road_lden'))
        self.assertFalse(hasattr(app, '_road_cache_get'))


class RoadSurveyedQuietTests(unittest.TestCase):
    """A DEFRA zero is "surveyed, under 40 dB" - a quiet reading, not a gap.

    The road loader used to drop the mosaic's 0 cells with the sentinels, so
    2.0% of covered postcodes (11,281, all quiet) got no row and were told the
    noise had "not been measured". Since 2026-09-10 the loader writes the
    BOUND under roadLdenBelowDb and this publishes it as roadNoiseBelowDb.
    Audit I3 on the borough share, one tier down; see _ROAD_BELOW_MIN_DB.
    """

    def test_bound_is_published_under_its_own_key_never_as_a_reading(self):
        env = app.build_environment({'lden': None, 'roadLden': None, 'roadLdenBelow': 40.0})
        self.assertEqual(env['roadNoiseBelowDb'], 40.0)
        self.assertNotIn('roadNoiseLdenDb', env)
        # The reference and the source travel with the bound as with a figure.
        self.assertEqual(env['roadNoiseWhoGuidelineDb'], 53)
        self.assertIn('Surveyed', env['roadNoiseSource'])

    def test_a_reading_wins_when_both_are_present(self):
        # A row holds one or the other; if a stale marker ever coexists with a
        # reading, the reading is what DEFRA mapped and the bound is history.
        env = app.build_environment({'lden': None, 'roadLden': 56.3, 'roadLdenBelow': 40.0})
        self.assertEqual(env['roadNoiseLdenDb'], 56.3)
        self.assertNotIn('roadNoiseBelowDb', env)

    def test_bound_is_range_guarded_like_its_siblings(self):
        # A sentinel in this column is as publishable as in any other.
        self.assertIsNone(app.road_below_from_row({'roadLdenBelow': -3.4e38}))
        self.assertIsNone(app.road_below_from_row({'roadLdenBelow': 3.4e38}))
        self.assertIsNone(app.road_below_from_row({'roadLdenBelow': 0.0}))
        self.assertEqual(app.road_below_from_row({'roadLdenBelow': 40.0}), 40.0)
        self.assertEqual(app.build_environment({'roadLden': None, 'roadLdenBelow': 0.0}), {})

    WANDSWORTH = {'postcode': 'SW11 1PX', 'ladCode': 'E09000032', 'adminDistrict': 'Wandsworth'}
    CARDIFF = {'postcode': 'CF10 1EP', 'ladCode': 'W06000015', 'adminDistrict': 'Cardiff'}
    # Elmbridge: a real English LAD in no city Underflight covers.
    UNCOVERED = {'postcode': 'KT10 9AD', 'ladCode': 'E07000207', 'adminDistrict': 'Elmbridge'}

    def _environment(self, row, loc=WANDSWORTH):
        event = {'queryStringParameters': {'lat': '51.4613', 'lon': '-0.1673'}}
        with patch.object(app, 'reverse_geocode', return_value=loc), \
                patch.object(app, '_lookup_noise_row', return_value=row):
            res = app.handle_environment(event)
        self.assertEqual(res['statusCode'], 200)
        return json.loads(res['body'])

    def _road_notice(self, body):
        road = [n for n in body['notices'] if 'road' in n.lower()]
        self.assertEqual(len(road), 1, body['notices'])
        return road[0]

    def test_surveyed_quiet_notice_denies_the_absence_it_replaces(self):
        body = self._environment({'lden': None, 'roadLden': None, 'roadLdenBelow': 40.0})
        road = self._road_notice(body)
        self.assertIn('surveyed', road.lower())
        self.assertIn('40 dB', road)
        self.assertIn('quiet reading, not a missing one', road)
        self.assertNotIn('not been measured', road)

    # The absence notice is DERIVED per city (audit M12). It used to be one
    # sentence - "not been measured for this postcode, or is still being
    # loaded" - for every absence, and the test that stood here called it
    # "truthful for Wales, NYC": it was not. Cardiff is excluded from the
    # England-only coverage by name and will never be loaded.
    NO_ROW = {'lden': None, 'roadLden': None, 'roadLdenBelow': None}

    def test_no_row_in_a_covered_city_is_a_gap_in_the_load(self):
        road = self._road_notice(self._environment(self.NO_ROW))
        self.assertIn('not been loaded', road)
        self.assertIn('London', road)
        self.assertNotIn('still being loaded', road)
        self.assertNotIn('not been measured', road)

    def test_no_row_in_cardiff_names_the_england_only_coverage(self):
        # Derived, not declared: Cardiff's borough records carry no
        # roadNoiseAboveWhoPct, and that is what the branch reads.
        self.assertNotIn('roadNoise', app._env_inputs_present('cardiff'))
        road = self._road_notice(self._environment(self.NO_ROW, loc=self.CARDIFF))
        self.assertIn('Cardiff', road)
        self.assertIn('England-only', road)
        self.assertNotIn('loaded', road)
        self.assertNotIn('not been measured', road)

    def test_no_row_outside_every_city_says_so(self):
        self.assertIsNone(app.derive_city('E07000207', 'Elmbridge'))
        road = self._road_notice(self._environment(self.NO_ROW, loc=self.UNCOVERED))
        self.assertIn('outside all of them', road)
        self.assertNotIn('loaded', road)
        self.assertNotIn('not been measured', road)

    def test_absence_notice_follows_the_borough_records(self):
        # A city that GAINS road coverage changes its own sentence: the branch
        # keys on the records, so the day Cardiff's boroughs carry the field
        # the "England-only" sentence stops without anyone editing a list.
        stub = {'name': 'Cardiff', 'boroughs': {'x': {'roadNoiseAboveWhoPct': 12.0}}}
        with patch.dict(app.CITIES, {'cardiff': stub}):
            self.assertIn('not been loaded', app._road_absence_notice('cardiff'))
        self.assertIn('England-only', app._road_absence_notice('cardiff'))


class AircraftQuietCoverageTests(unittest.TestCase):
    """`aircraftQuietCoverage` names the basis of the aircraft figure, by machine.

    Until 2026-09-18 the extension decided its panel-wide caveat by matching
    the PHRASE "outside every city Underflight covers" in `aircraftQuietBasis`,
    with an e2e probe of the live endpoint standing guard over the wording -
    a caveat keyed on prose is how audit I12's caveat deleted itself. The
    field is set in the same branch that chooses the sentence, and this class
    holds the two together so the prose can change without the classifier
    silently returning null forever.
    """

    WANDSWORTH = RoadSurveyedQuietTests.WANDSWORTH
    UNCOVERED = RoadSurveyedQuietTests.UNCOVERED
    NO_ROW = {'lden': None, 'roadLden': None, 'roadLdenBelow': None, 'no2': None, 'pm25': None}

    def _environment(self, row, loc):
        event = {'queryStringParameters': {'lat': '51.4613', 'lon': '-0.1673'}}
        with patch.object(app, 'reverse_geocode', return_value=loc), \
                patch.object(app, '_lookup_noise_row', return_value=row):
            res = app.handle_environment(event)
        self.assertEqual(res['statusCode'], 200)
        return json.loads(res['body'])['environment']

    def test_measured_when_defra_has_the_postcode(self):
        env = self._environment(dict(self.NO_ROW, lden=61.2), self.WANDSWORTH)
        self.assertEqual(env['aircraftQuietCoverage'], 'modelled')
        self.assertIn('aircraftNoiseLdenDb', env)
        self.assertNotIn('aircraftQuietBasis', env)

    def test_city_when_estimated_from_the_resolved_citys_geometry(self):
        env = self._environment(self.NO_ROW, self.WANDSWORTH)
        self.assertEqual(env['aircraftQuietCoverage'], 'city')
        self.assertNotIn('outside every city', env['aircraftQuietBasis'])

    def test_outside_when_no_city_covers_the_postcode(self):
        env = self._environment(self.NO_ROW, self.UNCOVERED)
        self.assertEqual(env['aircraftQuietCoverage'], 'outside')
        # The prose the extension USED to match. Kept in step with the field
        # here, because panel.js still falls back to it for responses cached
        # before the field existed.
        self.assertIn('outside every city Underflight covers', env['aircraftQuietBasis'])

    def test_every_value_is_declared(self):
        for row, loc in ((dict(self.NO_ROW, lden=61.2), self.WANDSWORTH),
                         (self.NO_ROW, self.WANDSWORTH),
                         (self.NO_ROW, self.UNCOVERED)):
            self.assertIn(self._environment(row, loc)['aircraftQuietCoverage'],
                          app.AIRCRAFT_QUIET_COVERAGE)


class BadgeTests(unittest.TestCase):
    """The embeddable SVG badge - D2, 2026-08-21.

    This is the Walk Score mechanism: the badge is what puts a score on someone
    else's listing page, and it is the half of that playbook this product had
    skipped. It is served as an <img>, not a JS snippet, because property
    portals run strict CSP and a third-party script is the first thing blocked -
    the badge would silently fail on exactly the sites worth appearing on.

    It reuses resolve_query, so a badge cannot show a score /v1/score would not.
    """

    def _svg(self, params):
        return app.handle_badge({'queryStringParameters': params, 'path': '/badge'})

    def test_badge_score_equals_the_api_score(self):
        # The whole reason it calls resolve_query. If the badge ever grew its
        # own scoring path, a listing page could advertise a number the API
        # contradicts - and the badge is the copy the public sees.
        body, status = app.resolve_query({'postcode': 'SW11 1AA'})
        self.assertEqual(status, 200)
        expected = str(round(float(body['score']), 1))
        res = self._svg({'postcode': 'SW11 1AA'})
        self.assertEqual(res['statusCode'], 200)
        self.assertIn(f'>{expected}<', res['body'])
        # What a screen reader says names the score as a score (audit M-2, 2026-12-11: "Underflight SW11 1AA: 7.2").
        self.assertIn(f'aria-label="Underflight score for SW11 1AA: {expected} out of 10', res['body'])
        self.assertIn(f'<title>Underflight score for SW11 1AA: {expected} out of 10', res['body'])

    def test_unresolvable_postcode_still_returns_an_image(self):
        # A 404 with no body renders as a BROKEN IMAGE on a customer's page,
        # which is worse than an honest badge saying the area is not covered.
        # The status code still tells a machine what happened.
        res = self._svg({'postcode': 'ZZ99 9ZZ'})
        self.assertGreaterEqual(res['statusCode'], 400)
        self.assertTrue(res['body'].startswith('<svg'))
        self.assertIn('Not covered', res['body'])
        # Short cache: an uncovered postcode becomes covered when a city lands,
        # and a day-long cache would go on saying otherwise after it did.
        self.assertIn('max-age=300', res['headers']['Cache-Control'])

    def test_badge_is_script_inert_on_our_own_origin(self):
        # Served from the site's own origin since 2026-09-17, so an SVG opened as a
        # document shares the app's origin. Audit M-3, 2026-09-25: the CSP is
        # what keeps a future escaping regression from becoming script there,
        # on every branch - the covered one and the error ones.
        for params in ({'postcode': 'SW11 1AA'}, {'postcode': 'ZZ99 9ZZ'}, None):
            csp = self._svg(params)['headers'].get('Content-Security-Policy', '')
            self.assertIn("default-src 'none'", csp, params)
            self.assertNotIn('script-src', csp, params)

    def test_uncovered_badge_echoes_no_more_than_a_postcode(self):
        spoof = 'CALL 0800 000 000 FOR A BETTER SCORE'
        body = self._svg({'postcode': spoof})['body']
        self.assertIn('Not covered', body)
        self.assertNotIn('BETTER SCORE', body)
        self.assertIn(spoof.upper()[: app.BADGE_ECHO_MAX], body)

    def test_missing_postcode_is_a_badge_not_a_stack_trace(self):
        res = self._svg(None)
        self.assertEqual(res['statusCode'], 400)
        self.assertTrue(res['body'].startswith('<svg'))

    def test_postcode_is_xml_escaped(self):
        # AN SVG IS A SCRIPT-CAPABLE DOCUMENT. It is served from our origin and
        # embedded on third-party pages, so unescaped input here is stored XSS
        # on someone else's site wearing our domain. The postcode reaches the
        # SVG body on the not-covered path, which is the reachable one for
        # arbitrary input - a hostile postcode never resolves.
        res = self._svg({'postcode': '<script>alert(1)</script>'})
        # Case-insensitive: the postcode is upper-cased before it reaches the
        # SVG, so a literal-lowercase assertion passes even with escaping
        # removed. Checked with a regex rather than a substring for that reason.
        import re  # pylint: disable=import-outside-toplevel
        self.assertIsNone(
            re.search(r'<\s*script', res['body'], re.I),
            'an unescaped <script> reached the SVG body',
        )
        self.assertIn('&lt;', res['body'])

    def test_served_as_svg_with_nosniff(self):
        h = self._svg({'postcode': 'SW11 1AA'})['headers']
        self.assertTrue(h['Content-Type'].startswith('image/svg+xml'))
        # Without nosniff a browser may re-interpret the response, which for a
        # document type that can carry script is not a theoretical worry.
        self.assertEqual(h['X-Content-Type-Options'], 'nosniff')

    def test_long_cache_on_a_real_score(self):
        # Scores move quarterly; a badge on a busy listing page renders
        # constantly. Uncached, another site's traffic becomes our Lambda bill.
        h = self._svg({'postcode': 'SW11 1AA'})['headers']
        self.assertIn('max-age=86400', h['Cache-Control'])

    def test_dark_theme_changes_the_background_only(self):
        light = self._svg({'postcode': 'SW11 1AA'})['body']
        dark = self._svg({'postcode': 'SW11 1AA', 'theme': 'dark'})['body']
        self.assertNotEqual(light, dark)
        self.assertIn('#1c1c1c', dark)
        self.assertNotIn('#1c1c1c', light)

    def test_band_boundaries_do_not_leave_a_gap(self):
        # Every score in 0..10 must land in a band. A gap would render a badge
        # with no colour and no label - the absence-as-measurement shape.
        for tenth in range(0, 101):
            score = tenth / 10
            colour, label = app._badge_band(score)
            self.assertTrue(colour and label, f'no band for {score}')


class PerBoroughSourceLineTests(unittest.TestCase):
    """sources[] must describe the REQUESTED borough, not the city's union.

    _live_inputs_present asked whether ANY borough of the city holds an input,
    and _live_sources_line stamped the result on every response - so Broxtowe,
    whose row carries neither Progress 8 nor an ONS crime rate, was credited
    "Liveability (4 of 4 inputs): DfE ...; ONS Table C4 ..." while the same
    response's context.liveResolution said 2 of 4. Ten boroughs across the
    registry carried a DfE credit for data DfE never published about them:
    Broxtowe, Gedling and Rushcliffe (education is a county function held by
    the city borough alone) and Leicester's seven districts (same gap).

    City-level surfaces (build_batch_sources' union, /v1/changes) keep the
    any-borough behaviour deliberately: a claim about a city is a claim about
    what any of its boroughs measures. The per-borough claim is the one that
    was false.
    """

    def _live_line(self, sources):
        lines = [s for s in sources if isinstance(s, str) and s.startswith('Liveability')]
        self.assertEqual(len(lines), 1, f'expected one liveability line in {sources}')
        return lines[0]

    def test_broxtowe_is_not_credited_with_dfe_or_ons(self):
        body, status = app.resolve_query({'borough': 'Broxtowe', 'city': 'nottingham'})
        self.assertEqual(status, 200)
        line = self._live_line(body['sources'])
        # Broxtowe's row: p8 None, crimeRate None, transport + healthcare set.
        self.assertNotIn('DfE', line,
                         'Broxtowe has no Progress 8 figure; crediting DfE here '
                         'contradicts context.liveResolution in the same body')
        self.assertNotIn('Table C4', line)
        self.assertIn('2 of 4', line)
        self.assertIn('NaPTAN', line)
        self.assertIn('NHS Organisation Data Service', line)

    def test_the_city_borough_keeps_its_dfe_credit(self):
        # The fix must not strip a credit that is TRUE: the City of Nottingham
        # row holds p8 and crimeRate, so its line names all four.
        body, status = app.resolve_query(
            {'borough': 'City of Nottingham', 'city': 'nottingham'})
        self.assertEqual(status, 200)
        line = self._live_line(body['sources'])
        self.assertIn('DfE', line)
        self.assertIn('Table C4', line)
        self.assertIn('4 of 4', line)

    def test_source_line_agrees_with_live_resolution_everywhere(self):
        # The general form of the Broxtowe case, across every city that uses
        # the computed line: the measured-input count in the sources sentence
        # must equal the count context.liveResolution reports for that borough.
        # London and NYC use hand-written source lists and are exempt by
        # construction (no line starts 'Liveability').
        for city, cfg in app.CITIES.items():
            for borough in cfg['boroughs']:
                with self.subTest(city=city, borough=borough):
                    body, status = app.resolve_query({'borough': borough, 'city': city})
                    self.assertEqual(status, 200)
                    lines = [s for s in body['sources']
                             if isinstance(s, str) and s.startswith('Liveability')]
                    if not lines:
                        continue
                    # liveResolution is prose: 'measured', or
                    # 'partial|unavailable ... N/4 inputs measured ...'.
                    reported = body['context']['liveResolution']
                    if reported == 'measured':
                        counted = 4
                    else:
                        found = re.search(r'(\d)/4 inputs measured', reported)
                        self.assertIsNotNone(found, f'unparseable: {reported}')
                        counted = int(found.group(1))
                    self.assertIn(
                        f'{counted} of 4', lines[0],
                        'the sources sentence claims a different input count '
                        'from context.liveResolution in the same response')

    def test_batch_union_keeps_city_level_wording(self):
        # The batch header's sources cover MANY results, so the any-borough
        # union is the honest city-level claim there. bd=None must therefore
        # keep the old behaviour.
        line = app._live_sources_line('nottingham')
        self.assertIn('4 of 4', line)
        self.assertIn('DfE', line)


class IncludeFilterCoverageTests(unittest.TestCase):
    """?include= must never strip the coverage caveats.

    build_coverage's docstring promises coverage "on every response, not only
    degraded ones", but 'coverage' was missing from RESPONSE_FIELDS - so any
    ?include= request silently dropped every coverage notice, including the
    plain-English "this component is a placeholder, do not read it as average"
    caveat. A filter an integrator uses to slim a payload must not be able to
    remove the sentence that keeps the payload honest, which is exactly why
    sources already sits in filter_response's always-kept set.
    """

    def test_include_score_still_carries_coverage(self):
        body, status = app.resolve_query(
            {'borough': 'Hackney', 'city': 'london', 'include': 'score'})
        self.assertEqual(status, 200)
        self.assertIn('score', body)
        self.assertIn(
            'coverage', body,
            '?include=score stripped the coverage block - the caveat surface '
            'must survive every include filter, like sources does')
        self.assertIn('notices', body['coverage'])

    def test_coverage_is_a_known_response_field(self):
        # parse_include intersects with RESPONSE_FIELDS, so a field absent from
        # it cannot even be requested by name - the docstring's "every
        # response" was unreachable through any ?include= at all.
        self.assertIn('coverage', app.RESPONSE_FIELDS)


class AirQualityPlausibilityTests(unittest.TestCase):
    """no2/pm25 need a RANGE guard - the FOURTH member of the drift family.

    lden_from_row gained a ceiling on 2026-08-12, road_lden_from_row not until
    2026-08-21, and the air-quality pair on the SAME DynamoDB row kept a
    floor-only guard (`>= 0`) until 2026-08-24 - so +3.4e38, the positive
    GeoTIFF nodata shape the other two fields are guarded against, was
    publishable as an annual-mean concentration on an unauthenticated
    endpoint. Mirrored code is correct when written and breaks when the first
    copy changes; the fix is ONE guard, not a fourth copy.
    """

    def test_positive_sentinel_is_rejected_not_published(self):
        # The direction the `>= 0` floor could not see. Red before 2026-08-24.
        env = app.build_environment({'no2': 3.4e38, 'pm25': 3.4e38}, 'M1 1AE')
        self.assertNotIn('no2AnnualMeanUgm3', env)
        self.assertNotIn('pm25AnnualMeanUgm3', env)
        # Two rejected readings must not leave the source credit behind -
        # attribution with no values is the inverse absence-as-measurement.
        self.assertNotIn('airQualitySource', env)

    def test_negative_sentinel_is_still_rejected(self):
        env = app.build_environment({'no2': -3.4e38, 'pm25': -9999.0})
        self.assertEqual(env, {})

    def test_genuine_grid_extremes_survive_both_bounds(self):
        # Measured off the 2022 PCM grids (254,905 cells each): NO2 spans
        # 0.42-36.33 ug/m3, PM2.5 1.72-13.55. The bounds must not swallow the
        # dirtiest or the cleanest genuine cell.
        env = app.build_environment({'no2': 36.33, 'pm25': 1.72})
        self.assertEqual(env['no2AnnualMeanUgm3'], 36.3)
        self.assertEqual(env['pm25AnnualMeanUgm3'], 1.7)

    def test_implausible_value_warns_someone(self):
        # An unexpected out-of-range value is a data problem a human should
        # see, exactly as the two Lden guards already behave.
        with patch.object(app, 'logger') as log:
            app.build_environment({'no2': 9999.0, 'pm25': None}, 'M1 1AE')
        self.assertTrue(log.warning.called,
                        'an implausible concentration passed without a warning')

    def test_all_four_fields_route_through_the_single_guard(self):
        # The family drifted BECAUSE each field owned a copy. This pins the
        # structure the fix chose: one range guard, four thin callers, so a
        # future bound lands on all four fields or none.
        calls = []
        original = app._plausible_from_row

        def spy(row, key, *args, **kwargs):
            calls.append(key)
            return original(row, key, *args, **kwargs)

        with patch.object(app, '_plausible_from_row', side_effect=spy):
            app.lden_from_row({'lden': 55.0})
            app.road_lden_from_row({'roadLden': 55.0})
            app.build_environment({'no2': 12.0, 'pm25': 8.0})
        self.assertLessEqual({'lden', 'roadLden', 'no2', 'pm25'}, set(calls))


class BatchDeadlineTests(unittest.TestCase):
    """A stalled resolver must cost the batch its TAIL, not the whole response.

    /v1/score/batch runs up to 100 queries through a pool of 10, and each can
    spend a 5s postcodes.io timeout. When that upstream stalls, 100 queries at
    10-a-time is 50s of wall clock against a 28s Lambda ceiling - so ALL 100
    answers, including the ones already computed, were thrown away as a raw
    504. run_one now refuses to START an item once the invocation deadline
    (minus a margin for the in-flight tail and response assembly) has passed,
    and the refused item SAYS it was never attempted - a partial batch where
    absence is labelled, never rendered as a scored result.

    The stall is stubbed and the margin patched to zero, so these prove the
    mechanism without a network or a 28-second test.
    """

    class _Ctx:
        """The two methods of a Lambda context this feature reads."""

        def __init__(self, remaining_ms):
            self._remaining = remaining_ms

        def get_remaining_time_in_millis(self):
            return self._remaining

    def _batch(self, queries, ctx):
        event = {'httpMethod': 'POST', 'body': json.dumps({'queries': queries})}
        result = app.handle_batch(event, ctx)
        self.assertEqual(result['statusCode'], 200,
                         'a deadline must produce a partial 200, never a 5xx')
        return json.loads(result['body'])

    def test_items_past_the_deadline_say_never_attempted(self):
        # Sequential (parallelism 1), 0.2s stall per item, 0.5s of budget:
        # some items run, the tail must be refused BEFORE its resolver runs.
        attempted_queries = []

        def slow_resolver(query):
            attempted_queries.append(query)
            time.sleep(0.2)
            return {'error': 'stalled'}, 502

        with patch.object(app, 'BATCH_PARALLELISM', 1),              patch.object(app, '_BATCH_DEADLINE_MARGIN_S', 0.0),              patch.object(app, 'resolve_query', side_effect=slow_resolver):
            body = self._batch([{'postcode': f'E{i} 1AA'} for i in range(6)],
                               self._Ctx(500))

        refused = [r for r in body['results'] if r.get('notAttempted')]
        self.assertGreater(len(attempted_queries), 0,
                           'the deadline fired before anything ran')
        self.assertGreater(len(refused), 0, 'the deadline never fired')
        self.assertEqual(len(attempted_queries) + len(refused), 6)
        for r in refused:
            # Structured, honest, and NOT a 200: absence must not be able to
            # render as a scored result anywhere downstream.
            self.assertNotEqual(r['status'], 200)
            self.assertIs(r['notAttempted'], True)
            self.assertIn('never attempted', r['error'])
        self.assertEqual(body['errorCount'], 6)
        self.assertEqual(body['notAttemptedCount'], len(refused))

    def test_exhausted_budget_refuses_without_calling_the_resolver(self):
        # Through handler(), proving the context is threaded from the real
        # entry point and that a refused item costs no upstream call at all.
        called = []

        def resolver(query):
            called.append(query)
            return {'score': 5.0}, 200

        with patch.object(app, '_BATCH_DEADLINE_MARGIN_S', 0.0),              patch.object(app, 'resolve_query', side_effect=resolver):
            result = app.handler(
                {'httpMethod': 'POST',
                 'body': json.dumps({'queries': [{'postcode': 'E1 1AA'}]})},
                self._Ctx(0))
        body = json.loads(result['body'])
        self.assertEqual(called, [])
        self.assertIs(body['results'][0]['notAttempted'], True)
        self.assertEqual(body['successCount'], 0)

    def test_without_a_deadline_every_item_is_attempted(self):
        # Unit tests and direct invocations pass context=None; behaviour there
        # must be exactly the pre-deadline behaviour.
        seen = []

        def resolver(query):
            seen.append(query)
            return {'score': 5.0}, 200

        with patch.object(app, 'resolve_query', side_effect=resolver):
            body = self._batch([{'postcode': 'E1 1AA'}] * 3, None)
        self.assertEqual(len(seen), 3)
        self.assertEqual(body['successCount'], 3)
        self.assertNotIn('notAttemptedCount', body)

    def test_generous_budget_changes_nothing(self):
        def resolver(query):
            return {'score': 5.0}, 200

        with patch.object(app, 'resolve_query', side_effect=resolver):
            body = self._batch([{'postcode': 'E1 1AA'}] * 3, self._Ctx(60000))
        self.assertEqual(body['successCount'], 3)
        self.assertNotIn('notAttemptedCount', body)


class TieBreakRoundingTests(unittest.TestCase):
    """round_1dp is the single holder of how a .x5 tie breaks.

    It exists because there are TWO holders of every score: this Lambda and
    index.html, which recomputes the same numbers client-side. Python's round()
    takes halves to even and JavaScript's Math.round() takes halves towards
    +infinity, so an exact tie is the one input on which the two disagree by
    construction - and site/API divergence is a defect this repo has shipped
    three times. Nothing tested the tie-break until the 2023/24 Progress 8 roll
    put Bath and North East Somerset exactly on one.
    """

    def test_halves_go_away_from_zero_not_to_even(self):
        # The four that Python's round() would send the OTHER way. Each is a
        # real half; 5.85 is the value BANES's declared weights produce.
        self.assertEqual(app.round_1dp(5.85), 5.9)
        self.assertEqual(app.round_1dp(0.25), 0.3)
        self.assertEqual(app.round_1dp(8.45), 8.5)
        self.assertEqual(app.round_1dp(2.05), 2.1)

    def test_matches_javascript_math_round_on_negatives(self):
        # Math.round(-2.5) is -2, NOT -3: it takes halves towards +infinity
        # rather than away from zero. index.html rounds every mirrored score
        # this way, so matching it is the whole point of the helper.
        self.assertEqual(app.round_1dp(-0.25), -0.2)
        self.assertEqual(app.round_1dp(-1.55), -1.5)

    def test_ordinary_values_are_unaffected(self):
        for raw, want in ((6.34, 6.3), (6.36, 6.4), (0.0, 0.0), (10.0, 10.0)):
            self.assertEqual(app.round_1dp(raw), want, raw)

    def test_every_published_score_is_on_the_one_decimal_grid(self):
        """A tie must never escape as a second decimal place."""
        for city_id, cfg in app.CITIES.items():
            for name in cfg['boroughs']:
                for persona in app.PERSONAS.values():
                    result = app.calc_score(name, city_id, persona)
                    values = [result['score']] + list(result['components'].values())
                    for v in values:
                        self.assertEqual(
                            round(v * 10), v * 10, f'{city_id}/{name} -> {v}'
                        )

    def test_a_complete_borough_is_not_moved_by_redistribution(self):
        """The defect this helper and live_weights_for were paired to fix.

        Renormalising a COMPLETE set of weights is arithmetically a no-op and
        was not one in floating point: the declared weights sum to
        0.9999999999999999, so dividing through by that total lifted BANES from
        exactly 5.85 to 5.850000000000001 and published 5.9 off float noise.
        Asserted on the weights themselves so it fails whichever way a future
        edit breaks it.
        """
        complete = {f: 1.0 for f in app._LIVE_FIELDS}
        self.assertEqual(app.live_weights_for(complete), dict(app._LIVE_WEIGHTS))
        # And an incomplete set must STILL be redistributed in proportion.
        partial = app.live_weights_for({'crimeRate': 1.0, 'transport': 1.0})
        self.assertAlmostEqual(sum(partial.values()), 1.0)
        self.assertAlmostEqual(partial['crimeRate'] / partial['transport'], 0.30 / 0.25)


class ProvenanceVintageTests(unittest.TestCase):
    """No city may publish a Progress 8 vintage other than the one we serve.

    Written because the 2023/24 roll missed one. London's provenance was moved
    to "2023/24 Revised" and Greater Manchester's, eleven cities down the same
    dict, still read "Progress 8, 2022/23, same release and year as London" -
    false, and self-contradicting in the same sentence. The wave's own notes
    called the provenance string "the part that could have gone wrong quietly",
    fixed it in one place, and shipped the sibling. Mirrored strings drift on
    the NEXT edit; a gate is the only thing that notices.

    The pattern is deliberately "Progress 8, <vintage>" and not any four-digit
    year, so London's legitimate mentions of the cohorts the measure is
    SUSPENDED for (2024/25, 2025/26) and of what it rolled FROM do not trip it.
    """

    VINTAGE_RE = re.compile(r'Progress 8,\s*(\d{4}/\d{2})')

    def _declared(self):
        m = self.VINTAGE_RE.search(app._LIVE_INPUT_SOURCES['p8'])
        self.assertIsNotNone(m, '_LIVE_INPUT_SOURCES["p8"] must name its vintage')
        return m.group(1)

    def _strings(self):
        """Every string anywhere in CITY_PROVENANCE, with a path to it."""
        found = []

        def walk(node, path):
            if isinstance(node, str):
                found.append((path, node))
            elif isinstance(node, dict):
                for k, v in node.items():
                    walk(v, f'{path}.{k}')
            elif isinstance(node, (list, tuple)):
                for i, v in enumerate(node):
                    walk(v, f'{path}[{i}]')

        walk(app.CITY_PROVENANCE, 'CITY_PROVENANCE')
        return found

    def test_every_named_p8_vintage_matches_what_we_serve(self):
        declared = self._declared()
        wrong = [
            f'{path}: {m}'
            for path, s in self._strings()
            for m in self.VINTAGE_RE.findall(s)
            if m != declared
        ]
        self.assertEqual(
            wrong, [], f'provenance names a Progress 8 vintage we do not serve ({declared})'
        )

    def test_the_gate_can_see_a_vintage_at_all(self):
        """A check that compares nothing passes. Prove it compared something."""
        seen = [m for _, s in self._strings() for m in self.VINTAGE_RE.findall(s)]
        self.assertGreater(len(seen), 0, 'no P8 vintage found in CITY_PROVENANCE')


class CompositeRenormalisationTests(unittest.TestCase):
    """The composite has the SAME float-noise shape as liveability had.

    calc_scores divides the persona weights through by their own total so a
    dropped component redistributes in proportion. For a COMPLETE set that is
    arithmetically a no-op - and `quietlife`'s weights sum to
    0.9999999999999999, so it is not one in floating point.

    Measured 2026-08-28: it changes no published score today, but NINE composite
    values sit on an exact .05 tie, which is where a 1e-16 nudge decides the
    published digit. The site/API half of that risk is closed - round_1dp and
    Math.round now break ties identically in both holders - so what is left is a
    score decided by noise rather than by data. This asserts it stays that way
    instead of leaving it as a note nobody re-runs.

    READS THE ENGINE'S OWN TOTAL since 2026-11-18. Until then it rebuilt the score
    from the ROUNDED published components, but the engine weights quiet, afford and
    growth unrounded (METHODOLOGY s6, "three unrounded inputs against five"), so the
    rebuild was a proxy. The September 2026 HPI roll put City of London `quietlife`'s
    rounded components (7.5 / 0.4 / 0.3 / 4.8 / 3.3) on exactly 5.05, and the proxy
    called a score moved whose real total is 5.0429 either way, published 5.0 by the
    API and the site alike (all 1,128 borough-persona pairs compared that day). The
    total now comes from `app.weighted_total`, wrapped, so it is what calc_score used.
    The constructed case below keeps the comparison able to go red.
    """

    def _totals(self):
        """(label, parts, weights, engine total) for every complete borough/persona."""
        seen = []
        real = app.weighted_total

        def spy(parts, weights):
            out = real(parts, weights)
            seen.append((dict(parts), weights, out[0]))
            return out

        rows = []
        with patch.object(app, 'weighted_total', side_effect=spy):
            for city_id, cfg in app.CITIES.items():
                for name in cfg['boroughs']:
                    for persona, weights in app.PERSONAS.items():
                        seen.clear()
                        app.calc_score(name, city_id, weights)
                        self.assertEqual(len(seen), 1, f'{city_id}/{name}: one weighting per score')
                        parts, used, total = seen[0]
                        rows.append((f'{city_id}/{name}/{persona}', parts, used, total))
        return rows

    @staticmethod
    def _moved(parts, weights, total):
        """True if the rescale decided the published digit: the total rounds differently
        from the same parts under the persona's own weights, not divided by their sum."""
        present = {k: weights.get(k, 0.0) for k in parts}
        if abs(sum(present.values()) - 1.0) > 1e-12:
            return False  # genuinely incomplete: redistribution is real
        plain = sum(parts[k] * present[k] for k in parts)
        return app.round_1dp(total) != app.round_1dp(plain)

    def test_renormalising_a_complete_set_changes_no_published_score(self):
        rows = self._totals()
        self.assertGreater(len(rows), 1000, 'compared too few scores to mean anything')
        moved = [label for label, parts, weights, total in rows if self._moved(parts, weights, total)]
        self.assertEqual(
            moved, [], 'renormalising a complete weight set moved a published score'
        )

    def test_the_comparison_can_see_a_rescale_decide_a_tie(self):
        """Red on purpose: parts on an exact .05 tie under `quietlife`, where dividing
        by 0.9999999999999999 lifts 5.049999999999999 to 5.05 (the rounded components
        that fooled the old proxy). A comparison that cannot see this proves nothing."""
        parts = {'quiet': 7.5, 'afford': 0.4, 'growth': 0.3, 'live': 4.8, 'env': 3.3}
        weights = app.PERSONAS['quietlife']
        total, _ = app.weighted_total(parts, weights)
        self.assertTrue(self._moved(parts, weights, total))

    def test_the_gate_compared_something(self):
        """A per-unit floor, not a global one: a check that skips every borough
        passes just as loudly as one that agrees with all of them."""
        compared = 0
        for city_id, cfg in app.CITIES.items():
            for name in cfg['boroughs']:
                for weights in app.PERSONAS.values():
                    result = app.calc_score(name, city_id, weights)
                    present = {
                        k: v for k, v in weights.items() if k in result['components']
                    }
                    if abs(sum(present.values()) - 1.0) <= 1e-12:
                        compared += 1
        self.assertGreater(compared, 500, f'only {compared} complete sets compared')


class PublishedWeightsReproduceTheScoreTests(unittest.TestCase):
    """`sum(components x weights)` must reach `score` from the RESPONSE ALONE.

    Closes the second of the four numeric decisions (2026-09-09). The engine
    drops a component it cannot compute and rescales the survivors, but the
    response published the persona's NOMINAL row - so for every borough missing
    `live` or `env` the published arithmetic did not reach the published number.
    Measured over all 792 persona x borough combinations before the fix: 72
    failed, worst gap **1.518 points** (Brooklyn `balanced` summed to 3.9
    against a published 4.5; Cardiff 5.4 against 6.3).

    THE TOLERANCE IS DERIVED, NOT MEASURED, and that distinction is the point.
    It would be easy to assert the observed worst residual - 0.069 - and that
    number would be a magic constant with an expiry date, exactly the trap the
    0.60 price-led threshold fell into. The real bound comes from what the
    response contains:

      * each component is published rounded to 1dp, so it is within 0.05 of the
        value the engine weighted;
      * the weights sum to 1, so that error carries through the sum unamplified;
      * `score` is itself `round_1dp` of the unrounded total, a further 0.05.

    Hence 0.10, and nothing tighter is honest while components are published at
    1dp. Reproduction is therefore exact to the LAST PUBLISHED DIGIT, not to the
    bit - and a renormalisation defect misses by ~1.5, fifteen times the bound,
    so the loose tolerance costs nothing in detection. This is the same honesty
    `roundingResidual` already applies to `attribution`.

    PROVEN RED: publishing the nominal row again (the one-line revert of
    removing `'weights': weights` from the response body) fails this at 72
    combinations.
    """

    def _combinations(self):
        for city_id, cfg in app.CITIES.items():
            for name in cfg['boroughs']:
                for persona, weights in app.PERSONAS.items():
                    yield city_id, name, persona, app.calc_score(name, city_id, weights)

    def test_published_weights_reproduce_the_published_score(self):
        # 0.05 for component rounding + 0.05 for rounding the total. See above.
        bound = 0.10 + 1e-9
        bad = []
        for city_id, name, persona, result in self._combinations():
            comps, weights = result['components'], result['weights']
            total = sum(comps[k] * weights[k] for k in comps)
            if abs(total - result['score']) > bound:
                bad.append(
                    f'{city_id}/{name}/{persona}: sum={total:.4f} '
                    f'vs score={result["score"]} (out by {total - result["score"]:+.4f})'
                )
        self.assertEqual(bad[:10], [], f'{len(bad)} combinations do not reproduce')

    def test_weights_describe_exactly_the_components_published(self):
        """A weight for an absent component, or a component with no weight,
        both break reproduction - and neither shows up as a wrong TOTAL, so the
        sum test above cannot see them. `env` was absent from every custom
        weight set written before v3.9, which is why this is asserted as a set
        rather than assumed."""
        for city_id, name, persona, result in self._combinations():
            self.assertEqual(
                set(result['weights']),
                set(result['components']),
                f'{city_id}/{name}/{persona}: weights and components disagree',
            )

    def test_published_weights_sum_to_one(self):
        """What "applied" MEANS. A set that reproduces the score by accident
        while summing to 0.86 is still telling the caller something false about
        how the components were combined."""
        for city_id, name, persona, result in self._combinations():
            self.assertAlmostEqual(
                sum(result['weights'].values()),
                1.0,
                places=5,
                msg=f'{city_id}/{name}/{persona} weights sum to '
                f'{sum(result["weights"].values())!r}',
            )

    def test_a_complete_set_still_publishes_the_personas_own_figures(self):
        """Renormalising a complete set is arithmetically a no-op and is NOT one
        in floating point - the persona rows sum to 0.9999999999999999, so
        dividing through publishes 0.32000000000000006 where the spec says 0.32.
        Rounding to 6dp restores the declared figures exactly, so a customer on
        a complete borough sees the numbers the OpenAPI spec documents. Same
        defect live_weights_for was given a short-circuit for."""
        checked = 0
        for city_id, name, persona, result in self._combinations():
            nominal = app.PERSONAS[persona]
            if set(result['components']) != set(nominal):
                continue  # genuinely incomplete: the weights SHOULD differ
            checked += 1
            self.assertEqual(
                result['weights'],
                {k: round(v, 6) for k, v in nominal.items()},
                f'{city_id}/{name}/{persona} moved a complete weight set',
            )
        self.assertGreater(checked, 500, f'only {checked} complete sets compared')

    def test_the_RESPONSE_reproduces_it_not_just_the_engine(self):
        """THE TEST THAT ACTUALLY GUARDS THE DEFECT, and the four above do not.

        They read `calc_score`, which has computed the applied weights all
        along - the bug was one line LATER, in `resolve_query`, where
        `'weights': weights` was written after the `**score_data` spread and
        overrode them with the persona's nominal row. Every assertion above
        passes against that defect, because none of them looks at what the
        customer receives. Written after noticing the first five went green on a
        tree that still had the bug, which is this repo's "measure the DOM, not
        the flag" in the backend.

        Goes through `resolve_query`, so it fails if anyone re-states `weights`
        anywhere in the response assembly. PROVEN RED: restoring that one line
        fails this at every incomplete borough.
        """
        bound = 0.10 + 1e-9
        bad = []
        checked = incomplete = 0
        for city_id, cfg in app.CITIES.items():
            for name in cfg['boroughs']:
                for persona in app.PERSONAS:
                    body, status = app.resolve_query(
                        {'city': city_id, 'borough': name, 'persona': persona}
                    )
                    self.assertEqual(status, 200, f'{city_id}/{name}/{persona} -> {status}')
                    comps, weights = body['components'], body['weights']
                    self.assertEqual(
                        set(weights),
                        set(comps),
                        f'{city_id}/{name}/{persona}: response weights != components',
                    )
                    checked += 1
                    if set(comps) != set(app.PERSONAS[persona]):
                        incomplete += 1
                    total = sum(comps[k] * weights[k] for k in comps)
                    if abs(total - body['score']) > bound:
                        bad.append(
                            f'{city_id}/{name}/{persona}: sum={total:.4f} '
                            f'vs score={body["score"]}'
                        )
        self.assertEqual(bad[:10], [], f'{len(bad)} of {checked} responses do not reproduce')
        # Per-unit floors on BOTH populations - the defect was invisible in the
        # complete one, so a run that covered only those would prove nothing.
        self.assertGreater(checked, 700, f'only {checked} responses checked')
        self.assertGreater(incomplete, 40, f'only {incomplete} incomplete responses checked')

    def test_the_published_residual_figure_does_not_understate_reality(self):
        """METHODOLOGY s6 and the OpenAPI schema both print a WORST-CASE residual.

        Decision 5 of the numeric decisions was settled on 2026-09-09 as
        won't-change: `score` keeps being computed from the FULL-PRECISION
        components and rounded once, rather than from the 1dp components a
        customer can see. Rounding twice would make reproduction exact and the
        score less accurate, and it would move 43 of 792 published scores by
        0.1. The precedent for the other choice is already in this codebase -
        `attribution` has always published `roundingResidual` beside itself
        rather than forcing the parts to add up.

        WHAT THAT DECISION LEAVES BEHIND IS A PUBLISHED NUMBER WITH NO GATE.
        Both documents state a measured worst case, and a measured number in a
        customer-facing document is exactly the thing this repo keeps finding
        stale: a vintage roll, a new city or a scoring change can grow the
        residual past what they claim, and nothing would notice.

        Asserted as "the claim must not UNDERSTATE", not "the claim equals
        0.069". A residual that shrinks leaves the documents merely
        conservative, which is honest; one that grows past them makes both
        false. Pinning equality would be a magic number with an expiry date -
        the trap decision 3 was about.
        """
        worst = 0.0
        for _c, _n, _p, result in self._combinations():
            comps, weights = result['components'], result['weights']
            total = sum(comps[k] * weights[k] for k in comps)
            worst = max(worst, abs(total - result['score']))

        root = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
        sources = {
            'METHODOLOGY.md': r'worst residual is \*\*under ([\d.]+)\*\*',
            os.path.join('score-demo', 'openapi.yaml'): r'case is under ([\d.]+)\.',
        }
        checked = 0
        for rel, pattern in sources.items():
            path = os.path.join(root, rel)
            with open(path, encoding='utf-8') as fh:
                text = fh.read()
            found = re.search(pattern, text)
            self.assertIsNotNone(
                found,
                f'{rel} no longer states a worst-case residual. It is a published '
                f'claim about reproducibility - if it has been reworded, update this '
                f'pattern; if it has been deleted, the documents stopped telling '
                f'integrators how exact the arithmetic is.',
            )
            claimed = float(found.group(1))
            checked += 1
            self.assertGreaterEqual(
                claimed,
                round(worst, 3),
                f'{rel} claims a worst-case residual of {claimed}, but the engine '
                f'now produces {worst:.4f}. The published figure UNDERSTATES the '
                f'real one, so the document is false. Re-measure and update both '
                f'documents together.',
            )
        self.assertEqual(checked, 2, 'both published claims must be compared')

    def test_the_incomplete_case_is_actually_exercised(self):
        """A per-unit floor. The whole defect lived in boroughs with a dropped
        component; a suite that happened to cover only complete ones would pass
        exactly as loudly while testing nothing that ever broke."""
        incomplete = [
            f'{c}/{n}/{p}'
            for c, n, p, r in self._combinations()
            if set(r['components']) != set(app.PERSONAS[p])
        ]
        self.assertGreater(
            len(incomplete), 40, f'only {len(incomplete)} incomplete sets exercised'
        )
        # And they must be the ones we think: NYC has no UK environment data,
        # Cardiff falls below the env two-input floor.
        self.assertTrue(
            any(c.startswith('nyc/') for c in incomplete),
            'no NYC borough exercised the dropped-component path',
        )


class AviationSourceLineMatchesTierTests(unittest.TestCase):
    """The aviation `sources` line must say which tier scored the address.

    Audit C2, 2026-09-13. The eight regional aviation lines were written for
    the geometry tier and end "NOT a DEFRA sample at this address" ("not sampled from DEFRA's map at any one
    address" since 2026-11-23, English audit #17); from
    2026-08-12 the per-airport DEFRA rasters answered ~7,300 postcodes in
    those cities and the line kept saying it. Verified live on M22 0AD:
    quietResolution "raster", measuredAtLocation true, and that tail in the
    same body. build_sources() had no way to know the tier.

    Asserted THROUGH resolve_query, not on build_sources() alone: the 9 Sep
    weights defect taught this suite that a unit which was always right
    proves nothing about the response that never asked it. Both tiers are
    asserted, so a fix that dropped the geometry line everywhere would also
    fail.
    """

    PROBE = 'ZZ97 7ZZ'  # nothing else in the suite caches it

    def _resolve(self, noise_row):
        original_local = app._lookup_postcode_local
        original_fetch = app._fetch_postcode
        original_noise = app._lookup_noise_row

        def local(clean, include_terminated=False):
            # Shaped like a real _lookup_postcode_local row: Manchester
            # (E08000003), admin_district resolved from the LAD as the reader
            # does, a coordinate inside the city. The city derivation is not
            # under test here, the tier is.
            return {
                'postcode': self.PROBE, 'latitude': 53.36, 'longitude': -2.27,
                'admin_district': 'Manchester', 'region': 'North West',
                '_resolver': 'nspl', '_ladCode': 'E08000003',
            }

        def fetch(_postcode):
            raise AssertionError('postcodes.io must not be called when NSPL answered')

        app._lookup_postcode_local = local
        app._fetch_postcode = fetch
        app._lookup_noise_row = lambda _clean: noise_row
        try:
            result = app.resolve_query({'postcode': self.PROBE})
        finally:
            app._lookup_postcode_local = original_local
            app._fetch_postcode = original_fetch
            app._lookup_noise_row = original_noise
        body = result[0] if isinstance(result, tuple) else result
        self.assertNotIn('error', body, body.get('error'))
        self.assertEqual(body['location']['city'], 'manchester')
        return body

    def test_raster_tier_credits_defra_and_denies_nothing(self):
        body = self._resolve({'lden': 62.0, 'roadLden': None, 'roadLdenBelow': None, 'no2': None, 'pm25': None})
        self.assertEqual(body['context']['quietResolution'], 'raster')
        aviation = [line for line in body['sources'] if line.startswith('Aviation noise context')]
        self.assertEqual(len(aviation), 1, body['sources'])
        self.assertNotIn("not sampled from DEFRA's map", aviation[0])
        self.assertIn('DEFRA Round 4', aviation[0])
        self.assertIn('sampled at this postcode', aviation[0])

    def test_geometry_tier_keeps_the_estimate_line(self):
        body = self._resolve(None)
        self.assertEqual(body['context']['quietResolution'], 'postcode')
        aviation = [line for line in body['sources'] if line.startswith('Aviation noise context')]
        self.assertEqual(len(aviation), 1, body['sources'])
        self.assertIn('Estimated from', aviation[0])
        self.assertIn("not sampled from DEFRA's map at any one address", aviation[0])

    def test_every_regional_estimate_line_carries_the_marker_the_substitution_keys_on(self):
        """A city whose line drifted off the prefix would keep denying DEFRA on
        the raster tier while this class, probing Manchester alone, stayed
        green. So the marker is asserted across the registry."""
        # Both directions, as sets (2026-11-23): the filter below once keyed on the old wording, and a filter that
        # matches nothing passes vacuously. Every UK estimate line carries the phrase, and every line with it the prefix.
        with_phrase = {city for city, prov in app.CITY_PROVENANCE.items()
                       if any(isinstance(s, str) and "not sampled from DEFRA's map" in s for s in prov['sources'])}
        uk_estimates = {city for city, prov in app.CITY_PROVENANCE.items()
                        if any(isinstance(s, str) and s.startswith(app._AVIATION_ESTIMATE_PREFIX) and 'FAA' not in s
                               for s in prov['sources'])}
        self.assertTrue(with_phrase, 'no regional estimate line found: the filter has stopped matching')
        self.assertEqual(with_phrase, uk_estimates)
        for city, prov in app.CITY_PROVENANCE.items():
            lines = [s for s in prov['sources'] if isinstance(s, str) and "not sampled from DEFRA's map" in s]
            for line in lines:
                with self.subTest(city=city):
                    self.assertTrue(
                        line.startswith(app._AVIATION_ESTIMATE_PREFIX),
                        f'{city}: the estimate line no longer starts with the marker build_sources substitutes on',
                    )


class CoverageNoticeMatchesDefraMappingTests(unittest.TestCase):
    """The estimate notice must describe THIS city's DEFRA situation.

    Audit I3, 2026-09-13. _COVERAGE_NOTICES['postcode'] says "DEFRA publishes
    contours for part of this area", and it was served for Teesside and
    Cardiff - whose airports DEFRA Round 4 does not map (data/aircraft-
    footprint.json records both as unmapped) - and by /v1/environment for
    South Yorkshire, which has no airport and no estimate in the payload the
    sentence sat beside. 38,195 live postcodes on /v1/score, 33,444 more on
    /v1/environment. Third rewrite of that one sentence; this time the choice
    is derived from the geometry registry against AIRPORT_NOISE_SCALE, so a
    city added with an unmapped airport describes itself.
    """

    def test_contour_status_is_derived_from_the_registry(self):
        self.assertEqual(app._defra_contour_status('manchester'), 'mapped')
        self.assertEqual(app._defra_contour_status('london'), 'mapped')
        self.assertEqual(app._defra_contour_status('teesside'), 'unmapped')
        self.assertEqual(app._defra_contour_status('cardiff'), 'unmapped')
        self.assertEqual(app._defra_contour_status('southyorkshire'), 'none')

    def _score(self, city, lad, lat, lon, borough, probe):
        # A DISTINCT probe per case: lookup_postcode is LRU-cached, so one
        # postcode stubbed twice returns the first stub's row the second
        # time - the ordering trap this file's provenance test already
        # records under CONTROL THE CACHE.
        original_local = app._lookup_postcode_local
        original_fetch = app._fetch_postcode
        original_noise = app._lookup_noise_row

        def local(clean, include_terminated=False):
            return {
                'postcode': probe, 'latitude': lat, 'longitude': lon,
                'admin_district': borough, 'region': 'x',
                '_resolver': 'nspl', '_ladCode': lad,
            }

        app._lookup_postcode_local = local
        app._fetch_postcode = lambda _p: (_ for _ in ()).throw(AssertionError('no network'))
        app._lookup_noise_row = lambda _c: None  # geometry tier
        try:
            result = app.resolve_query({'postcode': probe})
        finally:
            app._lookup_postcode_local = original_local
            app._fetch_postcode = original_fetch
            app._lookup_noise_row = original_noise
        body = result[0] if isinstance(result, tuple) else result
        self.assertNotIn('error', body, body.get('error'))
        self.assertEqual(body['location']['city'], city)
        return body

    def test_unmapped_airport_city_does_not_claim_defra_contours(self):
        body = self._score('teesside', 'E06000002', 54.57, -1.23, 'Middlesbrough', 'ZZ96 6ZZ')
        self.assertEqual(body['context']['quietResolution'], 'postcode')
        notes = ' '.join(body['coverage']['notices'])
        self.assertNotIn('DEFRA publishes contours', notes)
        self.assertIn('no noise contours', notes)

    def test_mapped_airport_city_keeps_the_contour_sentence(self):
        body = self._score('manchester', 'E08000003', 53.36, -2.27, 'Manchester', 'ZZ95 5ZZ')
        self.assertEqual(body['context']['quietResolution'], 'postcode')
        self.assertIn('DEFRA publishes contours', ' '.join(body['coverage']['notices']))

    def test_environment_says_no_estimate_where_there_is_no_airport(self):
        event = {'queryStringParameters': {'lat': '53.3811', 'lon': '-1.4701'}}
        loc = {'postcode': 'S1 1RQ', 'ladCode': 'E08000019', 'adminDistrict': 'Sheffield'}
        with patch.object(app, 'reverse_geocode', return_value=loc), \
                patch.object(app, '_lookup_noise_row', return_value=None):
            res = app.handle_environment(event)
        self.assertEqual(res['statusCode'], 200)
        body = json.loads(res['body'])
        self.assertNotIn('aircraftQuietEstimated', body['environment'])
        notes = ' '.join(body['notices'])
        self.assertIn('No commercial airport', notes)
        self.assertNotIn('DEFRA publishes contours', notes)


class PostcodeProvenanceCreditedEverywhereTests(unittest.TestCase):
    """Every UK city's sources must name the datasets that resolved the query.

    Audit I4, 2026-09-13. The postcode-resolution line (ONS NSPL, with
    postcodes.io as fallback - both OGL v3.0) sat in London's provenance
    alone, so twelve cities' responses credited neither body for the join
    that every UK postcode query has made since 2026-08-12. Injected into
    every UK city now, in the same loop as the environment lines.
    """

    def test_every_uk_city_and_no_us_city_carries_the_postcode_line(self):
        for city, cd in app.CITIES.items():
            lines = [line for line in app.build_sources(city) if line.startswith('Postcode resolution')]
            with self.subTest(city=city):
                if cd['country'] == 'United Kingdom':
                    self.assertEqual(len(lines), 1, f'{city}: {lines}')
                else:
                    self.assertEqual(lines, [], f'{city} credits a UK postcode resolver')

    def test_london_keeps_its_index_two_contract(self):
        # Two older tests assert the London line's POSITION; the injection
        # appends for the other cities and must not have touched London's.
        self.assertTrue(app.build_sources('london')[2].startswith('Postcode resolution'))


class FlightRouteProvenanceTests(unittest.TestCase):
    """The UK AIP must be credited wherever the quiet geometry comes from it.

    Website audit 2026-10-06, C1. The corridors and runway axes the quiet
    estimate reads have been generated from the UK AIP (NATS) since v5.3-v5.5,
    and the AIP is public but not openly licensed. The website credited it;
    `sources` did not, and terms.html obliges integrators to pass `sources`
    through to their own users, so every response carried the omission on.

    The expectation is DERIVED from data/flight-procedures.json, the file the
    generator reads - not from RUNWAY_AXIS_DEG, which is what the Lambda's own
    derivation reads. Checking the Lambda against its own table would pass on
    any mistake the two shared.
    """

    PROCEDURES = os.path.join(
        os.path.dirname(__file__), '..', '..', 'data', 'flight-procedures.json')
    MARK = 'Aeronautical Information Publication'

    @classmethod
    def setUpClass(cls):
        with open(cls.PROCEDURES, encoding='utf-8') as fh:
            cls.procedures = json.load(fh)['airports']

    def expected(self):
        """Cities whose scoring geometry reads an airport the AIP file records."""
        aip = set(self.procedures)
        out = set()
        for city, geo in app.CITY_GEOMETRY.items():
            codes = {ap['code'] for ap in geo['airports']}
            codes |= {path.get('airport') for path in geo['paths']}
            if codes & aip:
                out.add(city)
        return out

    def test_the_expectation_covers_every_city_the_generator_draws(self):
        # A floor that is not a count: every city an AIP record draws corridors
        # for must be expected to credit it, so an empty or shrunken expectation
        # cannot pass the test below by asking for nothing.
        drawn = {city for rec in self.procedures.values() for city in rec.get('cities', [])}
        self.assertTrue(drawn, 'the procedures file names no city; this proves nothing')
        self.assertLessEqual(drawn, self.expected())
        # The two negatives the derivation must produce, named so a change to
        # either is a decision rather than a side effect: South Yorkshire has no
        # airport, and New York's routes are the FAA's, not the UK AIP's.
        self.assertNotIn('southyorkshire', self.expected())
        self.assertNotIn('nyc', self.expected())

    def test_aip_cities_credit_it_and_no_other_city_does(self):
        expected = self.expected()
        for city in app.CITY_PROVENANCE:
            # Every tier, because the credit is city-level: the substitution
            # build_sources makes for the raster tier must not drop it, and a
            # borough-only query must not either.
            for tier in (None, 'postcode', 'raster', 'borough'):
                lines = [s for s in app.build_sources(city, quiet_source=tier) if self.MARK in s]
                with self.subTest(city=city, tier=tier):
                    if city in expected:
                        self.assertEqual(len(lines), 1, f'{city}: {lines}')
                        self.assertIn('NATS', lines[0])
                        self.assertIn('not openly licensed', lines[0])
                    else:
                        self.assertEqual(lines, [], f'{city} credits the UK AIP for geometry it does not use')

    def test_the_response_and_its_breakdown_agree(self):
        """Through resolve_query, because that is what an integrator receives."""
        expected = self.expected()
        for city, cd in app.CITIES.items():
            borough = next(iter(cd['boroughs']))
            body, status = app.resolve_query({'city': city, 'borough': borough})
            with self.subTest(city=city):
                self.assertEqual(status, 200)
                credited = [s for s in body['sources'] if self.MARK in s]
                in_breakdown = self.MARK in body['sourceBreakdown']['quiet']
                if city in expected:
                    self.assertEqual(len(credited), 1, body['sources'])
                    self.assertTrue(in_breakdown, body['sourceBreakdown']['quiet'])
                else:
                    self.assertEqual(credited, [])
                    self.assertFalse(in_breakdown, body['sourceBreakdown']['quiet'])

    def test_the_credit_is_appended_after_every_existing_line(self):
        # APPENDED, never inserted: London's postcode line is index 2 by
        # contract, and every other city's indices must not move either.
        for city in self.expected():
            with self.subTest(city=city):
                self.assertIn(self.MARK, app.build_sources(city)[-1])


class PerBoroughProvenanceTests(unittest.TestCase):
    """sourceBreakdown must describe the BOROUGH, not the city's best case.

    Audit I27, 2026-08-31. `_live_breakdown_line` took no `bd`, so it counted
    the city-level union and credited DfE Key Stage 4 for boroughs carrying no
    Progress 8 - seven of Leicester's eight - while the SAME response's
    liveResolution and sources array both said the input was absent. Verbatim
    the 2026-08-24 defect, whose fix reached `_live_sources_line(city, bd)` and
    not its sibling.
    """

    def test_breakdown_agrees_with_live_resolution_for_every_borough(self):
        """The two sentences count the same thing, so they must not disagree.

        Written across every borough of every city rather than against
        Leicester alone: the previous test of this behaviour asserted only the
        positive case and its own comment said the negative one 'lives on the
        Core Cities branch, where a partially-sourced city actually exists'.
        That city is on master now.
        """
        checked = 0
        mismatches = []
        for city_id, cfg in app.CITIES.items():
            if city_id not in app.CITY_PROVENANCE:
                continue
            for borough in cfg['boroughs']:
                body, status = app.resolve_query({'borough': borough, 'city': city_id})
                if status != 200:
                    continue
                breakdown = (body.get('sourceBreakdown') or {}).get('live')
                resolution = (body.get('context') or {}).get('liveResolution')
                if not breakdown or not resolution:
                    continue
                checked += 1
                want = re.search(r'(\d+)\s*(?:of|/)\s*4', resolution)
                got = re.search(r'(\d+) of 4 inputs measured', breakdown)
                if not want or not got:
                    continue
                if want.group(1) != got.group(1):
                    mismatches.append(
                        f'{city_id}/{borough}: breakdown says {got.group(1)} of 4, '
                        f'liveResolution says {want.group(1)} of 4'
                    )
        self.assertGreater(checked, 50, f'only {checked} boroughs compared - vacuous')
        self.assertEqual(mismatches, [], '; '.join(mismatches[:4]))

    def test_a_borough_without_progress_8_does_not_credit_dfe(self):
        """The concrete case, named, so a future reader sees what this is for."""
        body, status = app.resolve_query({'borough': 'Charnwood', 'city': 'leicester'})
        self.assertEqual(status, 200)
        self.assertIsNone(
            app.CITIES['leicester']['boroughs']['Charnwood'].get('p8'),
            'Charnwood gained a Progress 8 figure - pick another borough without one',
        )
        self.assertNotIn('DfE', body['sourceBreakdown']['live'])


class CachedPostcodeAttributionTests(unittest.TestCase):
    """A warm cache must not change who gets credited for the lookup.

    Audit I30, 2026-08-31. `mark_local_postcode_served()` lives inside
    `_lookup_postcode_local`, and the LRU's early return sat above it - so only
    the FIRST request for a postcode in a container credited ONS and every later
    one credited postcodes.io, which had not been called. Inside one batch that
    made two identical postcodes carry different provenance.
    """

    def test_repeat_lookups_keep_crediting_ons(self):
        # CONTROL THE CACHE. This passed in isolation and failed in the full
        # suite, because an earlier test had already cached SW11 1AA with a row
        # carrying no `_resolver` - so the fix correctly declined to credit ONS
        # for a row that did not come from NSPL, and the test read that as the
        # defect. A postcode nothing else uses removes the ordering dependency
        # without weakening the assertion.
        probe = 'ZZ99 9ZZ'
        original_local = app._lookup_postcode_local
        original_fetch = app._fetch_postcode

        def local(clean, include_terminated=False):
            app.mark_local_postcode_served()
            return {
                'postcode': probe,
                'lat': 51.46,
                'lon': -0.16,
                '_resolver': 'nspl',
                '_ladCode': 'E09000032',
            }

        def fetch(_postcode):
            raise AssertionError('postcodes.io must not be called when NSPL answered')

        app._lookup_postcode_local = local
        app._fetch_postcode = fetch
        try:
            lines = []
            for _ in range(3):
                app.reset_postcode_attribution()
                app.lookup_postcode(probe)
                lines.append(app._postcode_source_line(app.local_postcode_served()))
        finally:
            app._lookup_postcode_local = original_local
            app._fetch_postcode = original_fetch

        # Asserted on ALL THREE, not on the last: the defect was that the first
        # differed from the rest, so comparing only one hides it either way.
        for i, line in enumerate(lines, 1):
            self.assertIn('ONS National Statistics Postcode Lookup', line,
                          f'request {i} credited: {line}')
        self.assertEqual(len(set(lines)), 1, f'provenance changed between requests: {lines}')


class EnvironmentLookupFailureTests(unittest.TestCase):
    """/v1/environment tells "postcodes.io failed" from "no postcode here" (2026-11-07).

    WHY THIS EXISTS. reverse_geocode returned None for both, so a failed lookup answered the 404 the sea gets, and
    /api/ had to word a 404 as "no postcode, or the lookup failed, send it again". In the week to 7 Nov the route
    answered 647 404s; nothing could say how many were the sea. Now a failure raises PostcodeLookupFailed and the
    route answers 503 (could not reach, timed out, 429, 5xx) or 502 (an answer we cannot read), as sold_prices does.
    Each case uses its own coordinate, because reverse_geocode caches a found postcode per warm container.
    """

    EVENT = {'queryStringParameters': {'lat': '51.5', 'lon': '-0.1'}}

    def _reverse(self, lat, *, raises=None, body=None):
        if raises is not None:
            opener = MagicMock(side_effect=raises)
        else:
            resp = MagicMock()
            resp.read.return_value = body if isinstance(body, bytes) else body.encode()
            opener = MagicMock()
            opener.return_value.__enter__.return_value = resp
        with patch.object(app, 'urlopen', opener):
            return app.reverse_geocode(lat, -0.1), opener

    def _http_error(self, code):
        return app.HTTPError('https://api.postcodes.io/postcodes', code, 'x', {}, None)

    def test_unreachable_or_refused_is_503(self):
        for lat, exc in ((50.101, URLError('down')), (50.102, TimeoutError()),
                         (50.103, self._http_error(429)), (50.104, self._http_error(500)),
                         (50.105, self._http_error(503)), (50.106, http.client.IncompleteRead(b'')),
                         (50.107, ConnectionResetError())):
            with self.subTest(exc=repr(exc)), self.assertRaises(app.PostcodeLookupFailed) as caught:
                self._reverse(lat, raises=exc)
            self.assertEqual(caught.exception.status, 503)

    def test_an_answer_we_cannot_read_is_502(self):
        for lat, kwargs in ((50.111, {'raises': self._http_error(400)}), (50.112, {'body': '<html>busy</html>'}),
                            (50.113, {'body': b'\xff\xfe'})):
            with self.subTest(kwargs=kwargs), self.assertRaises(app.PostcodeLookupFailed) as caught:
                self._reverse(lat, **kwargs)
            self.assertEqual(caught.exception.status, 502)

    def test_the_sea_is_still_none_and_never_raises(self):
        found, _ = self._reverse(50.121, body='{"status": 200, "result": null}')
        self.assertIsNone(found)

    def test_a_failure_is_not_cached(self):
        # The next call must ask again: a blip must not stick for the container's lifetime.
        with self.assertRaises(app.PostcodeLookupFailed):
            self._reverse(50.131, raises=URLError('down'))
        found, opener = self._reverse(50.131, body=json.dumps({'status': 200, 'result': [
            {'postcode': 'SW11 1PX', 'codes': {'admin_district': 'E09000032'}, 'admin_district': 'Wandsworth'}]}))
        self.assertEqual(opener.call_count, 1)
        self.assertEqual(found['postcode'], 'SW11 1PX')

    def _route(self, side_effect):
        with patch.object(app, 'reverse_geocode', side_effect=side_effect):
            res = app.handle_environment(self.EVENT)
        return res, json.loads(res['body'])

    def test_route_answers_503_with_retry_after(self):
        res, body = self._route(app.PostcodeLookupFailed(503, 'URLError'))
        self.assertEqual(res['statusCode'], 503)
        self.assertEqual(res['headers'].get('Retry-After'), '10')
        self.assertIn('unavailable', body['error'])
        self.assertEqual(body['location'], {'lat': 51.5, 'lon': -0.1})

    def test_route_answers_502_without_retry_after(self):
        res, _ = self._route(app.PostcodeLookupFailed(502, 'non-JSON'))
        self.assertEqual(res['statusCode'], 502)
        self.assertNotIn('Retry-After', res['headers'])

    def test_route_keeps_404_for_no_postcode(self):
        res, body = self._route([None])
        self.assertEqual(res['statusCode'], 404)
        self.assertEqual(body['error'], 'No UK postcode found near those coordinates.')

    def test_failures_keep_cors_and_security_headers(self):
        # A browser must be able to READ the 503, or /api/ cannot say what happened.
        res, _ = self._route(app.PostcodeLookupFailed(503, 'URLError'))
        for name in ('Access-Control-Allow-Origin', 'Strict-Transport-Security', 'X-Content-Type-Options'):
            self.assertIn(name, res['headers'])


class ScoreLookupFailureTests(unittest.TestCase):
    """Audit 2026-12-04 M-7: the FORWARD lookup (a postcode to a place) still read a failed postcodes.io call as "no
    such postcode", so an outage answered every caller 404 "Postcode not recognised" and the request log filed it as
    `postcode-unknown`: the caller's mistake. The reverse lookup has said 503/502 since 2026-11-07; this is its twin."""

    def setUp(self):
        # Each test asks a postcode no other test asks, so the shared warm-container cache cannot answer for it.
        app._LOG_NOTE.clear()
        # Force the network tier: the local NSPL table defers.
        patcher = patch.object(app, '_lookup_postcode_local', return_value=None)
        patcher.start()
        self.addCleanup(patcher.stop)

    def _fetch(self, clean, *, raises=None, body=None):
        if raises is not None:
            opener = MagicMock(side_effect=raises)
        else:
            resp = MagicMock()
            resp.read.return_value = body if isinstance(body, bytes) else body.encode()
            opener = MagicMock()
            opener.return_value.__enter__.return_value = resp
        with patch.object(app, 'urlopen', opener):
            return app._fetch_postcode(clean)

    def _http_error(self, code):
        return app.HTTPError('https://api.postcodes.io/postcodes/X', code, 'x', {}, None)

    def test_unreachable_or_refused_is_503(self):
        # A connection reset or a body cut short is the service unavailable too, never our 500 (code review 2026-12-04).
        for exc in (URLError('down'), TimeoutError(), self._http_error(429), self._http_error(500),
                    self._http_error(503), http.client.IncompleteRead(b''), ConnectionResetError()):
            with self.subTest(exc=repr(exc)), self.assertRaises(app.PostcodeLookupFailed) as caught, \
                    self.assertLogs(level='WARNING'):
                self._fetch('SW111AA', raises=exc)
            self.assertEqual(caught.exception.status, 503)

    def test_an_answer_we_cannot_read_is_502(self):
        for kwargs in ({'raises': self._http_error(400)}, {'body': '<html>busy</html>'}, {'body': b'\xff\xfe'}):
            with self.subTest(kwargs=kwargs), self.assertRaises(app.PostcodeLookupFailed) as caught, \
                    self.assertLogs(level='WARNING'):
                self._fetch('SW111AA', **kwargs)
            self.assertEqual(caught.exception.status, 502)

    def test_an_unknown_postcode_is_still_none(self):
        # postcodes.io answers an unknown postcode with HTTP 404 and a JSON body: that IS "no such postcode".
        self.assertIsNone(self._fetch('ZZ999ZZ', raises=self._http_error(404)))
        self.assertIsNone(self._fetch('ZZ999ZZ', body='{"status": 404, "error": "Invalid postcode"}'))

    def test_the_score_route_says_unavailable_not_unknown(self):
        failed = app.PostcodeLookupFailed(503, 'URLError')
        with patch.object(app, '_fetch_postcode', side_effect=failed):
            body, status = app.resolve_query({'postcode': 'SW1A 1AA'})
        self.assertEqual(status, 503)
        self.assertIn('unavailable', body['error'])
        self.assertNotIn('not recognised', body['error'])
        self.assertNotEqual(app._LOG_NOTE.get('reason'), 'postcode-unknown')
        with patch.object(app, '_fetch_postcode', side_effect=app.PostcodeLookupFailed(502, 'non-JSON')):
            _, status = app.resolve_query({'postcode': 'SW1A 1AB'})
        self.assertEqual(status, 502)
        # A real miss keeps its documented 404, word for word (score-demo/openapi.yaml).
        with patch.object(app, '_fetch_postcode', return_value=None):
            body, status = app.resolve_query({'postcode': 'ZX9 9XZ'})
        self.assertEqual(status, 404)
        self.assertEqual(body['error'], 'Postcode not recognised by postcodes.io: ZX9 9XZ')

    def test_a_failure_is_not_cached(self):
        with patch.object(app, '_fetch_postcode', side_effect=app.PostcodeLookupFailed(503, 'URLError')), \
                self.assertRaises(app.PostcodeLookupFailed):
            app.lookup_postcode('SW1A 2AA')
        found = {'postcode': 'SW1A 2AA', 'admin_district': 'Westminster', 'codes': {'admin_district': 'E09000033'}}
        with patch.object(app, '_fetch_postcode', return_value=found) as fetch:
            self.assertEqual(app.lookup_postcode('SW1A 2AA')['postcode'], 'SW1A 2AA')
        self.assertEqual(fetch.call_count, 1)

    def test_the_badge_says_unavailable_not_uncovered(self):
        # The badge sits in an <img> on someone else's page: an outage must not tell their visitors "Not covered".
        with patch.object(app, '_fetch_postcode', side_effect=app.PostcodeLookupFailed(503, 'URLError')):
            res = app.handle_badge({'queryStringParameters': {'postcode': 'SW1A 0AA'}})
        self.assertEqual(res['statusCode'], 503)
        self.assertIn('Unavailable', res['body'])
        self.assertNotIn('Not covered', res['body'])
        self.assertEqual(res['headers']['Cache-Control'], 'public, max-age=60', 'an outage badge is cached a minute')

    def test_the_score_route_sends_retry_after_as_the_environment_route_does(self):
        event = {'path': '/v1/score', 'queryStringParameters': {'postcode': 'SW1A 0AB'}}
        with patch.object(app, '_fetch_postcode', side_effect=app.PostcodeLookupFailed(503, 'URLError')):
            down = app.handle_get(event)
        self.assertEqual((down['statusCode'], down['headers'].get('Retry-After')), (503, '10'))
        with patch.object(app, '_fetch_postcode', side_effect=app.PostcodeLookupFailed(502, 'non-JSON')):
            bad = app.handle_get({**event, 'queryStringParameters': {'postcode': 'SW1A 0AC'}})
        self.assertEqual(bad['statusCode'], 502)
        self.assertNotIn('Retry-After', bad['headers'])

    def test_a_batch_slot_fails_alone(self):
        with patch.object(app, '_fetch_postcode', side_effect=app.PostcodeLookupFailed(503, 'URLError')):
            body, status = app.resolve_query({'postcode': 'SW1A 1AC'})
        self.assertEqual((status, set(body)), (503, {'error'}))
