"""The /api/ page's "Got a 404?" fold, held to the score Lambda (Bill's pick A, 2026-12-01).

Each row names the 404 kinds it explains (`data-kinds`) and quotes the `error` those 404s send, with "..." (an
ellipsis) where the message carries a place. Both sides are READ from their holders, never retyped: NOT_FOUND_REASONS
and every `_not_found()` call in backend/lambdas/score/app.py (parsed with ast), and the rows in api/index.html. A new
kind with no row, a row for a kind that is gone, or a message the Lambda no longer sends turns this red.
"""
import ast
import html
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
APP = ROOT / 'backend' / 'lambdas' / 'score' / 'app.py'
PAGE = ROOT / 'api' / 'index.html'
FOLD = re.compile(r'<details class="limits why404" id="why-404">(.*?)</details>', re.S)
ROW = re.compile(r'<div data-kinds="([^"]+)"><dt><code>(.*?)</code></dt>')


def lambda_404s(source):
    """(NOT_FOUND_REASONS, {kind: [the literal pieces of each `error` sent with that kind]}) from app.py's source."""
    reasons, messages = None, {}
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Assign) and any(getattr(t, 'id', None) == 'NOT_FOUND_REASONS' for t in node.targets):
            reasons = {elt.value for elt in node.value.args[0].elts}  # frozenset({...})
        if isinstance(node, ast.Call) and getattr(node.func, 'id', None) == '_not_found':
            body, kind = node.args
            error = next(v for k, v in zip(body.keys, body.values, strict=True) if getattr(k, 'value', None) == 'error')
            pieces = ([error.value] if isinstance(error, ast.Constant)
                      else [p.value for p in error.values if isinstance(p, ast.Constant)])
            kinds = [kind.value] if isinstance(kind, ast.Constant) else [kind.body.value, kind.orelse.value]
            for k in kinds:
                messages.setdefault(k, []).append(pieces)
    return reasons, messages


def page_rows(page):
    """[(kinds, quoted message)] for each row of the fold."""
    fold = FOLD.search(page)
    assert fold, 'the "Got a 404?" fold (id="why-404") is missing from api/index.html'
    return [(set(kinds.split()), html.unescape(quoted)) for kinds, quoted in ROW.findall(fold.group(1))]


def problems(reasons, messages, rows):
    """Every way the rows and the Lambda disagree, as sentences; empty when they agree."""
    out, named = [], set()
    for kinds, quoted in rows:
        named |= kinds
        fragments = [f.strip() for f in quoted.split('…') if f.strip()]
        for kind in sorted(kinds):
            if kind not in reasons:
                out.append(f'row "{quoted}" names {kind!r}, which is not in NOT_FOUND_REASONS')
            elif not any(all(any(f in piece for piece in pieces) for f in fragments)
                         for pieces in messages.get(kind, [])):
                out.append(f'row "{quoted}" quotes no 404 message the Lambda sends as {kind!r}')
    out += [f'{kind!r} has no row in /api/\'s "Got a 404?" fold' for kind in sorted(reasons - named)]
    return out


def _sides():
    reasons, messages = lambda_404s(APP.read_text(encoding='utf-8'))
    return reasons, messages, page_rows(PAGE.read_text(encoding='utf-8'))


def test_every_404_kind_has_a_true_row():
    reasons, messages, rows = _sides()
    assert reasons and messages and rows
    assert problems(reasons, messages, rows) == []


def test_the_check_reds_on_each_way_it_can_drift():
    """Proven red in memory on each drift, never by editing the files (a mutant on disk can outlive a failed run)."""
    reasons, messages, rows = _sides()
    source = APP.read_text(encoding='utf-8')
    assert problems(reasons | {'new-kind'}, messages, rows), 'a new kind with no row'
    assert problems(reasons, messages, rows[1:]), 'a row dropped'
    assert problems(reasons, messages, rows + [({'made-up'}, 'Not covered yet')]), 'a row for a kind that is gone'
    reworded = lambda_404s(source.replace('Not covered yet:', 'Outside our coverage:'))[1]
    assert problems(reasons, reworded, rows), 'the Lambda rewords a message the page quotes'
    swapped = [(kinds, 'ZIP not currently supported' if 'not-covered' in kinds else quoted) for kinds, quoted in rows]
    assert problems(reasons, messages, swapped), "a row quotes another kind's message"
