"""Tests for scripts/brand_switch.py, the one-step switch of the brand name and web address.

Each test builds a small git repo in a temporary folder and runs the switch on it, so the real
repo is never touched. The new names here are made up (Kestrel, Ovenbird) and must stay so:
the real one is typed in only on switch day. Offline only.
"""

import importlib.util
import os
import subprocess
import sys
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent
SPEC = importlib.util.spec_from_file_location('brand_switch', REPO_ROOT / 'scripts' / 'brand_switch.py')
bs = importlib.util.module_from_spec(SPEC)
sys.modules['brand_switch'] = bs  # a dataclass looks its module up while it is being built
SPEC.loader.exec_module(bs)

FILES = {
    'index.html': (
        '<title>Sky Score: the map</title>\n'
        '<a href="https://skyscore.co.uk/about/">About Sky Score</a>\n'
        '<a href="https://www.skyscore.co.uk/">home</a>\n'
        '<p>Get a Sky Score report. A Sky Score answer.</p>\n'
        '<p>SKY SCORE</p>\n'
        '<p>Write to support@skyscore.co.uk</p>\n'
        '<a href="https://www.linkedin.com/company/sky-score">LinkedIn</a>\n'
        '<p>Kestrel, formerly Sky Score</p>\n'
        '<meta http-equiv="Content-Security-Policy" content="connect-src https://skyscore.co.uk">\n'
        '<!-- the api.skyscore.co.uk host; our sky score -->\n'
    ),
    'mobile/capacitor.config.ts': "appId: 'uk.co.skyscore.app',\nappName: 'Sky Score',\n",
    'js/data.mjs': "const CSV = '/open-data/sky-score-boroughs.csv'; // SKY_SCORE_API_KEY, SkyScoreFreeTier\n",
    'backend/lambdas/signup/app.py': (
        "ALLOWED = [\n"
        "    'https://skyscore.co.uk',\n"
        "    'https://www.skyscore.co.uk',\n"
        "]\n"
        "FOOTER = 'Sky Score - https://skyscore.co.uk'\n"
    ),
    'terms.html': '<p>Sky Score is run by Cubitt33 at skyscore.co.uk.</p>\n',
    'docs/notes.md': 'Sky Score notes\n',
    'area/x/index.html': '<h1>Sky Score area</h1>\n',
    'audit-findings-2026-01-01.json': '{"title": "a Sky Score finding at https://skyscore.co.uk"}\n',
}
CRLF = b'Sky Score line one\r\nsecond line\r\n'
BINARY = b'\x00\x01PDF Sky Score'


def git(root, *args):
    # Signing and hooks off: a machine that signs every commit would otherwise hang or fail here.
    subprocess.run(['git', '-C', str(root), '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=' + os.devnull,  # noqa: S603, S607
                    *args], check=True, capture_output=True)


@pytest.fixture
def repo(tmp_path):
    git(tmp_path, 'init', '-q')
    git(tmp_path, 'config', 'core.autocrlf', 'false')
    for rel, text in FILES.items():
        p = tmp_path / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_bytes(text.encode('utf-8'))
    (tmp_path / 'crlf.txt').write_bytes(CRLF)
    (tmp_path / 'sample.pdf').write_bytes(BINARY)
    git(tmp_path, 'add', '-A')
    git(tmp_path, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-qm', 'init')
    return tmp_path


def read(root, rel):
    return (root / rel).read_bytes().decode('utf-8')


def switch(root, *extra):
    return bs.main(['--name', 'Kestrel', '--domain', 'kestrel.example', '--write', '--root', str(root), *extra])


def snapshot(root):
    return {p: p.read_bytes() for p in root.rglob('*') if p.is_file() and '.git' not in p.parts}


def test_dry_run_writes_nothing(repo):
    before = snapshot(repo)
    assert bs.main(['--root', str(repo)]) == 0
    assert bs.main(['--name', 'Kestrel', '--domain', 'kestrel.example', '--root', str(repo)]) == 0
    assert snapshot(repo) == before


def test_switch_rewrites_what_visitors_read(repo):
    assert switch(repo) == 0
    page = read(repo, 'index.html')
    assert '<title>Kestrel: the map</title>' in page
    assert 'href="https://kestrel.example/about/">About Kestrel<' in page
    assert 'href="https://kestrel.example/">home' in page  # www folds into the apex
    assert '<p>KESTREL</p>' in page
    assert "FOOTER = 'Kestrel - https://kestrel.example'" in read(repo, 'backend/lambdas/signup/app.py')
    assert "appName: 'Kestrel'" in read(repo, 'mobile/capacitor.config.ts')


@pytest.mark.parametrize('name, phrase', [('Kestrel', 'Get a Kestrel report. A Kestrel answer.'),
                                          ('Ovenbird', 'Get an Ovenbird report. An Ovenbird answer.')])
def test_article_follows_how_the_name_sounds(repo, name, phrase):
    bs.main(['--name', name, '--domain', 'x.example', '--write', '--root', str(repo)])
    assert phrase in read(repo, 'index.html')


def test_article_override(repo):
    bs.main(['--name', 'Ovenbird', '--domain', 'x.example', '--article', 'a', '--write', '--root', str(repo)])
    assert 'Get a Ovenbird report' in read(repo, 'index.html')


def test_unknown_article_is_left_and_listed(repo):
    plan = bs.build_plan(repo, bs.PLACEHOLDER_NAME, bs.PLACEHOLDER_DOMAIN, None, False)
    old, new = plan.changed['index.html']
    assert 'Get a Sky Score report' in new
    assert any(r.startswith('article') for p, _, r, _ in plan.manual if p == 'index.html')


def test_internal_identity_is_kept(repo):
    switch(repo)
    assert "appId: 'uk.co.skyscore.app'" in read(repo, 'mobile/capacitor.config.ts')
    assert read(repo, 'js/data.mjs') == FILES['js/data.mjs']


def test_others_move_first(repo):
    switch(repo)
    page = read(repo, 'index.html')
    assert 'support@skyscore.co.uk' in page
    assert 'linkedin.com/company/sky-score' in page
    assert 'formerly Sky Score' in page


def test_waiting_items_are_counted_not_listed(repo):
    # An address waiting on its mailbox is a known item, not a by-hand line: 148 of them would bury the list.
    plan = bs.build_plan(repo, 'Kestrel', 'kestrel.example', 'a', False)
    assert plan.waiting == {'email': 1, 'LinkedIn page': 1}
    assert not [n for p, n, *_ in plan.manual if p == 'index.html' and n in (6, 7)]


def test_emails_move_only_with_the_flag(repo):
    switch(repo, '--emails')
    assert 'support@kestrel.example' in read(repo, 'index.html')


def emails_only(root, *extra):
    return bs.main(['--emails-only', 'mail.example', '--root', str(root), *extra])


def test_emails_only_moves_the_addresses_and_nothing_else(repo):
    # After the switch, mail may live on its own domain (the site on one ending, mail on another). A second full
    # run would rewrite what the switch kept on purpose, so this mode touches the addresses alone.
    before = snapshot(repo)
    assert emails_only(repo, '--write') == 0
    after = snapshot(repo)
    page = read(repo, 'index.html')
    assert 'support@mail.example' in page and '@skyscore.co.uk' not in page
    assert page.replace('support@mail.example', 'support@skyscore.co.uk') == FILES['index.html']
    assert {p for p in after if after[p] != before.get(p)} == {repo / 'index.html'}


def test_emails_only_lists_the_legal_pages_never_rewrites_them(repo):
    (repo / 'privacy.html').write_bytes(b'<a href="mailto:privacy@skyscore.co.uk">privacy@skyscore.co.uk</a>\n')
    git(repo, 'add', 'privacy.html')
    git(repo, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-qm', 'privacy')
    plan = bs.build_plan(repo, bs.PLACEHOLDER_NAME, bs.PLACEHOLDER_DOMAIN, None, False, mail_domain='mail.example')
    assert 'privacy.html' not in plan.changed
    assert [(p, n) for p, n, *_ in plan.manual] == [('privacy.html', 1)]


@pytest.mark.parametrize('extra', [('--name', 'Kestrel'), ('--domain', 'kestrel.example'), ('--emails',)])
def test_emails_only_runs_alone(repo, extra):
    with pytest.raises(SystemExit):
        emails_only(repo, *extra)


@pytest.mark.parametrize('mail', ['https://mail.example', 'mail.example/x', 'support@mail.example', 'mail',
                                  'skyscore.co.uk'])
def test_emails_only_takes_a_bare_new_domain(repo, mail):
    with pytest.raises(SystemExit):
        bs.main(['--emails-only', mail, '--root', str(repo)])


def test_allow_lists_gain_never_lose_the_old_domain(repo):
    plan = bs.build_plan(repo, 'Kestrel', 'kestrel.example', 'a', False)
    switch(repo)
    app = read(repo, 'backend/lambdas/signup/app.py')
    assert "    'https://skyscore.co.uk',\n    'https://www.skyscore.co.uk',\n" in app
    assert 'connect-src https://skyscore.co.uk' in read(repo, 'index.html')
    reasons = {(p, r.split(':')[0]) for p, _, r, _ in plan.manual}
    assert ('backend/lambdas/signup/app.py', 'allow-list (CORS)') in reasons
    assert ('index.html', 'security policy (CSP)') in reasons


def test_record_and_legal_pages_are_not_rewritten(repo):
    plan = bs.build_plan(repo, 'Kestrel', 'kestrel.example', 'a', False)
    switch(repo)
    for rel in ('docs/notes.md', 'area/x/index.html', 'terms.html', 'audit-findings-2026-01-01.json'):
        assert read(repo, rel) == FILES[rel], rel
    assert any(p == 'terms.html' for p, *_ in plan.manual)
    assert plan.left_out == {'docs': 1, 'area': 1, 'audit records': 1}


def test_leftovers_are_listed(repo):
    plan = bs.build_plan(repo, 'Kestrel', 'kestrel.example', 'a', False)
    switch(repo)
    assert '<!-- the api.skyscore.co.uk host; our sky score -->' in read(repo, 'index.html')
    listed = [(p, n) for p, n, r, _ in plan.manual if p == 'index.html']
    assert ('index.html', 10) in listed


def test_line_endings_are_kept(repo):
    switch(repo)
    assert (repo / 'crlf.txt').read_bytes() == b'Kestrel line one\r\nsecond line\r\n'


def test_files_with_the_name_built_in_are_listed(repo):
    plan = bs.build_plan(repo, 'Kestrel', 'kestrel.example', 'a', False)
    assert plan.binaries == ['sample.pdf']


@pytest.mark.parametrize('rel, text', [
    ('scripts/install_cloudfront_index_rewrite.py', "CANONICAL_HOST = 'kestrel.example'\n"),
    ('home/index.html', '<aside class="renamed" aria-label="New name">Sky Score is now Kestrel</aside>\n'),
])
def test_a_second_full_switch_is_refused(repo, capsys, rel, text):
    # Audit M-4, 2026-12-11: run again after the switch, it rewrote the strip to "Kestrel is now Kestrel" and put
    # the canonical host into its own FORWARD_HOSTS. Only the full run is refused; --emails-only still runs.
    p = repo / rel
    p.parent.mkdir(parents=True, exist_ok=True)
    p.write_bytes(text.encode('utf-8'))
    git(repo, 'add', '-A')
    git(repo, '-c', 'user.email=t@example.com', '-c', 'user.name=t', 'commit', '-qm', 'switched')
    before = snapshot(repo)
    with pytest.raises(SystemExit):
        switch(repo)
    assert '--emails-only' in capsys.readouterr().err
    assert snapshot(repo) == before
    assert bs.main(['--emails-only', 'mail.example', '--write', '--root', str(repo)]) == 0


def test_write_refuses_uncommitted_changes(repo):
    (repo / 'index.html').write_bytes(b'<p>Sky Score, edited</p>\n')
    assert switch(repo) == 2
    assert read(repo, 'index.html') == '<p>Sky Score, edited</p>\n'


def test_write_needs_a_real_name_and_domain(repo):
    with pytest.raises(SystemExit):
        bs.main(['--write', '--root', str(repo)])
    with pytest.raises(SystemExit):
        bs.main(['--name', 'Kestrel', '--domain', 'https://kestrel.example', '--root', str(repo)])
