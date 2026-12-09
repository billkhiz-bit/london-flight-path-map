import json
import logging
import os
import re
from datetime import datetime
from urllib.error import HTTPError, URLError
from urllib.parse import quote
from urllib.request import Request, urlopen

CORS_ORIGIN = os.environ.get('CORS_ORIGIN', '*')

logger = logging.getLogger()
logger.setLevel(logging.INFO)


def _log_district(postcode):
    """The postcode DISTRICT for log lines ('SW11 1AA' -> 'SW11'), never the full
    postcode. A full postcode averages ~15 homes and can point at one, and
    privacy.html s2d promises logs hold the district only. Each Lambda deploys
    alone, so each carries this copy; backend/tests/test_log_privacy.py holds
    all of them to the same rule.
    """
    clean = re.sub(r'\s', '', str(postcode or '')).upper()
    # A postcode's SHAPE or nothing: on a free-text input the old rule (drop the
    # last three characters) logged '10DOWNINGSTREET,LONDONSW1A' (audit
    # 2026-10-05 M-2).
    if not re.fullmatch(r'[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}', clean):
        return '?'
    return clean[:-3]

OGL_ATTRIBUTION = (
    'Sold prices: HM Land Registry. Contains public sector information licensed under the Open Government Licence v3.0.'
)


def _pref_label(node):
    """Pull the human label out of a Land Registry SKOS-ish concept.

    `propertyType` is not a string. It is an object whose `prefLabel` is a LIST
    OF OBJECTS: [{'_value': 'flat-maisonette', '_lang': 'en'}]. The previous
    code took prefLabel[0] and returned that object, which serialised into the
    response and rendered as "[object Object]" in every consumer.

    Returns '' rather than a placeholder when the shape is unfamiliar: an
    unknown property type is better shown as nothing than as a guess.
    """
    labels = (node or {}).get('prefLabel')
    if isinstance(labels, list) and labels:
        first = labels[0]
        if isinstance(first, dict):
            return first.get('_value', '')
        if isinstance(first, str):
            return first
    if isinstance(labels, str):
        return labels
    return ''


def _concept_id(node):
    """The last segment of a Land Registry concept's URI ('.../def/common/leasehold' -> 'leasehold'),
    or '' when the node has no URI.

    The URI is the concept's identity; its labels are display text and are not cased alike across
    fields (estateType's prefLabel is 'Leasehold', propertyType's is 'flat-maisonette'; seen at
    TW9 3PZ 2026-10-20). Matching the URI keeps a relabelling from silently emptying a field.
    """
    about = node.get('_about') if isinstance(node, dict) else None
    if not isinstance(about, str) or '/' not in about:
        return ''
    # [-1], not [1]: a URI ending in '/' (or '/' alone) is empty once stripped, and [1] raised, turning
    # one odd concept into a 500 for every sale at the postcode (code review, 2026-10-20).
    return about.rstrip('/').rsplit('/', 1)[-1]


# Price Paid Data's two categories. A: a standard sale at full market value to a private
# individual, the only one Underflight's price figures use. B ("additional price paid"):
# repossessions, sales to companies, buy-to-lets identified by a mortgage, power-of-sale
# transfers, and every property of type 'other'. A HOME can be category B, which the
# property type alone cannot show (2026-10-19: the map named type 'other' "not a home").
# An unrecognised URI maps to '': shown as nothing, never guessed.
_CATEGORY = {'standardPricePaidTransaction': 'A', 'additionalPricePaidTransaction': 'B'}
_ESTATE = {'freehold': 'freehold', 'leasehold': 'leasehold'}


def _iso_date(raw):
    """Normalise Land Registry's RFC-style date to ISO, or '' if unparseable.

    They send 'Thu, 17 Oct 1996' — no time, no timezone, day name first. Every
    consumer here treats dates as ISO and slices the first ten characters, which
    turned that into 'Thu, 17 Oc'. Converting once at the boundary is better than
    teaching each consumer a second date format.
    """
    if not raw:
        return ''
    try:
        return datetime.strptime(raw.strip(), '%a, %d %b %Y').strftime('%Y-%m-%d')
    except (TypeError, ValueError):
        # Unrecognised shape: hand back what we were given rather than invent a
        # date. A visibly odd string is debuggable; a fabricated one is not.
        return raw


def handler(event, context):
    try:
        params = event.get('queryStringParameters') or {}
        postcode = params.get('postcode', '')

        if not postcode:
            return response(400, {'error': 'postcode parameter is required'})

        # DO NOT substitute '+' for the space here.
        #
        # This read `.replace(' ', '+')` and was then passed through quote()
        # below, which percent-encodes the plus as %2B. Land Registry therefore
        # received the literal string "WA2+8SN" and matched nothing, so this
        # endpoint returned an EMPTY LIST WITH HTTP 200 for every postcode ever
        # queried. It has never returned a transaction.
        #
        # It looked healthy the whole time: no error, no exception, no log line,
        # just `transactions: []` — indistinguishable from a postcode with no
        # recorded sales, which is a real and common case. Isolated 2026-08-06
        # against WA2 8SN, which has records: space encoding returns 3 items,
        # %2B returns 0, no-space returns 0.
        #
        # quote() already encodes a space as %20 and Land Registry accepts that.
        clean = postcode.strip().upper()
        # A UK postcode's shape before it reaches Land Registry or a log line, as
        # the score Lambda's lookup_postcode() requires (audit 2026-10-05 M-2).
        if not re.fullmatch(r'[A-Z]{1,2}[0-9][A-Z0-9]?[0-9][A-Z]{2}', re.sub(r'\s', '', clean)):
            return response(400, {'error': 'postcode must be a UK postcode, e.g. SW11 1AA'})

        # HM Land Registry Price Paid Data - official free API
        url = (
            f'https://landregistry.data.gov.uk/data/ppi/transaction-record.json'
            f'?propertyAddress.postcode={quote(clean)}'
            f'&_pageSize=10'
            f'&_sort=-transactionDate'
        )

        req = Request(url, headers={'Accept': 'application/json'})
        try:
            with urlopen(req, timeout=10) as resp:
                data = json.loads(resp.read().decode())
        except (HTTPError, URLError, TimeoutError) as exc:
            logger.warning('Land Registry lookup failed for %s: %s', _log_district(postcode), exc)
            return response(
                503,
                {
                    'error': 'Sold-prices upstream temporarily unavailable.',
                    'postcode': postcode,
                },
            )
        except json.JSONDecodeError as exc:
            logger.warning('Land Registry returned non-JSON for %s: %s', _log_district(postcode), exc)
            return response(
                502,
                {
                    'error': 'Sold-prices upstream returned malformed data.',
                    'postcode': postcode,
                },
            )

        # THE ENVELOPE, DEFENSIVELY (2026-09-13 audit, I13). This read
        # `data.get('result', {}).get('items', [])`, so a Land Registry rename
        # of either key - or a body that is a list - answered 200 with
        # `transactions: []`, which the site renders as "no recorded sales",
        # for every postcode in the country, silently. epc/app.py:284 fixed
        # this exact shape on 2026-08-31 and calls it "verbatim the
        # sold_prices scar"; the scar itself was never closed. An empty list
        # is a measurement; an unreadable envelope is an outage.
        result = data.get('result') if isinstance(data, dict) else None
        items = result.get('items') if isinstance(result, dict) else None
        if not isinstance(items, list):
            logger.warning('Land Registry envelope unreadable for %s: keys=%s', _log_district(postcode),
                           sorted(data.keys()) if isinstance(data, dict) else type(data).__name__)
            return response(
                502,
                {
                    'error': 'Sold-prices upstream returned an unexpected shape.',
                    'postcode': postcode,
                },
            )

        results = []
        for item in items:
            if not isinstance(item, dict):
                continue
            # A sale with no price is not a data point: publishing it as 0
            # (audit M14) put a free house in the list two lines below a
            # sibling that returns '' "rather than a placeholder".
            if not isinstance(item.get('pricePaid'), (int, float)):
                continue
            address = item.get('propertyAddress') or {}
            results.append(
                {
                    'price': item.get('pricePaid'),
                    'date': _iso_date(item.get('transactionDate', '')),
                    # saon is the flat or unit ('FLAT 2'); without it every flat in a
                    # building read as the same address.
                    'saon': address.get('saon') or '',
                    'address': address.get('paon', ''),
                    'street': address.get('street', ''),
                    'type': _pref_label(item.get('propertyType')),
                    'category': _CATEGORY.get(_concept_id(item.get('transactionCategory')), ''),
                    'estate': _ESTATE.get(_concept_id(item.get('estateType')), ''),
                    'newBuild': item.get('newBuild', False),
                }
            )

        return response(
            200,
            {
                'postcode': postcode,
                'transactions': results,
                'sources': [OGL_ATTRIBUTION],
            },
        )

    except Exception as exc:  # pragma: no cover, final guard
        logger.exception('Unhandled exception in sold_prices handler: %s', exc)
        return response(500, {'error': 'Internal server error'})


def response(status, body):
    if status >= 500:
        # [5XX] (2026-10-27): API Gateway counts a 5xx but cannot say whose, and a handler that RETURNS one logs
        # nothing else; backend/tests/test_5xx_logged.py holds every builder to this line.
        logger.warning('[5XX] %s %s', status, str(body.get('error', '') if isinstance(body, dict) else '')[:200])
    return {
        'statusCode': status,
        'headers': {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': CORS_ORIGIN,
            'Strict-Transport-Security': 'max-age=31536000',
            'X-Content-Type-Options': 'nosniff',
            'Access-Control-Allow-Headers': 'Content-Type',
            'Access-Control-Allow-Methods': 'GET,OPTIONS',
        },
        'body': json.dumps(body),
    }
