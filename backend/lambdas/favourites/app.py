"""
Underflight favourites Lambda, DynamoDB CRUD for saved properties.

Audit C3 mitigation: opaque device-token auth.

Previously every endpoint accepted a `userId` from the query string or
body, untrusted. Anyone with a userId could read / write / delete that
user's favourites (OWASP A01, IDOR).

The new contract:
- Caller must send `X-Device-Token` header containing a UUID v4.
- The header is the partition key; userId in query/body is rejected.
- This isn't auth, anyone who learns a token can use it. But:
  - Tokens are 122-bit random (UUID v4); guessing one is infeasible.
  - Tokens never appear in URLs (no leakage via referer headers,
    server logs, browser history).
  - Format is validated, garbage / sniffed query strings are rejected.

Backwards compat: the old localStorage `flightmap_device_id` payload
was a non-UUID string, so existing data is orphaned by this change.
Acceptable in pre-launch, users re-save favourites under their new
token. The old rows remain in DDB until manually cleaned.

Other audit items addressed in this rewrite:
- C7, specific exception types + `logger.exception` final guard.
- M3, `datetime.utcnow()` → `datetime.now(timezone.utc).isoformat()`.
- I16, proper `decimal.Decimal` JSON encoder for boto3 Decimal types.
"""

import json
import logging
import os
import re
from datetime import UTC, datetime
from decimal import Decimal

import boto3
from boto3.dynamodb.conditions import Key
from botocore.config import Config
from botocore.exceptions import BotoCoreError, ClientError

CORS_ORIGIN = os.environ.get('CORS_ORIGIN', '*')
TABLE_NAME = os.environ.get('FAVOURITES_TABLE', 'london-flight-map-favourites')

# See signup/app.py _BOTO_CONFIG (audit I14): botocore's 60s defaults inside
# a 28s function meant the 503 "storage temporarily unavailable" branch could
# never run for a hung call. One DynamoDB hop per request.
# Audit M-12, 2026-11-27 (Bill's pick "per service"): `max_attempts: 2` is two RETRIES to botocore, three attempts in
# all, (2 + 8) x 3 + 1 + 2 s of backoff = 33 s against the 28 s Timeout. DynamoDB answers in milliseconds, so ONE retry
# on a 4 s read: (2 + 4) x 2 + 1 = 13 s.
_BOTO_CONFIG = Config(
    connect_timeout=2,
    read_timeout=4,
    retries={'total_max_attempts': 2, 'mode': 'standard'},
)
_SEQUENTIAL_HOPS = 1
dynamodb = boto3.resource('dynamodb', region_name='eu-west-2', config=_BOTO_CONFIG)
table = dynamodb.Table(TABLE_NAME)

logger = logging.getLogger()
logger.setLevel(logging.INFO)

# Accept either canonical UUID (8-4-4-4-12 hex, with hyphens) or a bare
# 32-char hex string. Case-insensitive. UUIDs only, random 32-byte hex
# is also accepted in case the frontend uses crypto.getRandomValues
# directly without UUID formatting.
_TOKEN_PATTERN = re.compile(
    r'^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$',
    re.IGNORECASE,
)

# The `postcode` field is a location KEY, not strictly a postcode. The
# frontend writes six different shapes into it (index.html):
#   full UK postcode    'SW11 1AA'
#   UK outcode          'TW3'          (lookupPostcode outcode fallback, ~5540)
#   NYC ZIP / ZIP+4     '10001', '10001-1234'
#   area + postcode     "Shepherd's Bush (W12 8LJ)"   (~6365)
#   NYC area + ZIP      'Astoria (11102)'             (~6354)
#   a borough NAME      'Kensington and Chelsea'
#     — the borough card's SAVE button passes data-fav-name as BOTH the
#     postcode and the borough (legacy behaviour, index.html ~7851).
# A strict postcode regex would 400 the last three and break the most
# common save path, so this validates the shape of a *location key*:
# ASCII letters / digits / a small punctuation set, plus a hard length
# cap. That keeps junk out of the sort key without rejecting anything
# the product actually sends. Verified against every AREA_MAP,
# NYC_AREA_MAP and BOROUGH_DATA name in index.html (306 values; longest
# real key 'Kensington and Chelsea (SW11 1AA)', 33 chars).
_LOCATION_PATTERN = re.compile(r"^[A-Za-z0-9 ()'.,&-]+$")

# Length caps. DynamoDB only rejects at 400 KB per item / 1024 B per sort
# key, so a caller can currently store ~400 KB of junk per write. Nothing
# caps items per token or tokens per client, the table has no TTL, and
# PointInTimeRecovery keeps 35 days of continuous backup — so junk written
# today outlives deletion of the items themselves. Capping each field
# bounds a favourite to well under 2 KB, cutting the storage and PITR
# amplification of an abusive write by roughly three orders of magnitude.
#
# We REJECT rather than truncate: truncating would silently corrupt a
# user's own notes, and would still admit the write, which is the thing
# being bounded. Rejecting also matches signup/app.py's precedent
# ('Email or name exceeds maximum length.').
MAX_LOCATION_LEN = 64  # postcode (sort key) and borough
MAX_NOISE_LEVEL_LEN = 48
MAX_CITY_LEN = 32
MAX_NOTES_LEN = 1000
MAX_SCORE_LEN = 16


def get_device_token(event):
    """Extract and validate the device token from headers. Returns the
    canonicalised lowercase hex (no hyphens) or None if absent / malformed."""
    headers = event.get('headers') or {}
    # API Gateway can lower-case header names depending on integration.
    token = (headers.get('X-Device-Token') or headers.get('x-device-token') or '').strip()
    if not token or not _TOKEN_PATTERN.match(token):
        return None
    return token.lower().replace('-', '')


def validate_favourite(body):
    """Validate a POST body before it reaches put_item.

    Returns None when the body is acceptable, otherwise a dict ready to
    hand straight to `response(400, ...)`.

    This is not a crash / injection / IDOR guard — DynamoDB already
    rejects oversized items and non-string keys, GET only ever queries
    the caller's own token, and the frontend escapes every field on
    render. It exists to bound unbounded junk-item accrual (see the
    length-cap rationale above).

    POST only. DELETE deliberately keeps the looser `if not postcode`
    check so rows saved before these rules landed — which may hold
    values this regex now rejects — remain deletable.
    """
    postcode = body.get('postcode', '')
    if not postcode:
        return {'error': 'Postcode is required'}
    if not isinstance(postcode, str):
        return {'error': 'Postcode must be a string.'}
    if len(postcode) > MAX_LOCATION_LEN:
        return {'error': f'Postcode exceeds the maximum length of {MAX_LOCATION_LEN} characters.'}
    if not _LOCATION_PATTERN.match(postcode) or not any(c.isalnum() for c in postcode):
        return {
            'error': 'Postcode is not a recognisable location.',
            'expected': (
                'A UK postcode or outcode, an NYC ZIP, or an area / borough '
                "name, e.g. 'SW11 1AA', 'TW3', '10001', 'Astoria (11102)'."
            ),
        }

    for field, cap in (
        ('borough', MAX_LOCATION_LEN),
        ('noiseLevel', MAX_NOISE_LEVEL_LEN),
        ('city', MAX_CITY_LEN),
        ('notes', MAX_NOTES_LEN),
    ):
        value = body.get(field, '')
        if value is None or value == '':
            continue
        if not isinstance(value, str):
            return {'error': f'{field} must be a string.'}
        if len(value) > cap:
            return {'error': f'{field} exceeds the maximum length of {cap} characters.'}

    # buyerScore is str()-coerced into the item, so a nested object or a
    # 100k-digit integer would otherwise land as a very large attribute.
    # Restrict it to a scalar whose string form is short. `bool` is
    # excluded explicitly because it is a subclass of int.
    score = body.get('buyerScore', 0)
    if isinstance(score, bool) or not isinstance(score, (int, float, str)):
        return {'error': 'buyerScore must be a number.'}
    try:
        score_text = str(score)
    except ValueError:
        # CPython 3.11+ caps int -> str conversion at 4300 digits and
        # raises here. An integer that long is junk by definition, so
        # treat it as an over-length score rather than letting the
        # ValueError escape to the 500 guard.
        return {'error': f'buyerScore exceeds the maximum length of {MAX_SCORE_LEN} characters.'}
    if len(score_text) > MAX_SCORE_LEN:
        return {'error': f'buyerScore exceeds the maximum length of {MAX_SCORE_LEN} characters.'}

    return None


class _DecimalEncoder(json.JSONEncoder):
    """JSON encoder that converts boto3 Decimal values to int / float as
    appropriate. Replaces the previous `hasattr(v, 'is_finite')` heuristic."""

    def default(self, obj):
        if isinstance(obj, Decimal):
            return int(obj) if obj == int(obj) else float(obj)
        return super().default(obj)


def handler(event, context):
    method = event.get('httpMethod', 'GET')

    try:
        # OPTIONS never reaches this function: the three /favourites methods
        # in template.yaml are POST, GET and DELETE, and API Gateway answers
        # the CORS preflight from its own MOCK integration with the Globals
        # CORS headers. This branch was unreachable and a test exercised it
        # as if it were the live preflight (audit M17). Kept as an explicit
        # refusal so a future route wiring cannot fall through to the token
        # check below and answer a preflight 401.
        if method == 'OPTIONS':
            return response(405, {'error': 'Preflight is answered by API Gateway, not this function.'})

        # All non-OPTIONS methods require a valid device token.
        token = get_device_token(event)
        if not token:
            return response(
                401,
                {
                    'error': 'X-Device-Token header missing or malformed.',
                    'expected': 'UUID v4 (e.g. 550e8400-e29b-41d4-a716-446655440000) or 32-char hex.',
                },
            )

        if method == 'GET':
            result = table.query(KeyConditionExpression=Key('userId').eq(token))
            return response(200, {'favourites': result.get('Items', [])})

        if method == 'POST':
            try:
                body = json.loads(event.get('body') or '{}')
            except (ValueError, RecursionError) as exc:  # audit M-3: deep nesting, 4,300+ digit integers
                logger.warning('Invalid JSON body on POST: %s', type(exc).__name__)
                return response(400, {'error': 'Invalid JSON body.'})
            if not isinstance(body, dict):
                return response(400, {'error': 'JSON body must be an object.'})

            error = validate_favourite(body)
            if error:
                logger.info('Rejected favourite write: %s', error['error'])
                return response(400, error)

            postcode = body['postcode']

            # No silent defaults for the two fields a reader interprets
            # (audit M17): `city` defaulted to 'london', which filed any
            # non-site caller's saved Manchester postcode under London, and
            # `buyerScore` to '0', which reads as the worst possible score
            # rather than "not given". Absent stays absent ('' for the
            # string, '' for the score), and the site always sends both.
            item = {
                'userId': token,  # partition key is the device token
                'postcode': postcode,
                'borough': body.get('borough', ''),
                'noiseLevel': body.get('noiseLevel', ''),
                'buyerScore': '' if body.get('buyerScore') is None else str(body.get('buyerScore')),
                'notes': body.get('notes', ''),
                'timestamp': datetime.now(UTC).isoformat(),
                'city': body.get('city', ''),
            }
            table.put_item(Item=item)
            return response(200, {'message': 'Saved', 'item': item})

        if method == 'DELETE':
            try:
                body = json.loads(event.get('body') or '{}')
            except (ValueError, RecursionError) as exc:  # audit M-3: deep nesting, 4,300+ digit integers
                logger.warning('Invalid JSON body on DELETE: %s', type(exc).__name__)
                return response(400, {'error': 'Invalid JSON body.'})
            # A non-object body raised on `.get`, and a non-string postcode
            # reached delete_item as a key of the wrong type - both answered
            # 503 "storage backend temporarily unavailable" for what was a
            # bad request (audit M3).
            if not isinstance(body, dict):
                return response(400, {'error': 'JSON body must be an object.'})
            if 'postcodes' in body:
                return delete_many(token, body['postcodes'])
            postcode = body.get('postcode', '')
            if not isinstance(postcode, str) or not postcode.strip():
                return response(400, {'error': 'Postcode is required and must be a string'})
            # Past DynamoDB's 1,024-byte sort key its ValidationException answered 503
            # (audit M-11, 12 Nov 2026). A save refuses anything over the cap, so no
            # stored favourite is longer: a longer delete is the caller's 400.
            if len(postcode) > MAX_LOCATION_LEN:
                return response(400, {'error': f'Postcode exceeds the maximum length of {MAX_LOCATION_LEN} characters.'})
            table.delete_item(Key={'userId': token, 'postcode': postcode})
            return response(200, {'message': 'Deleted'})

        return response(405, {'error': 'Method not allowed'})

    except (BotoCoreError, ClientError) as exc:
        logger.warning('DynamoDB error in favourites: %s', exc)
        return response(503, {'error': 'Storage backend temporarily unavailable.'})
    except Exception as exc:  # pragma: no cover, final guard
        logger.exception('Unhandled exception in favourites handler: %s', exc)
        return response(500, {'error': 'Internal server error'})


MAX_DELETE_BATCH = 25  # DynamoDB's BatchWriteItem limit: one call, so one hop (_SEQUENTIAL_HOPS)


def delete_many(token, postcodes):
    """DELETE ALL SAVED PLACES (Bill's pick A, 2026-11-23, mock-up claude.ai/artifact/86m9oyizi3kZiuDpUSdZx4).

    The map names every place it listed, up to MAX_DELETE_BATCH a request, and they go in ONE BatchWriteItem: one
    DynamoDB call, inside the hop budget test_handlers holds against the function's timeout (a server-side "all" would
    Query and then write: two hops). Every key is built HERE from the caller's own token, so a list can only ever delete
    that token's places. A place DynamoDB leaves unprocessed is named back in `notDeleted`, so the map never says
    "deleted" over a place still stored; the map forgets its token only when that list is empty."""
    if (not isinstance(postcodes, list) or not 1 <= len(postcodes) <= MAX_DELETE_BATCH
            or not all(isinstance(p, str) and p.strip() and len(p) <= MAX_LOCATION_LEN for p in postcodes)):
        return response(400, {'error': f'postcodes must be a list of 1 to {MAX_DELETE_BATCH} postcodes, each a string '
                                       f'of at most {MAX_LOCATION_LEN} characters.'})
    unique = list(dict.fromkeys(postcodes))  # a repeated key in one batch is DynamoDB's ValidationException
    out = dynamodb.batch_write_item(RequestItems={
        TABLE_NAME: [{'DeleteRequest': {'Key': {'userId': token, 'postcode': p}}} for p in unique]})
    left = [r['DeleteRequest']['Key']['postcode'] for r in (out.get('UnprocessedItems') or {}).get(TABLE_NAME, [])]
    if left:
        logger.warning('Delete many: %d of %d unprocessed', len(left), len(unique))
    return response(200, {'message': 'Deleted', 'deleted': len(unique) - len(left), 'notDeleted': left})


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
            'Access-Control-Allow-Headers': 'Content-Type,Authorization,X-Device-Token',
            'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS',
        },
        'body': json.dumps(body, cls=_DecimalEncoder),
    }
