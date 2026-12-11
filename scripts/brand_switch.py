"""Switch the brand name and web address across the repo in one reviewed step.

Nothing in this file names the new brand: it is typed in on switch day (--name,
--domain). Until then a dry run with placeholders shows what would change, what
is kept, and what is left for a by-hand edit. Plan and lists:
claude.ai/artifact/7PdFVeb83XCq6KXQkUVR3W.

Four kinds of mention:
  CHANGE  what a visitor reads: the name, and links to the site (apex and www).
  KEEP    internal identity: the app's ID, API key plans, settings names, file and
          cache names. None of them contains the name as two words or the domain,
          so no CHANGE rule can reach them; the report counts them so that stays seen.
  WAIT    renamed at someone else's end first: email addresses (--emails-only once the
          new mailbox works), the LinkedIn page, Calendly, the App Store page.
  LEAVE   the record: archive, design, docs, the changelog, the generated area pages
          (their builder is changed instead, and rebuilt), and any "formerly ..." line.

Never swapped, always listed BY HAND:
  - a line that allow-lists the domain (CORS, a CSP, a link check, a browser
    permission): the new domain goes in BESIDE the old one, or visitors still on the
    old address (an installed web app, a cached page) break;
  - terms, privacy and /changes: a change to the terms needs its notice;
  - a subdomain other than www (api., mail.): each is its own decision;
  - the name in lower case or split over lines, and "a <name>" while the article is
    unknown (it depends on how the new name sounds: --article).

Usage:
  python scripts/brand_switch.py                                   dry run, placeholders
  python scripts/brand_switch.py --name N --domain D --diff x.patch  dry run, real name
  python scripts/brand_switch.py --name N --domain D --write        switch day
  python scripts/brand_switch.py --emails-only M [--write]          after it: addresses only
Writes nothing unless --write, and refuses --write over uncommitted changes.

After the switch, email moves with --emails-only, never a second full run: that would
rewrite what the switch kept on purpose (a "now called" line, the old host in a
forwarding list). The mail domain need not be the web address's (Bill, 2026-12-09:
the site on underflight.app, mail on underflight.co.uk).
"""

from __future__ import annotations

import argparse
import collections
import difflib
import re
import subprocess
import sys
from dataclasses import dataclass, field
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent

OLD_NAME = 'Sky Score'
OLD_DOMAIN = 'skyscore.co.uk'
PLACEHOLDER_NAME = 'NEW-NAME'
PLACEHOLDER_DOMAIN = 'new-domain.example'

# LEAVE: paths never rewritten. The generated area pages come from their builder.
LEAVE_PREFIXES = ('archive/', 'design/', 'docs/', 'screenshots/', 'store-screenshots/',
                  'area/', 'data/', '.claude/')
LEAVE_SUFFIXES = ('.md',)  # internal docs: a pass of their own after the switch
LEAVE_FILES = ('scripts/brand_switch.py', 'tests/test_brand_switch.py')  # its own patterns
LEAVE_PATTERNS = (('audit records', re.compile(r'^audit-findings-[\w-]+\.json$')),)  # what an audit found, then

# BY HAND: listed line by line, never rewritten.
MANUAL_FILES = ('terms.html', 'privacy.html', 'changes.html')

# A line naming the old domain that does one of these must gain the new domain, not lose the old.
MANUAL_LINES = (
    ('security policy (CSP): add the new domain beside the old',
     re.compile(r'Content-Security-Policy|connect-src|frame-src|img-src|script-src')),
    ('allow-list (CORS): add the new domain beside the old',
     re.compile(r'Allow-Origin|ALLOWED_ORIGIN|^\s*[\'"]https?://(?:www\.)?skyscore\.co\.uk/?[\'"],\s*$')),
    ('link check: accept the new domain too', re.compile(r'netloc\s*[!=]=')),
    ('browser permission: add the new domain', re.compile(r'host_permissions|"matches"\s*:')),
)

# WAIT: protected until their owner has moved. Emails move with --emails.
WAIT = {
    'email': re.compile(r'[\w.+-]+@skyscore\.co\.uk'),
    'LinkedIn page': re.compile(r'linkedin\.com/company/sky-score[\w/-]*'),
    'Calendly': re.compile(r'calendly\.com/bilalkhizar-skyscore[\w/-]*'),
    'App Store page': re.compile(r'apps\.apple\.com/[\w/-]*sky-score[\w/-]*'),
}

# KEEP: counted for the report only (see the module docstring).
KEEP = {
    "the app's ID": re.compile(r'uk\.co\.skyscore\.app'),
    'code names (SkyScore..., SKY_SCORE...)': re.compile(r'\b(?:SkyScore|SKY_SCORE|SKYSCORE|sky_score)\w*'),
    'file and cache names (sky-score-...)': re.compile(r'\bsky-score-[\w.-]+'),
}

FORMERLY = re.compile(r'formerly\s+Sky(?:\s|&nbsp;|&#160;)+Score', re.IGNORECASE)

NAME = re.compile(r'(?:\b(?P<art>[Aa]) )?Sky(?: |&nbsp;|&#160;| )Score')
NAME_UPPER = re.compile(r'SKY SCORE')
DOMAIN = re.compile(r'(?<![\w@.-])(?P<scheme>https?://)?(?:www\.)?skyscore\.co\.uk(?![\w-])')

BRAND_BYTES = re.compile(rb'(?i)sky(?:\s|&nbsp;|&#160;|\xc2\xa0)+score|skyscore\.co\.uk')

# Whatever is still there after the rules ran, outside protected spans, is listed by hand.
LEFTOVER = (
    ('the name in another case or split over lines', re.compile(r'(?i)sky(?:\s|&nbsp;|&#160;)+score')),
    ('a subdomain or a pattern in code', re.compile(r'(?i)skyscore(?:\\?\.)co(?:\\?\.)uk')),
)


@dataclass
class Plan:
    name: str
    domain: str
    article: str | None          # 'a' or 'an'; None while unknown (placeholder)
    emails: bool
    mail_domain: str | None = None   # --emails-only: move the addresses here, and nothing else
    changed: dict = field(default_factory=dict)                     # path -> (old text, new text)
    counts: collections.Counter = field(default_factory=collections.Counter)
    by_part: collections.Counter = field(default_factory=collections.Counter)
    kept: collections.Counter = field(default_factory=collections.Counter)
    waiting: collections.Counter = field(default_factory=collections.Counter)
    manual: list = field(default_factory=list)                      # (path, line no, reason, line)
    left_out: collections.Counter = field(default_factory=collections.Counter)
    binaries: list = field(default_factory=list)
    unreadable: list = field(default_factory=list)


def tracked_files(root: Path) -> list[str]:
    out = subprocess.run(['git', '-C', str(root), 'ls-files', '-z'],  # noqa: S603, S607  (fixed arguments)
                         capture_output=True, check=True).stdout
    return [p for p in out.decode('utf-8').split('\0') if p]


def leave_reason(path: str) -> str | None:
    if path in LEAVE_FILES:
        return 'this switch and its test'
    for prefix in LEAVE_PREFIXES:
        if path.startswith(prefix):
            return prefix.rstrip('/')
    if path.endswith(LEAVE_SUFFIXES):
        return 'internal docs (.md)'
    for label, rx in LEAVE_PATTERNS:
        if rx.match(path):
            return label
    return None


def part(path: str) -> str:
    top = path.split('/', 1)[0] if '/' in path else ''
    if top == 'backend':
        return 'backend tests' if '/tests/' in path else 'backend (API, emails)'
    if top in ('mobile', 'extension', 'mcp-server'):
        return 'app, extension, MCP'
    if top in ('tests', 'scripts'):
        return top
    return 'site pages and config'


def line_at(text: str, pos: int) -> tuple[int, int, int]:
    """(line number, start, end) of the line holding text[pos]."""
    start = text.rfind('\n', 0, pos) + 1
    end = text.find('\n', pos)
    return text.count('\n', 0, pos) + 1, start, (len(text) if end < 0 else end)


def overlaps(span, spans) -> bool:
    s, e = span
    return any(s < pe and e > ps for ps, pe in spans)


def plan_emails_only(path: str, text: str, plan: Plan) -> None:
    """After the switch: move the old domain's addresses to the mail domain and touch nothing else.

    The legal pages' addresses are listed, never moved: a change there needs its notice.
    """
    found = list(WAIT['email'].finditer(text))
    if not found:
        return
    if path in MANUAL_FILES:
        listed = set()
        for m in found:
            n, s, e = line_at(text, m.start())
            if n not in listed:  # a mailto link and its text are one line to edit
                listed.add(n)
                plan.manual.append((path, n, 'terms, privacy or /changes: edit by hand, with its notice', text[s:e]))
        return
    pieces, last = [], 0
    for m in found:
        local = m.group(0).split('@', 1)[0]
        pieces += [text[last:m.start()], f'{local}@{plan.mail_domain}']
        last = m.end()
        plan.counts['email address'] += 1
        plan.by_part[part(path)] += 1
    pieces.append(text[last:])
    plan.changed[path] = (text, ''.join(pieces))


def plan_file(path: str, text: str, plan: Plan) -> None:
    """Work out one file's changes into *plan*; touches nothing on disk."""
    if plan.mail_domain:
        plan_emails_only(path, text, plan)
        return
    for label, rx in KEEP.items():
        plan.kept[label] += len(rx.findall(text))

    if path in MANUAL_FILES:
        for m in NAME.finditer(text):
            n, s, e = line_at(text, m.start())
            plan.manual.append((path, n, 'terms, privacy or /changes: edit by hand, with its notice', text[s:e]))
        for m in DOMAIN.finditer(text):
            n, s, e = line_at(text, m.start())
            plan.manual.append((path, n, 'terms, privacy or /changes: edit by hand, with its notice', text[s:e]))
        return

    protected: list[tuple[int, int]] = []
    for label, rx in WAIT.items():
        if label == 'email' and plan.emails:
            continue
        for m in rx.finditer(text):
            protected.append(m.span())
            plan.waiting[label] += 1
    for m in FORMERLY.finditer(text):
        protected.append(m.span())

    # A line that allow-lists the domain is protected whole and listed, once.
    seen_lines = set()
    for m in re.finditer(r'(?i)skyscore\.co\.uk|Sky Score', text):
        if overlaps(m.span(), protected):
            continue
        n, s, e = line_at(text, m.start())
        if n in seen_lines:
            continue
        seen_lines.add(n)
        line = text[s:e]
        for reason, rx in MANUAL_LINES:
            if rx.search(line):
                protected.append((s, e))
                plan.manual.append((path, n, reason, line))
                break

    edits: list[tuple[int, int, str]] = []

    def add(span, new):
        if not overlaps(span, protected) and not overlaps(span, [(s, e) for s, e, _ in edits]):
            edits.append((span[0], span[1], new))
            return True
        return False

    if plan.emails:
        for m in WAIT['email'].finditer(text):
            local = m.group(0).split('@', 1)[0]
            if add(m.span(), f'{local}@{plan.domain}'):
                plan.counts['email address'] += 1

    for m in NAME.finditer(text):
        art = m.group('art')
        if art and plan.article is None:
            # The article depends on the new name's sound: leave "a <old>" alone, list it.
            n, s, e = line_at(text, m.start())
            plan.manual.append((path, n, 'article before the name: decided on the day (--article)', text[s:e]))
            continue
        if art:
            want = plan.article if art == 'a' else plan.article.capitalize()
            new = f'{want} {plan.name}'
        else:
            new = plan.name
        if add(m.span(), new):
            plan.counts['name'] += 1
            plan.by_part[part(path)] += 1
    for m in NAME_UPPER.finditer(text):
        if add(m.span(), plan.name.upper()):
            plan.counts['name in capitals'] += 1
            plan.by_part[part(path)] += 1
    for m in DOMAIN.finditer(text):
        if add(m.span(), (m.group('scheme') or '') + plan.domain):
            plan.counts['web address'] += 1
            plan.by_part[part(path)] += 1

    edits.sort()
    new_text, last = [], 0
    for s, e, new in edits:
        new_text.append(text[last:s])
        new_text.append(new)
        last = e
    new_text.append(text[last:])
    result = ''.join(new_text)

    # Anything of the old brand still standing outside a protected span is listed by hand.
    # Edits never add or remove a newline, so line numbers hold across them.
    done = {(p, n) for p, n, *_ in plan.manual if p == path}
    new_protected = shift_spans(protected, edits)
    for reason, rx in LEFTOVER:
        for m in rx.finditer(result):
            if overlaps(m.span(), new_protected):
                continue
            n, s, e = line_at(result, m.start())
            if (path, n) in done:
                continue
            done.add((path, n))
            plan.manual.append((path, n, reason, result[s:e]))

    if result != text:
        plan.changed[path] = (text, result)


def shift_spans(spans, edits):
    """Move protected spans to where they sit after *edits* (sorted, non-overlapping)."""
    out = []
    for s, e in spans:
        delta_s = sum(len(new) - (ee - es) for es, ee, new in edits if ee <= s)
        delta_e = sum(len(new) - (ee - es) for es, ee, new in edits if ee <= e)
        out.append((s + delta_s, e + delta_e))
    return out


def build_plan(root: Path, name: str, domain: str, article: str | None, emails: bool,
               mail_domain: str | None = None) -> Plan:
    plan = Plan(name=name, domain=domain, article=article, emails=emails, mail_domain=mail_domain)
    for path in tracked_files(root):
        full = root / path
        try:
            raw = full.read_bytes()
        except OSError:
            continue
        has_brand = bool(BRAND_BYTES.search(raw))
        reason = leave_reason(path)
        if reason:
            if has_brand:
                plan.left_out[reason] += 1
            continue
        if b'\0' in raw[:8192]:
            if has_brand:
                plan.binaries.append(path)
            continue
        if not BRAND_BYTES.search(raw):
            continue
        try:
            text = raw.decode('utf-8')
        except UnicodeDecodeError:
            plan.unreadable.append(path)
            continue
        plan_file(path, text, plan)
    plan.manual.sort()
    return plan


def dirty(root: Path, paths) -> list[str]:
    if not paths:
        return []
    out = subprocess.run(['git', '-C', str(root), 'status', '--porcelain', '--', *paths],  # noqa: S603, S607  (paths from git ls-files)
                         capture_output=True, text=True, check=True).stdout
    return [line[3:] for line in out.splitlines() if line.strip()]


def write(root: Path, plan: Plan) -> None:
    for path, (_, new) in plan.changed.items():
        # newline='' keeps each file's own line endings; utf-8 keeps a BOM as its character.
        with open(root / path, 'w', encoding='utf-8', newline='') as fh:
            fh.write(new)


def diff_text(plan: Plan) -> str:
    chunks = []
    for path, (old, new) in sorted(plan.changed.items()):
        chunks.extend(difflib.unified_diff(old.splitlines(keepends=True), new.splitlines(keepends=True),
                                           f'a/{path}', f'b/{path}', n=1))
    return ''.join(chunks)


def report_emails_only(plan: Plan, dry: bool) -> str:
    head = 'DRY RUN, nothing written' if dry else 'WRITTEN'
    lines = [f'Email move ({head}): addresses @{OLD_DOMAIN} -> @{plan.mail_domain}; nothing else is touched',
             f'CHANGE: {plan.counts["email address"]} addresses in {len(plan.changed)} files']
    for k, v in plan.by_part.most_common():
        lines.append(f'  in {k}: {v}')
    lines.append('LEAVE (not rewritten): ' + ', '.join(f'{k} {v} files' for k, v in plan.left_out.most_common()))
    lines.append(f'BY HAND: {len(plan.manual)} lines')
    for path, n, reason, line in plan.manual:
        lines.append(f'    {path}:{n}  [{reason.split(":")[0]}]  {line.strip()[:110]}')
    lines.append(f'BEFORE --write: {plan.mail_domain} verified in SES eu-west-2 (DKIM and its MAIL FROM), with a few'
                 ' weeks of real mail behind it.')
    lines.append('THEN: SES_IDENTITY in scripts/check_aws_permissions.py; a backend deploy passing SignupSenderAddress'
                 ' explicitly (SAM keeps the live value); preflight.')
    return '\n'.join(lines)


def report(plan: Plan, dry: bool, every_line: bool = False) -> str:
    if plan.mail_domain:
        return report_emails_only(plan, dry)
    lines = []
    head = 'DRY RUN, nothing written' if dry else 'WRITTEN'
    lines.append(f'Brand switch ({head}): name -> {plan.name}, web address -> {plan.domain}')
    total = sum(plan.counts.values())
    lines.append(f'CHANGE: {total} mentions in {len(plan.changed)} files')
    for k, v in plan.counts.most_common():
        lines.append(f'  {k}: {v}')
    for k, v in plan.by_part.most_common():
        lines.append(f'  in {k}: {v}')
    lines.append('KEEP (internal identity, untouched): ' + ', '.join(f'{k} {v}' for k, v in plan.kept.items() if v))
    lines.append('WAIT (renamed at their end first): ' + ', '.join(f'{k} {v}' for k, v in plan.waiting.most_common())
                 + ('' if plan.emails else '  [emails move with --emails-only once the new mailbox works]'))
    lines.append('LEAVE (not rewritten): ' + ', '.join(f'{k} {v} files' for k, v in plan.left_out.most_common()))
    reasons = collections.Counter(r for _, _, r, _ in plan.manual)
    lines.append(f'BY HAND: {len(plan.manual)} lines')
    for r, v in reasons.most_common():
        lines.append(f'  {v:4}  {r}')
    if every_line:
        for path, n, reason, line in plan.manual:
            lines.append(f'    {path}:{n}  [{reason.split(":")[0]}]  {line.strip()[:110]}')
    else:
        per_file = collections.Counter(path for path, *_ in plan.manual)
        lines.append('  by file (--list for every line): '
                     + ', '.join(f'{p} {v}' for p, v in per_file.most_common()))
    if plan.binaries:
        lines.append('REMAKE (files with the name built in): ' + ', '.join(plan.binaries))
    if plan.unreadable:
        lines.append('NOT UTF-8, skipped: ' + ', '.join(plan.unreadable))
    builders = sorted(p for p in plan.changed if re.match(r'scripts/build_\w+\.py$', p))
    lines.append('THEN: rerun with --write every builder changed here, then preflight (each --check):')
    lines.append('  ' + (', '.join(builders) or 'none'))
    lines.append('  plus build_area_pages.py --write (area/ is LEAVE: its builder carries the name);'
                 ' the sample street report and its still; pictures with the name drawn in;')
    lines.append('  a backend deploy passing ConfirmUrlBase explicitly (SAM keeps the live value).')
    return '\n'.join(lines)


def already_switched(root: Path, domain: str) -> str | None:
    """Why a FULL switch must not run on this tree, or None (audit M-4, 2026-12-11).

    After the switch the old name stands only where the rename is explained (the front page's strip, its
    alternateName, the forwarding hosts), so a second full run rewrites the explanation itself: the strip reads
    "Underflight is now Underflight" and the canonical host joins its own FORWARD_HOSTS, a redirect to itself.
    The mail addresses move with --emails-only, which this does not refuse."""
    installer = root / 'scripts' / 'install_cloudfront_index_rewrite.py'
    if installer.exists():
        m = re.search(r"^CANONICAL_HOST = '([^']+)'", installer.read_text(encoding='utf-8'), re.M)
        if m and m.group(1).lower() == domain.lower():
            return (f'the site is already on {domain}: a second full run would undo the rename strip, alternateName '
                    'and the forwarding; for the mail addresses use --emails-only')
    front = root / 'home' / 'index.html'
    if front.exists() and '<aside class="renamed"' in front.read_text(encoding='utf-8'):
        return ('the front page already says the product was renamed: a full run now would rewrite that '
                'explanation; for the mail addresses use --emails-only')
    return None


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    ap.add_argument('--name', help='the new name, exactly as written (typed in on the day)')
    ap.add_argument('--domain', help='the new web address, e.g. example.app (no https://)')
    ap.add_argument('--article', choices=('a', 'an'),
                    help='"a" or "an" before the new name; default from its first letter')
    ap.add_argument('--emails', action='store_true', help='move email addresses too (new mailbox working)')
    ap.add_argument('--emails-only', metavar='MAIL_DOMAIN',
                    help="after the switch: move the old domain's addresses to MAIL_DOMAIN, and nothing else")
    ap.add_argument('--diff', metavar='FILE', help='write the full change as a unified diff')
    ap.add_argument('--list', action='store_true', help='print every by-hand line, not counts per file')
    ap.add_argument('--write', action='store_true', help='switch day: rewrite the files')
    ap.add_argument('--root', default=str(REPO_ROOT), help=argparse.SUPPRESS)
    args = ap.parse_args(argv)

    root = Path(args.root)
    name = args.name or PLACEHOLDER_NAME
    domain = (args.domain or PLACEHOLDER_DOMAIN).strip()
    if re.match(r'(?i)https?://', domain) or '/' in domain:
        ap.error('--domain takes a bare domain, e.g. example.app')
    article = args.article
    if article is None and args.name:
        article = 'an' if name[:1].upper() in 'AEIOU' else 'a'

    mail = None
    if args.emails_only is not None:
        mail = args.emails_only.strip().lower()
        if args.name or args.domain or args.article or args.emails:
            ap.error('--emails-only runs alone: the name and web address have already moved')
        if not re.fullmatch(r'[a-z0-9-]+(\.[a-z0-9-]+)+', mail):
            ap.error('--emails-only takes a bare mail domain, e.g. example.co.uk')
        if mail == OLD_DOMAIN:
            ap.error('the mail domain must differ from the old')
    elif args.write:
        if not (args.name and args.domain):
            ap.error('--write needs --name and --domain: the placeholders never reach a file')
        if name == OLD_NAME or domain == OLD_DOMAIN:
            ap.error('the new name and domain must differ from the old')
        done = already_switched(root, domain)
        if done:
            ap.error(done)

    plan = build_plan(root, name, domain, article, args.emails, mail_domain=mail)

    if args.write:
        stale = dirty(root, list(plan.changed))
        if stale:
            print('Refused: uncommitted changes in files the switch would rewrite (commit or stash first):',
                  *stale, sep='\n  ', file=sys.stderr)
            return 2
        write(root, plan)

    print(report(plan, dry=not args.write, every_line=args.list))
    if args.diff:
        Path(args.diff).write_text(diff_text(plan), encoding='utf-8', newline='')
        print(f'diff written: {args.diff}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
