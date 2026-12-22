"""Underflight news on the website (Bill's pick A, 2026-12-17, claude.ai/artifact/Ab4J1FzVXDFdcLY8595JuH): an issue the
news Lambda sends, as a page at /news/<YYYY-MM>/, in the email's own look (layout D) inside the site bar.

ONE HOLDER. A page is drawn from backend/lambdas/news/issues/<id>.json, the file its email is sent from, read through
the Lambda's own load_issue() (so the page refuses whatever the email refuses) and coloured by the Lambda's own
constants. The site bar, head links, policy and footer are read out of the Open data page's template. Nothing is typed
twice, and --check reds when a page differs from its file.

WHO SEES IT, from the issue's "web" field:
  absent      no page (an issue is an email first);
  "unlisted"  a page that asks search engines not to index it, left out of the sitemap and linked from nowhere: a link
              only Bill hands out. The site has no log-in, so unlisted is never secret;
  "public"    indexable, in the sitemap (build_area_pages.public_news(), the rule's one holder, which write_sitemap
              reads) and listed on /news/, which exists only while at least one issue is public.
A web copy carries no unsubscribe line and no campaign tags: those belong to the email.

Usage: python scripts/build_news_pages.py --check | --write
"""
from __future__ import annotations

import argparse
import importlib.util
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlsplit

REPO = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO / 'scripts'))
import build_area_pages as area  # noqa: E402

NEWS_DIR = REPO / 'news'
WEB = ('unlisted', 'public')


def _news_lambda():
    """The news Lambda's module, under its own name (the score Lambda is already imported as `app`)."""
    os.environ.setdefault('AWS_DEFAULT_REGION', 'eu-west-2')
    path = REPO / 'backend' / 'lambdas' / 'news' / 'app.py'
    spec = importlib.util.spec_from_file_location('news_lambda', path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


NEWS = _news_lambda()


def _from_template(pattern: str) -> str:
    """One piece of the Open data page's template, its format braces undone. Loud if the template moved."""
    found = re.search(pattern, area.OPEN_DATA_PAGE, re.S)
    if not found:
        raise SystemExit(f'the Open data template no longer holds {pattern!r}: read it again before building news pages')
    return found.group(0).replace('{{', '{').replace('}}', '}')


HEAD_LINKS = _from_template(r'<link rel="icon".*?<link rel="stylesheet" href="/fonts/fonts.css" />')
POLICY = _from_template(r'<meta http-equiv="Content-Security-Policy"[^>]*/>')
BAR_CSS = _from_template(r'  /\* The site bar.*?(?=  @media \(prefers-color-scheme: dark\))')
MENU_CSS = _from_template(r'  /\* The phone menu.*?(?=</style>)')
BAR = _from_template(r'<nav class="site-top".*?</div></nav>')
FOOTER = _from_template(r'<footer>.*?</footer>')


def issues() -> list[dict]:
    """Every issue file, oldest first, each as its own JSON (load_issue() checks it before a page is drawn)."""
    return [json.loads(p.read_text(encoding='utf-8')) for p in sorted(NEWS.ISSUES.glob('*.json'))]


def web_of(issue: dict) -> str | None:
    web = issue.get('web')
    if web is not None and web not in WEB:
        raise SystemExit(f'issue {issue.get("id")}: "web" is {web!r}; it is "unlisted", "public", or left out')
    return web


def page_path(issue_id: str) -> str:
    return f'/news/{issue_id}/'


def description(issue: dict, month: str) -> str:
    """The longest version that fits a search result, never a cut (area.fit)."""
    titles = '; '.join(item['title'] for item in issue['items'])
    topics = [item['topic'].lower() for item in issue['items'] if item.get('topic')]
    listed = (', '.join(topics[:-1]) + ' and ' + topics[-1]) if len(topics) > 1 else ''.join(topics)
    versions = [f'{issue.get("intro", "")} {titles}.'.strip()]
    if listed:
        versions.append(f'Underflight news for {month}: {listed}.')
    versions.append(f'Underflight news for {month}.')
    return area.fit(*versions)


def card(n: int, item: dict, ground: str) -> str:
    e = area.e
    topic = f'<p class="topic">{e(item["topic"])}</p>' if item.get('topic') else ''
    fact = ''
    if item.get('fact'):
        note = f'<span class="note">{e(item["factNote"])}</span>' if item.get('factNote') else ''
        fact = f'<p class="fact"><strong>{e(item["fact"])}</strong>{note}</p>'
    href = urlsplit(item['link']).path or '/'
    return (f'<section class="card" id="change-{n}" style="background:{ground}" aria-labelledby="change-{n}-h">{topic}'
            f'<h2 id="change-{n}-h">{e(item["title"])}</h2>{fact}<p class="said">{e(item["body"])}</p>'
            f'<a class="go" href="{e(href)}">{e(item["label"])}</a></section>')


PAGE = """<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>{title}</title>
{robots}<meta name="description" content="{desc}" />
<link rel="canonical" href="{url}" />
<meta property="og:type" content="article" />
<meta property="og:url" content="{url}" />
<meta property="og:title" content="{title}" />
<meta property="og:description" content="{desc}" />
<meta property="og:site_name" content="Underflight" />
<meta name="twitter:card" content="summary" />
{head_links}
{policy}
<style>
  /* Light only, as the email is: its grounds are the email's, and a dark page would put light cards on it. */
  :root {{ color-scheme: light;
    {palette} }}
  * {{ box-sizing:border-box; }}
  body {{ margin:0; font-family:'Inter',system-ui,sans-serif; color:var(--dark); background:var(--bg); line-height:1.6; }}
  a {{ color:var(--orange-ink); }}
  a:focus-visible {{ outline:3px solid var(--focus); outline-offset:2px; }}
  .wrap {{ max-width:620px; margin:0 auto; padding:16px 20px 64px; }}
  nav.crumbs {{ font-size:12px; color:var(--mid); margin-bottom:16px; }}
  .vh {{ position:absolute; width:1px; height:1px; overflow:hidden; clip:rect(0 0 0 0); white-space:nowrap; }}
  /* Layout D, as the news Lambda draws it: the dark masthead, the blue-grey contents, a card per change. */
  .mast {{ background:{dark}; color:{white}; border-radius:12px; padding:20px 22px 22px; }}
  .mast .kicker {{ margin:0; font-size:12px; font-weight:600; letter-spacing:.08em; text-transform:uppercase; color:{orange}; }}
  .mast h1 {{ margin:4px 0 0; font-family:var(--font-display); font-size:28px; line-height:1.2; }}
  .contents {{ background:{water}; border-radius:12px; padding:16px 18px 10px; margin-top:12px; }}
  .contents .intro {{ margin:0 0 8px; font-size:15px; }}
  .contents h2 {{ margin:0 0 2px; font-size:11px; font-weight:600; letter-spacing:.08em; text-transform:uppercase; color:#3a4448; }}
  .contents ol {{ list-style:none; margin:0; padding:0; counter-reset:change; }}
  .contents li {{ counter-increment:change; display:flex; gap:10px; align-items:baseline; padding:9px 0; border-top:1px solid #c6d0d4; font-size:14.5px; font-weight:600; }}
  .contents li:first-child {{ border-top:0; }}
  .contents li::before {{ content:counter(change); flex:none; width:20px; height:20px; border-radius:10px; background:{white}; font-size:11px; line-height:20px; text-align:center; }}
  .contents a {{ color:var(--dark); text-decoration:none; }}
  .contents a:hover {{ text-decoration:underline; }}
  .card {{ border:1px solid var(--line); border-radius:12px; padding:16px 18px 18px; margin-top:12px; scroll-margin-top:16px; }}
  .card .topic {{ display:inline-block; margin:0 0 10px; padding:3px 10px; border-radius:999px; background:{white}; border:1px solid var(--line); font-size:11px; font-weight:600; letter-spacing:.06em; text-transform:uppercase; }}
  .card h2 {{ margin:0; font-size:18px; line-height:1.35; }}
  .card .fact {{ margin:12px 0 0; padding:10px 0; border-top:1px solid var(--line); border-bottom:1px solid var(--line); }}
  .card .fact strong {{ display:block; font-size:20px; line-height:1.3; }}
  .card .fact .note {{ display:block; padding-top:2px; font-size:13px; color:var(--mid); }}
  .card .said {{ margin:12px 0 0; font-size:15px; line-height:1.55; color:#3a4448; }}
  .card .go {{ display:block; margin-top:14px; padding:13px 16px; border-radius:8px; background:{dark}; color:{white}; text-align:center; font-weight:600; font-size:15px; text-decoration:none; }}
  .card .go:hover {{ text-decoration:underline; text-underline-offset:3px; }}
  .join {{ margin:24px 0 0; font-size:14px; color:var(--mid); text-align:center; }}
  footer {{ margin-top:32px; font-size:12px; color:var(--mid); }}
{bar_css}{menu_css}</style>
</head>
<body>
{bar}
<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Underflight</a> &rsaquo; {crumb}</nav>
{crumbs_ld}
<main>
<header class="mast"><p class="kicker">{heading}</p><h1><span class="vh">Underflight news, </span>{month}</h1></header>
<section class="contents" aria-labelledby="contents-h">
{intro}<h2 id="contents-h">In this issue</h2>
<ol>
{rows}
</ol>
</section>
{cards}
<p class="join">Underflight news comes out at most once a month. <a href="/#news">Get it by email</a>.</p>
</main>
{footer}
</div>
<script type="module" src="/js/count.mjs"></script>
</body>
</html>
"""


def render(issue: dict) -> str:
    """One issue's page. Read through the Lambda's load_issue(), so a page exists only for an issue the email could send."""
    checked = NEWS.load_issue(issue['id'])
    e = area.e
    month = NEWS.month_name(checked['id'])
    title = checked['subject']
    url = area.SITE + page_path(checked['id'])
    crumb = f'News: {month}'
    items = checked['items']
    rows = '\n'.join(f'<li><a href="#change-{n}">{e(item["title"])}</a></li>' for n, item in enumerate(items, 1))
    cards = '\n'.join(card(n, item, NEWS.GROUNDS[(n - 1) % len(NEWS.GROUNDS)]) for n, item in enumerate(items, 1))
    intro = f'<p class="intro">{e(checked["intro"])}</p>' if checked.get('intro') else ''
    return PAGE.format(
        title=e(title), desc=e(description(checked, month)), url=url,
        robots='<meta name="robots" content="noindex" />\n' if web_of(issue) == 'unlisted' else '',
        head_links=HEAD_LINKS, policy=POLICY, palette=area.PALETTE_LIGHT, bar_css=BAR_CSS, menu_css=MENU_CSS, bar=BAR,
        dark=NEWS.DARK, white=NEWS.WHITE, orange=NEWS.ORANGE, water=NEWS.WATER,
        crumb=e(crumb), crumbs_ld=area.breadcrumb_ld([('Underflight', '/'), (crumb, page_path(checked['id']))]),
        heading=e(checked.get('heading') or "What's new this month"), month=e(month), intro=intro, rows=rows,
        cards=cards, footer=FOOTER)


INDEX = """<!doctype html>
<html lang="en-GB">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Underflight news</title>
<meta name="description" content="{desc}" />
<link rel="canonical" href="{url}" />
<meta property="og:type" content="website" />
<meta property="og:url" content="{url}" />
<meta property="og:title" content="Underflight news" />
<meta property="og:description" content="{desc}" />
<meta property="og:site_name" content="Underflight" />
<meta name="twitter:card" content="summary" />
{head_links}
{policy}
<style>
  :root {{ color-scheme: light;
    {palette} }}
  * {{ box-sizing:border-box; }}
  body {{ margin:0; font-family:'Inter',system-ui,sans-serif; color:var(--dark); background:var(--bg); line-height:1.6; }}
  a {{ color:var(--orange-ink); }}
  a:focus-visible {{ outline:3px solid var(--focus); outline-offset:2px; }}
  .wrap {{ max-width:620px; margin:0 auto; padding:16px 20px 64px; }}
  nav.crumbs {{ font-size:12px; color:var(--mid); margin-bottom:16px; }}
  h1 {{ font-family:var(--font-display); font-size:32px; line-height:1.2; margin:0 0 6px; }}
  ul {{ list-style:none; margin:20px 0 0; padding:0; }}
  li {{ padding:14px 0; border-top:1px solid var(--line); }}
  li a {{ font-weight:600; font-size:18px; }}
  li p {{ margin:4px 0 0; color:var(--mid); }}
  footer {{ margin-top:32px; font-size:12px; color:var(--mid); }}
{bar_css}{menu_css}</style>
</head>
<body>
{bar}
<div class="wrap">
<nav class="crumbs" aria-label="Breadcrumb"><a href="/">Underflight</a> &rsaquo; News</nav>
{crumbs_ld}
<main>
<h1>Underflight news</h1>
<p>What changed in the data, month by month. At most one email a month: <a href="/#news">get it by email</a>.</p>
<ul>
{rows}
</ul>
</main>
{footer}
</div>
<script type="module" src="/js/count.mjs"></script>
</body>
</html>
"""


def render_index(public: list[dict]) -> str:
    """/news/: the public issues, newest first. Unlisted ones are never named here."""
    e = area.e
    rows = '\n'.join(
        f'<li><a href="{page_path(i["id"])}">{e(NEWS.month_name(i["id"]))}</a><p>{e(i.get("intro") or i["items"][0]["title"])}</p></li>'
        for i in sorted(public, key=lambda i: i['id'], reverse=True))
    return INDEX.format(
        desc=e('What changed in Underflight\'s data, month by month: the issues of Underflight news.'),
        url=area.SITE + '/news/', head_links=HEAD_LINKS, policy=POLICY, palette=area.PALETTE_LIGHT,
        bar_css=BAR_CSS, menu_css=MENU_CSS, bar=BAR,
        crumbs_ld=area.breadcrumb_ld([('Underflight', '/'), ('News', '/news/')]), rows=rows, footer=FOOTER)


def pages(all_issues: list[dict] | None = None) -> dict[str, str]:
    """{repo-relative path: content} for every page the issue files call for."""
    all_issues = issues() if all_issues is None else all_issues
    out = {f'news/{i["id"]}/index.html': render(i) for i in all_issues if web_of(i)}
    public = [i for i in all_issues if web_of(i) == 'public']
    if sorted(i['id'] for i in public) != area.public_news():
        raise SystemExit('build_area_pages.public_news() and the issue files disagree: it is the one holder, read it')
    if public:
        out['news/index.html'] = render_index(public)
    return out


def stale(want: dict[str, str]) -> list[str]:
    """Pages under news/ that no issue calls for any more (an issue made private again, or deleted)."""
    have = {p.relative_to(REPO).as_posix() for p in NEWS_DIR.rglob('index.html')} if NEWS_DIR.is_dir() else set()
    return sorted(have - set(want))


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--check', action='store_true', help='red when a page differs from its issue file')
    mode.add_argument('--write', action='store_true', help='write the pages the issue files call for')
    args = parser.parse_args(argv)

    want = pages()
    differ = [p for p, text in want.items() if not (REPO / p).is_file() or (REPO / p).read_text(encoding='utf-8') != text]
    extra = stale(want)
    if args.write:
        for p in differ:
            (REPO / p).parent.mkdir(parents=True, exist_ok=True)
            (REPO / p).write_text(want[p], encoding='utf-8', newline='\n')
        print(f'wrote {len(differ)} of {len(want)} news page(s)')
    elif differ:
        print(f'FAIL: {len(differ)} news page(s) differ from their issue files: {differ}. Run --write, then news-deploy.')
    if extra:
        # Never deleted here: a page taken down is a decision, and its address may already be shared.
        print(f'FAIL: pages no issue calls for: {extra}. Remove them by hand (and from the bucket) if that is meant.')
    if (differ and not args.write) or extra:
        return 1
    print(f'RESULT: PASS ({len(want)} news page(s), {len(area.public_news())} public)')
    return 0


if __name__ == '__main__':
    raise SystemExit(main())
