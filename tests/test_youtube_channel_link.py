"""The YouTube channel: one holder, the declared pages only, and Google told it is us (2026-12-19).

The channel's header has linked underflight.app since 2026-12-13; the site did not link back. Bill's pick A, 2026-12-19
(claude.ai/artifact/Qa4kia1eGGhWdJ7onXQpVK): the channel renamed "Underflight | Your area in maps" first, then the
same places as the LinkedIn page (tests/test_linkedin_company_link.py, which says why those): the front page's footer
and its Organization data (sameAs), both of the full map's footers and /about/'s "Get in touch". Never the generated
area and planes pages (a footer change there re-dates every one of them in the sitemap).

js/count.mjs YOUTUBE_URL is the ONE holder. It is the channel's ID, never its @handle: a handle can be changed, the ID
cannot, and the handle names the company, which only the privacy and terms pages name.

WHAT THIS HOLDS, from the files the Makefile uploads (test_public_wording.published_pages):
- YOUTUBE_URL is a https://www.youtube.com/channel/<id> link;
- every link to a YouTube CHANNEL on every published page (by ID, @handle, /c/ or /user/) reads exactly that, on the
  declared pages only and as many times as declared; a single video (About's hackathon film, youtu.be/...) is not a
  channel and is not counted;
- no page embeds YouTube (an iframe or an embed URL would set YouTube's cookies);
- the front page's Organization sameAs carries it;
- count.mjs counts it (`<page>-youtube`); no other js module writes the link.
How a click on it counts is tests/front-page.mjs 16f, which clicks every link on /about/.
"""
import json
import re
import unittest

from .test_public_wording import ROOT, published_modules, published_pages

# Every page that carries the link, and how many times. A new placement goes here WITH its reason.
DECLARED = {
    # The footer, beside LinkedIn (the Organization's sameAs is held separately below), and "All on YouTube" beside the
    # short films (2026-12-22). Both count as `home-youtube`; the films themselves as `front-film-<which>`.
    'home/index.html': 2,
    'index.html': 2,  # the full map's desktop footer and its phone sheet's footer: the two link the same places
    'about/index.html': 1,  # "Get in touch", beside the LinkedIn page
}
CHANNEL_HREF = re.compile(
    r'''href=["'](https?://(?:[\w-]+\.)*youtube\.com/(?:channel/|@|c/|user/)[^"']*)["']''', re.I)
EMBED = re.compile(r'''(?:youtube(?:-nocookie)?\.com/embed/|<iframe[^>]+youtube)''', re.I)
HOLDER = re.compile(r"^export const YOUTUBE_URL = '([^']+)';", re.M)
JSON_LD = re.compile(r'<script type="application/ld\+json">(.*?)</script>', re.S)


def holder():
    m = HOLDER.search((ROOT / 'js' / 'count.mjs').read_text(encoding='utf-8'))
    return m.group(1) if m else None


class YouTubeChannelLinkTests(unittest.TestCase):
    def test_count_mjs_holds_one_channel_link_by_id(self):
        url = holder()
        self.assertIsNotNone(url, "js/count.mjs has no `export const YOUTUBE_URL = '...';`")
        self.assertRegex(url, r'^https://www\.youtube\.com/channel/UC[\w-]{22}$',
                         'YOUTUBE_URL is not a https://www.youtube.com/channel/<id> link (never an @handle)')

    def test_every_published_link_reads_the_holder_on_the_declared_pages_only(self):
        url = holder()
        found, stray = {}, []
        for page in published_pages():
            hrefs = CHANNEL_HREF.findall((ROOT / page).read_text(encoding='utf-8'))
            if hrefs:
                found[page] = len(hrefs)
            stray += [f'{page}: {h}' for h in hrefs if h != url]
        self.assertEqual(stray, [], f'a YouTube channel link that is not YOUTUBE_URL ({url})')
        self.assertEqual(found, DECLARED, 'the pages carrying the YouTube channel link are not the declared ones')
        modules = [m for m in published_modules() if m != 'js/count.mjs'
                   and re.search(r'youtube\.com/(?:channel/|@)', (ROOT / m).read_text(encoding='utf-8'))]
        self.assertEqual(modules, [], 'a js module writes the YouTube link: it would escape the page checks above')

    def test_no_page_embeds_youtube(self):
        embeds = [page for page in published_pages() if EMBED.search((ROOT / page).read_text(encoding='utf-8'))]
        self.assertEqual(embeds, [], 'a page embeds YouTube, which would set its cookies: link out instead')

    def test_the_front_page_organization_names_it_in_same_as(self):
        text = (ROOT / 'home' / 'index.html').read_text(encoding='utf-8')
        orgs = []
        for block in JSON_LD.findall(text):
            data = json.loads(block)
            for node in data.get('@graph', [data]):
                if node.get('@type') == 'Organization':
                    orgs.append(node)
        self.assertEqual(len(orgs), 1, 'the front page should declare exactly one Organization')
        self.assertIn(holder(), orgs[0].get('sameAs', []), "the Organization's sameAs does not carry YOUTUBE_URL")

    def test_count_mjs_counts_it(self):
        text = (ROOT / 'js' / 'count.mjs').read_text(encoding='utf-8')
        watched = re.search(r'const WATCHED_LINKS = \{(.*?)\};', text, re.S)
        self.assertIsNotNone(watched, 'js/count.mjs has no WATCHED_LINKS')
        self.assertRegex(watched.group(1), r"\[YOUTUBE_URL\]:\s*'youtube'",
                         'WATCHED_LINKS does not count YOUTUBE_URL as `youtube`')


if __name__ == '__main__':
    unittest.main()
