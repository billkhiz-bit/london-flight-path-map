"""Energy ratings per council, `context.epcDistribution` (Bill's picks, 2026-12-19).

Counted once from MHCLG's register by scripts/build_epc_distribution.py into the Lambda's EPC-DISTRIBUTION block
(the builder's --check, a preflight stage, holds the block equal to data/epc-distribution.json). Held here: every
council the Lambda scores carries the counts with their credit line and provenance; no US place does; the shares are
rounded once from the counts; a small tenure group keeps its count but no shares; and the entry left
`plannedComponents`.
"""

import os
import sys
import unittest
from datetime import date, timedelta
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'lambdas', 'score'))

import app  # noqa: E402


def score(city, borough, **query):
    body, status = app.resolve_query({'city': city, 'borough': borough, **query})
    assert status == 200, (city, borough, status, body)
    return body


def shares(counts):
    total = sum(counts)
    return {b: round(100 * n / total, 1) for b, n in zip('ABCDEFG', counts, strict=True)}, round(100 * sum(counts[:3]) / total, 1)


class EveryCouncilIsCounted(unittest.TestCase):
    def test_every_council_the_lambda_holds_has_a_count(self):
        self.assertEqual(set(app.EPC_DISTRIBUTION), set(app.LAD_TO_BOROUGH))

    def test_the_window_is_ten_years_of_lodgements(self):
        start, end = (date.fromisoformat(d) for d in app.EPC_LODGED)
        self.assertEqual(end + timedelta(days=1), start.replace(year=start.year + 10))

    def test_each_record_adds_up(self):
        for code, (bands, owner, private, social, unknown, median, without_uprn) in app.EPC_DISTRIBUTION.items():
            self.assertEqual([sum(c) for c in zip(owner, private, social, unknown, strict=True)], list(bands), code)
            self.assertGreater(sum(bands), 1000, code)
            self.assertTrue(1 <= median <= 127, code)
            self.assertGreaterEqual(without_uprn, 0, code)


class EveryUkAnswerCarriesIt(unittest.TestCase):
    def test_every_uk_council_answer_carries_the_counts_and_their_credit(self):
        for code, (city, borough) in app.LAD_TO_BOROUGH.items():
            body = score(city, borough)
            ctx = body['context']
            epc = ctx['epcDistribution']
            bands, owner, private, social, unknown, median, without_uprn = app.EPC_DISTRIBUTION[code]
            self.assertEqual(epc['homesWithCertificate'], sum(bands), code)
            self.assertEqual((epc['bandsPct'], epc['bandCOrAbovePct']), shares(bands), code)
            self.assertAlmostEqual(sum(epc['bandsPct'].values()), 100, delta=0.4, msg=code)
            self.assertEqual(epc['medianScore'], median, code)
            self.assertEqual(epc['tenureNotRecorded'], sum(unknown), code)
            self.assertEqual(epc['certificatesWithoutUprn'], without_uprn, code)
            for name, counts in zip(app.EPC_TENURES, (owner, private, social), strict=True):
                entry = epc['byTenure'][name]
                self.assertEqual(entry['homesWithCertificate'], sum(counts), (code, name))
                if sum(counts) >= app.EPC_FEW_HOMES:
                    self.assertEqual((entry['bandsPct'], entry['bandCOrAbovePct']), shares(counts), (code, name))
                else:
                    self.assertEqual(entry, {'homesWithCertificate': sum(counts), 'fewHomes': True}, (code, name))
            self.assertEqual(epc['lodged'], {'from': app.EPC_LODGED[0], 'to': app.EPC_LODGED[1]})
            self.assertEqual(ctx['epcSource'], app.epc_source_line())
            self.assertEqual(body['sources'].count(app.epc_source_line()), 1, code)

    def test_the_credit_line_names_the_register_the_window_and_the_licence(self):
        line = app.epc_source_line()
        self.assertTrue(line.startswith('Energy ratings: MHCLG Energy Performance of Buildings Register'))
        self.assertIn(app.epc_period_words(), line)
        self.assertIn('Open Government Licence v3.0', line)
        self.assertEqual(app.provenance_line_ids(line), ('mhclg-epc',))

    def test_its_provenance_is_underflights_count_of_the_register(self):
        body = score('london', 'Hounslow')
        entry = body['provenance']['context.epcDistribution']
        self.assertEqual(entry['sources'], ['mhclg-epc'])
        self.assertEqual(entry['method'], 'derived')
        self.assertEqual(entry['period'], f'certificates lodged {app.epc_period_words()}')
        self.assertEqual(body['sourceIndex']['mhclg-epc']['licence'], app.OGL)
        self.assertNotIn('context.epcSource', body['provenance'])

    def test_an_include_filter_that_drops_context_drops_its_provenance(self):
        body = score('london', 'Hounslow', include='score')
        self.assertNotIn('context', body)
        self.assertNotIn('context.epcDistribution', body.get('provenance', {}))

    def test_it_left_the_planned_list(self):
        planned = score('manchester', 'Trafford')['plannedComponents']
        self.assertNotIn('epcDistribution', planned)
        self.assertIn('crimeBreakdown', planned)

    def test_the_note_says_what_the_figures_are_not(self):
        for words in ('not of every home', 'Context, not scored', '2030', 'as it was assessed', 'certificatesWithoutUprn'):
            self.assertIn(words, app.EPC_NOTE)
        self.assertNotRegex(app.EPC_NOTE, r'\bmeasured\b')


class TheSpecSaysWhatTheLambdaDoes(unittest.TestCase):
    def test_the_few_homes_floor_in_the_api_reference_is_the_lambdas(self):
        import yaml  # noqa: PLC0415 - only this test reads the spec
        spec = Path(__file__).resolve().parents[2] / 'score-demo' / 'openapi.yaml'
        schemas = yaml.safe_load(spec.read_text(encoding='utf-8'))['components']['schemas']
        self.assertIn(f'Under {app.EPC_FEW_HOMES} homes', schemas['EpcTenure']['description'])
        emitted = set(score('london', 'Hounslow')['context']['epcDistribution'])
        self.assertEqual(emitted, set(schemas['EpcDistribution']['required']))
        self.assertEqual(emitted, set(schemas['EpcDistribution']['properties']))

    def test_an_include_that_drops_the_figures_drops_their_credit(self):
        # A field we do not know asks for nothing, so the whole answer goes out, and its credit with it (audit M-3,
        # 2026-12-26: the figures went, the credit did not).
        for include, credited in (('score', False), ('score,context', True), (None, True), ('energy', True),
                                  ('energy,score', False)):
            body = score('london', 'Hounslow', **({'include': include} if include else {}))
            self.assertEqual(app.epc_source_line() in body['sources'], credited, include)
            self.assertEqual('epcDistribution' in body.get('context', {}), credited, include)


class NoUsPlaceCarriesIt(unittest.TestCase):
    def test_new_york_and_the_bay_area_carry_none_of_it(self):
        for city in ('nyc', 'bayarea'):
            for borough in app.CITIES[city]['boroughs']:
                body = score(city, borough)
                self.assertNotIn('epcDistribution', body['context'], borough)
                self.assertNotIn('epcSource', body['context'], borough)
                self.assertFalse([s for s in body['sources'] if 'MHCLG' in s or 'Energy ratings' in s], borough)
                self.assertNotIn('context.epcDistribution', body.get('provenance', {}), borough)


class SmallAndMissing(unittest.TestCase):
    def test_a_tenure_under_the_floor_keeps_its_count_but_no_shares(self):
        code = next(c for c, (city, b) in app.LAD_TO_BOROUGH.items() if b == 'Hounslow')
        bands, owner, private, social, unknown, median, without_uprn = app.EPC_DISTRIBUTION[code]
        few = (0, 0, 10, 20, 30, 0, 0)
        moved = tuple(o + s - f for o, s, f in zip(owner, social, few, strict=True))
        patched = {**app.EPC_DISTRIBUTION, code: (bands, moved, private, few, unknown, median, without_uprn)}
        with patch.object(app, 'EPC_DISTRIBUTION', patched):
            social_entry = score('london', 'Hounslow')['context']['epcDistribution']['byTenure']['socialRented']
        self.assertEqual(social_entry, {'homesWithCertificate': 60, 'fewHomes': True})
        self.assertLess(60, app.EPC_FEW_HOMES)

    def test_a_council_with_no_count_has_no_block_and_no_credit(self):
        with patch.object(app, 'EPC_DISTRIBUTION', {}):
            body = score('london', 'Hounslow')
        self.assertNotIn('epcDistribution', body['context'])
        self.assertNotIn('epcSource', body['context'])
        self.assertFalse([s for s in body['sources'] if s.startswith('Energy ratings')])

    def test_the_period_words_read_as_days(self):
        words = app.epc_period_words()
        self.assertRegex(words, r'^\d{1,2} [A-Z][a-z]+ \d{4} to \d{1,2} [A-Z][a-z]+ \d{4}$')
        y, m, d = (int(p) for p in app.EPC_LODGED[0].split('-'))
        self.assertTrue(words.startswith(f'{d} {app._MONTHS[m - 1]} {y} to '))


if __name__ == '__main__':
    unittest.main()
