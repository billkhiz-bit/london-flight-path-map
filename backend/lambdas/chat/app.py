"""
Underflight chat Lambda — RETRIEVAL-ONLY.

Restored 2026-08-06 from the pre-6bad8ce Bedrock Lambdas, deliberately NOT as
the free-form assistant that was removed. The difference is the whole point.

WHY RETRIEVAL-ONLY. A free-form model asked "what's crime like in Barking?"
answers fluently whether or not it knows. On 2026-08-03 Barking's own crime rate
in this repo was corrected from 105 to 84.2 against ONS Table C4, and 29 of 33
boroughs were wrong. A model that invents a plausible figure would undo that
work in a sentence, in a product whose entire value proposition is that its
numbers are defensible.

So the model never supplies data. It is handed the exact JSON that /v1/score
returned and may only phrase it. Three mechanisms enforce that:

  1. The context comes from invoking ScoreFunction directly — the same code
     path /v1/score serves, so an answer cannot drift from the API. Reasoning
     borrowed from the bulk scorer, which reuses resolve_query for the same
     reason.
  2. The system prompt forbids stating any figure not present in the payload,
     and requires "I don't have that" over a guess.
  3. verify_answer() checks it. Every number in the reply must appear in the
     retrieved context; anything else is flagged and the response carries
     `grounded: false`. A prompt is a request, not a guarantee — this is the
     part that can actually fail.

The response always includes the context used, so any claim is checkable
against the same data the site and API serve.
"""

import json
import logging
import os
import re

import boto3
from botocore.config import Config

CORS_ORIGIN = os.environ.get('CORS_ORIGIN', '*')

# The endpoint is us-east-1; the rest of the stack is eu-west-2. The model
# ID's `us.` prefix is a CROSS-REGION INFERENCE PROFILE, so Bedrock may serve
# the call from any US region in that profile - a disclosure SUBPROCESSORS.md
# row 18 and s5 carry, and test_data_residency.py asserts (audit M18). The
# country is the residency claim; the region within it is AWS's choice.
BEDROCK_REGION = os.environ.get('BEDROCK_REGION', 'us-east-1')
NOVA_LITE_MODEL_ID = os.environ.get('NOVA_LITE_MODEL_ID', 'us.amazon.nova-2-lite-v1:0')

SCORE_FUNCTION_NAME = os.environ.get('SCORE_FUNCTION_NAME', '')

MAX_BODY_BYTES = 4096
MAX_QUESTION_CHARS = 500

# Nova Lite at ~$0.06/1M in, $0.24/1M out. A capped 400-token reply keeps a
# single exchange near $0.0003. The cap is also a safety rail: an unbounded
# max_tokens on a public endpoint is somebody else's budget to spend.
MAX_OUTPUT_TOKENS = 400

logger = logging.getLogger()

# THE INNER BUDGET MUST FIT INSIDE THE OUTER ONE (2026-08-31, audit I16).
#
# Both clients below were built with botocore's DEFAULTS: connect_timeout 60,
# read_timeout 60, and a retry mode that makes up to 5 attempts on a throttle.
# This function's Timeout is 28 (API Gateway will not wait past 29). So when
# Bedrock throttles nova-lite - a shared-capacity model in us-east-1, called
# from eu-west-2 - botocore retried with backoff, elapsed passed 28s, and Lambda
# was killed MID-CALL. `ask_model`'s `except Exception` never ran, so the caller
# got a raw 502 with no CORS headers and no JSON envelope instead of the
# 503 {'error': 'The assistant is unavailable right now.'} that exists for
# exactly this.
#
# Same class as audit I3 (2026-08-22), which lowered NhsFunction from 45s to 28s
# because "at 45s that branch could never run inside the caller's window, so a
# slow upstream produced a raw 504 instead of the degraded answer the code was
# written to give". That sweep fixed function-timeout-exceeds-gateway-cap and
# did not look at client-timeout-exceeds-function-timeout. /nhs already gets
# this right (timeout=26 under 28); chat was the one place an inner budget
# exceeded its outer one.
#
# Hoisted to module scope for the second half of the finding: chat rebuilt a
# client on EVERY invocation, which is 50-200ms of the same budget, while
# favourites and signup already build theirs once.
# ONE attempt, not two (2026-09-13 audit, I14): this function makes TWO
# sequential calls (ScoreFunction invoke, then Bedrock), and (2+8) x 2
# attempts x 2 hops is 40s against a 28s Timeout - the budget test modelled
# one hop. A throttled Bedrock call now answers the 503 straight away, which
# is the degraded response this endpoint exists to give.
# THE CLIENTS THEMSELVES are built once per container, lazily (audit M15).
# The comment above said "hoisted to module scope" from 2026-09-13, and only
# the Config was: both boto3.client() calls still ran on every request, so
# the 50-200 ms the hoist was meant to save was still being spent twice.
# Lazy rather than at import so a unit test that never reaches AWS builds
# nothing, and so a missing region at import time cannot fail the module.
_CLIENTS = {}


def _lambda_client():
    if 'lambda' not in _CLIENTS:
        _CLIENTS['lambda'] = boto3.client('lambda', config=_BOTO_CONFIG)
    return _CLIENTS['lambda']


def _bedrock_client():
    if 'bedrock' not in _CLIENTS:
        _CLIENTS['bedrock'] = boto3.client(
            'bedrock-runtime', region_name=BEDROCK_REGION, config=_BOTO_CONFIG
        )
    return _CLIENTS['bedrock']


# ONE attempt (audit M-12, 2026-11-27, Bill's pick "per service"): `max_attempts: 1` was one RETRY to botocore (it
# reads N as retries), so each call could take (2 + 8) x 2 + a 1 s backoff = 21 s, 42 s for the two, against the 28 s
# Timeout. A model that has hung for 8 s rarely answers a second ask in time; the 503 below is the better answer.
_BOTO_CONFIG = Config(
    connect_timeout=2,
    read_timeout=8,
    retries={'total_max_attempts': 1, 'mode': 'standard'},
)
_SEQUENTIAL_HOPS = 2
logger.setLevel(logging.INFO)

SYSTEM_PROMPT = """You answer questions about UK and NYC property locations for Underflight.

You will be given a JSON object containing the ONLY data you may use.

Rules, in order of importance:
1. NEVER state a number, score, price, rate or percentage that does not appear
   in the JSON. Not an estimate, not an approximation, not a typical value.
2. If the JSON does not contain what was asked, say plainly that you do not
   have that data. Do not substitute general knowledge about the area.
3. If the JSON contains a `coverage.notices` array, and your answer touches the
   component it refers to, include that limitation in your reply.
4. Be brief. Two or three sentences unless asked for more.
5. Do not speculate about future prices, and do not give investment advice.

You are a presenter of retrieved data, not a source of it."""


def cors_headers():
    return {
        'Access-Control-Allow-Origin': CORS_ORIGIN,
        'Strict-Transport-Security': 'max-age=31536000',
        'X-Content-Type-Options': 'nosniff',
        'Access-Control-Allow-Methods': 'POST,OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type,X-Api-Key',
        'Access-Control-Max-Age': '86400',
    }


def response(status, body):
    if status >= 500:
        # [5XX] (2026-10-27): API Gateway counts a 5xx but cannot say whose, and a handler that RETURNS one logs
        # nothing else; backend/tests/test_5xx_logged.py holds every builder to this line.
        logger.warning('[5XX] %s %s', status, str(body.get('error', '') if isinstance(body, dict) else '')[:200])
    return {
        'statusCode': status,
        'headers': {'Content-Type': 'application/json', **cors_headers()},
        'body': json.dumps(body),
    }


def retrieve_context(query):
    """Fetch real scoring data by invoking ScoreFunction directly.

    Direct invoke rather than an HTTP call to /v1/score: it runs the identical
    code path with no API key to provision, no egress, and no possibility of the
    chat answer and the API disagreeing. Returns (context_dict, error_string,
    http_status): the status is what the CALLER should answer with, because
    the two failure families are not the caller's to tell apart:

      - the score API answered 4xx (postcode not recognised, city not covered)
        -> 400, carrying the score API's own message so there is one wording;
      - the score function CRASHED, answered 5xx, returned something that was
        not a response, or could not be reached -> 502 naming the scoring
        service. A crash arrives as the runtime's error envelope
        (`{"errorMessage": ..., "errorType": ...}` with `FunctionError` set on
        the invoke result), which carries no `statusCode` at all - and until
        2026-09-15 that fell through to "That location could not be resolved"
        as a 400, blaming the caller's postcode for our outage (13 Sep audit,
        M14). A 400 is retried by nobody; a 502 is.
    """
    if not SCORE_FUNCTION_NAME:
        return None, 'Scoring backend is not configured.', 500

    params = {k: v for k, v in query.items() if v}
    event = {
        'httpMethod': 'GET',
        'queryStringParameters': params or None,
    }

    try:
        result = _lambda_client().invoke(
            FunctionName=SCORE_FUNCTION_NAME,
            InvocationType='RequestResponse',
            Payload=json.dumps(event).encode(),
        )
        payload = json.loads(result['Payload'].read().decode())
    except Exception as exc:  # noqa: BLE001 — upstream shape is not ours to trust
        logger.exception('[CHAT_RETRIEVAL_FAILED] %r', exc)
        return None, 'Could not reach the scoring service.', 502

    if result.get('FunctionError') or not isinstance(payload, dict):
        # The runtime's error envelope, not a response: the score function
        # raised. Log the envelope (it names the exception) and say so.
        logger.error('[CHAT_RETRIEVAL_CRASHED] %r', payload)
        return None, 'The scoring service failed; try again shortly.', 502

    status = payload.get('statusCode')
    if status != 200:
        try:
            inner = json.loads(payload.get('body') or '{}')
        except (TypeError, ValueError):
            inner = {}
        if not isinstance(status, int) or status >= 500:
            logger.error('[CHAT_RETRIEVAL_UPSTREAM_5XX] status=%r body=%r', status, inner)
            return None, 'The scoring service failed; try again shortly.', 502
        # Surfacing the score API's own message keeps one wording for
        # "postcode not recognised" rather than inventing a second.
        return None, inner.get('error', 'That location could not be resolved.'), 400

    try:
        return json.loads(payload['body']), None, 200
    except (KeyError, TypeError, ValueError):
        return None, 'Scoring service returned an unreadable response.', 502


# Numbers that carry no factual claim on their own. Without this, "2 or 3
# sentences" style phrasing and ordinals trip the grounding check constantly and
# it stops meaning anything.
_TRIVIAL_NUMBERS = {'0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'}


def extract_numbers(text):
    """Every numeric token in a string, normalised for comparison."""
    return {n.replace(',', '').rstrip('.') for n in re.findall(r'\d[\d,]*\.?\d*', text or '')}


_SCORE_CUE = re.compile(
    r'(\bscore[sd]?\b|\brat(?:ed|ing)\b|\bout of (?:10|ten)\b|/\s*10\b)', re.IGNORECASE
)


def _numbers_with_score_cue(text):
    """(number, near_score) for every number in `text`.

    `near_score` is True when a score cue sits within 24 characters on
    either side, which is how "the quiet score is 9" and "9 out of 10" are
    told apart from "3 things worth noting" - the same integer, one of them a
    claim about the data.
    """
    out = []
    for m in re.finditer(r'\d[\d,]*\.?\d*', text or ''):
        number = m.group(0).replace(',', '').rstrip('.')
        # The 10 in "out of 10" / "/10" is the SCALE, not a claim - it is the
        # cue, and must stay trivial or every grounded score would fail on
        # its own denominator.
        before = (text or '')[max(0, m.start() - 8):m.start()]
        if number == '10' and re.search(r'(out of|/)\s*$', before, re.IGNORECASE):
            out.append((number, False))
            continue
        window = (text or '')[max(0, m.start() - 24):m.end() + 24]
        out.append((number, bool(_SCORE_CUE.search(window))))
    return out


def verify_answer(answer, context):
    """Check that every figure in the answer appears in the retrieved data.

    The system prompt ASKS the model not to invent numbers. This checks whether
    it did — the difference between an instruction and a control. Returns
    (grounded, ungrounded_numbers).

    Deliberately conservative: it compares against the raw JSON text, so a
    number appearing anywhere in the payload passes. It will not catch a model
    that pairs a real number with the wrong label. It WILL catch the failure
    that matters most — a fluent, plausible figure that came from nowhere.
    """
    # STRUCTURAL numbers are not evidence (2026-09-13 audit, I11). Every
    # London payload carries priceRankInCity {rank: n, of: 33}, so "of: 33"
    # let "330,000 pounds" pass (330000 -> strip zeros -> 33) and "rank: 12"
    # let "120,000" pass. The rank pair is removed from the haystack, and the
    # strip-trailing-zeros equivalence is applied to DECIMALS only - a figure
    # like 330,000 is grounded by 330000 in the payload or not at all.
    grounding = context
    if isinstance(context, dict) and isinstance(context.get('context'), dict):
        inner = {k: v for k, v in context['context'].items() if k != 'priceRankInCity'}
        grounding = {**context, 'context': inner}
    haystack = extract_numbers(json.dumps(grounding))
    # Rounded forms: the payload holds 7.0 and a natural answer says "7".
    haystack |= {n.rstrip('0').rstrip('.') for n in haystack if '.' in n}

    ungrounded = []
    for number, near_score in _numbers_with_score_cue(answer):
        # A 0-10 integer is trivial in PROSE ("3 things worth noting") and
        # NOT trivial beside a score cue ("the quiet score is 9", "9 out of
        # 10"), because the score scale is 0-10 too - the whole scale this
        # endpoint exists to ground was passing unexamined (audit I11).
        trivial = number in _TRIVIAL_NUMBERS and not near_score
        if trivial or number in haystack:
            continue
        # DECIMALS only on THIS side too (found rehearsing the AI Tinkerers
        # demo, 2026-09-17). The I11 fix narrowed the equivalence above to
        # decimals in the PAYLOAD and left this line stripping integers, so
        # "The score is 50" and "about 500,000 pounds" both became "5" and
        # were grounded by `score: 5.0` - any whole-number component grounded
        # every multiple of ten of itself. The docstring's rule ("330,000 is
        # grounded by 330000 in the payload or not at all") was half done.
        if '.' in number and number.rstrip('0').rstrip('.') in haystack:
            continue
        ungrounded.append(number)

    return (not ungrounded), ungrounded


def ask_model(question, context):
    """Single Bedrock call. Returns (answer, error)."""
    bedrock = _bedrock_client()

    user_text = (
        f'DATA (the only permitted source):\n{json.dumps(context, indent=1)}\n\n'
        f'QUESTION: {question}'
    )

    body = {
        'system': [{'text': SYSTEM_PROMPT}],
        'messages': [{'role': 'user', 'content': [{'text': user_text}]}],
        'inferenceConfig': {'maxTokens': MAX_OUTPUT_TOKENS, 'temperature': 0.2},
    }

    try:
        result = bedrock.invoke_model(
            modelId=NOVA_LITE_MODEL_ID,
            body=json.dumps(body).encode(),
        )
        parsed = json.loads(result['body'].read().decode())
        return parsed['output']['message']['content'][0]['text'].strip(), None
    except Exception as exc:  # noqa: BLE001
        logger.exception('[CHAT_MODEL_FAILED] %r', exc)
        return None, 'The assistant is unavailable right now.'


def handler(event, context):
    # The final guard the other six Lambdas carry and this one did not (I12):
    # anything that escapes _handle is a 500 WITH the CORS headers and the
    # JSON envelope, never a raw 502 from the runtime.
    try:
        return _handle(event, context)
    except Exception as exc:  # pragma: no cover, final guard
        logger.exception('Unhandled exception in chat handler: %s', exc)
        return response(500, {'error': 'Internal server error'})


def _handle(event, context):
    method = (event.get('httpMethod') or 'POST').upper()
    if method == 'OPTIONS':
        return {'statusCode': 204, 'headers': cors_headers(), 'body': ''}

    raw = event.get('body') or '{}'
    if len(raw) > MAX_BODY_BYTES:
        return response(413, {'error': f'Request body exceeds {MAX_BODY_BYTES} bytes.'})

    try:
        payload = json.loads(raw)
    except (TypeError, ValueError, RecursionError):  # audit M-3: deep nesting
        return response(400, {'error': 'Invalid or missing JSON body.'})
    # A valid-JSON NON-OBJECT (`[1]`, `"x"`, `123`) raised AttributeError on
    # `.get` below and escaped the handler - and this is the one Lambda of
    # seven with no final guard, so the caller got a raw 502 with no CORS
    # headers and no JSON envelope (2026-09-13 audit, I12). The I16 comment
    # above names that exact failure for timeouts; this is the same door.
    if not isinstance(payload, dict):
        return response(400, {'error': 'JSON body must be an object.'})
    if payload.get('question') is not None and not isinstance(payload.get('question'), str):
        return response(400, {'error': 'question must be a string.'})

    question = (payload.get('question') or '').strip()
    if not question:
        return response(400, {'error': 'question is required.'})
    if len(question) > MAX_QUESTION_CHARS:
        return response(400, {'error': f'question exceeds {MAX_QUESTION_CHARS} characters.'})

    # Typed fields, or a 400 that says which - a list where a string was
    # expected also raised past the handler.
    for key in ('postcode', 'borough', 'city', 'persona'):
        if payload.get(key) is not None and not isinstance(payload.get(key), str):
            return response(400, {'error': f'{key} must be a string.'})
    query = {
        'postcode': (payload.get('postcode') or '').strip(),
        'borough': (payload.get('borough') or '').strip(),
        'city': (payload.get('city') or '').strip(),
        'persona': (payload.get('persona') or '').strip(),
    }
    if not query['postcode'] and not query['borough']:
        return response(400, {'error': 'Provide either postcode or borough.'})

    retrieved, err, status = retrieve_context(query)
    if err:
        return response(status, {'error': err})

    answer, err = ask_model(question, retrieved)
    if err:
        return response(503, {'error': err})

    grounded, ungrounded = verify_answer(answer, retrieved)
    if not grounded:
        # Do NOT return the text. A fluent answer containing a number that came
        # from nowhere is the single failure this endpoint exists to prevent,
        # and shipping it with a warning attached would still put it on screen.
        # The numbers are the evidence the control fired and came from the
        # MODEL, not the user. The question text is deliberately not logged
        # (it did log 120 characters until 2026-09-28): a caller can type
        # anything, including personal data, and privacy.html s2d does not
        # cover it. Its length is enough to tell a probe from a real question.
        logger.warning('[CHAT_UNGROUNDED] numbers=%r question_chars=%d', ungrounded, len(question))
        return response(
            200,
            {
                'answer': (
                    "I can't answer that from the data I have for this location. "
                    'Try asking about the score, its components, prices or crime.'
                ),
                'grounded': False,
                'context': retrieved,
            },
        )

    return response(200, {'answer': answer, 'grounded': True, 'context': retrieved})
