"""Underflight news on the website (Bill's pick A, 2026-12-17): scripts/build_news_pages.py draws /news/<id>/ from the
issue file the email is sent from. These hold that the page says the issue's words and nothing of the email's own
(unsubscribe, campaign tags), that an unlisted page stays out of search and the sitemap, that "public" has one holder,
and that --check reds on a page that differs or one no issue calls for."""
import json
import re
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
import build_area_pages as area  # noqa: E402
import build_news_pages as news  # noqa: E402

WEB_ISSUES = [i for i in news.issues() if news.web_of(i)]


def page_of(issue_id: str) -> str:
    return (ROOT / 'news' / issue_id / 'index.html').read_text(encoding='utf-8')


# What can carry a link to a visitor or a crawler. Not our own notes (.md, docs/), the tests, or the function the email is
# sent from: none of them is served.
SERVED = ('.html', '.js', '.mjs', '.css', '.json', '.txt', '.xml', '.yaml', '.webmanifest', '.svg')
NOT_SERVED = ('node_modules/', 'tests/', 'docs/', 'backend/', 'archive/')


def linking_to(issue_id: str, root: Path) -> list[str]:
    """Every file the site serves that names the issue's page, the page itself aside. Every KIND of file (audit M-9,
    2026-12-26): only .html and sitemap.xml were read, so a link from llms.txt or a js/ module would have passed. What git
    tracks, plus the built pages and sitemaps it does not (the planes pages)."""
    tracked = subprocess.run(['git', 'ls-files', '-z'], cwd=root, capture_output=True, check=True).stdout.decode('utf-8').split('\0')  # noqa: S603, S607 - git with fixed arguments
    built = [p.relative_to(root).as_posix() for found in (root.glob('*.xml'), root.glob('*.txt'), root.rglob('*.html')) for p in found]
    files = {f for f in [*tracked, *built] if f.endswith(SERVED) and not f.startswith(NOT_SERVED)}
    return sorted(f for f in files - {f'news/{issue_id}/index.html'} if (root / f).is_file()
                  and f'news/{issue_id}' in (root / f).read_text(encoding='utf-8', errors='replace'))


def test_an_issue_with_a_page_is_here():
    # Every test below that walks WEB_ISSUES would pass on an empty list.
    assert [i['id'] for i in WEB_ISSUES] == sorted(i['id'] for i in WEB_ISSUES)
    assert '2026-12' in [i['id'] for i in WEB_ISSUES]


@pytest.mark.parametrize('issue', WEB_ISSUES, ids=lambda i: i['id'])
def test_the_page_says_every_word_of_its_issue(issue):
    page = page_of(issue['id'])
    said = [issue.get('heading', ''), issue.get('intro', ''), news.NEWS.month_name(issue['id'])]
    for item in issue['items']:
        said += [item[k] for k in ('topic', 'title', 'fact', 'factNote', 'body', 'label') if item.get(k)]
    missing = [w for w in said if w and area.e(w) not in page]
    assert missing == []


@pytest.mark.parametrize('issue', WEB_ISSUES, ids=lambda i: i['id'])
def test_each_change_links_its_own_page_without_the_emails_tags(issue):
    page = page_of(issue['id'])
    hrefs = re.findall(r'class="go" href="([^"]+)"', page)
    assert hrefs == [re.sub(r'^https://underflight\.app', '', item['link']) for item in issue['items']]
    # The email's parts stay in the email: no unsubscribe line, no campaign tags, no token.
    for email_only in ('nsubscribe', 'utm_', 'token', "You're getting this"):
        assert email_only not in page, email_only


@pytest.mark.parametrize('issue', [i for i in WEB_ISSUES if i['web'] == 'unlisted'], ids=lambda i: i['id'])
def test_an_unlisted_page_asks_not_to_be_indexed_and_nothing_links_to_it(issue):
    rel = f'news/{issue["id"]}/index.html'
    assert area.asks_noindex(rel)
    url = f'/news/{issue["id"]}/'
    assert url not in (ROOT / 'sitemap.xml').read_text(encoding='utf-8')
    assert linking_to(issue['id'], ROOT) == [], 'an unlisted issue is a link Bill hands out, never one the site carries'
    assert not (ROOT / 'news' / 'index.html').exists() or issue['id'] not in (ROOT / 'news' / 'index.html').read_text(encoding='utf-8')


@pytest.mark.parametrize('carrier', ['llms.txt', 'js/count.mjs', 'sitemap-planes.xml', 'about/index.html', 'data/notes.json'])
def test_a_link_from_any_kind_of_file_is_found(tmp_path, carrier):
    subprocess.run(['git', 'init', '-q'], cwd=tmp_path, check=True)  # noqa: S603, S607 - git with fixed arguments
    for name in (carrier, 'news/2026-12/index.html', 'docs/notes.md', 'backend/issue.json'):
        (tmp_path / name).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / name).write_text('https://underflight.app/news/2026-12/', encoding='utf-8')
    subprocess.run(['git', 'add', '.'], cwd=tmp_path, check=True)  # noqa: S603, S607 - git with fixed arguments
    assert linking_to('2026-12', tmp_path) == [carrier]


def test_a_public_issue_is_indexable_and_listed_on_news():
    issue = {**WEB_ISSUES[0], 'web': 'public'}
    page = news.render(issue)
    assert not area.noindex_in(page)
    index = news.render_index([issue])
    assert f'href="/news/{issue["id"]}/"' in index and not area.noindex_in(index)


def test_public_has_one_holder(monkeypatch):
    # build_area_pages.public_news() is what the sitemap reads; a builder that read "public" differently would list
    # a page the sitemap leaves out, or the other way round.
    assert area.public_news() == [i['id'] for i in news.issues() if i.get('web') == 'public']
    real = area.public_news()
    monkeypatch.setattr(area, 'public_news', lambda: sorted({WEB_ISSUES[0]['id'], *real}))
    if WEB_ISSUES[0]['web'] != 'public':
        with pytest.raises(SystemExit, match='one holder'):
            news.pages()


def test_an_unknown_web_value_is_refused():
    with pytest.raises(SystemExit, match='unlisted'):
        news.web_of({'id': '2026-12', 'web': 'yes'})


def test_the_page_refuses_what_the_email_refuses(tmp_path, monkeypatch):
    issue = json.loads((news.NEWS.ISSUES / '2026-12.json').read_text(encoding='utf-8'))
    issue['items'][0]['fact'] = 'a figure its sentence never says'
    (tmp_path / '2026-12.json').write_text(json.dumps(issue), encoding='utf-8')
    monkeypatch.setattr(news.NEWS, 'ISSUES', tmp_path)
    with pytest.raises(news.NEWS.Refused, match='not in its own title or sentence'):
        news.render(issue)


def _repo_copy(tmp_path, monkeypatch):
    shutil.copytree(ROOT / 'news', tmp_path / 'news')
    monkeypatch.setattr(news, 'REPO', tmp_path)
    monkeypatch.setattr(news, 'NEWS_DIR', tmp_path / 'news')
    return tmp_path / 'news'


def test_check_is_red_when_a_page_differs_from_its_issue(tmp_path, monkeypatch):
    built = _repo_copy(tmp_path, monkeypatch)
    assert news.main(['--check']) == 0
    page = built / '2026-12' / 'index.html'
    page.write_text(page.read_text(encoding='utf-8').replace('October 2026', 'September 2026'), encoding='utf-8')
    assert news.main(['--check']) == 1


def test_check_is_red_on_a_page_no_issue_calls_for(tmp_path, monkeypatch):
    built = _repo_copy(tmp_path, monkeypatch)
    (built / '2099-01').mkdir()
    (built / '2099-01' / 'index.html').write_text('<!doctype html>', encoding='utf-8')
    assert news.main(['--check']) == 1
    assert news.main(['--write']) == 1, '--write never deletes a page: its address may already be shared'
    assert (built / '2099-01' / 'index.html').exists()


def test_the_site_bar_and_footer_are_the_open_data_pages():
    page = page_of('2026-12')
    assert news.BAR in page and 'class="site-brand" href="/"' in news.BAR
    assert news.FOOTER in page and 'href="/privacy"' in news.FOOTER
