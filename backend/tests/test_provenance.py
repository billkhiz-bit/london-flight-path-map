"""Per-field provenance (2026-10-23): every value a response carries says which source answered, how that source
made it, at what resolution and for what period.

The fixtures are LIVE responses captured on 2026-10-23 from the API (before provenance existed): London at all three
quiet tiers (raster TW3 4LB, geometry EC1A 1BB, the Hounslow borough band), Manchester, Cardiff, Norwich, Teesside,
New York and /v1/environment. Captured, not written, so a rule is tested against what the API really says
(feedback: self-authored fixtures are circular). The periods are held to the loaders by tests/test_provenance_periods.py.

The two Bay Area fixtures are LIVE too, captured on 2026-10-29 once release 2 was deployed: Palo Alto by name
(`score-bayarea-city.json`, which until then was this branch's own `resolve_query` output; the live answer matched
it on every scored field) and ZIP 94010 (`score-bayarea-zip.json`, scored as Burlingame, the first fixture carrying
`location.zipResidents`). Palo Alto is here because without it the Bay Area's aircraft line matched NEW YORK's
pattern and Palo Alto would have credited the Port Authority's monitors, and seven of its ten credit lines matched
nothing.

`score-birmingham-epc.json` is LIVE, captured on 2026-12-20 straight after `context.epcDistribution` went live: no
other fixture carried the block, so the every-value loop below never saw it (the same gap audit M-10 found for
`airMeasuredNearby`). `score-southyorkshire-no-airport.json` (S1 2HE) is LIVE from the same day: the one city region
with no airport, whose aircraft figures credit no dataset and carry `NO_AIRPORT_NOTE` instead (Bill, 2026-12-20).
"""

import copy
import json
import os
import sys
import unittest
from pathlib import Path
from unittest.mock import patch

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'lambdas', 'score'))

import app  # noqa: E402

FIXTURES = Path(__file__).resolve().parent / 'fixtures' / 'provenance'
UK_BODIES = ('hmlr-', 'ons-', 'defra-', 'ea-', 'dfe-', 'dft-', 'nhs-', 'uk-aip', 'postcodes-io')


def fixtures():
    return {f.stem: json.loads(f.read_text(encoding='utf-8')) for f in sorted(FIXTURES.glob('*.json'))}


class EveryValueHasItsSource(unittest.TestCase):
    def test_the_fixtures_are_all_there(self):
        # 12 since 2026-11-19: environment-sw11-nearby is a live answer WITH airMeasuredNearby (audit M-10: no fixture had
        # it, so the every-value loop below never saw the block). 14 since 2026-12-20: score-birmingham-epc carries
        # context.epcDistribution, for the same reason, and score-southyorkshire-no-airport the no-airport note.
        self.assertEqual(len(fixtures()), 14)

    def test_every_credit_line_is_known(self):
        unknown = {(name, line[:60]) for name, body in fixtures().items()
                   for line in body.get('sources', []) if isinstance(line, str) and app.provenance_line_ids(line) is None}
        self.assertEqual(unknown, set())

    def test_every_written_credit_line_of_every_city_is_known(self):
        # The fixtures reach only the cities captured: Birmingham's and Manchester's "runway geometry" lines (no runway
        # designator) matched no pattern from 2026-10-23 to 2026-12-20 because no fixture held either. This reads every
        # line CITY_PROVENANCE writes, so a city without a fixture is held too. South Yorkshire's "No operating commercial
        # airport" line is KNOWN as naming no dataset (an empty tuple, never None).
        unknown = {(city, line[:60]) for city, prov in app.CITY_PROVENANCE.items() for line in prov.get('sources', [])
                   if isinstance(line, str) and ': ' in line and app.provenance_line_ids(line) is None}
        self.assertEqual(unknown, set())

    def test_every_value_names_a_source_and_a_method(self):
        # One exception, said in the entry itself: a city region with no airport credits no aviation dataset, so its
        # aircraft figures keep empty sources WITH `NO_AIRPORT_NOTE` (Bill's call, 2026-12-20: keep empty, add a note).
        empty = set()
        for name, body in fixtures().items():
            prov, _ = app.build_provenance(body)
            empty |= {(name, k) for k, e in prov.items()
                      if (not e.get('sources') and e.get('note') != app.NO_AIRPORT_NOTE)
                      or e.get('method') not in app.PROVENANCE_METHODS}
        self.assertEqual(empty, set())

    def test_the_no_airport_note_goes_only_where_no_airport_is_the_reason(self):
        # Exactly South Yorkshire's aircraft figures: never on an entry that names a source, never in another city.
        noted = {(name, k) for name, body in fixtures().items() for k, e in app.build_provenance(body)[0].items()
                 if e.get('note') == app.NO_AIRPORT_NOTE}
        self.assertEqual(noted, {('score-southyorkshire-no-airport', 'components.quiet'),
                                 ('score-southyorkshire-no-airport', 'context.noiseImpactBand')})
        named = {(name, k) for name, body in fixtures().items() for k, e in app.build_provenance(body)[0].items()
                 if e.get('note') == app.NO_AIRPORT_NOTE and e.get('sources')}
        self.assertEqual(named, set())

    def test_every_value_in_the_body_has_an_entry(self):
        # The SET of value fields a body carries == the set provenance describes: a new context field with no rule
        # shows up here by name instead of going out uncredited.
        nearby_seen = 0
        epc_seen = 0
        for name, body in fixtures().items():
            prov, _ = app.build_provenance(body)
            section = 'context' if 'context' in body else 'environment'
            epc_seen += 'epcDistribution' in body[section]
            values = {f'{section}.{k}' for k in body[section]
                      if not k.endswith(('Source', 'Resolution', 'Coverage')) and k not in app._DESCRIBES_ITSELF
                      and k != 'airMeasuredNearby'}
            # /v1/environment's measured block (2026-11-18): its values one level down, by name.
            for kind, entry in body[section].get('airMeasuredNearby', {}).items():
                if isinstance(entry, dict):
                    values |= {f'{section}.airMeasuredNearby.{kind}.{k}' for k in entry
                               if k not in app.AIR_NEARBY_DESCRIBES}
                    nearby_seen += 1
            values |= {f'components.{k}' for k in body.get('components', {})}
            values |= {'score'} if 'score' in body else set()
            self.assertEqual(values - set(prov), set(), name)
        self.assertGreaterEqual(nearby_seen, 2, 'no fixture carried airMeasuredNearby: the loop checked none of it')
        self.assertGreaterEqual(epc_seen, 1, 'no fixture carried epcDistribution: the loop checked none of it')

    def test_every_council_we_serve_keeps_the_published_format(self):
        # Every council in the registry, asked as a caller asks, not the 14 captured: from 22 October to December 2026
        # `inputsWithheld` (15 Bay Area cities) and `crimeNote` (2) went out as {'sources': [], 'method': null}, which
        # openapi.yaml does not allow, and no fixture carried either (audit I-3, 2026-12-26).
        broken, exempt_figures, seen = set(), set(), set()
        asked = 0
        for city, cfg in app.CITIES.items():
            for name in cfg['boroughs']:
                body, status = app.resolve_query({'borough': name, 'city': city})
                self.assertEqual(status, 200, (city, name))
                asked += 1
                prov = app.build_provenance(body)[0]
                broken |= {(city, name, k) for k, e in prov.items()
                           if (not e.get('sources') and e.get('note') != app.NO_AIRPORT_NOTE)
                           or e.get('method') not in app.PROVENANCE_METHODS}
                # The way out of an entry is only for words about the response: a FIGURE put on that list would go
                # out with no source and no test to say so.
                for key in app._DESCRIBES_ITSELF:
                    value = body['context'].get(key)
                    if value is None:
                        continue
                    seen.add(key)
                    said = value.values() if isinstance(value, dict) else [value]
                    exempt_figures |= {(city, name, key) for v in said if not isinstance(v, (str, bool))}
        self.assertEqual(broken, set())
        self.assertEqual(exempt_figures, set())
        self.assertEqual(seen, set(app._DESCRIBES_ITSELF), 'an exempt field no council carries: the loop checked none of it')
        self.assertGreater(asked, 145)

    def test_every_credit_line_sent_for_every_council_is_known(self):
        # The lines as SENT, the ones built per council included: the City of London's crime line matched nothing, so its
        # liveability score named NaPTAN and the NHS and never our own estimate (audit M-4, 2026-12-26). One kind of line
        # names no source on purpose: a component not scored, which must then not be in the answer.
        unknown = set()
        for city, cfg in app.CITIES.items():
            for name in cfg['boroughs']:
                body, _ = app.resolve_query({'borough': name, 'city': city})
                for line in body['sources']:
                    if app.provenance_line_ids(line) is None:
                        not_scored = line.startswith('Liveability: NOT scored here') and 'live' not in body['components']
                        if not not_scored:
                            unknown.add((city, name, line[:70]))
        self.assertEqual(unknown, set())

    def test_an_estimated_crime_rate_is_credited_to_us_and_never_to_ons(self):
        estimated = [(c, n) for c, cfg in app.CITIES.items() for n, bd in cfg['boroughs'].items()
                     if bd.get('crimeEstimated')]
        self.assertEqual(estimated, [('london', 'City of London')])
        for city, cfg in app.CITIES.items():
            for name in cfg['boroughs']:
                body, _ = app.resolve_query({'borough': name, 'city': city})
                sources = body['provenance'].get('components.live', {}).get('sources', [])
                ours = (city, name) in estimated
                self.assertEqual('underflight-crime-estimate' in sources, ours, (city, name))
                self.assertFalse(ours and 'ons-crime-c4' in sources, (city, name))
                if ours:
                    record = body['sourceIndex']['underflight-crime-estimate']
                    self.assertEqual((record['publisher'], record['method']), ('Underflight', 'estimated'))

    def test_the_index_holds_exactly_the_sources_used(self):
        for name, body in fixtures().items():
            prov, index = app.build_provenance(body)
            used = {i for e in prov.values() for i in e['sources'] + [e.get('fittedTo')] if i}
            self.assertEqual(set(index), used, name)
            self.assertTrue(set(index) <= set(app.PROVENANCE_SOURCES), name)


class ItCreditsWhatAnswered(unittest.TestCase):
    def test_a_raster_postcode_credits_defra_alone_for_quiet(self):
        # TW3 4LB's `sources` also lists the UK AIP, which did not answer here.
        prov, _ = app.build_provenance(fixtures()['score-london-raster'])
        self.assertEqual(prov['components.quiet'], {'sources': ['defra-noise-aircraft'], 'method': 'derived', 'basis': 'raster'})

    def test_the_geometry_tier_is_an_estimate_fitted_to_defra(self):
        prov, _ = app.build_provenance(fixtures()['score-teesside'])
        self.assertEqual(prov['components.quiet']['method'], 'estimated')
        self.assertEqual(prov['components.quiet']['fittedTo'], 'defra-noise-aircraft')
        self.assertNotIn('defra-noise-aircraft', prov['components.quiet']['sources'])

    def test_new_york_credits_no_uk_body(self):
        _, index = app.build_provenance(fixtures()['score-nyc-zip'])
        self.assertEqual({i for i in index if i.startswith(UK_BODIES)}, set())

    def test_each_us_metro_credits_its_own_aircraft_estimate(self):
        # The Bay Area's line once matched New York's pattern ("ESTIMATED from the FAA..."), crediting Palo Alto's
        # Quiet Skies to the Port Authority's monitors. Each metro names only its own.
        _, nyc = app.build_provenance(fixtures()['score-nyc-zip'])
        _, bay = app.build_provenance(fixtures()['score-bayarea-city'])
        self.assertEqual({i for i in nyc if i.endswith('-faa-estimate')}, {'nyc-faa-estimate'})
        self.assertEqual({i for i in bay if i.endswith('-faa-estimate')}, {'bayarea-faa-estimate'})
        self.assertEqual({i for i in bay if i.startswith(UK_BODIES + ('nyc-', 'nypd-'))}, set())

    def test_a_bay_area_trend_credits_its_own_county_index(self):
        prov, _ = app.build_provenance(fixtures()['score-bayarea-city'])
        self.assertEqual(prov['context.priceTrendPct']['sources'], ['fhfa-hpi'])
        self.assertEqual(prov['context.avgPriceUsdAtLeast']['sources'], ['census-acs-b25077'])

    def test_defra_and_the_ea_are_modelled_and_nothing_in_a_score_is_measured(self):
        # Only an instrument's reading is "measured"; /v1/score serves none today (AURN and Breathe London are
        # display only). When one is scored, this test changes WITH the methodology, on purpose. Since
        # 2026-11-18 /v1/environment carries them, display only, in `airMeasuredNearby` and nowhere else.
        for name, body in fixtures().items():
            prov, index = app.build_provenance(body)
            self.assertFalse(any(e.get('method') == 'measured' for k, e in prov.items()
                                 if not k.startswith('environment.airMeasuredNearby.')), name)
            for i in index:
                # DEFRA's AURN monitors are its one MEASURED source (an instrument), named so the rule cannot
                # redden the first fixture that carries a monitor (review 2026-11-19).
                if i.startswith(('defra-', 'ea-')):
                    self.assertEqual(index[i]['method'], 'measured' if i == 'defra-aurn' else 'modelled', i)

    def test_a_period_agrees_with_the_line_the_same_response_carries(self):
        # The prose beside a figure and its provenance are two holders of one year: they must not disagree.
        pairs = (('roadNoiseLdenDb', 'roadNoiseSource'), ('no2AnnualMeanUgm3', 'airQualitySource'),
                 ('aircraftNoiseLdenDb', 'aircraftNoiseSource'))
        checked = 0
        for name, body in fixtures().items():
            prov, _ = app.build_provenance(body)
            section = 'context' if 'context' in body else 'environment'
            for value, line in pairs:
                if value in body[section]:
                    self.assertIn(prov[f'{section}.{value}']['period'], body[section][line], (name, value))
                    checked += 1
        self.assertGreater(checked, 5)


class ItDescribesOnlyWhatWasSent(unittest.TestCase):
    def test_an_include_filter_drops_the_provenance_of_what_it_drops(self):
        body = copy.deepcopy(fixtures()['score-london-raster'])
        full, _ = app.build_provenance(body)
        sent = app.with_provenance(body, app.filter_response(body, {'score'}))
        self.assertEqual(set(sent['provenance']), {'score'})
        # The headline still credits what its components came from, though the components were not sent.
        self.assertEqual(sent['provenance']['score'], full['score'])
        self.assertTrue(sent['provenance']['score']['sources'])
        self.assertEqual(set(sent['sourceIndex']), set(full['score']['sources']))

    def test_provenance_and_the_index_can_be_asked_for_by_name(self):
        self.assertTrue({'provenance', 'sourceIndex'} <= app.RESPONSE_FIELDS)

    def test_existing_fields_are_untouched(self):
        body = fixtures()['score-london-raster']
        before = copy.deepcopy(body)
        after = app.with_provenance(copy.deepcopy(body))
        self.assertEqual({k: v for k, v in after.items() if k not in ('provenance', 'sourceIndex')}, before)



class ABatchCarriesOneIndex(unittest.TestCase):
    def test_the_index_is_lifted_to_the_top_and_every_id_resolves_there(self):
        answers = [app.with_provenance(copy.deepcopy(fixtures()[n])) for n in ('score-london-raster', 'score-nyc-zip')]
        queue = iter(answers)
        with patch.object(app, 'resolve_query', side_effect=lambda q: (copy.deepcopy(next(queue)), 200)):
            event = {'httpMethod': 'POST', 'body': json.dumps({'queries': [{'postcode': 'TW3 4LB'}, {'zip': '10001'}]})}
            body = json.loads(app.handle_batch(event, None)['body'])
        self.assertEqual(body['successCount'], 2)
        self.assertEqual([r for r in body['results'] if 'sourceIndex' in r], [])
        used = {i for r in body['results'] for e in r['provenance'].values() for i in e['sources'] + [e.get('fittedTo')] if i}
        self.assertEqual(set(body['sourceIndex']), used)
        self.assertEqual(body['sourceIndex'], {**answers[0]['sourceIndex'], **answers[1]['sourceIndex']})



class TheSpecSaysTheSameWords(unittest.TestCase):
    def test_the_method_enums_in_the_api_reference_are_the_lambdas(self):
        import yaml  # noqa: PLC0415 - only this test reads the spec
        spec = Path(__file__).resolve().parents[2] / 'score-demo' / 'openapi.yaml'
        schemas = yaml.safe_load(spec.read_text(encoding='utf-8'))['components']['schemas']
        for name in ('ProvenanceEntry', 'Source'):
            self.assertEqual(set(schemas[name]['properties']['method']['enum']), set(app.PROVENANCE_METHODS), name)


if __name__ == '__main__':
    unittest.main()
